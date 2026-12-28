# Concurrency turn locks on a remote runner host (sourced by remote-runner.sh, remote-make.sh and world guards).
# Each active turn is ~/<RUNNER_WORK_DIR>/turn-N alongside turn-N.pid (holding "<pid> <host> <normal|priority>", with the lane
# of a normal one and RUNNER_TURN_WHAT, "make", of a gate's build or tests); a
# measurement that needs the Mac quiet first holds it (~/<RUNNER_WORK_DIR>/turn-held with turn-held.pid), so no new turn
# starts while it waits for the running ones to end. The three turns are the lanes' (normal callers'); a priority caller (a
# gate's, a ship's or a publish's run) takes a gate turn (turn-g1..) instead, so it never waits for the lanes' looks to end.
# RUNNER_GATE_TURNS (default 4) is how many browsers the Mac runs at once, since runs beyond that each slow down and finish no
# more between them. The gate's come first: a gate turn is free while fewer gate turns are held, whatever the lanes run, and a
# lane's look starts only in the room the gate turns leave (one is always left it, and no more while a gate's make runs).
# With RUNNER_LOOKS_MOST a look more than
# those three starts, up to that many, while a fifth of the cores idle too and neither a gate nor a run of one is there. A
# lane's measurement holding the Mac (turn-held) never holds up a priority run: it stops, and runs again after. Runs of one kind go in the order they asked
# (turn-wait/; RUNNER_SINCE, in epoch seconds, asks from an earlier moment, such as a gate's hand-back). Turns and tickets name
# the lane they are for (RUNNER_LANE, by default the folder of RUNNER_REPO): a lane that holds a look's turn is passed by one
# that holds none, and leaves the last free turn to the others, so no lane's runs fill the Mac. A gate holds ~/<RUNNER_WORK_DIR>/turn-gate/<token> (holding "<pid> <host>", remote-gate.sh) while it runs:
# normal measurements wait for it without failing (and one already running stops and runs again after it, or ends first: remote-runner.sh),
# normal looks keep running beside it, and running normal turns are reniced (GATE_RENICE):
#   SWEEP         frees stale turns, gate turns, holds, priority tickets and gate holds (immediately if the holder PID exited,
#                 was reparented to PID 1, or belongs to a non-runner process after PID reuse, printing one line to stderr; or
#                 after 20 minutes if unowned). The first after that Mac started again takes away all that was left from before.
#   COUNT         prints how full the Mac is for the caller, 0..3 (3: full, so a look that may run on either Mac goes to the
#                 other one): for a normal caller the lanes' turns held, or 3 when the gate turns leave no room for
#                 another look, or only the last turn is free to a lane that holds one; for a priority caller 3 less its free gate turns; 3 while a measurement holds the Mac (for
#                 a priority caller, only a priority measurement); 4 when its memory has no room for the caller (FLOOR_TAKE).
#   ASK_ROOM      SWEEP and COUNT for a look that may run on either Mac. It leaves word that looks wait elsewhere (turn-asks), and
#                 when there is room, that this one comes (turn-comes/, counted as waiting for up to two minutes while its build is sent),
#                 so that no more come than there are turns, and the looks' time after a row of measurements is theirs.
#   STANDING      prints the tickets of the line that a turn is free for now (after a SWEEP): each should go at its next look.
#   TURNS_SEEN    prints who holds the turns and the Mac, a line each: while it changes, the line moves.
#   STOOD         prints "<seconds since the last turn was taken> <its lane>", when lanes' runs wait and turns are held.
#   GATE_LIVE     a test, true while a live gate hold exists in turn-gate/ (after a SWEEP).
#   GATE_RENICE   raises niceness (+15) on every live non-priority turn holder, and make that takes none (turn-small/), with its
#                 descendants on the remote Mac, and holds them in macOS's background class for as long as a gate turn is held: a niced browser keeps its cores.
#   WAIT_GATE     for non-priority callers, waits while any live gate hold exists in turn-gate/ without timing out, logging
#                 wait and resume times to stderr (no-op for priority callers).
#   WATCH_PARENT  starts a detached-stdio background watcher checking the remote shell's parent ($PPID, e.g. sshd-session)
#                 every RUNNER_WATCH_POLL seconds (default 1); when the parent exits, it terminates the run's process group
#                 and descendants (SIGTERM, the shell first, which else goes on past the command that ended, 2 s grace, then SIGKILL stubborn children so the shell runs its cleanup trap, then
#                 SIGKILL the shell itself, free the turns it still held or had half given back, and last SIGKILL its group, which
#                 holds the watcher). A Mac too busy for ps to answer ends nothing. So it ends a run whose claim says "ended" (FLOOR_TAKE).
#   STOP_WATCH    stops the watcher started by WATCH_PARENT when the run ends normally.
#   FLOOR_TAKE    the one question of memory, asked by every run and make once it has its turn, a gate's too: it waits, however long,
#                 until the Mac has the caller's need free beside RUNNER_FLOOR_KEEP MB that are never given out, beside what will
#                 come back into memory, and beside the needs of those that began in the last 30 s, whose own is not seen yet.
#                 What will come back is the greater of what is swapped out and what the processes RUNNER_FLOOR_RESPECT (a
#                 pattern) names may still take: the MB they may have in all, which RUNNER_FLOOR_MOST, a command, prints, less
#                 what they hold. (The greater, not the sum: what such a process does not hold is most of what is swapped out.)
#                 Every figure is read there at each look. Under memory pressure nothing starts. RUNNER_FLOOR_NEEDS is the table of needs in MB by kind
#                 ("look=1500 make=2000"), RUNNER_FLOOR_KIND the caller's; one the table lacks needs the most in it. Those that wait
#                 stand in turn-short/, a gate's first, and no try is counted against anybody meanwhile; those at work are in
#                 turn-floor/<pid> ("<pid> <host> <normal|priority> <MB> <kind> <lane>"). RUNNER_FLOOR_WAIT ends the wait
#                 after that many seconds with exit code 75, for a caller that may go elsewhere. Without RUNNER_FLOOR_KEEP nothing is asked.
#                 In the first ten minutes after that Mac started, and whenever its load is above twice its cores, runs begin one at a
#                 time: none in the first 30 s of another.
#                 The first at work starts a watch, which ends with the last: every RUNNER_FLOOR_WATCH seconds (2) it reads the memory.
#                 With less than RUNNER_FLOOR_KEEP MB free, or a GB more swapped out than three looks before, for three looks, or
#                 under critical pressure at once, it writes "ended <why>" into the claim of the youngest at work, a lane's before
#                 a gate's; that run's own watcher (WATCH_PARENT) ends it. The watch itself signals nobody. The next goes after six looks more, or two under
#                 critical pressure.
#   FLOOR_ENDED   the last word of an EXIT trap: a run the watch ended says so and exits 75: nothing is wrong with it, and its caller
#                 asks again for room, on whichever Mac has it. The trap ignores HUP, INT and TERM first: the watcher sends more than one.
#   FLOOR_SAYS    prints whether there is room for the caller now, and how the memory stands: "room: 14.1 GB free, ..." or "no room: ...".
_turns_work="${RUNNER_WORK_DIR:-roamwright-work}"
_turns_poll="${RUNNER_TURN_POLL:-2}"
_turns_watch_poll="${RUNNER_WATCH_POLL:-1}"
_turns_prio="${RUNNER_PRIORITY:-}"
_turns_name="${RUNNER_NAME:-runner}"
_turns_gate_turns="${RUNNER_GATE_TURNS:-4}"
_turns_lane="${RUNNER_LANE:-${RUNNER_REPO:-}}"
_turns_lane=$(printf '%s' "${_turns_lane##*/}" | tr -c 'A-Za-z0-9._-' _)
_turns_alive='case "$p" in 0|*[!0-9]*) alive=0 ;; *) alive=0; if kill -0 "$p" 2>/dev/null; then _tp=$(ps -o ppid= -p "$p" 2>/dev/null | tr -d " "); _tc=$(ps -o comm= -p "$p" 2>/dev/null | tr -d " "); _ta=$(ps -ww -o args= -p "$p" 2>/dev/null); if [ -z "$_tp" ] || [ -z "$_tc" ] || [ -z "$_ta" ]; then alive=1; elif [ "$_tp" != 1 ]; then case "${_tc##*/}" in sh|zsh|bash|dash|ksh|-sh|-zsh|-bash|-dash|-ksh) case "$_ta" in *"/'"$_turns_work"'/"*|*turn-held*|*turn-1*|*turn-gate*|*turns.sh*|*TAKE_TURN*|*HOLD_TURNS*) alive=1 ;; esac ;; esac; fi; fi ;; esac'
# _turns_booted: what is older than that Mac's start is nobody's, though another process may have its number now
_turns_booted="_bs=\$(sysctl -n kern.bootsessionuuid 2>/dev/null); if [ -n \"\$_bs\" ] && ! grep -qxF -- \"\$_bs\" ~/$_turns_work/booted 2>/dev/null && [ -d ~/$_turns_work ]; then echo \"\$_bs\" >~/$_turns_work/booted.\$\$; touch -t \"\$(date -r \"\$(sysctl -n kern.boottime | sed 's/^[^=]*= *\([0-9]*\).*/\1/')\" +%Y%m%d%H%M.%S)\" ~/$_turns_work/booted.\$\$ && find ~/$_turns_work -mindepth 1 -maxdepth 2 -path '*/$_turns_work/turn-*' ! -newer ~/$_turns_work/booted.\$\$ -delete 2>/dev/null; mv -f ~/$_turns_work/booted.\$\$ ~/$_turns_work/booted; fi"
SWEEP="$_turns_booted; for f in \$(find ~/$_turns_work -maxdepth 1 -type f -name 'turn-[0-9].pid' -o -maxdepth 1 -type f -name 'turn-g[0-9]*.pid' -o -maxdepth 1 -type f -name 'turn-[0-9]s.pid' -o -maxdepth 1 -type f -name 'turn-held.pid' 2>/dev/null); do [ -d \${f%.pid} ] || rm -f \$f; done; for t in \$(find ~/$_turns_work -maxdepth 1 -type d -name 'turn-[0-9]' -o -maxdepth 1 -type d -name 'turn-g[0-9]*' -o -maxdepth 1 -type d -name 'turn-[0-9]s' -o -maxdepth 1 -type d -name 'turn-held' 2>/dev/null); do p=; { read -r p _ <\$t.pid; } 2>/dev/null; if [ -n \"\$p\" ]; then $_turns_alive; if [ \"\$alive\" != 1 ]; then p2=; { read -r p2 _ <\$t.pid; } 2>/dev/null; if [ \"\$p2\" = \"\$p\" ]; then rm -f \$t.pid; rmdir \$t 2>/dev/null && echo \"removed a stale \$t left by pid \$p\" >&2; fi; fi; else if [ -n \"\$(find \$t -maxdepth 0 -mmin +20 2>/dev/null)\" ]; then rmdir \$t 2>/dev/null && echo \"removed a stale \$t left by pid unknown\" >&2; fi; fi; done; for g in \$(find ~/$_turns_work/turn-priority ~/$_turns_work/turn-wait ~/$_turns_work/turn-small ~/$_turns_work/turn-floor ~/$_turns_work/turn-short ~/$_turns_work/turn-gate -maxdepth 1 -type f 2>/dev/null); do p=; { read -r p _ <\$g; } 2>/dev/null; if [ -n \"\$p\" ]; then $_turns_alive; if [ \"\$alive\" != 1 ]; then p2=; { read -r p2 _ <\$g; } 2>/dev/null; [ \"\$p2\" = \"\$p\" ] && rm -f \$g && echo \"removed a stale \$g left by pid \$p\" >&2; fi; else if [ -n \"\$(find \$g -maxdepth 0 -mmin +20 2>/dev/null)\" ]; then rm -f \$g && echo \"removed a stale \$g left by pid unknown\" >&2; fi; fi; done; rmdir ~/$_turns_work/turn-gate 2>/dev/null || true"
GATE_RENICE="_rb=-B; [ -z \"\$(find ~/$_turns_work -maxdepth 1 -type d -name 'turn-g[0-9]*' 2>/dev/null | head -1)\" ] || _rb=-b; for _rf in \$(find ~/$_turns_work ~/$_turns_work/turn-small -maxdepth 1 -type f \( -name 'turn-[0-9].pid' -o -name 'turn-[0-9]s.pid' -o -name 'turn-held.pid' -o -path '*/turn-small/*' \) 2>/dev/null); do _rp=; _rh=; _rk=; read -r _rp _rh _rk <\"\$_rf\" 2>/dev/null; case \"\$_rk\" in priority*) continue ;; esac; case \"\$_rp\" in ''|0|*[!0-9]*) continue ;; esac; kill -0 \"\$_rp\" 2>/dev/null || continue; ps -Ao pid=,ppid=,nice=,pri= 2>/dev/null | awk -v r=\"\$_rp\" -v s=\$\$ -v b=\$_rb '{ par[\$1] = \$2; ni[\$1] = \$3; low[\$1] = \$4 <= 4; a[++n] = \$1 } END { for (i = 1; i <= n; i++) { x = a[i]; if (x == s) continue; c = x; while (c > 1 && c != r) c = par[c]; if (c != r) continue; if (ni[x] < 15) print \"renice +15 -p\", x; if (low[x] != (b == \"-b\")) print \"taskpolicy\", b, \"-p\", x } }' | sh >/dev/null 2>&1 || true; done"
WATCH_PARENT='_rw_wp=$PPID; _rw_wr=$$; _rw_watch=; if [ -n "$_rw_wp" ] && [ "$_rw_wp" -gt 1 ] 2>/dev/null; then sh -c '\''r=$1 p=$2 poll=$3 work=$4; _desc() { ps -Ao pid=,ppid= 2>/dev/null | awk -v r="$r" -v s="$$" "{ par[\$1] = \$2; a[++n] = \$1 } END { for (i = 1; i <= n; i++) { x = a[i]; c = x; while (c > 1) { if (c == s) break; if (c == r) { if (x != r) print x; break } c = par[c] } } }"; }; while sleep "$poll"; do kill -0 "$r" 2>/dev/null || exit 0; cur=$(ps -o ppid= -p "$r" 2>/dev/null | tr -d " "); if ! kill -0 "$p" 2>/dev/null || [ "${cur:-$p}" != "$p" ] || grep -qs "^ended" "$work/turn-floor/$r"; then trap "" HUP INT TERM; own=; for f in "$work"/turn-*.pid; do h=; { read -r h _ <"$f"; } 2>/dev/null; [ "$h" != "$r" ] || own="$own ${f%.pid}"; done; pg=$(ps -o pgid= -p "$r" 2>/dev/null | tr -d " "); ds=$(_desc); if [ "$pg" = "$r" ]; then kill -TERM -- -"$r" 2>/dev/null; else kill -TERM "$r" 2>/dev/null; fi; for d in $ds; do kill -TERM "$d" 2>/dev/null; done; i=0; while [ $i -lt 20 ] && kill -0 "$r" 2>/dev/null; do sleep 0.1; i=$((i + 1)); done; if kill -0 "$r" 2>/dev/null; then for d in $(_desc); do kill -KILL "$d" 2>/dev/null; done; i=0; while [ $i -lt 10 ] && kill -0 "$r" 2>/dev/null; do sleep 0.1; i=$((i + 1)); done; if kill -0 "$r" 2>/dev/null; then kill -KILL "$r" 2>/dev/null; for f in "$work"/turn-*.pid; do h=; { read -r h _ <"$f"; } 2>/dev/null; [ "$h" != "$r" ] || { rm -f "$f"; rmdir "${f%.pid}"; } 2>/dev/null; done; else pg=; fi; else pg=; fi; for t in $own; do [ -d "$t" ] && [ ! -e "$t.pid" ] || continue; sleep 1; [ -e "$t.pid" ] || rmdir "$t" 2>/dev/null; done; [ "$pg" != "$r" ] || kill -KILL -- -"$r" 2>/dev/null; exit 0; fi; done'\'' -- "$_rw_wr" "$_rw_wp" "'"$_turns_watch_poll"'" ~/"'"$_turns_work"'" </dev/null >/dev/null 2>&1 & _rw_watch=$!; fi'
STOP_WATCH='[ -n "${_rw_watch:-}" ] && kill "$_rw_watch" 2>/dev/null; _rw_watch='
GATE_LIVE="[ -n \"\$(find ~/$_turns_work/turn-gate -maxdepth 1 -type f 2>/dev/null | head -1)\" ]"
_turns_gate_take=
_turns_g=1
while [ "$_turns_g" -le "$_turns_gate_turns" ]; do
  _turns_gate_take="${_turns_gate_take:+$_turns_gate_take || }{ mkdir ~/$_turns_work/turn-g$_turns_g 2>/dev/null && TURN=g$_turns_g; }"
  _turns_g=$((_turns_g + 1))
