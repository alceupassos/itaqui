"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { HUBS, hrefFor, hubFromPath } from "@/lib/nav";
import type { Period, Scope } from "@/lib/analytics";
import { alpha } from "@/lib/theme";
import { guardError, guardPayload } from "@/lib/guard";
import { useScope } from "@/components/shell/ScopeContext";

/**
 * Conversa em tempo real com o Adit.
 *
 * Diferente da síntese anterior, aqui não há turnos: o áudio vai e volta ao
 * mesmo tempo pelo mesmo canal, então dá para interromper no meio da frase. O
 * navegador fala direto com o serviço de voz por WebRTC — o servidor entra uma
 * vez, para emitir um segredo de vida curta, e sai da conversa.
 *
 * A regra que sustenta a confiança no número está na sessão, não aqui: o modelo
 * conduz a conversa mas é proibido de responder dado de cabeça. Toda pergunta
 * sobre indicador vira uma chamada de ferramenta que este componente encaminha
 * ao motor determinístico do cockpit. O modelo escolhe as palavras; o motor
 * escolhe os números.
 */

type Estado = "desligado" | "conectando" | "ligado" | "erro";

/**
 * A conexão vive fora do componente, em escopo de módulo.
 *
 * O botão fica na faixa de unidades, que é renderizada pela página — e navegar
 * desmonta a página. Com as referências dentro do componente, o cleanup de
 * desmontagem encerrava a chamada: pedir "abre o Distrito" derrubava a própria
 * conversa que deu a ordem.
 *
 * Aqui a sessão sobrevive à troca de tela e o componente volta a se ligar nela
 * quando remonta. Quem encerra é o usuário — Esc, o botão, ou fechar a aba.
 */
const sessao: {
  pc: RTCPeerConnection | null;
  canal: RTCDataChannel | null;
  mic: MediaStream | null;
  alto: HTMLAudioElement | null;
  ligada: boolean;
} = { pc: null, canal: null, mic: null, alto: null, ligada: false };

/** Quem estiver montado escuta as mudanças de estado da sessão. */
const ouvintes = new Set<(e: Estado, falando: boolean, erro: string | null) => void>();
let geracao = 0;
/**
 * Unidade em foco, no módulo.
 *
 * Era um ref do componente. Como os handlers do canal de dados são criados uma
 * vez e a página remonta a cada navegação, `atenderFerramenta` consultava o ref
 * de uma instância morta e congelada — o Adit respondia com números de um
 * recorte diferente do que estava na tela. Numa demonstração é o pior erro
 * possível: a fala contradiz o que o CEO está lendo.
 */
let escopoAtual: Scope = "grupo";

/**
 * Navegador do Next, mantido fresco pela instância montada.
 *
 * Mesma razão do escopo: o `router` capturado pelos handlers do canal envelhece
 * junto com a instância. Guardar o mais recente aqui evita tanto isso quanto o
 * uso de `history.pushState`, que contorna o roteador e desalinha o estado.
 */
let irPara: ((href: string) => void) | null = null;

/**
 * Período em vigor e como trocá-lo, no módulo.
 *
 * Mesma razão do escopo e do roteador — os handlers do canal de dados nascem
 * uma vez e a página remonta a cada navegação —, mas aqui havia um buraco
 * maior: o período não viaja na URL (diferente do escopo, que vira caminho),
 * vive só em estado do React dentro do provider. Sem esta ponte a voz não
 * tinha como ler nem escrever a janela, e "filtra por mês" virava uma frase
 * simpática sem nenhum número mudando na tela.
 */
let periodoAtual: Period = "12m";
let mudarPeriodo: ((p: Period) => void) | null = null;
const PERIODOS_VALIDOS: Period[] = ["mes", "trimestre", "ano", "12m"];
let ultimo = { estado: "desligado" as Estado, falando: false };
/**
 * A mensagem de erro também mora no módulo.
 *
 * A sessão sobrevive à navegação; a instância do componente, não. Quando a
 * conexão caía sozinha — expiração, wi-fi trocando —, o `setErro` fechado sobre
 * a instância que abriu a conexão rodava num componente já desmontado e não
 * fazia nada: o orbe sumia sem uma palavra. Era exatamente o cenário que o
 * estado de módulo existe para suportar, e o único que a explicação não
 * alcançava.
 */
