"use client";

import NumberFlow from "@number-flow/react";
import { useEffect, useRef } from "react";
import type { CashCoverage } from "@/lib/cash";
import { fmtCompact } from "@/lib/format";
import { useScope } from "@/components/shell/ScopeContext";
import { alpha } from "@/lib/theme";

/**
 * As três cores do risco saem das variáveis de tema, não de hexadecimal fixo.
 * No tema claro o limão puro (var(--color-lime)) sobre fundo claro é invisível — era o
 * que apagava o anel e o número de 64px, os dois elementos mais importantes da
 * tela. `--color-lime`, `--color-warn` e `--color-down` já escurecem sozinhos.
 */
/**
 * Os rótulos dizem "30 dias", e não "mês", de propósito.
 *
 * Esta leitura não obedece ao filtro de período no topo da tela, e não deveria:
 * ela é a única peça do cockpit que olha para a FRENTE — as quatro primeiras
 * semanas do fluxo projetado (ver `cashCoverage`, em lib/cash.ts). O filtro
 * recorta o passado; esta pergunta é "dá para pagar o que vence agora".
 *
 * Dizer "Mês coberto" ao lado de um filtro escrito "Trimestre" fazia parecer
 * que o contador tinha ignorado a seleção. Nomear a janela real resolve sem
 * mentir: são trinta dias, sempre, independentemente do recorte escolhido.
 */
const RISK = {
  coberto: { color: "var(--color-lime)", label: "Próximos 30 dias cobertos", speed: "6s", glow: 16 },
  aperto: { color: "var(--color-warn)", label: "Cobertura apertada · 30 dias", speed: "3.4s", glow: 26 },
  descoberto: { color: "var(--color-down)", label: "Falta caixa em 30 dias", speed: "1.9s", glow: 34 },
} as const;


/**
 * O contador de caixa.
 *
 * É o elemento dominante da Visão CEO por um motivo simples: numa empresa
 * familiar de capital fechado, a pergunta que o dono faz primeiro não é
 * "quanto faturamos" — é "dá para pagar as contas deste mês".
 *
 * A pulsação da borda é calibrada pelo risco: calma quando há cobertura,
 * acelerada quando falta. Não é decoração — é o mesmo sinal que o número dá,
 * dito de outra forma, para quem só passa o olho.
 */
