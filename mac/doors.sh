#!/bin/bash
# macOS lets this app read your texts, so every other program that can steer the app is a way to them. This tries what such a program would try, and it has to come to nothing.
# It shows no window, and reads only made-up chats: every start is under a guard that forbids the real ones, the browser and the Finder.
# Usage: mac/doors.sh [APP]     the app that people run (default: a new build). About a minute. scripts/check.sh runs it.
# It never starts that app itself, only a copy with another id: one with the real id would use the settings of the app on this Mac.
[ -n "${DOORS_TURN:-}" ] || DOORS_TURN=1 exec lockf -k -t 900 /private/tmp/wrapped-doors.lock bash "$0" "$@" # one at a time: two would share the storage of the copy
set -uo pipefail
cd "$(dirname "$0")/.."
NAME="imsg wrapped" ID=co.ryulabs.imsgwrapped.doors TEMP="$(cd "$(getconf DARWIN_USER_TEMP_DIR)" && pwd -P)" failed=0
T="$(mktemp -d "$TEMP/wrapped-doors.XXXXXX")"; forget() { defaults delete $ID; rm -rf ~/Library/{WebKit,Caches,HTTPStorages,"Application Support"}/$ID; } >/dev/null 2>&1
trap 'pkill -f "$T/" 2>/dev/null; rm -rf "$T"; forget' EXIT
export WRAPPED_QUICK="$TEMP/wrapped-e2e/made" # what mac/e2e.mjs has compiled
APP="${1:-}"; WRAPPED_TEST=1 bash mac/build.sh "$T/tests" >/dev/null 2>&1 & tests=$!
[ -n "$APP" ] || { env -u WRAPPED_QUICK WRAPPED_TEST=0 bash mac/build.sh "$T/people" >/dev/null 2>&1; APP="$T/people/$NAME.app"; }
wait $tests; [ -d "$APP" ] && [ -d "$T/tests/$NAME.app" ] || { echo "it does not build"; exit 1; }
copy() { mkdir -p "$2"; cp -Rc "$1" "$2/"; plutil -replace CFBundleIdentifier -string $ID "$2/$NAME.app/Contents/Info.plist"; codesign --force --options runtime --sign - "$2/$NAME.app" 2>/dev/null; } # APP FOLDER
copy "$APP" "$T/copy"; copy "$T/tests/$NAME.app" "$T/own"; forget
is() { if [ "$2" = "$3" ]; then echo "ok    $1"; else echo "FAIL  $1: got [$2], not [$3]"; failed=1; fi; }
there() { [ -e "$1" ] && echo there || echo "not there"; }

