"""Bundle the DPR calculator into one self-contained HTML file to share.

Usage (from the project root):
    python dpr/tools/bundle.py [name] [build-id ...]

  name        output file label, e.g. "Jarrod" -> dpr/dist/DPR-Calculator-Jarrod-<date>.html
  build-id    builds ticked when the file is first opened (default: every build's own default)

The file inlines data/assumptions.js, the plan engine (plan/) and the builds, so it opens by double-click
with no server, other files or internet. It's a snapshot: rebuild it after changing anything.

    python dpr/tools/bundle.py --all

makes dpr/dist/Party-Simulator-<date>.html: the party page, the character builder and the DPR page
in one file, with tabs. Each page keeps its own frame, because their scripts and styles would clash,
and all three share one browser storage, so a saved character reaches every tab.
"""
import datetime
import json
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))  # the dpr/ folder


def read(rel):
    with open(os.path.join(ROOT, rel), encoding="utf8") as f:
        return f.read()


def engine_id():
    """The engine's id as the pages work it out (sim/pool.js engineVersion): a fingerprint of the engine's scripts."""
    pool = read("sim/pool.js")
    import sync_scripts
    groups = sync_scripts.groups()   # the engines' own files (sim/engine_files.js), which SCRIPTS spreads in as ...FILES.<group>
    def listed(name):
        out = []
        for path, group in re.findall(r'"([^"]+\.js)"|\.\.\.FILES\.(\w+)', re.search(r"const %s = \[(.*?)\];" % name, pool, re.S).group(1)):
            out += [path] if path else groups[group]
        return out
    characters = listed("CHARACTERS")
    text = "\n\x1e\n".join(read(s).replace("\r", "").rstrip() for s in listed("SCRIPTS") if s not in characters)
    units = text.encode("utf-16-le")
    h = 2166136261
    for i in range(0, len(units), 2):
        h ^= units[i] | (units[i + 1] << 8)
        h = (h * 16777619) & 0xFFFFFFFF
    return "%08x" % h   # the first 8 of the page's 16 digits


def git_commit():
    """The commit this was built from ("a1b2c3d", with + when files have changed since), or "" outside a repository."""
    try:
        run = lambda *a: subprocess.run(["git", *a], cwd=ROOT, capture_output=True, text=True, timeout=30)
        head = run("rev-parse", "--short", "HEAD")
        if head.returncode:
            return ""
        return head.stdout.strip() + ("+" if run("status", "--porcelain").stdout.strip() else "")
    except Exception:
        return ""


PAGES = {"party": ("party.html", "Party"), "compare": ("compare.html", "Compare parties"), "forecast": ("forecast.html", "Encounter forecast"), "lab": ("lab.html", "Party lab"), "builder": ("builder.html", "Character builder"), "dpr": ("index.html", "DPR calculator")}
SCRIPT = r'<script src="([^"]+)"></script>'

# Links to the other two pages change tabs. A link within a page scrolls here, because the frame's
# address is the bundle's, so a plain # link would load the whole bundle inside the frame.
LINKS = """<script>
document.addEventListener("click", e => {
  const a = e.target.closest("a[href]"), href = a && a.getAttribute("href"), page = a && %s[href];
  if (page) { e.preventDefault(); parent.postMessage({ dprPage: page }, "*"); }
  if (href && href.startsWith("#")) {
    e.preventDefault();
    const to = href.length > 1 && document.getElementById(href.slice(1));
    if (to) { if (to.tagName === "DETAILS") to.open = true; to.scrollIntoView(); }
  }
});
</script>
"""

