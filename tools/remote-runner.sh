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
#   RUNNER_BASE / RUNNER_BASE2 / RUNNER_BENCH / RUNNER_KEEP / RUNNER_THERE / RUNNER_HERE / RUNNER_HELD / RUNNER_KIND
ENGINE_TOOLS_DIR="$(cd "$(dirname "$0")" && pwd)"
# Every connection to the second Mac is kept alive and given up on when its link drops: without this, an ssh or rsync whose
# network went away mid-run waits forever, and the agent that started it with it.
KEEP_ALIVE='-o ServerAliveInterval=15 -o ServerAliveCountMax=4'
ssh() { command ssh $KEEP_ALIVE "$@"; }
export RSYNC_RSH="ssh $KEEP_ALIVE"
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
case "$SLOT" in '' | pw | tmp | *[!A-Za-z0-9._-]*)
  echo "$NAME: invalid slot '$SLOT' (use letters, digits, ., _, -)" >&2
  exit 2
  ;;
esac
PORT="${RUNNER_PORT:-8765}"
OUT="${RUNNER_OUT:-$MAIN_CHECKOUT/out/$SLOT}"
SITE_SUBDIR="${RUNNER_SITE_SUBDIR:-world}"
SITE_SCRIPT="${RUNNER_SITE_SCRIPT:-scripts/site.mjs}"
SERVE_SCRIPT="${RUNNER_SERVE_SCRIPT:-scripts/serve.py}"
QUIET_FILE="${RUNNER_QUIET_FILE:-$MAIN_CHECKOUT/.quiet-here}"
TURN_HERE_NAME="${RUNNER_TURN_HERE:-roamwright-turn-here}"
HERE_LOAD="${RUNNER_HERE_LOAD:-3}"
WORK="$WORK_DIR/$SLOT"

. "$ENGINE_TOOLS_DIR/turns.sh"
. "$ENGINE_TOOLS_DIR/turn-queue.sh"

SITED=
[ "${1:-}" = "--site" ] && {
  SITED=1
  shift
}
KIND="${RUNNER_KIND:-measure}"
[ -z "${RUNNER_KIND:-}" ] && case " $LOOKS " in *" ${1##*/} "*) KIND=look ;; esac

