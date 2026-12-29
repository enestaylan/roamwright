#!/bin/sh
# Drives Chromium in the iOS Simulator for a built Roamwright world page: serves the build with SERVE_ENTRY
# redirection, captures PNG stills, backgrounds the app so WebKit flushes localStorage, and prints the page's
# diagnostic log entries read directly from the simulator's SQLite store.
#
# Usage:
#   sh ios-sim.sh [address] [seconds] [name] [preset] [probe]
#   sh ios-sim.sh --with-turn <command...>
#   sh ios-sim.sh --stop
#
# Config environment variables (set by a world's thin wrapper):
#   SIM_REPO             checkout containing built index.html and scripts/serve.py (required)
#   SIM_OUT              output directory for captured stills (required)
#   SIM_QUIET_FILE       lock file path preventing concurrent headless runs on this Mac
#   SIM_TURN_HERE        this Mac's one turn, a directory under $TMPDIR taken first come first served (turn-queue.sh)
#   SIM_DEVICE           simulator device name (default: "iPhone 14 Pro Max")
#   SIM_CHROME_BUNDLE    Chromium iOS bundle id (default: org.chromium.ost.chrome.ios.dev)
#   SIM_CHROME_SCHEME    URL scheme used to open a fresh tab on retry (default: chromium)
#   SIM_PORT             localhost port for the simulator server (default: 8764)
#   SIM_ARRIVE           seconds to wait for the browser to ask for the page, per attempt (default: 30)
#   SIM_STORAGE_LOG_KEY  localStorage key holding the diagnostic log JSON (default: roamwright:log)
#   SIM_DEFAULT_ADDRESS  default route address when $1 is omitted
#   SIM_SERVE_SCRIPT     relative path to server script supporting SERVE_ENTRY (default: scripts/serve.py)
#   SIM_WAIT             seconds this run waits its place in the queue for the turn before giving up (default: 1800)
#   SIM_TURN_HELD        set when the caller already holds the turn directory for a sequential batch (the directory is required)
#                        A run that takes the turn itself without TURN_PRIORITY stops mid-page when a gate or a priority run
#                        asks for this Mac, waits for it and runs the page again (turn-queue.sh turn_run_yielding); its
#                        output is printed when the page that finished ends.
#   SIM_MIN_FREE_CPU     percent of this Mac's CPU that must be free (host-cpu.sh: other processes than the simulator's) for a
#                        quiet measurement (`probe=`, `at=`, `SIM_MEASURE=1`, `SIM_CENSUS_CONTRACT`); when less stays free
#                        after SIM_QUIET_WAIT, logs `sim: inconclusive` and exits 0 instead of failing on noisy numbers
#                        (default: 0, disabled). HOST_CPU_FREE stands in for the reading in tests.
#   SIM_QUIET_WAIT       seconds to wait while holding the turn for the CPU to come free (default: 20)
#   SIM_QUIET_POLL       seconds between CPU readings during SIM_QUIET_WAIT (default: 2)
#   SIM_MEASURE          non-empty: treat this visit as a performance measurement subject to SIM_MIN_FREE_CPU
#   SIM_NO_STILLS        non-empty: skip PNG screenshots (for log-only guards so a sluggish simulator screenshot never adds 60 s)
#   SIM_CENSUS_CONTRACT  name of the page's contract global to instrument; writes <name>-programs.json through the server
#   SIM_CENSUS_SETTLE    seconds after ready before the program census is returned (default: 4)
#   SIM_INIT_SCRIPT      a JavaScript file put into the page before its own scripts (as program-pricer.cjs writes); what it
#                        posts to /__roamwright-report is written to <name>-report.json. A script that names no such post only
#                        sets the page up (a kept setting, say), and the run waits for no report from it
set -eu
TOOLS_DIR=$(cd "$(dirname "$0")" && pwd)
REPO="${SIM_REPO:?SIM_REPO is required}"
OUT="${SIM_OUT:?SIM_OUT is required}"
DEVICE="${SIM_DEVICE:-iPhone 14 Pro Max}"
CHROME="${SIM_CHROME_BUNDLE:-org.chromium.ost.chrome.ios.dev}"
CHROME_SCHEME="${SIM_CHROME_SCHEME:-chromium}"
QUIET="${SIM_QUIET_FILE:-$REPO/.quiet-here}"
TURN_HERE_NAME="${SIM_TURN_HERE:-roamwright-turn-here}"
LOG_KEY="${SIM_STORAGE_LOG_KEY:-roamwright:log}"
SERVE_SCRIPT="${SIM_SERVE_SCRIPT:-scripts/serve.py}"
CENSUS_CONTRACT="${SIM_CENSUS_CONTRACT:-}"
CENSUS_SETTLE="${SIM_CENSUS_SETTLE:-4}"
INIT_SCRIPT="${SIM_INIT_SCRIPT:-}"
arrive="${SIM_ARRIVE:-30}"
. "$TOOLS_DIR/turn-queue.sh"
turn_dir=$(_turn_path "$TURN_HERE_NAME")

