#!/bin/sh
# Shared built-app verification for worlds built on Roamwright:
# optionally runs unit tests (unless CHECK_TESTED is non-empty), runs the publish-hygiene app check,
# and syntax-checks every built `app/*.js` ESM file in parallel with `node --check`.
#
# Config environment variables:
#   CHECK_ROOT        repository root (default: current directory)
#   CHECK_TESTED      skip unit test command when non-empty
#   CHECK_TEST_CMD    shell command running unit tests (default: "sh scripts/test.sh")
#   CHECK_VERIFY_CMD  shell command verifying built artifacts (default: "node scripts/verify-publish.mjs --app app index.html vendor")
set -eu
ROOT="${CHECK_ROOT:-$(pwd)}"
cd "$ROOT"
[ -f app/main.js ] || {
  echo "check: no app/main.js; run 'make build' or 'make dev' first" >&2
  exit 1
}
if [ -z "${CHECK_TESTED:-}" ]; then
  sh -c "${CHECK_TEST_CMD:-sh scripts/test.sh}"
fi
sh -c "${CHECK_VERIFY_CMD:-node scripts/verify-publish.mjs --app app index.html vendor}"
TMP="$(mktemp -d "${TMPDIR:-/tmp}/roamwright-check.XXXXXX")"
trap 'rm -rf "$TMP"' EXIT INT TERM
for f in app/*.js; do cp "$f" "$TMP/$(basename "$f" .js).mjs"; done
ls "$TMP"/*.mjs | xargs -P "$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)" -n 1 node --check
echo "check: script syntax and bundle minification OK"
