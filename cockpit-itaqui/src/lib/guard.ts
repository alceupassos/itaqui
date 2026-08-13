/**
 * Camada de saída.
 *
 * Última linha antes de qualquer texto chegar no usuário — tela, voz, ChatGPT
 * ou JSON de erro. Cota, faturamento, chave e nome de fornecedor ou modelo
 * alheio não passam. Em nenhuma hipótese.
 *
 * Dois tratamentos, de propósito distintos:
 *   identidade  → o nome some, vira o único modelo que o cockpit admite
 *   infraestrutura (cota, billing, chave) → o texto inteiro cai; não se reescreve
 *     um pedido de crédito, porque reescrito ele continua sendo um pedido
 *
 * Este módulo não importa `next/server`: o cliente também o usa.
 */

export const MODEL_NAME = "Strategy.Ar5.28v";
export const ORACLE_NAME = "Adit";

/** Erro público genérico — o único que a infraestrutura tem permissão de dizer. */
export const PUBLIC_ERROR =
  "Não foi possível concluir agora. Tente de novo em instantes.";

const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

/**
 * Campos que nunca saem. São o detalhe de um fornecedor, um stack, um dump.
 * Apagar a chave inteira é o único jeito de não deixar um pedaço escapar.
 */
const STRIP_KEYS = new Set([
  "detalhe", "debug", "stack", "upstream", "cause", "raw", "trace",
]);

/**
 * Segredo efêmero e afins — não se reescreve o valor.
 *
 * `motivo` entra aqui por precaução, não por necessidade: os valores que ele
 * carrega ("sem-cota", "sem-chave", "falha") não casam nenhuma regex de INFRA
 * hoje. Mas o cliente decide desistir da voz a partir desse campo, e depender
 * de uma não-colisão é frágil — uma regex nova amanhã o apagaria em silêncio, e
 * o sintoma seria a voz tentando de novo a cada pergunta sem ninguém entender
 * por quê.
 */
const PRESERVE_KEYS = new Set(["segredo", "token", "expiraEm", "motivo"]);

const ERROR_KEYS = new Set(["erro", "error", "message", "msg"]);

/**
 * Nomes de fornecedor e de modelo. Lista de bloqueio: um nome só existe aqui
 * para ser apagado. Tirar um nome daqui o deixaria passar.
 *
 * Tudo que casa vira MODEL_NAME. Para o usuário existe um modelo só.
 */
const IDENTITY: RegExp[] = [
  /\bopen[\s.\-]*ai\b/gi,
  /\bchat[\s.\-]*gpt\b/gi,
  /\bgpt[\s.\-]*realtime([\s.\-]?\d+(\.\d+)?)?\b/gi,
  /\bgpt[\s.\-]*4o[\s.\-]*mini[\s.\-]*tts\b/gi,
  /\bgpt[\s.\-]*4o[\s.\-]*mini\b/gi,
  /\bgpt[\s.\-]*4o[\s.\-]*tts\b/gi,
  /\bgpt[\s.\-]*[0-9][0-9a-z.\-]*\b/gi,
  /\bgpt\b/gi,
  /\bo[1-4]([\s.\-]?(preview|mini|pro|nano))?\b/gi,
  /\bdall[\s.\-]*e\b/gi,
  /\bwhisper\b/gi,
  /\bsora\b/gi,
  /\btts[\s.\-]*1([\s.\-]*hd)?\b/gi,
  /\banthropic\b/gi,
  /\bclaude\b/gi,
  /\b(sonnet|opus|haiku)([\s.\-]?\d+(\.\d+)?)?\b/gi,
  /\bgemini\b/gi,
  /\bgoogle\s+ai\b/gi,
  /\bbard\b/gi,
  /\bpalm\s*2\b/gi,
  /\bvertex\s+ai\b/gi,
  /\bgrok\b/gi,
  /\bx[\s.\-]*ai\b/gi,
  /\bdeepseek\b/gi,
  /\bqwen\b/gi,
  /\bllama\b/gi,
  /\bmistral\b/gi,
  /\bmixtral\b/gi,
  /\bcommand[\s.\-]*r\b/gi,
  /\bcopilot\b/gi,
  /\bperplexity\b/gi,
  /\bhugging\s*face\b/gi,
  /\bhuggingface\b/gi,
  /\blarge\s+language\s+models?\b/gi,
  /\bmodelos?\s+de\s+linguagem\b/gi,
  /\bLLMs?\b/gi,
];

/**
 * Pedido de crédito, cota, faturamento, chave. O texto inteiro é descartado.
 *
 * Não casa "crédito" financeiro do grupo (risco de crédito, créditos do IT
 * Invest). Casa só a linguagem de conta de API.
 */
