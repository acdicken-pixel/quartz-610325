"""Writes imports/consensus_runs/cells.json: the broader consensus matrix's cells (imports/AB_LEVEL_UP_TEST_PLAN.md 8b).

    python dpr/tools/consensus_cells.py

A cell is one advisor run: a template (or a variant of it: another weapon style, the main ability even instead of odd) going to a level,
with partners, a day and enemies. claims: what the guides say, checked by tools/consensus_report.py besides the Dungeon Mister feat
ratings (imports/consensus_runs/guide_ratings.json). A claim: { kind: "top"|"above"|"notBottom", keys: [option keys], than: [keys],
quarter: 0.25, source }.
"""
import json, os, sys

DPR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(DPR, "imports", "consensus_runs", "cells.json")

# Partners without overlap (the 10 Dec re-test): two front-liners and two strikers that don't cast control, the member's own class left out.
NO_OVERLAP = ["yard-fighter", "yard-paladin", "tpl-rogue-feats", "tpl-ranger-feats"]
YARD = ["yard-fighter", "yard-paladin", "yard-wizard", "yard-bard"]
PAIR = ["yard-fighter"]

def partners(base, which="noOverlap"):
    pool = {"noOverlap": NO_OVERLAP, "yard": YARD, "pair": PAIR}[which]
    cls = base.split("-")[1]
    out = [p for p in pool if p.split("-")[1] != cls]
    for extra in ["yard-wizard", "yard-bard", "yard-fighter"]:
        if len(out) >= len(pool):
            break
        if extra not in out and extra.split("-")[1] != cls:
            out.append(extra)
    return out[:len(pool)]

MAIN = {"fighter": "str", "barbarian": "str", "paladin": "str", "ranger": "dex", "rogue": "dex", "monk": "dex", "warlock": "cha",
        "sorcerer": "cha", "bard": "cha", "wizard": "int", "cleric": "wis", "druid": "wis"}

def even(cls, main=None):
    m = main or MAIN[cls]
    return {"abilities": {m: -1, "con": 1}, "label": f"{m.upper()} 16"}

STYLED = {"fighter", "paladin", "ranger"}   # the classes with a Fighting Style feature (a Barbarian or Rogue has none)
RANGED = {"longbow", "handCrossbow", "shortbow"}

def claim(kind, keys, than=None, quarter=0.25, source=""):
    c = {"kind": kind, "keys": keys, "quarter": quarter, "source": source}
    if than:
        c["than"] = than
    return c

STYLES = {
    "greatsword": {"weapon": "greatsword", "fightingStyle": "greatWeaponFighting", "label": "greatsword"},
    "greataxe": {"weapon": "greataxe", "label": "greataxe"},
    "glaive": {"weapon": "glaive", "fightingStyle": "greatWeaponFighting", "label": "glaive"},
    "shield": {"weapon": "longsword", "shield": True, "fightingStyle": "dueling", "label": "longsword and shield"},
    "dual": {"weapon": "scimitar", "offhand": "shortsword", "fightingStyle": "twoWeaponFighting", "label": "scimitar and shortsword"},
    "longbow": {"weapon": "longbow", "fightingStyle": "archery", "label": "longbow"},
    "handCrossbow": {"weapon": "handCrossbow", "fightingStyle": "archery", "label": "hand crossbow"},
    "shortbow": {"weapon": "shortbow", "label": "shortbow"},
    "rapier": {"weapon": "rapier", "label": "rapier"},
}
# The feats each style's guides name (RPGBOT and Dungeon Mister 2024 weapon-feat notes; the 2024 PHB feat texts).
STYLE_FEATS = {
    "greatsword": ["feat:greatWeaponMaster"], "greataxe": ["feat:greatWeaponMaster"], "glaive": ["feat:polearmMaster", "feat:greatWeaponMaster"],
    "shield": ["feat:shieldMaster"], "dual": ["feat:dualWielder"], "longbow": ["feat:sharpshooter"], "handCrossbow": ["feat:crossbowExpert"],
    "shortbow": ["feat:sharpshooter"], "rapier": [],
}
# Package AI (AI1, 15 Dec 2026; Adam: "Rule for all"; imports/AI_CLAIMS_RULINGS.md): a feat claim stands only when Dungeon Mister rates the
# feat 4-5 for the class and RPGBOT is positive about it for that build. These pass; the rest (Crossbow Expert, Sharpshooter, Dual Wielder
# on every class here, War Caster on the Sorcerer) are dropped, and the main ability +2 takes their place where the guides name it (AI2).
BACKED = {("barbarian", "feat:greatWeaponMaster"), ("barbarian", "feat:polearmMaster"), ("fighter", "feat:greatWeaponMaster"),
          ("fighter", "feat:polearmMaster"), ("fighter", "feat:shieldMaster"), ("paladin", "feat:greatWeaponMaster"), ("paladin", "feat:shieldMaster"),
          ("wizard", "feat:warCaster"), ("bard", "feat:warCaster"), ("cleric", "feat:warCaster"), ("druid", "feat:warCaster")}
