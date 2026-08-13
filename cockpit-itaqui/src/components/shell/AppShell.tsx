"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { SCOPES } from "@/lib/analytics";
import { UNITS } from "@/lib/data";
import { HUBS, hrefFor } from "@/lib/nav";
import { Emblem } from "@/components/ui/Emblem";
import { Ambient } from "@/components/ui/Ambient";
import { Logo } from "./Logo";
import { CommandPalette } from "./CommandPalette";
import { LiveTicker } from "./LiveTicker";
import { ThemeToggle } from "./ThemeToggle";
import { HelpLayer } from "./HelpLayer";
import { Notifications } from "./Notifications";
import { VoiceLive } from "@/components/hubs/VoiceLive";
import { ScopeProvider, useScope, type Period } from "./ScopeContext";
import {
  IconGrid, IconChart, IconUsers, IconRefresh, IconWallet, IconOracle,
  IconSliders, IconShield,
} from "./Icons";
import { alpha } from "@/lib/theme";

const HUB_ICON: Record<string, ComponentType> = {
  visao: IconGrid,
  receita: IconChart,
  clientes: IconUsers,
  renovacoes: IconRefresh,
  caixa: IconWallet,
  oraculo: IconOracle,
  metodologia: IconShield,
};

const PERIODS: { id: Period; label: string; hint: string }[] = [
  { id: "mes", label: "Mês", hint: "último mês fechado" },
  { id: "trimestre", label: "Trimestre", hint: "três meses fechados" },
  { id: "ano", label: "Ano (YTD)", hint: "janeiro até o mês atual" },
  { id: "12m", label: "Últimos 12m", hint: "doze meses móveis" },
];

/* ------------------------------------------------------------------ trilho lateral */

/** O que cada assunto responde — usado pelo modo explicativo, no trilho e nas abas. */
const HUB_HELP: Record<string, string> = {
  visao: "A leitura de abertura: caixa do mês, o que decidir esta semana, composição do grupo e projeção. É a única tela que tenta caber inteira numa olhada.",
  receita: "De onde vem o faturamento e o que sobra dele. Receita contra orçado, margem por produto, desconto concedido e os produtos de alta receita com baixa contribuição.",
  clientes: "Quem sustenta o grupo e o quanto isso é arriscado. Carteira, concentração nos dez maiores, cross-sell entre unidades e as contas que pesam mais do que deveriam.",
  renovacoes: "O que está em jogo nos próximos meses. Contratos a vencer, probabilidade de renovação, expansão contra contração e o motivo declarado de cada perda.",
  caixa: "Se o dinheiro chega na hora. Cobertura do mês, projeção de treze semanas, aging da carteira vencida e quem está atrasando.",
  oraculo: "Perguntas em português sobre os números do cockpit. Responde pelo motor analítico local; a base é sintética e o aviso acompanha toda resposta.",
  metodologia: "Como cada indicador é calculado e de onde vem cada dado. É a tela que sustenta a discussão quando alguém questiona um número — por isso não tem recorte por unidade.",
};

/**
 * As três estrelas de IA ao lado do Oráculo.
 *
 * É a única peça da navegação que pisca, e é de propósito: o Oráculo é o único
 * assunto que responde em vez de mostrar. As estrelas entram em tempos
 * diferentes — 2,4s, 3,1s e 2,7s — para cintilarem fora de fase. Três pulsos
 * sincronizados leriam como aviso de erro; fora de fase, leem como respiração.
 */