done
_turns_gate_busy="[ -n \"\$(find ~/$_turns_work -maxdepth 1 -type d -name 'turn-g[0-9]*' 2>/dev/null | head -1)\" ]"
# _turns_held_block: true while a priority measurement holds the Mac. A lane's never holds a priority caller up: it stops for
# the caller's own hold in turn-gate/ (_turns_urgent: run-<pid>, "timed" in it when the run times what it sees) as it does for
# a gate's.
_turns_held_block="{ [ -d ~/$_turns_work/turn-held ] && { _hk=; { read -r _ _ _hk <~/$_turns_work/turn-held.pid; } 2>/dev/null; [ \"\$_hk\" = priority ]; }; }"
_turns_urgent="{ [ -f ~/$_turns_work/turn-gate/run-\$\$ ] || { mkdir -p ~/$_turns_work/turn-gate; printf '%s %s%s\n' \$\$ \"\$(hostname -s)\" '${RUNNER_TIMED:+ timed}' > ~/$_turns_work/turn-gate/run-\$\$; } 2>/dev/null; }"
# _turns_ask: keeps the caller's place in turn-wait/ (<since when>-<pid>-<g, l or m>: a gate's run, a lane's look, a lane's
# measurement). _turns_first: true while no earlier one of the kinds in \$_tf waits, so runs go in the order they asked and no
# measurement follows another past a run that waits.
_turns_since="${RUNNER_SINCE:-}"
# _turns_floor_free: sets _ff to the memory free, in MB, and _fp to the system's pressure (1: none, 4: critical). _turns_floor_sees: that,
# and _fk to what will come back into it, _fn to the needs of those that have just begun, _fu to the minutes since that Mac started and
# _fl to why runs begin one at a time, if they do. _turns_fits: true when the caller has room and none waits before it. A job writes its need down before it looks, so of two at once at most one goes on.
_turns_floor_leave=:
_turns_fits=true
_turns_short=false
FLOOR_TAKE=:
FLOOR_SAYS=:
FLOOR_ENDED=:
if [ -n "${RUNNER_FLOOR_KEEP:-}" ]; then
  _turns_need=$(printf '%s' "${RUNNER_FLOOR_NEEDS:-}" | tr ' ' '\n' | awk -F= -v kind="${RUNNER_FLOOR_KIND:-}" '$1 == kind { is = $2 } $2 > most { most = $2 } END { print (is ? is : most) + 0 }')
  _turns_floor_free="{ _ff=\$((\$(sysctl -n hw.memsize) / 1048576 * \$(sysctl -n kern.memorystatus_level) / 100)); _fp=\$(sysctl -n kern.memorystatus_vm_pressure_level); }"
  _turns_floor_sees="{ $_turns_floor_free; _fm=\$({ ${RUNNER_FLOOR_MOST:-echo 0}; } 2>/dev/null); _fk=\$(ps -Ao rss=,comm= | awk -v most=\"\$_fm\" -v name='${RUNNER_FLOOR_RESPECT:-}' -v swapped=\"\$(sysctl -n vm.swapusage)\" 'name != \"\" && \$0 ~ name { has += \$1 } END { split(swapped, words, \" +\"); left = int(most - has / 1024); out = int(words[6]); print (left > out ? left : out) }'); _fn=\$(find ~/$_turns_work/turn-floor -type f ! -name \$\$ -mtime -30s -exec cat {} + 2>/dev/null | awk '\$1 + 0 { all += \$4 } END { print all + 0 }'); _fu=\$(((\$(date +%s) - \$(sysctl -n kern.boottime | sed 's/^[^=]*= *\([0-9]*\).*/\1/')) / 60)); _fl=\$(sysctl -n vm.loadavg | awk -v cores=\"\$(sysctl -n hw.ncpu)\" -v up=\$_fu '\$2 > cores * 2 { printf \"load %d on %d cores\", \$2, cores; exit } up < 10 { print \"it has just started\" }'); }"
  _turns_rank=normal _turns_order=1
  [ -z "$_turns_prio" ] || _turns_rank=priority _turns_order=0
  _turns_floor_mine=": \"\${_fb:=${_turns_since:-\$(date +%s)}}\"; _fi=$_turns_order-\$(printf '%010d' \"\$_fb\")-\$\$"
  _turns_floor_first="{ $_turns_floor_mine; [ \"\$({ ls ~/$_turns_work/turn-short 2>/dev/null; echo \$_fi; } | sort | head -1)\" = \$_fi ]; }"
  _turns_fits="{ $_turns_floor_first && { $_turns_floor_sees; [ \"\$_fp\" = 1 ] && { [ -z \"\$_fl\" ] || [ \"\$_fn\" = 0 ]; } && [ \$((_ff - _fk - _fn - $RUNNER_FLOOR_KEEP)) -ge $_turns_need ]; }; }"
  _turns_floor_words="$_turns_floor_sees; [ \$_fu -ge 30 ] || printf 'restarted %d min ago, ' \$_fu; echo \"\$_ff \$_fk \$_fn $RUNNER_FLOOR_KEEP \$_fp\" | awk '{ printf \"%.1f GB free, %.1f of them owed to what comes first there or is swapped out, %.1f for runs just begun, %.1f never given out%s\", \$1 / 1024, \$2 / 1024, \$3 / 1024, \$4 / 1024, (\$5 == 1 ? \"\" : \", and it is under memory pressure\") }'; [ -z \"\$_fl\" ] || printf ', and runs begin one at a time (%s)' \"\$_fl\""
  _turns_short="[ -n \"\$(find ~/$_turns_work/turn-short -type f 2>/dev/null | head -1)\" ]"
  _turns_floor_leave="{ [ -n \"\${_fe:-}\" ] || _fe=\$(sed -n 's/^ended //p' ~/$_turns_work/turn-floor/\$\$ 2>/dev/null); rm -f ~/$_turns_work/turn-floor/\$\$; [ -z \"\${_fi:-}\" ] || rm -f ~/$_turns_work/turn-short/\$_fi; }"
  FLOOR_SAYS="{ if $_turns_fits; then printf 'room: '; else printf 'no room: '; fi; $_turns_floor_words; echo; }"
  _turns_floor_end=:
  [ -z "${RUNNER_FLOOR_WAIT:-}" ] || _turns_floor_end="[ \$((\$(date +%s) - _fa)) -lt $RUNNER_FLOOR_WAIT ] || exit 75"
  FLOOR_ENDED="[ -z \"\${_fe:-}\" ] || { echo \"$_turns_name: \$_fe on the second Mac: this run, the last begun, is ended and asks for room again\" >&2; exit 75; }"
  # The watch, given the work folder without a slash after it: a flight, which holds the runs (hush.cjs), leaves it at work
  _turns_floor_looks='w=$1 low=0
