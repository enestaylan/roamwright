# Roamwright: format, lint, test, document, and verify the procedural worldbuilding engine.

PORT ?= 8780

.PHONY: help deps format lint test runner-tests browser-test open-pages package-test docs docs-check test-and-docs check check-all release release-commit release-push serve clean

help:
	@echo "make deps          install locked npm and Python (.venv via uv) dependencies and configure .githooks"
	@echo "make format        format Python (Ruff), Shell (shfmt), and JS/MJS/Markdown/HTML/CSS/YAML/JSON (Prettier)"
	@echo "make lint          check module boundaries (no three in math/ and runtime/, no import cycle), documented and readable modules (scripts/readable.mjs), formatting, Ruff, and ESLint"
	@echo "make test          run Node unit tests (npm test)"
	@echo "make runner-tests  test the tools that queue, send and end runs, once for the files they read (a release does too)"
	@echo "make browser-test  run Chromium rendering tests (npm run test:browser; BROWSER_TEST_SINCE=<rev> runs only the pages a change reaches)"
	@echo "make open-pages    open every small world as it is published, bundled, and fail on any error (a release runs it)"
	@echo "make package-test  verify packed tarball exports in a clean consumer (npm run test:package)"
	@echo "make docs          generate TypeDoc API reference into build/docs"
	@echo "make docs-check    refuse a warning about it, once for the files it reads (make check does too)"
	@echo "make check         run lint, unit tests, docs check, packed-consumer test, and npm pack --dry-run (once per clean tree; ONCE=0 reruns)"
	@echo "make release       format, check, bump by semantic versioning (scripts/release-kind.mjs; BUMP=minor|major raises it), tag, push and create the GitHub release from main"
	@echo "make serve         serve interactive examples locally at http://localhost:$(PORT)/"
	@echo "make clean         remove build/ and formatting caches"

# An install writes through a link, so a worktree whose node_modules or .venv links to another checkout's would empty that one's:
# the link goes first (npm-kept.sh does it for node_modules), and the install fills a folder of the worktree's own.
node_modules/.installed: package-lock.json package.json
	@sh $(dir $(lastword $(MAKEFILE_LIST)))tools/npm-kept.sh --no-audit --no-fund
	@touch $@

.venv/.uv-synced: pyproject.toml uv.lock
	@[ ! -L .venv ] || rm .venv
	@uv sync --frozen
	@touch $@

deps: node_modules/.installed .venv/.uv-synced
	@git config core.hooksPath .githooks 2>/dev/null || true

format:
	@sh scripts/format.sh

lint: deps
	@sh scripts/once.sh lint sh scripts/lint.sh

# TESTS="<file> ..." runs those files alone; EXAMPLES="<any word> <changed file> ..." few of the docs' examples
test: deps
	@$(if $(TESTS),node scripts/run-tests.mjs $(TESTS),npm test)

runner-tests: deps
	@sh scripts/runner-tests.sh

browser-test: deps
	@sh scripts/once.sh browser-test npm run test:browser

open-pages: deps
	@sh scripts/once.sh open-pages node scripts/open-pages.mjs

package-test: deps
	@sh scripts/once.sh package-test npm run test:package

docs: deps
	@npm run docs

docs-check: deps
	@sh scripts/docs-check.sh

# the pages are built beside the tests, which take longer, and say their part after them
test-and-docs: deps
	@mkdir -p build; sh scripts/docs-check.sh >build/docs-check.txt 2>&1 & docs=$$!; \
	$(MAKE) --no-print-directory test; tests=$$?; \
	wait $$docs; docs=$$?; cat build/docs-check.txt; [ $$tests -eq 0 ] && [ $$docs -eq 0 ]

check: deps
	@sh scripts/once.sh check $(MAKE) --no-print-directory check-all

check-all: lint test-and-docs package-test
	@npm pack --dry-run >/dev/null
	@# a copy with no git (tools/remote-make.sh's) is searched whole, bar what .gitignore keeps out
	@if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then ! git grep -I -n -E '/(Users|home)/[A-Za-z]' -- . ':!package-lock.json'; \
	else ! grep -rIn -E '/(Users|home)/[A-Za-z]' --exclude=package-lock.json --exclude=AGENTS.md --exclude='*.tgz' \
	  --exclude-dir=node_modules --exclude-dir=build --exclude-dir=.venv --exclude-dir=.ruff_cache --exclude-dir=.prettier-cache --exclude-dir=.remote-make .; fi || \
	  { echo "check: the lines above write down a home folder: make them relative"; exit 1; }
	@echo "check: lint, tests, and package dry-run OK"

release: deps
	@sh scripts/release.sh $(BUMP)

release-commit: deps
	@sh scripts/release.sh commit $(BUMP)

release-push: deps
	@sh scripts/release.sh push

serve:
	@python3 scripts/serve.py $(PORT)

clean:
	@rm -rf build .prettier-cache
