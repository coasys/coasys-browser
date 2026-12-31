#!/usr/bin/env bash
# The AppImage, into desktop/out. Needs what `start.sh` needs, the executor of `executor.json`, which it fetches, and a local
# clone of coasys/ad4m (`AD4M_REPO`), from which it builds the keeper.
set -e
cd "$(dirname "$0")/.."
# First: when something fails below there is no file, and not the one of the last time.
rm -rf desktop/out
[ -f web/src/wasm/engine_wasm_bg.wasm ] && [ -z "$ENGINE" ] || scripts/engine.sh
(cd web && pnpm install --silent && node node_modules/vite/bin/vite.js build --logLevel error)
cd desktop
pnpm install --silent --ignore-workspace
[ -e node_modules/electron/dist/electron ] || node node_modules/electron/install.js
node scripts/executor.mjs
node scripts/keeper.mjs
node scripts/empty.mjs
../web/node_modules/.bin/vite build -c vite.identity.config.mjs --logLevel error
# The one who packs may keep files to himself; whoever starts it has to read them.
chmod -R go+rX .identity .executor/ad4m-executor .executor/ad4m-custody .executor/empty.sqlite ../web/dist build electron
chmod 755 .executor/ad4m-custody
node node_modules/electron-builder/cli.js --config electron-builder.config.js --linux AppImage
ls -l out/*.AppImage
