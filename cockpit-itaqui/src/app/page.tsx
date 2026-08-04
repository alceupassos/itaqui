"use client";

import { useMemo } from "react";
import Link from "next/link";
import { PageFrame, useScope } from "@/components/shell/AppShell";
import { Surface, PanelHeader, Dots } from "@/components/ui/Surface";
import { KpiCard, Delta } from "@/components/ui/Kpi";
import { Badge, Dot, Legend, Meter, Stat } from "@/components/ui/Bits";
import { CapsuleBars } from "@/components/charts/CapsuleBars";
import { ForecastChart } from "@/components/charts/ForecastChart";
import { DotMatrix, Gauge, HBars } from "@/components/charts/Misc";
import { Sparkline } from "@/components/charts/Sparkline";
import { InsightCard, AlertRow } from "@/components/hubs/InsightCard";
import { Texture } from "@/components/ui/Texture";
import {
  headline, monthlyBudget, monthlyRevenue, renewalStats, scopeColor, scopeLabel, unitBreakdown, unitEconomics,
} from "@/lib/analytics";
import { generateAlerts, generateInsights, revenueOutlook } from "@/lib/oracle";
import { Emblem } from "@/components/ui/Emblem";
import { ceoBriefs, dailyBriefing } from "@/lib/briefs";
import { fmtCompact, fmtPctAbs } from "@/lib/format";
import { IconChart, IconClock, IconShield, IconSpark, IconTarget, IconTrend } from "@/components/shell/Icons";

