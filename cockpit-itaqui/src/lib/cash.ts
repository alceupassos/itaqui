import { inScope, monthlyMargin, monthlyRevenue, sumRange, type Scope } from "./analytics";
import type { ArTitle, Client, Dataset } from "./types";

/**
 * Tesouraria.
 *
 * Duas leituras, e nada além disso:
 *   1. Quanto falta de caixa para pagar as contas do mês.
 *   2. Como o saldo caminha nas próximas 13 semanas.
 *
 * ---------------------------------------------------------------------------
 * PREMISSAS EXPLÍCITAS — trocar por dado real na integração
 * ---------------------------------------------------------------------------
 * a) SALDO DE ABERTURA. Não existe extrato bancário no modelo. Ele é derivado
 *    de 1,8 mês de EBITDA médio dos últimos seis meses. Ao ligar o Protheus,
 *    substituir `openingCash` pelo saldo consolidado das contas.
 * b) CALENDÁRIO DE SAÍDAS. Folha no dia 5, impostos no dia 20, fornecedores
 *    distribuídos. É o padrão de uma empresa de serviços; confirmar com o
 *    financeiro e ajustar `OUTFLOW_CALENDAR`.
 * c) PROBABILIDADE DE RECEBIMENTO. Calculada por título a partir do histórico
 *    de pagamento do cliente e do atraso corrente. Substituível por régua de
 *    cobrança real quando houver.
 *
 * Enquanto essas três premissas não forem confirmadas, o número serve para
 * ler tendência e ordem de grandeza — não para decidir pagamento.
 */

const DAYS_IN_MONTH = 30;

/** Perfil de saída dentro do mês: dia do mês → fatia do custo mensal. */
const OUTFLOW_CALENDAR: { day: number; share: number; label: string }[] = [
  { day: 5, share: 0.34, label: "Folha e encargos" },
  { day: 10, share: 0.16, label: "Fornecedores — 1ª quinzena" },
  { day: 20, share: 0.22, label: "Impostos" },
  { day: 25, share: 0.20, label: "Fornecedores — 2ª quinzena" },
  { day: 28, share: 0.08, label: "Despesas gerais" },
];

/** Probabilidade de um título entrar, dado o cliente e o atraso corrente. */
export function receiptProbability(t: ArTitle, c: Client | undefined): number {
  if (t.status === "Recebido") return 1;
  const score = c?.paymentScore ?? 60;
  let p = 0.34 + score / 210 - t.daysLate / 900;
  if (t.promise != null) p += 0.14;
  if (t.status === "Contestado") p -= 0.30;
  if (t.status === "Renegociado") p += 0.06;
  if (t.status === "Provisionado") p -= 0.42;
  return Math.max(0.03, Math.min(0.98, p));
}

/* ------------------------------------------------------------------ cobertura do mês */

export interface CashCoverage {
  /** rótulo do mês em análise */
  monthLabel: string;
  /** total a pagar no mês */
  due: number;
  /** saldo disponível hoje */
  openingCash: number;
  /** entradas esperadas dentro do mês, ponderadas por probabilidade */
  expectedIn: number;
  /** entradas se tudo o que está em aberto entrar */
  potentialIn: number;
  /** disponível + esperado */
  available: number;
  /** o número que o dono procura: quanto falta (positivo) ou sobra (negativo) */
  gap: number;
  /** cobertura em % das contas do mês */
  coveragePct: number;
  /** dias de folga com o caixa atual, ao ritmo de saída do mês */
  daysOfSlack: number;
  risk: "coberto" | "aperto" | "descoberto";
  /** de onde vem cada parcela, para o card explicar a conta */
  breakdown: { label: string; value: number; kind: "in" | "out" }[];
  /** o que fecha a lacuna, em ordem de facilidade */
  levers: { label: string; value: number; detail: string }[];
}

/**
 * A cobertura do mês é lida das quatro primeiras semanas do fluxo, e não
 * calculada em paralelo. É deliberado: se o contador dissesse "mês coberto"
 * enquanto o gráfico de 13 semanas mostrasse furo na semana 3, o cockpit
 * perderia credibilidade na primeira olhada. Uma engine, duas leituras.
 */
/**
 * Mesma razão do cache em analytics: o dataset é imutável, então a projeção de
 * um escopo é sempre a mesma. Vive no módulo e atravessa a navegação.
 */
const flowCache = new Map<string, CashFlow13>();
const covCache = new Map<string, CashCoverage>();

export function cashCoverage(d: Dataset, scope: Scope): CashCoverage {
  const hit = covCache.get(scope);
  if (hit) return hit;
  const value = cashCoverageRaw(d, scope);
  covCache.set(scope, value);
  return value;
}

