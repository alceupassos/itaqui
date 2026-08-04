"use client";

import { useMemo, useState } from "react";
import { PageFrame, useScope } from "@/components/shell/AppShell";
import { Surface, PanelHeader, Dots } from "@/components/ui/Surface";
import { KpiCard } from "@/components/ui/Kpi";
import { Badge, Dot, Legend, Meter, SectionTitle, Stat } from "@/components/ui/Bits";
import { AreaTrend } from "@/components/charts/AreaTrend";
import { Bars3D } from "@/components/charts/Bars3D";
import { Donut, Gauge, HBars } from "@/components/charts/Misc";
import { DataTable, type Col } from "@/components/hubs/Table";
import { InsightCard, AlertRow } from "@/components/hubs/InsightCard";
import { arStats, headline, monthlyRevenue, scopeColor } from "@/lib/analytics";
import { generateAlerts, generateInsights } from "@/lib/oracle";
import { collectionPriority, creditRisk } from "@/lib/scoring";
import { PRODUCT_MAP, UNIT_MAP } from "@/lib/data";
import { fmtCompact, fmtPctAbs } from "@/lib/format";
import { IconWallet, IconClock, IconAlert, IconShield, IconTarget } from "@/components/shell/Icons";
import type { ArTitle } from "@/lib/types";

const AGING_TONE = ["#8FB43A", "#D9A441", "#D9A441", "#D9765F", "#D9765F", "#B04B3A"];
const PRIO_TONE: Record<string, string> = { P1: "#D9765F", P2: "#D9A441", P3: "#DBBE86", P4: "#7E877C" };

