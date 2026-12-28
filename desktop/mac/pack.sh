#!/usr/bin/env bash
# The app for Macs with Apple silicon, into desktop/out-mac. Its node is not on executor.ad4m.dev: it comes from the
# artifact "executor-macos" of AD4M's CI, laid into NODE_MAC (ad4m-executor). KEEPER_MAC has the
# keeper of the master key (ad4m-custody), which is newer than that artifact. ELECTRON_MAC is a folder with
# electron-v…-darwin-arm64.zip. The last step needs a Mac: `mac/finish.sh`.
set -e
cd "$(dirname "$0")/../.."
: "${NODE_MAC:=$HOME/.cache/coasys-browser/mac/a1b677994}" "${KEEPER_MAC:=$HOME/.cache/coasys-browser/mac/keeper-5a56ee489}" "${ELECTRON_MAC:=$HOME/.cache/coasys-browser/mac}"
export ELECTRON_MAC
[ -e .we/package.json ] && [ -e .ad4m/connect-lib ] || scripts/setup.sh
scripts/engine.sh
(cd web && pnpm install --silent && node node_modules/vite/bin/vite.js build --logLevel error)
cd desktop
pnpm install --silent --ignore-workspace
want() { [ "$(sha256sum "$1" | cut -d' ' -f1)" = "$2" ] || { echo "$1 is another file than the one expected"; exit 1; }; }
V=$(node -p "require('./node_modules/electron/package.json').version")
want "$ELECTRON_MAC/electron-v$V-darwin-arm64.zip" "$(node -p "require('./node_modules/electron/checksums.json')['electron-v$V-darwin-arm64.zip']")"
mkdir -p .executor/mac
for f in "$NODE_MAC/ad4m-executor" "$KEEPER_MAC/ad4m-custody"; do
  want "$f" "$(node -p "require('./mac/executor.json').sha256['$(basename "$f")']")"
  install -m 755 "$f" .executor/mac/
done
../web/node_modules/.bin/vite build -c vite.identity.config.mjs --logLevel error
rm -rf out-mac
node node_modules/electron-builder/cli.js --config mac/builder.config.js --mac --arm64
# The one who packs may keep files to himself; whoever starts it has to read them.
chmod -R a+rX out-mac
