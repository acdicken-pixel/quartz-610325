"""The builder chart's eight spokes for every subclass template at one level, with what drives each, grouped by class.

    python dpr/tools/profile_sweep.py 10                 prints the sweep
    python dpr/tools/profile_sweep.py 10 sweep_L10.txt   writes it to a file (and the raw JSON beside it)

The audit method used on 27 Nov 2026 (levels 3, 5, 10, 15, 18): read every template's line against the class's
median and community consensus (RPGBOT, Dungeon Mister), then dig into anything that looks wrong with a probe
(tools/probe.py). Scores come from DPR_PROFILE.measure + score, exactly as builder.html computes them, without items.
"""
import json, os, re, statistics, subprocess, sys, tempfile

DPR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
K = ["burst", "sustained", "aoe", "support", "protection", "saves", "hp", "ac"]

JS = r"""
const load = src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
await load("data/profile_baseline.js"); await load("builds/combat_profile.js");
const A = window.DPR_ASSUMPTIONS, P = window.DPR_PROFILE, LEVEL = __LEVEL__;
const ctx = Object.assign({ assumptions: A, pool: "monsterBooks", mr: true, others: A.encounter.otherCreatures, countOthers: false }, DPR_DAY.ctx(DPR_DAY.DEFAULT));
const K = ["burst", "sustained", "aoe", "support", "protection", "saves", "hp", "ac"], rows = [];
for (const s of DPR_SHEETS.filter(s => s.subclass && s.hidden && /^tpl-/.test(s.id))) {
  try {
    const sc = P.score(P.measure(s, LEVEL, ctx)), o = { id: s.id.replace("tpl-", "") };
    for (const k of K) { const a = sc.find(x => x.id === k); o[k] = Math.round(a.score); o[k + "M"] = a.metric; o[k + "D"] = a.drivers; }
    rows.push(o);
  } catch (e) { rows.push({ id: s.id, error: e.message }); }
}
return rows;
"""


def short(x, n):
    return re.sub(r"\s+", " ", (x or "").replace("Drivers: ", "").replace("Old Teamwork portfolio", "OTP"))[:n]


def main():
    level = int(sys.argv[1]) if len(sys.argv) > 1 else 10
    out_path = sys.argv[2] if len(sys.argv) > 2 else None
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf8") as f:
        f.write(JS.replace("__LEVEL__", str(level)))
        js = f.name
    try:
        p = subprocess.run([sys.executable, os.path.join(DPR, "tools", "probe.py"), js], capture_output=True, text=True, encoding="utf8")
        raw = p.stdout
    finally:
        os.unlink(js)
    if "[" not in raw:
        sys.exit(f"The probe returned no rows (exit {p.returncode}):\n{raw}\n{p.stderr}")
    rows = json.loads(raw[raw.index("["):])
    lines, by_class = [], {}
    for r in rows:
        by_class.setdefault(r["id"].split("-")[0], []).append(r)
    for c, rs in by_class.items():
        ok = [r for r in rs if "error" not in r]
        lines.append(f"== {c} medians: " + " ".join(f"{k[:3]}{statistics.median([r[k] for r in ok]):.0f}" for k in K) if ok else f"== {c}")
        for r in rs:
            if "error" in r:
                lines.append(f"{r['id']}: ERROR {r['error']}")
                continue
            lines.append(f"{r['id']}: " + " ".join(f"{k[:3]}{r[k]}" for k in K))
            lines.append(f"   B: {short(r['burstD'], 80)} | S: {short(r['sustainedM'], 14)} {short(r['sustainedD'], 45)}")
            lines.append(f"   Sup: {short(r['supportD'], 95)} | Pro: {short(r['protectionD'], 105)}")
            lines.append(f"   AC: {short(r['acM'], 30)} {short(r['acD'], 65)} | HP: {short(r['hpM'], 60)} {short(r['hpD'], 85)}")
    text = "\n".join(lines)
    if out_path:
        open(out_path, "w", encoding="utf8").write(text)
        open(os.path.splitext(out_path)[0] + ".json", "w", encoding="utf8").write(json.dumps(rows, indent=1))
        print(f"{len(rows)} templates at level {level}: {out_path}")
    else:
        sys.stdout.reconfigure(encoding="utf8")
        print(text)


if __name__ == "__main__":
    main()