def backed(cls, keys):
    return [k for k in keys if not k.startswith("feat:") or (cls, k) in BACKED]

# AI7 (15 Dec 2026; Adam: "Correct the shield master claim"): a level-4 style-feat claim is dropped when the template's own level-4 feat is a
# general feat (no weapon style's) that Dungeon Mister rates higher for the class: the shield Paladin plans Sentinel (5/5) at 4,
# Shield Master is 4/5, and replacing Sentinel costs its reaction attacks whatever comes in.
import re as _re
_SHEETS = open(os.path.join(DPR, "builds", "sheets.js"), encoding="utf-8").read()
_RATINGS = json.load(open(os.path.join(DPR, "imports", "consensus_runs", "guide_ratings.json"), encoding="utf-8"))["classes"]
_STYLE_ONLY = {f for fs in STYLE_FEATS.values() for f in fs}
def words(key):
    return _re.sub(r"(?<!^)([A-Z])", r" \1", key.split(":", 1)[1]).lower()
def plan_holds_better(cls, feats):
    m = _re.search(cls + r': \{ originFeat[^\n]*?asi: \{ 4: \{ feat: "(\w+)"', _SHEETS)
    if not m or f"feat:{m.group(1)}" in _STYLE_ONLY:
        return False
    r = _RATINGS.get(cls, {})
    return all((r.get(words("feat:" + m.group(1))) or 0) > (r.get(words(f)) or 0) for f in feats)

# The feats the template's plan has taken before a level (builds/sheets.js FEAT_PLANS), and the ASI keys that raise an ability.
def plan_feats(cls, level):
    m = _re.search(cls + r": \{ originFeat[^\n]*?asi: \{([^\n]*)", _SHEETS)
    return {f"feat:{f}" for lv, f in _re.findall(r"(\d+): \{ feat: \"(\w+)\"", m.group(1) if m else "") if int(lv) < level}
ABIL = ["str", "dex", "con", "int", "wis", "cha"]
def raises(main):
    return [f"asi:{main}2"] + [f"asi:{main}1{o}1" for o in ABIL if o != main] + [f"asi:{o}1{main}1" for o in ABIL if o != main]

cells = []

