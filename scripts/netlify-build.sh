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

# Use the page's exact package manager even outside web/ (for the We build).
PNPM=$(node -p "require('./web/package.json').packageManager")
# No `corepack enable`: it writes shims next to node, which a build image may not allow.
corepack prepare "$PNPM" --activate
# A file and no shell function: the scripts of We's packages call pnpm themselves.
TOOLS=$(mktemp -d)
trap 'rm -rf "$TOOLS"' EXIT
mkdir "$TOOLS/bin"
printf '#!/bin/sh\nexec corepack "%s" "$@"\n' "$PNPM" > "$TOOLS/bin/pnpm"
chmod +x "$TOOLS/bin/pnpm"
export PATH="$TOOLS/bin:$PATH"

# 1. Verified Linux build tools. Keep these versions and hashes together.
RUSTUP_VERSION=1.28.2
# shasum -a 256 of the archive URL below, cross-checked with its .sha256 file.
RUSTUP_SHA256=20a06e644b0d9bd2fbdbfd52d42540bdde820ea7df86e92e533c073da0cdd43c
# Cargo.lock selects this version; a lock update requires a new reviewed hash.
WBG_VERSION=0.2.127
# shasum -a 256 of the release tarball, cross-checked with its .sha256sum asset.
WBG_SHA256=61d4a7dc85acfa0d2354ccc0b8361928c7e52a746d17f28ebaa795ed3dc1614a
[ "$WBG" = "$WBG_VERSION" ] || { echo "update the wasm-bindgen version and checksum pins" >&2; exit 1; }
verify_sha256() {
  local actual
  actual=$(shasum -a 256 "$1")
  actual=${actual%% *}
  [ "$actual" = "$2" ] || { echo "SHA256 mismatch: $1" >&2; return 1; }
}
curl -fsSL "https://static.rust-lang.org/rustup/archive/$RUSTUP_VERSION/x86_64-unknown-linux-gnu/rustup-init" -o "$TOOLS/rustup-init"
verify_sha256 "$TOOLS/rustup-init" "$RUSTUP_SHA256"
chmod +x "$TOOLS/rustup-init"
# rust-toolchain.toml is the single compiler pin, also used by desktop builds.
RUST_TOOLCHAIN=$(sed -n 's/^channel = "\([^" ]*\)"$/\1/p' rust-toolchain.toml)
[ -n "$RUST_TOOLCHAIN" ] || { echo "could not read Rust toolchain" >&2; exit 1; }
"$TOOLS/rustup-init" -y --profile minimal --default-toolchain none --no-modify-path
# rustup-init with --no-modify-path does not touch PATH: a clean image has no rustup on it yet.
export PATH="$HOME/.cargo/bin:$PATH"
rustup toolchain install "$RUST_TOOLCHAIN" --profile minimal --target wasm32-unknown-unknown
# Overrides environment/cache selection as well as a cached cargo on PATH.
export RUSTUP_TOOLCHAIN="$RUST_TOOLCHAIN"
export PATH="$(rustup which --toolchain "$RUST_TOOLCHAIN" cargo | xargs dirname):$PATH"
curl -fsSL "https://github.com/rustwasm/wasm-bindgen/releases/download/$WBG/wasm-bindgen-$WBG-x86_64-unknown-linux-musl.tar.gz" -o "$TOOLS/wasm-bindgen.tar.gz"
verify_sha256 "$TOOLS/wasm-bindgen.tar.gz" "$WBG_SHA256"
tar xzf "$TOOLS/wasm-bindgen.tar.gz" -C "$TOOLS" --strip-components=1
mkdir -p "$HOME/.cargo/bin"
install "$TOOLS/wasm-bindgen" "$HOME/.cargo/bin/wasm-bindgen"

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
  (cd .we && HUSKY=0 pnpm install --frozen-lockfile &&
    pnpm --filter '@we/graph-solid...' --filter '@we/themes...' --filter '@we/components...' --filter '@we/schema-shared...' \
      --filter '@we/block-solid...' --filter '@we/module-shared...' --filter '@we/template-kit...' --filter '@we/module-feed...' \
      --filter '@we/template-cartridges...' --workspace-concurrency=4 run build)
fi

# 4. The engine, then the page.
scripts/engine.sh
cd "$ROOT/web"
pnpm install --frozen-lockfile
node node_modules/vite/bin/vite.js build --logLevel warn
test -f dist/index.html && ls dist/assets/*.wasm >/dev/null
echo "built: $ROOT/web/dist"
