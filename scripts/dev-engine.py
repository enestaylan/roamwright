"""Install a development snapshot of Roamwright into a world's checkout without changing its lockfile.

    ROAMWRIGHT=<selection> python3 <engine>/scripts/dev-engine.py      run from the world's root (`make dev-engine` does)

The selection is `local` (the world's embedded `./roamwright/` worktree, else a `roamwright` checkout beside the world's main
checkout), `github` or `github:<ref>` (a shallow fetch of the engine's repository), or a path to an engine checkout. The files
a package of it holds go to `node_modules/roamwright`, only those that differ; npm installs the package when it asks for other
modules than the one there. A fingerprint of the source's commit and uncommitted changes skips all of it when nothing changed.
"""

import hashlib
import json
import os
import shutil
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


def asks_for(package):
    if not package.is_file():
        return None
    said = json.loads(package.read_text())
    return [said.get(kind) for kind in ("dependencies", "optionalDependencies", "peerDependencies")]


def lay_over(source, files, installed):
    """Makes `installed` hold these files of the source and no others; returns how many it wrote."""
    for held in [path for path in installed.rglob("*") if "node_modules" not in path.relative_to(installed).parts]:
        if (held.is_file() or held.is_symlink()) and held.relative_to(installed).as_posix() not in files:
            held.unlink()
    wrote = 0
    for name in files:
        ours, held = source / name, installed / name
        if held.is_file() and not held.is_symlink() and held.read_bytes() == ours.read_bytes():
            continue
        held.parent.mkdir(parents=True, exist_ok=True)
        # moved into place: a page or a test that reads the module now has the old one or the new one whole
        beside = held.with_name(held.name + ".new")
        shutil.copy(ours, beside)
        beside.replace(held)
        wrote += 1
    return wrote


def unlink_package(package):
    """A folder of its own for an engine that is only linked in: laid over, its checkout would lose every file the package lacks."""
    if not package.is_symlink():
        return
    said = (package / "package.json").read_text() if (package / "package.json").is_file() else None
    package.unlink()
    if said:
        package.mkdir()
        (package / "package.json").write_text(said)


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
        # An install writes through a link into the checkout it leads to: this one gets the locked modules in a folder of its own first
        modules = ROOT / "node_modules"
        if modules.is_symlink():
            modules.unlink()
            subprocess.run(["npm", "ci", "--include=dev", "--ignore-scripts", "--no-audit", "--no-fund"], cwd=ROOT, check=True)
        unlink_package(modules / "roamwright")
        # Invalidate the locked-release stamp before overlaying node_modules/roamwright so a plain `make build`
        # in checkouts without `./roamwright/` restores package-lock.json cleanly.
        (ROOT / "node_modules/.roamwright-installed").unlink(missing_ok=True)
        stamp.unlink(missing_ok=True)
        pack = ("npm", "pack", "--ignore-scripts", "--json")
        if asks_for(source / "package.json") == asks_for(installed_pkg):
            files = set(json.loads(run("node", Path(__file__).with_name("packed-files.mjs"), source, cwd=source)))
            wrote = f"{lay_over(source, files, installed_pkg.parent)} of its {len(files)} files are new"
        else:
            (packed,) = json.loads(run(*pack, "--pack-destination", scratch, cwd=source))
            install = "npm install --include=dev --no-save --package-lock=false --ignore-scripts --no-audit --no-fund".split()
            subprocess.run([*install, scratch / packed["filename"]], cwd=ROOT, check=True)
            wrote = "installed"
        version = json.loads((source / "package.json").read_text())["version"]
        if fingerprint:
            stamp.write_text(fingerprint + "\n")
        revision = run("git", "rev-parse", "--short", "HEAD", cwd=source) if (source / ".git").exists() else ""
        print(f"Using roamwright@{version} from {selection} {revision}: {wrote}")


if __name__ == "__main__":
    main()
