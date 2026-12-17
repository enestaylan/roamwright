#!/bin/sh
# Generic headless tool runner scheduling across a remote second Mac (3 concurrent look turns, or all 3 held for
# a single quiet measurement) and this local Mac (1 quiet turn). Driven entirely by RUNNER_* config variables
# passed by a world's thin wrapper script:
#   RUNNER_NAME           short label in log messages (default: runner)
#   RUNNER_ENV_PREFIX     prefix for page-driver env vars (e.g. MYWORLD -> MYWORLD_BASE, MYWORLD_OUT, MYWORLD_SHELL)
#   RUNNER_WORK_DIR       remote directory under $HOME (default: roamwright-work)
#   RUNNER_HOST           primary SSH host for the remote Mac
#   RUNNER_HOST_FALLBACK  optional secondary SSH host (e.g. Wi-Fi fallback)
#   RUNNER_LOOKS          space-separated list of visual/look tool filenames that default to KIND=look
#   RUNNER_TOOLS_DIR      world tools directory containing *.cjs scripts
#   RUNNER_REPO           checkout whose built index.html, app/, and vendor/ are served
#   RUNNER_MAIN_CHECKOUT  main repository checkout (used for shared outputs and quiet-here lock)
#   RUNNER_SLOT           isolated slot name (default: lead)
#   RUNNER_PORT           remote HTTP port for that slot (default: 8765)
#   RUNNER_OUT            local output directory where stills and reports land
#   RUNNER_SITE_SUBDIR    published site subdirectory name when --site is passed (default: world)
#   RUNNER_SITE_SCRIPT    relative path to static site generator (default: scripts/site.mjs)
#   RUNNER_SERVE_SCRIPT   relative path to local HTTP server script (default: scripts/serve.py)
#   RUNNER_QUIET_FILE     path to local quiet-here lock file
#   RUNNER_TURN_HERE      directory name under $TMPDIR for this Mac's one turn, taken first come first served (turn-queue.sh)
#   RUNNER_TURN_WAIT      seconds a run waits its place for the turn (default 1800)
#   RUNNER_SHELL_ROOT     optional extra headless shell root directory to search on the local Mac
#   RUNNER_EXTRA          optional folder of extra *.cjs scripts copied alongside tools
#   RUNNER_SOURCE_TOOLS   optional tool filenames whose pages import the world's source modules, not the built page
#   RUNNER_SOURCE_DIRS    repository folders those tools need on the remote Mac (shipped only for them)
#   RUNNER_SITE_BUILT     with --site on the remote Mac: its folder (under $HOME) where remote-make.sh built this checkout; the
#                         site is written there from that build, not on this Mac
#   RUNNER_REPO2          a second checkout whose build is served beside the first, on RUNNER_SLOT2 (default <slot>main) and
#                         RUNNER_PORT2 (default the port plus 100), and named to the tool as <ENV>_BASE2 (remote Mac only)
#   RUNNER_PW_CARRY       1: the tool drives this Mac's Playwright (<ENV>_PW) and its Chromium builds on the remote Mac, sent once
#   RUNNER_PRIORITY       non-empty: a gate's or ship's run: on the remote Mac it takes a gate turn (RUNNER_GATE_TURNS, turns.sh),
#                         never waiting for a lane's look; here it goes ahead of normal callers (running turns still finish)
#   RUNNER_GATE_DIR       optional local gate-marker directory: while a live gate holds it (or turn-gate/ on the remote Mac), a
#                         non-priority measurement waits before it starts, and one already running on the remote Mac stops and
#                         runs again from the start once the gate ends (its output shown only for the run that finished); a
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
. "$ENGINE_TOOLS_DIR/turns.sh"
. "$ENGINE_TOOLS_DIR/turn-queue.sh"

SITED=
[ "${1:-}" = "--site" ] && {
  SITED=1
  shift
}
KIND="${RUNNER_KIND:-measure}"
[ -z "${RUNNER_KIND:-}" ] && case " $LOOKS " in *" ${1##*/} "*) KIND=look ;; esac
# GATED: a non-priority run that waits while a gate runs (a measurement, or a heavy look RUNNER_GATE_HOLDS names); PREEMPT: a
# measurement holding the remote Mac itself, which a gate that begins mid-run stops and runs again after.
GATED= PREEMPT=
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

