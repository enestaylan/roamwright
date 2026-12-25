#!/bin/sh
# Shared built-app verification for worlds built on Roamwright:
# optionally runs unit tests (unless CHECK_TESTED is non-empty), runs the publish-hygiene app check,
# and compiles every built `app/*.js`, in one process: one a part took 40 s for 1300 parts.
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
node --experimental-vm-modules --no-warnings --input-type=module -e '
import fs from "node:fs";
import { SourceTextModule } from "node:vm";
let broken = 0;
for (const name of fs.readdirSync("app").filter(name => name.endsWith(".js"))) {
  try {
    new SourceTextModule(fs.readFileSync("app/" + name, "utf8"), { identifier: "app/" + name });
  } catch (error) {
    broken++;
    console.error(error.stack.split("\n    at ")[0]);
  }
}
process.exit(broken ? 1 : 0);'
echo "check: script syntax and bundle minification OK"
