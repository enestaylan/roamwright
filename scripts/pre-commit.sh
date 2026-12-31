#!/bin/sh
# Shared git pre-commit hook for Roamwright and worlds built on it.
# Runs `make format` before recording a commit, refuses partial staging alongside unstaged hunks,
# and re-stages cleanly formatted files.
set -eu

repo_root=$(git rev-parse --show-toplevel)
cd "$repo_root"
[ ! -f scripts/main-as-pushed.sh ] || sh scripts/main-as-pushed.sh # a merge whose conflicts were settled by hand

staged_files=$(git diff --cached --name-only --diff-filter=ACMR)
[ -n "$staged_files" ] || exit 0

unstaged_before=$(git diff --name-only)

make --no-print-directory format

# staged and not on the disk any more: nothing to stage again. All in one go: a merge can hold thousands of files.
present=$(printf '%s\n' "$staged_files" | while IFS= read -r file; do [ ! -e "$file" ] || printf '%s\n' "$file"; done)
both=$(printf '%s\n' "$present" | grep -Fx -e "$unstaged_before" || true)
[ -n "$unstaged_before" ] || both=''
if [ -n "$both" ]; then
  printf '%s\n' "$both" | while IFS= read -r file; do
    echo "pre-commit: '$file' had unstaged hunks alongside staged changes; stage or stash before committing so 'make format' can stage cleanly." >&2
  done
  exit 1
fi
[ -z "$present" ] || printf '%s\n' "$present" | git add --pathspec-from-file=-

# In Roamwright, a worktree beside the main checkout hears of its names, comments and ESLint at its commit, not first at its gate.
if [ -f scripts/lint.sh ] && [ -f scripts/readable.mjs ] && [ "$(git worktree list --porcelain | sed -n '1s/^worktree //p')" != "$repo_root" ]; then
  # shellcheck disable=SC2086 # one word a file
  told=$(sh scripts/lint.sh --files $staged_files 2>&1) ||
    printf '%s\n' "$told" "pre-commit: committed, but the lint will refuse what is told above: mend it with your next commit" >&2
fi
