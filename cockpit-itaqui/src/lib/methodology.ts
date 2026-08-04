import type { UnitId } from "./types";

/**
 * Documentação de definições e metodologia — entregável 4 do briefing.
 * Toda métrica exibida no cockpit tem aqui sua fórmula, fonte e critério,
 * para que a equipe interna possa auditar e manter a ferramenta.
 */

export interface Definition {
  term: string;
  meaning: string;
  criterion: string;
}

export interface Formula {
  metric: string;
  domain: string;
  formula: string;
  detail: string;
  where: string;
}

export interface Requirement {
  label: string;
  units: Record<UnitId, boolean>;
  where: string;
  note?: string;
}

export interface Source {
  name: string;
  covers: string;
  status: "conectado" | "planejado" | "a migrar";
  note: string;
}

export interface AccessProfile {
  role: string;
  scope: string;
  sees: string[];
  blocked: string[];
}

/* ------------------------------------------------------------------ definições compartilhadas */

export const DEFINITIONS: Definition[] = [
  {
    term: "Cliente",
    meaning: "Pessoa jurídica com pelo menos um contrato ativo ou encerrado há menos de 12 meses em qualquer unidade.",
    criterion: "Consolidado por CNPJ raiz. CNPJs do mesmo grupo econômico são agregados no campo Grupo para leitura de exposição e concentração.",
  },
  {
    term: "Grupo econômico",
    meaning: "Conjunto de CNPJs sob controle comum, tratados como uma única exposição de risco.",
    criterion: "Definido manualmente no cadastro. Evita leitura fragmentada de risco quando o mesmo grupo compra por várias empresas.",
  },
  {
    term: "Receita",
    meaning: "Valor de contrato reconhecido no período de competência, líquido de descontos concedidos.",
    criterion: "Não inclui impostos sobre venda. Cortesias e bonificações entram como custo, não como redução de receita.",
  },
  {
    term: "Receita recorrente",
    meaning: "Receita de contratos com renovação prevista: assinaturas, mensalidades, residentes, plataforma e vagas de parceiros.",
    criterion: "Eventos, programas fechados e reservas são classificados como receita pontual mesmo quando repetem entre anos.",
  },
  {
    term: "Produto",
    meaning: "Menor unidade comercializável com preço de tabela e estrutura de custo próprios.",
    criterion: "Agrupado em linha de serviço (ex.: Eventos, Mídia, Inteligência) e sempre pertencente a uma única unidade.",
  },
  {
    term: "Churn",
    meaning: "Cliente ou contrato que deixa de gerar receita no período por cancelamento, não renovação ou redução relevante de ticket.",
    criterion: "Redução acima de 30% do ticket anterior conta como churn parcial e entra no churn de receita, não no churn de logos.",
  },
  {
    term: "Contrato elegível para renovação",
    meaning: "Contrato com vencimento dentro da janela analisada (12 meses passados a 6 meses futuros).",
    criterion: "Contratos pontuais de edição única entram como elegíveis para a edição seguinte do mesmo evento ou programa.",
  },
  {
    term: "Título vencido",
    meaning: "Parcela com data de vencimento anterior à data de referência e saldo em aberto.",
    criterion: "Pagamentos parciais reduzem o saldo mas mantêm o título como vencido até a quitação integral.",
  },
];

/* ------------------------------------------------------------------ fórmulas */

