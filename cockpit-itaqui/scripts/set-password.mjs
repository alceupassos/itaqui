/**
 * Troca a senha de um usuário já existente, preservando nome, papel, escopo e
 * — o que mais importa — o segredo TOTP. O autenticador já cadastrado continua
 * funcionando; só o hash da senha muda.
 *
 *   node scripts/set-password.mjs itaqui@strategypartners.com.br 'senha aqui'
 *   node scripts/set-password.mjs itaqui@strategypartners.com.br 'senha aqui' --write
 *
 * Sem --write ele apenas imprime a linha nova, para você conferir e colar.
 * Com --write ele reescreve o .env.local e deixa um .env.local.bak ao lado.
 *
 * Para criar um usuário do zero (senha e 2FA novos), use scripts/new-user.mjs.
 */
import { webcrypto } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, copyFileSync } from "node:fs";
import { join } from "node:path";

if (!globalThis.crypto) globalThis.crypto = webcrypto;

const enc = new TextEncoder();
const b64u = (b) => Buffer.from(b).toString("base64url");

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, key, 256);
  return `pbkdf2.310000.${b64u(salt)}.${b64u(new Uint8Array(bits))}`;
}

/* ------------------------------------------------------------------ argumentos */

const args = process.argv.slice(2);
const write = args.includes("--write");
const [emailArg, password] = args.filter((a) => a !== "--write");

if (!emailArg || !password) {
  console.error(`Uso: node scripts/set-password.mjs <email> '<senha>' [--write]

Coloque a senha entre aspas simples — sem elas o shell come os caracteres
especiais e você grava o hash de uma senha diferente da que pretendia.`);
  process.exit(1);
}

const email = emailArg.trim().toLowerCase();

/* ------------------------------------------------------------------ leitura do .env.local */

const envPath = join(process.cwd(), ".env.local");
if (!existsSync(envPath)) {
  console.error(`Não encontrei ${envPath}. Rode a partir da raiz de cockpit-itaqui.`);
  process.exit(1);
}

const original = readFileSync(envPath, "utf8");
const lines = original.split("\n");
const idx = lines.findIndex((l) => l.trimStart().startsWith("AUTH_USERS="));
if (idx === -1) {
  console.error("Não há AUTH_USERS no .env.local.");
  process.exit(1);
}

// O valor pode vir entre aspas simples ou duplas — preserva-se o mesmo estilo na volta.
let value = lines[idx].slice(lines[idx].indexOf("=") + 1).trim();
let quote = "";
if ((value.startsWith("'") && value.endsWith("'")) || (value.startsWith('"') && value.endsWith('"'))) {
  quote = value[0];
  value = value.slice(1, -1);
}

/* ------------------------------------------------------------------ troca do hash */

const records = value.split(";").map((r) => r.trim()).filter(Boolean);
const hit = records.findIndex((r) => r.split("|")[0]?.trim().toLowerCase() === email);

if (hit === -1) {
  const known = records.map((r) => r.split("|")[0]?.trim()).filter(Boolean);
  console.error(`"${email}" não está no diretório.
Cadastrados: ${known.join(", ") || "nenhum"}

Para criar um usuário novo use scripts/new-user.mjs.`);
  process.exit(1);
}

const fields = records[hit].split("|").map((s) => s.trim());
const [, name, role, scope, oldHash, totpSecret] = fields;

if (!totpSecret) {
  console.error("A entrada não tem segredo TOTP. Reprovisione com scripts/new-user.mjs.");
  process.exit(1);
}

const passwordHash = await hashPassword(password);
fields[4] = passwordHash;
records[hit] = fields.join("|");

const rebuilt = records.join(";");
lines[idx] = `AUTH_USERS=${quote}${rebuilt}${quote}`;

/* ------------------------------------------------------------------ saída */

console.log(`
Senha regravada
────────────────────────────────────────────────────────
E-mail       ${email}
Nome         ${name}
Papel        ${role}   Escopo  ${scope}
Segredo 2FA  ${totpSecret}   (preservado — não precisa recadastrar o autenticador)

hash antigo  ${oldHash.slice(0, 42)}…
hash novo    ${passwordHash.slice(0, 42)}…
`);

if (write) {
  copyFileSync(envPath, `${envPath}.bak`);
  writeFileSync(envPath, lines.join("\n"), "utf8");
  console.log(`.env.local reescrito. Cópia do anterior em .env.local.bak
Reinicie o servidor — o Next só lê .env.local ao subir.
────────────────────────────────────────────────────────
`);
} else {
  console.log(`Linha nova (substitua a AUTH_USERS do .env.local, mantendo as aspas):

${lines[idx]}

Ou rode de novo com --write para aplicar automaticamente.
────────────────────────────────────────────────────────
`);
}
