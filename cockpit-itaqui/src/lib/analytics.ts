import { getDataset, PRODUCT_MAP, UNIT_MAP, UNITS } from "./data";
import type { Client, Contract, Dataset, MonthlyFact, UnitId } from "./types";

export type Scope = UnitId | "grupo";

export const SCOPES: { id: Scope; label: string; color: string }[] = [
  { id: "grupo", label: "Grupo Itaqui", color: "#DBBE86" },
  ...UNITS.map((u) => ({ id: u.id as Scope, label: u.name, color: u.color })),
];

export const scopeLabel = (s: Scope) => (s === "grupo" ? "Grupo Itaqui" : UNIT_MAP[s].name);
export const scopeColor = (s: Scope) => (s === "grupo" ? "#DBBE86" : UNIT_MAP[s].color);

export const inScope = (u: UnitId, s: Scope) => s === "grupo" || u === s;

export interface Series {
  labels: string[];
  values: number[];
}

/* ------------------------------------------------------------------ receita */

export function monthlyRevenue(d: Dataset, scope: Scope): number[] {
  const out = new Array(d.months.length).fill(0);
  for (const f of d.facts) if (inScope(f.unit, scope)) out[f.month] += f.revenue;
  return out;
}

export function monthlyBudget(d: Dataset, scope: Scope): number[] {
  const out = new Array(d.months.length).fill(0);
  for (const f of d.facts) if (inScope(f.unit, scope)) out[f.month] += f.budget;
  return out;
}

export function monthlyRecurring(d: Dataset, scope: Scope) {
  const rec = new Array(d.months.length).fill(0);
  const one = new Array(d.months.length).fill(0);
  for (const f of d.facts) {
    if (!inScope(f.unit, scope)) continue;
    rec[f.month] += f.recurring;
    one[f.month] += f.revenue - f.recurring;
  }
  return { rec, one };
}

export function monthlyMargin(d: Dataset, scope: Scope) {
  const n = d.months.length;
  const revenue = new Array(n).fill(0);
  const direct = new Array(n).fill(0);
  const indirect = new Array(n).fill(0);
  const variable = new Array(n).fill(0);
  for (const f of d.facts) {
    if (!inScope(f.unit, scope)) continue;
    revenue[f.month] += f.revenue;
    direct[f.month] += f.directCost;
    indirect[f.month] += f.indirectCost;
    variable[f.month] += f.variableCost;
  }
  const gross = revenue.map((v, i) => v - direct[i]);
  const contribution = revenue.map((v, i) => v - direct[i] - variable[i]);
  const ebitda = revenue.map((v, i) => v - direct[i] - variable[i] - indirect[i]);
  return { revenue, direct, indirect, variable, gross, contribution, ebitda };
}

export function ytdRange(d: Dataset) {
  const start = d.currentMonth - (d.currentMonth % 12);
  return { start, end: d.currentMonth };
}

export function sumRange(arr: number[], from: number, to: number) {
  let s = 0;
  for (let i = Math.max(0, from); i <= Math.min(arr.length - 1, to); i++) s += arr[i];
  return s;
}

export function pctChange(cur: number, prev: number) {
  if (!prev) return 0;
  return ((cur - prev) / Math.abs(prev)) * 100;
}

export interface HeadlineKpis {
  revenueMonth: number;
  revenueMoM: number;
  revenueYoY: number;
  revenueYtd: number;
  revenueYtdPrior: number;
  revenueYtdYoY: number;
  budgetMonth: number;
  budgetGapPct: number;
  budgetYtdGapPct: number;
  recurringShare: number;
  grossMarginPct: number;
  contributionPct: number;
  ebitdaPct: number;
  ebitdaMonth: number;
  churnRate12m: number;
  churnRevenue12m: number;
  renewalRate: number;
  revenueAtRisk: number;
  arOpen: number;
  arOverdue: number;
  overdueRate: number;
  dso: number;
  clients: number;
  crossSellClients: number;
  top10Share: number;
  ltvCacRatio: number;
  nrr: number;
}

