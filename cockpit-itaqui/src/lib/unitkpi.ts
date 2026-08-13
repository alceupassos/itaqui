import {
  arStats, churnStats, clientTable, concentration, headline, monthlyMargin, monthlyRecurring,
  monthlyRevenue, productTable, renewalStats, sumRange, unitEconomics, defaultWin, type Win,
} from "./analytics";
import { PRODUCT_MAP } from "./data";
import { holtWinters, linearTrend } from "./forecast";
import { fmtCompact, fmtPctAbs } from "./format";
import type { Dataset, UnitId } from "./types";

export interface UnitMetric {
  label: string;
  value: string;
  raw: number;
  hint?: string;
  tone?: "up" | "down" | "neutral" | "warn";
  series?: number[];
  target?: number;
}

export interface UnitSignal {
  label: string;
  now: number;
  projected: number;
  unit: string;
  confidence: number;
  direction: "up" | "down" | "flat";
  note: string;
}

export interface UnitDossier {
  id: UnitId;
  headline: string;
  thesis: string;
  drivers: string[];
  fundamentals: UnitMetric[];
  signals: UnitSignal[];
  watchlist: { label: string; value: string; severity: "critico" | "atencao" | "ok" }[];
  playbook: { title: string; detail: string; owner: string; horizon: string }[];
}

const dir = (v: number): "up" | "down" | "flat" => (v > 1.5 ? "up" : v < -1.5 ? "down" : "flat");

function forecastOf(series: number[], horizon = 3) {
  const hw = holtWinters(series, horizon, 12);
  return { next: hw.forecast[0], sum: hw.forecast.reduce((s, v) => s + v, 0), conf: hw.confidence };
}

