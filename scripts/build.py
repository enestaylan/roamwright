#!/usr/bin/env python3
"""Build a world's page from the components under src/: index.html, and beside it app/ with its script and style sheet.

    python3 scripts/build.py          the page to send to visitors: script and styles minified, markup tightened
    python3 scripts/build.py --shader-sources   read JSON {path: js} on stdin, compact /* glsl */ templates to stdout

src/manifest.yaml names the module that writes the page (`page`): its default export is the page and its style as text,
`{ html, css }`, as roamwright/runtime/visitor/world-document.js gives them. It may also list the bundle's entry points
(`entries`, defaulting to `src/main.js`), land modules (`lands`), value-evaluated modules (`values`), and split-piece
modules (`split`).

The script is real ES modules: the first entry imports every module, each module imports what it uses and exports what
others use, and scripts/bundle.mjs bundles them into app/main.js. Lazy dynamic imports (`await import('./x.js')`) become
hashed parts (app/part-<hash>.js), preloaded together by `preload_parts`. Additional entries become worker bundles beside
app/main.js, sharing common code in hashed parts. Three.js stays external under ../vendor/three/. Marked GLSL templates
are compacted before Rollup and Terser finalize each chunk.

Environment, all optional:
    BUILD_TIME             Unix timestamp for @build:updated-iso / @build:updated (default: current time)
    BUILD_TZ_OFFSET        Timezone offset in hours for @build:updated (default: 0)
    BUILD_TZ_LABEL         Timezone label suffix for @build:updated (default: UTC when offset is 0, else GMT+N)
    BUILD_PRELOAD_FN       Global function name emitted ahead of lazy part imports (default: preloadParts)
    BUILD_BUNDLE_SCRIPT    Consumer bundler entry script relative to cwd (default: scripts/bundle.mjs)
    BUILD_BROWSER_SCRIPTS  Consumer inline-script minifier relative to cwd (default: scripts/browser-scripts.mjs)
    BUNDLE_TIMES           1 prints each bundle stage's seconds and cache hits to stderr
    BUNDLE_CACHE           0 disables deterministic bundle-stage caching (default: shared Git build-cache/)
    BUNDLE_CACHE_DIR       Optional cache directory override, relative to the consumer root
"""

import gzip
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

if sys.version_info < (3, 10):  # noqa: UP036 (a clone may meet any)
    sys.exit(f"build.py: needs Python 3.10 or newer, found {'.'.join(map(str, sys.version_info[:3]))}")

ROOT = Path.cwd()
STAGE = ".app-next"  # where a build is written before it takes the place of app/
SRC = ROOT / "src"
ESBUILD = ROOT / "node_modules/.bin/esbuild"
GLSL_MARKER = "/* glsl */"
GLSL_COMMENTS = re.compile(r"//[^\n]*|/\*.*?\*/", re.S)
GLSL_DIRECTIVES = re.compile(r"(^[ \t]*#(?:[^\n]*\\\n)*[^\n]*(?:\n|$))", re.M)
PART_IMPORT = re.compile(r'(\bimport\("\./(part-[0-9A-Za-z]+\.js)"\))')  # an import() of a hashed bundle
PRELOAD = os.environ.get("BUILD_PRELOAD_FN", "preloadParts")
# How long one bundling or parsing step may take: a busy machine (several builds at once) needs far more than an idle one.
STEP_TIMEOUT = int(os.environ.get("BUILD_STEP_TIMEOUT", "600"))
SPLIT_PREFIX = re.compile(r"^split:")  # how scripts/bundle.mjs names a piece of a module split into parts
GLSL_JOINED_OPERATORS = {
    "++",
    "--",
    "<<",
    ">>",
    "&&",
    "||",
    "^^",
    "==",
    "!=",
    "<=",
    ">=",
    "+=",
    "-=",
    "*=",
    "/=",
    "%=",
    "&=",
    "|=",
    "^=",
    "//",
    "/*",
    "*/",
}