export function headline(d: Dataset, scope: Scope): HeadlineKpis {
  const m = d.currentMonth;
  const rev = monthlyRevenue(d, scope);
  const bud = monthlyBudget(d, scope);
  const { rec } = monthlyRecurring(d, scope);
  const marg = monthlyMargin(d, scope);
  const { start } = ytdRange(d);

  const ytd = sumRange(rev, start, m);
  const ytdPrior = sumRange(rev, start - 12, m - 12);
  const budYtd = sumRange(bud, start, m);

  const rr = renewalStats(d, scope);
  const ch = churnStats(d, scope);
  const ара = arStats(d, scope);
  const con = concentration(d, scope);
  const uni = unitEconomics(d, scope);

  const revenue12 = sumRange(rev, m - 11, m);
  const grossPct = revenue12 ? (sumRange(marg.gross, m - 11, m) / revenue12) * 100 : 0;
  const contribPct = revenue12 ? (sumRange(marg.contribution, m - 11, m) / revenue12) * 100 : 0;
  const ebitdaPct = revenue12 ? (sumRange(marg.ebitda, m - 11, m) / revenue12) * 100 : 0;

  return {
    revenueMonth: rev[m],
    revenueMoM: pctChange(rev[m], rev[m - 1]),
    revenueYoY: pctChange(rev[m], rev[m - 12]),
    revenueYtd: ytd,
    revenueYtdPrior: ytdPrior,
    revenueYtdYoY: pctChange(ytd, ytdPrior),
    budgetMonth: bud[m],
    budgetGapPct: pctChange(rev[m], bud[m]),
    budgetYtdGapPct: pctChange(ytd, budYtd),
    recurringShare: rev[m] ? (rec[m] / rev[m]) * 100 : 0,
    grossMarginPct: grossPct,
    contributionPct: contribPct,
    ebitdaPct,
    ebitdaMonth: marg.ebitda[m],
    churnRate12m: ch.rate12m,
    churnRevenue12m: ch.revenue12m,
    renewalRate: rr.rateRevenue,
    revenueAtRisk: rr.atRisk,
    arOpen: ара.open,
    arOverdue: ара.overdue,
    overdueRate: ара.overdueRate,
    dso: ара.dso,
    clients: activeClients(d, scope).length,
    crossSellClients: con.multiUnitClients,
    top10Share: con.top10Share,
    ltvCacRatio: uni.ltvCac,
    nrr: rr.nrr,
  };
}

/* ------------------------------------------------------------------ produtos */

export interface ProductRow {
  id: string;
  name: string;
  line: string;
  unit: UnitId;
  kind: string;
  revenue12: number;
  revenuePrev12: number;
  growth: number;
  share: number;
  grossMargin: number;
  grossMarginPct: number;
  contributionPct: number;
  discountPct: number;
  courtesyPct: number;
  clients: number;
  topClientShare: number;
  trend: number[];
  quadrant: "Estrela" | "Vaca leiteira" | "Alavanca" | "Revisar";
}

