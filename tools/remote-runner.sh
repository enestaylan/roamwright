#!/bin/sh
# Generic headless tool runner scheduling across a remote second Mac (3 concurrent look turns, or all 3 held for
# a single quiet measurement) and this local Mac (1 quiet turn). Driven entirely by RUNNER_* config variables
# passed by a world's thin wrapper script:
#   RUNNER_NAME           short label in log messages (default: runner)
#   RUNNER_ENV_PREFIX     prefix for page-driver env vars (e.g. MYWORLD -> MYWORLD_BASE, MYWORLD_OUT, MYWORLD_SHELL)
#   RUNNER_WORK_DIR       remote directory under $HOME (default: roamwright-work)
#   RUNNER_HOST           primary SSH host for the remote Mac
#   RUNNER_HOST_FALLBACK  optional secondary SSH host (e.g. Wi-Fi fallback)
#   RUNNER_TIMED          non-empty: a look that times what it sees (every measurement does): a flight never holds it (hush.cjs)
#   RUNNER_COUNTS         non-empty: a measurement needs no empty Mac: it takes a look's turn there, and holds the other runs only
#                         while it counts frames (counting.cjs); without it, or when it runs on this Mac, it has the Mac alone
#   RUNNER_LOOKS          space-separated list of visual/look tool filenames that default to KIND=look
#   RUNNER_TOOLS_DIR      world tools directory containing *.cjs scripts
#   RUNNER_REPO           checkout whose built index.html, app/, and vendor/ are served
#   RUNNER_MAIN_CHECKOUT  main repository checkout (used for shared outputs and quiet-here lock)
#   RUNNER_SLOT           isolated slot name (default: lead)
#   RUNNER_PORT           remote HTTP port for that slot (default: 8765); held there by another's server, the next free one from
#                         10,000 above it, which the tool finds in <ENV>_BASE and <ENV>_BASE2
#   RUNNER_OUT            local output directory where stills and reports land
#   RUNNER_SITE_SUBDIR    published site subdirectory name when --site is passed (default: world)
#   RUNNER_SITE_SCRIPT    relative path to static site generator (default: scripts/site.mjs)
#   RUNNER_SERVE_SCRIPT   path to the engine's server, relative to the checkout (default: scripts/serve.py)
#   RUNNER_QUIET_FILE     path to local quiet-here lock file
#   RUNNER_TURN_HERE      directory name under $TMPDIR for this Mac's one turn, taken first come first served (turn-queue.sh)
#   RUNNER_TURN_WAIT      seconds a gate's or ship's run waits for this Mac's turn (default 1800), and a lane's while the line stands: no
#                         turn taken or given back on either Mac (default 1200)
#   RUNNER_SHELL_ROOT     optional extra headless shell root directory to search on the local Mac
#   RUNNER_TABLE          the file of the world's tools that runs one by its name (run-tool.cjs; default tool.cjs): asked for a tool that is no
#                         file, as "sweep" or "sweep.cjs"
#   RUNNER_EXTRA          optional folder of extra *.cjs scripts copied alongside tools
#   RUNNER_SOURCE_TOOLS   optional tool filenames whose pages import the world's source modules, not the built page
#   RUNNER_SOURCE_DIRS    repository folders those tools need on the remote Mac (shipped only for them)
#   RUNNER_SITE_DIR       with --site: a site written already on this Mac (the folder that holds RUNNER_SITE_SUBDIR), served as it
#                         is; its compressed sidecars stay here
#   RUNNER_SITE_BUILT     with --site on the remote Mac: its folder (under $HOME) where remote-make.sh built this checkout; the
#                         site is written there from that build, not on this Mac
#   RUNNER_REPO2          a second checkout whose build is served beside the first, on RUNNER_SLOT2 (default <slot>main) and
#                         RUNNER_PORT2 (default the port plus 100), and named to the tool as <ENV>_BASE2 (remote Mac only)
#   RUNNER_FLOOR_KEEP, RUNNER_FLOOR_NEEDS, RUNNER_FLOOR_RESPECT, RUNNER_FLOOR_MOST
#                         the remote Mac's memory: what no run may use, what each kind needs ("look", "measure"; remote-make.sh's are
#                         "make", "suite", "small"), and whose share comes first (turns.sh FLOOR_TAKE). Exit code 75: no room there within
#                         RUNNER_FLOOR_WAIT, or ended there when memory ran short: nothing is wrong with the run, ask again
#   RUNNER_LOOKS_MOST     how many of the lanes' looks may run there at once while its cores and memory are free too (3; turns.sh)
#   RUNNER_PW_CARRY       1: the tool drives this Mac's Playwright (<ENV>_PW) and its Chromium builds on the remote Mac, sent once
#   RUNNER_PRIORITY       non-empty: a gate's or ship's run: on the remote Mac it takes a gate turn (RUNNER_GATE_TURNS, turns.sh),
#                         never waiting for a lane's look; here it goes ahead of normal callers (running turns still finish)
#   RUNNER_GATE_DIR       optional local gate-marker directory: while a live gate holds it (or turn-gate/ on the remote Mac), a
#                         non-priority measurement waits before it starts, and one already running on the remote Mac stops and
#                         runs again from the start once the gate ends (its output shown only for the run that finished),
#                         unless it has worked for RUNNER_MEASURE_LATE seconds (default 90) and ends within as long; one
#                         that uses no CPU for RUNNER_MEASURE_STILL seconds (default 120), or works for longer than
#                         RUNNER_MEASURE_MOST (default 900), is ended with what it has printed so far and gives the Mac back; a
#                         non-priority look keeps running and starts as usual
#   RUNNER_GATE_HOLDS     look tools that still wait while a gate runs, as a measurement does (heavy looks, e.g. a sweep), unless
#                         RUNNER_KIND=look names the run a look
#   RUNNER_BASE / RUNNER_BASE2 / RUNNER_BENCH / RUNNER_KEEP / RUNNER_THERE / RUNNER_HERE / RUNNER_HELD / RUNNER_KIND
ENGINE_TOOLS_DIR="$(cd "$(dirname "$0")" && pwd)"
. "$ENGINE_TOOLS_DIR/remote-host.sh"
NAME="${RUNNER_NAME:-runner}"
ENV_PREFIX="${RUNNER_ENV_PREFIX:-ROAMWRIGHT}"
WORK_DIR="${RUNNER_WORK_DIR:-roamwright-work}"
HOST="${RUNNER_HOST:-}"
HOST_FALLBACK="${RUNNER_HOST_FALLBACK:-}"
LOOKS="${RUNNER_LOOKS:-}"
SOURCE_TOOLS="${RUNNER_SOURCE_TOOLS:-}"
SOURCE_DIRS="${RUNNER_SOURCE_DIRS:-}"
TOOLS="${RUNNER_TOOLS_DIR:?RUNNER_TOOLS_DIR is required}"
REPO="${RUNNER_REPO:?RUNNER_REPO is required}"
MAIN_CHECKOUT="${RUNNER_MAIN_CHECKOUT:-$REPO}"
SLOT="${RUNNER_SLOT:-lead}"
remote_slot_ok "$SLOT" || {
  echo "$NAME: invalid slot '$SLOT' (use letters, digits, ., _, -)" >&2
  exit 2
}
PORT="${RUNNER_PORT:-8765}"
OUT="${RUNNER_OUT:-$MAIN_CHECKOUT/out/$SLOT}"
SITE_SUBDIR="${RUNNER_SITE_SUBDIR:-world}"
SITE_SCRIPT="${RUNNER_SITE_SCRIPT:-scripts/site.mjs}"
SERVE_SCRIPT="${RUNNER_SERVE_SCRIPT:-scripts/serve.py}"
QUIET_FILE="${RUNNER_QUIET_FILE:-$MAIN_CHECKOUT/.quiet-here}"
TURN_HERE_NAME="${RUNNER_TURN_HERE:-roamwright-turn-here}"
HERE_LOAD="${RUNNER_HERE_LOAD:-3}"
WORK="$WORK_DIR/$SLOT"

