"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { arStats, churnStats, headline, renewalStats, unitBreakdown } from "@/lib/analytics";
import { generateAlerts, revenueOutlook } from "@/lib/oracle";
import { PRODUCT_MAP } from "@/lib/data";
import { fmtCompact, fmtPctAbs } from "@/lib/format";
import { useScope } from "./ScopeContext";

interface Item {
  label: string;
  value: string;
  tone: "up" | "down" | "warn" | "neutral" | "gold";
  hint?: string;
  href?: string;
}

const TONE: Record<Item["tone"], string> = {
  up: "#8FB43A",
  down: "#D9765F",
  warn: "#D9A441",
  neutral: "#C3C7BB",
  gold: "#DBBE86",
};

/**
 * Ticker duplo bidirecional — a faixa superior corre para a esquerda com o pulso
 * financeiro do grupo; a inferior corre para a direita com a fila operacional
 * que exige decisão. Ambas param no hover para leitura.
 */
export function LiveTicker() {
  const { dataset: d, scope } = useScope();
  const [beat, setBeat] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setBeat((v) => v + 1), 15_000);
    return () => clearInterval(t);
  }, []);

  const { pulse, queue } = useMemo(() => {
    const m = d.currentMonth;
    const k = headline(d, scope);
    const rr = renewalStats(d, scope);
    const ar = arStats(d, scope);
    const ch = churnStats(d, scope);
    const look = revenueOutlook(d, scope, 3);
    const units = unitBreakdown(d);
    const alerts = generateAlerts(d, scope);
    const clientMap = new Map(d.clients.map((c) => [c.id, c]));

    const pulse: Item[] = [
      { label: "Receita do mês", value: fmtCompact(k.revenueMonth), tone: k.revenueMoM >= 0 ? "up" : "down", hint: `${fmtPctAbs(k.revenueMoM)} MoM`, href: "/receita" },
      { label: "Acumulado do ano", value: fmtCompact(k.revenueYtd), tone: k.revenueYtdYoY >= 0 ? "up" : "down", hint: `${fmtPctAbs(k.revenueYtdYoY)} YoY`, href: "/receita" },
      { label: "vs. orçado", value: fmtPctAbs(k.budgetYtdGapPct), tone: k.budgetYtdGapPct >= 0 ? "up" : "down", hint: "YTD", href: "/receita" },
      { label: "Projeção do ano", value: fmtCompact(look.yearProjection), tone: "gold", hint: `confiança ${Math.round(look.confidence)}%`, href: "/oraculo" },
      { label: "EBITDA", value: fmtPctAbs(k.ebitdaPct), tone: k.ebitdaPct >= 20 ? "up" : "warn", hint: `contribuição ${fmtPctAbs(k.contributionPct)}`, href: "/receita" },
      { label: "NRR", value: fmtPctAbs(k.nrr), tone: k.nrr >= 100 ? "up" : "warn", hint: `renovação ${fmtPctAbs(k.renewalRate)}`, href: "/renovacoes" },
      { label: "Churn 12m", value: fmtPctAbs(k.churnRate12m), tone: k.churnRate12m > 12 ? "down" : "neutral", hint: fmtCompact(ch.revenue12m) + " perdidos", href: "/renovacoes" },
      { label: "Receita em risco", value: fmtCompact(k.revenueAtRisk), tone: "down", hint: "180 dias", href: "/renovacoes" },
      { label: "Carteira vencida", value: fmtCompact(ar.overdue), tone: ar.overdueRate > 12 ? "down" : "warn", hint: fmtPctAbs(ar.overdueRate), href: "/caixa" },
      { label: "DSO", value: `${Math.round(ar.dso)} d`, tone: ar.dso > 70 ? "warn" : "neutral", hint: `atraso médio ${Math.round(ar.avgDelay)} d`, href: "/caixa" },
      { label: "Entrada prevista", value: fmtCompact(ar.expected[m + 1] ?? 0), tone: "up", hint: "próximo mês", href: "/caixa" },
      { label: "Concentração top 10", value: fmtPctAbs(k.top10Share), tone: k.top10Share > 45 ? "warn" : "neutral", hint: `${k.clients} clientes`, href: "/clientes" },
      ...units.map((u) => ({
        label: u.unit.name,
        value: fmtCompact(u.rev12),
        tone: (u.growth >= 0 ? "up" : "down") as Item["tone"],
        hint: `${fmtPctAbs(u.growth)} · EBITDA ${fmtPctAbs(u.ebitdaPct)}`,
        href: `/unidade/${u.unit.id}`,
      })),
    ];

    const queue: Item[] = [
      ...rr.pipeline
        .filter((c) => c.endMonth <= m + 2 && c.renewalProb < 0.6)
        .sort((a, b) => b.value - a.value)
        .slice(0, 6)
        .map((c) => ({
          label: `${clientMap.get(c.clientId)?.name ?? c.clientId} vence em ${Math.max(0, (c.endMonth - m) * 30)}d`,
          value: fmtCompact(c.value),
          tone: (c.renewalProb < 0.4 ? "down" : "warn") as Item["tone"],
          hint: `${PRODUCT_MAP[c.productId].name} · prob. ${Math.round(c.renewalProb * 100)}% · ${c.owner}`,
          href: "/renovacoes",
        })),
      ...ar.topDebtors.slice(0, 5).map((t) => ({
        label: `${t.name} · ${t.worstDelay}d de atraso`,
        value: fmtCompact(t.overdue),
        tone: (t.worstDelay > 90 ? "down" : "warn") as Item["tone"],
        hint: `${t.titles} títulos em aberto`,
        href: "/caixa",
      })),
      ...alerts.slice(0, 4).map((a) => ({
        label: a.title,
        value: fmtCompact(a.value),
        tone: (a.severity === "critico" ? "down" : "warn") as Item["tone"],
        hint: a.owner,
        href: "/oraculo",
      })),
      {
        label: "Contratos sem negociação iniciada",
        value: String(rr.pipeline.filter((c) => c.stage === "Não iniciado").length),
        tone: "warn",
        hint: `de ${rr.pipeline.length} elegíveis na janela`,
        href: "/renovacoes",
      },
    ];

    return { pulse, queue };
  }, [d, scope, beat]);

  return (
    <div className="mb-5 space-y-1.5">
      <TickerRow items={pulse} direction="left" kicker="PULSO" duration={64} />
      <TickerRow items={queue} direction="right" kicker="AÇÃO" duration={78} />
    </div>
  );
}