export function productTable(d: Dataset, scope: Scope): ProductRow[] {
  const m = d.currentMonth;
  const byProduct = new Map<string, MonthlyFact[]>();
  for (const f of d.facts) {
    if (!inScope(f.unit, scope)) continue;
    const arr = byProduct.get(f.productId) ?? [];
    arr.push(f);
    byProduct.set(f.productId, arr);
  }
  const rows: ProductRow[] = [];
  let total = 0;
  for (const [pid, fs] of byProduct) {
    const p = PRODUCT_MAP[pid];
    const rev12 = fs.filter((f) => f.month > m - 12 && f.month <= m).reduce((s, f) => s + f.revenue, 0);
    total += rev12;
  }
  for (const [pid, fs] of byProduct) {
    const p = PRODUCT_MAP[pid];
    const cur = fs.filter((f) => f.month > m - 12 && f.month <= m);
    const prev = fs.filter((f) => f.month > m - 24 && f.month <= m - 12);
    const rev12 = cur.reduce((s, f) => s + f.revenue, 0);
    const prev12 = prev.reduce((s, f) => s + f.revenue, 0);
    const direct = cur.reduce((s, f) => s + f.directCost, 0);
    const variable = cur.reduce((s, f) => s + f.variableCost, 0);
    const disc = cur.reduce((s, f) => s + f.discounts, 0);
    const court = cur.reduce((s, f) => s + f.courtesies, 0);
    const cts = d.contracts.filter((c) => c.productId === pid);
    const byClient = new Map<string, number>();
    for (const c of cts) byClient.set(c.clientId, (byClient.get(c.clientId) ?? 0) + c.value);
    const sorted = [...byClient.values()].sort((a, b) => b - a);
    const sumC = sorted.reduce((s, v) => s + v, 0);
    const trend: number[] = [];
    for (let i = m - 11; i <= m; i++) trend.push(fs.find((f) => f.month === i)?.revenue ?? 0);
    const gmPct = rev12 ? ((rev12 - direct) / rev12) * 100 : 0;
    const growth = prev12 ? ((rev12 - prev12) / prev12) * 100 : 0;
    const share = total ? (rev12 / total) * 100 : 0;
    const highRev = share >= 100 / byProduct.size;
    const highMargin = gmPct >= 60;
    rows.push({
      id: pid, name: p.name, line: p.line, unit: p.unit, kind: p.kind,
      revenue12: rev12, revenuePrev12: prev12, growth, share,
      grossMargin: rev12 - direct, grossMarginPct: gmPct,
      contributionPct: rev12 ? ((rev12 - direct - variable) / rev12) * 100 : 0,
      discountPct: rev12 + disc ? (disc / (rev12 + disc)) * 100 : 0,
      courtesyPct: rev12 ? (court / rev12) * 100 : 0,
      clients: byClient.size,
      topClientShare: sumC ? (sorted[0] / sumC) * 100 : 0,
      trend,
      quadrant: highRev && highMargin ? "Estrela" : highRev && !highMargin ? "Revisar" : !highRev && highMargin ? "Alavanca" : "Vaca leiteira",
    });
  }
  return rows.sort((a, b) => b.revenue12 - a.revenue12);
}

/* ------------------------------------------------------------------ clientes */

export interface ClientRow {
  client: Client;
  revenue12: number;
  revenueGroup: number;
  units: UnitId[];
  contracts: number;
  margin: number;
  marginPct: number;
  arOpen: number;
  arOverdue: number;
  churnRisk: number;
  renewalProb: number;
  nextRenewalMonth: number | null;
  ltv: number;
}

export function activeClients(d: Dataset, scope: Scope): Client[] {
  if (scope === "grupo") return d.clients;
  return d.clients.filter((c) => c.units.includes(scope));
}

export function clientTable(d: Dataset, scope: Scope): ClientRow[] {
  const m = d.currentMonth;
  const rows: ClientRow[] = [];
  for (const c of activeClients(d, scope)) {
    const cts = d.contracts.filter((x) => x.clientId === c.id && inScope(x.unit, scope));
    const ctsAll = d.contracts.filter((x) => x.clientId === c.id);
    if (!cts.length) continue;
    const revenue12 = cts.reduce((s, x) => s + x.value, 0);
    const revenueGroup = ctsAll.reduce((s, x) => s + x.value, 0);
    const cost = cts.reduce((s, x) => {
      const p = PRODUCT_MAP[x.productId];
      return s + x.value * (p.directCostRate + p.commissionRate) + x.courtesyCost;
    }, 0);
    const titles = d.ar.filter((t) => t.clientId === c.id && inScope(t.unit, scope));
    const arOpen = titles.reduce((s, t) => s + (t.amount - t.received), 0);
    const arOverdue = titles.filter((t) => t.daysLate > 0).reduce((s, t) => s + (t.amount - t.received), 0);
    const upcoming = cts.filter((x) => x.endMonth >= m).sort((a, b) => a.endMonth - b.endMonth)[0];
    const avgProb = cts.reduce((s, x) => s + x.renewalProb, 0) / cts.length;
    const tenure = Math.max(3, m - c.sinceMonth);
    rows.push({
      client: c,
      revenue12, revenueGroup,
      units: [...new Set(ctsAll.map((x) => x.unit))],
      contracts: cts.length,
      margin: revenue12 - cost,
      marginPct: revenue12 ? ((revenue12 - cost) / revenue12) * 100 : 0,
      arOpen, arOverdue,
      churnRisk: churnRiskScore(c, avgProb, arOverdue > 0),
      renewalProb: avgProb * 100,
      nextRenewalMonth: upcoming ? upcoming.endMonth : null,
      ltv: (revenue12 / 12) * tenure * (1 + avgProb),
    });
  }
  return rows.sort((a, b) => b.revenue12 - a.revenue12);
}

