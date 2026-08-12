"use client";

import { useEffect, useState } from "react";
import { fmtCompact, fmtPctAbs } from "@/lib/format";

/**
 * Participação das unidades na receita do grupo.
 *
 * Barra 100% empilhada em vez de rosca por uma razão de conjunto: o cockpit já
 * tem dois elementos circulares de peso — o anel do contador de caixa e o gauge
 * de NRR. Um terceiro anel faria a tela parecer repetida. A barra também é a
 * forma que melhor sobrevive ao tema claro, porque é preenchimento sólido com
 * texto por cima, e não traço fino sobre fundo claro.
 *
 * As cores vêm das variáveis de tema (--color-forum e irmãs), não do hexadecimal
 * do dataset: no claro elas escurecem sozinhas e o rótulo continua legível.
 */

export interface CompositionItem {
  id: string;
  label: string;
  short: string;
  value: number;
  growth: number;
}

const UNIT_VAR: Record<string, string> = {
  forum: "var(--color-forum)",
  instituto: "var(--color-instituto)",
  distrito: "var(--color-distrito)",
  invest: "var(--color-invest)",
};

const colorOf = (id: string) => UNIT_VAR[id] ?? "var(--color-lime)";

export function GroupComposition({
  items,
  total,
  caption,
}: {
  items: CompositionItem[];
  total: number;
  caption: string;
}) {
  // A barra entra vazia e preenche depois da montagem: sem isso a transição de
  // largura não dispara e os segmentos aparecem prontos, sem crescimento.
  const [grown, setGrown] = useState(false);
  const [hover, setHover] = useState<string | null>(null);

  useEffect(() => {
    const t = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(t);
  }, []);

  const sorted = [...items].sort((a, b) => b.value - a.value);
  const safeTotal = total > 0 ? total : 1;

  return (
    <div data-help="Composição do grupo|Quanto da receita do grupo vem de cada unidade na janela escolhida. A barra soma sempre 100%: serve para ver dependência e desequilíbrio, não crescimento. A variação ao lado de cada linha é contra a janela anterior — é ali que aparece quem está puxando e quem está segurando o grupo.">
      {/* ---------------------------------------------------------- barra */}
      <div
        className="relative flex w-full overflow-hidden rounded-[13px] inset-well"
        style={{ height: 54, padding: 3, gap: 3 }}
        onMouseLeave={() => setHover(null)}
      >
        {sorted.map((it, i) => {
          const share = (it.value / safeTotal) * 100;
          const dim = hover !== null && hover !== it.id;
          return (
            <div
              key={it.id}
              onMouseEnter={() => setHover(it.id)}
              className="relative grid place-items-center overflow-hidden rounded-[10px] cursor-default"
              style={{
                width: grown ? `${share}%` : "0%",
                background: `linear-gradient(180deg, color-mix(in srgb, ${colorOf(it.id)} 88%, white), ${colorOf(it.id)})`,
                boxShadow: `inset 0 1px 0 rgba(255,255,255,.45), inset 0 -1px 0 rgba(0,0,0,.14)`,
                opacity: dim ? 0.45 : 1,
                filter: hover === it.id ? "brightness(1.08)" : undefined,
                transition:
                  "width 900ms cubic-bezier(.16,.84,.28,1), opacity 260ms ease, filter 260ms ease",
                transitionDelay: grown ? `${i * 90}ms` : "0ms",
              }}
            >
              {/* o rótulo só entra onde cabe — abaixo disso ele vira ruído */}
              {share >= 14 && (
                <div className="px-2 text-center leading-none" style={{ color: "var(--on-unit)" }}>
                  <div className="text-[8.5px] font-bold uppercase tracking-[0.14em] opacity-80">
                    {it.short}
                  </div>
                  <div className="text-[14px] font-semibold tnum mt-1">{share.toFixed(1)}%</div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-2 text-[10px] text-ink-4 tnum">{caption}</div>

      {/* ---------------------------------------------------------- legenda */}
      <div className="mt-3.5 space-y-px">
        {sorted.map((it, i) => {
          const share = (it.value / safeTotal) * 100;
          const active = hover === it.id;
          return (
            <div
              key={it.id}
              onMouseEnter={() => setHover(it.id)}
              onMouseLeave={() => setHover(null)}
              className="flex items-center gap-2.5 px-2 py-2 rounded-[9px] transition-colors"
              style={{
                background: active ? "var(--hover)" : "transparent",
                animation: `countUp 520ms cubic-bezier(.16,.84,.28,1) ${240 + i * 70}ms both`,
              }}
            >
              <span
                className="w-[8px] h-[8px] rounded-full shrink-0 transition-transform"
                style={{
                  background: colorOf(it.id),
                  transform: active ? "scale(1.5)" : "none",
                }}
              />
              <span className="flex-1 min-w-0 text-[11.5px] text-ink-2 truncate">{it.label}</span>
              <span className="text-[11px] text-ink-3 tnum tabular-nums">{fmtCompact(it.value)}</span>
              <span className="text-[12.5px] font-semibold text-ink tnum w-[52px] text-right">
                {share.toFixed(1)}%
              </span>
              <span
                className="text-[10.5px] font-semibold tnum w-[52px] text-right"
                style={{ color: it.growth >= 0 ? "var(--color-up)" : "var(--color-down)" }}
              >
                {it.growth >= 0 ? "▲" : "▼"} {fmtPctAbs(Math.abs(it.growth))}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
