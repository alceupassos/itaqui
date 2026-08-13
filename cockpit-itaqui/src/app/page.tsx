"use client";

import { useMemo } from "react";
import Link from "next/link";
import { PageFrame, useScope } from "@/components/shell/AppShell";
import { Surface, PanelHeader, Dots } from "@/components/ui/Surface";
import { KpiCard, Delta } from "@/components/ui/Kpi";
import { Badge, Dot, Legend, Meter, Stat } from "@/components/ui/Bits";
import { CapsuleBars } from "@/components/charts/CapsuleBars";
import { ForecastChart } from "@/components/charts/ForecastChart";
import { Gauge, HBars } from "@/components/charts/Misc";
import { GroupComposition } from "@/components/charts/GroupComposition";
import { Sparkline } from "@/components/charts/Sparkline";
import { InsightCard, AlertRow } from "@/components/hubs/InsightCard";
import { CashCounter } from "@/components/hubs/CashCounter";
import { cashCoverage } from "@/lib/cash";
import { Texture } from "@/components/ui/Texture";
import {
  headline, monthlyBudget, monthlyRevenue, renewalStats, scopeColor, scopeLabel, sumRange, unitBreakdown, unitEconomics,
} from "@/lib/analytics";
import { generateAlerts, generateInsights, revenueOutlook } from "@/lib/oracle";
import { Emblem } from "@/components/ui/Emblem";
import { ceoBriefs, dailyBriefing } from "@/lib/briefs";
import { fmtCompact, fmtPctAbs } from "@/lib/format";
import { IconChart, IconClock, IconShield, IconSpark, IconTarget, IconTrend } from "@/components/shell/Icons";
import { HUBS, hrefFor } from "@/lib/nav";
import { alpha } from "@/lib/theme";