at_work() {
  live=
  for p in $(ls -t "$w/turn-floor" 2>/dev/null); do
    case $(ps -ww -o args= -p "$p" 2>/dev/null) in *"/${w##*/}/"*) ! grep -qx begun "$w/turn-floor/$p" 2>/dev/null || live="$live $p" ;; esac
  done
  [ -n "$live" ]
}
watches() { case $(ps -ww -o args= -p "$(cat "$w/turn-watch" 2>/dev/null || echo 0)" 2>/dev/null) in *floor-watch*) ;; *) return 1 ;; esac }
while at_work; do
  ! watches || exit 0
  rm -f "$w/turn-watch"
  (set -C && echo $$ >"$w/turn-watch") 2>/dev/null || exit 0
  while at_work; do
    [ "$(cat "$w/turn-watch" 2>/dev/null)" = $$ ] || exit 0
    '"$(printf '%s' "$_turns_floor_free" | sed "s/\\\\//g")"'
    out=$(sysctl -n vm.swapusage | awk "{ print int(\$6) }")
    grew=$((out - ${out3:-$out})) out3=${out2:-$out} out2=${out1:-$out} out1=$out
    if [ "$_fp" -ge 4 ]; then
      low=$((low + 3))
    elif [ "$_ff" -lt '"$RUNNER_FLOOR_KEEP"' ] || [ "$grew" -ge 1024 ]; then
      low=$((low + 1))
    else
      low=0
    fi
    if [ "$low" -ge 3 ]; then
      why=$(awk -v free="$_ff" -v grew="$grew" -v hard="$_fp" "BEGIN { printf \"memory ran short (%.1f GB free%s%s)\", free / 1024, (grew >= 1024 ? sprintf(\", %.1f more swapped out\", grew / 1024) : \"\"), (hard >= 4 ? \", critical pressure\" : \"\") }")
      for rank in normal priority; do
        for p in $live; do
          if grep -q "^$p [^ ]* $rank " "$w/turn-floor/$p" 2>/dev/null && ! grep -q "^ended" "$w/turn-floor/$p"; then
            echo "ended $why" >>"$w/turn-floor/$p"
            break 2
          fi
        done
      done
      low=-3
    fi
    sleep '"${RUNNER_FLOOR_WATCH:-2}"'
  done
  rm -f "$w/turn-watch"
