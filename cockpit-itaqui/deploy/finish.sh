#!/usr/bin/env bash
set -euo pipefail
DOMAIN=itaqui.angra.io
REMOTE_DIR=/var/www/itaqui.angra.io
HOST_IP=169.58.71.28

mkdir -p "$REMOTE_DIR/cockpit-itaqui/deploy"
cp /tmp/nginx-itaqui.conf "$REMOTE_DIR/cockpit-itaqui/deploy/"
cp /tmp/ecosystem.config.cjs "$REMOTE_DIR/cockpit-itaqui/deploy/"
cp /tmp/nginx-itaqui.conf "/etc/nginx/sites-available/${DOMAIN}"
ln -sf "/etc/nginx/sites-available/${DOMAIN}" "/etc/nginx/sites-enabled/${DOMAIN}"
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable --now nginx
systemctl reload nginx

cd "$REMOTE_DIR/cockpit-itaqui"
if [[ ! -f .env.local ]]; then
  printf 'ORACLE_ENABLED=false\nORACLE_ENDPOINT=\nORACLE_API_KEY=\nORACLE_MODEL_ID=\n' > .env.local
fi

pm2 delete itaqui >/dev/null 2>&1 || true
PORT=3010 HOSTNAME=127.0.0.1 pm2 start npm --name itaqui --cwd "$REMOTE_DIR/cockpit-itaqui" -- start -- -p 3010 -H 127.0.0.1
pm2 save
pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true

ORIGIN_IP=$(getent ahostsv4 "$DOMAIN" 2>/dev/null | awk '{print $1}' | head -1 || true)
echo "DNS=${ORIGIN_IP:-unknown}"
if [[ "${ORIGIN_IP:-}" == "$HOST_IP" ]]; then
  certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m contato@angra.io --redirect
  nginx -t && systemctl reload nginx
  echo CERT_OK
else
  echo CERT_SKIP_CF
fi

echo "--- STATUS ---"
pm2 list | grep itaqui || true
ss -tlnp | grep 3010 || true
curl -sS -o /dev/null -w "local:%{http_code}\n" http://127.0.0.1:3010/ || true
curl -sS -o /dev/null -w "http80:%{http_code}\n" -H "Host: ${DOMAIN}" http://127.0.0.1/ || true
ls "/etc/letsencrypt/live/${DOMAIN}" 2>/dev/null || echo CERT_PENDING
echo FINISH_OK
