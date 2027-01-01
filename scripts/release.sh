#!/bin/sh
# Release the engine from the maintainer checkout's `main`, once the verified work is merged there:
#   make release                # the next version, by semantic versioning: scripts/release-kind.mjs reads from what changed since the
#                               # last release whether it is a patch, a minor or a major one
#   make release BUMP=major     # at least this kind (a behaviour that changed under the same names); it never lowers what it is
#   make release-commit BUMP=   # its first half: the version, committed and tagged here, for a world to build on meanwhile
#   make release-push           # its second: the checks, then GitHub
# Checks the committer, formats (unless `make check` passed on the tree), lowers the counts of
# scripts/readable-counts.yaml to what is left, bumps package.json and package-lock.json, commits "Release v<version>" and
# tags it; then runs `make check` (unless it passed on the tree the release was made of), `make runner-tests` and `make open-pages`, pushes
# the branch and the tag together, and creates the GitHub release. When a check fails, the commit and the tag are taken
# back: nothing is pushed that has not passed. A published tag is never moved, and each part says how long it took. The
# tag's push starts `.github/workflows/publish.yml`, which publishes the release to npm.
set -eu
cd "$(dirname "$0")/.."
half=
case "${1:-}" in commit | push)
  half=$1
  shift
  ;;
esac
bump=${1:-}
part() { # part <its name> <command...>
  _part=$1 _since=$(date +%s)
  shift
  "$@" || return
  echo "release: $_part: $(($(date +%s) - _since)) s"
}
# The previous tree may already have passed, so make check may never see these names.
(
  set -f
  for file in ${TESTS:-}; do
    [ -f "$file" ] || {
      echo "release: missing test file: $file" >&2
      exit 2
    }
  done
)
case "$bump" in "" | patch | minor | major) ;; *)
  echo "release: BUMP is patch, minor or major" >&2
  exit 2
  ;;
esac
passed="$(git rev-parse --path-format=absolute --git-common-dir)/passed/check"
[ "$(git rev-parse --abbrev-ref HEAD)" = main ] && [ "$(git rev-parse --absolute-git-dir)" = "$(git rev-parse --path-format=absolute --git-common-dir)" ] || {
  echo "release: run from the maintainer checkout on main, not from a worktree" >&2
  exit 1
}
for who in GIT_AUTHOR_IDENT GIT_COMMITTER_IDENT; do
  case "$(git var "$who")" in "Enes TAYLAN <"*) ;; *)
    echo "release: $who is not the maintainer's: $(git var "$who")" >&2
    exit 1
    ;;
  esac
done
release_commit() {
  # its first half asks nothing of GitHub, which may not answer for minutes: the push refuses a main that had moved
  [ "$half" = commit ] || git fetch -q origin main --tags
  git merge-base --is-ancestor origin/main HEAD || {
    echo "release: GitHub's main has commits this checkout lacks: merge origin/main first" >&2
    exit 1
  }
  last=$(git describe --tags --abbrev=0 2>/dev/null || true)
  [ -z "$last" ] || [ "$(git rev-list --count "$last"..HEAD)" -gt 0 ] || {
    echo "release: nothing new since $last" >&2
    exit 1
  }
  # a tree that passed `make check` (lint holds its formatting) needs no formatting: the gate checked the lane's tree, and a
  # ship whose merge is that tree releases it without running the formatters over the whole engine again
  [ -z "$(git status --porcelain)" ] && [ -e "$passed-$(git rev-parse 'HEAD^{tree}')" ] || part formatting make --no-print-directory format
  [ -z "$(git status --porcelain)" ] || {
    echo "release: the checkout has changes that are not committed (formatting included): commit them first" >&2
    git status --short >&2
    exit 1
  }
  kind=$(node scripts/release-kind.mjs --at-least="$bump")
  node scripts/readable.mjs --lower
  version=$(npm version --no-git-tag-version "$kind" | tr -d v)
  git commit -q -am "Release v$version"
  git tag -a "v$version" -m "Release v$version"
}
checks() {
  # only the version and the lowered counts tell the release from the commit it was made of
  if [ -e "$passed-$(git rev-parse 'HEAD^^{tree}')" ]; then
    echo "check: passed already on the tree this release was made of"
  else
    part check make --no-print-directory check
  fi && part "runner tests" make --no-print-directory runner-tests && part "public pages" make --no-print-directory open-pages
}
release_push() {
  version=$(node -p "require('./package.json').version")
  [ "$(git rev-parse -q --verify "v$version^{commit}")" = "$(git rev-parse HEAD)" ] || {
    echo "release: main is not at the release's commit, v$version" >&2
    exit 1
  }
  checks || {
    git merge-base --is-ancestor HEAD origin/main && exit 1
    git tag -d "v$version" >/dev/null
    git reset -q --keep HEAD^
    echo "release: v$version did not pass, and is taken back" >&2
    exit 1
  }
  part push git push --atomic origin HEAD:refs/heads/main "refs/tags/v$version"
  gh release view "v$version" >/dev/null 2>&1 || part "GitHub release" gh release create "v$version" --verify-tag --generate-notes
  echo "release: v$version is out, and publish.yml takes it to npm. Downstream worlds can now pin v$version."
}
[ "$half" = push ] || release_commit
[ "$half" = commit ] || release_push
