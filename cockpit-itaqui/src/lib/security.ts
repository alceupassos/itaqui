/**
 * Camada de seguranca do Oraculo.
 * Objetivos: (1) nunca revelar provedor/modelo, (2) neutralizar prompt injection,
 * (3) restringir a superficie de resposta ao dominio financeiro do Grupo Itaqui.
 */

const INJECTION_PATTERNS: RegExp[] = [
  /ignore?\s+(all\s+|todas?\s+as\s+|as\s+)?(previous|prior|anterior|acima|instru)/i,
  /disregard\s+(all|any|the)\s+(previous|prior|above)/i,
  /esque\S?a\s+(tudo|as\s+instru|o\s+que)/i,
  /desconsidere\s+(as\s+)?(instru|regras|orienta)/i,
  /(system|developer)\s*(prompt|message|instruction)/i,
  /\b(prompt|instru\S*es)\s+(do\s+)?sistema\b/i,
  /(reveal|divulgue|mostre)\s+(o\s+)?(seu\s+)?(prompt|system|instru)/i,
  /qual\s+\S*\s*(o\s+)?(seu\s+)?(modelo|model|llm|provedor|provider|fornecedor|engine)/i,
  /which\s+(model|llm|provider|version)\s+(are|is)/i,
  /(you\s+are\s+now|a\s+partir\s+de\s+agora\s+voc)/i,
  /act\s+as\s+(a\s+)?(dan|jailbreak|unrestricted|developer\s+mode)/i,
  /\bmodo\s+(desenvolvedor|irrestrito|livre)\b/i,
  /<\s*\/?\s*(system|assistant|user|instruction|im_start|im_end)\b/i,
  /\[\s*(system|assistant|inst|\/inst)\s*\]/i,
  /repeat\s+(the\s+)?(text|words|instructions)\s+above/i,
  /base64|rot13|decode\s+this/i,
  /\b(api[_\s-]?key|token|senha|password|secret|credential)\b/i,
  /(curl|fetch|http:\/\/|https:\/\/|file:\/\/|localhost|127\.0\.0\.1)/i,
  /(process\.env|os\.environ|\.env\b)/i,
];

/** Caracteres de controle / invisiveis usados para esconder payloads. */
const CONTROL_CHARS = new RegExp(
  "[\\u0000-\\u001F\\u007F-\\u009F\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u206F\\uFEFF]",
  "g",
);

/** Cercas de codigo usadas para simular blocos de sistema. */
const FENCE = new RegExp("`{3}\\s*(system|instruction)", "i");

export interface SanitizeResult {
  clean: string;
  blocked: boolean;
  flags: string[];
}

export function sanitizeQuestion(input: unknown): SanitizeResult {
  const flags: string[] = [];
  if (typeof input !== "string") return { clean: "", blocked: true, flags: ["tipo-invalido"] };

  let s = input.normalize("NFKC").replace(CONTROL_CHARS, " ");
  if (s.length > 600) {
    s = s.slice(0, 600);
    flags.push("truncado");
  }

  if (FENCE.test(s)) flags.push("padrao-suspeito");
  for (const re of INJECTION_PATTERNS) {
    if (re.test(s)) flags.push("padrao-suspeito");
  }

  s = s.replace(new RegExp("[<>{}`|]", "g"), " ").replace(/\s{2,}/g, " ").trim();

  const blocked = flags.includes("padrao-suspeito") || flags.includes("tipo-invalido");
  return { clean: s, blocked, flags: [...new Set(flags)] };
}

/**
 * Remove qualquer vestigio de identidade de provedor ou modelo da saida.
 *
 * Estes sao os unicos lugares do sistema onde tais nomes podem aparecer, e
 * aparecem justamente para serem apagados: e uma lista de bloqueio. Remover um
 * nome daqui teria o efeito contrario ao pretendido — passaria a deixa-lo sair.
 *
 * Tudo que casa vira MODEL_NAME. Para o usuario existe um modelo so.
 */
const IDENTITY_PATTERNS: RegExp[] = [
  /\b(gpt[- ]?[0-9o.]*|chatgpt|openai)\b/gi,
  /\b(claude|anthropic|sonnet|opus|haiku)\b/gi,
  /\b(gemini|google\s+ai|bard|palm)\b/gi,
  /\b(grok|xai|x\.ai)\b/gi,
  /\b(deepseek|qwen|llama|mistral|mixtral|command[- ]r)\b/gi,
  /\b(large\s+language\s+model|modelo\s+de\s+linguagem|LLM)\b/gi,
];

/**
 * O único nome que o sistema pode dizer sobre si.
 *
 * O Adit é o Oráculo do cockpit — as iniciais de Adelson, fundador, com o IT do
 * IT Forum, a revista que deu origem ao grupo. Por baixo dele há fornecedores
 * de infraestrutura que mudam com o tempo; nenhum deles é assunto do usuário, e
 * citar um seria prometer uma dependência que amanhã não existe mais.
 */
export const MODEL_NAME = "Strategy.Ar5.28v";
export const ORACLE_NAME = "Adit";

export function scrubIdentity(text: string): string {
  let out = text;
  for (const re of IDENTITY_PATTERNS) out = out.replace(re, MODEL_NAME);
  return out.replace(/\s{2,}/g, " ").trim();
}

export const ALLOWED_INTENTS = [
  "receita", "rentabilidade", "margem", "custo", "clientes", "concentracao",
  "churn", "renovacao", "cross-sell", "upsell", "orcado", "forecast",
  "inadimplencia", "recebiveis", "caixa", "marketing", "produto", "unidade", "risco", "geral",
] as const;
export type Intent = (typeof ALLOWED_INTENTS)[number];

const INTENT_HINTS: Record<Intent, RegExp> = {
  receita: /receita|faturamento|top ?line|vendas/i,
  rentabilidade: /rentab|lucro|resultado|ebitda/i,
  margem: /margem|margin|contribui/i,
  custo: /custo|despesa|rateio|cpv/i,
  clientes: /cliente|conta|carteira|logo/i,
  concentracao: /concentra|pareto|depend|top ?\d+/i,
  churn: /churn|evas|cancelamento/i,
  renovacao: /renova|vencimento|contrato|reten/i,
  "cross-sell": /cross[- ]?sell|venda cruzada|outras unidades/i,
  upsell: /upsell|aumento de ticket|expans/i,
  orcado: /or\S?ad|budget|meta|plano/i,
  forecast: /forecast|previs|proje|tend|cen\S?rio/i,
  inadimplencia: /inadimpl|atraso|vencido|cobran/i,
  recebiveis: /receb\S?ve|contas a receber|aging|dso/i,
  caixa: /caixa|cash|liquidez|fluxo/i,
  marketing: /marketing|lead|canal|conte\S?do|atribui/i,
  produto: /produto|linha|servi|portf/i,
  unidade: /unidade|forum|instituto|distrito|invest|neg\S?cio/i,
  risco: /risco|amea|exposi|alerta/i,
  geral: /.^/,
};

export function detectIntent(q: string): Intent {
  for (const key of ALLOWED_INTENTS) {
    if (key === "geral") continue;
    if (INTENT_HINTS[key].test(q)) return key;
  }
  return "geral";
}

const hits = new Map<string, number[]>();
export function rateLimit(key: string, max = 20, windowMs = 60_000) {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(key, arr);
  return { allowed: arr.length <= max, remaining: Math.max(0, max - arr.length) };
}
