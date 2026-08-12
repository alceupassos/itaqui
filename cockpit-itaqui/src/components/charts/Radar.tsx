"use client";

import { useState } from "react";
import { alpha } from "@/lib/theme";

export function RadarChart({
  axes, series, size = 260,
}: {
  axes: string[];
  series: { label: string; values: number[]; color: string }[];
  size?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const cx = size / 2, cy = size / 2, r = size / 2 - 46;
  const n = axes.length;
  const ang = (i: number) => (i / n) * Math.PI * 2 - Math.PI / 2;
  const pt = (i: number, v: number) => [cx + Math.cos(ang(i)) * r * (v / 100), cy + Math.sin(ang(i)) * r * (v / 100)] as const;

  return (
    <svg width={size} height={size} className="overflow-visible">
      <defs>
        {series.map((s, si) => (
          <radialGradient key={si} id={`rd-${si}`}>
            <stop offset="0%" stopColor={s.color} stopOpacity="0.55" />
            <stop offset="100%" stopColor={s.color} stopOpacity="0.14" />
          </radialGradient>
        ))}
      </defs>

      {[20, 40, 60, 80, 100].map((lvl) => (
        <polygon
          key={lvl}
          points={axes.map((_, i) => pt(i, lvl).join(",")).join(" ")}
          fill="none"
          stroke="var(--grid)"
          strokeWidth="1"
        />
      ))}
      {axes.map((_, i) => (
        <line key={i} x1={cx} y1={cy} x2={pt(i, 100)[0]} y2={pt(i, 100)[1]} stroke="var(--grid)" />
      ))}

      {series.map((s, si) => (
        <g key={si}>
          <polygon
            points={s.values.map((v, i) => pt(i, v).join(",")).join(" ")}
            fill={`url(#rd-${si})`}
            stroke={s.color}
            strokeWidth="1.8"
            strokeLinejoin="round"
            className="pop-in"
            style={{ animationDelay: `${si * 160}ms`, filter: `drop-shadow(0 0 12px ${alpha(s.color, 33)})` }}
          />
          {s.values.map((v, i) => (
            <circle key={i} cx={pt(i, v)[0]} cy={pt(i, v)[1]} r={hover === i ? 4.5 : 2.6} fill={s.color}
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} style={{ cursor: "pointer" }} />
          ))}
        </g>
      ))}

      {axes.map((a, i) => {
        const [x, y] = pt(i, 128);
        return (
          <g key={a}>
            <text x={x} y={y - 4} textAnchor="middle" className={hover === i ? "fill-ink" : "fill-ink-3"}
              style={{ fontSize: 9, letterSpacing: "0.08em", fontWeight: 600 }}>
              {a}
            </text>
            <text x={x} y={y + 8} textAnchor="middle" className="fill-lime" style={{ fontSize: 10.5, fontWeight: 700 }}>
              {Math.round(series[0]?.values[i] ?? 0)}%
            </text>
          </g>
        );
      })}
    </svg>
  );
}
