#!/usr/bin/env bash
# The clean-machine steps that `scripts/netlify-build.sh` and `scripts/release.sh` share: build tools, Coasys Connect's
# source, and We at its pin with the packages the page uses built. It is sourced, not run: it leaves PATH set, and an
# EXIT trap that removes its scratch folder. Pins are read from scripts/setup.sh and Cargo.lock.
#
#   AD4M_DIR   a checkout of coasys/ad4m with its JS packages built. Set, Connect is taken from there (and `vite.config.ts` takes
#              `@coasys/ad4m` from there too), and nothing of Connect is downloaded.
[ "${BASH_SOURCE[0]}" != "$0" ] || { echo "source this file, do not run it" >&2; exit 1; }
cd "$(dirname "${BASH_SOURCE[0]}")/.."
ROOT=$PWD
export PATH="$HOME/.cargo/bin:$PATH"

CONNECT=$(sed -n 's/^CONNECT=\([0-9a-f]*\)$/\1/p' scripts/setup.sh)
WE_AT=$(sed -n 's/^AT=\([0-9a-f]*\)$/\1/p' scripts/setup.sh)
WE_PACKAGES=$(sed -n "s/^WE_PACKAGES='\([a-z -]*\)'\$/\1/p" scripts/setup.sh)
WBG=$(awk '/^name = "wasm-bindgen"$/{getline; gsub(/[^0-9.]/,"",$3); print $3; exit}' Cargo.lock)
[ -n "$CONNECT" ] && [ -n "$WE_AT" ] && [ -n "$WE_PACKAGES" ] && [ -n "$WBG" ] || { echo "could not read the pins" >&2; return 1; }
WE_FILTERS=()
for p in $WE_PACKAGES; do WE_FILTERS+=(--filter "@we/$p..."); done

# Use the page's exact package manager even outside web/ (for the We build).
PNPM=$(node -p "require('./web/package.json').packageManager")
# A file and no shell function: the scripts of We's packages call pnpm themselves.
TOOLS=$(mktemp -d)
trap 'rm -rf "$TOOLS"' EXIT
mkdir "$TOOLS/bin"
if command -v corepack >/dev/null; then
  # No `corepack enable`: it writes shims next to node, which a build image may not allow.
  corepack prepare "$PNPM" --activate
  printf '#!/bin/sh\nexec corepack "%s" "$@"\n' "$PNPM" > "$TOOLS/bin/pnpm"
  chmod +x "$TOOLS/bin/pnpm"
else
  # A node without corepack: the pnpm on PATH has to be the one the page pins.
  [ "pnpm@$(pnpm --version)" = "$PNPM" ] || { echo "need $PNPM, and there is no corepack" >&2; return 1; }
fi
export PATH="$TOOLS/bin:$PATH"

# 1. Verified Linux build tools. Keep these versions and hashes together.
RUSTUP_VERSION=1.28.2
# shasum -a 256 of the archive URL below, cross-checked with its .sha256 file.
RUSTUP_SHA256=20a06e644b0d9bd2fbdbfd52d42540bdde820ea7df86e92e533c073da0cdd43c
# The same for a Mac with Apple silicon (the electron-mac target).
RUSTUP_SHA256_MAC=20ef5516c31b1ac2290084199ba77dbbcaa1406c45c1d978ca68558ef5964ef5
# Cargo.lock selects this version; a lock update requires a new reviewed hash.
WBG_VERSION=0.2.127
# shasum -a 256 of the release tarball, cross-checked with its .sha256sum asset.
WBG_SHA256=61d4a7dc85acfa0d2354ccc0b8361928c7e52a746d17f28ebaa795ed3dc1614a
WBG_SHA256_MAC=cd93e691eb5953ace5d8ffce52a20b024077a3dac3e2215b8224136b0efb7585
case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) RUSTUP_ARCH=x86_64-unknown-linux-gnu RUSTUP_SUM=$RUSTUP_SHA256 WBG_ARCH=x86_64-unknown-linux-musl WBG_SUM=$WBG_SHA256 ;;
  Darwin-arm64) RUSTUP_ARCH=aarch64-apple-darwin RUSTUP_SUM=$RUSTUP_SHA256_MAC WBG_ARCH=aarch64-apple-darwin WBG_SUM=$WBG_SHA256_MAC ;;
  *) echo "no build tools are pinned for $(uname -s) $(uname -m)" >&2; return 1 ;;
