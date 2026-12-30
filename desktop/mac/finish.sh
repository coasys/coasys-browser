#!/usr/bin/env bash
# On a Mac: signs the app ad hoc (no account, no key), and makes the zip and the dmg of it.
#   finish.sh "Coasys Dev.app" entitlements.plist <name without ending>   (the app is named after its universe)
# Apple silicon starts nothing without a signature. This one says that nothing was changed, and not who made it.
set -e
APP=$1 RIGHTS=$2 OUT=$3
xattr -cr "$APP"
# From the inside out: what lies in Resources, then the parts of Electron, then the app itself.
ID=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$APP/Contents/Info.plist")
for f in ad4m-executor ad4m-custody; do codesign --force --sign - --identifier "$ID.$f" --entitlements "$RIGHTS" "$APP/Contents/Resources/$f"; done
codesign --force --deep --sign - --entitlements "$RIGHTS" "$APP"
codesign --verify --deep --strict --verbose=1 "$APP"
rm -f "$OUT.zip" "$OUT.dmg"
ditto -c -k --keepParent --norsrc "$APP" "$OUT.zip"
DIR=$(mktemp -d "$(dirname "$OUT")/dmg.XXXX")
ditto "$APP" "$DIR/$(basename "$APP")"
ln -s /Applications "$DIR/Applications"
hdiutil create -quiet -volname "$(basename "$APP" .app)" -srcfolder "$DIR" -fs HFS+ -format ULFO "$OUT.dmg"
rm -rf "$DIR"
cd "$(dirname "$OUT")"
shasum -a 256 "$(basename "$OUT").zip" "$(basename "$OUT").dmg" > "$OUT.sha256"
