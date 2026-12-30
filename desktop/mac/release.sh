#!/usr/bin/env bash
# All of it in one command: packs here, signs and wraps on a Mac over ssh, and brings the zip, the dmg and their sums back.
#   MAC=lal OUT=/var/tmp/coasys-browser desktop/mac/release.sh
# On the Mac it uses one folder in the home, below 2 GB, and removes it at the end (KEEP=1 leaves it, for a check there).
set -e
cd "$(dirname "$0")"
: "${MAC:?the Mac, as ssh knows it}" "${OUT:=/var/tmp/coasys-browser}"
./pack.sh
# The universe (`COASYS_UNIVERSE`, development without it) names the app: `Coasys Dev.app`.
PRODUCT=$(cd .. && node --input-type=module -e "import c from './electron-builder.config.js'; console.log(c.productName)")
NAME="${PRODUCT// /-}-$(node -p "require('../package.json').version")-mac-arm64"
AT=coasys-browser-build
ssh "$MAC" "mkdir -p $AT"
rsync -a --delete "../out-mac/mac-arm64/$PRODUCT.app" "$MAC:$AT/"
rsync -a finish.sh entitlements.plist "$MAC:$AT/"
ssh "$MAC" "cd $AT && bash finish.sh '$PRODUCT.app' entitlements.plist \$PWD/$NAME"
mkdir -p "$OUT"
rsync -a "$MAC:$AT/$NAME.zip" "$MAC:$AT/$NAME.dmg" "$MAC:$AT/$NAME.sha256" "$OUT/"
(cd "$OUT" && sha256sum -c "$NAME.sha256" && chmod 644 "$NAME".*)
[ -n "$KEEP" ] || ssh "$MAC" "rm -rf $AT"
