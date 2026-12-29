"""The local server for a world's built page and for the engine's examples and browser fixtures.

    python3 scripts/serve.py [port]       serve the current folder (port 0: any free port, printed on the first line)

It serves the current folder's files, gzipped when the client accepts it, each checked afresh on every load. An address of
the page that is no file (`location/harbour`, with no dot in its last part) is sent back to the page as `?r=<address>`, its
own query after it, the same as the published site's 404 page (`scripts/site.mjs`): to the nearest folder above it that holds
an `index.html`, so a second build served from a subfolder (a worktree, a published base such as `/world/`) keeps its own page.

A site made to be published is served as its host serves it: a file with a Brotli copy beside it (`scripts/precompress.mjs`) is
sent as that copy, byte for byte, and kept by the browser for good, since its name tells its contents. A browser that asks for no
Brotli, as one does at an address of the network that is not https, gets the plain file.

Environment, all optional:
    SERVE_ROUTE_PARAM   the query parameter a page reads its address from (default `r`; empty: no fallback, a plain 404)
    SERVE_ENTRY=<query> send every request for the page itself to `/?<query>`, whatever address was asked for, and keep
                        nothing in the browser's cache: the iOS Simulator's browser (`tools/ios-sim.sh`) restores its last
                        tab without asking the server and cannot be handed an address without a tap
    SERVE_STAMP         under SERVE_ENTRY, the page's script addresses not named by their contents, comma-separated, that are
                        given a `?v=<start time>` so a restored tab cannot run another build's copy
                        (default `./app/main.js,./app/worker.js`)
    SERVE_INIT          a JavaScript file injected before the page's first script, for browser measurements that cannot
                        install an init script (the iOS Simulator)
    SERVE_REPORT        where a POST to /__roamwright-report writes its body, for returning those measurements
    SERVE_HOST          the address to listen on (default 127.0.0.1, this machine alone; 0.0.0.0 opens it to the local
                        network, so a phone on the same network can open it at the machine's address)
    SERVE_ALIAS         addresses served from another folder, comma-separated `/<prefix>/=<folder>` pairs relative to the
                        served folder (`/board/=.tools/board`): an address under the prefix is read from that folder. Of
                        several folders (`/world/=site/now|site/before`) the first that holds the file gives it, so that a page
                        opened before a new build came still gets its own parts
    SERVE_CERTIFICATE   a certificate file with its key beside it (`site.crt`, `site.key`): the same port answers https too. A phone
                        needs it: Safari's engine, which every browser on an iPhone uses, runs the script of a page that came by
                        plain http from the network many times slower
"""

import gzip
import os
import socket
import ssl
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote, urlsplit

ROUTE_PARAM = os.environ.get("SERVE_ROUTE_PARAM", "r")
ENTRY = os.environ.get("SERVE_ENTRY", "")
INIT = os.environ.get("SERVE_INIT", "")
REPORT = os.environ.get("SERVE_REPORT", "")
REPORT_ADDRESS = "/__roamwright-report"
HOST = os.environ.get("SERVE_HOST", "127.0.0.1")
CERTIFICATE = os.environ.get("SERVE_CERTIFICATE", "")


def parse_aliases(text):
    """`/<prefix>/=<folder>` pairs, the longest prefix first so a nested alias wins over the one holding it."""
    pairs = []
    for item in text.split(","):
        prefix, _, folder = item.strip().partition("=")
        if prefix and folder:
            pairs.append(("/" + prefix.strip("/") + "/", folder.strip().rstrip("/")))
    return sorted(pairs, key=lambda pair: -len(pair[0]))


ALIASES = parse_aliases(os.environ.get("SERVE_ALIAS", ""))
UNSTAMPED = tuple(
    f'"{name.strip()}"'.encode() for name in os.environ.get("SERVE_STAMP", "./app/main.js,./app/worker.js").split(",") if name.strip()
)
STAMP = str(int(time.time())).encode()
GZIP_EXTENSIONS = {
    ".cjs",
    ".css",
    ".htm",
    ".html",
    ".js",
    ".json",
    ".md",
    ".mjs",
    ".svg",
    ".txt",
    ".webmanifest",
    ".xml",
    ".yaml",
    ".yml",
}
GZIP_CACHE_LIMIT = 512
_gzip_cache = {}
_gzip_lock = threading.Lock()


