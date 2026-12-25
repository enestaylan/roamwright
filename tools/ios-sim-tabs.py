"""Inspect and prune Chromium iOS SessionStorage tabs for a localhost test port.

Chromium on the iOS Simulator persists its open tabs in a protobuf
(`WebStateListStorage`) at:
    <container>/Library/Application Support/Chromium/<profile>/SessionStorage/<session>/session_metadata.pb

Each `xcrun simctl openurl` opens a new tab without closing old ones, and a tab
that tries to load after a test server stops becomes a static `error_page_loaded.html`
entry that never requests the server on relaunch. Calling `prune` while Chromium is
terminated removes stale error tabs and duplicate tabs for the test port, keeping at
most one live tab for that port as the active tab while leaving unrelated tabs intact.

Usage:
    python3 ios-sim-tabs.py count --data <containers-dir> [--bundle <id>] [--port <port>] [--json]
    python3 ios-sim-tabs.py prune --data <containers-dir> [--bundle <id>] --port <port>
"""

import argparse
import glob
import json
import os
import plistlib
import shutil
import sys
import tempfile
from urllib.parse import parse_qs, urlsplit

DEFAULT_BUNDLE = "org.chromium.ost.chrome.ios.dev"
LOCAL_HOSTS = ("localhost", "127.0.0.1")


def decode_varint(buf, pos):
    """Decode an unsigned protobuf varint starting at pos, returning (value, next_pos)."""
    value = 0
    shift = 0
    while pos < len(buf):
        byte = buf[pos]
        pos += 1
        value |= (byte & 0x7F) << shift
        if not (byte & 0x80):
            return value, pos
        shift += 7
        if shift > 70:
            raise ValueError("varint exceeds 64 bits")
    raise ValueError("truncated varint")


def encode_varint(value):
    """Encode an integer as a protobuf varint (two's-complement 64-bit if negative)."""
    if value < 0:
        value &= (1 << 64) - 1
    out = bytearray()
    while True:
        byte = value & 0x7F
        value >>= 7
        if value:
            out.append(byte | 0x80)
        else:
            out.append(byte)
            return bytes(out)


def iter_fields(buf):
    """Yield (field_number, wire_type, raw_field_bytes, payload) for a protobuf message."""
    pos = 0
    end = len(buf)
    while pos < end:
        start = pos
        tag, pos = decode_varint(buf, pos)
        field_num = tag >> 3
        wire_type = tag & 7
        if field_num == 0:
            raise ValueError("invalid field number 0")
        if wire_type == 0:
            payload, pos = decode_varint(buf, pos)
        elif wire_type == 1:
            if pos + 8 > end:
                raise ValueError("truncated 64-bit field")
            payload = buf[pos : pos + 8]
            pos += 8
        elif wire_type == 2:
            length, pos = decode_varint(buf, pos)
            if pos + length > end:
                raise ValueError("truncated length-delimited field")
            payload = buf[pos : pos + length]
            pos += length
        elif wire_type == 5:
            if pos + 4 > end:
                raise ValueError("truncated 32-bit field")
            payload = buf[pos : pos + 4]
            pos += 4
        else:
            raise ValueError(f"unsupported wire type {wire_type}")
        yield field_num, wire_type, buf[start:pos], payload


def parse_item(item_bytes):
    """Extract identifier, last_active timestamp, title, and URL from a WebStateListItemStorage."""
    tab_id = None
    last_active = 0
    title = ""
    url = ""
    for fn, wt, _, payload in iter_fields(item_bytes):
        if fn == 1 and wt == 0:
            tab_id = payload
        elif fn == 3 and wt == 2:
            for m_fn, m_wt, _, m_payload in iter_fields(payload):
                if m_fn == 2 and m_wt == 2:
                    for t_fn, t_wt, _, t_payload in iter_fields(m_payload):
                        if t_fn == 1 and t_wt == 0:
                            last_active = t_payload
                elif m_fn == 3 and m_wt == 2:
                    for p_fn, p_wt, _, p_payload in iter_fields(m_payload):
                        if p_fn == 1 and p_wt == 2:
                            title = p_payload.decode("utf-8", errors="replace")
                        elif p_fn == 2 and p_wt == 2:
                            url = p_payload.decode("utf-8", errors="replace")
    return {"id": tab_id, "last_active": last_active, "title": title, "url": url}


def _local_port(url):
    try:
        parsed = urlsplit(url)
        if parsed.scheme in ("http", "https") and parsed.hostname in LOCAL_HOSTS:
            return parsed.port or (443 if parsed.scheme == "https" else 80)
    except ValueError:
        pass
    return None


