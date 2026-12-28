#!/usr/bin/env bash
# The We packages this uses: a checkout of coasys/we in `.we`, at the commit it was built against.
#   WE_REPO=/path/to/we scripts/setup.sh     makes a git worktree of a local clone
# After this folder was moved: `git -C .we worktree repair`.
set -e
cd "$(dirname "$0")/.."
# Coasys Connect is not on npm yet: its source, from a local clone of coasys/ad4m (AD4M_REPO). Nothing is added to that clone.
CONNECT=bb896e3ac2bb1ed33391a5ba6d2dd2faac39aacb
if [ ! -e .ad4m/connect-lib ]; then
  : "${AD4M_REPO:?set AD4M_REPO to a local clone of coasys/ad4m}"
  mkdir -p .ad4m
  git -C "$AD4M_REPO" archive "$CONNECT" connect-lib/src connect-lib/package.json connect-lib/LICENSE | tar x -C .ad4m
fi
[ -e .we/package.json ] && exit 0
AT=0e712f95e42fa90fca82027ca8384b94241f9deb
: "${WE_REPO:?set WE_REPO to a local clone of coasys/we}"
git -C "$WE_REPO" worktree add --detach "$PWD/.we" "$AT"
cd .we
HUSKY=0 pnpm install --no-frozen-lockfile
pnpm --filter '@we/graph-solid...' --filter '@we/themes...' --filter '@we/components...' --filter '@we/schema-shared...' \
  --filter '@we/block-solid...' --filter '@we/module-shared...' --filter '@we/template-kit...' --filter '@we/module-feed...' \
  --filter '@we/template-cartridges...' --workspace-concurrency=4 run build
