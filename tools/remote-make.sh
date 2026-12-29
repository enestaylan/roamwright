#!/bin/sh
# Runs `make` for a checkout on a second Mac, so a Mac that runs no builds or tests of its own never does:
#
#   sh remote-make.sh <checkout> [make arguments...]     # e.g. build, or -C <engine folder> check
#
# The checkout, with its embedded engine worktree (<checkout>/<engine>) or else its installed engine package
# (node_modules/<engine>), is copied to ~/<work>/build.noindex/<slot>/ there with rsync --delete, leaving out .git, node_modules,
# .venv, .agents_run, .site, keys (*.key, .env*) and the outputs (REMOTE_MAKE_BACK). Its dependencies are installed there only when a lock changed
# since the last install in that folder (npm-kept.sh --include=dev --ignore-scripts, uv sync --frozen). The make runs there holding
# one of that Mac's three turns (turns.sh), its output streamed and its exit code returned, and the outputs it wrote are copied
# back into the checkout.
#
# Nothing there runs git or gh: a stand-in for each, first on PATH, refuses, and what a make reads from git is computed here and passed
# in: ONCE_TREE (the tree scripts/once.sh keys a pass on, empty when the folder made in has changes), ONCE_PASSED_DIR (the
# passes recorded there, mirrored both ways with the passed/ folder of each repository copied) and, when BROWSER_TEST_SINCE is
# set, BROWSER_TEST_CHANGED (the files changed since then). Caches (npm, uv, Python, the bundle), temporary files and
# Playwright's browsers stay inside the work folder; a browser the copy's Playwright needs is sent from this Mac's cache.
#
# Configuration (the names remote-runner.sh takes where they mean the same):
#   RUNNER_NAME, RUNNER_HOST, RUNNER_HOST_FALLBACK, RUNNER_WORK_DIR, RUNNER_SLOT, RUNNER_PRIORITY
#   RUNNER_NICE            the make's niceness there (default: 10, or 0 for a RUNNER_PRIORITY make)
#   REMOTE_MAKE_ENGINE     the engine's folder name in a world's checkout (default: roamwright)
#   REMOTE_MAKE_ANSWERS    slot whose .git-answers to send if the run was given another build slot (default: RUNNER_SLOT)
#   REMOTE_MAKE_BACK       outputs copied back when the make wrote them, and never sent (default: index.html app vendor)
#   REMOTE_MAKE_LEAVE      paths of the project no make needs (sources of its own, scans, books): never sent, and a copy that has one loses it
#   REMOTE_MAKE_PASS       names of environment variables passed to the make with their values here
#   REMOTE_MAKE_DIR_VAR    the name of a variable the make gets holding its own folder there (a world's main checkout)
#   REMOTE_MAKE_PW_ENV     a page driver's prefix (tools/page-driver.cjs): the make gets <prefix>_PW and <prefix>_SHELL naming
#                          the Playwright and the headless shell there (the copy's own Playwright, its engine's, or the work
#                          folder's; the newest shell in its browsers folder), for tools that load a driver when they start
#   REMOTE_MAKE_PATH       folders put first on PATH there (default: /opt/homebrew/bin:/usr/local/bin)
#   REMOTE_MAKE_TURN_WAIT  seconds the make waits for a turn there (default: 1800)
#   RUNNER_FLOOR_...       that Mac's memory, asked for the kinds make, suite and small (turns.sh FLOOR_TAKE); RUNNER_FLOOR_WAIT: a make that
#                          found no room there in so many seconds ends with exit code 75, as one ended there when memory ran short: ask again, or make it elsewhere
#   REMOTE_MAKE_SUITE      non-empty: a build, checks or tests that open no browser take a suite's place, none of the three turns (turns.sh)
#   REMOTE_MAKE_NO_TURN    non-empty: a make of seconds, which takes no turn there and gives way to a gate's (turns.sh GATE_RENICE)
set -u
TOOLS_DIR=$(cd "$(dirname "$0")" && pwd)
. "$TOOLS_DIR/remote-host.sh"
NAME=${RUNNER_NAME:-remote-make}
[ $# -ge 1 ] && [ -d "$1" ] || {
  sed -n '2,4p' "$0" >&2
  exit 2
}
TREE=$(cd "$1" && pwd -P)
shift
WORK_DIR=${RUNNER_WORK_DIR:-roamwright-work}
SLOT=${RUNNER_SLOT:-lead}
remote_slot_ok "$SLOT" || {
  echo "$NAME: invalid slot '$SLOT' (use letters, digits, ., _, -)" >&2
  exit 2
}
answers=${REMOTE_MAKE_ANSWERS:-$SLOT}
remote_slot_ok "$answers" || {
  echo "$NAME: invalid answers slot '$answers'" >&2
  exit 2
}
HOST=${RUNNER_HOST:?RUNNER_HOST names the second Mac}
ENGINE=${REMOTE_MAKE_ENGINE:-roamwright}
BACK=
# an output the checkout tracks in git is its source (an engine's example index), sent like any other file and never brought back
for out in ${REMOTE_MAKE_BACK-index.html app vendor}; do
  git -C "$TREE" ls-files --error-unmatch -- "$out" >/dev/null 2>&1 || BACK="$BACK $out"