done'
  _turns_floor_watch="perl -MPOSIX=setsid -e 'exit if fork; setsid(); exec @ARGV' sh -c '$(printf '%s' "$_turns_floor_looks" | sed "s/'/'\\\\''/g")' floor-watch ~/$_turns_work </dev/null >/dev/null 2>&1"
  FLOOR_TAKE="{ mkdir -p ~/$_turns_work/turn-floor ~/$_turns_work/turn-short; _fa=\$(date +%s); _fo=; until $_turns_floor_first && printf '%s %s %s %s %s %s\n' \$\$ \"\$(hostname -s)\" $_turns_rank $_turns_need '${RUNNER_FLOOR_KIND:--}' '$_turns_lane' >~/$_turns_work/turn-floor/\$\$ && $_turns_fits; do rm -f ~/$_turns_work/turn-floor/\$\$; if [ -z \"\$_fo\" ]; then _fo=1; echo \"$_turns_name: waiting for room on the second Mac: \$($_turns_floor_words); this run needs \$(echo $_turns_need | awk '{ printf \"%.1f\", \$1 / 1024 }')\" >&2; fi; $_turns_floor_end; echo \"\$\$ \$(hostname -s)\" >~/$_turns_work/turn-short/\$_fi; sleep $_turns_poll; $SWEEP; done; rm -f ~/$_turns_work/turn-short/\$_fi; echo begun >>~/$_turns_work/turn-floor/\$\$; $_turns_floor_watch; }"
