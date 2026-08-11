import { NextResponse } from "next/server";
import { log, revokeSession } from "@/lib/auth/store";
import {
  CHALLENGE_COOKIE, CSRF_COOKIE, SESSION_COOKIE, authSecret, clearCookie, clientIp,
  readCookie, readToken, sameOrigin, userAgent,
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
  if (secret) {
    const session = await readToken(secret, readCookie(req, SESSION_COOKIE), "session", ip, ua);
    if (session) {
      // Revogação server-side: o token deixa de valer mesmo se copiado antes.
      revokeSession(session.jti, session.exp);
      log("logout", session.sub, ip, ua);
    }
  }

  const res = NextResponse.json({ ok: true });
  for (const c of [SESSION_COOKIE, CSRF_COOKIE, CHALLENGE_COOKIE]) {
    res.headers.append("Set-Cookie", clearCookie(c));
  }
  res.headers.set("Cache-Control", "no-store");
  return res;
}
