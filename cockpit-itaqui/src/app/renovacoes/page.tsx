"use client";

import { useMemo, useState } from "react";
import { PageFrame, useScope } from "@/components/shell/AppShell";
import { Surface, PanelHeader, Dots } from "@/components/ui/Surface";
import { KpiCard, Delta } from "@/components/ui/Kpi";
import { Badge, Dot, Meter, SectionTitle, Stat, Legend } from "@/components/ui/Bits";
import { AreaTrend } from "@/components/charts/AreaTrend";
import { Donut, Funnel, HBars, Waterfall, Gauge } from "@/components/charts/Misc";
import { RadarChart } from "@/components/charts/Radar";
import { DataTable, type Col } from "@/components/hubs/Table";
import { InsightCard } from "@/components/hubs/InsightCard";
import { churnStats, headline, renewalStats, scopeColor } from "@/lib/analytics";
import { generateInsights } from "@/lib/oracle";
import { scoreRenewal } from "@/lib/scoring";
import { PRODUCT_MAP, UNIT_MAP } from "@/lib/data";
import { fmtCompact, fmtPctAbs } from "@/lib/format";
import { IconRefresh, IconShield, IconClock, IconTarget, IconAlert } from "@/components/shell/Icons";
import type { Contract } from "@/lib/types";
import { alpha } from "@/lib/theme";

const STAGE_TONE: Record<string, string> = {
  "Assinado": "var(--color-up)",
  "Confirmado verbalmente": "#7FB542",
  "Proposta enviada": "var(--color-lime)",
  "Em negociação": "var(--color-warn)",
  "Em contato": "var(--color-instituto)",
  "Não iniciado": "var(--color-ink-3)",
  "Postergado": "#7FA524",
  "Perdido": "var(--color-down)",
};

