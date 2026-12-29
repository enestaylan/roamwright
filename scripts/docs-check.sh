#!/bin/sh
# Reads the API pages' sources as TypeDoc does and refuses a warning about the engine's own comments: a link that leads nowhere, a parameter described that
# is not there. It runs once for the files it reads, which key its pass (the engine's own version aside), so a release asks nothing
# of a tree that was checked. It runs no example: test/docs-examples.test.js runs those, and a change's check hands it the files it changed (EXAMPLES).
#
#   sh scripts/docs-check.sh    # unless they passed with these files (ONCE=0 checks them anyway)
#
# A link to something in another module names the module: {@link geometry/land/heightfield!heightfieldSampler | heightfieldSampler}.
# What a module does not export cannot be linked: write its name in backticks.
set -eu
cd "$(dirname "$0")/.."
sources="index.js geometry/*.js geometry/*/*.js math/*.js math/*/*.js motion/*.js motion/*/*.js rendering/*.js rendering/*/*.js runtime/*.js runtime/*/*.js docs/*.md docs/catalogue/*.md"
if [ "${1:-}" = --build ]; then
  # the pages' 5,800 files are written only for a link to a heading, which TypeDoc looks for in what it wrote
  # shellcheck disable=SC2086 # a list of patterns
  if grep -qE '\]\([^):]*#' $sources; then emit=docs; else emit=none; fi
  said=$(npx typedoc --logLevel Warn --emit "$emit" 2>&1) || {
    echo "$said" >&2
    exit 1
  }
  # a package's own comments are not ours to mend, and TypeDoc's count of all of them says nothing here
  ours=$(echo "$said" | sed "s/$(printf '\033')\[[0-9;]*m//g" | grep -v -e 'node_modules/' -e '^\[warning\] Found ' | grep . || true)
  # a link TypeDoc cannot read it leaves as it was written, without a word
  if [ -z "$ours" ] && [ "$emit" = docs ]; then
    ours=$(node --input-type=module -e 'import { deadLinks } from "./scripts/sitemap.mjs"; for (const line of deadLinks("build/docs")) console.log(line)')
  fi
  [ -z "$ours" ] && exit 0
  echo "$ours" >&2
  echo "docs-check: mend the comments named above; the top of scripts/docs-check.sh says how a link is written" >&2
  exit 1
fi
ONCE_TREE=$({
  # shellcheck disable=SC2086 # a list of patterns
  cat $sources typedoc.json scripts/docs-check.sh
  node -p 'JSON.stringify(JSON.parse(fs.readFileSync("package-lock.json")).packages["node_modules/typedoc"])'
} | shasum | cut -c1-40)
export ONCE_TREE
[ -n "${ONCE_PASSED_DIR:-}" ] || ONCE_PASSED_DIR=$(git rev-parse --path-format=absolute --git-common-dir)/passed
export ONCE_PASSED_DIR
sh scripts/once.sh docs sh scripts/docs-check.sh --build
echo "docs-check: the API pages have no warning"
