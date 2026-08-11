import { NextResponse } from "next/server";
import { burnPasswordTime, verifyPassword } from "@/lib/auth/crypto";
import {
  checkGate, directoryDiagnostics, findUser, hasDirectory, log, openChallenge, registerFailure,
} from "@/lib/auth/store";
import {
  CHALLENGE_COOKIE, CHALLENGE_TTL_SECONDS, authSecret, clientIp, issueChallenge,
  sameOrigin, setCookie, userAgent,
} from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Resposta única para qualquer falha — não distingue usuário inexistente de senha errada. */
const GENERIC = { error: "Credenciais inválidas." };

export async function POST(req: Request) {
  const ip = clientIp(req);
  const ua = userAgent(req);

  if (!sameOrigin(req)) {
    return NextResponse.json({ error: "Origem não permitida." }, { status: 403 });
  }

  const secret = authSecret();
  if (!secret || !hasDirectory()) {
    return NextResponse.json(
      { error: "Autenticação não configurada no servidor." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
  }

  const { email, password } = (body ?? {}) as { email?: unknown; password?: unknown };
  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    return NextResponse.json(GENERIC, { status: 400 });
  }
  if (email.length > 254 || password.length > 256) {
    return NextResponse.json(GENERIC, { status: 400 });
  }

  const account = email.trim().toLowerCase();
  const gate = checkGate(ip, account);
  if (!gate.allowed) {
    log("login.locked", account, ip, ua, `retry em ${gate.retryAfterSeconds}s`);
    return NextResponse.json(
      { error: "Muitas tentativas. Aguarde antes de tentar novamente.", retryAfter: gate.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(gate.retryAfterSeconds) } },
    );
  }

  const user = findUser(account);
  if (process.env.NODE_ENV !== "production" && !user) {
    console.warn(`[auth] e-mail não encontrado no diretório: "${account}"`);
  }
  // Usuário inexistente consome o mesmo tempo de CPU de um existente.
  const ok = user ? await verifyPassword(password, user.passwordHash) : (await burnPasswordTime(password), false);

  if (!ok || !user) {
    registerFailure(ip, account);
    log("login.password.fail", account, ip, ua);
    // Em desenvolvimento o motivo aparece na tela; em produção nunca.
    if (process.env.NODE_ENV !== "production") {
      const d = directoryDiagnostics();
      const reason = !user
        ? `e-mail "${account}" não está no diretório. Cadastrados: ${d.emails.join(", ") || "nenhum"}`
        : "e-mail encontrado, mas a senha não confere com o hash.";
      console.warn(`[auth] ${reason}`);
      return NextResponse.json(
        { error: "Credenciais inválidas.", debug: reason, fonte: d.source, usuarios: d.count },
        { status: 401 },
      );
    }
    return NextResponse.json(GENERIC, { status: 401 });
  }

  const { token, jti } = await issueChallenge(secret, user.email, ip, ua);
  openChallenge(jti, user.email);
  log("login.password.ok", user.email, ip, ua);

  const res = NextResponse.json({
    step: "totp",
    hint: "Informe o código de 6 dígitos do seu aplicativo autenticador.",
    expiresIn: CHALLENGE_TTL_SECONDS,
  });
  res.headers.append("Set-Cookie", setCookie(CHALLENGE_COOKIE, token, CHALLENGE_TTL_SECONDS));
  res.headers.set("Cache-Control", "no-store");
  return res;
}