export default function RenovacoesHub() {
  const { scope, dataset: d, win } = useScope();
  const m = d.currentMonth;
  const color = scopeColor(scope);
  const [bucket, setBucket] = useState<number>(180);

  const kpi = useMemo(() => headline(d, scope, win), [d, scope, win]);
  const rr = useMemo(() => renewalStats(d, scope, win), [d, scope, win]);
  const ch = useMemo(() => churnStats(d, scope, win), [d, scope, win]);
  const insights = useMemo(() => generateInsights(d, scope).filter((i) => ["Renovação", "Churn"].includes(i.domain)), [d, scope]);
  const clientMap = useMemo(() => new Map(d.clients.map((c) => [c.id, c])), [d]);
  const overdueClients = useMemo(() => new Set(d.ar.filter((t) => t.daysLate > 0).map((t) => t.clientId)), [d]);

  const pipeline = useMemo(
    () => rr.pipeline.filter((c) => (c.endMonth - m) * 30 < bucket).slice(0, 80),
    [rr.pipeline, bucket, m],
  );

  const cols: Col<Contract>[] = [
    { key: "cli", head: "Cliente / produto", render: (c) => {
      const cl = clientMap.get(c.clientId)!;
      return (
        <div className="min-w-0">
          <div className="text-[12px] text-ink truncate group-hover:text-lime transition-colors">{cl.name}</div>
          <div className="text-[10px] text-ink-4 truncate">{PRODUCT_MAP[c.productId].name} · {UNIT_MAP[c.unit].short}</div>
        </div>
      );
    } },
    { key: "venc", head: "Vence em", align: "right", render: (c) => (
      <span className="tnum" style={{ color: (c.endMonth - m) * 30 <= 60 ? "var(--color-down)" : "var(--color-ink-2)" }}>
        {Math.max(0, (c.endMonth - m) * 30)} d
      </span>
    ) },
    { key: "val", head: "Valor", align: "right", render: (c) => <span className="tnum font-semibold text-ink">{fmtCompact(c.value)}</span> },
    { key: "var", head: "vs. anterior", align: "right", render: (c) => <Delta value={((c.value - c.priorValue) / (c.priorValue || 1)) * 100} /> },
    { key: "stage", head: "Status", render: (c) => (
      <span className="flex items-center gap-2 text-[11px]" style={{ color: STAGE_TONE[c.stage] }}>
        <Dot color={STAGE_TONE[c.stage]} />{c.stage}
      </span>
    ) },
    { key: "prob", head: "Probabilidade", align: "right", render: (c) => {
      const sc = scoreRenewal(c, clientMap.get(c.clientId)!, overdueClients.has(c.clientId));
      const p = sc.probability * 100;
      return (
        <div className="flex items-center justify-end gap-2" title={sc.drivers.map((dr) => `${dr.label}: ${(dr.contribution * 100).toFixed(0)}`).join(" · ")}>
          <div className="w-[54px]"><Meter value={p} color={p >= 70 ? "var(--color-up)" : p >= 45 ? "var(--color-warn)" : "var(--color-down)"} height={4} /></div>
          <span className="tnum text-[11px] w-[52px] text-right" style={{ color: p >= 70 ? "var(--color-up)" : p >= 45 ? "var(--color-warn)" : "var(--color-down)" }}>
            {sc.band}
          </span>
        </div>
      );
    } },
    { key: "own", head: "Responsável", render: (c) => <span className="text-[11px] text-ink-3">{c.owner}</span> },
    { key: "act", head: "Próxima ação", render: (c) => (
      <div className="min-w-0">
        <div className="text-[11px] text-ink-2 truncate">{c.nextAction}</div>
        <div className="text-[9.5px] text-ink-4">prazo {d.months[Math.min(c.nextActionDue, d.months.length - 1)]}</div>
      </div>
    ) },
  ];

  /* A evolução do churn é o único lugar da tela onde o histórico vale mais que
     a janela: um pico isolado só se distingue de uma inclinação constante se
     houver meses antes dele para comparar, e com o filtro em "Mês" a série
     viraria um ponto. Mantemos 18 meses de contexto (ou a janela, se algum dia
     for maior) e marcamos onde o período em vigor começa, para que o gráfico
     não finja que tudo o que aparece nele está sendo contado nos números. */
  const trendFrom = Math.max(0, win.to - Math.max(18, win.months) + 1);
  const churnTrend = ch.monthlyRevenue.slice(trendFrom, win.to + 1);
  const churnLabels = d.months.slice(trendFrom, win.to + 1);
  const winMarker = win.from - trendFrom;

  return (
    <PageFrame
      title="Renovações & Churn"
      subtitle="Agenda de vencimentos, status e probabilidade de renovação, receita em risco, expansão vs. redução, motivos de churn e desempenho por responsável comercial."
    >
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-4">
        <KpiCard label="Receita elegível" value={fmtCompact(rr.eligibleRevenue)} deltaLabel={`${rr.eligible} contratos`} color={color} icon={<IconRefresh />} />
        <KpiCard label="Taxa de renovação" value={fmtPctAbs(rr.rateRevenue)} deltaLabel={`por contrato ${fmtPctAbs(rr.rateContracts)}`} color="var(--color-up)" delay={50} icon={<IconTarget />} />
        <KpiCard label="Receita em risco" value={fmtCompact(rr.atRisk)} deltaLabel="180 dias" color="var(--color-down)" delay={100} icon={<IconAlert />} />
        <KpiCard label="Forecast ponderado" value={fmtCompact(rr.forecast)} deltaLabel={`acurácia ${fmtPctAbs(rr.forecastAccuracy)}`} color="var(--color-lime)" delay={150} />
        {/* Sem safra vencida na janela não há NRR: cor neutra, porque verde diria
            "saudável" e âmbar diria "atenção" sobre uma medição que não existe. */}
        <KpiCard label="NRR" value={fmtPctAbs(rr.nrr)} deltaLabel={`churn ${fmtPctAbs(ch.rate12m)}`} color={rr.nrr == null ? "var(--color-ink-4)" : rr.nrr >= 100 ? "var(--color-up)" : "var(--color-warn)"} delay={200} icon={<IconShield />} />
        <KpiCard label="Ciclo de renovação" value={`${Math.round(rr.avgCycleDays)} d`} deltaLabel={`antecedência ${Math.round(rr.avgLeadDays)} d`} color="var(--color-instituto)" delay={250} icon={<IconClock />} />
      </div>

      {/* agenda + funil */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface
          data-help="Receita a defender|O valor contratado que vence na janela e ainda não foi renovado. É o número que define a agenda comercial dos próximos meses." delay={80} className="xl:col-span-5 p-6">
          <PanelHeader eyebrow="Receita que precisa ser defendida" title="Agenda de renovações" right={<Dots />} />
          <div className="space-y-3">
            {rr.buckets.map((b, i) => {
              const maxV = Math.max(...rr.buckets.map((x) => x.value)) || 1;
              const tone = b.days <= 60 ? "var(--color-down)" : b.days <= 120 ? "var(--color-warn)" : "var(--color-up)";
              return (
                <button key={b.label} onClick={() => setBucket(b.days)}
                  className={`w-full inset-well px-4 py-3.5 text-left transition-all ${bucket === b.days ? "ring-1 ring-lime/40" : "hover:bg-white/[0.03]"}`}>
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <span className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-[10px] grid place-items-center text-[10px] font-bold"
                        style={{ background: `${alpha(tone, 12)}`, color: tone, border: `1px solid ${alpha(tone, 23)}` }}>
                        {b.label}
                      </span>
                      <span className="text-[11.5px] text-ink-2">{b.count} contratos</span>
                    </span>
                    <span className="text-[14px] font-semibold tnum text-ink">{fmtCompact(b.value)}</span>
                  </div>
                  <Meter value={(b.value / maxV) * 100} color={tone} height={5} delay={i * 90} />
                </button>
              );
            })}
          </div>
          <div className="mt-5 pt-4 border-t border-line grid grid-cols-2 gap-4">
            <Stat label="Renovada" value={fmtCompact(rr.renewedRevenue)} color="var(--color-up)" />
            <Stat label="Perdida" value={fmtCompact(rr.lost)} color="var(--color-down)" />
          </div>
        </Surface>

        <Surface
          data-help="Pipeline de renovação|Contratos a vencer nos próximos seis meses, com probabilidade e responsável. Esta janela é fixa: renovação que vence depois não é decisão desta semana." delay={120} className="xl:col-span-4 p-6">
          <PanelHeader eyebrow="Pipeline comercial" title="Status das renovações" right={<Dots />} />
          <Funnel
            steps={["Não iniciado", "Em contato", "Em negociação", "Proposta enviada", "Confirmado verbalmente", "Assinado"]
              .map((s) => ({ label: s, value: rr.byStage.find((x) => x.label === s)?.count ?? 0 }))
              .filter((s) => s.value > 0)}
            color={color}
          />
          <div className="mt-5 pt-4 border-t border-line space-y-2">
            {rr.byStage.slice(0, 6).map((s) => (
              <div key={s.label} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-[11px] text-ink-2 truncate">
                  <Dot color={STAGE_TONE[s.label] ?? "var(--color-ink-3)"} />{s.label}
                </span>
                <span className="text-[11.5px] font-semibold tnum text-ink shrink-0">{fmtCompact(s.value)}</span>
              </div>
            ))}
          </div>
        </Surface>

        <Surface
          data-help="NRR — expansão contra contração|Receita líquida de retenção: quanto a base existente cresceu ou encolheu sem contar cliente novo. Acima de 100% a carteira se paga sozinha; abaixo, cada mês começa no negativo." delay={160} className="xl:col-span-3 p-6">
          <PanelHeader eyebrow="Composição do NRR" title="Expansão vs. contração" dense />
          <div className="flex justify-center py-2">
            {/* Ponteiro no zero e rótulo em traço quando não há o que medir —
                um gauge parado em posição arbitrária sugeriria leitura. */}
            <Gauge value={rr.nrr == null ? 0 : Math.max(0, Math.min(100, rr.nrr - 40))} label={fmtPctAbs(rr.nrr)} sub="NRR"
              color={rr.nrr == null ? "var(--color-ink-4)" : rr.nrr >= 100 ? "var(--color-up)" : "var(--color-warn)"} size={148} />
          </div>
          <div className="mt-3 space-y-3">
            <div className="inset-well px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-[11px] text-ink-2">Expansão</span>
              <span className="text-[12px] font-semibold tnum text-moss">+{fmtCompact(rr.expansion)}</span>
            </div>
            <div className="inset-well px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-[11px] text-ink-2">Contração</span>
              <span className="text-[12px] font-semibold tnum text-down">−{fmtCompact(rr.contraction)}</span>
            </div>
            <div className="inset-well px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-[11px] text-ink-2">Perda</span>
              <span className="text-[12px] font-semibold tnum text-down">−{fmtCompact(rr.lost)}</span>
            </div>
          </div>
        </Surface>
      </div>

      {/* waterfall NRR */}
      <Surface
          data-help="Ponte da receita|Como a base saiu do período anterior e chegou ao atual: quanto veio de expansão, quanto se perdeu em redução e quanto sumiu em churn. Mostra a origem do crescimento, não só o total." delay={200} className="p-6 mb-4">
        <PanelHeader eyebrow="Da base anterior à base atual" title="Ponte de retenção de receita" right={<Dots />} />
        <Waterfall
          items={[
            { label: "Base anterior", value: rr.eligibleRevenue, type: "base" },
            { label: "Expansão", value: rr.expansion, type: "up" },
            { label: "Contração", value: -rr.contraction, type: "down" },
            { label: "Churn", value: -rr.lost, type: "down" },
            { label: "Base atual", value: rr.eligibleRevenue + rr.expansion - rr.contraction - rr.lost, type: "total" },
          ]}
          height={236}
        />
      </Surface>

      {/* pipeline table */}
      <Surface
          data-help="Agenda de renovação|Os contratos a vencer na janela, com valor, probabilidade e responsável. É a partir daqui que se monta a semana comercial." delay={240} className="p-6 mb-4">
        <PanelHeader
          eyebrow={`${pipeline.length} contratos vencendo em até ${bucket} dias · ordenados por vencimento`}
          title="Pipeline de renovação"
          right={
            <div className="flex items-center gap-1.5 p-1 chip">
              {[30, 60, 90, 120, 180].map((b) => (
                <button key={b} onClick={() => setBucket(b)} data-active={bucket === b}
                  className="tab-pill px-3 py-1.5 text-[10.5px] font-medium text-ink-2 data-[active=true]:text-[#0C1A08]">
                  {b}d
                </button>
              ))}
            </div>
          }
        />
        <DataTable cols={cols} rows={pipeline} rowKey={(c) => c.id} maxHeight={460} />
      </Surface>

      {/* churn */}
      <SectionTitle
        kicker="Evasão de clientes e de receita"
        title="Análise de churn"
        sub="Churn de receita importa mais que churn de logos: poucos contratos grandes distorcem a leitura por quantidade."
      />
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface
          data-help="Receita perdida por mês|O churn ao longo do tempo. Um pico isolado é acidente; uma inclinação constante é problema estrutural de entrega ou de preço." delay={60} className="xl:col-span-6 p-6">
          <PanelHeader
            eyebrow={`Receita perdida por mês · ${churnLabels.length} meses · janela ${win.label.toLowerCase()}`}
            title="Evolução do churn"
            right={<Legend items={[{ label: "Receita perdida", color: "var(--color-down)" }]} />}
          />
          <AreaTrend
            labels={churnLabels}
            series={[{ label: "Receita perdida", data: churnTrend, color: "var(--color-down)" }]}
            marker={winMarker}
            height={228}
          />
          {/* rate12m é anualizada de propósito — sem isso uma janela de um mês
              devolveria um churn dez vezes menor que o de um ano e pareceria
              melhora. Já revenue12m é a perda bruta da janela, sem anualizar:
              ao lado de um rótulo "12m" o CEO leria um trimestre como se fosse
              o ano inteiro, então o rótulo diz de que período ela vem. */}
          <div className="mt-4 pt-4 border-t border-line grid grid-cols-3 gap-4">
            <Stat label="Churn 12m" value={fmtPctAbs(ch.rate12m)} color="var(--color-down)" />
            <Stat label={`Receita perdida · ${win.label.toLowerCase()}`} value={fmtCompact(ch.revenue12m)} />
            <Stat label="Ticket médio perdido" value={fmtCompact(ch.revenue12m / Math.max(1, ch.byReason.reduce((s, r) => s + r.count, 0)))} />
          </div>
        </Surface>

        <Surface
          data-help="Motivo da perda|Por que cada cliente saiu, na palavra dele. Preço e corte de budget pedem respostas opostas — uma é margem, a outra é timing." delay={100} className="xl:col-span-3 p-6">
          <PanelHeader eyebrow="Categorização qualitativa" title="Motivos de churn" dense />
          <HBars items={ch.byReason.map((r) => ({ label: r.label, value: r.value, color: "var(--color-down)", hint: `${r.count} eventos` }))} />
        </Surface>

        <Surface
          data-help="Perfil que sai|Que tipo de cliente está saindo. Perder muitas contas pequenas custa menos que perder poucas grandes, e exige decisão diferente." delay={140} className="xl:col-span-3 p-6">
          <PanelHeader eyebrow="Perfil afetado" title="Segmento e porte" dense />
          {/* o centro soma as fatias, que são da janela — "12m" fixo ali
              contradizia o próprio donut. Usamos a contagem de meses, e não
              win.label, porque o texto vive dentro de 158px de furo. */}
          <div className="flex justify-center mb-4">
            <Donut
              items={ch.bySegment.map((s, i) => ({ label: s.label, value: s.value, color: ["var(--color-down)", "var(--color-warn)", "var(--color-lime)", "var(--color-instituto)", "var(--color-up)"][i % 5] }))}
              size={158}
              center={{ top: fmtCompact(ch.revenue12m), bottom: `perdido ${win.months}m` }}
            />
          </div>
          <HBars items={ch.byPorte.map((p, i) => ({ label: p.label, value: p.value, color: ["var(--color-lime)", "var(--color-up)", "var(--color-instituto)"][i % 3] }))} showPct />
        </Surface>
      </div>

      {/* responsaveis + radar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface
          data-help="Funil de renovação|Da carteira elegível até o resultado final: renovada, expandida, reduzida ou perdida. A taxa entre cada etapa mostra onde o processo trava." delay={180} className="xl:col-span-8 p-6">
          <PanelHeader eyebrow="Carteira elegível, renovada, expansão e perda" title="Desempenho por responsável comercial" right={<Dots />} />
          <div className="space-y-2.5">
            {rr.byOwner.map((o, i) => (
              <div key={o.owner} className="inset-well px-4 py-3">
                <div className="flex items-center justify-between gap-4 mb-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-full grid place-items-center text-[10px] font-bold shrink-0"
                      style={{ background: "linear-gradient(150deg,#E8FFA8,#7FA524)", color: "#0C1A08" }}>
                      {o.owner.split(" ").map((p) => p[0]).join("")}
                    </span>
                    <span className="text-[12px] text-ink truncate">{o.owner}</span>
                  </div>
                  <div className="flex items-center gap-6 shrink-0 text-right">
                    <div><div className="text-[9px] uppercase tracking-[0.12em] text-ink-4">Elegível</div><div className="text-[11.5px] tnum text-ink-2">{fmtCompact(o.eligible)}</div></div>
                    <div><div className="text-[9px] uppercase tracking-[0.12em] text-ink-4">Renovado</div><div className="text-[11.5px] tnum text-moss">{fmtCompact(o.renewed)}</div></div>
                    <div><div className="text-[9px] uppercase tracking-[0.12em] text-ink-4">Expansão</div><div className="text-[11.5px] tnum text-lime">{fmtCompact(o.expansion)}</div></div>
                    <div><div className="text-[9px] uppercase tracking-[0.12em] text-ink-4">Perda</div><div className="text-[11.5px] tnum text-down">{fmtCompact(o.lost)}</div></div>
                    <div className="w-[46px]"><div className="text-[9px] uppercase tracking-[0.12em] text-ink-4">Taxa</div><div className="text-[12px] font-semibold tnum" style={{ color: o.rate >= 70 ? "var(--color-up)" : o.rate >= 50 ? "var(--color-warn)" : "var(--color-down)" }}>{fmtPctAbs(o.rate)}</div></div>
                  </div>
                </div>
                <Meter value={o.rate} color={o.rate >= 70 ? "var(--color-up)" : o.rate >= 50 ? "var(--color-warn)" : "var(--color-down)"} height={4} delay={i * 70} />
              </div>
            ))}
          </div>
        </Surface>

        <Surface
          data-help="Saúde da retenção|Um índice único combinando NRR, taxa de renovação, churn e antecedência da negociação. Serve para comparar períodos sem abrir quatro gráficos." delay={220} className="xl:col-span-4 p-6">
          <PanelHeader eyebrow="Índice de saúde da retenção" title="Diagnóstico" dense />
          <div className="flex justify-center py-2">
            <RadarChart
              axes={["Renovação", "NRR", "Antecedência", "Ciclo", "Satisfação", "Uso"]}
              series={[{
                label: "Atual",
                values: [
                  /* Sem safra vencida, os dois eixos de renovação colapsam para
                     zero: o radar é um índice composto e não tem como exibir
                     "não medido" num vértice — zero ao menos não inventa saúde. */
                  Math.min(100, rr.rateRevenue ?? 0),
                  Math.min(100, (rr.nrr ?? 20) - 20),
                  Math.min(100, (rr.avgLeadDays / 120) * 100),
                  Math.min(100, 100 - (rr.avgCycleDays / 120) * 100),
                  Math.min(100, 100 - ch.rate12m * 4),
                  Math.min(100, kpi.recurringShare),
                ],
                color: "var(--color-lime)",
              }]}
              size={244}
            />
          </div>
          <p className="mt-3 text-[11px] text-ink-3 leading-relaxed">
            Antecedência baixa e ciclo longo são os dois sinais que mais antecipam perda de contrato — atacar os dois
            eleva a taxa de renovação sem depender de desconto.
          </p>
        </Surface>
      </div>

      <SectionTitle kicker="Camada analítica" title="Recomendações de retenção" />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {insights.slice(0, 6).map((i, idx) => <InsightCard key={i.id} insight={i} delay={idx * 60} />)}
      </div>
    </PageFrame>
  );
}