function TickerRow({
  items, direction, kicker, duration,
}: { items: Item[]; direction: "left" | "right"; kicker: string; duration: number }) {
  if (!items.length) return null;
  const doubled = [...items, ...items];

  return (
    <div className="relative flex items-stretch chip overflow-hidden" style={{ borderRadius: 12 }}>
      <div
        className="shrink-0 grid place-items-center px-3 z-20"
        style={{
          background: kicker === "PULSO"
            ? "linear-gradient(180deg, rgba(219,190,134,.18), rgba(219,190,134,.06))"
            : "linear-gradient(180deg, rgba(217,118,95,.18), rgba(217,118,95,.06))",
          borderRight: "1px solid rgba(255,255,255,.07)",
        }}
      >
        <span className="flex items-center gap-2">
          <span
            className="w-[6px] h-[6px] rounded-full pulse-dot"
            style={{ background: kicker === "PULSO" ? "#8FB43A" : "#D9765F" }}
          />
          <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-ink-2">{kicker}</span>
        </span>
      </div>

      <div className="relative flex-1 overflow-hidden group" style={{ height: 34 }}>
        <div
          className="absolute inset-y-0 left-0 w-10 z-10 pointer-events-none"
          style={{ background: "linear-gradient(90deg, var(--fade), transparent)" }}
        />
        <div
          className="absolute inset-y-0 right-0 w-10 z-10 pointer-events-none"
          style={{ background: "linear-gradient(270deg, var(--fade), transparent)" }}
        />
        <div
          className="flex items-center gap-6 whitespace-nowrap h-full"
          style={{
            animation: `ticker-${direction} ${duration}s linear infinite`,
            width: "max-content",
          }}
        >
          {doubled.map((it, i) => (
            <TickerItem key={`${it.label}-${i}`} item={it} />
          ))}
        </div>
      </div>
    </div>
  );
}

function TickerItem({ item }: { item: Item }) {
  const color = TONE[item.tone];
  const body = (
    <span className="inline-flex items-center gap-2.5 px-1">
      <span className="w-[5px] h-[5px] rounded-full shrink-0" style={{ background: color, boxShadow: `0 0 7px ${color}` }} />
      <span className="text-[11px] text-ink-3">{item.label}</span>
      <span className="text-[12px] font-semibold tnum" style={{ color }}>{item.value}</span>
      {item.hint && <span className="text-[10px] text-ink-4">{item.hint}</span>}
      <span className="text-ink-4 opacity-40">•</span>
    </span>
  );
  return item.href ? (
    <Link href={item.href} className="hover:brightness-125 transition-[filter]">{body}</Link>
  ) : body;
}
