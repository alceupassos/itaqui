"use client";
import { colorKey } from "@/lib/theme";

export function Sparkline({ data, color = "var(--color-lime)", height = 42, fill = true }: {
  data: number[]; color?: string; height?: number; fill?: boolean;
}) {
  if (!data.length) return null;
  const w = 120;
  const h = height;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1 || 1)) * w;
    const y = h - 4 - ((v - min) / span) * (h - 10);
    return [x, y] as const;
  });
  const path = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const area = `${path} L${w},${h} L0,${h} Z`;
  // a cor virou `var(--x)`: parenteses e tracos nao servem como id de SVG
  const id = `sp-${colorKey(color)}-${data.length}`;
  const last = pts[pts.length - 1];

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full overflow-visible" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.34" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill && <path d={area} fill={`url(#${id})`} className="area-fade" />}
      <path d={path} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="line-draw" />
      <circle cx={last[0]} cy={last[1]} r="2.6" fill={color} className="pop-in" style={{ animationDelay: "900ms" }} />
      <circle cx={last[0]} cy={last[1]} r="5.5" fill={color} opacity="0.22" className="pulse-dot" />
    </svg>
  );
}
