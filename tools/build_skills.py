"""Generate dpr/data/skills.js (window.DPR_SKILLS) from the local 5etools library.

    python dpr/tools/build_skills.py

Where a character's skills, tools, senses and speeds come from (skills package, Adam 5 Dec 2026; OPEN_QUESTIONS.md R1-R8):
  skills       { id: { name, ability } }: the 18 skills (2024 Player's Handbook).
  classes      { class: { choose: { count, from }, multiclass: { count, from } | null, tools: [..] } }: the 2024 classes'
               level 1 skill choice, and the one a multiclass into it gets.
  backgrounds  { id: { skills: [..], tools: [..] } }: the 2024-style backgrounds (as data/backgrounds.js), newest printing.
  species      { id: { name, source, skills: [..] | { choose: { count, from } } | { any: n }, darkvision, speed: { walk, fly, swim, climb } } }
  feats        { id: { skills, expertise, tools, any } }: feats that give skills, expertise or tools (as given in the data).
  rituals      [spell ids]: spells with the ritual tag (any printing).
  socialDC     [DC at level 1, ..., 20]: the 2024 Influence action's DC, 15 or the monster's Intelligence score, whichever is higher
               (R5, revised): the median Intelligence of the monster books' monsters that speak a language, at the level's target CR
               (data/assumptions.json), rounded.
Class features that give skills or expertise (Expertise, Jack of All Trades, Reliable Talent, Deft Explorer, ...) are written by
hand in builds/skills.js. Ids: camelCase of the name, as the other generated files.
"""
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
DPR = os.path.dirname(HERE)
ROOT = os.path.dirname(DPR)
OUT = os.path.join(DPR, "data", "skills.js")
CLASSES = ["artificer", "barbarian", "bard", "cleric", "druid", "fighter", "monk", "paladin", "ranger", "rogue", "sorcerer", "warlock", "wizard"]
SKILLS = {"acrobatics": "dex", "animal handling": "wis", "arcana": "int", "athletics": "str", "deception": "cha", "history": "int",
          "insight": "wis", "intimidation": "cha", "investigation": "int", "medicine": "wis", "nature": "int", "perception": "wis",
          "performance": "cha", "persuasion": "cha", "religion": "int", "sleight of hand": "dex", "stealth": "dex", "survival": "wis"}


# World of Warcraft (Adam, 6 Dec 2026, ruling B6): its content is in but apart; its printing of a name another book has (its
# Human, Dwarf, Elf, ...) never replaces that one: it's kept under the name with "WoW" on the end.
APART = {"WoW"}
def apart_key(key, source): return key + source if source in APART else key


def camel(s):
    words = re.sub(r"[^A-Za-z0-9 ]+", " ", s).split()
    return (words[0].lower() + "".join(w[:1].upper() + w[1:].lower() for w in words[1:])) if words else ""


def load(*path):
    return json.load(open(os.path.join(ROOT, "data", *path), encoding="utf8"))


def resolved(rows):
    """5etools `_copy` rows take the copied row's fields first (their `_mod` text changes aren't needed here): the LFL Elf is
    the 2024 Elf with another lineage table, so it keeps Keen Senses and darkvision."""
    by = {(r["name"], r["source"]): r for r in rows}

    def one(r, depth=0):
        c = r.get("_copy")
        if not c or depth > 5:
            return r
        base = by.get((c["name"], c["source"]))
        return dict(one(base, depth + 1), **{k: v for k, v in r.items() if k != "_copy"}) if base else r
    return [one(r) for r in rows]


