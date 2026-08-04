import type { ArTitle, Client, Contract } from "./types";

/** Probabilidade de renovacao — modelo aditivo com pesos explicitos e auditaveis. */
export interface RenewalScore {
  probability: number;
  band: "Alta" | "Média" | "Baixa" | "Crítica";
  drivers: { label: string; weight: number; contribution: number }[];
}

const STAGE_WEIGHT: Record<string, number> = {
  "Assinado": 1, "Confirmado verbalmente": 0.88, "Proposta enviada": 0.66,
  "Em negociação": 0.52, "Em contato": 0.36, "Não iniciado": 0.2,
  "Postergado": 0.16, "Perdido": 0.02,
};

export function scoreRenewal(c: Contract, client: Client, hasOverdue: boolean): RenewalScore {
  const drivers = [
    { label: "Estágio da negociação", weight: 0.30, raw: STAGE_WEIGHT[c.stage] ?? 0.3 },
    { label: "Satisfação (NPS)", weight: 0.16, raw: client.nps / 100 },
    { label: "Uso dos benefícios", weight: 0.18, raw: client.usage / 100 },
    { label: "Nível de relacionamento", weight: 0.14, raw: client.relationship / 100 },
    { label: "Histórico de pagamento", weight: 0.12, raw: client.paymentScore / 100 * (hasOverdue ? 0.55 : 1) },
    { label: "Antecedência da negociação", weight: 0.06, raw: Math.min(1, (c.negotiationStartedDaysBefore ?? 0) / 120) },
    { label: "Desconto praticado", weight: 0.04, raw: 1 - Math.min(1, c.discountPct / 0.35) },
  ];
  const probability = Math.max(0.02, Math.min(0.98, drivers.reduce((s, d) => s + d.weight * d.raw, 0)));
  return {
    probability,
    band: probability >= 0.75 ? "Alta" : probability >= 0.5 ? "Média" : probability >= 0.3 ? "Baixa" : "Crítica",
    drivers: drivers.map((d) => ({ label: d.label, weight: d.weight, contribution: d.weight * d.raw })).sort((a, b) => b.contribution - a.contribution),
  };
}

/** Score de risco de credito do cliente (0-100, maior = pior). */
export function creditRisk(client: Client, titles: ArTitle[]) {
  const overdue = titles.filter((t) => t.daysLate > 0);
  const worst = overdue.reduce((m, t) => Math.max(m, t.daysLate), 0);
  const exposure = titles.reduce((s, t) => s + (t.amount - t.received), 0);
  const contested = overdue.filter((t) => t.status === "Contestado").length;
  const score =
    Math.min(38, worst / 4.8) +
    (100 - client.paymentScore) * 0.34 +
    Math.min(16, overdue.length * 2.6) +
    (contested ? 8 : 0) +
    Math.min(10, exposure / 260_000);
  return {
    score: Math.max(1, Math.min(99, score)),
    exposure,
    worstDelay: worst,
    band: score >= 70 ? "Crítico" : score >= 45 ? "Alto" : score >= 25 ? "Moderado" : "Baixo",
  };
}

/** Potencial de cross-sell: unidades que o cliente ainda nao compra x propensao. */
export function crossSellPotential(client: Client, arpaByUnit: Record<string, number>) {
  const missing = (["forum", "instituto", "distrito", "invest"] as const).filter((u) => !client.units.includes(u));
  const affinity = (client.nps / 100) * 0.4 + (client.relationship / 100) * 0.35 + (client.usage / 100) * 0.25;
  return missing.map((u) => ({
    unit: u,
    potential: (arpaByUnit[u] ?? 0) * affinity * (client.segment === "Enterprise" ? 1.35 : client.segment === "Corporate" ? 1.05 : 0.7),
    propensity: Math.min(96, affinity * 100 * (client.units.length > 1 ? 1.18 : 0.92)),
  })).sort((a, b) => b.potential * b.propensity - a.potential * a.propensity);
}

/** Prioridade de cobranca: valor x atraso x risco x relevancia do cliente. */
export function collectionPriority(title: ArTitle, clientRevenue: number, risk: number) {
  const open = title.amount - title.received;
  const value = Math.min(1, open / 400_000);
  const age = Math.min(1, title.daysLate / 180);
  const rel = Math.min(1, clientRevenue / 2_000_000);
  const score = value * 36 + age * 30 + (risk / 100) * 22 + rel * 12;
  return { score, band: score >= 62 ? "P1" : score >= 42 ? "P2" : score >= 24 ? "P3" : "P4" };
}