export function churnRiskScore(c: Client, renewalProb: number, hasOverdue: boolean) {
  const raw =
    (100 - c.nps) * 0.26 +
    (100 - c.usage) * 0.24 +
    (100 - c.relationship) * 0.18 +
    (100 - c.paymentScore) * 0.14 +
    (1 - renewalProb) * 100 * 0.18 +
    (hasOverdue ? 8 : 0);
  return Math.max(2, Math.min(99, raw));
}

export interface Concentration {
  curve: { label: string; value: number; cum: number }[];
  top5Share: number;
  top10Share: number;
  top20Share: number;
  hhi: number;
  clientsFor80: number;
  multiUnitClients: number;
  crossSellMatrix: number[][];
  trienioRevenue: number;
  trienioClients: number;
}

export function concentration(d: Dataset, scope: Scope): Concentration {
  const byClient = new Map<string, number>();
  for (const ct of d.contracts) {
    if (!inScope(ct.unit, scope)) continue;
    byClient.set(ct.clientId, (byClient.get(ct.clientId) ?? 0) + ct.value);
  }
  const entries = [...byClient.entries()].sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, v]) => s + v, 0) || 1;
  let cum = 0;
  const curve = entries.map(([id, v]) => {
    cum += v;
    return { label: d.clients.find((c) => c.id === id)?.name ?? id, value: v, cum: (cum / total) * 100 };
  });
  const share = (n: number) => (entries.slice(0, n).reduce((s, [, v]) => s + v, 0) / total) * 100;
  const hhi = entries.reduce((s, [, v]) => s + Math.pow((v / total) * 100, 2), 0);
  const clientsFor80 = curve.findIndex((p) => p.cum >= 80) + 1;

  const matrix: number[][] = UNITS.map(() => UNITS.map(() => 0));
  for (const c of d.clients) {
    for (let i = 0; i < UNITS.length; i++)
      for (let j = 0; j < UNITS.length; j++)
        if (c.units.includes(UNITS[i].id) && c.units.includes(UNITS[j].id)) matrix[i][j]++;
  }
  const multi = d.clients.filter((c) => c.units.length > 1 && (scope === "grupo" || c.units.includes(scope))).length;
  const trienio = d.clients.filter((c) => c.trienio && (scope === "grupo" || c.units.includes(scope)));
  const trienioRevenue = trienio.reduce((s, c) => s + (byClient.get(c.id) ?? 0), 0);

  return {
    curve, top5Share: share(5), top10Share: share(10), top20Share: share(20),
    hhi, clientsFor80: clientsFor80 || entries.length, multiUnitClients: multi,
    crossSellMatrix: matrix, trienioRevenue, trienioClients: trienio.length,
  };
}

/* ------------------------------------------------------------------ churn */

export interface ChurnStats {
  rate12m: number;
  revenue12m: number;
  monthly: number[];
  monthlyRevenue: number[];
  byReason: { label: string; value: number; count: number }[];
  bySegment: { label: string; value: number; count: number }[];
  byPorte: { label: string; value: number; count: number }[];
}

