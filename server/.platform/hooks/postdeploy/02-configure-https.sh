#!/usr/bin/env bash
set -euo pipefail

if [[ "${NODE_ENV:-}" != "production" ]]; then
    exit 0
fi

DOMAIN="api.off-course.gleeze.com"
CERT_DIR="/etc/letsencrypt/live/$DOMAIN"
WEBROOT="/var/www/letsencrypt"
CONF="/etc/nginx/conf.d/99-off-course-https.conf"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TEMPLATE="$SCRIPT_DIR/../../off-course/https.conf"

echo "Configuring OFF COURSE HTTPS"

if ! command -v certbot >/dev/null 2>&1; then
    dnf install -y certbot
fi

mkdir -p "$WEBROOT/.well-known/acme-challenge"

if [[ ! -s "$CERT_DIR/fullchain.pem" || ! -s "$CERT_DIR/privkey.pem" ]]; then
    : "${TLS_CERT_EMAIL:?Certificate email is required}"

    certbot certonly --webroot \
        -w "$WEBROOT" \
        -d "$DOMAIN" \
        --non-interactive \
        --agree-tos \
        --email "$TLS_CERT_EMAIL"
fi

BACKUP_DIR="$(mktemp -d)"
trap 'rm -rf "$BACKUP_DIR"' EXIT

if [[ -f "$CONF" ]]; then
    cp "$CONF" "$BACKUP_DIR/previous.conf"
fi

install -m 644 "$TEMPLATE" "$CONF"

if ! nginx -t || ! systemctl reload nginx; then
    if [[ -f "$BACKUP_DIR/previous.conf" ]]; then
        cp "$BACKUP_DIR/previous.conf" "$CONF"
    else
        rm -f "$CONF"
    fi

    nginx -t && systemctl reload nginx
    exit 1
fi

mkdir -p /etc/letsencrypt/renewal-hooks/deploy

cat > /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh <<'HOOK_END'
#!/bin/bash
set -e
nginx -t
systemctl reload nginx
HOOK_END

chmod 755 /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh

systemctl enable --now certbot-renew.timer

curl --fail --silent --show-error \
    --retry 5 --retry-connrefused --retry-delay 2 \
    --max-time 15 \
    --resolve "$DOMAIN:443:127.0.0.1" \
    "https://$DOMAIN/api/health"

echo "OFF COURSE HTTPS configured successfully"
