#!/bin/sh
# How much of this Mac's CPU is free right now, in percent of all its cores (100 = idle), sampled over a second: what a quiet
# measurement asks, rather than the load average, which counts waiting threads, trails a minute behind and stays high for a
# minute after other work is stopped (quiet_pause in turn-queue.sh). Processes whose command line matches
# HOST_CPU_EXCLUDE (an extended regular expression: the measured run's own, such as the simulator's) count as free.
#
#   sh tools/host-cpu.sh            # prints e.g. 87
#   HOST_CPU_FREE=40 sh ...         # prints 40 (tests)
#   HOST_CPU_SAMPLE=2 sh ...        # samples over 2 s (default 1)
set -u
if [ -n "${HOST_CPU_FREE:-}" ]; then
  printf '%s\n' "$HOST_CPU_FREE"
  exit 0
fi
sample=${HOST_CPU_SAMPLE:-1}
if command -v top >/dev/null 2>&1 && [ "$(uname -s)" = Darwin ]; then
  # the second report covers the sample; the first covers the time since boot
  idle=$(top -l 2 -s "$sample" -n 0 2>/dev/null | awk '/^CPU usage/ { for (i = 1; i <= NF; i++) if ($(i + 1) == "idle") v = $i } END { sub("%", "", v); print v }')
  cores=$(sysctl -n hw.ncpu)
elif [ -r /proc/stat ]; then
  read_stat() { awk '/^cpu / { t = 0; for (i = 2; i <= NF; i++) t += $i; print t, $5 + $6 }' /proc/stat; }
  first=$(read_stat)
  sleep "$sample"
  idle=$(printf '%s %s\n' "$first" "$(read_stat)" | awk '{ d = $3 - $1; print d > 0 ? 100 * ($4 - $2) / d : 100 }')
  cores=$(getconf _NPROCESSORS_ONLN)
else
  exit 1
fi
[ -n "$idle" ] || exit 1
excluded=0
if [ -n "${HOST_CPU_EXCLUDE:-}" ]; then
  excluded=$(ps -A -o %cpu=,command= 2>/dev/null | grep -E -- "$HOST_CPU_EXCLUDE" | grep -v -- 'grep -E' | awk '{ s += $1 } END { print s + 0 }')
fi
awk -v idle="$idle" -v ex="$excluded" -v n="$cores" 'BEGIN { f = idle + ex / n; if (f > 100) f = 100; printf "%d\n", f + 0.5 }'
