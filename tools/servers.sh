#!/bin/sh
# Manages per-slot Python HTTP servers inside <work-root>/<slot>/serve (copied and run via `sh` by remote-runner.sh):
#   sh servers.sh use <slot> <pid>    # register active run <pid> on <slot>
#   sh servers.sh done <slot> <pid>   # unregister <pid> and stop <slot>'s server if idle and not marked keep
#   sh servers.sh clean <slot>        # stop <slot>'s server and delete <work-root>/<slot> if idle and not marked keep
#   sh servers.sh stop <slot>         # clear keep marker, stop <slot>'s server, and delete <work-root>/<slot>
#   sh servers.sh sweep               # stop servers for any tracked slot with no live users and no keep marker
# Defaults its work root to the directory containing this script when RUNNER_WORK_DIR is unset.
W="${RUNNER_WORK_DIR:-$(cd "$(dirname "$0")" && pwd)}"

# Whether a live run still uses the slot (the record of a run that died is let go).
in_use() {
  [ -d "$W/$1/users" ] || return 1
  live=1
  for u in $(find "$W/$1/users" -type f); do
    if kill -0 "$(basename "$u")" 2>/dev/null; then live=0; else rm -f "$u"; fi
  done
  return $live
}

# Stops the slot's server(s) unless a live run uses the slot or it is kept; `clean` / `stop` also removes the slot directory.
let_go() {
  case "$1" in '' | pw | tmp | *[!A-Za-z0-9._-]*) return 0 ;; esac
  in_use "$1" && return 0
  [ -e "$W/$1/keep" ] && return 0
  for p in $(lsof -tiTCP -sTCP:LISTEN -c Python -c python3 2>/dev/null | sort -u); do
    [ "$(lsof -a -p "$p" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')" = "$W/$1/serve" ] && kill "$p" 2>/dev/null
  done
  [ "${2:-}" = purge ] && rm -rf "$W/$1"
  return 0
}

case "$1" in
  use) mkdir -p "$W/$2/users" && : >"$W/$2/users/$3" ;;
  done)
    rm -f "$W/$2/users/$3"
    let_go "$2"
    ;;
  clean) let_go "$2" purge ;;
  stop)
    rm -f "$W/$2/keep"
    let_go "$2" purge
    ;;
  sweep)
    for p in $(lsof -tiTCP -sTCP:LISTEN -c Python -c python3 2>/dev/null | sort -u); do
      d=$(lsof -a -p "$p" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')
      case "$d" in "$W"/*/serve)
        s=${d#"$W"/}
        s=${s%/serve}
        [ -d "$W/$s/users" ] && let_go "$s"
        ;;
      esac
    done
    ;;
  *)
    echo "usage: servers.sh use|done <slot> <pid> | clean|stop <slot> | sweep" >&2
    exit 2
    ;;
esac