def client_accepts(header_value, *encodings):
    """True when an Accept-Encoding header permits one of these encodings (excluding q=0)."""
    if not header_value:
        return False
    for item in header_value.split(","):
        parts = [part.strip() for part in item.split(";")]
        if parts[0].lower() not in encodings:
            continue
        for param in parts[1:]:
            if param.lower().startswith("q="):
                try:
                    if float(param[2:]) <= 0:
                        return False
                except ValueError:
                    pass
        return True
    return False


def is_compressible_file(file_path):
    name = os.path.basename(file_path)
    return os.path.splitext(name)[1].lower() in GZIP_EXTENSIONS or name == "LICENSE"


def stamped(page):
    for name in UNSTAMPED:
        page = page.replace(name, name[:-1] + b"?v=" + STAMP + b'"')
    return page


def page_bytes_for(file_path):
    content = Path(file_path).read_bytes()
    if os.path.basename(file_path) != "index.html":
        return content
    if ENTRY:
        content = stamped(content)
    if INIT:
        # A module's deferred execution lets this ordinary inline script install its wrappers before the world starts.
        observer = Path(INIT).read_bytes().replace(b"</script", b"<\\/script")
        content = content.replace(b"<script", b"<script>" + observer + b"</script><script", 1)
    return content


def gzip_bytes_for(file_path, stat_result):
    key = (file_path, stat_result.st_mtime_ns, stat_result.st_size)
    with _gzip_lock:
        cached = _gzip_cache.get(key)
    if cached is not None:
        return cached
    content = page_bytes_for(file_path)
    compressed = gzip.compress(content, compresslevel=6)
    with _gzip_lock:
        if len(_gzip_cache) >= GZIP_CACHE_LIMIT:
            _gzip_cache.clear()
        _gzip_cache[key] = compressed
    return compressed


class Handler(SimpleHTTPRequestHandler):
    lasting = False  # the file being sent is named by its contents
    protocol_version = "HTTP/1.1"  # connections are kept and reused: a page asks for about a hundred script parts at once

    def end_headers(self):
        # Every file is checked afresh on each load: a build replaces its scripts while the browser may still hold an old
        # entry script, which would ask for parts the new build no longer has and leave the page at its loading screen.
        kept = "public, max-age=31536000, immutable" if self.lasting else "no-cache"
        self.send_header("Cache-Control", "no-store" if ENTRY else kept)
        super().end_headers()

    def translate_path(self, path):
        # An aliased address is read from its own folder; the bare prefix with no slash is the folder too, so the
        # directory redirect sends it on to the prefix with one.
        bare = urlsplit(path).path
        for prefix, folder in ALIASES:
            if bare == prefix.rstrip("/") or bare.startswith(prefix):
                rest = bare[len(prefix) :] if bare.startswith(prefix) else ""
                places = [super(Handler, self).translate_path("/" + one.strip("/") + "/" + rest) for one in folder.split("|")]
                return next((place for place in places if os.path.exists(place)), places[0])
        return super().translate_path(path)

    def redirect(self, location):
        self.send_response(302)
        self.send_header("Location", location)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def page_home(self, path):
        """The nearest folder at or above an address that holds an index.html, as an address ending in '/'."""
        parts = path.strip("/").split("/")[:-1]
        while parts:
            home = "/" + "/".join(parts) + "/"
            if os.path.isfile(os.path.join(self.translate_path(home), "index.html")):
                return home
            parts.pop()
        return "/"

    def send_packed(self, target, send_body):
        """The Brotli copy that lies beside a file, as it is."""
        try:
            packed = Path(target + ".br").read_bytes()
        except OSError:
            self.send_error(404, "File not found")
            return
        self.send_response(200)
        self.send_header("Content-type", self.guess_type(target))
        self.send_header("Content-Encoding", "br")
        self.send_header("Vary", "Accept-Encoding")
        self.send_header("Content-Length", str(len(packed)))
        self.end_headers()
        if send_body:
            self.wfile.write(packed)

    def _serve_request(self, send_body):
        self.lasting = False
        asked = urlsplit(self.path)
        path = asked.path
        last = path.rstrip("/").rsplit("/", 1)[-1]
        if ENTRY and path in ("/", "/index.html") and asked.query != ENTRY:
            self.redirect("/?" + ENTRY)
            return
        fs_path = self.translate_path(path)
        if ROUTE_PARAM and last and "." not in last and not os.path.exists(fs_path):
            home = self.page_home(path)
            self.redirect(
                home + "?" + ROUTE_PARAM + "=" + quote(path[len(home) :].rstrip("/"), safe="/") + ("&" + asked.query if asked.query else "")
            )
            return

        target = fs_path
        if os.path.isdir(target):
            if not path.endswith("/"):
                super().do_GET() if send_body else super().do_HEAD()
                return
            for index_name in ("index.html", "index.htm"):
                candidate = os.path.join(target, index_name)
                if os.path.isfile(candidate):
                    target = candidate
                    break

        accepted = self.headers.get("Accept-Encoding", "")
        self.lasting = os.path.isfile(target) and os.path.isfile(target + ".br")
        if self.lasting and "Range" not in self.headers and client_accepts(accepted, "br"):
            self.send_packed(target, send_body)
            return
        custom_page = os.path.basename(target) == "index.html" and (ENTRY or INIT)
        compressed = os.path.isfile(target) and is_compressible_file(target) and client_accepts(accepted, "gzip", "x-gzip")
        if os.path.isfile(target) and "Range" not in self.headers and (compressed or custom_page):
            try:
                stat_result = os.stat(target)
                payload = gzip_bytes_for(target, stat_result) if compressed else page_bytes_for(target)
            except OSError:
                self.send_error(404, "File not found")
                return
            self.send_response(200)
            self.send_header("Content-type", self.guess_type(target))
            if compressed:
                self.send_header("Content-Encoding", "gzip")
                self.send_header("Vary", "Accept-Encoding")
            self.send_header("Content-Length", str(len(payload)))
            self.send_header("Last-Modified", self.date_time_string(stat_result.st_mtime))
            self.end_headers()
            if send_body:
                self.wfile.write(payload)
            return

        super().do_GET() if send_body else super().do_HEAD()

    def do_POST(self):
        if not REPORT or urlsplit(self.path).path != REPORT_ADDRESS:
            self.send_error(404, "File not found")
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if length <= 0 or length > 64 * 1024 * 1024:
            self.send_error(413, "A report must hold 1 byte to 64 MiB")
            return
        payload = self.rfile.read(length)
        target = Path(REPORT)
        target.parent.mkdir(parents=True, exist_ok=True)
        temporary = target.with_name(target.name + ".writing")
        temporary.write_bytes(payload)
        temporary.replace(target)
        self.send_response(204)
        self.send_header("Content-Length", "0")
        self.end_headers()
        print(f"Report written to {target} ({length} bytes)", flush=True)

    def do_GET(self):
        self._serve_request(send_body=True)

    def do_HEAD(self):
        self._serve_request(send_body=False)