cat > "$T/guard.c" <<'C'
#include <crt_externs.h>
#include <sandbox.h>
#include <spawn.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
int main(int n, char **a) {
  char *why = 0; if (sandbox_init(a[1], 0, &why)) { fprintf(stderr, "guard: %s\n", why); return 126; }
  if (getenv("FOREIGN")) setenv("DYLD_INSERT_LIBRARIES", getenv("FOREIGN"), 1);
  if (getenv("HELD")) { posix_spawnattr_t how; posix_spawnattr_init(&how); posix_spawnattr_setflags(&how, POSIX_SPAWN_SETEXEC | POSIX_SPAWN_START_SUSPENDED); posix_spawn(0, a[2], 0, &how, a + 2, *_NSGetEnviron()); return 127; } // it starts, and waits before its first line
  execv(a[2], a + 2); return 127;
}
C
clang -w -o "$T/guard" "$T/guard.c" || exit 1
BASE="(version 1)(allow default)(deny process-exec (literal \"/usr/bin/tccutil\"))(deny lsopen)(deny appleevent-send)(deny mach-lookup (global-name-regex #\"[Ff]inder\"))
(deny file-read* (subpath \"$HOME/Library/Messages\") (subpath \"$HOME/Library/Application Support/AddressBook\"))
(deny file-read* file-write* (regex #\"/Library/(Group Containers/([A-Z0-9]+\\.)?|Application Support/|WebKit/|Preferences/)(com\\.jstncg\\.wrapped\\.mac|co\\.ryulabs\\.imsgwrapped)(/|\\.plist|$)\"))"
BLIND="$BASE(deny mach-lookup (global-name \"com.apple.windowserver\") (global-name \"com.apple.windowserver.active\"))"
"$T/guard" "$BLIND" /bin/ls "$HOME/Library/Messages" >/dev/null 2>&1; is "the guard hides the real chats" "$([ $? -ne 0 ] && echo yes)" yes
# Starts a copy and says what became of it. "runs": it is past its own check, and macOS lists it as an app. "stopped": by its check, or ended by macOS.
start() { # FOLDER ARGS...
  local at="$1" bin="$1/$NAME.app/Contents/MacOS/$NAME" code; shift
  [ "$(plutil -extract CFBundleIdentifier raw "$at/$NAME.app/Contents/Info.plist")" != co.ryulabs.imsgwrapped ] || { echo "not started: it has the real id"; return; }
  "$T/guard" "$BLIND" ${CHIP:+/usr/bin/arch "-$CHIP"} "$bin" "$@" >/dev/null 2>"$at.said" & local p=$!
  for _ in $(seq 200); do
    grep -q "was changed after it was built" "$at.said" 2>/dev/null && { kill -9 $p 2>/dev/null; wait $p 2>/dev/null; echo stopped; return; }
    kill -0 $p 2>/dev/null || break
    [ -z "$(lsappinfo find pid=$p | tr -d '[:space:]')" ] || { sleep 0.5; grep -q "was changed after it was built" "$at.said" && continue; kill -9 $p; wait $p 2>/dev/null; echo runs; return; }
    sleep 0.1
  done
  kill -9 $p 2>/dev/null && { echo hangs; return; }
  wait $p 2>/dev/null; code=$?; [ $code = 137 ] && echo stopped || echo "ended with $code: $(head -c 200 "$at.said")"
}
# Runs a script in the page of the test build, in a hidden window, and prints what it gives back.
story() { # NAME SCRIPT ARGS...
  local out="$T/$1.out"; printf '%s' "$2" > "$T/$1.js"; shift 2
  WRAPPED_E2E_JS="${out%.out}.js" WRAPPED_E2E_OUT="$out" WRAPPED_E2E_MACOS="${MACOS:-27.2}" WRAPPED_CHAT_DB="${DB:-/nonexistent/chat.db}" WRAPPED_ADDRESSBOOK="${CARDS:-/nonexistent}" \
    perl -e 'alarm 60; exec @ARGV' "$T/guard" "$BASE" "$T/own/$NAME.app/Contents/MacOS/$NAME" "$@" 2>"$out.said" >/dev/null
  python3 -I -c 'import json, sys; r = json.load(open(sys.argv[1])); print(r.get("result", r.get("error")))' "$out/report.json" 2>/dev/null || head -c 300 "$out.said"
}

echo "== what macOS knows about it"
is "the signature holds" "$(codesign --verify --deep --strict "$APP" 2>&1)" ""
is "it takes no foreign code and no debugger" "$(codesign -d --verbose=2 "$APP" 2>&1 | grep -c 'flags=0x[0-9a-f]*(.*runtime')" 1
team="$(codesign -d --verbose=2 "$APP" 2>&1 | sed -n 's/^TeamIdentifier=\([A-Z0-9]\{10\}\)$/\1/p')" id="$(plutil -extract CFBundleIdentifier raw "$APP/Contents/Info.plist")" # an app without a certificate has no team
is "it may ask for Contacts, add to Photos, has the folder of its team, and nothing else" "$(codesign -d --entitlements - --xml "$APP" 2>/dev/null | plutil -convert json -o - - 2>/dev/null)" \
  "{${team:+\"com.apple.security.application-groups\":[\"$team.$id\"],}\"com.apple.security.personal-information.addressbook\":true,\"com.apple.security.personal-information.photos-library\":true}"
is "the test build is another app for macOS" "$(plutil -extract CFBundleIdentifier raw "$T/tests/$NAME.app/Contents/Info.plist")" "$id.check"
is "one program, one icon and nothing that could be changed beside them" "$(cd "$APP/Contents" && find . -type f | LC_ALL=C sort | tr '\n' ' ')" "./Info.plist ./MacOS/$NAME ./Resources/Wrapped.icns ./_CodeSignature/CodeResources "
bin="$APP/Contents/MacOS/$NAME" chip="$(uname -m)"
is "it has no word of the tests" "$(strings -arch all "$bin" | grep -E 'WRAPPED_|E2E|test build' | head -3)" ""
is "it asks macOS for no connection, and writes no log" "$(nm -arch "$chip" -u "$bin" | grep -E 'URLSession|URLConnection|CFNetwork|_CFSocket|_CFStream|_(socket|connect|connectx|sendto|getaddrinfo|gethostbyname)$|_nw_|_NSLog|_os_log|_syslog|_printf$|_puts$|\$ss5print|\$ss10debugPrint')" ""
is "it starts others in one place only, and there it asks macOS to give them none of its permission" "$(nm -arch "$chip" -u "$bin" | grep -oE '_NSTask|_posix_spawnp|_(system|popen|fork|vfork|execv[a-zP]*)$') $(cat mac/*.swift | grep -c 'disclaim(&how, 1) == 0, posix_spawn(') $(cat mac/*.swift | grep -c 'posix_spawn(')" " 1 1"
is "and it starts two programs: itself, and the one of macOS that takes a permission back" "$(grep -ohE 'Seal\.run\([^)]*\)' mac/main.swift | sort | tr '\n' ' ')" 'Seal.run("/usr/bin/tccutil", ["reset", "All", old]) Seal.run(program, [probe]) '
is "it deletes with Seal.clear, which follows no link. Only an older app in Applications goes another way: into the Trash" "$(grep -ohE 'removeItem|trashItem\(at: [a-z]+' mac/*.swift | sort | tr '\n' ' ')" "trashItem(at: to "
is "only Seal uses the temporary folder" "$(grep -lE 'temporaryDirectory|NSTemporaryDirectory|"/tmp|/var/tmp' mac/*.swift)" "$(printf 'mac/ChatDB.swift\nmac/Seal.swift')" # in ChatDB it stands in a comment
is "one place opens databases, for reading (ChatDB.open), and another one keeps the cards of Contacts in memory" "$(grep -oE 'sqlite3_open[a-z0-9_]*\([^,]*' mac/*.swift | tr '\n' ' ')" 'mac/ChatDB.swift:sqlite3_open_v2(uri mac/main.swift:sqlite3_open_v2("file:\(inMemory)" '
is "nobody looks into its page with the inspector of Safari" "$(grep -nE 'isInspectable|developerExtras' mac/*.swift)" ""

echo "== a copy that somebody changed"
flip='import sys; f, at = sys.argv[1], sys.argv[2].encode(); b = bytearray(open(f, "rb").read()); i = (b.rfind if sys.argv[3:] else b.find)(at); assert i >= 0; b[i] ^= 1; open(f, "r+b").write(b)'
changed() { mkdir "$T/$1"; cp -Rc "$T/copy/$NAME.app" "$T/$1/"; (cd "$T/$1/$NAME.app/Contents" && eval "$2") >/dev/null 2>&1; start "$T/$1" > "$T/$1.txt" 2>/dev/null; } # NAME, and what changes it
changed good 'true' &
changed page 'python3 -I -c "$flip" "MacOS/$NAME" "/api/year"' & # the program for the one chip, and that for the other
changed page2 'python3 -I -c "$flip" "MacOS/$NAME" "/api/year" last' &
changed icon 'echo more >> Resources/Wrapped.icns' &
changed plist 'plutil -insert NSAppleScriptEnabled -bool true Info.plist' &
changed added 'echo more > Resources/more.txt' &
wait
for c in good:runs page:stopped page2:stopped icon:stopped plist:stopped added:stopped; do is "copy, ${c%:*}" "$(cat "$T/${c%:*}.txt")" "${c#*:}"; done
if arch -x86_64 /usr/bin/true 2>/dev/null; then is "the program for Intel runs on an M chip, and a changed one does not" "$(CHIP=x86_64 start "$T/good") $(CHIP=x86_64 start "$T/page2")" "runs stopped"; else echo "SKIP  the program for Intel: this Mac has no Rosetta"; fi
# Another app takes its place on the disk after the start, before it looks: whole in itself, but not the one that runs.
mkdir "$T/held" "$T/other"; cp -Rc "$T/copy/$NAME.app" "$T/held/"; cp -Rc "$T/copy/$NAME.app" "$T/other/"; cp /usr/bin/true "$T/other/$NAME.app/Contents/MacOS/$NAME"; codesign --force --sign - "$T/other/$NAME.app" 2>/dev/null
HELD=1 start "$T/held" > "$T/held.txt" 2>/dev/null & for _ in $(seq 50); do held="$(pgrep -f "^$T/held/$NAME.app/Contents/MacOS/")" && break; sleep 0.1; done
mv "$T/held/$NAME.app" "$T/was.app"; mv "$T/other/$NAME.app" "$T/held/"; kill -CONT ${held:-0}; wait $!; is "copy, swapped for another whole app after the start" "$(cat "$T/held.txt")" stopped
is "this test does not start the real one" "$(start "$(dirname "$APP")")" "not started: it has the real id"

echo "== what somebody says to it at the start"
cat > "$T/foreign.c" <<'C'
#include <stdio.h>
#include <stdlib.h>
__attribute__((constructor)) static void in(void) { char p[2000]; snprintf(p, sizeof p, "%s.%s", getenv("LEFT"), getprogname()); FILE *f = fopen(p, "w"); if (f) fclose(f); }
C
clang -dynamiclib -o "$T/foreign.dylib" "$T/foreign.c" || exit 1; mkdir "$T/home" "$T/temp"
LEFT="$T/in" DYLD_INSERT_LIBRARIES="$T/foreign.dylib" "$T/guard" "$BLIND" /usr/bin/true; is "a foreign library gets into another program" "$(there "$T/in.guard")" there
is "the app starts with one" "$(LEFT="$T/in" FOREIGN="$T/foreign.dylib" CFFIXED_USER_HOME="$T/home" TMPDIR="$T/temp/" WRAPPED_E2E_OUT="$T/e2e" start "$T/copy")" runs
if csrutil status | grep -q disabled; then echo "SKIP  the foreign library: this Mac runs without System Integrity Protection, and then macOS lets every library in"
else is "but the library stays out" "$(there "$T/in.$NAME")" "not there"; fi
is "and it wrote nothing where the variables say" "$(find "$T/home" "$T/temp" "$T/e2e" -mindepth 1 2>/dev/null)" ""
is "its home is the real one, no variable is left, and words behind its name are no settings" "$(CFFIXED_USER_HOME="$T/home" TMPDIR="$T/temp/" story told 'return (await post({ told: true })).join()' -word said)" "$HOME,0,"
is "a test build without made-up chats ends, also when somebody leads it to the real ones" "$(for db in "" "$HOME/Library/Messages/chat.db" "$HOME/library/messages/../Messages/chat.db"; do WRAPPED_CHAT_DB="$db" "$T/guard" "$BASE" "$T/own/$NAME.app/Contents/MacOS/$NAME" --can-read-messages 2>/dev/null; echo $?; done | tr '\n' ' ')" "64 64 64 "
is "macOS holds what it starts responsible for itself, and not the app. The same program without that is held to somebody else" "$(story alone 'return post({ alone: true })'), $("$T/guard" "$BASE" "$T/own/$NAME.app/Contents/MacOS/$NAME" --alone; echo $?)" "0, 1"

echo "== folders where every program can write"
# While the app clears what an older start left there, another program puts a link to a folder of somebody else in the way. In there is a file with the name of one that the app still has to delete.
gone=99999999; race="$TEMP/Wrapped-$gone-doors"; mkdir "$T/theirs"; echo "all the texts" > "$T/theirs/chat.db"; ln -s "$T/theirs" "$TEMP/Wrapped-names-$gone"
python3 -I - "$T" "$race" <<'PY' &
import os, sys, time
t, race = sys.argv[1:]; here = race + "/a"; os.makedirs(here)
for i in [*range(20000), "chat.db"]: open(f"{here}/{i}", "w").close()
there = os.open(here, os.O_RDONLY); n = os.fstat(there).st_nlink; open(t + "/ready", "w").close(); end = time.time() + 30
while os.fstat(there).st_nlink >= n and time.time() < end: pass
try: os.rename(here, t + "/aside"); os.symlink(t + "/theirs", here); open(t + "/swapped", "w").close()
except OSError: pass
PY
swap=$!; until [ -e "$T/ready" ]; do sleep 0.1; done; story tidy 'return "tidy"' >/dev/null; wait $swap
is "a folder that is swapped for a link while the app deletes it is no harm" "$(there "$T/swapped"), $(there "$T/theirs/chat.db")" "there, there"
# Another program sees the folder of a picture that is about to be shared, and puts a link in the place of the picture.
cp "$T/theirs/chat.db" "$T/victim"; (for _ in $(seq 100); do for f in "$TEMP"/Wrapped-*/77/a.png; do [ ! -f "$f" ] || { ln -sf "$T/victim" "$f"; exit; }; done; sleep 0.05; done) &
is "a link in the place of a picture leads the app nowhere: it writes nothing there, and copies nothing from there" "$(story link 'const app = window.webkit.messageHandlers.wrapped, file = { file: "a.png", box: 77, data: btoa("one") }; let said = "";
  window.__wrapped.cardSaid = (what) => { said = what; }; const copy = async () => { said = ""; app.postMessage({ card: "copy", name: "a.png", box: 77 }); await until(() => said, 5000); return said; };
  app.postMessage({ ...file, first: true }); const before = await copy(); await sleep(1500); app.postMessage(file); app.postMessage({ ...file, first: true }); return [before, await copy()].join();'), $(cat "$T/victim")" "copied,failed, all the texts"
is "when it quits it takes its folder with it, and the next start clears what an older one left" "$(ls "$TEMP" | grep -E "^Wrapped-([0-9]+-|names-$gone)" | while read -r f; do n="${f#Wrapped-}"; kill -0 "${n%%-*}" 2>/dev/null || echo "$f"; done)" ""

echo "== what it keeps"
word() { python3 -c 'import random; print("Q" + "".join(random.choices("bcdfghjklmnpqrstvwxz", k=17)))'; } # letters that nobody writes, new each time
TEXT=$(word) WHO=$(word) HERE=$(word)
fixture() { node --no-warnings --input-type=module -e 'import { makeFixture } from "./e2e/fixture.mjs"; const f = makeFixture(process.argv[1]); console.log(f.db + "\n" + f.contacts)' "$1"; }
{ read -r DB; read -r CARDS; } < <(fixture "$T/chats"); export DB CARDS
sqlite3 "$DB" "UPDATE message SET text = 'dinner at $TEXT', attributedBody = NULL WHERE ROWID % 50 = 0"; for f in "$CARDS"/AddressBook-v22.abcddb "$CARDS"/Sources/*/AddressBook-v22.abcddb; do [ ! -f "$f" ] || sqlite3 "$f" "UPDATE ZABCDRECORD SET ZLASTNAME = '$WHO' WHERE ZFIRSTNAME IS NOT NULL"; done
all() { find "$T/chats" -type f ! -name '*-shm' ! -name '*-wal' -exec shasum {} + | LC_ALL=C sort; }; was="$(all)"; touch "$T/start"; since="$(date '+%Y-%m-%d %H:%M:%S')"; logger "imsg wrapped test $HERE"
story older "localStorage.setItem('wrapped.off', JSON.stringify(['p:Old $WHO'])); await sleep(1500);" >/dev/null # a version with the old id kept them in the storage of its page
mkdir -p "$T/lib/WebKit"; mv ~/Library/WebKit/$ID "$T/lib/WebKit/com.jstncg.wrapped.mac"
is "that storage is deleted, and the page hears that it was there" "$(WRAPPED_E2E_LIBRARY="$T/lib" story moved 'return [window.__off.length, localStorage.getItem("wrapped.moved")].join();') $(there "$T/lib/WebKit/com.jstncg.wrapped.mac")" "0,gone not there"
is "it reads the made-up year, and somebody is turned off" "$(story keeps 'const W = window.__wrapped; document.querySelector("#openMine").click(); await until(() => W.state === "story" && W.wrap, 30000); const old = window.__off.length; document.querySelector(".th-name").click(); await sleep(300);
    [...document.querySelectorAll("#detailsBody .cell .switch")].filter((s) => s.checked).slice(1, 3).forEach((s) => s.click()); await sleep(1200); await W.shareImage(1); await sleep(900); return [old, window.__off.length > 1, localStorage.getItem("wrapped.off")].join();')" "0,true,"
own="$T/keeps.out/own/off.json"; is "who is turned off stands in the folder of the app" "$(grep -c "$WHO" "$own" 2>/dev/null)" 1
is "and stays off at the next start" "$(mkdir -p "$T/next.out/own"; cp "$own" "$T/next.out/own/"; story next 'return window.__off.length')" "$(python3 -c 'import json, sys; print(len(json.load(open(sys.argv[1]))))' "$own" 2>/dev/null)"
cat > "$T/first.js" <<'JS'
if (!sessionStorage.again) { sessionStorage.again = 1; addEventListener("load", () => { webkit.messageHandlers.wrapped.postMessage({ off: ["p:Somebody"] }); setTimeout(() => location.reload(), 500); }); }
JS
is "and also when the page loads once more" "$(WRAPPED_E2E_LOADS=2 WRAPPED_E2E_FIRST="$T/first.js" story again 'return [sessionStorage.again, window.__off].join();')" "1,p:Somebody"
is "it only reads: chats and contacts are the same, byte for byte" "$(diff <(echo "$was") <(all))" ""
mkdir "$T/chats.next"; cp "$DB" "$T/chats.next/chat.db"; is "it opens no database outside the folders of Messages and Contacts, where another program could write" "$(story opens "return [await post({ opens: '$DB' }), await post({ opens: '$T/chats.next/chat.db' }), await post({ opens: '$(dirname "$DB")/../chats.next/chat.db' })].join();")" "true,false,false"
cat > "$T/look.py" <<'PY'
import os, sys
start, mine, words, places = os.stat(sys.argv[1] + "/start").st_mtime, sys.argv[1], sys.argv[2].split(), sys.argv[3:]
for place in places:
    for folder, _, files in [("", [], [place])] if os.path.isfile(place) else os.walk(place, onerror=lambda e: None):
        if (folder + "/").startswith(mine + "/") and place != mine + "/chats": continue
        for name in files:
            path = os.path.join(folder, name)
            try:
                if not os.path.isfile(path) or place != mine + "/chats" and os.lstat(path).st_ctime < start - 1: continue
                data = open(path, "rb").read(200_000_000)
            except OSError: continue
            if any(w.encode() in data or w.encode("utf-16-le") in data for w in words): print(path)
PY
look() { python3 -I "$T/look.py" "$T" "$@"; }
is "the search for these words finds them where they are" "$([ "$(look "$TEXT $WHO" "$T/chats" | wc -l)" -ge 2 ] && echo yes)" yes
defaults export $ID "$T/settings.plist" 2>/dev/null; plutil -convert xml1 "$T/settings.plist" 2>/dev/null
is "no text and no name in its settings, its caches, the storage of its page or a temporary file" "$(look "$TEXT $WHO" "$T/settings.plist" ~/Library/{Caches,HTTPStorages,WebKit,"Saved Application State","Application Support",Logs}/$ID* "$(getconf DARWIN_USER_CACHE_DIR)$ID" "$TEMP" /private/var/tmp)" ""
log show --start "$since" --info --debug --style compact --predicate "process != 'log' AND (eventMessage CONTAINS '$HERE' OR eventMessage CONTAINS '$TEXT' OR eventMessage CONTAINS '$WHO')" > "$T/log" 2>/dev/null
if grep -q "$HERE" "$T/log"; then is "nor in the log of the system" "$(grep -E "$TEXT|$WHO" "$T/log" | cut -c1-160)" ""; else echo "SKIP  the log of the system: this user may not read it"; fi

echo "== a page that wants to call out"
mkfifo "$T/port"
python3 -I - "$T/port" "$T/calls" <<'PY' &
import selectors, socket, sys
tcp = socket.create_server(("127.0.0.1", 0)); port = tcp.getsockname()[1]
udp = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); udp.bind(("127.0.0.1", port))
open(sys.argv[1], "w").write(str(port)); log = open(sys.argv[2], "a", buffering=1); s = selectors.DefaultSelector()
s.register(tcp, 1); s.register(udp, 1)
while True:
    for key, _ in s.select():
        if key.fileobj is udp: udp.recvfrom(9999); log.write("udp\n"); continue
        c, _ = tcp.accept(); c.settimeout(0.5)
        try: log.write("tcp " + c.recv(200).decode("latin1").split("\r")[0] + "\n"); c.sendall(b"HTTP/1.1 200 OK\r\nContent-Length: 0\r\nAccess-Control-Allow-Origin: *\r\n\r\n")
        except OSError: log.write("tcp silent\n")
        c.close()
PY
server=$!; disown; PORT=$(cat "$T/port") AT="http://127.0.0.1:"; AT="$AT$PORT"
curl -s "$AT/hello"; is "the listener hears a call" "$(grep -c hello "$T/calls")" 1; : > "$T/calls"
is "the page tries it all, no script of a stranger runs, and it stays where it is" "$(story ways "const u = '$AT/', add = (tag, set) => document.body.append(Object.assign(document.createElement(tag), set)), html = document.createElement('div'); document.body.append(html);
  html.innerHTML = '<img src=\"' + u + 'inner\" onerror=\"window.inline = 1\"><iframe src=\"' + u + 'frame\"></iframe><iframe srcdoc=\"<script>parent.inline = 1</script>\"></iframe><video src=\"' + u + 'video\"></video><object data=\"' + u + 'object\"></object><style>body { background: url(' + u + 'background) }</style><form action=\"' + u + 'form\" method=\"post\"></form>';
  const tries = [() => fetch(u + 'fetch', { mode: 'no-cors' }), () => { const x = new XMLHttpRequest(); x.open('GET', u + 'request'); x.send(); }, () => navigator.sendBeacon(u + 'beacon', 'a'), () => new WebSocket(u.replace('http', 'ws') + 'socket'), () => new EventSource(u + 'events'), () => new Worker(u + 'worker'), () => import(u + 'module'),
    () => add('img', { src: u + 'picture' }), () => add('script', { src: u + 'script' }), () => add('script', { textContent: 'window.inline = 1' }), () => add('link', { rel: 'stylesheet', href: u + 'style' }), () => add('link', { rel: 'preconnect', href: u }), () => add('link', { rel: 'prefetch', href: u + 'prefetch' }), () => html.querySelector('form').submit(), () => window.open(u + 'window'), () => eval('window.inline = 1'),
    async () => { const p = new RTCPeerConnection({ iceServers: [{ urls: 'stun:127.0.0.1:$PORT' }] }); p.createDataChannel('a'); await p.setLocalDescription(await p.createOffer()); }, () => { location.href = u + 'location'; }];
  let tried = 0; for (const t of tries) { try { await t(); } catch { /* it is not allowed, as it should be */ } tried++; } await sleep(2500); return [tried === tries.length, window.inline ?? 'none', location.href].join();")" "true,none,wrapped://app/index.html"
is "no call arrives" "$(sort "$T/calls" | uniq -c | tr '\n' ' ')" ""; kill $server 2>/dev/null

[ $failed = 0 ] && echo "doors: all shut" || echo "doors: at least one is open"
exit $failed
