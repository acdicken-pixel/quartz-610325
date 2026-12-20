"""Smoke-test the one-file bundle from file:// in headless Edge and Chrome, with no server and fresh profiles.

    python dpr/tools/bundle_test.py                 newest dist/Party-Simulator-*.html, every browser found
    python dpr/tools/bundle_test.py edge            one browser (edge or chrome)
    python dpr/tools/bundle_test.py --file <path>   a named bundle

A test copy of the bundle (in a temporary folder, removed afterwards) gets a script that uses the real
controls and posts what it found to a local port (the bundle itself still runs from file://). Each browser runs twice on one profile: the first run
saves a character and a party and runs the fights, the second checks both survived a restart.
Exit code 0 when every check passes.
"""
import glob, http.server, json, os, re, shutil, socketserver, subprocess, sys, tempfile, threading, time
import browsers

DIST = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "dist")
BROWSERS = {"edge": [r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe", r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"],
            "chrome": [r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe", r"C:\Program Files\Google\Chrome\Application\chrome.exe"]}

DRIVE = r"""<script>
(async () => {
  const R = {};
  const out = () => fetch("http://127.0.0.1:__PORT__/__result", { method: "POST", mode: "no-cors", body: JSON.stringify(R) });
  // Where it got to, for a run that times out (7 Dec 2026).
  const at = stage => { R.at = stage; R.atS = Math.round(performance.now() / 1000); fetch("http://127.0.0.1:__PORT__/__progress", { method: "POST", mode: "no-cors", body: JSON.stringify(R) }).catch(() => {}); };
  const wait = async (f, ms = 90000) => { const t = performance.now(); while (performance.now() - t < ms) { try { const v = f(); if (v) return v; } catch (e) {} await new Promise(r => setTimeout(r, 200)); } return null; };
  const doc = id => frameOf[id].contentDocument, win = id => frameOf[id].contentWindow;
  const shown = () => Object.entries(frameOf).filter(([, f]) => !f.hidden).map(([k]) => k).join();
  try {
    R.href = location.protocol;
    R.firstTab = shown();
    tabs.querySelector('[data-page="party"]').click();   // the bundle reopens on the last tab used
    await wait(() => win("party").DPR_SAVED && doc("party").querySelectorAll("#seats select option").length);
    await wait(() => doc("party").body.innerText.length > 2000);
    R.savedAtStart = win("party").DPR_SAVED.list().map(s => s.name);
    R.partyOptions = doc("party").querySelectorAll("#seats select option").length;
    if (R.savedAtStart.length) {
      R.partiesAfterRestart = win("party").DPR_PARTIES.list().map(p => p.name);
      doc("party").querySelector("[data-load-party]").click();
      R.loadedSeat = win("party").state ? "" : doc("party").querySelector("#partyMsg").textContent;
      R.seatTwo = doc("party").querySelectorAll("#seats select")[1].selectedOptions[0].textContent;
      R.stage = "second run"; out(); return;
    }
    // The link can be clicked before the page has wired up its links (a cold Chrome, 7 Dec 2026: twice in three runs): up to three
    // clicks, 10 s apart, the count kept (more than one is still worth a look).
    R.builderClicks = 0;
    for (let i = 0; i < 3 && shown() !== "builder"; i++) { doc("party").querySelector('a[href="builder.html"]').click(); R.builderClicks++; await wait(() => shown() === "builder", 10000); }
    await wait(() => shown() === "builder" && win("builder").DPR_SAVED && doc("builder").querySelector("#name"));
    R.afterLink = shown();
    const name = doc("builder").querySelector("#name");
    name.value = "Bundle Test"; name.dispatchEvent(new (win("builder").Event)("change", { bubbles: true }));
    doc("builder").querySelector("#save").click();
    R.savedMsg = doc("builder").querySelector("#msg").textContent;
    // The party tab reloads to read the new character (bundle.py show()); the old page stays in the frame until the new one
    // is in, so wait for the new page (no __old mark) with the character in its seats. Edge swaps it in later than Chrome.
    win("party").__old = 1;
    doc("builder").querySelector('a[href="party.html"]').click();
    await wait(() => shown() === "party" && win("party") && !win("party").__old && win("party").DPR_SAVED && [...doc("party").querySelectorAll("#seats select option")].some(o => o.textContent.includes("Bundle Test")));
    R.partySeesIt = [...doc("party").querySelectorAll("#seats select option")].some(o => o.textContent.includes("Bundle Test"));
    tabs.querySelector('[data-page="dpr"]').click();
    await wait(() => doc("dpr").body.innerText.includes("Bundle Test"));
    R.dprSeesIt = doc("dpr").body.innerText.includes("Bundle Test");
    tabs.querySelector('[data-page="party"]').click();
    R.noExtraReload = !!win("party").DPR_SAVED;
    const hash = doc("party").querySelector('a[href="#assumptions"]');
    win("party").__mark = 1; hash.click();
    await new Promise(r => setTimeout(r, 500));
    R.hashLinkKeepsPage = win("party").__mark === 1;
    const seat = doc("party").querySelectorAll("#seats select")[1];
    seat.value = [...seat.options].find(o => o.textContent === "Bundle Test").value; seat.dispatchEvent(new (win("party").Event)("change", { bubbles: true }));
    doc("party").querySelector("#partyName").value = "Bundle Party"; doc("party").querySelector("#saveParty").click();
    R.partyMsg = doc("party").querySelector("#partyMsg").textContent;
    R.idleCell = doc("party").querySelector("#heat button.cell").textContent.trim();
    at("fights");
    doc("party").querySelector("#runFights").click();
    await wait(() => [...doc("party").querySelectorAll("#heat button.cell")].every(c => !/Not run yet|Working/.test(c.textContent)), 400000);
    R.dayDone = !!(await wait(() => !/Playing|Waiting/.test(doc("party").querySelector("#tbPlayFights").innerText), 400000));
    R.detailShown = !doc("party").querySelector("#detailBody").hidden;
    R.lastCell = [...doc("party").querySelectorAll("#heat button.cell")].pop().textContent.trim().slice(0, 50);
    R.poolOk = win("party").SIM_POOL.ok(); R.poolSize = win("party").SIM_POOL.size;
    await wait(() => /Kept for|Not kept/.test(doc("party").getElementById("playSaved").textContent), 60000);
    R.playSaved = doc("party").getElementById("playSaved").textContent; R.resRows = doc("party").querySelectorAll("#tbPlayRes tr").length;
    R.resText = doc("party").querySelector("#tbPlayRes").textContent.slice(0, 300);
    R.dayRows = doc("party").querySelectorAll("#tbPlayFights tr").length; R.dayText = doc("party").querySelector("#tbPlayFights").innerText.slice(0, 200);
    win("party").DPR_DAY.set({ fights: ["high", "high"], enemies: ["mixed", "horde"], restsAfter: [1], rounds: 3 });
    tabs.querySelector('[data-page="dpr"]').click();
    await wait(() => doc("dpr").getElementById("daySum") && /High, short rest, High/.test(doc("dpr").getElementById("daySum").textContent));
    R.dprDay = doc("dpr").getElementById("daySum").textContent;
    win("dpr").DPR_DAY.reset();
    R.errors = Object.fromEntries(Object.keys(frameOf).map(k => [k, win(k).__errs]));
    R.partiesAtEnd = win("party").DPR_PARTIES.list().map(p => p.name);
    at("compare");
    tabs.querySelector('[data-page="compare"]').click();
    await wait(() => /^[0-9a-f]{8}$/.test(doc("compare").getElementById("engineId").textContent));
    R.engine = doc("compare").getElementById("engineId").textContent;
    R.bundleEngine = B.engine; R.header = tabs.querySelector("span").textContent;
    R.compareParties = [...doc("compare").querySelectorAll("#party option")].map(o => o.textContent);
    R.compareSweeps = doc("compare").getElementById("sweeps").innerText.slice(0, 600);
    // A sweep from the Compare tab (Adam, 7 Dec 2026: from the file, "stuck at 0.0 min"): one level, its lowest possible.
    {
      const c = doc("compare"), lo = (c.getElementById("rangeNote").textContent.match(/Levels (\d+) to/) || [])[1];
      c.getElementById("levels").value = lo || "8"; c.getElementById("levels").dispatchEvent(new (win("compare").Event)("input", { bubbles: true }));
      const before = win("compare").DPR_SWEEPS.list().length;
    at("sweep");
      c.getElementById("run").click();
      R.sweepSaved = !!(await wait(() => win("compare").DPR_SWEEPS.list().length > before, 300000));
      R.sweepMsg = (c.body.innerText.split(String.fromCharCode(10)).find(x => /levels in|levels played|failed|Stopped/.test(x)) || "");
    }
    // Core use (Adam, 7 Dec 2026: "build characters in parties and modify them, and then still run sweeps"): sweep the saved party,
    // change its character in the builder and save, see the sweep marked as changed, run it again, and switch tabs while it runs.
    {
      at("party sweep");
      const c = () => doc("compare"), cw = () => win("compare"), ev = (el, type) => el.dispatchEvent(new (cw().Event)(type, { bubbles: true }));
      const opt = [...c().querySelectorAll("#party option")].find(o => o.textContent === "Bundle Party");
      c().getElementById("party").value = opt.value; ev(c().getElementById("party"), "change");
      const lo = (c().getElementById("rangeNote").textContent.match(/Levels (\d+) to/) || [])[1];
      c().getElementById("levels").value = lo || "8"; ev(c().getElementById("levels"), "input");
      c().getElementById("sweepName").value = "Bundle Sweep"; ev(c().getElementById("sweepName"), "input");
      c().getElementById("run").click();
      const mine = () => cw().DPR_SWEEPS.list().filter(s => s.name === "Bundle Sweep");
      R.partySweep = !!(await wait(() => mine().length === 1, 300000));
      at("edit");
      tabs.querySelector('[data-page="builder"]').click();
      await wait(() => shown() === "builder" && doc("builder").getElementById("species"));
      const sp = doc("builder").getElementById("species"), was = sp.value;
      sp.value = [...sp.options].map(o => o.value).find(v => v && v !== was && v !== "__other");
      sp.dispatchEvent(new (win("builder").Event)("change", { bubbles: true }));
      R.speciesChange = `${was} -> ${doc("builder").getElementById("species").value}`;
      doc("builder").querySelector("#save").click();
      R.editMsg = doc("builder").querySelector("#msg").textContent;
      cw().__old = 1;
      tabs.querySelector('[data-page="compare"]').click();
      R.markedChanged = !!(await wait(() => shown() === "compare" && cw() && !cw().__old && cw().DPR_SWEEPS && /party changed/.test(c().getElementById("sweeps").innerText), 60000));
      at("rerun");
      const old = mine()[0];
      c().querySelector(`[data-again="${old.id}"]`).click();
      await new Promise(r => setTimeout(r, 3000));
      cw().__running = 1;
      // Saved data changing while it runs (another tab's save), so the bundle would reload the tab on the way back.
      localStorage.setItem("dpr.savedParties", (localStorage.getItem("dpr.savedParties") || "{}") + " ");
      tabs.querySelector('[data-page="party"]').click();
      await new Promise(r => setTimeout(r, 2000));
      tabs.querySelector('[data-page="compare"]').click();
      await new Promise(r => setTimeout(r, 2000));
      R.compareKeptMidRun = cw().__running === 1;
      const fresh = () => mine().find(s => s.id !== old.id && s.party.print === win("compare").DPR_SWEEP_RECORD.partyPrint(s.party.seats, s.party.support, s.party.spells));
      R.rerunFresh = !!(await wait(fresh, 300000));
      R.rerunMsg = (c().body.innerText.split(String.fromCharCode(10)).find(x => /levels in|levels played|failed|Stopped/.test(x)) || "");
    }
    // The encounter forecast (package Y, 9 Dec 2026): a named monster from the library, played in the background workers.
    {
      at("forecast");
      tabs.querySelector('[data-page="forecast"]').click();
      const f = () => doc("forecast");
      await wait(() => f() && f().getElementById("monsterNames") && f().getElementById("monsterNames").options.length > 1000, 120000);
      f().getElementById("search").value = "Ogre (XMM)"; f().getElementById("add").click();
      f().getElementById("run").click();
      R.forecast = !!(await wait(() => /DMG rates/.test(f().getElementById("result").innerText), 300000));
      R.forecastText = f().getElementById("result").innerText.slice(0, 160);
    }
    // The Party lab (package AA, 9 Dec 2026): it opens with the party and the variant controls (its runs are checked on the dev server).
    {
      at("lab");
      tabs.querySelector('[data-page="lab"]').click();
      R.lab = !!(await wait(() => doc("lab") && doc("lab").getElementById("members") && /\S/.test(doc("lab").getElementById("members").textContent) && doc("lab").querySelector("#variants select"), 120000));
    }
    R.errors = Object.fromEntries(Object.keys(frameOf).map(k => [k, win(k).__errs]));
    R.stage = "first run";
  } catch (e) { R.failed = String(e && e.stack || e); }
  out();
})();
</script>"""

# name, which run, what must hold
CHECKS = [
    ("opened from file://", 1, lambda r: r.get("href") == "file:"),
    ("the script got to the end", 1, lambda r: r.get("stage") == "first run" and not r.get("failed")),
    ("the party page lists characters", 1, lambda r: r.get("partyOptions", 0) > 0),
    ("the builder link opens the builder tab", 1, lambda r: r.get("afterLink") == "builder"),
    ("the party page sees the saved character", 1, lambda r: r.get("partySeesIt") is True),
    ("the DPR page sees the saved character", 1, lambda r: r.get("dprSeesIt") is True),
    ("switching tabs doesn't reload the page", 1, lambda r: r.get("noExtraReload") is True),
    ("a # link keeps the page", 1, lambda r: r.get("hashLinkKeepsPage") is True),
    ("Run fights fills the heatmap", 1, lambda r: bool(r.get("lastCell")) and not re.search("Not run yet|Working", r.get("lastCell", ""))),
    ("the fight detail shows", 1, lambda r: r.get("detailShown") is True),
    ("the adventuring day plays to the end", 1, lambda r: r.get("dayRows", 0) > 0 and r.get("dayDone") is True),
    ("the DPR page reads the edited day", 1, lambda r: "High, short rest, High" in (r.get("dprDay") or "")),
    ("the day's resources are shown for each character", 1, lambda r: r.get("resRows", 0) >= 3 and "slot" in (r.get("resText") or "") and "By the day's end" in (r.get("resText") or "")),
    ("the played day is kept for the Compare tab, which lists it", 1, lambda r: "Kept for" in (r.get("playSaved") or "") and "(party page)" in (r.get("compareSweeps") or "") and "from the party page" in (r.get("compareSweeps") or "")),
    ("the Compare tab shows the engine's version and offers the saved party", 1, lambda r: bool(re.fullmatch("[0-9a-f]{8}", r.get("engine") or "")) and "Bundle Party" in (r.get("compareParties") or [])),
    ("the engine in the bundle's header is the one the page works out", 1, lambda r: bool(r.get("engine")) and r.get("bundleEngine") == r.get("engine") and r["engine"] in (r.get("header") or "")),
    ("a sweep runs and saves from the Compare tab", 1, lambda r: r.get("sweepSaved") is True),
    ("a saved party's sweep runs from the Compare tab", 1, lambda r: r.get("partySweep") is True),
    ("a character changed in the builder marks its party's sweep as changed", 1, lambda r: r.get("markedChanged") is True),
    ("switching tabs while a sweep runs leaves it running", 1, lambda r: r.get("compareKeptMidRun") is True),
    ("Run again plays the changed party to the end", 1, lambda r: r.get("rerunFresh") is True),
    ("the encounter forecast plays a named monster in the workers", 1, lambda r: r.get("forecast") is True),
    ("the Party lab opens with the party and its variant controls", 1, lambda r: r.get("lab") is True),
    ("no script errors on any page", 1, lambda r: isinstance(r.get("errors"), dict) and not any(r["errors"].values())),
    ("second run got to the end", 2, lambda r: r.get("stage") == "second run" and not r.get("failed")),
    ("the saved character survives a restart", 2, lambda r: "Bundle Test" in (r.get("savedAtStart") or [])),
    ("the saved party survives a restart", 2, lambda r: "Bundle Party" in (r.get("partiesAfterRestart") or [])),
    ("loading the party seats the character", 2, lambda r: r.get("seatTwo") == "Bundle Test"),
]


RESULT, DONE = {}, threading.Event()
TIMEOUT = 1500   # the first run plays fights, a day and a sweep (the sweep added 7 Dec 2026)
# Seconds between the page's result and killing the browser. Chrome writes localStorage to disk in batches and
# spaces them out when a page writes often (the party page saves its settings on every redraw), so a save made
# minutes earlier can still be unwritten: with 1 s the saved party was lost in Chrome on 13 Nov 2026, though the
# page had it. A real user closing the browser doesn't lose it; a killed headless browser does.
# Only the first run's storage is read again (by the second run), and it waits only until the saved character and
# party are in the profile's localStorage files on disk (3 Dec 2026), FLUSH seconds at most.
FLUSH = 65
KEPT = ["Bundle Test", "Bundle Party"]   # what the second run expects to find


def on_disk(profile, needles):
    """True once every needle is in the profile's localStorage files (LevelDB: UTF-16LE or Latin-1 values)."""
    blobs = b""
    for root, _, files in os.walk(profile):
        if "Local Storage" not in root:
            continue
        for f in files:
            try:
                with open(os.path.join(root, f), "rb") as fh:
                    blobs += fh.read()
            except OSError:
                pass
    return all(n.encode("utf-16-le") in blobs or n.encode("latin-1") in blobs for n in needles)


class Handler(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))).decode("utf8"))
        if self.path.startswith("/__progress"):
            RESULT["p"] = body
        else:
            RESULT["r"] = body
            DONE.set()
        self.send_response(204)
        self.end_headers()

    def log_message(self, *args):
        pass