export default function CaixaHub() {
  const { scope, dataset: d } = useScope();
  const m = d.currentMonth;
  const color = scopeColor(scope);
  const [prio, setPrio] = useState<string>("todos");

  const kpi = useMemo(() => headline(d, scope), [d, scope]);
  const ar = useMemo(() => arStats(d, scope), [d, scope]);
  const alerts = useMemo(() => generateAlerts(d, scope).filter((a) => a.kind === "inadimplencia"), [d, scope]);
  const insights = useMemo(() => generateInsights(d, scope).filter((i) => i.domain === "Caixa"), [d, scope]);
  const clientMap = useMemo(() => new Map(d.clients.map((c) => [c.id, c])), [d]);
  const rev = useMemo(() => monthlyRevenue(d, scope), [d, scope]);

  // posicao contratual: o que ja foi vendido mas ainda nao virou nota ou caixa
  const contratual = useMemo(() => {
    const cts = d.contracts.filter((c) => scope === "grupo" || c.unit === scope);
    const titles = d.ar.filter((t) => scope === "grupo" || t.unit === scope);
    const faturadoPorContrato = new Map<string, number>();
    for (const t of titles) faturadoPorContrato.set(t.productId + t.clientId, (faturadoPorContrato.get(t.productId + t.clientId) ?? 0) + t.amount);
    const contratado = cts.reduce((s2, c) => s2 + c.value, 0);
    const faturado = titles.reduce((s2, t) => s2 + t.amount, 0);
    const parcelasFuturas = titles.filter((t) => t.dueMonth > m).reduce((s2, t) => s2 + t.amount, 0);
    const naoFaturado = Math.max(0, contratado - faturado);
    const antecipados = titles.filter((t) => t.received > 0 && t.dueMonth > m).reduce((s2, t) => s2 + t.received, 0);
    const faturadoNaoRecebido = titles.reduce((s2, t) => s2 + (t.amount - t.received), 0);
    return { contratado, faturado, parcelasFuturas, naoFaturado, antecipados, faturadoNaoRecebido };
  }, [d, scope, m]);

  const revByClient = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of d.contracts) map.set(c.clientId, (map.get(c.clientId) ?? 0) + c.value);
    return map;
  }, [d]);

  const titles = useMemo(() => {
    const list = d.ar
      .filter((t) => (scope === "grupo" || t.unit === scope) && t.amount - t.received > 0)
      .map((t) => {
        const cl = clientMap.get(t.clientId)!;
        const risk = creditRisk(cl, d.ar.filter((x) => x.clientId === t.clientId));
        const p = collectionPriority(t, revByClient.get(t.clientId) ?? 0, risk.score);
        return { t, cl, risk, p };
      })
      .sort((a, b) => b.p.score - a.p.score);
    return prio === "todos" ? list : list.filter((x) => x.p.band === prio);
  }, [d, scope, prio, clientMap, revByClient]);

  const cols: Col<(typeof titles)[number]>[] = [
    { key: "prio", head: "Prio", width: "48px", render: (x) => (
      <span className="text-[10px] font-bold px-2 py-1 rounded-md"
        style={{ background: `${PRIO_TONE[x.p.band]}1F`, color: PRIO_TONE[x.p.band], border: `1px solid ${PRIO_TONE[x.p.band]}3A` }}>
        {x.p.band}
      </span>
    ) },
    { key: "cli", head: "Cliente / título", render: (x) => (
      <div className="min-w-0">
        <div className="text-[12px] text-ink truncate group-hover:text-gold transition-colors">{x.cl.name}</div>
        <div className="text-[10px] text-ink-4 truncate">{x.t.id} · {PRODUCT_MAP[x.t.productId].name} · {UNIT_MAP[x.t.unit].short}</div>
      </div>
    ) },
    { key: "val", head: "Em aberto", align: "right", render: (x) => (
      <span className="tnum font-semibold text-ink">{fmtCompact(x.t.amount - x.t.received)}</span>
    ) },
    { key: "atraso", head: "Atraso", align: "right", render: (x) => (
      <span className="tnum" style={{ color: x.t.daysLate > 90 ? "#D9765F" : x.t.daysLate > 0 ? "#D9A441" : "#8FB43A" }}>
        {x.t.daysLate > 0 ? `${x.t.daysLate} d` : "a vencer"}
      </span>
    ) },
    { key: "st", head: "Status", render: (x) => <span className="text-[11px] text-ink-2">{x.t.status}</span> },
    { key: "mot", head: "Motivo", render: (x) => (
      <div className="min-w-0">
        <div className="text-[11px] text-ink-2 truncate">{x.t.reason ?? "—"}</div>
        {x.t.daysLate > 0 && (
          <div className="text-[9.5px]" style={{ color: x.t.operational ? "#7FA9D8" : "#D9765F" }}>
            {x.t.operational ? "operacional" : "financeiro"}
          </div>
        )}
      </div>
    ) },
    { key: "risk", head: "Risco", align: "right", render: (x) => (
      <div className="flex items-center justify-end gap-2">
        <div className="w-[44px]"><Meter value={x.risk.score} color={x.risk.score >= 70 ? "#D9765F" : x.risk.score >= 45 ? "#D9A441" : "#8FB43A"} height={4} /></div>
        <span className="text-[10px] font-semibold uppercase tracking-[0.08em] w-[54px] text-right"
          style={{ color: x.risk.score >= 70 ? "#D9765F" : x.risk.score >= 45 ? "#D9A441" : "#8FB43A" }}>
          {x.risk.band}
        </span>
      </div>
    ) },
    { key: "own", head: "Responsável", render: (x) => <span className="text-[11px] text-ink-3">{x.t.owner}</span> },
    { key: "act", head: "Próxima ação", render: (x) => (
      <div className="min-w-0">
        <div className="text-[11px] text-ink-2 truncate">{x.t.nextAction}</div>
        {x.t.promise != null && <div className="text-[9.5px] text-gold">promessa: {d.months[Math.min(x.t.promise, d.months.length - 1)]}</div>}
      </div>
    ) },
  ];

  const flowLabels = d.months.slice(m - 11, m + 6 > d.months.length - 1 ? d.months.length : m + 6);
  const expected = ar.expected.slice(m - 11, m - 11 + flowLabels.length);
  const received = ar.received.slice(m - 11, m - 11 + flowLabels.length);

  const futureLabels = d.months.slice(m + 1, Math.min(d.months.length, m + 7));
  const futureValues = ar.expected.slice(m + 1, Math.min(ar.expected.length, m + 7));

  return (
    <PageFrame
      title="Caixa & Inadimplência"
      subtitle="Contas a receber por status e aging, DSO, previsão de recebimentos, priorização de cobrança, motivos operacionais vs. financeiros, provisão e impacto no caixa."
    >
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-4">
        <KpiCard label="Contas a receber" value={fmtCompact(ar.open)} deltaLabel={`${d.ar.length} títulos`} color={color} icon={<IconWallet />} />
        <KpiCard label="Vencido" value={fmtCompact(ar.overdue)} deltaLabel={fmtPctAbs(ar.overdueRate) + " da carteira"} color="#D9765F" delay={50} icon={<IconAlert />} />
        <KpiCard label="DSO" value={`${Math.round(ar.dso)} d`} deltaLabel={`atraso médio ${Math.round(ar.avgDelay)} d`} color="#D9A441" delay={100} icon={<IconClock />} />
        <KpiCard label="Provisão para perdas" value={fmtCompact(ar.provision)} deltaLabel={`recuperação ${fmtPctAbs(ar.recoveryRate)}`} color="#A87F3F" delay={150} icon={<IconShield />} />
        <KpiCard label="Causa operacional" value={fmtPctAbs(ar.operationalShare)} deltaLabel="resolve com processo" color="#7FA9D8" delay={200} icon={<IconTarget />} />
        <KpiCard label="Promessas de pagamento" value={fmtCompact(ar.promises)} deltaLabel={`contestado ${fmtCompact(ar.contested)}`} color="#8FB43A" delay={250} />
      </div>

      {/* aging + status */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface delay={80} className="xl:col-span-5 p-6">
          <PanelHeader eyebrow="Distribuição por faixa de vencimento" title="Aging de recebíveis" right={<Dots />} />
          <div className="space-y-3">
            {ar.aging.map((a, i) => {
              const maxV = Math.max(...ar.aging.map((x) => x.value)) || 1;
              return (
                <div key={a.label} className="inset-well px-4 py-3">
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <span className="flex items-center gap-2.5">
                      <Dot color={AGING_TONE[i]} />
                      <span className="text-[11.5px] text-ink-2">{a.label}</span>
                      <span className="text-[10px] text-ink-4">({a.count})</span>
                    </span>
                    <span className="text-[13px] font-semibold tnum text-ink">{fmtCompact(a.value)}</span>
                  </div>
                  <Meter value={(a.value / maxV) * 100} color={AGING_TONE[i]} height={5} delay={i * 80} />
                </div>
              );
            })}
          </div>
        </Surface>

        <Surface delay={120} className="xl:col-span-4 p-6">
          <PanelHeader eyebrow="Situação dos títulos" title="Carteira por status" right={<Dots />} />
          <div className="flex justify-center mb-5">
            <Donut
              items={ar.byStatus.map((s, i) => ({
                label: s.label, value: s.value,
                color: ["#DBBE86", "#D9765F", "#D9A441", "#7FA9D8", "#A87F3F", "#8FB43A", "#35A98A"][i % 7],
              }))}
              size={182}
              center={{ top: fmtCompact(ar.open), bottom: "em aberto" }}
            />
          </div>
          <div className="space-y-2">
            {ar.byStatus.map((s, i) => (
              <div key={s.label} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-[11px] text-ink-2 truncate">
                  <Dot color={["#DBBE86", "#D9765F", "#D9A441", "#7FA9D8", "#A87F3F", "#8FB43A", "#35A98A"][i % 7]} />
                  {s.label} <span className="text-ink-4">({s.count})</span>
                </span>
                <span className="text-[11.5px] font-semibold tnum text-ink shrink-0">{fmtCompact(s.value)}</span>
              </div>
            ))}
          </div>
        </Surface>

        <Surface delay={160} className="xl:col-span-3 p-6">
          <PanelHeader eyebrow="Causa raiz do atraso" title="Motivos" dense />
          <HBars items={ar.byReason.slice(0, 6).map((r) => ({ label: r.label, value: r.value, color: "#D9765F", hint: `${r.count} títulos` }))} />
          <div className="mt-5 pt-4 border-t border-line flex justify-center">
            <Gauge value={ar.operationalShare} label={fmtPctAbs(ar.operationalShare)} sub="Operacional" color="#7FA9D8" size={128} />
          </div>
          <p className="mt-3 text-[10.5px] text-ink-3 leading-relaxed text-center">
            Atrasos operacionais (NF, PO, aceite) se resolvem com processo, não com cobrança.
          </p>
        </Surface>
      </div>

      {/* fluxo + previsao */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface delay={200} className="xl:col-span-7 p-6">
          <PanelHeader
            eyebrow="Faturado vs. recebido"
            title="Fluxo de recebimentos"
            right={<Legend items={[{ label: "Previsto", color }, { label: "Realizado", color: "#8FB43A" }]} />}
          />
          <AreaTrend
            labels={flowLabels}
            series={[
              { label: "Previsto", data: expected, color },
              { label: "Realizado", data: received, color: "#8FB43A", fill: false },
            ]}
            height={244}
            marker={11}
            showBars={false}
          />
          <div className="mt-4 pt-4 border-t border-line grid grid-cols-2 md:grid-cols-4 gap-4">
            <Stat label="Previsto 12m" value={fmtCompact(expected.slice(0, 12).reduce((s, v) => s + v, 0))} />
            <Stat label="Realizado 12m" value={fmtCompact(received.slice(0, 12).reduce((s, v) => s + v, 0))} color="#8FB43A" />
            <Stat label="Prazo médio de recebimento" value={`${Math.round(ar.dso)} d`} />
            <Stat label="Eficiência de cobrança" value={fmtPctAbs(ar.recoveryRate)} color={ar.recoveryRate > 75 ? "#8FB43A" : "#D9A441"} />
          </div>
        </Surface>

        <Surface delay={240} className="xl:col-span-5 p-6">
          <PanelHeader eyebrow="Parcelas contratadas com vencimento futuro" title="Recebimentos previstos" right={<Dots />} />
          <Bars3D labels={futureLabels} values={futureValues} color="#8FB43A" height={228} />
          <div className="mt-4 pt-4 border-t border-line grid grid-cols-2 gap-4">
            <Stat label="Próximos 6 meses" value={fmtCompact(futureValues.reduce((s, v) => s + v, 0))} color="#8FB43A" />
            <Stat label="Impacto do atraso no caixa" value={fmtCompact(ar.overdue * 0.62)} hint="estimativa de não entrada" color="#D9765F" />
          </div>
        </Surface>
      </div>

      {/* posicao contratual */}
      <Surface delay={300} className="p-6 mb-4">
        <PanelHeader
          eyebrow="Do contrato assinado ao dinheiro em caixa"
          title="Posição contratual e antecipações"
          right={<Dots />}
        />
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          {[
            { l: "Contratado", v: contratual.contratado, h: "valor total dos contratos", c: color },
            { l: "Faturado", v: contratual.faturado, h: "já emitido em nota", c: "#8FB43A" },
            { l: "Assinado não faturado", v: contratual.naoFaturado, h: "aguarda PO, aceite ou entrega", c: "#D9A441" },
            { l: "Parcelas futuras", v: contratual.parcelasFuturas, h: "vencimento em períodos futuros", c: "#7FA9D8" },
            { l: "Faturado não recebido", v: contratual.faturadoNaoRecebido, h: "reconhecido e em aberto", c: "#DBBE86" },
            { l: "Recebimentos antecipados", v: contratual.antecipados, h: "recebido antes da entrega", c: "#35A98A" },
          ].map((x, i) => (
            <div key={x.l} className="inset-well p-4 lift">
              <div className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-ink-3 mb-2 leading-relaxed">{x.l}</div>
              <div className="text-[17px] font-semibold tnum" style={{ color: x.c }}>{fmtCompact(x.v)}</div>
              <div className="mt-2.5"><Meter value={(x.v / (contratual.contratado || 1)) * 100} color={x.c} height={3} delay={i * 70} /></div>
              <div className="text-[10px] text-ink-4 mt-2 leading-relaxed">{x.h}</div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-[11px] text-ink-3 leading-relaxed">
          A diferença entre contratado e faturado é receita já vendida presa em pendência documental — não depende de negociação
          comercial e é o caminho mais curto para antecipar caixa.
        </p>
      </Surface>

      {/* por unidade */}
      {scope === "grupo" && (
        <Surface delay={280} className="p-6 mb-4">
          <PanelHeader eyebrow="Comparativo entre unidades" title="Exposição e inadimplência por unidade" right={<Dots />} />
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {ar.byUnit.map((u, i) => {
              const un = UNIT_MAP[u.unit];
              return (
                <div key={u.unit} className="inset-well p-4">
                  <div className="flex items-center gap-2.5 mb-3">
                    <Dot color={un.color} />
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-2">{un.short}</span>
                  </div>
                  <div className="text-[19px] font-semibold tnum text-ink mb-1">{fmtCompact(u.open)}</div>
                  <div className="text-[10.5px] text-ink-3 mb-3">em aberto</div>
                  <Meter value={u.rate} color={u.rate > 18 ? "#D9765F" : u.rate > 10 ? "#D9A441" : "#8FB43A"} height={5} delay={i * 90} />
                  <div className="flex justify-between mt-2 text-[10px] uppercase tracking-[0.1em] text-ink-4">
                    <span>vencido {fmtCompact(u.overdue)}</span>
                    <span className="tnum">{fmtPctAbs(u.rate)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Surface>
      )}

      {/* fila de cobranca */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface delay={320} className="xl:col-span-8 p-6">
          <PanelHeader
            eyebrow={`${titles.length} títulos · priorizados por valor, atraso, risco e relevância do cliente`}
            title="Fila de cobrança"
            right={
              <div className="flex items-center gap-1.5 p-1 chip">
                {["todos", "P1", "P2", "P3", "P4"].map((p) => (
                  <button key={p} onClick={() => setPrio(p)} data-active={prio === p}
                    className="tab-pill px-3 py-1.5 text-[10.5px] font-medium text-ink-2 data-[active=true]:text-[#1B140A]">
                    {p === "todos" ? "Todos" : p}
                  </button>
                ))}
              </div>
            }
          />
          <DataTable cols={cols} rows={titles.slice(0, 60)} rowKey={(x) => x.t.id} maxHeight={470} />
        </Surface>

        <div className="xl:col-span-4 space-y-4">
          <Surface delay={340} className="p-5">
            <PanelHeader
              eyebrow="Maior exposição vencida"
              title="Clientes de maior risco"
              right={<Badge tone="down" size="xs">{ar.topDebtors.length} contas</Badge>}
              dense
            />
            <div className="space-y-2.5 max-h-[300px] overflow-auto -mx-1 px-1">
              {ar.topDebtors.slice(0, 10).map((t, i) => (
                <div key={t.clientId} className="inset-well px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-3 mb-1.5">
                    <span className="text-[11.5px] text-ink truncate">{t.name}</span>
                    <span className="text-[12px] font-semibold tnum text-down shrink-0">{fmtCompact(t.overdue)}</span>
                  </div>
                  <Meter value={t.risk} color={t.risk >= 70 ? "#D9765F" : "#D9A441"} height={3} delay={i * 60} />
                  <div className="flex justify-between mt-1.5 text-[9.5px] uppercase tracking-[0.1em] text-ink-4">
                    <span>{t.titles} títulos</span>
                    <span className="tnum">pior atraso {t.worstDelay}d</span>
                  </div>
                </div>
              ))}
            </div>
          </Surface>

          <Surface delay={380} className="p-5">
            <PanelHeader eyebrow="Regras de bloqueio e aprovação" title="Alertas de cobrança" dense />
            <div className="max-h-[280px] overflow-auto -mx-1 px-1">
              {alerts.slice(0, 8).map((a) => <AlertRow key={a.id} alert={a} />)}
            </div>
          </Surface>
        </div>
      </div>

      <SectionTitle kicker="Camada analítica" title="Recomendações de cobrança e caixa" />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {insights.map((i, idx) => <InsightCard key={i.id} insight={i} delay={idx * 60} />)}
        {insights.length === 0 && (
          <Surface className="p-6 md:col-span-2 xl:col-span-3">
            <div className="text-[12.5px] text-ink-2">
              A carteira desta unidade está dentro dos parâmetros: inadimplência abaixo do gatilho de alerta e DSO de {Math.round(ar.dso)} dias.
              Mantenha o acompanhamento das promessas de pagamento ({fmtCompact(ar.promises)}) e dos títulos contestados ({fmtCompact(ar.contested)}).
            </div>
          </Surface>
        )}
      </div>
    </PageFrame>
  );
}
