"use client";

import { useState } from "react";
import type { Insight, Severity, Alert } from "@/lib/oracle";
import { fmtCompact } from "@/lib/format";
import { Surface } from "../ui/Surface";
import { Badge, Dot } from "../ui/Bits";
import { IconArrow } from "../shell/Icons";

const SEV: Record<Severity, { label: string; color: string; tone: "down" | "warn" | "lime" | "up" }> = {
  critico: { label: "Crítico", color: "var(--color-down)", tone: "down" },
  atencao: { label: "Atenção", color: "var(--color-warn)", tone: "warn" },
  oportunidade: { label: "Oportunidade", color: "var(--color-lime)", tone: "lime" },
  positivo: { label: "Positivo", color: "var(--color-up)", tone: "up" },
};

export function InsightCard({ insight, delay = 0 }: { insight: Insight; delay?: number }) {
  const [open, setOpen] = useState(false);
  const sev = SEV[insight.severity];
  return (
    <Surface delay={delay} className="p-5 relative overflow-hidden">
      <div
        className="absolute left-0 top-0 bottom-0 w-[3px]"
        style={{ background: `linear-gradient(180deg, ${sev.color}, transparent)` }}
      />
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <Badge tone={sev.tone} size="xs">{sev.label}</Badge>
          <span className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-ink-3">{insight.domain}</span>
        </div>
        <div className="text-right shrink-0">
          <div className="text-[9px] uppercase tracking-[0.16em] text-ink-4">Impacto</div>
          <div className="text-[13.5px] font-semibold tnum" style={{ color: sev.color }}>{fmtCompact(insight.impact)}</div>
        </div>
      </div>

      <h3 className="text-[14.5px] font-semibold text-ink leading-snug mb-2">{insight.title}</h3>
      <p className="text-[12px] text-ink-2 leading-relaxed">{insight.finding}</p>

      {open && (
        <div className="mt-4 space-y-2.5 animate-rise">
          <div className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-ink-3">Evidências</div>
          {insight.evidence.map((e, i) => (
            <div key={i} className="flex items-start gap-2.5 text-[11.5px] text-ink-2">
              <span className="mt-[6px]"><Dot color={sev.color} /></span>
              <span className="tnum leading-relaxed">{e}</span>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 pt-4 border-t border-line">
        <div className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-lime/75 mb-1.5">Ação recomendada</div>
        <p className="text-[12px] text-ink leading-relaxed">{insight.action}</p>
        <div className="mt-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 text-[10px] text-ink-3 uppercase tracking-[0.12em]">
            <span>{insight.owner}</span>
            <span className="text-ink-4">·</span>
            <span>{insight.horizon}</span>
            <span className="text-ink-4">·</span>
            <span className="tnum">confiança {insight.confidence}%</span>
          </div>
          <button
            onClick={() => setOpen((v) => !v)}
            className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-lime/85 hover:text-lime flex items-center gap-1.5 transition-colors"
          >
            {open ? "Ocultar" : "Evidências"}
            <IconArrow />
          </button>
        </div>
      </div>
    </Surface>
  );
}

export function AlertRow({ alert }: { alert: Alert }) {
  const sev = SEV[alert.severity];
  return (
    <div className="flex items-start gap-3 py-3 border-b border-line last:border-0 group">
      <span className="mt-[6px]"><Dot color={sev.color} pulse={alert.severity === "critico"} /></span>
      <div className="min-w-0 flex-1">
        <div className="text-[12.5px] font-medium text-ink truncate group-hover:text-lime transition-colors">{alert.title}</div>
        <div className="text-[11px] text-ink-3 mt-1 leading-relaxed">{alert.detail}</div>
      </div>
      <div className="text-right shrink-0">
        <div className="text-[12px] font-semibold tnum text-ink">{fmtCompact(alert.value)}</div>
        <div className="text-[9.5px] text-ink-4 uppercase tracking-[0.12em] mt-0.5">{alert.owner}</div>
      </div>
    </div>
  );
}