export default function VisaoCEO() {
  const { scope, dataset: d } = useScope();
  const m = d.currentMonth;

  const kpi = useMemo(() => headline(d, scope), [d, scope]);
  const units = useMemo(() => unitBreakdown(d), [d]);
  const look = useMemo(() => revenueOutlook(d, scope, 6), [d, scope]);
  const insights = useMemo(() => generateInsights(d, scope), [d, scope]);
  const alerts = useMemo(() => generateAlerts(d, scope), [d, scope]);
  const ue = useMemo(() => unitEconomics(d, scope), [d, scope]);
  const rev = useMemo(() => monthlyRevenue(d, scope), [d, scope]);
  const rr = useMemo(() => renewalStats(d, scope), [d, scope]);
  const briefs = useMemo(() => ceoBriefs(d, scope), [d, scope]);
  const daily = useMemo(() => dailyBriefing(d, scope), [d, scope]);
  const bud = useMemo(() => monthlyBudget(d, scope), [d, scope]);

  const last12 = rev.slice(m - 11, m + 1);
  const labels12 = d.months.slice(m - 11, m + 1);
  const color = scopeColor(scope);

  const critical = insights.filter((i) => i.severity === "critico" || i.severity === "atencao").slice(0, 3);
  const opportunities = insights.filter((i) => i.severity === "oportunidade").slice(0, 3);

  const unitShare = units.map((u) => ({ label: u.unit.short, value: u.rev12, color: u.unit.color }));
  const totalGroup = unitShare.reduce((s, u) => s + u.value, 0) || 1;

  return (
    <PageFrame
      title={`Visão ${scope === "grupo" ? "Consolidada" : scopeLabel(scope)}`}
      subtitle="Leitura única de receita, rentabilidade, retenção e caixa das quatro unidades, com projeção e recomendações priorizadas por valor em jogo."
    >
      {/* ---------------- briefing do dia ---------------- */}
      <Surface delay={40} className="p-6 mb-4 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: "radial-gradient(640px 210px at 6% 0%, rgba(219,190,134,.09), transparent 68%)" }} />
        <Texture src="/textures/hero-gold.png" side="right" size={520} opacity={0.26} />
        <div className="relative">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 mb-2">
                <span className="w-6 h-[2px] rounded-full bg-gold/70" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.26em] text-gold/80">Briefing do dia</span>
                <span className="w-[6px] h-[6px] rounded-full bg-up pulse-dot" />
              </div>
              <p className="text-[12.5px] text-ink-2 leading-relaxed max-w-3xl">{daily.summary}</p>
            </div>
            <Badge tone="gold" size="xs">{daily.items.length} decisões mapeadas</Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
            {daily.items.map((it, i) => {
              const tone = it.tone === "critico" ? "#D9765F" : it.tone === "atencao" ? "#D9A441" : it.tone === "oportunidade" ? "#DBBE86" : "#8FB43A";
              const kindLabel = { decisao: "Decisão", vencimento: "Vencimento", caixa: "Caixa", conta: "Conta", marco: "Marco" }[it.kind];
              return (
                <div key={i} className="inset-well p-4 lift" style={{ animationDelay: `${i * 70}ms` }}>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="flex items-center gap-2">
                      <Dot color={tone} pulse={it.tone === "critico"} />
                      <span className="text-[9px] font-semibold uppercase tracking-[0.16em]" style={{ color: tone }}>{kindLabel}</span>
                    </span>
                    <span className="text-[9px] uppercase tracking-[0.12em] text-ink-4">{it.when}</span>
                  </div>
                  <div className="text-[12px] font-semibold text-ink leading-snug mb-2">{it.title}</div>
                  <p className="text-[10.5px] text-ink-3 leading-relaxed">{it.detail}</p>
                  <div className="mt-3 pt-3 border-t border-line flex items-center justify-between gap-2">
                    <span className="text-[9.5px] uppercase tracking-[0.12em] text-ink-4 truncate">{it.owner}</span>
                    {it.value && <span className="text-[12px] font-semibold tnum shrink-0" style={{ color: tone }}>{it.value}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Surface>

      {/* ---------------- linha 1: KPIs + composicao + prioridades ---------------- */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <div className="xl:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <KpiCard
            label="Receita do mês"
            value={fmtCompact(kpi.revenueMonth)}
            delta={kpi.revenueMoM}
            deltaLabel="MoM"
            series={last12}
            color={color}
            icon={<IconChart />}
            delay={0}
            brief={briefs.receitaMes}
            hint={`YoY ${fmtPctAbs(kpi.revenueYoY)} · recorrência ${fmtPctAbs(kpi.recurringShare)}`}
          />
          <KpiCard
            label="Receita acumulada (YTD)"
            value={fmtCompact(kpi.revenueYtd)}
            delta={kpi.revenueYtdYoY}
            deltaLabel="vs. ano anterior"
            series={rev.slice(m - (m % 12), m + 1)}
            color="#8FB43A"
            icon={<IconTrend />}
            delay={60}
            brief={briefs.receitaYtd}
            hint={`Orçado: ${kpi.budgetYtdGapPct >= 0 ? "acima" : "abaixo"} em ${fmtPctAbs(Math.abs(kpi.budgetYtdGapPct))}`}
          />
          <KpiCard
            label="Margem de contribuição"
            value={fmtPctAbs(kpi.contributionPct)}
            delta={kpi.ebitdaPct - kpi.contributionPct}
            deltaLabel={`EBITDA ${fmtPctAbs(kpi.ebitdaPct)}`}
            series={last12.map((v, i) => v * (0.3 + i * 0.004))}
            color="#7FA9D8"
            icon={<IconTarget />}
            delay={120}
            brief={briefs.margem}
            hint={`Margem bruta ${fmtPctAbs(kpi.grossMarginPct)} · LTV/CAC ${ue.ltvCac.toFixed(1)}x`}
          />
          <KpiCard
            label="Receita em risco"
            value={fmtCompact(kpi.revenueAtRisk)}
            delta={-kpi.churnRate12m}
            deltaLabel={`churn 12m ${fmtPctAbs(kpi.churnRate12m)}`}
            invert
            series={last12.map((v) => v * 0.18).reverse()}
            color="#D9765F"
            icon={<IconShield />}
            delay={180}
            brief={briefs.risco}
            hint={`NRR ${fmtPctAbs(kpi.nrr)} · renovação ${fmtPctAbs(kpi.renewalRate)}`}
          />
        </div>

        {/* composicao do grupo */}
        <div className="xl:col-span-4">
          <Surface delay={100} className="p-5 h-full flex flex-col">
            <PanelHeader
              eyebrow="Composição do grupo"
              title="Participação por unidade"
              right={<Dots />}
            />
            <div className="grid grid-cols-2 gap-x-5 gap-y-5">
              {units.map((u, i) => {
                const share = (u.rev12 / totalGroup) * 100;
                return (
                  <div key={u.unit.id}>
                    <div className="flex items-center gap-2 mb-2.5">
                      <Dot color={u.unit.color} />
                      <span className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-ink-3">{u.unit.short}</span>
                    </div>
                    <DotMatrix pct={share * 2.2} color={u.unit.color} rows={3} cols={7} />
                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="text-[19px] font-semibold tnum text-ink">{share.toFixed(1)}%</span>
                      <Delta value={u.growth} />
                    </div>
                    <div className="text-[10px] text-ink-3 mt-1 tnum">{fmtCompact(u.rev12)} · 12m</div>
                  </div>
                );
              })}
            </div>
            <div className="mt-auto pt-5 hairline" />
            <div className="pt-4 grid grid-cols-3 gap-3">
              <Stat label="Clientes" value={String(kpi.clients)} hint="base ativa" />
              <Stat label="Multi-unidade" value={String(kpi.crossSellClients)} hint="cross-sell ativo" color="#8FB43A" />
              <Stat label="Top 10" value={fmtPctAbs(kpi.top10Share)} hint="da receita" color="#D9A441" />
            </div>
          </Surface>
        </div>

        {/* prioridades — card dourado (referencia do layout) */}
        <div className="xl:col-span-3">
          <Surface gold delay={160} className="overflow-hidden h-full flex flex-col">
            <div className="px-5 pt-5 pb-4">
              <div className="text-[12px] font-bold uppercase tracking-[0.2em]" style={{ color: "#1B140A" }}>
                Prioridades do CEO
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] mt-1" style={{ color: "#4A3A18" }}>
                Valor em jogo nos próximos 180 dias
              </div>
            </div>

            <div className="flex-1 p-3 pt-1" style={{ background: "linear-gradient(180deg, rgba(10,16,13,0.94), #0A100D)" }}>
              <div className="rounded-[16px] overflow-hidden">
                {insights.slice(0, 4).map((ins, i) => {
                  const tone =
                    ins.severity === "critico" ? "#D9765F" :
                    ins.severity === "atencao" ? "#D9A441" :
                    ins.severity === "oportunidade" ? "#DBBE86" : "#8FB43A";
                  const pct = Math.min(100, (ins.impact / (insights[0]?.impact || 1)) * 100);
                  return (
                    <div key={ins.id} className="px-3 py-3.5 border-b border-line last:border-0">
                      <div className="flex items-center gap-2.5 mb-2">
                        <span className="w-7 h-7 rounded-[9px] grid place-items-center text-[9px] font-bold shrink-0"
                          style={{ background: `${tone}22`, color: tone, border: `1px solid ${tone}44` }}>
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-ink-3">{ins.domain}</span>
                        <span className="ml-auto text-[11.5px] font-semibold tnum" style={{ color: tone }}>
                          {fmtCompact(ins.impact)}
                        </span>
                      </div>
                      <div className="text-[11.5px] text-ink leading-snug mb-2.5 line-clamp-2">{ins.title}</div>
                      <Meter value={pct} color={tone} height={4} delay={i * 140} />
                      <div className="flex items-center justify-between mt-2 text-[9.5px] text-ink-4 uppercase tracking-[0.12em]">
                        <span>{ins.horizon}</span>
                        <span className="tnum">conf. {ins.confidence}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <Link href="/oraculo" className="mt-3 chip w-full flex items-center justify-between px-4 py-3 hover:border-gold/45 transition-colors group">
                <span className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-[9px] grid place-items-center"
                    style={{ background: "linear-gradient(150deg,#F2E0BC,#A87F3F)", color: "#1B140A" }}>
                    <IconSpark />
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink">Abrir Oráculo</span>
                </span>
                <span className="text-gold group-hover:translate-x-1 transition-transform">→</span>
              </Link>
            </div>
          </Surface>
        </div>
      </div>

      {/* ---------------- linha 2: performance por unidade (barras 3D) ---------------- */}
      <Surface delay={220} className="p-6 mb-4">
        <PanelHeader
          eyebrow={`Performance mensal · ${labels12[0]} — ${labels12[labels12.length - 1]}`}
          title={`Receita ${scopeLabel(scope)}`}
          right={
            <div className="flex items-center gap-4">
              <Legend items={[{ label: "Realizado", color }, { label: "Orçado", color: "#FFFFFF" }, { label: "Projetado", color: "#4E574C" }]} />
              <Dots />
            </div>
          }
        />
        <CapsuleBars
          labels={[...labels12.map((l) => l.split("/")[0]), ...look.labels.slice(0, 2).map((l) => l.split("/")[0])]}
          values={[...last12, ...look.forecast.slice(0, 2)]}
          budget={[...bud.slice(m - 11, m + 1), null, null]}
          forecastFrom={12}
          color={color}
          height={196}
          badgeFormatter={(v) => String(Math.round(v / 100000))}
        />
        <div className="mt-5 pt-5 border-t border-line flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <Stat label="Média mensal" value={fmtCompact(last12.reduce((s, v) => s + v, 0) / 12)} />
            <Stat label="Melhor mês" value={fmtCompact(Math.max(...last12))} hint={labels12[last12.indexOf(Math.max(...last12))]} color="#8FB43A" />
            <Stat label="Pior mês" value={fmtCompact(Math.min(...last12))} hint={labels12[last12.indexOf(Math.min(...last12))]} color="#D9765F" />
            <Stat label="Momentum 6m" value={fmtPctAbs(look.momentum)} hint="vs. semestre anterior" color={look.momentum >= 0 ? "#8FB43A" : "#D9765F"} />
          </div>
          <div className="chip px-4 py-2.5 flex items-center gap-3">
            <span className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-ink-3">Agregado 12 meses</span>
            <span className="text-[14px] font-semibold tnum text-gold">{fmtCompact(last12.reduce((s, v) => s + v, 0))}</span>
          </div>
        </div>
      </Surface>

      {/* ---------------- linha 3: unidades + projecao ---------------- */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface delay={260} className="xl:col-span-7 p-6">
          <PanelHeader
            eyebrow="Projeção sazonal com banda de confiança"
            title="Previsão de receita — próximos 6 meses"
            right={<Badge tone="gold" size="xs">confiança {Math.round(look.confidence)}%</Badge>}
          />
          <ForecastChart
            histLabels={d.months.slice(m - 17, m + 1)}
            history={rev.slice(m - 17, m + 1)}
            fcLabels={look.labels}
            forecast={look.forecast}
            lower={look.lower}
            upper={look.upper}
            budget={bud.slice(m - 17, m + 1)}
            color={color}
            height={272}
          />
          <div className="mt-5 grid grid-cols-2 md:grid-cols-4 gap-4 pt-5 border-t border-line">
            <Stat label="Próximo mês" value={fmtCompact(look.forecast[0])} hint={look.labels[0]} />
            <Stat label="Fechamento do ano" value={fmtCompact(look.yearProjection)} hint={`orçado ${fmtCompact(look.yearBudget)}`} color="#DBBE86" />
            <Stat label="Cenário pessimista" value={fmtCompact(look.scenarios.pessimista)} color="#D9765F" />
            <Stat label="Cenário otimista" value={fmtCompact(look.scenarios.otimista)} color="#8FB43A" />
          </div>
        </Surface>

        <Surface delay={300} className="xl:col-span-5 p-6">
          <PanelHeader eyebrow="Comparativo lado a lado" title="Saúde das unidades" right={<Dots />} />
          <div className="space-y-3.5">
            {units.map((u, i) => (
              <Link key={u.unit.id} href={`/unidade/${u.unit.id}`} className="inset-well p-4 block hover:bg-white/[0.03] transition-colors">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Emblem unit={u.unit.id} size={34} color={u.unit.color} />
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-semibold text-ink truncate">{u.unit.name}</div>
                      <div className="text-[10px] text-ink-3 truncate">{u.unit.nature}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[13.5px] font-semibold tnum text-ink">{fmtCompact(u.rev12)}</div>
                    <Delta value={u.growth} />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-[76px] h-[30px] shrink-0">
                    <Sparkline data={u.trend} color={u.unit.color} height={30} />
                  </div>
                  <div className="flex-1 grid grid-cols-3 gap-2 text-center">
                    <div>
                      <div className="text-[9px] uppercase tracking-[0.12em] text-ink-4">EBITDA</div>
                      <div className="text-[11.5px] font-semibold tnum" style={{ color: u.ebitdaPct > 15 ? "#8FB43A" : "#D9A441" }}>
                        {fmtPctAbs(u.ebitdaPct)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase tracking-[0.12em] text-ink-4">Churn</div>
                      <div className="text-[11.5px] font-semibold tnum" style={{ color: u.churn > 12 ? "#D9765F" : "#C3C7BB" }}>
                        {fmtPctAbs(u.churn)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase tracking-[0.12em] text-ink-4">Vencido</div>
                      <div className="text-[11.5px] font-semibold tnum" style={{ color: u.overdueRate > 15 ? "#D9765F" : "#C3C7BB" }}>
                        {fmtPctAbs(u.overdueRate)}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="mt-3">
                  <Meter value={Math.max(0, Math.min(100, 50 + u.budgetGap * 2))} color={u.budgetGap >= 0 ? "#8FB43A" : "#D9765F"} height={4} delay={i * 120} />
                  <div className="flex justify-between mt-1.5 text-[9.5px] text-ink-4 uppercase tracking-[0.1em]">
                    <span>vs. orçado {fmtPctAbs(u.budgetGap)}</span>
                    <span className="tnum">DSO {Math.round(u.dso)}d</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </Surface>
      </div>

      {/* ---------------- linha 4: recomendacoes + alertas ---------------- */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-[2px] rounded-full bg-gold/70" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.26em] text-gold/80">Camada de recomendação</span>
            </div>
            <Link href="/oraculo" className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-3 hover:text-gold transition-colors">
              Ver todas ({insights.length}) →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[...critical, ...opportunities].slice(0, 4).map((ins, i) => (
              <InsightCard key={ins.id} insight={ins} delay={i * 70} />
            ))}
          </div>
        </div>

        <div className="xl:col-span-4 space-y-4">
          <Surface delay={340} className="p-5">
            <PanelHeader
              eyebrow="Fila operacional"
              title="Alertas prioritários"
              right={<Badge tone="down" size="xs">{alerts.filter((a) => a.severity === "critico").length} críticos</Badge>}
              dense
            />
            <div className="max-h-[330px] overflow-auto -mx-1 px-1">
              {alerts.slice(0, 9).map((a) => <AlertRow key={a.id} alert={a} />)}
            </div>
          </Surface>

          <Surface delay={380} className="p-5">
            <PanelHeader eyebrow="Índice de saúde" title="Termômetro do grupo" dense />
            <div className="flex items-center justify-around gap-3 py-2">
              <Gauge
                value={Math.max(0, Math.min(100, kpi.nrr - 40))}
                label={fmtPctAbs(kpi.nrr)}
                sub="NRR"
                color={kpi.nrr >= 100 ? "#8FB43A" : "#D9A441"}
                size={126}
              />
              <Gauge
                value={Math.max(0, 100 - kpi.overdueRate * 2.6)}
                label={fmtPctAbs(kpi.overdueRate)}
                sub="Vencido"
                color={kpi.overdueRate > 15 ? "#D9765F" : "#DBBE86"}
                size={126}
              />
            </div>
            <div className="mt-3 pt-4 border-t border-line">
              <HBars
                items={[
                  { label: "Renovação por receita", value: kpi.renewalRate, color: "#8FB43A" },
                  { label: "Margem de contribuição", value: kpi.contributionPct, color: "#DBBE86" },
                  { label: "Recorrência da receita", value: kpi.recurringShare, color: "#7FA9D8" },
                  { label: "Concentração top 10", value: kpi.top10Share, color: "#D9765F" },
                ]}
                max={100}
                formatter={(v) => fmtPctAbs(v)}
              />
            </div>
          </Surface>

          <Surface delay={420} className="p-5">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-[12px] grid place-items-center shrink-0"
                style={{ background: "linear-gradient(150deg,#F2E0BC,#A87F3F)", color: "#1B140A" }}>
                <IconClock />
              </span>
              <div className="min-w-0">
                <div className="text-[11.5px] font-semibold text-ink">Ciclo de renovação</div>
                <div className="text-[10.5px] text-ink-3">Antecedência média e tempo de fechamento</div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <Stat label="Ciclo médio" value={`${Math.round(rr.avgCycleDays)} dias`} hint="abertura → assinatura" />
              <Stat label="Antecedência" value={`${Math.round(rr.avgLeadDays)} dias`} hint="antes do vencimento" color="#8FB43A" />
            </div>
          </Surface>
        </div>
      </div>
    </PageFrame>
  );
}
