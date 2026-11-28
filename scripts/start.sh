#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/.."
if [ ! -f dist/index.html ]; then
  npm run build
fi
exec node server/index.js