# One page at a time on this Mac, first come first served (turn-queue.sh): this run takes its place in the queue for the
# same turn as the remote runner and holds it for its whole lifetime. A backgrounded simulator Chromium is not work; only a
# Mac headless browser's process outside the turn is a busy test beside the quiet file.
busy_here() {
  quiet_held "$QUIET" || pgrep -x chrome-headless-shell >/dev/null || pgrep -x 'Google Chrome for Testing' >/dev/null
}

# the CPU free beside the simulator, in percent of the Mac (host-cpu.sh); the simulator's own processes count as free
_sim_free_cpu() {
  HOST_CPU_EXCLUDE='CoreSimulator|Simulator\.app|launchd_sim' sh "$TOOLS_DIR/host-cpu.sh" 2>/dev/null
}

_sim_too_busy() { # _sim_too_busy <free percent> <floor percent>
  awk -v free="$1" -v floor="$2" 'BEGIN { exit !(floor > 0 && free < floor) }' 2>/dev/null
}

# --with-turn holds one unbroken turn for its whole command (e.g. a gate's phone guard) and never yields to other waiters.
if [ "${1:-}" = --with-turn ]; then
  shift
  [ $# -ge 1 ] || {
    echo "sim: --with-turn needs a command to run" >&2
    exit 2
  }
  mkdir -p "$(dirname "$QUIET")"
  held_turn=
  held=
  if [ -n "${SIM_TURN_HELD:-}" ]; then
    turn_held "$turn_dir" && quiet_held "$QUIET" || {
      echo "sim: SIM_TURN_HELD is set, but the turn or quiet file is missing" >&2
      exit 2
    }
  else
    ahead=$(turn_ahead "$turn_dir")
    [ "$ahead" = 0 ] && ! turn_held "$turn_dir" || echo "sim: waiting for this Mac's turn ($ahead ahead in the queue, up to ${SIM_WAIT:-1800} s)" >&2
    _sim_queued=$(date +%s)
    turn_take "$turn_dir" "${SIM_WAIT:-1800}" busy_here || {
      echo "sim: this Mac's turn did not come free in ${SIM_WAIT:-1800} s: one page at a time (raise SIM_WAIT to wait longer)" >&2
      exit 2
    }
    # how long the turn took, for a caller's timing (a gate's check line says it)
    echo "sim: queued $(($(date +%s) - _sim_queued)) s for this Mac's turn" >&2
    held_turn=1
    quiet_take "$QUIET"
    held=1
  fi
  _sim_child=
  _sim_clean() {
    [ -z "$_sim_child" ] || kill "$_sim_child" 2>/dev/null || true
    [ -z "$held" ] || quiet_give "$QUIET"
    [ -z "$held_turn" ] || turn_give "$turn_dir"
  }
  trap '_sim_clean' EXIT
  trap '_sim_clean; exit 130' INT
  trap '_sim_clean; exit 143' TERM
  trap '_sim_clean; exit 129' HUP
  SIM_TURN_HELD=1 SIM_QUIET_FILE="$QUIET" SIM_TURN_HERE="$TURN_HERE_NAME" "$@" &
  _sim_child=$!
  rc=0
  wait "$_sim_child" || rc=$?
  _sim_child=
  exit "$rc"
fi