export default function VisaoCEO() {
  const { scope, dataset: d, win } = useScope();
  const m = d.currentMonth;

  const kpi = useMemo(() => headline(d, scope, win), [d, scope, win]);
  const units = useMemo(() => unitBreakdown(d, win), [d, win]);
  const look = useMemo(() => revenueOutlook(d, scope, 6), [d, scope]);
  const insights = useMemo(() => generateInsights(d, scope), [d, scope]);
  const alerts = useMemo(() => generateAlerts(d, scope), [d, scope]);
  const ue = useMemo(() => unitEconomics(d, scope, win), [d, scope, win]);
  const rev = useMemo(() => monthlyRevenue(d, scope), [d, scope]);
  const rr = useMemo(() => renewalStats(d, scope, win), [d, scope, win]);
  const briefs = useMemo(() => ceoBriefs(d, scope, win), [d, scope, win]);
  const daily = useMemo(() => dailyBriefing(d, scope), [d, scope]);
  const bud = useMemo(() => monthlyBudget(d, scope), [d, scope]);
  const cov = useMemo(() => cashCoverage(d, scope), [d, scope]);
  /* o Oráculo herda a unidade em foco, como qualquer outro assunto */
  const oraculoHref = hrefFor(HUBS.find((h) => h.id === "oraculo")!, scope === "grupo" ? null : scope);

  /* Série do painel mensal: doze meses fixos, de propósito. Com o filtro em
     "Mês" o traçado viraria uma barra solitária, que não é gráfico. Quem tem de
     obedecer ao filtro são os números fechados do rodapé, não o desenho. */
  const last12 = rev.slice(m - 11, m + 1);
  const labels12 = d.months.slice(m - 11, m + 1);
  /* Recorte do filtro — é daqui que saem melhor e pior mês da janela em vigor,
     que antes eram extraídos dos doze meses desenhados e ignoravam o período. */
  const winRev = rev.slice(win.from, win.to + 1);
  const winLabels = d.months.slice(win.from, win.to + 1);
  const bestMonth = Math.max(...winRev);
  const worstMonth = Math.min(...winRev);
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
      {/* ---------------- o número que o dono procura primeiro ---------------- */}
      <div className="mb-4 animate-rise">
        <CashCounter cov={cov} />
      </div>

      {/* ---------------- briefing do dia ---------------- */}
      <Surface
          data-help="Briefing do dia|As decisões que concentram a maior parte do valor em jogo nas próximas quatro semanas, geradas pelo motor a partir de vencimentos, atrasos e projeção. Cada cartão traz o prazo, o valor e quem responde." delay={40} className="p-6 mb-4 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: "radial-gradient(640px 210px at 6% 0%, rgba(209, 249, 92,.09), transparent 68%)" }} />
        <Texture src="/textures/hero-lime.png" side="right" size={560} opacity={0.42} tint="none" blend="lighten" />
        <div className="relative">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 mb-2">
                <span className="w-6 h-[2px] rounded-full bg-lime/70" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.26em] text-lime/80">Briefing do dia</span>
                <span className="w-[6px] h-[6px] rounded-full bg-up pulse-dot" />
              </div>
              <p className="text-[12.5px] text-ink-2 leading-relaxed max-w-3xl">{daily.summary}</p>
            </div>
            <Badge tone="lime" size="xs">{daily.items.length} decisões mapeadas</Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
            {daily.items.map((it, i) => {
              const tone = it.tone === "critico" ? "var(--color-down)" : it.tone === "atencao" ? "var(--color-warn)" : it.tone === "oportunidade" ? "var(--color-lime)" : "var(--color-up)";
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
        {/* O primeiro cartão é o do filtro; o segundo é a âncora.
            Antes os dois eram fixos — mês fechado e acumulado do ano — e a
            receita da janela só aparecia numa linha pequena no rodapé do painel
            de performance. Trocar o filtro para Trimestre não movia nenhum dos
            dois maiores números da tela, e o efeito prático era o filtro parecer
            quebrado. Agora o primeiro segue a janela e diz qual é; o acumulado
            do ano fica como referência estável entre reuniões. */}
        <div className="xl:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <KpiCard
            label={`Receita · ${win.label.toLowerCase()}`}
            value={fmtCompact(kpi.revenueWindow)}
            delta={kpi.revenueWindowChange}
            deltaLabel="vs. período anterior"
            series={last12}
            color={color}
            icon={<IconChart />}
            delay={0}
            brief={briefs.receitaMes}
            hint={`YoY ${fmtPctAbs(kpi.revenueWindowYoY)} · recorrência ${fmtPctAbs(kpi.recurringShare)}`}
          />
          {/* Com o filtro em "Ano (YTD)" este cartão repetiria o de cima, número e
              tudo. Nesse caso ele vira a janela móvel de doze meses, que é o
              contraste natural do acumulado — mostra sazonalidade em vez de
              duplicar o vizinho. */}
          {win.period === "ano" ? (
            <KpiCard
              label="Últimos 12 meses"
              value={fmtCompact(sumRange(rev, m - 11, m))}
              delta={kpi.revenueYtdYoY}
              deltaLabel="vs. ano anterior"
              series={last12}
              color="var(--color-up)"
              icon={<IconTrend />}
              delay={60}
              brief={briefs.receitaYtd}
              hint="janela móvel — inclui o segundo semestre do ano passado"
            />
          ) : (
            <KpiCard
              label="Receita acumulada (YTD)"
              value={fmtCompact(kpi.revenueYtd)}
              delta={kpi.revenueYtdYoY}
              deltaLabel="vs. ano anterior"
              series={rev.slice(m - (m % 12), m + 1)}
              color="var(--color-up)"
              icon={<IconTrend />}
              delay={60}
              brief={briefs.receitaYtd}
              hint={`Orçado: ${kpi.budgetYtdGapPct >= 0 ? "acima" : "abaixo"} em ${fmtPctAbs(Math.abs(kpi.budgetYtdGapPct))}`}
            />
          )}
          <KpiCard
            label="Margem de contribuição"
            value={fmtPctAbs(kpi.contributionPct)}
            delta={kpi.ebitdaPct - kpi.contributionPct}
            deltaLabel={`EBITDA ${fmtPctAbs(kpi.ebitdaPct)}`}
            series={last12.map((v, i) => v * (0.3 + i * 0.004))}
            color="var(--color-instituto)"
            icon={<IconTarget />}
            delay={120}
            brief={briefs.margem}
            hint={`Margem bruta ${fmtPctAbs(kpi.grossMarginPct)} · LTV/CAC ${ue.ltvCac.toFixed(1)}x · ${win.label.toLowerCase()}`}
          />
          <KpiCard
            label="Receita em risco"
            value={fmtCompact(kpi.revenueAtRisk)}
            delta={-kpi.churnRate12m}
            deltaLabel={`churn 12m ${fmtPctAbs(kpi.churnRate12m)}`}
            invert
            series={last12.map((v) => v * 0.18).reverse()}
            color="var(--color-down)"
            icon={<IconShield />}
            delay={180}
            brief={briefs.risco}
            /* churn é anualizado por definição; NRR e renovação seguem a janela —
               o rótulo separa os dois para não parecerem o mesmo recorte */
            hint={`NRR ${fmtPctAbs(kpi.nrr)} · renovação ${fmtPctAbs(kpi.renewalRate)} · ${win.label.toLowerCase()}`}
          />
        </div>

        {/* composicao do grupo */}
        <div className="xl:col-span-4">
          <Surface
          data-help="Composição do grupo|Quanto da receita vem de cada unidade na janela escolhida. A barra soma sempre 100%: serve para ver dependência e desequilíbrio, não crescimento." delay={100} className="p-5 h-full flex flex-col">
            <PanelHeader
              eyebrow="Composição do grupo"
              title="Participação por unidade"
              right={<Dots />}
            />
            <GroupComposition
              total={totalGroup}
              caption={`${fmtCompact(totalGroup)} · ${win.label.toLowerCase()}`}
              items={units.map((u) => ({
                id: u.unit.id,
                label: u.unit.name,
                short: u.unit.short,
                value: u.rev12,
                growth: u.growth,
              }))}
            />
            <div className="mt-auto pt-5 hairline" />
            <div className="pt-4 grid grid-cols-3 gap-3">
              <Stat label="Clientes" value={String(kpi.clients)} hint="base ativa" />
              <Stat label="Multi-unidade" value={String(kpi.crossSellClients)} hint="cross-sell ativo" color="var(--color-up)" />
              <Stat label="Top 10" value={fmtPctAbs(kpi.top10Share)} hint="da receita" color="var(--color-warn)" />
            </div>
          </Surface>
        </div>

        {/* prioridades — card dourado (referencia do layout) */}
        <div className="xl:col-span-3">
          <Surface
          data-help="Prioridades do CEO|As recomendações com maior valor em jogo nos próximos 180 dias, ordenadas por impacto financeiro estimado. É a lista curta: se só houver tempo para três decisões, são estas." lime delay={160} className="overflow-hidden h-full flex flex-col">
            <div className="px-5 pt-5 pb-4">
              <div className="text-[12px] font-bold uppercase tracking-[0.2em]" style={{ color: "#0C1A08" }}>
                Prioridades do CEO
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] mt-1" style={{ color: "#3A4A16" }}>
                Valor em jogo nos próximos 180 dias
              </div>
            </div>

            <div className="flex-1 p-3 pt-1" style={{ background: "linear-gradient(180deg, rgba(10,16,13,0.94), #071109)" }}>
              <div className="rounded-[16px] overflow-hidden">
                {insights.slice(0, 4).map((ins, i) => {
                  const tone =
                    ins.severity === "critico" ? "var(--color-down)" :
                    ins.severity === "atencao" ? "var(--color-warn)" :
                    ins.severity === "oportunidade" ? "var(--color-lime)" : "var(--color-up)";
                  const pct = Math.min(100, (ins.impact / (insights[0]?.impact || 1)) * 100);
                  return (
                    <div key={ins.id} className="px-3 py-3.5 border-b border-line last:border-0">
                      <div className="flex items-center gap-2.5 mb-2">
                        <span className="w-7 h-7 rounded-[9px] grid place-items-center text-[9px] font-bold shrink-0"
                          style={{ background: `${alpha(tone, 13)}`, color: tone, border: `1px solid ${alpha(tone, 27)}` }}>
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

              <Link href={oraculoHref} className="mt-3 chip w-full flex items-center justify-between px-4 py-3 hover:border-lime/45 transition-colors group">
                <span className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-[9px] grid place-items-center"
                    style={{ background: "linear-gradient(150deg,#E8FFA8,#7FA524)", color: "#0C1A08" }}>
                    <IconSpark />
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink">Abrir Oráculo</span>
                </span>
                <span className="text-lime group-hover:translate-x-1 transition-transform">→</span>
              </Link>
            </div>
          </Surface>
        </div>
      </div>

      {/* ---------------- linha 2: performance por unidade (barras 3D) ---------------- */}
      <Surface
          data-help="Performance mensal|Receita realizada contra orçado nos últimos doze meses, com projeção à frente. As barras claras são passado; as translúcidas, o que ainda vai acontecer. O desenho é sempre de doze meses, para haver tendência; os números do rodapé seguem o filtro de período." delay={220} className="p-6 mb-4">
        <PanelHeader
          eyebrow={`Performance mensal · ${labels12[0]} — ${labels12[labels12.length - 1]}`}
          title={`Receita ${scopeLabel(scope)}`}
          right={
            <div className="flex items-center gap-4">
              <Legend items={[{ label: "Realizado", color }, { label: "Orçado", color: "#FFFFFF" }, { label: "Projetado", color: "#3C5044" }]} />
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
        {/* O rodapé é o contrato do filtro com o painel: o chip já dizia
            "Agregado · <janela>" mas somava sempre os doze meses desenhados, e a
            média dividia por doze mesmo com o filtro em Mês. Todos os números
            daqui saem da janela; só o traçado acima permanece de doze meses. */}
        <div className="mt-5 pt-5 border-t border-line flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <Stat label="Média mensal" value={fmtCompact(kpi.revenueWindow / win.months)} hint={win.label.toLowerCase()} />
            <Stat label="Melhor mês" value={fmtCompact(bestMonth)} hint={winLabels[winRev.indexOf(bestMonth)]} color="var(--color-up)" />
            <Stat label="Pior mês" value={fmtCompact(worstMonth)} hint={winLabels[winRev.indexOf(worstMonth)]} color="var(--color-down)" />
            <Stat label="vs. orçado" value={fmtPctAbs(kpi.budgetWindowGapPct)} hint={win.label.toLowerCase()} color={kpi.budgetWindowGapPct >= 0 ? "var(--color-up)" : "var(--color-down)"} />
            <Stat label="Momentum 6m" value={fmtPctAbs(look.momentum)} hint="vs. semestre anterior" color={look.momentum >= 0 ? "var(--color-up)" : "var(--color-down)"} />
          </div>
          <div className="chip px-4 py-2.5 flex items-center gap-3">
            <span className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-ink-3">Agregado · {win.label}</span>
            <span className="text-[14px] font-semibold tnum text-lime">{fmtCompact(kpi.revenueWindow)}</span>
          </div>
        </div>
      </Surface>

      {/* ---------------- linha 3: unidades + projecao ---------------- */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface
          data-help="Projeção do ano|Fechamento projetado a partir do realizado mais sazonalidade histórica. A banda mostra o intervalo provável — o topo não é meta e o piso não é previsão de fracasso." delay={260} className="xl:col-span-7 p-6">
          <PanelHeader
            eyebrow="Projeção sazonal com banda de confiança"
            title="Previsão de receita — próximos 6 meses"
            right={<Badge tone="lime" size="xs">confiança {Math.round(look.confidence)}%</Badge>}
          />
          {/* Dezoito meses de história não são recorte, são o que a projeção
              precisa para a sazonalidade aparecer no traçado — encurtar isso
              pelo filtro deixaria a banda de confiança sem lastro visual. */}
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
            <Stat label="Fechamento do ano" value={fmtCompact(look.yearProjection)} hint={`orçado ${fmtCompact(look.yearBudget)}`} color="var(--color-lime)" />
            <Stat label="Cenário pessimista" value={fmtCompact(look.scenarios.pessimista)} color="var(--color-down)" />
            <Stat label="Cenário otimista" value={fmtCompact(look.scenarios.otimista)} color="var(--color-up)" />
          </div>
        </Surface>

        <Surface
          data-help="Comparativo entre unidades|As quatro empresas nos mesmos indicadores. Serve para achar quem puxa e quem segura o consolidado, que o número do grupo esconde por definição." delay={300} className="xl:col-span-5 p-6">
          <PanelHeader eyebrow="Comparativo lado a lado" title="Saúde das unidades" right={<Dots />} />
          <div className="space-y-3.5">
            {units.map((u, i) => (
              <Link key={u.unit.id} href={`/unidade/${u.unit.id}`} className="inset-well p-4 block hover:bg-white/[0.03] transition-colors">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Emblem unit={u.unit.id} size={34} color={u.unit.color} />
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-semibold text-ink truncate">{u.unit.name}</div>
                      <div className="text-[10px] text-ink-4 tnum">{u.clients} clientes · {fmtPctAbs(u.renewal)} renovação</div>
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
                      <div className="text-[11.5px] font-semibold tnum" style={{ color: u.ebitdaPct > 15 ? "var(--color-up)" : "var(--color-warn)" }}>
                        {fmtPctAbs(u.ebitdaPct)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase tracking-[0.12em] text-ink-4">Churn</div>
                      <div className="text-[11.5px] font-semibold tnum" style={{ color: u.churn > 12 ? "var(--color-down)" : "var(--color-ink-2)" }}>
                        {fmtPctAbs(u.churn)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase tracking-[0.12em] text-ink-4">Vencido</div>
                      <div className="text-[11.5px] font-semibold tnum" style={{ color: u.overdueRate > 15 ? "var(--color-down)" : "var(--color-ink-2)" }}>
                        {fmtPctAbs(u.overdueRate)}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="mt-3">
                  <Meter value={Math.max(0, Math.min(100, 50 + u.budgetGap * 2))} color={u.budgetGap >= 0 ? "var(--color-up)" : "var(--color-down)"} height={4} delay={i * 120} />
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
              <span className="w-6 h-[2px] rounded-full bg-lime/70" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.26em] text-lime/80">Camada de recomendação</span>
            </div>
            <Link href={oraculoHref} className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-3 hover:text-lime transition-colors">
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
          <Surface
          data-help="Fila operacional|As ações concretas da semana, ordenadas por valor. É a tradução do diagnóstico em coisas que alguém precisa fazer." delay={340} className="p-5">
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

          <Surface
          data-help="Índice de saúde|Combinação de crescimento, margem, retenção e caixa num único número por unidade. Não substitui os indicadores, mas ordena para onde olhar primeiro." delay={380} className="p-5">
            <PanelHeader eyebrow="Índice de saúde" title="Termômetro do grupo" dense />
            <div className="flex items-center justify-around gap-3 py-2">
              {/* Ponteiro no zero e cinza quando a janela não teve vencimento
                  resolvido — verde ou âmbar afirmariam uma leitura inexistente. */}
              <Gauge
                value={kpi.nrr == null ? 0 : Math.max(0, Math.min(100, kpi.nrr - 40))}
                label={fmtPctAbs(kpi.nrr)}
                sub="NRR"
                color={kpi.nrr == null ? "var(--color-ink-4)" : kpi.nrr >= 100 ? "var(--color-up)" : "var(--color-warn)"}
                size={126}
              />
              <Gauge
                value={Math.max(0, 100 - kpi.overdueRate * 2.6)}
                label={fmtPctAbs(kpi.overdueRate)}
                sub="Vencido"
                color={kpi.overdueRate > 15 ? "var(--color-down)" : "var(--color-lime)"}
                size={126}
              />
            </div>
            <div className="mt-3 pt-4 border-t border-line">
              <HBars
                items={[
                  { label: "Renovação por receita", value: kpi.renewalRate ?? 0, color: "var(--color-up)" },
                  { label: "Margem de contribuição", value: kpi.contributionPct, color: "var(--color-lime)" },
                  { label: "Recorrência da receita", value: kpi.recurringShare, color: "var(--color-instituto)" },
                  { label: "Concentração top 10", value: kpi.top10Share, color: "var(--color-down)" },
                ]}
                max={100}
                formatter={(v) => fmtPctAbs(v)}
              />
            </div>
          </Surface>

          <Surface
          data-help="Saúde por unidade|Um índice por empresa combinando crescimento, margem, retenção e caixa. Não substitui os indicadores — ordena para onde olhar primeiro." delay={420} className="p-5">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-[12px] grid place-items-center shrink-0"
                style={{ background: "linear-gradient(150deg,#E8FFA8,#7FA524)", color: "#0C1A08" }}>
                <IconClock />
              </span>
              <div className="min-w-0">
                <div className="text-[11.5px] font-semibold text-ink">Ciclo de renovação</div>
                <div className="text-[10.5px] text-ink-3">Antecedência média e tempo de fechamento</div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <Stat label="Ciclo médio" value={`${Math.round(rr.avgCycleDays)} dias`} hint="abertura → assinatura" />
              <Stat label="Antecedência" value={`${Math.round(rr.avgLeadDays)} dias`} hint="antes do vencimento" color="var(--color-up)" />
            </div>
          </Surface>
        </div>
      </div>
    </PageFrame>
  );
}