TURN_PRIORITY="${TURN_PRIORITY:-${RUNNER_PRIORITY:-}}"
TURN_GATE_DIR="${TURN_GATE_DIR:-${RUNNER_GATE_DIR:-}}"
TURN_LABEL="${TURN_LABEL:-$NAME}"
export TURN_PRIORITY TURN_GATE_DIR TURN_LABEL

SITED=
[ "${1:-}" = "--site" ] && {
  SITED=1
  shift
}
KIND="${RUNNER_KIND:-measure}"
[ -z "${RUNNER_KIND:-}" ] && case " $LOOKS " in *" ${1##*/} "*) KIND=look ;; esac
[ "$KIND" != measure ] || RUNNER_TIMED=1
# a look builds its page with few of the Mac's cores, so that the runs beside it go on; whatever times what it sees has them all (few-cores.cjs).
# ROAMWRIGHT_CORES from the caller says otherwise for a look: a number, or all
CORES=${ROAMWRIGHT_CORES:-few}
[ -z "${RUNNER_TIMED:-}" ] || CORES=all
# HOLDS: a measurement that has the remote Mac alone from its start to its end; COUNTS: one that holds the others while it counts
HOLDS= COUNTS=
[ "$KIND" != measure ] || [ -n "${RUNNER_HELD:-}" ] || if [ -n "${RUNNER_COUNTS:-}" ]; then COUNTS=1; else HOLDS=1; fi
RUNNER_FLOOR_KIND=$KIND
. "$ENGINE_TOOLS_DIR/turns.sh"
. "$ENGINE_TOOLS_DIR/turn-queue.sh"
TAKE=$TAKE_TURN GIVE=$RELEASE_TURN HAS="\$TURN"
[ -z "$HOLDS" ] || { TAKE=$HOLD_TURNS && GIVE=$RELEASE_HOLD && HAS=held; }
# (a look's turn comes while a gate runs too, which would stop the measurement at once: it is given back then, until the gate ends)
[ -z "$COUNTS" ] || TAKE="while :; do $WAIT_GATE; $TAKE_TURN; $GATE_LIVE || break; $RELEASE_TURN; done"
TAKE="$TAKE; $FLOOR_TAKE"
# GATED: a non-priority run that waits while a gate runs (a measurement, or a heavy look RUNNER_GATE_HOLDS names); PREEMPT: a
# measurement holding the remote Mac itself, which a gate that begins mid-run stops and runs again after.
GATED= PREEMPT= LATE=${RUNNER_MEASURE_LATE:-90} STILL=${RUNNER_MEASURE_STILL:-120} MOST=${RUNNER_MEASURE_MOST:-900}
if [ -z "$TURN_PRIORITY" ] && [ "${1:-}" != "--stop" ]; then
  if [ "$KIND" = measure ]; then
    GATED=1
    [ -n "${RUNNER_HELD:-}" ] || PREEMPT=1
  elif [ -z "${RUNNER_KIND:-}" ]; then
    case " ${RUNNER_GATE_HOLDS:-} " in *" ${1##*/} "*) GATED=1 ;; esac
  fi
fi
# A gated run waits before touching either Mac while a live gate is running here.
[ -z "$GATED" ] || [ -z "$TURN_GATE_DIR" ] || gate_wait "$TURN_GATE_DIR" "$NAME"

# engine_of <checkout>: the engine it runs: its embedded worktree, its installed package, else the main checkout's package (a
# checkout that builds on another Mac may have no node_modules of its own)
engine_of() {
  for engine in "$1/roamwright" "$1/node_modules/roamwright" "$MAIN_CHECKOUT/node_modules/roamwright"; do
    [ ! -d "$engine/tools" ] || return 0
  done
  echo "$NAME: no engine tools in $1/node_modules/roamwright/tools: run make deps there" >&2
  return 1
}
# serve_of <checkout>: its server script, else the same script in the engine it runs
serve_of() {
  if [ -f "$1/$SERVE_SCRIPT" ]; then echo "$1/$SERVE_SCRIPT"; else engine_of "$1" && echo "$engine/scripts/${SERVE_SCRIPT##*/}"; fi
}

