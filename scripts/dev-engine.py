"""Install a development snapshot of Roamwright into a world's checkout without changing its lockfile.

    ROAMWRIGHT=<selection> python3 <engine>/scripts/dev-engine.py      run from the world's root (`make dev-engine` does)

The selection is `local` (the world's embedded `./roamwright/` worktree, else a `roamwright` checkout beside the world's main
checkout), `github` or `github:<ref>` (a shallow fetch of the engine's repository), or a path to an engine checkout. The
snapshot is packed and installed over `node_modules/roamwright`; a fingerprint of the source's commit and uncommitted changes
skips the install when nothing changed since the last one.
"""

import hashlib
import json
import os
import subprocess
import tempfile
from pathlib import Path

ROOT = Path.cwd()  # the world's root: this file runs from the installed engine, not from the world
UPSTREAM = "https://github.com/enestaylan/roamwright.git"


def run(*args, cwd=ROOT):
    return subprocess.check_output(args, cwd=cwd, text=True).strip()


def source_for(selection, scratch):
    if selection == "local":
        embedded = ROOT / "roamwright"
        if (embedded / "package.json").is_file():
            return embedded
        common = Path(run("git", "rev-parse", "--path-format=absolute", "--git-common-dir"))
        return common.parent.parent / "roamwright"
    if selection == "github" or selection.startswith("github:"):
        ref = selection.partition(":")[2] or "main"
        checkout = scratch / "source"
        run("git", "init", "-q", checkout)
        run("git", "fetch", "-q", "--depth=1", "--", UPSTREAM, ref, cwd=checkout)
        run("git", "checkout", "-q", "--detach", "FETCH_HEAD", cwd=checkout)
        return checkout
    return Path(selection).expanduser().resolve()


def source_fingerprint(source):
    if not (source / ".git").exists():
        return None
    digest = hashlib.sha256()
    digest.update(str(source.resolve()).encode("utf-8"))
    digest.update(b"\0")
    digest.update(run("git", "rev-parse", "HEAD", cwd=source).encode("utf-8"))
    digest.update(b"\0")
    status = run("git", "status", "--porcelain", cwd=source)
    digest.update(status.encode("utf-8"))
    if status:
        digest.update(b"\0")
        digest.update(subprocess.check_output(("git", "diff", "HEAD"), cwd=source))
        untracked = run("git", "ls-files", "--others", "--exclude-standard", cwd=source)
        for rel in untracked.splitlines():
            target = source / rel
            if target.is_file():
                digest.update(b"\0" + rel.encode("utf-8") + b"\0")
                digest.update(target.read_bytes())
    return digest.hexdigest()


def main():
    selection = os.environ["ROAMWRIGHT"]
    with tempfile.TemporaryDirectory(prefix="roamwright-dev-") as directory:
        scratch = Path(directory)
        source = source_for(selection, scratch)
        if not (source / "package.json").is_file() or json.loads((source / "package.json").read_text())["name"] != "roamwright":
            raise SystemExit(f"No Roamwright package at {source}")
        stamp = ROOT / "node_modules/.roamwright-dev"
        installed_pkg = ROOT / "node_modules/roamwright/package.json"
        fingerprint = source_fingerprint(source)
        if fingerprint and installed_pkg.is_file() and stamp.is_file() and stamp.read_text().strip() == fingerprint:
            return
        (packed,) = json.loads(run("npm", "pack", "--ignore-scripts", "--json", "--pack-destination", scratch, cwd=source))
        # Invalidate the locked-release stamp before overlaying node_modules/roamwright so a plain `make build`
        # in checkouts without `./roamwright/` restores package-lock.json cleanly.
        (ROOT / "node_modules/.roamwright-installed").unlink(missing_ok=True)
        stamp.unlink(missing_ok=True)
        subprocess.run(
            [
                "npm",
                "install",
                "--include=dev",
                "--no-save",
                "--package-lock=false",
                "--ignore-scripts",
                "--no-audit",
                "--no-fund",
                scratch / packed["filename"],
            ],
            cwd=ROOT,
            check=True,
        )
        if fingerprint:
            stamp.write_text(fingerprint + "\n")
        revision = run("git", "rev-parse", "--short", "HEAD", cwd=source) if (source / ".git").exists() else ""
        print(f"Using {packed['id']} from {selection} {revision} ({packed['integrity']})")


if __name__ == "__main__":
    main()
