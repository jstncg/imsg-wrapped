#!/bin/bash
# Was the "imsg wrapped.app" that you downloaded made from this source? Builds the source here and compares every file.
# Usage: scripts/same.sh [imsg wrapped.app] [another one]
#   The first one is what you downloaded (default: the one in /Applications). First check out the same version of the source.
#   With the second one it builds nothing and compares the two, for example with the app that GitHub built.
# The signature and the ticket of Apple are taken off both before they are compared: they are put on after the build, and nobody else can make the same ones. But what a signature lets
# the app do has to be the same too.
set -euo pipefail
NAME="imsg wrapped"; GOT="$(cd "${1:-/Applications/$NAME.app}" && pwd)"; MADE="${2:+$(cd "$2" && pwd)}"; cd "$(dirname "$0")/.."; work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
if [ -z "$MADE" ]; then
  theirs=$(vtool -arch arm64 -show-build "$GOT/Contents/MacOS/$NAME" | awk '/ sdk /{print $2}'); mine=$(xcrun --show-sdk-version)
  [ "$theirs" = "$mine" ] || { echo "This cannot be compared here: the app was built with the Xcode for macOS $theirs, and this Mac has the one for $mine. Another Xcode makes another program out of the same source."; exit 2; }
  says() { defaults read "$GOT/Contents/Info" "$1"; }
  WRAPPED_VERSION="$(says CFBundleShortVersionString)" WRAPPED_BUILD="$(says CFBundleVersion)" bash mac/build.sh "$work" >/dev/null 2>&1 || { echo "The build failed. See: bash mac/build.sh"; exit 2; }
  MADE="$work/$NAME.app"
fi
python3 -I - "$work" "$MADE" "$GOT" "Contents/MacOS/$NAME" <<'PY'
import os, plistlib, re, shutil, subprocess, sys
work, made, got, program = sys.argv[1:]
skip = ("Contents/_CodeSignature/CodeResources", "Contents/CodeResources", "Contents/embedded.provisionprofile") # the signature and the ticket
files = lambda app: {f for d, _, fs in os.walk(app) for x in fs if (f := os.path.relpath(os.path.join(d, x), app)) not in skip}
def body(app, f):
    if f != program: return [open(os.path.join(app, f), "rb").read()]
    out = [] # for each kind of processor: the program without its signature, and without the bytes that say how much room the signature takes
    for chip in sorted(subprocess.run(["lipo", "-archs", os.path.join(app, f)], capture_output=True, check=True).stdout.decode().split()):
        copy = work + "/bare"; subprocess.run(["lipo", os.path.join(app, f), "-thin", chip, "-output", copy], capture_output=True).returncode and shutil.copy(os.path.join(app, f), copy)
        subprocess.run(["codesign", "--remove-signature", copy], check=True); data = bytearray(open(copy, "rb").read()); at = 32
        for _ in range(int.from_bytes(data[16:20], "little")): # its load commands
            kind, size = (int.from_bytes(data[at + i:at + i + 4], "little") for i in (0, 4))
            if kind == 0x1b: data[at + 8:at + 24] = bytes(16) # LC_UUID, a label that the linker makes from the name of the file, too. No code sees it
            at += size
        at = data.index(b"__LINKEDIT\0") + 24; out += [chip, bytes(data[:at] + data[at + 8:])]
    return out
def may(app): # its rights, without the folder that has the name of a team, and whether macOS keeps foreign code out of it
    ask = lambda *how: subprocess.run(["codesign", "-d", *how, os.path.join(app, program)], capture_output=True)
    rights = plistlib.loads(ask("--entitlements", "-", "--xml").stdout or plistlib.dumps({})); name = plistlib.load(open(app + "/Contents/Info.plist", "rb"))["CFBundleIdentifier"]
    groups = [g for g in rights.pop("com.apple.security.application-groups", []) if not re.fullmatch(r"[A-Z0-9]{10}\." + re.escape(name), g)] # only a certificate gives this one, and it names its team
    return rights, groups, "runtime" in re.search(r"flags=\S*", ask("--verbose=2").stderr.decode() + "flags=").group()
a, b = files(made), files(got)
if program not in a & b: sys.exit("There is no imsg wrapped in one of them, so nothing was compared.")
for f in sorted(a - b): print("  missing in the download:", f)
for f in sorted(b - a): print("  only in the download:", f)
different = [f for f in sorted(a & b) if body(made, f) != body(got, f)]
for f in different: print("  different:", f)
if may(made) != may(got): different.append(program); print("  its signature allows something else")
if different or a != b: sys.exit(f"NOT the same: {len(different) + len(a ^ b)} of {len(a | b)} files")
print(f"The same: all {len(a)} files, and what the app may do. Not compared: the signature, and the folder that belongs to the team of the certificate.")
PY