# Copies Roamwright's tools/*.cjs, and the script one of them runs, beside the world's tools so `require('roamwright/tools/...')` works everywhere.
carry_engine_tools() {
  engine_of "$REPO" || return 1
  mkdir -p "$1/node_modules/roamwright/tools" "$1/node_modules/roamwright/scripts" "$1/node_modules/roamwright/rendering/loading" &&
    cp "$engine/package.json" "$1/node_modules/roamwright/" &&
    cp -R "$engine/runtime" "$1/node_modules/roamwright/" &&
    cp "$engine"/tools/*.cjs "$1/node_modules/roamwright/tools/" &&
    { [ ! -f "$engine/tools/gpu-clock.py" ] || cp "$engine/tools/gpu-clock.py" "$1/node_modules/roamwright/tools/"; } &&
    { [ ! -f "$engine/scripts/serve.py" ] || cp "$engine/scripts/serve.py" "$1/node_modules/roamwright/scripts/"; } &&
    { [ ! -f "$engine/rendering/loading/shader-renewal.js" ] || cp "$engine/rendering/loading/shader-renewal.js" "$1/node_modules/roamwright/rendering/loading/"; }
}

# is_file_tool <name>: a script of the world's or of the caller's; any other name is one of the table's, which TABLE runs
TABLE="${RUNNER_TABLE:-tool.cjs}"
is_file_tool() {
  case "$1" in "" | -* | */*) return 0 ;; esac
  [ -f "$TOOLS/$1" ] || { [ -n "${RUNNER_EXTRA:-}" ] && [ -f "$RUNNER_EXTRA/$1" ]; } || [ ! -f "$TOOLS/$TABLE" ]
}

# A test serves its own files over loopback, even when started from a server with aliases and a certificate.
# Port zero lets the server keep the socket from the moment it is chosen, including when two builds start together.
serve_here() {
  unset SERVE_HOST SERVE_CERTIFICATE SERVE_ALIAS SERVE_ENTRY SERVE_STAMP SERVE_ROUTE_PARAM SERVE_INIT SERVE_REPORT
  cd "$1" && exec python3 "$2" 0
}

# serve.py announces its port only after it is listening. Keep its startup error if it exits before then.
await_server() {
  for _ in $(seq 1 150); do
    if ! kill -0 "$1" 2>/dev/null; then
      echo "$NAME: the page's server did not answer because it exited before it was ready" >&2
      tail -n 10 "$2" >&2
      return 2
    fi
    if [ -s "$2" ]; then
      server_port=$(sed -n 's/^Serving Roamwright on port \([0-9][0-9]*\)$/\1/p' "$2")
      [ -n "$server_port" ] && curl -s -o /dev/null --noproxy '*' -m 2 "http://localhost:$server_port/" && return 0
    fi
    sleep 0.2
  done
  echo "$NAME: the page's server did not answer within 30 s" >&2
  tail -n 10 "$2" >&2
  return 2
}

