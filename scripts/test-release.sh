#!/usr/bin/env bash
# The refusals of scripts/release.sh, which come before anything is built: `bash scripts/test-release.sh`.
cd "$(dirname "$0")/.."
fails=0
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/ad4m/core/lib" "$T/ad4m/connect-lib/src"
touch "$T/ad4m/core/lib/index.js" "$T/ad4m/connect-lib/src/index.ts" "$T/bin"

# expect <status> <pattern of the message> <env words…> -- <arguments…>
expect() {
  local want=$1 pattern=$2 out status
  shift 2
  local envs=()
  while [ "$1" != -- ]; do envs+=("$1"); shift; done
  shift
  out=$(env -i PATH="$PATH" HOME="$HOME" "${envs[@]}" bash scripts/release.sh "$@" 2>&1)
  status=$?
  if [ "$status" = "$want" ] && [[ $out == *$pattern* ]]; then echo "ok   $pattern"; else echo "FAIL $pattern (status $status): $out"; fails=$((fails + 1)); fi
}
OK=(COASYS_UNIVERSE=staging AD4M_DIR="$T/ad4m" AD4M_EXECUTOR="$T/bin" AD4M_CUSTODY="$T/bin" VERSION=0.13.1-staging.34)

expect 2 "usage:" -- 
expect 2 'unknown target "windows"' "${OK[@]}" -- windows
expect 2 'unknown target "electron-windows"' "${OK[@]}" -- electron-windows
expect 2 "COASYS_UNIVERSE is required" AD4M_DIR="$T/ad4m" -- web
expect 2 "is not a universe to release" COASYS_UNIVERSE=prod AD4M_DIR="$T/ad4m" -- web
expect 2 "is not a universe to release" COASYS_UNIVERSE=local AD4M_DIR="$T/ad4m" -- web
expect 2 "AD4M_DIR is required" COASYS_UNIVERSE=staging -- web
expect 2 "AD4M_DIR has to be an absolute path" COASYS_UNIVERSE=staging AD4M_DIR=ad4m -- web
expect 2 "AD4M_DIR has no built core" COASYS_UNIVERSE=staging AD4M_DIR="$T" -- web
expect 2 "AD4M_EXECUTOR is required" COASYS_UNIVERSE=staging AD4M_DIR="$T/ad4m" AD4M_CUSTODY="$T/bin" VERSION=0.1.0 -- electron-linux
expect 2 "AD4M_EXECUTOR has to be an absolute path" COASYS_UNIVERSE=staging AD4M_DIR="$T/ad4m" AD4M_EXECUTOR=bin AD4M_CUSTODY="$T/bin" VERSION=0.1.0 -- electron-linux
expect 2 "AD4M_CUSTODY is required" COASYS_UNIVERSE=staging AD4M_DIR="$T/ad4m" AD4M_EXECUTOR="$T/bin" VERSION=0.1.0 -- electron-mac
expect 2 "AD4M_EXECUTOR is not a file" COASYS_UNIVERSE=staging AD4M_DIR="$T/ad4m" AD4M_EXECUTOR="$T/none" AD4M_CUSTODY="$T/bin" VERSION=0.1.0 -- electron-linux
expect 2 "VERSION is required" COASYS_UNIVERSE=staging AD4M_DIR="$T/ad4m" AD4M_EXECUTOR="$T/bin" AD4M_CUSTODY="$T/bin" -- electron-linux
expect 2 "VERSION is not a version" COASYS_UNIVERSE=staging AD4M_DIR="$T/ad4m" AD4M_EXECUTOR="$T/bin" AD4M_CUSTODY="$T/bin" VERSION=latest -- electron-linux
if [ "$(uname -s)" != Darwin ]; then expect 2 "electron-mac builds on a Mac only" "${OK[@]}" -- electron-mac; fi

[ "$fails" = 0 ] && echo "all refusals hold" || { echo "$fails failed"; exit 1; }
