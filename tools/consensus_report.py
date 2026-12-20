"""The broader consensus matrix's report (imports/AB_LEVEL_UP_TEST_PLAN.md 8b): imports/consensus_runs/report.md from results.jsonl.

    python dpr/tools/consensus_report.py

Per cell:
- each claim (cells.json, from the guides): "top" passes when one of its keys ranks in the top quarter (claim.quarter) of the options of
  its kind (feats and ASIs together; spells; ...); "above" when every key ranks above every "than" key. A miss is marked "within noise"
  when the score gap to the line is under 3 (one band of the advisor's ranking: party scores that close are the planner's own swing).
- agreement with Dungeon Mister's feat ratings for the class (guide_ratings.json): Spearman's rank correlation between the advisor's
  order of the rated feats and their scores (1 = the same order), and the median rank (as a share, 0 = first) of the feats rated 5/5.
  Feats the model can't value (Alert, Lucky, Skulker's stealth...) aren't offered, so they aren't counted.
Per benchmark: claims passed / run, the mean correlation, and the cells to look at.
"""
import json, os, re, statistics

DPR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RUNS = os.path.join(DPR, "imports", "consensus_runs")
NOISE = 3


def words(key):
    name = key.split(":", 1)[1]
    return re.sub(r"(?<!^)([A-Z])", r" \1", name).lower()


# 18 Dec 2026: an ASI key ("asi:str1con1") against the plan's own ASI ("Fighter 8: +1 STR +1 CON"), in either order. Without it a level-8
# claim on the main-ability raise read "not offered" whenever the plan's own pick was that raise.
def asi_is_plan(key, plan):
    if not key.startswith("asi:") or not plan or "feat" in plan.lower():
        return False
    mine = {a: int(n) for a, n in re.findall(r"([a-z]{3})(\d)", key[4:])}
    theirs = {a.lower(): int(n) for n, a in re.findall(r"\+(\d) ([A-Z]{3})\b", plan.split(":", 1)[-1])}
    return bool(mine) and mine == theirs


def spearman(xs, ys):
    n = len(xs)
    if n < 4:
        return None
    def ranks(v):
        order = sorted(range(n), key=lambda i: v[i])
        r = [0.0] * n
        i = 0
        while i < n:
            j = i
            while j + 1 < n and v[order[j + 1]] == v[order[i]]:
                j += 1
            for k in range(i, j + 1):
                r[order[k]] = (i + j) / 2
            i = j + 1
        return r
    a, b = ranks(xs), ranks(ys)
    ma, mb = sum(a) / n, sum(b) / n
    cov = sum((x - ma) * (y - mb) for x, y in zip(a, b))
    va, vb = sum((x - ma) ** 2 for x in a) ** 0.5, sum((y - mb) ** 2 for y in b) ** 0.5
    return cov / (va * vb) if va and vb else None


def kind_of(o):
    return "asi" if o["key"].startswith(("asi:", "feat:")) else o["kind"]


def judge(cell, res, ratings):
    # A weapon-style cell (a variant with a weapon) is judged among the options that keep the weapon; the best weapon change is reported
    # apart (11 Dec 2026: "Polearm Master, with a Glaive instead" topped nearly every style, which isn't the style's question).
    styled = bool((cell.get("variant") or {}).get("weapon"))
    opts = [o for o in res["options"] if o["key"] != "plan" and not (styled and o.get("swap"))]
    by_kind = {}
    for o in opts:
        by_kind.setdefault(kind_of(o), []).append(o)
    for k in by_kind:
        by_kind[k].sort(key=lambda o: o["rank"])
    pos = {o["key"]: (by_kind[kind_of(o)].index(o), len(by_kind[kind_of(o)]), o) for o in opts}
    # The sheet's own pick is the plan row (key "plan"): a claim naming it is found there, ranked among its kind's options.
    plan = next((o for o in res["options"] if o["key"] == "plan"), None)
    planWords = (res.get("plan") or "").lower()
    # A new spell's options read "Summon Undead instead of Fireball (level 3)": what they replace is the plan's own spell.
    planWords += " " + " ".join(m.lower() for o in opts for m in re.findall(r"instead of ([A-Z][^(,]+?)\s*\(level", o["label"]))
    for c in cell.get("claims", []):
        for k in c["keys"]:
            if k not in pos and ":" in k and plan and (words(k) in planWords or asi_is_plan(k, res.get("plan"))):
                group = sorted(by_kind.get(k.split(":")[0] if not k.startswith(("asi:", "feat:")) else "asi", []) + [plan], key=lambda o: o["rank"])
                pos[k] = (group.index(plan), len(group), dict(plan, key=k, kind=kind_of({"key": k, "kind": k.split(":")[0]})))
    # X12 (dips): "plan" names the sheet's own pick; "class:*" every class offered (a dip, or a level in a class it has).
    if plan:
        pos["plan"] = (0, 1, plan)
    out = []
    for c in cell.get("claims", []):
        if "class:*" in c.get("than", []):
            c = dict(c, than=[k for k in pos if k.startswith("class:")])
        have = [k for k in c["keys"] if k in pos]
        if not have:
            out.append({"claim": c, "verdict": "not offered", "detail": ", ".join(c["keys"])})
            continue
        if c["kind"] == "top":
            best = min(have, key=lambda k: pos[k][0])
            i, n, o = pos[best]
            line = max(1, round(n * c["quarter"]))
            ok = i < line
            group = sorted(by_kind.get(kind_of(o), []) + ([o] if o["rank"] not in [x["rank"] for x in by_kind.get(kind_of(o), [])] else []), key=lambda x: x["rank"])
            gap = group[line - 1]["score"] - o["score"] if not ok else 0
            out.append({"claim": c, "verdict": "pass" if ok else ("fail, within noise" if gap < NOISE else "fail"),
                        "detail": f"{best} {i + 1} of {n} (top {line}); score {o['score']}, line {group[line - 1]['score']}"})
        elif c["kind"] == "above":
            than = [k for k in c.get("than", []) if k in pos]
            ok = all(pos[k][2]["rank"] < pos[t][2]["rank"] for k in have for t in than)
            gap = max([pos[t][2]["score"] - pos[k][2]["score"] for k in have for t in than] or [0])
            out.append({"claim": c, "verdict": "pass" if ok or not than else ("fail, within noise" if gap < NOISE else "fail"),
                        "detail": "; ".join(f"{k} {pos[k][2]['score']}" for k in have) + " vs " + "; ".join(f"{t} {pos[t][2]['score']}" for t in than)})
    cls = cell["base"].split("-")[1]
    rated = [(o, ratings.get(cls, {}).get(words(o["key"]))) for o in by_kind.get("asi", []) if o["key"].startswith("feat:")]
    rated = [(o, r) for o, r in rated if r is not None]
    rho = spearman([-o["rank"] for o, _ in rated], [r for _, r in rated]) if rated else None
    n = len(by_kind.get("asi", []))
    fives = [by_kind["asi"].index(o) / max(1, n - 1) for o, r in rated if r == 5]
    return out, rho, (statistics.median(fives) if fives else None), len(rated)