# Runs the tool locally on this Mac against a temporary HTTP server on an ephemeral port.
run_here() {
  eval "ENV_SHELL=\"\${${ENV_PREFIX}_SHELL:-}\""
  SHELL_HERE=""
  for cand in "$ENV_SHELL" ${RUNNER_SHELL_ROOT:+"$RUNNER_SHELL_ROOT"/*/chrome-headless-shell-mac-arm64/chrome-headless-shell} "$HOME"/.cache/puppeteer/chrome-headless-shell/*/chrome-headless-shell-mac-arm64/chrome-headless-shell; do
    if [ -n "$cand" ] && [ -x "$cand" ]; then
      SHELL_HERE="$cand"
      break
    fi
  done
  [ -x "$SHELL_HERE" ] || {
    echo "$NAME: no headless shell on this Mac (install via 'npx @puppeteer/browsers install chrome-headless-shell@stable' or set ${ENV_PREFIX}_SHELL)" >&2
    return 2
  }
  TURN_HERE=$(_turn_path "$TURN_HERE_NAME")
  # first come, first served (turn-queue.sh): a run waits its place behind the runs that asked before it
  ahead=$(turn_ahead "$TURN_HERE")
  [ "$ahead" = 0 ] && ! turn_held "$TURN_HERE" || echo "$NAME: waiting for this Mac's turn ($ahead ahead in the queue)"
  queued_from=$(date +%s)
  turn_wait=${RUNNER_TURN_WAIT:-$([ -n "$TURN_PRIORITY" ] && echo 1800 || echo 1200)}
  turn_take "$TURN_HERE" "$turn_wait"
  case $? in
    0) ;;
    3)
      ELSEWHERE=1
      echo "$NAME: the second Mac came free first, after $(($(date +%s) - queued_from)) s"
      return 0
      ;;
    *)
      echo "$NAME: this Mac's one turn did not come free in $turn_wait s$([ -n "$TURN_PRIORITY" ] || echo ": the line stood, with $(cat "$TURN_HERE/for" 2>/dev/null || echo nobody) at work (pid $(cat "$TURN_HERE/pid" 2>/dev/null || echo none))")"
      return 2
      ;;
  esac
  TURN_ELSEWHERE=
  echo "$NAME: queued $(($(date +%s) - queued_from)) s for this Mac's turn"
  TMP_HERE=
  SERVER_HERE=
  SERVER2_HERE=
  trap '[ -z "${TURN_RUN_PID:-}" ] || _turn_stop_tree "$TURN_RUN_PID"; kill "$SERVER_HERE" "$SERVER2_HERE" 2>/dev/null; rm -rf "$TMP_HERE"; turn_give "$TURN_HERE"' EXIT INT TERM
  # The simulator's quiet file and this directory are two names for the same turn. Wait for both before any GPU work; a live
  # Chromium process left backgrounded by a finished run is not itself work and must not hold the page out for ever.
  n=0
  while quiet_held "$QUIET_FILE"; do
    n=$((n + 1))
    [ $n -gt 300 ] && {
      echo "$NAME: this Mac's quiet file did not clear in ten minutes"
      return 2
    }
    sleep "${TURN_POLL:-2}"
  done
  if [ -n "${MEASURE_HERE:-}" ]; then
    booted=$(xcrun simctl list devices booted) || return 2
    if echo "$booted" | grep -q Booted; then
      xcrun simctl shutdown all || return 2
      echo "$NAME: the idle iOS Simulator shut down for the measurement"
    fi
    cpu_quiet_here || {
      echo "$NAME: the M1 is busy; run this measurement when it is quiet" >&2
      return 2
    }
  fi
  TMP_HERE="$(mktemp -d "${TMPDIR:-/tmp}/${NAME}-here.XXXXXX")"
  SERVED="$REPO"
  if [ -n "$SITED" ]; then
    SERVED="${RUNNER_SITE_DIR:-$TMP_HERE/site}"
    [ -n "${RUNNER_SITE_DIR:-}" ] || node "$REPO/$SITE_SCRIPT" "$REPO/index.html" "$SERVED/$SITE_SUBDIR" >/dev/null 2>&1 || return 2
  fi
  script_here=$(serve_of "$REPO") || return 2
  serve_here "$SERVED" "$script_here" >"$TMP_HERE/server" 2>&1 &
  SERVER_HERE=$!
  BASE2_HERE="${RUNNER_BASE2:-}"
  if [ -n "${RUNNER_REPO2:-}" ]; then
    script_here2=$(serve_of "$RUNNER_REPO2") || return 2
    serve_here "$RUNNER_REPO2" "$script_here2" >"$TMP_HERE/server2" 2>&1 &
    SERVER2_HERE=$!
  fi
  await_server "$SERVER_HERE" "$TMP_HERE/server" || return 2
  BASE_HERE="http://localhost:$server_port/"
  case "${RUNNER_BASE:-}" in http://localhost:"$PORT"/*) BASE_HERE="http://localhost:$server_port/${RUNNER_BASE#http://localhost:$PORT/}" ;; ?*) BASE_HERE="$RUNNER_BASE" ;; esac
  if [ -n "$SERVER2_HERE" ]; then
    await_server "$SERVER2_HERE" "$TMP_HERE/server2" || return 2
    BASE2_HERE="http://localhost:$server_port/"
  fi
  mkdir -p "$OUT" "$TMP_HERE/tools" && cp "$TOOLS"/*.cjs "$TMP_HERE/tools/"
  carry_engine_tools "$TMP_HERE/tools" || return 2
  [ -n "${RUNNER_EXTRA:-}" ] && cp "$RUNNER_EXTRA"/*.cjs "$TMP_HERE/tools/"
  echo "$NAME: on this Mac (the M1 Max), $1"
  shift
  is_file_tool "${1:-}" || set -- "$TABLE" "$@"
  # A run that is not a gate's gives this Mac to a gate or a priority run the moment one asks and runs again after it
  # (turn-queue.sh turn_run_yielding); its output follows when the run that finished ends.
  turn_run_yielding "$TURN_HERE" "$turn_wait" "" "" sh -c 'cd "$1" && shift && exec env "$@"' run-here "$TMP_HERE/tools" \
    "${ENV_PREFIX}_SHELL=$SHELL_HERE" \
    "${ENV_PREFIX}_OUT=$OUT" \
    "${ENV_PREFIX}_BASE=$BASE_HERE" \
    "${ENV_PREFIX}_BASE2=$BASE2_HERE" \
    "${ENV_PREFIX}_BENCH=" \
    "ROAMWRIGHT_CORES=$CORES" \
    node "$@"
}

# Checks the processor only. Browser processes are coordinated by the turn and quiet file, not by their names: a simulator
# left backgrounded after its run is idle and must not refuse a measurement.
cpu_quiet_here() {
  if [ -n "${RUNNER_HERE:-}" ]; then
    LC_ALL=C top -l 3 -s 1 -n 0 | awk '
      /^CPU usage:/ {
        if (++reports == 1) next
        if ($(NF-1) !~ /^[0-9]+([.][0-9]+)?%$/ || $NF != "idle") next
        idle = $(NF-1) + 0
        if (++samples == 1 || idle < lowest) lowest = idle
      }
      END {
        if (samples != 2) exit 1
        printf "'"$NAME"': sampled CPU idle %.1f%% minimum (60%% required)\n", lowest > "/dev/stderr"
        exit (lowest < 60)
      }'
    return $?
  fi
  awk -v most="$HERE_LOAD" '{ exit !($2 < most) }' <<EOF2
$(sysctl -n vm.loadavg)
EOF2
}

# Whether the second Mac has room for a look now: a look that waits for this one asks, so it never waits past a free Mac. The
# first six of the line ask at every call, the others at every tenth.
second_mac_free() {
  [ $((_turn_looks % 50)) = 0 ] || ls "$_turn_dir.queue" | LC_ALL=C sort | head -6 | grep -qxF "${_turn_mine##*/}" || return 1
  there=$(remote_ask "$HOST" "$ASK_ROOM; $TURNS_SEEN" 2>/dev/null)
  TURN_ELSEWHERE_SEEN=$(printf '%s\n' "$there" | sed 1d)
  case "$(printf '%s\n' "$there" | head -1 | tr -d ' ')" in [0-2]) return 0 ;; esac
  return 1
}

# Used when choosing between Macs: do not wait for this one here, just decline it if another run already owns its turn.
quiet_here() {
  ! quiet_held "$QUIET_FILE" && ! turn_held "$TURN_HERE_NAME" && [ "$(turn_ahead "$TURN_HERE_NAME")" = 0 ] || return 1
  cpu_quiet_here
}

run_measurement_here() {
  MEASURE_HERE=1 run_here "a measurement on the quiet M1" "$@"
}

# A measurement asked for here waits for this Mac to be quiet; when it is busy and the second Mac's three turns are all free,
# it is measured there instead of refused, if it carries what it compares (no RUNNER_BASE2 served on this Mac alone): the
# lane and main of one run stay on one Mac, and the run says where it went.
if [ "$KIND" = measure ] && [ -n "${RUNNER_HERE:-}" ] && [ -z "${RUNNER_THERE:-}" ] && [ "${1:-}" != "--stop" ] && [ -n "$HOST" ] &&
  { [ -z "${RUNNER_BASE2:-}" ] || [ -n "${RUNNER_REPO2:-}" ]; } && ! cpu_quiet_here 2>/dev/null; then
  host_free=$(remote_host "$HOST" "$HOST_FALLBACK") &&
    taken=$(remote_ask "$host_free" "$SWEEP; $COUNT" 2>/dev/null) && [ "$(echo $taken)" = 0 ] && {
    echo "$NAME: this Mac is busy and the second Mac's turns are free: measuring there instead"
    RUNNER_HERE= RUNNER_THERE=1
  }
fi
if [ "$KIND" = measure ] && [ -n "${RUNNER_HERE:-}" ] && [ -z "${RUNNER_THERE:-}" ] && [ "${1:-}" != "--stop" ]; then
  run_measurement_here "$@"
  exit $?
fi

[ -z "$HOST" ] || HOST=$(remote_host "$HOST" "$HOST_FALLBACK")
if [ "${1:-}" = "--stop" ]; then
  rsync -az -c "$ENGINE_TOOLS_DIR/servers.sh" "$HOST:$WORK_DIR/servers.sh" && ssh "$HOST" "sh ~/$WORK_DIR/servers.sh stop $SLOT"
  exit $?
