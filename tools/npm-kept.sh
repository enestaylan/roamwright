#!/bin/sh
# `npm ci`, once on a Mac for each lock: what it installed is kept, and every other checkout with that lock gets a clone of it,
# which takes no time and no room on the disk. Run it in the folder of the package.json and its lock:
#
#   sh npm-kept.sh [npm ci options...]
#
# A node_modules in use is never emptied: the install is made beside, in the kept packages' folder, and swapped in, and nothing
# is done where the packages are the lock's already (the project's own version is no part of them; an engine laid over the
# installed one is taken off again). Two installs in one folder take turns, and those that ask for a new lock at once wait for
# the first one's install. What nothing has asked for in two days goes at the next install. Kept in
# ${XDG_CACHE_HOME:-~/.cache}/roamwright/npm; where that cannot be, or without lockf (no Mac), it is npm ci.
#
# NPM_KEPT_CARRIED names a package that the caller lays over the install itself (remote-make.sh's engine): it is left out of the
# install and of what tells one lock from another, and what it depends on itself is asked for in its place (it stays in when one
# of these is locked at a version of its own, inside it). So a release of it costs no install, needs no way to where it is
# published, and one that is on GitHub only later stops none.
{
  set -u
  [ ! -L node_modules ] || rm node_modules # an install writes through a link, into the checkout it leads to
  store=${XDG_CACHE_HOME:-$HOME/.cache}/roamwright/npm
  command -v lockf >/dev/null && mkdir -p "$store" 2>/dev/null || {
    npm ci "$@"
    exit
  }
  # asked <npm's options>: what the two files ask for, as a key; asked <npm's options> <folder> writes them there too
  asked() {
    node -e '
      const fs = require("fs"), [options, folder] = process.argv.slice(1), carried = process.env.NPM_KEPT_CARRIED;
      const files = ["package.json", "package-lock.json"].map(file => [file, JSON.parse(fs.readFileSync(file, "utf8"))]);
      const locked = files[1][1].packages ?? {}, at = "node_modules/" + carried;
      if (carried && locked[at] && !Object.keys(locked).some(name => name.startsWith(at + "/"))) {
        const needs = Object.entries(locked[at].dependencies ?? {}),
          kinds = ["dependencies", "devDependencies", "optionalDependencies"];
        delete locked[at];
        for (const holder of [files[0][1], locked[""] ?? {}]) {
          for (const kind of kinds) delete holder[kind]?.[carried];
          for (const [name, range] of needs)
            if (!kinds.some(kind => holder[kind]?.[name])) (holder.dependencies ??= {})[name] = range;
        }
      }
      console.log(process.version, options);
      for (const [file, said] of files) {
        if (folder) fs.writeFileSync(folder + "/" + file, JSON.stringify(said, null, 2) + "\n");
        delete said.version;
        delete said.packages?.[""]?.version;
        console.log(JSON.stringify(said));
      }' -- "$@"
  }
  key=$(asked "$*") || exit
  key=$(printf '%s\n' "$key" | shasum | cut -c1-40)
  kept=$store/$key
  case ${NPM_KEPT_TURN:-} in
    '') NPM_KEPT_TURN=folder exec lockf -k "$store/in-$(pwd -P | shasum | cut -c1-40).lock" sh "$0" "$@" ;;
    folder) [ -d "$kept" ] || NPM_KEPT_TURN=lock exec lockf -k "$kept.lock" sh "$0" "$@" ;;
  esac
  if [ "$(cat node_modules/.npm-kept 2>/dev/null)" = "$key" ] && [ ! -e node_modules/.roamwright-dev ] && [ ! -e node_modules/.remote-make-carried ]; then
    echo "npm: these packages are installed already"
    exit 0
  fi
  beside=$store/.beside.$$
  trap 'rm -rf "$beside" "$beside.old"' EXIT
  if [ ! -d "$kept" ]; then
    mkdir "$beside" && asked "$*" "$beside" >/dev/null || exit
    [ ! -f .npmrc ] || cp .npmrc "$beside/"
    (cd "$beside" && npm ci "$@") || exit
    mkdir -p "$beside/node_modules" && echo "$key" >"$beside/node_modules/.npm-kept"
    mv "$beside/node_modules" "$kept" && rm -rf "$beside" || exit
    find "$store" -mindepth 1 -maxdepth 1 -mmin +2880 -exec rm -rf {} + 2>/dev/null
  fi
  touch "$kept"
  # the folder in one piece (macOS's clonefile): file by file it is thousands of writes, each looked at by a virus scanner
  python3 -c '
import ctypes, os, sys
sys.exit(ctypes.CDLL(None).clonefile(os.fsencode(sys.argv[1]), os.fsencode(sys.argv[2]), 0) and 1)
' "$kept" "$beside" 2>/dev/null || cp -R "$kept" "$beside" || exit
  [ ! -d node_modules ] || mv node_modules "$beside.old" || exit
  mv "$beside" node_modules || exit
  echo "npm: a clone of the packages kept for this lock"
  exit 0
}
