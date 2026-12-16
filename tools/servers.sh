#!/bin/sh
# Manages per-slot Python HTTP servers inside <work-root>/<slot>/serve (copied and run via `sh` by remote-runner.sh):
#   sh servers.sh stage <slot> <token>    # hold a short-lived staging lease while the caller syncs into <slot>
#   sh servers.sh unstage <slot> <token>  # release a staging lease once `use` took over or staging aborted
#   sh servers.sh use <slot> <pid>        # register active run <pid> on <slot>
#   sh servers.sh done <slot> <pid>       # unregister <pid> and stop <slot>'s server if idle and not marked keep
#   sh servers.sh clean <slot>            # stop <slot>'s server and delete <work-root>/<slot> if idle and not marked keep
#   sh servers.sh stop <slot>             # clear keep marker, stop <slot>'s server, and delete <work-root>/<slot>
#   sh servers.sh sweep                   # stop servers for any tracked slot with no live users and no keep marker
# Defaults its work root to the directory containing this script when RUNNER_WORK_DIR is unset.
case "${RUNNER_WORK_DIR:-}" in
  /*) W="$RUNNER_WORK_DIR" ;;
  *) W="$(cd "$(dirname "$0")" && pwd)" ;;
esac
STAGE_TTL="${RUNNER_STAGE_TTL:-180}"

slot_safe() {
  case "${1:-}" in '' | pw | tmp | build | *[!A-Za-z0-9._-]*) return 1 ;; esac
  return 0
}

# Whether a live run or an active staging lease still uses the slot (stale records are swept).
in_use() {
  live=1
  if [ -d "$W/$1/users" ]; then
    for u in $(find "$W/$1/users" -type f 2>/dev/null); do
      if kill -0 "$(basename "$u")" 2>/dev/null; then live=0; else rm -f "$u"; fi
    done
  fi
  if [ -d "$W/$1/staging" ]; then
    for s in $(find "$W/$1/staging" -type f 2>/dev/null); do
      if perl -e 'my $m = (stat($ARGV[0]))[9]; exit(defined($m) && (time - $m) <= $ARGV[1] ? 0 : 1)' "$s" "$STAGE_TTL" 2>/dev/null; then
        live=0
      else
        rm -f "$s"
      fi
    done
  fi
  return $live
}

# Stops the slot's server(s) unless a live run uses the slot or it is kept; `clean` / `stop` also removes the slot directory.
let_go() {
  slot_safe "$1" || return 0
  in_use "$1" && return 0
  [ -e "$W/$1/keep" ] && return 0
  for p in $(lsof -tiTCP -sTCP:LISTEN -c Python -c python3 2>/dev/null | sort -u); do
    [ "$(lsof -a -p "$p" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')" = "$W/$1/serve" ] && kill "$p" 2>/dev/null
  done
  [ "${2:-}" = purge ] && rm -rf "$W/$1"
  return 0
}

case "${1:-}" in
  stage)
    slot_safe "${2:-}" && [ -n "${3:-}" ] || exit 2
    mkdir -p "$W/$2/staging" && : >"$W/$2/staging/$3"
    ;;
  unstage)
    slot_safe "${2:-}" && [ -n "${3:-}" ] || exit 2
    rm -f "$W/$2/staging/$3"
    ;;
  use)
    slot_safe "${2:-}" && [ -n "${3:-}" ] || exit 2
    mkdir -p "$W/$2/users" && : >"$W/$2/users/$3"
    ;;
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
    echo "usage: servers.sh stage|unstage <slot> <token> | use|done <slot> <pid> | clean|stop <slot> | sweep" >&2
    exit 2
    ;;
esac
