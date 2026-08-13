import { NextResponse } from "next/server";
import { saudeAtual } from "@/lib/telemetria";

/**
 * O único lugar onde a diferença entre "sem crédito", "sem chave" e "quebrou"
 * é legível.
 *
 * Na tela, as três falham igual e em silêncio — é o requisito, e o `guard.ts`
 * garante. Mas alguém precisa conseguir distinguir, senão a próxima vez que a
 * conta zerar o diagnóstico recomeça do zero, que foi exatamente o que
 * aconteceu.
 *
 * Não passa por `guardPayload`: os valores são enum fechado gerado pelo nosso
 * código (`Estado`, em telemetria.ts), nunca texto de fornecedor. Passar aqui
 * seria pedir para o filtro apagar justamente a informação que a rota existe
 * para entregar.
 *
 * A proteção vem do middleware: `/api/voice/health` não está em `PUBLIC_PATHS`
 * nem em `TOKEN_PREFIXES`, então sem o cookie `itq_session` a resposta é 401
 * antes de chegar aqui.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(saudeAtual(), {
    headers: { "Cache-Control": "no-store" },
  });
}