function cashCoverageRaw(d: Dataset, scope: Scope): CashCoverage {
  const m = d.currentMonth;
  const flow = cashFlow13(d, scope);
  const first = flow.weeks.slice(0, 4); // ~28 dias

  const openingCash = flow.openingCash;
  const expectedIn = first.reduce((s, w) => s + w.inflow, 0);
  const potentialIn = first.reduce((s, w) => s + w.inflowPotential, 0);
  const due = first.reduce((s, w) => s + w.outflow, 0);

  const openTitles = d.ar.filter((t) => inScope(t.unit, scope) && t.amount - t.received > 0);
  const overdueOpen = openTitles
    .filter((t) => t.daysLate > 0)
    .reduce((s, t) => s + (t.amount - t.received), 0);

  const available = openingCash + expectedIn;
  const gap = due - available;
  const coveragePct = due ? (available / due) * 100 : 100;
  const daysOfSlack = due ? (openingCash / due) * DAYS_IN_MONTH : 99;

  const risk: CashCoverage["risk"] =
    coveragePct >= 108 ? "coberto" : coveragePct >= 96 ? "aperto" : "descoberto";

  // alavancas: o que resolve a lacuna, da mais fácil para a mais cara
  const promised = openTitles
    .filter((t) => t.promise != null)
    .reduce((s, t) => s + (t.amount - t.received), 0);
  const under30 = openTitles
    .filter((t) => t.daysLate > 0 && t.daysLate <= 30)
    .reduce((s, t) => s + (t.amount - t.received), 0);

  return {
    monthLabel: d.months[m],
    due,
    openingCash,
    expectedIn,
    potentialIn,
    available,
    gap,
    coveragePct,
    daysOfSlack,
    risk,
    breakdown: [
      { label: "Saldo disponível", value: openingCash, kind: "in" },
      { label: "Recebimentos prováveis", value: expectedIn, kind: "in" },
      { label: "Contas do mês", value: due, kind: "out" },
    ],
    levers: [
      { label: "Promessas de pagamento firmadas", value: promised, detail: "cobrar confirmação até o vencimento" },
      { label: "Vencidos até 30 dias", value: under30, detail: "faixa com maior taxa de recuperação" },
      { label: "Carteira vencida total", value: overdueOpen, detail: "inclui faixas de baixa recuperação" },
    ],
  };
}

/* ------------------------------------------------------------------ fluxo de 13 semanas */

export interface CashWeek {
  index: number;
  label: string;
  /** primeiro dia da semana, contado a partir de hoje */
  dayFrom: number;
  inflow: number;
  inflowPotential: number;
  outflow: number;
  net: number;
  /** saldo ao fim da semana, cenário 100% do previsto */
  balance: number;
  balance80: number;
  balance60: number;
  tight: boolean;
  negative: boolean;
  /** maior evento de saída da semana, para explicar o vale */
  driver: string | null;
}

export interface CashFlow13 {
  weeks: CashWeek[];
  openingCash: number;
  totalIn: number;
  totalOut: number;
  min: number;
  minWeek: CashWeek | null;
  /** primeira semana em que o saldo fica negativo em cada cenário */
  firstNegative: { c100: number | null; c80: number | null; c60: number | null };
  /** quanto falta para atravessar as 13 semanas sem furo, no cenário 80% */
  shortfall80: number;
}

export function cashFlow13(d: Dataset, scope: Scope, weeks = 13): CashFlow13 {
  const key = `${scope}|${weeks}`;
  const hit = flowCache.get(key);
  if (hit) return hit;
  const value = cashFlow13Raw(d, scope, weeks);
  flowCache.set(key, value);
  return value;
}