def main():
    cells = {c["id"]: c for c in json.load(open(os.path.join(RUNS, "cells.json"), encoding="utf-8"))["cells"]}
    ratings = json.load(open(os.path.join(RUNS, "guide_ratings.json"), encoding="utf-8"))["classes"]
    results = {}
    for line in open(os.path.join(RUNS, "results.jsonl"), encoding="utf-8"):
        if line.strip():
            r = json.loads(line)
            if "id" not in r:   # a line that isn't a cell's result (16 Dec 2026: a browser's progress beat read as one)
                continue
            results[r["id"]] = r   # the last run of a cell wins
    lines = ["# Broader consensus matrix: results", "",
             "From tools/consensus_report.py over imports/consensus_runs/results.jsonl. Claims from cells.json; feat agreement against Dungeon Mister's 2024 class feat ratings (guide_ratings.json): rho is the rank correlation of the advisor's feat order with the guide's scores (1 the same order, 0 none); 5/5 at is the median place of the guide's 5/5 feats among the cell's feat and ASI options (0 first, 1 last).", ""]
    bench = {}
    rows = []
    for cid, cell in cells.items():
        r = results.get(cid)
        if not r:
            continue
        if r.get("error"):
            rows.append(f"| {cid} | error | {r['error'][:120]} | | |")
            continue
        claims, rho, five, nr = judge(cell, r, ratings)
        b = bench.setdefault(cell["bench"], {"cells": 0, "pass": 0, "noise": 0, "claims": 0, "rho": [], "look": []})
        b["cells"] += 1
        for c in claims:
            if c["verdict"] == "not offered":
                continue
            b["claims"] += 1
            b["pass"] += c["verdict"] == "pass"
            b["noise"] += c["verdict"] == "fail, within noise"
            if c["verdict"] == "fail":
                b["look"].append(cid)
        if rho is not None:
            b["rho"].append(rho)
        keep = [o for o in r["options"] if not o.get("swap")] if (cell.get("variant") or {}).get("weapon") else r["options"]
        top = "; ".join(f"{o['label'][:40]} {o['score']:+}" for o in keep[:3])
        sw = next((o for o in r["options"] if o.get("swap")), None)
        if sw and keep is not r["options"]:
            top += f"<br>best weapon change: {sw['label'][:60]} {sw['score']:+}"

        cl = "<br>".join(f"{c['verdict']}: {c['detail']}" for c in claims) or (cell.get("note") or "")
        rows.append(f"| {cid} | {r.get('engine')} | {top} | {cl} | {'' if rho is None else f'{rho:.2f} ({nr})'} | {'' if five is None else f'{five:.2f}'} |")
    lines += ["## By benchmark", "", "| Bench | Cells | Claims passed | Within noise | Mean rho | Cells to look at |", "|---|---|---|---|---|---|"]
    for k, b in sorted(bench.items()):
        lines.append(f"| {k} | {b['cells']} | {b['pass']} of {b['claims']} | {b['noise']} | {statistics.mean(b['rho']):.2f} | {', '.join(b['look'][:6])} |" if b["rho"] else
                     f"| {k} | {b['cells']} | {b['pass']} of {b['claims']} | {b['noise']} | | {', '.join(b['look'][:6])} |")
    lines += ["", "## By cell", "", "| Cell | Engine | Top three | Claims | Feat rho (rated) | 5/5 at |", "|---|---|---|---|---|---|"] + rows
    with open(os.path.join(RUNS, "report.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print(f"{len(rows)} cells reported -> imports/consensus_runs/report.md")


if __name__ == "__main__":
    main()
