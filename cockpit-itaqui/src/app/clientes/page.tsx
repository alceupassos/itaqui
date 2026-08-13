"use client";

import { useMemo, useState } from "react";
import { PageFrame, useScope } from "@/components/shell/AppShell";
import { Surface, PanelHeader, Dots } from "@/components/ui/Surface";
import { KpiCard } from "@/components/ui/Kpi";
import { Badge, Dot, Meter, SectionTitle, Stat } from "@/components/ui/Bits";
import { ParetoChart } from "@/components/charts/Pareto";
import { Heatmap, HBars, Gauge } from "@/components/charts/Misc";
import { DataTable, type Col } from "@/components/hubs/Table";
import { InsightCard } from "@/components/hubs/InsightCard";
import {
  clientTable, concentration, headline, monthlyRevenue, scopeColor, sumRange, unitEconomics,
  type ClientRow,
} from "@/lib/analytics";
import { generateInsights } from "@/lib/oracle";
import { crossSellPotential } from "@/lib/scoring";
import { UNITS, UNIT_MAP } from "@/lib/data";
import { fmtCompact, fmtPctAbs } from "@/lib/format";
import { IconUsers, IconTarget, IconLayers, IconShield } from "@/components/shell/Icons";
import type { UnitId } from "@/lib/types";
import { alpha } from "@/lib/theme";

