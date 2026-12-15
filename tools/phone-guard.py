#!/usr/bin/env python3
"""Generic phone performance guard runner for worlds built on Roamwright.

Measures standing frames shown (`probe=count`) and flown-route frame pacing (`probe=route`) on the iOS Simulator
via a world's simulator wrapper script, compares every place against a YAML baseline, and optionally rewrites the
baseline (`--mode keep`).

    python3 phone-guard.py --baseline <path> --sim <sim.sh> [--mode keep] [--port 8764] [--margin 3]
"""

import argparse
import os
import re
import subprocess
import sys
import time
from pathlib import Path

STANDING_RE = re.compile(r"probe at \w+, [^:]*: (\d+) (\d+) (\d+) frames shown")
FLOWN_RE = re.compile(r"flown .*: (\d+) frames a second, \d+ stood over 25 ms, (\d+) over 50, (\d+) over 100")


def read_baseline(path):
    """Parse a phone-baseline YAML file into `(preset, standing, flown)`."""
    preset, standing, flown, part = "medium", {}, {}, None
    for line in Path(path).read_text(encoding="utf-8").splitlines():
        if line.lstrip().startswith("#") or not line.strip():
            continue
        if line.startswith("preset:"):
            preset = line.split(":", 1)[1].strip()
        elif line.startswith("standing:"):
            part = standing
        elif line.startswith("flown:"):
            part = flown
        elif part is not None:
            place, value = line.strip().split(":", 1)
            if part is standing:
                part[place] = int(value)
            else:
                part[place] = {key: int(re.search(key + r": (\d+)", value).group(1)) for key in ("least", "over100", "over50")}
    return preset, standing, flown


def parse_standing_log(lines):
    """Extract the median standing FPS from `probe=count` log lines, or None if missing."""
    for line in lines:
        found = STANDING_RE.search(line)
        if found:
            return sorted(int(n) for n in found.groups())[1]
    return None


def parse_flown_log(lines):
    """Extract worst-leg `{least, over50, over100}` from `probe=route` log lines, or None if missing."""
    legs = []
    for line in lines:
        found = FLOWN_RE.search(line)
        if found:
            legs.append([int(n) for n in found.groups()])
    if not legs:
        return None
    return {
        "least": min(leg[0] for leg in legs),
        "over50": max(leg[1] for leg in legs),
        "over100": max(leg[2] for leg in legs),
    }


def evaluate_standing(shown, floor, mode=""):
    """Return True when standing FPS passes its floor (or mode is `keep` and a measurement arrived)."""
    return shown is not None and (mode == "keep" or shown >= floor)


def evaluate_flown(seen, asked, mode=""):
    """Return True when flown FPS and long-frame counts pass the baseline (or mode is `keep` and a measurement arrived)."""
    return seen is not None and (
        mode == "keep" or (seen["least"] >= asked["least"] and seen["over100"] <= asked["over100"] and seen["over50"] <= asked["over50"])
    )


def with_new_places(places, standing, flown):
    """Add each of `places` the baseline does not hold (a place a world adds) to what is asked, held to the worst the baseline
    keeps: the lowest standing floor and the weakest flight, so a new place starts at the bar the others reached."""
    standing, flown = dict(standing), dict(flown)
    new = [place for place in places if place not in standing and place not in flown]
    if new and standing:
        floor = min(standing.values())
        standing.update((place, floor) for place in new)
    if new and flown:
        worst = {
            "least": min(f["least"] for f in flown.values()),
            "over100": max(f["over100"] for f in flown.values()),
            "over50": max(f["over50"] for f in flown.values()),
        }
        flown.update((place, dict(worst)) for place in new)
    return standing, flown, new


