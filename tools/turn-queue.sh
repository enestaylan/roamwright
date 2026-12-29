# A first-come-first-served turn on this Mac, shared by every tool that measures here (sourced by remote-runner.sh,
# ios-sim.sh and a world's batch scripts). The turn is the directory <dir> (made atomically by mkdir, so a tool that only
# checks `[ -d <dir> ]` still sees it), holding the holder's process id in <dir>/pid. Waiters queue in <dir>.queue/ by
# ticket (<arrival time>-<pid>): only the oldest live ticket may take the turn, so a waiter is never overtaken by one that
# came later, however their polls fall. A holder or a waiter whose process has ended is swept at once with a one-line
# notice on stderr; a live holder keeps the turn however long it runs. A turn with no pid file (taken by an older tool)
# is freed after 20 minutes, as before. A waiter that hangs in what it asks elsewhere lives on and takes nothing: one that has seen
# the turn free for thirty looks in a row (TURN_STANDS; a minute) takes the tickets before its own away. Who looks again has its
# place back at once, as a waiter writes its ticket anew when it is gone.
#
#   . <engine>/tools/turn-queue.sh
#   turn_take <dir> [most seconds, default 1800] [busy command]   # 0 holding the turn, 2 if it did not come in time: a priority
#                                                                 # caller's whole wait, any other's while the line stands
#                                                                 # (nobody takes the turn or gives it back)
#   turn_give <dir>
#   turn_held <dir>                                               # 0 when a live holder holds <dir> (sweeps dead first)
#   turn_priority_waiting <dir>                                   # 0 when a live priority waiter (TURN_PRIORITY) or active gate is present
#   turn_yield <dir> [most seconds] [busy command] [quiet...]     # yield held turn to queued priority waiters or active gate, keeping place
#   turn_run_yielding <dir> <most seconds> <busy command> <quiet> <command...>
#                                                                 # run a command in a held turn; a priority waiter or gate stops it
#                                                                 # at once, it yields (keeping place) and runs again from the start
#   gate_held <dir[:dir...]>                                      # 0 when a live marker (a file holding a pid) is in one of them;
#                                                                 # sweeps the dead, but a file named pid: that is a lock its owner minds
#   gate_wait <dir> [label]                                       # wait while a gate holds <dir> (no-op with TURN_PRIORITY; never times out)
#   gate_renice_local <turn-dir> [jobs-dir] [nice]                # renice running non-priority local turn + registered job trees (default +15)
#   job_try <dir> <slots> [place]                                 # 0 holding one of <slots> places for heavy work here; 1 not yet:
#                                                                 # the caller keeps its place in the line and asks again. With
#                                                                 # <place> the slots are that place's, all in one line
#   job_first <dir>                                               # 0 when the caller, who asked before, is the first of the line
#   job_give <dir>                                                # gives the place back, or leaves the line
#   quiet_take <file> [pid]                                       # atomically writes holder pid into a quiet lock file
#   quiet_held <file>                                             # 0 when held by a live holder (sweeps dead with notice)
#   quiet_give <file> [pid]                                       # removes <file> unless another live holder owns it
#   quiet_pause <state-dir> <most seconds> <holder pid> <pid...>  # SIGSTOPs exactly these processes for a quiet measurement
#   quiet_resume <state-dir>                                      # SIGCONTs every process quiet_pause stopped
#
# The busy command, when given, must also be false before the turn is taken (another kind of work this Mac is doing).
# TURN_HOLDER names the holder's pid when it is not this shell ($$), e.g. a batch's parent.
# TURN_POLL sets the seconds between looks (default 2).
# TURN_PRIORITY, when non-empty, puts the caller ahead of normal waiters (prefix 0- sorted in the C locale) so urgent runs
# take the next turn without interrupting a live holder; multiple priority waiters still go first-come.
# TURN_SINCE, in epoch seconds, asks from an earlier moment than now: the parts of a gate go by when its lane was handed back.
# TURN_ELSEWHERE, a command, is asked every few looks of a wait: once it is true the work can go elsewhere, and turn_take
# leaves the line and returns 3. It may set TURN_ELSEWHERE_SEEN to what it saw there: while that changes, the line moves.
# A caller whose own process, or one of its parents, already holds the turn goes on inside that turn (turn_take returns 0
# at once and sets TURN_NESTED=1; its turn_give then leaves the turn to the holder) rather than queue behind itself.