fi
# _turns_tick: counts a look in vain, unless the line stands for want of memory: that is nobody's fault
_turns_tick="{ $_turns_short || n=\$((n+1)); }"
_turns_token=$(hostname -s)-$$
_turns_ask="{ : \"\${_twt:=${_turns_since:-\$(date +%s)}}\"; _tw=~/$_turns_work/turn-wait/\$(printf '%010d' \"\$_twt\")-\$\$-\$_tk; [ -f \"\$_tw\" ] || { mkdir -p ~/$_turns_work/turn-wait; printf '%s %s normal %s\n' \$\$ \"\$(hostname -s)\" '$_turns_lane' > \"\$_tw\"; rm -f ~/$_turns_work/turn-comes/$_turns_token-l; } 2>/dev/null; }"
# _turns_pass: for a look that finds a turn free and an earlier one of those kinds in the line: after thirty in a row
# (RUNNER_TURN_STANDS; a minute) the earlier tickets go, so that a run that hangs holds up nobody; one that lives asks again at
# its next look, from its old place. _turns_stand: that, for a lane's.
_turns_pass="{ _ts=\$((\${_ts:-0} + 1)); [ \$_ts -lt ${RUNNER_TURN_STANDS:-30} ] || { _ts=0; for _tp in \$(ls ~/$_turns_work/turn-wait 2>/dev/null | grep -- \"-[\$_tf]\\\$\" | sort); do [ \"\$_tp\" != \"\${_tw##*/}\" ] || break; rm -f ~/$_turns_work/turn-wait/\"\$_tp\"; done; }; }"
_turns_first="[ \"\$(ls ~/$_turns_work/turn-wait 2>/dev/null | grep -- \"-[\$_tf]\\\$\" | sort | head -1)\" = \"\${_tw##*/}\" ]"
# _turns_own: sets _th to the lanes of the turns held and _tn to how many of them are this lane's.
_turns_own="{ _th=\" \$(find ~/$_turns_work -maxdepth 1 -type f -name 'turn-[0-9].pid' -exec awk '{ print \$4 }' {} + 2>/dev/null | tr '\\n' ' ') \"; _tn=\$(printf '%s' \"\$_th\" | tr ' ' '\\n' | grep -cxF -- '${_turns_lane:-?}'); }"
# _turns_mine: _turns_first for a lane's look, among the lanes that hold no turn (all of them, when every one does).
_turns_mine="{ $_turns_own; [ \"\$(find ~/$_turns_work/turn-wait -maxdepth 1 -type f -name \"*-[\$_tf]\" -exec awk '{ n = FILENAME; sub(/.*\\//, \"\", n); print n, \$4 }' {} + 2>/dev/null | sort | awk -v held=\"\$_th\" '{ if (!first) first = \$1; if (!free && (\$2 == \"\" || !index(held, \" \" \$2 \" \"))) free = \$1 } END { print free ? free : first }')\" = \"\${_tw##*/}\" ]; }"
# _turns_last: true unless this lane holds a turn already and only one more is free
_turns_last="{ [ \"\$_tn\" = 0 ] || [ \$l -lt $((${RUNNER_LOOKS_MOST:-3} - 1)) ]; }"
_turns_leave="{ [ -z \"\${_tw:-}\" ] || rm -f \"\$_tw\"; rmdir ~/$_turns_work/turn-wait 2>/dev/null || true; $_turns_floor_leave; }"
TURNS_SEEN="find ~/$_turns_work -maxdepth 1 -type f -name 'turn-*.pid' -exec cat {} + 2>/dev/null | sort"
STOOD="[ -z \"\$(find ~/$_turns_work/turn-wait -maxdepth 1 -type f -name '*-[lm]' 2>/dev/null | head -1)\" ] || find ~/$_turns_work -maxdepth 1 -type f -name 'turn-*.pid' -exec perl -e 'my (\$last) = sort { (stat \$b)[9] <=> (stat \$a)[9] } @ARGV; my \$age = time() - (stat \$last)[9]; open my \$f, \$last or exit; my @w = split \" \", <\$f>; print \"\$age \", \$w[3] || \"pid \$w[0]\", \"\\n\"' {} + 2>/dev/null"
# _turns_moves: starts the count of a lane's looks anew ($n, and $h of those it waits for a hold, a gate or its own lane) whenever
# a turn was taken or given back since its last: its run waits for as long as the line moves. _turns_still: twenty minutes of them
_turns_moves="{ _mn=\$($TURNS_SEEN); [ \"\$_mn\" = \"\${_mv:-}\" ] || { _mv=\$_mn; n=0; h=0; }; }"
_turns_still=600
_turns_stood="the second Mac's line has stood for twenty minutes, with \$(echo \$($TURNS_SEEN | awk '{ print (\$4 == \"\" ? \"pid \" \$1 : \$4) }' | sort -u))"
_turns_calm="{ rm -f ~/$_turns_work/turn-gate/run-\$\$; rmdir ~/$_turns_work/turn-gate 2>/dev/null || true; }"
# _turns_browsers: sets b to the gate turns held and l to the lanes' looks running (their turns held, less those a measurement
# holds while it waits for the Mac: they run no browser). _turns_room: true while a lane's look may start beside the gate's runs.
_turns_browsers="_hp=; { read -r _hp _ <~/$_turns_work/turn-held.pid; } 2>/dev/null; b=0; l=0; for _bt in \$(find ~/$_turns_work -maxdepth 1 -type d \\( -name 'turn-[0-9]' -o -name 'turn-g[0-9]*' \\) 2>/dev/null); do case \$_bt in */turn-g*) b=\$((b + 1)); continue ;; esac; _bp=; { read -r _bp _ <\$_bt.pid; } 2>/dev/null; [ -n \"\$_hp\" ] && [ \"\$_bp\" = \"\$_hp\" ] || l=\$((l + 1)); done"
# _turns_more: true while a look beyond the first three may start: no gate and no gate turn, and a fifth of the cores idle, read every
# five seconds at most
_turns_most=${RUNNER_LOOKS_MOST:-3}
_turns_all=$(_n=1 && while [ "$_n" -le "$_turns_most" ]; do printf '%s ' "$_n" && _n=$((_n + 1)); done)
_turns_cores="{ _cn=\$(date +%s); [ \$((_cn - \${_ca:-0})) -lt 5 ] || { _ca=\$_cn; _ci=\$(LC_ALL=C top -l 2 -s 1 -n 0 2>/dev/null | awk '/^CPU usage/ { i = \$(NF - 1) + 0 } END { print int(i) }'); }; [ \"\${_ci:-0}\" -ge 20 ]; }"
_turns_making="[ -n \"\$(find ~/$_turns_work -maxdepth 1 -type f -name 'turn-g[0-9]*.pid' -exec grep -l ' priority make\$' {} + 2>/dev/null)\" ]"
_turns_more="{ [ \$l -lt $_turns_most ] && [ \$b = 0 ] && ! $GATE_LIVE && $_turns_cores; }"
_turns_beside="{ $_turns_browsers; [ \$l = 0 ] || { [ \$((b + l)) -lt $_turns_gate_turns ] && ! $_turns_making; }; }"
_turns_room="{ if $_turns_beside && [ \$l -lt 3 ]; then true; else [ \$l -ge 3 ] && $_turns_more; fi; }"
_turns_stand="if [ ! -d ~/$_turns_work/turn-held ] && [ -z \"\$(find ~/$_turns_work/turn-priority -maxdepth 1 -type f 2>/dev/null | head -1)\" ] && $_turns_room && ! $_turns_mine && $_turns_last; then $_turns_pass; else _ts=0; fi"
# A lane's measurement empties the Mac, which takes minutes while no look may start. So those that wait go right after it, in
# their own order and before any look, until one ends when RUNNER_BATCH_SECONDS (240) have passed since the row's first took the Mac; then
# no measurement takes the Mac for as long as the row lasted, a minute at least (looks of another Mac ask every ten seconds or so), while looks wait or run. ~/<RUNNER_WORK_DIR>/turn-batch says "<when
# the row began> <how many> <until when the next may join it> <until when the looks have the Mac>", the last two 0 before its
# last has ended. _turns_row and _turns_theirs: true while it is the next one's, and then the looks' time; _turns_over: that is
# over, and the next measurement goes before any look, whenever that asked. So the first of either kind waits for one time of
# the other's at most, a row (none in it begins later than those 240 s and the twenty in which the next may join) or as long as that row lasted.
_turns_batch="{ _bb=0; _bn=0; _br=0; _be=0; { read -r _bb _bn _br _be <~/$_turns_work/turn-batch; } 2>/dev/null; _bc=\$(date +%s); }"
_turns_row="[ \$_bc -lt \$_br ]"
_turns_theirs="{ [ \$_bc -ge \$_br ] && [ \$_bc -lt \$_be ]; }"
_turns_over="{ [ \$_be -gt 0 ] && [ \$_bc -ge \$_be ]; }"
_turns_began="{ $_turns_batch; if $_turns_row; then _bn=\$((_bn + 1)); else _bb=\$_bc; _bn=1; fi; echo \"\$_bb \$_bn 0 0\" >~/$_turns_work/turn-batch; }"
_turns_ended="{ _bp=; _bk=; { read -r _bp _ _bk _ <~/$_turns_work/turn-held.pid; } 2>/dev/null; if [ \"\$_bp \$_bk\" = \"\$\$ normal\" ]; then $_turns_batch; _br=\$_bc; [ \$((_bc - _bb)) -ge ${RUNNER_BATCH_SECONDS:-240} ] || _br=\$((_bc + 20)); _bl=\$((_bc - _bb)); [ \$_bl -ge 60 ] || _bl=60; echo \"\$_bb \$_bn \$_br \$((_br + _bl))\" >~/$_turns_work/turn-batch; fi; }"
_turns_waits() { printf '%s' "[ -n \"\$(find ~/$_turns_work/turn-wait -maxdepth 1 -type f -name '*-$1' 2>/dev/null | head -1)\" ]"; }
# _turns_coming: how many looks are on their way; _turns_asked: true while looks wait elsewhere, or are on their way
_turns_coming="\$(find ~/$_turns_work/turn-comes -maxdepth 1 -type f -mmin -3 2>/dev/null | grep -c .)"
_turns_asked="[ -n \"\$(find ~/$_turns_work/turn-asks ~/$_turns_work/turn-comes -type f -mmin -2 2>/dev/null | head -1)\" ]"
# _turns_look, _turns_measure: whether the time is a look's, or a measurement's, and which kinds go before it by the line ($_tf)
# A measurement does not begin beside a suite: while one ends, the looks go on.
_turns_suites="[ -n \"\$(find ~/$_turns_work -maxdepth 1 -type d -name 'turn-[0-9]s' 2>/dev/null | head -1)\" ]"
_turns_look="{ $_turns_batch; _tf=lm; { ! $GATE_LIVE && ! $_turns_theirs && ! $_turns_suites; } || _tf=l; ! $_turns_row || ! $(_turns_waits m); }"
_turns_measure="{ $_turns_batch; _tf=lm; { ! $_turns_row && ! $_turns_over; } || _tf=m; ! $GATE_LIVE && ! $_turns_suites && { ! $_turns_theirs || ! { $(_turns_waits l) || $_turns_asked || { $_turns_browsers; [ \$l -gt 0 ]; }; }; }; }"
STANDING="$SWEEP; $_turns_browsers; $_turns_own; _sk=; $_turns_held_block || [ \$b -ge $_turns_gate_turns ] || _sk=g; if [ ! -d ~/$_turns_work/turn-held ] && [ -z \"\$(find ~/$_turns_work/turn-priority -maxdepth 1 -type f 2>/dev/null | head -1)\" ] && $_turns_room; then { ! $_turns_look || _sk=l\$_sk; ! $_turns_measure || _sk=m\$_sk; }; fi; [ -z \"\$_sk\" ] || find ~/$_turns_work/turn-wait -maxdepth 1 -type f -name \"*-[\$_sk]\" -exec awk '{ print FILENAME, \$4 }' {} + 2>/dev/null | sed 's|.*/||' | sort | awk -v held=\"\$_th\" -v l=\$l 'l < $((_turns_most - 1)) || \$1 ~ /-g\$/ || \$2 == \"\" || !index(held, \" \" \$2 \" \")'"
# RELEASE_HOLD  frees only what this shell took of the hold and the three turns (each pid file checked), so a measurement
#               that exits part way through its wait never frees a turn a running look owns.
RELEASE_HOLD="$_turns_ended; $_turns_leave; $_turns_calm; rm -f ~/$_turns_work/turn-priority/\$\$ 2>/dev/null; rmdir ~/$_turns_work/turn-priority 2>/dev/null || true; for t in $_turns_all held; do p=; { read -r p _ <~/$_turns_work/turn-\$t.pid; } 2>/dev/null; [ \"\$p\" = \"\$\$\" ] && rm -f ~/$_turns_work/turn-\$t.pid && rmdir ~/$_turns_work/turn-\$t 2>/dev/null; done; true"
# what HOLD_TURNS does once it holds the Mac: waits up to five minutes for browsers of the work folder that no turn owns to fall idle
_turns_stray="s=0; while stray=\$(ps -Ao %cpu=,comm= | awk '/$_turns_work\\/pw\\// { c += \$1 } END { print int(c) }') && [ \"\$stray\" -gt 10 ] && [ \$s -lt 150 ]; do s=\$((s+1)); sleep 2; done; [ \"\$stray\" -le 10 ] || echo \"$_turns_name: measuring beside browsers no turn owns (\$stray% CPU: a run started outside the runner): its numbers are noisier\""
# the same wait for a lane's measurement, which gives the Mac back (_hb=1) the moment a gate begins
_turns_stray_gated="s=0; while ! $GATE_LIVE && stray=\$(ps -Ao %cpu=,comm= | awk '/$_turns_work\\/pw\\// { c += \$1 } END { print int(c) }') && [ \"\$stray\" -gt 10 ] && [ \$s -lt 150 ]; do s=\$((s+1)); sleep 2; done; if $GATE_LIVE; then _hb=1; else [ \"\$stray\" -le 10 ] || echo \"$_turns_name: measuring beside browsers no turn owns (\$stray% CPU: a run started outside the runner): its numbers are noisier\"; fi"
#   TAKE_TURN  takes one free turn for the shell it runs in (its name in $TURN: 1..3, or g1.. for a priority caller; its pid,
#              host and kind recorded), trying every RUNNER_TURN_POLL seconds (default 2), sweeping stale turns while waiting.
#              A priority caller exits 1 with a message after RUNNER_TURN_TRIES looks (default 300, ten minutes), any other after
#              as many (default 600, twenty) while the line stood: no turn taken or given back. While a
#              measurement holds the Mac, or the gate's runs leave a look no room, the wait is not counted against
#              those tries. A normal caller also waits while a priority measurement waits for the Mac (turn-priority/); a
#              priority caller waits only while other gate runs hold every one of RUNNER_GATE_TURNS, never for a look.
#   HOLD_TURNS for a measurement: holds the Mac (turn-held, so no new turn starts), then takes the three turns one by one as
#              the running looks end and waits for the gate turns to empty (sweeping any dead holder on each wait tick),
#              waiting RUNNER_HOLD_WAIT seconds at most (default 2400: a look runs to its end, it is never cut short; a normal
#              one first keeps its place in the line until that has stood for RUNNER_LINE_WAIT seconds, by default as many), then
#              waits up to five minutes for browsers of the work folder that no turn owns (a run started by hand) to fall
#              idle (their CPU summed, so a finished run's idle browser left behind does not count), and names any still busy
#              in its output rather than failing on them. A priority measurement registers a ticket in turn-priority/ so
#              normal callers leave the next freed turn to it; a normal one waits while a gate runs, and gives back what it
#              took and waits again when a gate begins while it waits for the Mac to fall quiet.
if [ -n "$_turns_prio" ]; then
  COUNT="if ! $_turns_fits; then echo 4; elif $_turns_held_block; then echo 3; else $_turns_browsers; f=\$(($_turns_gate_turns - b)); [ \$f -gt 3 ] && f=3; [ \$f -lt 0 ] && f=0; echo \$((3 - f)); fi"
  WAIT_GATE=":"
  TAKE_TURN="$SWEEP; n=0; h=0; TURN=; _tk=g; _tf=g; until $_turns_urgent && $_turns_ask && ! $_turns_held_block && $_turns_first && { $_turns_browsers; [ \$b -lt $_turns_gate_turns ]; } && { $_turns_gate_take; }; do if $_turns_held_block; then h=\$((h+1)); [ \$h -gt 1800 ] && { echo '$_turns_name: a measurement held the second Mac for an hour'; exit 1; }; else $_turns_tick; [ \$n -gt ${RUNNER_TURN_TRIES:-300} ] && { echo '$_turns_name: no turn came free in $((${RUNNER_TURN_TRIES:-300} * 2 / 60)) minutes'; exit 1; }; if $_turns_first; then _ts=0; else $_turns_browsers; if [ \$b -lt $_turns_gate_turns ]; then $_turns_pass; else _ts=0; fi; fi; fi; sleep $_turns_poll; $SWEEP; done; printf '%s %s priority%s\n' \$\$ \"\$(hostname -s)\" '${RUNNER_TURN_WHAT:+ $RUNNER_TURN_WHAT}' > ~/$_turns_work/turn-\$TURN.pid; $_turns_leave"
  HOLD_TURNS="$SWEEP; $_turns_urgent; mkdir -p ~/$_turns_work/turn-priority; printf '%s %s\n' \$\$ \"\$(hostname -s)\" > ~/$_turns_work/turn-priority/\$\$; w=\$(( ${RUNNER_HOLD_WAIT:-2400} / 2 )); n=0; until $_turns_urgent && mkdir ~/$_turns_work/turn-held 2>/dev/null; do $_turns_tick; [ \$n -gt \$w ] && { rm -f ~/$_turns_work/turn-priority/\$\$; echo '$_turns_name: another measurement held the second Mac for the whole wait'; exit 1; }; sleep $_turns_poll; $SWEEP; done; printf '%s %s priority\n' \$\$ \"\$(hostname -s)\" > ~/$_turns_work/turn-held.pid; rm -f ~/$_turns_work/turn-priority/\$\$; rmdir ~/$_turns_work/turn-priority 2>/dev/null || true; for i in $_turns_all; do until mkdir ~/$_turns_work/turn-\$i 2>/dev/null; do $_turns_tick; [ \$n -gt \$w ] && { echo '$_turns_name: the second Mac did not fall quiet for a measurement in \$(( ${RUNNER_HOLD_WAIT:-2400} / 60 )) minutes (running looks: '\$(ls -d ~/$_turns_work/turn-[0-9] 2>/dev/null | wc -l)')'; exit 1; }; sleep $_turns_poll; $SWEEP; done; printf '%s %s priority\n' \$\$ \"\$(hostname -s)\" > ~/$_turns_work/turn-\$i.pid; done; while $_turns_gate_busy || $_turns_suites; do $_turns_tick; [ \$n -gt \$w ] && { echo '$_turns_name: the second Mac did not fall quiet for a measurement in \$(( ${RUNNER_HOLD_WAIT:-2400} / 60 )) minutes (running gate looks)'; exit 1; }; sleep $_turns_poll; $SWEEP; done; $_turns_stray"
