"use client";

import { useState } from "react";
import { fmtCompact } from "@/lib/format";
import { alpha } from "@/lib/theme";

export function ForecastChart({
  histLabels, history, fcLabels, forecast, lower, upper, color = "var(--color-lime)", height = 300, budget,
}: {
  histLabels: string[];
  history: number[];
  fcLabels: string[];
  forecast: number[];
  lower: number[];
  upper: number[];
  color?: string;
  height?: number;
  budget?: number[];
}) {
  const [hover, setHover] = useState<number | null>(null);
  const labels = [...histLabels, ...fcLabels];
  const n = labels.length;
  const W = 960, H = height, padL = 54, padR = 16, padT = 22, padB = 30;
  const iw = W - padL - padR, ih = H - padT - padB;
  const max = Math.max(...history, ...upper, ...(budget ?? [0])) * 1.06 || 1;
  const xAt = (i: number) => padL + (i / (n - 1 || 1)) * iw;
  const yAt = (v: number) => padT + ih - (v / max) * ih;
  const split = history.length - 1;

  const histPath = history.map((v, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ");
  const fcPath = [history[history.length - 1], ...forecast]
    .map((v, i) => `${i === 0 ? "M" : "L"}${xAt(split + i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ");
  const bandTop = [history[history.length - 1], ...upper].map((v, i) => `${i === 0 ? "M" : "L"}${xAt(split + i)},${yAt(v)}`).join(" ");
  const bandBottom = [history[history.length - 1], ...lower].map((v, i) => `L${xAt(split + i)},${yAt(v)}`).reverse().join(" ");
  const band = `${bandTop} ${bandBottom} Z`;

  const allValues = [...history, ...forecast];

  return (
    <div className="relative w-full" style={{ height: H }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full overflow-visible" preserveAspectRatio="none"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const idx = Math.round((((e.clientX - r.left) / r.width) * W - padL) / iw * (n - 1));
          setHover(idx >= 0 && idx < n ? idx : null);
        }}
      >
        <defs>
          <linearGradient id="fc-hist" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.26" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
          <linearGradient id="fc-band" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.20" />
            <stop offset="100%" stopColor={color} stopOpacity="0.04" />
          </linearGradient>
        </defs>

        {[0, 1, 2, 3, 4].map((i) => {
          const y = padT + (ih / 4) * i;
          return (
            <g key={i}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--grid)" strokeDasharray="2 6" />
              <text x={padL - 8} y={y + 3.5} textAnchor="end" className="fill-ink-4" style={{ fontSize: 9 }}>
                {fmtCompact(max - (max / 4) * i)}
              </text>
            </g>
          );
        })}

        <path d={`${histPath} L${xAt(split)},${padT + ih} L${padL},${padT + ih} Z`} fill="url(#fc-hist)" className="area-fade" />
        <path d={band} fill="url(#fc-band)" className="area-fade" />

        {budget && (
          <path d={budget.map((v, i) => `${i === 0 ? "M" : "L"}${xAt(i)},${yAt(v)}`).join(" ")}
            fill="none" stroke="var(--color-ink-3)" strokeWidth="1.3" strokeDasharray="5 5" opacity="0.75" />
        )}

        <path d={histPath} fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round" className="line-draw"
          style={{ filter: `drop-shadow(0 3px 12px ${alpha(color, 33)})` }} />
        <path d={fcPath} fill="none" stroke={color} strokeWidth="2" strokeDasharray="6 5" strokeLinecap="round" opacity="0.92" />

        <line x1={xAt(split)} y1={padT} x2={xAt(split)} y2={padT + ih} stroke="rgba(209, 249, 92,0.35)" strokeWidth="1" />
        <text x={xAt(split) + 6} y={padT + 10} className="fill-lime" style={{ fontSize: 8.5, letterSpacing: "0.14em" }}>
          PROJETADO
        </text>

        {[...history, ...forecast].map((v, i) =>
          i === hover ? <circle key={i} cx={xAt(i)} cy={yAt(v)} r="4.5" fill="var(--surf-e)" stroke={color} strokeWidth="2" /> : null
        )}
        {hover !== null && <line x1={xAt(hover)} y1={padT} x2={xAt(hover)} y2={padT + ih} stroke="var(--grid-strong)" />}

        {labels.map((l, i) => {
          const step = Math.ceil(n / 15);
          if (i % step !== 0 && i !== n - 1) return null;
          return (
            <text key={i} x={xAt(i)} y={H - 10} textAnchor="middle"
              className={i > split ? "fill-lime/70" : "fill-ink-4"} style={{ fontSize: 9.5 }}>{l}</text>
          );
        })}
      </svg>

      {hover !== null && (
        <div className="absolute chip px-3 py-2 pointer-events-none z-10"
          style={{ left: `${(xAt(hover) / W) * 100}%`, top: 2, transform: `translateX(${hover > n * 0.7 ? "-105%" : "8px"})` }}>
          <div className="text-[9.5px] uppercase tracking-[0.16em] text-ink-3">{labels[hover]}</div>
          <div className="text-[14px] font-semibold tnum text-ink">{fmtCompact(allValues[hover] ?? 0)}</div>
          {hover > split && (
            <div className="text-[10px] text-ink-3 mt-1 tnum">
              {fmtCompact(lower[hover - split - 1] ?? 0)} — {fmtCompact(upper[hover - split - 1] ?? 0)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
