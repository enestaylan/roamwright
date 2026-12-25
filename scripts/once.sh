#!/bin/sh
# Runs a check once per source tree: `sh scripts/once.sh <name> <command...>`. When the checkout has nothing uncommitted
# and the check passed before on the same tree (in any worktree of this repository), it is not run again: the gate's pass
# on a lane's branch stands for the ship's merge when the merge's tree is the same, and the release's `make check` for a
# tree the gate checked. `ONCE=0` runs it anyway. A pass of some tests alone (`make check TESTS="..."`) stands too, and names them.
# A run of tests that is stopped keeps the files that passed (TEST_PASSES, scripts/run-tests.mjs): the next on the tree runs the rest.
# A pass is written only for a tree nothing changed during the run.
# A copy with no git (tools/remote-make.sh's, on another Mac) is given its tree, read where git is, as ONCE_TREE (empty when
# that checkout had changes) and the folder its passes are recorded in as ONCE_PASSED_DIR; it then reads nothing from git.
set -eu
name=$1
shift
if [ -n "${ONCE_TREE+set}" ]; then
  passed=${ONCE_PASSED_DIR:?ONCE_TREE needs ONCE_PASSED_DIR}
  tree=$ONCE_TREE
else
  passed=${ONCE_PASSED_DIR:-$(git rev-parse --git-common-dir)/passed}
  tree=
  [ -n "$(git status --porcelain)" ] || tree=$(git rev-parse 'HEAD^{tree}')
fi
[ "${ONCE:-1}" != 0 ] || tree=
if [ -n "$tree" ] && [ -e "$passed/$name-$tree" ]; then
  echo "$name: passed already on this tree (${tree%"${tree#????????????}"}), not run again (ONCE=0 runs it)"
  exit 0
fi
if [ -n "$tree" ]; then
  mkdir -p "$passed"
  export TEST_PASSES="$passed/$name-$tree.files"
fi
"$@"
# a tree read here must still be the one checked; a tree given was read before the copy was made, which nothing changes
if [ -n "$tree" ] && { [ -n "${ONCE_TREE+set}" ] || { [ -z "$(git status --porcelain)" ] && [ "$(git rev-parse 'HEAD^{tree}')" = "$tree" ]; }; }; then
  mkdir -p "$passed"
  find "$passed" -type f -mtime +30 -delete 2>/dev/null || true
  echo "${TESTS:+of its tests: $TESTS}" >"$passed/$name-$tree"
fi
