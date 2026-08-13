import { arStats, churnStats, concentration, headline, renewalStats, scopeLabel, unitEconomics, type Scope, type Win } from "./analytics";
import { revenueOutlook } from "./oracle";
import { fmtCompact, fmtPctAbs } from "./format";
import type { Brief } from "@/components/ui/HoverBrief";
import type { Dataset } from "./types";

/**
 * Briefs contextuais dos KPIs — leitura, previsão do motor e ação necessária.
 *
 * `win` não era recebido, e o efeito aparecia dentro do mesmo cartão: a face
 * mostrava a margem da janela e o hover explicava a margem de doze meses. Ler
 * dois valores para o mesmo indicador a um passe de mouse de distância é o tipo
 * de contradição que faz duvidar de tudo que está na tela.
 */
export function ceoBriefs(d: Dataset, scope: Scope, win?: Win): Record<string, Brief> {
  const k = headline(d, scope, win);
  const look = revenueOutlook(d, scope, 6);
  const rr = renewalStats(d, scope, win);
  const ch = churnStats(d, scope, win);
  const ar = arStats(d, scope, win);
  const con = concentration(d, scope, win);
  const ue = unitEconomics(d, scope, win);
  const label = scopeLabel(scope);

  return {
    receitaMes: {
      title: `Receita do mês — ${label}`,
      reading: `O mês fechou em ${fmtCompact(k.revenueMonth)}, ${fmtPctAbs(k.revenueMoM)} contra o mês anterior e ${fmtPctAbs(k.revenueYoY)} contra o mesmo mês do ano passado. A variação mensal segue o calendário de eventos e turmas, por isso a leitura relevante é o comparativo anual.`,
      drivers: [
        { label: "Receita recorrente", value: fmtPctAbs(k.recurringShare) },
        { label: "Momentum 6 meses", value: fmtPctAbs(look.momentum) },
        { label: "Desvio vs. orçado YTD", value: fmtPctAbs(k.budgetYtdGapPct) },
      ],
      forecast: { label: `Projeção ${look.labels[0]}`, value: fmtCompact(look.forecast[0]), confidence: Math.round(look.confidence) },
      action: look.momentum < 0
        ? "Antecipar ações comerciais nos meses de baixa sazonalidade e proteger o mix recorrente antes do próximo vale de receita."
        : "Garantir capacidade operacional para o pico projetado e travar receita recorrente enquanto o momentum está positivo.",
      owner: "CEO / Diretoria comercial",
      horizon: "Próximo mês",
      severity: look.momentum < -4 ? "atencao" : "positivo",
    },

    receitaYtd: {
      title: "Acumulado do ano vs. orçamento",
      reading: `Realizado de ${fmtCompact(k.revenueYtd)} no acumulado, ${fmtPctAbs(k.revenueYtdYoY)} acima do mesmo período do ano anterior e ${fmtPctAbs(k.budgetYtdGapPct)} em relação ao orçado. A reprojeção de fechamento considera o realizado até a data mais a sazonalidade histórica.`,
      drivers: [
        { label: "Projeção de fechamento", value: fmtCompact(look.yearProjection) },
        { label: "Orçamento do ano", value: fmtCompact(look.yearBudget) },
        { label: "Cenário pessimista", value: fmtCompact(look.scenarios.pessimista) },
      ],
      forecast: { label: "Fechamento do ano", value: fmtCompact(look.yearProjection), confidence: Math.round(look.confidence) },
      action: k.budgetYtdGapPct < 0
        ? "Reprojetar o forecast do trimestre, repriorizar os contratos com maior probabilidade de fechamento e revisar metas por responsável comercial."
        : "Travar o excedente em expansão de contratos recorrentes antes do encerramento do ciclo orçamentário.",
      owner: "CFO / Controladoria",
      horizon: "Fechamento do ano",
      severity: k.budgetYtdGapPct < -8 ? "critico" : k.budgetYtdGapPct < 0 ? "atencao" : "positivo",
    },

    margem: {
      title: "Margem de contribuição e resultado",
      reading: `A margem de contribuição está em ${fmtPctAbs(k.contributionPct)} e o EBITDA em ${fmtPctAbs(k.ebitdaPct)}. A diferença entre as duas é o rateio de estrutura — quanto maior a distância, maior o peso do custo fixo sobre o resultado.`,
      drivers: [
        { label: "Margem bruta", value: fmtPctAbs(k.grossMarginPct) },
        { label: "CPV", value: fmtPctAbs(ue.cpv * 100) },
        { label: "LTV / CAC", value: `${ue.ltvCac.toFixed(1)}x` },
      ],
      forecast: { label: "Margem projetada", value: fmtPctAbs(k.contributionPct + (look.momentum > 0 ? 0.8 : -1.1)), confidence: 82 },
      action: "Priorizar recomposição de preço nos produtos de alta receita e baixa margem antes de cortar custo direto — desconto concedido é a maior fonte de erosão de margem do grupo.",
      owner: "Comitê de pricing",
      horizon: "1 trimestre",
      severity: k.contributionPct < 45 ? "atencao" : "positivo",
    },

    risco: {
      title: "Receita em risco e retenção",
      reading: `${fmtCompact(k.revenueAtRisk)} de receita contratada vence nos próximos 180 dias com negociação não iniciada ou probabilidade abaixo de 50%. O NRR de ${fmtPctAbs(k.nrr)} indica que a expansão da base ainda não compensa contração e churn.`,
      drivers: [
        { label: "Churn 12 meses", value: fmtPctAbs(k.churnRate12m) },
        { label: "Taxa de renovação", value: fmtPctAbs(k.renewalRate) },
        { label: "Motivo dominante", value: ch.byReason[0]?.label ?? "—" },
      ],
      forecast: { label: "Renovação ponderada", value: fmtCompact(rr.forecast), confidence: 88 },
      action: "Abrir plano de defesa das contas com valor alto, probabilidade abaixo de 50% e menos de 60 dias para o vencimento; atribuir próxima ação, responsável e prazo a cada contrato.",
      owner: "Diretoria comercial",
      horizon: "180 dias",
      severity: k.revenueAtRisk > k.revenueYtd * 0.1 ? "critico" : "atencao",
    },

    concentracao: {
      title: "Concentração da carteira",
      reading: `Os 10 maiores clientes respondem por ${fmtPctAbs(con.top10Share)} da receita e ${con.clientsFor80} contas concentram 80% do faturamento. O índice HHI está em ${Math.round(con.hhi)} — acima de 1.500 indica dependência relevante de poucas contas.`,
      drivers: [
        { label: "Top 5", value: fmtPctAbs(con.top5Share) },
        { label: "Clientes multi-unidade", value: String(con.multiUnitClients) },
        { label: "Clientes de triênio", value: String(con.trienioClients) },
      ],
      forecast: { label: "Potencial de diluição", value: fmtCompact(k.revenueYtd * 0.11), confidence: 72 },
      action: "Definir teto de exposição por conta e acelerar o pipeline de contas médias; usar cross-sell entre unidades para transformar cliente de uma unidade em cliente de grupo.",
      owner: "Comercial Grupo",
      horizon: "2 trimestres",
      severity: con.top10Share > 60 ? "critico" : con.top10Share > 45 ? "atencao" : "positivo",
    },

    caixa: {
      title: "Contas a receber e caixa",
      reading: `${fmtCompact(ar.open)} em aberto, sendo ${fmtCompact(ar.overdue)} vencidos (${fmtPctAbs(ar.overdueRate)} da carteira). O DSO está em ${Math.round(ar.dso)} dias e ${fmtPctAbs(ar.operationalShare)} dos atrasos têm causa operacional — nota fiscal, pedido de compra ou aceite pendente.`,
      drivers: [
        { label: "Atraso médio", value: `${Math.round(ar.avgDelay)} dias` },
        { label: "Provisão para perdas", value: fmtCompact(ar.provision) },
        { label: "Promessas de pagamento", value: fmtCompact(ar.promises) },
      ],
      forecast: { label: "Entrada prevista 90 dias", value: fmtCompact(ar.expected.slice(d.currentMonth + 1, d.currentMonth + 4).reduce((s, v) => s + v, 0)), confidence: 79 },
      action: "Separar a fila de cobrança em trilha operacional (resolver documento) e trilha financeira (renegociar), com responsável e prazo definidos por título prioritário.",
      owner: "Financeiro / Controladoria",
      horizon: "90 dias",
      severity: ar.overdueRate > 18 ? "critico" : ar.overdueRate > 10 ? "atencao" : "positivo",
    },
  };
}

