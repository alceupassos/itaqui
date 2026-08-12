import type {
  ArReason, ArStatus, ArTitle, ChurnEvent, ChurnReason, Client, Contract, Dataset, Initiative,
  MarketingFact, MonthlyFact, Porte, Product, RenewalOutcome, RenewalStage, SalesChannel,
  Segment, StartupCredit, Unit, UnitId,
} from "./types";
import { between, gauss, intBetween, pick, rng } from "./seed";

export const UNITS: Unit[] = [
  { id: "forum", name: "IT Forum", short: "FORUM", nature: "Mídia, dados e eventos", color: "var(--color-lime)", site: "itforum.com.br", leader: "Diretoria de Mídia & Eventos" },
  { id: "instituto", name: "Instituto Itaqui", short: "INSTITUTO", nature: "Educação executiva e pesquisa", color: "var(--color-instituto)", site: "institutoitaqui.com.br", leader: "Diretoria Educacional" },
  { id: "distrito", name: "Distrito Itaqui", short: "DISTRITO", nature: "Comunidade, real estate e espaços", color: "var(--color-distrito)", site: "distritoitaqui.com.br", leader: "Diretoria de Operações" },
  { id: "invest", name: "IT Invest", short: "INVEST", nature: "Desenvolvimento e conexão de startups", color: "var(--color-invest)", site: "itinvest.com.br", leader: "Diretoria de Investimentos" },
];

export const UNIT_MAP: Record<UnitId, Unit> = Object.fromEntries(UNITS.map((u) => [u.id, u])) as Record<UnitId, Unit>;

