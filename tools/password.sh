#!/bin/sh
# Set (or change) the password of the owner's page, /admin. You type it here and it goes straight to Cloudflare's
# secret store: it is not shown, and not written into any file. At least 16 characters.
set -e
cd "$(dirname "$0")/.."
[ -f .env ] && . ./.env
if [ -z "$CLOUDFLARE_ACCOUNT_ID" ]; then echo "Put CLOUDFLARE_ACCOUNT_ID=... in a file called .env first (see docs/SHIPPING.md)."; exit 1; fi
export CLOUDFLARE_ACCOUNT_ID
echo "Choose a password of at least 16 characters for the owner's page. It stays invisible while you type."
${WRANGLER:-npx wrangler} secret put ADMIN_KEY
