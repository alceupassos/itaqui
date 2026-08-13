#!/usr/bin/env bash
# Deploy cockpit-itaqui em root@62.171.181.241
# Domínio: itaqui.strategypartners.com.br
# Uso local:  SSHPWD='...' ./deploy/deploy.sh
set -euo pipefail

HOST="${SSH_HOST:-62.171.181.241}"
USER="${SSH_USER:-root}"
REMOTE_DIR="/var/www/itaqui.strategypartners.com.br"
DOMAIN="itaqui.strategypartners.com.br"
PORT=3010
EMAIL="${CERT_EMAIL:-contato@strategypartners.com.br}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REPO_ROOT="$(cd "$ROOT/.." && pwd)"

# Env de produção, validado antes de qualquer coisa acontecer no servidor.
#
# Este bloco existe porque o envio do .env.local era condicional e silencioso:
# sem o arquivo, o deploy seguia até o fim e anunciava sucesso. O site subia,
# respondia 200, e estava errado — sem AUTH_SECRET o middleware recusa tudo com
# 503, e sem OPENAI_API_KEY a voz devolve o mesmo erro genérico de sempre, que
# é indistinguível de qualquer outra falha. Falha de configuração precisa
# parecer falha de configuração, e precisa parecer antes de mexer em produção.
if [[ ! -f "${ROOT}/.env.local" ]]; then
  echo "ERRO: ${ROOT}/.env.local não existe. O deploy não cria um: veja .env.example." >&2
  exit 1
fi
for k in AUTH_SECRET AUTH_USERS OPENAI_API_KEY; do
  if ! grep -qE "^${k}=.+" "${ROOT}/.env.local"; then
    echo "ERRO: ${k} ausente ou vazia em ${ROOT}/.env.local." >&2
    exit 1
  fi
done

remote() {
  if [[ -n "${SSHPASS:-${SSHPWD:-}}" ]]; then
    export SSHPASS="${SSHPASS:-$SSHPWD}"
    sshpass -e ssh -o StrictHostKeyChecking=accept-new \
      -o PreferredAuthentications=password -o PubkeyAuthentication=no \
      "${USER}@${HOST}" "$@"
  else
    ssh -o StrictHostKeyChecking=accept-new "${USER}@${HOST}" "$@"
  fi
}

# O que NÃO atravessa para produção.
#
# `.env2` é o motivo desta lista existir: ele guarda chaves de outros provedores
# (sem relação com o cockpit) em texto puro, e o rsync o levava junto por não
# estar excluído — credencial que não é usada no servidor não tem por que estar
# nele. `auth-users.txt` vai de propósito: `lib/auth/store.ts` lê o diretório de
# usuários do disco, em `process.cwd()`, e sem ele ninguém entra.
rsync_to() {
  local src="$1" dest="$2"
  if [[ -n "${SSHPASS:-${SSHPWD:-}}" ]]; then
    export SSHPASS="${SSHPASS:-$SSHPWD}"
    sshpass -e rsync -az --delete \
      -e "ssh -o StrictHostKeyChecking=accept-new -o PreferredAuthentications=password -o PubkeyAuthentication=no" \
      --exclude node_modules --exclude .next --exclude .git \
      --exclude '*.pdf' --exclude '*.docx' --exclude 'qr-*.png' \
      --exclude descobertas_CAIO.md --exclude discovery-essencial.md \
      --exclude onde-esta-cada-informacao.md --exclude SEGURANCA.md \
      --exclude .env2 --exclude .DS_Store \
      --exclude .claude --exclude .codex --exclude .cursor --exclude .impeccable \
      "$src" "${USER}@${HOST}:${dest}"
  else
    rsync -az --delete \
      -e "ssh -o StrictHostKeyChecking=accept-new" \
      --exclude node_modules --exclude .next --exclude .git \
      --exclude '*.pdf' --exclude '*.docx' --exclude 'qr-*.png' \
      --exclude descobertas_CAIO.md --exclude discovery-essencial.md \
      --exclude onde-esta-cada-informacao.md --exclude SEGURANCA.md \
      --exclude .env2 --exclude .DS_Store \
      --exclude .claude --exclude .codex --exclude .cursor --exclude .impeccable \
      "$src" "${USER}@${HOST}:${dest}"
  fi
}

