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
# The We packages that web/ and desktop/ use, with what they need built (`@we/<name>...`). `calendar` is one that
# app-shell's sources need (`@we-src/functions`) and that was built only as a dependency of template-cartridges. The groups
# template-kit, module-feed and template-cartridges are not in a release build: the page does not import them. The units do
# (template-cartridges writes `.we/bundles/*.bundle.json`), so setup.sh and checks.yml build `WE_CHECK_PACKAGES` as well.
# schema-shared is not named: the page imports theme presets from @we/themes, and module-shared still builds schema-shared.
# graph-layouts and graph-protocol are not direct dependencies of the page; graph-solid still builds them.
# scripts/prepare.sh and checks.yml read these two lines.
WE_PACKAGES='graph-solid themes components block-solid module-shared calendar'
WE_CHECK_PACKAGES='template-kit module-feed template-cartridges'
: "${WE_REPO:?set WE_REPO to a local clone of coasys/we}"
git -C "$WE_REPO" worktree add --detach "$PWD/.we" "$AT"
cd .we
HUSKY=0 pnpm install --no-frozen-lockfile
FILTERS=()
for p in $WE_PACKAGES $WE_CHECK_PACKAGES; do FILTERS+=(--filter "@we/$p..."); done
pnpm "${FILTERS[@]}" --workspace-concurrency=4 run build
