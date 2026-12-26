#!/bin/sh
# Generic desktop performance guard runner: measures fixed views on an idle remote Mac (holding all 3 turns)
# against a YAML baseline, compares moving city flights against a reference build on this quiet local Mac (`m1`) or on the
# remote Mac (`remote`), or runs `m1` and the fixed views (`shared`). Configured by GUARD_* environment variables passed by a
# world's thin wrapper script.
#
#   sh speed-guard.sh                                  # fixed-view measurement on idle remote Mac vs baseline
#   sh speed-guard.sh keep                             # fixed-view measurement and rewrite baseline
#   sh speed-guard.sh m1 <reference-build-URL>         # moving-flight comparison on local Mac
#   sh speed-guard.sh remote <reference checkout>      # moving-flight comparison on the remote Mac, both builds served there
#   sh speed-guard.sh smoke [<reference checkout>]     # fast single-pass short-leg smoke flight on the sampled GUARD_ROUTES; a
#                                                      # slow route again, by turns beside the reference checkout's build
#   sh speed-guard.sh shared <reference-build-URL>     # run both local flight check and remote fixed-view guard
#
# `remote` flies this checkout's build against the reference checkout's (both built), each served from the remote Mac's work
# folder (the runner's RUNNER_REPO2), by alternating turns in one browser that holds all three turns there, with the same
# regression rule as `m1`. Its slot and port are GUARD_REMOTE_SLOT and GUARD_REMOTE_PORT (the reference build takes
# <slot>main and the port plus 100); GUARD_REMOTE_FLIGHT_ARGS are added to the flight's arguments (the GPU it expects there).
# The remote Mac runs other work beside the flights, so one pass a build varies by tens of missed refreshes: each route is
# flown GUARD_REMOTE_PASSES times a build (2 by default; main, lane, lane, main, the next route the reverse), and a leg fails
# only when every lane pass is worse than every main pass. Even so, one pass of the same page there varies by 0 to 28 missed
# refreshes and a few milliseconds of p99, so a leg's missed refreshes regress only when the lane's best pass misses more than
# GUARD_REMOTE_MISSED_SLACK (10) above main's worst, and its p99 only when the lane's best exceeds main's worst by more than
# GUARD_REMOTE_P99_SLACK_MS (4 ms), in place of the quiet Mac's ×1.1 + 1 and ×1.1 + 0.4 ms. `m1` keeps those.
# GUARD_ROUTES (a comma-separated list of the world's route names) flies only those routes in `m1` and `remote`, so a change
# that can reach one city is not measured over every city; unset, every route flies. The world maps a change to its routes.
ENGINE_TOOLS_DIR="$(cd "$(dirname "$0")" && pwd)"
. "$ENGINE_TOOLS_DIR/remote-host.sh"
NAME="${GUARD_NAME:-guard}"
TOOLS="${GUARD_TOOLS_DIR:?GUARD_TOOLS_DIR is required}"
ROOT="${GUARD_ROOT:?GUARD_ROOT is required}"
SUBCMD="${GUARD_SUBCOMMAND_SCRIPT:-$TOOLS/guard.sh}"
RUNNER="${GUARD_RUNNER:-$TOOLS/runner.sh}"
PREFIX="${GUARD_RUNNER_PREFIX:-RUNNER}"
FLIGHT_SCRIPT="${GUARD_FLIGHT_SCRIPT:-city-flight.cjs}"
MEASURE_SCRIPT="${GUARD_MEASURE_SCRIPT:-speed-guard}" # the engine's, by its name (tool-table.cjs)
BASELINE="${GUARD_BASELINE:-$TOOLS/guard-baseline.yaml}"
OUT_YAML="${GUARD_OUT_YAML:-$ROOT/out/guard/guard.yaml}"
WORK_DIR="${GUARD_WORK_DIR:-roamwright-work}"
SLOT="${GUARD_SLOT:-guard}"
PORT="${GUARD_PORT:-8799}"
FLIGHT_SLOT="${GUARD_FLIGHT_SLOT:-guard-m1}"

