# Concurrency turn locks on a remote runner host (sourced by remote-runner.sh and world guards).
# Each active turn is ~/<RUNNER_WORK_DIR>/turn-N alongside turn-N.pid:
#   SWEEP  frees stale turns (immediately if the holder PID exited, or after 20 minutes if unowned).
#   COUNT  prints the number of currently held turns (0..3).
_turns_work="${RUNNER_WORK_DIR:-roamwright-work}"
SWEEP="for f in \$(find ~/$_turns_work -maxdepth 1 -type f -name 'turn-[0-9].pid'); do [ -d \${f%.pid} ] || rm -f \$f; done; for t in \$(find ~/$_turns_work -maxdepth 1 -type d -name 'turn-[0-9]'); do p=\$(cat \$t.pid 2>/dev/null); if [ -n \"\$p\" ]; then kill -0 \$p 2>/dev/null || { rm -f \$t.pid; rmdir \$t 2>/dev/null; }; else find \$t -maxdepth 0 -mmin +20 -exec rmdir {} \\; 2>/dev/null; fi; done"
COUNT="find ~/$_turns_work -maxdepth 1 -type d -name 'turn-[0-9]' | wc -l"
