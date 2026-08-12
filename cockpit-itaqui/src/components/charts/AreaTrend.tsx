"use client";

import { useState } from "react";
import { fmtCompact } from "@/lib/format";
import { alpha } from "@/lib/theme";

export interface AreaSeries {
  label: string;
  data: number[];
  color: string;
  dashed?: boolean;
  fill?: boolean;
}

export function AreaTrend({
  labels, series, height = 280, formatter = fmtCompact, showBars = true, marker,
}: {
  labels: string[];
  series: AreaSeries[];
  height?: number;
  formatter?: (v: number) => string;
  showBars?: boolean;
  marker?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 960;
  const H = height;
  const padL = 52, padR = 16, padT = 20, padB = 30;
  const n = labels.length;
  const all = series.flatMap((s) => s.data);
  const max = Math.max(...all) * 1.08 || 1;
  const min = 0;
  const iw = W - padL - padR;
  const ih = H - padT - padB;
  const xAt = (i: number) => padL + (i / (n - 1 || 1)) * iw;
  const yAt = (v: number) => padT + ih - ((v - min) / (max - min || 1)) * ih;
  const active = hover;

  return (
    <div className="relative w-full" style={{ height: H }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-full overflow-visible"
        preserveAspectRatio="none"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          const idx = Math.round(((px - padL) / iw) * (n - 1));
          setHover(idx >= 0 && idx < n ? idx : null);
        }}
      >
        <defs>
          {series.map((s, si) => (
            <linearGradient key={si} id={`ar-${si}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity="0.30" />
              <stop offset="70%" stopColor={s.color} stopOpacity="0.05" />
              <stop offset="100%" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>

        {[0, 1, 2, 3, 4].map((i) => {
          const y = padT + (ih / 4) * i;
          return (
            <g key={i}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--grid)" strokeDasharray="2 6" />
              <text x={padL - 8} y={y + 3.5} textAnchor="end" className="fill-ink-4" style={{ fontSize: 9 }}>
                {formatter(max - (max / 4) * i)}
              </text>
            </g>
          );
        })}

        {showBars && series[0] && series[0].data.map((v, i) => {
          const x = xAt(i);
          const y = yAt(v);
          const bw = Math.max(2, iw / n * 0.36);
          return (
            <rect
              key={i} x={x - bw / 2} y={y} width={bw} height={padT + ih - y}
              fill={series[0].color} opacity={active === i ? 0.3 : 0.11} rx="1"
              className="bar-grow" style={{ animationDelay: `${i * 26}ms` }}
            />
          );
        })}

        {series.map((s, si) => {
          const path = s.data.map((v, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ");
          const area = `${path} L${xAt(s.data.length - 1)},${padT + ih} L${padL},${padT + ih} Z`;
          return (
            <g key={si}>
              {s.fill !== false && <path d={area} fill={`url(#ar-${si})`} className="area-fade" />}
              <path
                d={path} fill="none" stroke={s.color} strokeWidth={si === 0 ? 2.2 : 1.6}
                strokeLinecap="round" strokeLinejoin="round"
                strokeDasharray={s.dashed ? "5 5" : undefined}
                className={s.dashed ? undefined : "line-draw"}
                opacity={s.dashed ? 0.7 : 1}
                style={{ filter: si === 0 ? `drop-shadow(0 3px 10px ${alpha(s.color, 33)})` : undefined }}
              />
            </g>
          );
        })}

        {marker !== undefined && marker >= 0 && marker < n && (
          <line x1={xAt(marker)} y1={padT} x2={xAt(marker)} y2={padT + ih}
            stroke="rgba(209, 249, 92,0.4)" strokeWidth="1" strokeDasharray="3 4" />
        )}

        {active !== null && (
          <>
            <line x1={xAt(active)} y1={padT} x2={xAt(active)} y2={padT + ih} stroke="var(--grid-strong)" strokeWidth="1" />
            {series.map((s, si) => (
              <circle key={si} cx={xAt(active)} cy={yAt(s.data[active] ?? 0)} r="4"
                fill="var(--surf-e)" stroke={s.color} strokeWidth="2" />
            ))}
          </>
        )}

        {labels.map((l, i) => {
          const step = Math.ceil(n / 14);
          if (i % step !== 0 && i !== n - 1) return null;
          return (
            <text key={i} x={xAt(i)} y={H - 10} textAnchor="middle"
              className={active === i ? "fill-ink" : "fill-ink-4"} style={{ fontSize: 9.5 }}>
              {l}
            </text>
          );
        })}
      </svg>

      {active !== null && (
        <div
          className="absolute chip px-3 py-2 pointer-events-none z-10 min-w-[130px]"
          style={{ left: `${(xAt(active) / W) * 100}%`, top: 4, transform: `translateX(${active > n * 0.7 ? "-105%" : "8px"})` }}
        >
          <div className="text-[9.5px] uppercase tracking-[0.16em] text-ink-3 mb-1.5">{labels[active]}</div>
          {series.map((s) => (
            <div key={s.label} className="flex items-center justify-between gap-3 text-[11.5px]">
              <span className="flex items-center gap-1.5 text-ink-3">
                <span className="w-2 h-2 rounded-full" style={{ background: s.color }} />
                {s.label}
              </span>
              <span className="font-semibold tnum text-ink">{formatter(s.data[active] ?? 0)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
