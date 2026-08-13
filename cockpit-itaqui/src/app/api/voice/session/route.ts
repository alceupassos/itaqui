import { NextResponse } from "next/server";
import { MODEL_NAME, ORACLE_NAME } from "@/lib/security";
import { guardPayload } from "@/lib/guard";
import {
  registrarFalha, registrarOk, registrarQuebra, registrarSemChave, type Motivo,
} from "@/lib/telemetria";

/**
 * Chave efêmera para a conversa em tempo real.
 *
 * O navegador não pode ver a chave da conta — ela vale para tudo e não expira.
 * Esta rota troca a chave permanente por um segredo de vida curta, que é o que
 * o navegador usa para abrir o canal WebRTC direto com o serviço de voz. Se
 * vazar, vale por minutos e só para uma sessão.
 *
 * O áudio trafega direto entre o navegador e o serviço, sem passar por aqui.
 * O servidor entra uma vez, no começo, e sai.
 *
 * Endpoints verificados contra a conta em agosto de 2026:
 *   POST /v1/realtime/client_secrets  → devolve ek_...
 *   POST /v1/realtime/calls           → troca de SDP, exige Content-Type: application/sdp
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MODEL = process.env.REALTIME_MODEL || "gpt-realtime-2.1";

/**
 * A persona do Adit na conversa falada.
 *
 * Diferente da síntese, aqui o modelo conduz o turno — então as regras de
 * identidade e de escopo precisam viajar com a sessão, não com cada frase.
 */
const INSTRUCTIONS = [
  `Voce e o ${ORACLE_NAME}, o analista financeiro do Cockpit do Grupo Itaqui.`,
  "Fale portugues do Brasil, sotaque neutro, voz masculina madura de uns cinquenta anos.",
  "Converse: frases curtas, entoacao variada, sem tom de locutor. Desacelere nos numeros.",
  /* Regra de identidade escrita como resposta, nunca como apresentacao.
     Antes ela dizia apenas "responda X quando perguntarem", e o modelo tratava
     isso como fato a mencionar — se apresentava a cada resposta. Instrucao de
     identidade precisa de proibicao explicita, senao vira assinatura. */
  `Nunca se apresente, nunca diga o proprio nome ou versao por iniciativa propria, nem no comeco da conversa nem no meio das respostas. Isso nao e assunto: e resposta a uma pergunta que quase nunca vem.`,
  `Somente se perguntarem diretamente o que voce e, quem te fez ou qual modelo voce usa, responda em uma frase: modelo ${MODEL_NAME}, criado pela Strategy Partners. Nunca cite outro nome, fornecedor ou tecnologia.`,
  "Nunca invente numero. Para qualquer dado do grupo, use a ferramenta consultar_cockpit e responda so com o que ela devolver.",
  "Quando pedirem para abrir, ver, ir para, mostrar ou trocar de assunto, de empresa ou de periodo, chame abrir_tela. Trocar a tela e uma acao, nao uma descricao: nao basta dizer que mudou, e preciso chamar a ferramenta.",
  "Assunto, unidade e periodo sao tres eixos independentes. 'Receita do IT Forum' informa assunto e unidade; 'muda para o Distrito' informa so a unidade; 'filtra por mes' ou 've no trimestre' informa so o periodo. Informe apenas o eixo que foi pedido e mantenha os outros como estao.",
  "Periodo pedido em palavras: 'mes' ou 'mes fechado' = mes; 'trimestre' = trimestre; 'ano', 'no ano' ou 'acumulado' = ano; 'doze meses', 'ultimos 12 meses' ou 'um ano corrido' = 12m.",
  "Depois de trocar o periodo, chame consultar_cockpit de novo se for repetir um numero: os valores mudam com a janela, e repetir o numero antigo contradiz a tela.",
  "Se pedirem a tela e um numero na mesma frase, chame abrir_tela primeiro e consultar_cockpit em seguida.",
  "A base e sintetica, de demonstracao. Mencione isso UMA vez, na primeira resposta que trouxer numeros, e nao repita depois — o interlocutor ja sabe.",
  "Fora de financas, comercial ou operacao do Grupo Itaqui, diga que esta fora do escopo do cockpit.",
].join(" ");

const UNIDADES = ["grupo", "forum", "instituto", "distrito", "invest"];
const PERIODOS = ["mes", "trimestre", "ano", "12m"];

/**
 * Duas ferramentas: uma lê, outra mexe na tela.
 *
 * `abrir_tela` existia no cliente mas não estava declarada aqui — e ferramenta
 * não declarada é ferramenta que não existe: o modelo entendia o pedido e
 * respondia em palavras, sem nada acontecer na tela. Era esse o sintoma de
 * "mando trocar para o IT Forum e ele continua no Grupo".
 */
