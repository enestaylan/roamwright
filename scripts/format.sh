#!/bin/sh
# Shared repository formatter for Roamwright and worlds built on it:
# - Python (*.py) via Ruff (ruff.toml, installed in .venv via uv)
# - Shell (*.sh and .githooks/*) via shfmt (.venv/bin/shfmt via uv)
# - Markdown, JS/MJS/CJS, HTML, CSS, YAML, and JSON via Prettier (roamwright/.prettierrc.yaml)
# `scripts/format.sh --check` reports unformatted files without modifying them (`make lint` runs this).
#
# Consumer overrides:
#   FORMAT_ROOT             repository root to format (default: engine root)
#   FORMAT_SHELL_PATHS      space-separated directories checked by shfmt (default: ".githooks scripts tools")
#   FORMAT_CACHE            the list of the contents that passed is this path with ".passed" behind it, in the main checkout of
#                           FORMAT_ROOT and shared by its git worktrees (scripts/unjudged.mjs; default: ".prettier-cache/cache")
#   FORMAT_PRETTIER_CONFIG  Prettier config file (default: engine's .prettierrc.yaml)
set -eu
ENGINE_ROOT=$(cd "$(dirname "$0")/.." && pwd)
ROOT="${FORMAT_ROOT:-$ENGINE_ROOT}"
cd "$ROOT"

resolve_venv_bin() {
  bin_name=$1
  if [ -x ".venv/bin/$bin_name" ]; then
    printf '%s\n' ".venv/bin/$bin_name"
    return
  fi
  common_dir=$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null || true)
  if [ -n "$common_dir" ] && [ -x "$(dirname "$common_dir")/.venv/bin/$bin_name" ]; then
    printf '%s\n' "$(dirname "$common_dir")/.venv/bin/$bin_name"
    return
  fi
  if command -v uv >/dev/null 2>&1; then
    uv sync --frozen --quiet 2>/dev/null || uv sync --quiet
    printf '%s\n' ".venv/bin/$bin_name"
    return
  fi
  if command -v "$bin_name" >/dev/null 2>&1; then
    printf '%s\n' "$bin_name"
    return
  fi
  echo "format: '$bin_name' not found; run 'make deps' or 'uv sync'" >&2
  exit 1
}

RUFF=$(resolve_venv_bin ruff)
SHFMT=$(resolve_venv_bin shfmt)
SHELL_PATHS="${FORMAT_SHELL_PATHS:-.githooks scripts tools}"
PASSED="${FORMAT_CACHE:-.prettier-cache/cache}.passed"
PRETTIER_CONFIG="${FORMAT_PRETTIER_CONFIG:-$ENGINE_ROOT/.prettierrc.yaml}"
RUFF_ARGS=""
if [ ! -f "$ROOT/ruff.toml" ] || { grep -q 'node_modules/roamwright/ruff.toml' "$ROOT/ruff.toml" 2>/dev/null && [ ! -f "$ROOT/node_modules/roamwright/ruff.toml" ]; }; then
  RUFF_ARGS="--config $ENGINE_ROOT/ruff.toml"
fi
prettier() { # prettier --check|--write: of the files whose content has not passed yet
  node "$ENGINE_ROOT/scripts/unjudged.mjs" --passed "$PASSED" --as prettier@3.6.2 \
    --only js,mjs,cjs,jsx,ts,mts,cts,tsx,json,jsonc,json5,geojson,webmanifest,importmap,css,scss,less,html,htm,vue,md,mdx,yaml,yml,graphql,. \
    --with "$PRETTIER_CONFIG" --with .prettierignore --with .gitignore --with .editorconfig -- \
    node "$ENGINE_ROOT/scripts/tool-once.mjs" prettier@3.6.2 --config "$PRETTIER_CONFIG" "$1" --ignore-unknown --log-level warn
}

if [ "${1:-}" = "--check" ]; then
  # shellcheck disable=SC2086
  "$RUFF" check $RUFF_ARGS --select I --quiet . || {
    echo "format: run make format"
    exit 1
  }
  # shellcheck disable=SC2086
  "$RUFF" format $RUFF_ARGS --check --quiet . || {
    echo "format: run make format"
    exit 1
  }
  # shellcheck disable=SC2086
  "$SHFMT" -i 2 -ci -l $SHELL_PATHS | grep -q . && {
    # shellcheck disable=SC2086
    "$SHFMT" -i 2 -ci -l $SHELL_PATHS >&2
    echo "format: run make format"
    exit 1
  } || true
  prettier --check || {
    echo "format: run make format"
    exit 1
  }
  echo "format: every file is formatted"
else
  # shellcheck disable=SC2086
  "$RUFF" check $RUFF_ARGS --select I --fix --quiet .
  # shellcheck disable=SC2086
  "$RUFF" format $RUFF_ARGS --quiet .
  # shellcheck disable=SC2086
  "$SHFMT" -i 2 -ci -w $SHELL_PATHS
  prettier --write || {
    echo "format: Prettier could not read a file (above): mend it and run make format again" >&2
    exit 1
  }
  echo "format: done"
fi
