#!/bin/sh
# Collect exactly the files players need into dist/. Nothing else in this folder is ever published.
set -e
cd "$(dirname "$0")/.."
rm -rf dist && mkdir dist
cp index.html style.css manifest.webmanifest dist/
cp -R src assets dist/
for f in dist/src/*.js; do node --check "$f"; done
printf '/assets/*\n  Cache-Control: public, max-age=86400\n/src/*\n  Cache-Control: no-cache\n' > dist/_headers
du -sh dist
