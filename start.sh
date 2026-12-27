#!/usr/bin/env bash
# Coasys Browser: build what is missing and serve it on http://127.0.0.1:4177 (or $PORT) until Ctrl+C.
#   ./start.sh          serve (builds first when there is no build)
#   ./start.sh --build  build again, then serve
set -e
cd "$(dirname "$0")"
if [ ! -e .we/package.json ] || [ ! -e .ad4m/connect-lib ]; then scripts/setup.sh; fi
if [ "$1" = "--build" ] || [ ! -f web/dist/index.html ]; then
  scripts/engine.sh
  (cd web && pnpm install --silent && node node_modules/vite/bin/vite.js build --logLevel warn)
fi
echo "Coasys Browser: http://127.0.0.1:${PORT:-4177}  (Ctrl+C ends it)"
cd web && exec node node_modules/vite/bin/vite.js preview --logLevel error