def run(exe, profile, page, keep=()):
    """Real time, not --dump-dom with virtual time: that doesn't wait for the background workers, so the
    heatmap never finished. The page (still opened from file://) posts what it found to a local port."""
    RESULT.clear(); DONE.clear()
    browser = subprocess.Popen([exe, "--headless=new", "--disable-gpu", f"--user-data-dir={profile}", "--no-first-run",
                                "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows",
                                "file:///" + page.replace("\\", "/")], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        finished = DONE.wait(TIMEOUT)
        # Let the storage the next run reads reach the disk (see FLUSH).
        t0 = time.time()
        while keep and finished and time.time() - t0 < FLUSH and not on_disk(profile, keep):
            time.sleep(1)
        if keep: time.sleep(1)
    finally:
        browsers.close(browser, profile)   # every process of it, not just the one started (tools/browsers.py)
        time.sleep(1)
    return RESULT["r"] if finished else {"failed": f"no result from the page after {TIMEOUT} s", "progress": RESULT.get("p")}


def newest():
    files = [f for f in glob.glob(os.path.join(DIST, "Party-Simulator-*.html")) if re.search(r"Party-Simulator-\d{4}-\d\d-\d\d(-[0-9a-f]{8})?\.html$", f)]
    return max(files, key=os.path.getmtime) if files else None   # the one built last


def main():
    try: sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception: pass
    args = sys.argv[1:]
    verbose = "--verbose" in args
    src = args[args.index("--file") + 1] if "--file" in args else newest()
    names = [a for a in args if a in BROWSERS] or list(BROWSERS)
    if not src or not os.path.exists(src):
        print("No bundle found in", DIST); return 2
    print("Bundle:", src)
    work = tempfile.mkdtemp(prefix="dpr-bundle-test-")
    server = socketserver.ThreadingTCPServer(("127.0.0.1", 0), Handler)
    server.daemon_threads = True
    threading.Thread(target=server.serve_forever, daemon=True).start()
    bad = 0
    try:
        text = open(src, encoding="utf8").read()
        end = text.rindex("</body>")
        text = text[:end] + DRIVE.replace("__PORT__", str(server.server_address[1])) + text[end:]
        hook = "const pageHtml = id => B.pages[id].html"
        if hook not in text:
            print("The bundle's page loader has changed: can't add the error catcher (update `hook` in this script)."); return 2
        text = text.replace(hook, hook + ".replace('<head>', '<head><script>window.__errs=[];addEventListener(\"error\",e=>__errs.push(e.message))<\\/script>')", 1)
        page = os.path.join(work, "test.html")
        open(page, "w", encoding="utf8").write(text)
        for name in names:
            exe = next((p for p in BROWSERS[name] if os.path.exists(p)), None)
            if not exe:
                print(f"{name}: not installed, skipped"); continue
            profile = tempfile.mkdtemp(prefix="profile-", dir=work)
            runs = {1: run(exe, profile, page, KEPT), 2: run(exe, profile, page)}
            failed = [label for label, n, ok in CHECKS if not ok(runs[n])]
            bad += len(failed)
            print(f"{name}: {len(CHECKS) - len(failed)} of {len(CHECKS)} checks pass" + (f" (workers: {runs[1].get('poolSize')} {'on' if runs[1].get('poolOk') else 'off'}; engine {runs[1].get('engine')})"))
            for label in failed: print("  FAIL", label)
            if failed or verbose:
                print("  first run: ", json.dumps(runs[1])); print("  second run:", json.dumps(runs[2]))
    finally:
        server.shutdown()
        shutil.rmtree(work, ignore_errors=True)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
