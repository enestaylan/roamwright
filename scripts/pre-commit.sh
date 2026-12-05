#!/bin/sh
# Shared git pre-commit hook for Roamwright and worlds built on it.
# Runs `make format` before recording a commit, refuses partial staging alongside unstaged hunks,
# and re-stages cleanly formatted files.
set -eu

repo_root=$(git rev-parse --show-toplevel)
cd "$repo_root"

staged_files=$(git diff --cached --name-only --diff-filter=ACMR)
[ -n "$staged_files" ] || exit 0

unstaged_before=$(git diff --name-only)

make --no-print-directory format

err=0
old_ifs=$IFS
IFS='
'
for file in $staged_files; do
  [ -n "$file" ] && [ -e "$file" ] || continue
  was_unstaged=0
  for u in $unstaged_before; do
    if [ "$u" = "$file" ]; then
      was_unstaged=1
      break
    fi
  done
  if [ "$was_unstaged" = 1 ]; then
    echo "pre-commit: '$file' had unstaged hunks alongside staged changes; stage or stash before committing so 'make format' can stage cleanly." >&2
    err=1
  else
    git add -- "$file"
  fi
done
IFS=$old_ifs
exit "$err"
