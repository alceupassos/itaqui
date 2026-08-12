"use client";

import type { ReactNode } from "react";
import { alpha } from "@/lib/theme";

export function Badge({
  children, tone = "neutral", size = "sm",
}: { children: ReactNode; tone?: "neutral" | "lime" | "up" | "down" | "warn" | "info"; size?: "xs" | "sm" }) {
  const map: Record<string, string> = {
    neutral: "text-ink-2 border-line bg-white/[0.03]",
    lime: "text-lime border-lime/30 bg-lime/[0.08]",
    up: "text-up border-up/30 bg-up/[0.09]",
    down: "text-down border-down/30 bg-down/[0.09]",
    warn: "text-warn border-warn/30 bg-warn/[0.09]",
    info: "text-instituto border-instituto/30 bg-instituto/[0.09]",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold uppercase tracking-[0.1em] ${map[tone]} ${
        size === "xs" ? "text-[9px] px-2 py-[3px]" : "text-[10px] px-2.5 py-1"
      }`}
    >
      {children}
    </span>
  );
}

export function Dot({ color, pulse = false }: { color: string; pulse?: boolean }) {
  return (
    <span
      className={`inline-block w-[7px] h-[7px] rounded-full shrink-0 ${pulse ? "pulse-dot" : ""}`}
      style={{ background: color, boxShadow: `0 0 10px ${alpha(color, 53)}` }}
    />
  );
}

export function Meter({ value, color = "var(--color-lime)", height = 6, track = true, delay = 0 }: {
  value: number; color?: string; height?: number; track?: boolean; delay?: number;
}) {
  return (
    <div
      className={`w-full rounded-full overflow-hidden ${track ? "inset-well" : ""}`}
      style={{ height }}
    >
      <div
        className="h-full rounded-full transition-[width] duration-1000 ease-out"
        style={{
          width: `${Math.max(0, Math.min(100, value))}%`,
          background: `linear-gradient(90deg, ${alpha(color, 40)}, ${color})`,
          boxShadow: `0 0 12px ${alpha(color, 33)}`,
          transitionDelay: `${delay}ms`,
        }}
      />
    </div>
  );
}

export function Stat({ label, value, hint, color }: { label: string; value: string; hint?: string; color?: string }) {
  return (
    <div>
      <div className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-ink-3 mb-1.5">{label}</div>
      <div className="text-[17px] font-semibold tnum leading-none" style={color ? { color } : undefined}>{value}</div>
      {hint && <div className="text-[10.5px] text-ink-3 mt-1.5">{hint}</div>}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string; value?: string }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      {items.map((it) => (
        <div key={it.label} className="flex items-center gap-2">
          <Dot color={it.color} />
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-3">{it.label}</span>
          {it.value && <span className="text-[11px] font-semibold tnum text-ink-2">{it.value}</span>}
        </div>
      ))}
    </div>
  );
}

export function SectionTitle({ kicker, title, sub }: { kicker: string; title: string; sub?: string }) {
  return (
    <div className="mb-6">
      <div className="flex items-center gap-2.5 mb-2">
        <span className="w-6 h-[2px] rounded-full bg-lime/70" />
        <span className="text-[10px] font-semibold uppercase tracking-[0.26em] text-lime/80">{kicker}</span>
      </div>
      <h2 className="text-[22px] font-semibold tracking-tight text-ink">{title}</h2>
      {sub && <p className="text-[12.5px] text-ink-3 mt-1.5 max-w-3xl leading-relaxed">{sub}</p>}
    </div>
  );
}

export function EmptyRow({ children }: { children: ReactNode }) {
  return <div className="text-[12px] text-ink-3 py-6 text-center">{children}</div>;
}
