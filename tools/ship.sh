#!/bin/sh
# Build and publish. The Cloudflare account is named in .env, so it can never land in the wrong one.
set -e
cd "$(dirname "$0")/.."
[ -f .env ] && . ./.env
if [ -z "$CLOUDFLARE_ACCOUNT_ID" ]; then echo "Put CLOUDFLARE_ACCOUNT_ID=... in a file called .env first (see docs/SHIPPING.md)."; exit 1; fi
export CLOUDFLARE_ACCOUNT_ID
node tools/check.mjs
sh tools/build.sh
${WRANGLER:-npx wrangler} deploy "$@"