class Server(ThreadingHTTPServer):
    # Connections waiting to be accepted: the default of 5 refused some of a page's parts when they were all asked for at
    # once on a busy machine, and a page whose script part never arrives stays at its loading screen with no error.
    request_queue_size = 256
    daemon_threads = True
    first_word_seconds = 60  # how long a connection may stand open without a word

    def __init__(self, *args, **kwargs):
        self.secure = None
        if CERTIFICATE:
            key = os.path.splitext(CERTIFICATE)[0] + ".key"
            for needed in (CERTIFICATE, key):
                if not os.path.isfile(needed):
                    sys.exit(f"serve.py: SERVE_CERTIFICATE needs {needed}, and there is no such file in {os.getcwd()}")
            self.secure = ssl.create_default_context(ssl.Purpose.CLIENT_AUTH)
            self.secure.load_cert_chain(CERTIFICATE, key)
        super().__init__(*args, **kwargs)

    def finish_request(self, request, client_address):
        """Answers one connection, on a thread of its own: https if its first byte begins a handshake, else http."""
        if not self.secure:
            return super().finish_request(request, client_address)
        request.settimeout(self.first_word_seconds)
        try:
            shakes = request.recv(1, socket.MSG_PEEK) == b"\x16"
            spoken = self.secure.wrap_socket(request, server_side=True) if shakes else request
        except (OSError, ssl.SSLError):  # said nothing, or does not know the certificate
            return None
        spoken.settimeout(None)
        try:
            return super().finish_request(spoken, client_address)
        finally:
            if shakes:
                spoken.close()


if __name__ == "__main__":
    port = int(sys.argv[-1]) if len(sys.argv) > 1 else 8080  # the last: `npm start -- 9050` adds its own after the script's
    with Server((HOST, port), Handler) as server:
        root = f"http://127.0.0.1:{server.server_port}/"
        print(f"Serving Roamwright on port {server.server_port}", flush=True)
        if HOST != "127.0.0.1":
            print(f"Listening on {HOST}: open it from another device at this machine's network address", flush=True)
        if os.path.isfile("examples/index.html"):
            print(f"All examples:   {root}", flush=True)
            print(f"A small world:  {root}examples/small-world.html", flush=True)
        else:
            print(f"Open {root}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
