#!/bin/bash

# Script to generate nginx server blocks for all verified custom domains
# Usage: ./generate-nginx-custom-domains.sh > /tmp/custom-domains-nginx.conf

# Database connection details (update these)
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-novumdesk}"
DB_USER="${DB_USER:-postgres}"

# Get all verified custom domains from database
PSQL="psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -t -A"

echo "# Auto-generated nginx config for Novumdesk custom domains"
echo "# Generated at: $(date)"
echo "# DO NOT EDIT MANUALLY - This file is auto-generated"
echo ""

# Query verified custom domains
DOMAINS=$($PSQL -c "SELECT custom_domain FROM organizations WHERE custom_domain IS NOT NULL AND custom_domain_verified = true;")

if [ -z "$DOMAINS" ] || [ "$DOMAINS" == "" ]; then
  echo "# No verified custom domains found"
  exit 0
fi

# Generate server block for each domain
echo "$DOMAINS" | while read -r domain; do
  if [ -n "$domain" ]; then
    echo "# Custom domain: $domain"
    echo "server {"
    echo "  listen 80;"
    echo "  listen [::]:80;"
    echo "  listen 443 ssl http2;"
    echo "  listen [::]:443 ssl http2;"
    echo "  {{ssl_certificate_key}}"
    echo "  {{ssl_certificate}}"
    echo "  server_name $domain;"
    echo "  {{root}}"
    echo ""
    echo "  {{nginx_access_log}}"
    echo "  {{nginx_error_log}}"
    echo ""
    echo "  if (\$scheme != \"https\") {"
    echo "    rewrite ^ https://\$host\$uri permanent;"
    echo "  }"
    echo ""
    echo "  location ~ /.well-known {"
    echo "    auth_basic off;"
    echo "    allow all;"
    echo "  }"
    echo ""
    echo "  {{settings}}"
    echo ""
    echo "  add_header X-Frame-Options \"SAMEORIGIN\" always;"
    echo "  add_header X-XSS-Protection \"1; mode=block\" always;"
    echo "  add_header X-Content-Type-Options \"nosniff\" always;"
    echo "  add_header Referrer-Policy \"no-referrer-when-downgrade\" always;"
    echo "  add_header Content-Security-Policy \"default-src 'self' http: https: data: blob: 'unsafe-inline'\" always;"
    echo ""
    echo "  location /uploads {"
    echo "    alias /var/www/novumdesk/uploads;"
    echo "    expires 1y;"
    echo "    add_header Cache-Control \"public, immutable\";"
    echo "    try_files \$uri =404;"
    echo "  }"
    echo ""
    echo "  location /api {"
    echo "    proxy_pass http://127.0.0.1:5000;"
    echo "    proxy_http_version 1.1;"
    echo "    proxy_set_header Upgrade \$http_upgrade;"
    echo "    proxy_set_header Connection 'upgrade';"
    echo "    proxy_set_header Host \$host;"
    echo "    proxy_set_header X-Real-IP \$remote_addr;"
    echo "    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;"
    echo "    proxy_set_header X-Forwarded-Proto \$scheme;"
    echo "  }"
    echo ""
    echo "  location / {"
    echo "    proxy_pass http://127.0.0.1:5000;"
    echo "    proxy_http_version 1.1;"
    echo "    proxy_set_header Upgrade \$http_upgrade;"
    echo "    proxy_set_header Connection 'upgrade';"
    echo "    proxy_set_header Host \$host;"
    echo "    proxy_set_header X-Real-IP \$remote_addr;"
    echo "    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;"
    echo "    proxy_set_header X-Forwarded-Proto \$scheme;"
    echo "  }"
    echo "}"
    echo ""
  fi
done

