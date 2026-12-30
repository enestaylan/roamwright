#!/bin/sh
# Shared lint runner for Roamwright and worlds built on it:
# runs subsystem/layer checks (Roamwright's own modules: no import cycle), the readable check (documented modules, names in
# words: scripts/readable.mjs), the catalogue of components (scripts/catalogue.mjs), formatting check (scripts/format.sh --check),
# Ruff, and ESLint. A world's own lint runs its layer check (roamwright/scripts/layers.mjs, checkLayers) before this one.
#
#   lint.sh --files <file>...   only the readable check and ESLint, of these of Roamwright's own files, in a few seconds
#
# Consumer overrides:
#   LINT_ROOT            repository root to lint (default: engine root)
#   LINT_READABLE        arguments of scripts/readable.mjs that name the repository's folders and its list of counts, as
#                        "--in src --counts scripts/readable-counts.yaml" (default: the check runs on the engine alone)
#   LINT_ESLINT_TARGETS  space-separated files and folders ESLint judges (default: Roamwright engine modules)
#   FORMAT_SHELL_PATHS / FORMAT_CACHE / FORMAT_PRETTIER_CONFIG  forwarded to format.sh --check; ESLint
#                        keeps the contents it passed in the same list
set -eu
ENGINE_ROOT=$(cd "$(dirname "$0")/.." && pwd)
ROOT="${LINT_ROOT:-$ENGINE_ROOT}"
cd "$ROOT"

if [ "${1:-}" = --files ]; then
  shift
  judged="" sources=""
  for file in "$@"; do
    case $file in
      index.js | geometry/*.js | math/*.js | motion/*.js | rendering/*.js | runtime/*.js) judged="$judged --api $file" ;;
      examples/*.js | scripts/*.js | scripts/*.mjs | scripts/*.cjs | tools/*.js | tools/*.mjs | tools/*.cjs) judged="$judged --in $file" ;;
      *) continue ;;
    esac
    case $file in scripts/* | tools/*) ;; *) sources="$sources $file" ;; esac
  done
  [ -n "$judged" ] || exit 0
  # shellcheck disable=SC2086 # one word a file
  node scripts/readable.mjs $judged --counts scripts/readable-counts.yaml &
  names=$! failed=0
  # shellcheck disable=SC2086
  [ -z "$sources" ] || node "$ENGINE_ROOT/scripts/tool-once.mjs" eslint@10.15.0 $sources || failed=1
  wait $names || failed=1
  exit $failed
fi

if [ "$ROOT" = "$ENGINE_ROOT" ]; then
  node scripts/natural-forms.mjs
  node --input-type=module -e '
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
for (const dir of ["math", "runtime"]) {
  for (const name of readdirSync(dir, { recursive: true }).filter(f => f.endsWith(".js"))) {
    const file = join(dir, name);
    const src = readFileSync(file, "utf8");
    if (/(?:from|import)\s+["\x27]three(?:\/|["\x27])/.test(src)) {
      console.error(`boundary: ${file} must not import three`);
      process.exit(1);
    }
  }
}
console.log("boundary: math/ and runtime/ stay free of three");
'
  node scripts/layers.mjs
  node scripts/levels.mjs
  node scripts/readable.mjs
  node scripts/catalogue.mjs --check
  node scripts/example-worlds.mjs
elif [ -n "${LINT_READABLE:-}" ]; then
  # shellcheck disable=SC2086 # one word an argument
  node "$ENGINE_ROOT/scripts/readable.mjs" $LINT_READABLE
fi

FORMAT_ROOT="$ROOT" sh "$ENGINE_ROOT/scripts/format.sh" --check

RUFF=".venv/bin/ruff"
if [ ! -x "$RUFF" ]; then
  common_dir=$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null || true)
  if [ -n "$common_dir" ] && [ -x "$(dirname "$common_dir")/.venv/bin/ruff" ]; then
    RUFF="$(dirname "$common_dir")/.venv/bin/ruff"
  else
    RUFF="ruff"
  fi
fi
"$RUFF" check --quiet .
echo "lint: Ruff found nothing"

ESLINT_TARGETS="${LINT_ESLINT_TARGETS:-index.js geometry math motion rendering runtime examples test scripts}"
set --
for target in $ESLINT_TARGETS; do set -- "$@" --in "$target"; done
node "$ENGINE_ROOT/scripts/unjudged.mjs" --passed "${FORMAT_CACHE:-.prettier-cache/cache}.passed" --as eslint@10.15.0 --only js,mjs,cjs "$@" \
  --with eslint.config.mjs --with "$ENGINE_ROOT/scripts/eslint-config.mjs" -- node "$ENGINE_ROOT/scripts/tool-once.mjs" eslint@10.15.0 --no-warn-ignored
echo "lint: ESLint found nothing"