export const FORMULAS: Formula[] = [
  {
    metric: "Variação YoY / MoM",
    domain: "Receita",
    formula: "(período atual − período comparável) ÷ |período comparável| × 100",
    detail: "MoM compara com o mês imediatamente anterior; YoY compara com o mesmo mês do ano anterior, neutralizando sazonalidade.",
    where: "Todos os hubs",
  },
  {
    metric: "Margem bruta",
    domain: "Rentabilidade",
    formula: "(receita − custos diretos) ÷ receita × 100",
    detail: "Custos diretos são os atribuíveis à entrega: produção, fornecedores, hospedagem, alimentação, locação, equipe temporária e materiais.",
    where: "Receita & Rentabilidade",
  },
  {
    metric: "Margem de contribuição",
    domain: "Rentabilidade",
    formula: "(receita − custos diretos − custos variáveis) ÷ receita × 100",
    detail: "Custos variáveis incluem comissão comercial. É o que sobra para cobrir custo fixo e gerar resultado.",
    where: "Receita & Rentabilidade",
  },
  {
    metric: "Resultado (EBITDA)",
    domain: "Rentabilidade",
    formula: "receita − custos diretos − custos variáveis − rateio de estrutura",
    detail: "O rateio de estrutura distribui despesas compartilhadas (administrativo, tecnologia, equipe corporativa, comunicação, manutenção).",
    where: "Receita & Rentabilidade",
  },
  {
    metric: "Critério de rateio",
    domain: "Custos",
    formula: "custo compartilhado × taxa de alocação do produto",
    detail: "Cada produto carrega uma taxa de alocação fixa e documentada, proporcional ao consumo de estrutura corporativa. A metodologia é única para as quatro unidades, evitando distorção na comparação entre elas.",
    where: "src/lib/data.ts · allocRate",
  },
  {
    metric: "CPV",
    domain: "Custos",
    formula: "custos diretos acumulados ÷ receita acumulada × 100",
    detail: "Custo dos produtos e serviços vendidos, com definição específica por natureza de unidade.",
    where: "Receita & Rentabilidade",
  },
  {
    metric: "Ponto de equilíbrio",
    domain: "Rentabilidade",
    formula: "custo total previsto ÷ (1 − taxa de custo variável)",
    detail: "Receita mínima para cobrir os custos da iniciativa. Exibido como percentual atingido por evento, turma ou projeto.",
    where: "Receita · páginas de unidade",
  },
  {
    metric: "Churn 12 meses",
    domain: "Retenção",
    formula: "eventos de churn nos últimos 12 meses ÷ base ativa × 100",
    detail: "Churn de receita usa o valor perdido em R$, não a contagem de clientes — poucos contratos grandes distorcem a leitura por quantidade.",
    where: "Renovações & Churn",
  },
  {
    metric: "NRR (Net Revenue Retention)",
    domain: "Retenção",
    formula: "(base anterior + expansão − contração − perda) ÷ base anterior × 100",
    detail: "Acima de 100% significa que a expansão da base compensa contração e churn sem depender de novos clientes.",
    where: "Renovações & Churn",
  },
  {
    metric: "Taxa de renovação",
    domain: "Retenção",
    formula: "receita renovada ÷ receita elegível encerrada × 100",
    detail: "Calculada por receita e por contrato. A leitura por receita é a que importa para o resultado; a de contrato revela dispersão da carteira.",
    where: "Renovações & Churn",
  },
  {
    metric: "Probabilidade de renovação",
    domain: "Predição",
    formula: "Σ (peso × driver normalizado)",
    detail: "Estágio da negociação 30% · uso dos benefícios 18% · satisfação NPS 16% · nível de relacionamento 14% · histórico de pagamento 12% · antecedência da negociação 6% · desconto praticado 4%. Cada driver é exibível na interface para auditoria.",
    where: "Renovações & Churn · src/lib/scoring.ts",
  },
  {
    metric: "Receita em risco",
    domain: "Predição",
    formula: "Σ valor dos contratos que vencem em 180 dias com probabilidade < 50% ou negociação não iniciada",
    detail: "Não é previsão de perda: é o valor que exige ação comercial imediata para não virar perda.",
    where: "Visão CEO · Renovações",
  },
  {
    metric: "Forecast de receita",
    domain: "Predição",
    formula: "Holt-Winters aditivo, sazonalidade de 12 meses (α 0,34 · β 0,06 · γ 0,28)",
    detail: "A banda de confiança cresce com a raiz do horizonte. O erro médio histórico (MAPE) é calculado sobre os resíduos dos últimos 18 meses e exibido junto da projeção.",
    where: "Visão CEO · Oráculo · páginas de unidade",
  },
  {
    metric: "Curva de Pareto",
    domain: "Concentração",
    formula: "receita acumulada dos clientes ordenados de forma decrescente ÷ receita total",
    detail: "O corte exibido é o número de contas necessário para atingir 80% da receita. Quanto menor esse número, maior a dependência.",
    where: "Clientes & Concentração",
  },
  {
    metric: "HHI",
    domain: "Concentração",
    formula: "Σ (participação percentual de cada cliente)²",
    detail: "Índice Herfindahl-Hirschman. Acima de 1.500 indica concentração relevante; acima de 2.500, dependência crítica.",
    where: "Clientes & Concentração",
  },
  {
    metric: "LTV",
    domain: "Unit economics",
    formula: "(receita média por conta ÷ 12) × margem bruta ÷ taxa mensal de churn",
    detail: "Valor esperado de um cliente ao longo do relacionamento, já descontado o custo direto de entrega.",
    where: "Clientes · Receita",
  },
  {
    metric: "CAC e payback",
    domain: "Unit economics",
    formula: "investimento de marketing ÷ novos clientes conquistados · payback = CAC ÷ margem mensal por conta",
    detail: "Relação LTV/CAC abaixo de 3x indica aquisição cara demais para o valor gerado.",
    where: "Receita & Rentabilidade",
  },
  {
    metric: "Atribuição de marketing",
    domain: "Marketing",
    formula: "modelo multi-toque com peso distribuído entre os canais que tocaram a oportunidade",
    detail: "Receita gerada = contas novas originadas por marketing. Receita influenciada = contas existentes que interagiram com conteúdo antes de renovação ou upsell. As duas são reportadas separadamente para não inflar o resultado.",
    where: "Receita & Rentabilidade",
  },
  {
    metric: "DSO",
    domain: "Caixa",
    formula: "saldo de contas a receber ÷ receita dos últimos 12 meses × 365",
    detail: "Dias médios para transformar venda a prazo em caixa.",
    where: "Caixa & Inadimplência",
  },
  {
    metric: "Taxa de inadimplência",
    domain: "Caixa",
    formula: "valor vencido em aberto ÷ saldo total de contas a receber × 100",
    detail: "Calculada sobre a carteira em aberto, não sobre o faturado do período — evita distorção em meses de faturamento atípico.",
    where: "Caixa & Inadimplência",
  },
  {
    metric: "Provisão para perdas",
    domain: "Caixa",
    formula: "45% do saldo vencido entre 91 e 180 dias + 85% do saldo vencido acima de 180 dias",
    detail: "Critério por faixa de atraso. Títulos contestados por divergência documental não entram na provisão enquanto a pendência estiver em tratativa.",
    where: "Caixa & Inadimplência",
  },
  {
    metric: "Prioridade de cobrança",
    domain: "Caixa",
    formula: "valor 36% + tempo de atraso 30% + risco de crédito 22% + relevância do cliente 12%",
    detail: "Resulta em faixas P1 a P4. P1 concentra os títulos que exigem atuação imediata da diretoria financeira.",
    where: "Caixa & Inadimplência · src/lib/scoring.ts",
  },
  {
    metric: "Risco de crédito do cliente",
    domain: "Caixa",
    formula: "pior atraso + histórico de pagamento + quantidade de títulos vencidos + contestações + exposição total",
    detail: "Score de 0 a 100 usado para bloqueio ou aprovação de novas vendas e para a leitura de exposição por grupo econômico.",
    where: "Caixa & Inadimplência",
  },
  {
    metric: "Potencial de cross-sell",
    domain: "Predição",
    formula: "receita média por conta da unidade ausente × afinidade × multiplicador de segmento",
    detail: "Afinidade combina NPS (40%), relacionamento (35%) e uso dos benefícios (25%). A priorização cruza potencial de receita com propensão de conversão.",
    where: "Clientes & Concentração",
  },
];

