import {
  arStats, churnStats, clientTable, concentration, defaultWin, headline, inScope, marketingStats,
  monthlyBudget, monthlyMargin, monthlyRevenue, productTable, renewalStats, sumRange,
  unitBreakdown, unitEconomics, type Scope, scopeLabel, type Win,
} from "./analytics";
import { PRODUCT_MAP, UNIT_MAP, UNITS } from "./data";
import { holtWinters, linearTrend, scenarioBand } from "./forecast";
import { fmtBRL, fmtCompact, fmtPctAbs } from "./format";
import { collectionPriority, crossSellPotential } from "./scoring";
import type { Dataset, UnitId } from "./types";
import { detectIntent, type Intent } from "./security";

export type Severity = "critico" | "atencao" | "oportunidade" | "positivo";
export type Domain =
  | "Receita" | "Rentabilidade" | "Concentração" | "Churn" | "Renovação"
  | "Cross-sell" | "Orçamento" | "Caixa" | "Marketing" | "Produto";

export interface Insight {
  id: string;
  severity: Severity;
  domain: Domain;
  title: string;
  finding: string;
  evidence: string[];
  action: string;
  owner: string;
  impact: number;
  horizon: string;
  confidence: number;
  scope: Scope;
}

const SEV_RANK: Record<Severity, number> = { critico: 0, atencao: 1, oportunidade: 2, positivo: 3 };

/* ------------------------------------------------------------------ previsao */

export interface RevenueOutlook {
  history: number[];
  forecast: number[];
  lower: number[];
  upper: number[];
  labels: string[];
  confidence: number;
  mape: number;
  closingProjection: number;
  closingBudget: number;
  closingGap: number;
  yearProjection: number;
  yearBudget: number;
  scenarios: { pessimista: number; provavel: number; otimista: number };
  momentum: number;
}

export function revenueOutlook(d: Dataset, scope: Scope, horizon = 6): RevenueOutlook {
  const rev = monthlyRevenue(d, scope);
  const bud = monthlyBudget(d, scope);
  const m = d.currentMonth;
  const hist = rev.slice(0, m + 1);
  const hw = holtWinters(hist, horizon, 12);

  const yearStart = m - (m % 12);
  const ytd = sumRange(rev, yearStart, m);
  const remaining = 11 - (m % 12);
  const yearProjection = ytd + hw.forecast.slice(0, Math.max(0, remaining)).reduce((s, v) => s + v, 0);
  const yearBudget = sumRange(bud, yearStart, yearStart + 11);

  const recent = hist.slice(-6);
  const prior = hist.slice(-12, -6);
  const momentum =
    ((recent.reduce((s, v) => s + v, 0) / 6) / (prior.reduce((s, v) => s + v, 0) / 6) - 1) * 100;

  const vol = hw.rmse / (hw.forecast[0] || 1);

  return {
    history: hist,
    forecast: hw.forecast,
    lower: hw.lower,
    upper: hw.upper,
    labels: buildFutureLabels(d, horizon),
    confidence: hw.confidence,
    mape: hw.mape,
    closingProjection: hw.forecast[0],
    closingBudget: bud[m + 1] ?? bud[m],
    closingGap: ((hw.forecast[0] - (bud[m + 1] ?? bud[m])) / ((bud[m + 1] ?? bud[m]) || 1)) * 100,
    yearProjection,
    yearBudget,
    scenarios: scenarioBand(yearProjection, Math.min(0.22, Math.max(0.05, vol))),
    momentum,
  };
}

const MONTH_LABELS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function buildFutureLabels(d: Dataset, horizon: number) {
  const last = d.months[d.currentMonth];
  const [mm, yy] = last.split("/");
  let mi = MONTH_LABELS.indexOf(mm);
  let yr = Number(yy);
  const out: string[] = [];
  for (let i = 0; i < horizon; i++) {
    mi++;
    if (mi > 11) { mi = 0; yr++; }
    out.push(`${MONTH_LABELS[mi]}/${String(yr).padStart(2, "0")}`);
  }
  return out;
}

/* ------------------------------------------------------------------ insights */

