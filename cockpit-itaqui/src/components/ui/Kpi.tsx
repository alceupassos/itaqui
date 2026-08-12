"use client";

import type { ReactNode } from "react";
import { Surface } from "./Surface";
import { Sparkline } from "../charts/Sparkline";
import { HoverBrief, type Brief } from "./HoverBrief";

export function Delta({ value, invert = false, suffix = "" }: { value: number; invert?: boolean; suffix?: string }) {
  const good = invert ? value < 0 : value > 0;
  const flat = Math.abs(value) < 0.05;
  const color = flat ? "text-ink-3" : good ? "text-up" : "text-down";
  const arrow = flat ? "→" : value > 0 ? "↗" : "↘";
  return (
    <span className={`inline-flex items-center gap-1 text-[12px] font-semibold tnum ${color}`}>
      {value > 0 ? "+" : ""}
      {value.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%{suffix}
      <span className="text-[11px]">{arrow}</span>
    </span>
  );
}

export function KpiCard({
  label, value, delta, deltaLabel, invert, series, color = "var(--color-lime)", hint, icon, delay = 0, footer, brief,
}: {
  label: string;
  value: string;
  delta?: number;
  deltaLabel?: string;
  invert?: boolean;
  series?: number[];
  color?: string;
  hint?: string;
  icon?: ReactNode;
  delay?: number;
  footer?: ReactNode;
  brief?: Brief;
}) {
  return (
    <HoverBrief brief={brief}>
    <Surface delay={delay} className="p-5 relative overflow-hidden lift">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-ink-3 leading-relaxed">{label}</div>
        {icon && (
          <div className="chip w-8 h-8 grid place-items-center shrink-0 text-ink-2" style={{ color }}>
            {icon}
          </div>
        )}
      </div>
      <div className="inset-well px-4 py-3.5 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[26px] leading-none font-semibold tracking-tight tnum text-ink">{value}</div>
          <div className="mt-2 flex items-center gap-2 flex-wrap">
            {delta !== undefined && <Delta value={delta} invert={invert} />}
            {deltaLabel && <span className="text-[11px] text-ink-3">{deltaLabel}</span>}
          </div>
        </div>
        {series && series.length > 1 && (
          <div className="w-[110px] h-[42px] shrink-0 opacity-95">
            <Sparkline data={series} color={color} />
          </div>
        )}
      </div>
      {hint && <div className="mt-3 pt-3 border-t border-line text-[11px] text-ink-3 leading-relaxed">{hint}</div>}
      {footer}
    </Surface>
    </HoverBrief>
  );
}