function Sparkles({ active }: { active: boolean }) {
  return (
    <svg
      width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden
      style={{ color: active ? "#0C1A08" : "var(--color-lime)", flexShrink: 0 }}
    >
      <path className="sparkle" d="M12 2.6l1.5 4.4L18 8.5l-4.5 1.5L12 14.4l-1.5-4.4L6 8.5l4.5-1.5z" />
      <path className="sparkle" style={{ animationDuration: "3.1s", animationDelay: ".4s" }} d="M18.6 13.4l.8 2.3 2.3.8-2.3.8-.8 2.3-.8-2.3-2.3-.8 2.3-.8z" />
      <path className="sparkle" style={{ animationDuration: "2.7s", animationDelay: ".9s" }} d="M6.4 15.2l.6 1.8 1.8.6-1.8.6-.6 1.8-.6-1.8L4 17.6l1.8-.6z" />
    </svg>
  );
}

function Rail() {
  const { hub, scope } = useScope();
  const unit = scope === "grupo" ? null : scope;
  return (
    <nav className="hidden lg:flex flex-col items-center gap-3 w-[68px] shrink-0 pt-2">
      {HUBS.map((h) => {
        const active = h.id === hub.id;
        const Icon = HUB_ICON[h.id];
        return (
          <Link
            key={h.id}
            href={hrefFor(h, unit)}
            title={h.label}
            data-active={active}
            data-help={`${h.label}|${HUB_HELP[h.id] ?? ""}`}
            className="rail-btn w-[46px] h-[46px] grid place-items-center text-ink-2 data-[active=true]:text-[#0C1A08] group relative"
          >
            <Icon />
            <span className="pointer-events-none absolute left-[56px] whitespace-nowrap chip px-2.5 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink opacity-0 group-hover:opacity-100 transition-opacity z-50">
              {h.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

/* ------------------------------------------------------------------ assinatura em relevo */

/**
 * A assinatura de quem construiu.
 *
 * O equilíbrio aqui é fino: ela precisa ser legível para quem procura, e
 * invisível para quem não procura. Um CEO olhando o próprio cockpit não pode
 * ter a atenção puxada pelo nome de outra empresa.
 *
 * A solução não é cor, é relevo. O texto não tem cor própria — é gradiente
 * recortado com sombra de um lado e luz do outro, como gravação em metal. Ganha
 * definição pela forma, não por contraste. O filete de acento à esquerda é o
 * único traço colorido, e é fino o bastante para funcionar como pontuação em
 * vez de chamada.
 */
function StrategyMark() {
  return (
    <span
      className="flex items-center gap-2.5 select-none"
      aria-label="by Strategy Partners"
      data-help="Strategy Partners|Consultoria responsável pela construção deste cockpit — modelagem dos indicadores, motor analítico e desenho da interface. A assinatura fica em relevo, sem cor própria, para não competir com a marca do Grupo Itaqui."
    >
      <span
        aria-hidden
        className="block w-px h-7 shrink-0 rounded-full"
        style={{ background: `linear-gradient(180deg, transparent, ${alpha("var(--color-lime)", 45)} 45%, transparent)` }}
      />
      <span className="block text-right leading-[1.1]">
        <span className="block text-[7.5px] uppercase tracking-[0.42em] emboss">by</span>
        <span className="block text-[11px] font-semibold uppercase tracking-[0.22em] emboss">
          Strategy Partners
        </span>
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ barra superior */

function TopBar() {
  const { hub, scope } = useScope();
  const unit = scope === "grupo" ? null : scope;
  return (
    <header className="flex items-center justify-between gap-6 mb-5">
      {/* min-w-0 no grupo E na faixa de abas: sem os dois, os links com
          whitespace-nowrap impedem o flex de encolher e a faixa invade os
          controles da direita — era isso que punha o "?" por cima de
          "Metodologia". Faltando espaço, as abas rolam em vez de sobrepor. */}
      <div className="flex items-center gap-7 min-w-0 flex-1">
        <Logo />
        <div className="hidden xl:flex items-center gap-1.5 p-1.5 chip min-w-0 overflow-x-auto scroll-x-soft">
          {HUBS.map((h) => (
            <Link
              key={h.id}
              href={hrefFor(h, unit)}
              data-active={h.id === hub.id}
              data-help={`${h.label}|${HUB_HELP[h.id] ?? ""}`}
              className="tab-pill px-3.5 py-2 text-[11.5px] font-medium text-ink-2 data-[active=true]:text-[#0C1A08] whitespace-nowrap inline-flex items-center gap-1.5"
            >
              {h.short}
              {h.id === "oraculo" && <Sparkles active={h.id === hub.id} />}
            </Link>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <DisplayToggles />
        <ThemeToggle />
        <Notifications />
        <LogoutButton />
        <div
          className="hidden md:flex items-center gap-3 pl-3 border-l border-line"
          data-help="Sessão em uso|Quem está logado e com que alcance. O papel define o que a sessão enxerga: a diretoria vê o grupo inteiro, perfis de unidade veem apenas a própria. O recorte de unidade nos filtros nunca amplia esse alcance — só reduz."
        >
          <div
            className="w-9 h-9 rounded-full grid place-items-center text-[12px] font-semibold"
            style={{ background: "linear-gradient(150deg,#E8FFA8,#7FA524)", color: "#0C1A08" }}
          >
            GS
          </div>
          <div className="leading-tight">
            <div className="text-[12.5px] font-semibold text-ink">Gabriel de Souza</div>
            <div className="text-[10px] text-ink-3">CEO · Grupo Itaqui</div>
          </div>
        </div>
        <div className="hidden lg:block pl-3 border-l border-line">
          <StrategyMark />
        </div>
      </div>
    </header>
  );
}

function LogoutButton() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      onClick={async () => {
        if (busy) return;
        setBusy(true);
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
        window.location.href = "/login";
      }}
      title="Encerrar sessão"
      aria-label="Encerrar sessão"
      data-help="Encerrar sessão|Derruba o cookie de sessão no servidor e volta para a tela de entrada. O acesso exige senha e código de 6 dígitos do autenticador — não há sessão que sobreviva sem os dois."
      className="chip w-9 h-9 grid place-items-center text-ink-3 hover:text-down transition-colors"
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 17l5-5-5-5" /><path d="M20 12H9" /><path d="M12 20H6a2 2 0 01-2-2V6a2 2 0 012-2h6" />
      </svg>
    </button>
  );
}

/* ------------------------------------------------------------------ trilha */

function Breadcrumb() {
  const { hub, scope, win } = useScope();
  const current = SCOPES.find((s) => s.id === scope)!;
  return (
    <div className="flex items-center gap-2 mb-3 text-[10.5px] uppercase tracking-[0.16em] flex-wrap">
      <span className="text-ink-4">Cockpit</span>
      <span className="crumb-sep text-ink-4">›</span>
      <span className="text-ink-2 font-semibold">{hub.short}</span>
      <span className="crumb-sep text-ink-4">›</span>
      <span className="flex items-center gap-1.5 font-semibold" style={{ color: current.color }}>
        <span className="w-[6px] h-[6px] rounded-full" style={{ background: current.color, boxShadow: `0 0 8px ${current.color}` }} />
        {current.label}
      </span>
      <span className="crumb-sep text-ink-4">›</span>
      <span className="text-ink-4">{win.label}</span>
    </div>
  );
}

/**
 * O nome da unidade em foco, grande e quase apagado, no vão entre o texto e os
 * filtros.
 *
 * Não é informação nova — a trilha, o filtro e a faixa de unidades já dizem
 * onde você está. É orientação periférica: o tipo de sinal que o olho registra
 * sem ler, e que evita a leitura de um número do Distrito achando que é do
 * grupo. Por isso mora perto do limiar de percepção e usa a cor da própria
 * unidade, não o acento da marca.
 *
 * Fica atrás de tudo e não recebe mouse. Se disputar atenção com o dado, falhou.
 */
function ScopeWatermark() {
  const { scope } = useScope();
  const current = SCOPES.find((s) => s.id === scope)!;
  /* Uma palavra por linha. Em linha única, "Instituto Itaqui" com o
     entreletramento aberto não cabia no vão e era decepado nas duas pontas —
     virava "TITUTO ITA", que lê como defeito e não como marca-d'água. */
  const lines = current.label.split(" ");

  return (
    <div
      aria-hidden
      className="hidden xl:flex flex-1 items-center justify-center min-w-0 select-none pointer-events-none"
    >
      <span
        key={current.id}
        className="font-semibold uppercase text-center animate-rise"
        style={{
          fontSize: lines.length > 1 ? "clamp(18px, 2.2vw, 34px)" : "clamp(22px, 3.1vw, 46px)",
          letterSpacing: "0.14em",
          lineHeight: 1.05,
          color: alpha(current.color, 13),
          textShadow: `0 1px 0 ${alpha("var(--surf-hi)", 40)}`,
        }}
      >
        {lines.map((w) => (
          <span key={w} className="block">{w}</span>
        ))}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ filtros */

function FilterBar({ title, subtitle }: { title: string; subtitle: string }) {
  const { scope, setScope, period, setPeriod, dataset, win } = useScope();
  const [openScope, setOpenScope] = useState(false);
  const [openPeriod, setOpenPeriod] = useState(false);

  /* Menu que só fecha no próprio gatilho fica flutuando sobre o conteúdo
     enquanto o apresentador clica em outro lugar. Clicar fora e Esc fecham. */
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!openScope && !openPeriod) return;
    const fora = (e: MouseEvent) => {
      if (!caixa.current?.contains(e.target as Node)) { setOpenScope(false); setOpenPeriod(false); }
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();          // não deixa o Esc vazar e desligar o modo explicativo
      setOpenScope(false); setOpenPeriod(false);
    };
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc, true);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", esc, true);
    };
  }, [openScope, openPeriod]);
  const current = SCOPES.find((s) => s.id === scope)!;
  const months = dataset.months;
  const range = win.months === 1 ? months[win.to] : `${months[Math.max(0, win.from)]} → ${months[win.to]}`;

  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-[26px] font-semibold tracking-tight leading-none">
            <span className="text-ink">{title.split(" ")[0]} </span>
            <span className="text-gradient-lime">{title.split(" ").slice(1).join(" ")}</span>
          </h1>
          <span className="chip px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-ink-3">
            {dataset.asOf}
          </span>
        </div>
        <p className="text-[12.5px] text-ink-3 mt-2 max-w-2xl leading-relaxed">{subtitle}</p>
      </div>

      <ScopeWatermark />


      <div className="flex items-center gap-2.5 flex-wrap" ref={caixa}>
        <div className="relative">
          <button
            aria-expanded={openScope}
            aria-haspopup="listbox"
            onClick={() => { setOpenScope((v) => !v); setOpenPeriod(false); }}
            className="chip px-3.5 py-2.5 flex items-center gap-2.5 text-[11.5px] hover:border-lime/40 transition-colors"
          >
            <span className="w-[7px] h-[7px] rounded-full" style={{ background: current.color, boxShadow: `0 0 9px ${current.color}` }} />
            <span className="text-ink-3" data-help="Filtro de unidade|Recorta a tela inteira em uma das quatro empresas do grupo, ou consolida todas. Trocar de unidade mantém o assunto em que você está: se estiver em Clientes e escolher Distrito, abre Clientes do Distrito." >Unidade:</span>
            <span className="font-semibold text-ink">{current.label}</span>
            <span className="text-ink-4 text-[9px]">▾</span>
          </button>
          {openScope && (
            <div className="absolute right-0 top-[calc(100%+6px)] z-50 surface p-1 w-[194px]">
              {SCOPES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => { setScope(s.id); setOpenScope(false); }}
                  className={`w-full text-left px-2.5 py-[7px] rounded-[8px] text-[11.5px] flex items-center gap-2.5 transition-colors ${
                    s.id === scope ? "bg-lime/[0.09] text-ink font-medium" : "text-ink-2 hover:bg-lime/[0.05]"
                  }`}
                >
                  <span className="w-[6px] h-[6px] rounded-full shrink-0" style={{ background: s.color }} />
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* O período tem peso visual maior que a unidade, e é deliberado: ele
            reescreve todos os números da tela e é o controle que mais passa
            despercebido — trocá-lo sem notar a mudança faz duvidar do filtro.
            A borda lime permanente, o ponto aceso e o valor na cor de destaque
            dizem "isto está ativo" sem precisar de rótulo extra. */}
        <div className="relative">
          <button
            aria-expanded={openPeriod}
            aria-haspopup="listbox"
            onClick={() => { setOpenPeriod((v) => !v); setOpenScope(false); }}
            className="chip px-3.5 py-2.5 flex items-center gap-2.5 text-[11.5px] border-lime/35 hover:border-lime/60 transition-colors"
            style={{ background: `linear-gradient(180deg, ${alpha("var(--color-lime)", 7)}, transparent)` }}
          >
            <span className="w-[7px] h-[7px] rounded-full" style={{ background: "var(--color-lime)", boxShadow: "0 0 9px var(--color-lime)" }} />
            <span className="text-ink-3" data-help="Filtro de período|Define a janela de meses que alimenta todo o motor: receita, margens, churn, NRR, DSO, concentração e carteira. Mês compara com o mês anterior e com o mesmo mês do ano passado; trimestre e ano seguem a mesma lógica.">Período:</span>
            <span className="text-[12.5px] font-semibold text-lime">{PERIODS.find((p) => p.id === period)!.label}</span>
            <span className="text-[10px] text-ink-4 tnum hidden sm:inline">{range}</span>
            <span className="text-ink-4 text-[9px]">▾</span>
          </button>
          {/* rótulo e dica na mesma linha: em duas linhas o menu ficava com o
              dobro da altura para dizer a mesma coisa */}
          {openPeriod && (
            <div className="absolute right-0 top-[calc(100%+6px)] z-50 surface p-1 w-[222px]">
              {PERIODS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => { setPeriod(p.id); setOpenPeriod(false); }}
                  className={`w-full text-left px-2.5 py-[7px] rounded-[8px] flex items-baseline justify-between gap-2 transition-colors ${
                    p.id === period ? "bg-lime/[0.09] text-ink" : "text-ink-2 hover:bg-lime/[0.05]"
                  }`}
                >
                  <span className="text-[11.5px] font-medium whitespace-nowrap">{p.label}</span>
                  <span className="text-[9.5px] text-ink-4 truncate">{p.hint}</span>
                </button>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ ajustes de exibicao */

/**
 * Dois interruptores diretos, do tamanho do botão de tema e ao lado dele.
 *
 * Antes isso era um painel que abria embaixo dos filtros. Ocupava meia tela
 * para governar duas chaves, e o gesto de abrir-ler-clicar-fechar era mais
 * trabalho que a decisão merecia. Ligar ou desligar não precisa de painel:
 * precisa de um botão que já mostra, aceso ou apagado, em que estado está.
 */
/**
 * Selo da integração com o ChatGPT.
 *
 * Não é interruptor: a ponte existe no servidor e não se liga ou desliga daqui.
 * É estado, e por isso não tem aparência de botão pressionável — é um selo aceso
 * com o ponto de conexão pulsando, do mesmo jeito que um indicador de rede.
 *
 * Fica à esquerda dos controles porque pertence a outra categoria: os três
 * botões ao lado mudam o que esta tela mostra; este diz o que existe fora dela.
 *
 * Aparece só a partir de 2xl. Com as sete abas, os controles, tema, alertas,
 * configurações, sair e o bloco do usuário, a barra já estava no limite — o
 * selo empurrava tudo e passava por cima de "Metodologia". Selo é informação
 * de estado: some primeiro quando falta espaço.
 */
function OpenAiLink() {
  return (
    <span
      className="hidden lg:flex items-center gap-2 chip px-2 h-9 select-none shrink-0"
      data-help="Ponte com o ChatGPT|O cockpit expõe uma consulta autenticada que o ChatGPT do CEO usa para perguntar sobre os números daqui. A resposta sai do mesmo motor analítico da tela — uma fonte de número só, sem cópia paralela. A chave é individual e vive no servidor; este selo apenas mostra que a ponte está publicada."
      title="Conectado ao ChatGPT — o Oráculo responde consultas externas autenticadas"
    >
      {/* marca da OpenAI */}
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden style={{ color: "var(--color-ink-2)" }}>
        <path d="M22.28 9.82a5.98 5.98 0 00-.52-4.91 6.05 6.05 0 00-6.51-2.9A5.98 5.98 0 0010.72.02a6.05 6.05 0 00-5.77 4.19 5.98 5.98 0 00-4 2.9 6.05 6.05 0 00.74 7.1 5.98 5.98 0 00.51 4.9 6.05 6.05 0 006.52 2.9A5.98 5.98 0 0013.25 24a6.05 6.05 0 005.77-4.2 5.98 5.98 0 004-2.9 6.05 6.05 0 00-.74-7.08zM13.25 22.43a4.48 4.48 0 01-2.88-1.04l.14-.08 4.78-2.76a.79.79 0 00.4-.68v-6.74l2.02 1.17a.07.07 0 01.04.05v5.58a4.5 4.5 0 01-4.5 4.5zM3.6 18.3a4.47 4.47 0 01-.54-3.01l.14.09 4.78 2.76a.78.78 0 00.78 0l5.84-3.37v2.33a.08.08 0 01-.03.06L9.73 19.97a4.5 4.5 0 01-6.14-1.65zM2.34 7.9a4.48 4.48 0 012.34-1.97v5.68a.77.77 0 00.39.67l5.81 3.36-2.02 1.16a.07.07 0 01-.07 0L3.96 14a4.5 4.5 0 01-1.62-6.1zm16.6 3.86l-5.84-3.4 2.02-1.16a.07.07 0 01.07 0l4.83 2.79a4.49 4.49 0 01-.68 8.1v-5.67a.78.78 0 00-.4-.66zm2.01-3.02l-.14-.09-4.77-2.78a.78.78 0 00-.79 0L9.42 9.24V6.9a.07.07 0 01.03-.06l4.83-2.78a4.5 4.5 0 016.68 4.66zM8.32 12.87L6.3 11.7a.07.07 0 01-.04-.05V6.07a4.5 4.5 0 017.38-3.45l-.14.08L8.72 5.47a.79.79 0 00-.4.67zm1.1-2.37l2.6-1.5 2.61 1.5v3l-2.6 1.5-2.61-1.5z" />
      </svg>
      <span
        aria-hidden
        className="w-[6px] h-[6px] rounded-full pulse-dot"
        style={{ background: "var(--color-up)", boxShadow: "0 0 8px var(--color-up)" }}
      />
    </span>
  );
}

function DisplayToggles() {
  const { stickers, toggleStickers, tickers, toggleTickers, help, toggleHelp } = useScope();
  return (
    <div className="hidden sm:flex items-center gap-1.5">
      <OpenAiLink />
      <IconSwitch
        on={help}
        onToggle={toggleHelp}
        label={help ? "Sair do modo explicativo" : "Modo explicativo: o que é cada coisa"}
        data-help="Modo explicativo|Enquanto estiver aceso, passar o mouse sobre qualquer botão, indicador ou gráfico abre uma explicação curta do que ele é e por que está na tela. Sai com Esc."
      >
        <path d="M9.2 9a2.9 2.9 0 015.6 1c0 2-2.8 2.5-2.8 4.2" />
        <circle cx="12" cy="18" r="0.9" fill="currentColor" stroke="none" />
        <circle cx="12" cy="12" r="9.2" />
      </IconSwitch>
      <IconSwitch
        on={stickers}
        onToggle={toggleStickers}
        label={stickers ? "Ocultar ilustrações e texturas" : "Mostrar ilustrações e texturas"}
        data-help="Ilustrações e texturas|Liga e desliga a camada decorativa — dossel, malha topográfica e granulado. Nenhum número muda: só some o que está em volta deles. Útil para apresentar em projetor ou imprimir."
      >
        {/* folha — a mesma curva do dossel do ambiente */}
        <path d="M5 19c0-7 4.5-12 14-13 .5 7-3 13-9.5 13H5z" />
        <path d="M5 19c3-4 6-6.5 9.5-8" />
      </IconSwitch>
      <IconSwitch
        on={tickers}
        onToggle={toggleTickers}
        label={tickers ? "Ocultar as faixas de pulso e ação" : "Mostrar as faixas de pulso e ação"}
        data-help="Faixas de pulso e ação|As duas tarjas que correm no topo. PULSO traz os indicadores do grupo na janela escolhida; AÇÃO traz o que vence, o que está atrasado e quem responde por cada item. Some por inteiro quando desligado."
      >
        {/* duas faixas correndo — o próprio desenho do ticker */}
        <path d="M3 9h13M18 9h3M3 15h5M10 15h11" />
      </IconSwitch>
    </div>
  );
}

function IconSwitch({
  on, onToggle, label, children, ...rest
}: {
  on: boolean; onToggle: () => void; label: string; children: ReactNode;
} & Record<`data-${string}`, string | undefined>) {
  return (
    <button
      {...rest}
      onClick={onToggle}
      role="switch"
      aria-checked={on}
      aria-label={label}
      title={label}
      className="chip w-9 h-9 grid place-items-center transition-all duration-300"
      style={
        on
          ? {
              background: "linear-gradient(180deg,#E8FFA8,#A6DC49)",
              borderColor: "rgba(232,255,168,.6)",
              color: "#0C1A08",
              boxShadow: "inset 0 1px 0 rgba(255,255,255,.55), 0 6px 16px -8px rgb(var(--accent-rgb) / .55)",
            }
          : { color: "var(--color-ink-2)" }
      }
    >
      <svg
        width="15" height="15" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
      >
        {children}
      </svg>
    </button>
  );
}

/* ------------------------------------------------------------------ faixa de unidades */

function UnitStrip() {
  const { hub, scope } = useScope();

  /* Metodologia e governança valem para o grupo inteiro: não há recorte por
     unidade, e mostrar a faixa desabilitada seria pior do que não mostrar. */
  /* Busca e voz não pertencem à faixa de unidades — pertencem à tela. Antes
     esta saída antecipada levava as duas embora, e o ⌘K parecia morto
     justamente aqui, na única tela sem recorte por unidade. */
  if (!hub.unitHref) {
    return (
      <div className="flex items-center gap-2.5 mb-5">
        <div className="chip px-4 py-2.5 inline-flex items-center gap-2.5 shrink-0">
          <span className="w-[7px] h-[7px] rounded-full" style={{ background: "var(--color-lime)" }} />
          <span className="text-[11px] text-ink-2">
            Este assunto vale para o grupo inteiro — não há recorte por unidade.
          </span>
        </div>
        <div className="hidden lg:flex flex-1 justify-end pl-4 min-w-[220px] items-center gap-2">
          <CommandPalette wide />
          <VoiceLive scope={scope} />
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex items-center gap-2.5 mb-5 overflow-x-auto pb-1 scroll-x-soft"
      data-help="Faixa de unidades|Recorta o assunto atual em uma das quatro empresas, ou volta ao consolidado. Muda apenas o recorte: o assunto em que você está permanece o mesmo, e a URL carrega os dois eixos — então qualquer tela é compartilhável por link."
    >
      <Link
        href={hub.href}
        className="chip px-3 py-2 flex items-center gap-2 shrink-0 transition-all hover:-translate-y-[2px]"
        style={
          scope === "grupo"
            ? { borderColor: "rgba(209,249,92,.42)", boxShadow: "inset 0 1px 0 rgba(226,255,190,.10), 0 8px 20px -10px rgba(209,249,92,.55)" }
            : undefined
        }
      >
        <span
          className="w-[7px] h-[7px] rounded-full"
          style={{ background: "var(--color-lime)", boxShadow: scope === "grupo" ? "0 0 9px var(--color-lime)" : "none" }}
        />
        <span className={`text-[11.5px] font-medium ${scope === "grupo" ? "text-ink" : "text-ink-2"}`}>Grupo</span>
      </Link>

      <span className="w-px h-6 shrink-0" style={{ background: "var(--color-line)" }} />

      {UNITS.map((u) => {
        const active = scope === u.id;
        return (
          <Link
            key={u.id}
            href={hub.unitHref ? hub.unitHref(u.id) : hub.href}
            className="chip px-3.5 py-2 flex items-center gap-2.5 shrink-0 transition-all hover:-translate-y-[2px]"
            style={active ? { borderColor: `${alpha(u.color, 40)}`, boxShadow: `inset 0 1px 0 rgba(226,255,190,.10), 0 8px 20px -10px ${alpha(u.color, 53)}` } : undefined}
          >
            <Emblem unit={u.id} size={24} color={u.color} glow={active} />
            <span className={`text-[11.5px] font-medium ${active ? "text-ink" : "text-ink-2"}`}>{u.name}</span>
          </Link>
        );
      })}

      {/* A busca desce da barra superior para cá e cresce.
          Ali em cima ela disputava espaço com sete abas e seis botões; aqui
          ocupa a folga à direita das unidades, que sobrava vazia, e passa a ter
          largura de campo de verdade em vez de largura de ícone. */}
      {/* Busca e voz lado a lado: são as duas portas de entrada por pergunta —
          uma escrita, outra falada. O microfone aqui abre conversa em tempo
          real, que interrompe, troca de assunto e sobrevive à troca de tela.
          O do Oráculo é outra coisa — lá ele dita a pergunta. */}
      <div className="hidden lg:flex flex-1 justify-end pl-4 min-w-[220px] items-center gap-2">
        <CommandPalette wide />
        <VoiceLive scope={scope} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ moldura */

export function PageFrame({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const { tickers } = useScope();
  return (
    <>
      {/* mostra ou não mostra — as faixas nunca ficam paradas na tela,
          porque ticker parado é ruído ocupando espaço sem virar leitura */}
      <HelpLayer />
      {tickers && <LiveTicker />}
      <Breadcrumb />
      <FilterBar title={title} subtitle={subtitle} />
      <UnitStrip />
      {children}
      <footer className="mt-10 pt-5 border-t border-line flex flex-wrap items-center justify-between gap-3 text-[10px] uppercase tracking-[0.18em] text-ink-4">
        <span>© 2026 Grupo Itaqui · Cockpit de Gestão</span>
        <span className="flex items-center gap-2">
          Motor analítico operacional
          <span className="w-[6px] h-[6px] rounded-full bg-up pulse-dot" />
        </span>
      </footer>
    </>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();

  // A tela de login tem moldura própria — não carrega shell nem dataset.
  if (path === "/login") return <>{children}</>;

  return (
    <ScopeProvider>
      <div className="app-bg" />
      <Ambient />
      <div className="app-grain" />
      <div className="relative z-10 min-h-screen px-4 md:px-7 py-6">
        <div className="max-w-[1560px] mx-auto">
          <TopBar />
          <div className="flex gap-6">
            <Rail />
            <main className="flex-1 min-w-0">{children}</main>
          </div>
        </div>
      </div>
    </ScopeProvider>
  );
}

export { useScope };
