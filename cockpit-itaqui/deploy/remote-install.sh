#!/usr/bin/env bash
# Runs on the VPS as root.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

REMOTE_DIR="/var/www/itaqui.strategypartners.com.br"
DOMAIN="itaqui.strategypartners.com.br"
PORT=3010
EMAIL="${CERT_EMAIL:-contato@strategypartners.com.br}"
HOST_IP="${HOST_IP:-62.171.181.241}"

apt-get update -qq
apt-get install -y -qq nginx certbot python3-certbot-nginx curl ca-certificates

if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | sed 's/v//' | cut -d. -f1)" -lt 20 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y -qq nodejs
fi
npm i -g pm2

cd "$REMOTE_DIR/cockpit-itaqui"

# Verifica o ambiente ANTES de construir — e recusa em vez de inventar um.
#
# Aqui havia a criação de um .env.local mínimo, só com as quatro chaves do
# Oráculo, e ela acontecia depois do build. Duas coisas erradas. A primeira é a
# ordem: o build rodava sem ambiente nenhum. A segunda é mais séria — escrever
# um arquivo incompleto produz um servidor que sobe, responde 200 e está errado.
# Sem AUTH_SECRET o middleware recusa o cockpit inteiro com 503; sem
# OPENAI_API_KEY a voz devolve o mesmo erro genérico de qualquer outra falha.
# Um deploy que aborta com o nome da chave que falta é melhor do que um deploy
# que "funciona" e precisa ser investigado depois.
if [[ ! -f .env.local ]]; then
  echo "ERRO: .env.local ausente em $REMOTE_DIR/cockpit-itaqui." >&2
  echo "Este script NÃO cria um — deploy/deploy.sh envia o seu. Modelo: .env.example" >&2
  exit 1
fi
for k in AUTH_SECRET AUTH_USERS OPENAI_API_KEY; do
  if ! grep -qE "^${k}=.+" .env.local; then
    echo "ERRO: ${k} ausente ou vazia em .env.local." >&2
    exit 1
  fi
done

npm ci
npm run build

mkdir -p /etc/ssl/cloudflare /etc/nginx/sites-available /etc/nginx/sites-enabled
if [[ ! -f /etc/ssl/cloudflare/${DOMAIN}.pem ]]; then
  openssl req -x509 -nodes -newkey rsa:2048 -days 825 \
    -keyout "/etc/ssl/cloudflare/${DOMAIN}.key" \
    -out "/etc/ssl/cloudflare/${DOMAIN}.pem" \
    -subj "/CN=${DOMAIN}"
  chmod 600 "/etc/ssl/cloudflare/${DOMAIN}.key"
fi

cp deploy/ecosystem.config.cjs "$REMOTE_DIR/ecosystem.config.cjs"
cp deploy/nginx-itaqui.conf "/etc/nginx/sites-available/${DOMAIN}"
ln -sf "/etc/nginx/sites-available/${DOMAIN}" "/etc/nginx/sites-enabled/${DOMAIN}"
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable --now nginx
systemctl reload nginx

pm2 delete itaqui >/dev/null 2>&1 || true
pm2 start "$REMOTE_DIR/ecosystem.config.cjs"
pm2 save
pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true

ufw allow OpenSSH >/dev/null 2>&1 || true
ufw allow 80/tcp >/dev/null 2>&1 || true
ufw allow 443/tcp >/dev/null 2>&1 || true

ORIGIN_IP=$(getent ahostsv4 "$DOMAIN" 2>/dev/null | awk '{print $1}' | head -1 || true)
echo "DNS ${DOMAIN} -> ${ORIGIN_IP:-unknown}"
if [[ "${ORIGIN_IP:-}" == "$HOST_IP" ]] && [[ ! -d "/etc/letsencrypt/live/${DOMAIN}" ]]; then
  certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$EMAIL" --redirect || echo CERT_SKIP
fi

echo "--- STATUS ---"
pm2 list | grep itaqui || true
ss -tlnp | grep "$PORT" || true
curl -sS -o /dev/null -w "local:%{http_code}\n" "http://127.0.0.1:${PORT}/" || true
# 401 = a rota de voz existe e o portão de sessão a protege. 404 = build velho.
curl -sS -o /dev/null -w "session:%{http_code}\n" -X POST "http://127.0.0.1:${PORT}/api/voice/session" || true
ls "/etc/letsencrypt/live/${DOMAIN}" 2>/dev/null || echo "CERT_PENDING_OR_ORIGIN"
echo "DEPLOY_DONE"