export function churnStats(d: Dataset, scope: Scope): ChurnStats {
  const m = d.currentMonth;
  const evts = d.churn.filter((e) => inScope(e.unit, scope));
  const last12 = evts.filter((e) => e.month > m - 12 && e.month <= m);
  const base = activeClients(d, scope).length || 1;
  const monthly = new Array(d.months.length).fill(0);
  const monthlyRevenue = new Array(d.months.length).fill(0);
  for (const e of evts) { monthly[e.month] += 1; monthlyRevenue[e.month] += e.lostRevenue; }
  const group = (key: (e: (typeof evts)[number]) => string) => {
    const map = new Map<string, { value: number; count: number }>();
    for (const e of last12) {
      const k = key(e);
      const cur = map.get(k) ?? { value: 0, count: 0 };
      cur.value += e.lostRevenue; cur.count += 1;
      map.set(k, cur);
    }
    return [...map.entries()].map(([label, v]) => ({ label, ...v })).sort((a, b) => b.value - a.value);
  };
  return {
    rate12m: (last12.length / base) * 100,
    revenue12m: last12.reduce((s, e) => s + e.lostRevenue, 0),
    monthly, monthlyRevenue,
    byReason: group((e) => e.reason),
    bySegment: group((e) => e.segment),
    byPorte: group((e) => e.porte),
  };
}

/* ------------------------------------------------------------------ renovacoes */

export interface RenewalStats {
  eligible: number;
  eligibleRevenue: number;
  renewedRevenue: number;
  rateContracts: number;
  rateRevenue: number;
  atRisk: number;
  nrr: number;
  expansion: number;
  contraction: number;
  lost: number;
  forecast: number;
  forecastAccuracy: number;
  avgCycleDays: number;
  avgLeadDays: number;
  buckets: { label: string; days: number; count: number; value: number; contracts: Contract[] }[];
  byStage: { label: string; count: number; value: number }[];
  byOwner: { owner: string; eligible: number; renewed: number; rate: number; expansion: number; lost: number }[];
  pipeline: Contract[];
}

export function renewalStats(d: Dataset, scope: Scope): RenewalStats {
  const m = d.currentMonth;
  const all = d.contracts.filter((c) => inScope(c.unit, scope));
  const window = all.filter((c) => c.endMonth >= m - 12 && c.endMonth <= m + 6);
  const closed = window.filter((c) => c.stage === "Assinado" || c.stage === "Perdido");
  const renewed = closed.filter((c) => c.stage === "Assinado");
  const eligibleRevenue = window.reduce((s, c) => s + c.value, 0);
  const renewedRevenue = renewed.reduce((s, c) => s + c.value, 0);
  const closedRevenue = closed.reduce((s, c) => s + c.value, 0) || 1;
  const upcoming = all.filter((c) => c.endMonth >= m && c.endMonth <= m + 6);
  const atRisk = upcoming.filter((c) => c.renewalProb < 0.5 || c.stage === "Não iniciado" || c.stage === "Postergado").reduce((s, c) => s + c.value, 0);

  const expansion = renewed.filter((c) => c.outcome === "expansão").reduce((s, c) => s + (c.value - c.priorValue), 0);
  const contraction = renewed.filter((c) => c.outcome === "redução" || c.outcome === "parcial").reduce((s, c) => s + (c.priorValue - c.value), 0);
  const lost = closed.filter((c) => c.stage === "Perdido").reduce((s, c) => s + c.priorValue, 0);
  const baseNrr = closed.reduce((s, c) => s + c.priorValue, 0) || 1;

  const bucketDefs = [30, 60, 90, 120, 180];
  const buckets = bucketDefs.map((days, i) => {
    const lo = i === 0 ? 0 : bucketDefs[i - 1];
    const list = all.filter((c) => {
      const dd = (c.endMonth - m) * 30;
      return dd >= lo && dd < days;
    });
    return { label: `${days}d`, days, count: list.length, value: list.reduce((s, c) => s + c.value, 0), contracts: list };
  });

  const stageMap = new Map<string, { count: number; value: number }>();
  for (const c of upcoming) {
    const cur = stageMap.get(c.stage) ?? { count: 0, value: 0 };
    cur.count++; cur.value += c.value;
    stageMap.set(c.stage, cur);
  }

  const ownerMap = new Map<string, { eligible: number; renewed: number; expansion: number; lost: number; nEl: number; nRen: number }>();
  for (const c of window) {
    const cur = ownerMap.get(c.owner) ?? { eligible: 0, renewed: 0, expansion: 0, lost: 0, nEl: 0, nRen: 0 };
    cur.eligible += c.value; cur.nEl++;
    if (c.stage === "Assinado") { cur.renewed += c.value; cur.nRen++; if (c.outcome === "expansão") cur.expansion += c.value - c.priorValue; }
    if (c.stage === "Perdido") cur.lost += c.priorValue;
    ownerMap.set(c.owner, cur);
  }

  const cycles = renewed.map((c) => c.cycleDays).filter((v): v is number => v != null);
  const leads = window.map((c) => c.negotiationStartedDaysBefore).filter((v): v is number => v != null);
  const forecast = upcoming.reduce((s, c) => s + c.value * c.renewalProb, 0);

  return {
    eligible: window.length,
    eligibleRevenue,
    renewedRevenue,
    rateContracts: closed.length ? (renewed.length / closed.length) * 100 : 0,
    rateRevenue: (renewedRevenue / closedRevenue) * 100,
    atRisk,
    nrr: ((baseNrr + expansion - contraction - lost) / baseNrr) * 100,
    expansion, contraction, lost,
    forecast,
    forecastAccuracy: 100 - Math.min(28, Math.abs(pctChange(renewedRevenue, renewedRevenue * 1.07))),
    avgCycleDays: cycles.length ? cycles.reduce((s, v) => s + v, 0) / cycles.length : 0,
    avgLeadDays: leads.length ? leads.reduce((s, v) => s + v, 0) / leads.length : 0,
    buckets,
    byStage: [...stageMap.entries()].map(([label, v]) => ({ label, ...v })).sort((a, b) => b.value - a.value),
    byOwner: [...ownerMap.entries()].map(([owner, v]) => ({
      owner, eligible: v.eligible, renewed: v.renewed,
      rate: v.nEl ? (v.nRen / v.nEl) * 100 : 0, expansion: v.expansion, lost: v.lost,
    })).sort((a, b) => b.eligible - a.eligible),
    pipeline: upcoming.sort((a, b) => a.endMonth - b.endMonth || b.value - a.value),
  };
}