fi
if [ "$KIND" = measure ] && [ -z "${RUNNER_THERE:-}" ]; then
  taken=$(remote_ask "$HOST" "$SWEEP; $COUNT" 2>/dev/null) || taken=none
  case "$(echo $taken)" in
    0) ;;
    *) quiet_here && {
      run_measurement_here "$@"
      exit $?
    } ;;
  esac
fi
if [ "$KIND" = look ] && [ -z "${RUNNER_THERE:-}" ] && { [ -n "${RUNNER_HERE:-}" ] || ! quiet_held "$QUIET_FILE"; }; then
  if [ -n "${RUNNER_HERE:-}" ]; then
    taken=asked
  else
    taken=$(remote_ask "$HOST" "${ASK_ROOM:-$SWEEP; $COUNT}" 2>/dev/null) || taken=none
  fi
  case "$(echo $taken)" in
    asked)
      run_here "as asked (RUNNER_HERE)" "$@"
      exit $?
      ;;
    none)
      run_here "the second Mac not being reached" "$@"
      exit $?
      ;;
    [3-9])
      ELSEWHERE=
      TURN_ELSEWHERE=second_mac_free
      full="the second Mac's three turns being taken, or held for a measurement"
      [ "$(echo $taken)" != 4 ] || full="the second Mac having no memory to spare"
      run_here "$full" "$@"
      rc=$?
      [ -n "$ELSEWHERE" ] || exit "$rc"
      ;;
  esac
fi

# A second build served beside the first (RUNNER_REPO2 on RUNNER_SLOT2 and RUNNER_PORT2), named to the tool as <ENV>_BASE2:
# a comparison of two builds on the second Mac, both served from its work folder.
REPO2="${RUNNER_REPO2:-}"
SLOT2= PORT2= BASE2="${RUNNER_BASE2:-}"
if [ -n "$REPO2" ]; then
  SLOT2="${RUNNER_SLOT2:-${SLOT}main}" PORT2="${RUNNER_PORT2:-$((PORT + 100))}"
  remote_slot_ok "$SLOT2" && [ "$SLOT2" != "$SLOT" ] && [ "$PORT2" != "$PORT" ] || {
    echo "$NAME: the second build needs a slot and port of its own (RUNNER_SLOT2, RUNNER_PORT2)" >&2
    exit 2
  }
  BASE2="http://localhost:$PORT2/"