export const PRODUCTS: Product[] = [
  // IT Forum
  { id: "f-cotas-trancoso", unit: "forum", name: "Cotas IT Forum Trancoso", line: "Eventos", kind: "pontual", listPrice: 620_000, directCostRate: 0.44, allocRate: 0.09, commissionRate: 0.05 },
  { id: "f-cotas-forte", unit: "forum", name: "Cotas IT Forum Praia do Forte", line: "Eventos", kind: "pontual", listPrice: 430_000, directCostRate: 0.47, allocRate: 0.09, commissionRate: 0.05 },
  { id: "f-namata", unit: "forum", name: "Ativações Na Mata", line: "Eventos", kind: "pontual", listPrice: 185_000, directCostRate: 0.52, allocRate: 0.08, commissionRate: 0.04 },
  { id: "f-midia-pacote", unit: "forum", name: "Mídia no pacote de eventos", line: "Mídia", kind: "recorrente", listPrice: 240_000, directCostRate: 0.22, allocRate: 0.11, commissionRate: 0.06 },
  { id: "f-midia-demanda", unit: "forum", name: "Mídia sob demanda", line: "Mídia", kind: "pontual", listPrice: 96_000, directCostRate: 0.26, allocRate: 0.10, commissionRate: 0.06 },
  { id: "f-plataforma", unit: "forum", name: "Plataforma de Inteligência", line: "Inteligência", kind: "recorrente", listPrice: 168_000, directCostRate: 0.19, allocRate: 0.14, commissionRate: 0.05 },
  { id: "f-adhoc", unit: "forum", name: "Estudos e dados ad hoc", line: "Inteligência", kind: "pontual", listPrice: 132_000, directCostRate: 0.34, allocRate: 0.11, commissionRate: 0.05 },
  { id: "f-premiacoes", unit: "forum", name: "Visibilidade em premiações", line: "Inteligência", kind: "pontual", listPrice: 88_000, directCostRate: 0.30, allocRate: 0.10, commissionRate: 0.05 },
  // Instituto Itaqui
  { id: "i-filosofia", unit: "instituto", name: "Filosofia da TecnologIA", line: "Programas abertos", kind: "pontual", listPrice: 38_000, directCostRate: 0.41, allocRate: 0.13, commissionRate: 0.03 },
  { id: "i-negocios", unit: "instituto", name: "Negócios e TecnologIA", line: "Programas abertos", kind: "pontual", listPrice: 44_000, directCostRate: 0.39, allocRate: 0.13, commissionRate: 0.03 },
  { id: "i-vagas-parceiro", unit: "instituto", name: "Vagas para clientes parceiros", line: "Programas abertos", kind: "recorrente", listPrice: 27_000, directCostRate: 0.46, allocRate: 0.12, commissionRate: 0.02 },
  { id: "i-virada", unit: "instituto", name: "Virada Tech (fechado)", line: "Programas fechados", kind: "pontual", listPrice: 210_000, directCostRate: 0.43, allocRate: 0.11, commissionRate: 0.04 },
  { id: "i-incompany", unit: "instituto", name: "Programa in-company sob demanda", line: "Programas fechados", kind: "pontual", listPrice: 165_000, directCostRate: 0.45, allocRate: 0.11, commissionRate: 0.04 },
  { id: "i-pesquisa", unit: "instituto", name: "Centro de Pesquisa", line: "Pesquisa", kind: "recorrente", listPrice: 74_000, directCostRate: 0.36, allocRate: 0.15, commissionRate: 0.02 },
  // Distrito Itaqui
  { id: "d-reservas", unit: "distrito", name: "Real estate — reservas família", line: "Real estate", kind: "pontual", listPrice: 1_450_000, directCostRate: 0.55, allocRate: 0.07, commissionRate: 0.06 },
  { id: "d-timeshare", unit: "distrito", name: "Time share fundadores", line: "Real estate", kind: "recorrente", listPrice: 320_000, directCostRate: 0.38, allocRate: 0.09, commissionRate: 0.05 },
  { id: "d-residentes", unit: "distrito", name: "Empresas residentes (escritório)", line: "Residentes", kind: "recorrente", listPrice: 186_000, directCostRate: 0.31, allocRate: 0.14, commissionRate: 0.03 },
  { id: "d-imersoes", unit: "distrito", name: "Imersões e offsites corporativos", line: "Espaços", kind: "pontual", listPrice: 128_000, directCostRate: 0.49, allocRate: 0.12, commissionRate: 0.04 },
  { id: "d-comunidade", unit: "distrito", name: "Espaço para eventos da comunidade", line: "Comunidade", kind: "recorrente", listPrice: 62_000, directCostRate: 0.44, allocRate: 0.16, commissionRate: 0.02 },
  { id: "d-hospitalidade", unit: "distrito", name: "Hospitalidade e experiências", line: "Espaços", kind: "pontual", listPrice: 54_000, directCostRate: 0.58, allocRate: 0.11, commissionRate: 0.03 },
  // IT Invest
  { id: "v-creditos-forum", unit: "invest", name: "Créditos aplicados em IT Forum", line: "Créditos", kind: "pontual", listPrice: 145_000, directCostRate: 0.33, allocRate: 0.12, commissionRate: 0.02 },
  { id: "v-estufa", unit: "invest", name: "Estufa — espaço no Distrito", line: "Aceleração", kind: "recorrente", listPrice: 78_000, directCostRate: 0.36, allocRate: 0.15, commissionRate: 0.02 },
  { id: "v-cursos", unit: "invest", name: "Créditos em cursos do Instituto", line: "Créditos", kind: "pontual", listPrice: 52_000, directCostRate: 0.40, allocRate: 0.13, commissionRate: 0.02 },
  { id: "v-matchmaking", unit: "invest", name: "Matchmaking corporativo", line: "Conexão", kind: "recorrente", listPrice: 118_000, directCostRate: 0.27, allocRate: 0.16, commissionRate: 0.04 },
];

export const PRODUCT_MAP: Record<string, Product> = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));