def load_manifest(path):
    """Read a YAML mapping of section names to ordered file lists (src/manifest.yaml)."""
    data, current = {}, None
    for raw in Path(path).read_text(encoding="utf-8").splitlines():
        line = raw.split("#", 1)[0].strip()
        if not line:
            continue
        if line.endswith(":") and not line.startswith("- "):
            current = line[:-1].strip()
            data[current] = []
        elif line.startswith("- ") and current is not None:
            data[current].append(line[2:].strip().strip("'\""))
        else:
            raise ValueError(f"{path}: unsupported YAML line: {raw!r}")
    return data


def write_page(module, root=None):
    """The page and its style as the world's own module writes them: (html, css)."""
    script = "import(process.argv[1]).then(page => process.stdout.write(JSON.stringify(page.default)))"
    cwd = ROOT if root is None else Path(root)
    done = subprocess.run(
        ["node", "--input-type=module", "-e", script, (cwd / module).resolve().as_uri()],
        cwd=cwd,
        capture_output=True,
        text=True,
        timeout=STEP_TIMEOUT,
    )
    if done.returncode:
        sys.exit(f"build failed: {module} could not write the page\n{done.stderr}")
    page = json.loads(done.stdout or "null")
    if not page or not page.get("html") or not page.get("css"):
        sys.exit(f"build failed: the default export of {module} is no page: it needs html and css")
    return page["html"], page["css"]


def esbuild(args, text=None, root=None):
    """Run esbuild and return what it prints; None if it fails or cannot be run."""
    cwd = ROOT if root is None else Path(root)
    cmd = [cwd / "node_modules/.bin/esbuild", "--target=es2022", "--log-level=warning"] + args
    try:
        r = subprocess.run(cmd, input=text, capture_output=True, text=True, timeout=STEP_TIMEOUT, cwd=cwd)
    except (OSError, subprocess.TimeoutExpired) as e:
        print(f"  esbuild could not be run ({e})", file=sys.stderr)
        return None
    if r.returncode != 0:
        print(r.stderr, file=sys.stderr)
        return None
    warn = "\n".join(line for line in r.stderr.splitlines() if line.strip() and not line.startswith("npm notice"))
    if warn:
        print(warn, file=sys.stderr)
    return r.stdout


def bundle_modules(options, bundle_script=None, root=None):
    """Bundle the modules with esbuild through the consumer's scripts/bundle.mjs;
    False if it fails or cannot be run. The first entry point is the page's, the others the workers'."""
    cwd = ROOT if root is None else Path(root)
    script = bundle_script or os.environ.get("BUILD_BUNDLE_SCRIPT", "scripts/bundle.mjs")
    args = ["node", "--no-warnings", script]
    try:
        r = subprocess.run(args, input=json.dumps(options), capture_output=True, text=True, timeout=STEP_TIMEOUT, cwd=cwd)
    except (OSError, subprocess.TimeoutExpired) as e:
        print(f"  esbuild could not be run ({e})", file=sys.stderr)
        return False
    warn = "\n".join(line for line in r.stderr.splitlines() if line.strip() and not line.startswith("npm notice"))
    if warn:
        print(warn, file=sys.stderr)
    return r.returncode == 0


def compact_glsl(section, holes):
    """Collapse code whitespace without joining tokens or changing splice boundaries."""

    def gap(match):
        start, end = match.span()
        left, right = section[start - 1 : start], section[end : end + 1]
        if start == 0 or end == len(section) or left in holes or right in holes:
            return "\n" if "\n" in match[0] else " "
        if (left.isalnum() or left in "_.") and (right.isalnum() or right in "_."):
            return " "
        if left + right in GLSL_JOINED_OPERATORS:
            return " "
        return ""

    return re.sub(r"\s+", gap, section)


