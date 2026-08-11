import { clientBinding, randomId, signToken, verifyToken, type TokenPayload } from "./crypto";
import { isRevoked } from "./store";

export const SESSION_COOKIE = "itq_session";
export const CSRF_COOKIE = "itq_csrf";
export const CHALLENGE_COOKIE = "itq_challenge";

export const SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 horas
export const CHALLENGE_TTL_SECONDS = 5 * 60; // 5 minutos

/**
 * O segredo nunca tem valor padrão em produção: sem ele o servidor recusa
 * autenticar, em vez de operar com uma chave previsível.
 */
export function authSecret(): string | null {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) return null;
  return s;
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim().slice(0, 45);
  return req.headers.get("x-real-ip")?.slice(0, 45) || "127.0.0.1";
}

export function userAgent(req: Request): string {
  return (req.headers.get("user-agent") || "desconhecido").slice(0, 200);
}

/* ------------------------------------------------------------------ emissão */

export async function issueChallenge(secret: string, account: string, ip: string, ua: string) {
  const now = Math.floor(Date.now() / 1000);
  const jti = randomId();
  const payload: TokenPayload = {
    sub: account,
    typ: "challenge",
    iat: now,
    exp: now + CHALLENGE_TTL_SECONDS,
    jti,
    bind: await clientBinding(secret, ip, ua),
  };
  return { token: await signToken(secret, payload), jti };
}

export async function issueSession(
  secret: string,
  account: string,
  role: string,
  scope: string,
  ip: string,
  ua: string,
) {
  const now = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    sub: account,
    typ: "session",
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
    jti: randomId(),
    bind: await clientBinding(secret, ip, ua),
    role,
    scope,
  };
  return { token: await signToken(secret, payload), payload };
}

/* ------------------------------------------------------------------ validação */

export async function readToken(
  secret: string,
  token: string | undefined,
  typ: "challenge" | "session",
  ip: string,
  ua: string,
): Promise<TokenPayload | null> {
  if (!token) return null;
  const payload = await verifyToken(secret, token);
  if (!payload || payload.typ !== typ) return null;
  if (isRevoked(payload.jti)) return null;
  const bind = await clientBinding(secret, ip, ua);
  // Token roubado e reusado de outro cliente não passa.
  if (payload.bind && payload.bind !== bind) return null;
  return payload;
}

/* ------------------------------------------------------------------ cookies */

export function cookieOptions(maxAgeSeconds: number) {
  const secure = process.env.NODE_ENV === "production";
  return [
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    secure ? "Secure" : "",
    `Max-Age=${maxAgeSeconds}`,
  ]
    .filter(Boolean)
    .join("; ");
}

export function setCookie(name: string, value: string, maxAgeSeconds: number) {
  return `${name}=${value}; ${cookieOptions(maxAgeSeconds)}`;
}

export function clearCookie(name: string) {
  return `${name}=; ${cookieOptions(0)}`;
}

/** Token CSRF legível pelo cliente para o padrão de duplo envio. */
export function setCsrfCookie(value: string, maxAgeSeconds: number) {
  const secure = process.env.NODE_ENV === "production";
  return `${CSRF_COOKIE}=${value}; Path=/; SameSite=Strict; ${secure ? "Secure; " : ""}Max-Age=${maxAgeSeconds}`;
}

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return undefined;
}

/* ------------------------------------------------------------------ verificação de origem */

/**
 * Defesa contra CSRF em profundidade: além de SameSite=Strict e do token de
 * duplo envio, a origem da requisição precisa bater com o host.
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin) return true; // requisição same-origin sem header de origem
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