done
BUILDS=$WORK_DIR/build.noindex # so named, Spotlight leaves the copies alone: it took a quarter of a Mac to index them
DIR=$BUILDS/$SLOT
RUNNER_WORK_DIR=$WORK_DIR RUNNER_NAME=$NAME RUNNER_LANE=${RUNNER_LANE:-${TREE##*/}} RUNNER_TURN_TRIES=$((${REMOTE_MAKE_TURN_WAIT:-1800} / 2))
RUNNER_TURN_WHAT=make
RUNNER_FLOOR_KIND=make
[ -z "${REMOTE_MAKE_SUITE:-}" ] || [ -n "${RUNNER_PRIORITY:-}" ] || RUNNER_FLOOR_KIND=suite
[ -z "${REMOTE_MAKE_NO_TURN:-}" ] || RUNNER_FLOOR_KIND=small
. "$TOOLS_DIR/turns.sh"
[ -z "${REMOTE_MAKE_SUITE:-}" ] || [ -n "${RUNNER_PRIORITY:-}" ] || TAKE_TURN=$TAKE_SUITE
if [ -n "${REMOTE_MAKE_NO_TURN:-}" ]; then
  TAKE_TURN="TURN=; { mkdir -p ~/$WORK_DIR/turn-small; printf '%s %s normal\\n' \$\$ \"\$(hostname -s)\" >~/$WORK_DIR/turn-small/\$\$; } 2>/dev/null"
  RELEASE_TURN="$RELEASE_TURN; rm -f ~/$WORK_DIR/turn-small/\$\$; rmdir ~/$WORK_DIR/turn-small 2>/dev/null || true"
fi
# a gate's, a ship's or a publish's make goes at full speed; any other gives way to it, in the room the gate turns leave
[ -n "${RUNNER_PRIORITY:-}" ] || RUNNER_NICE=${RUNNER_NICE:-10}
LOW="nice -n ${RUNNER_NICE:-0} "

# quote <value>: one word for the remote shell, whatever it holds
quote() { printf "'%s'" "$(printf '%s' "$1" | sed "s/'/'\\\\''/g")"; }
in_git() { git -C "$1" rev-parse --is-inside-work-tree >/dev/null 2>&1; }

embedded= pinned=
if [ -f "$TREE/$ENGINE/package.json" ]; then
  embedded=$ENGINE
elif [ -f "$TREE/node_modules/$ENGINE/package.json" ]; then
  pinned=node_modules/$ENGINE
  # The installed package is laid over the remote install only when it is the version the lock pins: a checkout whose
  # install here is older than its lock (a publish copy just moved to a new pin) builds with the lock's engine instead.
  locked=$(node -p "((require('$TREE/package-lock.json').packages || {})['node_modules/$ENGINE'] || {}).version || ''" 2>/dev/null)
  have=$(node -p "require('$TREE/$pinned/package.json').version || ''" 2>/dev/null)
  if [ -n "$locked" ] && [ "$have" != "$locked" ]; then
    echo "$NAME: $pinned here is ${have:-unversioned}, the lock pins $locked: the copy installs the lock's engine" >&2
    pinned=
  fi
fi
# the folder the make runs in: the checkout, or the one a leading -C names in it
made_in=$TREE
[ "${1:-}" = -C ] && [ $# -ge 2 ] && made_in=$TREE/$2

# ── What the make would read from git, read here ───────────────────────────────────────────────────────────────────────
once_tree=
if in_git "$made_in" && [ -z "$(git -C "$made_in" status --porcelain)" ]; then
  once_tree=$(git -C "$made_in" rev-parse 'HEAD^{tree}')
fi
ENV_ASSIGN="ONCE_TREE=$(quote "$once_tree") ONCE_PASSED_DIR=\$HOME/$BUILDS/passed"
if [ -n "${BROWSER_TEST_SINCE:-}" ] && in_git "$made_in"; then
  since=$(git -C "$made_in" merge-base "$BROWSER_TEST_SINCE" HEAD) || {
    echo "$NAME: BROWSER_TEST_SINCE=$BROWSER_TEST_SINCE is no revision of $made_in" >&2
    exit 2
  }
  changed=$({
    git -C "$made_in" diff --name-only "$since"
    git -C "$made_in" ls-files --others --exclude-standard
  } | sort -u | tr '\n' ' ')
  ENV_ASSIGN="$ENV_ASSIGN BROWSER_TEST_CHANGED=$(quote "$changed")"
fi
for var in ${REMOTE_MAKE_PASS:-}; do
  eval "set_here=\${$var+set} value=\${$var-}"
  [ -z "$set_here" ] || ENV_ASSIGN="$ENV_ASSIGN $var=$(quote "$value")"
done
[ -z "${REMOTE_MAKE_DIR_VAR:-}" ] || ENV_ASSIGN="$ENV_ASSIGN $REMOTE_MAKE_DIR_VAR=\$HOME/$DIR"
MAKE_ARGS=
for a in "$@"; do MAKE_ARGS="$MAKE_ARGS $(quote "$a")"; done
# the Playwright and headless shell a page driver finds there, looked for with find, as a glob that matches nothing is an
# error in zsh
PW_ENV_THERE=:
if [ -n "${REMOTE_MAKE_PW_ENV:-}" ]; then
  pw_prefix=$REMOTE_MAKE_PW_ENV
  case $pw_prefix in *[!A-Za-z0-9_]*)
    echo "$NAME: invalid REMOTE_MAKE_PW_ENV '$pw_prefix' (use letters, digits, _)" >&2
    exit 2
    ;;
  esac
  PW_ENV_THERE="for pw in \$HOME/$DIR/node_modules/playwright ${embedded:+\$HOME/$DIR/$embedded/node_modules/playwright} \$HOME/$WORK_DIR/pw/playwright-core; do
    [ ! -f \$pw/package.json ] || { export ${pw_prefix}_PW=\$pw; break; }
  done
  pw_shell=\$(find \$PLAYWRIGHT_BROWSERS_PATH -maxdepth 3 -path '*/chromium_headless_shell-*/chrome-headless-shell-mac-arm64/chrome-headless-shell' 2>/dev/null | sort | tail -1)
  [ -n \"\$pw_shell\" ] && export ${pw_prefix}_SHELL=\$pw_shell"
fi
# the passes each repository copied has recorded (its git folder's passed/), mirrored with the ones recorded there
PASSED_HERE= PASSED_DAYS=4 # an older pass is worth less than carrying it both ways with every make
for repo in "$TREE" ${embedded:+"$TREE/$embedded"}; do
  in_git "$repo" && PASSED_HERE="$PASSED_HERE $(git -C "$repo" rev-parse --path-format=absolute --git-common-dir)/passed"
done

# Everything a make there needs around it, inside the work folder: PATH with the stand-ins for git and gh first, the caches, temporary
# files and Playwright's browsers. The copy's own Python (uv's, in .venv) comes before that Mac's, which may be older than the
# tools ask. (That Mac's login shell may be zsh: the commands sent avoid its reserved names, such as status.)
ENV_THERE="export PATH=\$HOME/$BUILDS/bin:\$HOME/$DIR/.venv/bin${embedded:+:\$HOME/$DIR/$embedded/.venv/bin}:${REMOTE_MAKE_PATH:-/opt/homebrew/bin:/usr/local/bin}:\$PATH \
npm_config_cache=\$HOME/$BUILDS/cache/npm npm_config_update_notifier=false UV_CACHE_DIR=\$HOME/$BUILDS/cache/uv UV_PYTHON_INSTALL_DIR=\$HOME/$BUILDS/cache/python \
XDG_CACHE_HOME=\$HOME/$BUILDS/cache BUNDLE_CACHE_DIR=\$HOME/$BUILDS/cache/bundle \
PLAYWRIGHT_BROWSERS_PATH=\$HOME/$WORK_DIR/pw/browsers TMPDIR=\$HOME/$WORK_DIR/tmp/make-$SLOT; mkdir -p \$TMPDIR"

HOST=$(remote_host "$HOST" "${RUNNER_HOST_FALLBACK:-}")
echo "$NAME: make$MAKE_ARGS for $TREE in $HOST:~/$DIR"

# ── Send ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
ssh -o BatchMode=yes "$HOST" "mkdir -p ~/$DIR/.remote-make ~/$BUILDS/passed ~/$BUILDS/bin && cat >~/$DIR/.remote-make/npm-kept.sh" <"$TOOLS_DIR/npm-kept.sh" || exit 1
excludes="--exclude=.git --exclude=node_modules --exclude=.venv --exclude=/.agents_run --exclude=/.site --exclude=/.remote-make --exclude=/.vercel" # .vercel: deploy settings and their temp files, never built; one vanishing mid-copy failed a publish
excludes="$excludes --filter=H_*.key --filter=H_.env*"                                                                                              # keys never leave this Mac; hidden, not excluded, so a copy that has one loses it
excludes="$excludes --exclude=build/docs"                                                                                                           # the reference's pages: written anew by any docs check, which a copy would find half done
for left in ${REMOTE_MAKE_LEAVE:-}; do excludes="$excludes --filter=H_/$left"; done
# Another run may replace its answers between rsync's file list and its reads. Show only ours and delete stale copies there.
excludes="$excludes --filter=S_/.git-answers/$answers/ --filter=H_/.git-answers/*"
for out in $BACK; do excludes="$excludes --exclude=/$out"; done
rsync -a --delete $excludes "$TREE/" "$HOST:$DIR/" || exit 1
if [ -n "$pinned" ]; then
  # by what the files hold (-c): npm dates every file of a package alike, so one changed at the same length looks unchanged
  rsync -a -c --delete --exclude=node_modules "$TREE/$pinned/" "$HOST:$DIR/.remote-make/engine/" || exit 1
else
  ssh -o BatchMode=yes "$HOST" "rm -rf ~/$DIR/.remote-make/engine"
fi
for passed in $PASSED_HERE; do
  [ -d "$passed" ] || continue
  find "$passed" -type f -mtime "+$PASSED_DAYS" -delete 2>/dev/null
  rsync -a "$passed/" "$HOST:$BUILDS/passed/" || exit 1
done

# ── Install, only what changed, then lay the installed engine package over node_modules ──────────────────────────────────
browsers_json=$(ssh -o BatchMode=yes "$HOST" "
  set -u
  $ENV_THERE
  $(no_git_there "$BUILDS/bin")
  cd ~/$DIR || exit 1
  # an engine laid over node_modules by an earlier run and not sent this time: install the lock's again
  [ -d .remote-make/engine ] || [ ! -f node_modules/.remote-make-carried ] || rm -f node_modules/.remote-make-lock node_modules/.remote-make-carried
  for d in . $embedded; do
    if [ -f \$d/package-lock.json ]; then
      sum=\$(cat \$d/package.json \$d/package-lock.json | shasum | cut -c1-40)
      if [ \"\$(cat \$d/node_modules/.remote-make-lock 2>/dev/null)\" != \"\$sum\" ]; then
        echo \"$NAME: installing the npm dependencies of \$d (its lock changed)\" >&2
        (cd \$d && NPM_KEPT_CARRIED=\$([ \$d != . ] || echo ${pinned#node_modules/}) sh ~/$DIR/.remote-make/npm-kept.sh --include=dev --ignore-scripts --no-audit --no-fund >&2) && echo \$sum >\$d/node_modules/.remote-make-lock || exit 1
      fi
      # the stamps Roamwright's Makefiles keep for their own installs, so make never installs again over this one
      touch \$d/node_modules/.deps-installed \$d/node_modules/.roamwright-installed \$d/node_modules/.installed
    fi
    if [ -f \$d/uv.lock ]; then
      sum=\$(cat \$d/pyproject.toml \$d/uv.lock | shasum | cut -c1-40)
      if [ \"\$(cat \$d/.venv/.remote-make-lock 2>/dev/null)\" != \"\$sum\" ]; then
        echo \"$NAME: syncing the Python environment of \$d (its lock changed)\" >&2
        (cd \$d && uv sync --frozen --quiet >&2) && echo \$sum >\$d/.venv/.remote-make-lock || exit 1
      fi
      touch \$d/.venv/.uv-synced
    fi
  done
  [ ! -d .remote-make/engine ] || { mkdir -p $pinned && rsync -a -c --delete .remote-make/engine/ $pinned/ && touch node_modules/.remote-make-carried; } || exit 1
  for core in node_modules/playwright-core $embedded/node_modules/playwright-core; do [ ! -f \$core/browsers.json ] || cat \$core/browsers.json; done
") || exit 1
# the Chromium builds the copy's Playwright drives, sent from this Mac's cache when that Mac lacks them
carry_browsers "$HOST" "$WORK_DIR/pw/browsers" $(printf '%s\n' "$browsers_json" | browser_folders | sort -u) || exit 1

# ── Make, holding a turn ─────────────────────────────────────────────────────────────────────────────────────────────────
ssh "$HOST" "
  echo \"$NAME: on \$(hostname -s) ($HOST), ~/$DIR, load \$(sysctl -n vm.loadavg 2>/dev/null)\"
  $ENV_THERE
  $SWEEP
  _rw_done=0
  _rw_clean() { [ \"\$_rw_done\" = 1 ] && return 0; _rw_done=1; trap \"\" HUP INT TERM; $STOP_WATCH; $RELEASE_TURN; }
  trap '_rw_clean; $FLOOR_ENDED' EXIT
  trap '_rw_clean; exit 129' HUP
  trap '_rw_clean; exit 130' INT
  trap '_rw_clean; exit 143' TERM
  $WATCH_PARENT
  _rw_queued=\$(date +%s)
  $TAKE_TURN
  $FLOOR_TAKE
  echo \"$NAME: queued \$((\$(date +%s) - _rw_queued)) s for turn \${TURN:-none} there\"
  find ~/$BUILDS/passed -type f -mtime +$PASSED_DAYS -delete 2>/dev/null
  cd ~/$DIR || exit 1
  $PW_ENV_THERE
  touch .remote-make/began
  ${LOW}env $ENV_ASSIGN make$MAKE_ARGS
  made=\$?
  : >.remote-make/made
  if [ \$made = 0 ]; then
    for out in $BACK; do
      [ -n \"\$(find \$out -newer .remote-make/began 2>/dev/null | head -1)\" ] || continue
      if [ -d \$out ]; then echo \"d \$out\"; else echo \"f \$out\"; fi >>.remote-make/made
    done
  fi
  exit \$made
" </dev/null &
_ssh=$!
trap 'kill "$_ssh" 2>/dev/null; wait "$_ssh" 2>/dev/null; exit 143' HUP INT TERM
wait "$_ssh"
STATUS=$?
trap - HUP INT TERM
[ "$STATUS" != 75 ] || exit 75 # ended there for want of memory, or never begun: made/ is an earlier make's

# ── Back: the outputs the make wrote, and every pass recorded there ──────────────────────────────────────────────────────
# each line of made/ is "d <folder>" or "f <file>"
set -- $(ssh -o BatchMode=yes "$HOST" "cat ~/$DIR/.remote-make/made 2>/dev/null")
while [ $# -ge 2 ]; do
  case $1 in
    d) rsync -a --delete "$HOST:$DIR/$2/" "$TREE/$2/" ;;
    *) rsync -a "$HOST:$DIR/$2" "$TREE/$2" ;;
  esac || {
    echo "$NAME: $2 was made there but could not be copied back" >&2
    STATUS=1
  }
  shift 2
done
for passed in $PASSED_HERE; do
  mkdir -p "$passed" && rsync -a "$HOST:$BUILDS/passed/" "$passed/"
done
exit $STATUS
