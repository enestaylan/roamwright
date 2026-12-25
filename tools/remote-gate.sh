#!/bin/sh
# Holds ~/<RUNNER_WORK_DIR>/turn-gate/<token> on a remote runner host for the lifetime of a local PID, renicing any
# already-running non-priority turns there so priority work gets the CPU cores.
#
#   sh remote-gate.sh <owner-pid> <token>
#
# Prints "READY" on stdout once the remote hold is written and running non-priority turns have been reniced. Releases the
# remote hold as soon as <owner-pid> exits, on HUP/INT/TERM, if SSH disconnects (turns.sh WATCH_PARENT), or once nothing has
# come from here for RUNNER_GATE_SILENCE seconds: this Mac says a line at every poll, since one that sleeps or loses its
# network closes nothing, and the remote sshd may stand on for hours. Exits 255 then, as ssh does for a lost link.
#
# Configuration (matching remote-runner.sh):
#   RUNNER_HOST, RUNNER_HOST_FALLBACK, RUNNER_WORK_DIR, RUNNER_WATCH_POLL
#   RUNNER_GATE_POLL      seconds between two looks at <owner-pid>, and two lines (default 1)
#   RUNNER_GATE_SILENCE   whole seconds of silence that end the hold (default 75)
set -u
TOOLS_DIR=$(cd "$(dirname "$0")" && pwd)
. "$TOOLS_DIR/remote-host.sh"
[ $# -ge 2 ] || {
  sed -n '4p' "$0" >&2
  exit 2
}
OWNER_PID=$1
TOKEN=$2
case "$OWNER_PID" in
  '' | 0 | *[!0-9]*)
    echo "remote-gate: invalid owner pid '$OWNER_PID'" >&2
    exit 2
    ;;
esac
remote_slot_ok "$TOKEN" || {
  echo "remote-gate: invalid token '$TOKEN' (use letters, digits, ., _, -)" >&2
  exit 2
}
WORK_DIR=${RUNNER_WORK_DIR:-roamwright-work}
HOST=${RUNNER_HOST:-}
HOST_FALLBACK=${RUNNER_HOST_FALLBACK:-}
POLL=${RUNNER_GATE_POLL:-1}
SILENCE=${RUNNER_GATE_SILENCE:-75}
[ -n "$HOST" ] || {
  echo "remote-gate: RUNNER_HOST is required" >&2
  exit 2
}
HOST=$(remote_host "$HOST" "$HOST_FALLBACK") || exit 1
RUNNER_WORK_DIR=$WORK_DIR RUNNER_PRIORITY=1 . "$TOOLS_DIR/turns.sh"

TMP=$(mktemp -d "${TMPDIR:-/tmp}/rw-gate.XXXXXX") || exit 1
FIFO="$TMP/in"
mkfifo "$FIFO" || {
  rm -rf "$TMP"
  exit 1
}

FEEDER=
SSH_PID=
_done=0
cleanup() {
  [ "$_done" = 1 ] && return 0
  _done=1
  if [ -n "$FEEDER" ]; then
    kill "$FEEDER" 2>/dev/null || true
    wait "$FEEDER" 2>/dev/null || true
  fi
  if [ -n "$SSH_PID" ]; then
    # Closing the FIFO delivers EOF to the remote reader, letting its EXIT trap remove turn-gate/<token> cleanly.
    i=0
    while [ "$i" -lt 20 ] && kill -0 "$SSH_PID" 2>/dev/null; do
      sleep 0.1
      i=$((i + 1))
    done
    kill "$SSH_PID" 2>/dev/null || true
    wait "$SSH_PID" 2>/dev/null || true
  fi
  rm -rf "$TMP"
}
trap 'cleanup' EXIT
trap 'cleanup; exit 129' HUP
trap 'cleanup; exit 130' INT
trap 'cleanup; exit 143' TERM

(
  # Say a line at every poll until the owner PID exits, then close the FIFO so the remote side gets EOF and cleans up.
  exec >"$FIFO"
  while kill -0 "$OWNER_PID" 2>/dev/null; do
    echo || exit 0
    sleep "$POLL"
  done
) </dev/null 2>/dev/null &
FEEDER=$!

ssh -o BatchMode=yes -o ConnectTimeout=8 "$HOST" "
  _rg_file=~/$WORK_DIR/turn-gate/$TOKEN
  _rg_done=0
  _rg_renicer=
  _rg_clean() {
    [ \"\$_rg_done\" = 1 ] && return 0
    _rg_done=1
    [ -n \"\$_rg_renicer\" ] && kill \"\$_rg_renicer\" 2>/dev/null || true
    $STOP_WATCH
    p=; [ -f \"\$_rg_file\" ] && read -r p _ <\"\$_rg_file\" 2>/dev/null
    [ \"\$p\" = \"\$\$\" ] && rm -f \"\$_rg_file\"
    rmdir ~/$WORK_DIR/turn-gate 2>/dev/null || true
    $GATE_RENICE
  }
  trap '_rg_clean' EXIT
  trap '_rg_clean; exit 129' HUP
  trap '_rg_clean; exit 130' INT
  trap '_rg_clean; exit 143' TERM
  $WATCH_PARENT
  $SWEEP
  # another run's SWEEP may take the empty folder away between the two
  _rg_tries=0
  until { mkdir -p ~/$WORK_DIR/turn-gate && printf '%s %s\n' \$\$ \"\$(hostname -s)\" >\"\$_rg_file\"; } 2>/dev/null; do
    _rg_tries=\$((_rg_tries + 1))
    [ \$_rg_tries -lt 50 ] || exit 1
    sleep 0.1
  done
  $GATE_RENICE
  (while sleep ${RUNNER_GATE_RENICE_POLL:-5}; do $GATE_RENICE; done) </dev/null >/dev/null 2>&1 &
  _rg_renicer=\$!
  echo READY
  _rg_heard=\$SECONDS
  while read -t $SILENCE _rg_line; do _rg_heard=\$SECONDS; done
  [ \$((SECONDS - _rg_heard)) -lt $SILENCE ] || exit 255
" <"$FIFO" &
SSH_PID=$!

wait "$SSH_PID"
rc=$?
cleanup
exit "$rc"
