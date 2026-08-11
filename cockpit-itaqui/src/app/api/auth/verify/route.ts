import { NextResponse } from "next/server";
import { randomId, verifyTotp } from "@/lib/auth/crypto";
import {
  checkGate, consumeChallenge, consumeTotpCode, findUser, log, registerFailure, registerSuccess,
} from "@/lib/auth/store";
import {
  CHALLENGE_COOKIE, SESSION_COOKIE, SESSION_TTL_SECONDS, authSecret, clearCookie, clientIp,
  issueSession, readCookie, readToken, sameOrigin, setCookie, setCsrfCookie, userAgent,
} from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const ip = clientIp(req);
  const ua = userAgent(req);

  if (!sameOrigin(req)) {
    return NextResponse.json({ error: "Origem não permitida." }, { status: 403 });
  }

  const secret = authSecret();
  if (!secret) {
    return NextResponse.json({ error: "Autenticação não configurada." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
  }
  const { code } = (body ?? {}) as { code?: unknown };
  if (typeof code !== "string" || code.length > 12) {
    return NextResponse.json({ error: "Código inválido." }, { status: 400 });
  }

  const challenge = await readToken(secret, readCookie(req, CHALLENGE_COOKIE), "challenge", ip, ua);
  if (!challenge) {
    log("login.challenge.invalid", "—", ip, ua);
    const res = NextResponse.json(
      { error: "Sessão de verificação expirada. Faça login novamente.", restart: true },
      { status: 401 },
    );
    res.headers.append("Set-Cookie", clearCookie(CHALLENGE_COOKIE));
    return res;
  }

  const account = challenge.sub;
  const gate = checkGate(ip, account);
  if (!gate.allowed) {
    log("login.locked", account, ip, ua, "no segundo fator");
    return NextResponse.json(
      { error: "Muitas tentativas. Aguarde antes de tentar novamente.", retryAfter: gate.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(gate.retryAfterSeconds) } },
    );
  }

  const user = findUser(account);
  if (!user) {
    registerFailure(ip, account);
    return NextResponse.json({ error: "Código inválido." }, { status: 401 });
  }

  const valid = await verifyTotp(user.totpSecret, code);
  // Código correto só vale uma vez dentro da janela — impede replay.
  const fresh = valid && consumeTotpCode(account, code.replace(/\D/g, ""));

  if (!fresh) {
    registerFailure(ip, account);
    log("login.totp.fail", account, ip, ua, valid ? "código reutilizado" : undefined);
    return NextResponse.json({ error: "Código inválido." }, { status: 401 });
  }

  // O desafio é de uso único: consumido, não serve para uma segunda sessão.
  if (!consumeChallenge(challenge.jti, account)) {
    log("login.challenge.invalid", account, ip, ua, "desafio já consumido");
    return NextResponse.json({ error: "Sessão de verificação inválida.", restart: true }, { status: 401 });
  }

  const { token } = await issueSession(secret, user.email, user.role, user.scope, ip, ua);
  const csrf = randomId(24);
  registerSuccess(ip, account);
  log("login.totp.ok", account, ip, ua);

  const res = NextResponse.json({
    ok: true,
    user: { name: user.name, role: user.role, scope: user.scope },
  });
  res.headers.append("Set-Cookie", setCookie(SESSION_COOKIE, token, SESSION_TTL_SECONDS));
  res.headers.append("Set-Cookie", setCsrfCookie(csrf, SESSION_TTL_SECONDS));
  res.headers.append("Set-Cookie", clearCookie(CHALLENGE_COOKIE));
  res.headers.set("Cache-Control", "no-store");
  return res;
}
