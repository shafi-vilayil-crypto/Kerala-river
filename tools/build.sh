#!/bin/sh
# Collect exactly the files players need into dist/. Nothing else in this folder is ever published.
set -e
cd "$(dirname "$0")/.."
rm -rf dist && mkdir dist
cp index.html style.css pad.html pad.css admin.html admin.css manifest.webmanifest dist/
cp -R src assets dist/
for f in dist/src/*.js; do node --check "$f"; done
# The browser may load only what the game needs. The import map in index.html is allowed by its fingerprint.
MAP=$(python3 -c "import re,hashlib,base64;s=open('index.html',encoding='utf-8').read();print(base64.b64encode(hashlib.sha256(re.search(r'<script type=\"importmap\">(.*?)</script>',s,re.S).group(1).encode()).digest()).decode())")
cat > dist/_headers <<EOF
/*
  Content-Security-Policy: default-src 'none'; script-src 'self' https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/ 'sha256-$MAP'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: same-origin
  Permissions-Policy: microphone=(self), fullscreen=(self), camera=(), geolocation=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin
/assets/*
  Cache-Control: public, max-age=86400
/src/*
  Cache-Control: no-cache
EOF
# One mark for this version, made from everything in it, so that a page still running an old one can tell (src/fresh.js).
V=$(cd dist && find . -type f | LC_ALL=C sort | tr '\n' '\0' | xargs -0 shasum | shasum | cut -c1-12)
sed "s/<meta name=\"version\" content=\"\"/<meta name=\"version\" content=\"$V\"/" index.html > dist/index.html
grep -q "content=\"$V\"" dist/index.html
printf '{"v":"%s"}' "$V" > dist/version.json
du -sh dist
