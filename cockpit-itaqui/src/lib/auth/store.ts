import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { hashPassword, generateTotpSecret } from "./crypto";

/**
 * Diretório de usuários, controle de tentativas e trilha de auditoria.
 *
 * Nesta fase os usuários vêm de variável de ambiente (nenhuma credencial no
 * código nem no bundle do cliente). Ao integrar o provedor de identidade do
 * grupo, substitui-se apenas `findUser` — nenhuma rota muda.
 */

export type Role = "ceo" | "diretoria" | "comercial" | "financeiro" | "marketing";

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  scope: string;
  passwordHash: string;
  totpSecret: string;
}

/* ------------------------------------------------------------------ diretório */

let cache: Map<string, User> | null = null;

/**
 * Formato de AUTH_USERS (uma entrada por linha):
 *   email|Nome|papel|escopo|hashDaSenha|segredoTotp
 * Gere hash e segredo com: npm run auth:new-user
 */
/** Origem do diretório, para diagnóstico. */
export let directorySource = "nenhuma";

function loadUsers(): Map<string, User> {
  if (cache) return cache;
  let raw = process.env.AUTH_USERS ?? "";
  directorySource = raw ? "AUTH_USERS" : "nenhuma";

  // Alternativa a prova de parser de .env: arquivo lido direto do disco.
  if (!raw) {
    const file = join(process.cwd(), "auth-users.txt");
    if (existsSync(file)) {
      raw = readFileSync(file, "utf8");
      directorySource = "auth-users.txt";
    }
  }
  // Alguns carregadores de .env deixam as aspas no valor — remove aqui.
  raw = raw.trim();
  if ((raw.startsWith("'") && raw.endsWith("'")) || (raw.startsWith('"') && raw.endsWith('"'))) {
    raw = raw.slice(1, -1);
  }
  const map = new Map<string, User>();
  for (const line of raw.split(/\n|;/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const [email, name, role, scope, passwordHash, totpSecret] = t.split("|").map((s) => s?.trim());
    if (!email || !passwordHash || !totpSecret) continue;
    map.set(email.toLowerCase(), {
      id: email.toLowerCase(),
      email: email.toLowerCase(),
      name: name || email,
      role: (role as Role) || "diretoria",
      scope: scope || "grupo",
      passwordHash,
      totpSecret,
    });
  }
  cache = map;
  if (process.env.NODE_ENV !== "production") {
    console.info(`[auth] diretório carregado de ${directorySource}: ${map.size} usuário(s) — ${[...map.keys()].join(", ") || "nenhum"}`);
  }
  return map;
}

export function findUser(email: unknown): User | null {
  if (typeof email !== "string") return null;
  const key = email.trim().toLowerCase().slice(0, 254);
  return loadUsers().get(key) ?? null;
}

export function hasDirectory(): boolean {
  return loadUsers().size > 0;
}

/** Diagnóstico exibido apenas fora de produção. */
export function directoryDiagnostics() {
  const map = loadUsers();
  return { source: directorySource, count: map.size, emails: [...map.keys()] };
}

/** Utilitário de provisionamento — usado pelo script, nunca em requisição. */
export async function provision(email: string, password: string) {
  return {
    email: email.toLowerCase(),
    passwordHash: await hashPassword(password),
    totpSecret: generateTotpSecret(),
  };
}

/* ------------------------------------------------------------------ limitação de tentativas */

interface Attempt {
  count: number;
  first: number;
  lockedUntil: number;
}

const byIp = new Map<string, Attempt>();
const byAccount = new Map<string, Attempt>();

const WINDOW_MS = 15 * 60_000;
const IP_MAX = 20;
const ACCOUNT_MAX = 5;
const BASE_LOCK_MS = 60_000;
const MAX_LOCK_MS = 30 * 60_000;

function touch(map: Map<string, Attempt>, key: string, max: number) {
  const now = Date.now();
  const cur = map.get(key);
  if (!cur || now - cur.first > WINDOW_MS) {
    map.set(key, { count: 0, first: now, lockedUntil: 0 });
    return map.get(key)!;
  }
  if (cur.lockedUntil && cur.lockedUntil < now) {
    cur.lockedUntil = 0;
    cur.count = Math.max(0, cur.count - max);
  }
  return cur;
}

export interface Gate {
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
}

/** Verifica se a tentativa pode prosseguir, sem contabilizá-la. */
export function checkGate(ip: string, account: string | null): Gate {
  const now = Date.now();
  const a = touch(byIp, ip, IP_MAX);
  const b = account ? touch(byAccount, account, ACCOUNT_MAX) : null;
  const lockedUntil = Math.max(a.lockedUntil, b?.lockedUntil ?? 0);
  if (lockedUntil > now) {
    return { allowed: false, retryAfterSeconds: Math.ceil((lockedUntil - now) / 1000), remaining: 0 };
  }
  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: Math.min(IP_MAX - a.count, b ? ACCOUNT_MAX - b.count : IP_MAX),
  };
}

