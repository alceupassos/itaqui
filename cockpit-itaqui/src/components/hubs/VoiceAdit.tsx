"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { HUBS, hrefFor, hubFromPath } from "@/lib/nav";
import { UNITS } from "@/lib/data";
import type { Scope } from "@/lib/analytics";
import type { UnitId } from "@/lib/types";
import { alpha } from "@/lib/theme";
import { guardError } from "@/lib/guard";
import { useScope } from "@/components/shell/ScopeContext";

/**
 * Conversa por voz com o Adit.
 *
 * O fluxo é: microfone → transcrição no próprio navegador → motor do cockpit →
 * síntese de voz → alto-falante. O reconhecimento usa a API nativa do navegador
 * em vez de mandar o áudio para fora: é instantâneo, não custa por minuto e a
 * voz do CEO não sai da máquina dele. Só o texto da pergunta trafega.
 *
 * Quem responde é sempre o motor do cockpit. A camada externa é exclusivamente
 * som — trocar de fornecedor de voz amanhã não muda um número.
 */

type Phase = "parado" | "ouvindo" | "pensando" | "falando";

/**
 * Desiste da síntese remota depois da primeira recusa definitiva.
 *
 * Escopo de módulo, e não estado do componente, pelo mesmo motivo que a sessão
 * do VoiceLive mora fora dele: o VoiceAdit desmonta e remonta a cada troca de
 * tela, e um estado interno esqueceria a recusa exatamente onde ela importa —
 * em conversa contínua, cada pergunta gastaria uma ida ao servidor para receber
 * de volta o mesmo 503.
 *
 * Só falha definitiva marca aqui: sem chave e sem cota não passam sozinhas. Uma
 * falha transitória (rede, 5xx do fornecedor) deixa a próxima pergunta tentar.
 */
let ttsRemotoMorto = false;

/* A API de reconhecimento não está nos tipos padrão do DOM. */
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

