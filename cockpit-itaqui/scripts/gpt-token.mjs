/**
 * Gera a chave que o dono cola no ChatGPT para consultar o cockpit.
 *
 *   node scripts/gpt-token.mjs
 *
 * A chave é só dele. Quem a tiver consegue perguntar ao motor analítico —
 * por isso ela vai no painel da Action, num campo de senha, e nunca no prompt,
 * nas instruções do GPT ou em qualquer texto que o modelo consiga repetir.
 */
import { webcrypto } from "node:crypto";
if (!globalThis.crypto) globalThis.crypto = webcrypto;

const token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
const host = process.argv[2] || "itaqui.strategypartners.com.br";

console.log(`
Chave de integração com o ChatGPT
────────────────────────────────────────────────────────
1. No servidor, acrescente ao .env.local e reinicie:

GPT_ACTION_TOKEN='${token}'

2. No ChatGPT — Explorar GPTs › Criar › Configurar › Criar nova ação:

   Autenticação      Tipo: Chave de API
                     Chave: ${token}
                     Tipo de autenticação: Bearer

   Importar de URL:  https://${host}/api/gpt/openapi.json

3. Nas instruções do GPT, cole:

   Use a ação consultarCockpitItaqui sempre que a pergunta for sobre números
   do Grupo Itaqui ou de suas unidades — receita, margem, clientes, renovações,
   churn ou caixa. Envie a pergunta original no campo "pergunta" e, quando o
   usuário citar uma unidade, preencha "unidade". Nunca invente números: use
   apenas o que a ação devolver. Sempre repasse ao usuário o conteúdo do campo
   "aviso" junto com a resposta.

────────────────────────────────────────────────────────
A chave aparece uma vez. Se perder, gere outra e troque nos dois lugares.
`);