fi
# step_failed <what>: a step before the tool starts that failed says which, so a check's log is never empty on a failure
STAGE_TOKEN=
release_stage() {
  [ -n "${STAGE_TOKEN:-}" ] || return 0
  _st=$STAGE_TOKEN
  STAGE_TOKEN=
  remote_ask "$HOST" "sh ~/$WORK_DIR/servers.sh unstage $SLOT $_st${SLOT2:+; sh ~/$WORK_DIR/servers.sh unstage $SLOT2 $_st}" >/dev/null 2>&1 || true
}
step_failed() {
  release_stage
  echo "$NAME: $1 failed (host $HOST, slot $SLOT): nothing ran" >&2
  exit 1
}
# Validate rsync sources locally before touching the remote slot, so an empty or unbuilt tree fails immediately with a clear reason.
[ -f "$REPO/index.html" ] || step_failed "finding the built page ($REPO/index.html missing)"
[ -z "$REPO2" ] || [ -f "$REPO2/index.html" ] || step_failed "finding the second built page ($REPO2/index.html missing)"
[ -d "$TOOLS" ] && [ -n "$(find "$TOOLS" -maxdepth 1 -name '*.cjs' -print -quit 2>/dev/null)" ] || step_failed "finding the world's tools ($TOOLS has no *.cjs files)"
# Install servers.sh and register a staging lease on each slot BEFORE creating/syncing files so no concurrent cleanup can wipe the slot mid-staging.
ssh "$HOST" "mkdir -p ~/$WORK_DIR/tmp" && rsync -az -c "$ENGINE_TOOLS_DIR/servers.sh" "$HOST:$WORK_DIR/servers.sh" || step_failed "sending servers.sh"
STAGE_TOKEN="s-$$-$(perl -MTime::HiRes=time -e 'printf "%d", int(time * 1000)')"
ssh "$HOST" "sh ~/$WORK_DIR/servers.sh stage $SLOT $STAGE_TOKEN${SLOT2:+ && sh ~/$WORK_DIR/servers.sh stage $SLOT2 $STAGE_TOKEN}" || step_failed "staging slot $SLOT"
trap 'release_stage; exit 143' HUP INT TERM
# send_build <checkout> <its slot folder there>: the built page, its libraries and the server that serves them
send_build() {
  serve_script=$(serve_of "$1") || return 1
  ssh "$HOST" "mkdir -p ~/$WORK_DIR/tmp ~/$2/serve ~/$2/tools ~/$2/out" &&
    rsync -az "$1/index.html" "$serve_script" "$HOST:$2/serve/" && rsync -az --delete "$1/vendor/" "$HOST:$2/serve/vendor/" || return 1
  if [ -d "$1/app" ]; then rsync -az --delete "$1/app/" "$HOST:$2/serve/app/"; else ssh "$HOST" "rm -rf ~/$2/serve/app"; fi
}
send_build "$REPO" "$WORK" || step_failed "sending the built page, its libraries and server ($REPO)"
[ -z "$REPO2" ] || send_build "$REPO2" "$WORK_DIR/$SLOT2" || step_failed "sending the second build ($REPO2)"
if [ -n "$SITED" ] && [ -n "${RUNNER_SITE_BUILT:-}" ]; then
  # The site is written there, from the copy of the checkout remote-make.sh built in RUNNER_SITE_BUILT, never here: that copy
  # must hold the page served, or the site would be another build's.
  there=$(ssh "$HOST" "cksum <~/$RUNNER_SITE_BUILT/index.html" 2>/dev/null)
  [ -n "$there" ] && [ "$there" = "$(cksum <"$REPO/index.html")" ] || {
    release_stage
    echo "$NAME: ~/$RUNNER_SITE_BUILT on $HOST did not build this page: build it there first (remote-make.sh)" >&2
    exit 1
  }
  # The old one is moved aside first: a run that is just ending may still write in it, and a folder that is written in cannot be removed.
  ssh "$HOST" "cd ~/$RUNNER_SITE_BUILT && old=\$HOME/$WORK_DIR/tmp/old-site-\$\$ &&
    { [ ! -e ~/$WORK/serve/$SITE_SUBDIR ] || mv ~/$WORK/serve/$SITE_SUBDIR \"\$old\"; } && { rm -rf \"\$old\" 2>/dev/null || :; } &&
    PATH=\$HOME/${RUNNER_SITE_BUILT%/*}/bin:/opt/homebrew/bin:\$PATH node $SITE_SCRIPT index.html ~/$WORK/serve/$SITE_SUBDIR >/dev/null" || {
    release_stage
    echo "$NAME: the site could not be written there ($SITE_SCRIPT in ~/$RUNNER_SITE_BUILT)" >&2
    exit 1
  }
elif [ -n "$SITED" ] && [ -n "${RUNNER_SITE_DIR:-}" ]; then
  # sent whole and unpacked: a link between two Macs is faster than a busy one compresses
  rsync -a --delete --exclude='*.br' --exclude='*.gz' "$RUNNER_SITE_DIR/$SITE_SUBDIR/" "$HOST:$WORK/serve/$SITE_SUBDIR/" || step_failed "sending the site"
elif [ -n "$SITED" ]; then
  SITE="$(mktemp -d "${TMPDIR:-/tmp}/${NAME}-site.XXXXXX")"
  node "$REPO/$SITE_SCRIPT" "$REPO/index.html" "$SITE/$SITE_SUBDIR" >"$SITE.log" 2>&1 || {
    tail -5 "$SITE.log" >&2
    rm -rf "$SITE" "$SITE.log"
    step_failed "writing the site here ($SITE_SCRIPT, its last lines above)"
  }
  rm -f "$SITE.log"
  rsync -az --delete "$SITE/$SITE_SUBDIR/" "$HOST:$WORK/serve/$SITE_SUBDIR/" || step_failed "sending the site"
  rm -rf "$SITE"
fi
# A lab page that imports the world's source modules (not the built page) needs those folders served beside it; every other
# tool ships only the built page, as before.
case " $SOURCE_TOOLS " in
  *" ${1##*/} "*)
    for dir in $SOURCE_DIRS; do
      ssh "$HOST" "mkdir -p ~/$WORK/serve/$dir" && rsync -az --delete "$REPO/$dir/" "$HOST:$WORK/serve/$dir/" || step_failed "sending the source folder $dir"
    done
    ;;
esac
rsync -az --delete --include='*.cjs' --exclude='*' "$TOOLS/" "$HOST:$WORK/tools/" || step_failed "sending the world's tools"
ENGINE_TOOLS="$(mktemp -d "${TMPDIR:-/tmp}/${NAME}-engine-tools.XXXXXX")"
carry_engine_tools "$ENGINE_TOOLS" && { [ -z "$COUNTS" ] || cp "$ENGINE_TOOLS_DIR/counting.cjs" "$ENGINE_TOOLS_DIR/hush.cjs" "$ENGINE_TOOLS/node_modules/roamwright/tools/"; } && rsync -az --delete "$ENGINE_TOOLS/node_modules/" "$HOST:$WORK/tools/node_modules/"
carried=$?
rm -rf "$ENGINE_TOOLS"
[ "$carried" = 0 ] || step_failed "carrying the engine's tools"
[ -n "${RUNNER_EXTRA:-}" ] && { rsync -az --include='*.cjs' --exclude='*' "$RUNNER_EXTRA/" "$HOST:$WORK/tools/" || step_failed "sending RUNNER_EXTRA's tools"; }
# The Playwright the tools drive there: the work folder's own, or with RUNNER_PW_CARRY=1 this Mac's (<ENV>_PW, the package or its
# playwright-core) and its Chromium builds, sent once, for a tool that needs the same browser on both Macs (Chrome for Testing).
PW_THERE="\$HOME/$WORK_DIR/pw/playwright-core"
SHELL_THERE="\$HOME/$WORK_DIR/pw/chrome-headless-shell-mac-arm64/chrome-headless-shell"
if [ -n "${RUNNER_PW_CARRY:-}" ]; then
  eval "PW_HERE=\"\${${ENV_PREFIX}_PW:-}\""
  [ -f "$PW_HERE/../playwright-core/browsers.json" ] && PW_HERE=$(cd "$PW_HERE/../playwright-core" && pwd)
  [ -f "$PW_HERE/browsers.json" ] || {
    release_stage
    echo "$NAME: RUNNER_PW_CARRY needs ${ENV_PREFIX}_PW naming this Mac's Playwright" >&2
    exit 2
  }
  pw_version=$(sed -nE 's/^  "version": "([^"]+)".*/\1/p' "$PW_HERE/package.json")
  browsers=$(browser_folders <"$PW_HERE/browsers.json")
  carry_whole "$PW_HERE" "$HOST" "$WORK_DIR/pw/core-$pw_version" &&
    carry_browsers "$HOST" "$WORK_DIR/pw/browsers" $browsers || step_failed "carrying Playwright and its browsers"
  PW_THERE="\$HOME/$WORK_DIR/pw/core-$pw_version"
  shell_folder=$(printf '%s\n' $browsers | grep '^chromium_headless_shell-' | head -1)
  SHELL_THERE="\$HOME/$WORK_DIR/pw/browsers/$shell_folder/chrome-headless-shell-mac-arm64/chrome-headless-shell"
fi
is_file_tool "${1:-}" || set -- "$TABLE" "$@"
TOOL_FILE=$(printf '%s' "${1:-}" | sed "s/'/'\\\\''/g")
ARGS=""
for a in "$@"; do ARGS="$ARGS '$(printf '%s' "$a" | sed "s/'/'\\\\''/g")'"; done
# NAMED: the tool is given a build's address in its words, so that port alone will do
NAMED=
case "$ARGS" in *"localhost:$PORT/"* | *"localhost:${PORT2:-$PORT}/"*) NAMED=1 ;; esac
# the slots' servers are let go together when the run ends (servers.sh done)
LET_GO="sh ~/$WORK_DIR/servers.sh done $SLOT \$\$; sh ~/$WORK_DIR/servers.sh unstage $SLOT $STAGE_TOKEN;${SLOT2:+ sh ~/$WORK_DIR/servers.sh done $SLOT2 \$\$; sh ~/$WORK_DIR/servers.sh unstage $SLOT2 $STAGE_TOKEN;}"
ssh "$HOST" "
  echo \"$NAME: on \$(hostname -s) ($HOST), slot $SLOT${SLOT2:+ beside $SLOT2}, load \$(sysctl -n vm.loadavg)\"
  # Register live ownership before releasing the staging lease so no cleanup window exists between staging and running.
  sh ~/$WORK_DIR/servers.sh use $SLOT \$\$ && sh ~/$WORK_DIR/servers.sh unstage $SLOT $STAGE_TOKEN
  ${SLOT2:+sh ~/$WORK_DIR/servers.sh use $SLOT2 \$\$ && sh ~/$WORK_DIR/servers.sh unstage $SLOT2 $STAGE_TOKEN}
  [ -n \"${RUNNER_KEEP:-}\" ] && mkdir -p ~/$WORK && touch ~/$WORK/keep
  _rw_done=0
  _rw_clean() { [ \"\$_rw_done\" = 1 ] && return 0; _rw_done=1; trap \"\" HUP INT TERM; $STOP_WATCH; cd ~/$WORK_DIR 2>/dev/null || cd; $LET_GO $GIVE; rm -rf ~/$WORK_DIR/tmp/run-\$\$; }
  trap '_rw_clean; $FLOOR_ENDED' EXIT
  trap '_rw_clean; exit 129' HUP
  trap '_rw_clean; exit 130' INT
  trap '_rw_clean; exit 143' TERM
  $WATCH_PARENT
  # How long the run queued there (a gate, a measurement, the turns), printed once it holds its turn, for a caller's timing.
  _rw_queued=\$(date +%s)
  # A gated run waits before starting the HTTP server when a gate is already active on this host.
  ${GATED:+$WAIT_GATE}
  # serve <slot> <port>: the slot's server, started in a subshell so this shell never sits inside a slot subfolder. A port held by
  # another's server is left to it. _rw_base and _rw_base2 are the builds' addresses, by the ports they are served at.
  _rw_base='${RUNNER_BASE:-http://localhost:$PORT/}'
  _rw_base2='$BASE2'
  serve() {
    _rw_port=\$2
    while held=\$(lsof -tiTCP:\$_rw_port -sTCP:LISTEN 2>/dev/null | head -1) && [ -n \"\$held\" ]; do
      serves=\$(lsof -a -p \$held -d cwd -Fn 2>/dev/null | grep '^n' | cut -c2-)
      [ \"\$serves\" != \"\$HOME/$WORK_DIR/\$1/serve\" ] || break
      [ -z '$NAMED' ] || { echo \"$NAME: port \$2 is held by a server of \$serves, not slot \$1's, and the tool was given that port by name: take a free one\"; return 1; }
      echo \"$NAME: port \$_rw_port is taken (\$serves): slot \$1 goes to the next free one\"
      if [ \$_rw_port = \$2 ]; then _rw_port=\$((\$2 + 10000)); else _rw_port=\$((_rw_port + 1)); fi
      [ \$_rw_port -lt 49152 ] || { echo \"$NAME: no free port for slot \$1\"; return 1; }
    done
    [ -n \"\$held\" ] || (cd ~/$WORK_DIR/\$1/serve && (perl -MPOSIX=setsid -e 'setsid(); exec @ARGV' -- python3 serve.py \$_rw_port </dev/null >/dev/null 2>&1 &) && sleep 1) || return 1
    _rw_base=\$(printf '%s' \"\$_rw_base\" | sed \"s#localhost:\$2/#localhost:\$_rw_port/#\")
    _rw_base2=\$(printf '%s' \"\$_rw_base2\" | sed \"s#localhost:\$2/#localhost:\$_rw_port/#\")
  }
  sh ~/$WORK_DIR/servers.sh sweep
  serve $SLOT $PORT || exit 1
  ${SLOT2:+serve $SLOT2 $PORT2 || exit 1}
  $SWEEP
  $TAKE
  echo \"$NAME: queued \$((\$(date +%s) - _rw_queued)) s for turn \${TURN:-held} there\"
  if [ ! -d ~/$WORK/serve ] || [ ! -d ~/$WORK/tools ] || { [ -n '$TOOL_FILE' ] && [ ! -f ~/$WORK/tools/'$TOOL_FILE' ]; }; then
    echo \"$NAME: slot folder ~/$WORK/tools or serve missing before tool start (host $HOST, slot $SLOT)\" >&2
    exit 1
  fi
  mkdir -p ~/$WORK_DIR/tmp/run-\$\$
  printf '%s\n' \"$HAS\" >~/$WORK_DIR/tmp/run-\$\$/turn
  cd ~/$WORK/tools || { echo \"$NAME: slot folder ~/$WORK/tools missing (host $HOST, slot $SLOT)\" >&2; exit 1; }
  rm -rf ../out && mkdir -p ../out || exit 1
  $(no_git_there "$WORK_DIR/build.noindex/bin")
  _rw_tool() {
  TMPDIR=\$HOME/$WORK_DIR/tmp/run-\$\$ PATH=\$HOME/$WORK_DIR/build.noindex/bin:/opt/homebrew/bin:\$PATH PLAYWRIGHT_BROWSERS_PATH=\$HOME/$WORK_DIR/pw/browsers \
    env \
    \"${ENV_PREFIX}_PW=$PW_THERE\" \
    \"${ENV_PREFIX}_SHELL=$SHELL_THERE\" \
    \"${ENV_PREFIX}_OUT=\$HOME/$WORK/out\" \
    \"${ENV_PREFIX}_BASE=\$_rw_base\" \
    \"${ENV_PREFIX}_BASE2=\$_rw_base2\" \
    \"${ENV_PREFIX}_BENCH=${RUNNER_BENCH:-}\" \
    \"ROAMWRIGHT_CORES=$CORES\" \
    \"ROAMWRIGHT_HUSH=${TURN_PRIORITY:+\$HOME/$WORK_DIR}\" \
    \"ROAMWRIGHT_TURN_WORK=$([ -z "$TURN_PRIORITY" ] && [ "$KIND" = look ] && printf '%s' "\$HOME/$WORK_DIR")\" \
    \"ROAMWRIGHT_TURN_PID=\$\$\" \
    \"ROAMWRIGHT_TURN_FILE=\$HOME/$WORK_DIR/tmp/run-\$\$/turn\" \
    \"ROAMWRIGHT_TURN_NAME=$NAME\" \
    \"ROAMWRIGHT_TURN_POLL=${RUNNER_TURN_POLL:-2}\" \
    \"ROAMWRIGHT_TURN_LANE=$_turns_lane\" \
    \"ROAMWRIGHT_TURN_GATES=$_turns_gate_turns\" \
    \"ROAMWRIGHT_TURN_LONG=${RUNNER_TURN_LONG:-300}\" \
    \"ROAMWRIGHT_COUNTS=${COUNTS:+\$HOME/$WORK_DIR}\" \
    node ${COUNTS:+--require ./node_modules/roamwright/tools/counting.cjs} $ARGS
  }
  if [ -z '$PREEMPT' ]; then
    _rw_tool
    exit \$?
  fi
  # A measurement stops when a gate begins (its tool's whole tree ended), gives back the Mac, waits for the gate and runs again
  # from the start: its output is kept aside and shown only for the run that finished. One that has worked for RUNNER_MEASURE_LATE
  # seconds by then may end first, in as long again at most, and only until the gate has a run that times what it sees.
  echo \"$NAME: the measurement's output follows when it ends (a gate that begins in its first $LATE s stops it; it runs again after)\" >&2
  _rw_stop() {
    _rs=\$(ps -Ao pid=,ppid= | awk -v r=\"\$1\" '{ par[\$1] = \$2; a[++n] = \$1 } END { print r; for (i = 1; i <= n; i++) { x = a[i]; if (x == r) continue; c = x; while (c > 1) { if (c == r) { print x; break } c = par[c] } } }')
    printf '%s\n' \"\$_rs\" | xargs kill -TERM 2>/dev/null # zsh, a Mac's own shell, splits no variable into words
    i=0; while [ \$i -lt 20 ] && kill -0 \"\$1\" 2>/dev/null; do sleep 0.1; i=\$((i + 1)); done
    printf '%s\n' \"\$_rs\" | xargs kill -KILL 2>/dev/null
    return 0
  }
  # the CPU seconds of the tool and all it started: another number at each look, unless they stand still
  _rw_used() { ps -Ao pid=,ppid=,time= | awk -v r=\"\$_rw_node\" '{ par[\$1] = \$2; n = split(\$3, t, /[:-]/); for (s = i = 0; i++ < n; ) s = s * 60 + t[i]; used[\$1] = s } END { for (p in par) { for (c = p; c > 1 && c != r; ) c = par[c]; if (c == r) all += used[p] } printf \"%d\", all }'; }
  _rw_runs=~/$WORK_DIR/tmp/run-\$\$
  while :; do
    _rw_cpu= _rw_moved=0 _rw_dead= _rw_looked=0
    _rw_began=\$(date +%s)
    _rw_tool >\$_rw_runs/tool.out 2>\$_rw_runs/tool.err &
    _rw_node=\$!
    _rw_gated= _rw_gate=
    while kill -0 \$_rw_node 2>/dev/null; do
      _rw_now=\$(date +%s)
      if [ \$((_rw_now - _rw_looked)) -ge $(((STILL + 11) / 12)) ]; then
        _rw_looked=\$_rw_now _rw_was=\$_rw_cpu _rw_cpu=\$(_rw_used)
        [ \"\$_rw_was\" = \"\$_rw_cpu\" ] || _rw_moved=\$_rw_now
        [ \$((_rw_now - _rw_moved)) -lt $STILL ] || _rw_dead='stood still for $STILL s'
        [ \$((_rw_now - _rw_began)) -lt $MOST ] || _rw_dead='had not ended after $MOST s (split it into parts, a view or a pair each, and run each by itself)'
        [ -z \"\$_rw_dead\" ] || { _rw_stop \$_rw_node; break; }
      fi
      if $GATE_LIVE; then
        if [ -z \"\$_rw_gate\" ]; then _rw_gate=\$_rw_now; fi
        if [ \$((_rw_gate - _rw_began)) -lt $LATE ] || [ \$((_rw_now - _rw_gate)) -ge $LATE ] || [ -n \"\$(find ~/$WORK_DIR/turn-gate -type f -name 'run-*' -exec grep -l ' timed\$' {} + 2>/dev/null)\" ]; then
          _rw_gated=1; _rw_stop \$_rw_node; break
        fi
      fi
      sleep ${RUNNER_TURN_POLL:-2}
    done
    wait \$_rw_node
    _rw_rc=\$?
    if [ -n \"\$_rw_dead\" ]; then
      cat \$_rw_runs/tool.err >&2
      cat \$_rw_runs/tool.out
      echo \"$NAME: the measurement \$_rw_dead: it is ended, and the second Mac is free again\" >&2
      exit 124
    fi
    if [ -z \"\$_rw_gated\" ]; then
      [ -z \"\$_rw_gate\" ] || echo \"$NAME: a gate began \$((_rw_gate - _rw_began)) s into the measurement: it ended first, beside the gate's builds: its numbers are noisier\" >&2
      cat \$_rw_runs/tool.err >&2
      cat \$_rw_runs/tool.out
      exit \$_rw_rc
    fi
    echo \"$NAME: a gate began \$((\$(date +%s) - _rw_began)) s into the measurement: it stopped and gave the second Mac to the gate, and runs again from the start once the gate ends\" >&2
    $GIVE
    rm -rf ../out && mkdir -p ../out || exit 1
    _rw_queued=\$(date +%s)
    $TAKE
    echo \"$NAME: queued \$((\$(date +%s) - _rw_queued)) s for turn \${TURN:-held} there\"
    printf '%s\n' \"$HAS\" >\$_rw_runs/turn
  done
" </dev/null &
_ssh=$!
trap 'kill "$_ssh" 2>/dev/null; wait "$_ssh" 2>/dev/null; release_stage; exit 143' HUP INT TERM
wait "$_ssh"
STATUS=$?
trap - HUP INT TERM
STAGE_TOKEN=
mkdir -p "$OUT" && rsync -az "$HOST:$WORK/out/" "$OUT/" >/dev/null 2>&1 || true
[ -z "${RUNNER_KEEP:-}" ] && ssh -o BatchMode=yes "$HOST" "sh ~/$WORK_DIR/servers.sh clean $SLOT${SLOT2:+; sh ~/$WORK_DIR/servers.sh clean $SLOT2}" >/dev/null 2>&1 || true
exit $STATUS
