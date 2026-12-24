#!/usr/bin/env bash
# The We packages this uses: a checkout of coasys/we in `.we`, at the commit it was built against.
#   WE_REPO=/path/to/we scripts/setup.sh     makes a git worktree of a local clone
# After this folder was moved: `git -C .we worktree repair`.
set -e
cd "$(dirname "$0")/.."
AT=0e712f95e
: "${WE_REPO:?set WE_REPO to a local clone of coasys/we}"
git -C "$WE_REPO" worktree add --detach "$PWD/.we" "$AT"
cd .we
HUSKY=0 pnpm install --no-frozen-lockfile
pnpm --filter '@we/graph-solid...' --filter '@we/themes...' --filter '@we/components...' --filter '@we/schema-shared...' \
  --filter '@we/block-solid...' --filter '@we/module-shared...' --filter '@we/template-kit...' --filter '@we/module-feed...' \
  --filter '@we/template-cartridges...' --workspace-concurrency=4 run build
