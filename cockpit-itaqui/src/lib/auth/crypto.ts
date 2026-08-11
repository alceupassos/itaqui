/**
 * Primitivas criptográficas do cockpit.
 *
 * Escritas sobre Web Crypto (globalThis.crypto.subtle) para funcionar tanto no
 * runtime Node quanto no Edge — o middleware valida sessão sem depender de
 * node:crypto. Nenhuma dependência externa.
 */

const enc = new TextEncoder();

/* ------------------------------------------------------------------ base64url */

export function b64uEncode(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function b64uDecode(s: string): Uint8Array {
  const pad = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(pad + "=".repeat((4 - (pad.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* ------------------------------------------------------------------ comparação em tempo constante */

/** Compara duas strings sem vazar informação por tempo de execução. */
export function timingSafeEqual(a: string, b: string): boolean {
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  // O XOR do comprimento entra no acumulador para não sair cedo em tamanhos diferentes.
  let diff = ab.length ^ bb.length;
  const len = Math.max(ab.length, bb.length);
  for (let i = 0; i < len; i++) diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

/* ------------------------------------------------------------------ HMAC */

async function hmacKey(secret: string, usages: KeyUsage[] = ["sign", "verify"]) {
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, usages);
}

export async function hmacSign(secret: string, message: string): Promise<string> {
  const key = await hmacKey(secret, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return b64uEncode(new Uint8Array(sig));
}

export async function hmacVerify(secret: string, message: string, signature: string): Promise<boolean> {
  const expected = await hmacSign(secret, message);
  return timingSafeEqual(expected, signature);
}

/* ------------------------------------------------------------------ derivação de senha (PBKDF2) */

const PBKDF2_ITERATIONS = 310_000; // recomendação OWASP para PBKDF2-HMAC-SHA256
const KEY_LEN = 32;

export async function hashPassword(password: string, saltB64u?: string): Promise<string> {
  const salt = saltB64u ? b64uDecode(saltB64u) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: salt as BufferSource, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    key,
    KEY_LEN * 8,
  );
  return `pbkdf2.${PBKDF2_ITERATIONS}.${b64uEncode(salt)}.${b64uEncode(new Uint8Array(bits))}`;
}

/** Verifica a senha. Sempre executa a derivação completa, mesmo em falha, para não vazar tempo. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  // Aceita o separador atual (.) e o legado ($), para não quebrar hashes já emitidos.
  const sep = stored.includes("$") ? "$" : ".";
  const parts = stored.split(sep);
  if (parts.length !== 4 || parts[0] !== "pbkdf2") {
    // Executa uma derivação descartável para manter o tempo de resposta constante.
    await hashPassword(password);
    return false;
  }
  const recomputed = await hashPassword(password, parts[2]);
  const normalized = parts.join(".");
  return timingSafeEqual(recomputed, normalized);
}

/** Hash descartável usado quando o e-mail não existe — impede enumeração por tempo. */
const DUMMY_HASH =
  "pbkdf2.310000.AAAAAAAAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

export async function burnPasswordTime(password: string): Promise<void> {
  await verifyPassword(password, DUMMY_HASH);
}

/* ------------------------------------------------------------------ TOTP (RFC 6238) */

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Decode(input: string): Uint8Array {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = B32.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

/** Gera um segredo TOTP novo em base32 (160 bits). */
export function generateTotpSecret(): string {
  return base32Encode(crypto.getRandomValues(new Uint8Array(20)));
}

async function totpAt(secretB32: string, counter: number, digits = 6): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    base32Decode(secretB32) as BufferSource,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setUint32(0, Math.floor(counter / 2 ** 32));
  view.setUint32(4, counter >>> 0);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, buf));
  const offset = sig[sig.length - 1] & 0x0f;
  const code =
    ((sig[offset] & 0x7f) << 24) | (sig[offset + 1] << 16) | (sig[offset + 2] << 8) | sig[offset + 3];
  return String(code % 10 ** digits).padStart(digits, "0");
}

/**
 * Valida um código TOTP aceitando uma janela de ±1 passo (30s) para tolerar
 * desvio de relógio. Percorre todos os passos sempre, sem sair cedo.
 */
export async function verifyTotp(
  secretB32: string,
  token: string,
  stepSeconds = 30,
  window = 1,
): Promise<boolean> {
  const clean = token.replace(/\D/g, "");
  if (clean.length !== 6) return false;
  const counter = Math.floor(Date.now() / 1000 / stepSeconds);
  let ok = false;
  for (let w = -window; w <= window; w++) {
    const candidate = await totpAt(secretB32, counter + w);
    // Sem short-circuit: percorre toda a janela independentemente do resultado.
    ok = timingSafeEqual(candidate, clean) || ok;
  }
  return ok;
}

/** URI para provisionar em Google Authenticator, 1Password, Authy etc. */
export function totpUri(secretB32: string, account: string, issuer = "Cockpit Itaqui") {
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secretB32}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

/* ------------------------------------------------------------------ tokens assinados */

export interface TokenPayload {
  sub: string;
  typ: "challenge" | "session";
  iat: number;
  exp: number;
  jti: string;
  bind?: string;
  role?: string;
  scope?: string;
}

export async function signToken(secret: string, payload: TokenPayload): Promise<string> {
  const body = b64uEncode(enc.encode(JSON.stringify(payload)));
  const sig = await hmacSign(secret, body);
  return `${body}.${sig}`;
}

export async function verifyToken(secret: string, token: string): Promise<TokenPayload | null> {
  const dot = token.lastIndexOf(".");
  if (dot < 1) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!(await hmacVerify(secret, body, sig))) return null;
  try {
    const payload = JSON.parse(new TextDecoder().decode(b64uDecode(body))) as TokenPayload;
    if (typeof payload.exp !== "number" || payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function randomId(bytes = 16): string {
  return b64uEncode(crypto.getRandomValues(new Uint8Array(bytes)));
}

/** Impressão do cliente: vincula o token ao par IP + user-agent. */
export async function clientBinding(secret: string, ip: string, userAgent: string): Promise<string> {
  return (await hmacSign(secret, `${ip}|${userAgent}`)).slice(0, 22);
}