/** Contabiliza uma falha e aplica bloqueio exponencial quando estoura o limite. */
export function registerFailure(ip: string, account: string | null) {
  const now = Date.now();
  const bump = (map: Map<string, Attempt>, key: string, max: number) => {
    const at = touch(map, key, max);
    at.count += 1;
    if (at.count >= max) {
      const over = at.count - max;
      at.lockedUntil = now + Math.min(MAX_LOCK_MS, BASE_LOCK_MS * 2 ** over);
    }
  };
  bump(byIp, ip, IP_MAX);
  if (account) bump(byAccount, account, ACCOUNT_MAX);
}

export function registerSuccess(ip: string, account: string) {
  byIp.delete(ip);
  byAccount.delete(account);
}

/* ------------------------------------------------------------------ anti-replay de código TOTP */

const usedCodes = new Map<string, number>();

/** Um código TOTP só pode ser aceito uma vez dentro da sua janela de validade. */
export function consumeTotpCode(account: string, code: string): boolean {
  const now = Date.now();
  for (const [k, exp] of usedCodes) if (exp < now) usedCodes.delete(k);
  const key = `${account}:${code}`;
  if (usedCodes.has(key)) return false;
  usedCodes.set(key, now + 90_000);
  return true;
}

/* ------------------------------------------------------------------ desafios de 2º fator */

const challenges = new Map<string, { account: string; exp: number }>();

export function openChallenge(jti: string, account: string, ttlMs = 5 * 60_000) {
  challenges.set(jti, { account, exp: Date.now() + ttlMs });
}

/** Consome o desafio: é de uso único. */
export function consumeChallenge(jti: string, account: string): boolean {
  const now = Date.now();
  for (const [k, v] of challenges) if (v.exp < now) challenges.delete(k);
  const c = challenges.get(jti);
  if (!c || c.account !== account || c.exp < now) return false;
  challenges.delete(jti);
  return true;
}

/* ------------------------------------------------------------------ revogação de sessão */

const revoked = new Map<string, number>();

export function revokeSession(jti: string, exp: number) {
  const now = Date.now();
  for (const [k, e] of revoked) if (e < now) revoked.delete(k);
  revoked.set(jti, exp * 1000);
}

export function isRevoked(jti: string): boolean {
  return revoked.has(jti);
}

/* ------------------------------------------------------------------ auditoria */

export type AuditEvent =
  | "login.password.ok"
  | "login.password.fail"
  | "login.totp.ok"
  | "login.totp.fail"
  | "login.locked"
  | "login.challenge.invalid"
  | "logout"
  | "session.invalid";

export interface AuditRecord {
  at: string;
  event: AuditEvent;
  account: string;
  ip: string;
  ua: string;
  detail?: string;
}

const audit: AuditRecord[] = [];
const AUDIT_MAX = 2000;

export function log(event: AuditEvent, account: string, ip: string, ua: string, detail?: string) {
  const rec: AuditRecord = {
    at: new Date().toISOString(),
    event,
    // Nunca registra o e-mail completo em claro na trilha.
    account: maskAccount(account),
    ip: maskIp(ip),
    ua: ua.slice(0, 120),
    detail,
  };
  audit.push(rec);
  if (audit.length > AUDIT_MAX) audit.shift();
  if (process.env.NODE_ENV !== "production") {
    console.info(`[auth] ${rec.event} ${rec.account} ${rec.ip}${detail ? ` ${detail}` : ""}`);
  }
}

export function recentAudit(n = 50): AuditRecord[] {
  return audit.slice(-n).reverse();
}

function maskAccount(email: string) {
  if (!email.includes("@")) return "—";
  const [u, d] = email.split("@");
  return `${u.slice(0, 2)}${"*".repeat(Math.max(1, u.length - 2))}@${d}`;
}

function maskIp(ip: string) {
  if (ip.includes(":")) return ip.split(":").slice(0, 3).join(":") + "::/48";
  const p = ip.split(".");
  return p.length === 4 ? `${p[0]}.${p[1]}.${p[2]}.x` : ip;
}
