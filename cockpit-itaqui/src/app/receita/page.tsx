"use client";

import { useMemo, useState } from "react";
import { PageFrame, useScope } from "@/components/shell/AppShell";
import { Surface, PanelHeader, Dots } from "@/components/ui/Surface";
import { KpiCard, Delta } from "@/components/ui/Kpi";
import { Badge, Dot, Legend, Meter, SectionTitle, Stat } from "@/components/ui/Bits";
import { AreaTrend } from "@/components/charts/AreaTrend";
import { Bars3D } from "@/components/charts/Bars3D";
import { BubblePack } from "@/components/charts/Bubbles";
import { Donut, Funnel, HBars, Quadrant, Waterfall } from "@/components/charts/Misc";
import { Sparkline } from "@/components/charts/Sparkline";
import { DataTable, type Col } from "@/components/hubs/Table";
import { InsightCard } from "@/components/hubs/InsightCard";
import {
  headline, marketingStats, monthlyBudget, monthlyMargin, monthlyRecurring, monthlyRevenue,
  productTable, scopeColor, scopeLabel, sumRange, unitEconomics, type ProductRow,
} from "@/lib/analytics";
import { generateInsights } from "@/lib/oracle";
import { UNIT_MAP } from "@/lib/data";
import { fmtCompact, fmtPctAbs } from "@/lib/format";
import { IconBox, IconChart, IconLayers, IconTarget } from "@/components/shell/Icons";

const QUAD_TONE: Record<string, string> = {
  "Estrela": "#8FB43A", "Alavanca": "#DBBE86", "Vaca leiteira": "#7FA9D8", "Revisar": "#D9765F",
};

