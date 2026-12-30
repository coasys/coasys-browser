#!/usr/bin/env bash
# The one entry for a release of Coasys Browser. coasys/ad4m calls it; see docs/releases.md for the contract.
#
#   scripts/release.sh <web|electron-linux|electron-mac>
#
#   COASYS_UNIVERSE   development, staging or production. Required.
#   AD4M_DIR          an ad4m checkout (absolute) whose JS packages are built. Required.
#   AD4M_EXECUTOR     the ad4m-executor to package (absolute path). Required for the electron targets.
#   AD4M_CUSTODY      the ad4m-custody to package (absolute path). Required for the electron targets.
#   VERSION           the release version. Required for the electron targets: the app's version, and its executor's.
#   CSC_LINK, CSC_KEY_PASSWORD, APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID
#                     electron-mac signs and notarises when all five are set, and is not signed without them.
#
# Outputs, under the repo root: out/web/ (with _headers and _redirects), out/electron-linux/Coasys.AppImage,
# out/electron-mac/Coasys.dmg and Coasys.zip (arm64).
#
# Windows is not built yet. A new target (electron-windows): add its name to TARGETS, to `needs_binaries` if it packages the
# executor, and a build_<name, with _ for -> function. Nothing of the contract changes. (Written for bash 3.2, the one of a Mac.)
set -euo pipefail
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$ROOT"

TARGETS=(web electron-linux electron-mac)
# Whether the target packages the executor and the keeper, and has a version.
needs_binaries() { case $1 in electron-*) return 0 ;; *) return 1 ;; esac; }

die() { echo "release.sh: $*" >&2; exit 2; }

# ---- the arguments: all checked before anything is built or downloaded ----
TARGET=${1:-}
[ $# -eq 1 ] || die "usage: scripts/release.sh <$(IFS='|'; echo "${TARGETS[*]}")>"
case " ${TARGETS[*]} " in *" $TARGET "*) ;; *) die "unknown target \"$TARGET\": use one of ${TARGETS[*]}" ;; esac

[ -n "${COASYS_UNIVERSE:-}" ] || die "COASYS_UNIVERSE is required: development, staging or production"
node --input-type=module -e "const { releaseUniverse } = await import('./desktop/electron/universes.js'); releaseUniverse(process.env.COASYS_UNIVERSE);" 2>/dev/null \
  || die "COASYS_UNIVERSE=\"$COASYS_UNIVERSE\" is not a universe to release: use development, staging or production"

absolute_file() { # name
  local v=${!1:-}
  [ -n "$v" ] || die "$1 is required for $TARGET"
  case $v in /*) ;; *) die "$1 has to be an absolute path: $v" ;; esac
  [ -f "$v" ] || die "$1 is not a file: $v"
}
[ -n "${AD4M_DIR:-}" ] || die "AD4M_DIR is required: an ad4m checkout whose JS packages are built"
case $AD4M_DIR in /*) ;; *) die "AD4M_DIR has to be an absolute path: $AD4M_DIR" ;; esac
[ -f "$AD4M_DIR/core/lib/index.js" ] || die "AD4M_DIR has no built core ($AD4M_DIR/core/lib/index.js): run pnpm build-libs there"
[ -f "$AD4M_DIR/connect-lib/src/index.ts" ] || die "AD4M_DIR has no connect-lib source ($AD4M_DIR/connect-lib/src/index.ts)"
if needs_binaries "$TARGET"; then
  absolute_file AD4M_EXECUTOR
  absolute_file AD4M_CUSTODY
  [ -n "${VERSION:-}" ] || die "VERSION is required for $TARGET"
  [[ $VERSION =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]] || die "VERSION is not a version: $VERSION"
fi
[ "$TARGET" != electron-mac ] || [ "$(uname -s)" = Darwin ] || die "electron-mac builds on a Mac only"

export COASYS_UNIVERSE AD4M_DIR
# Nothing from the surroundings may change what a universe is.
unset VITE_CONNECT VITE_PAGE VITE_UNIVERSE

# ---- the page, then the target ----
source scripts/prepare.sh

build_page() { # a page for the web, or for the program (no page address of its own: it is served from `coasys-browser://app/`)
  (cd "$ROOT/web" && pnpm install --frozen-lockfile && COASYS_DESKTOP=${1:-} node node_modules/vite/bin/vite.js build --logLevel warn)
  test -f "$ROOT/web/dist/index.html" && ls "$ROOT"/web/dist/assets/*.wasm >/dev/null
}

build_web() {
  build_page
  rm -rf "$ROOT/out/web"
  mkdir -p "$ROOT/out"
  cp -R "$ROOT/web/dist" "$ROOT/out/web"
  node scripts/netlify-files.mjs "$ROOT/out/web"
}

# What `desktop/pack.sh` does, with the executor and the keeper that were given.
build_desktop() { # <linux|mac>
  build_page 1
  cd "$ROOT/desktop"
  pnpm install --frozen-lockfile --ignore-workspace
  [ -e node_modules/electron/dist ] || node node_modules/electron/install.js
  local flag=
  [ "$1" = mac ] && flag=--mac
  node scripts/executor.mjs $flag
  node scripts/keeper.mjs $flag
  [ "$1" = mac ] || node scripts/empty.mjs
  "$ROOT/web/node_modules/.bin/vite" build -c vite.identity.config.mjs --logLevel error
  # The one who packs may keep files to himself; whoever starts it has to read them.
  chmod -R go+rX .identity "$ROOT/web/dist" build electron
  OUT=$(mktemp -d)
  trap 'rm -rf "$TOOLS" "$OUT"' EXIT
  export COASYS_OUT=$OUT
}

build_electron_linux() {
  build_desktop linux
  chmod -R go+rX .executor/ad4m-executor .executor/ad4m-custody .executor/empty.sqlite
  node node_modules/electron-builder/cli.js --config electron-builder.config.js --linux AppImage
  rm -rf "$ROOT/out/electron-linux"
  mkdir -p "$ROOT/out/electron-linux"
  mv "$OUT"/*.AppImage "$ROOT/out/electron-linux/Coasys.AppImage"
}

build_electron_mac() {
  build_desktop mac
  chmod -R go+rX .executor/mac
  # Signed and notarised with the five variables of electron-builder; without them `mac/builder.config.js` does not sign.
  COASYS_RELEASE=1 node node_modules/electron-builder/cli.js --config mac/builder.config.js --mac --arm64
  rm -rf "$ROOT/out/electron-mac"
  mkdir -p "$ROOT/out/electron-mac"
  mv "$OUT"/*.dmg "$ROOT/out/electron-mac/Coasys.dmg"
  mv "$OUT"/*.zip "$ROOT/out/electron-mac/Coasys.zip"
}

"build_${TARGET//-/_}"
echo "built $TARGET for $COASYS_UNIVERSE: $ROOT/out"