export function buildDossier(d: Dataset, unit: UnitId, win?: Win): UnitDossier {
  const w = win ?? defaultWin(d);
  const m = d.currentMonth;
  const rev = monthlyRevenue(d, unit);
  const marg = monthlyMargin(d, unit);
  const { rec } = monthlyRecurring(d, unit);
  const kpi = headline(d, unit, w);
  const rr = renewalStats(d, unit, w);
  /**
   * A taxa que alimenta projeção é sempre a de doze meses, não a da janela.
   *
   * Duas razões, e a segunda só ficou visível agora. A primeira é semântica: a
   * nota do sinal diz "taxa histórica", e histórico de um mês não é histórico.
   * A segunda é que a taxa da janela pode não existir — quando nenhum contrato
   * venceu no período ela é `null`, e projetar receita a partir de ausência de
   * medição produziria zero com cara de previsão.
   */
  const rrHist = renewalStats(d, unit, defaultWin(d));
  const ch = churnStats(d, unit, w);
  const ar = arStats(d, unit, w);
  const con = concentration(d, unit, w);
  const ue = unitEconomics(d, unit, w);
  const prods = productTable(d, unit, w);
  const clients = clientTable(d, unit, w);
  /* "Edições no período" e "Turmas no período" contavam o dataset inteiro —
     trinta e um meses de iniciativas ao lado de uma receita de janela. Com o
     recorte, o ticket por participante e a ocupação passam a falar do mesmo
     período que a receita com que são comparados. */
  const inis = d.initiatives.filter((i) => i.unit === unit && i.month >= w.from && i.month <= w.to);
  const revWin = sumRange(rev, w.from, w.to);
  /* Séries de apoio (faísca, regressão) nunca encolhem abaixo de doze pontos:
     regressão sobre um ponto devolve inclinação zero e faísca de um ponto não
     desenha nada. O filtro manda nos números agregados, não no histórico que
     serve de contexto para eles. */
  const serieFrom = Math.max(0, w.to - Math.max(12, w.months) + 1);
  const fc = forecastOf(rev.slice(0, m + 1), 3);
  const trend = linearTrend(rev.slice(serieFrom, w.to + 1));

  /* A receita em risco é o pipeline dos próximos seis meses e não encolhe com o
     filtro; medi-la contra a receita de um mês jogaria toda unidade para
     "crítico". A base de comparação é a janela anualizada, como no churn. */
  const revAnualizada = revWin * (12 / Math.max(1, w.months));

  const commonWatch: UnitDossier["watchlist"] = [
    {
      label: "Receita em risco de renovação",
      value: fmtCompact(rr.atRisk),
      severity: rr.atRisk > revAnualizada * 0.12 ? "critico" : rr.atRisk > revAnualizada * 0.06 ? "atencao" : "ok",
    },
    {
      label: "Carteira vencida",
      value: `${fmtCompact(ar.overdue)} (${fmtPctAbs(ar.overdueRate)})`,
      severity: ar.overdueRate > 18 ? "critico" : ar.overdueRate > 10 ? "atencao" : "ok",
    },
    {
      label: "Concentração top 10",
      value: fmtPctAbs(con.top10Share),
      severity: con.top10Share > 62 ? "critico" : con.top10Share > 45 ? "atencao" : "ok",
    },
    {
      label: "Churn 12 meses",
      value: fmtPctAbs(ch.rate12m),
      severity: ch.rate12m > 16 ? "critico" : ch.rate12m > 10 ? "atencao" : "ok",
    },
  ];

  const baseSignals: UnitSignal[] = [
    {
      label: "Receita do próximo mês",
      now: rev[m], projected: fc.next, unit: "R$",
      confidence: Math.round(fc.conf), direction: dir(((fc.next - rev[m]) / (rev[m] || 1)) * 100),
      note: `Tendência linear de ${fmtCompact(trend.slope)} por mês (R² ${trend.r2.toFixed(2)}).`,
    },
    {
      label: "Renovação ponderada",
      now: rr.eligibleRevenue, projected: rr.forecast, unit: "R$",
      confidence: 84, direction: dir(((rr.forecast - rr.eligibleRevenue) / (rr.eligibleRevenue || 1)) * 100),
      note: `${rr.pipeline.filter((c) => c.stage === "Não iniciado").length} contratos ainda sem negociação iniciada.`,
    },
    {
      label: "Entrada de caixa (90 dias)",
      now: ar.open, projected: ar.expected.slice(m + 1, m + 4).reduce((s, v) => s + v, 0), unit: "R$",
      confidence: 79, direction: "flat",
      note: `DSO de ${Math.round(ar.dso)} dias, atraso médio de ${Math.round(ar.avgDelay)} dias.`,
    },
  ];

  /* O valor já vinha da janela; o rótulo e o YoY é que continuavam presos a doze
     meses e ao YTD — com o filtro em "Mês" o card mostrava a receita de um mês
     rotulada como 12m e comparada com o acumulado do ano anterior. */
  const commonFund: UnitMetric[] = [
    { label: `Receita · ${w.label.toLowerCase()}`, value: fmtCompact(revWin), raw: revWin, series: rev.slice(serieFrom, w.to + 1), hint: `${fmtPctAbs(kpi.revenueWindowYoY)} YoY` },
    { label: "Margem de contribuição", value: fmtPctAbs(kpi.contributionPct), raw: kpi.contributionPct, hint: `EBITDA ${fmtPctAbs(kpi.ebitdaPct)}`, tone: kpi.contributionPct > 45 ? "up" : "warn" },
    { label: "Receita recorrente", value: fmtPctAbs(kpi.recurringShare), raw: kpi.recurringShare, series: rec.slice(serieFrom, w.to + 1), hint: "previsibilidade de caixa" },
    { label: "LTV / CAC", value: `${ue.ltvCac.toFixed(1)}x`, raw: ue.ltvCac, hint: `payback ${ue.payback.toFixed(1)} meses`, tone: ue.ltvCac > 3 ? "up" : "warn" },
  ];

  switch (unit) {
    /* ------------------------------------------------------------ IT FORUM */
    case "forum": {
      const eventos = prods.filter((p) => p.line === "Eventos");
      const midia = prods.filter((p) => p.line === "Mídia");
      const intel = prods.filter((p) => p.line === "Inteligência");
      const sum = (arr: typeof prods) => arr.reduce((s, p) => s + p.revenue12, 0);
      const cotasMedia = eventos.length ? sum(eventos) / eventos.reduce((s, p) => s + p.clients, 0) : 0;
      const ocup = inis.length ? inis.reduce((s, i) => s + i.occupancy, 0) / inis.length : 0;
      return {
        id: unit,
        headline: "Mídia, dados e eventos — receita concentrada em cotas de patrocínio",
        thesis:
          "O IT Forum é o motor de receita do grupo e o principal ponto de entrada de clientes. A dependência de cotas de eventos torna a receita sazonal e concentrada; mídia sob demanda e plataforma de inteligência são as alavancas de recorrência.",
        drivers: [
          "Cotas vendidas por edição e ticket médio de patrocínio",
          "Taxa de renovação de patrocinadores entre edições",
          "Migração de mídia do pacote para venda avulsa (recorrência)",
          "Ocupação e margem por evento",
        ],
        fundamentals: [
          ...commonFund,
          { label: "Receita de eventos", value: fmtCompact(sum(eventos)), raw: sum(eventos), hint: `${fmtPctAbs((sum(eventos) / revWin) * 100)} do mix` },
          { label: "Receita de mídia", value: fmtCompact(sum(midia)), raw: sum(midia), hint: `${fmtPctAbs((sum(midia) / revWin) * 100)} do mix`, tone: "up" },
          { label: "Receita de inteligência", value: fmtCompact(sum(intel)), raw: sum(intel), hint: `${fmtPctAbs((sum(intel) / revWin) * 100)} do mix` },
          { label: "Ticket médio de cota", value: fmtCompact(cotasMedia), raw: cotasMedia, hint: "por patrocinador" },
          { label: "Ocupação média das edições", value: fmtPctAbs(ocup * 100), raw: ocup * 100, hint: `${inis.length} edições no período`, tone: ocup > 0.8 ? "up" : "warn" },
          { label: "Patrocinadores ativos", value: String(clients.length), raw: clients.length, hint: `${con.multiUnitClients} também compram de outra unidade` },
        ],
        signals: [
          ...baseSignals,
          {
            label: "Cotas a renovar na próxima edição",
            now: rr.buckets[2]?.value ?? 0, projected: (rr.buckets[2]?.value ?? 0) * ((rrHist.rateRevenue ?? 0) / 100),
            unit: "R$", confidence: 82, direction: dir((rrHist.rateRevenue ?? 0) - 75),
            note: `Taxa histórica de renovação de ${fmtPctAbs(rrHist.rateRevenue)} (12 meses) aplicada à janela de 90 dias.`,
          },
        ],
        watchlist: [
          ...commonWatch,
          {
            label: "Dependência de eventos no mix",
            value: fmtPctAbs((sum(eventos) / revWin) * 100),
            severity: sum(eventos) / revWin > 0.55 ? "atencao" : "ok",
          },
        ],
        playbook: [
          { title: "Antecipar renovação das cotas âncora", detail: "Contratos de cota com 90 dias ou menos e probabilidade abaixo de 50% concentram a maior parte da receita em risco da unidade. Abrir negociação com apresentação do resultado da edição anterior.", owner: "Diretoria de Mídia & Eventos", horizon: "90 dias" },
          { title: "Escalar mídia sob demanda", detail: "É o produto com melhor relação margem x crescimento e hoje ainda depende do pacote de eventos. Colocar como oferta autônoma na renovação de todos os patrocinadores.", owner: "Comercial IT Forum", horizon: "2 trimestres" },
          { title: "Blindar a plataforma de inteligência", detail: "Receita recorrente com margem alta e base pequena — cada conta adicionada eleva a previsibilidade da unidade inteira.", owner: "Produto / Dados", horizon: "1 trimestre" },
        ],
      };
    }

    /* ------------------------------------------------------- INSTITUTO */
    case "instituto": {
      const abertos = prods.filter((p) => p.line === "Programas abertos");
      const fechados = prods.filter((p) => p.line === "Programas fechados");
      const sum = (arr: typeof prods) => arr.reduce((s, p) => s + p.revenue12, 0);
      const turmas = inis.length;
      const ocup = turmas ? inis.reduce((s, i) => s + i.occupancy, 0) / turmas : 0;
      const alunos = inis.reduce((s, i) => s + Math.round(i.capacity * i.occupancy), 0);
      const ticket = alunos ? revWin / alunos : 0;
      const npsMed = clients.length ? clients.reduce((s, c) => s + c.client.nps, 0) / clients.length : 0;
      return {
        id: unit,
        headline: "Educação executiva — escala por turma, margem por ocupação",
        thesis:
          "O Instituto converte relacionamento do grupo em receita recorrente de formação. O resultado é função direta da ocupação das turmas: cada ponto de ocupação acima do ponto de equilíbrio cai quase integralmente na margem.",
        drivers: [
          "Ocupação das turmas vs. ponto de equilíbrio",
          "Mix entre programas abertos e fechados (in-company)",
          "Vagas oferecidas a clientes parceiros como porta de entrada",
          "Satisfação (NPS) como preditor de recompra e indicação",
        ],
        fundamentals: [
          ...commonFund,
          { label: "Programas abertos", value: fmtCompact(sum(abertos)), raw: sum(abertos), hint: `${fmtPctAbs((sum(abertos) / revWin) * 100)} do mix` },
          { label: "Programas fechados", value: fmtCompact(sum(fechados)), raw: sum(fechados), hint: `${fmtPctAbs((sum(fechados) / revWin) * 100)} do mix`, tone: "up" },
          { label: "Turmas no período", value: String(turmas), raw: turmas, hint: `${alunos} participantes` },
          { label: "Ocupação média", value: fmtPctAbs(ocup * 100), raw: ocup * 100, tone: ocup > 0.8 ? "up" : "warn", hint: "vs. capacidade contratada" },
          { label: "Ticket por participante", value: fmtCompact(ticket), raw: ticket },
          { label: "NPS médio da base", value: npsMed.toFixed(0), raw: npsMed, tone: npsMed > 60 ? "up" : "warn", hint: "preditor de recompra" },
        ],
        signals: [
          ...baseSignals,
          {
            label: "Matrículas projetadas (próxima turma)",
            now: alunos / Math.max(1, turmas),
            projected: (alunos / Math.max(1, turmas)) * (1 + (trend.slope > 0 ? 0.08 : -0.06)),
            unit: "alunos", confidence: 71, direction: trend.slope > 0 ? "up" : "down",
            note: "Projeção a partir da tendência de receita e da ocupação histórica das turmas.",
          },
        ],
        watchlist: [
          ...commonWatch,
          { label: "Turmas abaixo do ponto de equilíbrio", value: String(inis.filter((i) => i.realized < i.breakEvenRevenue).length), severity: inis.filter((i) => i.realized < i.breakEvenRevenue).length > 1 ? "atencao" : "ok" },
        ],
        playbook: [
          { title: "Fechar ocupação antes de abrir nova turma", detail: "Turmas abaixo do ponto de equilíbrio consomem a margem das turmas cheias. Definir gatilho mínimo de matrículas para confirmar abertura.", owner: "Diretoria Educacional", horizon: "Próximo ciclo" },
          { title: "Ativar vagas de parceiros não utilizadas", detail: "Vagas contratadas por clientes parceiros e não consumidas são receita reconhecida sem relacionamento gerado — e reduzem a chance de renovação.", owner: "Customer Success", horizon: "60 dias" },
          { title: "Empacotar in-company para contas Enterprise", detail: "Programas fechados têm ticket e margem superiores e usam a mesma estrutura docente dos abertos.", owner: "Comercial Instituto", horizon: "2 trimestres" },
        ],
      };
    }

    /* --------------------------------------------------------- DISTRITO */
    case "distrito": {
      const realEstate = prods.filter((p) => p.line === "Real estate");
      const residentes = prods.filter((p) => p.line === "Residentes");
      const espacos = prods.filter((p) => p.line === "Espaços" || p.line === "Comunidade");
      const sum = (arr: typeof prods) => arr.reduce((s, p) => s + p.revenue12, 0);
      const ocup = inis.length ? inis.reduce((s, i) => s + i.occupancy, 0) / inis.length : 0;
      // recorrente vinha de doze meses fixos e era dividido pela receita da
      // janela: com o filtro em "Mês" a base recorrente passava de 100% da receita
      const recorrente = sumRange(rec, w.from, w.to);
      return {
        id: unit,
        headline: "Território, comunidade e real estate — receita de ativo e de uso",
        thesis:
          "O Distrito combina receita não recorrente de alto valor (reservas) com receita recorrente de ocupação (residentes, espaços). A saúde da unidade se lê pela recorrência: quanto mais residentes e imersões, menos o resultado depende do calendário de vendas de reservas.",
        drivers: [
          "Velocidade de venda de reservas e time share",
          "Taxa de ocupação de escritórios e espaços",
          "Receita recorrente de empresas residentes",
          "Volume de imersões e eventos da comunidade",
        ],
        fundamentals: [
          ...commonFund,
          { label: "Real estate", value: fmtCompact(sum(realEstate)), raw: sum(realEstate), hint: `${fmtPctAbs((sum(realEstate) / revWin) * 100)} do mix` },
          { label: "Empresas residentes", value: fmtCompact(sum(residentes)), raw: sum(residentes), hint: "receita recorrente", tone: "up" },
          { label: "Espaços e comunidade", value: fmtCompact(sum(espacos)), raw: sum(espacos), hint: `${fmtPctAbs((sum(espacos) / revWin) * 100)} do mix` },
          { label: "Ocupação média dos espaços", value: fmtPctAbs(ocup * 100), raw: ocup * 100, tone: ocup > 0.75 ? "up" : "warn" },
          { label: `Base recorrente · ${w.label.toLowerCase()}`, value: fmtCompact(recorrente), raw: recorrente, hint: `${fmtPctAbs((recorrente / revWin) * 100)} da receita` },
          { label: "Contratos ativos", value: String(clients.reduce((s, c) => s + c.contracts, 0)), raw: clients.reduce((s, c) => s + c.contracts, 0), hint: `${clients.length} clientes` },
        ],
        signals: [
          ...baseSignals,
          {
            label: "Ocupação projetada (próximo trimestre)",
            now: ocup * 100, projected: Math.min(100, ocup * 100 * (trend.slope > 0 ? 1.06 : 0.96)),
            unit: "%", confidence: 74, direction: trend.slope > 0 ? "up" : "down",
            note: "Cada ponto de ocupação adicional cai quase integralmente na margem, pois o custo do espaço é fixo.",
          },
        ],
        watchlist: [
          ...commonWatch,
          { label: "Dependência de real estate", value: fmtPctAbs((sum(realEstate) / revWin) * 100), severity: sum(realEstate) / revWin > 0.45 ? "atencao" : "ok" },
        ],
        playbook: [
          { title: "Converter uso em contrato recorrente", detail: "Empresas que hoje usam o espaço para imersões pontuais são a base natural para contratos de residente — receita previsível sobre custo fixo já existente.", owner: "Diretoria de Operações", horizon: "2 trimestres" },
          { title: "Preencher janelas ociosas de agenda", detail: "Ocupação abaixo de 75% em qualquer trimestre indica capacidade paga e não vendida; usar eventos da comunidade IT Forum para preencher.", owner: "Operações / Comunidade", horizon: "Contínuo" },
          { title: "Escalonar time share dos fundadores", detail: "Transforma venda pontual de reserva em fluxo recorrente e amplia a comunidade proprietária do território.", owner: "Real Estate", horizon: "1 ano" },
        ],
      };
    }

    /* ----------------------------------------------------------- INVEST */
    default: {
      const credits = d.credits;
      const granted = credits.reduce((s, c) => s + c.granted, 0);
      const used = credits.reduce((s, c) => s + c.usedForum + c.usedDistrito + c.usedInstituto, 0);
      const burn = (used / (granted || 1)) * 100;
      const circulado = used;
      const ativas = credits.filter((c) => c.monthsActive <= 24).length;
      const tracao = credits.length ? credits.reduce((s, c) => s + c.traction, 0) / credits.length : 0;
      return {
        id: unit,
        headline: "Startups — créditos que circulam receita dentro do próprio ecossistema",
        thesis:
          "O IT Invest não é apenas um centro de custo de aceleração: cada real de crédito consumido vira receita reconhecida em outra unidade do grupo. A leitura correta da unidade é a velocidade de consumo dos créditos e a tração das startups que os consomem.",
        drivers: [
          "Velocidade de consumo dos créditos concedidos",
          "Receita circulada para IT Forum, Distrito e Instituto",
          "Tração das startups do portfólio",
          "Conversão de startup acelerada em cliente pagante",
        ],
        fundamentals: [
          ...commonFund,
          { label: "Créditos concedidos", value: fmtCompact(granted), raw: granted, hint: `${credits.length} startups` },
          { label: "Créditos consumidos", value: fmtCompact(used), raw: used, hint: `${burn.toFixed(0)}% do total`, tone: burn > 55 ? "up" : "warn" },
          { label: "Receita circulada no grupo", value: fmtCompact(circulado), raw: circulado, hint: "vira receita em outras unidades", tone: "up" },
          { label: "Startups ativas", value: String(ativas), raw: ativas, hint: "até 24 meses de programa" },
          { label: "Tração média do portfólio", value: tracao.toFixed(0), raw: tracao, tone: tracao > 55 ? "up" : "warn", hint: "índice interno 0-100" },
          { label: "Saldo de créditos", value: fmtCompact(granted - used), raw: granted - used, hint: "capacidade ainda não ativada" },
        ],
        signals: [
          ...baseSignals,
          {
            label: "Consumo de créditos (próximo trimestre)",
            now: used, projected: used + (used / Math.max(1, credits.reduce((s, c) => s + c.monthsActive, 0) / credits.length)) * 3,
            unit: "R$", confidence: 76, direction: "up",
            note: "Projeção pela velocidade média de consumo por startup ativa.",
          },
        ],
        watchlist: [
          ...commonWatch,
          { label: "Créditos ociosos", value: fmtCompact(granted - used), severity: (granted - used) / granted > 0.6 ? "atencao" : "ok" },
        ],
        playbook: [
          { title: "Acelerar consumo dos créditos parados", detail: "Crédito concedido e não consumido é capacidade instalada ociosa nas outras três unidades — sem consumo não há receita circulada nem relacionamento construído.", owner: "Diretoria de Investimentos", horizon: "1 trimestre" },
          { title: "Converter startups de alta tração em clientes", detail: "Startups com tração acima de 70 já têm perfil de compra: migrar de crédito para contrato pago antes do fim do programa.", owner: "Comercial Grupo", horizon: "2 trimestres" },
          { title: "Usar a Estufa como pipeline do Distrito", detail: "Startups graduadas são candidatas naturais a empresas residentes, transformando aceleração em receita recorrente.", owner: "IT Invest / Distrito", horizon: "Contínuo" },
        ],
      };
    }
  }
}
