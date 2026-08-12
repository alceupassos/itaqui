"use client";

import { useState } from "react";
import { fmtCompact } from "@/lib/format";
import { alpha } from "@/lib/theme";

/**
 * Barras com face superior e lateral (relevo 3D) — referencia visual do layout.
 */
export function Bars3D({
  labels, values, highlightIndex, color = "var(--color-lime)", height = 260, formatter = fmtCompact, secondary,
}: {
  labels: string[];
  values: number[];
  highlightIndex?: number;
  color?: string;
  height?: number;
  formatter?: (v: number) => string;
  secondary?: number[];
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...values, ...(secondary ?? [0])) || 1;
  const n = values.length;
  const W = 900;
  const H = height;
  const padL = 46;
  const padB = 30;
  const padT = 22;
  const innerW = W - padL - 14;
  const slot = innerW / n;
  const bw = Math.min(30, slot * 0.46);
  const depth = Math.max(4, bw * 0.26);
  const active = hover ?? highlightIndex ?? -1;

  const ticks = 4;
  return (
    <div className="relative w-full" style={{ height: H }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full overflow-visible" preserveAspectRatio="none">
        <defs>
          <linearGradient id="b3d-face" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.03" />
          </linearGradient>
          <linearGradient id="b3d-hot" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="1" />
            <stop offset="100%" stopColor={color} stopOpacity="0.42" />
          </linearGradient>
        </defs>

        {Array.from({ length: ticks + 1 }, (_, i) => {
          const y = padT + ((H - padT - padB) / ticks) * i;
          const v = max - (max / ticks) * i;
          return (
            <g key={i}>
              <line x1={padL} y1={y} x2={W - 10} y2={y} stroke="var(--grid)" strokeDasharray="2 5" />
              <text x={padL - 8} y={y + 3.5} textAnchor="end" className="fill-ink-4" style={{ fontSize: 9 }}>
                {formatter(v)}
              </text>
            </g>
          );
        })}

        {values.map((v, i) => {
          const bh = Math.max(2, (v / max) * (H - padT - padB));
          const x = padL + slot * i + (slot - bw) / 2;
          const y = H - padB - bh;
          const isActive = i === active;
          return (
            <g
              key={i}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              style={{ cursor: "pointer" }}
            >
              <rect x={padL + slot * i} y={padT} width={slot} height={H - padT - padB} fill="transparent" />
              {/* lateral */}
              <path
                d={`M${x + bw},${y} L${x + bw + depth},${y - depth * 0.55} L${x + bw + depth},${H - padB - depth * 0.55} L${x + bw},${H - padB} Z`}
                fill={isActive ? color : "#ffffff"}
                opacity={isActive ? 0.42 : 0.05}
                className="bar-grow"
                style={{ animationDelay: `${i * 42}ms` }}
              />
              {/* topo */}
              <path
                d={`M${x},${y} L${x + depth},${y - depth * 0.55} L${x + bw + depth},${y - depth * 0.55} L${x + bw},${y} Z`}
                fill={isActive ? "#ffffff" : "#ffffff"}
                opacity={isActive ? 0.9 : 0.16}
                className="pop-in"
                style={{ animationDelay: `${i * 42 + 240}ms` }}
              />
              {/* frente */}
              <rect
                x={x} y={y} width={bw} height={bh} rx="2"
                fill={isActive ? "url(#b3d-hot)" : "url(#b3d-face)"}
                stroke={isActive ? color : "rgba(255,255,255,0.09)"}
                strokeWidth={isActive ? 1 : 0.6}
                className="bar-grow"
                style={{ animationDelay: `${i * 42}ms`, filter: isActive ? `drop-shadow(0 0 14px ${alpha(color, 40)})` : undefined }}
              />
            </g>
          );
        })}

        {labels.map((l, i) => (
          <text
            key={i}
            x={padL + slot * i + slot / 2}
            y={H - 10}
            textAnchor="middle"
            className={i === active ? "fill-ink" : "fill-ink-4"}
            style={{ fontSize: 9.5, fontWeight: i === active ? 700 : 500 }}
          >
            {l}
          </text>
        ))}
      </svg>

      {active >= 0 && values[active] !== undefined && (
        <div
          className="absolute pointer-events-none chip px-3 py-2 z-10"
          style={{
            left: `${((padL + slot * active + slot / 2) / W) * 100}%`,
            top: 0,
            transform: "translate(-50%, -4px)",
          }}
        >
          <div className="text-[13px] font-semibold tnum text-ink whitespace-nowrap">{formatter(values[active])}</div>
          <div className="text-[9.5px] text-ink-3 uppercase tracking-[0.14em]">{labels[active]}</div>
        </div>
      )}
    </div>
  );
}
