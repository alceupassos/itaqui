"use client";

import { useState, type ReactNode } from "react";
import {
  FloatingPortal, autoUpdate, flip, offset, shift, size, useDismiss,
  useFloating, useHover, useInteractions, useRole, safePolygon,
} from "@floating-ui/react";
import { alpha } from "@/lib/theme";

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
  critico: { color: "var(--color-down)", label: "Ação imediata" },
  atencao: { color: "var(--color-warn)", label: "Requer atenção" },
  oportunidade: { color: "var(--color-lime)", label: "Oportunidade" },
  positivo: { color: "var(--color-up)", label: "Sob controle" },
};

/**
 * Painel contextual de hover.
 *
 * O posicionamento é resolvido pelo @floating-ui: o painel vira de lado quando
 * não cabe abaixo (flip), desliza para dentro quando encosta na borda (shift) e
 * ganha rolagem própria quando a tela é baixa (size). Na prática: ele nunca sai
 * da tela, que era o defeito da versão anterior.
 *
 * A borda recebe um filete de luz percorrendo o perímetro — quatro segundos por
 * volta, fino o bastante para não disputar com o conteúdo.
 */
export function HoverBrief({
  brief, children, delay = 320, className = "",
}: {
  brief?: Brief;
  children: ReactNode;
  delay?: number;
  /** mantido por compatibilidade — o lado agora é decidido por colisão */
  align?: "left" | "right" | "auto";
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: "bottom-start",
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(10),
      flip({ fallbackPlacements: ["top-start", "bottom-end", "top-end", "right", "left"], padding: 12 }),
      shift({ padding: 12 }),
      size({
        padding: 12,
        apply({ availableHeight, elements }) {
          Object.assign(elements.floating.style, {
            maxHeight: `${Math.max(220, availableHeight)}px`,
            overflowY: "auto",
          });
        },
      }),
    ],
  });

  const hover = useHover(context, { delay: { open: delay, close: 60 }, handleClose: safePolygon() });
  const role = useRole(context, { role: "tooltip" });
  const dismiss = useDismiss(context);
  const { getReferenceProps, getFloatingProps } = useInteractions([hover, role, dismiss]);

  if (!brief) return <>{children}</>;
  const tone = TONE[brief.severity ?? "oportunidade"];

  return (
    <>
      <div ref={refs.setReference} className={`relative ${className}`} {...getReferenceProps()}>
        {children}
      </div>

      {open && (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={{ ...floatingStyles, zIndex: 90 }}
            {...getFloatingProps()}
            className="brief-panel w-[330px] max-w-[calc(100vw-24px)]"
          >
            <div className="surface filament p-4" style={{ borderColor: `${alpha(tone.color, 23)}` }}>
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
                <div className="h-[3px] rounded-full overflow-hidden" style={{ background: "rgba(209,249,92,.10)" }}>
                  <div className="h-full rounded-full bar-slide"
                    style={{ width: `${brief.forecast.confidence}%`, background: `linear-gradient(90deg, ${alpha(tone.color, 33)}, ${tone.color})` }} />
                </div>
                <div className="text-[9px] uppercase tracking-[0.12em] text-ink-4 mt-1.5 text-right tnum">
                  confiança do modelo {brief.forecast.confidence}%
                </div>
              </div>

              <div className="border-l-2 pl-3" style={{ borderColor: tone.color }}>
                <div className="text-[9px] font-semibold uppercase tracking-[0.18em] text-lime/80 mb-1.5">Ação necessária</div>
                <p className="text-[11.5px] text-ink leading-relaxed">{brief.action}</p>
                <div className="text-[9.5px] uppercase tracking-[0.12em] text-ink-4 mt-2">{brief.owner}</div>
              </div>
            </div>
          </div>
        </FloatingPortal>
      )}
    </>
  );
}