esac
[ "$WBG" = "$WBG_VERSION" ] || { echo "update the wasm-bindgen version and checksum pins" >&2; return 1; }
verify_sha256() {
  local actual
  actual=$(shasum -a 256 "$1")
  actual=${actual%% *}
  [ "$actual" = "$2" ] || { echo "SHA256 mismatch: $1" >&2; return 1; }
}
# rust-toolchain.toml is the single compiler pin, also used by desktop builds.
RUST_TOOLCHAIN=$(sed -n 's/^channel = "\([^" ]*\)"$/\1/p' rust-toolchain.toml)
[ -n "$RUST_TOOLCHAIN" ] || { echo "could not read Rust toolchain" >&2; return 1; }
# A machine that has rustup (a developer's, a CI runner's) keeps it: only a clean image gets rustup-init.
if ! command -v rustup >/dev/null; then
  curl -fsSL "https://static.rust-lang.org/rustup/archive/$RUSTUP_VERSION/$RUSTUP_ARCH/rustup-init" -o "$TOOLS/rustup-init"
  verify_sha256 "$TOOLS/rustup-init" "$RUSTUP_SUM"
  chmod +x "$TOOLS/rustup-init"
  "$TOOLS/rustup-init" -y --profile minimal --default-toolchain none --no-modify-path
  # rustup-init with --no-modify-path does not touch PATH: a clean image has no rustup on it yet.
  export PATH="$HOME/.cargo/bin:$PATH"
fi
rustup toolchain install "$RUST_TOOLCHAIN" --profile minimal --target wasm32-unknown-unknown
# Overrides environment/cache selection as well as a cached cargo on PATH.
export RUSTUP_TOOLCHAIN="$RUST_TOOLCHAIN"
export PATH="$(rustup which --toolchain "$RUST_TOOLCHAIN" cargo | xargs dirname):$PATH"
# In the scratch folder, ahead of PATH: the wasm-bindgen of the machine's own home is never replaced.
curl -fsSL "https://github.com/rustwasm/wasm-bindgen/releases/download/$WBG/wasm-bindgen-$WBG-$WBG_ARCH.tar.gz" -o "$TOOLS/wasm-bindgen.tar.gz"
verify_sha256 "$TOOLS/wasm-bindgen.tar.gz" "$WBG_SUM"
tar xzf "$TOOLS/wasm-bindgen.tar.gz" -C "$TOOLS" --strip-components=1
install "$TOOLS/wasm-bindgen" "$TOOLS/bin/wasm-bindgen"

# 2. Coasys Connect's source, from coasys/ad4m at the pinned commit, unless AD4M_DIR brings it.
if [ -z "${AD4M_DIR:-}" ] && [ ! -e .ad4m/connect-lib ]; then
  T=$(mktemp -d)
  git -C "$T" init -q
  git -C "$T" fetch -q --depth 1 https://github.com/coasys/ad4m "$CONNECT"
  mkdir -p .ad4m
  git -C "$T" archive "$CONNECT" connect-lib/src connect-lib/package.json connect-lib/LICENSE | tar x -C .ad4m
  rm -rf "$T"
fi

# 3. We, at the pinned commit, with the packages the page uses built (`WE_PACKAGES` of setup.sh).
if [ ! -e .we/package.json ]; then
  mkdir -p .we
  git -C .we init -q
  git -C .we fetch -q --depth 1 https://github.com/coasys/we "$WE_AT"
  git -C .we checkout -q --detach FETCH_HEAD
  (cd .we && HUSKY=0 pnpm install --frozen-lockfile && pnpm "${WE_FILTERS[@]}" --workspace-concurrency=4 run build)
fi

# 4. The engine.
scripts/engine.sh
