#!/usr/bin/env bash
# Build the engine for the page: web/src/wasm.
set -e
cd "$(dirname "$0")/.."
cargo build -q --release --target wasm32-unknown-unknown -p engine-wasm
wasm-bindgen --target web --out-dir web/src/wasm target/wasm32-unknown-unknown/release/engine_wasm.wasm