def add(bench, base, level, variant=None, style=None, parity="odd", partners_of="noOverlap", day="standard", enemies="mixed", claims=None, note="", dips=False, on=0, classes=None):
    cls = base.split("-")[1]
    v = None
    tag = []
    # classes {level: class} (package AI, AI5): the sheet's class at those levels, the plan's own after them (tools/consensus_cell.js).
    if classes:
        v = {"classes": classes, "label": " / ".join(f"{c} at {l}" for l, c in classes.items())}
        tag.append("-".join(f"{c}{l}" for l, c in classes.items()))
    main = MAIN[cls]
    if style:
        v = dict(STYLES[style])
        if cls not in STYLED:
            v.pop("fightingStyle", None)
        # A STR class with a ranged weapon fights with DEX: its STR and DEX swapped (11 Dec 2026: a longbow Fighter on DEX 8 was no test).
        if style in RANGED and main == "str":
            v["swap"] = ["str", "dex"]
            main = "dex"
        tag.append(style)
    if parity == "even":
        e = even(cls, main)
        v = dict(v or {}, abilities=e["abilities"])
        tag.append("even")
    if v:
        v["id"] = f"mx-{cls}-{'-'.join(tag)}"
        v["main"] = main
        v["label"] = ", ".join(([STYLES[style]["label"]] if style else []) + ([even(cls, main)["label"]] if parity == "even" else []) + ([v["label"]] if classes else []))
    cid = f"{bench}-{cls}-{'-'.join(tag) or 'base'}-L{level}" + (f"-on{on}" if on else "") + ("" if partners_of == "noOverlap" else f"-{partners_of}") + ("" if day == "standard" else f"-{day}") + ("" if enemies == "mixed" else f"-{enemies}")
    cells.append({"id": cid, "bench": bench, "base": base, "variant": v, "partners": partners(base, partners_of), "level": level, "day": day, "enemies": enemies,
                  "flags": {"guides": False, "dips": dips, "weapons": False, "noItems": False, "on": on}, "claims": claims or [], "note": note})

def martial(bench, base, styles):
    for st in styles:
        feats = backed(base.split("-")[1], STYLE_FEATS[st])
        main = "dex" if st in RANGED or MAIN[base.split("-")[1]] == "dex" else MAIN[base.split("-")[1]]
        for parity in ("odd", "even"):
            cl = [claim("top", feats, source="the style's feat (RPGBOT, Dungeon Mister 2024)")] if feats and not plan_holds_better(base.split("-")[1], feats) else []
            if parity == "even":
                cl.append(claim("top", [f"asi:{main}2"], source="max the main ability at an even score (RPGBOT 2024)"))
            add(bench, base, 4, style=st, parity=parity, claims=cl)
        # At 8: the style feat if the plan hasn't taken it by then; else raising the main ability (+2, or +1 to the cap of 20), which is
        # what the plan's own level-8 pick is (18 Dec 2026: a feat the plan took at 4 or 6 read "not offered" at 8 and tested nothing).
        left = [f for f in feats if f not in plan_feats(base.split("-")[1], 8)]
        add(bench, base, 8, style=st, claims=[claim("top", left, quarter=0.33, source="the style's feat (RPGBOT 2024)") if left else
                                               claim("top", raises(main), quarter=0.33, source="RPGBOT 2024: raise the main ability (+2, or +1 to 20)")])

# X1-X6: martials by weapon style.
martial("X1", "tpl-fighter-feats", ["greatsword", "glaive", "shield", "dual", "longbow"])
martial("X2", "tpl-barbarian-feats", ["greataxe", "glaive", "dual"])
martial("X3", "tpl-paladin-feats", ["greatsword", "shield", "longbow"])
martial("X4", "tpl-ranger-feats", ["longbow", "handCrossbow", "dual"])
martial("X5", "tpl-rogue-feats", ["rapier", "shortbow", "handCrossbow"])
for parity in ("odd", "even"):
    add("X6", "tpl-monk-feats", 4, parity=parity, claims=[claim("top", ["asi:dex2", "asi:dex1wis1", "asi:wis2"], source="RPGBOT 2024 Monk")])
add("X6", "tpl-monk-feats", 8, claims=[claim("top", ["asi:dex2", "asi:dex1wis1", "asi:wis2"], quarter=0.33, source="RPGBOT 2024 Monk")])