else
  COUNT="$_turns_own; if ! $_turns_fits; then echo 4; elif [ -d ~/$_turns_work/turn-held ] || ! $_turns_room || ! $_turns_last; then echo 3; else $_turns_batch; _tl=lm; ! $_turns_theirs || _tl=l; _tb=\$l; l=\$((l + \$(ls ~/$_turns_work/turn-wait 2>/dev/null | grep -c -- \"-[\$_tl]\\\$\") + $_turns_coming)); if [ \$_tb -ge 3 ] && [ \$l -lt $_turns_most ]; then l=2; elif [ \$l -gt 3 ]; then l=3; fi; echo \$l; fi"
  ASK_ROOM="$SWEEP; mkdir -p ~/$_turns_work/turn-comes; find ~/$_turns_work/turn-comes -type f -mmin +5 -exec rm -f {} + 2>/dev/null; : >~/$_turns_work/turn-asks; _turns_count() { $COUNT; }; _ta=\$(_turns_count); [ \$_ta -gt 2 ] || : >~/$_turns_work/turn-comes/$_turns_token-l; echo \$_ta"
  WAIT_GATE="$SWEEP; _gw=0; while [ -n \"\$(find ~/$_turns_work/turn-gate -maxdepth 1 -type f 2>/dev/null | head -1)\" ]; do if [ \"\$_gw\" = 0 ]; then _gw=\$(date +%s); echo '$_turns_name: waiting for a running gate to finish on the second Mac' >&2; fi; sleep $_turns_poll; $SWEEP; done; if [ \"\$_gw\" -gt 0 ]; then echo \"$_turns_name: waited \$((\$(date +%s) - _gw)) s for a running gate; resuming\" >&2; fi"
  TAKE_TURN="$SWEEP; n=0; h=0; TURN=; _tk=l; until $_turns_ask && [ ! -d ~/$_turns_work/turn-held ] && $_turns_look && $_turns_mine && [ -z \"\$(find ~/$_turns_work/turn-priority -maxdepth 1 -type f 2>/dev/null | head -1)\" ] && $_turns_room && $_turns_last && { { mkdir ~/$_turns_work/turn-1 2>/dev/null && TURN=1; } || { mkdir ~/$_turns_work/turn-2 2>/dev/null && TURN=2; } || { mkdir ~/$_turns_work/turn-3 2>/dev/null && TURN=3; } || { [ \$l -ge 3 ] && for TURN in \$(printf '%s\n' $_turns_all | sed 1,3d) ''; do [ -z \"\$TURN\" ] || ! mkdir ~/$_turns_work/turn-\$TURN 2>/dev/null || break; done; [ -n \"\$TURN\" ]; }; }; do $_turns_moves; if [ -d ~/$_turns_work/turn-held ] || ! $_turns_beside || ! $_turns_last; then h=\$((h+1)); [ \$h -gt $_turns_still ] && { echo \"$_turns_name: no turn came free: $_turns_stood\"; exit 1; }; else $_turns_tick; [ \$n -gt ${RUNNER_TURN_TRIES:-$_turns_still} ] && { echo \"$_turns_name: no turn came free: $_turns_stood\"; exit 1; }; fi; $_turns_stand; sleep $_turns_poll; $SWEEP; done; printf '%s %s normal %s\n' \$\$ \"\$(hostname -s)\" '$_turns_lane' > ~/$_turns_work/turn-\$TURN.pid; $_turns_leave"
  HOLD_TURNS="$SWEEP; w=\$(( ${RUNNER_HOLD_WAIT:-2400} / 2 )); lw=\$(( ${RUNNER_LINE_WAIT:-${RUNNER_HOLD_WAIT:-2400}} / 2 )); n=0; _tk=m; while :; do _gw=0; until $_turns_ask && $_turns_measure && $_turns_first && [ -z \"\$(find ~/$_turns_work/turn-priority -maxdepth 1 -type f 2>/dev/null | head -1)\" ] && mkdir ~/$_turns_work/turn-held 2>/dev/null; do if $GATE_LIVE; then if [ \"\$_gw\" = 0 ]; then _gw=\$(date +%s); echo '$_turns_name: waiting for a running gate to finish on the second Mac' >&2; fi; else if [ \"\$_gw\" -gt 0 ]; then echo \"$_turns_name: waited \$((\$(date +%s) - _gw)) s for a running gate; resuming\" >&2; _gw=0; fi; $_turns_moves; $_turns_tick; [ \$n -gt \$lw ] && { echo \"$_turns_name: another measurement held the second Mac for the whole wait: $_turns_stood\"; exit 1; }; $_turns_stand; fi; sleep $_turns_poll; $SWEEP; done; if [ \"\$_gw\" -gt 0 ]; then echo \"$_turns_name: waited \$((\$(date +%s) - _gw)) s for a running gate; resuming\" >&2; fi; printf '%s %s normal %s\n' \$\$ \"\$(hostname -s)\" '$_turns_lane' > ~/$_turns_work/turn-held.pid; $_turns_began; $_turns_leave; n=0; _hb=; for i in $_turns_all; do until mkdir ~/$_turns_work/turn-\$i 2>/dev/null; do $GATE_LIVE && { _hb=1; break 2; }; $_turns_tick; [ \$n -gt \$w ] && { echo '$_turns_name: the second Mac did not fall quiet for a measurement in \$(( ${RUNNER_HOLD_WAIT:-2400} / 60 )) minutes (running looks: '\$(ls -d ~/$_turns_work/turn-[0-9] 2>/dev/null | wc -l)')'; exit 1; }; sleep $_turns_poll; $SWEEP; done; printf '%s %s normal %s\n' \$\$ \"\$(hostname -s)\" '$_turns_lane' > ~/$_turns_work/turn-\$i.pid; done; while [ -z \"\$_hb\" ] && { $_turns_gate_busy || $_turns_suites; }; do $GATE_LIVE && { _hb=1; break; }; $_turns_tick; [ \$n -gt \$w ] && { echo '$_turns_name: the second Mac did not fall quiet for a measurement in \$(( ${RUNNER_HOLD_WAIT:-2400} / 60 )) minutes (running gate looks or a suite)'; exit 1; }; sleep $_turns_poll; $SWEEP; done; [ -z \"\$_hb\" ] && { $_turns_stray_gated; }; [ -z \"\$_hb\" ] && break; $RELEASE_HOLD; echo '$_turns_name: a gate began while the measurement waited for the second Mac to fall quiet: it gave back what it held' >&2; done"