def minify_glsl(parts):
    # Join the static spans with opaque placeholders so a directive can span an interpolation.
    holes = [chr(0xE000 + i) for i in range(len(parts) - 1)]
    source = parts[0].removeprefix(GLSL_MARKER)
    for hole, part in zip(holes, parts[1:], strict=True):
        assert all(hole not in span for span in parts)
        source += hole + part
    # An interpolation inside a comment must still evaluate and stay commented out.
    if any(hole in match[0] for match in GLSL_COMMENTS.finditer(source) for hole in holes):
        yield parts[0].removeprefix(GLSL_MARKER)
        yield from parts[1:]
        return
    source = GLSL_COMMENTS.sub(lambda m: "\n" * m[0].count("\n") or " ", source)
    sections = GLSL_DIRECTIVES.split(source)
    result = "".join(
        # A shader chunk can end halfway through a directive completed by Three.js.
        # Preserve the right splice boundary instead of adding an end-of-line.
        (section.lstrip() if not section.endswith("\n") else section.strip() + "\n")
        if i % 2
        else compact_glsl(section.lstrip() if i else section, holes)
        for i, section in enumerate(sections)
    )
    for hole in holes:
        if hole not in result:
            raise ValueError("GLSL interpolation inside a comment")
    for hole in holes:
        first, result = result.split(hole, 1)
        yield first
    yield result


def _acorn_bin(root):
    for candidate in (
        root / "node_modules/.bin/acorn",
        Path(__file__).resolve().parent.parent / "node_modules/.bin/acorn",
    ):
        if candidate.is_file():
            return candidate
    return root / "node_modules/.bin/acorn"