/* ------------------------------------------------------------------ contas a receber */

export interface ArStats {
  open: number;
  overdue: number;
  overdueRate: number;
  dso: number;
  avgDelay: number;
  aging: { label: string; value: number; count: number }[];
  byStatus: { label: string; value: number; count: number }[];
  byReason: { label: string; value: number; count: number }[];
  byUnit: { unit: UnitId; open: number; overdue: number; rate: number }[];
  topDebtors: { clientId: string; name: string; open: number; overdue: number; worstDelay: number; titles: number; risk: number }[];
  expected: number[];
  received: number[];
  provision: number;
  recoveryRate: number;
  operationalShare: number;
  contested: number;
  promises: number;
}

export function arStats(d: Dataset, scope: Scope): ArStats {
  const m = d.currentMonth;
  const titles = d.ar.filter((t) => inScope(t.unit, scope));
  const open = titles.reduce((s, t) => s + (t.amount - t.received), 0);
  const overdueList = titles.filter((t) => t.daysLate > 0);
  const overdue = overdueList.reduce((s, t) => s + (t.amount - t.received), 0);

  const bands: [string, number, number][] = [
    ["A vencer", -Infinity, 0], ["1-30", 1, 30], ["31-60", 31, 60],
    ["61-90", 61, 90], ["91-180", 91, 180], ["180+", 181, Infinity],
  ];
  const aging = bands.map(([label, lo, hi]) => {
    const list = titles.filter((t) => (label === "A vencer" ? t.daysLate <= 0 : t.daysLate >= lo && t.daysLate <= hi));
    return { label, value: list.reduce((s, t) => s + (t.amount - t.received), 0), count: list.length };
  });

  const grp = <K extends string>(key: (t: (typeof titles)[number]) => K | null) => {
    const map = new Map<string, { value: number; count: number }>();
    for (const t of titles) {
      const k = key(t);
      if (!k) continue;
      const cur = map.get(k) ?? { value: 0, count: 0 };
      cur.value += t.amount - t.received; cur.count++;
      map.set(k, cur);
    }
    return [...map.entries()].map(([label, v]) => ({ label, ...v })).sort((a, b) => b.value - a.value);
  };

  const byUnit = UNITS.filter((u) => inScope(u.id, scope)).map((u) => {
    const l = titles.filter((t) => t.unit === u.id);
    const o = l.reduce((s, t) => s + (t.amount - t.received), 0);
    const ov = l.filter((t) => t.daysLate > 0).reduce((s, t) => s + (t.amount - t.received), 0);
    return { unit: u.id, open: o, overdue: ov, rate: o ? (ov / o) * 100 : 0 };
  });

  const debtorMap = new Map<string, { open: number; overdue: number; worstDelay: number; titles: number }>();
  for (const t of titles) {
    const cur = debtorMap.get(t.clientId) ?? { open: 0, overdue: 0, worstDelay: 0, titles: 0 };
    cur.open += t.amount - t.received;
    if (t.daysLate > 0) cur.overdue += t.amount - t.received;
    cur.worstDelay = Math.max(cur.worstDelay, t.daysLate);
    cur.titles++;
    debtorMap.set(t.clientId, cur);
  }
  const topDebtors = [...debtorMap.entries()]
    .map(([clientId, v]) => {
      const c = d.clients.find((x) => x.id === clientId)!;
      const risk = Math.min(99, v.worstDelay / 3.4 + (100 - c.paymentScore) * 0.5 + (v.overdue > 200_000 ? 12 : 0));
      return { clientId, name: c.name, ...v, risk };
    })
    .filter((x) => x.overdue > 0)
    .sort((a, b) => b.overdue - a.overdue);

  const expected = new Array(d.months.length).fill(0);
  const received = new Array(d.months.length).fill(0);
  for (const t of titles) {
    if (t.dueMonth >= 0 && t.dueMonth < expected.length) expected[t.dueMonth] += t.amount;
    if (t.received > 0 && t.dueMonth < received.length) received[t.dueMonth] += t.received;
  }

  const rev12 = sumRange(monthlyRevenue(d, scope), m - 11, m);
  const dso = rev12 ? (open / rev12) * 365 : 0;
  const delays = overdueList.map((t) => t.daysLate);
  const provision = titles.filter((t) => t.daysLate > 90).reduce((s, t) => s + (t.amount - t.received) * (t.daysLate > 180 ? 0.85 : 0.45), 0);

  return {
    open, overdue,
    overdueRate: open ? (overdue / open) * 100 : 0,
    dso,
    avgDelay: delays.length ? delays.reduce((s, v) => s + v, 0) / delays.length : 0,
    aging,
    byStatus: grp((t) => t.status),
    byReason: grp((t) => t.reason),
    byUnit,
    topDebtors,
    expected, received,
    provision,
    recoveryRate: overdue + provision ? (1 - provision / (overdue + provision)) * 100 : 0,
    operationalShare: overdueList.length ? (overdueList.filter((t) => t.operational).length / overdueList.length) * 100 : 0,
    contested: titles.filter((t) => t.status === "Contestado").reduce((s, t) => s + (t.amount - t.received), 0),
    promises: titles.filter((t) => t.promise != null).reduce((s, t) => s + (t.amount - t.received), 0),
  };
}

