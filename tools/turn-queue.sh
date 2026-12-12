# A first-come-first-served turn on this Mac, shared by every tool that measures here (sourced by remote-runner.sh,
# ios-sim.sh and a world's batch scripts). The turn is the directory <dir> (made atomically by mkdir, so a tool that only
# checks `[ -d <dir> ]` still sees it), holding the holder's process id in <dir>/pid. Waiters queue in <dir>.queue/ by
# ticket (<arrival time>-<pid>): only the oldest live ticket may take the turn, so a waiter is never overtaken by one that
# came later, however their polls fall. A holder or a waiter whose process has ended is swept at once; a live holder keeps
# the turn however long it runs. A turn with no pid file (taken by an older tool) is freed after 20 minutes, as before.
#
#   . <engine>/tools/turn-queue.sh
#   turn_take <dir> [most seconds, default 1800] [busy command]   # 0 holding the turn, 2 if it did not come in time
#   turn_give <dir>
#
# The busy command, when given, must also be false before the turn is taken (another kind of work this Mac is doing).
# TURN_HOLDER names the holder's pid when it is not this shell ($$), e.g. a batch's parent.
# TURN_POLL sets the seconds between looks (default 2).
# A caller whose own process, or one of its parents, already holds the turn goes on inside that turn (turn_take returns 0
# at once and sets TURN_NESTED=1; its turn_give then leaves the turn to the holder) rather than queue behind itself.

_turn_now() { perl -MTime::HiRes=time -e 'printf "%017.6f", time'; }

_turn_alive() { [ -n "$1" ] && kill -0 "$1" 2>/dev/null; }

# A turn named by a bare or relative name lives under $TMPDIR, never in the caller's folder: a turn named `sim` once left
# sim/pid in a checkout, which stopped its ship.
# Each ticket, and the turn's `for` file while it is held, names the folder the work is for (TURN_FOR, else the caller's own
# folder), so a dashboard can tell a worktree that waits for the turn, or holds it, from one where nothing happens.
_turn_path() {
  case $1 in
    /*) echo "$1" ;;
    *) echo "${TMPDIR:-/tmp}/$1" ;;
  esac
}

# 0 when process $2 is process $1 or one of its parents
_turn_within() {
  _turn_p=$1
  while [ -n "$_turn_p" ] && [ "$_turn_p" -gt 1 ]; do
    [ "$_turn_p" = "$2" ] && return 0
    _turn_p=$(ps -o ppid= -p "$_turn_p" 2>/dev/null | tr -d ' ')
  done
  return 1
}

_turn_sweep() {
  for _turn_ticket in "$1.queue"/*; do
    [ -e "$_turn_ticket" ] || continue
    _turn_alive "${_turn_ticket##*-}" || rm -f "$_turn_ticket"
  done
  [ -d "$1" ] || return 0
  _turn_pid=$(cat "$1/pid" 2>/dev/null)
  if [ -n "$_turn_pid" ]; then
    _turn_alive "$_turn_pid" || {
      rm -f "$1/pid" "$1/for"
      rmdir "$1" 2>/dev/null
    }
  else
    find "$1" -maxdepth 0 -mmin +20 -exec rmdir {} \; 2>/dev/null
  fi
  return 0
}

turn_take() {
  _turn_dir=$(_turn_path "$1")
  _turn_most=${2:-1800}
  _turn_busy=${3:-}
  _turn_me=${TURN_HOLDER:-$$}
  TURN_NESTED=
  _turn_held=$(cat "$_turn_dir/pid" 2>/dev/null)
  if _turn_alive "$_turn_held" && _turn_within "$_turn_me" "$_turn_held"; then
    TURN_NESTED=1
    return 0
  fi
  mkdir -p "$_turn_dir.queue"
  _turn_mine="$_turn_dir.queue/$(_turn_now)-$_turn_me"
  _turn_for=${TURN_FOR:-$PWD}
  echo "$_turn_for" >"$_turn_mine"
  _turn_start=$(date +%s)
  while :; do
    _turn_sweep "$_turn_dir"
    [ -e "$_turn_mine" ] || echo "$_turn_for" >"$_turn_mine" # swept by a mistaken sweep: keep the place
    _turn_first=$(ls "$_turn_dir.queue" 2>/dev/null | sort | head -1)
    if [ "$_turn_dir.queue/$_turn_first" = "$_turn_mine" ] && { [ -z "$_turn_busy" ] || ! eval "$_turn_busy"; } &&
      mkdir "$_turn_dir" 2>/dev/null; then
      echo "$_turn_me" >"$_turn_dir/pid"
      echo "$_turn_for" >"$_turn_dir/for"
      rm -f "$_turn_mine"
      return 0
    fi
    [ $(($(date +%s) - _turn_start)) -lt "$_turn_most" ] || {
      rm -f "$_turn_mine"
      return 2
    }
    sleep "${TURN_POLL:-2}"
  done
}

turn_give() {
  [ -z "${TURN_NESTED:-}" ] || return 0
  _turn_gone=$(_turn_path "$1")
  rm -f "$_turn_gone/pid" "$_turn_gone/for"
  rmdir "$_turn_gone" 2>/dev/null || true
}

# How many wait ahead of a new waiter (for a caller's message).
turn_ahead() {
  _turn_ahead=$(_turn_path "$1")
  _turn_sweep "$_turn_ahead"
  ls "$_turn_ahead.queue" 2>/dev/null | grep -c . || true
}
