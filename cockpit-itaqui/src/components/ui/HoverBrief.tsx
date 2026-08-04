"use client";

import { useRef, useState, type ReactNode } from "react";

export interface Brief {
  title: string;
  reading: string;
  forecast: { label: string; value: string; confidence: number };
  drivers?: { label: string; value: string }[];
  action: string;
  owner: string;
  horizon: string;
  severity?: "critico" | "atencao" | "oportunidade" | "positivo";
}

const TONE: Record<NonNullable<Brief["severity"]>, { color: string; label: string }> = {
  critico: { color: "#D9765F", label: "Ação imediata" },
  atencao: { color: "#D9A441", label: "Requer atenção" },
  oportunidade: { color: "#DBBE86", label: "Oportunidade" },
  positivo: { color: "#8FB43A", label: "Sob controle" },
};

/**
 * Envolve qualquer card e revela um painel contextual no hover,
 * com leitura do indicador, previsão do motor e ação necessária.
 */
export function HoverBrief({
  brief, children, delay = 320, align = "auto", className = "",
}: {
  brief?: Brief;
  children: ReactNode;
  delay?: number;
  align?: "left" | "right" | "auto";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState<"left" | "right">("left");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  if (!brief) return <>{children}</>;
  const tone = TONE[brief.severity ?? "oportunidade"];

  const enter = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (align === "auto" && ref.current) {
        const r = ref.current.getBoundingClientRect();
        setSide(r.left + r.width / 2 > window.innerWidth * 0.62 ? "right" : "left");
      } else if (align !== "auto") setSide(align);
      setOpen(true);
    }, delay);
  };
  const leave = () => {
    if (timer.current) clearTimeout(timer.current);
    setOpen(false);
  };

  return (
    <div ref={ref} className={`relative ${className}`} onMouseEnter={enter} onMouseLeave={leave}>
      {children}
      {open && (
        <div
          className="brief-panel absolute z-50 w-[330px] pointer-events-none"
          style={{ top: "calc(100% + 10px)", [side]: 0 } as React.CSSProperties}
        >
          <div className="surface p-4" style={{ borderColor: `${tone.color}3A` }}>
            <div className="flex items-center gap-2.5 mb-3">
              <span className="w-[7px] h-[7px] rounded-full pulse-dot" style={{ background: tone.color, boxShadow: `0 0 10px ${tone.color}` }} />
              <span className="text-[9px] font-semibold uppercase tracking-[0.18em]" style={{ color: tone.color }}>
                {tone.label}
              </span>
              <span className="ml-auto text-[9px] uppercase tracking-[0.14em] text-ink-4">{brief.horizon}</span>
            </div>

            <div className="text-[12.5px] font-semibold text-ink leading-snug mb-2">{brief.title}</div>
            <p className="text-[11.5px] text-ink-2 leading-relaxed mb-3">{brief.reading}</p>

            {brief.drivers && brief.drivers.length > 0 && (
              <div className="space-y-1.5 mb-3">
                {brief.drivers.map((dr) => (
                  <div key={dr.label} className="flex items-center justify-between gap-3 text-[11px]">
                    <span className="text-ink-3">{dr.label}</span>
                    <span className="tnum font-semibold text-ink-2">{dr.value}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="inset-well px-3.5 py-2.5 mb-3">
              <div className="flex items-center justify-between gap-3 mb-2">
                <span className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-ink-3">{brief.forecast.label}</span>
                <span className="text-[12.5px] font-semibold tnum" style={{ color: tone.color }}>{brief.forecast.value}</span>
              </div>
              <div className="h-[3px] rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,.07)" }}>
                <div className="h-full rounded-full bar-slide"
                  style={{ width: `${brief.forecast.confidence}%`, background: `linear-gradient(90deg, ${tone.color}55, ${tone.color})` }} />
              </div>
              <div className="text-[9px] uppercase tracking-[0.12em] text-ink-4 mt-1.5 text-right tnum">
                confiança do modelo {brief.forecast.confidence}%
              </div>
            </div>

            <div className="border-l-2 pl-3" style={{ borderColor: tone.color }}>
              <div className="text-[9px] font-semibold uppercase tracking-[0.18em] text-gold/80 mb-1.5">Ação necessária</div>
              <p className="text-[11.5px] text-ink leading-relaxed">{brief.action}</p>
              <div className="text-[9.5px] uppercase tracking-[0.12em] text-ink-4 mt-2">{brief.owner}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
