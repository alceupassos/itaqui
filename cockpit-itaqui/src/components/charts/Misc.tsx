"use client";

import { useState } from "react";
import { fmtCompact, fmtPctAbs } from "@/lib/format";
import { alpha } from "@/lib/theme";

/* ---------------------------------------------------------------- barras horizontais */

export function HBars({
  items, formatter = fmtCompact, max: maxIn, showPct = false, height = 26,
}: {
  items: { label: string; value: number; color?: string; hint?: string }[];
  formatter?: (v: number) => string;
  max?: number;
  showPct?: boolean;
  height?: number;
}) {
  const max = maxIn ?? Math.max(...items.map((i) => i.value), 1);
  const total = items.reduce((s, i) => s + i.value, 0) || 1;
  return (
    <div className="space-y-2.5">
      {items.map((it, i) => (
        <div key={it.label} className="group">
          <div className="flex items-center justify-between gap-3 mb-1.5">
            <span className="text-[11.5px] text-ink-2 truncate">{it.label}</span>
            <span className="text-[11.5px] font-semibold tnum text-ink shrink-0">
              {formatter(it.value)}
              {showPct && <span className="text-ink-3 ml-1.5">{((it.value / total) * 100).toFixed(1)}%</span>}
            </span>
          </div>
          <div className="inset-well overflow-hidden" style={{ height: 7 }}>
            <div
              className="h-full rounded-full bar-grow origin-left"
              style={{
                width: `${(it.value / max) * 100}%`,
                background: `linear-gradient(90deg, ${alpha((it.color ?? "var(--color-lime)"), 33)}, ${it.color ?? "var(--color-lime)"})`,
                boxShadow: `0 0 10px ${alpha((it.color ?? "var(--color-lime)"), 27)}`,
                animationDelay: `${i * 60}ms`,
                transform: "scaleY(1)",
              }}
            />
          </div>
          {it.hint && <div className="text-[10px] text-ink-3 mt-1">{it.hint}</div>}
        </div>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- waterfall */

export function Waterfall({
  items, height = 250, formatter = fmtCompact,
}: {
  items: { label: string; value: number; type: "base" | "up" | "down" | "total" }[];
  height?: number;
  formatter?: (v: number) => string;
}) {
  const W = 860, H = height, padL = 52, padB = 42, padT = 18;
  const ih = H - padB - padT;
  let running = 0;
  const bars = items.map((it) => {
    if (it.type === "base" || it.type === "total") {
      const b = { start: 0, end: it.type === "total" ? it.value : it.value, ...it };
      running = it.value;
      return b;
    }
    const start = running;
    running += it.value;
    return { ...it, start, end: running };
  });
  const max = Math.max(...bars.map((b) => Math.max(b.start, b.end))) * 1.08 || 1;
  const slot = (W - padL - 16) / bars.length;
  const bw = Math.min(56, slot * 0.58);
  const yAt = (v: number) => padT + ih - (v / max) * ih;

  const colorOf = (t: string) => (t === "up" ? "var(--color-up)" : t === "down" ? "var(--color-down)" : "var(--color-lime)");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" style={{ height: H }} preserveAspectRatio="none">
      {[0, 1, 2, 3].map((i) => (
        <line key={i} x1={padL} y1={padT + (ih / 3) * i} x2={W - 10} y2={padT + (ih / 3) * i}
          stroke="var(--grid)" strokeDasharray="2 6" />
      ))}
      {bars.map((b, i) => {
        const top = yAt(Math.max(b.start, b.end));
        const h = Math.max(2, Math.abs(yAt(b.start) - yAt(b.end)));
        const x = padL + slot * i + (slot - bw) / 2;
        const c = colorOf(b.type);
        return (
          <g key={i}>
            {i > 0 && (
              <line x1={padL + slot * (i - 1) + (slot + bw) / 2} y1={yAt(bars[i - 1].end)}
                x2={x} y2={yAt(bars[i - 1].end)} stroke="var(--grid-strong)" strokeDasharray="3 3" />
            )}
            <rect x={x} y={top} width={bw} height={h} rx="3"
              fill={b.type === "base" || b.type === "total" ? c : alpha(c, 80)}
              opacity={b.type === "base" || b.type === "total" ? 0.9 : 0.85}
              stroke={c} strokeWidth="0.8"
              className="bar-grow" style={{ animationDelay: `${i * 90}ms`, filter: `drop-shadow(0 6px 14px ${alpha(c, 27)})` }} />
            <text x={x + bw / 2} y={top - 6} textAnchor="middle" className="fill-ink-2" style={{ fontSize: 9.5, fontWeight: 600 }}>
              {b.type === "up" ? "+" : b.type === "down" ? "−" : ""}{formatter(Math.abs(b.value))}
            </text>
            <text x={x + bw / 2} y={H - 22} textAnchor="middle" className="fill-ink-4" style={{ fontSize: 9 }}>
              {b.label.length > 15 ? b.label.slice(0, 14) + "…" : b.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------------------------------------------------------------- gauge / radial */

export function Gauge({
  value, max = 100, label, sub, color = "var(--color-lime)", size = 150, thresholds,
}: {
  value: number; max?: number; label: string; sub?: string; color?: string; size?: number;
  thresholds?: { at: number; color: string }[];
}) {
  const pct = Math.max(0, Math.min(1, value / max));
  const r = size / 2 - 14;
  const c = 2 * Math.PI * r;
  const arc = c * 0.75;
  const active = arc * pct;
  const cx = size / 2, cy = size / 2;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-[135deg]">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--grid-strong)" strokeWidth="9"
          strokeDasharray={`${arc} ${c}`} strokeLinecap="round" />
        {thresholds?.map((t, i) => (
          <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={t.color} strokeWidth="9" opacity="0.16"
            strokeDasharray={`${arc * (t.at / max)} ${c}`} strokeLinecap="round" />
        ))}
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth="9"
          strokeDasharray={`${active} ${c}`} strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 10px ${alpha(color, 53)})`, transition: "stroke-dasharray 1.2s cubic-bezier(.16,.84,.28,1)" }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-[22px] font-semibold tnum leading-none" style={{ color }}>{label}</div>
          {sub && <div className="text-[9.5px] uppercase tracking-[0.16em] text-ink-3 mt-1.5">{sub}</div>}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- donut */

export function Donut({
  items, size = 190, thickness = 26, center,
}: {
  items: { label: string; value: number; color: string }[];
  size?: number; thickness?: number; center?: { top: string; bottom: string };
}) {
  const [hover, setHover] = useState<number | null>(null);
  const total = items.reduce((s, i) => s + i.value, 0) || 1;
  const r = size / 2 - thickness / 2 - 2;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        {items.map((it, i) => {
          const frac = it.value / total;
          const len = c * frac;
          const el = (
            <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none"
              stroke={it.color} strokeWidth={hover === i ? thickness + 5 : thickness}
              strokeDasharray={`${len - 2.5} ${c - len + 2.5}`} strokeDashoffset={-offset}
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
              style={{
                filter: hover === i ? `drop-shadow(0 0 14px ${alpha(it.color, 67)})` : `drop-shadow(0 2px 6px ${alpha(it.color, 27)})`,
                transition: "stroke-width 220ms", cursor: "pointer",
                opacity: hover === null || hover === i ? 1 : 0.4,
              }} />
          );
          offset += len;
          return el;
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center pointer-events-none">
        {hover !== null ? (
          <div>
            <div className="text-[16px] font-semibold tnum text-ink">{((items[hover].value / total) * 100).toFixed(1)}%</div>
            <div className="text-[9.5px] uppercase tracking-[0.14em] text-ink-3 mt-1 max-w-[110px] leading-tight">{items[hover].label}</div>
          </div>
        ) : center ? (
          <div>
            <div className="text-[17px] font-semibold tnum text-ink">{center.top}</div>
            <div className="text-[9.5px] uppercase tracking-[0.16em] text-ink-3 mt-1">{center.bottom}</div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- heatmap */

export function Heatmap({
  rows, cols, values, formatter = (v: number) => String(Math.round(v)), colors = ["var(--color-lime)", "var(--color-up)"],
}: {
  rows: string[]; cols: string[]; values: number[][];
  formatter?: (v: number) => string; colors?: string[];
}) {
  const flat = values.flat();
  const max = Math.max(...flat) || 1;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate" style={{ borderSpacing: 4 }}>
        <thead>
          <tr>
            <th />
            {cols.map((c) => (
              <th key={c} className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-ink-3 pb-1 px-1">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((rname, ri) => (
            <tr key={rname}>
              <td className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-3 pr-2 whitespace-nowrap text-right">{rname}</td>
              {cols.map((_, ci) => {
                const v = values[ri][ci];
                const a = v / max;
                const diag = ri === ci;
                return (
                  <td key={ci}>
                    <div
                      className="rounded-lg grid place-items-center text-[12px] font-semibold tnum pop-in"
                      style={{
                        height: 46,
                        background: diag
                          ? `linear-gradient(150deg, ${alpha(colors[0], 13)}, ${alpha(colors[0], 3)})`
                          : `linear-gradient(150deg, ${colors[1]}${Math.round(a * 190).toString(16).padStart(2, "0")}, ${alpha(colors[1], 7)})`,
                        border: `1px solid ${diag ? colors[0] + "44" : "rgba(255,255,255,0.06)"}`,
                        color: a > 0.6 ? "#0C120E" : "var(--color-ink-2)",
                        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)",
                        animationDelay: `${(ri * cols.length + ci) * 45}ms`,
                      }}
                    >
                      {formatter(v)}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------------------------------------------------------- matriz de pontos */

export function DotMatrix({ pct, color = "var(--color-lime)", rows = 4, cols = 8 }: { pct: number; color?: string; rows?: number; cols?: number }) {
  const total = rows * cols;
  const on = Math.round((pct / 100) * total);
  return (
    <div className="grid gap-[7px]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className="rounded-full pop-in"
          style={{
            width: 6, height: 6,
            background: i < on ? color : "rgba(255,255,255,0.11)",
            boxShadow: i < on ? `0 0 8px ${alpha(color, 60)}` : undefined,
            animationDelay: `${i * 18}ms`,
          }}
        />
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- funil */

export function Funnel({ steps, color = "var(--color-lime)" }: { steps: { label: string; value: number }[]; color?: string }) {
  const max = steps[0]?.value || 1;
  return (
    <div className="space-y-2">
      {steps.map((s, i) => {
        const w = (s.value / max) * 100;
        const conv = i > 0 ? (s.value / steps[i - 1].value) * 100 : 100;
        return (
          <div key={s.label} className="flex items-center gap-3">
            <div className="w-[104px] text-[10.5px] uppercase tracking-[0.12em] text-ink-3 shrink-0">{s.label}</div>
            <div className="flex-1 inset-well overflow-hidden" style={{ height: 30 }}>
              <div
                className="h-full flex items-center justify-end pr-3 bar-grow origin-left"
                style={{
                  width: `${w}%`,
                  background: `linear-gradient(90deg, ${alpha(color, 13)}, ${alpha(color, 73)})`,
                  animationDelay: `${i * 110}ms`,
                  borderRadius: 10,
                }}
              >
                <span className="text-[11.5px] font-semibold tnum" style={{ color: "#12180F" }}>
                  {s.value.toLocaleString("pt-BR")}
                </span>
              </div>
            </div>
            <div className="w-[54px] text-right text-[11px] font-semibold tnum text-ink-3 shrink-0">
              {i > 0 ? fmtPctAbs(conv) : "—"}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------- scatter quadrantes */

export function Quadrant({
  points, xLabel, yLabel, height = 320, xFmt = fmtCompact, yFmt = (v: number) => `${v.toFixed(0)}%`,
}: {
  points: { x: number; y: number; r: number; label: string; color: string }[];
  xLabel: string; yLabel: string; height?: number;
  xFmt?: (v: number) => string; yFmt?: (v: number) => string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 700, H = height, pad = 46;
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const xMax = Math.max(...xs) * 1.1 || 1, yMax = Math.max(...ys) * 1.1 || 1;
  const yMin = Math.min(...ys, 0) * 1.1;
  const xAt = (v: number) => pad + (v / xMax) * (W - pad - 20);
  const yAt = (v: number) => H - pad - ((v - yMin) / (yMax - yMin || 1)) * (H - pad - 20);
  const xMid = xMax / 2, yMid = (yMax + yMin) / 2;
  const maxR = Math.max(...points.map((p) => p.r)) || 1;

  return (
    <div className="relative w-full" style={{ height: H }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full overflow-visible">
        <line x1={xAt(xMid)} y1={20} x2={xAt(xMid)} y2={H - pad} stroke="var(--grid-strong)" strokeDasharray="4 5" />
        <line x1={pad} y1={yAt(yMid)} x2={W - 20} y2={yAt(yMid)} stroke="var(--grid-strong)" strokeDasharray="4 5" />
        <text x={W - 24} y={yAt(yMid) - 8} textAnchor="end" className="fill-ink-4" style={{ fontSize: 8.5, letterSpacing: "0.16em" }}>ESTRELA</text>
        <text x={pad + 4} y={yAt(yMid) - 8} className="fill-ink-4" style={{ fontSize: 8.5, letterSpacing: "0.16em" }}>ALAVANCA</text>
        <text x={W - 24} y={H - pad - 8} textAnchor="end" className="fill-ink-4" style={{ fontSize: 8.5, letterSpacing: "0.16em" }}>REVISAR</text>
        <text x={pad + 4} y={H - pad - 8} className="fill-ink-4" style={{ fontSize: 8.5, letterSpacing: "0.16em" }}>MANTER</text>
        <line x1={pad} y1={H - pad} x2={W - 20} y2={H - pad} stroke="var(--grid-strong)" />
        <line x1={pad} y1={20} x2={pad} y2={H - pad} stroke="var(--grid-strong)" />
        <text x={W / 2} y={H - 10} textAnchor="middle" className="fill-ink-3" style={{ fontSize: 9.5, letterSpacing: "0.14em" }}>{xLabel}</text>
        <text x={12} y={H / 2} textAnchor="middle" transform={`rotate(-90 12 ${H / 2})`} className="fill-ink-3" style={{ fontSize: 9.5, letterSpacing: "0.14em" }}>{yLabel}</text>

        {points.map((p, i) => {
          const rr = 6 + (p.r / maxR) * 20;
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} className="pop-in" style={{ cursor: "pointer", animationDelay: `${i * 40}ms` }}>
              <circle cx={xAt(p.x)} cy={yAt(p.y)} r={rr} fill={p.color} opacity={hover === i ? 0.85 : 0.42}
                stroke={p.color} strokeWidth="1.2" style={{ filter: hover === i ? `drop-shadow(0 0 14px ${p.color})` : undefined }} />
            </g>
          );
        })}

        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <text key={f} x={pad - 6} y={yAt(yMin + (yMax - yMin) * f) + 3} textAnchor="end" className="fill-ink-4" style={{ fontSize: 8.5 }}>
            {yFmt(yMin + (yMax - yMin) * f)}
          </text>
        ))}
      </svg>
      {hover !== null && (
        <div className="absolute chip px-3 py-2 pointer-events-none z-10"
          style={{ left: `${(xAt(points[hover].x) / W) * 100}%`, top: `${(yAt(points[hover].y) / H) * 100}%`, transform: "translate(-50%,-135%)" }}>
          <div className="text-[11px] text-ink whitespace-nowrap max-w-[200px] truncate">{points[hover].label}</div>
          <div className="text-[10.5px] tnum text-ink-3">{xFmt(points[hover].x)} · {yFmt(points[hover].y)}</div>
        </div>
      )}
    </div>
  );
}
