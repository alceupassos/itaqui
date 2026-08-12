import { NextResponse } from "next/server";

/**
 * Schema OpenAPI da GPT Action.
 *
 * É servido pela própria aplicação, e não colado à mão no painel da OpenAI, por
 * um motivo prático: schema copiado envelhece calado. Quando um campo mudar, o
 * ChatGPT continua mandando o formato antigo e o erro aparece semanas depois,
 * numa pergunta que ninguém consegue reproduzir.
 *
 * A URL do servidor é derivada da requisição, então o mesmo código serve o
 * ambiente local e o domínio de produção sem configuração.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  const host = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim()
    || req.headers.get("host")
    || "itaqui.strategypartners.com.br";

  return NextResponse.json({
    openapi: "3.1.0",
    info: {
      title: "Cockpit Itaqui — consulta analítica",
      version: "1.0.0",
      description:
        "Consulta os indicadores do Grupo Itaqui. Responde pelo motor analítico determinístico do cockpit. A base é sintética, de demonstração: toda resposta traz o campo aviso, que deve ser repassado ao usuário.",
    },
    servers: [{ url: `${proto}://${host}` }],
    paths: {
      "/api/gpt/consultar": {
        post: {
          operationId: "consultarCockpitItaqui",
          summary: "Pergunta sobre receita, margem, clientes, renovações ou caixa do Grupo Itaqui",
          description:
            "Envia uma pergunta em português sobre os indicadores do grupo ou de uma unidade. Use sempre que o usuário perguntar sobre números do Grupo Itaqui, do IT Forum, do Instituto Itaqui, do Distrito Itaqui ou do IT Invest.",
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["pergunta"],
                  properties: {
                    pergunta: {
                      type: "string",
                      description: "A pergunta do usuário, em português, sem alteração.",
                    },
                    unidade: {
                      type: "string",
                      enum: ["grupo", "forum", "instituto", "distrito", "invest"],
                      description:
                        "Recorte da consulta. Omitir significa consolidado do grupo. Use forum para IT Forum, instituto para Instituto Itaqui, distrito para Distrito Itaqui e invest para IT Invest.",
                    },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Resposta do motor analítico",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      resposta: { type: "string", description: "Texto da análise." },
                      recomendacao: { type: "string", description: "Ação sugerida, quando houver." },
                      indicadores: {
                        type: "array",
                        description: "Números que sustentam a resposta.",
                        items: {
                          type: "object",
                          properties: {
                            nome: { type: "string" },
                            valor: { type: "string" },
                            contexto: { type: "string" },
                          },
                        },
                      },
                      confianca: { type: "number", description: "Confiança da leitura, de 0 a 100." },
                      unidade: { type: "string" },
                      aviso: {
                        type: "string",
                        description: "Aviso obrigatório sobre a natureza dos dados. Repasse ao usuário.",
                      },
                      fonte: { type: "string" },
                    },
                  },
                },
              },
            },
            "400": { description: "Pergunta ausente ou requisição inválida" },
            "401": { description: "Token ausente ou inválido" },
            "429": { description: "Muitas consultas em sequência" },
            "503": { description: "Integração não configurada no servidor" },
          },
        },
      },
    },
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer" },
      },
    },
  });
}