def minify_shader_literals(js, root=None):
    """Rewrite only template text marked /* glsl */, using JavaScript parser offsets."""
    if GLSL_MARKER not in js:
        return js  # most scripts hold no shader, and each parser runs in its own process: only these are parsed
    cwd = ROOT if root is None else Path(root)
    # Acorn gets a file, not stdin: its CLI decodes stdin chunk by chunk, so a UTF-8 character split across two pipe
    # chunks became two characters and shifted every later offset by one (a build broke on some runs and not others).
    with tempfile.NamedTemporaryFile("w", suffix=".js", encoding="utf-8", delete=False) as f:
        f.write(js)
    try:
        parsed = subprocess.run(
            [_acorn_bin(cwd), "--ecma2022", "--module", "--compact", f.name],
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=STEP_TIMEOUT,
            cwd=cwd,
            check=True,
        )
    finally:
        os.unlink(f.name)
    edits = []

    def visit(node):
        if isinstance(node, list):
            for child in node:
                visit(child)
        if not isinstance(node, dict):
            return
        if node.get("type") == "TemplateLiteral":
            spans = node["quasis"]
            parts = [span["value"]["cooked"] for span in spans]
            if parts[0] and parts[0].startswith(GLSL_MARKER):
                for span, part in zip(spans, minify_glsl(parts), strict=True):
                    escaped = part.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${")
                    edits.append((span["start"], span["end"], escaped))
                return
        if node.get("type") == "Literal" and isinstance(node["value"], str) and node["value"].startswith(GLSL_MARKER):
            # esbuild may emit a static template literal as a quoted string.
            (part,) = minify_glsl([node["value"]])
            edits.append((node["start"], node["end"], json.dumps(part)))
            return
        for child in node.values():
            visit(child)

    visit(json.loads(parsed.stdout))
    # Acorn reports UTF-16 offsets, including when earlier strings contain non-BMP characters.
    code = js.encode("utf-16-le")
    chunks = []
    end = len(code)
    for start, stop, value in sorted(edits, reverse=True):
        chunks.extend((code[stop * 2 : end], value.encode("utf-16-le")))
        end = start * 2
    chunks.append(code[:end])
    result = b"".join(reversed(chunks)).decode("utf-16-le")
    if GLSL_MARKER in result:
        raise ValueError("A marked GLSL literal could not be minified")
    return result


def imported(outputs, name, kinds=("import-statement",)):
    """The output files `name` imports, at once and through what those import, by the given kinds of import: itself first."""
    seen, todo = [], [name]
    while todo:
        n = todo.pop()
        if n in seen:
            continue
        seen.append(n)
        todo += [i["path"] for i in outputs[n]["imports"] if i["kind"] in kinds and not i.get("external")]
    return seen


def write_parts(outputs, app):
    """app/parts.json: for the page's script and for each module fetched when it is needed (`import()`), the files it is and
    those it imports at once, so scripts/site.mjs can preload on each page what that page fetches before the world opens."""
    parts = {
        SPLIT_PREFIX.sub("", o["entryPoint"]).removeprefix("src/"): [Path(n).name for n in imported(outputs, name)]
        for name, o in outputs.items()
        if o.get("entryPoint") and name.endswith(".js")
    }
    (app / "parts.json").write_text(json.dumps(parts, indent=1))


def preload_parts(outputs, worker_entries=(), main_entry="main.js", root=None):
    """Writes before each import() of a part in the page's scripts the files that part imports at once and that are not
    loaded already where it is asked for (the page's own, the asking script's), for part-preload to ask for all
    together: the browser would otherwise find them one level at a time, a round trip each. The workers' scripts are left
    alone (a worker has no document to preload in)."""
    cwd = ROOT if root is None else Path(root)
    workers = {n for entry in worker_entries for n in imported(outputs, f"{STAGE}/{entry}", ("import-statement", "dynamic-import"))}
    loaded = set(imported(outputs, f"{STAGE}/{main_entry}"))
    for name in outputs:
        if not name.endswith(".js") or name in workers:
            continue
        here = loaded.union(imported(outputs, name))

        def preloaded(m, loaded_here=here):
            files = [Path(n).name for n in imported(outputs, f"{STAGE}/{m[2]}")[1:] if n not in loaded_here]
            return f"(globalThis.{PRELOAD}?.({json.dumps(files, separators=(',', ':'))}),{m[1]})" if files else m[1]

        script = cwd / name
        text = script.read_text()
        rewritten = PART_IMPORT.sub(preloaded, text)
        if rewritten != text:
            script.write_text(rewritten)


def updated():
    """When this build was made, for the title screen. Reads BUILD_TIME (Unix seconds), BUILD_TZ_OFFSET (hours, default 0),
    and BUILD_TZ_LABEL (default UTC when offset is 0, else GMT+N / GMT-N)."""
    try:
        stamp = int(os.environ.get("BUILD_TIME") or datetime.now().timestamp())
    except ValueError:
        stamp = int(datetime.now().timestamp())
    try:
        offset_hours = float(os.environ.get("BUILD_TZ_OFFSET") or 0)
    except ValueError:
        offset_hours = 0.0
    label = os.environ.get("BUILD_TZ_LABEL")
    if not label:
        label = "UTC" if offset_hours == 0 else f"GMT{offset_hours:+g}"
    t = datetime.fromtimestamp(stamp, timezone(timedelta(hours=offset_hours)))
    return t.isoformat(timespec="minutes"), f"{t.day} {t:%B %Y}, {t:%H:%M} {label}"


def tighten(html):
    """Markup without comments or indentation. Text inside tags is left alone."""
    html = re.sub(r"<!--(?!\[).*?-->", "", html, flags=re.S)
    return "\n".join(ln.strip() for ln in html.splitlines() if ln.strip()) + "\n"


def swap_in(stage, app, root=None):
    """Puts the new build in the place of the old in two renames, so a page loaded during a build never meets a folder half
    emptied or half written (a page that did stopped at its loading screen)."""
    cwd = ROOT if root is None else Path(root)
    old = cwd / ".app-old"
    shutil.rmtree(old, ignore_errors=True)
    if app.exists():
        app.rename(old)
    stage.rename(app)
    shutil.rmtree(old, ignore_errors=True)


def main():
    if sys.argv[1:]:
        sys.exit("usage: build.py")
    out, app = ROOT / "index.html", ROOT / "app"
    manifest = load_manifest(SRC / "manifest.yaml")
    entries = manifest.get("entries") or ["src/main.js"]
    main_entry = Path(entries[0]).name
    worker_entries = tuple(Path(entry).name for entry in entries[1:])
    if len(manifest.get("page", [])) != 1:
        sys.exit("build failed: src/manifest.yaml names no page: give the module that writes it under `page:`")
    page, css = write_page(manifest["page"][0])
    stage = ROOT / STAGE  # the build is written here, and swapped in for app/ when it is whole
    shutil.rmtree(stage, ignore_errors=True)
    meta = Path(tempfile.gettempdir()) / f"roamwright-meta-{os.getpid()}.json"
    bundle = {
        "entryPoints": entries,
        "bundle": True,
        "splitting": True,
        "format": "esm",
        "target": "es2022",
        "logLevel": "warning",
        "outdir": STAGE,
        "entryNames": "[name]",
        "chunkNames": "part-[hash]",
        "minify": True,
        "metafile": str(meta),
        "lands": manifest.get("lands", []),
        "values": manifest.get("values", []),
        "split": manifest.get("split", []),
    }
    if not bundle_modules(bundle):
        sys.exit("build failed: the modules could not be bundled (see the messages above)")
    outputs = json.loads(meta.read_text())["outputs"]
    meta.unlink()
    write_parts(outputs, stage)
    preload_parts(outputs, worker_entries=worker_entries, main_entry=main_entry)
    for name, output in outputs.items():
        for dependency in output["imports"]:
            if dependency.get("external") and not dependency["path"].startswith("../vendor/"):
                sys.exit(f"build failed: {name} imports an unbundled dependency: {dependency['path']}")
    iso, when = updated()
    page = page.replace("@build:updated-iso", iso).replace("@build:updated", when)
    css = esbuild(["--loader=css", "--minify"], css)
    if css is None:
        sys.exit("build failed: could not minify the style sheet")
    browser_scripts = os.environ.get("BUILD_BROWSER_SCRIPTS", "scripts/browser-scripts.mjs")
    page = subprocess.run(["node", browser_scripts], input=page, capture_output=True, text=True, cwd=ROOT, check=True).stdout
    page = tighten(page)
    (stage / "app.css").write_text(css)
    swap_in(stage, app)
    out.write_text(page)
    first = [app / f for f in json.loads((app / "parts.json").read_text())[main_entry]]  # what the page loads at start
    engine = json.loads((app / "roamwright.json").read_text())
    vendor = ROOT / "vendor"
    scripts = [*first, vendor / "three" / engine["threeFile"], *(vendor / path for path in engine["preload"])]
    raw = sum(f.stat().st_size for f in scripts)
    packed = sum(len(gzip.compress(f.read_bytes(), 9)) for f in scripts)
    later = len(list(app.glob("*.js"))) - len(first)
    print(
        f"index.html and app/  minified  shared startup {len(scripts)} JS files ({len(first)} game), "
        f"{raw / 1024:.0f} KiB ({packed / 1024:.0f} KiB gzipped), and {later} game parts fetched when needed"
        f"  from {len(list(SRC.rglob('*.js')))} modules, the page {len(page) / 1024:.0f} KiB and its style {len(css) / 1024:.0f} KiB"
    )


if __name__ == "__main__":
    if sys.argv[1:] == ["--shader-sources"]:
        sources = json.load(sys.stdin)
        with ThreadPoolExecutor() as pool:
            json.dump(dict(zip(sources, pool.map(minify_shader_literals, sources.values()), strict=True)), sys.stdout)
    else:
        main()