# Copies Roamwright's tools/*.cjs beside the world's tools so `require('roamwright/tools/...')` works everywhere.
carry_engine_tools() {
  engine_of "$REPO" || return 1
  mkdir -p "$1/node_modules/roamwright/tools" "$1/node_modules/roamwright/scripts" "$1/node_modules/roamwright/rendering" &&
    cp "$engine/package.json" "$1/node_modules/roamwright/" &&
    cp -R "$engine/runtime" "$1/node_modules/roamwright/" &&
    cp "$engine"/tools/*.cjs "$1/node_modules/roamwright/tools/" &&
    { [ ! -f "$engine/scripts/serve.py" ] || cp "$engine/scripts/serve.py" "$1/node_modules/roamwright/scripts/"; } &&
    { [ ! -f "$engine/rendering/shader-renewal.js" ] || cp "$engine/rendering/shader-renewal.js" "$1/node_modules/roamwright/rendering/"; }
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
  turn_take "$TURN_HERE" "${RUNNER_TURN_WAIT:-1800}" || {
    echo "$NAME: this Mac's one turn did not come free in ${RUNNER_TURN_WAIT:-1800} s"
    return 2
  }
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
  PORT_HERE=$(python3 -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')
  SERVED="$REPO"
  BASE_HERE="http://localhost:$PORT_HERE/"
  if [ -n "$SITED" ]; then
    node "$REPO/$SITE_SCRIPT" "$REPO/index.html" "$TMP_HERE/site/$SITE_SUBDIR" >/dev/null 2>&1 || return 2
    SERVED="$TMP_HERE/site"
  fi
  case "${RUNNER_BASE:-}" in http://localhost:"$PORT"/*) BASE_HERE="http://localhost:$PORT_HERE/${RUNNER_BASE#http://localhost:$PORT/}" ;; ?*) BASE_HERE="$RUNNER_BASE" ;; esac
  serve_here=$(serve_of "$REPO") || return 2
  (cd "$SERVED" && exec python3 "$serve_here" "$PORT_HERE") >/dev/null 2>&1 &
  SERVER_HERE=$!
  BASE2_HERE="${RUNNER_BASE2:-}"
  if [ -n "${RUNNER_REPO2:-}" ]; then
    PORT2_HERE=$(python3 -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')
    serve_here2=$(serve_of "$RUNNER_REPO2") || return 2
    (cd "$RUNNER_REPO2" && exec python3 "$serve_here2" "$PORT2_HERE") >/dev/null 2>&1 &
    SERVER2_HERE=$!
    BASE2_HERE="http://localhost:$PORT2_HERE/"
  fi
  sleep 1
  mkdir -p "$OUT" "$TMP_HERE/tools" && cp "$TOOLS"/*.cjs "$TMP_HERE/tools/"
  carry_engine_tools "$TMP_HERE/tools" || return 2
  [ -n "${RUNNER_EXTRA:-}" ] && cp "$RUNNER_EXTRA"/*.cjs "$TMP_HERE/tools/"
  echo "$NAME: on this Mac (the M1 Max), $1"
  shift
  # A run that is not a gate's gives this Mac to a gate or a priority run the moment one asks and runs again after it
  # (turn-queue.sh turn_run_yielding); its output follows when the run that finished ends.
  turn_run_yielding "$TURN_HERE" "${RUNNER_TURN_WAIT:-1800}" "" "" sh -c 'cd "$1" && shift && exec env "$@"' run-here "$TMP_HERE/tools" \
    "${ENV_PREFIX}_SHELL=$SHELL_HERE" \
    "${ENV_PREFIX}_OUT=$OUT" \
    "${ENV_PREFIX}_BASE=$BASE_HERE" \
    "${ENV_PREFIX}_BASE2=$BASE2_HERE" \
    "${ENV_PREFIX}_BENCH=" \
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
    taken=$(ssh -o ConnectTimeout=8 -o BatchMode=yes "$host_free" "$SWEEP; $COUNT" 2>/dev/null) && [ "$(echo $taken)" = 0 ] && {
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
  rsync -az "$ENGINE_TOOLS_DIR/servers.sh" "$HOST:$WORK_DIR/servers.sh" && ssh "$HOST" "sh ~/$WORK_DIR/servers.sh stop $SLOT"
  exit $?
fi
if [ "$KIND" = measure ] && [ -z "${RUNNER_THERE:-}" ]; then
  taken=$(ssh -o ConnectTimeout=8 -o BatchMode=yes "$HOST" "$SWEEP; $COUNT" 2>/dev/null) || taken=none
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
    taken=$(ssh -o ConnectTimeout=8 -o BatchMode=yes "$HOST" "$SWEEP; $COUNT" 2>/dev/null) || taken=none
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
      run_here "the second Mac's three turns being taken, or held for a measurement" "$@"
      exit $?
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
  ssh -o BatchMode=yes -o ConnectTimeout=5 "$HOST" "sh ~/$WORK_DIR/servers.sh unstage $SLOT $_st${SLOT2:+; sh ~/$WORK_DIR/servers.sh unstage $SLOT2 $_st}" >/dev/null 2>&1 || true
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
ssh "$HOST" "mkdir -p ~/$WORK_DIR/tmp" && rsync -az "$ENGINE_TOOLS_DIR/servers.sh" "$HOST:$WORK_DIR/servers.sh" || step_failed "sending servers.sh"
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
  ssh "$HOST" "cd ~/$RUNNER_SITE_BUILT && rm -rf ~/$WORK/serve/$SITE_SUBDIR &&
    PATH=\$HOME/${RUNNER_SITE_BUILT%/*}/bin:/opt/homebrew/bin:\$PATH node $SITE_SCRIPT index.html ~/$WORK/serve/$SITE_SUBDIR >/dev/null" || {
    release_stage
    echo "$NAME: the site could not be written there ($SITE_SCRIPT in ~/$RUNNER_SITE_BUILT)" >&2
    exit 1
  }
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
carry_engine_tools "$ENGINE_TOOLS" && rsync -az --delete "$ENGINE_TOOLS/node_modules/" "$HOST:$WORK/tools/node_modules/"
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
  ssh "$HOST" "mkdir -p ~/$WORK_DIR/pw/browsers" && rsync -az --delete "$PW_HERE/" "$HOST:$WORK_DIR/pw/playwright-core-$pw_version/" &&
    carry_browsers "$HOST" "$WORK_DIR/pw/browsers" $browsers || step_failed "carrying Playwright and its browsers"
  PW_THERE="\$HOME/$WORK_DIR/pw/playwright-core-$pw_version"
  shell_folder=$(printf '%s\n' $browsers | grep '^chromium_headless_shell-' | head -1)
  SHELL_THERE="\$HOME/$WORK_DIR/pw/browsers/$shell_folder/chrome-headless-shell-mac-arm64/chrome-headless-shell"
fi
TOOL_FILE=$(printf '%s' "${1:-}" | sed "s/'/'\\\\''/g")
ARGS=""
for a in "$@"; do ARGS="$ARGS '$(printf '%s' "$a" | sed "s/'/'\\\\''/g")'"; done
# the slots' servers are let go together when the run ends (servers.sh done)
LET_GO="sh ~/$WORK_DIR/servers.sh done $SLOT \$\$; sh ~/$WORK_DIR/servers.sh unstage $SLOT $STAGE_TOKEN;${SLOT2:+ sh ~/$WORK_DIR/servers.sh done $SLOT2 \$\$; sh ~/$WORK_DIR/servers.sh unstage $SLOT2 $STAGE_TOKEN;}"
ssh "$HOST" "
  echo \"$NAME: on \$(hostname -s) ($HOST), slot $SLOT${SLOT2:+ beside $SLOT2}, load \$(sysctl -n vm.loadavg)\"
  # Register live ownership before releasing the staging lease so no cleanup window exists between staging and running.
  sh ~/$WORK_DIR/servers.sh use $SLOT \$\$ && sh ~/$WORK_DIR/servers.sh unstage $SLOT $STAGE_TOKEN
  ${SLOT2:+sh ~/$WORK_DIR/servers.sh use $SLOT2 \$\$ && sh ~/$WORK_DIR/servers.sh unstage $SLOT2 $STAGE_TOKEN}
  [ -n \"${RUNNER_KEEP:-}\" ] && mkdir -p ~/$WORK && touch ~/$WORK/keep
  _rw_done=0
  if [ $KIND = measure ] && [ -z \"${RUNNER_HELD:-}\" ]; then
    _rw_clean() { [ \"\$_rw_done\" = 1 ] && return 0; _rw_done=1; $STOP_WATCH; cd ~/$WORK_DIR 2>/dev/null || cd; $LET_GO $RELEASE_HOLD; rm -rf ~/$WORK_DIR/tmp/run-\$\$; }
  else
    _rw_clean() { [ \"\$_rw_done\" = 1 ] && return 0; _rw_done=1; $STOP_WATCH; cd ~/$WORK_DIR 2>/dev/null || cd; $LET_GO $RELEASE_TURN; rm -rf ~/$WORK_DIR/tmp/run-\$\$; }
  fi
  trap '_rw_clean' EXIT
  trap '_rw_clean; exit 129' HUP
  trap '_rw_clean; exit 130' INT
  trap '_rw_clean; exit 143' TERM
  $WATCH_PARENT
  # How long the run queued there (a gate, a measurement, the turns), printed once it holds its turn, for a caller's timing.
  _rw_queued=\$(date +%s)
  # A gated run waits before starting the HTTP server when a gate is already active on this host.
  ${GATED:+$WAIT_GATE}
  # serve <slot> <port>: the slot's server, started in a subshell so this shell never sits inside a slot subfolder
  serve() {
    (
      cd ~/$WORK_DIR/\$1/serve || exit 1
      held=\$(lsof -tiTCP:\$2 -sTCP:LISTEN 2>/dev/null | head -1)
      if [ -n \"\$held\" ]; then
        serves=\$(lsof -a -p \$held -d cwd -Fn 2>/dev/null | grep '^n' | cut -c2-)
        [ \"\$serves\" = \"\$HOME/$WORK_DIR/\$1/serve\" ] || { echo \"$NAME: port \$2 is held by a server of \$serves, not slot \$1's: take a free port, or stop that server if it is a stale one of this project\"; exit 1; }
      else
        (perl -MPOSIX=setsid -e 'setsid(); exec @ARGV' -- python3 serve.py \$2 </dev/null >/dev/null 2>&1 &); sleep 1
      fi
    )
  }
  sh ~/$WORK_DIR/servers.sh sweep
  serve $SLOT $PORT || exit 1
  ${SLOT2:+serve $SLOT2 $PORT2 || exit 1}
  $SWEEP
  if [ $KIND = measure ] && [ -z \"${RUNNER_HELD:-}\" ]; then
    $HOLD_TURNS
  else
    $TAKE_TURN
  fi
  echo \"$NAME: queued \$((\$(date +%s) - _rw_queued)) s for turn \${TURN:-held} there\"
  if [ ! -d ~/$WORK/serve ] || [ ! -d ~/$WORK/tools ] || { [ -n '$TOOL_FILE' ] && [ ! -f ~/$WORK/tools/'$TOOL_FILE' ]; }; then
    echo \"$NAME: slot folder ~/$WORK/tools or serve missing before tool start (host $HOST, slot $SLOT)\" >&2
    exit 1
  fi
  mkdir -p ~/$WORK_DIR/tmp/run-\$\$
  if [ $KIND = measure ] && [ -z \"${RUNNER_HELD:-}\" ]; then
    printf 'held\n' >~/$WORK_DIR/tmp/run-\$\$/turn
  else
    printf '%s\n' \"\${TURN:-}\" >~/$WORK_DIR/tmp/run-\$\$/turn
  fi
  cd ~/$WORK/tools || { echo \"$NAME: slot folder ~/$WORK/tools missing (host $HOST, slot $SLOT)\" >&2; exit 1; }
  rm -rf ../out && mkdir -p ../out || exit 1
  _rw_tool() {
  TMPDIR=\$HOME/$WORK_DIR/tmp/run-\$\$ PATH=/opt/homebrew/bin:\$PATH PLAYWRIGHT_BROWSERS_PATH=\$HOME/$WORK_DIR/pw/browsers \
    env \
    \"${ENV_PREFIX}_PW=$PW_THERE\" \
    \"${ENV_PREFIX}_SHELL=$SHELL_THERE\" \
    \"${ENV_PREFIX}_OUT=\$HOME/$WORK/out\" \
    \"${ENV_PREFIX}_BASE=${RUNNER_BASE:-http://localhost:$PORT/}\" \
    \"${ENV_PREFIX}_BASE2=$BASE2\" \
    \"${ENV_PREFIX}_BENCH=${RUNNER_BENCH:-}\" \
    \"ROAMWRIGHT_TURN_WORK=$([ -z "$TURN_PRIORITY" ] && [ "$KIND" = look ] && printf '%s' "\$HOME/$WORK_DIR")\" \
    \"ROAMWRIGHT_TURN_PID=\$\$\" \
    \"ROAMWRIGHT_TURN_FILE=\$HOME/$WORK_DIR/tmp/run-\$\$/turn\" \
    \"ROAMWRIGHT_TURN_NAME=$NAME\" \
    \"ROAMWRIGHT_TURN_POLL=${RUNNER_TURN_POLL:-2}\" \
    node $ARGS
  }
  if [ -z '$PREEMPT' ]; then
    _rw_tool
    exit \$?
  fi
  # A measurement stops when a gate begins (its tool's whole tree ended), gives back the Mac, waits for the gate and runs again
  # from the start: its output is kept aside and shown only for the run that finished.
  echo \"$NAME: the measurement's output follows when it ends (a gate that begins meanwhile stops it; it runs again after)\" >&2
  _rw_stop() {
    _rs=\$(ps -Ao pid=,ppid= | awk -v r=\"\$1\" '{ par[\$1] = \$2; a[++n] = \$1 } END { print r; for (i = 1; i <= n; i++) { x = a[i]; if (x == r) continue; c = x; while (c > 1) { if (c == r) { print x; break } c = par[c] } } }')
    kill -TERM \$_rs 2>/dev/null
    i=0; while [ \$i -lt 20 ] && kill -0 \"\$1\" 2>/dev/null; do sleep 0.1; i=\$((i + 1)); done
    kill -KILL \$_rs 2>/dev/null
    return 0
  }
  _rw_runs=~/$WORK_DIR/tmp/run-\$\$
  while :; do
    _rw_began=\$(date +%s)
    _rw_tool >\$_rw_runs/tool.out 2>\$_rw_runs/tool.err &
    _rw_node=\$!
    _rw_gated=
    while kill -0 \$_rw_node 2>/dev/null; do
      if $GATE_LIVE; then _rw_gated=1; _rw_stop \$_rw_node; break; fi
      sleep ${RUNNER_TURN_POLL:-2}
    done
    wait \$_rw_node
    _rw_rc=\$?
    if [ -z \"\$_rw_gated\" ]; then
      cat \$_rw_runs/tool.err >&2
      cat \$_rw_runs/tool.out
      exit \$_rw_rc
    fi
    echo \"$NAME: a gate began \$((\$(date +%s) - _rw_began)) s into the measurement: it stopped and gave the second Mac to the gate, and runs again from the start once the gate ends\" >&2
    $RELEASE_HOLD
    rm -rf ../out && mkdir -p ../out || exit 1
    _rw_queued=\$(date +%s)
    $HOLD_TURNS
    echo \"$NAME: queued \$((\$(date +%s) - _rw_queued)) s for turn held there\"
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
