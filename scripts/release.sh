#!/bin/sh
# Release the engine from the maintainer checkout's `main`, once the verified work is merged there:
#   make release              # the next patch version
#   make release BUMP=minor   # or major
# Checks the committer, formats (unless `make check` passed on the tree), runs `make check`, bumps package.json and
# package-lock.json, commits "Release v<version>", tags it, pushes the branch and the tag together, and creates the GitHub
# release. A published tag is never moved. The tag's
# push starts `.github/workflows/publish.yml`, which publishes the release to npm.
set -eu
cd "$(dirname "$0")/.."
bump=${1:-patch}
case "$bump" in patch | minor | major) ;; *)
  echo "release: BUMP is patch, minor or major" >&2
  exit 2
  ;;
esac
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
git fetch -q origin main --tags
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
passed="$(git rev-parse --path-format=absolute --git-common-dir)/passed/check-$(git rev-parse 'HEAD^{tree}')"
[ -z "$(git status --porcelain)" ] && [ -e "$passed" ] || make --no-print-directory format
[ -z "$(git status --porcelain)" ] || {
  echo "release: the checkout has changes that are not committed (formatting included): commit them first" >&2
  git status --short >&2
  exit 1
}
make --no-print-directory check
version=$(npm version --no-git-tag-version "$bump" | tr -d v)
git commit -q -am "Release v$version"
git tag -a "v$version" -m "Release v$version"
git push --atomic origin HEAD:refs/heads/main "refs/tags/v$version"
gh release create "v$version" --verify-tag --generate-notes
echo "release: v$version is out, and publish.yml takes it to npm. Downstream worlds can now pin v$version."
