#!/bin/bash
# Builds "imsg wrapped.app" from the Swift files here and the page in src/. It needs Xcode and nothing else.
# Usage: mac/build.sh [folder]      the default is mac/build. WRAPPED_VERSION and WRAPPED_BUILD: the numbers that the app gets
# WRAPPED_TEST=1 adds the test hooks in Tests.swift, for this kind of Mac only (WRAPPED_CHIP=x86_64: for Intel, which an M chip runs through Rosetta). Never install that build.
# With another bundle identifier it is another app for macOS, and everybody has to allow the access once more (Moved in main.swift).
set -euo pipefail
cd "$(dirname "$0")"
OUT="${1:-build}"
NAME="imsg wrapped"
APP="$OUT/$NAME.app"
BIN="$APP/Contents/MacOS/$NAME"
ID=co.ryulabs.imsgwrapped HOOKS=() CHIPS=(arm64 x86_64) ONE="${WRAPPED_CHIP:-$(uname -m)}"
# A test has an id of its own. With the id of the app it had the same Full Disk Access, and wrote into the choices of the reader (the people and slides they left out).
[ "${WRAPPED_TEST:-}" != 1 ] || { ID=$ID.check HOOKS=(-D WRAPPED_TEST) CHIPS=("$ONE"); }
# WRAPPED_QUICK=<folder> is for the tests: only the chip of this Mac, and what is compiled stays there until a Swift file or this script changes.
[ -z "${WRAPPED_QUICK:-}" ] || CHIPS=("$ONE")
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
# M chips and Intel, both at once, then one file for all. Nothing of an earlier build may stay: a failed chip has to stop this one.
rm -rf "$OUT"/bin-* "$OUT/page" "$OUT/page.bin"
# The page is a part of the program, so macOS checks it with the program (Seal.page). A change of the page only links again.
mkdir "$OUT/page"; for p in index.html src; do cp -R "../$p" "$OUT/page/"; done
/usr/bin/python3 pack.py "$OUT/page" "$OUT/page.bin"; rm -rf "$OUT/page"
for CHIP in "${CHIPS[@]}"; do
  MADE=${WRAPPED_QUICK:+$WRAPPED_QUICK/$( (echo "$CHIP $ID"; cat *.swift build.sh) | shasum | cut -c1-16)}
  (if [ -f "$MADE" ]; then cp "$MADE" "$OUT/bin-$CHIP.o"; else
      swiftc -O -wmo ${HOOKS[@]+"${HOOKS[@]}"} -module-name Wrapped -target "$CHIP-apple-macosx14.0" -c Seal.swift ChatDB.swift People.swift Year.swift Tests.swift main.swift -o "$OUT/bin-$CHIP.o" 2>&1 | grep -E "error|warning: var" || true
      [ -z "$MADE" ] || { mkdir -p "$WRAPPED_QUICK"; cp "$OUT/bin-$CHIP.o" "$MADE.$$"; mv "$MADE.$$" "$MADE"; }
    fi
    swiftc -target "$CHIP-apple-macosx14.0" "$OUT/bin-$CHIP.o" -o "$OUT/bin-$CHIP" -Xlinker -sectcreate -Xlinker __TEXT -Xlinker page -Xlinker "$OUT/page.bin" \
      -framework AppKit -framework WebKit -framework UniformTypeIdentifiers -framework ImageIO -framework Photos -framework OpenDirectory -framework Contacts -framework Security -lsqlite3) &
done
wait
lipo -create "${CHIPS[@]/#/$OUT/bin-}" -output "$BIN"
rm -f "$OUT"/bin-* "$OUT/page.bin"
test -x "$BIN"
cp Wrapped.icns "$APP/Contents/Resources/"
VERSION="${WRAPPED_VERSION:-1.0}"
BUILD="${WRAPPED_BUILD:-$(git rev-list --count HEAD 2>/dev/null || echo 1)}"
cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>$NAME</string>
<key>CFBundleDisplayName</key><string>$NAME</string>
<key>CFBundleIdentifier</key><string>$ID</string>
<key>CFBundleExecutable</key><string>$NAME</string>
<key>CFBundleIconFile</key><string>Wrapped</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>$VERSION</string>
<key>CFBundleVersion</key><string>$BUILD</string>
<key>LSMinimumSystemVersion</key><string>14.0</string>
<key>NSHighResolutionCapable</key><true/>
<key>NSContactsUsageDescription</key><string>To show names instead of phone numbers in your year. Nothing leaves this Mac.</string>
<key>NSPhotoLibraryAddUsageDescription</key><string>To save the card of your year in Photos. imsg wrapped cannot see your photos.</string>
<key>NSHumanReadableCopyright</key><string>Counted on this Mac. Nothing is uploaded.</string>
<key>LSApplicationCategoryType</key><string>public.app-category.lifestyle</string>
</dict></plist>
PLIST
# WRAPPED_SIGN = a Developer ID Application identity, for the download.
# Otherwise sign with Apple Development so Full Disk Access survives rebuilds (ad-hoc signatures change every build).
IDENTITY="${WRAPPED_SIGN:-$(security find-identity -p codesigning -v 2>/dev/null | awk -F'"' '/Apple Development/ {print $2; exit}')}"
# A certificate has a team, and a team has folders that macOS keeps from other apps (Seal.folder). An app without one may not name such a folder.
MAY="$OUT/may.plist"; cp Wrapped.entitlements "$MAY"
SIGN=(codesign --force --options runtime --sign "${IDENTITY:--}"); [[ "$IDENTITY" != Developer\ ID* ]] || SIGN+=(--timestamp)
"${SIGN[@]}" "$APP"
TEAM="$(codesign -d --verbose=2 "$APP" 2>&1 | sed -n 's/^TeamIdentifier=\([A-Z0-9]\{10\}\)$/\1/p')"
[ -z "$TEAM" ] || plutil -insert 'com\.apple\.security\.application-groups' -json "[\"$TEAM.$ID\"]" "$MAY"
"${SIGN[@]}" --entitlements "$MAY" "$APP"; rm "$MAY"
echo "built $APP"
