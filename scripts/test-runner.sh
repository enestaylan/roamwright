#!/bin/sh
# Shared offline unit-test runner for worlds built on Roamwright.
# Resolves the repository's `.venv/bin/python` (checking worktree -> main checkout -> python3),
# runs Python unittest files, the Node test files together (run-tests.mjs: the longest first), and an optional extra check.
#
# Config environment variables:
#   TEST_ROOT            repository root (default: current directory)
#   TEST_PY_FILES        space-separated Python unittest scripts
#   TEST_NODE_FILES      space-separated globs/files of Node tests
#   TEST_NODE_MOCK_FILES the same for tests that mock modules; with any, every file runs with --experimental-test-module-mocks
#   TEST_EXTRA_CMD       optional extra verification command
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT="${TEST_ROOT:-$(pwd)}"
cd "$ROOT"

PYTHON=".venv/bin/python"
if [ ! -x "$PYTHON" ]; then
  common_dir=$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null || true)
  if [ -n "$common_dir" ] && [ -x "$(dirname "$common_dir")/.venv/bin/python" ]; then
    PYTHON="$(dirname "$common_dir")/.venv/bin/python"
  else
    PYTHON="python3"
  fi
fi

if [ -n "${TEST_PY_FILES:-}" ]; then
  for py in $TEST_PY_FILES; do
    "$PYTHON" "$py" -q
  done
fi
if [ -n "${TEST_NODE_FILES:-}${TEST_NODE_MOCK_FILES:-}" ]; then
  # shellcheck disable=SC2086
  node "$HERE/run-tests.mjs" ${TEST_NODE_MOCK_FILES:+--mocks} ${TEST_NODE_FILES:-} ${TEST_NODE_MOCK_FILES:-}
fi
if [ -n "${TEST_EXTRA_CMD:-}" ]; then
  sh -c "$TEST_EXTRA_CMD"
fi
echo "test: every unit test passed"