def select_places(places, standing, flown, only=False):
    """Add each of `places` the baseline does not hold (held to the worst the baseline keeps); when `only` is True and
    `places` is non-empty, keep only those named places so scoped and smoke runs measure nothing beyond their reach."""
    standing, flown, new = with_new_places(places, standing, flown)
    if only and places:
        keep = list(dict.fromkeys(places))
        standing = {place: standing[place] for place in keep if place in standing}
        flown = {place: flown[place] for place in keep if place in flown}
    return standing, flown, new


def format_baseline(header, preset, measured_standing, measured_flown, margin=3):
    """Format a refreshed phone-baseline YAML document preserving leading comment lines."""
    body = f"preset: {preset}\nstanding:\n" + "".join(f"  {place}: {shown - margin}\n" for place, shown in measured_standing.items())
    body += "flown:\n" + "".join(
        f"  {place}: {{ least: {seen['least'] - margin}, over100: {seen['over100']}, over50: {max(seen['over50'], 2)} }}\n"
        for place, seen in measured_flown.items()
    )
    return header + body


def visit(sim_script, place, seconds, preset, probe, port=None, retries=4):
    """Run one simulator visit and return its `LOG` lines, retrying when the page logged no measure.

    Turn waiting, priority (`TURN_PRIORITY`) and competing-browser checks live inside `sim_script` (`ios-sim.sh` and
    `turn-queue.sh`) so a priority run is never starved outside the queue.
    """
    env = dict(os.environ)
    # phone-guard reads only WebKit LOG lines; skipping PNG captures avoids 60 s `simctl io screenshot` stalls.
    env.setdefault("SIM_NO_STILLS", "1")
    if port is not None:
        env["SIM_PORT"] = str(int(port))
    for attempt in range(retries):
        name = "guard-" + place.split("/")[-1]
        out = subprocess.run([sim_script, place, str(seconds), name, preset, probe], capture_output=True, text=True, env=env)
        log = [line for line in (out.stdout + out.stderr).splitlines() if line.startswith("LOG")]
        if any("probe" in line for line in log):
            return log
        tail = (out.stdout + out.stderr).strip().splitlines()[-1:]
        print(f"phone-guard: {place} wrote no measure (try {attempt + 1}): {tail}", flush=True)
    return []


def parse_args(argv):
    parser = argparse.ArgumentParser(description="Run iOS Simulator phone performance guard against a YAML baseline.")
    parser.add_argument("--baseline", required=True, help="Path to phone-baseline.yaml")
    parser.add_argument("--sim", required=True, help="Path to the world's simulator wrapper script")
    parser.add_argument("--mode", default="", help="Pass 'keep' to rewrite the baseline")
    parser.add_argument("--port", type=int, default=None, help="Override simulator HTTP port (`SIM_PORT`)")
    parser.add_argument("--margin", type=int, default=3, help="FPS margin subtracted when keeping a baseline")
    parser.add_argument("--standing-s", type=int, default=None, help="Duration of standing probe=count run in seconds")
    parser.add_argument("--flown-s", type=int, default=None, help="Duration of flown probe=route run in seconds (0 skips flown)")
    parser.add_argument(
        "--smoke",
        action="store_true",
        help="Fast smoke mode: standing checks only (45 s per place, flown skipped unless --flown-s set, 180 s budget)",
    )
    parser.add_argument("--only", action="store_true", help="Measure only the places listed in --places, not the full baseline")
    parser.add_argument(
        "--no-stop",
        action="store_true",
        help="Do not call '<sim> --stop' at the end (used when the caller holds the turn around this run)",
    )
    parser.add_argument(
        "--budget",
        type=int,
        default=None,
        help="Wall-clock budget in seconds (defaults to 180 in --smoke mode; 0 means unbounded)",
    )
    parser.add_argument("--label", default="", help="Display label for baseline path in status output")
    parser.add_argument(
        "--places",
        default="",
        help="Comma-separated places to measure (added to baseline unless --only is set); unseen places use the worst baseline floor",
    )
    return parser.parse_args(argv)


