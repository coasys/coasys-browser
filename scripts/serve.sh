#!/usr/bin/env bash
# Build the page for the checks, into web/dist-checks, and serve it on 127.0.0.1:$PORT. That build can be looked into
# from outside and connects to an address in the address bar without a question: it is not for people.
# There is no port by itself: on any one port somebody else's page may be served. A port that is taken is an error, so
# that no check runs against another server's page.
# `serve.sh stop` ends the server this script started, by its pid.
set -e
cd "$(dirname "$0")/.."
stop() { [ -f .server.pid ] && kill "$(cat .server.pid)" 2>/dev/null || true; rm -f .server.pid; }
if [ "$1" = stop ]; then stop; exit; fi
[ -n "$PORT" ] || { echo "PORT is not set: name the port to serve on, as in PORT=4200 scripts/serve.sh" >&2; exit 1; }
taken() { curl -s -o /dev/null --max-time 2 "http://127.0.0.1:$PORT/"; }
stop
# The one just stopped may still be going.
for _ in $(seq 20); do taken || break; sleep 0.1; done
taken && { echo "port $PORT is taken by another server" >&2; exit 1; }
cd web
VITE_CHECKS=1 node node_modules/vite/bin/vite.js build --outDir dist-checks --logLevel error
node node_modules/vite/bin/vite.js preview --outDir dist-checks > /dev/null 2>&1 &
pid=$!
echo $pid > ../.server.pid
for _ in $(seq 100); do
  # Ours ends at once when it cannot have the port: what answers then is another one.
  kill -0 $pid 2>/dev/null || { rm -f ../.server.pid; echo "the server did not start: is port $PORT taken?" >&2; exit 1; }
  if taken; then sleep 0.3; kill -0 $pid 2>/dev/null && exit 0; fi
  sleep 0.1
done
echo "the server did not start" >&2; exit 1