let ultimoErro: string | null = null;

/**
 * Só propaga mudança real.
 *
 * `response.audio.delta` chega dezenas de vezes por segundo enquanto o Adit
 * fala. Repassar cada um como atualização de estado punha o React para
 * renderizar em laço até estourar — era a exceção que derrubava a tela.
 */
const avisar = (e: Estado, f: boolean, erro?: string | null) => {
  /* `erro === undefined` significa "não mexe na mensagem"; `null` limpa. */
  if (erro !== undefined) ultimoErro = erro;
  if (ultimo.estado === e && ultimo.falando === f && erro === undefined) return;
  ultimo = { estado: e, falando: f };
  ouvintes.forEach((fn) => fn(e, f, ultimoErro));
};

export function VoiceLive({ scope }: { scope: Scope }) {
  const [estado, setEstado] = useState<Estado>("desligado");
  const [erro, setErro] = useState<string | null>(null);
  const [falando, setFalando] = useState(false);
  const [montado, setMontado] = useState(false);

  const router = useRouter();
  const { period, setPeriod } = useScope();
  /* efeito, não atribuição em render: mutar durante o render é incompatível
     com renderização concorrente */
  useEffect(() => { escopoAtual = scope; }, [scope]);
  useEffect(() => { irPara = (href) => router.push(href); }, [router]);
  useEffect(() => { periodoAtual = period; }, [period]);
  useEffect(() => { mudarPeriodo = setPeriod; }, [setPeriod]);

  useEffect(() => setMontado(true), []);

  /* ---------------------------------------------------------- desligar */

  /** `motivo` explica a queda a quem estiver montado agora — não a quem abriu. */
  const desligar = useCallback((motivo?: string) => {
    geracao++;              // invalida negociações em voo
    ultimo = { estado: "conectando", falando: false }; // força o aviso a passar
    sessao.ligada = false;
    sessao.canal?.close();
    sessao.pc?.getSenders().forEach((s) => s.track?.stop());
    sessao.pc?.close();
    sessao.mic?.getTracks().forEach((t) => t.stop());
    if (sessao.alto) { sessao.alto.pause(); sessao.alto.srcObject = null; sessao.alto = null; }
    sessao.canal = null;
    sessao.pc = null;
    sessao.mic = null;
    avisar("desligado", false, motivo ?? null);
  }, []);

  /* Ao montar, reata na sessão em curso — a conversa não recomeça a cada tela.
     E nada de encerrar no desmonte: a página some, a conversa não. */
  useEffect(() => {
    const fn = (e: Estado, f: boolean, err: string | null) => { setEstado(e); setFalando(f); setErro(err); };
    ouvintes.add(fn);
    /* Reata no estado corrente — inclusive numa mensagem de erro deixada por
       uma instância anterior, que é o caso da queda durante a navegação. */
    if (sessao.ligada) { setEstado(ultimo.estado); setFalando(ultimo.falando); }
    if (ultimoErro) setErro(ultimoErro);
    return () => { ouvintes.delete(fn); };
  }, []);

  /* Fechar a aba com o microfone aberto deixaria a captura viva. */
  useEffect(() => {
    const fim = () => { if (sessao.ligada) desligar(); };
    window.addEventListener("pagehide", fim);
    return () => window.removeEventListener("pagehide", fim);
  }, [desligar]);

  useEffect(() => {
    if (estado !== "ligado" && estado !== "conectando") return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") desligar(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [estado, desligar]);

  /* ------------------------------------------------- ferramenta do motor */

  /**
   * O modelo pediu um número. Aqui ele é buscado no motor e devolvido à sessão.
   *
   * É este caminho que impede o modelo de inventar: as instruções da sessão o
   * proíbem de responder dado sem chamar a ferramenta, e o que ela devolve é o
   * mesmo cálculo que alimenta a tela.
   */
  async function atenderFerramenta(callId: string, args: string) {
    let saida: unknown;
    try {
      const { pergunta, unidade } = JSON.parse(args || "{}");
      const res = await fetch("/api/oracle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        /* Sem a prosa opcional — aqui ela é pura latência.
           A camada de narrativa espera até doze segundos, e nesta conversa isso
           são doze segundos de silêncio absoluto entre a pergunta e a resposta.
           Pior: para nada. Quem conduz o turno é o modelo de voz, que escreve
           as próprias frases e usa daqui só os números. */
        /* `periodo` é o da tela, sempre. É o que garante que o número falado e
           o número exibido saiam da mesma janela — sem ele o motor caía nos
           doze meses padrão e contradizia o filtro em vigor. */
        body: JSON.stringify({
          question: pergunta,
          scope: unidade ?? escopoAtual,
          periodo: periodoAtual,
          narrativa: false,
        }),
      });
      const j = await res.json();
      saida = j.error
        ? { erro: j.error }
        : {
            resposta: [j.headline, ...(j.body ?? [])].filter(Boolean).join(" "),
            indicadores: j.metrics,
            recomendacao: j.recommendation,
            aviso: j.disclaimer,
          };
    } catch {
      saida = { erro: "O motor não respondeu." };
    }

    responderFerramenta(callId, guardPayload(saida));
  }

  /** Devolve o resultado de uma ferramenta e libera o modelo para continuar. */
  function responderFerramenta(callId: string, saida: unknown) {
    const c = sessao.canal;
    if (!c || c.readyState !== "open") return;
    c.send(JSON.stringify({
      type: "conversation.item.create",
      item: { type: "function_call_output", call_id: callId, output: JSON.stringify(saida) },
    }));
    c.send(JSON.stringify({ type: "response.create" }));
  }

  /**
   * Navegação por voz: o modelo pede, a tela obedece.
   *
   * Os três eixos são resolvidos separadamente, e cada um só muda se veio no
   * pedido. Dizer "muda para o Distrito" troca a unidade e mantém o assunto;
   * dizer "abre Receita" troca o assunto e mantém a unidade; dizer "filtra por
   * mês" troca só a janela. É a mesma regra do clique, e é ela que faltava —
   * antes a unidade era ignorada e a tela continuava no Grupo, e o período não
   * existia como eixo.
   */
  function navegar(args: { tela?: string; unidade?: string; periodo?: string }): string {
    const hub = HUBS.find((h) => h.id === args.tela) ?? hubFromPath(window.location.pathname);
    const pedida = args.unidade;
    const unidade =
      pedida === "grupo" ? null
        : pedida ? (pedida as Scope)
        : escopoAtual === "grupo" ? null : escopoAtual;

    /* O período não vira rota: é estado do provider e muda por chamada direta,
       antes do push. Validado contra a lista porque o que chega aqui é texto
       do modelo, e um valor fora do enum poria a tela numa janela inexistente. */
    const periodo = args.periodo as Period | undefined;
    if (periodo && PERIODOS_VALIDOS.includes(periodo)) {
      periodoAtual = periodo;
      mudarPeriodo?.(periodo);
    }

    const destino = hrefFor(hub, hub.unitHref ? (unidade as never) : null);
    if (unidade) escopoAtual = unidade as Scope;
    irPara?.(destino);
    return `Abrindo ${hub.label}.`;
  }

  function receber(msg: MessageEvent) {
    let e: { type?: string; name?: string; call_id?: string; arguments?: string };
    try { e = JSON.parse(msg.data); } catch { return; }

    if (e.type === "response.function_call_arguments.done" && e.call_id) {
      if (e.name === "consultar_cockpit") {
        atenderFerramenta(e.call_id, e.arguments ?? "{}");
      } else if (e.name === "abrir_tela") {
        /* Toda chamada de ferramenta precisa de uma resposta, mesmo quando o
           efeito é só visual. Sem devolver o resultado, o modelo fica esperando
           indefinidamente e a conversa trava sem dar sinal. */
        let saida: unknown;
        try { saida = { ok: true, resultado: navegar(JSON.parse(e.arguments ?? "{}")) }; }
        catch { saida = { ok: false, erro: "Não consegui abrir essa tela." }; }
        responderFerramenta(e.call_id, saida);
      }
    }
    // o anel só pulsa quando o Adit está de fato falando
    if (e.type === "output_audio_buffer.started" || e.type === "response.audio.delta") avisar("ligado", true);
    if (e.type === "output_audio_buffer.stopped" || e.type === "response.done") avisar("ligado", false);
  }

  /* ---------------------------------------------------------- conectar */

  async function ligar() {
    if (sessao.ligada) return;   // já há conversa de pé: não abre uma segunda

    setErro(null);
    ultimoErro = null;   // nova tentativa: a mensagem da anterior não sobrevive
    /**
     * A marca é tirada AQUI, antes de qualquer espera.
     *
     * Ela estava logo antes do canal de dados — depois do pedido de sessão e,
     * pior, depois do `getUserMedia`, que é onde o navegador mostra o prompt de
     * permissão e onde o usuário mais provavelmente desiste. Cancelar naquela
     * janela não encontrava nada para fechar, e o `++geracao` tardio reempatava
     * o contador e revalidava a própria tentativa que devia ter morrido: o
     * microfone abria sozinho e o botão reacendia.
     */
    const estaTentativa = ++geracao;
    const morreu = () => estaTentativa !== geracao;

    avisar("conectando", false);

    try {
      if (!window.isSecureContext) {
        throw new Error(`Voz exige origem segura. ${window.location.host} não é considerado seguro — use localhost ou HTTPS.`);
      }

      /* Cada etapa reporta o próprio nome. "Load failed" sozinho não diz se
         quem falhou foi o servidor do cockpit ou o serviço de voz, e as duas
         causas têm correções opostas. */
      let s: Response;
      try {
        s = await fetch("/api/voice/session", { method: "POST" });
      } catch {
        throw new Error("Não consegui falar com o servidor do cockpit. Se este ambiente foi publicado antes desta versão, a rota /api/voice/session ainda não existe — refaça o deploy.");
      }
      if (s.status === 404) {
        throw new Error("A rota /api/voice/session não existe neste servidor. Refaça o deploy: ela é nova.");
      }
      const j = await s.json().catch(() => ({} as { segredo?: string; erro?: string; modelo?: string }));
      if (!s.ok || !j.segredo) {
        throw new Error(j.erro ?? `A sessão de voz não abriu (${s.status}).`);
      }

      if (morreu()) return;   // desistiu enquanto o servidor respondia

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (morreu()) { stream.getTracks().forEach((t) => t.stop()); return; }
      sessao.mic = stream;

      const conn = new RTCPeerConnection();
      sessao.pc = conn;

      // faixa de saída: o que o Adit fala
      conn.ontrack = (ev) => {
        if (!sessao.alto) {
          const a = new Audio();
          a.autoplay = true;
          sessao.alto = a;
        }
        sessao.alto.srcObject = ev.streams[0];
        sessao.alto.play().catch(() => {});
      };

      // faixa de entrada: o microfone
      stream.getTracks().forEach((t) => conn.addTrack(t, stream));

      /**
       * A sessão tem duração máxima e a rede oscila. Quando a conexão cai por
       * conta própria — expiração, wi-fi trocando, máquina suspendendo — o
       * estado precisa voltar a "desligado" com uma explicação, senão o botão
       * fica aceso e mudo e a próxima fala se perde no vazio.
       */
      conn.onconnectionstatechange = () => {
        const st = conn.connectionState;
        /* "disconnected" é transitório e costuma se recuperar sozinho — derrubar
           nele encerraria a conversa a cada oscilação de wi-fi de sala de reunião. */
        if (st === "failed" || st === "closed") {
          if (sessao.ligada) {
            /* Pelo módulo, não pelo `setErro` local: esta closure pertence à
               instância que abriu a conexão, que provavelmente já desmontou —
               a conversa sobrevive à navegação, o componente não. */
            desligar("A conversa foi encerrada — a sessão expirou ou a conexão caiu. Clique para retomar.");
          }
        }
      };

      const dc = conn.createDataChannel("oai-events");
      sessao.canal = dc;
      dc.onmessage = receber;
      dc.onclose = () => { if (sessao.ligada) desligar(); };
      dc.onopen = () => {
        if (morreu()) { try { conn.close(); } catch { /* já fechada */ } return; }
        sessao.ligada = true;
        avisar("ligado", false);
      };

      const offer = await conn.createOffer();
      await conn.setLocalDescription(offer);

      /* A troca de SDP fala 'application/sdp', não JSON — é o detalhe que
         derruba a maioria das primeiras tentativas contra esta API. */
      let r: Response;
      try {
        /* Sem `?model=` na URL. O modelo já está preso ao segredo efêmero
           quando a sessão é criada — repetir na query faz o serviço responder
           algo que não é a resposta SDP esperada, e a conexão morre depois com
           InvalidStateError, longe da causa. É assim no exemplo da documentação. */
        r = await fetch("https://api.openai.com/v1/realtime/calls", {
          method: "POST",
          headers: { Authorization: `Bearer ${j.segredo}`, "Content-Type": "application/sdp" },
          body: offer.sdp,
        });
      } catch {
        throw new Error("O serviço de voz não respondeu. Verifique a conexão e tente de novo.");
      }
      /* O status basta; o corpo do fornecedor, não.
         Interpolar `d.slice(0, 140)` aqui era o único ponto do arquivo onde
         texto de terceiro entrava numa mensagem de erro — e era o que obrigava
         o catch lá embaixo a descartar toda mensagem por precaução, engolindo
         junto as oito explicações escritas de propósito neste corpo. */
      if (!r.ok) {
        throw new Error(`O serviço de voz recusou a conexão (${r.status}). Tente de novo em instantes.`);
      }

      const answer = await r.text();
      if (!answer.startsWith("v=")) {
        throw new Error("A resposta do serviço de voz veio em formato inesperado. Tente de novo.");
      }

      /* A conexão precisa estar esperando a resposta. Se algo já a fechou —
         um Esc apressado, um clique duplo — aplicar a resposta aqui estoura
         com InvalidStateError, que não diz nada sobre a causa real. */
      if (conn.signalingState !== "have-local-offer") {
        throw new Error(`A conexão mudou de estado antes da resposta (${conn.signalingState}). Tente de novo.`);
      }

      if (morreu()) { try { conn.close(); } catch { /* já fechada */ } return; }
      await conn.setRemoteDescription({ type: "answer", sdp: answer });
    } catch (e) {
      const nome = e instanceof Error ? e.name : "";
      /**
       * A mensagem escrita acima é a que aparece.
       *
       * Este catch lia só `e.name` e descartava `e.message`. Como todo
       * `new Error(...)` tem `name === "Error"`, as oito explicações lançadas
       * neste corpo — origem insegura, rota ausente por deploy defasado, SDP
       * inválido, estado de conexão trocado — colapsavam todas na mesma frase
       * muda, e cada uma tem correção diferente. O VoiceAdit, no mesmo produto,
       * mostrava a de origem insegura por extenso: dois botões de voz lado a
       * lado com diagnósticos diferentes para a mesma causa.
       *
       * É seguro repassar porque nenhuma dessas mensagens carrega texto de
       * terceiro (o último ponto que carregava foi fechado logo acima) e porque
       * o render passa tudo por `guardError`, que troca por PUBLIC_ERROR
       * qualquer coisa com cheiro de cota, faturamento ou identidade. O filtro
       * existe justamente para permitir isto.
       */
      const msg =
        nome === "NotAllowedError"
          ? "Microfone bloqueado. Libere no navegador e, no macOS, em Ajustes do Sistema › Privacidade e Segurança › Microfone."
          : (e instanceof Error && e.message) || "A conversa por voz está indisponível no momento.";
      setErro(msg);
      setEstado("erro");
      desligar(msg);   // guarda no módulo: sobrevive à navegação como a sessão
    }
  }

  const ativo = estado === "ligado" || estado === "conectando";

  return (
    <>
      <button
        onClick={() => (ativo ? desligar() : ligar())}
        aria-pressed={ativo}
        aria-label={ativo ? "Encerrar conversa com o Adit" : "Conversar com o Adit"}
        title={ativo ? "Encerrar — Esc" : "Conversar com o Adit"}
        data-help="Conversa com o Adit|Conversa por voz em tempo real: fale por cima, interrompa, mude de assunto. O áudio vai direto do seu navegador ao serviço de voz. Os números nunca saem do modelo — toda pergunta sobre indicador vira uma consulta ao motor do cockpit, o mesmo que alimenta a tela. Esc encerra."
        className="chip w-9 h-9 grid place-items-center transition-all shrink-0"
        style={ativo ? {
          background: "linear-gradient(180deg,#E8FFA8,#A6DC49)",
          borderColor: "rgba(232,255,168,.6)",
          color: "#0C1A08",
          boxShadow: `inset 0 1px 0 rgba(255,255,255,.55), 0 6px 16px -8px ${alpha("var(--color-lime)", 60)}`,
        } : { color: "var(--color-ink-2)" }}
      >
        <Onda />
      </button>

      {montado && ativo && createPortal(
        <Flutuante estado={estado} falando={falando} onFechar={desligar} />,
        document.body,
      )}
      {erro && <span className="text-[11px] text-down max-w-xs">{guardError(erro)}</span>}
    </>
  );
}

/** Cinco barras de alturas desiguais — onda simétrica lê como equalizador parado. */
function Onda({ size = 17 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M3 11v2M7 8v8M11 4.5v15M15 8v8M19 11v2" />
    </svg>
  );
}

/**
 * O ícone flutuante enquanto a conversa está de pé.
 *
 * Quatro vezes o tamanho do botão, à deriva num círculo de poucos pixels. A
 * órbita é lenta e minúscula de propósito: precisa dizer "estou ouvindo" para
 * quem olha de relance, sem puxar o olho de quem está lendo um número. Movimento
 * grande aqui viraria distração permanente, porque a conversa pode durar minutos.
 */
function Flutuante({ estado, falando, onFechar }: { estado: Estado; falando: boolean; onFechar: () => void }) {
  return (
    <div
      style={{ position: "fixed", right: 34, bottom: 34, zIndex: 95, display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}
    >
      <button
        onClick={onFechar}
        aria-label="Encerrar conversa"
        title="Encerrar — Esc"
        className="grid place-items-center rounded-full orbita"
        style={{
          width: 68,
          height: 68,
          background: "linear-gradient(180deg,#E8FFA8,#A6DC49)",
          color: "#0C1A08",
          border: "1px solid rgba(232,255,168,.65)",
          boxShadow: falando
            ? `inset 0 1px 0 rgba(255,255,255,.6), 0 0 0 10px ${alpha("var(--color-lime)", 10)}, 0 14px 40px -12px ${alpha("var(--color-lime)", 70)}`
            : `inset 0 1px 0 rgba(255,255,255,.6), 0 10px 30px -14px ${alpha("var(--color-lime)", 55)}`,
          transition: "box-shadow 420ms ease",
        }}
      >
        <Onda size={30} />
      </button>

      <span
        className="chip px-2.5 py-1 text-[9.5px] font-semibold uppercase tracking-[0.16em] whitespace-nowrap"
        style={{ color: "var(--color-ink-2)" }}
      >
        {estado === "conectando" ? "conectando…" : falando ? "Adit falando" : "ouvindo · Esc encerra"}
      </span>
    </div>
  );
}
