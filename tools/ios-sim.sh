#!/bin/sh
# Drives Chromium in the iOS Simulator for a built Roamwright world page: serves the build with SERVE_ENTRY
# redirection, captures PNG stills, backgrounds the app so WebKit flushes localStorage, and prints the page's
# diagnostic log entries read directly from the simulator's SQLite store.
#
# Usage:
#   sh ios-sim.sh [address] [seconds] [name] [preset] [probe]
#   sh ios-sim.sh --stop
#
# Config environment variables (set by a world's thin wrapper):
#   SIM_REPO             checkout containing built index.html and scripts/serve.py (required)
#   SIM_OUT              output directory for captured stills (required)
#   SIM_QUIET_FILE       lock file path preventing concurrent headless runs on this Mac
#   SIM_TURN_HERE        lock dir name under $TMPDIR for concurrent headless browser checks
#   SIM_DEVICE           simulator device name (default: "iPhone 14 Pro Max")
#   SIM_CHROME_BUNDLE    Chromium iOS bundle id (default: org.chromium.ost.chrome.ios.dev)
#   SIM_PORT             localhost port for the simulator server (default: 8764)
#   SIM_ARRIVE           seconds to wait for the browser to ask for the page (default: 30)
#   SIM_STORAGE_LOG_KEY  localStorage key holding the diagnostic log JSON (default: roamwright:log)
#   SIM_DEFAULT_ADDRESS  default route address when $1 is omitted
#   SIM_SERVE_SCRIPT     relative path to server script supporting SERVE_ENTRY (default: scripts/serve.py)
#   SIM_WAIT             seconds to wait for another headless run on this Mac to finish before giving up (default: 600)
#   SIM_TURN_HELD        set when the caller already holds the turn directory for a sequential batch (the directory is required)
set -eu
REPO="${SIM_REPO:?SIM_REPO is required}"
OUT="${SIM_OUT:?SIM_OUT is required}"
DEVICE="${SIM_DEVICE:-iPhone 14 Pro Max}"
CHROME="${SIM_CHROME_BUNDLE:-org.chromium.ost.chrome.ios.dev}"
QUIET="${SIM_QUIET_FILE:-$REPO/.quiet-here}"
TURN_HERE_NAME="${SIM_TURN_HERE:-roamwright-turn-here}"
LOG_KEY="${SIM_STORAGE_LOG_KEY:-roamwright:log}"
SERVE_SCRIPT="${SIM_SERVE_SCRIPT:-scripts/serve.py}"