udid=$(xcrun simctl list devices available | grep "$DEVICE (" | head -1 | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')
[ -n "$udid" ] || {
  echo "sim: no '$DEVICE' simulator on this Mac" >&2
  exit 2
}
if [ "${1:-}" = --stop ]; then
  # a run that holds this Mac's turn is using the simulator: shutting it down under that run failed its boot ("Unable to
  # lookup in current state: Shutting Down", a gate's phone check of 12 December 2026), so it is left to that run
  if turn_held "$turn_dir"; then
    echo "sim: a run holds this Mac's turn and uses the simulator; it is left running"
    exit 0
  fi
  xcrun simctl shutdown "$udid" 2>/dev/null || true
  quiet_held "$QUIET" || true
  quiet_give "$QUIET"
  echo "sim: the simulator is shut down"
  exit 0
fi

address=${1:-${SIM_DEFAULT_ADDRESS:-}}
seconds=${2:-40}
name=${3:-phone}
entry="r=$address&mute${4:+&quality=$4}${5:+&$5}${CENSUS_CONTRACT:+&census}"
[ -f "$REPO/index.html" ] || {
  echo "sim: no built page in $REPO: run make build there first" >&2
  exit 2
}
# A sequential batch or --with-turn wrapper already holds both locks and must not wait on itself.
mkdir -p "$OUT" "$(dirname "$QUIET")"
port=${SIM_PORT:-8764}
held_turn=
held=
if [ -n "${SIM_TURN_HELD:-}" ]; then
  turn_held "$turn_dir" && quiet_held "$QUIET" || {
    echo "sim: SIM_TURN_HELD is set, but the turn or quiet file is missing" >&2
    exit 2
  }
else
  ahead=$(turn_ahead "$turn_dir")
  [ "$ahead" = 0 ] && ! turn_held "$turn_dir" || echo "sim: waiting for this Mac's turn ($ahead ahead in the queue, up to ${SIM_WAIT:-1800} s)" >&2
  turn_take "$turn_dir" "${SIM_WAIT:-1800}" busy_here || {
    echo "sim: this Mac's turn did not come free in ${SIM_WAIT:-1800} s: one page at a time (raise SIM_WAIT to wait longer)" >&2
    exit 2
  }
  held_turn=1
  quiet_take "$QUIET"
  held=1
  # A run that is not a gate's gives this Mac to a gate or a priority run the moment one asks, mid-page, and runs again
  # after it (turn_run_yielding): the page itself runs as a child inside this run's turn.
  if [ -z "${TURN_PRIORITY:-}" ]; then
    trap '[ -z "${TURN_RUN_PID:-}" ] || _turn_stop_tree "$TURN_RUN_PID"; quiet_give "$QUIET"; turn_give "$turn_dir"' EXIT
    trap 'exit 130' INT
    trap 'exit 143' TERM
    trap 'exit 129' HUP
    rc=0
    turn_run_yielding "$turn_dir" "${SIM_WAIT:-1800}" busy_here "$QUIET" env SIM_TURN_HELD=1 sh "$0" "$@" || rc=$?
    exit "$rc"
  fi
fi
server=
asked=
arrived=
pruned=
data="${SIM_DATA_DIR:-$HOME/Library/Developer/CoreSimulator/Devices/$udid/data/Containers/Data/Application}"
step="starting the simulator"
cleanup() {
  ended=${ended:-$?}
  # a run that ends early says where and how, so a run that dies leaves a line in its log, not silence
  [ "$ended" = 0 ] || echo "sim: the run ended while $step (exit $ended${signal:+, $signal})" >&2
  # If the page arrived and Chrome is still open (early failure or interrupt), terminate Chrome before stopping the
  # server so its tab does not reload into an error page, and prune its tabs as a finished run does, so the next run on this
  # simulator does not start by restoring a dead tab. Leave Chrome running when waiting on an Open tap.
  if [ -n "$arrived" ] && [ -z "$pruned" ]; then
    xcrun simctl terminate "$udid" "$CHROME" 2>/dev/null || true
    [ ! -d "$data" ] || python3 "$TOOLS_DIR/ios-sim-tabs.py" prune --data "$data" --bundle "$CHROME" --port "$port" >/dev/null 2>&1 || true
  fi
  [ -z "$server" ] || kill "$server" 2>/dev/null || true
  [ -z "$asked" ] || rm -f "$asked"
  [ -z "${made_init:-}" ] || rm -f "$made_init"
  [ -z "$held" ] || quiet_give "$QUIET"
  [ -z "$held_turn" ] || turn_give "$turn_dir"
}
trap 'ended=$?; cleanup' EXIT
trap 'signal=SIGINT; exit 130' INT
trap 'signal=SIGTERM; exit 143' TERM
trap 'signal=SIGHUP; exit 129' HUP
is_measure=
if [ -n "${SIM_MEASURE:-}" ] || [ -n "$CENSUS_CONTRACT" ]; then
  is_measure=1
else
  case "&${5:-}" in
    *"&probe"* | *"&at="*) is_measure=1 ;;
  esac
