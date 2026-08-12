"use client";

import type { CashFlow13 as Flow } from "@/lib/cash";
import { fmtCompact } from "@/lib/format";

/**
 * Fluxo de caixa de 13 semanas — o padrão de tesouraria.
 *
 * Barras: o que entra (para cima) e o que sai (para baixo) em cada semana.
 * Linhas: o saldo acumulado em três cenários de recebimento — 100%, 80% e 60%
 * do previsto. A linha do zero é a única que importa: onde a curva de 80% a
 * cruza é a semana em que o caixa acaba se nada mudar.
 */
export function CashFlow13({ flow, height = 300 }: { flow: Flow; height?: number }) {
  const W = 980;
  const H = height;
  const padL = 62;
  const padR = 16;
  const padT = 18;
  const padB = 42;
  const iw = W - padL - padR;
  const ih = H - padT - padB;

  const weeks = flow.weeks;
  const n = weeks.length;
  const step = iw / n;

  const balances = weeks.flatMap((w) => [w.balance, w.balance80, w.balance60]);
  const flows = weeks.flatMap((w) => [w.inflow, w.outflow]);
  const maxBal = Math.max(flow.openingCash, ...balances, 0);
  const minBal = Math.min(0, ...balances);
  const maxFlow = Math.max(...flows, 1);

  // eixo do saldo ocupa a área inteira; as barras de fluxo vivem numa faixa
  // inferior de 38% da altura, ancoradas na sua própria linha de base
  const span = maxBal - minBal || 1;
  const yBal = (v: number) => padT + (1 - (v - minBal) / span) * ih;
  const zeroY = yBal(0);

  const barZone = ih * 0.34;
  const barBase = padT + ih - barZone * 0.5;
  const barH = (v: number) => (v / maxFlow) * (barZone * 0.46);

  const line = (key: "balance" | "balance80" | "balance60") =>
    weeks
      .map((w, i) => `${i === 0 ? "M" : "L"}${(padL + step * (i + 0.5)).toFixed(1)} ${yBal(w[key]).toFixed(1)}`)
      .join(" ");

  const ticks = 4;

  return (
    <div className="w-full">
      {/* proporção travada pelo viewBox: o texto do eixo escala junto e nunca
          estica, que é o que aconteceria com preserveAspectRatio="none" */}
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="cf-in" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="var(--color-up)" stopOpacity="0.30" />
            <stop offset="100%" stopColor="var(--color-up)" stopOpacity="0.85" />
          </linearGradient>
          <linearGradient id="cf-out" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-down)" stopOpacity="0.80" />
            <stop offset="100%" stopColor="var(--color-down)" stopOpacity="0.26" />
          </linearGradient>
          <linearGradient id="cf-band" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-lime)" stopOpacity="0.16" />
            <stop offset="100%" stopColor="var(--color-lime)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* grade horizontal */}
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const v = minBal + (span * i) / ticks;
          const y = yBal(v);
          return (
            <g key={i}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--grid)" strokeWidth="1" />
              <text x={padL - 9} y={y + 3.5} textAnchor="end" fontSize="9.5" fill="var(--color-ink-4)" className="tnum">
                {fmtCompact(v)}
              </text>
            </g>
          );
        })}

        {/* faixa entre o cenário otimista e o pessimista */}
        <path
          d={`${line("balance")} L${(padL + step * (n - 0.5)).toFixed(1)} ${yBal(weeks[n - 1].balance60).toFixed(1)} ${weeks
            .slice()
            .reverse()
            .map((w, i) => `L${(padL + step * (n - i - 0.5)).toFixed(1)} ${yBal(w.balance60).toFixed(1)}`)
            .join(" ")} Z`}
          fill="url(#cf-band)"
          className="area-fade"
        />

        {/* semanas de aperto e de furo */}
        {weeks.map((w, i) =>
          w.negative || w.tight ? (
            <rect
              key={`m${i}`}
              x={padL + step * i}
              y={padT}
              width={step}
              height={ih}
              fill={w.negative ? "var(--color-down)" : "var(--color-warn)"}
              opacity={w.negative ? 0.1 : 0.055}
            />
          ) : null,
        )}

        {/* linha do zero — a única que importa */}
        <line x1={padL} y1={zeroY} x2={W - padR} y2={zeroY} stroke="var(--color-down)" strokeWidth="1.4" strokeDasharray="5 4" opacity="0.7" />
        <text x={W - padR - 2} y={zeroY - 6} textAnchor="end" fontSize="9" fill="var(--color-down)" letterSpacing="1.4">
          CAIXA ZERO
        </text>

        {/* barras de entrada e saída */}
        {weeks.map((w, i) => {
          const cx = padL + step * (i + 0.5);
          const bw = Math.min(17, step * 0.30);
          return (
            <g key={`b${i}`} className="bar-grow" style={{ animationDelay: `${i * 42}ms`, transformOrigin: `${cx}px ${barBase}px` }}>
              <rect x={cx - bw - 1.5} y={barBase - barH(w.inflow)} width={bw} height={Math.max(1.5, barH(w.inflow))} rx={3} fill="url(#cf-in)" />
              <rect x={cx + 1.5} y={barBase} width={bw} height={Math.max(1.5, barH(w.outflow))} rx={3} fill="url(#cf-out)" />
            </g>
          );
        })}
        <line x1={padL} y1={barBase} x2={W - padR} y2={barBase} stroke="var(--grid-strong)" strokeWidth="1" />

        {/* curvas de saldo */}
        <path d={line("balance60")} fill="none" stroke="var(--color-down)" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.66" className="line-draw" />
        <path d={line("balance")} fill="none" stroke="var(--color-up)" strokeWidth="1.6" strokeDasharray="6 3" opacity="0.62" className="line-draw" />
        <path d={line("balance80")} fill="none" stroke="var(--color-lime)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="line-draw" />

        {/* marcadores do cenário central */}
        {weeks.map((w, i) => (
          <circle
            key={`p${i}`}
            cx={padL + step * (i + 0.5)}
            cy={yBal(w.balance80)}
            r={w.negative ? 4.2 : 2.6}
            fill={w.negative ? "var(--color-down)" : "var(--color-lime)"}
            stroke="var(--color-void)"
            strokeWidth="1.4"
            className="pop-in"
            style={{ animationDelay: `${600 + i * 42}ms` }}
          />
        ))}

        {/* eixo de semanas */}
        {weeks.map((w, i) => (
          <text
            key={`l${i}`}
            x={padL + step * (i + 0.5)}
            y={H - 22}
            textAnchor="middle"
            fontSize="9.5"
            fill={w.negative ? "var(--color-down)" : "var(--color-ink-4)"}
            fontWeight={w.negative ? 700 : 400}
          >
            {w.label}
          </text>
        ))}
        <text x={padL} y={H - 7} fontSize="8.5" fill="var(--color-ink-4)" letterSpacing="1.6">
          SEMANAS A PARTIR DE HOJE
        </text>
      </svg>
    </div>
  );
}