export function CashCounter({ cov }: { cov: CashCoverage }) {
  const { stickers } = useScope();
  const videoRef = useRef<HTMLVideoElement>(null);
  const risk = RISK[cov.risk];
  const falta = cov.gap > 0;

  useEffect(() => {
    if (stickers) videoRef.current?.play().catch(() => {});
    else videoRef.current?.pause();
  }, [stickers]);

  /**
   * O anel mostra duas leituras, não uma.
   *
   * Antes ele exibia a cobertura total travada em `min(100)`. Como a cobertura
   * quase sempre passa de 100%, o anel vivia cheio e o número vivia em "100%" —
   * parecia um medidor concluído, não um mês em andamento, e não dizia nada.
   *
   * Agora o arco sólido é o dinheiro que já está na conta contra as contas do
   * mês. Esse número é naturalmente parcial e sobe conforme os recebimentos
   * entram: é ele que mostra o mês acontecendo. O arco fraco atrás é onde a
   * conta fecha somando o que está previsto para entrar.
   */
  const R = 78;
  const C = 2 * Math.PI * R;
  const clamp = (n: number) => Math.max(0, Math.min(100, n));
  const inHandPct = clamp(cov.due ? (cov.openingCash / cov.due) * 100 : 100);
  const withExpectedPct = clamp(cov.coveragePct);
  const off = C * (1 - inHandPct / 100);
  const offExpected = C * (1 - withExpectedPct / 100);

  return (
    <div
      className="surface risk-pulse relative overflow-hidden"
      data-help="Contador de caixa|Responde a pergunta mais dura do mês: dá para pagar as contas. O anel sólido é o dinheiro que já está na conta contra o total a pagar — sobe conforme os recebimentos entram. O anel fraco atrás é onde a conta fecha somando o que está previsto. O número grande é quanto sobra ou falta. Premissas de saldo de abertura, calendário de saídas e régua de cobrança ainda precisam de confirmação do financeiro."
      style={
        {
          borderColor: alpha(risk.color, 23),
          "--risk-speed": risk.speed,
          "--risk-glow-0": alpha(risk.color, 0),
          "--risk-glow-1": alpha(risk.color, risk.glow),
        } as React.CSSProperties
      }
    >
      {stickers && (
        <video
          ref={videoRef}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          style={{ opacity: 0.1, filter: "saturate(150%) hue-rotate(38deg) contrast(112%)" }}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden
        >
          <source src="/video/login-loop.mp4" type="video/mp4" />
        </video>
      )}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: `radial-gradient(720px 260px at 18% 0%, ${alpha(risk.color, 9)}, transparent 66%)` }}
      />

      <div className="relative p-6 grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-7 items-center">
        {/* ---------- anel + número ---------- */}
        <div className="flex items-center gap-6">
          <div className="relative shrink-0" style={{ width: 176, height: 176 }}>
            <svg width="176" height="176" viewBox="0 0 176 176" className="-rotate-90">
              <circle cx="88" cy="88" r={R} fill="none" stroke="var(--well-a)" strokeWidth="11" />
              {/* onde a conta fecha somando o previsto — fica atrás, sem competir */}
              <circle
                cx="88"
                cy="88"
                r={R}
                fill="none"
                stroke={risk.color}
                strokeWidth="11"
                strokeLinecap="round"
                strokeDasharray={C}
                opacity="0.26"
                style={{ strokeDashoffset: offExpected }}
              />
              {/* o que já está em caixa hoje */}
              <circle
                cx="88"
                cy="88"
                r={R}
                fill="none"
                stroke={risk.color}
                strokeWidth="11"
                strokeLinecap="round"
                strokeDasharray={C}
                className="ring-draw"
                style={{ "--dash": `${C}`, "--off": `${off}`, strokeDashoffset: off, filter: `drop-shadow(0 0 10px ${alpha(risk.color, 40)})` } as React.CSSProperties}
              />
            </svg>
            <div className="absolute inset-0 grid place-items-center text-center">
              <div>
                <div className="text-[27px] font-semibold tnum leading-none" style={{ color: risk.color }}>
                  <NumberFlow value={Math.round(inHandPct)} suffix="%" />
                </div>
                <div className="text-[9px] uppercase tracking-[0.2em] text-ink-4 mt-1.5 leading-tight">
                  em caixa hoje
                </div>
                <div className="text-[8.5px] uppercase tracking-[0.14em] text-ink-4 mt-1 opacity-70 tnum">
                  {Math.round(withExpectedPct)}% com o previsto
                </div>
              </div>
            </div>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2.5 mb-3">
              <span className="w-[7px] h-[7px] rounded-full pulse-dot" style={{ background: risk.color, boxShadow: `0 0 10px ${risk.color}` }} />
              <span className="text-[10px] font-semibold uppercase tracking-[0.22em]" style={{ color: risk.color }}>
                {risk.label}
              </span>
            </div>

            {/* "as contas de jul/26" sugeria mês calendário; a conta é das quatro
                primeiras semanas do fluxo, a partir de hoje. O mês fica como
                referência de quando, entre parênteses. */}
            <div className="text-[11.5px] text-ink-3 mb-1.5">
              {falta ? "Falta de caixa para as contas dos próximos 30 dias" : "Sobra de caixa nos próximos 30 dias"}
              <span className="text-ink-4"> · a partir de {cov.monthLabel}</span>
            </div>

            <div className="digit-roll flex items-baseline gap-2">
              <span className="text-[19px] font-semibold text-ink-3">R$</span>
              <span className="text-[54px] xl:text-[64px] font-semibold tnum leading-none tracking-tight" style={{ color: risk.color }}>
                <NumberFlow
                  value={Math.round(Math.abs(cov.gap))}
                  format={{ notation: "compact", maximumFractionDigits: 2 }}
                  locales="pt-BR"
                />
              </span>
            </div>

            <div className="mt-3.5 text-[11.5px] text-ink-2 leading-relaxed max-w-md">
              {falta ? (
                <>
                  As contas do mês somam <strong className="text-ink">{fmtCompact(cov.due)}</strong> e o
                  disponível projetado é <strong className="text-ink">{fmtCompact(cov.available)}</strong>.
                  Há <strong style={{ color: risk.color }}>{fmtCompact(cov.levers[0].value)}</strong> em
                  promessas de pagamento firmadas — cobrar essas confirmações fecha{" "}
                  {Math.min(100, Math.round((cov.levers[0].value / Math.max(1, cov.gap)) * 100))}% da lacuna.
                </>
              ) : (
                <>
                  As contas do mês somam <strong className="text-ink">{fmtCompact(cov.due)}</strong> e o
                  disponível projetado é <strong className="text-ink">{fmtCompact(cov.available)}</strong>.
                  A folga cobre <strong style={{ color: risk.color }}>{Math.round(cov.daysOfSlack)} dias</strong> de
                  operação sem qualquer entrada nova.
                </>
              )}
            </div>
          </div>
        </div>

        {/* ---------- as quatro parcelas da conta ---------- */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
          <Cell label="Saldo disponível" value={cov.openingCash} hint="início do mês" tone="var(--color-ink-2)" />
          <Cell label="Entra no mês" value={cov.expectedIn} hint={`de ${fmtCompact(cov.potentialIn)} em aberto`} tone="var(--color-up)" />
          <Cell label="Sai no mês" value={cov.due} hint="folha, impostos, fornecedores" tone="var(--color-down)" />
          <Cell
            label="Dias de folga"
            value={null}
            display={`${Math.round(cov.daysOfSlack)}d`}
            hint="só com o saldo atual"
            tone={cov.daysOfSlack < 12 ? "var(--color-down)" : cov.daysOfSlack < 22 ? "var(--color-warn)" : "var(--color-lime)"}
          />
        </div>
      </div>

      {/* ---------- alavancas ---------- */}
      <div className="relative border-t border-line px-6 py-4 flex flex-wrap items-center gap-x-7 gap-y-2.5">
        <span className="text-[9.5px] font-semibold uppercase tracking-[0.2em] text-ink-4">
          O que fecha a lacuna
        </span>
        {cov.levers.map((l) => (
          <span key={l.label} className="flex items-baseline gap-2 text-[11px]">
            <span className="text-ink-3">{l.label}</span>
            <span className="tnum font-semibold text-ink">{fmtCompact(l.value)}</span>
            <span className="text-ink-4 text-[10px] hidden lg:inline">· {l.detail}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function Cell({
  label, value, display, hint, tone,
}: { label: string; value: number | null; display?: string; hint: string; tone: string }) {
  return (
    <div className="inset-well p-4">
      <div className="text-[9.5px] uppercase tracking-[0.16em] text-ink-4 mb-2">{label}</div>
      <div className="text-[19px] font-semibold tnum leading-none" style={{ color: tone }}>
        {display ?? fmtCompact(value ?? 0)}
      </div>
      <div className="text-[10px] text-ink-4 mt-2 leading-snug">{hint}</div>
    </div>
  );
}