fi
min_free="${SIM_MIN_FREE_CPU:-0}"
if [ -n "$is_measure" ] && awk -v l="$min_free" 'BEGIN { exit !(l > 0) }' 2>/dev/null; then
  step="checking the CPU is free before measuring"
  quiet_wait="${SIM_QUIET_WAIT:-20}"
  quiet_poll="${SIM_QUIET_POLL:-2}"
  quiet_start=$(date +%s)
  host_free=$(_sim_free_cpu)
  while [ -n "$host_free" ] && _sim_too_busy "$host_free" "$min_free"; do
    [ $(($(date +%s) - quiet_start)) -lt "$quiet_wait" ] || break
    sleep "$quiet_poll"
    host_free=$(_sim_free_cpu)
  done
  if [ -n "$host_free" ] && _sim_too_busy "$host_free" "$min_free"; then
    echo "sim: inconclusive: only ${host_free}% of the host's CPU free, under the quiet floor ${min_free}% (not failed; rerun when the host is quiet)"
    exit 0
  fi
fi
# the port is checked only once the turn is held: the run before this one serves on it until it ends, so a check before the
# wait failed every queued run at once
lsof -tiTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1 && {
  echo "sim: port $port is taken by something outside the turn (a stray server, or set SIM_PORT)" >&2
  exit 2
}
asked=$(mktemp "${TMPDIR:-/tmp}/roamwright-sim.XXXXXX")
init=
made_init=
report=
if [ -n "$INIT_SCRIPT" ]; then
  [ -s "$INIT_SCRIPT" ] || {
    echo "sim: no script at $INIT_SCRIPT" >&2
    exit 2
  }
  init=$INIT_SCRIPT
  if grep -q '__roamwright-report' "$INIT_SCRIPT"; then
    report="$OUT/$name-report.json"
    rm -f "$report"
  fi
elif [ -n "$CENSUS_CONTRACT" ]; then
  init=$(mktemp "${TMPDIR:-/tmp}/roamwright-census.XXXXXX")
  made_init=$init
  report="$OUT/$name-programs.json"
  rm -f "$report"
  node - "$init" "$CENSUS_CONTRACT" "$CENSUS_SETTLE" "$(dirname "$0")/program-census.cjs" <<'NODE'
const fs = require('fs');
const [file, contract, settle, census] = process.argv.slice(2);
const { observePrograms } = require(census);
const install = `(${observePrograms.toString()})({ debugName: ${JSON.stringify(contract)}, pricePrograms: true });`;
const collect = `(() => {
  const timer = setInterval(() => {
    if (!window[${JSON.stringify(contract)}]?.loadTimes?.ready) return;
    clearInterval(timer);
    setTimeout(async () => {
      const result = window.programCensus();
      const twins = window.programTwins(result.programs, 14);
      await fetch('/__roamwright-report', { method: 'POST', body: JSON.stringify({ result, twins }) });
    }, ${Number(settle) * 1000});
  }, 50);
})();`;
fs.writeFileSync(file, install + '\n' + collect);
NODE
fi
(cd "$REPO" && SERVE_ENTRY="$entry" SERVE_INIT="$init" SERVE_REPORT="$report" exec python3 "$REPO/$SERVE_SCRIPT" "$port") >"$asked" 2>&1 &
server=$!

waited_for=0
while xcrun simctl list devices | grep "$udid" | grep -q 'Shutting Down'; do
  [ "$waited_for" -lt 60 ] || {
    echo "sim: the simulator is still shutting down after 60 s" >&2
    exit 2
  }
  sleep 2
  waited_for=$((waited_for + 2))
done
# a shutdown under way (another process's) cannot be booted through: wait it out, up to a minute
waited_down=0
while xcrun simctl list devices | grep "$udid" | grep -q "Shutting Down" && [ "$waited_down" -lt 60 ]; do
  sleep 1
  waited_down=$((waited_down + 1))
