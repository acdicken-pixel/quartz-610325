"""The consensus matrix's noise check (cells NZ-*, tools/consensus_cells.py): how far an option's party score moves between runs that
should agree. "a" against "b": the same cell twice (is a run repeatable?); against "order": the partners in reversed seat order; against
"null": the template through the variant path, unchanged.

    python dpr/tools/consensus_noise.py

Prints, per build and comparison, the options compared, the median and 90th-percentile and largest score difference, and how many
options moved more than one band (3); the report's "within noise" line should sit at about the 90th percentile.
"""
import json, os, statistics

DPR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RUNS = os.path.join(DPR, "imports", "consensus_runs")

res = {}
for line in open(os.path.join(RUNS, "results.jsonl"), encoding="utf-8"):
    if line.strip():
        r = json.loads(line)
        if r["id"].startswith("NZ-") and r.get("options"):
            res[r["id"]] = {o["key"]: o for o in r["options"]}

builds = sorted({k.rsplit("-", 1)[0] for k in res})
allDiffs = []
for b in builds:
    a = res.get(f"{b}-a")
    for other in ("b", "order", "null"):
        o = res.get(f"{b}-{other}")
        if not a or not o:
            print(f"{b} a vs {other}: missing")
            continue
        keys = [k for k in a if k in o]
        d = sorted(abs(a[k]["score"] - o[k]["score"]) for k in keys)
        rk = sorted(abs(a[k]["rank"] - o[k]["rank"]) for k in keys)
        if other != "b":
            allDiffs += d
        p90 = d[int(0.9 * (len(d) - 1))] if d else 0
        print(f"{b} a vs {other}: {len(keys)} options; score diff median {statistics.median(d):.2f}, p90 {p90:.2f}, max {d[-1]:.2f}; "
              f"{sum(x > 3 for x in d)} beyond one band; rank shift median {statistics.median(rk):.0f}, max {rk[-1]}")
if allDiffs:
    allDiffs.sort()
    print(f"all (order and null): p90 {allDiffs[int(0.9 * (len(allDiffs) - 1))]:.2f}, p95 {allDiffs[int(0.95 * (len(allDiffs) - 1))]:.2f}, max {allDiffs[-1]:.2f}")
