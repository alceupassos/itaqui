import { NextResponse } from "next/server";
import { getDataset } from "@/lib/data";
import { answerLocally } from "@/lib/oracle";
import { rateLimit, sanitizeQuestion } from "@/lib/security";
import type { Scope } from "@/lib/analytics";

/**
 * Porta de entrada do ChatGPT no cockpit.
 *
 * O CEO pergunta no ChatGPT dele; o ChatGPT chama esta rota; a resposta sai do
 * mesmo motor analítico que alimenta a tela. Uma fonte de número só.
 *
 * Duas correções ao desenho que circulou por aí: não há Claude nem nenhum
 * modelo de linguagem nesta cadeia — o Oráculo é determinístico, e é por isso
 * que a mesma pergunta devolve o mesmo número hoje e daqui a um mês. E o
 * aviso da base sintética viaja no corpo da resposta, não só na tela, porque
 * aqui quem lê é outra máquina e ela vai repetir o que receber.
 *
 * Autenticação por Bearer, separada da sessão do cockpit: é integração
 * servidor-a-servidor, não gente com navegador.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_SCOPES = new Set<Scope>(["grupo", "forum", "instituto", "distrito", "invest"]);

const DISCLAIMER =
  "Base sintética de demonstração. Os números são gerados por modelo, não são dados reais do Grupo Itaqui e não servem para decisão.";

export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  const expected = process.env.GPT_ACTION_TOKEN;

  if (!expected || expected.length < 24) {
    return NextResponse.json(
      { erro: "Integração não configurada no servidor." },
      { status: 503 },
    );
  }
  if (!token || token !== expected) {
    return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "gpt";
  if (!rateLimit(ip, 30, 60_000).allowed) {
    return NextResponse.json({ erro: "Muitas consultas em sequência." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ erro: "Requisição inválida." }, { status: 400 });
  }

  const { pergunta, unidade } = (body ?? {}) as { pergunta?: unknown; unidade?: unknown };
  const scope: Scope = VALID_SCOPES.has(unidade as Scope) ? (unidade as Scope) : "grupo";
  const guard = sanitizeQuestion(pergunta);

  if (!guard.clean) {
    return NextResponse.json({ erro: "O campo pergunta é obrigatório." }, { status: 400 });
  }

  const r = answerLocally(getDataset(), scope, guard.clean);

  return NextResponse.json({
    resposta: [r.headline, ...r.body].join("\n\n"),
    recomendacao: r.recommendation,
    indicadores: r.metrics.map((m) => ({ nome: m.label, valor: m.value, contexto: m.hint })),
    confianca: r.confidence,
    unidade: scope,
    aviso: DISCLAIMER,
    fonte: "Motor analítico do Cockpit Itaqui (determinístico)",
  });
}