# Copies Roamwright's tools/*.cjs beside the world's tools so `require('roamwright/tools/...')` works everywhere.
carry_engine_tools() {
  engine="$REPO/roamwright"
  [ -d "$engine/tools" ] || engine="$REPO/node_modules/roamwright"
  [ -d "$engine/tools" ] || engine="$MAIN_CHECKOUT/node_modules/roamwright"
  [ -d "$engine/tools" ] || {
    echo "$NAME: no engine tools in $REPO/node_modules/roamwright/tools: run make deps there" >&2
    return 1
  }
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
  TURN_HERE="${TMPDIR:-/tmp}/$TURN_HERE_NAME"
  # first come, first served (turn-queue.sh): a run waits its place behind the runs that asked before it
  ahead=$(turn_ahead "$TURN_HERE")
  [ "$ahead" = 0 ] && [ ! -d "$TURN_HERE" ] || echo "$NAME: waiting for this Mac's turn ($ahead ahead in the queue)"
  turn_take "$TURN_HERE" "${RUNNER_TURN_WAIT:-1800}" || {
    echo "$NAME: this Mac's one turn did not come free in ${RUNNER_TURN_WAIT:-1800} s"
    return 2
  }
  TMP_HERE=
  SERVER_HERE=
  trap 'kill "$SERVER_HERE" 2>/dev/null; rm -rf "$TMP_HERE"; turn_give "$TURN_HERE"' EXIT INT TERM
  # The simulator's quiet file and this directory are two names for the same turn. Wait for both before any GPU work; a live
  # Chromium process left backgrounded by a finished run is not itself work and must not hold the page out for ever.
  n=0
  until [ ! -e "$QUIET_FILE" ]; do
    n=$((n + 1))
    [ $n -gt 300 ] && {
      echo "$NAME: this Mac's quiet file did not clear in ten minutes"
      return 2
    }
    sleep 2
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
  (cd "$SERVED" && exec python3 "$REPO/$SERVE_SCRIPT" "$PORT_HERE") >/dev/null 2>&1 &
  SERVER_HERE=$!
  sleep 1
  mkdir -p "$OUT" "$TMP_HERE/tools" && cp "$TOOLS"/*.cjs "$TMP_HERE/tools/"
  carry_engine_tools "$TMP_HERE/tools" || return 2
  [ -n "${RUNNER_EXTRA:-}" ] && cp "$RUNNER_EXTRA"/*.cjs "$TMP_HERE/tools/"
  echo "$NAME: on this Mac (the M1 Max), $1"
  (
    cd "$TMP_HERE/tools" && shift && env \
      "${ENV_PREFIX}_SHELL=$SHELL_HERE" \
      "${ENV_PREFIX}_OUT=$OUT" \
      "${ENV_PREFIX}_BASE=$BASE_HERE" \
      "${ENV_PREFIX}_BASE2=${RUNNER_BASE2:-}" \
      "${ENV_PREFIX}_BENCH=" \
      node "$@"
  )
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
  [ ! -e "$QUIET_FILE" ] && [ ! -d "${TMPDIR:-/tmp}/$TURN_HERE_NAME" ] && [ "$(turn_ahead "${TMPDIR:-/tmp}/$TURN_HERE_NAME")" = 0 ] || return 1
  cpu_quiet_here
}

run_measurement_here() {
  MEASURE_HERE=1 run_here "a measurement on the quiet M1" "$@"
}

if [ "$KIND" = measure ] && [ -n "${RUNNER_HERE:-}" ] && [ -z "${RUNNER_THERE:-}" ] && [ "${1:-}" != "--stop" ]; then
  run_measurement_here "$@"
  exit $?
fi

if [ -n "$HOST" ] && [ -n "$HOST_FALLBACK" ]; then
  ssh -o ConnectTimeout=8 -o BatchMode=yes "$HOST" true 2>/dev/null || HOST="$HOST_FALLBACK"
fi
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
if [ "$KIND" = look ] && [ -z "${RUNNER_THERE:-}" ] && [ ! -e "$QUIET_FILE" ]; then
  taken=$(ssh -o ConnectTimeout=8 -o BatchMode=yes "$HOST" "$SWEEP; $COUNT" 2>/dev/null) || taken=none
  [ -n "${RUNNER_HERE:-}" ] && taken=asked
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
      run_here "the second Mac's three turns being taken" "$@"
      exit $?
      ;;
  esac
fi

ssh "$HOST" "mkdir -p ~/$WORK_DIR/tmp $WORK/serve $WORK/tools" || exit 1
if [ -n "$SITED" ]; then
  SITE="$(mktemp -d "${TMPDIR:-/tmp}/${NAME}-site.XXXXXX")"
  node "$REPO/$SITE_SCRIPT" "$REPO/index.html" "$SITE/$SITE_SUBDIR" >/dev/null 2>&1 || exit 1
  rsync -az --delete "$SITE/$SITE_SUBDIR/" "$HOST:$WORK/serve/$SITE_SUBDIR/"
  rm -rf "$SITE"
fi
rsync -az "$REPO/index.html" "$REPO/$SERVE_SCRIPT" "$HOST:$WORK/serve/" && rsync -az --delete "$REPO/vendor/" "$HOST:$WORK/serve/vendor/" || exit 1
# A lab page that imports the world's source modules (not the built page) needs those folders served beside it; every other
# tool ships only the built page, as before.
case " $SOURCE_TOOLS " in
  *" ${1##*/} "*)
    for dir in $SOURCE_DIRS; do
      ssh "$HOST" "mkdir -p $WORK/serve/$dir" && rsync -az --delete "$REPO/$dir/" "$HOST:$WORK/serve/$dir/" || exit 1
    done
    ;;
