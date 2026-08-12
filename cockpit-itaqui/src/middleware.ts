import { NextResponse, type NextRequest } from "next/server";
import { verifyToken, hmacSign } from "@/lib/auth/crypto";

/**
 * Portão único do cockpit: nenhuma rota renderiza sem sessão válida.
 * Roda no Edge, por isso usa apenas Web Crypto — sem node:crypto.
 */

const PUBLIC_PATHS = ["/login", "/api/auth/login", "/api/auth/verify", "/api/auth/logout"];
/**
 * A integração com o ChatGPT não passa pelo portão de sessão — ela tem o seu
 * próprio: token Bearer verificado dentro da rota. Sem esta exceção o middleware
 * devolveria o redirect de login para a OpenAI, que não tem navegador nem cookie
 * para seguir, e a Action falharia com um erro que não diz nada.
 */
const TOKEN_PREFIXES = ["/api/gpt/"];
const PUBLIC_PREFIXES = ["/_next/", "/textures/", "/brand/", "/video/", "/favicon"];
const FALLBACK_ORIGIN = "https://itaqui.strategypartners.com.br";

/** Origem pública atrás de nginx/Cloudflare — evita redirect para localhost:3010. */
function publicOrigin(req: NextRequest): string {
  // Em desenvolvimento o cockpit responde no próprio host. Sem esta guarda, o
  // fallback de produção abaixo sequestra o preview local: rodar `npm run dev`
  // e abrir localhost jogava o navegador em itaqui.strategypartners.com.br.
  if (process.env.NODE_ENV !== "production") {
    return req.nextUrl.origin;
  }

  const proto =
    req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    req.nextUrl.protocol.replace(":", "") ||
    "https";
  const host =
    req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    req.headers.get("host") ||
    "";
  // Em produção o Next escuta em 127.0.0.1:3010 atrás do nginx. Se os cabeçalhos
  // encaminhados não chegarem, o host seria 127.0.0.1 e o redirect levaria o
  // usuário para um endereço que não existe fora do servidor.
  if (!host || host.startsWith("127.") || host.startsWith("localhost")) {
    return FALLBACK_ORIGIN;
  }
  return `${proto}://${host}`;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))) return NextResponse.next();
  if (TOKEN_PREFIXES.some((p) => pathname.startsWith(p))) return NextResponse.next();

  // O portão depende apenas do segredo de sessão. Não exige AUTH_USERS, porque
  // o diretório de usuários é lido do disco pelas rotas — e o Edge não lê arquivo.
  const secret = process.env.AUTH_SECRET;
  const configured = Boolean(secret && secret.length >= 32);

  // Sem configuração de autenticação o cockpit segue aberto em desenvolvimento,
  // mas nunca em produção — ali ele recusa em vez de expor os dados.
  if (!configured) {
    if (process.env.NODE_ENV === "production" && !PUBLIC_PATHS.includes(pathname)) {
      return new NextResponse("Autenticação não configurada.", { status: 503 });
    }
    return NextResponse.next();
  }

  if (PUBLIC_PATHS.includes(pathname)) return NextResponse.next();

  const token = req.cookies.get("itq_session")?.value;
  const payload = token ? await verifyToken(secret!, token) : null;

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "127.0.0.1";
  const ua = req.headers.get("user-agent") || "desconhecido";
  const bind = (await hmacSign(secret!, `${ip}|${ua}`)).slice(0, 22);

  const valid = payload && payload.typ === "session" && (!payload.bind || payload.bind === bind);

  if (!valid) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }
    const res = NextResponse.redirect(new URL("/login", publicOrigin(req)));
    res.cookies.delete("itq_session");
    return res;
  }

  // Identidade disponível para as rotas, sem reabrir o token.
  const res = NextResponse.next();
  res.headers.set("x-itq-user", payload!.sub);
  res.headers.set("x-itq-role", payload!.role ?? "diretoria");
  res.headers.set("x-itq-scope", payload!.scope ?? "grupo");
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