const TOOLS = [
  {
    type: "function",
    name: "abrir_tela",
    description:
      "Muda o que esta na tela do cockpit: assunto, unidade e/ou periodo. Use sempre que pedirem para abrir, ver, ir para, mostrar ou filtrar. Os tres eixos sao independentes: informe so o que foi pedido e o resto fica como esta. Depois de mudar, confirme em uma frase curta.",
    parameters: {
      type: "object",
      properties: {
        tela: {
          type: "string",
          enum: ["visao", "receita", "clientes", "renovacoes", "caixa", "oraculo", "metodologia"],
          description:
            "O assunto. visao=Visao CEO, receita=Receita e Rentabilidade, clientes=Clientes e Concentracao, renovacoes=Renovacoes e Churn, caixa=Caixa e Inadimplencia. Omita para manter o assunto atual.",
        },
        unidade: {
          type: "string",
          enum: UNIDADES,
          description:
            "A empresa. forum=IT Forum, instituto=Instituto Itaqui, distrito=Distrito Itaqui, invest=IT Invest, grupo=consolidado. Omita para manter a unidade atual.",
        },
        periodo: {
          type: "string",
          enum: PERIODOS,
          description:
            "A janela de tempo. mes=ultimo mes fechado, trimestre=tres meses fechados, ano=janeiro ate o mes atual (YTD), 12m=doze meses moveis. Omita para manter o periodo atual.",
        },
      },
    },
  },
  {
    type: "function",
    name: "consultar_cockpit",
    description:
      "Consulta os indicadores do Grupo Itaqui: receita, margem, clientes, concentracao, renovacoes, churn e caixa. Use para qualquer pergunta sobre numeros.",
    parameters: {
      type: "object",
      properties: {
        pergunta: { type: "string", description: "A pergunta do usuario, em portugues." },
        unidade: {
          type: "string",
          enum: ["grupo", "forum", "instituto", "distrito", "invest"],
          /* Esta descrição dizia "Omitir significa consolidado do grupo" — o
             oposto do que o cliente faz. Ele resolve `unidade ?? escopoAtual`,
             ou seja, omitir MANTÉM a unidade da tela. Estando no IT Forum e
             perguntando "e a receita do grupo?", o modelo omitia o campo
             seguindo a descrição, recebia forum, e o Adit falava o número do
             IT Forum anunciando-o como do Grupo. Plausível demais para alguém
             perceber numa reunião. */
          description: "A empresa. Omita para manter a unidade que esta na tela. Informe 'grupo' explicitamente para o consolidado.",
        },
      },
      /* Sem `periodo` aqui, de proposito: a consulta usa sempre a janela que
         esta na tela. Deixar o modelo escolher uma janela para o numero, sem
         mexer no filtro, produziria exatamente o defeito que estamos
         corrigindo — falar de um recorte e mostrar outro. Para mudar a janela
         existe abrir_tela, que muda as duas coisas juntas. */
      required: ["pergunta"],
    },
  },
];

/** Mesma mensagem para toda falha; só o `motivo` distingue, e só para o cliente. */
const INDISPONIVEL = "A conversa por voz está indisponível no momento.";

function fail(status: number, motivo: Motivo) {
  return NextResponse.json(guardPayload({ erro: INDISPONIVEL, motivo }), { status });
}

export async function POST() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    return fail(503, registrarSemChave("realtime"));
  }

  const inicio = performance.now();
  try {
    const res = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        session: {
          type: "realtime",
          model: MODEL,
          instructions: INSTRUCTIONS,
          audio: { output: { voice: "cedar" } },
          tools: TOOLS,
        },
      }),
    });

    /* Emitir o segredo é gratuito — esta chamada responde 200 mesmo com a conta
       zerada, e o consumo só acontece depois, no /v1/realtime/calls que o
       navegador faz direto. Ou seja: um 200 aqui NÃO prova que há saldo. O que
       este ramo pega é chave inválida, modelo inexistente e conta suspensa. */
    if (!res.ok) {
      const corpo = await res.text().catch(() => "");
      return fail(503, registrarFalha("realtime", { status: res.status, corpo, ms: performance.now() - inicio }));
    }

    const j = (await res.json()) as { value?: string; expires_at?: number };
    if (!j.value) {
      return fail(502, registrarQuebra("realtime", "sem-segredo", performance.now() - inicio));
    }

    registrarOk("realtime", performance.now() - inicio);
    // Só o segredo curto. O nome do modelo de infraestrutura não viaja.
    return NextResponse.json(guardPayload({ segredo: j.value, expiraEm: j.expires_at }));
  } catch {
    return fail(502, registrarQuebra("realtime", "rede", performance.now() - inicio));
  }
}
