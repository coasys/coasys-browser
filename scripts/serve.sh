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
port=$PORT
stop
# Listening, or anything already answering. A closed port makes curl fail, which is what `if` wants.
busy() {
  if ss -H -ltn "sport = :$port" 2>/dev/null | grep -q .; then return 0; fi
  curl -sf -o /dev/null --max-time 0.3 "http://127.0.0.1:${port}/"
}
# The server this script just stopped has a moment to let go of the port.
for _ in $(seq 30); do busy || break; sleep 0.1; done
if busy; then echo "port ${port} is in use: this check would see another server's page" >&2; exit 1; fi
cd web
VITE_CHECKS=1 node node_modules/vite/bin/vite.js build --outDir dist-checks --logLevel error
if busy; then echo "port ${port} is in use: this check would see another server's page" >&2; exit 1; fi
log=$(mktemp)
node node_modules/vite/bin/vite.js preview --outDir dist-checks > "$log" 2>&1 &
echo $! > ../.server.pid
# The process that listens has to be the one just started, or a child of it.
ours() {
  listen=$(ss -H -ltnp "sport = :$port" 2>/dev/null | sed -n 's/.*pid=\([0-9]*\).*/\1/p' | head -1)
  pid=$(cat ../.server.pid)
  p=$listen
  while [ -n "$p" ] && [ "$p" != 0 ] && [ "$p" != 1 ]; do
    [ "$p" = "$pid" ] && return 0
    p=$(ps -o ppid= -p "$p" 2>/dev/null | tr -d ' ')
  done
  return 1
}
for _ in $(seq 50); do
  if ! kill -0 "$(cat ../.server.pid)" 2>/dev/null; then
    echo "the server on port ${port} stopped, and another page may be what answers there" >&2
    tail -n 20 "$log" >&2 || true
    rm -f "$log"
    exit 1
  fi
  if curl -sf -o /dev/null "http://127.0.0.1:${port}/"; then
    if ours; then rm -f "$log"; exit 0; fi
    echo "port ${port} is in use by another server: this check would see its page" >&2
    kill "$(cat ../.server.pid)" 2>/dev/null || true
    rm -f ../.server.pid "$log"
    exit 1
  fi
  sleep 0.1
done
echo "the server did not start" >&2
tail -n 20 "$log" >&2 || true
rm -f "$log"
exit 1