const SECTORS = ["Serviços Financeiros", "Varejo", "Indústria", "Telecom", "Saúde", "Agronegócio", "Energia", "Tecnologia", "Logística", "Educação", "Seguros", "Bens de Consumo"] as const;
const SEGMENTS: Segment[] = ["Enterprise", "Corporate", "Mid-Market", "Startup", "Governo"];
const OWNERS = ["Marina Rocha", "Rafael Prado", "Camila Duarte", "Thiago Bastos", "Letícia Nogueira", "André Vasques", "Paula Kruger"];
const CHANNELS: SalesChannel[] = ["Comercial", "Marketing", "Indicação", "Parceiro", "Evento"];
const CHURN_REASONS: ChurnReason[] = ["Preço", "Corte de budget", "Insatisfação", "Baixa utilização", "Troca de fornecedor", "Mudança de estratégia", "Troca de interlocutor"];
const AR_REASONS: ArReason[] = ["Fluxo interno do cliente", "Divergência de NF", "Ausência de PO", "Entrega não reconhecida", "Contestação comercial", "Falta de budget", "Dificuldade financeira", "Falha operacional interna"];
const MKT_CHANNELS = ["Newsletter", "Site / SEO", "Redes sociais", "Mídia paga", "Eventos próprios", "Base / CRM"];

const PREFIX = ["Vetor", "Aurora", "Meridian", "Cortex", "Atlas", "Nimbus", "Solaris", "Vértice", "Boreal", "Kairós", "Órion", "Helix", "Prisma", "Zenith", "Quantum", "Fluxo", "Âmbar", "Nexo", "Verde", "Titan", "Ápice", "Delta", "Sigma", "Rumo", "Norte", "Farol", "Ponte", "Raiz", "Onda", "Íris"];
const SUFFIX = ["Tecnologia", "Group", "Holding", "Sistemas", "Digital", "Partners", "Ventures", "Solutions", "Brasil", "Corp", "Labs", "Participações"];

const MONTH_LABELS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function buildMonths(startYear: number, startMonth: number, count: number) {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const m = (startMonth + i) % 12;
    const y = startYear + Math.floor((startMonth + i) / 12);
    out.push(`${MONTH_LABELS[m]}/${String(y).slice(2)}`);
  }
  return out;
}

/** Sazonalidade por unidade (12 meses, indice 0 = janeiro). */
const SEASON: Record<UnitId, number[]> = {
  forum: [0.58, 0.72, 0.94, 1.06, 1.18, 1.42, 0.82, 0.9, 1.28, 1.34, 1.16, 0.6],
  instituto: [0.62, 0.96, 1.24, 1.12, 1.06, 0.88, 0.7, 1.14, 1.3, 1.18, 1.02, 0.78],
  distrito: [0.78, 0.86, 1.02, 1.1, 1.14, 1.06, 0.94, 1.02, 1.16, 1.2, 1.1, 0.82],
  invest: [0.84, 0.92, 1.06, 1.02, 1.08, 1.14, 0.96, 1.0, 1.12, 1.14, 1.04, 0.88],
};

const BASE_TREND: Record<UnitId, { base: number; growth: number }> = {
  forum: { base: 3_150_000, growth: 0.0092 },
  instituto: { base: 940_000, growth: 0.0161 },
  distrito: { base: 1_380_000, growth: 0.0128 },
  invest: { base: 470_000, growth: 0.0204 },
};

const PRODUCT_WEIGHT: Record<string, number> = {
  "f-cotas-trancoso": 0.26, "f-cotas-forte": 0.17, "f-namata": 0.08, "f-midia-pacote": 0.17,
  "f-midia-demanda": 0.08, "f-plataforma": 0.13, "f-adhoc": 0.07, "f-premiacoes": 0.04,
  "i-filosofia": 0.14, "i-negocios": 0.19, "i-vagas-parceiro": 0.16, "i-virada": 0.24,
  "i-incompany": 0.19, "i-pesquisa": 0.08,
  "d-reservas": 0.34, "d-timeshare": 0.12, "d-residentes": 0.26, "d-imersoes": 0.14,
  "d-comunidade": 0.07, "d-hospitalidade": 0.07,
  "v-creditos-forum": 0.38, "v-estufa": 0.21, "v-cursos": 0.15, "v-matchmaking": 0.26,
};