_turn_now() { perl -MTime::HiRes=time -e 'printf "%017.6f", time'; }

_turn_since() { if [ -n "${TURN_SINCE:-}" ]; then printf '%017.6f' "$TURN_SINCE"; else _turn_now; fi; }

_turn_alive() {
  case ${1:-} in
    '' | 0 | *[!0-9]*) return 1 ;;
  esac
  kill -0 "$1" 2>/dev/null
}

_turn_read_pid() {
  _turn_rp=
  [ -f "$1" ] && read -r _turn_rp _ <"$1" 2>/dev/null || true
  printf '%s' "$_turn_rp"
}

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
    _turn_tpid=${_turn_ticket##*-}
    if ! _turn_alive "$_turn_tpid"; then
      rm "$_turn_ticket" 2>/dev/null && echo "removed a stale $_turn_ticket left by pid $_turn_tpid" >&2
    fi
  done
  [ -d "$1" ] || return 0
  _turn_pid=$(_turn_read_pid "$1/pid")
  if [ -n "$_turn_pid" ]; then
    if ! _turn_alive "$_turn_pid"; then
      if [ "$(_turn_read_pid "$1/pid")" = "$_turn_pid" ]; then
        rm -f "$1/pid" "$1/for" "$1/kind"
        rmdir "$1" 2>/dev/null && echo "removed a stale $1 left by pid $_turn_pid" >&2
      fi
    fi
  else
    if [ -n "$(find "$1" -maxdepth 0 -mmin +20 2>/dev/null)" ]; then
      rmdir "$1" 2>/dev/null && echo "removed a stale $1 left by pid unknown" >&2
    fi
  fi
  return 0
}

turn_held() {
  _turn_check=$(_turn_path "$1")
  _turn_sweep "$_turn_check"
  [ -d "$_turn_check" ]
}

# 0 when any live gate marker file exists in <dir> (sweeps dead or >20 min unowned markers with a notice on stderr).
gate_held() {
  _gate_live=0
  _gate_ifs=$IFS
  IFS=:
  for _gate_dir in ${1:-}; do
    IFS=$_gate_ifs
    _gate_look "$_gate_dir"
  done
  IFS=$_gate_ifs
  [ "$_gate_live" = 1 ]
}

_gate_look() {
  for _gate_f in "$1"/*; do
    [ -f "$_gate_f" ] || continue
    _gate_pid=$(_turn_read_pid "$_gate_f")
    if [ -n "$_gate_pid" ]; then
      if _turn_alive "$_gate_pid"; then
        _gate_live=1
      elif [ "${_gate_f##*/}" = pid ]; then
        continue
      elif [ "$(_turn_read_pid "$_gate_f")" = "$_gate_pid" ] && rm "$_gate_f" 2>/dev/null; then
        echo "removed a stale $_gate_f left by pid $_gate_pid" >&2
      fi
    elif [ -n "$(find "$_gate_f" -maxdepth 0 -mmin +20 2>/dev/null)" ]; then
      rm "$_gate_f" 2>/dev/null && echo "removed a stale $_gate_f left by pid unknown" >&2
    else
      _gate_live=1
    fi
  done
}

# turn_nap: between two looks at a line or at a run. Each look starts several processes, and thirty waiting at once took three cores:
# who has waited half a minute looks every six seconds, a priority turn always every two.
turn_nap() {
  _turn_naps=$((${_turn_naps:-0} + 1))
  if [ -n "${TURN_POLL:-}${TURN_PRIORITY:-}" ] || [ "$_turn_naps" -le 15 ]; then sleep "${TURN_POLL:-2}"; else sleep 6; fi
}

# Non-priority callers wait while a live gate holds <dir> without timing out, logging wait and resume notices to stderr.
gate_wait() {
  [ -z "${TURN_PRIORITY:-}" ] || return 0
  _gw_dir=${1:-}
  _gw_label=${2:-${TURN_LABEL:-turn}}
  [ -n "$_gw_dir" ] || return 0
  gate_held "$_gw_dir" || return 0
  _gw_began=$(date +%s)
  echo "$_gw_label: waiting for a running gate to finish" >&2
  while gate_held "$_gw_dir"; do
    turn_nap
  done
  _gw_waited=$(($(date +%s) - _gw_began))
  echo "$_gw_label: waited ${_gw_waited} s for a running gate; resuming" >&2
  return 0
}

