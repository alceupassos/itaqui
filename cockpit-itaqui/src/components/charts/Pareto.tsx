"use client";

import { useState } from "react";
import { fmtCompact } from "@/lib/format";

export function ParetoChart({
  items, height = 300, color = "var(--color-lime)", limit = 22,
}: {
  items: { label: string; value: number; cum: number }[];
  height?: number;
  color?: string;
  limit?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const data = items.slice(0, limit);
  const W = 960, H = height, padL = 50, padR = 42, padT = 20, padB = 46;
  const iw = W - padL - padR, ih = H - padT - padB;
  const max = Math.max(...data.map((d) => d.value)) || 1;
  const slot = iw / data.length;
  const bw = Math.min(24, slot * 0.62);
  const xAt = (i: number) => padL + slot * i + slot / 2;
  const yBar = (v: number) => padT + ih - (v / max) * ih;
  const yCum = (p: number) => padT + ih - (p / 100) * ih;
  const cumPath = data.map((d, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yCum(d.cum).toFixed(1)}`).join(" ");
  const idx80 = data.findIndex((d) => d.cum >= 80);

  return (
    <div className="relative w-full" style={{ height: H }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full overflow-visible" preserveAspectRatio="none">
        <defs>
          <linearGradient id="pa-bar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.85" />
            <stop offset="100%" stopColor={color} stopOpacity="0.16" />
          </linearGradient>
        </defs>

        {[0, 25, 50, 75, 100].map((p) => (
          <g key={p}>
            <line x1={padL} y1={yCum(p)} x2={W - padR} y2={yCum(p)} stroke="var(--grid)" strokeDasharray="2 6" />
            <text x={W - padR + 6} y={yCum(p) + 3.5} className="fill-ink-4" style={{ fontSize: 9 }}>{p}%</text>
          </g>
        ))}

        <line x1={padL} y1={yCum(80)} x2={W - padR} y2={yCum(80)} stroke="var(--color-warn)" strokeWidth="1" strokeDasharray="6 4" opacity="0.75" />
        <text x={padL + 4} y={yCum(80) - 6} className="fill-warn" style={{ fontSize: 8.5, letterSpacing: "0.14em" }}>REGRA 80/20</text>

        {data.map((d, i) => (
          <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} style={{ cursor: "pointer" }}>
            <rect x={padL + slot * i} y={padT} width={slot} height={ih} fill="transparent" />
            <rect
              x={xAt(i) - bw / 2} y={yBar(d.value)} width={bw} height={padT + ih - yBar(d.value)} rx="2"
              fill={i <= idx80 ? "url(#pa-bar)" : "rgba(255,255,255,0.10)"}
              stroke={hover === i ? color : "transparent"} strokeWidth="1"
              className="bar-grow" style={{ animationDelay: `${i * 30}ms` }}
            />
          </g>
        ))}

        <path d={cumPath} fill="none" stroke="var(--color-up)" strokeWidth="2" strokeLinecap="round" className="line-draw"
          style={{ filter: "drop-shadow(0 2px 8px rgba(134,197,68,0.5))" }} />
        {data.map((d, i) =>
          i % 3 === 0 || hover === i ? <circle key={i} cx={xAt(i)} cy={yCum(d.cum)} r={hover === i ? 4 : 2.4} fill="var(--color-up)" /> : null
        )}

        {idx80 >= 0 && (
          <line x1={xAt(idx80)} y1={padT} x2={xAt(idx80)} y2={padT + ih} stroke="var(--color-warn)" strokeWidth="1" strokeDasharray="3 4" opacity="0.6" />
        )}

        {data.map((d, i) => (
          <text key={i} x={xAt(i)} y={H - 30} textAnchor="end" transform={`rotate(-52 ${xAt(i)} ${H - 30})`}
            className={hover === i ? "fill-ink" : "fill-ink-4"} style={{ fontSize: 8.5 }}>
            {d.label.length > 17 ? d.label.slice(0, 16) + "…" : d.label}
          </text>
        ))}
      </svg>

      {hover !== null && (
        <div className="absolute chip px-3 py-2 pointer-events-none z-10"
          style={{ left: `${(xAt(hover) / W) * 100}%`, top: 0, transform: `translateX(${hover > data.length * 0.6 ? "-105%" : "8px"})` }}>
          <div className="text-[10px] text-ink-3 mb-1 max-w-[190px] truncate">{data[hover].label}</div>
          <div className="text-[13px] font-semibold tnum text-ink">{fmtCompact(data[hover].value)}</div>
          <div className="text-[10.5px] tnum text-moss">acumulado {data[hover].cum.toFixed(1)}%</div>
        </div>
      )}
    </div>
  );
}
