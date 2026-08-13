"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { generateAlerts, type Alert, type Severity } from "@/lib/oracle";
import { fmtCompact } from "@/lib/format";
import { alpha } from "@/lib/theme";
import { useScope } from "./ScopeContext";

/**
 * Central de avisos e suas configurações.
 *
 * São dois botões com papéis distintos, e a separação é deliberada. O sino é
 * interruptor: mostra quantos alertas existem e liga ou desliga a entrada dos
 * cards. A engrenagem é regra: com que frequência aparecem, quanto tempo ficam
 * e quais severidades merecem interromper.
 *
 * Ligar e configurar são decisões de momentos diferentes — a primeira acontece
 * todo dia, a segunda uma vez. Misturar as duas obrigaria a atravessar um painel
 * de ajustes para fazer o gesto mais frequente.
 *
 * Vem desligado por padrão. Notificação que se autoriza sozinha é interrupção,
 * não aviso.
 */

const KEY = "itq-notif";

const SEVERITIES: { id: Severity; label: string; color: string }[] = [
  { id: "critico", label: "Críticos", color: "var(--color-down)" },
  { id: "atencao", label: "Atenção", color: "var(--color-warn)" },
  { id: "oportunidade", label: "Oportunidades", color: "var(--color-lime)" },
  { id: "positivo", label: "Positivos", color: "var(--color-up)" },
];

const EVERY = [1, 5, 15, 30];
/* Tempo na tela. Cinco segundos bastavam para ver que havia um aviso, não para
   ler título, detalhe, responsável e valor e decidir se aquilo muda a semana. */
const DWELL = [6, 10, 16];

interface Config {
  on: boolean;
  every: number;   // minutos entre um card e o próximo
  dwell: number;   // segundos na tela
  sev: Severity[]; // o que tem direito de interromper
}

const DEFAULT: Config = { on: false, every: 5, dwell: 10, sev: ["critico", "atencao"] };

const TONE: Record<Severity, string> = {
  critico: "var(--color-down)",
  atencao: "var(--color-warn)",
  oportunidade: "var(--color-lime)",
  positivo: "var(--color-up)",
};

const KIND_LABEL: Record<Alert["kind"], string> = {
  vencimento: "Vencimento", inadimplencia: "Inadimplência",
  renovacao: "Renovação", churn: "Churn", meta: "Meta",
};

