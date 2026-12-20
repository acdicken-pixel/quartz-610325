"""Run a piece of JavaScript against the simulator in headless Edge (or Chrome) and print what it returns.

    python dpr/tools/probe.py my_probe.js
    python dpr/tools/probe.py my_probe.js --page=party.html    on the real page, to drive its controls

For investigations ("why did this number move?") without the app's browser pane. The file is the body of
an async function on a page that has loaded every script party.html loads (so DPR, DPR_BUILDS, SIM and the
rest are there, with empty storage: no saved characters, the default day). What it returns is printed as
JSON; log(...) prints a line as it goes. cfg(extra) gives the party page's default settings for a fight.
"""
import functools, http.server, json, os, re, shutil, socketserver, subprocess, sys, tempfile, threading, time
import browsers

DPR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BROWSERS = [r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe", r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
            r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe", r"C:\Program Files\Google\Chrome\Application\chrome.exe",
            "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"]   # Linux (14 Dec 2026): the matrix on GitHub's machines
TIMEOUT = int(os.environ.get("PROBE_TIMEOUT", 1800))   # seconds; set PROBE_TIMEOUT for a long run (the calibration sweep)
# PROBE_STALL (seconds, off by default): give up early when the page's work stops moving: no worker task settled (SIM_POOL's progress,
# beaten to /__beat every 30 s) for that long, or the page never started. 12 Dec 2026: a matrix cell's headless page sat idle for 80
# minutes (16 s of CPU) on a cell that takes 4; the consensus runner sets it and tries such a cell once more.
STALL = int(os.environ.get("PROBE_STALL", 0))
RESULT, DONE, BEAT = {}, threading.Event(), {"body": None, "at": time.time()}
PAGE = {}

LOG_HELPER = r"""const log = (...a) => fetch("/__log", { method: "POST", body: a.map(x => (typeof x === "string" ? x : JSON.stringify(x))).join(" ") });"""
HELPERS = "\n" + LOG_HELPER + r"""
// The party page's default settings for one fight (party.html cfgFor), real party, level 8.
const cfg = extra => Object.assign({ party: SIM.SEATS.slice(0, 5).map(s => s.options[0]), level: 8, difficulty: "moderate", template: "mixed", theme: "generic",
  mode: "sustained", rounds: DPR_DAY.current().rounds, kill: "sequential", targeting: "roles", focus: "efficient", typeMix: "measured", support: {}, spells: {},
  interactions: true, autoSpells: true, fullHp: true, spendBudget: true, dayShape: "weighted", choiceWeights: { removed: 1, taken: 1 } }, extra);
"""


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        if self.path.split("?")[0] == "/__probe.html":
            body = PAGE["html"].encode("utf8")
            self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8"); self.send_header("Content-Length", str(len(body)))
            self.end_headers(); self.wfile.write(body)
        else:
            super().do_GET()

    def do_POST(self):
        body = self.rfile.read(int(self.headers.get("Content-Length", 0))).decode("utf8")
        if self.path.startswith("/__beat"):
            count, _, BEAT["hand"] = body.partition("\n")
            BEAT["last"] = time.time()
            if os.environ.get("PROBE_BEATLOG"):
                with open(os.environ["PROBE_BEATLOG"], "a", encoding="utf8") as f:
                    f.write(f"{time.strftime('%H:%M:%S')} {count} {BEAT['hand'][:200]}\n")
            if count != BEAT["body"]:
                BEAT["body"], BEAT["at"] = count, time.time()
        elif self.path.startswith("/__dump"):
            if os.environ.get("PROBE_DUMP"):
                with open(os.environ["PROBE_DUMP"], "w", encoding="utf8") as f:
                    f.write(body)
        elif self.path.startswith("/__log"):
            BEAT["at"] = time.time()
            print("  …", body, flush=True)
        else:
            RESULT["r"] = body; DONE.set()
        self.send_response(204)
        self.end_headers()

    def log_message(self, *args):
        pass