def classify_tab_url(url, port):
    """Classify a tab URL relative to a localhost test port: 'port_live', 'port_error', 'local_stale', or 'other'."""
    if not url:
        return "other"
    live_port = _local_port(url)
    if live_port is not None:
        return "port_live" if live_port == port else "local_stale"
    try:
        parsed = urlsplit(url)
    except ValueError:
        return "other"
    if parsed.scheme == "file" and "error_page" in os.path.basename(parsed.path):
        for inner in parse_qs(parsed.query).get("url", ()):
            err_port = _local_port(inner)
            if err_port is not None:
                return "port_error" if err_port == port else "local_stale"
    return "other"


def _matching_containers(data_root, bundle_id):
    if not os.path.isdir(data_root):
        return []
    matched = []
    saw_metadata = False
    for entry in sorted(os.listdir(data_root)):
        container = os.path.join(data_root, entry)
        if not os.path.isdir(container):
            continue
        meta = os.path.join(container, ".com.apple.mobile_container_manager.metadata.plist")
        if os.path.isfile(meta):
            saw_metadata = True
            try:
                with open(meta, "rb") as fh:
                    info = plistlib.load(fh)
            except (OSError, plistlib.InvalidFileException, ValueError):
                continue
            if info.get("MCMMetadataIdentifier") == bundle_id:
                matched.append(container)
    if saw_metadata:
        return matched
    return [os.path.join(data_root, entry) for entry in sorted(os.listdir(data_root)) if os.path.isdir(os.path.join(data_root, entry))]


def find_session_files(data_root, bundle_id=DEFAULT_BUNDLE):
    """Find Chromium iOS session_metadata.pb files under a simulator Data/Application root."""
    found = []
    for container in _matching_containers(data_root, bundle_id):
        for browser_dir in ("Chromium", os.path.join("Google", "Chrome")):
            pattern = os.path.join(
                container,
                "Library",
                "Application Support",
                browser_dir,
                "*",
                "SessionStorage",
                "*",
                "session_metadata.pb",
            )
            found.extend(sorted(glob.glob(pattern)))
    return found


def parse_session_metadata(buf):
    """Parse WebStateListStorage bytes into items, active_index, and preserved extra fields."""
    items = []
    extra_fields = []
    active_index = 0
    for fn, wt, raw, payload in iter_fields(buf):
        if fn == 1 and wt == 2:
            items.append((raw, parse_item(payload)))
        elif fn == 2 and wt == 0:
            active_index = payload
        else:
            extra_fields.append(raw)
    return items, active_index, extra_fields


def inspect_session(metadata_path, port=None):
    """Return tab counts and details for a session_metadata.pb file."""
    with open(metadata_path, "rb") as fh:
        items, active_index, _ = parse_session_metadata(fh.read())
    tabs = []
    live = 0
    error = 0
    for idx, (_, info) in enumerate(items):
        kind = classify_tab_url(info["url"], port) if port is not None else "other"
        if kind == "port_live":
            live += 1
        elif kind == "port_error":
            error += 1
        tabs.append({"index": idx, "id": info["id"], "kind": kind, "url": info["url"], "title": info["title"]})
    active_url = tabs[active_index]["url"] if 0 <= active_index < len(tabs) else ""
    return {
        "path": metadata_path,
        "total": len(tabs),
        "port_live": live,
        "port_error": error,
        "active_index": active_index,
        "active_url": active_url,
        "tabs": tabs,
    }


def _remove_tab_artifacts(session_dir, tab_id):
    if tab_id is None:
        return
    tab_dir = os.path.join(session_dir, f"{tab_id:08x}")
    if os.path.isdir(tab_dir):
        shutil.rmtree(tab_dir, ignore_errors=True)
    # Snapshots live beside SessionStorage under <profile>/Snapshots/<session>/<decimal_id>[@2x].jpg.
    session_name = os.path.basename(session_dir)
    profile_dir = os.path.dirname(os.path.dirname(session_dir))
    snap_dir = os.path.join(profile_dir, "Snapshots", session_name)
    if os.path.isdir(snap_dir):
        for snap in glob.glob(os.path.join(snap_dir, f"{tab_id}*")):
            try:
                os.remove(snap)
            except OSError:
                pass


