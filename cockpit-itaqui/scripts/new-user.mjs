/**
 * Provisiona um usuário do cockpit.
 *   node scripts/new-user.mjs alceu@grupoitaqui.com.br "Alceu Passos" ceo grupo
 * A senha é gerada aleatoriamente e mostrada uma única vez.
 */
import { webcrypto } from "node:crypto";
if (!globalThis.crypto) globalThis.crypto = webcrypto;

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const enc = new TextEncoder();
const b64u = (b) => Buffer.from(b).toString("base64url");

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, key, 256);
  return `pbkdf2.310000.${b64u(salt)}.${b64u(new Uint8Array(bits))}`;
}

function base32(bytes) {
  let bits = 0, value = 0, out = "";
  for (const b of bytes) {
    value = (value << 8) | b; bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

const [email, name, role = "diretoria", scope = "grupo"] = process.argv.slice(2);
if (!email || !name) {
  console.error('Uso: node scripts/new-user.mjs email "Nome" [papel] [escopo]');
  process.exit(1);
}

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*";
const bytes = crypto.getRandomValues(new Uint8Array(20));
const password = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
const totpSecret = base32(crypto.getRandomValues(new Uint8Array(20)));
const passwordHash = await hashPassword(password);

const uri = `otpauth://totp/${encodeURIComponent("Cockpit Itaqui")}:${encodeURIComponent(email)}?secret=${totpSecret}&issuer=${encodeURIComponent("Cockpit Itaqui")}&algorithm=SHA1&digits=6&period=30`;

console.log(`
Usuário provisionado
────────────────────────────────────────────────────────
E-mail    ${email}
Senha     ${password}
            ↑ entregue por canal seguro e exija a troca no primeiro acesso

Segredo 2FA  ${totpSecret}
QR / URI     ${uri}

Acrescente esta linha à variável AUTH_USERS do .env.local (mantenha as aspas simples):

${email}|${name}|${role}|${scope}|${passwordHash}|${totpSecret}
────────────────────────────────────────────────────────
`);