function cashFlow13Raw(d: Dataset, scope: Scope, weeks = 13): CashFlow13 {
  const m = d.currentMonth;
  const marg = monthlyMargin(d, scope);
  const rev = monthlyRevenue(d, scope);
  const clientMap = new Map(d.clients.map((c) => [c.id, c]));

  const ebitda6 = sumRange(marg.ebitda, m - 5, m) / 6;
  const openingCash = Math.max(0, ebitda6 * 1.8);

  // hoje = primeiro dia do mês seguinte ao último mês fechado
  const day0 = (m + 1) * DAYS_IN_MONTH;
  const horizonDays = weeks * 7;

  const inflow = new Array(weeks).fill(0);
  const inflowPot = new Array(weeks).fill(0);
  /* só os títulos a vencer representam o faturamento corrente; a recuperação
     de vencidos é dinheiro extra e não deve abater a projeção de billing */
  const potCurrent = new Array(weeks).fill(0);
  const outflow = new Array(weeks).fill(0);
  const driverAt = new Array<string | null>(weeks).fill(null);
  const driverVal = new Array(weeks).fill(0);

  const weekOf = (absDay: number) => Math.floor((absDay - day0) / 7);

  /* ---- entradas: cada título em aberto cai na semana do seu vencimento ---- */
  for (const t of d.ar) {
    if (!inScope(t.unit, scope)) continue;
    const bal = t.amount - t.received;
    if (bal <= 0) continue;

    // vencidos entram na data prometida; sem promessa, projetam-se para daqui
    // a duas semanas mais um empurrão proporcional ao atraso
    let absDay: number;
    if (t.daysLate > 0) {
      absDay = t.promise != null
        ? t.promise * DAYS_IN_MONTH + t.dueOffsetDays
        : day0 + 14 + Math.min(60, t.daysLate * 0.4);
    } else {
      absDay = t.dueMonth * DAYS_IN_MONTH + t.dueOffsetDays;
    }
    if (absDay < day0) absDay = day0 + 3;
    if (absDay >= day0 + horizonDays) continue;

    const w = weekOf(absDay);
    if (w < 0 || w >= weeks) continue;
    inflowPot[w] += bal;
    if (t.daysLate <= 0) potCurrent[w] += bal;
    inflow[w] += bal * receiptProbability(t, clientMap.get(t.clientId));
  }

  /* ---- entradas de faturamento ainda não emitido ----------------------
   * A carteira a receber é um recorte: cobre o que já virou título, não o
   * faturamento inteiro dos próximos meses. Uma projeção que só olhasse para
   * ela mostraria o caixa despencando sempre — artefato do modelo, não da
   * operação.
   *
   * Regra: o faturamento de um mês entra em caixa no mês seguinte, à taxa de
   * conversão. Do total esperado em cada mês de recebimento subtrai-se o que
   * a carteira já explica, e só a diferença é injetada — assim nada é contado
   * duas vezes.
   */
  const COLLECTION_RATE = 0.93;
  const BILLING_DAYS = [10, 25];
  const revGrowth = rev[m - 1] ? rev[m] / rev[m - 1] : 1;
  const projRev = (month: number) =>
    month <= m ? rev[month] ?? 0 : (rev[m] ?? 0) * Math.pow(1 + (revGrowth - 1) * 0.35, month - m);

  const lastMonth = m + Math.ceil(horizonDays / DAYS_IN_MONTH) + 1;
  for (let cm = m + 1; cm <= lastMonth; cm++) {
    // o que a carteira já explica nesse mês de recebimento
    let alreadyCovered = 0;
    for (let day = 0; day < DAYS_IN_MONTH; day++) {
      const w = weekOf(cm * DAYS_IN_MONTH + day);
      if (w >= 0 && w < weeks) alreadyCovered += potCurrent[w] / 7;
    }
    const expected = projRev(cm - 1) * COLLECTION_RATE;
    const fill = Math.max(0, expected - alreadyCovered);
    if (fill <= 0) continue;
    for (const day of BILLING_DAYS) {
      const w = weekOf(cm * DAYS_IN_MONTH + day);
      if (w < 0 || w >= weeks) continue;
      inflow[w] += fill / BILLING_DAYS.length;
      inflowPot[w] += fill / COLLECTION_RATE / BILLING_DAYS.length;
      potCurrent[w] += fill / COLLECTION_RATE / BILLING_DAYS.length;
    }
  }

  /* ---- saídas: custo mensal projetado, distribuído pelo calendário ---- */
  const costBase = marg.direct[m] + marg.variable[m] + marg.indirect[m];
  const growth = rev[m - 1] ? rev[m] / rev[m - 1] : 1;
  for (let k = 0; k <= Math.ceil(horizonDays / DAYS_IN_MONTH); k++) {
    // custo do mês futuro acompanha a receita, com amortecimento
    const monthCost = costBase * Math.pow(1 + (growth - 1) * 0.35, k);
    for (const ev of OUTFLOW_CALENDAR) {
      const absDay = (m + 1 + k) * DAYS_IN_MONTH + ev.day;
      const w = weekOf(absDay);
      if (w < 0 || w >= weeks) continue;
      const v = monthCost * ev.share;
      outflow[w] += v;
      if (v > driverVal[w]) { driverVal[w] = v; driverAt[w] = ev.label; }
    }
  }

  /* ---- acumulação em três cenários de recebimento ---- */
  let b100 = openingCash;
  let b80 = openingCash;
  let b60 = openingCash;
  const out: CashWeek[] = [];

  for (let w = 0; w < weeks; w++) {
    const dayFrom = w * 7;
    b100 += inflow[w] - outflow[w];
    b80 += inflow[w] * 0.8 - outflow[w];
    b60 += inflow[w] * 0.6 - outflow[w];
    const semanaDeAperto = b80 < outflow[w] * 0.5;
    out.push({
      index: w + 1,
      label: `S${w + 1}`,
      dayFrom,
      inflow: inflow[w],
      inflowPotential: inflowPot[w],
      outflow: outflow[w],
      net: inflow[w] - outflow[w],
      balance: b100,
      balance80: b80,
      balance60: b60,
      tight: semanaDeAperto && b80 >= 0,
      negative: b80 < 0,
      driver: driverAt[w],
    });
  }

  const minWeek = out.reduce<CashWeek | null>((acc, w) => (!acc || w.balance80 < acc.balance80 ? w : acc), null);
  const first = (key: "balance" | "balance80" | "balance60") => {
    const hit = out.find((w) => w[key] < 0);
    return hit ? hit.index : null;
  };

  return {
    weeks: out,
    openingCash,
    totalIn: inflow.reduce((s, v) => s + v, 0),
    totalOut: outflow.reduce((s, v) => s + v, 0),
    min: minWeek ? minWeek.balance80 : openingCash,
    minWeek,
    firstNegative: { c100: first("balance"), c80: first("balance80"), c60: first("balance60") },
    shortfall80: minWeek && minWeek.balance80 < 0 ? Math.abs(minWeek.balance80) : 0,
  };
}
