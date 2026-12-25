#!/bin/sh
# Generic photo-statistics look guard runner: dispatches a world's look-guard capture script through its runner,
# then compares the resulting look.yaml against the world's YAML baseline (or updates it with `keep`).
# Configured by LOOK_* environment variables passed by a world's thin wrapper script.
#
#   sh look-guard.sh [keep | --strict | compare <reference-URL>] [--land=<id>] [--only=<substr>] [--lands-only | --scenes-only]
set -eu
NAME="${LOOK_NAME:-look-guard}"
TOOLS="${LOOK_TOOLS_DIR:?LOOK_TOOLS_DIR is required}"
ROOT="${LOOK_ROOT:?LOOK_ROOT is required}"
REPO="${LOOK_REPO:-$ROOT}"
SLOT="${LOOK_SLOT:-look-guard}"
PORT="${LOOK_PORT:-8798}"
OUT="${LOOK_OUT:?LOOK_OUT is required}"
RUNNER="${LOOK_RUNNER:-$TOOLS/runner.sh}"
PREFIX="${LOOK_RUNNER_PREFIX:-RUNNER}"
MEASURE_SCRIPT="${LOOK_MEASURE_SCRIPT:-look-guard.cjs}"
COMPARE_SCRIPT="${LOOK_COMPARE_SCRIPT:-$TOOLS/look-guard-compare.cjs}"
BASELINE="${LOOK_BASELINE:-$TOOLS/look-baseline.yaml}"

MODE=""
BASE2="${LOOK_BASE2:-}"
FILTERS=""

while [ "$#" -gt 0 ]; do
  case "$1" in
    keep | --strict)
      MODE="$1"
      shift
      ;;
    compare)
      [ "$#" -ge 2 ] || {
        echo "usage: $NAME.sh compare <reference-URL> [--land=<id>] [--only=<substr>]" >&2
        exit 2
      }
      BASE2="$2"
      shift 2
      ;;
    --land=* | --only=* | --lands-only | --scenes-only)
      FILTERS="$FILTERS $1"
      shift
      ;;
    *)
      echo "usage: $NAME.sh [keep | --strict | compare <reference-URL>] [--land=<id>] [--only=<substr>] [--lands-only | --scenes-only]" >&2
      exit 2
      ;;
  esac
done

COMMIT="$(git -C "$REPO" log -1 --format=%h)$([ -n "$(git -C "$REPO" status --porcelain src)" ] && echo '+uncommitted' || true)"

# shellcheck disable=SC2086
env \
  "${PREFIX}_KIND=look" \
  "${PREFIX}_SLOT=$SLOT" \
  "${PREFIX}_PORT=$PORT" \
  "${PREFIX}_REPO=$REPO" \
  "${PREFIX}_BASE2=$BASE2" \
  "$RUNNER" "$MEASURE_SCRIPT" "$COMMIT" $FILTERS

node "$COMPARE_SCRIPT" "$OUT/look.yaml" "$BASELINE" "$MODE"
