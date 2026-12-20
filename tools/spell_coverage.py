"""The spell coverage report: what the simulator plays, and what it would need to play the rest.

    python dpr/tools/spell_coverage.py        writes dpr/dist/spell-coverage.md and prints a summary

Covers every spell on the real party's sheets (from the level each is taken), every spell RPGBOT's 2024 guides rate blue or green
(data/spell_plan.js), and every spell Dungeon Mister's 2024 guides score 4 or 5 out of 5 (data/ratings_dungeonmister.txt). Top (bold): RPGBOT
blue or Dungeon Mister 5/5. Each spell is: played; in a planned package (data/spell_plan.js, dpr/PACKAGES.md); not in the library; of no
combat effect; needing positions; or needing a hand entry or a review, with the library's reason. This is where packages are picked from.
"""
import datetime, json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
DPR = os.path.dirname(HERE)
ORDER = ["package", "a buff or utility", "a reaction", "needs review", "not in the library", "needs positions", "no combat effect", "played"]


def rank(cat):
    return next((i for i, p in enumerate(ORDER) if cat.startswith(p)), len(ORDER)), cat


def main():
    try: sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception: pass
    r = subprocess.run([sys.executable, os.path.join(HERE, "probe.py"), os.path.join(HERE, "spell_coverage.js")], capture_output=True, text=True, encoding="utf-8", errors="replace")
    try:
        rows = json.loads(r.stdout[r.stdout.index("["):])
    except Exception:
        print("No result:\n" + (r.stdout + r.stderr)[-2000:]); return 2
    cats = {}
    for x in rows:
        cats.setdefault(x["category"], []).append(x)
    party = [x for x in rows if x["holders"]]
    lines = [f"# Spell coverage, {datetime.date.today().isoformat()}", "",
             "What the simulator does with every spell on the real party's sheets, every spell RPGBOT's 2024 guides rate blue (best) or green (good), "
             "and every spell Dungeon Mister's 2024 guides score 4 or 5 out of 5 (\"DM <list> <score>\"). **Bold**: top in either (RPGBOT blue or Dungeon Mister 5). "
             "Made by `python dpr/tools/spell_coverage.py`; packages are picked from it (`dpr/PACKAGES.md`).", "",
             f"- Spells covered: {len(rows)} (on the party's sheets: {len(party)}; top in either: {sum(x['blue'] for x in rows)}; RPGBOT blue: {sum(x['rpgbotBlue'] for x in rows)}; Dungeon Mister 5: {sum(x['dm5'] for x in rows)}; both: {sum(x['rpgbotBlue'] and x['dm5'] for x in rows)})",
             f"- Played: {len(cats.get('played', []))}; on the party's sheets but not played: {sum(1 for x in party if x['category'] != 'played')}", ""]
    lines += ["## On the party's sheets, not played", "", "| Spell | Level | Who | Why not | Guides |", "|---|---|---|---|---|"]
    for x in sorted((x for x in party if x["category"] != "played"), key=lambda x: (rank(x["category"]), x["level"] or 0, x["name"])):
        lines.append(f"| {x['name']} | {x['level']} | {'; '.join(x['holders'])} | {x['category']} | {', '.join(x['ratings']) or '–'} |")
    lines += ["", "## Everything not played, by what it needs", ""]
    for cat in sorted((c for c in cats if c != "played"), key=rank):
        xs = sorted(cats[cat], key=lambda x: (not x["blue"], x["level"] or 0, x["name"]))
        lines += [f"### {cat} ({len(xs)})", "", "| Spell | Level | Guides | On the party's sheets | Library's note |", "|---|---|---|---|---|"]
        for x in xs:
            lines.append(f"| {'**' + x['name'] + '**' if x['blue'] else x['name']} | {x['level']} | {', '.join(x['ratings']) or '–'} | {'; '.join(x['holders']) or '–'} | {x['why'] or '–'} |")
        lines.append("")
    lines += [f"## Played ({len(cats.get('played', []))})", "", ", ".join(sorted(x["name"] for x in cats.get("played", []))), ""]
    out = os.path.join(DPR, "dist", "spell-coverage.md")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, "w", encoding="utf-8", newline="\n").write("\n".join(lines))
    print(out)
    for cat in sorted(cats, key=rank):
        print(f"  {len(cats[cat]):4d}  {cat}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
