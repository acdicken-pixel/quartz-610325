"""Serve the dpr/ folder locally, plus a save endpoint for generated copies.

Usage (from the project root):
    python dpr/tools/serve.py [port]

GET  serves files from dpr/ (like `python -m http.server`), without browser caching.
POST /save?name=<file>.html  writes the request body to dpr/dist/<file>.html.
     Only plain .html file names are accepted, and only from this machine.
"""
import os
import re
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DIST = os.path.join(ROOT, "dist")


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")  # always serve the latest engine and builds
        super().end_headers()

    def do_POST(self):
        url = urlparse(self.path)
        name = (parse_qs(url.query).get("name") or [""])[0]
        if url.path != "/save" or not re.fullmatch(r"[\w.-]+\.html", name):
            self.send_error(400, "POST /save?name=<file>.html")
            return
        length = int(self.headers.get("Content-Length", 0))
        os.makedirs(DIST, exist_ok=True)
        path = os.path.join(DIST, name)
        with open(path, "wb") as f:
            f.write(self.rfile.read(length))
        self.send_response(200)
        self.end_headers()
        self.wfile.write(f"saved {path}".encode())


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