SHELL = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Party Simulator</title>
<style>
:root {
  color-scheme: light;
  --page: #f9f9f7; --ink: #0b0b0b; --muted: #807e78; --ring: rgba(11,11,11,0.10); --accent: #2a78d6;
}
@media (prefers-color-scheme: dark) {
  :root { color-scheme: dark; --page: #0d0d0d; --ink: #f0efec; --muted: #898781; --ring: rgba(255,255,255,0.10); --accent: #3987e5; }
}
* { box-sizing: border-box; }
html, body { height: 100%%; }
body { margin: 0; display: flex; flex-direction: column; background: var(--page); color: var(--ink); font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
nav { display: flex; flex-wrap: wrap; gap: 4px 6px; align-items: center; padding: 6px 16px; border-bottom: 1px solid var(--ring); }
nav button { font: inherit; font-size: 14px; border: 1px solid transparent; border-radius: 8px; background: transparent; color: var(--ink); padding: 4px 10px; cursor: pointer; }
nav button[aria-pressed="true"] { background: var(--accent); color: #fff; }
nav button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
nav span { margin-left: auto; font-size: 13px; color: var(--muted); }
#frames { flex: 1; min-height: 0; }
iframe { display: block; width: 100%%; height: 100%%; border: 0; }
iframe[hidden] { display: none; }
</style>
</head>
<body>
<nav id="tabs" aria-label="Pages"></nav>
<div id="frames"></div>
<script type="application/json" id="bundle">%s</script>
<script>
"use strict";
const B = JSON.parse(document.getElementById("bundle").textContent);
const tabs = document.getElementById("tabs"), frames = document.getElementById("frames"), SAVED = "dpr.savedCharacters", LAST = "dpr.bundlePage";
const store = key => { try { return localStorage.getItem(key); } catch (e) { return null; } };
// What a page reads as it loads: saved characters, parties and sweeps, and the adventuring day (day.js).
const shared = () => [SAVED, "dpr.savedParties", "dpr.savedSweeps", "dpr.day"].map(store).join("|");
const pageHtml = id => B.pages[id].html.replace(/<script src="([^"]+)"><\\/script>/g, (m, src) => `<script>/* ${src} */\\n${B.scripts[src]}\\n<\\/script>`);
const frameOf = {}, seen = {};
tabs.innerHTML = Object.entries(B.pages).map(([id, p]) => `<button type="button" data-page="${id}" aria-pressed="false">${p.title}</button>`).join("") + `<span>Snapshot from ${B.date} · engine ${B.engine}${B.commit ? ` · commit ${B.commit}` : ""}</span>`;
function load(id) {
  seen[id] = shared();
  frameOf[id].srcdoc = pageHtml(id);
}
// A page still working (a sweep running or queued, fights in its workers) isn't reloaded under that work (7 Dec 2026: a sweep queue was
// lost on switching tabs and back); it reloads when next shown idle.
const busy = id => { try { const w = frameOf[id].contentWindow; return !!(w && ((w.DPR_PAGE_BUSY && w.DPR_PAGE_BUSY()) || (w.SIM_POOL && w.SIM_POOL.busy && w.SIM_POOL.busy()))); } catch (e) { return false; } };
// A frame opens when first shown, because the charts measure their width. A page reads what it shares with the others (shared()) as it loads, so a frame opened before a change reloads.
function show(id) {
  if (!frameOf[id]) {
    frameOf[id] = frames.appendChild(Object.assign(document.createElement("iframe"), { title: B.pages[id].title }));
    load(id);
  } else if (seen[id] !== shared() && !busy(id)) load(id);
  for (const [k, f] of Object.entries(frameOf)) f.hidden = k !== id;
  for (const b of tabs.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.page === id));
  try { localStorage.setItem(LAST, id); } catch (e) { /* storage blocked: start on the first tab next time */ }
}
tabs.addEventListener("click", e => { const b = e.target.closest("button"); if (b) show(b.dataset.page); });
addEventListener("message", e => { if (Object.values(frameOf).some(f => f.contentWindow === e.source) && B.pages[(e.data || {}).dprPage]) show(e.data.dprPage); });
show(B.pages[store(LAST)] ? store(LAST) : Object.keys(B.pages)[0]);
</script>
</body>
</html>
"""


def bundle_all():
    today = datetime.date.today().isoformat()
    targets = {file: id for id, (file, _) in PAGES.items()}
    scripts, pages = {}, {}
    for id, (file, title) in PAGES.items():
        page = read(file)
        # These pages aren't in the bundle.
        page = page.replace(' · <a href="spells.html">spell review</a> · <a href="tests.html">tests</a>', "")
        page = page.replace('the <a href="assumptions.html">benchmark targets</a>', "the benchmark targets")
        # Links out of the bundle (an imported build's guide) and links made in code (${...}) are fine.
        left = [h for h in re.findall(r'href="([^"#]+)"', page) if h not in targets and not h.startswith(("http://", "https://", "${"))]
        if left:
            sys.exit(f"{file}: links with nowhere to go: {left}")
        for src in re.findall(SCRIPT, page):
            scripts[src] = re.sub(r"</(script)", r"<\\/\1", read(src), flags=re.I)
        # The link script goes first, in <head> (7 Dec 2026): at the end of <body> it only listened once every script had loaded, so a link
        # clicked on a slow cold start (a fresh Chrome profile) was followed as a file next to the bundle that isn't there.
        start = page.index("<head>") + len("<head>")
        pages[id] = {"title": title, "html": page[:start] + LINKS % json.dumps(targets) + page[start:]}
    engine, commit = engine_id(), git_commit()
    data = json.dumps({"date": today, "engine": engine, "commit": commit, "pages": pages, "scripts": scripts}).replace("<", "\\u003c")
    out_dir = os.path.join(ROOT, "dist")
    os.makedirs(out_dir, exist_ok=True)
    # The engine in the name (15 Nov 2026), so a build with another engine on the same day doesn't replace this one.
    out = os.path.join(out_dir, f"Party-Simulator-{today}-{engine}.html")
    with open(out, "w", encoding="utf8") as f:
        f.write(SHELL % data)
    print(f"{out} ({os.path.getsize(out) // 1024} KB, {len(scripts)} scripts, {len(pages)} pages; engine {engine}, commit {commit or 'none'})")


def main():
    if "--all" in sys.argv:
        return bundle_all()
    name = sys.argv[1] if len(sys.argv) > 1 else "snapshot"
    visible = sys.argv[2:]
    today = datetime.date.today().isoformat()
    page = read("index.html")

    def inline(match):
        src = match.group(1)
        code = re.sub(r"</(script)", r"<\\/\1", read(src), flags=re.I)
        return f"<script>/* {src} */\n{code}\n</script>"

    page, n = re.subn(r'<script src="([^"]+)"></script>', inline, page)
    if n == 0:
        sys.exit("no <script src> tags found to inline")

    snapshot = {"storageKey": f"dpr.visibleBuilds.{name}", "visible": visible} if visible else None
    if snapshot:
        page = page.replace("<script>/*", f"<script>window.DPR_SNAPSHOT = {json.dumps(snapshot)};</script>\n<script>/*", 1)

    # The assumptions page isn't bundled, so the link becomes plain text, and the date is shown.
    page = page.replace('the <a href="assumptions.html">benchmark targets</a>', "the benchmark targets")
    page = page.replace('<p class="lede">', f'<p class="lede"><b>Snapshot from {today}.</b> ', 1)
    page = page.replace("<title>DPR Calculator</title>", f"<title>DPR Calculator ({name})</title>", 1)

    out_dir = os.path.join(ROOT, "dist")
    os.makedirs(out_dir, exist_ok=True)
    out = os.path.join(out_dir, f"DPR-Calculator-{name}-{today}.html")
    with open(out, "w", encoding="utf8") as f:
        f.write(page)
    print(f"{out} ({os.path.getsize(out) // 1024} KB, {n} scripts inlined)")


if __name__ == "__main__":
    main()
