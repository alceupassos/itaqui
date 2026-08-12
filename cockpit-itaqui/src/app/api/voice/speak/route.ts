import { NextResponse } from "next/server";
import { scrubIdentity } from "@/lib/security";

/**
 * A voz do Adit.
 *
 * O nome vem de Adelson, fundador, com o IT do IT Forum — a revista que
 * começou tudo. Voz masculina, madura, ritmo baixo: o Adit informa e às vezes
 * dá notícia ruim, e notícia ruim dita com entusiasmo soa falsa.
 *
 * A divisão de trabalho é deliberada e vale registrar: a síntese de áudio é
 * externa, o raciocínio não. O texto que chega aqui já saiu do motor do
 * cockpit — este endereço converte em som e nada mais. Trocar de fornecedor de
 * voz amanhã não muda um número.
 *
 * A chave nunca sai do servidor. O navegador manda texto e recebe áudio.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_CHARS = 2400;

export async function POST(req: Request) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    return NextResponse.json({ erro: "Voz não configurada no servidor." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ erro: "Requisição inválida." }, { status: 400 });
  }

  const { texto } = (body ?? {}) as { texto?: unknown };
  if (typeof texto !== "string" || !texto.trim()) {
    return NextResponse.json({ erro: "Texto ausente." }, { status: 400 });
  }

  // O mesmo filtro de identidade da resposta escrita: o que a voz fala nunca
  // pode nomear fornecedor, modelo ou infraestrutura.
  const clean = scrubIdentity(texto).slice(0, MAX_CHARS);

  try {
    const res = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4o-mini-tts",
        // onyx é a voz masculina mais grave do catálogo — a que menos soa jovem
        voice: "onyx",
        input: clean,
        instructions:
          "Fale em português do Brasil, com sotaque neutro. Voz masculina madura, " +
          "de executivo sênior. Ritmo pausado e tom baixo, seguro, sem entusiasmo " +
          "comercial. Faça pausas curtas depois de números e valores. Trate " +
          "notícia ruim com sobriedade, nunca com dramaticidade.",
        response_format: "mp3",
        speed: 0.96,
      }),
    });

    if (!res.ok) throw new Error("upstream");

    return new NextResponse(await res.arrayBuffer(), {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
    });
  } catch {
    // A voz é conforto, não função: falhar aqui nunca pode derrubar a resposta
    // escrita, que já está na tela.
    return NextResponse.json({ erro: "Não foi possível gerar o áudio." }, { status: 502 });
  }
}