export function generateInsights(d: Dataset, scope: Scope): Insight[] {
  const out: Insight[] = [];
  const m = d.currentMonth;
  const kpi = headline(d, scope);
  const con = concentration(d, scope);
  const ch = churnStats(d, scope);
  const rr = renewalStats(d, scope);
  const ar = arStats(d, scope);
  const prods = productTable(d, scope);
  const clients = clientTable(d, scope);
  const mk = marketingStats(d, scope);
  const ue = unitEconomics(d, scope);
  const out_look = revenueOutlook(d, scope);
  const label = scopeLabel(scope);
  let n = 0;
  const id = () => `INS-${scope}-${++n}`;

  /* --- concentracao --- */
  if (con.top10Share > 45) {
    out.push({
      id: id(), severity: con.top10Share > 60 ? "critico" : "atencao", domain: "Concentração",
      title: `${fmtPctAbs(con.top10Share)} da receita em 10 clientes`,
      finding: `${label} concentra ${fmtPctAbs(con.top10Share)} do faturamento nos 10 maiores clientes; ${con.clientsFor80} contas respondem por 80% da receita (HHI ${Math.round(con.hhi)}).`,
      evidence: [
        `Top 5 = ${fmtPctAbs(con.top5Share)} | Top 20 = ${fmtPctAbs(con.top20Share)}`,
        `${con.clientsFor80} clientes para atingir a curva de 80%`,
        `${con.trienioClients} clientes de triênio sustentam ${fmtCompact(con.trienioRevenue)}`,
      ],
      action: "Definir teto de exposição por conta e acelerar pipeline de contas médias para diluir a curva de Pareto em 2 trimestres.",
      owner: "Diretoria Comercial",
      impact: kpi.revenueYtd * (con.top10Share > 60 ? 0.18 : 0.11),
      horizon: "2 trimestres", confidence: 92, scope,
    });
  }

  /* --- receita vs orcamento --- */
  if (Math.abs(kpi.budgetYtdGapPct) > 3) {
    const under = kpi.budgetYtdGapPct < 0;
    out.push({
      id: id(), severity: under ? (kpi.budgetYtdGapPct < -8 ? "critico" : "atencao") : "positivo",
      domain: "Orçamento",
      title: `${under ? "Desvio negativo" : "Superação"} de ${fmtPctAbs(Math.abs(kpi.budgetYtdGapPct))} vs. orçado YTD`,
      finding: `Realizado YTD de ${fmtCompact(kpi.revenueYtd)} contra orçamento de ${fmtCompact(kpi.revenueYtd / (1 + kpi.budgetYtdGapPct / 100))}. A reprojeção de fechamento do ano indica ${fmtCompact(out_look.yearProjection)}.`,
      evidence: [
        `Projeção de fechamento: ${fmtCompact(out_look.yearProjection)} vs orçado ${fmtCompact(out_look.yearBudget)}`,
        `Cenários: pessimista ${fmtCompact(out_look.scenarios.pessimista)} | provável ${fmtCompact(out_look.scenarios.provavel)} | otimista ${fmtCompact(out_look.scenarios.otimista)}`,
        `Momentum dos últimos 6 meses: ${fmtPctAbs(out_look.momentum)}`,
      ],
      action: under
        ? "Reprojetar o forecast do trimestre, priorizar contratos com maior probabilidade de fechamento e revisar metas por responsável comercial."
        : "Travar o excedente em expansão de contratos recorrentes antes do fim do ciclo orçamentário.",
      owner: "CFO / Controladoria",
      impact: Math.abs(out_look.yearProjection - out_look.yearBudget),
      horizon: "Fechamento do ano", confidence: Math.round(out_look.confidence), scope,
    });
  }

  /* --- receita em risco de renovacao --- */
  if (rr.atRisk > 0) {
    out.push({
      id: id(), severity: rr.atRisk > kpi.revenueYtd * 0.1 ? "critico" : "atencao", domain: "Renovação",
      title: `${fmtCompact(rr.atRisk)} de receita em risco nos próximos 180 dias`,
      finding: `${rr.pipeline.filter((c) => c.stage === "Não iniciado").length} contratos elegíveis ainda não têm negociação iniciada. Forecast ponderado de renovação: ${fmtCompact(rr.forecast)} sobre ${fmtCompact(rr.eligibleRevenue)} elegíveis.`,
      evidence: rr.buckets.map((b) => `${b.label}: ${b.count} contratos | ${fmtCompact(b.value)}`),
      action: "Disparar plano de defesa das contas com probabilidade abaixo de 50% e antecedência menor que 60 dias; atribuir próxima ação e prazo a cada contrato.",
      owner: "Diretoria Comercial",
      impact: rr.atRisk,
      horizon: "180 dias", confidence: 88, scope,
    });
  }

  /* --- NRR ---
     Sem safra vencida na janela não há NRR, e um achado sobre um número que não
     existe é pior que achado nenhum: ele entra na lista priorizada por impacto
     e disputa a atenção do CEO com diagnósticos reais. */
  if (rr.nrr != null) out.push({
    id: id(), severity: rr.nrr >= 100 ? "positivo" : rr.nrr >= 92 ? "atencao" : "critico",
    domain: "Renovação",
    title: `Net Revenue Retention em ${fmtPctAbs(rr.nrr)}`,
    finding: `Expansão de ${fmtCompact(rr.expansion)} contra contração de ${fmtCompact(rr.contraction)} e perda de ${fmtCompact(rr.lost)} na janela de renovação.`,
    evidence: [
      `Taxa de renovação por receita: ${fmtPctAbs(rr.rateRevenue)}`,
      `Taxa de renovação por contrato: ${fmtPctAbs(rr.rateContracts)}`,
      `Ciclo médio de renovação: ${Math.round(rr.avgCycleDays)} dias | antecedência média ${Math.round(rr.avgLeadDays)} dias`,
    ],
    action: rr.nrr >= 100
      ? "Documentar o playbook das contas em expansão e replicar para o restante da carteira."
      : "Atacar a contração: revisar escopo e política de desconto das contas que renovaram para baixo.",
    owner: "Diretoria Comercial",
    impact: Math.abs(rr.expansion - rr.contraction - rr.lost),
    horizon: "Trimestre", confidence: 86, scope,
  });

  /* --- churn --- */
  const topReason = ch.byReason[0];
  if (topReason) {
    out.push({
      id: id(), severity: ch.rate12m > 14 ? "critico" : ch.rate12m > 8 ? "atencao" : "positivo",
      domain: "Churn",
      title: `Churn de ${fmtPctAbs(ch.rate12m)} em 12 meses — ${fmtCompact(ch.revenue12m)} de receita perdida`,
      finding: `O motivo dominante é "${topReason.label}" (${fmtCompact(topReason.value)} em ${topReason.count} eventos). Segmento mais afetado: ${ch.bySegment[0]?.label ?? "n/d"}.`,
      evidence: ch.byReason.slice(0, 4).map((r) => `${r.label}: ${fmtCompact(r.value)} (${r.count} eventos)`),
      action: `Criar trilha de retenção específica para "${topReason.label}" com gatilho automático 120 dias antes do vencimento.`,
      owner: "Customer Success",
      impact: ch.revenue12m * 0.42,
      horizon: "2 trimestres", confidence: 84, scope,
    });
  }

  /* --- inadimplencia --- */
  if (ar.overdueRate > 8) {
    const p1 = ar.topDebtors.slice(0, 5);
    out.push({
      id: id(), severity: ar.overdueRate > 18 ? "critico" : "atencao", domain: "Caixa",
      title: `${fmtPctAbs(ar.overdueRate)} da carteira vencida — ${fmtCompact(ar.overdue)} em atraso`,
      finding: `DSO de ${Math.round(ar.dso)} dias com atraso médio de ${Math.round(ar.avgDelay)} dias. ${fmtPctAbs(ar.operationalShare)} dos títulos vencidos são de natureza operacional (NF, PO, aceite) e não financeira.`,
      evidence: [
        `Provisão para perdas estimada: ${fmtCompact(ar.provision)}`,
        `Títulos contestados: ${fmtCompact(ar.contested)}`,
        ...p1.map((x) => `${x.name}: ${fmtCompact(x.overdue)} | pior atraso ${x.worstDelay}d`),
      ],
      action: "Separar a fila de cobrança em trilha operacional (resolver documento) e trilha financeira (renegociar), com responsável e prazo por título P1.",
      owner: "Financeiro / Controladoria",
      impact: ar.overdue * 0.55,
      horizon: "90 dias", confidence: 90, scope,
    });
  }

  /* --- produtos: alta receita x baixa margem --- */
  const risky = prods.filter((p) => p.share > 8 && p.grossMarginPct < 55).sort((a, b) => b.revenue12 - a.revenue12)[0];
  if (risky) {
    out.push({
      id: id(), severity: "atencao", domain: "Rentabilidade",
      title: `${risky.name}: ${fmtPctAbs(risky.share)} da receita com margem de ${fmtPctAbs(risky.grossMarginPct)}`,
      finding: `Produto relevante em faturamento mas abaixo da margem bruta média de ${fmtPctAbs(ue.grossMarginPct)}. Desconto médio praticado de ${fmtPctAbs(risky.discountPct)} e cortesias equivalentes a ${fmtPctAbs(risky.courtesyPct)} da receita.`,
      evidence: [
        `Receita 12m: ${fmtCompact(risky.revenue12)} | crescimento ${fmtPctAbs(risky.growth)}`,
        `Maior cliente responde por ${fmtPctAbs(risky.topClientShare)} do produto`,
        `Margem de contribuição: ${fmtPctAbs(risky.contributionPct)}`,
      ],
      action: "Revisar preço de tabela, política de cortesias e escopo de entrega; simular impacto de +5% de preço sobre volume histórico antes de renegociar.",
      owner: "Pricing / Diretoria da unidade",
      impact: risky.revenue12 * 0.08,
      horizon: "1 trimestre", confidence: 81, scope,
    });
  }

  /* --- produtos: baixa receita x alta margem (alavanca) --- */
  const lever = prods.filter((p) => p.share < 8 && p.grossMarginPct > 65 && p.growth > 0).sort((a, b) => b.grossMarginPct - a.grossMarginPct)[0];
  if (lever) {
    out.push({
      id: id(), severity: "oportunidade", domain: "Produto",
      title: `${lever.name} tem margem de ${fmtPctAbs(lever.grossMarginPct)} e apenas ${fmtPctAbs(lever.share)} da receita`,
      finding: `Produto rentável e em crescimento de ${fmtPctAbs(lever.growth)} porém sub-escalado: hoje atende ${lever.clients} clientes.`,
      evidence: [
        `Receita 12m: ${fmtCompact(lever.revenue12)}`,
        `Margem de contribuição: ${fmtPctAbs(lever.contributionPct)}`,
        `Base atual: ${lever.clients} clientes`,
      ],
      action: "Colocar como oferta padrão no pacote de renovação da base atual; meta de dobrar a penetração em 2 trimestres.",
      owner: "Produto / Comercial",
      impact: lever.revenue12 * 0.9,
      horizon: "2 trimestres", confidence: 76, scope,
    });
  }

  /* --- cross-sell --- */
  const arpaByUnit = Object.fromEntries(UNITS.map((u) => {
    const rev = monthlyRevenue(d, u.id);
    const base = d.clients.filter((c) => c.units.includes(u.id)).length || 1;
    return [u.id, sumRange(rev, m - 11, m) / base];
  })) as Record<UnitId, number>;

  const crossOpps = clients
    .filter((c) => c.client.units.length < 4 && c.revenue12 > 0)
    .map((c) => {
      const list = crossSellPotential(c.client, arpaByUnit);
      return { client: c, best: list[0], total: list.reduce((s, x) => s + x.potential, 0) };
    })
    .filter((x) => x.best)
    .sort((a, b) => b.best.potential * b.best.propensity - a.best.potential * a.best.propensity);

  const crossTotal = crossOpps.slice(0, 40).reduce((s, x) => s + x.best.potential, 0);
  if (crossOpps.length) {
    out.push({
      id: id(), severity: "oportunidade", domain: "Cross-sell",
      title: `${fmtCompact(crossTotal)} de potencial em cross-sell nas 40 melhores contas`,
      finding: `${con.multiUnitClients} clientes já compram de mais de uma unidade. As contas com maior afinidade ainda sem penetração cruzada somam ${fmtCompact(crossTotal)} de potencial estimado.`,
      evidence: crossOpps.slice(0, 5).map((x) =>
        `${x.client.client.name} -> ${UNIT_MAP[x.best.unit].name}: ${fmtCompact(x.best.potential)} (propensão ${Math.round(x.best.propensity)}%)`),
      action: "Rodar campanha conjunta entre unidades com oferta-ponte (crédito de evento + vaga em programa) para as 40 contas priorizadas.",
      owner: "Comercial Grupo",
      impact: crossTotal * 0.35,
      horizon: "2 trimestres", confidence: 72, scope,
    });
  }

  /* --- marketing --- */
  const bestCh = mk.channels.filter((c) => c.won > 0).sort((a, b) => b.roi - a.roi)[0];
  const worstCh = mk.channels.filter((c) => c.cost > 0).sort((a, b) => a.roi - b.roi)[0];
  if (bestCh && worstCh && bestCh.channel !== worstCh.channel) {
    out.push({
      id: id(), severity: "oportunidade", domain: "Marketing",
      title: `Realocar budget de "${worstCh.channel}" para "${bestCh.channel}"`,
      finding: `${bestCh.channel} entrega ROI de ${fmtPctAbs(bestCh.roi)} com CAC de ${fmtCompact(bestCh.cac)}, enquanto ${worstCh.channel} opera a ${fmtPctAbs(worstCh.roi)}.`,
      evidence: [
        `Receita influenciada total: ${fmtCompact(mk.totalInfluenced)} (${fmtPctAbs(mk.influencedShare)} da receita 12m)`,
        `Investimento 12m: ${fmtCompact(mk.totalCost)} | receita gerada ${fmtCompact(mk.totalGenerated)}`,
        `LTV/CAC do ${label}: ${ue.ltvCac.toFixed(1)}x | payback ${ue.payback.toFixed(1)} meses`,
      ],
      action: `Migrar 20% do investimento de ${worstCh.channel} para ${bestCh.channel} e medir por 2 ciclos com modelo de atribuição multi-toque.`,
      owner: "Marketing",
      impact: worstCh.cost * 0.2 * Math.max(1, bestCh.roi / 100),
      horizon: "2 ciclos", confidence: 70, scope,
    });
  }

  /* --- clientes alta receita x baixa margem --- */
  const badClient = clients.filter((c) => c.revenue12 > 0 && c.marginPct < 35).sort((a, b) => b.revenue12 - a.revenue12)[0];
  if (badClient) {
    out.push({
      id: id(), severity: "atencao", domain: "Rentabilidade",
      title: `${badClient.client.name}: ${fmtCompact(badClient.revenue12)} de receita com margem de ${fmtPctAbs(badClient.marginPct)}`,
      finding: `Conta relevante em faturamento com contribuição abaixo do padrão do grupo, pressionada por descontos, cortesias e custo de entrega.`,
      evidence: [
        `Segmento ${badClient.client.segment} | ${badClient.contracts} contratos ativos`,
        `Exposição em aberto: ${fmtCompact(badClient.arOpen)} (vencido ${fmtCompact(badClient.arOverdue)})`,
        `Probabilidade de renovação: ${Math.round(badClient.renewalProb)}% | risco de churn ${Math.round(badClient.churnRisk)}`,
      ],
      action: "Levar a conta para o comitê de pricing antes da próxima renovação, com proposta de reescopo e recomposição de margem.",
      owner: "Diretoria Comercial / CFO",
      impact: badClient.revenue12 * 0.15,
      horizon: "Próxima renovação", confidence: 79, scope,
    });
  }

  /* --- previsao de receita --- */
  out.push({
    id: id(),
    severity: out_look.momentum < -4 ? "atencao" : out_look.momentum > 6 ? "positivo" : "oportunidade",
    domain: "Receita",
    title: `Projeção de ${fmtCompact(out_look.forecast[0])} para ${out_look.labels[0]}`,
    finding: `O modelo sazonal projeta ${fmtCompact(out_look.forecast.reduce((s, v) => s + v, 0))} nos próximos ${out_look.forecast.length} meses, com erro médio histórico de ${fmtPctAbs(out_look.mape)}.`,
    evidence: out_look.forecast.slice(0, 4).map((v, i) =>
      `${out_look.labels[i]}: ${fmtCompact(v)} (banda ${fmtCompact(out_look.lower[i])} — ${fmtCompact(out_look.upper[i])})`),
    action: out_look.momentum < 0
      ? "Antecipar ações comerciais para os meses de baixa sazonalidade e proteger o mix de receita recorrente."
      : "Garantir capacidade operacional para o pico projetado e travar receita recorrente antecipadamente.",
    owner: "CEO / Diretoria",
    impact: Math.abs(out_look.forecast[0] - out_look.history[m]),
    horizon: `${out_look.forecast.length} meses`,
    confidence: Math.round(out_look.confidence), scope,
  });

  return out.sort((a, b) => SEV_RANK[a.severity] - SEV_RANK[b.severity] || b.impact - a.impact);
}