export function Notifications() {
  const { dataset: d, scope } = useScope();
  const [cfg, setCfg] = useState<Config>(DEFAULT);
  const [openCfg, setOpenCfg] = useState(false);
  const [shown, setShown] = useState<Alert | null>(null);
  const [mounted, setMounted] = useState(false);
  const [peek, setPeek] = useState(false);          // lista ao passar o mouse
  const [detail, setDetail] = useState<Alert | null>(null); // modal do item clicado
  const idx = useRef(0);

  useEffect(() => {
    setMounted(true);
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setCfg({ ...DEFAULT, ...JSON.parse(raw) });
    } catch { /* segue com o padrão */ }
  }, []);

  const save = (next: Partial<Config>) =>
    setCfg((c) => {
      const v = { ...c, ...next };
      try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* ignora */ }
      return v;
    });

  const all = useMemo(() => generateAlerts(d, scope), [d, scope]);
  const queue = useMemo(() => all.filter((a) => cfg.sev.includes(a.severity)), [all, cfg.sev]);

  useEffect(() => {
    if (!cfg.on || queue.length === 0) { setShown(null); return; }
    let hide: ReturnType<typeof setTimeout>;
    const pop = () => {
      // revezamento circular: cada alerta tem a sua vez, na ordem
      setShown(queue[idx.current % queue.length]);
      idx.current += 1;
      hide = setTimeout(() => setShown(null), cfg.dwell * 1000);
    };
    const first = setTimeout(pop, 1200); // logo após ligar, para confirmar que funcionou
    const every = setInterval(pop, cfg.every * 60_000);
    return () => { clearTimeout(first); clearTimeout(hide); clearInterval(every); };
  }, [cfg.on, cfg.every, cfg.dwell, queue]);

  return (
    <>
      {/* ---------------------------------------------------------- sino */}
      <div className="relative" onMouseEnter={() => setPeek(true)} onMouseLeave={() => setPeek(false)}>
      <button
        onClick={() => save({ on: !cfg.on })}
        role="switch"
        aria-checked={cfg.on}
        aria-label={cfg.on ? "Desligar avisos" : "Ligar avisos"}
        title={cfg.on ? `Avisos ligados — 1 card a cada ${cfg.every} min` : `${queue.length} alertas · ligar avisos`}
        data-help={`Avisos|${queue.length} alertas selecionados para a unidade em foco, de ${all.length} abertos. Ligado, um card entra pela direita, fica ${cfg.dwell} segundos e sai, revezando entre eles a cada ${cfg.every} minutos. Este botão só liga e desliga — as regras ficam na engrenagem ao lado.`}
        className="chip w-9 h-9 grid place-items-center transition-all relative"
        style={cfg.on ? ON_STYLE : { color: "var(--color-ink-2)" }}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8.6a6 6 0 10-12 0c0 5.2-2 6.8-2 6.8h16s-2-1.6-2-6.8" />
          <path d="M13.7 19.4a2 2 0 01-3.4 0" />
        </svg>
        {queue.length > 0 && (
          <span
            className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-[3px] rounded-full grid place-items-center text-[9px] font-bold tnum"
            style={{
              background: "var(--color-down)", color: "#fff",
              boxShadow: `0 0 0 2px var(--surf-c), 0 2px 6px ${alpha("var(--color-down)", 55)}`,
            }}
          >
            {queue.length > 99 ? "99+" : queue.length}
          </span>
        )}
      </button>

        {/* Lista ao passar o mouse: só os tópicos.
            Aqui a pessoa está varrendo, não lendo — o que ela precisa é
            decidir qual item merece atenção. O detalhe vem no clique. */}
        {peek && queue.length > 0 && (
          <div className="absolute right-0 top-[calc(100%+8px)] z-[60] surface p-1.5 w-[300px]">
            <div className="flex items-baseline justify-between px-2 pb-1.5">
              <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-ink-4">
                Alertas abertos
              </span>
              <span className="text-[9.5px] text-ink-4 tnum">{queue.length} de {all.length}</span>
            </div>
            <div className="max-h-[300px] overflow-auto">
              {queue.map((a) => (
                <button
                  key={a.id}
                  onClick={() => { setDetail(a); setPeek(false); }}
                  className="w-full text-left px-2 py-2 rounded-[8px] flex items-start gap-2.5 transition-colors hover:bg-[var(--hover)]"
                >
                  <span
                    className="w-[6px] h-[6px] rounded-full shrink-0 mt-[5px]"
                    style={{ background: TONE[a.severity] }}
                  />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[11.5px] text-ink leading-snug truncate">{a.title}</span>
                    <span className="block text-[9.5px] text-ink-4 mt-0.5">{KIND_LABEL[a.kind]}</span>
                  </span>
                  {a.value > 0 && (
                    <span className="text-[11px] font-semibold tnum shrink-0 mt-[1px]" style={{ color: TONE[a.severity] }}>
                      {fmtCompact(a.value)}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ---------------------------------------------------- engrenagem */}
      <div className="relative">
        <button
          onClick={() => setOpenCfg((v) => !v)}
          aria-expanded={openCfg}
          aria-label="Configurações de avisos"
          title="Configurações de avisos"
          data-help="Configurações de avisos|Define as regras: de quanto em quanto tempo um card aparece, quantos segundos fica na tela e quais severidades têm direito de interromper. O padrão só deixa passar críticos e atenção — oportunidade e resultado positivo são leitura, não interrupção."
          className="chip w-9 h-9 grid place-items-center transition-colors"
          style={{ color: openCfg ? "var(--color-lime)" : "var(--color-ink-2)" }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3.1" />
            <path d="M19.4 15a1.6 1.6 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.6 1.6 0 00-1.8-.3 1.6 1.6 0 00-1 1.5V21a2 2 0 11-4 0v-.1A1.6 1.6 0 008 19.4a1.6 1.6 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.6 1.6 0 00.3-1.8 1.6 1.6 0 00-1.5-1H2a2 2 0 110-4h.1A1.6 1.6 0 003.6 8a1.6 1.6 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.6 1.6 0 001.8.3H8a1.6 1.6 0 001-1.5V2a2 2 0 114 0v.1a1.6 1.6 0 001 1.5 1.6 1.6 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.6 1.6 0 00-.3 1.8V8a1.6 1.6 0 001.5 1H22a2 2 0 110 4h-.1a1.6 1.6 0 00-1.5 1z" />
          </svg>
        </button>

        {openCfg && (
          <div className="absolute right-0 top-[calc(100%+8px)] z-[60] surface p-3 w-[268px]">
            <div className="text-[9px] font-semibold uppercase tracking-[0.2em] text-ink-4 px-0.5 pb-2.5">
              Avisos
            </div>

            <Row label="A cada">
              {EVERY.map((v) => (
                <Pick key={v} on={cfg.every === v} onClick={() => save({ every: v })}>{v}m</Pick>
              ))}
            </Row>

            <Row label="Fica na tela">
              {DWELL.map((v) => (
                <Pick key={v} on={cfg.dwell === v} onClick={() => save({ dwell: v })}>{v}s</Pick>
              ))}
            </Row>

            <div className="pt-2.5 mt-1 border-t border-line">
              <div className="text-[10px] text-ink-4 mb-2 px-0.5">O que pode interromper</div>
              <div className="flex flex-wrap gap-1.5">
                {SEVERITIES.map((s) => {
                  const on = cfg.sev.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      onClick={() => save({ sev: on ? cfg.sev.filter((x) => x !== s.id) : [...cfg.sev, s.id] })}
                      aria-pressed={on}
                      className="px-2 py-1 rounded-[7px] text-[10.5px] flex items-center gap-1.5 transition-colors"
                      style={{
                        background: on ? alpha(s.color, 14) : "transparent",
                        border: `1px solid ${on ? alpha(s.color, 42) : "var(--chip-border)"}`,
                        color: on ? "var(--color-ink)" : "var(--color-ink-4)",
                      }}
                    >
                      <span className="w-[5px] h-[5px] rounded-full" style={{ background: on ? s.color : "var(--color-ink-4)" }} />
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="text-[10px] text-ink-4 leading-relaxed pt-2.5 mt-1 border-t border-line">
              {queue.length} de {all.length} alertas passam por este filtro. Intervalo curto demais
              faz o aviso virar papel de parede — e o primeiro que se deixa de ver costuma ser o
              que importava.
            </p>
          </div>
        )}
      </div>

      {mounted && shown && createPortal(
        <NotificationCard alert={shown} dwell={cfg.dwell} onClose={() => setShown(null)} />,
        document.body,
      )}

      {mounted && detail && createPortal(
        <AlertModal alert={detail} onClose={() => setDetail(null)} />,
        document.body,
      )}
    </>
  );
}

/** Detalhe completo do alerta escolhido na lista. */
function AlertModal({ alert, onClose }: { alert: Alert; onClose: () => void }) {
  const tone = TONE[alert.severity];
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[16vh] px-4"
      style={{ background: "rgba(4,7,5,.72)", backdropFilter: "blur(6px)" }}
      onClick={onClose}
    >
      <div className="brief-panel w-full max-w-[460px]" onClick={(e) => e.stopPropagation()}>
        <div className="surface filament p-5" style={{ borderColor: alpha(tone, 34) }}>
          <div className="flex items-start justify-between gap-3 mb-3">
            <span className="flex items-center gap-2">
              <span className="w-[7px] h-[7px] rounded-full pulse-dot" style={{ background: tone, boxShadow: `0 0 9px ${tone}` }} />
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.2em]" style={{ color: tone }}>
                {KIND_LABEL[alert.kind]}
              </span>
            </span>
            <button onClick={onClose} aria-label="Fechar" className="text-ink-4 hover:text-ink transition-colors text-[15px] leading-none">×</button>
          </div>

          <h3 className="text-[15px] font-semibold text-ink leading-snug mb-2.5">{alert.title}</h3>
          <p className="text-[12.5px] text-ink-2 leading-relaxed">{alert.detail}</p>

          <div className="mt-4 pt-3.5 border-t border-line grid grid-cols-2 gap-3">
            <div>
              <div className="text-[9px] uppercase tracking-[0.16em] text-ink-4 mb-1">Responsável</div>
              <div className="text-[12px] text-ink">{alert.owner}</div>
            </div>
            {alert.value > 0 && (
              <div className="text-right">
                <div className="text-[9px] uppercase tracking-[0.16em] text-ink-4 mb-1">Valor em jogo</div>
                <div className="text-[16px] font-semibold tnum" style={{ color: tone }}>{fmtCompact(alert.value)}</div>
              </div>
            )}
          </div>

          <p className="text-[10px] text-ink-4 leading-relaxed mt-3.5 pt-3 border-t border-line">
            Base sintética de demonstração — os números são gerados por modelo e não servem para decisão.
          </p>
        </div>
      </div>
    </div>
  );
}

const ON_STYLE = {
  background: "linear-gradient(180deg,#E8FFA8,#A6DC49)",
  borderColor: "rgba(232,255,168,.6)",
  color: "#0C1A08",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,.55), 0 6px 16px -8px rgb(var(--accent-rgb) / .55)",
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 py-1.5">
      <span className="text-[11px] text-ink-2">{label}</span>
      <span className="flex gap-1">{children}</span>
    </div>
  );
}

function Pick({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className="px-2 py-[3px] rounded-[7px] text-[10.5px] font-medium tnum transition-colors"
      style={
        on
          ? { background: "linear-gradient(180deg,#E8FFA8,#A6DC49)", color: "#0C1A08", border: "1px solid rgba(232,255,168,.6)" }
          : { color: "var(--color-ink-3)", border: "1px solid var(--chip-border)" }
      }
    >
      {children}
    </button>
  );
}

function NotificationCard({ alert, dwell, onClose }: { alert: Alert; dwell: number; onClose: () => void }) {
  const tone = TONE[alert.severity];
  return (
    <div style={{ position: "fixed", right: 20, bottom: 20, zIndex: 95, width: 336, animation: "notifIn 420ms cubic-bezier(.16,.84,.28,1) both" }}>
      <div className="surface p-4" style={{ borderColor: alpha(tone, 34) }}>
        <div className="flex items-start justify-between gap-3 mb-2">
          <span className="flex items-center gap-2 min-w-0">
            <span className="w-[7px] h-[7px] rounded-full shrink-0 pulse-dot" style={{ background: tone, boxShadow: `0 0 9px ${tone}` }} />
            <span className="text-[9px] font-semibold uppercase tracking-[0.18em] truncate" style={{ color: tone }}>
              {KIND_LABEL[alert.kind]}
            </span>
          </span>
          <button onClick={onClose} aria-label="Dispensar aviso" className="text-ink-4 hover:text-ink transition-colors text-[13px] leading-none shrink-0">×</button>
        </div>

        <div className="text-[12.5px] font-semibold text-ink leading-snug mb-1.5">{alert.title}</div>
        <p className="text-[11px] text-ink-2 leading-relaxed">{alert.detail}</p>

        <div className="mt-3 pt-2.5 border-t border-line flex items-center justify-between gap-2">
          <span className="text-[9.5px] uppercase tracking-[0.12em] text-ink-4 truncate">{alert.owner}</span>
          {alert.value > 0 && (
            <span className="text-[13px] font-semibold tnum shrink-0" style={{ color: tone }}>{fmtCompact(alert.value)}</span>
          )}
        </div>

        {/* a barra esvazia no tempo configurado: o card diz quanto ainda tem */}
        <div className="mt-3 h-[2px] rounded-full overflow-hidden" style={{ background: "var(--well-a)" }}>
          <div style={{ height: "100%", background: tone, transformOrigin: "left", animation: `notifTimer ${dwell}s linear both` }} />
        </div>
      </div>
    </div>
  );
}