fi
# A lane's suite (its build, checks and tests) opens no browser, so it takes none of the three turns: it has a place of its own,
# turn-1s to turn-3s, which like a turn is swept, reniced and given back (RELEASE_TURN), and which every measurement waits for.
#   SUITE_COUNT  how many suites run, or 3 when another has no room: a measurement holds the Mac, or one let in has yet to begin;
#                and beside one at work also while a gate runs, for 20 s after the last began, and with fewer than
#                RUNNER_SUITE_CORES cores idle (4, about what one keeps busy). 4 as COUNT.
#   TAKE_SUITE   takes a place ($TURN: 1s to 3s), waiting as TAKE_TURN does: not while a measurement holds the Mac or waits in its
#                own time, nor while a gate's make runs.
_turns_suites_n="\$(find ~/$_turns_work -maxdepth 1 -type d -name 'turn-[0-9]s' 2>/dev/null | grep -c .)"
SUITE_COUNT="_sn=$_turns_suites_n; if ! $_turns_fits; then echo 4; elif [ -d ~/$_turns_work/turn-held ] || $(_turns_waits s) || { [ \$_sn -gt 0 ] && { $GATE_LIVE || [ -n \"\$(find ~/$_turns_work -maxdepth 1 -type f -name 'turn-[0-9]s.pid' -mtime -20s 2>/dev/null | head -1)\" ] || [ \"\$(LC_ALL=C top -l 2 -s 1 -n 0 | awk -v n=\"\$(sysctl -n hw.ncpu)\" '/^CPU usage/ { i = \$(NF - 1) + 0 } END { print int(i * n / 100) }')\" -lt ${RUNNER_SUITE_CORES:-4} ]; }; } 2>/dev/null; then echo 3; else echo \$_sn; fi"
_turns_suite="{ $_turns_batch; [ ! -d ~/$_turns_work/turn-held ] && ! $_turns_making && ! $_turns_row && { $GATE_LIVE || $_turns_theirs || ! $(_turns_waits m); }; }"
TAKE_SUITE="$SWEEP; n=0; TURN=; _tk=s; _tf=s; while :; do until $_turns_ask && $_turns_suite && $_turns_first && { { mkdir ~/$_turns_work/turn-1s 2>/dev/null && TURN=1s; } || { mkdir ~/$_turns_work/turn-2s 2>/dev/null && TURN=2s; } || { mkdir ~/$_turns_work/turn-3s 2>/dev/null && TURN=3s; }; }; do $_turns_moves; $_turns_tick; [ \$n -gt ${RUNNER_TURN_TRIES:-$_turns_still} ] && { echo \"$_turns_name: no place came free for a suite: $_turns_stood\"; exit 1; }; if $_turns_suite && ! $_turns_first; then $_turns_pass; else _ts=0; fi; sleep $_turns_poll; $SWEEP; done; printf '%s %s normal %s suite\n' \$\$ \"\$(hostname -s)\" '$_turns_lane' > ~/$_turns_work/turn-\$TURN.pid; [ -d ~/$_turns_work/turn-held ] || break; rm -f ~/$_turns_work/turn-\$TURN.pid; rmdir ~/$_turns_work/turn-\$TURN 2>/dev/null; TURN=; done; $_turns_leave"
# RELEASE_TURN  frees only the single turn ($TURN, or the updated turn recorded in tmp/run-$$/turn after a cooperative yield)
#               this shell took, leaving any other holder's turn untouched. Each pid file is read once, in braces: zsh (the
#               build Mac's shell) prints a missing file's error past a trailing 2>/dev/null, and a yielded run's first turn
#               may be gone.
RELEASE_TURN="$_turns_leave; $_turns_calm; rm -f ~/$_turns_work/turn-priority/\$\$ 2>/dev/null; rmdir ~/$_turns_work/turn-priority 2>/dev/null || true; _rt=\${TURN:-}; [ -f ~/$_turns_work/tmp/run-\$\$/turn ] && { read -r _rt _ <~/$_turns_work/tmp/run-\$\$/turn; } 2>/dev/null; _ro=\${TURN:-}; [ \"\$_ro\" = \"\$_rt\" ] && _ro=; for _k in \$_rt \$_ro; do p=; { read -r p _ <~/$_turns_work/turn-\$_k.pid; } 2>/dev/null; [ \"\$p\" = \"\$\$\" ] && rm -f ~/$_turns_work/turn-\$_k.pid && rmdir ~/$_turns_work/turn-\$_k 2>/dev/null; done; true"
