#!/bin/sh
# Refuses a merge of main into a branch's own worktree while main holds commits that are not pushed: a release still under test stands
# there and may be taken back, and the branch would bring it in again. Called by the merge and commit hooks.
set -eu
git_dir=$(git rev-parse --absolute-git-dir)
[ "$git_dir" != "$(git rev-parse --path-format=absolute --git-common-dir)" ] || exit 0 # the main checkout is where a release is made
[ -f "$git_dir/MERGE_HEAD" ] || exit 0
git rev-parse -q --verify refs/remotes/origin/main >/dev/null && git rev-parse -q --verify refs/heads/main >/dev/null || exit 0
for commit in $(git rev-list --first-parent refs/remotes/origin/main..refs/heads/main); do
  while read -r merged; do
    ! git merge-base --is-ancestor "$commit" "$merged" || {
      echo "main-as-pushed: $(git log -1 --format='%h (%s)' "$commit") stands on main and is not pushed: it may be taken back. git merge --abort, then git merge origin/main" >&2
      exit 1
    }
  done <"$git_dir/MERGE_HEAD"
done
