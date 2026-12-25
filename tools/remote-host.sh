# The connection to a second Mac, shared by remote-runner.sh, remote-make.sh and speed-guard.sh (sourced, not run):
#   ssh / RSYNC_RSH                  every connection kept alive, and given up on when its link drops
#   remote_host <host> [fallback]    prints the host to use: the first, or the fallback when the first does not answer
#   remote_ask <host> <command>      a short question (is it there, how full is it): its answer, or exit 124 once RUNNER_ASK_MOST
#                                    seconds (default 15) have passed without one: a connection can live on with its far end dead
#   remote_slot_ok <slot>            whether a slot name is safe as a folder name there (letters, digits, ., _, -; not pw or tmp)
#   no_git_there <folder>            prints the commands that lay a `git` and a `gh` in that folder there which only refuse, to go
#                                    first on the PATH of what runs there: nothing on that Mac works on a repository
#   browser_folders                  reads a Playwright browsers.json on stdin, prints the Chromium folders it names
#   carry_whole <from> <host> <folder>   copies a folder that never changes there, once: whole beside its place, then renamed
#                                    into it, so that two runs which send it at the same time do not undo each other's files
#   carry_browsers <host> <folder> <name...>   copies the named browser folders from this Mac's Playwright cache to <folder>
#                                    there (relative to its home) when that Mac lacks them; nothing is ever downloaded

# Without a keep-alive, an ssh or rsync whose network went away mid-run waits forever, and the agent that started it with it.
KEEP_ALIVE='-o ServerAliveInterval=15 -o ServerAliveCountMax=4'
ssh() { command ssh $KEEP_ALIVE "$@"; }
export RSYNC_RSH="ssh $KEEP_ALIVE"

# the alarm is the ssh's own, so that it ends even when whoever asked was killed outright
remote_ask() {
  perl -e '
    my $most = shift;
    my $pid = fork;
    if (!$pid) { alarm $most; exec @ARGV; exit 127 }
    for my $signal (qw(HUP INT TERM)) { $SIG{$signal} = sub { kill 15, $pid; exit 143 } }
    waitpid $pid, 0;
    my $by = $? & 127;
    exit($by == 14 ? 124 : $by ? 128 + $by : $? >> 8);
  ' "${RUNNER_ASK_MOST:-15}" ssh $KEEP_ALIVE -o ConnectTimeout=8 -o BatchMode=yes "$@"
}

remote_host() {
  if [ -n "${2:-}" ] && ! remote_ask "$1" true 2>/dev/null; then
    echo "$2"
  else
    echo "$1"
  fi
}

remote_slot_ok() {
  case "$1" in '' | pw | tmp | build | *[!A-Za-z0-9._-]*) return 1 ;; esac
  return 0
}

no_git_there() {
  printf '%s' "mkdir -p ~/$1; for _ng in git gh; do printf '#!/bin/sh\necho \"%s: not run on this Mac; what is needed from git is asked where git is (remote-host.sh)\" >&2\nexit 128\n' \$_ng >~/$1/.\$_ng-\$\$ && chmod +x ~/$1/.\$_ng-\$\$ && mv -f ~/$1/.\$_ng-\$\$ ~/$1/\$_ng; done"
}

# Playwright names a browser's folder after its name with dashes made underscores and its revision:
# "chromium" 1255 is chromium-1255, "chromium-headless-shell" 1255 is chromium_headless_shell-1255.
browser_folders() {
  awk -F'"' '
    $2 == "name" { name = $4 }
    $2 == "revision" && name ~ /^chromium/ { folder = name; gsub("-", "_", folder); print folder "-" $4; name = "" }'
}

carry_whole() {
  cw_from=$1 cw_host=$2 cw_to=$3
  for cw_try in 1 2; do
    cw_state=$(ssh -o BatchMode=yes "$cw_host" "if [ -d ~/$cw_to ]; then echo there; else mkdir -p ~/${cw_to%/*} && echo lacking; fi")
    [ "$cw_state" != there ] || return 0
    [ "$cw_state" != lacking ] || {
      cw_part=$cw_to.part-$(hostname -s)-$$
      rsync -a "$cw_from/" "$cw_host:$cw_part/" &&
        ssh -o BatchMode=yes "$cw_host" "perl -e 'rename(\$ARGV[0], \$ARGV[1]) || -d \$ARGV[1] or die \"\$!\\n\"' ~/$cw_part ~/$cw_to" && cw_state=there
      ssh -o BatchMode=yes "$cw_host" "rm -rf ~/$cw_part"
      [ "$cw_state" != there ] || return 0
    }
  done
  return 1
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
    # a folder an older copy left half sent makes way
    ssh -o BatchMode=yes "$carry_host" "[ -f ~/$carry_to/$folder/INSTALLATION_COMPLETE ] || rm -rf ~/$carry_to/$folder" &&
      carry_whole "$cache/$folder" "$carry_host" "$carry_to/$folder" || return 1
  done
}
