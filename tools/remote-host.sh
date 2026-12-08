# The connection to a second Mac, shared by remote-runner.sh, remote-make.sh and speed-guard.sh (sourced, not run):
#   ssh / RSYNC_RSH                  every connection kept alive, and given up on when its link drops
#   remote_host <host> [fallback]    prints the host to use: the first, or the fallback when the first does not answer
#   remote_slot_ok <slot>            whether a slot name is safe as a folder name there (letters, digits, ., _, -; not pw or tmp)
#   browser_folders                  reads a Playwright browsers.json on stdin, prints the Chromium folders it names
#   carry_browsers <host> <folder> <name...>   copies the named browser folders from this Mac's Playwright cache to <folder>
#                                    there (relative to its home) when that Mac lacks them; nothing is ever downloaded

# Without a keep-alive, an ssh or rsync whose network went away mid-run waits forever, and the agent that started it with it.
KEEP_ALIVE='-o ServerAliveInterval=15 -o ServerAliveCountMax=4'
ssh() { command ssh $KEEP_ALIVE "$@"; }
export RSYNC_RSH="ssh $KEEP_ALIVE"

remote_host() {
  if [ -n "${2:-}" ] && ! command ssh $KEEP_ALIVE -o ConnectTimeout=8 -o BatchMode=yes "$1" true 2>/dev/null; then
    echo "$2"
  else
    echo "$1"
  fi
}

remote_slot_ok() {
  case "$1" in '' | pw | tmp | build | *[!A-Za-z0-9._-]*) return 1 ;; esac
  return 0
}

# Playwright names a browser's folder after its name with dashes made underscores and its revision:
# "chromium" 1255 is chromium-1255, "chromium-headless-shell" 1255 is chromium_headless_shell-1255.
browser_folders() {
  awk -F'"' '
    $2 == "name" { name = $4 }
    $2 == "revision" && name ~ /^chromium/ { folder = name; gsub("-", "_", folder); print folder "-" $4; name = "" }'
}

carry_browsers() {
  carry_host=$1 carry_to=$2
  shift 2
  [ $# -gt 0 ] || return 0
  cache=${PLAYWRIGHT_BROWSERS_PATH:-}
  [ -n "$cache" ] || for cache in "$HOME/Library/Caches/ms-playwright" "$HOME/.cache/ms-playwright"; do [ -d "$cache" ] && break; done
  # a folder Playwright finished installing holds INSTALLATION_COMPLETE: only the ones that lack it are sent
  missing=$(ssh -o BatchMode=yes "$carry_host" "for b in $*; do [ -f ~/$carry_to/\$b/INSTALLATION_COMPLETE ] || echo \$b; done") || return 1
  for folder in $missing; do
    [ -f "$cache/$folder/INSTALLATION_COMPLETE" ] || {
      echo "the second Mac lacks the browser $folder and this Mac has none to send ($cache): install it here first" >&2
      return 1
    }
    echo "sending the browser $folder to $carry_host:~/$carry_to (once)" >&2
    # the marker goes last, so a copy cut short is sent again next time
    ssh -o BatchMode=yes "$carry_host" "mkdir -p ~/$carry_to" &&
      rsync -a --delete --exclude=/INSTALLATION_COMPLETE "$cache/$folder/" "$carry_host:$carry_to/$folder/" &&
      rsync -a "$cache/$folder/INSTALLATION_COMPLETE" "$carry_host:$carry_to/$folder/" || return 1
  done
}
