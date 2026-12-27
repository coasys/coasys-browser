#!/usr/bin/env bash
# Build the page for the checks, into web/dist-checks, and serve it on 127.0.0.1:4177, or $PORT. That build can be looked into
# from outside and connects to an address in the address bar without a question: it is not for people.
# `serve.sh stop` ends the server this script started, by its pid.
set -e
cd "$(dirname "$0")/.."
stop() { [ -f .server.pid ] && kill "$(cat .server.pid)" 2>/dev/null || true; rm -f .server.pid; }
if [ "$1" = stop ]; then stop; exit; fi
stop
cd web
VITE_CHECKS=1 node node_modules/vite/bin/vite.js build --outDir dist-checks --logLevel error
node node_modules/vite/bin/vite.js preview --outDir dist-checks > /dev/null 2>&1 &
echo $! > ../.server.pid
for _ in $(seq 50); do curl -s -o /dev/null http://127.0.0.1:${PORT:-4177}/ && exit 0; sleep 0.1; done
echo "the server did not start" >&2; exit 1
