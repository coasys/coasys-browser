#!/usr/bin/env bash
# What is not on npm yet: the source of Coasys Connect, into `.ad4m`, from a local clone of coasys/ad4m. Nothing is added to that clone.
#   AD4M_REPO=/path/to/ad4m scripts/setup.sh
# scripts/prepare.sh and checks.yml read the commit from here and fetch it themselves.
set -e
cd "$(dirname "$0")/.."
CONNECT=bb896e3ac2bb1ed33391a5ba6d2dd2faac39aacb
[ -e .ad4m/connect-lib ] && exit 0
: "${AD4M_REPO:?set AD4M_REPO to a local clone of coasys/ad4m}"
mkdir -p .ad4m
git -C "$AD4M_REPO" archive "$CONNECT" connect-lib/src connect-lib/package.json connect-lib/LICENSE | tar x -C .ad4m
