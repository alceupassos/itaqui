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
      "$src" "${USER}@${HOST}:${dest}"
  else
    rsync -az --delete \
      -e "ssh -o StrictHostKeyChecking=accept-new" \
      --exclude node_modules --exclude .next --exclude .git \
      --exclude '*.pdf' --exclude '*.docx' --exclude 'qr-*.png' \
      --exclude descobertas_CAIO.md --exclude discovery-essencial.md \
      --exclude onde-esta-cada-informacao.md --exclude SEGURANCA.md \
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

# Env de produção (AUTH + Oráculo)
if [[ -f "${ROOT}/.env.local" ]]; then
  echo "==> Enviando .env.local"
  if [[ -n "${SSHPASS:-${SSHPWD:-}}" ]]; then
    export SSHPASS="${SSHPASS:-$SSHPWD}"
    sshpass -e scp -o StrictHostKeyChecking=accept-new \
      -o PreferredAuthentications=password -o PubkeyAuthentication=no \
      "${ROOT}/.env.local" "${USER}@${HOST}:${REMOTE_DIR}/cockpit-itaqui/.env.local"
  else
    scp -o StrictHostKeyChecking=accept-new "${ROOT}/.env.local" "${USER}@${HOST}:${REMOTE_DIR}/cockpit-itaqui/.env.local"
  fi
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
npm ci
rm -rf .next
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
ls "/etc/letsencrypt/live/\${DOMAIN}" 2>/dev/null || echo "CERT_PENDING"
echo "DEPLOY_DONE"
REMOTE