echo "==> Preparando remoto"
remote bash -s <<REMOTE
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq nginx certbot python3-certbot-nginx curl ca-certificates rsync
if ! command -v node >/dev/null 2>&1 || [[ "\$(node -v | sed 's/v//' | cut -d. -f1)" -lt 20 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y -qq nodejs
fi
npm i -g pm2
mkdir -p ${REMOTE_DIR}/cockpit-itaqui
REMOTE

echo "==> Enviando código"
rsync_to "${ROOT}/" "${REMOTE_DIR}/cockpit-itaqui/"

# Env de produção (AUTH + voz + Oráculo). Já validado lá em cima.
echo "==> Enviando .env.local"
if [[ -n "${SSHPASS:-${SSHPWD:-}}" ]]; then
  export SSHPASS="${SSHPASS:-$SSHPWD}"
  sshpass -e scp -o StrictHostKeyChecking=accept-new \
    -o PreferredAuthentications=password -o PubkeyAuthentication=no \
    "${ROOT}/.env.local" "${USER}@${HOST}:${REMOTE_DIR}/cockpit-itaqui/.env.local"
else
  scp -o StrictHostKeyChecking=accept-new "${ROOT}/.env.local" "${USER}@${HOST}:${REMOTE_DIR}/cockpit-itaqui/.env.local"
fi

echo "==> Build + nginx + PM2 + SSL"
remote bash -s <<REMOTE
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
DOMAIN="${DOMAIN}"
REMOTE_DIR="${REMOTE_DIR}"
PORT="${PORT}"
EMAIL="${EMAIL}"
HOST_IP="${HOST}"

cd "\$REMOTE_DIR/cockpit-itaqui"
rm -rf node_modules .next
npm ci
npm run build

cp deploy/ecosystem.config.cjs "\$REMOTE_DIR/ecosystem.config.cjs"
cp deploy/nginx-itaqui.conf "/etc/nginx/sites-available/\${DOMAIN}"
ln -sf "/etc/nginx/sites-available/\${DOMAIN}" "/etc/nginx/sites-enabled/\${DOMAIN}"
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable --now nginx
systemctl reload nginx

pm2 delete itaqui >/dev/null 2>&1 || true
pm2 start "\$REMOTE_DIR/ecosystem.config.cjs"
pm2 save
pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true

# SSL — tenta Let's Encrypt; com Cloudflare proxy HTTP-01 costuma funcionar
if ! [[ -d "/etc/letsencrypt/live/\${DOMAIN}" ]]; then
  certbot --nginx -d "\$DOMAIN" --non-interactive --agree-tos -m "\$EMAIL" --redirect || {
    echo "AVISO: certbot falhou. Site fica em HTTP até emitir o cert."
  }
fi
nginx -t && systemctl reload nginx

echo "--- STATUS ---"
pm2 list | grep itaqui || true
ss -tlnp | grep "\$PORT" || true
curl -sS -o /dev/null -w "local:%{http_code}\\n" "http://127.0.0.1:\${PORT}/" || true
curl -sS -o /dev/null -w "http80:%{http_code}\\n" -H "Host: \${DOMAIN}" "http://127.0.0.1/" || true
# A voz subiu? 401 é o esperado — a rota existe e o portão de sessão a protege.
# 404 significa build velho, com a rota faltando, e é exatamente o cenário que o
# próprio VoiceLive antecipa por escrito ao pedir um novo deploy.
curl -sS -o /dev/null -w "session:%{http_code}\\n" -X POST "http://127.0.0.1:\${PORT}/api/voice/session" || true
grep -qE '^OPENAI_API_KEY=.+' "\$REMOTE_DIR/cockpit-itaqui/.env.local" \\
  && echo "voz:env-ok" || echo "voz:AVISO-sem-OPENAI_API_KEY"
ls "/etc/letsencrypt/live/\${DOMAIN}" 2>/dev/null || echo "CERT_PENDING"
echo "DEPLOY_DONE"
REMOTE
