#!/usr/bin/env bash
# Serve the built page on 127.0.0.1:4177, or $PORT. `serve.sh stop` ends the server this script started, by its pid.
set -e
cd "$(dirname "$0")/.."
stop() { [ -f .server.pid ] && kill "$(cat .server.pid)" 2>/dev/null || true; rm -f .server.pid; }
if [ "$1" = stop ]; then stop; exit; fi
stop
cd web
node node_modules/vite/bin/vite.js preview > /dev/null 2>&1 &
echo $! > ../.server.pid
for _ in $(seq 50); do curl -s -o /dev/null http://127.0.0.1:${PORT:-4177}/ && exit 0; sleep 0.1; done
echo "the server did not start" >&2; exit 1