def prune_session(metadata_path, port):
    """Prune stale error and duplicate tabs for port, keeping one live tab active.

    All unknown protobuf fields and kept item bytes are preserved verbatim.
    Returns a summary dict: {path, before, after, removed, active_index}.
    """
    with open(metadata_path, "rb") as fh:
        items, active_index, extra_fields = parse_session_metadata(fh.read())
    kinds = [classify_tab_url(info["url"], port) for _, info in items]
    keep_port_idx = None
    if 0 <= active_index < len(items) and kinds[active_index] == "port_live":
        keep_port_idx = active_index
    else:
        live_indices = [idx for idx, kind in enumerate(kinds) if kind == "port_live"]
        if live_indices:
            keep_port_idx = max(live_indices, key=lambda idx: (items[idx][1]["last_active"], idx))

    kept = []
    removed = []
    new_active = None
    for idx, (raw, info) in enumerate(items):
        kind = kinds[idx]
        if kind == "other" or idx == keep_port_idx:
            new_idx = len(kept)
            kept.append((raw, info))
            if idx == keep_port_idx:
                new_active = new_idx
            elif keep_port_idx is None and idx == active_index:
                new_active = new_idx
        else:
            removed.append(info)

    if new_active is None and kept:
        new_active = len(kept) - 1

    unchanged = not removed and (new_active == active_index or not kept)
    if unchanged:
        return {
            "path": metadata_path,
            "before": len(items),
            "after": len(kept),
            "removed": 0,
            "active_index": active_index,
        }

    parts = [raw for raw, _ in kept]
    if new_active is not None:
        # Field 2, wire type 0 (active_index): always written so both proto2 and proto3 readers agree.
        parts.append(encode_varint((2 << 3) | 0) + encode_varint(new_active))
    parts.extend(extra_fields)
    payload = b"".join(parts)

    session_dir = os.path.dirname(metadata_path)
    fd, tmp_path = tempfile.mkstemp(prefix=".session_metadata.", dir=session_dir)
    try:
        with os.fdopen(fd, "wb") as fh:
            fh.write(payload)
        os.replace(tmp_path, metadata_path)
    except Exception:
        try:
            os.unlink(tmp_path)
        except OSError:
            pass
        raise

    for info in removed:
        _remove_tab_artifacts(session_dir, info["id"])

    return {
        "path": metadata_path,
        "before": len(items),
        "after": len(kept),
        "removed": len(removed),
        "active_index": new_active if new_active is not None else -1,
    }


def main(argv=None):
    parser = argparse.ArgumentParser(description="Inspect or prune Chromium iOS Simulator session tabs.")
    sub = parser.add_subparsers(dest="command", required=True)

    p_count = sub.add_parser("count", help="Print tab counts for Chromium iOS sessions.")
    p_count.add_argument("--data", required=True, help="Simulator Containers/Data/Application directory.")
    p_count.add_argument("--bundle", default=DEFAULT_BUNDLE, help="Chromium iOS bundle identifier.")
    p_count.add_argument("--port", type=int, default=None, help="Localhost port to classify live/error tabs.")
    p_count.add_argument("--json", action="store_true", dest="as_json", help="Emit JSON output.")

    p_prune = sub.add_parser("prune", help="Remove stale error and duplicate tabs for a test port.")
    p_prune.add_argument("--data", required=True, help="Simulator Containers/Data/Application directory.")
    p_prune.add_argument("--bundle", default=DEFAULT_BUNDLE, help="Chromium iOS bundle identifier.")
    p_prune.add_argument("--port", type=int, required=True, help="Localhost port whose stale tabs to prune.")

    args = parser.parse_args(argv)
    files = find_session_files(args.data, args.bundle)
    if args.command == "count":
        sessions = []
        for path in files:
            try:
                sessions.append(inspect_session(path, args.port))
            except (OSError, ValueError) as exc:
                print(f"sim: could not read {path}: {exc}", file=sys.stderr)
        total = sum(s["total"] for s in sessions)
        if args.as_json:
            print(json.dumps({"total": total, "sessions": sessions}))
        elif not sessions:
            print("tabs: 0")
        else:
            for s in sessions:
                port_part = f" (port {args.port}: {s['port_live']} live, {s['port_error']} error)" if args.port is not None else ""
                print(f"tabs: {s['total']}{port_part}, active[{s['active_index']}]: {s['active_url']}")
        return 0

    total_before = 0
    total_after = 0
    total_removed = 0
    for path in files:
        try:
            res = prune_session(path, args.port)
        except (OSError, ValueError) as exc:
            print(f"sim: could not prune {path}: {exc}", file=sys.stderr)
            continue
        total_before += res["before"]
        total_after += res["after"]
        total_removed += res["removed"]
    if total_removed:
        print(f"sim: pruned {total_removed} stale tab(s) ({total_before} -> {total_after})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