def skill_list(entries):
    """5etools skillProficiencies → a list of fixed ids, { choose: { count, from } }, or { any: n } (the first entry: a sheet takes one option)."""
    if not entries:
        return []
    e = entries[0]
    fixed = [camel(k) for k, v in e.items() if k in SKILLS and v is True]
    if "choose" in e:
        c = e["choose"]
        return {"fixed": fixed, "choose": {"count": c.get("count", 1), "from": [camel(x) for x in c["from"]]}} if fixed else {"choose": {"count": c.get("count", 1), "from": [camel(x) for x in c["from"]]}}
    if "any" in e:
        # A free choice of any skills (the 2024 Bard's three) reads as a choice from all 18.
        any_ = {"choose": {"count": e["any"], "from": [camel(x) for x in SKILLS]}}
        return dict(any_, fixed=fixed) if fixed else any_
    return fixed


def tool_list(entries):
    if not entries:
        return []
    e = entries[0]
    out = [k for k, v in e.items() if v is True]
    if "choose" in e:
        out.append({"choose": e["choose"]})
    if "any" in e or "anyArtisansTool" in e or "anyMusicalInstrument" in e:
        out.append({k: v for k, v in e.items() if k.startswith("any")})
    return out


def main():
    books = {b["id"]: b.get("published", "") for b in load("books.json")["book"]}
    out = {"skills": {camel(k): {"name": " ".join(w.capitalize() if w != "of" else w for w in k.split()), "ability": a} for k, a in SKILLS.items()},
           "classes": {}, "backgrounds": {}, "species": {}, "feats": {}}
    for c in CLASSES:
        d = load("class", f"class-{c}.json")
        rows = [k for k in d["class"] if k["source"] in ("XPHB", "EFA")] or d["class"]
        k = max(rows, key=lambda r: books.get(r["source"], ""))
        sp = k.get("startingProficiencies", {})
        mc = (k.get("multiclassing") or {}).get("proficienciesGained") or {}
        out["classes"][c] = {"source": k["source"], "choose": skill_list(sp.get("skills")).get("choose") if isinstance(skill_list(sp.get("skills")), dict) else None,
                             "multiclass": (skill_list(mc.get("skills")) or {}).get("choose") if isinstance(skill_list(mc.get("skills")), dict) else None,
                             "tools": tool_list(sp.get("toolProficiencies"))}
    # Backgrounds: the 2024-style ones (ability scores and an Origin feat), newest printing (as build_backgrounds.py).
    seen = {}
    # Older (2014-style) backgrounds too (Import P, B4): after the 2024 ones, so a 2024 printing of a name wins.
    rows = resolved(load("backgrounds.json")["background"])
    new_style = [b for b in rows if b.get("ability") and b.get("feats")]
    old_style = [b for b in rows if not (b.get("ability") and b.get("feats")) and not b.get("reprintedAs") and not b["source"].startswith(("PS", "UA")) and b["source"] in books]
    new_keys = {camel(b["name"]) for b in new_style}
    for b in new_style + [b for b in old_style if camel(b["name"]) not in new_keys]:
        key, pub = camel(b["name"]), books.get(b["source"], "")
        if key in seen and seen[key] >= pub:
            continue
        seen[key] = pub
        out["backgrounds"][key] = {"skills": skill_list(b.get("skillProficiencies")), "tools": tool_list(b.get("toolProficiencies"))}
    # Species: every one, newest printing of a name.
    seen = {}
    for r in resolved(load("races.json")["race"]):
        key, pub = apart_key(camel(r["name"]), r["source"]), books.get(r["source"], "")
        if key in seen and seen[key] >= pub:
            continue
        seen[key] = pub
        sp = r.get("speed", 30)
        # A climb, swim or fly speed given as true equals the walking speed (5etools' shorthand).
        walk = sp if isinstance(sp, int) else sp.get("walk", 30)
        speed = {"walk": sp} if isinstance(sp, int) else {k: (walk if v is True else v if isinstance(v, int) else (v or {}).get("number", walk)) for k, v in sp.items() if k in ("walk", "fly", "swim", "climb")}
        out["species"][key] = {"name": r["name"], "source": r["source"], "skills": skill_list(r.get("skillProficiencies")), "darkvision": r.get("darkvision") or 0,
                               "speed": speed}
    # Feats that give skills, expertise or tools.
    seen = {}
    for f in resolved(load("feats.json")["feat"]):
        key, pub = camel(f["name"]), books.get(f["source"], "")
        if not (f.get("skillProficiencies") or f.get("expertise") or f.get("skillToolLanguageProficiencies") or f.get("toolProficiencies")):
            continue
        if key in seen and seen[key] >= pub:
            continue
        seen[key] = pub
        row = {"source": f["source"]}
        if f.get("skillProficiencies"):
            row["skills"] = skill_list(f["skillProficiencies"])
        if f.get("expertise"):
            row["expertise"] = f["expertise"][0]
        if f.get("toolProficiencies"):
            row["tools"] = tool_list(f["toolProficiencies"])
        if f.get("skillToolLanguageProficiencies"):
            row["any"] = f["skillToolLanguageProficiencies"][0]
        out["feats"][key] = row
    rituals = set()
    for fn in os.listdir(os.path.join(ROOT, "data", "spells")):
        if fn.startswith("spells-") and fn.endswith(".json"):
            for s in load("spells", fn).get("spell", []):
                if (s.get("meta") or {}).get("ritual"):
                    rituals.add(camel(s["name"]))
    out["rituals"] = sorted(rituals)
    # The Influence DC by level: monsters that speak a language (an Influence check needs a monster that understands you).
    books_m = {"MM", "XMM", "MPMM", "VGM", "MTF", "FTD", "BGG", "BAM", "MPP", "BMT", "MOT"}   # as tools/build_assumptions.py
    ints = {}
    for fn in os.listdir(os.path.join(ROOT, "data", "bestiary")):
        if not (fn.startswith("bestiary-") and fn.endswith(".json")):
            continue
        for m in load("bestiary", fn).get("monster", []):
            if m.get("source") not in books_m or "_copy" in m or not m.get("languages") or not isinstance(m.get("int"), int):
                continue
            cr = m.get("cr")
            cr = cr.get("cr") if isinstance(cr, dict) else cr
            try:
                num, _, den = str(cr).partition("/")
                crv = float(num) / float(den or 1)
            except ValueError:
                continue
            ints.setdefault(crv, []).append(m["int"])
    rows = json.load(open(os.path.join(DPR, "data", "assumptions.json"), encoding="utf8"))["pools"]["monsterBooks"]["byLevel"]

    def med(xs):
        xs = sorted(xs)
        return xs[len(xs) // 2] if len(xs) % 2 else (xs[len(xs) // 2 - 1] + xs[len(xs) // 2]) / 2
    # The target CR with its neighbours (one CR either side): above CR 12 a single CR has only 9-30 such monsters.
    def at(r):
        c = float(r["targetCR"])
        near = [x for cr, xs in ints.items() if abs(cr - c) <= 1 and cr >= 1 for x in xs]
        return near or [10]
    out["socialDC"] = [max(15, round(med(at(r)))) for r in rows]
    out["socialInt"] = [{"cr": r["targetCR"], "n": len(at(r)), "median": med(at(r))} for r in rows]
    with open(OUT, "w", encoding="utf8", newline="\r\n") as fh:
        fh.write("// Generated by dpr/tools/build_skills.py from the local 5etools library. Don't edit by hand.\n")
        fh.write("window.DPR_SKILLS = " + json.dumps(out, ensure_ascii=False, sort_keys=True) + ";\n")
    print(f"{len(out['skills'])} skills, {len(out['classes'])} classes, {len(out['backgrounds'])} backgrounds, {len(out['species'])} species, {len(out['feats'])} feats, {len(out['rituals'])} rituals")
    print("Influence DC by level: " + ", ".join(f"{i + 1}: {dc} (CR {x['cr']}, {x['n']} monsters, median INT {x['median']})" for i, (dc, x) in enumerate(zip(out['socialDC'], out['socialInt']))))


if __name__ == "__main__":
    main()
