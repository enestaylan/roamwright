#!/bin/sh
# Generic desktop performance guard runner: measures fixed views on an idle remote Mac (holding all 3 turns)
# against a YAML baseline, compares moving city flights against a localhost reference on this quiet local Mac (`m1`),
# or runs both (`shared`). Configured by GUARD_* environment variables passed by a world's thin wrapper script.
#
#   sh speed-guard.sh                              # fixed-view measurement on idle remote Mac vs baseline
#   sh speed-guard.sh keep                         # fixed-view measurement and rewrite baseline
#   sh speed-guard.sh m1 <reference-build-URL>     # moving-flight comparison on local Mac
#   sh speed-guard.sh shared <reference-build-URL> # run both local flight check and remote fixed-view guard
ENGINE_TOOLS_DIR="$(cd "$(dirname "$0")" && pwd)"
NAME="${GUARD_NAME:-guard}"
TOOLS="${GUARD_TOOLS_DIR:?GUARD_TOOLS_DIR is required}"
ROOT="${GUARD_ROOT:?GUARD_ROOT is required}"
SUBCMD="${GUARD_SUBCOMMAND_SCRIPT:-$TOOLS/guard.sh}"
RUNNER="${GUARD_RUNNER:-$TOOLS/runner.sh}"
PREFIX="${GUARD_RUNNER_PREFIX:-RUNNER}"
FLIGHT_SCRIPT="${GUARD_FLIGHT_SCRIPT:-city-flight.cjs}"
MEASURE_SCRIPT="${GUARD_MEASURE_SCRIPT:-guard.cjs}"
COMPARE_SCRIPT="${GUARD_COMPARE_SCRIPT:-$TOOLS/guard-compare.cjs}"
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
      "$RUNNER" "$FLIGHT_SCRIPT" --chrome --guard "$2"
    ;;
  '' | keep) ;;
  *)
    echo "usage: $NAME.sh [keep | m1 <reference-build-URL> | shared <reference-build-URL>]" >&2
    exit 2
    ;;
esac

HOST="${GUARD_HOST:?GUARD_HOST is required for fixed-view measurement}"
if [ -n "${GUARD_HOST_FALLBACK:-}" ]; then
  ssh -o ConnectTimeout=8 -o BatchMode=yes "$HOST" true 2>/dev/null || HOST="$GUARD_HOST_FALLBACK"
fi
RUNNER_WORK_DIR="$WORK_DIR" . "$ENGINE_TOOLS_DIR/turns.sh"
held=$(ssh -o ConnectTimeout=8 -o BatchMode=yes "$HOST" "$SWEEP; for i in 1 2 3; do mkdir ~/$WORK_DIR/turn-\$i 2>/dev/null && printf '%s ' \$i; done") || {
  echo "$NAME: the second Mac cannot be reached, and nothing is measured anywhere else"
  exit 2
}
fresh=
release() {
  [ -n "$fresh" ] && kill "$fresh" 2>/dev/null
  fresh=
  [ -n "$held" ] && ssh -o BatchMode=yes "$HOST" "for i in $held; do rmdir ~/$WORK_DIR/turn-\$i 2>/dev/null; done"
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
node "$COMPARE_SCRIPT" "$OUT_YAML" "$BASELINE" "${1:-}"
