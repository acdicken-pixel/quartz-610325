"""Generate dpr/data/subclasses.js (window.DPR_SUBCLASSES) from the local 5etools library.

Phase B of the class templates: every subclass from the agreed books (2024 Player's Handbook,
Tasha's, Xanathar's, Fizban's, Wildemount, the Sword Coast guide, Heroes of Faerun), each in its
newest printing (Adam, 28 Oct 2026: when printings conflict, the newest wins even from a book not
on the list; so a reprint in AU or RHW replaces the original). An older subclass that the 2024
Player's Handbook reprints under the same name is dropped too.

Each entry, keyed "<class>:<key>" (key = the camelCase short name, e.g. "cleric:war"):
  name, source, className
  spells   { "<subclass level gained>": [spell ids] }: always-prepared spells by class level
           (camelCase ids as in data/spells_generated.js)

Run: python dpr/tools/build_subclasses.py   (from the project folder)
"""
import glob
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "dpr", "data", "subclasses.js")
BOOKS = {"XPHB", "TCE", "XGE", "FTD", "EGW", "SCAG", "FRHoF", "EFA"}   # EFA: the 2025 Artificer's subclasses (Adam, 23 Nov 2026)
# Import P (Adam, 6 Dec 2026, OPEN_QUESTIONS.md B1-B6): Arcana Unleashed, the whole of Ravenloft: The Horrors Within, Bigby's,
# Dragonlance, the 2014 books' subclasses never reprinted (B1: Nature, Tempest, Death, Oathbreaker, ...), Van Richten's, and
# World of Warcraft's subclasses of the standard classes (B6).
BOOKS |= {"AU", "RHW", "BGG", "DSotDQ", "PHB", "DMG", "VRGR", "WoW"}
# World of Warcraft (B6): in, but apart. Its printing never replaces another book's (reprints aren't followed into it), and a
# name another book has is kept under its own key ("rogue:swashbucklerWoW").
APART = {"WoW"}
# World of Warcraft's hero classes (Import P 3f): their subclasses go on the base class (sheet.classVariant picks the hero class).
HERO = {"Death Knight": "Paladin", "Demon Hunter": "Ranger"}
# 2014 subclasses the 2024 Player's Handbook reprints under a new name, which the library doesn't mark as reprints: left out (B1
# takes in only what was never reprinted). Path of the Totem Warrior became Path of the Wild Heart.
RENAMED_2024 = {("Wizard", "Abjuration"), ("Wizard", "Divination"), ("Wizard", "Evocation"), ("Wizard", "Illusion"),
                ("Sorcerer", "Wild"), ("Monk", "Four Elements"), ("Barbarian", "Totem Warrior")}


def camel(name):
    words = re.sub(r"[^A-Za-z0-9 ]", "", name.replace("-", " ").replace("/", " ")).split()
    return words[0].lower() + "".join(w[:1].upper() + w[1:] for w in words[1:]) if words else ""


def spell_id(ref):
    return camel(ref.split("|")[0].split("#")[0])


