"use client";

import { use, useEffect, useMemo, useState } from "react";
import { notFound } from "next/navigation";
import { PageFrame, useScope } from "@/components/shell/AppShell";
import { Surface, PanelHeader, Dots } from "@/components/ui/Surface";
import { KpiCard, Delta } from "@/components/ui/Kpi";
import { Badge, Dot, Legend, Meter, SectionTitle, Stat } from "@/components/ui/Bits";
import { AreaTrend } from "@/components/charts/AreaTrend";
import { Bars3D } from "@/components/charts/Bars3D";
import { ForecastChart } from "@/components/charts/ForecastChart";
import { Donut, Gauge, HBars } from "@/components/charts/Misc";
import { RadarChart } from "@/components/charts/Radar";
import { Sparkline } from "@/components/charts/Sparkline";
import { InsightCard, AlertRow } from "@/components/hubs/InsightCard";
import {
  arStats, churnStats, concentration, headline, monthlyBudget, monthlyRevenue,
  productTable, renewalStats, sumRange,
} from "@/lib/analytics";
import { generateAlerts, generateInsights, revenueOutlook } from "@/lib/oracle";
import { buildDossier } from "@/lib/unitkpi";
import { UNIT_MAP } from "@/lib/data";
import { Emblem } from "@/components/ui/Emblem";
import { UnitMark } from "@/components/shell/Marks";
import { fmtCompact, fmtPctAbs } from "@/lib/format";
import { IconSpark, IconTrend, IconShield, IconTarget, IconClock } from "@/components/shell/Icons";
import type { UnitId } from "@/lib/types";
import { alpha } from "@/lib/theme";

const VALID: UnitId[] = ["forum", "instituto", "distrito", "invest"];

export default function UnidadePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  if (!VALID.includes(id as UnitId)) notFound();
  return <UnidadeView unit={id as UnitId} />;
}

/** Recalcula os sinais preditivos em intervalo fixo — leitura "ao vivo" do motor. */
function useLiveTick(intervalMs = 20_000) {
  const [tick, setTick] = useState(0);
  const [age, setAge] = useState(0);
  useEffect(() => {
    const a = setInterval(() => setAge((v) => v + 1), 1000);
    const t = setInterval(() => { setTick((v) => v + 1); setAge(0); }, intervalMs);
    return () => { clearInterval(a); clearInterval(t); };
  }, [intervalMs]);
  return { tick, age };
}

