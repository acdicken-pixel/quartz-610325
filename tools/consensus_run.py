"""The broader consensus matrix (imports/AB_LEVEL_UP_TEST_PLAN.md 8b), unattended and resumable.

    python dpr/tools/consensus_run.py                     every cell not yet in the results file, in order
    python dpr/tools/consensus_run.py --only=X1,X4        those benchmarks only
    python dpr/tools/consensus_run.py --limit=3           at most three cells (a test run)
    python dpr/tools/consensus_run.py --ids=a,b           those cells only
    python dpr/tools/consensus_run.py --list              the cells and whether each is done, nothing run
    python dpr/tools/consensus_run.py --fresh             the old results moved aside first
    python dpr/tools/consensus_run.py --ids=a --redo      run those cells again (after an engine fix); the newer result wins

Each cell is one headless probe of lab.html (tools/consensus_cell.js through tools/probe.py): the level-up advisor's whole ranking for
the member, with the cell's party, level, day and enemies. A finished cell is appended to imports/consensus_runs/results.jsonl at once,
so a crash or a reboot loses only the cell in hand, and running again carries on from there. Each result keeps its engine id; after an
engine change, --fresh moves the old results aside (results-<time>.jsonl) and starts again. The cells are in imports/consensus_runs/cells.json; the pass rules and the
report in tools/consensus_report.py. Nothing else headless should run meanwhile (in-page work competes for the CPU).
"""
import json, os, subprocess, sys, time

DPR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RUNS = os.path.join(DPR, "imports", "consensus_runs")
CELLS, RESULTS, LOG = (os.path.join(RUNS, f) for f in ("cells.json", "results.jsonl", "run.log"))
CELL_JS = os.path.join(DPR, "tools", "consensus_cell.js")
TMP = os.path.join(RUNS, "_cell.js")


def done_ids():
    out = {}
    if os.path.exists(RESULTS):
        for line in open(RESULTS, encoding="utf-8"):
            line = line.strip()
            if line:
                r = json.loads(line)
                if not r.get("error"):
                    out[r["id"]] = r.get("engine")
    return out


def log(msg):
    line = time.strftime("%Y-%m-%d %H:%M:%S ") + msg
    print(line, flush=True)
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(line + "\n")


def run_cell(cell):
    with open(TMP, "w", encoding="utf-8") as f:
        f.write("const CELL = " + json.dumps(cell) + ";\n" + open(CELL_JS, encoding="utf-8").read())
    env = dict(os.environ, PROBE_TIMEOUT=str(cell.get("timeout", 7200)), PROBE_STALL="900")   # 15 minutes with no worker task settled
    # In Chrome (13 Dec 2026): Edge 159's page crashed in about one long cell in five (an access violation in its compiled code; with
    # Maglev off too), which the run saw as a stalled page. Chrome 158 ran the worst cell 4 times clean, the same results, about 25% slower.
    env.setdefault("PROBE_BROWSER", "chrome")
    p = subprocess.run([sys.executable, os.path.join(DPR, "tools", "probe.py"), TMP, "--page=lab.html"], capture_output=True, text=True,
                       encoding="utf-8", errors="replace", env=env, cwd=os.path.dirname(DPR))
    text = p.stdout.strip()
    start = text.find("{")
    # 18 Dec 2026: an error keeps its first lines (its message) as well as its last; the last 600 characters alone kept only the stack's tail.
    both = lambda s: s if len(s) <= 1400 else s[:1000] + " ... " + s[-400:]
    try:
        r = json.loads(text[start:]) if start >= 0 else {"id": cell["id"], "error": both(text or p.stderr)}
        # Not a cell's result (16 Dec 2026: a browser's progress beat was read as one): an error, under the cell's id.
        return r if r.get("id") == cell["id"] else {"id": cell["id"], "error": "no result, got: " + text[start:start + 300]}
    except json.JSONDecodeError:
        # 18 Dec 2026: the error's first lines too (its message); the last 400 characters alone kept only the stack's tail.
        head = text[:800] + (" ... " if len(text) > 1200 else "")
        return {"id": cell["id"], "error": (head + text[max(800, len(text) - 400):] + " | " + p.stderr[-200:]).strip()}


def main():
    args = sys.argv[1:]
    only = next((a.split("=", 1)[1].split(",") for a in args if a.startswith("--only=")), None)
    limit = next((int(a.split("=", 1)[1]) for a in args if a.startswith("--limit=")), None)
    cells = json.load(open(CELLS, encoding="utf-8"))["cells"]
    if "--fresh" in args and os.path.exists(RESULTS):
        os.replace(RESULTS, os.path.join(RUNS, time.strftime("results-%Y%m%d-%H%M%S.jsonl")))
    if only:
        cells = [c for c in cells if c["bench"] in only]
    ids = next((a.split("=", 1)[1].split(",") for a in args if a.startswith("--ids=")), None)
    if ids:
        cells = [c for c in cells if c["id"] in ids]
    have = set() if "--redo" in args else done_ids()
    if "--list" in args:
        for c in cells:
            print(("done " if c["id"] in have else "todo ") + c["id"])
        print(f"{sum(c['id'] in have for c in cells)} of {len(cells)} done")
        return
    todo = [c for c in cells if c["id"] not in have]
    if limit is not None:
        todo = todo[:limit]
    log(f"start: {len(todo)} cells to run ({len(cells) - len(todo)} done or skipped)")
    for k, cell in enumerate(todo, 1):
        t0 = time.time()
        r = run_cell(cell)
        if str(r.get("error", "")).startswith("Stalled"):   # a page that stopped working (12 Dec 2026): once more
            log(f"{k}/{len(todo)} {cell['id']}: {r['error'][:120]} Trying again.")
            r = run_cell(cell)
        r["bench"] = cell["bench"]
        with open(RESULTS, "a", encoding="utf-8") as f:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
        took = time.time() - t0
        log(f"{k}/{len(todo)} {cell['id']}: " + (f"ERROR {r['error'][:200]}" if r.get("error") else f"{r.get('n')} options, engine {r.get('engine')}, {took:.0f} s"))
    log("finished")


if __name__ == "__main__":
    main()
