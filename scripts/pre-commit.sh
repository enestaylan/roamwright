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
[ "$err" = 0 ] || exit "$err"

# In Roamwright, a worktree beside the main checkout hears of its names, comments and ESLint at its commit, not first at its gate.
if [ -f scripts/lint.sh ] && [ -f scripts/readable.mjs ] && [ "$(git worktree list --porcelain | sed -n '1s/^worktree //p')" != "$repo_root" ]; then
  # shellcheck disable=SC2086 # one word a file
  told=$(sh scripts/lint.sh --files $staged_files 2>&1) ||
    printf '%s\n' "$told" "pre-commit: committed, but the lint will refuse what is told above: mend it with your next commit" >&2
fi