function buildDataset(): Dataset {
  const r = rng(20260731);
  const MONTHS = 31; // jan/24 .. jul/26
  const months = buildMonths(2024, 0, MONTHS);
  const currentMonth = MONTHS - 1;

  // ---------- clientes ----------
  const clients: Client[] = [];
  const nClients = 168;
  for (let i = 0; i < nClients; i++) {
    const name = `${pick(r, PREFIX)} ${pick(r, SUFFIX)}`;
    const segment = r() < 0.16 ? "Enterprise" : r() < 0.42 ? "Corporate" : r() < 0.7 ? "Mid-Market" : r() < 0.93 ? "Startup" : "Governo";
    const porte: Porte = segment === "Enterprise" ? "Grande" : segment === "Corporate" ? (r() < 0.6 ? "Grande" : "Médio") : segment === "Mid-Market" ? "Médio" : "Pequeno";
    const unitPool: UnitId[] = [];
    if (r() < 0.78) unitPool.push("forum");
    if (r() < 0.42) unitPool.push("instituto");
    if (r() < 0.33) unitPool.push("distrito");
    if (r() < 0.19) unitPool.push("invest");
    if (unitPool.length === 0) unitPool.push("forum");
    clients.push({
      id: `C${String(i + 1).padStart(3, "0")}`,
      name,
      group: r() < 0.18 ? `Grupo ${name.split(" ")[0]}` : name,
      sector: pick(r, SECTORS),
      segment,
      porte,
      units: unitPool,
      sinceMonth: intBetween(r, -34, currentMonth - 2),
      trienio: segment === "Enterprise" ? r() < 0.55 : r() < 0.16,
      nps: Math.round(between(r, 10, 92)),
      usage: Math.round(between(r, 18, 99)),
      paymentScore: Math.round(between(r, 32, 99)),
      relationship: Math.round(between(r, 25, 98)),
    });
  }
  const clientMap = new Map(clients.map((c) => [c.id, c]));

  // ---------- fatos mensais ----------

  /**
   * Quantiza em centavos antes de o número entrar no dataset.
   *
   * Math.pow, Math.log e Math.cos são "implementation-defined" no ECMAScript:
   * o padrão não exige arredondamento correto, então o V8 do Node e o do
   * navegador podem divergir no último bit. O dataset é gerado nos dois lados
   * (getDataset roda em componente cliente), essa diferença de 1e-9 atravessa o
   * motor analítico e reaparece como coordenada de SVG com o último dígito
   * diferente — que é exatamente o que o React acusa como erro de hidratação.
   *
   * Cortando na casa do centavo, os dois lados passam a partir do mesmo número.
   * Daí para frente só há +, -, * e /, que o IEEE 754 obriga a serem exatos —
   * então todo o resto do cockpit fica determinístico de graça.
   */
  const q = (n: number) => Math.round(n * 100) / 100;

  const facts: MonthlyFact[] = [];
  for (let m = 0; m < MONTHS; m++) {
    const cal = m % 12;
    for (const u of UNITS) {
      const t = BASE_TREND[u.id];
      const trend = t.base * Math.pow(1 + t.growth, m);
      const season = SEASON[u.id][cal];
      const shock = u.id === "forum" && m >= 26 ? 0.955 : 1; // desaceleracao recente no Forum
      const unitRevenue = trend * season * shock * (1 + gauss(r, 0.035));
      const prods = PRODUCTS.filter((p) => p.unit === u.id);
      for (const p of prods) {
        const w = PRODUCT_WEIGHT[p.id] ?? 1 / prods.length;
        const drift = p.id === "f-midia-demanda" ? 1 + m * 0.006 : p.id === "f-premiacoes" ? 1 - m * 0.0075 : p.id === "d-residentes" ? 1 + m * 0.0072 : p.id === "i-vagas-parceiro" ? 1 + m * 0.009 : 1;
        const revenue = Math.max(0, unitRevenue * w * drift * (1 + gauss(r, 0.07)));
        const recurring = p.kind === "recorrente" ? revenue * between(r, 0.86, 0.98) : revenue * between(r, 0, 0.08);
        const budget = revenue * between(r, 0.9, 1.16) * (m > currentMonth - 3 ? 1.04 : 1);
        const discountRate = between(r, 0.03, 0.17);
        const listGross = revenue / (1 - discountRate);
        facts.push({
          month: m,
          unit: u.id,
          productId: p.id,
          revenue: q(revenue),
          recurring: q(recurring),
          budget: q(budget),
          directCost: q(revenue * p.directCostRate * (1 + gauss(r, 0.06))),
          indirectCost: q(revenue * p.allocRate * 3.15 * (1 + gauss(r, 0.04))),
          variableCost: q(revenue * p.commissionRate),
          discounts: q(listGross - revenue),
          courtesies: q(revenue * between(r, 0.005, 0.043)),
          units: Math.max(1, Math.round(revenue / (p.listPrice / between(r, 3.2, 9)))),
        });
      }
    }
  }

  // ---------- contratos ----------
  const STAGES: RenewalStage[] = ["Não iniciado", "Em contato", "Em negociação", "Proposta enviada", "Confirmado verbalmente", "Assinado", "Perdido", "Postergado"];
  const contracts: Contract[] = [];
  let cid = 0;
  for (const c of clients) {
    for (const u of c.units) {
      const prods = PRODUCTS.filter((p) => p.unit === u);
      const n = intBetween(r, 1, u === "forum" ? 3 : 2);
      for (let k = 0; k < n; k++) {
        const p = pick(r, prods);
        const sizeFactor = c.segment === "Enterprise" ? between(r, 0.8, 1.5) : c.segment === "Corporate" ? between(r, 0.45, 0.95) : c.segment === "Mid-Market" ? between(r, 0.2, 0.6) : between(r, 0.06, 0.28);
        const listValue = p.listPrice * sizeFactor;
        const discountPct = between(r, 0.02, 0.28) * (c.segment === "Enterprise" ? 1.25 : 1);
        const value = listValue * (1 - discountPct);
        const start = intBetween(r, Math.max(0, c.sinceMonth), currentMonth);
        const term = p.kind === "recorrente" ? intBetween(r, 12, c.trienio ? 36 : 24) : intBetween(r, 3, 12);
        const end = start + term;
        const prob = Math.min(0.97, Math.max(0.04,
          0.16 + c.nps / 420 + c.usage / 460 + c.relationship / 500 + c.paymentScore / 620 - (discountPct > 0.2 ? 0.09 : 0) + gauss(r, 0.06)));
        const monthsToEnd = end - currentMonth;
        let stage: RenewalStage;
        if (monthsToEnd < 0) stage = r() < 0.82 ? "Assinado" : "Perdido";
        else if (monthsToEnd > 6) stage = "Não iniciado";
        else stage = pick(r, STAGES.slice(0, 6).concat(r() < 0.12 ? ["Postergado"] : []));
        let outcome: RenewalOutcome = "pendente";
        if (stage === "Assinado") outcome = r() < 0.46 ? "integral" : r() < 0.76 ? "expansão" : r() < 0.93 ? "redução" : "parcial";
        else if (stage === "Perdido") outcome = "perdido";
        const priorValue = outcome === "expansão" ? value * between(r, 0.68, 0.93) : outcome === "redução" ? value * between(r, 1.08, 1.42) : value * between(r, 0.96, 1.04);
        contracts.push({
          id: `CT${String(++cid).padStart(4, "0")}`,
          clientId: c.id,
          unit: u,
          productId: p.id,
          kind: p.kind,
          listValue: q(listValue),
          value: q(value),
          discountPct: q(discountPct),
          courtesyCost: q(value * between(r, 0.004, 0.052)),
          startMonth: start,
          endMonth: end,
          owner: pick(r, OWNERS),
          stage,
          outcome,
          priorValue: q(priorValue),
          renewalProb: q(prob),
          negotiationStartedDaysBefore: stage === "Não iniciado" ? null : Math.round(between(r, 12, 145)),
          cycleDays: stage === "Assinado" ? Math.round(between(r, 14, 118)) : null,
          channel: pick(r, CHANNELS),
          isNewBusiness: start > currentMonth - 12 && r() < 0.42,
          nextAction: pick(r, ["Agendar reunião de renovação", "Enviar proposta revisada", "Alinhar escopo com o patrocinador", "Validar budget do cliente", "Apresentar resultados da edição anterior", "Negociar condição de pagamento", "Escalar para diretoria"]),
          nextActionDue: currentMonth + intBetween(r, 0, 5),
        });
      }
    }
  }

  // ---------- churn ----------
  const churn: ChurnEvent[] = [];
  for (let m = 6; m <= currentMonth; m++) {
    for (const u of UNITS) {
      const n = u.id === "forum" ? (r() < 0.62 ? intBetween(r, 1, 2) : 0) : (r() < 0.34 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        const pool = clients.filter((c) => c.units.includes(u.id));
        const c = pick(r, pool);
        const prods = PRODUCTS.filter((p) => p.unit === u.id);
        const p = pick(r, prods);
        churn.push({
          month: m,
          unit: u.id,
          clientId: c.id,
          productId: p.id,
          lostRevenue: p.listPrice * between(r, 0.08, 0.72),
          reason: pick(r, CHURN_REASONS),
          segment: c.segment,
          porte: c.porte,
        });
      }
    }
  }

  // ---------- contas a receber ----------
  const AR_STATUS: ArStatus[] = ["A vencer", "Vencido", "Parcial", "Renegociado", "Contestado", "Provisionado"];
  const ar: ArTitle[] = [];
  let aid = 0;
  for (const ct of contracts) {
    const parcels = intBetween(r, 1, 6);
    for (let k = 0; k < parcels; k++) {
      const dueMonth = ct.startMonth + k + intBetween(r, 0, 2);
      if (dueMonth < currentMonth - 9 || dueMonth > currentMonth + 8) continue;
      const amount = ct.value / parcels;
      const overdue = dueMonth < currentMonth;
      const c = clientMap.get(ct.clientId)!;
      const willPay = c.paymentScore > between(r, 2, 52);
      let status: ArStatus = "A vencer";
      let daysLate = 0;
      let received = 0;
      if (overdue) {
        if (willPay) { status = "Recebido"; received = amount; }
        else {
          status = pick(r, AR_STATUS.slice(1));
          daysLate = (currentMonth - dueMonth) * 30 + intBetween(r, 1, 29);
          received = status === "Parcial" ? amount * between(r, 0.15, 0.7) : status === "Renegociado" ? amount * between(r, 0, 0.4) : 0;
        }
      }
      if (status === "Recebido" && r() < 0.30) continue; // mantem carteira enxuta
      ar.push({
        id: `AR${String(++aid).padStart(5, "0")}`,
        clientId: ct.clientId,
        unit: ct.unit,
        productId: ct.productId,
        amount,
        received,
        issueMonth: Math.max(0, dueMonth - 1),
        dueMonth,
        dueOffsetDays: intBetween(r, 1, 28),
        status,
        daysLate,
        reason: status === "A vencer" || status === "Recebido" ? null : pick(r, AR_REASONS),
        operational: status === "Contestado" || r() < 0.34,
        owner: pick(r, OWNERS),
        promise: daysLate > 0 && r() < 0.4 ? currentMonth + intBetween(r, 0, 2) : null,
        nextAction: pick(r, ["Ligar para o financeiro", "Reenviar NF corrigida", "Solicitar PO ao cliente", "Formalizar acordo de parcelamento", "Escalar para jurídico", "Confirmar promessa de pagamento", "Bloquear novas entregas"]),
      });
    }
  }

  // ---------- marketing ----------
  const marketing: MarketingFact[] = [];
  for (let m = 0; m < MONTHS; m++) {
    for (const u of UNITS) {
      for (const ch of MKT_CHANNELS) {
        const scale = u.id === "forum" ? 1 : u.id === "instituto" ? 0.55 : u.id === "distrito" ? 0.4 : 0.28;
        const chScale = ch === "Newsletter" ? 1.25 : ch === "Site / SEO" ? 1.1 : ch === "Mídia paga" ? 0.85 : ch === "Eventos próprios" ? 0.75 : ch === "Base / CRM" ? 0.9 : 1;
        const leads = Math.round(between(r, 40, 260) * scale * chScale * (1 + m * 0.006));
        const mqls = Math.round(leads * between(r, 0.16, 0.42));
        const opps = Math.round(mqls * between(r, 0.14, 0.38));
        const won = Math.round(opps * between(r, 0.1, 0.32));
        const cost = between(r, 9_000, 82_000) * scale * (ch === "Mídia paga" ? 2.4 : ch === "Newsletter" ? 0.5 : 1);
        const ticket = between(r, 42_000, 210_000) * scale;
        marketing.push({
          month: m, unit: u.id, channel: ch, cost, leads, mqls, opportunities: opps, wonNew: won,
          revenueGenerated: won * ticket,
          revenueInfluenced: won * ticket * between(r, 1.3, 3.1),
        });
      }
    }
  }

  // ---------- iniciativas (eventos / programas / projetos) ----------
  const INIT_DEFS: Array<[UnitId, string, Initiative["type"], number]> = [
    ["forum", "IT Forum Trancoso 2026", "Evento", 29],
    ["forum", "IT Forum Trancoso 2025", "Evento", 17],
    ["forum", "IT Forum Praia do Forte 2026", "Evento", 26],
    ["forum", "IT Forum Praia do Forte 2025", "Evento", 14],
    ["forum", "Na Mata — Edição Inverno", "Evento", 30],
    ["forum", "Prêmio IT Leaders 2026", "Projeto", 28],
    ["instituto", "Filosofia da TecnologIA — T7", "Programa", 29],
    ["instituto", "Negócios e TecnologIA — T9", "Programa", 30],
    ["instituto", "Virada Tech 2026", "Programa", 27],
    ["instituto", "Escola de Liderança — Turma 3", "Programa", 25],
    ["distrito", "Fase 2 — Reservas Mata Atlântica", "Projeto", 28],
    ["distrito", "Hub de Residentes — Ala Norte", "Espaço", 30],
    ["distrito", "Imersões Executivas Q2", "Projeto", 29],
    ["invest", "Estufa — Cohort 2026.1", "Programa", 28],
    ["invest", "Matchmaking Corporate Day", "Evento", 30],
  ];
  const initiatives: Initiative[] = INIT_DEFS.map(([unit, name, type, month], i) => {
    const contracted = between(r, 380_000, 3_400_000);
    const realized = contracted * between(r, 0.84, 1.09);
    const plannedCost = contracted * between(r, 0.42, 0.63);
    return {
      id: `IN${String(i + 1).padStart(3, "0")}`,
      unit, name, type, month,
      contracted, realized, plannedCost,
      actualCost: q(plannedCost * between(r, 0.9, 1.24)),
      capacity: Math.round(between(r, 80, 900)),
      occupancy: between(r, 0.52, 0.99),
      breakEvenRevenue: plannedCost * between(r, 1.02, 1.18),
      priorEditionResult: contracted * between(r, 0.2, 0.42),
    };
  });

  // ---------- creditos IT Invest ----------
  const STAGES_SU = ["Pré-seed", "Seed", "Série A", "Bootstrapped"];
  const credits: StartupCredit[] = Array.from({ length: 18 }, (_, i) => {
    const granted = 1_000_000;
    const uf = granted * between(r, 0.05, 0.46);
    const ud = granted * between(r, 0.02, 0.3);
    const ui = granted * between(r, 0.01, 0.22);
    return {
      id: `SU${String(i + 1).padStart(2, "0")}`,
      name: `${pick(r, PREFIX)}${pick(r, ["ly", "ai", "tech", "hub", "lab", "x"])}`,
      cohort: pick(r, ["2024.2", "2025.1", "2025.2", "2026.1"]),
      granted, usedForum: uf, usedDistrito: ud, usedInstituto: ui,
      stage: pick(r, STAGES_SU),
      traction: Math.round(between(r, 12, 97)),
      monthsActive: intBetween(r, 3, 26),
    };
  });

  return {
    months, units: UNITS, products: PRODUCTS, clients, contracts, facts, churn, ar, marketing,
    initiatives, credits, currentMonth, asOf: "31 de julho de 2026",
  };
}

let cached: Dataset | null = null;
export function getDataset(): Dataset {
  if (!cached) cached = buildDataset();
  return cached;
}
