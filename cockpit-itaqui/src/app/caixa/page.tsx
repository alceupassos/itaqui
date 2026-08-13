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
import { CashCounter } from "@/components/hubs/CashCounter";
import { CashFlow13 } from "@/components/charts/CashFlow13";
import { cashCoverage, cashFlow13 } from "@/lib/cash";
import { arStats, headline, monthlyRevenue, scopeColor, sumRange } from "@/lib/analytics";
import { generateAlerts, generateInsights } from "@/lib/oracle";
import { collectionPriority, creditRisk } from "@/lib/scoring";
import { PRODUCT_MAP, UNIT_MAP } from "@/lib/data";
import { fmtCompact, fmtPctAbs } from "@/lib/format";
import { IconWallet, IconClock, IconAlert, IconShield, IconTarget } from "@/components/shell/Icons";
import type { ArTitle } from "@/lib/types";
import { alpha } from "@/lib/theme";

const AGING_TONE = ["var(--color-up)", "var(--color-warn)", "var(--color-warn)", "var(--color-down)", "var(--color-down)", "#B04B3A"];
const PRIO_TONE: Record<string, string> = { P1: "var(--color-down)", P2: "var(--color-warn)", P3: "var(--color-lime)", P4: "var(--color-ink-3)" };

export default function CaixaHub() {
  const { scope, dataset: d, win } = useScope();
  const m = d.currentMonth;
  const color = scopeColor(scope);
  const [prio, setPrio] = useState<string>("todos");

  const kpi = useMemo(() => headline(d, scope, win), [d, scope, win]);
  const ar = useMemo(() => arStats(d, scope, win), [d, scope, win]);
  const alerts = useMemo(() => generateAlerts(d, scope).filter((a) => a.kind === "inadimplencia"), [d, scope]);
  const insights = useMemo(() => generateInsights(d, scope).filter((i) => i.domain === "Caixa"), [d, scope]);
  const clientMap = useMemo(() => new Map(d.clients.map((c) => [c.id, c])), [d]);
  const rev = useMemo(() => monthlyRevenue(d, scope), [d, scope]);
  const cov = useMemo(() => cashCoverage(d, scope), [d, scope]);
  const flow = useMemo(() => cashFlow13(d, scope), [d, scope]);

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

  /* Títulos em aberto do escopo — a mesma população do valor exibido ao lado.
     O card usava `d.ar.length`, a carteira inteira do dataset: em /caixa/distrito
     ele qualificava o saldo de uma unidade com a contagem do grupo, incluindo
     títulos já quitados. Denunciava-se sozinho ao trocar de unidade, porque o
     número ao lado não mudava. */
  const titulosAbertos = useMemo(
    () => d.ar.filter((t) => (scope === "grupo" || t.unit === scope) && t.amount - t.received > 0).length,
    [d, scope],
  );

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
        style={{ background: `${alpha(PRIO_TONE[x.p.band], 12)}`, color: PRIO_TONE[x.p.band], border: `1px solid ${alpha(PRIO_TONE[x.p.band], 23)}` }}>
        {x.p.band}
      </span>
    ) },
    { key: "cli", head: "Cliente / título", render: (x) => (
      <div className="min-w-0">
        <div className="text-[12px] text-ink truncate group-hover:text-lime transition-colors">{x.cl.name}</div>
        <div className="text-[10px] text-ink-4 truncate">{x.t.id} · {PRODUCT_MAP[x.t.productId].name} · {UNIT_MAP[x.t.unit].short}</div>
      </div>
    ) },
    { key: "val", head: "Em aberto", align: "right", render: (x) => (
      <span className="tnum font-semibold text-ink">{fmtCompact(x.t.amount - x.t.received)}</span>
    ) },
    { key: "atraso", head: "Atraso", align: "right", render: (x) => (
      <span className="tnum" style={{ color: x.t.daysLate > 90 ? "var(--color-down)" : x.t.daysLate > 0 ? "var(--color-warn)" : "var(--color-up)" }}>
        {x.t.daysLate > 0 ? `${x.t.daysLate} d` : "a vencer"}
      </span>
    ) },
    { key: "st", head: "Status", render: (x) => <span className="text-[11px] text-ink-2">{x.t.status}</span> },
    { key: "mot", head: "Motivo", render: (x) => (
      <div className="min-w-0">
        <div className="text-[11px] text-ink-2 truncate">{x.t.reason ?? "—"}</div>
        {x.t.daysLate > 0 && (
          <div className="text-[9.5px]" style={{ color: x.t.operational ? "var(--color-instituto)" : "var(--color-down)" }}>
            {x.t.operational ? "operacional" : "financeiro"}
          </div>
        )}
      </div>
    ) },
    { key: "risk", head: "Risco", align: "right", render: (x) => (
      <div className="flex items-center justify-end gap-2">
        <div className="w-[44px]"><Meter value={x.risk.score} color={x.risk.score >= 70 ? "var(--color-down)" : x.risk.score >= 45 ? "var(--color-warn)" : "var(--color-up)"} height={4} /></div>
        <span className="text-[10px] font-semibold uppercase tracking-[0.08em] w-[54px] text-right"
          style={{ color: x.risk.score >= 70 ? "var(--color-down)" : x.risk.score >= 45 ? "var(--color-warn)" : "var(--color-up)" }}>
          {x.risk.band}
        </span>
      </div>
    ) },
    { key: "own", head: "Responsável", render: (x) => <span className="text-[11px] text-ink-3">{x.t.owner}</span> },
    { key: "act", head: "Próxima ação", render: (x) => (
      <div className="min-w-0">
        <div className="text-[11px] text-ink-2 truncate">{x.t.nextAction}</div>
        {x.t.promise != null && <div className="text-[9.5px] text-lime">promessa: {d.months[Math.min(x.t.promise, d.months.length - 1)]}</div>}
      </div>
    ) },
  ];

  /* A série de faturado vs. recebido guarda no mínimo doze pontos de histórico:
     com o filtro em "Mês" um único ponto não desenha curva nenhuma e a leitura
     de descolamento entre as duas linhas — o motivo do gráfico existir — some.
     Quem acompanha o filtro são os agregados abaixo do gráfico. */
  const histFrom = Math.max(0, win.to - Math.max(12, win.months) + 1);
  const flowLabels = d.months.slice(histFrom, m + 6 > d.months.length - 1 ? d.months.length : m + 6);
  const expected = ar.expected.slice(histFrom, histFrom + flowLabels.length);
  const received = ar.received.slice(histFrom, histFrom + flowLabels.length);

  const futureLabels = d.months.slice(m + 1, Math.min(d.months.length, m + 7));
  const futureValues = ar.expected.slice(m + 1, Math.min(ar.expected.length, m + 7));

  return (
    <PageFrame
      title="Caixa & Inadimplência"
      subtitle="Contas a receber por status e aging, DSO, previsão de recebimentos, priorização de cobrança, motivos operacionais vs. financeiros, provisão e impacto no caixa."
    >
      {/* ---------------- cobertura do mês ---------------- */}
      <div className="mb-4 animate-rise">
        <CashCounter cov={cov} />
      </div>

      {/* ---------------- projeção semanal de 13 semanas ---------------- */}
      <Surface
          data-help="Fluxo de 13 semanas|Padrão de tesouraria. Entradas e saídas por semana, com o saldo acumulado em três cenários de recebimento — 100%, 80% e 60%. As semanas de aperto ficam marcadas, e a linha do zero é o limite." delay={60} className="p-6 mb-4">
        <PanelHeader
          eyebrow="Padrão de tesouraria · entradas ponderadas por probabilidade de recebimento"
          title="Fluxo de caixa projetado — 13 semanas"
          right={
            <div className="flex items-center gap-4">
              <Legend
                items={[
                  { label: "Cenário 100%", color: "var(--color-up)" },
                  { label: "Cenário 80%", color: "var(--color-lime)" },
                  { label: "Cenário 60%", color: "var(--color-down)" },
                ]}
              />
              <Dots />
            </div>
          }
        />
        <CashFlow13 flow={flow} height={306} />

        <div className="mt-5 pt-5 border-t border-line grid grid-cols-2 md:grid-cols-4 xl:grid-cols-5 gap-4">
          <Stat label="Saldo de abertura" value={fmtCompact(flow.openingCash)} hint="premissa a validar com o banco" />
          <Stat label="Entradas em 13 semanas" value={fmtCompact(flow.totalIn)} hint="ponderadas por probabilidade" color="var(--color-up)" />
          <Stat label="Saídas em 13 semanas" value={fmtCompact(flow.totalOut)} hint="folha, impostos, fornecedores" color="var(--color-down)" />
          <Stat
            label="Menor saldo do período"
            value={fmtCompact(flow.min)}
            hint={flow.minWeek ? `semana ${flow.minWeek.index} · ${flow.minWeek.driver ?? "saídas do período"}` : "—"}
            color={flow.min < 0 ? "var(--color-down)" : flow.min < flow.totalOut / 13 ? "var(--color-warn)" : "var(--color-lime)"}
          />
          <Stat
            label="Primeira semana no vermelho"
            value={flow.firstNegative.c80 ? `S${flow.firstNegative.c80}` : "nenhuma"}
            hint={
              flow.firstNegative.c60
                ? `a 60% de recebimento, já em S${flow.firstNegative.c60}`
                : "estável nos três cenários"
            }
            color={flow.firstNegative.c80 ? "var(--color-down)" : "var(--color-up)"}
          />
        </div>

        {flow.shortfall80 > 0 && (
          <div
            className="mt-4 inset-well px-4 py-3.5 flex flex-wrap items-center gap-x-4 gap-y-2"
            style={{ borderColor: "var(--color-down)3A" }}
          >
            <span className="flex items-center gap-2.5">
              <Dot color="var(--color-down)" pulse />
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em]" style={{ color: "var(--color-down)" }}>
                Necessidade de capital de giro
              </span>
            </span>
            <span className="text-[12px] text-ink-2 leading-relaxed">
              No cenário de 80% de recebimento falta{" "}
              <strong className="tnum" style={{ color: "var(--color-down)" }}>{fmtCompact(flow.shortfall80)}</strong>{" "}
              para atravessar as 13 semanas sem furo. A carteira vencida em aberto é{" "}
              <strong className="tnum text-ink">{fmtCompact(ar.overdue)}</strong> — recuperar{" "}
              {Math.min(100, Math.round((flow.shortfall80 / Math.max(1, ar.overdue)) * 100))}% dela resolve sem crédito externo.
            </span>
          </div>
        )}
      </Surface>

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-4">
        <KpiCard label="Contas a receber" value={fmtCompact(ar.open)} deltaLabel={`${titulosAbertos} títulos em aberto`} color={color} icon={<IconWallet />} />
        <KpiCard label="Vencido" value={fmtCompact(ar.overdue)} deltaLabel={fmtPctAbs(ar.overdueRate) + " da carteira"} color="var(--color-down)" delay={50} icon={<IconAlert />} />
        <KpiCard label="DSO" value={`${Math.round(ar.dso)} d`} deltaLabel={`atraso médio ${Math.round(ar.avgDelay)} d`} color="var(--color-warn)" delay={100} icon={<IconClock />} />
        <KpiCard label="Provisão para perdas" value={fmtCompact(ar.provision)} deltaLabel={`recuperação ${fmtPctAbs(ar.recoveryRate)}`} color="#7FA524" delay={150} icon={<IconShield />} />
        <KpiCard label="Causa operacional" value={fmtPctAbs(ar.operationalShare)} deltaLabel="resolve com processo" color="var(--color-instituto)" delay={200} icon={<IconTarget />} />
        <KpiCard label="Promessas de pagamento" value={fmtCompact(ar.promises)} deltaLabel={`contestado ${fmtCompact(ar.contested)}`} color="var(--color-up)" delay={250} />
      </div>

      {/* aging + status */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface
          data-help="Aging da carteira|A carteira vencida separada por faixa de atraso. É saldo de momento, não muda com o filtro de período. Quanto mais à direita o volume se concentra, menor a chance de recuperação." delay={80} className="xl:col-span-5 p-6">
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

        <Surface
          data-help="Situação dos títulos|Todo o contas a receber separado por estado: a vencer, vencido por faixa e já recebido. É o retrato de onde o dinheiro está parado hoje." delay={120} className="xl:col-span-4 p-6">
          <PanelHeader eyebrow="Situação dos títulos" title="Carteira por status" right={<Dots />} />
          <div className="flex justify-center mb-5">
            <Donut
              items={ar.byStatus.map((s, i) => ({
                label: s.label, value: s.value,
                color: ["var(--color-lime)", "var(--color-down)", "var(--color-warn)", "var(--color-instituto)", "#7FA524", "var(--color-up)", "var(--color-invest)"][i % 7],
              }))}
              size={182}
              center={{ top: fmtCompact(ar.open), bottom: "em aberto" }}
            />
          </div>
          <div className="space-y-2">
            {ar.byStatus.map((s, i) => (
              <div key={s.label} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-[11px] text-ink-2 truncate">
                  <Dot color={["var(--color-lime)", "var(--color-down)", "var(--color-warn)", "var(--color-instituto)", "#7FA524", "var(--color-up)", "var(--color-invest)"][i % 7]} />
                  {s.label} <span className="text-ink-4">({s.count})</span>
                </span>
                <span className="text-[11.5px] font-semibold tnum text-ink shrink-0">{fmtCompact(s.value)}</span>
              </div>
            ))}
          </div>
        </Surface>

        <Surface
          data-help="Causa raiz do atraso|O motivo declarado de cada título vencido. Separar divergência de nota fiscal de dificuldade financeira muda quem resolve: uma é operação interna, a outra é negociação." delay={160} className="xl:col-span-3 p-6">
          <PanelHeader eyebrow="Causa raiz do atraso" title="Motivos" dense />
          <HBars items={ar.byReason.slice(0, 6).map((r) => ({ label: r.label, value: r.value, color: "var(--color-down)", hint: `${r.count} títulos` }))} />
          <div className="mt-5 pt-4 border-t border-line flex justify-center">
            <Gauge value={ar.operationalShare} label={fmtPctAbs(ar.operationalShare)} sub="Operacional" color="var(--color-instituto)" size={128} />
          </div>
          <p className="mt-3 text-[10.5px] text-ink-3 leading-relaxed text-center">
            Atrasos operacionais (NF, PO, aceite) se resolvem com processo, não com cobrança.
          </p>
        </Surface>
      </div>

      {/* fluxo + previsao */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface
          data-help="Faturado contra recebido|A distância entre emitir a nota e ver o dinheiro. Quando as duas linhas se afastam, o resultado continua bonito no papel e o caixa aperta." delay={200} className="xl:col-span-7 p-6">
          <PanelHeader
            eyebrow={`Faturado vs. recebido · totais em ${win.label.toLowerCase()}`}
            title="Fluxo de recebimentos"
            right={<Legend items={[{ label: "Previsto", color }, { label: "Realizado", color: "var(--color-up)" }]} />}
          />
          <AreaTrend
            labels={flowLabels}
            series={[
              { label: "Previsto", data: expected, color },
              { label: "Realizado", data: received, color: "var(--color-up)", fill: false },
            ]}
            height={244}
            marker={m - histFrom}
            showBars={false}
          />
          <div className="mt-4 pt-4 border-t border-line grid grid-cols-2 md:grid-cols-4 gap-4">
            {/* Somar sobre a série desenhada devolvia sempre doze meses, mesmo com o
                filtro em Mês — e o par previsto/realizado é justamente o que o CEO
                confronta com a receita do período. Soma pela janela, não pelo gráfico. */}
            <Stat label={`Previsto · ${win.label.toLowerCase()}`} value={fmtCompact(sumRange(ar.expected, win.from, win.to))} />
            <Stat label={`Realizado · ${win.label.toLowerCase()}`} value={fmtCompact(sumRange(ar.received, win.from, win.to))} color="var(--color-up)" />
            <Stat label="Prazo médio de recebimento" value={`${Math.round(ar.dso)} d`} />
            <Stat label="Eficiência de cobrança" value={fmtPctAbs(ar.recoveryRate)} color={ar.recoveryRate > 75 ? "var(--color-up)" : "var(--color-warn)"} />
          </div>
        </Surface>

        <Surface
          data-help="Parcelas a vencer|O que já está contratado e ainda vai entrar, por mês. É a base da previsibilidade: receita contratada é a única entrada que não depende de vender de novo." delay={240} className="xl:col-span-5 p-6">
          <PanelHeader eyebrow="Parcelas contratadas com vencimento futuro" title="Recebimentos previstos" right={<Dots />} />
          <Bars3D labels={futureLabels} values={futureValues} color="var(--color-up)" height={228} />
          <div className="mt-4 pt-4 border-t border-line grid grid-cols-2 gap-4">
            <Stat label="Próximos 6 meses" value={fmtCompact(futureValues.reduce((s, v) => s + v, 0))} color="var(--color-up)" />
            <Stat label="Impacto do atraso no caixa" value={fmtCompact(ar.overdue * 0.62)} hint="estimativa de não entrada" color="var(--color-down)" />
          </div>
        </Surface>
      </div>

      {/* posicao contratual */}
      <Surface
          data-help="Do contrato ao caixa|O ciclo completo em dias — assinatura, faturamento, vencimento e recebimento. Cada etapa lenta é capital de giro parado." delay={300} className="p-6 mb-4">
        <PanelHeader
          eyebrow="Do contrato assinado ao dinheiro em caixa"
          title="Posição contratual e antecipações"
          right={<Dots />}
        />
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          {[
            { l: "Contratado", v: contratual.contratado, h: "valor total dos contratos", c: color },
            { l: "Faturado", v: contratual.faturado, h: "já emitido em nota", c: "var(--color-up)" },
            { l: "Assinado não faturado", v: contratual.naoFaturado, h: "aguarda PO, aceite ou entrega", c: "var(--color-warn)" },
            { l: "Parcelas futuras", v: contratual.parcelasFuturas, h: "vencimento em períodos futuros", c: "var(--color-instituto)" },
            { l: "Faturado não recebido", v: contratual.faturadoNaoRecebido, h: "reconhecido e em aberto", c: "var(--color-lime)" },
            { l: "Recebimentos antecipados", v: contratual.antecipados, h: "recebido antes da entrega", c: "var(--color-invest)" },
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
        <Surface
          data-help="Comparativo entre unidades|Cobrança e inadimplência lado a lado nas quatro empresas. Diferença grande entre unidades quase sempre é processo, não cliente." delay={280} className="p-6 mb-4">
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
                  <Meter value={u.rate} color={u.rate > 18 ? "var(--color-down)" : u.rate > 10 ? "var(--color-warn)" : "var(--color-up)"} height={5} delay={i * 90} />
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
        <Surface
          data-help="Fila de cobrança|Quem ligar primeiro, ordenado por valor em jogo cruzado com chance de recuperação. Título muito antigo desce na fila mesmo sendo grande: recuperação cai com o tempo." delay={320} className="xl:col-span-8 p-6">
          <PanelHeader
            eyebrow={`${titles.length} títulos · priorizados por valor, atraso, risco e relevância do cliente`}
            title="Fila de cobrança"
            right={
              <div className="flex items-center gap-1.5 p-1 chip">
                {["todos", "P1", "P2", "P3", "P4"].map((p) => (
                  <button key={p} onClick={() => setPrio(p)} data-active={prio === p}
                    className="tab-pill px-3 py-1.5 text-[10.5px] font-medium text-ink-2 data-[active=true]:text-[#0C1A08]">
                    {p === "todos" ? "Todos" : p}
                  </button>
                ))}
              </div>
            }
          />
          <DataTable cols={cols} rows={titles.slice(0, 60)} rowKey={(x) => x.t.id} maxHeight={470} />
        </Surface>

        <div className="xl:col-span-4 space-y-4">
          <Surface
          data-help="Maior exposição vencida|As contas com mais dinheiro parado. Antes de aprovar proposta nova para esses nomes, vale olhar o que já está em aberto." delay={340} className="p-5">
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
                  <Meter value={t.risk} color={t.risk >= 70 ? "var(--color-down)" : "var(--color-warn)"} height={3} delay={i * 60} />
                  <div className="flex justify-between mt-1.5 text-[9.5px] uppercase tracking-[0.1em] text-ink-4">
                    <span>{t.titles} títulos</span>
                    <span className="tnum">pior atraso {t.worstDelay}d</span>
                  </div>
                </div>
              ))}
            </div>
          </Surface>

          <Surface
          data-help="Regras de crédito|Os limites que disparam bloqueio ou exigem aprovação antes de nova venda. É a trava que impede a carteira vencida de crescer sozinha." delay={380} className="p-5">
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
          <Surface
          data-help="Resumo de cobrança|O consolidado do contas a receber: total em aberto, vencido, prazo médio de recebimento e o que está previsto entrar. É o cabeçalho que situa todos os painéis abaixo." className="p-6 md:col-span-2 xl:col-span-3">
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