def main():
    out = {}
    for f in sorted(glob.glob(os.path.join(ROOT, "data", "class", "class-*.json"))):
        d = json.load(open(f, encoding="utf8"))
        # The 2024 classes' subclasses; the Artificer's from its 2025 class (Eberron: Forge of the Artificer, and the Reanimator in
        # Ravenloft: The Horrors Within), not the Tasha's printings.
        subs = [s for s in d.get("subclass", []) if (s.get("classSource") == "XPHB" and s["className"] != "Artificer")
                or (s["className"] == "Artificer" and s.get("classSource") == "EFA" and s["source"] in ("EFA", "RHW"))
                or (s["className"] in HERO and s.get("classSource") == "WoW" and s["source"] == "WoW")]
        by_ref = {f"{s['shortName']}|{s['className']}|{s.get('classSource', 'XPHB')}|{s['source']}": s for s in subs}
        for s in subs:
            # RHW (Ravenloft: The Horrors Within): the Artificer's Reanimator, and the Bard's College of Spirits (the import's build 38;
            # Adam, 30 Nov 2026: "New books: add them"). Its other subclasses weren't asked for.
            if s["source"] not in BOOKS or (s["source"] == "PHB" and (s["className"], s["shortName"]) in RENAMED_2024):
                continue
            # Follow reprints to the newest printing (a reprint's own reprint too).
            while s.get("reprintedAs"):
                nxt = by_ref.get(s["reprintedAs"][0])
                if not nxt or nxt["source"] in APART:
                    break
                s = nxt
            # The 2024 Player's Handbook has it under the same name, or the same first word (Aberrant Mind →
            # Aberrant, Clockwork Soul → Clockwork); "Wild" is shared by two different Barbarian paths.
            first = s["shortName"].split()[0]
            if s["source"] not in ("XPHB",) + tuple(APART) and any(x["source"] == "XPHB" and (x["shortName"] == s["shortName"] or (first != "Wild" and x["shortName"].split()[0] == first)) for x in subs):
                continue
            key = f"{HERO.get(s['className'], s['className']).lower()}:{camel(s['shortName'])}"
            if s["source"] in APART and any(x["source"] not in APART and x["shortName"] == s["shortName"] for x in subs):
                key += s["source"]
            spells = {}
            # A legacy subclass keeps its spell list on its 2014-class copy; its level 1-2 spells arrive at 3.
            blocks = s.get("additionalSpells") or next((x.get("additionalSpells") for x in d["subclass"] if x["shortName"] == s["shortName"]
                                                        and x["source"] == s["source"] and x.get("classSource") == "PHB"), None) or []
            # "prepared" (always prepared) and "known" (a legacy Ranger subclass's "you learn": Horizon
            # Walker Magic, Fey Wanderer Spells); a level may hold { "daily": { "1e": [...] } } (College
            # of the Moon's Moonbeam). Choices ({ "choose": ... }) are left to the sheet.
            def flat_ids(v):
                if isinstance(v, str):
                    return [v]
                if isinstance(v, list):
                    return [y for x in v for y in flat_ids(x)]
                if isinstance(v, dict) and "choose" not in v:
                    return [y for x in v.values() for y in flat_ids(x)]
                return []
            # "known" for Rangers (batch 2) and Warlocks and Sorcerers (batch 3); other classes' lists wait for
            # their batch. Named alternative blocks (Divine Soul's affinities, the Genie's kinds): the first
            # block's known spells (the default), every block's expanded list.
            # "expanded" (a legacy Warlock patron's list, Divine Soul's Cleric spells): spells the build check
            # allows, not always prepared: expanded (ids) and expandedClasses (whole class lists).
            expanded, expanded_classes = [], []
            known_ok = s["className"] in ("Ranger", "Warlock", "Sorcerer", "Demon Hunter")
            for bi, block in enumerate(blocks):
                for kind in ("prepared", "known") if known_ok else ("prepared",):
                    if kind == "known" and bi > 0 and block.get("name"):
                        continue
                    for lvl, ids in (block.get(kind) or {}).items():
                        lvl = str(max(3, int(lvl))) if lvl.isdigit() else lvl
                        spells.setdefault(lvl, []).extend(spell_id(x) for x in flat_ids(ids) if "=" not in x)
                if s["className"] in ("Warlock", "Sorcerer"):
                    for ids in (block.get("expanded") or {}).values():
                        for x in ids if isinstance(ids, list) else [ids]:
                            if isinstance(x, dict) and "all" in x:
                                m = re.search(r"class=(\w+)", x["all"])
                                if m and m.group(1).lower() not in expanded_classes:
                                    expanded_classes.append(m.group(1).lower())
                            elif isinstance(x, str):
                                expanded.append(spell_id(x))
            # Named alternative "prepared" blocks (the Vestige Patron's four domains; Import P 3a, Adam 6 Dec 2026: "a character sheet option"):
            # each block's own list in spellsBy, picked by the sheet field choiceField; spells holds only the first block's.
            named = [b for b in blocks if b.get("name") and b.get("prepared")]
            spells_by = None
            # Circle of the Land keeps its merged list: its lands are chosen in builds/subclasses.js (LANDS, sheet landType).
            if len(named) > 1 and s["shortName"] != "Land":
                spells_by = {}
                for b in named:
                    per = {}
                    for lvl, ids in b["prepared"].items():
                        lvl = str(max(3, int(lvl))) if lvl.isdigit() else lvl
                        per.setdefault(lvl, []).extend(spell_id(x) for x in flat_ids(ids) if "=" not in x)
                    spells_by[camel(b["name"].split()[0])] = per
                spells = dict(next(iter(spells_by.values())))
            out[key] = {"name": s["name"], "source": s["source"], "className": s["className"], "spells": spells}
            if spells_by:
                out[key]["spellsBy"] = spells_by
                out[key]["choiceField"] = camel(s["shortName"]) + "Spells"
            if expanded:
                out[key]["expanded"] = sorted(set(expanded))
            if expanded_classes:
                out[key]["expandedClasses"] = expanded_classes
    with open(OUT, "w", encoding="utf8") as f:
        f.write("// Generated by dpr/tools/build_subclasses.py from the local 5etools library. Don't edit by hand.\n")
        f.write("window.DPR_SUBCLASSES = " + json.dumps(out, ensure_ascii=False, sort_keys=True) + ";\n")
    print(len(out), "subclasses:", ", ".join(sorted(out)))


if __name__ == "__main__":
    main()