# X7-X10: casters. ASIs at 4 (odd and even) and 8; new spell levels at 5 and 9.
CASTERS = {
    "X7": ("tpl-warlock-feats", [claim("top", ["asi:cha2"], source="RPGBOT 2024 Warlock"), claim("above", ["asi:cha2"], ["feat:spellSniper"], source="RPGBOT 2024 Warlock; Dungeon Mister Spell Sniper 3/5")]),
    "X8w": ("tpl-wizard-feats", [claim("top", ["asi:int2", "feat:warCaster"], source="RPGBOT 2024 Wizard")]),
    "X8s": ("tpl-sorcerer-feats", [claim("top", ["asi:cha2"], source="RPGBOT 2024 Sorcerer (AI1: War Caster dropped)")]),
    "X9c": ("tpl-cleric-feats", [claim("top", ["asi:wis2", "feat:warCaster"], source="RPGBOT 2024 Cleric")]),
    "X9d": ("tpl-druid-feats", [claim("top", ["asi:wis2", "feat:warCaster"], source="RPGBOT 2024 Druid")]),
    "X10": ("tpl-bard-feats", [claim("top", ["asi:cha2", "feat:warCaster"], source="RPGBOT 2024 Bard")]),
}
SPELLS = {
    "X8w": [claim("top", ["spell:fireball", "spell:hypnoticPattern"], quarter=0.33, source="RPGBOT / Dungeon Mister 2024 Wizard spells (C11)")],
    "X8s": [claim("top", ["spell:fireball", "spell:hypnoticPattern"], quarter=0.33, source="RPGBOT 2024 Sorcerer spells")],
    "X9c": [claim("top", ["spell:spiritGuardians"], quarter=0.33, source="RPGBOT 2024 Cleric spells (C12)")],
    "X9d": [claim("top", ["spell:conjureAnimals", "spell:callLightning", "spell:plantGrowth"], quarter=0.33, source="RPGBOT 2024 Druid spells")],
    "X10": [claim("top", ["spell:hypnoticPattern"], quarter=0.33, source="Dungeon Mister 2024 Bard spells (C13)")],
    "X7": [claim("top", ["spell:hungerOfHadar", "spell:counterspell", "spell:fly"], quarter=0.33, source="RPGBOT 2024 Warlock spells")],
}
for bench, (base, asi_claims) in CASTERS.items():
    for parity in ("odd", "even"):
        # An odd score: the half-feat ties +2, so the top claim is the feat; with no backed feat (AI1), none (AI2: +2 at an odd score isn't a pick).
        odd_feats = [k for k in asi_claims[0]["keys"] if k.startswith("feat:")]
        if bench == "X7":
            odd_feats = asi_claims[0]["keys"]   # the Warlock's claims are about CHA itself (RPGBOT: CHA first), kept as they were
        # 18 Dec 2026: no "above" claim at an odd score. Spell Sniper is a half-feat (+1 CHA), which ties +2 CHA there, so "+2 CHA above
        # Spell Sniper" isn't what the guides say at odd CHA.
        add(bench, base, 4, parity=parity, claims=asi_claims if parity == "even" else [c for c in asi_claims if c["kind"] == "notBottom"] + ([claim("top", odd_feats, source=asi_claims[0]["source"] + " (odd: the half-feat ties +2)")] if odd_feats else []))
    add(bench, base, 8, claims=[dict(asi_claims[0], quarter=0.33)])
    add(bench, base, 5, claims=SPELLS[bench])
    add(bench, base, 9, note="report only: no sourced claim for 5th-level spells yet; the feat ratings don't apply")

# The scenario axes on a few benchmarks: the party, the day, the enemies.
for base, level, cl in [("tpl-wizard-feats", 5, SPELLS["X8w"]), ("tpl-cleric-feats", 5, SPELLS["X9c"]), ("tpl-fighter-feats", 4, [claim("top", ["feat:polearmMaster", "feat:greatWeaponMaster"])])]:
    bench = "XS"
    for p in ("yard", "pair"):
        add(bench, base, level, partners_of=p, claims=cl)
    for d in ("nova", "long"):
        add(bench, base, level, day=d, claims=cl)
    for e in ("horde", "solo"):
        # AI4: no Spirit Guardians claim against one enemy that drops in a round or two.
        add(bench, base, level, enemies=e, claims=[] if e == "solo" and base == "tpl-cleric-feats" else cl)

