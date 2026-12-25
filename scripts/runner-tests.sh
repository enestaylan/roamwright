#!/bin/sh
# The tests of the tools that queue, send and end runs (scripts/runner-tests.txt): turns, remote makes, simulator and servers.
# They judge no world and no drawing, and wait on clocks, so `make test` and `make check` leave them out; a release runs them,
# once for the files they read, the Makefile and the packages locked (the engine's own version aside), which key their pass.
#
#   sh scripts/runner-tests.sh           # runs them, unless they passed with these files (ONCE=0 runs them anyway)
#   sh scripts/runner-tests.sh --reads   # prints the files they read: a change to one of them asks for this run
set -eu
cd "$(dirname "$0")/.."
tests=$(cat scripts/runner-tests.txt)
# shellcheck disable=SC2086 # one word a test
reads=$(ls $tests scripts/runner-tests.txt scripts/runner-tests.sh test/turn-waits.cjs tools/*.sh tools/*.py tools/remote-yield.cjs \
  scripts/serve.py scripts/site.mjs scripts/once.sh Makefile | LC_ALL=C sort)
if [ "${1:-}" = --reads ]; then
  echo "$reads"
  exit 0
fi
# shellcheck disable=SC2086
ONCE_TREE=$({
  for file in $reads; do echo "$file" && cat "$file"; done
  node -p 'const lock = JSON.parse(fs.readFileSync("package-lock.json")); delete lock.version; delete lock.packages[""].version; JSON.stringify(lock)'
} | shasum | cut -c1-40)
export ONCE_TREE
# what a gate hands down to its own runs (its rank, its turn) is no test's
for name in $(env | grep -oE '^(RUNNER|TURN|JOB|SIM|REMOTE_MAKE)_[A-Z_]+'); do unset "$name"; done
[ -n "${ONCE_PASSED_DIR:-}" ] || ONCE_PASSED_DIR=$(git rev-parse --path-format=absolute --git-common-dir)/passed
export ONCE_PASSED_DIR
# shellcheck disable=SC2086
exec sh scripts/once.sh runner-tests node scripts/run-tests.mjs $tests