_turn_renice_tree() {
  _rt_root=$1
  _rt_nice=${2:-15}
  _turn_alive "$_rt_root" || return 0
  _rt_pids=$(ps -Ao pid=,ppid= 2>/dev/null | awk -v r="$_rt_root" '{ par[$1] = $2; a[++n] = $1 } END { print r; for (i = 1; i <= n; i++) { x = a[i]; if (x == r) continue; c = x; while (c > 1) { if (c == r) { print x; break } c = par[c] } } }')
  for _rt_p in $_rt_pids; do
    [ "$_rt_p" = "$$" ] || renice "+$_rt_nice" -p "$_rt_p" >/dev/null 2>&1 || true
  done
}

# Renice running non-priority local turn holder (if any) and every registered local job in <jobs-dir> (sweeping dead files).
gate_renice_local() {
  _gr_turn=${1:-}
  _gr_jobs=${2:-}
  _gr_nice=${3:-15}
  if [ -n "$_gr_turn" ]; then
    _gr_tpath=$(_turn_path "$_gr_turn")
    _turn_sweep "$_gr_tpath"
    if [ -d "$_gr_tpath" ] && [ "$(cat "$_gr_tpath/kind" 2>/dev/null)" != priority ]; then
      _gr_tp=$(_turn_read_pid "$_gr_tpath/pid")
      [ -z "$_gr_tp" ] || _turn_renice_tree "$_gr_tp" "$_gr_nice"
    fi
  fi
  if [ -n "$_gr_jobs" ] && [ -d "$_gr_jobs" ]; then
    for _gr_f in "$_gr_jobs"/*; do
      [ -f "$_gr_f" ] || continue
      _gr_p=$(_turn_read_pid "$_gr_f")
      if [ -n "$_gr_p" ] && _turn_alive "$_gr_p"; then
        _turn_renice_tree "$_gr_p" "$_gr_nice"
      else
        rm -f "$_gr_f" 2>/dev/null || true
      fi
    done
  fi
  return 0
}

quiet_take() {
  _quiet_file=$1
  _quiet_me=${2:-${TURN_HOLDER:-$$}}
  mkdir -p "$(dirname "$_quiet_file")"
  _quiet_tmp="$_quiet_file.tmp.$$"
  printf '%s\n' "$_quiet_me" >"$_quiet_tmp" && mv -f "$_quiet_tmp" "$_quiet_file"
}

quiet_held() {
  _quiet_file=$1
  [ -e "$_quiet_file" ] || return 1
  _quiet_pid=$(_turn_read_pid "$_quiet_file")
  if [ -n "$_quiet_pid" ]; then
    if _turn_alive "$_quiet_pid"; then
      return 0
    fi
    if [ "$(_turn_read_pid "$_quiet_file")" = "$_quiet_pid" ] && rm "$_quiet_file" 2>/dev/null; then
      echo "removed a stale $_quiet_file left by pid $_quiet_pid" >&2
    fi
    return 1
  fi
  if [ -n "$(find "$_quiet_file" -maxdepth 0 -mmin +20 2>/dev/null)" ]; then
    rm "$_quiet_file" 2>/dev/null && echo "removed a stale $_quiet_file left by pid unknown" >&2
    return 1
  fi
  return 0
}

quiet_give() {
  _quiet_file=$1
  _quiet_me=${2:-${TURN_HOLDER:-$$}}
  [ -e "$_quiet_file" ] || return 0
  _quiet_cur=$(_turn_read_pid "$_quiet_file")
  if [ -n "$_quiet_cur" ] && [ "$_quiet_cur" != "$_quiet_me" ] && _turn_alive "$_quiet_cur"; then
    return 0
  fi
  rm -f "$_quiet_file"
}

# _turn_pass <queue folder> <own ticket> [place]: for a look that finds a place free and an earlier ticket in the line. A ticket's
# second line may name the one place it waits for: one that waits for another is not in the way.
_turn_pass() {
  _turn_stood=$((${_turn_stood:-0} + 1))
  [ "$_turn_stood" -ge "${TURN_STANDS:-30}" ] || return 0
  _turn_stood=0
  for _turn_ahead in $(ls "$1" 2>/dev/null | LC_ALL=C sort); do
    [ "$1/$_turn_ahead" != "$2" ] || break
    case "$(sed -n 2p "$1/$_turn_ahead" 2>/dev/null)" in '' | "${3:-}") rm -f "$1/$_turn_ahead" ;; esac
  done
}

# 0 when the caller's ticket is the first of the line
_turn_first() { [ "$_turn_dir.queue/$(ls "$_turn_dir.queue" 2>/dev/null | LC_ALL=C sort | head -1)" = "$_turn_mine" ]; }

turn_take() {
  _turn_dir=$(_turn_path "$1")
  _turn_most=${2:-1800}
  _turn_busy=${3:-}
  _turn_me=${TURN_HOLDER:-$$}
  TURN_NESTED=
  _turn_held=$(_turn_read_pid "$_turn_dir/pid")
  if _turn_alive "$_turn_held" && _turn_within "$_turn_me" "$_turn_held"; then
    TURN_NESTED=1
    return 0
  fi
  mkdir -p "$_turn_dir.queue"
  _turn_prefix=
  [ -z "${TURN_PRIORITY:-}" ] || _turn_prefix="0-"
  _turn_at=${TURN_REQUEUE_AT:-$(_turn_since)}
  TURN_REQUEUE_AT=
  _turn_mine="$_turn_dir.queue/${_turn_prefix}${_turn_at}-$_turn_me"
  _turn_for=${TURN_FOR:-$PWD}
  echo "$_turn_for" >"$_turn_mine"
  _turn_start=$(date +%s)
  _turn_look=$_turn_start
  _turn_saw=
  _turn_gw_began=
  _turn_looks=0
  while :; do
    _turn_looks=$((_turn_looks + 1))
    if [ -n "${TURN_ELSEWHERE:-}" ] && [ $((_turn_looks % 5)) = 0 ] && eval "$TURN_ELSEWHERE"; then
      rm -f "$_turn_mine"
      return 3
    fi
    _turn_sweep "$_turn_dir"
    [ -e "$_turn_mine" ] || echo "$_turn_for" >"$_turn_mine" # swept by a mistaken sweep: keep the place
    if [ -z "${TURN_PRIORITY:-}" ] && [ -n "${TURN_GATE_DIR:-}" ] && gate_held "$TURN_GATE_DIR"; then
      if [ -z "$_turn_gw_began" ]; then
        _turn_gw_began=$(date +%s)
        echo "${TURN_LABEL:-turn}: waiting for a running gate to finish" >&2
      fi
      turn_nap
      continue
    fi
    if [ -n "$_turn_gw_began" ]; then
      _turn_gw_now=$(date +%s)
      _turn_gw_dur=$((_turn_gw_now - _turn_gw_began))
      _turn_start=$((_turn_start + _turn_gw_dur))
      echo "${TURN_LABEL:-turn}: waited ${_turn_gw_dur} s for a running gate; resuming" >&2
      _turn_gw_began=
    fi
    # first in the line before the turn is taken and still once it is: a priority caller may have come between the two looks
    if _turn_first && { [ -z "$_turn_busy" ] || ! eval "$_turn_busy"; } && mkdir "$_turn_dir" 2>/dev/null &&
      { _turn_first || ! rmdir "$_turn_dir"; }; then
      echo "$_turn_me" >"$_turn_dir/pid"
      echo "$_turn_for" >"$_turn_dir/for"
      if [ -n "${TURN_PRIORITY:-}" ]; then echo priority; else echo normal; fi >"$_turn_dir/kind"
      rm -f "$_turn_mine"
      TURN_ACQUIRED_AT=$_turn_at
      return 0
    fi
    if [ -d "$_turn_dir" ] || _turn_first || { [ -n "$_turn_busy" ] && eval "$_turn_busy"; }; then
      _turn_stood=0
    else
      _turn_pass "$_turn_dir.queue" "$_turn_mine"
    fi
    _turn_before=$_turn_look
    _turn_look=$(date +%s)
    # a line that moves is waited for, and a Mac that slept has not stood
    if [ -z "${TURN_PRIORITY:-}" ]; then
      _turn_sees="$(_turn_read_pid "$_turn_dir/pid") ${TURN_ELSEWHERE_SEEN:-}"
      [ "$_turn_sees" = "$_turn_saw" ] && [ $((_turn_look - _turn_before)) -lt 60 ] || _turn_start=$_turn_look
      _turn_saw=$_turn_sees
    fi
    [ $((_turn_look - _turn_start)) -lt "$_turn_most" ] || {
      rm -f "$_turn_mine"
      return 2
    }
    turn_nap
  done
}

turn_give() {
  [ -z "${TURN_NESTED:-}" ] || return 0
  _turn_gone=$(_turn_path "$1")
  _turn_cur=$(_turn_read_pid "$_turn_gone/pid")
  if [ -n "$_turn_cur" ] && [ "$_turn_cur" != "${TURN_HOLDER:-$$}" ] && _turn_alive "$_turn_cur"; then
    return 0
  fi
  rm -f "$_turn_gone/pid" "$_turn_gone/for" "$_turn_gone/kind"
  rmdir "$_turn_gone" 2>/dev/null || true
}

# Heavy work (a build, a lint, a unit suite) shares this Mac by a count: <dir>/run/ holds a file for each job at work, named
# by its pid, and <dir>.queue/ the line, as a turn's. Only the first of the line may start, a priority caller before any
# other; it counts only the priority jobs at work, so it never waits for a normal one to end. A caller inside a job at work
# goes on in its place (JOB_NESTED=1). JOB_RANK (1 to 9) puts a caller after the priority ones and before those with none. One
# line can serve several places (two Macs, say): the first of the line asks for each and takes the one that is free.
job_first() { [ "$(_turn_path "$1").queue/$(ls "$(_turn_path "$1").queue" 2>/dev/null | LC_ALL=C sort | head -1)" = "${_job_mine:-}" ]; }

job_try() {
  _job_dir=$(_turn_path "$1")
  _job_me=${TURN_HOLDER:-$$}
  JOB_NESTED=
  mkdir -p "$_job_dir/run" "$_job_dir.queue"
  _job_n=0
  for _job_f in "$_job_dir/run"/*; do
    [ -f "$_job_f" ] || continue
    _job_pid=${_job_f##*/}
    _turn_alive "$_job_pid" || {
      rm -f "$_job_f"
      continue
    }
    if _turn_within "$_job_me" "$_job_pid"; then
      JOB_NESTED=1
      return 0
    fi
    read -r _job_kind _job_place 2>/dev/null <"$_job_f" || continue
    [ "${_job_place:-}" = "${3:-}" ] || continue
    [ -n "${TURN_PRIORITY:-}" ] && [ "$_job_kind" != priority ] || _job_n=$((_job_n + 1))
  done
  _job_rank=${JOB_RANK:+$JOB_RANK-}
  [ -z "${TURN_PRIORITY:-}" ] || _job_rank=0-
  _job_mine=${_job_mine:-"$_job_dir.queue/$_job_rank$(_turn_since)-$_job_me"}
  [ -e "$_job_mine" ] || echo "${TURN_FOR:-$PWD}" >"$_job_mine"
  for _job_f in "$_job_dir.queue"/*; do
    _turn_alive "${_job_f##*-}" || rm -f "$_job_f"
  done
  [ "$_job_n" -lt "$2" ] || {
    _turn_stood=0
    return 1
  }
  job_first "$1" || {
    _turn_pass "$_job_dir.queue" "$_job_mine" "${3:-}"
    return 1
  }
  echo "$(if [ -n "${TURN_PRIORITY:-}" ]; then echo priority; else echo normal; fi)${3:+ $3}" >"$_job_dir/run/$_job_me"
  rm -f "$_job_mine"
  _job_mine=
}

job_give() {
  [ -z "${JOB_NESTED:-}" ] || return 0
  [ -z "${_job_mine:-}" ] || rm -f "$_job_mine"
  _job_mine=
  rm -f "$(_turn_path "$1")/run/${TURN_HOLDER:-$$}"
}

# How many wait ahead of a new waiter (for a caller's message).
turn_ahead() {
  _turn_ahead=$(_turn_path "$1")
  _turn_sweep "$_turn_ahead"
  if [ -n "${TURN_PRIORITY:-}" ]; then
    ls "$_turn_ahead.queue" 2>/dev/null | grep -c '^0-' || true
  else
    ls "$_turn_ahead.queue" 2>/dev/null | grep -c . || true
  fi
}

# 0 when a live priority waiter (TURN_PRIORITY, prefix 0-) is queued for <dir> or a live gate holds TURN_GATE_DIR.
turn_priority_waiting() {
  _turn_pw=$(_turn_path "$1")
  _turn_sweep "$_turn_pw"
  if [ -n "${TURN_GATE_DIR:-}" ] && gate_held "$TURN_GATE_DIR"; then
    return 0
  fi
  [ -d "$_turn_pw.queue" ] || return 1
  for _turn_pt in "$_turn_pw.queue"/0-*; do
    [ -e "$_turn_pt" ] && return 0
  done
  return 1
}

# Release a held turn (and any quiet lock files) between runs of a batch when a priority waiter is queued, then
# re-queue with the original arrival timestamp so this holder keeps its place ahead of later non-priority waiters.
# Nested holders and priority holders never yield.
turn_yield() {
  [ -z "${TURN_NESTED:-}" ] || return 0
  [ -z "${TURN_PRIORITY:-}" ] || return 0
  _turn_ydir=$(_turn_path "$1")
  _turn_ymost=${2:-1800}
  _turn_ybusy=${3:-}
  if [ $# -ge 3 ]; then
    shift 3
  else
    shift $#
  fi
  turn_priority_waiting "$_turn_ydir" || return 0
  _turn_yme=${TURN_HOLDER:-$$}
  _turn_yat=${TURN_ACQUIRED_AT:-$(_turn_now)}
  _turn_yfor=${TURN_FOR:-$PWD}
  mkdir -p "$_turn_ydir.queue"
  # Place the re-queue ticket before releasing the turn so no normal waiter can slip ahead even if the priority
  # waiter finishes before turn_take starts polling.
  echo "$_turn_yfor" >"$_turn_ydir.queue/${_turn_yat}-$_turn_yme"
  for _turn_yq in "$@"; do
    [ -n "$_turn_yq" ] && quiet_give "$_turn_yq" "$_turn_yme"
  done
  turn_give "$_turn_ydir"
  TURN_REQUEUE_AT=$_turn_yat
  turn_take "$_turn_ydir" "$_turn_ymost" "$_turn_ybusy" || return $?
  for _turn_yq in "$@"; do
    [ -n "$_turn_yq" ] && quiet_take "$_turn_yq" "$_turn_yme"
  done
  return 0
}

# Stops a process and every process under it: TERM to the process first (its trap is then pending), then to its descendants
# (so a foreground child such as a long sleep ends and the trap runs); waits up to 10 s for it to end, then KILLs what is left.
_turn_stop_tree() {
  _turn_st=$1
  _turn_alive "$_turn_st" || return 0
  _turn_stk=$(ps -Ao pid=,ppid= 2>/dev/null | awk -v r="$_turn_st" '{ par[$1] = $2; a[++n] = $1 } END { for (i = 1; i <= n; i++) { x = a[i]; if (x == r) continue; c = x; while (c > 1) { if (c == r) { print x; break } c = par[c] } } }')
  kill -TERM "$_turn_st" 2>/dev/null || true
  for _turn_sp in $_turn_stk; do kill -TERM "$_turn_sp" 2>/dev/null || true; done
  _turn_si=0
  while [ "$_turn_si" -lt 100 ] && _turn_alive "$_turn_st"; do
    sleep 0.1
    _turn_si=$((_turn_si + 1))
  done
  _turn_alive "$_turn_st" || return 0
  for _turn_sp in $_turn_stk; do kill -KILL "$_turn_sp" 2>/dev/null || true; done
  kill -KILL "$_turn_st" 2>/dev/null || true
}

# Runs a command inside the turn this caller holds and gives the turn to a gate or a priority waiter the moment one asks,
# rather than at the next boundary between runs (a 290 s simulator probe held a gate's phone check that long): the
# command's whole tree is stopped, the turn is yielded keeping this holder's place (turn_yield, with <quiet> given back
# and taken again; "" for none), and the command runs again from the start once the turn is back. Only the run that
# finished prints its output, its stdout and stderr kept apart. Priority and nested holders run the command once, as is.
# The running command's pid is in $TURN_RUN_PID (for a caller's own trap to stop it).
#   turn_run_yielding <dir> <most seconds> <busy command> <quiet> <command...>   # the command's exit; 2 if the turn did not come back
turn_run_yielding() {
  _turn_rdir=$1 _turn_rmost=$2 _turn_rbusy=$3 _turn_rquiet=$4
  shift 4
  if [ -n "${TURN_NESTED:-}" ] || [ -n "${TURN_PRIORITY:-}" ]; then
    _turn_rrc=0
    "$@" || _turn_rrc=$?
    return "$_turn_rrc"
  fi
  _turn_rout=$(mktemp "${TMPDIR:-/tmp}/turn-run.XXXXXX")
  _turn_rerr="$_turn_rout.err"
  while :; do
    # a waiter already there goes first
    turn_yield "$_turn_rdir" "$_turn_rmost" "$_turn_rbusy" "$_turn_rquiet" || {
      rm -f "$_turn_rout" "$_turn_rerr"
      return 2
    }
    "$@" </dev/null >"$_turn_rout" 2>"$_turn_rerr" &
    TURN_RUN_PID=$!
    _turn_rbegan=$(date +%s)
    _turn_rstopped=
    while _turn_alive "$TURN_RUN_PID"; do
      if turn_priority_waiting "$_turn_rdir"; then
        _turn_stop_tree "$TURN_RUN_PID"
        _turn_rstopped=1
        break
      fi
      turn_nap
    done
    _turn_rrc=0
    wait "$TURN_RUN_PID" 2>/dev/null || _turn_rrc=$?
    TURN_RUN_PID=
    if [ -z "$_turn_rstopped" ]; then
      cat "$_turn_rout"
      cat "$_turn_rerr" >&2
      rm -f "$_turn_rout" "$_turn_rerr"
      return "$_turn_rrc"
    fi
    echo "${TURN_LABEL:-turn}: a gate or a priority run asked for this Mac $(($(date +%s) - _turn_rbegan)) s into the run: it stopped and gave the turn, and runs again from the start once that run ends" >&2
  done
}

# A measurement that needs this Mac quiet stops other work for the minute or two it measures, rather than waiting for a load
# that never falls while lanes build and test: the caller picks the processes (its own world knows which are whose) and
# quiet_pause SIGSTOPs exactly those, recording each in <state-dir>/pids. A detached guard SIGCONTs every one of them when
# the holder's process ends, when <most seconds> pass, or when quiet_resume removes <state-dir>, whichever comes first, so a
# measurement killed mid-way never leaves another's work stopped. Called again with the same <state-dir> it adds processes
# (a second pass catches children spawned before their parents stopped) under the guard already running. This shell and
# its parents are never stopped. SIGCONT to a process that runs already is harmless, so resuming twice is safe.
#   quiet_pause <state-dir> <most seconds> <holder pid> <pid...>   # prints how many it stopped
#   quiet_resume <state-dir>
quiet_pause() {
  _qp_state=$1 _qp_most=$2 _qp_holder=$3
  shift 3
  mkdir -p "$_qp_state"
  # this shell and its parents, and the guard and its children (a caller that picks processes by folder can name the guard)
  _qp_mine=$(ps -Ao pid=,ppid= 2>/dev/null | awk -v me="$$" -v guard="$(cat "$_qp_state/guard/pid" 2>/dev/null)" '
    { par[$1] = $2 } guard != "" && ($1 == guard || $2 == guard) { print $1 }
    END { c = me; while (c > 1) { print c; c = par[c] } }')
  _qp_n=0
  for _qp_p in "$@"; do
    case $_qp_p in '' | *[!0-9]*) continue ;; esac
    printf '%s\n' $_qp_mine | grep -qx "$_qp_p" && continue
    grep -qx "$_qp_p" "$_qp_state/pids" 2>/dev/null && continue
    # recorded before the stop, so no process can be left stopped and unrecorded
    printf '%s\n' "$_qp_p" >>"$_qp_state/pids"
    kill -STOP "$_qp_p" 2>/dev/null && _qp_n=$((_qp_n + 1))
  done
  if mkdir "$_qp_state/guard" 2>/dev/null; then
    (cd / && exec perl -e 'setpgrp(0, 0); exec @ARGV or die $!' -- sh -c '
      state=$1 most=$2 holder=$3 began=$(date +%s)
      while [ -d "$state" ] && kill -0 "$holder" 2>/dev/null && [ $(($(date +%s) - began)) -lt "$most" ]; do sleep 1; done
      [ ! -f "$state/pids" ] || while read -r p; do kill -CONT "$p" 2>/dev/null; done <"$state/pids"
      rm -rf "$state"
    ' quiet-guard "$_qp_state" "$_qp_most" "$_qp_holder" </dev/null >/dev/null 2>&1) &
    echo "$!" >"$_qp_state/guard/pid"
  fi
  echo "$_qp_n"
}

quiet_resume() {
  _qr_state=$1
  [ -d "$_qr_state" ] || return 0
  [ ! -f "$_qr_state/pids" ] || while read -r _qr_p; do kill -CONT "$_qr_p" 2>/dev/null || true; done <"$_qr_state/pids"
  rm -rf "$_qr_state"
}
