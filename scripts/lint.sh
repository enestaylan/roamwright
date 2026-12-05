#!/bin/sh
# Shared lint runner for Roamwright and worlds built on it:
# runs subsystem/layer checks (Roamwright's own modules: no import cycle), formatting check (scripts/format.sh --check),
# Ruff, and ESLint. A world's own lint runs its layer check (roamwright/scripts/layers.mjs, checkLayers) before this one.
#
# Consumer overrides:
#   LINT_ROOT            repository root to lint (default: engine root)
#   LINT_ESLINT_TARGETS  space-separated ESLint targets (default: Roamwright engine modules)
#   FORMAT_SHELL_PATHS / FORMAT_CACHE / FORMAT_PRETTIER_CONFIG  forwarded to format.sh --check
set -eu
ENGINE_ROOT=$(cd "$(dirname "$0")/.." && pwd)
ROOT="${LINT_ROOT:-$ENGINE_ROOT}"
cd "$ROOT"

if [ "$ROOT" = "$ENGINE_ROOT" ]; then
  node --input-type=module -e '
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
for (const dir of ["math", "runtime"]) {
  for (const name of readdirSync(dir).filter(f => f.endsWith(".js"))) {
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

ESLINT_TARGETS="${LINT_ESLINT_TARGETS:-index.js geometry math motion rendering runtime examples}"
# shellcheck disable=SC2086
npx --yes eslint@10.15.0 $ESLINT_TARGETS
echo "lint: ESLint found nothing"