case "${1:-}" in
  shared)
    [ "$#" -eq 2 ] || {
      echo "usage: $NAME.sh shared <reference-build-URL>" >&2
      exit 2
    }
    "$SUBCMD" m1 "$2"
    flight=$?
    "$SUBCMD"
    fixed=$?
    echo "$NAME: M1 moving-flight status $flight, M5 fixed-view status $fixed"
    [ "$flight" -eq 0 ] || exit "$flight"
    exit "$fixed"
    ;;
  m1)
    [ "$#" -eq 2 ] || {
      echo "usage: $NAME.sh m1 <reference-build-URL>" >&2
      exit 2
    }
    case "$2" in http://localhost:*/* | http://localhost/*) ;; *)
      echo "$NAME: serve the reference build on localhost" >&2
      exit 2
      ;;
    esac
    [ -f "$ROOT/index.html" ] || {
      echo "$NAME: run make build in this checkout first" >&2
      exit 2
    }
    exec env \
      "${PREFIX}_HERE=1" \
      "${PREFIX}_THERE=" \
      "${PREFIX}_KIND=measure" \
      "${PREFIX}_SLOT=$FLIGHT_SLOT" \
      "${PREFIX}_REPO=$ROOT" \
      "${PREFIX}_BASE=" \
      "${PREFIX}_EXTRA=" \
      "$RUNNER" "$FLIGHT_SCRIPT" --chrome --guard ${GUARD_ROUTES:+"--routes=$GUARD_ROUTES"} "$2"
    ;;
  remote)
    [ "$#" -eq 2 ] && [ -f "$2/index.html" ] || {
      echo "usage: $NAME.sh remote <reference checkout, built>" >&2
      exit 2
    }
    [ -f "$ROOT/index.html" ] || {
      echo "$NAME: run make build in this checkout first" >&2
      exit 2
    }
    exec env \
      "${PREFIX}_THERE=1" \
      "${PREFIX}_HERE=" \
      "${PREFIX}_KIND=measure" \
      "${PREFIX}_SLOT=${GUARD_REMOTE_SLOT:-guard-flight}" \
      "${PREFIX}_PORT=${GUARD_REMOTE_PORT:-8795}" \
      "${PREFIX}_REPO=$ROOT" \
      "${PREFIX}_REPO2=$(cd "$2" && pwd)" \
      "${PREFIX}_PW_CARRY=1" \
      "${PREFIX}_BASE=" \
      "${PREFIX}_BASE2=" \
      "${PREFIX}_EXTRA=" \
      "$RUNNER" "$FLIGHT_SCRIPT" --chrome --guard "--passes=${GUARD_REMOTE_PASSES:-2}" \
      "--missed-slack=${GUARD_REMOTE_MISSED_SLACK:-10}" "--p99-slack-ms=${GUARD_REMOTE_P99_SLACK_MS:-4}" ${GUARD_REMOTE_FLIGHT_ARGS:-} ${GUARD_ROUTES:+"--routes=$GUARD_ROUTES"}
    ;;
  smoke)
    [ -f "$ROOT/index.html" ] && { [ -z "${2:-}" ] || [ -f "$2/index.html" ]; } || {
      echo "$NAME: run make build in this checkout first (and in the reference's)" >&2
      exit 2
    }
    # a gate's flight holds the other runs on the remote Mac itself while it measures (hush.cjs), so it takes a turn as a look
    # does and waits for none of them. A slow route is flown again beside the reference in the same run, in its turn.
    REFERENCE=
    [ -z "${2:-}" ] || REFERENCE=$(cd "$2" && pwd) || exit 2
    exec env \
      ${TURN_PRIORITY:+"${PREFIX}_THERE=1" "${PREFIX}_HERE="} \
      "${PREFIX}_KIND=$([ -n "${TURN_PRIORITY:-}" ] && echo look || echo measure)" \
      "${PREFIX}_SLOT=${GUARD_REMOTE_SLOT:-guard-smoke}" \
      "${PREFIX}_PORT=${GUARD_REMOTE_PORT:-8795}" \
      "${PREFIX}_REPO=$ROOT" \
      "${PREFIX}_REPO2=$REFERENCE" \
      "${PREFIX}_PW_CARRY=1" \
      "${PREFIX}_BASE=" \
      "${PREFIX}_BASE2=" \
      "${PREFIX}_EXTRA=" \
      "$RUNNER" "$FLIGHT_SCRIPT" --chrome --smoke ${GUARD_BUDGET:+"--budget=$GUARD_BUDGET"} ${GUARD_SMOKE_ARGS:-} \
      ${REFERENCE:+"--missed-slack=${GUARD_REMOTE_MISSED_SLACK:-10}" "--p99-slack-ms=${GUARD_REMOTE_P99_SLACK_MS:-4}" ${GUARD_REMOTE_FLIGHT_ARGS:-}} \
      ${GUARD_ROUTES:+"--routes=$GUARD_ROUTES"}
    ;;
  '' | keep) ;;
  *)
    echo "usage: $NAME.sh [keep | m1 <reference-build-URL> | remote <reference checkout> | smoke | shared <reference-build-URL>]" >&2
    exit 2
    ;;
