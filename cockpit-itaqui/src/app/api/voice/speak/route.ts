import { NextResponse } from "next/server";
import { guardPayload, guardText } from "@/lib/guard";
import {
  registrarFalha, registrarOk, registrarQuebra, registrarSemChave, type Motivo,
} from "@/lib/telemetria";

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

/**
 * `motivo` é a única coisa que distingue as falhas para quem chama.
 *
 * A mensagem continua sendo a mesma para todas — o usuário não pode saber que a
 * conta zerou. Mas o cliente precisa: sem crédito, insistir a cada pergunta é
 * gastar um round-trip para receber o mesmo 503. Enum fechado, atrás do cookie
 * de sessão, no corpo e não no status: um 402 no status viajaria para o log do
 * nginx e para qualquer ferramenta no caminho, que é o vazamento que o
 * `guard.ts` existe para impedir.
 */
function fail(erro: string, status: number, motivo?: Motivo) {
  return NextResponse.json(guardPayload({ erro, ...(motivo ? { motivo } : {}) }), { status });
}

export async function POST(req: Request) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    return fail("Voz não configurada no servidor.", 503, registrarSemChave("tts"));
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("Requisição inválida.", 400);
  }

  const { texto } = (body ?? {}) as { texto?: unknown };
  if (typeof texto !== "string" || !texto.trim()) {
    return fail("Texto ausente.", 400);
  }

  // O mesmo filtro de identidade da resposta escrita: o que a voz fala nunca
  // pode nomear fornecedor, modelo ou infraestrutura. Cota some por inteiro.
  const clean = guardText(texto, "").slice(0, MAX_CHARS);
  if (!clean) {
    return fail("Não foi possível gerar o áudio.", 502);
  }

  const inicio = performance.now();
  try {
    const res = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4o-mini-tts",
        /* Cedar, e não onyx.
           onyx é do catálogo antigo e entrega leitura de locutor: entoação
           regular, cada frase igual à anterior. Cedar e Marin são as vozes que
           a própria OpenAI recomenda para qualidade de fala, e a diferença
           audível é justamente a irregularidade — respiração, hesitação,
           ênfase que muda conforme a frase. É isso que separa conversa de
           narração. Entre as duas, Cedar é a masculina. */
        voice: "cedar",
        input: clean,
        /* A instrução descreve uma pessoa e uma situação, não parâmetros.
           "Ritmo pausado, tom baixo" produz locutor lento; descrever quem fala
           e para quem produz fala. O modelo responde muito melhor a papel do
           que a ajuste. */
        instructions:
          "Você é um analista financeiro sênior brasileiro conversando com o CEO " +
          "na sala dele, olho no olho. Português do Brasil, sotaque neutro, voz " +
          "masculina de uns cinquenta anos. Fale como quem conversa, não como quem " +
          "lê: varie a entoação entre as frases, respire naturalmente, desacelere " +
          "um pouco ao dizer números e valores porque são o que importa. " +
          "Tom sóbrio e seguro, sem entusiasmo de vendedor. Notícia ruim se diz " +
          "com calma, sem drama e sem suavizar.",
        response_format: "mp3",
        /* Sem `speed`. Forçar velocidade estica ou comprime o áudio depois de
           pronto e é o que mais devolve som robótico — o ritmo tem que vir da
           interpretação, não de pós-processamento. */
      }),
    });

    /* O corpo do erro é lido, não descartado.
       Ele era jogado fora aqui — e foi por isso que "a conta ficou sem crédito"
       chegou ao usuário como "o Adit ficou mudo", sem nada em lugar nenhum
       explicando a diferença. A leitura acontece só neste ramo, e o que sai
       dela é um código curto: a prosa do fornecedor não é registrada. */
    if (!res.ok) {
      const corpo = await res.text().catch(() => "");
      const motivo = registrarFalha("tts", { status: res.status, corpo, ms: performance.now() - inicio });
      return fail("Não foi possível gerar o áudio.", 503, motivo);
    }

    const audio = await res.arrayBuffer();
    registrarOk("tts", performance.now() - inicio);
    return new NextResponse(audio, {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
    });
  } catch {
    // A voz é conforto, não função: falhar aqui nunca pode derrubar a resposta
    // escrita, que já está na tela.
    const motivo = registrarQuebra("tts", "rede", performance.now() - inicio);
    return fail("Não foi possível gerar o áudio.", 502, motivo);
  }
}
