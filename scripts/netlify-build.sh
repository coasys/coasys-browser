#!/usr/bin/env bash
# Build the page for people (web/dist) on a clean machine such as Netlify's build image. Run from anywhere.
# It does what start.sh and scripts/setup.sh do, with network clones instead of local ones, and pins read from setup.sh.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
export PATH="$HOME/.cargo/bin:$PATH"

CONNECT=$(sed -n 's/^CONNECT=\([0-9a-f]*\)$/\1/p' scripts/setup.sh)
WE_AT=$(sed -n 's/^AT=\([0-9a-f]*\)$/\1/p' scripts/setup.sh)
WBG=$(awk '/^name = "wasm-bindgen"$/{getline; gsub(/[^0-9.]/,"",$3); print $3; exit}' Cargo.lock)
[ -n "$CONNECT" ] && [ -n "$WE_AT" ] && [ -n "$WBG" ] || { echo "could not read the pins" >&2; exit 1; }

command -v pnpm >/dev/null || npm install -g pnpm@10

# 1. Rust, the wasm target, and wasm-bindgen at the version Cargo.lock has.
if ! command -v cargo >/dev/null; then
  curl -fsSL https://sh.rustup.rs | sh -s -- -y --profile minimal --target wasm32-unknown-unknown
else
  rustup target add wasm32-unknown-unknown 2>/dev/null || true
fi
if ! command -v wasm-bindgen >/dev/null || [ "$(wasm-bindgen --version | awk '{print $2}')" != "$WBG" ]; then
  # A release binary: much faster than compiling it.
  T=$(mktemp -d)
  curl -fsSL "https://github.com/rustwasm/wasm-bindgen/releases/download/$WBG/wasm-bindgen-$WBG-x86_64-unknown-linux-musl.tar.gz" | tar xz -C "$T" --strip-components=1
  mkdir -p "$HOME/.cargo/bin" && install "$T/wasm-bindgen" "$HOME/.cargo/bin/wasm-bindgen"
fi

# 2. Coasys Connect's source, from coasys/ad4m at the pinned commit.
if [ ! -e .ad4m/connect-lib ]; then
  T=$(mktemp -d)
  git -C "$T" init -q
  git -C "$T" fetch -q --depth 1 https://github.com/coasys/ad4m "$CONNECT"
  mkdir -p .ad4m
  git -C "$T" archive "$CONNECT" connect-lib/src connect-lib/package.json connect-lib/LICENSE | tar x -C .ad4m
fi

# 3. We, at the pinned commit, with the packages the page uses built.
if [ ! -e .we/package.json ]; then
  mkdir -p .we
  git -C .we init -q
  git -C .we fetch -q --depth 1 https://github.com/coasys/we "$WE_AT"
  git -C .we checkout -q --detach FETCH_HEAD
  (cd .we && HUSKY=0 pnpm install --no-frozen-lockfile &&
    pnpm --filter '@we/graph-solid...' --filter '@we/themes...' --filter '@we/components...' --filter '@we/schema-shared...' \
      --filter '@we/block-solid...' --filter '@we/module-shared...' --filter '@we/template-kit...' --filter '@we/module-feed...' \
      --filter '@we/template-cartridges...' --workspace-concurrency=4 run build)
fi

# 4. The engine, then the page.
scripts/engine.sh
cd "$ROOT/web"
pnpm install --frozen-lockfile=false
node node_modules/vite/bin/vite.js build --logLevel warn
test -f dist/index.html && ls dist/assets/*.wasm >/dev/null
echo "built: $ROOT/web/dist"