/* ------------------------------------------------------------ briefing do dia */

export interface DailyItem {
  kind: "decisao" | "vencimento" | "caixa" | "conta" | "marco";
  title: string;
  detail: string;
  value?: string;
  owner: string;
  when: string;
  tone: "critico" | "atencao" | "oportunidade" | "positivo";
}

/** O que o CEO precisa saber e decidir hoje — sem abrir nenhum outro painel. */
export function dailyBriefing(d: Dataset, scope: Scope): { items: DailyItem[]; summary: string } {
  const m = d.currentMonth;
  const k = headline(d, scope);
  const rr = renewalStats(d, scope);
  const ar = arStats(d, scope);
  const look = revenueOutlook(d, scope, 3);
  const con = concentration(d, scope);
  const items: DailyItem[] = [];
  const clientMap = new Map(d.clients.map((c) => [c.id, c]));

  // 1. decisao do dia — maior valor em jogo
  const topRisk = rr.pipeline
    .filter((c) => c.renewalProb < 0.5 && c.endMonth <= m + 2)
    .sort((a, b) => b.value - a.value)[0];
  if (topRisk) {
    const cl = clientMap.get(topRisk.clientId)!;
    items.push({
      kind: "decisao",
      title: `Ligar para ${cl.name} antes do fim da semana`,
      detail: `Contrato de ${fmtCompact(topRisk.value)} vence em ${Math.max(0, (topRisk.endMonth - m) * 30)} dias com probabilidade de ${Math.round(topRisk.renewalProb * 100)}%. Estágio atual: ${topRisk.stage.toLowerCase()}. É a maior exposição individual da janela.`,
      value: fmtCompact(topRisk.value),
      owner: topRisk.owner,
      when: "Esta semana",
      tone: "critico",
    });
  }

  // 2. vencimentos dos proximos 30 dias
  const b30 = rr.buckets[0];
  if (b30 && b30.count > 0) {
    items.push({
      kind: "vencimento",
      title: `${b30.count} contratos vencem em 30 dias`,
      detail: `${fmtCompact(b30.value)} de receita contratada precisa ser defendida no mês. ${b30.contracts.filter((c) => c.stage === "Não iniciado").length} ainda não têm negociação aberta — cada dia sem contato reduz a probabilidade de renovação.`,
      value: fmtCompact(b30.value),
      owner: "Diretoria comercial",
      when: "30 dias",
      tone: b30.contracts.filter((c) => c.stage === "Não iniciado").length > 0 ? "atencao" : "positivo",
    });
  }

  // 3. caixa dos proximos 30 dias
  const in30 = ar.expected[m + 1] ?? 0;
  items.push({
    kind: "caixa",
    title: `${fmtCompact(in30)} previstos de entrada no próximo mês`,
    detail: `Contra ${fmtCompact(ar.overdue)} já vencidos na carteira. ${fmtPctAbs(ar.operationalShare)} dos atrasos são documentais e podem ser destravados sem negociação comercial — é o ganho de caixa mais rápido disponível hoje.`,
    value: fmtCompact(in30),
    owner: "Financeiro",
    when: "30 dias",
    tone: ar.overdueRate > 15 ? "atencao" : "positivo",
  });

  // 4. maior devedor
  const debtor = ar.topDebtors[0];
  if (debtor) {
    items.push({
      kind: "conta",
      title: `${debtor.name} — ${fmtCompact(debtor.overdue)} vencidos`,
      detail: `Pior atraso de ${debtor.worstDelay} dias em ${debtor.titles} títulos. Antes de qualquer nova proposta comercial para esta conta, o financeiro precisa validar a exposição.`,
      value: fmtCompact(debtor.overdue),
      owner: "Financeiro / Comercial",
      when: "Imediato",
      tone: debtor.worstDelay > 90 ? "critico" : "atencao",
    });
  }

  // 5. marco positivo
  items.push({
    kind: "marco",
    title: `Projeção de ${fmtCompact(look.forecast[0])} para ${look.labels[0]}`,
    detail: `Momentum de ${fmtPctAbs(look.momentum)} nos últimos 6 meses e ${con.multiUnitClients} clientes já comprando de mais de uma unidade. O fechamento do ano projeta ${fmtCompact(look.yearProjection)}.`,
    value: fmtCompact(look.forecast[0]),
    owner: "CEO",
    when: "Próximo mês",
    tone: look.momentum >= 0 ? "positivo" : "atencao",
  });

  const summary = `Hoje o grupo tem ${fmtCompact(k.revenueAtRisk)} de receita em risco, ${fmtCompact(ar.overdue)} vencidos em carteira e ${fmtCompact(look.forecast[0])} projetados para o próximo mês. As decisões abaixo concentram a maior parte do valor em jogo nas próximas quatro semanas.`;

  return { items, summary };
}