# X12: dips (12 Dec 2026, Adam: "Yes, add the X12 dips cells"; the test plan's X12 and C17, C18, C20, C21). "Try new classes" on; each
# played some levels on as well (flags.on), since a dip's cost shows later. "plan" is the sheet's own pick; "class:*" every class offered.
for on in (2, 4):
    add("X12", "tpl-wizard-feats", 2, dips=True, on=on, claims=[claim("top", ["class:fighter"], quarter=0.75, source="RPGBOT 2024 multiclassing: Fighter 1 a strong dip for a Wizard (armour, shield) (C17)")])
    add("X12", "tpl-sorcerer-feats", 2, dips=True, on=on, note="report only (AI5): a one-level Warlock dip; RPGBOT recommends two")
    add("X12", "tpl-bard-feats", 2, dips=True, on=on, note="report only: Warlock dips for a Bard (Hexblade, Eldritch Blast)")
# AI5 (15 Dec 2026): the Sorlock's second Warlock level. Sorcerer 1 / Warlock 1 at 2; at 3, Warlock 2 (Eldritch Blast with Agonizing Blast,
# RPGBOT) above Sorcerer 2, played one and three levels on.
# 18 Dec 2026: the claim on the one-level-on cell only. Three levels on (6) the dip leaves Sorcerer 4, with no 3rd-level slots and so no
# Fireball; RPGBOT itself notes that staying Sorcerer gets higher slots sooner, so that cell is report only.
for on in (1, 3):
    add("X12", "tpl-sorcerer-feats", 3, dips=True, on=on, classes={"2": "warlock"},
        claims=[claim("above", ["class:warlock"], ["plan"], source="RPGBOT 2024 Sorcerer: two Warlock levels for Eldritch Blast and Agonizing Blast (AI5)")] if on == 1 else [],
        note="" if on == 1 else "report only: three levels on, the dip delays 3rd-level slots (Fireball), a cost RPGBOT notes")
add("X12", "tpl-paladin-feats", 6, dips=True, on=2, note="report only: the Paladin / Warlock dip after Extra Attack")
# Never dip before Extra Attack or 3rd-level spells (both at 5): played one level on, at 5, the plan above every class.
add("X12", "tpl-fighter-feats", 4, dips=True, on=1, claims=[claim("above", ["plan"], ["class:*"], source="RPGBOT 2024 multiclassing: a martial never dips before Extra Attack (C20)")])
add("X12", "tpl-wizard-feats", 4, dips=True, on=1, claims=[claim("above", ["plan"], ["class:*"], source="RPGBOT 2024 multiclassing: a full caster's dip before 5 delays 3rd-level spells (C21)")])
add("X12", "tpl-fighter-feats", 6, dips=True, on=2, note="report only: the Fighter's dips after Extra Attack, against its 4")

# The scenario axes' reference: the Fighter at 4 on the standard day (the Wizard's and Cleric's are their X8w / X9c cells).
add("XS", "tpl-fighter-feats", 4, claims=[claim("top", ["feat:polearmMaster", "feat:greatWeaponMaster"])])

# NZ: the noise check (11 Dec 2026). Cells that should give the same answer: the same cell twice (repeatable?), the partners in another
# seat order, and the template through the variant path unchanged. Their option scores' differences are the run-to-run noise.
# Off by default since 12 Dec 2026 (Adam: "Let's cut the repeat cells. We can do a random spot check on this in the future"):
# the 12 Dec matrix found a re-run identical and re-seating within 0.10. --noise adds them back for a spot check.
for tag, reorder, nullv in ([] if "--noise" not in sys.argv else [("a", False, False), ("b", False, False), ("order", True, False), ("null", False, True)]):
    for base, level in [("tpl-fighter-feats", 4), ("tpl-wizard-feats", 5), ("tpl-cleric-feats", 4)]:
        cls = base.split("-")[1]
        ps = partners(base)
        cells.append({"id": f"NZ-{cls}-L{level}-{tag}", "bench": "NZ", "base": base,
                      "variant": {"id": f"mx-{cls}-null", "label": "unchanged"} if nullv else None,
                      "partners": list(reversed(ps)) if reorder else ps, "level": level, "day": "standard", "enemies": "mixed",
                      "flags": {"guides": False, "dips": False, "weapons": False, "noItems": False}, "claims": [], "note": "noise check"})

with open(OUT, "w", encoding="utf-8") as f:
    json.dump({"made": "tools/consensus_cells.py", "cells": cells}, f, indent=1)
print(len(cells), "cells")