esac

HOST=$(remote_host "${GUARD_HOST:?GUARD_HOST is required for fixed-view measurement}" "${GUARD_HOST_FALLBACK:-}")
RUNNER_WORK_DIR="$WORK_DIR" . "$ENGINE_TOOLS_DIR/turns.sh"
held=$(remote_ask "$HOST" "$SWEEP; for i in 1 2 3; do mkdir ~/$WORK_DIR/turn-\$i 2>/dev/null && printf '%s ' \$i; done") || {
  echo "$NAME: the second Mac cannot be reached, and nothing is measured anywhere else"
  exit 2
}
fresh=
release() {
  [ -n "$fresh" ] && kill "$fresh" 2>/dev/null
  fresh=
  [ -n "$held" ] && remote_ask "$HOST" "for i in $held; do rmdir ~/$WORK_DIR/turn-\$i 2>/dev/null; done"
  held=
}
trap release EXIT INT TERM
quiet=1
if [ "$(echo $held)" != "1 2 3" ]; then
  release
  [ -n "${GUARD_ANYWAY:-}" ] || {
    echo "$NAME: the second Mac is not quiet (another run holds a turn there): run the guard when it is"
    exit 2
  }
  [ "${1:-}" = keep ] && {
    echo "$NAME: no baseline is kept from a loaded machine"
    exit 2
  }
  echo "$NAME: other runs on the second Mac: these numbers are no finding"
  quiet=
else
  ssh -o BatchMode=yes "$HOST" "rmdir ~/$WORK_DIR/turn-3" && held="1 2"
  # Keep the two guard-held turns fresh during multi-hour runs so stale-lock sweeping never releases them early.
  (while sleep 300; do ssh -o BatchMode=yes "$HOST" "touch ~/$WORK_DIR/turn-1 ~/$WORK_DIR/turn-2" 2>/dev/null; done) &
  fresh=$!
fi
COMMIT="$(git -C "$ROOT" log -1 --format=%h)$([ -n "$(git -C "$ROOT" status --porcelain src)" ] && echo '+uncommitted')"
env \
  "${PREFIX}_THERE=1" \
  "${PREFIX}_HELD=1" \
  "${PREFIX}_KIND=measure" \
  "${PREFIX}_SLOT=$SLOT" \
  "${PREFIX}_PORT=$PORT" \
  "$RUNNER" "$MEASURE_SCRIPT" "$COMMIT" || {
  echo "$NAME: the measurement failed"
  exit 2
}
release
[ -z "$quiet" ] && [ ! -e "$BASELINE" ] && {
  echo "$NAME: no baseline yet, and none is kept from a loaded machine"
  exit 2
}
node "$ENGINE_TOOLS_DIR/run-tool.cjs" speed-verdict "$OUT_YAML" "$BASELINE" "${1:-}" "--say=$NAME.sh keep"