/* ------------------------------------------------------------------ matriz de requisitos (seção 7) */

const ALL = { forum: true, instituto: true, distrito: true, invest: true };

export const REQUIREMENTS: Requirement[] = [
  { label: "Receita consolidada e por unidade", units: ALL, where: "Visão CEO · Receita" },
  { label: "Receita por produto / linha", units: ALL, where: "Receita & Rentabilidade" },
  { label: "Top clientes por faturamento", units: ALL, where: "Clientes & Concentração" },
  { label: "Concentração de clientes / Pareto", units: ALL, where: "Clientes & Concentração" },
  {
    label: "Churn de clientes / contratos",
    units: ALL,
    where: "Renovações & Churn",
    note: "No Instituto, churn é lido como não recompra de programa, não como cancelamento de contrato de patrocínio.",
  },
  { label: "Oportunidades de cross-sell / upsell", units: ALL, where: "Clientes & Concentração" },
  { label: "Orçado vs. realizado mensal", units: ALL, where: "Receita & Rentabilidade" },
  { label: "Contribuição de marketing / conteúdo / digital", units: ALL, where: "Receita & Rentabilidade" },
  {
    label: "Uso de créditos",
    units: { forum: false, instituto: false, distrito: false, invest: true },
    where: "Clientes · página do IT Invest",
    note: "Exclusivo do IT Invest: R$ 1 milhão por startup, consumido em eventos, espaço e cursos das demais unidades.",
  },
  { label: "Rentabilidade por produto, cliente e iniciativa", units: ALL, where: "Receita · Clientes · unidades" },
  { label: "Contas a receber, aging e inadimplência", units: ALL, where: "Caixa & Inadimplência" },
  { label: "Agenda e probabilidade de renovação", units: ALL, where: "Renovações & Churn" },
  { label: "Previsão de receita e cenários", units: ALL, where: "Visão CEO · Oráculo · unidades" },
];