udid=$(xcrun simctl list devices available | grep "$DEVICE (" | head -1 | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')
[ -n "$udid" ] || {
  echo "sim: no '$DEVICE' simulator on this Mac" >&2
  exit 2
}
if [ "${1:-}" = --stop ]; then
  xcrun simctl shutdown "$udid" 2>/dev/null || true
  rm -f "$QUIET"
  echo "sim: the simulator is shut down"
  exit 0
fi

address=${1:-${SIM_DEFAULT_ADDRESS:-}}
seconds=${2:-40}
name=${3:-phone}
entry="r=$address&mute${4:+&q=$4}${5:+&$5}"
[ -f "$REPO/index.html" ] || {
  echo "sim: no built page in $REPO: run make build there first" >&2
  exit 2
}
# One page at a time on this Mac: wait for an existing run, then hold the same turn as the remote runner for this run's
# whole lifetime. A backgrounded Chromium process is not work; the turn and quiet file are the two locks, never process names.
busy_here() { [ -z "${SIM_TURN_HELD:-}" ] && { [ -d "${TMPDIR:-/tmp}/$TURN_HERE_NAME" ] || [ -e "$QUIET" ]; }; }
mkdir -p "$OUT" "$(dirname "$QUIET")"
port=${SIM_PORT:-8764}
lsof -tiTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1 && {
  echo "sim: port $port is taken (another phone check, or set SIM_PORT)" >&2
  exit 2
}
waited=0
while busy_here; do
  [ "$waited" -lt "${SIM_WAIT:-600}" ] || {
    echo "sim: a headless run has used this Mac for ${waited} s: one page at a time (raise SIM_WAIT to wait longer)" >&2
    exit 2
  }
  [ "$waited" -gt 0 ] || echo "sim: a headless run is using this Mac; waiting up to ${SIM_WAIT:-600} s for it to finish" >&2
  sleep 10
  waited=$((waited + 10))
done
turn_dir="${TMPDIR:-/tmp}/$TURN_HERE_NAME"
held_turn=
held=
if [ -n "${SIM_TURN_HELD:-}" ]; then
  [ -d "$turn_dir" ] && [ -e "$QUIET" ] || {
    echo "sim: SIM_TURN_HELD is set, but the turn or quiet file is missing" >&2
    exit 2
  }
else
  until mkdir "$turn_dir" 2>/dev/null; do
    [ "$waited" -lt "${SIM_WAIT:-600}" ] || {
      echo "sim: a headless run has used this Mac for ${waited} s: one page at a time (raise SIM_WAIT to wait longer)" >&2
      exit 2
    }
    sleep 10
    waited=$((waited + 10))
  done
  held_turn=1
  until [ ! -e "$QUIET" ]; do
    [ "$waited" -lt "${SIM_WAIT:-600}" ] || {
      echo "sim: a headless run has used this Mac for ${waited} s: one page at a time (raise SIM_WAIT to wait longer)" >&2
      exit 2
    }
    sleep 10
    waited=$((waited + 10))
  done
  : >"$QUIET"
  held=1
fi
server=
asked=
cleanup() {
  [ -z "$server" ] || kill "$server" 2>/dev/null || true
  [ -z "$asked" ] || rm -f "$asked"
  [ -n "$held" ] && rm -f "$QUIET"
  [ -n "$held_turn" ] && rmdir "$turn_dir" 2>/dev/null || true
}
trap cleanup EXIT INT TERM
asked=$(mktemp "${TMPDIR:-/tmp}/roamwright-sim.XXXXXX")
(cd "$REPO" && SERVE_ENTRY="$entry" exec python3 "$REPO/$SERVE_SCRIPT" "$port") >"$asked" 2>&1 &
server=$!

xcrun simctl list devices booted | grep -q "$udid" || xcrun simctl boot "$udid"
xcrun simctl bootstatus "$udid" -b >/dev/null
xcrun simctl terminate "$udid" "$CHROME" 2>/dev/null || true
began=$(date -u +%Y-%m-%dT%H:%M:%S)
xcrun simctl launch "$udid" "$CHROME" >/dev/null
arrived=
# A busy Mac (a gate's sweeps running beside it) can take well over 12 s to restore the browser's tab: wait SIM_ARRIVE seconds.
waited_for=0
while [ "$waited_for" -lt "${SIM_ARRIVE:-30}" ]; do
  grep -q "GET /?$entry " "$asked" && {
    arrived=1
    break
  }
  sleep 1
  waited_for=$((waited_for + 1))
done
[ -n "$arrived" ] || {
  xcrun simctl openurl "$udid" "chromium://localhost:$port/" >/dev/null 2>&1 || true
  echo "sim: the browser has no tab at localhost:$port to restore. A link to it is now open on the simulator: tap Open there once, then run this again" >&2
  exit 2
}
echo "sim: $address in Chrome on the $DEVICE simulator, $seconds s"
sleep 6
grep -q 'GET /app/main.js[^"]*" 200' "$asked" || {
  echo "sim: the browser did not ask this server for app/main.js: it ran a copy of its own, not this build (run the check again)" >&2
  exit 2
}
shot() { xcrun simctl io "$udid" screenshot --type=png "$OUT/$name-$1.png" >/dev/null 2>&1 && echo "sim: still $OUT/$name-$1.png"; }
if [ "$seconds" -gt 15 ]; then
  sleep 9
  shot 15
  sleep $((seconds - 15))
else
  sleep "$seconds"
fi
shot "$seconds"
xcrun simctl launch "$udid" com.apple.Preferences >/dev/null 2>&1 || true
sleep 3
data="$HOME/Library/Developer/CoreSimulator/Devices/$udid/data/Containers/Data/Application"
python3 - "$data" "$began" "$LOG_KEY" <<'PY'
import glob, json, os, shutil, sqlite3, sys, tempfile

root, began, log_key = sys.argv[1:4]
newest = lambda path: max(os.path.getmtime(f) for f in (path, path + "-wal") if os.path.exists(f))
stores = sorted(glob.glob(os.path.join(root, "*", "Library", "WebKit", "**", "localstorage.sqlite3"), recursive=True), key=newest, reverse=True)
entries = None
for path in stores[:6]:
    with tempfile.TemporaryDirectory() as copy:
        for part in ("", "-wal", "-shm"):
            if os.path.exists(path + part):
                shutil.copy(path + part, os.path.join(copy, "store.sqlite3" + part))
        try:
            rows = sqlite3.connect(os.path.join(copy, "store.sqlite3")).execute(
                "select value from ItemTable where key = ?", (log_key,)
            ).fetchall()
        except sqlite3.Error:
            continue
    for (value,) in rows:
        try:
            found = json.loads(value.decode("utf-16-le") if isinstance(value, bytes) else value)
        except (ValueError, AttributeError):
            continue
        fresh = [e for e in found if str(e.get("t", "")) >= began]
        if fresh and (entries is None or len(fresh) > len(entries)):
            entries = fresh
if entries is None:
    sys.exit("sim: no log of this run in the simulator's storage: look at the stills (a sheet of the browser's own may cover the page: tap it away once)")
count = {"error": 0, "warn": 0, "perf": 0}
for e in entries:
    kind = e.get("kind", "")
    if kind in count:
        count[kind] += 1
    times = f"{e['n']} x " if e.get("n", 1) > 1 else ""
    place = f"  [{e['ctx']}]" if e.get("ctx") else ""
    print("LOG", kind, times + str(e.get("text", ""))[:700] + place)
print(f"LOG: {count['error']} errors, {count['warn']} warnings, {count['perf']} performance problems in this run")
sys.exit(1 if count["error"] else 0)
PY