esac
if [ -d "$REPO/app" ]; then rsync -az --delete "$REPO/app/" "$HOST:$WORK/serve/app/" || exit 1; else ssh "$HOST" "rm -rf $WORK/serve/app"; fi
rsync -az --delete --include='*.cjs' --exclude='*' "$TOOLS/" "$HOST:$WORK/tools/" || exit 1
ENGINE_TOOLS="$(mktemp -d "${TMPDIR:-/tmp}/${NAME}-engine-tools.XXXXXX")"
carry_engine_tools "$ENGINE_TOOLS" && rsync -az --delete "$ENGINE_TOOLS/node_modules/" "$HOST:$WORK/tools/node_modules/"
carried=$?
rm -rf "$ENGINE_TOOLS"
[ "$carried" = 0 ] || exit 1
[ -n "${RUNNER_EXTRA:-}" ] && { rsync -az --include='*.cjs' --exclude='*' "$RUNNER_EXTRA/" "$HOST:$WORK/tools/" || exit 1; }
rsync -az "$ENGINE_TOOLS_DIR/servers.sh" "$HOST:$WORK_DIR/servers.sh" || exit 1
ARGS=""
for a in "$@"; do ARGS="$ARGS '$(printf '%s' "$a" | sed "s/'/'\\\\''/g")'"; done
ssh "$HOST" "
  cd ~/$WORK/serve || exit 1
  sh ~/$WORK_DIR/servers.sh use $SLOT \$\$
  [ -n \"${RUNNER_KEEP:-}\" ] && touch ~/$WORK/keep
  sh ~/$WORK_DIR/servers.sh sweep
  held=\$(lsof -tiTCP:$PORT -sTCP:LISTEN 2>/dev/null | head -1)
  if [ -n \"\$held\" ]; then
    serves=\$(lsof -a -p \$held -d cwd -Fn 2>/dev/null | grep '^n' | cut -c2-)
    [ \"\$serves\" = \"\$HOME/$WORK/serve\" ] || { echo \"$NAME: port $PORT is held by a server of \$serves, not this slot's ($WORK): take a free port, or stop that server if it is a stale one of this project\"; exit 1; }
  else
    nohup python3 serve.py $PORT </dev/null >/dev/null 2>&1 & sleep 1
  fi
  $SWEEP
  if [ $KIND = measure ] && [ -z \"${RUNNER_HELD:-}\" ]; then
    T=~/$WORK_DIR/turn
    n=0; until mkdir \$T-1 2>/dev/null && { mkdir \$T-2 2>/dev/null || { rmdir \$T-1; false; }; } && { mkdir \$T-3 2>/dev/null || { rmdir \$T-1 \$T-2; false; }; }; do
      n=\$((n+1)); [ \$n -gt 300 ] && { echo '$NAME: the second Mac did not fall quiet for a measurement in ten minutes'; exit 1; }; sleep 2
    done
    for i in 1 2 3; do echo \$\$ > \$T-\$i.pid; done
    trap 'cd ~/$WORK_DIR && sh ~/$WORK_DIR/servers.sh done $SLOT '\$\$'; rm -rf ~/$WORK_DIR/tmp/run-'\$\$' ~/$WORK_DIR/turn-1.pid ~/$WORK_DIR/turn-2.pid ~/$WORK_DIR/turn-3.pid; rmdir ~/$WORK_DIR/turn-1 ~/$WORK_DIR/turn-2 ~/$WORK_DIR/turn-3 2>/dev/null' EXIT INT TERM
  else
    n=0; TURN=; until { mkdir ~/$WORK_DIR/turn-1 2>/dev/null && TURN=1; } || { mkdir ~/$WORK_DIR/turn-2 2>/dev/null && TURN=2; } || { mkdir ~/$WORK_DIR/turn-3 2>/dev/null && TURN=3; }; do n=\$((n+1)); [ \$n -gt 300 ] && { echo '$NAME: no turn came free in ten minutes'; exit 1; }; sleep 2; done
    echo \$\$ > ~/$WORK_DIR/turn-\$TURN.pid
    trap 'cd ~/$WORK_DIR && sh ~/$WORK_DIR/servers.sh done $SLOT '\$\$'; rm -rf ~/$WORK_DIR/tmp/run-'\$\$' ~/$WORK_DIR/turn-'\$TURN'.pid; rmdir ~/$WORK_DIR/turn-'\$TURN' 2>/dev/null' EXIT INT TERM
  fi
  mkdir -p ~/$WORK_DIR/tmp/run-\$\$
  cd ~/$WORK/tools && rm -rf ../out && mkdir -p ../out
  TMPDIR=\$HOME/$WORK_DIR/tmp/run-\$\$ PATH=/opt/homebrew/bin:\$PATH PLAYWRIGHT_BROWSERS_PATH=\$HOME/$WORK_DIR/pw/browsers \
    env \
    \"${ENV_PREFIX}_PW=\$HOME/$WORK_DIR/pw/playwright-core\" \
    \"${ENV_PREFIX}_SHELL=\$HOME/$WORK_DIR/pw/chrome-headless-shell-mac-arm64/chrome-headless-shell\" \
    \"${ENV_PREFIX}_OUT=\$HOME/$WORK/out\" \
    \"${ENV_PREFIX}_BASE=${RUNNER_BASE:-http://localhost:$PORT/}\" \
    \"${ENV_PREFIX}_BASE2=${RUNNER_BASE2:-}\" \
    \"${ENV_PREFIX}_BENCH=${RUNNER_BENCH:-}\" \
    node $ARGS
"
STATUS=$?
mkdir -p "$OUT" && rsync -az "$HOST:$WORK/out/" "$OUT/" 2>/dev/null
[ -z "${RUNNER_KEEP:-}" ] && ssh -o BatchMode=yes "$HOST" "sh ~/$WORK_DIR/servers.sh clean $SLOT" >/dev/null 2>&1 || true
exit $STATUS