/* ------------------------------------------------------------------ fontes (seção 5) */

export const SOURCES: Source[] = [
  {
    name: "Protheus",
    covers: "Financeiro, contas a receber, faturamento, plano de contas",
    status: "planejado",
    note: "Fonte oficial dos números financeiros. O cockpit deve reconciliar contra o Protheus para garantir fonte única de verdade.",
  },
  {
    name: "Odoo",
    covers: "Clientes, contratos, funil comercial e churn",
    status: "planejado",
    note: "Origem do cadastro de clientes e do ciclo comercial. Exige padronização da definição de cliente entre as quatro unidades.",
  },
  {
    name: "RD Station",
    covers: "Automação de marketing, leads e canais",
    status: "a migrar",
    note: "Fonte atual de marketing. Quando a automação migrar para o Odoo, o conector deve ser redirecionado sem alteração na camada de visualização.",
  },
  {
    name: "Camada de dados do cockpit",
    covers: "Modelo consolidado de grupo e unidade",
    status: "conectado",
    note: "Estrutura em src/lib com tipos, dataset e motor analítico. Trocar a origem exige alterar apenas o provedor de dados — nenhum componente de interface muda.",
  },
];

/* ------------------------------------------------------------------ governança (seção 6) */

export const ACCESS: AccessProfile[] = [
  {
    role: "CEO e Conselho",
    scope: "Grupo consolidado e todas as unidades",
    sees: ["Todos os hubs", "Comparação entre unidades", "Rentabilidade por cliente e contrato", "Exposição financeira completa"],
    blocked: [],
  },
  {
    role: "Diretoria de unidade",
    scope: "Apenas a própria unidade",
    sees: ["Todos os indicadores da sua unidade", "Posição relativa no grupo, sem abrir o detalhe das demais"],
    blocked: ["Rentabilidade por cliente de outras unidades", "Carteira e inadimplência de outras unidades"],
  },
  {
    role: "Comercial",
    scope: "Própria carteira",
    sees: ["Agenda de renovações", "Probabilidade e próxima ação", "Exposição financeira das contas que atende", "Cross-sell e upsell"],
    blocked: ["Margem por produto", "Rateio de custos", "Resultado consolidado do grupo"],
  },
  {
    role: "Financeiro e Controladoria",
    scope: "Grupo consolidado",
    sees: ["Caixa, aging, provisão e cobrança de todas as unidades", "Orçado vs. realizado", "Rentabilidade e critérios de rateio"],
    blocked: ["Edição de metas comerciais"],
  },
  {
    role: "Marketing",
    scope: "Funil e atribuição",
    sees: ["Leads e oportunidades por canal", "Receita gerada e influenciada", "CAC e ROI por canal"],
    blocked: ["Rentabilidade por cliente", "Contas a receber"],
  },
];

/* ------------------------------------------------------------------ entregáveis (seção 8) */

export const DELIVERABLES: { title: string; status: "entregue" | "parcial" | "próxima fase"; detail: string }[] = [
  {
    title: "Modelo de dados consolidado",
    status: "entregue",
    detail: "Tipos e modelo em src/lib/types.ts permitem ler cada unidade isoladamente e o grupo de forma consolidada, com definições compartilhadas de cliente, receita, churn e produto.",
  },
  {
    title: "Camada de visualização",
    status: "entregue",
    detail: "Sete hubs cobrindo a seção 4 do briefing, com filtro por unidade e por período em todas as telas.",
  },
  {
    title: "Documentação de definições e metodologia",
    status: "entregue",
    detail: "Esta página: dicionário de termos, fórmula de cada métrica, critérios de rateio, provisão, atribuição e scoring preditivo.",
  },
  {
    title: "Plano de governança de acesso",
    status: "entregue",
    detail: "Cinco perfis definidos com escopo, o que cada um enxerga e o que fica bloqueado. Falta amarrar ao provedor de identidade.",
  },
  {
    title: "Relatório de descoberta",
    status: "próxima fase",
    detail: "Depende de acesso ao Protheus, Odoo e RD Station para mapear gaps de padronização e riscos de qualidade de dado.",
  },
  {
    title: "Treinamento e handover",
    status: "próxima fase",
    detail: "A interface foi desenhada para dispensar suporte técnico: cada card explica a leitura, a previsão e a ação necessária no hover.",
  },
];