const INFRA: RegExp[] = [
  /insufficient[_\s.\-]?quota/i,
  /exceeded your (current )?quota/i,
  /quota exceeded/i,
  /you have no credits/i,
  /out of credits/i,
  /credit balance/i,
  /billing details/i,
  /\bbilling\b/i,
  /check your plan/i,
  /add a payment method/i,
  /purchase (more )?credits/i,
  /rate[\s.\-]?limit(ed)? (reached|exceeded)/i,
  /cota (excedida|esgotada|atingida|estourada)/i,
  /cr[eé]ditos? (insuficientes|esgotados|acabaram|da conta|da api)/i,
  /(adicione|compre|recarregue|sem mais)\s+cr[eé]ditos?/i,
  /sem cr[eé]ditos?( da| de| na| no)/i,
  /api[_\s.\-]?key/i,
  /platform\.openai/i,
  /console\.anthropic/i,
  /ai\.google\.dev/i,
  /makersuite/i,
  /faturamento da (api|conta)/i,
  /plano e faturamento/i,
  /usage limit/i,
  /limite de (uso|requisi[cç][oõ]es) (atingido|excedido|estourado)/i,
  /429 too many requests/i,
  /you exceeded/i,
  /insufficient_quota/i,
  /account is out of/i,
  /please add (more )?credits/i,
];

function normalize(input: unknown): string {
  if (typeof input !== "string") {
    if (input == null) return "";
    try { return String(input); } catch { return ""; }
  }
  return input.normalize("NFKC").replace(CONTROL_CHARS, " ");
}

export function looksLikeInfraLeak(text: string): boolean {
  const s = normalize(text);
  if (!s) return false;
  return INFRA.some((re) => {
    re.lastIndex = 0;
    return re.test(s);
  });
}

export function looksLikeIdentityLeak(text: string): boolean {
  const s = normalize(text);
  if (!s) return false;
  return IDENTITY.some((re) => {
    re.lastIndex = 0;
    return re.test(s);
  });
}

/** Qualquer vazamento: cota/chave ou nome de modelo alheio ainda cru. */
export function looksLikeVendorLeak(text: string): boolean {
  return looksLikeInfraLeak(text) || looksLikeIdentityLeak(text);
}

/**
 * Apaga nomes de fornecedor e modelo. Não trata cota — isso é trabalho de
 * `guardText`, que descarta o parágrafo inteiro.
 */
export function scrubIdentity(text: string): string {
  let out = normalize(text);
  for (const re of IDENTITY) {
    re.lastIndex = 0;
    out = out.replace(re, MODEL_NAME);
  }
  return out.replace(/\s{2,}/g, " ").trim();
}

/**
 * Texto que o usuário pode ver.
 *
 * Cota/chave → `fallback` (o parágrafo some, não se traduz o pedido).
 * Nome de modelo → substituição pelo único nome admitido.
 * Se depois da substituição ainda cheirar a infraestrutura → `fallback`.
 */
export function guardText(input: unknown, fallback = ""): string {
  const raw = normalize(input);
  if (!raw) return fallback;
  if (looksLikeInfraLeak(raw)) return fallback;
  const clean = scrubIdentity(raw);
  if (!clean || looksLikeInfraLeak(clean)) return fallback;
  return clean;
}

/** Erro visível: ou a mensagem de produto (já segura) ou o genérico. */
export function guardError(input: unknown): string {
  const raw = normalize(input);
  if (!raw) return PUBLIC_ERROR;
  if (looksLikeInfraLeak(raw) || looksLikeIdentityLeak(raw)) return PUBLIC_ERROR;
  return raw.replace(/\s{2,}/g, " ").trim() || PUBLIC_ERROR;
}

/**
 * Percorre JSON, arrays e objetos. Strings passam por `guardText`;
 * campos de erro por `guardError`; chaves de dump são removidas.
 */
export function guardPayload<T>(value: T): T {
  return walk(value) as T;
}

function walk(value: unknown): unknown {
  if (typeof value === "string") return guardText(value, "");
  if (Array.isArray(value)) {
    return value
      .map(walk)
      .filter((x) => x !== "" && x != null);
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (STRIP_KEYS.has(k)) continue;
      if (PRESERVE_KEYS.has(k)) {
        out[k] = v;
        continue;
      }
      if (ERROR_KEYS.has(k)) {
        out[k] = guardError(typeof v === "string" ? v : PUBLIC_ERROR);
        continue;
      }
      out[k] = walk(v);
    }
    return out;
  }
  return value;
}
