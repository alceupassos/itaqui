/**
 * Diagnóstico da autenticação.
 *   node scripts/auth-doctor.mjs "senha-para-testar"
 * Lê o .env.local pelo mesmo caminho do Next e diz exatamente onde quebra.
 */
import { webcrypto } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
if (!globalThis.crypto) globalThis.crypto = webcrypto;

const enc = new TextEncoder();
const b64u = (b) => Buffer.from(b).toString("base64url");
const b64ud = (s) => new Uint8Array(Buffer.from(s, "base64url"));
const ok = (m) => console.log(`  \x1b[32m✓\x1b[0m ${m}`);
const bad = (m) => console.log(`  \x1b[31m✗\x1b[0m ${m}`);
const info = (m) => console.log(`    ${m}`);

console.log("\nDiagnóstico da autenticação — Cockpit Itaqui\n" + "─".repeat(56));

// 1. arquivo
const file = ".env.local";
if (!existsSync(file)) {
  bad(`${file} não existe nesta pasta`);
  info("Rode o comando a partir de ~/angra/itaqui/cockpit-itaqui");
  process.exit(1);
}
ok(`${file} encontrado`);

// 2. carrega pelo mesmo mecanismo do Next
const { loadEnvConfig } = await import("@next/env").catch(() => ({ loadEnvConfig: null }));
if (loadEnvConfig) {
  loadEnvConfig(process.cwd(), true, { info: () => {}, error: () => {} });
  ok("variáveis carregadas via @next/env (mesmo caminho do servidor)");
} else {
  // fallback simples
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith("'") && v.endsWith("'")) || (v.startsWith('"') && v.endsWith('"'))) v = v.slice(1, -1);
    process.env[m[1]] = v;
  }
  ok("variáveis carregadas por parser próprio");
}

// 3. AUTH_SECRET
const secret = process.env.AUTH_SECRET;
if (!secret) bad("AUTH_SECRET ausente");
else if (secret.length < 32) bad(`AUTH_SECRET tem ${secret.length} caracteres — mínimo 32`);
else ok(`AUTH_SECRET presente (${secret.length} caracteres)`);

// 4. AUTH_USERS
const raw = process.env.AUTH_USERS;
if (!raw) {
  bad("AUTH_USERS ausente — o servidor responderia 503, não 'credenciais inválidas'");
  process.exit(1);
}
ok(`AUTH_USERS presente (${raw.length} caracteres)`);

if (raw.startsWith("'") || raw.startsWith('"')) {
  bad("valor começa com aspas — o parser não removeu as aspas");
  info("Esse é o problema: o e-mail fica com uma aspa colada e nunca casa.");
}

const lines = raw.split(/\n|;/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
ok(`${lines.length} linha(s) de usuário`);

let failure = false;
for (const line of lines) {
  const parts = line.split("|").map((s) => s?.trim());
  const [email, name, role, scope, hash, totp] = parts;
  console.log(`\n  Usuário: ${email}`);
  if (parts.length !== 6) { bad(`esperado 6 campos separados por |, encontrado ${parts.length}`); failure = true; continue; }
  if (!/^[^@\s]+@[^@\s]+$/.test(email || "")) { bad(`e-mail com formato inesperado: "${email}"`); failure = true; }
  else ok("e-mail bem formado");

  const hp = (hash || "").split(".");
  if (hp.length !== 4 || hp[0] !== "pbkdf2") {
    bad(`hash em formato inesperado (${hp.length} partes)`);
    info(`recebido: ${String(hash).slice(0, 40)}...`);
    if (String(hash).includes("$")) info("contém '$' — formato antigo. Gere de novo com auth:new-user.");
    if (hp.length < 4) info("partes faltando — provável expansão de variável comeu pedaços do hash.");
    failure = true;
  } else ok(`hash íntegro (${hp[1]} iterações)`);

  if (!/^[A-Z2-7]{16,}$/.test(totp || "")) { bad("segredo TOTP em formato inesperado"); failure = true; }
  else ok("segredo TOTP bem formado");

  const test = process.argv[2];
  if (test && hp.length === 4) {
    const key = await crypto.subtle.importKey("raw", enc.encode(test), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: b64ud(hp[2]), iterations: +hp[1], hash: "SHA-256" }, key, 256);
    if (b64u(new Uint8Array(bits)) === hp[3]) ok("SENHA INFORMADA CONFERE com este usuário");
    else { bad("senha informada NÃO confere"); failure = true; }
  }

  if (totp && /^[A-Z2-7]{16,}$/.test(totp)) {
    const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    const dec = (s) => { let b = 0, v = 0; const o = []; for (const c of s) { const i = B32.indexOf(c); if (i < 0) continue; v = (v << 5) | i; b += 5; if (b >= 8) { o.push((v >>> (b - 8)) & 255); b -= 8; } } return new Uint8Array(o); };
    const k = await crypto.subtle.importKey("raw", dec(totp), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
    const ctr = Math.floor(Date.now() / 1000 / 30);
    const buf = new ArrayBuffer(8); const dv = new DataView(buf);
    dv.setUint32(0, Math.floor(ctr / 2 ** 32)); dv.setUint32(4, ctr >>> 0);
    const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, buf));
    const off = sig[sig.length - 1] & 15;
    const code = (((sig[off] & 127) << 24) | (sig[off + 1] << 16) | (sig[off + 2] << 8) | sig[off + 3]) % 1e6;
    info(`código TOTP válido agora: ${String(code).padStart(6, "0")}`);
  }
}

console.log("\n" + "─".repeat(56));
console.log(failure ? "Há problema na configuração — veja os ✗ acima.\n" : "Configuração íntegra. Se o login ainda falhar, o servidor não foi reiniciado.\n");
