"use client";

import { useState } from "react";
import { fmtCompactPlain } from "@/lib/format";
import { alpha } from "@/lib/theme";

/**
 * Cápsulas verticais com trilho embutido, marcador de orçado e badge circular de valor.
 * Replica o padrão de "performance metrics" da referência visual do cockpit.
 */
export function CapsuleBars({
  labels, values, budget, forecastFrom, color = "var(--color-lime)", height = 190, scale = 10,
  badgeFormatter = (v: number) => String(Math.round(v * 10)),
}: {
  labels: string[];
  values: number[];
  budget?: (number | null)[];
  forecastFrom?: number;
  color?: string;
  height?: number;
  scale?: number;
  badgeFormatter?: (v: number) => string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...values, ...(budget?.filter((v): v is number => v != null) ?? [0])) * 1.08 || 1;
  const cut = forecastFrom ?? values.length;

  return (
    <div className="relative">
      <div className="flex items-end justify-between gap-1.5 px-0.5">
        {values.map((v, i) => {
          const fut = i >= cut;
          const bh = Math.max(10, (v / max) * height);
          const by = budget?.[i] != null ? ((budget[i] as number) / max) * height : null;
          const active = hover === i;
          return (
            <div
              key={i}
              className="flex-1 flex flex-col items-center gap-2.5 cursor-pointer"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <div className={`text-[9px] font-bold tnum tracking-[0.06em] ${fut ? "text-ink-4" : active ? "text-ink" : "text-ink-3"}`}>
                {fmtCompactPlain(v * (scale === 10 ? 1 : 1))}
              </div>

              <div className="relative w-[13px] flex items-end" style={{ height }}>
                <div
                  className="absolute inset-0 rounded-full"
                  style={{
                    background: "linear-gradient(180deg, rgba(0,0,0,.5), rgba(255,255,255,.035))",
                    boxShadow: "inset 0 1px 3px rgba(0,0,0,.75), inset 0 -1px 0 rgba(255,255,255,.05)",
                  }}
                />
                <div
                  className="relative w-full rounded-full bar-grow"
                  style={{
                    height: bh,
                    animationDelay: `${i * 55}ms`,
                    background: fut
                      ? `linear-gradient(180deg, ${alpha(color, 55)}, ${alpha(color, 18)})`
                      : `linear-gradient(180deg, #E8FFA8, ${color === "var(--color-lime)" ? "#A6DC49" : color})`,
                    boxShadow: fut ? "none" : `inset 0 1px 0 rgba(255,255,255,.65), 0 0 ${active ? 22 : 16}px ${alpha(color, active ? 53 : 45)}`,
                    transition: "box-shadow 240ms",
                  }}
                />
                {by != null && (
                  <span
                    className="absolute left-1/2 w-[9px] h-[9px] rounded-full pop-in"
                    style={{
                      bottom: by,
                      transform: "translate(-50%, 50%)",
                      background: "#fff",
                      boxShadow: "0 0 10px rgba(255,255,255,.8), inset 0 -1px 2px rgba(0,0,0,.3)",
                      animationDelay: `${i * 55 + 320}ms`,
                    }}
                  />
                )}
              </div>

              <div
                className="w-[30px] h-[30px] rounded-full grid place-items-center text-[9.5px] font-bold tnum pop-in"
                style={{
                  animationDelay: `${i * 55 + 420}ms`,
                  color: fut ? "#3C5044" : "#E8FFA8",
                  border: `1.4px solid ${fut ? "rgba(255,255,255,.10)" : alpha(color, 55)}`,
                  background:
                    "radial-gradient(circle at 35% 28%, rgba(255,255,255,.10), transparent 70%), linear-gradient(180deg, rgba(255,255,255,.05), rgba(0,0,0,.30))",
                  boxShadow: fut ? "none" : `inset 0 1px 0 rgba(255,255,255,.14), 0 6px 14px -8px ${alpha(color, 80)}`,
                }}
              >
                {badgeFormatter(v)}
              </div>

              <div className={`text-[9px] uppercase tracking-[0.1em] ${fut ? "text-ink-4" : active ? "text-ink-2" : "text-ink-3"}`}>
                {labels[i]}
              </div>
            </div>
          );
        })}
      </div>

      {hover !== null && (
        <div
          className="absolute chip px-3 py-2 pointer-events-none z-20"
          style={{ left: `${((hover + 0.5) / values.length) * 100}%`, top: -6, transform: "translate(-50%,-100%)" }}
        >
          <div className="text-[9.5px] uppercase tracking-[0.16em] text-ink-3">{labels[hover]}</div>
          <div className="text-[13px] font-semibold tnum text-ink">{fmtCompactPlain(values[hover])}</div>
          {budget?.[hover] != null && (
            <div className="text-[10px] tnum text-ink-3 mt-0.5">orçado {fmtCompactPlain(budget[hover] as number)}</div>
          )}
        </div>
      )}
    </div>
  );
}