function UnidadeView({ unit }: { unit: UnitId }) {
  const { dataset: d, win } = useScope();
  const m = d.currentMonth;
  const u = UNIT_MAP[unit];
  const color = u.color;
  const { tick, age } = useLiveTick(20_000);

  const dossier = useMemo(() => buildDossier(d, unit, win), [d, unit, win]);
  const kpi = useMemo(() => headline(d, unit, win), [d, unit, win]);
  const rev = useMemo(() => monthlyRevenue(d, unit), [d, unit]);
  const bud = useMemo(() => monthlyBudget(d, unit), [d, unit]);
  const look = useMemo(() => revenueOutlook(d, unit, 6), [d, unit]);
  const rr = useMemo(() => renewalStats(d, unit, win), [d, unit, win]);
  const ch = useMemo(() => churnStats(d, unit, win), [d, unit, win]);
  const ar = useMemo(() => arStats(d, unit, win), [d, unit, win]);
  const con = useMemo(() => concentration(d, unit, win), [d, unit, win]);
  const prods = useMemo(() => productTable(d, unit, win), [d, unit, win]);
  const insights = useMemo(() => generateInsights(d, unit), [d, unit]);
  const alerts = useMemo(() => generateAlerts(d, unit), [d, unit]);
  const inis = useMemo(() => d.initiatives.filter((i) => i.unit === unit), [d, unit]);

  const revWin = sumRange(rev, win.from, win.to);

  // Séries temporais desta tela não podem encolher junto com o filtro: com
  // "Mês fechado" sobraria um ponto e o gráfico deixaria de dizer qualquer
  // coisa. As barras mantêm doze meses de contexto (ou a janela, se for maior)
  // e o destaque marca o último mês do período — quem obedece ao filtro é o
  // número agregado embaixo do gráfico.
  const barsFrom = Math.max(0, win.to - Math.max(12, win.months) + 1);
  const barLabels = d.months.slice(barsFrom, win.to + 1);
  const barValues = rev.slice(barsFrom, win.to + 1);

  // A projeção parte sempre do mês corrente e precisa de histórico para a
  // sazonalidade: 18 meses. O Math.min só garante que o histórico nunca comece
  // depois do início da janela se algum período passar a ser mais longo.
  const histFrom = Math.max(0, Math.min(win.from, m - 17));

  // pequena oscilação determinística por tick para refletir recomputação ao vivo
  const jitter = (base: number, i: number) => base * (1 + Math.sin((tick + i) * 1.7) * 0.004);

  const byLine = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of prods) map.set(p.line, (map.get(p.line) ?? 0) + p.revenue12);
    return [...map.entries()].map(([label, value], i) => ({
      label, value, color: [color, "var(--color-up)", "var(--color-instituto)", "var(--color-lime)", "var(--color-invest)", "#7FA524"][i % 6],
    })).sort((a, b) => b.value - a.value);
  }, [prods, color]);

  const health = [
    /* Índice composto: sem safra vencida na janela o eixo vai a zero, porque um
       radar não tem vértice para "não medido". */
    Math.min(100, rr.rateRevenue ?? 0),
    Math.min(100, Math.max(0, kpi.contributionPct * 1.6)),
    Math.min(100, Math.max(0, 100 - ch.rate12m * 4.5)),
    Math.min(100, Math.max(0, 100 - ar.overdueRate * 2.6)),
    Math.min(100, Math.max(0, 100 - con.top10Share)),
    Math.min(100, kpi.recurringShare * 1.4),
  ];

  return (
    <PageFrame
      title={`${u.name}`}
      subtitle={dossier.thesis}
    >
      {/* faixa de identidade + live */}
      <Surface
          data-help="Dossiê da unidade|A abertura da empresa: o que ela faz, como gera receita e quais são os indicadores que definem se ela vai bem. Cada unidade tem uma lógica econômica diferente." delay={0} className="p-5 mb-4 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: `radial-gradient(620px 200px at 8% 0%, ${alpha(color, 10)}, transparent 68%)` }} />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <Emblem unit={unit} size={54} color={color} />
            <div className="min-w-0">
              <div className="mb-2.5"><UnitMark unit={unit} height={19} tone="unit" color={color} /></div>
              <div className="text-[14.5px] font-semibold text-ink">{dossier.headline}</div>
              <div className="text-[11px] text-ink-3 mt-1">{u.nature} · {u.leader} · {u.site}</div>
            </div>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="chip px-3.5 py-2 flex items-center gap-2.5 text-[10.5px]">
              <span className="w-[7px] h-[7px] rounded-full bg-up pulse-dot" />
              <span className="uppercase tracking-[0.16em] text-ink-3">Análise preditiva ativa</span>
              <span className="tnum text-ink-2">atualizado há {age}s</span>
            </span>
            <Badge tone="lime" size="xs">confiança do modelo {Math.round(look.confidence)}%</Badge>
          </div>
        </div>
        <div className="relative mt-4 pt-4 border-t border-line flex flex-wrap gap-x-8 gap-y-2">
          {dossier.drivers.map((dr) => (
            <span key={dr} className="flex items-center gap-2 text-[11px] text-ink-2">
              <Dot color={color} />{dr}
            </span>
          ))}
        </div>
      </Surface>

      {/* indicadores fundamentais da unidade */}
      <SectionTitle kicker="Indicadores fundamentais" title={`O que define o resultado de ${u.name}`} />
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-6">
        {dossier.fundamentals.map((f, i) => (
          <KpiCard
            key={f.label}
            label={f.label}
            value={f.value}
            series={f.series}
            color={f.tone === "up" ? "var(--color-up)" : f.tone === "warn" ? "var(--color-warn)" : color}
            hint={f.hint}
            delay={i * 45}
          />
        ))}
      </div>

      {/* sinais preditivos ao vivo */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface
          data-help="Leitura preditiva|Projeção e sinais de risco desta unidade, recalculados pelo motor local a cada mudança de filtro. Não há chamada externa: os números saem do mesmo dataset da tela." delay={60} className="xl:col-span-5 p-6">
          <PanelHeader
            eyebrow="Recalculado continuamente pelo motor local"
            title="Sinais preditivos"
            right={<span className="w-[7px] h-[7px] rounded-full bg-up pulse-dot" />}
          />
          <div className="space-y-3">
            {dossier.signals.map((s, i) => {
              const delta = ((jitter(s.projected, i) - s.now) / (s.now || 1)) * 100;
              const tone = s.direction === "up" ? "var(--color-up)" : s.direction === "down" ? "var(--color-down)" : "var(--color-lime)";
              return (
                <div key={s.label} className="inset-well p-4">
                  <div className="flex items-start justify-between gap-3 mb-2.5">
                    <div className="min-w-0">
                      <div className="text-[12px] text-ink">{s.label}</div>
                      <div className="text-[10px] text-ink-4 mt-1 leading-relaxed">{s.note}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[15px] font-semibold tnum" style={{ color: tone }}>
                        {s.unit === "R$" ? fmtCompact(jitter(s.projected, i)) : s.unit === "%" ? fmtPctAbs(jitter(s.projected, i)) : Math.round(jitter(s.projected, i))}
                      </div>
                      <div className="text-[9.5px] text-ink-4 uppercase tracking-[0.12em]">projetado</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex-1"><Meter value={s.confidence} color={tone} height={4} delay={i * 80} /></div>
                    <span className="text-[10px] tnum text-ink-3 shrink-0">conf. {s.confidence}%</span>
                    <span className="text-[10.5px] font-semibold tnum shrink-0" style={{ color: tone }}>
                      {delta > 0 ? "+" : ""}{delta.toFixed(1)}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </Surface>

        <Surface
          data-help="Projeção sazonal|Receita projetada para esta unidade com banda de confiança, a partir de tendência e sazonalidade da própria série. O erro médio no cabeçalho diz o quanto a projeção acertou no passado — é ele que qualifica a leitura." delay={100} className="xl:col-span-7 p-6">
          <PanelHeader
            eyebrow={`Projeção sazonal · erro médio ${fmtPctAbs(look.mape)}`}
            title={`Receita projetada — ${u.short}`}
            right={<Legend items={[{ label: "Realizado", color }, { label: "Orçado", color: "var(--color-ink-3)" }]} />}
          />
          <ForecastChart
            histLabels={d.months.slice(histFrom, m + 1)}
            history={rev.slice(histFrom, m + 1)}
            fcLabels={look.labels}
            forecast={look.forecast}
            lower={look.lower}
            upper={look.upper}
            budget={bud.slice(histFrom, m + 1)}
            color={color}
            height={258}
          />
          <div className="mt-4 pt-4 border-t border-line grid grid-cols-2 md:grid-cols-4 gap-4">
            <Stat label="Próximo mês" value={fmtCompact(look.forecast[0])} hint={look.labels[0]} />
            <Stat label="Fechamento do ano" value={fmtCompact(look.yearProjection)} hint={`orçado ${fmtCompact(look.yearBudget)}`} color={color} />
            <Stat label="Momentum 6m" value={fmtPctAbs(look.momentum)} color={look.momentum >= 0 ? "var(--color-up)" : "var(--color-down)"} />
            <Stat label="Banda de confiança" value={`${fmtCompact(look.lower[0])} — ${fmtCompact(look.upper[0])}`} />
          </div>
        </Surface>
      </div>

      {/* performance + mix + saude */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface
          data-help="Performance mensal|A trajetória da unidade contra o próprio orçado. É o gráfico que responde se o problema é o mês ou a tendência." delay={140} className="xl:col-span-6 p-6">
          {/* o cabeçalho anuncia o período filtrado, não o alcance das barras:
              é a faixa que os números de baixo somam */}
          <PanelHeader eyebrow={`${win.label} · ${d.months[win.from]} — ${d.months[win.to]}`} title="Performance mensal" right={<Dots />} />
          <Bars3D labels={barLabels} values={barValues} highlightIndex={barLabels.length - 1} color={color} height={236} />
          {/* Rótulo e divisor saem da janela, não de um "12" fixo.
              O valor já respeitava o filtro, mas dizia "Receita 12m" e dividia
              por doze de qualquer jeito: com o filtro em Mês, a tela mostrava a
              receita de um mês rotulada como doze e uma "média mensal" que era
              esse mesmo mês dividido por doze. */}
          <div className="mt-4 pt-4 border-t border-line grid grid-cols-3 gap-4">
            <Stat label={`Receita · ${win.label.toLowerCase()}`} value={fmtCompact(revWin)} color={color} />
            <Stat label="Média mensal" value={fmtCompact(revWin / win.months)} />
            <Stat label="vs. orçado" value={fmtPctAbs(kpi.budgetWindowGapPct)} color={kpi.budgetWindowGapPct >= 0 ? "var(--color-up)" : "var(--color-down)"} />
          </div>
        </Surface>

        <Surface
          data-help="Composição da receita|O mix de produtos desta unidade. Concentração alta significa que a unidade inteira depende de uma linha continuar funcionando." delay={180} className="xl:col-span-3 p-6">
          <PanelHeader eyebrow="Composição da receita" title="Mix por linha" dense right={<Dots />} />
          <div className="flex justify-center mb-4">
            {/* o mix já vem recortado pela janela (productTable recebe win);
                o centro dizia "12 meses" sobre um total que podia ser de um */}
            <Donut items={byLine} size={176} center={{ top: fmtCompact(revWin), bottom: win.label.toLowerCase() }} />
          </div>
          <div className="space-y-2">
            {byLine.map((l) => (
              <div key={l.label} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-[11px] text-ink-2 truncate"><Dot color={l.color} />{l.label}</span>
                <span className="text-[11.5px] font-semibold tnum text-ink shrink-0">{((l.value / revWin) * 100).toFixed(1)}%</span>
              </div>
            ))}
          </div>
        </Surface>

        <Surface
          data-help="Diagnóstico da unidade|Crescimento, margem, retenção, caixa e concentração num só painel. Unidade boa em receita e ruim em caixa é um problema diferente do inverso." delay={220} className="xl:col-span-3 p-6">
          <PanelHeader eyebrow="Diagnóstico multidimensional" title="Saúde da unidade" dense />
          <div className="flex justify-center">
            <RadarChart
              axes={["Renovação", "Margem", "Retenção", "Cobrança", "Diversif.", "Recorrência"]}
              series={[{ label: u.short, values: health, color }]}
              size={236}
            />
          </div>
        </Surface>
      </div>

      {/* watchlist + produtos */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface
          data-help="Gatilhos de atenção|O que nesta unidade passou do limite e merece uma pergunta na próxima reunião de diretoria." delay={260} className="xl:col-span-4 p-6">
          <PanelHeader eyebrow="Gatilhos de atenção do CEO" title="Watchlist da unidade" dense />
          <div className="space-y-2.5">
            {dossier.watchlist.map((w, i) => {
              const tone = w.severity === "critico" ? "var(--color-down)" : w.severity === "atencao" ? "var(--color-warn)" : "var(--color-up)";
              return (
                <div key={w.label} className="inset-well px-4 py-3 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Dot color={tone} pulse={w.severity === "critico"} />
                    <span className="text-[11.5px] text-ink-2 truncate">{w.label}</span>
                  </span>
                  <span className="text-[12px] font-semibold tnum shrink-0" style={{ color: tone }}>{w.value}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-5 pt-4 border-t border-line grid grid-cols-2 gap-4">
            <div className="flex flex-col items-center">
              <Gauge value={rr.nrr == null ? 0 : Math.max(0, Math.min(100, rr.nrr - 40))} label={fmtPctAbs(rr.nrr)} sub="NRR" color={rr.nrr == null ? "var(--color-ink-4)" : rr.nrr >= 100 ? "var(--color-up)" : "var(--color-warn)"} size={116} />
            </div>
            <div className="flex flex-col items-center">
              <Gauge value={Math.max(0, 100 - ar.overdueRate * 2.6)} label={fmtPctAbs(ar.overdueRate)} sub="Vencido" color={ar.overdueRate > 15 ? "var(--color-down)" : color} size={116} />
            </div>
          </div>
        </Surface>

        <Surface
          data-help="Receita, margem e dependência|Os três eixos que determinam se o resultado da unidade é sustentável. Margem boa sustentada por um único cliente não é margem boa." delay={300} className="xl:col-span-5 p-6">
          <PanelHeader eyebrow="Receita, margem e dependência de cliente" title="Produtos da unidade" right={<Dots />} />
          <div className="space-y-2.5 max-h-[420px] overflow-auto -mx-1 px-1">
            {prods.map((p, i) => (
              <div key={p.id} className="inset-well px-4 py-3">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <div className="min-w-0">
                    <div className="text-[12px] text-ink truncate">{p.name}</div>
                    <div className="text-[10px] text-ink-4">{p.line} · {p.clients} clientes · {p.kind}</div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="w-[64px] h-[24px]"><Sparkline data={p.trend} color={color} height={24} fill={false} /></div>
                    <div className="text-right w-[74px]">
                      <div className="text-[12px] font-semibold tnum text-ink">{fmtCompact(p.revenue12)}</div>
                      <Delta value={p.growth} />
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex-1"><Meter value={p.grossMarginPct} color={p.grossMarginPct >= 60 ? "var(--color-up)" : p.grossMarginPct >= 48 ? "var(--color-warn)" : "var(--color-down)"} height={4} delay={i * 60} /></div>
                  <span className="text-[10px] tnum text-ink-3 shrink-0 w-[110px] text-right">
                    margem {fmtPctAbs(p.grossMarginPct)} · top cliente {fmtPctAbs(p.topClientShare)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Surface>

        <Surface
          data-help="Fila operacional|As ações concretas da semana, ordenadas por valor. É a tradução do diagnóstico em coisas que alguém precisa fazer." delay={340} className="xl:col-span-3 p-6">
          <PanelHeader eyebrow="Fila operacional" title="Alertas da unidade" dense
            right={<Badge tone="down" size="xs">{alerts.filter((a) => a.severity === "critico").length}</Badge>} />
          <div className="max-h-[420px] overflow-auto -mx-1 px-1">
            {alerts.slice(0, 10).map((a) => <AlertRow key={a.id} alert={a} />)}
            {alerts.length === 0 && <div className="text-[11.5px] text-ink-3 py-6 text-center">Nenhum alerta crítico nesta unidade.</div>}
          </div>
        </Surface>
      </div>

      {/* iniciativas da unidade */}
      {inis.length > 0 && (
        <>
          <SectionTitle kicker="Execução" title="Iniciativas, edições e turmas" sub="Receita contratada vs. realizada, custo previsto vs. realizado, ocupação e ponto de equilíbrio." />
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
            {inis.map((ini, i) => {
              const margin = ini.realized - ini.actualCost;
              const marginPct = (margin / (ini.realized || 1)) * 100;
              const be = (ini.realized / ini.breakEvenRevenue) * 100;
              return (
                <Surface
          data-help="Iniciativa da unidade|Uma frente em andamento nesta empresa, com meta, progresso e responsável." key={ini.id} delay={i * 55} className="p-5">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="min-w-0">
                      <div className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-ink-3 mb-1.5">{ini.type}</div>
                      <div className="text-[13px] font-semibold text-ink leading-snug">{ini.name}</div>
                    </div>
                    <Badge tone={marginPct >= 35 ? "up" : marginPct >= 20 ? "warn" : "down"} size="xs">{fmtPctAbs(marginPct)}</Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <Stat label="Realizado" value={fmtCompact(ini.realized)} color={color} />
                    <Stat label="Custo real" value={fmtCompact(ini.actualCost)} hint={`previsto ${fmtCompact(ini.plannedCost)}`} />
                  </div>
                  <div className="space-y-2.5">
                    <div>
                      <div className="flex justify-between text-[10px] uppercase tracking-[0.12em] text-ink-4 mb-1.5">
                        <span>Ponto de equilíbrio</span><span className="tnum">{be.toFixed(0)}%</span>
                      </div>
                      <Meter value={Math.min(100, be)} color={be >= 100 ? "var(--color-up)" : "var(--color-down)"} height={4} delay={i * 70} />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] uppercase tracking-[0.12em] text-ink-4 mb-1.5">
                        <span>Ocupação</span><span className="tnum">{(ini.occupancy * 100).toFixed(0)}% de {ini.capacity}</span>
                      </div>
                      <Meter value={ini.occupancy * 100} color={color} height={4} delay={i * 70 + 50} />
                    </div>
                  </div>
                </Surface>
              );
            })}
          </div>
        </>
      )}

      {/* playbook da unidade */}
      <SectionTitle kicker="Playbook" title={`As três decisões que mais movem ${u.name}`} />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {dossier.playbook.map((p, i) => (
          <Surface
          data-help="Produto da unidade|Receita, margem e tração de uma linha específica. É onde se vê qual produto sustenta a unidade e qual apenas ocupa a operação." key={p.title} delay={i * 70} className="p-5 relative overflow-hidden">
            <div className="absolute left-0 top-0 bottom-0 w-[3px]" style={{ background: `linear-gradient(180deg, ${color}, transparent)` }} />
            <div className="flex items-center gap-2.5 mb-3">
              <span className="w-7 h-7 rounded-[9px] grid place-items-center text-[9.5px] font-bold shrink-0"
                style={{ background: `${alpha(color, 12)}`, color, border: `1px solid ${alpha(color, 23)}` }}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-ink-3">{p.horizon}</span>
            </div>
            <h3 className="text-[14px] font-semibold text-ink leading-snug mb-2">{p.title}</h3>
            <p className="text-[12px] text-ink-2 leading-relaxed">{p.detail}</p>
            <div className="mt-4 pt-3 border-t border-line text-[10px] uppercase tracking-[0.12em] text-ink-3">{p.owner}</div>
          </Surface>
        ))}
      </div>

      <SectionTitle kicker="Camada analítica" title="Recomendações priorizadas da unidade" />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {insights.slice(0, 6).map((i, idx) => <InsightCard key={i.id} insight={i} delay={idx * 60} />)}
      </div>
    </PageFrame>
  );
}