/* ------------------------------------------------------------------ alertas operacionais */

export interface Alert {
  id: string;
  kind: "vencimento" | "inadimplencia" | "renovacao" | "churn" | "meta";
  severity: Severity;
  title: string;
  detail: string;
  value: number;
  owner: string;
}

export function generateAlerts(d: Dataset, scope: Scope): Alert[] {
  const m = d.currentMonth;
  const out: Alert[] = [];
  const clients = new Map(d.clients.map((c) => [c.id, c]));

  const titles = d.ar.filter((t) => inScope(t.unit, scope));
  const revByClient = new Map<string, number>();
  for (const ct of d.contracts) revByClient.set(ct.clientId, (revByClient.get(ct.clientId) ?? 0) + ct.value);

  titles
    .filter((t) => t.daysLate > 0)
    .map((t) => {
      const c = clients.get(t.clientId)!;
      const pr = collectionPriority(t, revByClient.get(t.clientId) ?? 0, 100 - c.paymentScore);
      return { t, c, pr };
    })
    .filter((x) => x.pr.band === "P1")
    .sort((a, b) => b.pr.score - a.pr.score)
    .slice(0, 8)
    .forEach(({ t, c, pr }) => {
      out.push({
        id: `AL-${t.id}`, kind: "inadimplencia",
        severity: t.daysLate > 90 ? "critico" : "atencao",
        title: `${c.name} — ${t.daysLate} dias de atraso`,
        detail: `${fmtBRL(t.amount - t.received)} em aberto | ${t.reason ?? "sem motivo registrado"} | ${t.nextAction}`,
        value: t.amount - t.received,
        owner: t.owner,
      });
    });

  d.contracts
    .filter((c) => inScope(c.unit, scope) && c.endMonth >= m && c.endMonth <= m + 2 && c.renewalProb < 0.5)
    .sort((a, b) => b.value - a.value)
    .slice(0, 8)
    .forEach((c) => {
      const cl = clients.get(c.clientId)!;
      out.push({
        id: `AL-${c.id}`, kind: "renovacao",
        severity: c.renewalProb < 0.3 ? "critico" : "atencao",
        title: `${cl.name} — vence em ${Math.max(0, (c.endMonth - m) * 30)} dias`,
        detail: `${fmtBRL(c.value)} | ${PRODUCT_MAP[c.productId].name} | ${c.stage} | prob. ${Math.round(c.renewalProb * 100)}% | ${c.nextAction}`,
        value: c.value,
        owner: c.owner,
      });
    });

  return out.sort((a, b) => SEV_RANK[a.severity] - SEV_RANK[b.severity] || b.value - a.value);
}

