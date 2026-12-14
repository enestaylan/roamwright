# Concurrency turn locks on a remote runner host (sourced by remote-runner.sh and world guards).
# Each active turn is ~/<RUNNER_WORK_DIR>/turn-N alongside turn-N.pid (holding "<pid> <host>"); a measurement that needs
# the Mac quiet first holds it (~/<RUNNER_WORK_DIR>/turn-held with turn-held.pid), so no new turn starts while it waits
# for the running ones to end:
#   SWEEP  frees stale turns and a stale hold (immediately if the holder PID exited, printing one line to stderr, or after
#          20 minutes if unowned).
#   COUNT  prints the number of currently held turns (0..3), and 3 while a measurement holds the Mac, so a look that may run on
#          either Mac goes to the other one instead of queueing behind the measurement.
_turns_work="${RUNNER_WORK_DIR:-roamwright-work}"
_turns_poll="${RUNNER_TURN_POLL:-2}"
SWEEP="for f in \$(find ~/$_turns_work -maxdepth 1 -type f -name 'turn-[0-9].pid' -o -maxdepth 1 -type f -name 'turn-held.pid' 2>/dev/null); do [ -d \${f%.pid} ] || rm -f \$f; done; for t in \$(find ~/$_turns_work -maxdepth 1 -type d -name 'turn-[0-9]' -o -maxdepth 1 -type d -name 'turn-held' 2>/dev/null); do p=; read -r p _ <\$t.pid 2>/dev/null; if [ -n \"\$p\" ]; then case \"\$p\" in 0|*[!0-9]*) alive=0 ;; *) kill -0 \"\$p\" 2>/dev/null && alive=1 || alive=0 ;; esac; [ \"\$alive\" = 1 ] || { rm -f \$t.pid; rmdir \$t 2>/dev/null && echo \"removed a stale \$t left by pid \$p\" >&2; }; else if [ -n \"\$(find \$t -maxdepth 0 -mmin +20 2>/dev/null)\" ]; then rmdir \$t 2>/dev/null && echo \"removed a stale \$t left by pid unknown\" >&2; fi; fi; done"
COUNT="if [ -d ~/$_turns_work/turn-held ]; then echo 3; else find ~/$_turns_work -maxdepth 1 -type d -name 'turn-[0-9]' | wc -l; fi"
#   TAKE_TURN  takes one free turn for the shell it runs in (its number in $TURN, its pid and host recorded), trying every
#              RUNNER_TURN_POLL seconds (default 2) RUNNER_TURN_TRIES times (default 300, ten minutes), sweeping stale turns
#              while waiting, and exits 1 with a message when none came free. While a measurement holds the Mac the wait is
#              not counted against those tries (up to an hour more), since the hold ends on its own when the measurement does.
TAKE_TURN="n=0; h=0; TURN=; until [ ! -d ~/$_turns_work/turn-held ] && { { mkdir ~/$_turns_work/turn-1 2>/dev/null && TURN=1; } || { mkdir ~/$_turns_work/turn-2 2>/dev/null && TURN=2; } || { mkdir ~/$_turns_work/turn-3 2>/dev/null && TURN=3; }; }; do if [ -d ~/$_turns_work/turn-held ]; then h=\$((h+1)); [ \$h -gt 1800 ] && { echo '${RUNNER_NAME:-runner}: a measurement held the second Mac for an hour'; exit 1; }; else n=\$((n+1)); [ \$n -gt ${RUNNER_TURN_TRIES:-300} ] && { echo '${RUNNER_NAME:-runner}: no turn came free in $((${RUNNER_TURN_TRIES:-300} * 2 / 60)) minutes'; exit 1; }; fi; sleep $_turns_poll; $SWEEP; done; printf '%s %s\n' \$\$ \"\$(hostname -s)\" > ~/$_turns_work/turn-\$TURN.pid"
#   HOLD_TURNS  for a measurement: holds the Mac (turn-held, so no new turn starts), then takes the three turns one by one as
#               the running looks end (sweeping any dead holder on each wait tick), waiting RUNNER_HOLD_WAIT seconds at most
#               (default 2400: a look runs to its end, it is never cut short), then waits up to five minutes for browsers of
#               the work folder that no turn owns (a run started by hand) to fall idle (their CPU summed, so a finished run's
#               idle browser left behind does not count), and names any still busy in its output rather than failing on them.
HOLD_TURNS="w=\$(( ${RUNNER_HOLD_WAIT:-2400} / 2 )); n=0; until mkdir ~/$_turns_work/turn-held 2>/dev/null; do n=\$((n+1)); [ \$n -gt \$w ] && { echo '${RUNNER_NAME:-runner}: another measurement held the second Mac for the whole wait'; exit 1; }; sleep $_turns_poll; $SWEEP; done; printf '%s %s\n' \$\$ \"\$(hostname -s)\" > ~/$_turns_work/turn-held.pid; for i in 1 2 3; do until mkdir ~/$_turns_work/turn-\$i 2>/dev/null; do n=\$((n+1)); [ \$n -gt \$w ] && { echo '${RUNNER_NAME:-runner}: the second Mac did not fall quiet for a measurement in \$(( ${RUNNER_HOLD_WAIT:-2400} / 60 )) minutes (running looks: '\$(ls -d ~/$_turns_work/turn-[0-9] 2>/dev/null | wc -l)')'; exit 1; }; sleep $_turns_poll; $SWEEP; done; printf '%s %s\n' \$\$ \"\$(hostname -s)\" > ~/$_turns_work/turn-\$i.pid; done; s=0; while stray=\$(ps -Ao %cpu=,comm= | awk '/$_turns_work\\/pw\\// { c += \$1 } END { print int(c) }') && [ \"\$stray\" -gt 10 ] && [ \$s -lt 150 ]; do s=\$((s+1)); sleep 2; done; [ \"\$stray\" -le 10 ] || echo \"${RUNNER_NAME:-runner}: measuring beside browsers no turn owns (\$stray% CPU: a run started outside the runner): its numbers are noisier\""
# RELEASE_HOLD  frees only what this shell took of the hold and the three turns (each pid file checked), so a measurement
#               that exits part way through its wait never frees a turn a running look owns.
RELEASE_HOLD="for t in 1 2 3 held; do p=; read -r p _ <~/$_turns_work/turn-\$t.pid 2>/dev/null; [ \"\$p\" = \"\$\$\" ] && rm -f ~/$_turns_work/turn-\$t.pid && rmdir ~/$_turns_work/turn-\$t 2>/dev/null; done; true"
# RELEASE_TURN  frees only the single turn ($TURN) this shell took, leaving any other holder's turn untouched.
RELEASE_TURN="p=; read -r p _ <~/$_turns_work/turn-\$TURN.pid 2>/dev/null; [ \"\$p\" = \"\$\$\" ] && rm -f ~/$_turns_work/turn-\$TURN.pid && rmdir ~/$_turns_work/turn-\$TURN 2>/dev/null; true"
