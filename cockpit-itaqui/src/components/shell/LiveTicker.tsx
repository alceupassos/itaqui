"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { arStats, churnStats, headline, renewalStats, unitBreakdown } from "@/lib/analytics";
import { generateAlerts, revenueOutlook } from "@/lib/oracle";
import { PRODUCT_MAP } from "@/lib/data";
import { fmtCompact, fmtPctAbs } from "@/lib/format";
import { useScope } from "./ScopeContext";
import { HUBS, hrefFor } from "@/lib/nav";

interface Item {
  label: string;
  value: string;
  tone: "up" | "down" | "warn" | "neutral" | "lime";
  hint?: string;
  href?: string;
}

const TONE: Record<Item["tone"], string> = {
  up: "var(--color-up)",
  down: "var(--color-down)",
  warn: "var(--color-warn)",
  neutral: "var(--color-ink-2)",
  lime: "var(--color-lime)",
};

/**
 * Ticker duplo bidirecional — a faixa superior corre para a esquerda com o pulso
 * financeiro do grupo; a inferior corre para a direita com a fila operacional
 * que exige decisão. Ambas param no hover para leitura.
 */
export function LiveTicker() {
  const { dataset: d, scope, win } = useScope();
  /* os destinos do ticker preservam a unidade em foco: clicar em "carteira
     vencida" com o Distrito selecionado abre o Caixa do Distrito */
  const to = useMemo(() => {
    const unit = scope === "grupo" ? null : scope;
    return (id: string) => {
      const h = HUBS.find((x) => x.id === id);
      return h ? hrefFor(h, unit) : "/";
    };
  }, [scope]);
  const [beat, setBeat] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setBeat((v) => v + 1), 15_000);
    return () => clearInterval(t);
  }, []);

  const { pulse, queue } = useMemo(() => {
    const m = d.currentMonth;
    const k = headline(d, scope, win);
    const rr = renewalStats(d, scope, win);
    const ar = arStats(d, scope, win);
    const ch = churnStats(d, scope, win);
    const look = revenueOutlook(d, scope, 3);
    const units = unitBreakdown(d, win);
    const alerts = generateAlerts(d, scope);
    const clientMap = new Map(d.clients.map((c) => [c.id, c]));

    const pulse: Item[] = [
      { label: "Receita do mês", value: fmtCompact(k.revenueMonth), tone: k.revenueMoM >= 0 ? "up" : "down", hint: `${fmtPctAbs(k.revenueMoM)} MoM`, href: to("receita") },
      { label: "Acumulado do ano", value: fmtCompact(k.revenueYtd), tone: k.revenueYtdYoY >= 0 ? "up" : "down", hint: `${fmtPctAbs(k.revenueYtdYoY)} YoY`, href: to("receita") },
      { label: "vs. orçado", value: fmtPctAbs(k.budgetYtdGapPct), tone: k.budgetYtdGapPct >= 0 ? "up" : "down", hint: "YTD", href: to("receita") },
      { label: "Projeção do ano", value: fmtCompact(look.yearProjection), tone: "lime", hint: `confiança ${Math.round(look.confidence)}%`, href: to("oraculo") },
      { label: "EBITDA", value: fmtPctAbs(k.ebitdaPct), tone: k.ebitdaPct >= 20 ? "up" : "warn", hint: `contribuição ${fmtPctAbs(k.contributionPct)}`, href: to("receita") },
      { label: "NRR", value: fmtPctAbs(k.nrr), tone: k.nrr == null ? "neutral" : k.nrr >= 100 ? "up" : "warn", hint: `renovação ${fmtPctAbs(k.renewalRate)}`, href: to("renovacoes") },
      /* A taxa é anualizada — "Churn 12m" está certo. Já a receita perdida é a
         soma crua dentro da janela, e sem dizer isso a faixa exibia a perda de
         um mês colada num rótulo que anuncia doze. O ticker roda em todas as
         telas e é a única peça sem indicação de recorte; sem o sufixo, o mesmo
         item muda de valor ao trocar o filtro sem nada explicar por quê. */
      { label: "Churn 12m", value: fmtPctAbs(k.churnRate12m), tone: k.churnRate12m > 12 ? "down" : "neutral", hint: `${fmtCompact(ch.revenue12m)} perdidos · ${win.label.toLowerCase()}`, href: to("renovacoes") },
      { label: "Receita em risco", value: fmtCompact(k.revenueAtRisk), tone: "down", hint: "180 dias", href: to("renovacoes") },
      { label: "Carteira vencida", value: fmtCompact(ar.overdue), tone: ar.overdueRate > 12 ? "down" : "warn", hint: fmtPctAbs(ar.overdueRate), href: to("caixa") },
      { label: "DSO", value: `${Math.round(ar.dso)} d`, tone: ar.dso > 70 ? "warn" : "neutral", hint: `atraso médio ${Math.round(ar.avgDelay)} d`, href: to("caixa") },
      { label: "Entrada prevista", value: fmtCompact(ar.expected[m + 1] ?? 0), tone: "up", hint: "próximo mês", href: to("caixa") },
      { label: "Concentração top 10", value: fmtPctAbs(k.top10Share), tone: k.top10Share > 45 ? "warn" : "neutral", hint: `${k.clients} clientes`, href: to("clientes") },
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
          href: to("renovacoes"),
        })),
      ...ar.topDebtors.slice(0, 5).map((t) => ({
        label: `${t.name} · ${t.worstDelay}d de atraso`,
        value: fmtCompact(t.overdue),
        tone: (t.worstDelay > 90 ? "down" : "warn") as Item["tone"],
        hint: `${t.titles} títulos em aberto`,
        href: to("caixa"),
      })),
      ...alerts.slice(0, 4).map((a) => ({
        label: a.title,
        value: fmtCompact(a.value),
        tone: (a.severity === "critico" ? "down" : "warn") as Item["tone"],
        hint: a.owner,
        href: to("oraculo"),
      })),
      {
        label: "Contratos sem negociação iniciada",
        value: String(rr.pipeline.filter((c) => c.stage === "Não iniciado").length),
        tone: "warn",
        hint: `de ${rr.pipeline.length} elegíveis na janela`,
        href: to("renovacoes"),
      },
    ];

    return { pulse, queue };
  }, [d, scope, win, beat, to]);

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
            ? "linear-gradient(180deg, rgba(209, 249, 92,.18), rgba(209, 249, 92,.06))"
            : "linear-gradient(180deg, rgba(224,112,90,.18), rgba(224,112,90,.06))",
          borderRight: "1px solid rgba(255,255,255,.07)",
        }}
      >
        <span className="flex items-center gap-2">
          <span
            className="w-[6px] h-[6px] rounded-full pulse-dot"
            style={{ background: kicker === "PULSO" ? "var(--color-up)" : "var(--color-down)" }}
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