/* ------------------------------------------------------------------ resposta do oraculo */

export interface OracleAnswer {
  intent: Intent;
  headline: string;
  body: string[];
  metrics: { label: string; value: string; hint?: string }[];
  recommendation: string;
  confidence: number;
  source: "motor-local" | "motor-local+narrativa";
}

/**
 * A resposta escrita e falada do cockpit.
 *
 * `win` é a janela em vigor na tela. Ela era omitida aqui, e a omissão não era
 * inofensiva: toda função de analytics cai em `defaultWin` (doze meses) quando
 * não recebe janela, então o Oráculo respondia sempre sobre doze meses enquanto
 * o CEO olhava um trimestre — e, no caso da receita, nem isso: falava de mês e
 * de acumulado do ano, uma terceira janela que não era nenhuma das duas.
 *
 * Três recortes simultâneos na mesma tela é o pior defeito possível aqui,
 * porque cada número está certo em algum lugar e nenhum bate com o vizinho.
 */
export function answerLocally(d: Dataset, scope: Scope, question: string, win?: Win): OracleAnswer {
  const intent = detectIntent(question);
  const w = win ?? defaultWin(d);
  const kpi = headline(d, scope, w);
  const con = concentration(d, scope, w);
  const ch = churnStats(d, scope, w);
  const rr = renewalStats(d, scope, w);
  const ar = arStats(d, scope, w);
  const ue = unitEconomics(d, scope, w);
  const mk = marketingStats(d, scope, w);
  const prods = productTable(d, scope, w);
  const look = revenueOutlook(d, scope);
  const label = scopeLabel(scope);
  /* O nome da janela em minúscula, para caber no meio de uma frase falada:
     "no trimestre", e não "no Trimestre". */
  const janela = w.label.toLowerCase();

  const base = (
    headline_: string,
    body: string[],
    metrics: { label: string; value: string; hint?: string }[],
    recommendation: string,
    confidence: number,
  ): OracleAnswer => ({ intent, headline: headline_, body, metrics, recommendation, confidence, source: "motor-local" });

  switch (intent) {
    case "receita":
    case "forecast":
      /* A janela vem primeiro, e por escrito.
         Antes esta resposta abria com mês e acumulado do ano — dois recortes
         fixos que ignoravam o filtro da tela. Quem perguntava "qual a receita?"
         com o filtro em doze meses ouvia o número de um mês. Agora o número é
         o da janela em vigor, e a frase diz qual é: sem o rótulo, um valor
         maior ou menor que o esperado parece erro de cálculo. */
      return base(
        `${label}, ${janela}: ${fmtCompact(kpi.revenueWindow)}`,
        [
          `Nos ${janela}, a receita somou ${fmtCompact(kpi.revenueWindow)} — ${fmtPctAbs(kpi.revenueWindowChange)} contra o período anterior e ${fmtPctAbs(kpi.revenueWindowYoY)} contra o mesmo período do ano passado.`,
          `Contra o orçado da janela, está ${fmtPctAbs(kpi.budgetWindowGapPct)}.`,
          /* Com o filtro em Mês, a janela JÁ é o mês fechado: repetir o mesmo
             valor numa frase que diz "isolado" faria o Adit parecer confuso. */
          w.period === "mes"
            ? `O acumulado do ano está em ${fmtCompact(kpi.revenueYtd)}.`
            : `O último mês fechado isolado foi ${fmtCompact(kpi.revenueMonth)}, ${fmtPctAbs(kpi.revenueMoM)} contra o mês anterior; o acumulado do ano está em ${fmtCompact(kpi.revenueYtd)}.`,
          `A projeção sazonal aponta ${fmtCompact(look.forecast[0])} para ${look.labels[0]}, com banda entre ${fmtCompact(look.lower[0])} e ${fmtCompact(look.upper[0])}.`,
          `Receita recorrente representa ${fmtPctAbs(kpi.recurringShare)} da janela — quanto maior, maior a previsibilidade de caixa.`,
        ],
        [
          { label: w.label, value: fmtCompact(kpi.revenueWindow), hint: fmtPctAbs(kpi.revenueWindowChange) + " vs. anterior" },
          /* Mesmo motivo do parágrafo acima: dois cards com o rótulo "Mês
             fechado" e o mesmo número, lado a lado, parecem defeito de render.
             Quando a janela é o mês, o segundo card mostra o acumulado do ano,
             que é a comparação que sobra. */
          w.period === "mes"
            ? { label: "Ano (YTD)", value: fmtCompact(kpi.revenueYtd), hint: fmtPctAbs(kpi.revenueYtdYoY) + " YoY" }
            : { label: "Mês fechado", value: fmtCompact(kpi.revenueMonth), hint: fmtPctAbs(kpi.revenueMoM) + " MoM" },
          { label: "Projeção do ano", value: fmtCompact(look.yearProjection), hint: `conf. ${Math.round(look.confidence)}%` },
          { label: "Recorrência", value: fmtPctAbs(kpi.recurringShare) },
        ],
        look.momentum < 0
          ? "Momentum negativo nos últimos 6 meses: antecipe ações comerciais e proteja o mix recorrente."
          : "Momentum positivo: trave receita recorrente e garanta capacidade operacional para o pico projetado.",
        Math.round(look.confidence),
      );

    case "rentabilidade":
    case "margem":
    case "custo": {
      const worst = prods.slice().sort((a, b) => a.grossMarginPct - b.grossMarginPct)[0];
      return base(
        `${label}: margem bruta de ${fmtPctAbs(kpi.grossMarginPct)} e EBITDA de ${fmtPctAbs(kpi.ebitdaPct)}`,
        [
          `A margem de contribuição está em ${fmtPctAbs(kpi.contributionPct)} — é o que sobra para cobrir custos fixos e gerar resultado.`,
          `O CPV representa ${fmtPctAbs(ue.cpv * 100)} da receita — ${janela}.`,
          worst ? `O produto com menor margem é ${worst.name}, a ${fmtPctAbs(worst.grossMarginPct)}, com desconto médio de ${fmtPctAbs(worst.discountPct)}.` : "",
          `LTV/CAC de ${ue.ltvCac.toFixed(1)}x com payback de ${ue.payback.toFixed(1)} meses.`,
        ].filter(Boolean),
        [
          { label: "Margem bruta", value: fmtPctAbs(kpi.grossMarginPct) },
          { label: "Contribuição", value: fmtPctAbs(kpi.contributionPct) },
          { label: "EBITDA", value: fmtPctAbs(kpi.ebitdaPct) },
          { label: "LTV/CAC", value: `${ue.ltvCac.toFixed(1)}x` },
        ],
        "Priorize a recomposição de preço nos produtos de alta receita e baixa margem antes de cortar custo direto.",
        87,
      );
    }

    case "concentracao":
    case "clientes":
      return base(
        `${label}: ${con.clientsFor80} clientes concentram 80% da receita`,
        [
          `Top 5 respondem por ${fmtPctAbs(con.top5Share)}, top 10 por ${fmtPctAbs(con.top10Share)} e top 20 por ${fmtPctAbs(con.top20Share)}.`,
          `O índice de concentração (HHI) está em ${Math.round(con.hhi)} — acima de 1.500 indica dependência relevante.`,
          `${con.multiUnitClients} clientes compram de mais de uma unidade do grupo, o que reduz risco de saída.`,
          `${con.trienioClients} clientes de triênio sustentam ${fmtCompact(con.trienioRevenue)} de receita contratada.`,
        ],
        [
          { label: "Top 10", value: fmtPctAbs(con.top10Share) },
          { label: "Clientes p/ 80%", value: String(con.clientsFor80) },
          { label: "HHI", value: String(Math.round(con.hhi)) },
          { label: "Multi-unidade", value: String(con.multiUnitClients) },
        ],
        "Estabeleça teto de exposição por conta e use cross-sell para transformar clientes de uma unidade em clientes de grupo.",
        91,
      );

    case "churn":
      return base(
        /* Os dois números têm janelas diferentes e a frase precisa dizer isso:
           `rate12m` é anualizado por construção, `revenue12m` é a soma crua
           dentro da janela apesar do nome. Dizer "em 12 meses" sobre o segundo
           faz a perda de um mês sair rotulada como a de um ano — na tela e na
           voz, que lê este headline em primeiro lugar. */
        `${label}: churn anualizado de ${fmtPctAbs(ch.rate12m)} e ${fmtCompact(ch.revenue12m)} de receita perdida — ${janela}`,
        [
          ch.byReason[0] ? `O principal motivo é "${ch.byReason[0].label}", responsável por ${fmtCompact(ch.byReason[0].value)}.` : "",
          ch.bySegment[0] ? `O segmento mais afetado é ${ch.bySegment[0].label}, com ${fmtCompact(ch.bySegment[0].value)} de perda.` : "",
          `Churn de receita é mais relevante que churn de logos: poucos contratos grandes podem distorcer a leitura por quantidade.`,
        ].filter(Boolean),
        [
          { label: "Churn 12m", value: fmtPctAbs(ch.rate12m) },
          { label: `Receita perdida · ${janela}`, value: fmtCompact(ch.revenue12m) },
          { label: "NRR", value: fmtPctAbs(rr.nrr) },
        ],
        "Crie gatilhos de retenção 120 dias antes do vencimento para as contas com baixo uso de benefícios.",
        84,
      );

    case "renovacao":
    case "upsell":
      return base(
        `${label}: ${fmtCompact(rr.eligibleRevenue)} elegíveis e ${fmtCompact(rr.atRisk)} em risco`,
        [
          /* Um traço lido em voz alta não é frase: "taxa de renovação de — e por
             contrato de —" soa como defeito. Quando a janela não teve nenhum
             vencimento, o Adit diz isso com todas as letras e sugere o recorte
             maior, em vez de recitar a lacuna. */
          rr.rateRevenue == null
            /* Entre parênteses porque `janela` não traz preposição: os rótulos
               pedem "no" mês, "no" trimestre e "nos" últimos 12 meses, e nenhuma
               forma única encaixa nos quatro. */
            ? `Nenhum contrato venceu no recorte atual (${janela}), então não há taxa de renovação a medir — amplie o período para ver a taxa histórica.`
            : `Taxa de renovação por receita de ${fmtPctAbs(rr.rateRevenue)} e por contrato de ${fmtPctAbs(rr.rateContracts)}.`,
          `Forecast ponderado pela probabilidade: ${fmtCompact(rr.forecast)}.`,
          `Ciclo médio de ${Math.round(rr.avgCycleDays)} dias com antecedência média de ${Math.round(rr.avgLeadDays)} dias — renovações tardias elevam o risco.`,
          `Expansão de ${fmtCompact(rr.expansion)} contra contração de ${fmtCompact(rr.contraction)}.`,
        ],
        [
          { label: "Elegível", value: fmtCompact(rr.eligibleRevenue) },
          { label: "Em risco", value: fmtCompact(rr.atRisk) },
          { label: "Forecast", value: fmtCompact(rr.forecast) },
          { label: "NRR", value: fmtPctAbs(rr.nrr) },
        ],
        "Ataque primeiro os contratos com valor alto, probabilidade abaixo de 50% e negociação não iniciada.",
        88,
      );

    case "inadimplencia":
    case "recebiveis":
    case "caixa":
      return base(
        `${label}: ${fmtCompact(ar.open)} em aberto, ${fmtPctAbs(ar.overdueRate)} vencido`,
        [
          `DSO de ${Math.round(ar.dso)} dias e atraso médio de ${Math.round(ar.avgDelay)} dias.`,
          `${fmtPctAbs(ar.operationalShare)} dos títulos vencidos têm causa operacional (NF, PO, aceite) — são recuperáveis com processo, não com cobrança.`,
          `Provisão estimada para perdas: ${fmtCompact(ar.provision)}. Títulos contestados: ${fmtCompact(ar.contested)}.`,
          `Promessas de pagamento registradas somam ${fmtCompact(ar.promises)}.`,
        ],
        [
          { label: "Em aberto", value: fmtCompact(ar.open) },
          { label: "Vencido", value: fmtCompact(ar.overdue) },
          { label: "DSO", value: `${Math.round(ar.dso)} d` },
          { label: "Provisão", value: fmtCompact(ar.provision) },
        ],
        "Separe a fila em trilha operacional e trilha financeira: a primeira resolve documento, a segunda renegocia.",
        90,
      );

    case "marketing":
      return base(
        `${label}: ${fmtCompact(mk.totalGenerated)} gerados e ${fmtCompact(mk.totalInfluenced)} influenciados`,
        [
          /* `marketingStats` filtra os fatos por janela, então "em 12 meses" era
             falso e ainda contradizia a frase seguinte, que já dizia "do período". */
          `O investimento de ${fmtCompact(mk.totalCost)} — ${janela} — gerou ${fmtCompact(mk.totalGenerated)} em novos negócios.`,
          `A receita influenciada equivale a ${fmtPctAbs(mk.influencedShare)} da receita total do período.`,
          mk.channels[0] ? `Melhor canal por receita gerada: ${mk.channels[0].channel} (ROI ${fmtPctAbs(mk.channels[0].roi)}, CAC ${fmtCompact(mk.channels[0].cac)}).` : "",
        ].filter(Boolean),
        [
          { label: "Investimento", value: fmtCompact(mk.totalCost) },
          { label: "Receita gerada", value: fmtCompact(mk.totalGenerated) },
          { label: "Influenciada", value: fmtPctAbs(mk.influencedShare) },
          { label: "CAC médio", value: fmtCompact(ue.cac) },
        ],
        "Explicite o modelo de atribuição antes de realocar budget: primeiro toque e último toque contam histórias diferentes.",
        74,
      );

    case "produto": {
      const top = prods[0];
      const star = prods.find((p) => p.quadrant === "Estrela");
      return base(
        `${label}: ${prods.length} produtos ativos, liderados por ${top?.name ?? "n/d"}`,
        [
          top ? `${top.name} representa ${fmtPctAbs(top.share)} da receita, com margem de ${fmtPctAbs(top.grossMarginPct)} e crescimento de ${fmtPctAbs(top.growth)}.` : "",
          star ? `Produto estrela (alta receita e alta margem): ${star.name}.` : "",
          `Produtos com concentração de cliente acima de 40% carregam risco de dependência.`,
        ].filter(Boolean),
        [
          { label: "Produtos", value: String(prods.length) },
          { label: "Líder", value: top ? fmtPctAbs(top.share) : "-" },
          { label: "Margem média", value: fmtPctAbs(kpi.grossMarginPct) },
        ],
        "Reveja o portfólio pelo cruzamento receita x margem x concentração — não apenas por faturamento.",
        82,
      );
    }

    default:
      return base(
        `${label}: leitura consolidada de ${d.asOf}`,
        [
          `Receita YTD de ${fmtCompact(kpi.revenueYtd)} (${fmtPctAbs(kpi.revenueYtdYoY)} YoY), EBITDA de ${fmtPctAbs(kpi.ebitdaPct)}.`,
          `${con.clientsFor80} clientes concentram 80% da receita; churn de ${fmtPctAbs(ch.rate12m)} e NRR de ${fmtPctAbs(rr.nrr)}.`,
          `${fmtCompact(rr.atRisk)} de receita em risco de renovação e ${fmtCompact(ar.overdue)} vencidos em contas a receber.`,
          `Projeção de fechamento do ano: ${fmtCompact(look.yearProjection)}.`,
        ],
        [
          { label: "Receita YTD", value: fmtCompact(kpi.revenueYtd) },
          { label: "EBITDA", value: fmtPctAbs(kpi.ebitdaPct) },
          { label: "Em risco", value: fmtCompact(kpi.revenueAtRisk) },
          { label: "Vencido", value: fmtCompact(kpi.arOverdue) },
        ],
        "Comece pelos três itens críticos do painel de recomendações — eles concentram a maior parte do valor em jogo.",
        86,
      );
  }
}