def main():
    try: sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception: pass
    if len(sys.argv) < 2:
        print(__doc__); return 2
    args = [a for a in sys.argv[1:] if not a.startswith("--page")]
    on = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--page=")), None)
    code = open(args[0], encoding="utf8").read()
    # The beat's first line is the count; the rest, what the workers have in hand (13 Dec 2026), printed if the page stalls.
    # PROBE_DUMP (a file): the settings of a task a worker has had for 5 minutes, written once, to play it again on its own.
    beat = "<script>\n(() => { let n = 0, dumped = false; const hook = () => { if (window.SIM_POOL) SIM_POOL.progress(() => { n++; }); else setTimeout(hook, 1000); }; hook();\n" \
        "  setInterval(() => { const h = window.SIM_POOL && SIM_POOL.inHand ? SIM_POOL.inHand() : [];\n" \
        "    const m = performance.memory; fetch('/__beat', { method: 'POST', body: String(n) + '\\n' + JSON.stringify({ heapMB: m ? Math.round(m.usedJSHeapSize / 1048576) : null, hand: h.slice(0, 12) }) });\n" \
        "    if (!dumped && h.length && h[0].ms > 300000) { dumped = true; fetch('/__dump', { method: 'POST', body: JSON.stringify({ kind: h[0].kind, cfg: SIM_POOL.taskCfg(h[0].id) }) }); } }, 30000); })();\n</script>"
    run = beat + "<script>\n(async () => {" + (LOG_HELPER if on else HELPERS) + "\nlet out;\ntry { out = { ok: await (async () => {\n" + code + \
        "\n})() }; } catch (e) { out = { error: String((e && e.stack) || e) }; }\n" \
        "fetch('/__result', { method: 'POST', body: JSON.stringify(out === undefined ? null : out) });\n})();\n</script>"
    if on:   # the real page, with the probe added at its end: its own top-level names are in reach (state, cfgFor, ...); only log() is added
        html = open(os.path.join(DPR, on), encoding="utf8").read()
        end = html.rindex("</body>")
        PAGE["html"] = html[:end] + run + html[end:]
    else:
        scripts = re.findall(r'<script src="([^"]+)"></script>', open(os.path.join(DPR, "party.html"), encoding="utf8").read())
        PAGE["html"] = "<!doctype html><meta charset='utf-8'><body>" + "".join(f'<script src="{s}"></script>' for s in scripts) + run
    # PROBE_BROWSER ("edge" or "chrome"): which to use, else the first found; PROBE_JSFLAGS: flags for its JavaScript engine (13 Dec 2026:
    # Edge's page crashed now and then in long matrix cells, an access violation in its compiled code).
    want = os.environ.get("PROBE_BROWSER", "").lower()
    exe = next((b for b in BROWSERS if os.path.exists(b) and (not want or want in b.lower().replace("msedge", "edge"))), None)
    if not exe:
        print("No Edge or Chrome found."); return 2
    server = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Handler, directory=DPR))
    server.daemon_threads = True
    threading.Thread(target=server.serve_forever, daemon=True).start()
    profile = tempfile.mkdtemp(prefix="dpr-probe-")
    # PROBE_CHROMELOG (a file): the browser's own log (a crashed page's reason), copied there at the end (13 Dec 2026).
    # On Linux (GitHub's runners) Chrome's sandbox needs user namespaces the machine doesn't give: off there, on a throwaway machine.
    extra = (["--no-sandbox"] if os.name != "nt" else []) + (["--enable-logging", "--v=0"] if os.environ.get("PROBE_CHROMELOG") else []) + ([f"--js-flags={os.environ['PROBE_JSFLAGS']}"] if os.environ.get("PROBE_JSFLAGS") else [])
    browser = subprocess.Popen([exe, "--headless=new", "--disable-gpu", f"--user-data-dir={profile}", "--no-first-run", *extra,
                                "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows",
                                f"http://127.0.0.1:{server.server_address[1]}/__probe.html"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    stalled, t0 = False, time.time()
    try:
        finished = False
        while time.time() - t0 < TIMEOUT:
            if DONE.wait(15):
                finished = True; break
            if STALL and time.time() - BEAT["at"] > STALL:
                stalled = True; break
    finally:
        browsers.close(browser, profile)   # every process of it, not just the one started (tools/browsers.py)
        server.shutdown()
        time.sleep(0.5)
        if os.environ.get("PROBE_CHROMELOG"):
            for root, _, files in os.walk(profile):
                for fn in files:
                    if fn == "chrome_debug.log" or fn.endswith(".dmp"):
                        shutil.copy(os.path.join(root, fn), os.environ["PROBE_CHROMELOG"] + ("" if fn.endswith(".log") else "." + fn))
        shutil.rmtree(profile, ignore_errors=True)
    if stalled:
        print(f"Stalled: no progress for {STALL} s after {round(time.time() - t0)} s (the page stopped working; its last word {round(time.time() - BEAT.get('last', t0))} s ago). In hand: {BEAT.get('hand') or 'nothing'}"); return 3
    if not finished:
        print(f"No result after {TIMEOUT} s (a script error while loading, or it didn't finish)."); return 2
    r = json.loads(RESULT["r"])
    if "error" in r:
        print("ERROR", r["error"]); return 1
    print(json.dumps(r["ok"], indent=1, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