done
xcrun simctl list devices booted | grep -q "$udid" || xcrun simctl boot "$udid"
xcrun simctl bootstatus "$udid" -b >/dev/null
xcrun simctl terminate "$udid" "$CHROME" 2>/dev/null || true
began=$(date -u +%Y-%m-%dT%H:%M:%S)
xcrun simctl launch "$udid" "$CHROME" >/dev/null
wait_arrive() {
  waited_for=0
  while [ "$waited_for" -lt "$arrive" ]; do
    grep -Fq "GET /?$entry " "$asked" && {
      arrived=1
      return 0
    }
    sleep 1
    waited_for=$((waited_for + 1))
  done
  return 1
}
# A busy Mac (a gate's sweeps running beside it) can take well over 12 s to restore the browser's tab: wait SIM_ARRIVE
# seconds first. If the restored tab holds a static error page left by a stopped server (or no tab for this port),
# Chrome never requests it again: open the link in a fresh tab while this run's server is still up, then wait
# SIM_ARRIVE again before failing.
step="waiting for Chrome to ask for the page"
if ! wait_arrive; then
  open_url="$CHROME_SCHEME://localhost:$port/"
  xcrun simctl openurl "$udid" "$open_url" >/dev/null 2>&1 || true
  echo "sim: no request for localhost:$port after ${arrive} s; opening $open_url in a fresh tab and waiting up to ${arrive} s (if Chrome asks for a one-time Open tap on the simulator, no script can give it)" >&2
  if ! wait_arrive; then
    echo "sim: the browser has no live tab at localhost:$port after retrying $open_url (${arrive} s). If Chrome shows a one-time Open prompt on the simulator (no script can tap it), tap Open there once, then run this again" >&2
    exit 2
  fi
fi
echo "sim: $address in Chrome on the $DEVICE simulator, $seconds s"
sleep 6
grep -q 'GET /app/main.js[^"]*" 200' "$asked" || {
  echo "sim: the browser did not ask this server for app/main.js: it ran a copy of its own, not this build (run the check again)" >&2
  exit 2
}
# a screenshot the simulator never answers (one hung for two hours on 11 December 2026, holding this Mac's one turn and every
# lane queued behind it) is given up after a minute; the run goes on without that still
shot() {
  [ -z "${SIM_NO_STILLS:-}" ] || return 0
  perl -e 'alarm shift; exec @ARGV' "${SIM_SHOT_WAIT:-60}" xcrun simctl io "$udid" screenshot --type=png "$OUT/$name-$1.png" >/dev/null 2>&1 &&
    echo "sim: still $OUT/$name-$1.png" || echo "sim: no still $1 (the simulator did not answer in ${SIM_SHOT_WAIT:-60} s)" >&2
}
step="standing at the page for $seconds s"
if [ "$seconds" -gt 15 ]; then
  sleep 9
  shot 15
  sleep $((seconds - 15))
else
  sleep "$seconds"
fi
step="taking the last still"
shot "$seconds"
step="waiting for the page's report"
if [ -n "$report" ]; then
  waited_for=0
  while [ ! -s "$report" ] && [ "$waited_for" -lt 30 ]; do
    sleep 1
    waited_for=$((waited_for + 1))
  done
  report_failed=
  if [ ! -s "$report" ]; then
    report_failed=1
    echo "sim: the page did not return its report; look at the stills and page log" >&2
  else
    echo "sim: report $report"
  fi
fi
xcrun simctl launch "$udid" com.apple.Preferences >/dev/null 2>&1 || true
sleep 3
# Terminate Chrome while this run's server is still up so its tab cannot reload into an error page when cleanup stops
# the server, then prune stale error and duplicate tabs for this port so the next run restores one live tab.
xcrun simctl terminate "$udid" "$CHROME" 2>/dev/null || true
if [ -d "$data" ]; then
  python3 "$TOOLS_DIR/ios-sim-tabs.py" prune --data "$data" --bundle "$CHROME" --port "$port" || true
fi
pruned=1
step="reading the page's log"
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
step="ending, as the page returned no report"
[ -z "${report_failed:-}" ] || exit 2
if [ -n "$is_measure" ] && awk -v l="$min_free" 'BEGIN { exit !(l > 0) }' 2>/dev/null; then
  end_free=$(_sim_free_cpu)
  if [ -n "$end_free" ] && _sim_too_busy "$end_free" "$min_free"; then
    echo "sim: inconclusive: only ${end_free}% of the host's CPU free at the end of the measurement (quiet floor ${min_free}%; not failed)"
  fi
fi