export function VoiceAdit({
  scope, onTranscript, compact = false, continuo = false,
}: {
  scope: Scope;
  onTranscript?: (q: string, a: string) => void;
  /** só o botão, sem rótulo — para caber ao lado da busca */
  compact?: boolean;
  /** conversa contínua: ao terminar de falar, o microfone reabre sozinho */
  continuo?: boolean;
}) {
  const [phase, setPhase] = useState<Phase>("parado");
  const [heard, setHeard] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const rec = useRef<SpeechRecognitionLike | null>(null);
  const ctx = useRef<AudioContext | null>(null);
  const fonte = useRef<AudioBufferSourceNode | null>(null);
  /* Em conversa contínua o ciclo se re-arma sozinho. Guardado em ref, e não em
     estado, porque quem lê é um callback de áudio criado antes do próximo
     render — com estado ele leria o valor velho e a conversa pararia sozinha. */
  const loop = useRef(false);
  const router = useRouter();
  const pathname = usePathname();
  /* A janela em vigor viaja com a pergunta: a fala tem que sair do mesmo
     recorte que a tela está mostrando. */
  const { period } = useScope();
  const currentHub = hubFromPath(pathname);

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) { setSupported(false); return; }
    const r = new Ctor();
    r.lang = "pt-BR";
    r.continuous = false;
    r.interimResults = true;
    rec.current = r;
    return () => { try { r.stop(); } catch { /* já parado */ } };
  }, []);

  /**
   * Comando de navegação antes de virar pergunta.
   *
   * "Abrir caixa", "vai para clientes do distrito", "me mostra renovações" —
   * tudo que for pedido de ir a algum lugar é resolvido aqui e nem chega ao
   * motor. Assunto e unidade são procurados de forma independente, então
   * "clientes do distrito" leva aos dois eixos de uma vez, e dizer só uma
   * unidade troca o recorte mantendo o assunto atual — a mesma regra que vale
   * para o clique.
   */
  function tentarNavegar(fala: string): boolean {
    const t = fala.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const pedido = /\b(abrir?|abre|ir|vai|va|mostra|mostrar|leva|levar|navega|voltar?|ver)\b/.test(t);

    const hub = HUBS.find((h) => {
      const k = h.short.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      return t.includes(k) || (h.id === "visao" && /\bceo\b|consolidad/.test(t));
    });
    const unidade = UNITS.find((u) => {
      const nome = u.name.toLowerCase().replace(/^it /, "");
      return t.includes(nome) || t.includes(u.short.toLowerCase());
    });
    const grupo = /\bgrupo\b|consolidad/.test(t);

    // sem verbo de comando, só aceita se o nome vier praticamente sozinho —
    // senão "como está o caixa do distrito?" viraria navegação em vez de pergunta
    if (!pedido && t.split(/\s+/).length > 3) return false;
    if (!hub && !unidade && !grupo) return false;

    const alvo = hub ?? currentHub;
    const escopo: UnitId | null = unidade ? unidade.id : grupo ? null : (scope === "grupo" ? null : scope);
    router.push(hrefFor(alvo, alvo.unitHref ? escopo : null));
    setPhase("parado");
    setHeard("");
    if (loop.current) setTimeout(() => { if (loop.current) ouvir(); }, 600);
    return true;
  }

  async function responder(pergunta: string) {
    if (tentarNavegar(pergunta)) return;
    setPhase("pensando");
    setErro(null);

    // A resposta escrita vem primeiro e é entregue à tela antes de qualquer
    // tentativa de áudio: se a voz falhar, o conteúdo já está lá.
    let falado = "";
    try {
      const res = await fetch("/api/oracle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        /* Sem a prosa opcional. Ela entra como `body[0]` na resposta, e a fala
           logo abaixo é montada com `body.slice(0, 2)` — com ela ligada o Adit
           leria um parágrafo de até 1400 caracteres no lugar de uma resposta,
           depois de esperar por ele. Na tela do Oráculo a narrativa continua. */
        body: JSON.stringify({ question: pergunta, scope, periodo: period, narrativa: false }),
      });
      const j = await res.json();
      if (!res.ok || j.error) throw new Error(j.error || `consulta falhou (${res.status})`);

      falado = [j.headline, ...(j.body ?? []).slice(0, 2), j.recommendation].filter(Boolean).join(". ");
      onTranscript?.(pergunta, falado);
    } catch {
      setErro("Não consegui consultar o motor.");
      setPhase("parado");
      return;
    }

    /**
     * A partir daqui é só som, e som que falha não vira mensagem na tela.
     *
     * A resposta escrita já foi entregue acima. Se a síntese não vier, o que o
     * usuário perde é a fala — e dizer a ele por que ela não veio significaria
     * falar de conta e de cota, que é justamente o que o `guard.ts` proíbe. Por
     * isso todo caminho de falha aqui termina em "parado" e mais nada: quem
     * precisa da causa lê `/api/voice/health` ou o log do servidor.
     *
     * Calar não pode significar parar. Em conversa contínua quem reabre o
     * microfone é o `onended` do áudio — que não acontece quando não há áudio.
     * Sem `mudo()` aqui, a primeira falha de síntese encerraria a conversa por
     * inteiro, e o sintoma seria um botão aceso que não escuta mais.
     */
    if (ttsRemotoMorto) { mudo(); return; }

    try {
      const tts = await fetch("/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texto: falado }),
      });

      if (!tts.ok) {
        /* `motivo` é enum fechado do servidor. Sem cota e sem chave não se
           resolvem sozinhos — insistir a cada pergunta seria gastar uma ida ao
           servidor para receber o mesmo 503. Já `falha` é transitória: a
           próxima pergunta tenta de novo. */
        const j = await tts.json().catch(() => ({} as { motivo?: string }));
        if (j.motivo === "sem-cota" || j.motivo === "sem-chave") ttsRemotoMorto = true;
        mudo();
        return;
      }

      const bytes = await tts.arrayBuffer();
      // MP3 válido não cabe em 500 bytes: o que chega abaixo disso é corpo de
      // erro que escapou com status 200, não áudio.
      if (bytes.byteLength < 500) { mudo(); return; }

      await tocar(bytes);
      setPhase("falando");
    } catch {
      mudo();
    }
  }

  /**
   * Encerra o turno sem ter falado, mantendo a conversa de pé.
   *
   * Mesmo re-armar do `src.onended` em `tocar()`, e a pausa existe pelo mesmo
   * motivo lá: dar tempo do estado assentar antes do microfone reabrir.
   */
  function mudo() {
    setPhase("parado");
    if (loop.current) setTimeout(() => { if (loop.current) ouvir(); }, 450);
  }

  /**
   * Toca pela Web Audio API, não por um elemento `<audio>`.
   *
   * O elemento foi a origem de três erros seguidos: política de autoplay,
   * decodificador preso à fonte anterior, e recusa de decodificar MP3 vindo de
   * blob URL no Safari. São três sintomas do mesmo problema de fundo — o
   * `<audio>` decide sozinho quando e o que decodifica, e cada navegador decide
   * diferente.
   *
   * `decodeAudioData` inverte isso: a decodificação é explícita, acontece antes
   * de qualquer tentativa de tocar, e falha com um erro que diz respeito só ao
   * áudio. E o contexto, uma vez retomado dentro de um gesto, fica autorizado
   * para sempre — não há elemento novo para o navegador desconfiar.
   */
  async function tocar(bytes: ArrayBuffer) {
    const Ctx = (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
    if (!Ctx) throw new Error("Este navegador não suporta reprodução de áudio.");

    if (!ctx.current) ctx.current = new Ctx();
    const c = ctx.current;
    if (c.state === "suspended") await c.resume();

    let buffer: AudioBuffer;
    try {
      buffer = await c.decodeAudioData(bytes.slice(0));
    } catch {
      throw new Error("O áudio chegou corrompido do servidor.");
    }

    fonte.current?.stop();
    const src = c.createBufferSource();
    src.buffer = buffer;
    src.connect(c.destination);
    src.onended = () => {
      setPhase("parado");
      // conversa contínua: reabre o microfone depois de uma pausa curta, para
      // não capturar o rabo do próprio áudio
      if (loop.current) setTimeout(() => { if (loop.current) ouvir(); }, 450);
    };
    fonte.current = src;
    src.start();
  }

  /**
   * Destrava o áudio no gesto do clique.
   *
   * O navegador só deixa tocar áudio a partir de uma ação do usuário. Como a
   * fala do Adit só chega depois de duas chamadas de rede, o gesto original já
   * expirou quando `play()` é chamado — e o Safari devolve NotAllowedError,
   * que é exatamente o erro que aparecia: o áudio existia, o navegador é que
   * recusava tocar.
   *
   * A saída é destravar um elemento de áudio agora, dentro do clique, tocando
   * um silêncio de um quadro. O elemento fica autorizado para o resto da
   * sessão, e depois é só trocar a fonte.
   */
  function destravarAudio() {
    const Ctx = (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
    if (!Ctx) return;
    if (!ctx.current) ctx.current = new Ctx();
    // retomar dentro do gesto e o que autoriza o contexto para o resto da sessao
    if (ctx.current.state === "suspended") ctx.current.resume().catch(() => {});
  }


  /**
   * Aquece a permissão do microfone — e nunca bloqueia.
   *
   * Esta função já foi um portão, e foi um erro: o próprio SpeechRecognition
   * pede permissão sozinho, então exigir `getUserMedia` antes criou um segundo
   * caminho de autorização que falha por motivos que não são negação. O mais
   * traiçoeiro é a origem insegura — servido por IP de rede local, e não por
   * localhost, o `navigator.mediaDevices` simplesmente não existe, o acesso
   * estoura com TypeError e a mensagem acusava o usuário de ter negado algo
   * que ninguém chegou a perguntar.
   *
   * Agora ela apenas tenta antecipar o prompt. Só uma negação explícita vira
   * erro; qualquer outra falha deixa o reconhecimento seguir e tentar por conta.
   */
  async function aquecerMicrofone(): Promise<"ok" | "negado" | "indefinido"> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      return "indefinido";
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
      return "ok";
    } catch (e) {
      return e instanceof Error && e.name === "NotAllowedError" ? "negado" : "indefinido";
    }
  }

  async function alternar() {
    if (phase === "falando") { loop.current = false; try { fonte.current?.stop(); } catch { /* ja parou */ } setPhase("parado"); return; }
    if (phase === "ouvindo") { loop.current = false; rec.current?.stop(); return; }
    if (phase === "pensando") return;

    destravarAudio(); // precisa acontecer dentro do gesto do clique

    /* Origem insegura é o único caso que impede de verdade: sem contexto seguro
       as APIs de mídia não existem e não há o que tentar. */
    if (!window.isSecureContext) {
      setErro(
        `Voz exige origem segura. Este endereço (${window.location.host}) não é considerado seguro pelo navegador — abra por localhost:3000, ou use HTTPS.`,
      );
      return;
    }

    /* Daqui para baixo, nunca bloqueia.
       A permissão do microfone tem duas camadas e a de baixo é invisível: o
       macOS precisa liberar o navegador em Ajustes do Sistema › Privacidade e
       Segurança › Microfone. Se essa estiver negada, `getUserMedia` devolve
       NotAllowedError sem que nenhum aviso apareça no navegador — idêntico a
       uma negação de site. Tratar isso como veto travava o botão numa causa
       que o usuário não vê e que eu não tenho como distinguir daqui.
       Então tentamos assim mesmo: o reconhecimento tem o próprio relato de
       erro, mais específico, e é ele quem deve falar. */
    const mic = await aquecerMicrofone();
    if (mic === "negado") {
      setErro(
        "Microfone bloqueado. São dois lugares: no Chrome, o ícone à esquerda da barra de endereço › Microfone › Permitir; e no macOS, Ajustes do Sistema › Privacidade e Segurança › Microfone › ative o navegador. A segunda costuma ser a esquecida.",
      );
      // segue mesmo assim — a negação pode ser de uma sessão anterior
    }

    loop.current = continuo;
    ouvir();
  }

  function ouvir() {
    const r = rec.current;
    if (!r) return;
    setHeard("");
    setErro(null);
    setPhase("ouvindo");

    r.onresult = (e) => {
      const txt = Array.from(e.results).map((x) => x[0].transcript).join("");
      setHeard(txt);
    };
    r.onerror = (ev?: { error?: string }) => {
      loop.current = false;
      setPhase("parado");
      /* O evento traz o motivo em `error`. Sem ler esse campo, uma falha de rede
         do serviço de transcricao e uma permissao negada davam a mesma mensagem,
         e so uma das duas o usuario consegue resolver. */
      const causa = ev?.error ?? "";
      setErro(
        causa === "not-allowed" || causa === "service-not-allowed"
          ? "O microfone está bloqueado para este endereço. No Chrome, ícone à esquerda da barra de endereço › Microfone › Permitir."
          : causa === "no-speech"
            ? "Não ouvi nada. Clique e fale logo em seguida."
            : causa === "audio-capture"
              ? "Nenhum microfone encontrado. Verifique o dispositivo de entrada do sistema."
              : causa === "network"
                ? "O serviço de transcrição do navegador não respondeu. Tente de novo."
                : "Não consegui ouvir. Tente de novo.",
      );
    };
    r.onend = () => {
      setHeard((t) => {
        if (t.trim()) responder(t.trim());
        else setPhase("parado");
        return t;
      });
    };
    try { r.start(); } catch { setPhase("parado"); }
  }

  if (!supported) return null;

  const LABEL: Record<Phase, string> = {
    parado: continuo ? "Conversar com o Adit" : "Falar com o Adit",
    ouvindo: "Ouvindo — pare de falar para enviar",
    pensando: "Consultando o motor…",
    falando: continuo ? "Adit falando — clique para encerrar" : "Adit está falando",
  };
  const active = phase !== "parado";

  return (
    <div className="flex items-center gap-3 flex-wrap">
      <button
        onClick={alternar}
        aria-label={LABEL[phase]}
        title={LABEL[phase]}
        data-help={continuo
          ? "Conversa com o Adit|Conversa contínua por voz: fale, ouça a resposta e o microfone reabre sozinho para a próxima pergunta, até você encerrar. A transcrição acontece no próprio navegador — sua voz não sai da máquina, só o texto trafega. Quem responde é o motor do cockpit."
          : "Falar com o Adit|Uma pergunta por vez. O microfone é transcrito no próprio navegador — sua voz não sai da máquina, só o texto da pergunta. Quem responde é o motor do cockpit; a camada externa faz apenas a síntese do áudio."}
        className={compact
          ? "chip w-9 h-9 grid place-items-center transition-all shrink-0"
          : "chip px-4 py-2.5 flex items-center gap-2.5 text-[12px] transition-all"}
        style={
          active
            ? {
                background: "linear-gradient(180deg,#E8FFA8,#A6DC49)",
                borderColor: "rgba(232,255,168,.6)",
                color: "#0C1A08",
                boxShadow: `inset 0 1px 0 rgba(255,255,255,.55), 0 8px 22px -10px ${alpha("var(--color-lime)", 60)}`,
              }
            : { color: "var(--color-ink-2)" }
        }
      >
        {phase === "ouvindo" ? (
          <span className="flex items-end gap-[2px] h-[15px]" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className="w-[2.5px] rounded-full"
                style={{ background: "currentColor", height: 5, animation: `vu 780ms ease-in-out ${i * 130}ms infinite` }}
              />
            ))}
          </span>
        ) : (
          /* Onda sonora — o desenho que hoje significa "voz" em qualquer
             assistente. O microfone virou ícone de gravação; a onda diz
             conversa. As barras têm alturas desiguais porque onda simétrica
             lê como equalizador parado. */
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M3 11v2M7 8v8M11 4.5v15M15 8v8M19 11v2" />
          </svg>
        )}
        {!compact && <span className="font-medium">{LABEL[phase]}</span>}
      </button>

      {heard && phase !== "parado" && (
        <span className="text-[11.5px] text-ink-3 italic max-w-md truncate">“{heard}”</span>
      )}
      {erro && <span className="text-[11px] text-down">{guardError(erro)}</span>}
    </div>
  );
}