export default function ClientesHub() {
  const { scope, dataset: d, win } = useScope();
  const color = scopeColor(scope);
  const [seg, setSeg] = useState<string>("todos");

  const kpi = useMemo(() => headline(d, scope, win), [d, scope, win]);
  const con = useMemo(() => concentration(d, scope, win), [d, scope, win]);
  const rows = useMemo(() => clientTable(d, scope, win), [d, scope, win]);
  const ue = useMemo(() => unitEconomics(d, scope, win), [d, scope, win]);
  const insights = useMemo(() => generateInsights(d, scope).filter((i) => ["Concentração", "Cross-sell", "Rentabilidade"].includes(i.domain)), [d, scope]);

  // A base de ARPA por unidade alimenta o potencial de cross-sell, então precisa
  // sair da janela filtrada — antes somava doze meses fixos e o potencial ficava
  // idêntico com o filtro em Mês. Anualizamos como unitEconomics faz: ARPA é
  // medida anual por conta, e sem isso o mesmo rótulo teria duas escalas na tela.
  const arpaByUnit = useMemo(() => Object.fromEntries(UNITS.map((u) => {
    const rev = monthlyRevenue(d, u.id);
    const base = d.clients.filter((c) => c.units.includes(u.id)).length || 1;
    return [u.id, (sumRange(rev, win.from, win.to) * (12 / Math.max(1, win.months))) / base];
  })) as Record<UnitId, number>, [d, win]);

  const crossOpps = useMemo(() =>
    rows
      .filter((r) => r.client.units.length < 4)
      .map((r) => ({ row: r, best: crossSellPotential(r.client, arpaByUnit)[0] }))
      .filter((x) => x.best)
      .sort((a, b) => b.best.potential * b.best.propensity - a.best.potential * a.best.propensity)
      .slice(0, 14),
    [rows, arpaByUnit]);

  // A receita da conta vem da janela, o ARPA de unitEconomics já vem anualizado.
  // Comparar as duas cruas só empata em "Últimos 12m"; em Mês toda conta parecia
  // ter onze meses de espaço para subir ticket. Anualizamos a conta antes do corte.
  const upsellOpps = useMemo(() => {
    const ann = 12 / Math.max(1, win.months);
    return rows
      .map((r) => ({ row: r, revAnn: r.revenue12 * ann }))
      .filter((x) => x.row.marginPct > 40 && x.revAnn < ue.arpa * 1.2 && x.row.renewalProb > 55)
      .sort((a, b) => b.row.renewalProb * (ue.arpa - b.revAnn) - a.row.renewalProb * (ue.arpa - a.revAnn))
      .slice(0, 8);
  }, [rows, ue.arpa, win.months]);

  const segments = ["todos", "Enterprise", "Corporate", "Mid-Market", "Startup", "Governo"];
  const filtered = seg === "todos" ? rows : rows.filter((r) => r.client.segment === seg);

  const bySegment = useMemo(() => {
    const map = new Map<string, { rev: number; margin: number; n: number }>();
    for (const r of rows) {
      const k = r.client.segment;
      const cur = map.get(k) ?? { rev: 0, margin: 0, n: 0 };
      cur.rev += r.revenue12; cur.margin += r.margin; cur.n++;
      map.set(k, cur);
    }
    return [...map.entries()].map(([label, v]) => ({ label, ...v, pct: (v.margin / (v.rev || 1)) * 100 })).sort((a, b) => b.rev - a.rev);
  }, [rows]);

  const byPorte = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of rows) map.set(r.client.porte, (map.get(r.client.porte) ?? 0) + r.revenue12);
    return [...map.entries()].map(([label, value], i) => ({ label, value, color: ["var(--color-lime)", "var(--color-up)", "var(--color-instituto)"][i % 3] }));
  }, [rows]);

  const bySector = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of rows) map.set(r.client.sector, (map.get(r.client.sector) ?? 0) + r.revenue12);
    return [...map.entries()].map(([label, value]) => ({ label, value, color })).sort((a, b) => b.value - a.value).slice(0, 8);
  }, [rows, color]);

  const cols: Col<ClientRow>[] = [
    { key: "n", head: "#", width: "34px", render: (_r, i) => <span className="tnum text-ink-4 text-[11px]">{String(i + 1).padStart(2, "0")}</span> },
    { key: "name", head: "Cliente / grupo econômico", render: (r) => (
      <div className="min-w-0">
        <div className="text-[12px] text-ink truncate group-hover:text-lime transition-colors flex items-center gap-2">
          {r.client.name}
          {r.client.trienio && <Badge tone="lime" size="xs">triênio</Badge>}
        </div>
        <div className="text-[10px] text-ink-4 truncate">{r.client.sector} · {r.client.segment} · {r.client.porte}</div>
      </div>
    ) },
    { key: "units", head: "Unidades", render: (r) => (
      <div className="flex items-center gap-1.5">
        {UNITS.map((u) => (
          <span key={u.id} className="w-[7px] h-[7px] rounded-full"
            style={{ background: r.units.includes(u.id) ? u.color : "rgba(255,255,255,0.09)", boxShadow: r.units.includes(u.id) ? `0 0 7px ${u.color}` : undefined }}
            title={u.name} />
        ))}
      </div>
    ) },
    { key: "rev", head: "Receita", align: "right", render: (r) => <span className="tnum font-semibold text-ink">{fmtCompact(r.revenue12)}</span> },
    { key: "grp", head: "No grupo", align: "right", render: (r) => (
      <span className="tnum" style={{ color: r.revenueGroup > r.revenue12 * 1.05 ? "var(--color-up)" : "var(--color-ink-3)" }}>{fmtCompact(r.revenueGroup)}</span>
    ) },
    { key: "mg", head: "Margem", align: "right", render: (r) => (
      <span className="tnum font-semibold" style={{ color: r.marginPct >= 50 ? "var(--color-up)" : r.marginPct >= 35 ? "var(--color-warn)" : "var(--color-down)" }}>{fmtPctAbs(r.marginPct)}</span>
    ) },
    { key: "ltv", head: "LTV", align: "right", render: (r) => <span className="tnum text-ink-2">{fmtCompact(r.ltv)}</span> },
    { key: "ar", head: "Em aberto", align: "right", render: (r) => (
      <span className="tnum" style={{ color: r.arOverdue > 0 ? "var(--color-down)" : "var(--color-ink-3)" }}>{fmtCompact(r.arOpen)}</span>
    ) },
    { key: "prob", head: "Prob. renov.", align: "right", render: (r) => (
      <div className="flex items-center justify-end gap-2">
        <div className="w-[46px]"><Meter value={r.renewalProb} color={r.renewalProb >= 70 ? "var(--color-up)" : r.renewalProb >= 45 ? "var(--color-warn)" : "var(--color-down)"} height={4} /></div>
        <span className="tnum text-[11px] text-ink-2 w-[30px]">{Math.round(r.renewalProb)}%</span>
      </div>
    ) },
    { key: "risk", head: "Risco churn", align: "right", render: (r) => (
      <span className="text-[10px] font-semibold uppercase tracking-[0.1em]"
        style={{ color: r.churnRisk >= 62 ? "var(--color-down)" : r.churnRisk >= 42 ? "var(--color-warn)" : "var(--color-up)" }}>
        {r.churnRisk >= 62 ? "Alto" : r.churnRisk >= 42 ? "Médio" : "Baixo"}
      </span>
    ) },
  ];

  return (
    <PageFrame
      title="Clientes & Concentração"
      subtitle="Ranking de faturamento, curva de Pareto, dependência de poucas contas, clientes compartilhados entre unidades, rentabilidade por segmento e mapa de cross-sell e upsell."
    >
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-4">
        <KpiCard label="Clientes ativos" value={String(kpi.clients)} deltaLabel={`${con.multiUnitClients} multi-unidade`} color={color} icon={<IconUsers />} />
        <KpiCard label="Concentração top 10" value={fmtPctAbs(con.top10Share)} deltaLabel={`top 5 ${fmtPctAbs(con.top5Share)}`} color={con.top10Share > 55 ? "var(--color-down)" : "var(--color-warn)"} delay={50} icon={<IconShield />} />
        <KpiCard label="Clientes para 80%" value={String(con.clientsFor80)} deltaLabel="curva de Pareto" color="var(--color-up)" delay={100} icon={<IconTarget />} />
        <KpiCard label="Índice HHI" value={String(Math.round(con.hhi))} deltaLabel={con.hhi > 1500 ? "concentrado" : "pulverizado"} color={con.hhi > 1500 ? "var(--color-down)" : "var(--color-up)"} delay={150} />
        <KpiCard label="ARPA" value={fmtCompact(ue.arpa)} deltaLabel={`LTV ${fmtCompact(ue.ltv)}`} color="var(--color-instituto)" delay={200} icon={<IconLayers />} />
        <KpiCard label="Clientes de triênio" value={String(con.trienioClients)} deltaLabel={fmtCompact(con.trienioRevenue)} color="var(--color-lime)" delay={250} />
      </div>

      {/* pareto */}
      <Surface
          data-help="Concentração de receita|Quanto do faturamento depende de poucos clientes. Mostra quantas contas somam 80% da receita — quanto menos contas, mais o ano depende de conversas individuais correrem bem." delay={80} className="p-6 mb-4">
        <PanelHeader
          eyebrow="Risco de dependência · receita contratada"
          title="Curva de Pareto de clientes"
          right={
            <div className="flex items-center gap-4">
              <Badge tone={con.top10Share > 55 ? "down" : "warn"} size="xs">
                {con.clientsFor80} contas = 80% da receita
              </Badge>
              <Dots />
            </div>
          }
        />
        <ParetoChart items={con.curve} height={306} color={color} limit={24} />
        <div className="mt-4 pt-4 border-t border-line grid grid-cols-2 md:grid-cols-5 gap-4">
          <Stat label="Top 5" value={fmtPctAbs(con.top5Share)} />
          <Stat label="Top 10" value={fmtPctAbs(con.top10Share)} color="var(--color-warn)" />
          <Stat label="Top 20" value={fmtPctAbs(con.top20Share)} />
          <Stat label="Cauda longa" value={fmtPctAbs(100 - con.top20Share)} hint="fora do top 20" color="var(--color-up)" />
          <Stat label="HHI" value={String(Math.round(con.hhi))} hint=">1.500 = concentrado" />
        </div>
      </Surface>

      {/* cross-sell heatmap + segmentos */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface
          data-help="Cross-sell entre unidades|Clientes que compram de mais de uma empresa do grupo. É a métrica que justifica o grupo existir como grupo: conta atendida por duas unidades sai muito menos que conta atendida por uma." delay={120} className="xl:col-span-5 p-6">
          <PanelHeader eyebrow="Clientes compartilhados" title="Matriz de penetração entre unidades" right={<Dots />} />
          <Heatmap
            rows={UNITS.map((u) => u.short)}
            cols={UNITS.map((u) => u.short)}
            values={con.crossSellMatrix}
          />
          <p className="mt-4 text-[11px] text-ink-3 leading-relaxed">
            A diagonal mostra a base de cada unidade. As células cruzadas mostram quantos clientes compram das duas — quanto mais alto,
            menor o risco de saída e maior a receita combinada por conta.
          </p>
        </Surface>

        <Surface
          data-help="Rentabilidade por segmento|Contribuição por perfil de cliente. Serve para checar se o esforço comercial está indo para onde a margem está, e não apenas para onde o volume está." delay={160} className="xl:col-span-4 p-6">
          <PanelHeader eyebrow="Rentabilidade por perfil" title="Segmento e porte" right={<Dots />} />
          <div className="space-y-3 mb-5">
            {bySegment.map((s, i) => (
              <div key={s.label} className="inset-well px-3.5 py-3">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <span className="text-[11.5px] text-ink-2">{s.label}</span>
                  <span className="text-[11.5px] font-semibold tnum text-ink">{fmtCompact(s.rev)}</span>
                </div>
                <Meter value={s.pct} color={s.pct >= 50 ? "var(--color-up)" : s.pct >= 35 ? "var(--color-warn)" : "var(--color-down)"} height={4} delay={i * 80} />
                <div className="flex justify-between mt-1.5 text-[9.5px] uppercase tracking-[0.12em] text-ink-4">
                  <span>{s.n} clientes</span>
                  <span className="tnum">margem {fmtPctAbs(s.pct)}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="pt-4 border-t border-line">
            <div className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-ink-3 mb-3">Receita por porte</div>
            <HBars items={byPorte} showPct />
          </div>
        </Surface>

        <Surface
          data-help="Distribuição por setor|Concentração da carteira por setor da economia. Dependência setorial é risco correlacionado: um ciclo ruim atinge vários clientes ao mesmo tempo." delay={200} className="xl:col-span-3 p-6">
          <PanelHeader eyebrow="Distribuição setorial" title="Top setores" right={<Dots />} dense />
          <HBars items={bySector} showPct />
          <div className="mt-5 pt-4 border-t border-line flex justify-center">
            <Gauge
              value={100 - con.top10Share}
              label={fmtPctAbs(100 - con.top10Share)}
              sub="Diversificação"
              color={con.top10Share > 55 ? "var(--color-down)" : "var(--color-up)"}
              size={132}
            />
          </div>
        </Surface>
      </div>

      {/* tabela de clientes */}
      <Surface
          data-help="Ranking de clientes|As contas ordenadas por receita na janela, com contribuição, exposição em aberto e risco de saída. O valor é rateado pelos meses de vigência dentro do período." delay={240} className="p-6 mb-4">
        <PanelHeader
          eyebrow={`${filtered.length} contas · receita contratada, margem, exposição e risco`}
          title="Ranking de clientes"
          right={
            <div className="flex items-center gap-1.5 p-1 chip flex-wrap">
              {segments.map((s) => (
                <button key={s} onClick={() => setSeg(s)} data-active={seg === s}
                  className="tab-pill px-3 py-1.5 text-[10.5px] font-medium text-ink-2 data-[active=true]:text-[#0C1A08] whitespace-nowrap">
                  {s === "todos" ? "Todos" : s}
                </button>
              ))}
            </div>
          }
        />
        <DataTable cols={cols} rows={filtered.slice(0, 60)} rowKey={(r) => r.client.id} maxHeight={470} />
      </Surface>

      {/* cross-sell / upsell */}
      <SectionTitle
        kicker="Oportunidades priorizadas"
        title="Mapa de cross-sell e upsell"
        sub="Cruzamento entre potencial de receita e propensão de conversão — a fila que o time comercial deve atacar primeiro."
      />
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface
          data-help="Oportunidade de cross-sell|Contas que já confiam em uma unidade e não compram das outras. É a lista de conversas mais baratas de ter, porque a relação já existe e o risco de entrada é baixo." delay={60} className="xl:col-span-7 p-6">
          <PanelHeader
            eyebrow="Clientes ativos em uma unidade, ausentes em outra"
            title="Cross-sell entre unidades"
            right={<Badge tone="lime" size="xs">{fmtCompact(crossOpps.reduce((s, x) => s + x.best.potential, 0))} de potencial</Badge>}
          />
          <div className="space-y-2 max-h-[420px] overflow-auto -mx-1 px-1">
            {crossOpps.map((x, i) => {
              const u = UNIT_MAP[x.best.unit];
              return (
                <div key={x.row.client.id} className="inset-well px-4 py-3 flex items-center gap-4">
                  <span className="w-7 h-7 rounded-[9px] grid place-items-center text-[9.5px] font-bold shrink-0"
                    style={{ background: `${alpha(u.color, 12)}`, color: u.color, border: `1px solid ${alpha(u.color, 23)}` }}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] text-ink truncate">{x.row.client.name}</div>
                    <div className="text-[10px] text-ink-4">
                      hoje em {x.row.client.units.map((uu) => UNIT_MAP[uu].short).join(" · ")} → oferta {u.name}
                    </div>
                  </div>
                  <div className="w-[86px] shrink-0">
                    <Meter value={x.best.propensity} color={u.color} height={4} delay={i * 50} />
                    <div className="text-[9.5px] text-ink-4 mt-1 text-right tnum">propensão {Math.round(x.best.propensity)}%</div>
                  </div>
                  <div className="text-right shrink-0 w-[74px]">
                    <div className="text-[12.5px] font-semibold tnum" style={{ color: u.color }}>{fmtCompact(x.best.potential)}</div>
                    <div className="text-[9px] uppercase tracking-[0.12em] text-ink-4">potencial</div>
                  </div>
                </div>
              );
            })}
          </div>
        </Surface>

        <Surface
          data-help="Espaço para ticket|Contas com relacionamento saudável e ticket abaixo do padrão do seu segmento. É onde um aumento de preço encontra menos resistência." delay={100} className="xl:col-span-5 p-6">
          <PanelHeader eyebrow={`Espaço para aumento de ticket · receita anualizada sobre ${win.label.toLowerCase()}`} title="Upsell na mesma unidade" right={<Dots />} />
          <div className="space-y-2 max-h-[420px] overflow-auto -mx-1 px-1">
            {upsellOpps.map(({ row: r, revAnn }, i) => {
              const gap = Math.max(0, ue.arpa - revAnn);
              return (
                <div key={r.client.id} className="inset-well px-4 py-3">
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <span className="text-[12px] text-ink truncate">{r.client.name}</span>
                    <span className="text-[12px] font-semibold tnum text-moss">{fmtCompact(gap)}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex-1"><Meter value={(revAnn / (ue.arpa || 1)) * 100} color="var(--color-up)" height={4} delay={i * 60} /></div>
                    <span className="text-[9.5px] uppercase tracking-[0.12em] text-ink-4 shrink-0">
                      {fmtCompact(revAnn)} de {fmtCompact(ue.arpa)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[9.5px] uppercase tracking-[0.12em] text-ink-4">
                    <span>{r.client.segment} · margem {fmtPctAbs(r.marginPct)}</span>
                    <span className="tnum">prob. {Math.round(r.renewalProb)}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Surface>
      </div>

      {/* creditos IT Invest */}
      {(scope === "grupo" || scope === "invest") && (
        <>
          <SectionTitle
            kicker="IT Invest"
            title="Uso dos créditos de R$ 1 milhão por startup"
            sub="Quanto de cada crédito concedido já foi consumido em eventos do IT Forum, espaço no Distrito e cursos do Instituto."
          />
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-8">
            {d.credits.slice(0, 9).map((s, i) => {
              const used = s.usedForum + s.usedDistrito + s.usedInstituto;
              const pct = (used / s.granted) * 100;
              return (
                <Surface
          data-help="Segmento de cliente|Receita, margem e retenção de um perfil da carteira. Comparar segmentos mostra onde o esforço comercial rende mais por real investido." key={s.id} delay={i * 50} className="p-5">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <div className="text-[13px] font-semibold text-ink">{s.name}</div>
                      <div className="text-[10px] text-ink-4 uppercase tracking-[0.12em]">{s.stage} · cohort {s.cohort} · {s.monthsActive}m</div>
                    </div>
                    <Badge tone={pct > 70 ? "up" : pct > 40 ? "warn" : "neutral"} size="xs">{pct.toFixed(0)}% usado</Badge>
                  </div>
                  <div className="inset-well h-[9px] overflow-hidden flex mb-3">
                    {[
                      { v: s.usedForum, c: "var(--color-lime)" },
                      { v: s.usedDistrito, c: "var(--color-up)" },
                      { v: s.usedInstituto, c: "var(--color-instituto)" },
                    ].map((seg2, k) => (
                      <div key={k} className="h-full bar-grow origin-left"
                        style={{ width: `${(seg2.v / s.granted) * 100}%`, background: seg2.c, animationDelay: `${i * 60 + k * 80}ms` }} />
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {[
                      { l: "Forum", v: s.usedForum, c: "var(--color-lime)" },
                      { l: "Distrito", v: s.usedDistrito, c: "var(--color-up)" },
                      { l: "Instituto", v: s.usedInstituto, c: "var(--color-instituto)" },
                    ].map((x) => (
                      <div key={x.l}>
                        <div className="text-[9px] uppercase tracking-[0.12em] text-ink-4">{x.l}</div>
                        <div className="text-[11.5px] font-semibold tnum" style={{ color: x.c }}>{fmtCompact(x.v)}</div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 pt-3 border-t border-line flex items-center justify-between text-[10px]">
                    <span className="text-ink-3 uppercase tracking-[0.12em]">Saldo</span>
                    <span className="tnum font-semibold text-ink">{fmtCompact(s.granted - used)}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-[9.5px] uppercase tracking-[0.12em] text-ink-4">Tração</span>
                    <div className="flex-1"><Meter value={s.traction} color="var(--color-invest)" height={3} delay={i * 70} /></div>
                    <span className="text-[10px] tnum text-ink-3">{s.traction}</span>
                  </div>
                </Surface>
              );
            })}
          </div>
        </>
      )}

      <SectionTitle kicker="Camada analítica" title="Recomendações de carteira" />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {insights.slice(0, 6).map((i, idx) => <InsightCard key={i.id} insight={i} delay={idx * 60} />)}
      </div>
    </PageFrame>
  );
}
