export type UnitId = "forum" | "instituto" | "distrito" | "invest";

export interface Unit {
  id: UnitId;
  name: string;
  short: string;
  nature: string;
  color: string;
  site: string;
  leader: string;
}

export type RevenueKind = "recorrente" | "pontual";

export interface Product {
  id: string;
  unit: UnitId;
  name: string;
  line: string;
  kind: RevenueKind;
  listPrice: number;
  directCostRate: number;
  allocRate: number;
  commissionRate: number;
}

export type Segment = "Enterprise" | "Corporate" | "Mid-Market" | "Startup" | "Governo";
export type Porte = "Grande" | "Médio" | "Pequeno";

export interface Client {
  id: string;
  name: string;
  group: string;
  sector: string;
  segment: Segment;
  porte: Porte;
  units: UnitId[];
  sinceMonth: number;
  trienio: boolean;
  nps: number;
  usage: number;
  paymentScore: number;
  relationship: number;
}

export type RenewalStage =
  | "Não iniciado"
  | "Em contato"
  | "Em negociação"
  | "Proposta enviada"
  | "Confirmado verbalmente"
  | "Assinado"
  | "Perdido"
  | "Postergado";

export type RenewalOutcome = "integral" | "expansão" | "redução" | "parcial" | "perdido" | "pendente";

export interface Contract {
  id: string;
  clientId: string;
  unit: UnitId;
  productId: string;
  kind: RevenueKind;
  listValue: number;
  value: number;
  discountPct: number;
  courtesyCost: number;
  startMonth: number;
  endMonth: number;
  owner: string;
  stage: RenewalStage;
  outcome: RenewalOutcome;
  priorValue: number;
  renewalProb: number;
  negotiationStartedDaysBefore: number | null;
  cycleDays: number | null;
  channel: SalesChannel;
  isNewBusiness: boolean;
  nextAction: string;
  nextActionDue: number;
}

export type SalesChannel = "Comercial" | "Marketing" | "Indicação" | "Parceiro" | "Evento";

export type ChurnReason =
  | "Preço"
  | "Corte de budget"
  | "Insatisfação"
  | "Baixa utilização"
  | "Troca de fornecedor"
  | "Mudança de estratégia"
  | "Troca de interlocutor";

export interface ChurnEvent {
  month: number;
  unit: UnitId;
  clientId: string;
  productId: string;
  lostRevenue: number;
  reason: ChurnReason;
  segment: Segment;
  porte: Porte;
}

export interface MonthlyFact {
  month: number;
  unit: UnitId;
  productId: string;
  revenue: number;
  recurring: number;
  budget: number;
  directCost: number;
  indirectCost: number;
  variableCost: number;
  discounts: number;
  courtesies: number;
  units: number;
}

export type ArStatus =
  | "A vencer"
  | "Vencido"
  | "Parcial"
  | "Renegociado"
  | "Contestado"
  | "Provisionado"
  | "Recebido";

export type ArReason =
  | "Fluxo interno do cliente"
  | "Divergência de NF"
  | "Ausência de PO"
  | "Entrega não reconhecida"
  | "Contestação comercial"
  | "Falta de budget"
  | "Dificuldade financeira"
  | "Falha operacional interna";

export interface ArTitle {
  id: string;
  clientId: string;
  unit: UnitId;
  productId: string;
  amount: number;
  received: number;
  issueMonth: number;
  dueMonth: number;
  dueOffsetDays: number;
  status: ArStatus;
  daysLate: number;
  reason: ArReason | null;
  operational: boolean;
  owner: string;
  promise: number | null;
  nextAction: string;
}

export interface MarketingFact {
  month: number;
  unit: UnitId;
  channel: string;
  cost: number;
  leads: number;
  mqls: number;
  opportunities: number;
  wonNew: number;
  revenueGenerated: number;
  revenueInfluenced: number;
}

export interface Initiative {
  id: string;
  unit: UnitId;
  name: string;
  type: "Evento" | "Programa" | "Projeto" | "Espaço";
  month: number;
  contracted: number;
  realized: number;
  plannedCost: number;
  actualCost: number;
  capacity: number;
  occupancy: number;
  breakEvenRevenue: number;
  priorEditionResult: number;
}

export interface StartupCredit {
  id: string;
  name: string;
  cohort: string;
  granted: number;
  usedForum: number;
  usedDistrito: number;
  usedInstituto: number;
  stage: string;
  traction: number;
  monthsActive: number;
}

export interface Dataset {
  months: string[];
  units: Unit[];
  products: Product[];
  clients: Client[];
  contracts: Contract[];
  facts: MonthlyFact[];
  churn: ChurnEvent[];
  ar: ArTitle[];
  marketing: MarketingFact[];
  initiatives: Initiative[];
  credits: StartupCredit[];
  currentMonth: number;
  asOf: string;
}
