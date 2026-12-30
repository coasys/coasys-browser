#!/usr/bin/env bash
# Build the page for people (web/dist) on a clean machine such as Netlify's build image. Run from anywhere.
# It does what start.sh and scripts/setup.sh do, with a network clone instead of a local one, and the pin read from setup.sh.
# The clean-machine steps are scripts/prepare.sh, which scripts/release.sh uses too. The universe is `development`
# (netlify.toml: `COASYS_UNIVERSE`), and the page is served at app.coasys.app.
set -euo pipefail
source "$(dirname "$0")/prepare.sh"

# The page.
cd "$ROOT/web"
pnpm install --frozen-lockfile
node node_modules/vite/bin/vite.js build --logLevel warn
test -f dist/index.html && ls dist/assets/*.wasm >/dev/null
echo "built: $ROOT/web/dist"