def main(argv=None):
    args = parse_args(sys.argv[1:] if argv is None else argv)
    # `probe=count` settles 12 s and counts 3x3 s after load (26-41 s total), so --smoke keeps the full 45 s standing
    # window and skips the 4-leg `probe=route` (~105 s/place) by default so scoped smoke runs finish well inside 180 s.
    standing_s = args.standing_s if args.standing_s is not None else 45
    flown_s = args.flown_s if args.flown_s is not None else (0 if args.smoke else 95)
    budget_s = args.budget if args.budget is not None else (180 if args.smoke else 0)
    retries = 2 if args.smoke else 4
    started = time.monotonic()
    baseline_path = Path(args.baseline)
    preset, standing, flown = read_baseline(baseline_path)
    named = [p for p in args.places.split(",") if p]
    standing, flown, new = select_places(named, standing, flown, only=args.only)
    if new:
        print(f"phone-guard: {', '.join(new)} not in the baseline yet: held to the worst it keeps", flush=True)
    failed, measured_standing, measured_flown = [], {}, {}
    budget_hit = False
    for place, floor in standing.items():
        if budget_s > 0 and measured_standing and (time.monotonic() - started) >= budget_s:
            print(f"phone-guard: reached {budget_s} s budget; stopping standing checks", flush=True)
            budget_hit = True
            break
        shown = parse_standing_log(visit(args.sim, place, standing_s, preset, "probe=count", port=args.port, retries=retries))
        ok = evaluate_standing(shown, floor, args.mode)
        if not ok and shown is not None and args.mode != "keep":
            print(f"phone-guard: standing at {place} was {shown} (< {floor}); retrying once alone", flush=True)
            retry = parse_standing_log(visit(args.sim, place, standing_s, preset, "probe=count", port=args.port, retries=retries))
            if evaluate_standing(retry, floor, args.mode):
                shown, ok = retry, True
        measured_standing[place] = shown
        print(f"{'ok  ' if ok else 'FAIL'} standing at {place}: {shown} frames a second shown (the baseline asks {floor})", flush=True)
        if not ok:
            failed.append(place)
    if flown_s > 0:
        for place, asked in flown.items():
            if budget_s > 0 and (budget_hit or ((measured_flown or measured_standing) and (time.monotonic() - started) >= budget_s)):
                print(f"phone-guard: reached {budget_s} s budget; stopping flown checks", flush=True)
                break
            seen = parse_flown_log(visit(args.sim, place, flown_s, preset, "probe=route", port=args.port, retries=retries))
            ok = evaluate_flown(seen, asked, args.mode)
            if not ok and seen is not None and args.mode != "keep":
                print(f"phone-guard: flown across {place} slow on try 1 ({seen}); retrying once alone", flush=True)
                retry = parse_flown_log(visit(args.sim, place, flown_s, preset, "probe=route", port=args.port, retries=retries))
                if evaluate_flown(retry, asked, args.mode):
                    seen, ok = retry, True
            measured_flown[place] = seen
            print(
                f"{'ok  ' if ok else 'FAIL'} flown across {place}: {seen} (the baseline asks at least {asked['least']} a second, "
                f"at most {asked['over100']} over 100 ms and {asked['over50']} over 50 ms on a leg)",
                flush=True,
            )
            if not ok:
                failed.append(place)
    if not args.no_stop:
        subprocess.run([args.sim, "--stop"], capture_output=True)
    if args.mode == "keep" and not failed and not args.only:
        header = "".join(line for line in baseline_path.read_text(encoding="utf-8").splitlines(keepends=True) if line.startswith("#"))
        baseline_path.write_text(format_baseline(header, preset, measured_standing, measured_flown, margin=args.margin), encoding="utf-8")
        label = args.label or os.fspath(baseline_path)
        print(f"phone-guard: the baseline is kept anew in {label}")
    elapsed = int(round(time.monotonic() - started))
    print(f"phone-guard: {'FAILED at ' + ', '.join(failed) if failed else 'every place holds its baseline'} ({elapsed} s)")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