/** Contexto numerico compacto entregue a camada de narrativa (nunca dados sensiveis). */
export function buildContext(d: Dataset, scope: Scope, win?: Win) {
  const w = win ?? defaultWin(d);
  const kpi = headline(d, scope, w);
  const look = revenueOutlook(d, scope);
  const ins = generateInsights(d, scope).slice(0, 6);
  return {
    escopo: scopeLabel(scope),
    referencia: d.asOf,
    /* A janela vai junto e vem primeiro. Sem ela a camada de narrativa recebia
       números sem saber de que recorte eram, e escrevia "no período" sobre
       qualquer coisa — inclusive contradizendo o filtro visível na tela. */
    janela: w.label,
    receita_janela: Math.round(kpi.revenueWindow),
    var_janela_pct: Number(kpi.revenueWindowChange.toFixed(1)),
    receita_mes: Math.round(kpi.revenueMonth),
    receita_ytd: Math.round(kpi.revenueYtd),
    var_yoy_pct: Number(kpi.revenueYtdYoY.toFixed(1)),
    desvio_orcado_pct: Number(kpi.budgetYtdGapPct.toFixed(1)),
    margem_bruta_pct: Number(kpi.grossMarginPct.toFixed(1)),
    ebitda_pct: Number(kpi.ebitdaPct.toFixed(1)),
    churn_12m_pct: Number(kpi.churnRate12m.toFixed(1)),
    /* `null` viaja como null no JSON do contexto: a camada de narrativa precisa
       saber que não houve medição, senão escreve sobre um zero que inventamos. */
    nrr_pct: kpi.nrr == null ? null : Number(kpi.nrr.toFixed(1)),
    receita_em_risco: Math.round(kpi.revenueAtRisk),
    vencido: Math.round(kpi.arOverdue),
    dso_dias: Math.round(kpi.dso),
    top10_share_pct: Number(kpi.top10Share.toFixed(1)),
    projecao_ano: Math.round(look.yearProjection),
    confianca_pct: Math.round(look.confidence),
    achados: ins.map((i) => ({ dominio: i.domain, severidade: i.severity, titulo: i.title, impacto: Math.round(i.impact) })),
  };
}