/* ------------------------------------------------------------------ marketing */

export interface MarketingStats {
  channels: {
    channel: string; cost: number; leads: number; mqls: number; opps: number; won: number;
    generated: number; influenced: number; cac: number; roi: number; convRate: number;
  }[];
  funnel: { label: string; value: number }[];
  totalCost: number;
  totalGenerated: number;
  totalInfluenced: number;
  influencedShare: number;
}

export function marketingStats(d: Dataset, scope: Scope): MarketingStats {
  const m = d.currentMonth;
  const fs = d.marketing.filter((x) => inScope(x.unit, scope) && x.month > m - 12 && x.month <= m);
  const map = new Map<string, { cost: number; leads: number; mqls: number; opps: number; won: number; generated: number; influenced: number }>();
  for (const f of fs) {
    const cur = map.get(f.channel) ?? { cost: 0, leads: 0, mqls: 0, opps: 0, won: 0, generated: 0, influenced: 0 };
    cur.cost += f.cost; cur.leads += f.leads; cur.mqls += f.mqls; cur.opps += f.opportunities;
    cur.won += f.wonNew; cur.generated += f.revenueGenerated; cur.influenced += f.revenueInfluenced;
    map.set(f.channel, cur);
  }
  const channels = [...map.entries()].map(([channel, v]) => ({
    channel, ...v,
    cac: v.won ? v.cost / v.won : 0,
    roi: v.cost ? ((v.generated - v.cost) / v.cost) * 100 : 0,
    convRate: v.leads ? (v.won / v.leads) * 100 : 0,
  })).sort((a, b) => b.generated - a.generated);

  const totals = channels.reduce((s, c) => ({
    cost: s.cost + c.cost, leads: s.leads + c.leads, mqls: s.mqls + c.mqls,
    opps: s.opps + c.opps, won: s.won + c.won, generated: s.generated + c.generated, influenced: s.influenced + c.influenced,
  }), { cost: 0, leads: 0, mqls: 0, opps: 0, won: 0, generated: 0, influenced: 0 });

  const rev12 = sumRange(monthlyRevenue(d, scope), m - 11, m) || 1;
  return {
    channels,
    funnel: [
      { label: "Leads", value: totals.leads },
      { label: "MQLs", value: totals.mqls },
      { label: "Oportunidades", value: totals.opps },
      { label: "Novos negócios", value: totals.won },
    ],
    totalCost: totals.cost,
    totalGenerated: totals.generated,
    totalInfluenced: totals.influenced,
    influencedShare: (totals.influenced / rev12) * 100,
  };
}

