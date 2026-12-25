# Generic Makefile recipes for worlds built on Roamwright.
# Consumer Makefiles set any world-specific variables (PORT, ROAMWRIGHT, CLEAN_PATHS) and include this file.

PORT ?= 8765
# The engine's scripts folder, wherever this file was included from (an installed package or an embedded engine worktree).
ROAMWRIGHT_SCRIPTS := $(abspath $(dir $(lastword $(MAKEFILE_LIST))))
PYTHON := $(if $(wildcard .venv/bin/python),.venv/bin/python,python3)
LOCAL_ROAMWRIGHT := $(if $(wildcard roamwright/package.json),$(CURDIR)/roamwright,)
ACTIVE_ROAMWRIGHT := $(if $(strip $(ROAMWRIGHT)),$(ROAMWRIGHT),$(LOCAL_ROAMWRIGHT))
CLEAN_PATHS ?= index.html app .site
export ROAMWRIGHT

.PHONY: deps deps-base dev-engine format lint test check serve pin-engine clean

format:
	@sh scripts/format.sh

lint: deps-base
	@sh scripts/lint.sh

test: deps-base
	@sh scripts/test.sh

# An install writes through a link, so a worktree whose node_modules or .venv links to another checkout's would empty that one's:
# the link goes first (npm-kept.sh does it for node_modules), and the install fills a folder of the worktree's own.
node_modules/.deps-installed: package-lock.json package.json
	@sh $(ROAMWRIGHT_SCRIPTS)/../tools/npm-kept.sh --include=dev --ignore-scripts --no-audit --no-fund
	@touch $@ node_modules/.roamwright-installed

node_modules/.roamwright-installed: node_modules/.deps-installed package-lock.json package.json
	@sh $(ROAMWRIGHT_SCRIPTS)/../tools/npm-kept.sh --include=dev --ignore-scripts --no-audit --no-fund
	@rm -f node_modules/.roamwright-dev
	@touch $@

.venv/.uv-synced: pyproject.toml uv.lock
	@[ ! -L .venv ] || rm .venv
	@uv sync --frozen
	@touch $@

deps-base: node_modules/.deps-installed .venv/.uv-synced
	@git config core.hooksPath .githooks 2>/dev/null || true

deps: node_modules/.roamwright-installed .venv/.uv-synced
	@git config core.hooksPath .githooks 2>/dev/null || true

dev-engine: deps-base
	@ROAMWRIGHT="$(ACTIVE_ROAMWRIGHT)" $(PYTHON) $(ROAMWRIGHT_SCRIPTS)/dev-engine.py

check:
	@sh $(ROAMWRIGHT_SCRIPTS)/check-app.sh

serve: dev
	@sh scripts/serve.sh $(PORT)

pin-engine:
	@[ -n "$(VERSION)" ] || { echo "usage: make pin-engine VERSION=<x.y.z>"; exit 2; }
	@[ ! -L node_modules ] || rm node_modules
	@npm install --save-exact --ignore-scripts --no-audit --no-fund "github:enestaylan/roamwright#v$(VERSION)"
	@touch node_modules/.deps-installed node_modules/.roamwright-installed
	@rm -f node_modules/.roamwright-dev
	@[ -n "$(NOBUILD)" ] || $(MAKE) --no-print-directory build
	@echo "pin-engine: built against Roamwright v$(VERSION); commit package.json and package-lock.json with the adapters"

clean:
	@rm -rf $(CLEAN_PATHS)
