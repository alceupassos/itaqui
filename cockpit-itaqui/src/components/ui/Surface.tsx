"use client";

import { useCallback, type CSSProperties, type ReactNode } from "react";

export function Surface({
  children, className = "", lime = false, hover = true, delay = 0, style, as: _as, ...rest
}: {
  children: ReactNode;
  className?: string;
  lime?: boolean;
  hover?: boolean;
  delay?: number;
  style?: CSSProperties;
  as?: never;
  /** repassa `data-help` para o modo explicativo — o card inteiro vira o alvo */
} & Record<`data-${string}`, string | undefined>) {
  const onMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
    el.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
  }, []);

  return (
    <div
      {...rest}
      onMouseMove={hover ? onMove : undefined}
      className={`surface ${lime ? "surface-lime" : ""} ${hover ? "surface-hover" : ""} animate-rise ${className}`}
      style={{ animationDelay: `${delay}ms`, ...style }}
    >
      {children}
    </div>
  );
}

export function PanelHeader({
  eyebrow, title, right, dense = false,
}: { eyebrow?: string; title: ReactNode; right?: ReactNode; dense?: boolean }) {
  return (
    <div className={`flex items-start justify-between gap-4 ${dense ? "mb-3" : "mb-5"}`}>
      <div className="min-w-0">
        {eyebrow && (
          <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-ink-3 mb-1.5">{eyebrow}</div>
        )}
        <div className="text-[13px] font-semibold uppercase tracking-[0.16em] text-ink">{title}</div>
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}

export function Dots() {
  return (
    <div className="flex gap-[3px] items-center opacity-40">
      {[0, 1, 2].map((i) => (
        <span key={i} className="w-[3px] h-[3px] rounded-full bg-ink-2" />
      ))}
    </div>
  );
}
