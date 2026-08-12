"use client";

import { useState } from "react";
import { alpha } from "@/lib/theme";

export interface Bubble { label: string; value: number; color: string; sub?: string }

/** Empacotamento circular deterministico (espiral com resolucao de colisao). */
export function BubblePack({ items, height = 300 }: { items: Bubble[]; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 420, H = height;
  const total = items.reduce((s, b) => s + b.value, 0) || 1;
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const maxR = Math.min(W, H) * 0.28;
  const placed: { x: number; y: number; r: number; b: Bubble; pct: number }[] = [];

  for (const b of sorted) {
    const pct = (b.value / total) * 100;
    const r = Math.max(20, maxR * Math.sqrt(b.value / (sorted[0]?.value || 1)));
    let best = { x: W / 2, y: H / 2 };
    if (placed.length) {
      let found = false;
      for (let ring = 1; ring <= 60 && !found; ring++) {
        for (let a = 0; a < 24; a++) {
          const ang = (a / 24) * Math.PI * 2 + ring * 0.4;
          const dist = ring * 5;
          const x = W / 2 + Math.cos(ang) * dist;
          const y = H / 2 + Math.sin(ang) * dist;
          if (x - r < 4 || x + r > W - 4 || y - r < 4 || y + r > H - 4) continue;
          const ok = placed.every((p) => Math.hypot(p.x - x, p.y - y) >= p.r + r + 3);
          if (ok) { best = { x, y }; found = true; break; }
        }
      }
    }
    placed.push({ ...best, r, b, pct });
  }

  return (
    <div className="relative w-full" style={{ height: H }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full">
        <defs>
          {placed.map((p, i) => (
            <radialGradient key={i} id={`bb-${i}`} cx="34%" cy="28%" r="78%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.5" />
              <stop offset="42%" stopColor={p.b.color} stopOpacity="0.95" />
              <stop offset="100%" stopColor={p.b.color} stopOpacity="0.62" />
            </radialGradient>
          ))}
        </defs>
        {placed.map((p, i) => (
          <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
            className="pop-in floaty" style={{ animationDelay: `${i * 110}ms, ${i * 400}ms`, cursor: "pointer" }}>
            <circle cx={p.x} cy={p.y} r={p.r + (hover === i ? 4 : 0)} fill={`url(#bb-${i})`}
              stroke="rgba(255,255,255,0.24)" strokeWidth="1"
              style={{ filter: `drop-shadow(0 10px 22px ${alpha(p.b.color, 33)})`, transition: "r 240ms" }} />
            <circle cx={p.x - p.r * 0.3} cy={p.y - p.r * 0.38} r={p.r * 0.2} fill="#ffffff" opacity="0.22" />
            {p.r > 34 && (
              <>
                <text x={p.x} y={p.y - 2} textAnchor="middle" style={{ fontSize: Math.min(12, p.r * 0.26), fontWeight: 650, fill: "#12180F" }}>
                  {p.b.label.length > 14 ? p.b.label.slice(0, 13) + "…" : p.b.label}
                </text>
                <text x={p.x} y={p.y + Math.min(14, p.r * 0.32)} textAnchor="middle"
                  style={{ fontSize: Math.min(13, p.r * 0.3), fontWeight: 750, fill: "#12180F" }}>
                  {p.pct.toFixed(1)}%
                </text>
              </>
            )}
          </g>
        ))}
      </svg>
      {hover !== null && placed[hover].r <= 34 && (
        <div className="absolute chip px-3 py-2 pointer-events-none"
          style={{ left: `${(placed[hover].x / W) * 100}%`, top: `${(placed[hover].y / H) * 100}%`, transform: "translate(-50%,-140%)" }}>
          <div className="text-[11px] text-ink whitespace-nowrap">{placed[hover].b.label}</div>
          <div className="text-[12px] font-semibold tnum text-lime">{placed[hover].pct.toFixed(1)}%</div>
        </div>
      )}
    </div>
  );
}