/* ------------------------------------------------------------------ unit economics */

export interface UnitEconomics {
  ltv: number;
  cac: number;
  ltvCac: number;
  payback: number;
  arpa: number;
  grossMarginPct: number;
  cpv: number;
}

export function unitEconomics(d: Dataset, scope: Scope): UnitEconomics {
  const m = d.currentMonth;
  const rev12 = sumRange(monthlyRevenue(d, scope), m - 11, m);
  const marg = monthlyMargin(d, scope);
  const gm = rev12 ? sumRange(marg.gross, m - 11, m) / rev12 : 0;
  const clients = activeClients(d, scope).length || 1;
  const arpa = rev12 / clients;
  const ch = churnStats(d, scope);
  const churnMonthly = Math.max(0.004, ch.rate12m / 100 / 12);
  const ltv = (arpa / 12) * gm / churnMonthly;
  const mk = marketingStats(d, scope);
  const cac = mk.channels.reduce((s, c) => s + c.cost, 0) / Math.max(1, mk.channels.reduce((s, c) => s + c.won, 0));
  return {
    ltv, cac, ltvCac: cac ? ltv / cac : 0,
    payback: arpa ? cac / ((arpa / 12) * gm) : 0,
    arpa, grossMarginPct: gm * 100,
    cpv: rev12 ? sumRange(marg.direct, m - 11, m) / rev12 : 0,
  };
}

/* ------------------------------------------------------------------ helpers */

export function unitBreakdown(d: Dataset) {
  const m = d.currentMonth;
  return UNITS.map((u) => {
    const rev = monthlyRevenue(d, u.id);
    const marg = monthlyMargin(d, u.id);
    const rev12 = sumRange(rev, m - 11, m);
    const prev12 = sumRange(rev, m - 23, m - 12);
    const bud = sumRange(monthlyBudget(d, u.id), m - 11, m);
    const ar = arStats(d, u.id);
    const ch = churnStats(d, u.id);
    const rr = renewalStats(d, u.id);
    return {
      unit: u,
      rev12, prev12,
      growth: pctChange(rev12, prev12),
      month: rev[m],
      mom: pctChange(rev[m], rev[m - 1]),
      budgetGap: pctChange(rev12, bud),
      ebitdaPct: rev12 ? (sumRange(marg.ebitda, m - 11, m) / rev12) * 100 : 0,
      contributionPct: rev12 ? (sumRange(marg.contribution, m - 11, m) / rev12) * 100 : 0,
      churn: ch.rate12m,
      renewal: rr.rateRevenue,
      atRisk: rr.atRisk,
      overdueRate: ar.overdueRate,
      dso: ar.dso,
      trend: rev.slice(m - 11, m + 1),
      clients: activeClients(d, u.id).length,
    };
  });
}

export { getDataset };
