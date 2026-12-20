"""Run dpr/tests.html in headless Edge (or Chrome) and print the result.

    python dpr/tools/run_tests.py            the full suite (before a bundle)
    python dpr/tools/run_tests.py --quick    skips the slow end-to-end tests (while changing code)
    python dpr/tools/run_tests.py --only=blocks_1_5,workers    those areas alone (the files of dpr/tests/); the full run is the one that counts
    python dpr/tools/run_tests.py --slowest  also lists the slowest tests

It serves dpr/ on a free local port (no caching, like tools/serve.py), opens tests.html?report in a
headless browser with a fresh profile, and waits for the page to post its result back. Exit code 0
when every test passes. A hidden browser pane slows the page down; headless doesn't.
(--dump-dom isn't used: its virtual time doesn't wait for the background workers' tests.)
"""
import functools, http.server, json, os, re, shutil, socketserver, subprocess, sys, tempfile, threading, time
import browsers

DPR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BROWSERS = [r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe", r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
            r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe", r"C:\Program Files\Google\Chrome\Application\chrome.exe"]
TIMEOUT = 3600   # seconds for the whole suite (8 Dec 2026: 900 was reached once the suite passed 940 checks; 10 Dec: 1200 too, with the level-up advisor's levels-ahead checks)
RESULT, DONE = {}, threading.Event()


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_POST(self):
        if self.path.split("?")[0].endswith("/__result"):
            body = self.rfile.read(int(self.headers.get("Content-Length", 0))).decode("utf8")
            RESULT["r"] = json.loads(body.strip().strip("@"))
            DONE.set()
        self.send_response(204)
        self.end_headers()

    def log_message(self, *args):
        pass


def main():
    try: sys.stdout.reconfigure(encoding="utf-8", errors="replace")   # test names use −, ×, …
    except Exception: pass
    quick, slowest = "--quick" in sys.argv, "--slowest" in sys.argv
    only = next((x.split("=", 1)[1] for x in sys.argv if x.startswith("--only=")), "")   # areas of tests/ to run alone, e.g. --only=blocks_1_5,workers
    import sync_scripts   # the pages must load the engines' files as sim/engine_files.js lists them
    stale = sync_scripts.sync(check=True)
    if stale:
        print("Out of step with sim/engine_files.js: " + ", ".join(stale) + ". Run python dpr/tools/sync_scripts.py first.")
        return 2
    exe = next((b for b in BROWSERS if os.path.exists(b)), None)
    if not exe:
        print("No Edge or Chrome found."); return 2
    server = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Handler, directory=DPR))
    server.daemon_threads = True
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_address[1]}/tests.html?report{'&quick' if quick else ''}{'&only=' + only if only else ''}"
    profile = tempfile.mkdtemp(prefix="dpr-tests-")
    t0 = time.time()
    browser = subprocess.Popen([exe, "--headless=new", "--disable-gpu", f"--user-data-dir={profile}", "--no-first-run", "--enable-logging=stderr", "--v=0",
                                "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", url],
                               stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)

    def progress():   # the page's console.log("@progress …") lines, as it goes
        for line in browser.stderr:
            m = re.search(r'"@progress (.*?)", source', line.decode("utf8", "replace"))
            if m: print("  …", m.group(1), flush=True)
    threading.Thread(target=progress, daemon=True).start()
    try:
        finished = DONE.wait(TIMEOUT)
    finally:
        browsers.close(browser, profile)   # every process of it, not just the one started (tools/browsers.py)
        server.shutdown()
        time.sleep(0.5)
        shutil.rmtree(profile, ignore_errors=True)
    if not finished:
        print(f"No result from the page after {TIMEOUT} s (a script error, or it didn't finish)."); return 2
    r = RESULT["r"]
    extra = f", quick: {r['skipped']} slow sections skipped" if r["quick"] else ""
    print(f"{r['pass']} passed, {r['fail']} failed{extra} ({r['seconds']} s in the page, {time.time() - t0:.0f} s in all)")
    for f in r["failed"]:
        print("  FAIL", f)
    for f in r.get("known", []):   # open issues (OPEN_QUESTIONS.md): shown, not counted as failures (tests/harness.js known())
        print("  KNOWN", f)
    if slowest:
        for t in r["slowest"]:
            print(f"  {t['ms'] / 1000:6.2f} s  {t['name'][:110]}")
    return 0 if r["fail"] == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
