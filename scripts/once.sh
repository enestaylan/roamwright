#!/bin/sh
# Runs a check once per source tree: `sh scripts/once.sh <name> <command...>`. When the checkout has nothing uncommitted
# and the check passed before on the same tree (in any worktree of this repository), it is not run again: the gate's pass
# on a lane's branch stands for the ship's merge when the merge's tree is the same, and the release's `make check` for a
# tree the gate checked. `ONCE=0` runs it anyway. A pass is written only for a tree nothing changed during the run.
set -eu
name=$1
shift
passed="$(git rev-parse --git-common-dir)/passed"
tree=
if [ "${ONCE:-1}" != 0 ] && [ -z "$(git status --porcelain)" ]; then
  tree=$(git rev-parse 'HEAD^{tree}')
  if [ -e "$passed/$name-$tree" ]; then
    echo "$name: passed already on this tree (${tree%"${tree#????????????}"}), not run again (ONCE=0 runs it)"
    exit 0
  fi
fi
"$@"
if [ -n "$tree" ] && [ -z "$(git status --porcelain)" ] && [ "$(git rev-parse 'HEAD^{tree}')" = "$tree" ]; then
  mkdir -p "$passed"
  find "$passed" -type f -mtime +30 -delete 2>/dev/null || true
  touch "$passed/$name-$tree"
fi