export default function ReceitaHub() {
  const { scope, dataset: d } = useScope();
  const m = d.currentMonth;
  const color = scopeColor(scope);
  const [lineFilter, setLineFilter] = useState<string>("todas");

  const kpi = useMemo(() => headline(d, scope), [d, scope]);
  const ue = useMemo(() => unitEconomics(d, scope), [d, scope]);
  const rev = useMemo(() => monthlyRevenue(d, scope), [d, scope]);
  const bud = useMemo(() => monthlyBudget(d, scope), [d, scope]);
  const { rec, one } = useMemo(() => monthlyRecurring(d, scope), [d, scope]);
  const marg = useMemo(() => monthlyMargin(d, scope), [d, scope]);
  const prods = useMemo(() => productTable(d, scope), [d, scope]);
  const mk = useMemo(() => marketingStats(d, scope), [d, scope]);
  const insights = useMemo(() => generateInsights(d, scope).filter((i) => ["Rentabilidade", "Produto", "Orçamento", "Receita", "Marketing"].includes(i.domain)), [d, scope]);

  const labels24 = d.months.slice(m - 23, m + 1);
  const lines = useMemo(() => ["todas", ...new Set(prods.map((p) => p.line))], [prods]);
  const filtered = lineFilter === "todas" ? prods : prods.filter((p) => p.line === lineFilter);

  const rev12 = sumRange(rev, m - 11, m);
  const direct12 = sumRange(marg.direct, m - 11, m);
  const var12 = sumRange(marg.variable, m - 11, m);
  const ind12 = sumRange(marg.indirect, m - 11, m);

  const byLine = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of prods) map.set(p.line, (map.get(p.line) ?? 0) + p.revenue12);
    return [...map.entries()].map(([label, value], i) => ({
      label, value,
      color: ["#DBBE86", "#8FB43A", "#7FA9D8", "#35A98A", "#D9A441", "#A87F3F"][i % 6],
    })).sort((a, b) => b.value - a.value);
  }, [prods]);

  const cols: Col<ProductRow>[] = [
    {
      key: "name", head: "Produto / linha", render: (p) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <Dot color={QUAD_TONE[p.quadrant]} />
          <div className="min-w-0">
            <div className="text-[12px] text-ink truncate group-hover:text-gold transition-colors">{p.name}</div>
            <div className="text-[10px] text-ink-4">{p.line} · {UNIT_MAP[p.unit].short} · {p.kind}</div>
          </div>
        </div>
      ),
    },
    { key: "rev", head: "Receita 12m", align: "right", render: (p) => <span className="tnum font-semibold text-ink">{fmtCompact(p.revenue12)}</span> },
    { key: "share", head: "% mix", align: "right", render: (p) => <span className="tnum text-ink-2">{fmtPctAbs(p.share)}</span> },
    { key: "growth", head: "Cresc.", align: "right", render: (p) => <Delta value={p.growth} /> },
    { key: "gm", head: "Margem bruta", align: "right", render: (p) => (
      <span className="tnum font-semibold" style={{ color: p.grossMarginPct >= 60 ? "#8FB43A" : p.grossMarginPct >= 48 ? "#D9A441" : "#D9765F" }}>
        {fmtPctAbs(p.grossMarginPct)}
      </span>
    ) },
    { key: "mc", head: "M. contrib.", align: "right", render: (p) => <span className="tnum text-ink-2">{fmtPctAbs(p.contributionPct)}</span> },
    { key: "disc", head: "Desconto", align: "right", render: (p) => <span className="tnum text-ink-3">{fmtPctAbs(p.discountPct)}</span> },
    { key: "court", head: "Cortesias", align: "right", render: (p) => <span className="tnum text-ink-3">{fmtPctAbs(p.courtesyPct)}</span> },
    { key: "conc", head: "Top cliente", align: "right", render: (p) => (
      <span className="tnum" style={{ color: p.topClientShare > 40 ? "#D9765F" : "#C3C7BB" }}>{fmtPctAbs(p.topClientShare)}</span>
    ) },
    { key: "cli", head: "Clientes", align: "right", render: (p) => <span className="tnum text-ink-3">{p.clients}</span> },
    { key: "trend", head: "12m", align: "right", width: "88px", render: (p) => (
      <div className="w-[80px] h-[26px] ml-auto"><Sparkline data={p.trend} color={QUAD_TONE[p.quadrant]} height={26} fill={false} /></div>
    ) },
    { key: "quad", head: "Quadrante", align: "right", render: (p) => (
      <span className="text-[9.5px] font-semibold uppercase tracking-[0.1em]" style={{ color: QUAD_TONE[p.quadrant] }}>{p.quadrant}</span>
    ) },
  ];

  return (
    <PageFrame
      title="Receita & Rentabilidade"
      subtitle="Receita por unidade, produto e linha; recorrente vs. pontual; orçado vs. realizado; P&L, margens, descontos, cortesias e ponto de equilíbrio por iniciativa."
    >
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-4">
        <KpiCard label="Receita 12m" value={fmtCompact(rev12)} delta={kpi.revenueYtdYoY} deltaLabel="YoY" series={rev.slice(m - 11, m + 1)} color={color} icon={<IconChart />} />
        <KpiCard label="Margem bruta" value={fmtPctAbs(kpi.grossMarginPct)} deltaLabel={`CPV ${fmtPctAbs(ue.cpv * 100)}`} color="#8FB43A" delay={50} icon={<IconTarget />} />
        <KpiCard label="Margem de contribuição" value={fmtPctAbs(kpi.contributionPct)} deltaLabel={fmtCompact(rev12 - direct12 - var12)} color="#7FA9D8" delay={100} />
        <KpiCard label="EBITDA" value={fmtPctAbs(kpi.ebitdaPct)} deltaLabel={fmtCompact(rev12 - direct12 - var12 - ind12)} color="#DBBE86" delay={150} />
        <KpiCard label="Receita recorrente" value={fmtPctAbs(kpi.recurringShare)} deltaLabel="do mês" series={rec.slice(m - 11, m + 1)} color="#35A98A" delay={200} icon={<IconLayers />} />
        <KpiCard label="Desvio vs. orçado" value={fmtPctAbs(kpi.budgetYtdGapPct)} deltaLabel="YTD" color={kpi.budgetYtdGapPct >= 0 ? "#8FB43A" : "#D9765F"} delay={250} icon={<IconBox />} />
      </div>

      {/* recorrente vs pontual + orcado */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface delay={80} className="xl:col-span-7 p-6">
          <PanelHeader
            eyebrow="Previsibilidade de caixa · 24 meses"
            title="Receita recorrente vs. pontual"
            right={<Legend items={[{ label: "Recorrente", color: "#8FB43A" }, { label: "Pontual", color: "#DBBE86" }]} />}
          />
          <AreaTrend
            labels={labels24}
            series={[
              { label: "Recorrente", data: rec.slice(m - 23, m + 1), color: "#8FB43A" },
              { label: "Pontual", data: one.slice(m - 23, m + 1), color: "#DBBE86" },
            ]}
            height={250}
            showBars={false}
          />
          <div className="mt-4 pt-4 border-t border-line grid grid-cols-3 gap-4">
            <Stat label="Recorrente 12m" value={fmtCompact(sumRange(rec, m - 11, m))} color="#8FB43A" />
            <Stat label="Pontual 12m" value={fmtCompact(sumRange(one, m - 11, m))} color="#DBBE86" />
            <Stat label="Índice de previsibilidade" value={fmtPctAbs((sumRange(rec, m - 11, m) / rev12) * 100)} hint="quanto maior, melhor" />
          </div>
        </Surface>

        <Surface delay={120} className="xl:col-span-5 p-6">
          <PanelHeader
            eyebrow="Orçado vs. realizado"
            title="Desvio mensal"
            right={<Badge tone={kpi.budgetYtdGapPct >= 0 ? "up" : "down"} size="xs">{fmtPctAbs(kpi.budgetYtdGapPct)} YTD</Badge>}
          />
          <AreaTrend
            labels={d.months.slice(m - 11, m + 1)}
            series={[
              { label: "Realizado", data: rev.slice(m - 11, m + 1), color },
              { label: "Orçado", data: bud.slice(m - 11, m + 1), color: "#7E877C", dashed: true, fill: false },
            ]}
            height={250}
          />
          <div className="mt-4 pt-4 border-t border-line space-y-2">
            {d.months.slice(m - 3, m + 1).map((lbl, i) => {
              const idx = m - 3 + i;
              const gap = ((rev[idx] - bud[idx]) / (bud[idx] || 1)) * 100;
              return (
                <div key={lbl} className="flex items-center gap-3">
                  <span className="text-[10.5px] uppercase tracking-[0.14em] text-ink-3 w-[52px]">{lbl}</span>
                  <div className="flex-1"><Meter value={Math.max(0, Math.min(100, 50 + gap * 2.4))} color={gap >= 0 ? "#8FB43A" : "#D9765F"} height={5} delay={i * 90} /></div>
                  <span className="text-[11px] font-semibold tnum w-[58px] text-right" style={{ color: gap >= 0 ? "#8FB43A" : "#D9765F" }}>{fmtPctAbs(gap)}</span>
                </div>
              );
            })}
          </div>
        </Surface>
      </div>

      {/* P&L waterfall + mix por linha */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface delay={160} className="xl:col-span-7 p-6">
          <PanelHeader eyebrow="Do faturamento ao resultado · 12 meses" title="Ponte de rentabilidade" right={<Dots />} />
          <Waterfall
            items={[
              { label: "Receita bruta", value: rev12, type: "base" },
              { label: "Custos diretos", value: -direct12, type: "down" },
              { label: "Custos variáveis", value: -var12, type: "down" },
              { label: "Rateio indireto", value: -ind12, type: "down" },
              { label: "Resultado", value: rev12 - direct12 - var12 - ind12, type: "total" },
            ]}
            height={244}
          />
          <div className="mt-4 pt-4 border-t border-line grid grid-cols-2 md:grid-cols-4 gap-4">
            <Stat label="CPV" value={fmtPctAbs(ue.cpv * 100)} hint="custo dos produtos vendidos" />
            <Stat label="LTV" value={fmtCompact(ue.ltv)} color="#8FB43A" />
            <Stat label="CAC" value={fmtCompact(ue.cac)} color="#D9A441" />
            <Stat label="Payback" value={`${ue.payback.toFixed(1)} m`} hint={`LTV/CAC ${ue.ltvCac.toFixed(1)}x`} />
          </div>
        </Surface>

        <Surface delay={200} className="xl:col-span-5 p-6">
          <PanelHeader eyebrow="Mix de receita" title="Participação por linha" right={<Dots />} />
          <div className="flex items-center gap-6 flex-wrap justify-center">
            <Donut items={byLine} size={186} center={{ top: fmtCompact(rev12), bottom: "12 meses" }} />
            <div className="flex-1 min-w-[168px] space-y-2.5">
              {byLine.map((l) => (
                <div key={l.label} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-[11.5px] text-ink-2 truncate">
                    <Dot color={l.color} />{l.label}
                  </span>
                  <span className="text-[11.5px] font-semibold tnum text-ink shrink-0">
                    {((l.value / rev12) * 100).toFixed(1)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Surface>
      </div>

      {/* quadrante + bolhas */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface delay={240} className="xl:col-span-7 p-6">
          <PanelHeader
            eyebrow="Receita x margem x concentração"
            title="Matriz de decisão de portfólio"
            right={<Legend items={Object.entries(QUAD_TONE).map(([label, color]) => ({ label, color }))} />}
          />
          <Quadrant
            points={prods.map((p) => ({ x: p.revenue12, y: p.grossMarginPct, r: p.share, label: `${p.name} · ${p.clients} clientes`, color: QUAD_TONE[p.quadrant] }))}
            xLabel="RECEITA 12 MESES"
            yLabel="MARGEM BRUTA"
            height={318}
          />
          <p className="mt-3 text-[11px] text-ink-3 leading-relaxed">
            O tamanho da bolha representa a participação no mix. Produtos no quadrante inferior direito têm receita relevante e margem baixa — prioridade de renegociação de preço e escopo.
          </p>
        </Surface>

        <Surface delay={280} className="xl:col-span-5 p-6">
          <PanelHeader eyebrow="Top produtos por receita" title="Peso relativo no portfólio" right={<Dots />} />
          <BubblePack
            items={prods.slice(0, 6).map((p) => ({ label: p.name.split(" ").slice(0, 2).join(" "), value: p.revenue12, color: QUAD_TONE[p.quadrant] }))}
            height={296}
          />
        </Surface>
      </div>

      {/* tabela de produtos */}
      <Surface delay={320} className="p-6 mb-4">
        <PanelHeader
          eyebrow={`${filtered.length} produtos · P&L por linha de serviço`}
          title="Rentabilidade por produto"
          right={
            <div className="flex items-center gap-1.5 p-1 chip flex-wrap">
              {lines.map((l) => (
                <button key={l} onClick={() => setLineFilter(l)} data-active={lineFilter === l}
                  className="tab-pill px-3 py-1.5 text-[10.5px] font-medium text-ink-2 data-[active=true]:text-[#1B140A] whitespace-nowrap">
                  {l === "todas" ? "Todas" : l}
                </button>
              ))}
            </div>
          }
        />
        <DataTable cols={cols} rows={filtered} rowKey={(p) => p.id} maxHeight={430} />
      </Surface>

      {/* iniciativas */}
      <SectionTitle
        kicker="Eventos, programas e projetos"
        title="Rentabilidade por iniciativa"
        sub="Receita contratada vs. realizada, custo previsto vs. realizado, ocupação e ponto de equilíbrio de cada edição."
      />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-8">
        {d.initiatives
          .filter((i) => scope === "grupo" || i.unit === scope)
          .sort((a, b) => b.realized - a.realized)
          .slice(0, 6)
          .map((ini, idx) => {
            const margin = ini.realized - ini.actualCost;
            const marginPct = (margin / (ini.realized || 1)) * 100;
            const costGap = ((ini.actualCost - ini.plannedCost) / (ini.plannedCost || 1)) * 100;
            const beHit = (ini.realized / ini.breakEvenRevenue) * 100;
            const u = UNIT_MAP[ini.unit];
            return (
              <Surface key={ini.id} delay={idx * 60} className="p-5">
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <Dot color={u.color} />
                      <span className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-ink-3">{ini.type} · {u.short}</span>
                    </div>
                    <div className="text-[13px] font-semibold text-ink leading-snug">{ini.name}</div>
                  </div>
                  <Badge tone={marginPct >= 35 ? "up" : marginPct >= 20 ? "warn" : "down"} size="xs">{fmtPctAbs(marginPct)}</Badge>
                </div>
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <Stat label="Contratado" value={fmtCompact(ini.contracted)} />
                  <Stat label="Realizado" value={fmtCompact(ini.realized)} color={ini.realized >= ini.contracted ? "#8FB43A" : "#D9A441"} />
                  <Stat label="Custo previsto" value={fmtCompact(ini.plannedCost)} />
                  <Stat label="Custo realizado" value={fmtCompact(ini.actualCost)} color={costGap > 8 ? "#D9765F" : "#C3C7BB"} hint={`desvio ${fmtPctAbs(costGap)}`} />
                </div>
                <div className="space-y-2.5">
                  <div>
                    <div className="flex justify-between text-[10px] uppercase tracking-[0.12em] text-ink-4 mb-1.5">
                      <span>Ponto de equilíbrio</span><span className="tnum">{beHit.toFixed(0)}%</span>
                    </div>
                    <Meter value={Math.min(100, beHit)} color={beHit >= 100 ? "#8FB43A" : "#D9765F"} height={5} delay={idx * 90} />
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] uppercase tracking-[0.12em] text-ink-4 mb-1.5">
                      <span>Ocupação</span><span className="tnum">{(ini.occupancy * 100).toFixed(0)}% de {ini.capacity}</span>
                    </div>
                    <Meter value={ini.occupancy * 100} color={u.color} height={5} delay={idx * 90 + 60} />
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-line flex items-center justify-between text-[10.5px]">
                  <span className="text-ink-3 uppercase tracking-[0.12em]">vs. edição anterior</span>
                  <span className="tnum font-semibold" style={{ color: margin >= ini.priorEditionResult ? "#8FB43A" : "#D9765F" }}>
                    {fmtCompact(margin - ini.priorEditionResult)}
                  </span>
                </div>
              </Surface>
            );
          })}
      </div>

      {/* marketing */}
      <SectionTitle
        kicker="Contribuição de marketing, conteúdo e digital"
        title="Do funil à receita"
        sub="Leads e oportunidades por canal, receita gerada e influenciada, CAC e eficiência de investimento — modelo de atribuição multi-toque."
      />
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface delay={60} className="xl:col-span-5 p-6">
          <PanelHeader eyebrow="Últimos 12 meses" title="Funil de geração" right={<Dots />} />
          <Funnel steps={mk.funnel} color={color} />
          <div className="mt-5 pt-5 border-t border-line grid grid-cols-3 gap-4">
            <Stat label="Investimento" value={fmtCompact(mk.totalCost)} />
            <Stat label="Receita gerada" value={fmtCompact(mk.totalGenerated)} color="#8FB43A" />
            <Stat label="Influenciada" value={fmtPctAbs(mk.influencedShare)} hint="da receita total" color="#7FA9D8" />
          </div>
        </Surface>

        <Surface delay={100} className="xl:col-span-7 p-6">
          <PanelHeader eyebrow="Eficiência por canal" title="ROI e CAC" right={<Legend items={[{ label: "Receita gerada", color }, { label: "Investimento", color: "#D9765F" }]} />} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
            <HBars items={mk.channels.map((c) => ({ label: c.channel, value: c.generated, color }))} />
            <div className="space-y-2.5">
              {mk.channels.map((c) => (
                <div key={c.channel} className="inset-well px-3 py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[11px] text-ink-2 truncate">{c.channel}</span>
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="text-[11px] tnum text-ink-3">CAC {fmtCompact(c.cac)}</span>
                    <span className="text-[11.5px] font-semibold tnum" style={{ color: c.roi > 100 ? "#8FB43A" : c.roi > 0 ? "#D9A441" : "#D9765F" }}>
                      {fmtPctAbs(c.roi)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Surface>
      </div>

      {/* recomendacoes */}
      <SectionTitle kicker="Camada analítica" title="Recomendações de rentabilidade" sub="Leitura sobre os gráficos: o que priorizar, reposicionar, renegociar ou descontinuar." />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {insights.slice(0, 6).map((i, idx) => <InsightCard key={i.id} insight={i} delay={idx * 60} />)}
      </div>
    </PageFrame>
  );
}
