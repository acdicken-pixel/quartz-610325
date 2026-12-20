"""Build DPR benchmark assumptions from the local 5etools bestiary.

Usage (from the project root):
    python dpr/tools/build_assumptions.py

Writes dpr/data/assumptions.json and dpr/data/assumptions.js (the same data as a
JS global so the HTML pages work straight from file:// without a server).

Monster pool ("mixed" 2014 + 2024): every official monster, minus any stat block
that has been reprinted (reprintedAs), so a creature appears once in its newest
version. "_copy" entries are resolved against their base stat block.
"""
import monster_mods
import glob
import json
import os
import re
import statistics
from collections import defaultdict

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
BESTIARY = os.path.join(ROOT, "data", "bestiary")
OUT_DIR = os.path.join(ROOT, "dpr", "data")

ABILS = ["str", "dex", "con", "int", "wis", "cha"]

# Dedicated monster books. Adventure-module monsters skew toward named one-offs.
MONSTER_BOOKS = {"MM", "XMM", "MPMM", "VGM", "MTF", "FTD", "BGG", "BAM", "MPP", "BMT", "MOT",
                 # Package T, M1 (Adam, 8 Dec 2026): the other official books with a bestiary (not adventures, WoW, Plane Shift, the
                 # PHB/DMG summons and stray stat blocks, or "Project_Lamordia").
                 "GGR", "RHW", "MaBJoV", "EGW", "SCC", "FRAiF", "ERLW", "VRGR", "EFA", "MCV4EC", "AU", "AI", "TCE", "MCV1SC", "LFL", "NF", "ABH"}
# World of Warcraft is kept out of every pool (Adam: WoW stays out of the baselines); package T, M4.
WOW_SOURCES = {"WoW", "ICC"}
MONSTER_BOOKS_NAME = "Monster books (MM, XMM, MPMM, VGM, MTF, FTD, BGG, BAM, MPP, BMT, MOT and the setting books' bestiaries)"
# Enemy roles (package T, R1): from each stat block. ROLES order is the row's role column.
ROLES = ["brute", "soldier", "skirmisher", "artillery", "solo"]
MOBILITY_RE = re.compile(r"Nimble Escape|Disengage|\bDash\b|teleport|Flyby|Shadow Step|Cunning Action", re.I)

CR_VALUES = {"0": 0, "1/8": 0.125, "1/4": 0.25, "1/2": 0.5}

# 2014 DMG "Monster Statistics by Challenge Rating" AC column, for comparison.
DMG14_AC = [(0, 13), (4, 14), (5, 15), (8, 16), (10, 17), (13, 18), (17, 19)]

# Benchmark character: primary stat 17 at L1 (15 + 2 background), 18 at L4, 20 at L8.
def prof_bonus(level):
    return 2 + (level - 1) // 4

def primary_mod(level):
    return 3 if level < 4 else 4 if level < 8 else 5

# 2024 DMG "XP Budget per Character" (Low, Moderate, High), page 114.
XDMG_BUDGET = {
    1: (50, 75, 100), 2: (100, 150, 200), 3: (150, 225, 400), 4: (250, 375, 500),
    5: (500, 750, 1100), 6: (600, 1000, 1400), 7: (750, 1300, 1700), 8: (1000, 1700, 2100),
    9: (1300, 2000, 2600), 10: (1600, 2300, 3100), 11: (1900, 2900, 4100), 12: (2200, 3700, 4700),
    13: (2600, 4200, 5400), 14: (2900, 4900, 6200), 15: (3300, 5400, 7800), 16: (3800, 6100, 9800),
    17: (4500, 7200, 11700), 18: (5000, 8700, 14200), 19: (5500, 10700, 17200), 20: (6400, 13200, 22000),
}
PARTY_SIZE = 4

# XP by CR (same in 2014 and 2024).
CR_XP = {0: 10, 0.125: 25, 0.25: 50, 0.5: 100, 1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800, 6: 2300,
         7: 2900, 8: 3900, 9: 5000, 10: 5900, 11: 7200, 12: 8400, 13: 10000, 14: 11500, 15: 13000,
         16: 15000, 17: 18000, 18: 20000, 19: 22000, 20: 25000, 21: 33000, 22: 41000, 23: 50000,
         24: 62000, 25: 75000, 26: 90000, 27: 105000, 28: 120000, 29: 135000, 30: 155000}


def target_cr(level, difficulty=0):
    """Highest-CR single monster that fits the 2024 DMG budget for a party of four.

    difficulty 0 = Low, which the DMG describes as a lone monster of CR = party level.
    """
    budget = XDMG_BUDGET[level][difficulty] * PARTY_SIZE
    return max(cr for cr, xp in CR_XP.items() if xp <= budget)


def load_all():
    monsters = []
    for path in glob.glob(os.path.join(BESTIARY, "bestiary-*.json")):
        with open(path, encoding="utf8") as f:
            monsters.extend(json.load(f).get("monster", []))
    return monsters


def load_templates():
    with open(os.path.join(BESTIARY, "template.json"), encoding="utf8") as f:
        return {(t["name"].lower(), t["source"].lower()): t for t in json.load(f).get("monsterTemplate", [])}


TEMPLATES = load_templates()


def resolve_copies(monsters):
    by_key = {(m["name"].lower(), m["source"].lower()): m for m in monsters}

    def resolve(m, depth=0):
        cp = m.get("_copy")
        if not cp or depth > 5:
            return m
        base = by_key.get((cp["name"].lower(), cp["source"].lower()))
        if base is None:
            return m
        # Own fields win, then its templates and _mod changes (package T, M3, 8 Dec 2026: tools/monster_mods.py; before, the changes
        # were skipped). An unknown change stops the build.
        return monster_mods.apply_copy(resolve(base, depth + 1), m, TEMPLATES)

    return [resolve(m) for m in monsters]


def parse_cr(m):
    cr = m.get("cr")
    if isinstance(cr, dict):
        cr = cr.get("cr")
    if not isinstance(cr, str):
        return None
    if cr in CR_VALUES:
        return CR_VALUES[cr]
    try:
        return float(cr)
    except ValueError:
        return None


def parse_ac(m):
    for entry in m.get("ac") or []:
        if isinstance(entry, int):
            return entry
        if isinstance(entry, dict) and isinstance(entry.get("ac"), int):
            return entry["ac"]
    return None


def mod(score):
    return (score - 10) // 2


def parse_saves(m):
    saves, prof = {}, {}
    explicit = m.get("save") or {}
    for a in ABILS:
        score = m.get(a)
        if not isinstance(score, int):
            return None, None
        val = explicit.get(a)
        if isinstance(val, str):
            try:
                saves[a] = int(val.replace(" ", ""))
                prof[a] = True
                continue
            except ValueError:
                pass
        saves[a] = mod(score)
        prof[a] = False
    return saves, prof


def has_trait(m, tag, name_prefix):
    if tag in (m.get("traitTags") or []):
        return True
    return any(isinstance(t, dict) and str(t.get("name", "")).startswith(name_prefix)
               for t in (m.get("trait") or []))


def parse_type(m):
    t = m.get("type")
    if isinstance(t, dict):
        t = t.get("type")
    return t if isinstance(t, str) else None  # "choose one of" types count as none


# Damage types, in bit order for the per-monster resist / immune / vulnerable masks.
DAMAGE_TYPES = ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic",
                "piercing", "poison", "psychic", "radiant", "slashing", "thunder"]
PHYSICAL = {"bludgeoning", "piercing", "slashing"}
SIZES = ["T", "S", "M", "L", "H", "G"]   # Tiny .. Gargantuan
# Package AO (AO7): conditions a creature can be immune to, in the order of its condImmune bitmask (sim/fight/core.js COND_BITS).
# Its own name: CONDITIONS below is the monsters' inflicted conditions, in another order (a first build read the bits against it).
IMMUNE_CONDITIONS = ["blinded", "charmed", "deafened", "exhaustion", "frightened", "grappled", "incapacitated", "invisible", "paralyzed", "petrified", "poisoned", "prone", "restrained", "stunned", "unconscious"]


def type_mask(entries):
    """Bitmask of damage types in a resist/immune/vulnerable list.

    Nested {resist: [...], cond: true} entries are counted as if unconditional ("while in dim light"), except those against
    nonmagical attacks (Adam, 8 Dec 2026: "drop them"): the 2024 rules have none, the older books' are mostly "from nonmagical
    attacks (that aren't silvered / adamantine)", and they cut weapon damage at higher CRs for a reason that rarely applies by then.
    {special: ...} entries are skipped.
    """
    mask = 0
    for e in entries or []:
        if isinstance(e, str):
            if e in DAMAGE_TYPES:
                mask |= 1 << DAMAGE_TYPES.index(e)
        elif isinstance(e, dict):
            if re.search(r"nonmagical", " ".join(str(e.get(k, "")) for k in ("note", "preNote")), re.I):
                continue
            for k in ("resist", "immune", "vulnerable"):
                if k in e:
                    mask |= type_mask(e[k])
    return mask


# ---------- what a monster deals: parsed from 2024 action text ----------
# Every figure below is nominal (all attacks hit, all saves fail), matching Dunn's DPR.
NUMBERS = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6}
DMG_RE = re.compile(r"(\d+)(?: \(\{@damage [^}]*\}\))? ([A-Za-z]+) damage", re.I)
# Share of rounds a monster spends on a Recharge 5-6 save action instead of its Multiattack:
# used in round 1, then back on a 5-6 (1 in 3) each later round -> about 1.45 uses in 3 rounds.
RECHARGE_SHARE = 0.48
LEGENDARY_USES = 3


def entry_text(a):
    return json.dumps(a.get("entries", []))


def action_damage(a):
    """{type: nominal damage} for one action, and whether it's an attack roll or a save."""
    text = entry_text(a)
    out = defaultdict(float)
    for amount, dtype in DMG_RE.findall(text):
        dtype = dtype.lower()
        if dtype in DAMAGE_TYPES:
            out[dtype] += int(amount)
    delivery = "attack" if "{@atk" in text else "save" if "{@actSave" in text else None
    # Z4 (package Z): an area action on two targets.
    if delivery == "save" and AREA_RE.search(text):
        out = {t: x * AREA_TARGETS for t, x in out.items()}
    return dict(out), delivery


def clean_name(name):
    return re.sub(r"\s*\{@[^}]*\}", "", name).strip().lower()


AREA_RE = re.compile(r"each creature (in|within)|creatures? in (a|an|the|that) [^.]{0,40}(Cone|Line|Sphere|Cube|Cylinder|Emanation|radius|area)", re.I)
# Package Z (Adam, 9 Dec 2026: "Accept all"; dpr/imports/Z_PARSER_RULINGS.md). Z4: an area action counts on two targets, the 2014 DMG's rule
# for a monster's damage output ("assume the breath weapon hits two targets, and that each target fails its saving throw").
AREA_TARGETS = 2
# Z5: a damaging aura or trait that works each round ("starts its turn", "At the end of each of the elemental's turns", "enters").
AURA_RE = re.compile(r"(starts|ends) (its|their) turn|(start|end) of (each of )?(its|their|the [a-z' ]+'s) turns?|enters (the|that|its|a)", re.I)
CALL_RE = re.compile(r"\bmakes (one|two|three|four|five|six) ([A-Z][A-Za-z' ]*?) attacks?\b|\buses (?:its )?([A-Z][A-Za-z' ]*?)(?=[ .,]|$)")
SPELL_RE = re.compile(r"\{@spell ([^}|]+)")
_SPELLS = None


def spells_lib():
    """The spell library (data/spells_generated.json) by lower-case name, for spells a monster casts (Z2)."""
    global _SPELLS
    if _SPELLS is None:
        path = os.path.join(OUT_DIR, "spells_generated.json")
        try:
            with open(path, encoding="utf8") as f:
                _SPELLS = {v["name"].lower(): v for v in json.load(f).values() if isinstance(v, dict) and v.get("name")}
        except OSError:
            _SPELLS = {}
    return _SPELLS


def dice_mean(expr, level):
    """A library damage expression's mean: "8d6", "2d6 + 3", a cantrip's "{level >= 17 ? 4 : ...}d10" at that caster level."""
    def tern(mt):
        body = mt.group(1)
        for need, val in re.findall(r"level >= (\d+) \? (\d+)", body):
            if level >= int(need):
                return val
        last = re.search(r":\s*(\d+)\s*$", body)
        return last.group(1) if last else "1"
    s = re.sub(r"\{([^}]*level[^}]*)\}", tern, str(expr))
    s = re.sub(r"\{[^}]*\}", "1", s)
    total = sum(int(n) * (int(f) + 1) / 2 for n, f in re.findall(r"(\d+)d(\d+)", s))
    total += sum(int(x) for x in re.findall(r"[+]\s*(\d+)(?!d)", s))
    return total


def spell_damage(name, cr):
    """{type: nominal damage}, delivery for a spell a monster casts (Z2): the library's dice at its base level (a cantrip at the CR as caster
    level), times its count; an area spell on two targets (Z4). None when the library has no damage for it."""
    v = spells_lib().get(name.strip().lower())
    d = (v or {}).get("dpr")
    if not d or not d.get("dmg") or d.get("kind") in ("summon", "rider", "mark"):
        return None
    x = dice_mean(d["dmg"], max(1, int(cr)))
    if isinstance(d.get("count"), int):
        x *= d["count"]
    if d.get("area"):
        x *= AREA_TARGETS
    t = (d.get("dmgType") or "force").lower() if isinstance(d.get("dmgType"), str) else "force"
    return ({t if t in DAMAGE_TYPES else "force": x}, "attack" if d.get("kind") == "attack" else "save")


def offence(m):
    """Nominal damage per round split by type and by delivery (attack roll vs save).

    Approximation, documented on the page: Multiattack counts are read from its text
    ("makes two Claw attacks", "makes three attacks, using X or Y"); without one, the best
    damaging action is used. A Recharge save action replaces the Multiattack in
    RECHARGE_SHARE of rounds. Damaging bonus actions are added every round, and legendary
    actions as LEGENDARY_USES uses of the average damaging option.
    Package Z (9 Dec 2026): an area action counts on two targets (Z4); legendary and bonus actions that call another action
    ("makes one Rend attack", "uses Tail Swipe") count that action (Z1, Z3); spells cast by legendary actions, Multiattack swaps
    and monsters with no damaging action are priced from the spell library (Z2); start-of-turn and entering auras count once a
    round (Z5). legendary: the legendary actions' share of the total (for a 2024 lair's extra use, Z9).
    """
    cr = parse_cr(m) or 0
    actions = {clean_name(a.get("name", "")): a for a in (m.get("action") or []) if isinstance(a, dict)}
    parsed = {k: action_damage(a) for k, a in actions.items()}
    damaging = {k: v for k, v in parsed.items() if v[0] and v[1]}
    recharge_names = {k for k in damaging if "{@recharge" in actions[k].get("name", "")}

    def called(text):
        """[(weight, (dmg, delivery))] for the actions a legendary or bonus action calls (Z1, Z3) and the spells it casts (Z2)."""
        out = []
        for word, name, used in CALL_RE.findall(text):
            k = (name or used).strip().lower()
            hit = damaging.get(k)
            if hit:
                out.append(((NUMBERS[word] if word else 1) * (RECHARGE_SHARE if k in recharge_names and not word else 1), hit))
        for sp in SPELL_RE.findall(text):
            hit = spell_damage(sp, cr)
            if hit:
                out.append((1, hit))
        return out

    # Z2: a monster with no damaging action, priced from its Spellcasting list: the best at-will damage spell as its action, or its
    # best daily one in DAILY_SHARE of rounds.
    if not damaging:
        best = None
        for sc in m.get("spellcasting") or []:
            if not isinstance(sc, dict):
                continue
            pools = [(1.0, sc.get("will") or [])] + [(DAILY_SHARE, lst) for lst in (sc.get("daily") or {}).values()]
            pools += [(DAILY_SHARE, (lv or {}).get("spells") or []) for lv in (sc.get("spells") or {}).values() if isinstance(lv, dict)]
            for share, lst in pools:
                for e in lst:
                    for sp in SPELL_RE.findall(json.dumps(e)):
                        hit = spell_damage(sp, cr)
                        if hit and (best is None or share * sum(hit[0].values()) > best[0] * sum(best[1][0].values())):
                            best = (share, hit)
        if best:
            damaging = {"spellcasting": best[1]}
            if best[0] < 1:
                damaging = {"spellcasting": ({t: v * best[0] for t, v in best[1][0].items()}, best[1][1])}
    if not damaging:
        return None

    # Attack rolls a round (Multiattack's count, the recharge share, bonus and legendary attacks), for the builder's
    # Teamwork by impact (Adam, 26 Nov 2026): a monster's damage per hit is its attack damage over this.
    rolls = {"main": 0.0, "total": 0.0}

    def add(acc, dmg, delivery, w, count=None):
        for t, x in dmg.items():
            acc[delivery][t] += w * x
        if delivery == "attack":
            rolls[count or ("main" if acc is main else "total")] += w

    main = {"attack": defaultdict(float), "save": defaultdict(float)}
    multi = actions.get("multiattack")
    used = False
    if multi:
        text = entry_text(multi)
        for word, name in re.findall(r"\b(one|two|three|four|five|six) ([A-Z][A-Za-z' ]*?) attacks?\b", text):
            hit = damaging.get(name.strip().lower())
            if hit:
                add(main, hit[0], hit[1], NUMBERS[word]); used = True
        if not used:
            # "makes three attacks, using Claw or Ice Throw in any combination"
            mm = re.search(r"makes (one|two|three|four|five|six) attacks", text)
            if mm:
                opts = [v for k, v in damaging.items() if k in text.lower() and v[1] == "attack"]
                if opts:
                    for dmg, delivery in opts:
                        add(main, dmg, delivery, NUMBERS[mm.group(1)] / len(opts))
                    used = True
        # Z2: "It can replace one attack with a use of Spellcasting to cast Scorching Ray": the spell in place of one attack, when it's more.
        swap = re.search(r"replace one (?:of the )?attacks? with [^.]*?\{@spell ([^}|]+)", text)
        if used and swap:
            hit = spell_damage(swap.group(1), cr)
            n_att = rolls["main"]
            per = (sum(main["attack"].values()) + sum(main["save"].values())) / n_att if n_att >= 1 else 0
            if hit and n_att >= 1 and sum(hit[0].values()) > per:
                for d in main:
                    for t in list(main[d]):
                        main[d][t] *= (n_att - 1) / n_att
                rolls["main"] -= 1
                add(main, hit[0], hit[1], 1)
    if not used:
        best = max(damaging.values(), key=lambda v: sum(v[0].values()))
        add(main, best[0], best[1], 1)

    total = {"attack": defaultdict(float), "save": defaultdict(float)}
    recharge = [(k, v) for k, v in damaging.items()
                if "{@recharge" in actions.get(k, {}).get("name", "") and v[1] == "save"]
    if recharge:
        best = max(recharge, key=lambda kv: sum(kv[1][0].values()))[1]
        add(total, best[0], best[1], RECHARGE_SHARE)
        for d in main:
            for t, x in main[d].items():
                total[d][t] += (1 - RECHARGE_SHARE) * x
        rolls["total"] += (1 - RECHARGE_SHARE) * rolls["main"]
    else:
        total = main
        rolls["total"] = rolls["main"]
    for b in m.get("bonus") or []:
        if not isinstance(b, dict):
            continue
        dmg, delivery = action_damage(b)
        if dmg and delivery:
            add(total, dmg, delivery, 1, "total")
        else:
            for w, (d2, dl2) in called(entry_text(b)):
                add(total, d2, dl2, w, "total")
    # Legendary actions: each damaging option (its own damage, or what it calls: Z1, Z2), LEGENDARY_USES uses a round shared among them.
    leg = []
    for x in m.get("legendary") or []:
        if not isinstance(x, dict):
            continue
        dmg, delivery = action_damage(x)
        if dmg and delivery:
            leg.append([(1, (dmg, delivery))])
        else:
            c = called(entry_text(x))
            if c:
                leg.append(c)
    before = sum(sum(total[d].values()) for d in total)
    for opt in leg:
        for w, (dmg, delivery) in opt:
            add(total, dmg, delivery, w * LEGENDARY_USES / len(leg), "total")
    legendary = sum(sum(total[d].values()) for d in total) - before
    # Z5: start-of-turn and entering auras, once a round on one creature (damage when the monster is hit is left out).
    for a in m.get("trait") or []:
        if not isinstance(a, dict):
            continue
        t = entry_text(a)
        if AURA_RE.search(t) and not re.search(r"hits (it|the [a-z]+) with|touches (it|the [a-z]+) or hits", t):
            amounts = {}
            for amount, dtype in DMG_RE.findall(t):
                if dtype.lower() in DAMAGE_TYPES:
                    amounts[dtype.lower()] = amounts.get(dtype.lower(), 0) + int(amount)
            if amounts:
                add(total, amounts, "attack" if "{@atk" in t else "save", 1, "total")
    a, s = sum(total["attack"].values()), sum(total["save"].values())
    if a + s <= 0:
        return None
    types = defaultdict(float)
    for d in total:
        for t, x in total[d].items():
            types[t] += x
    # Which save the damaging save effects call for, weighted by their damage (not by use).
    abil = defaultdict(float)
    for x in (m.get("action") or []) + (m.get("bonus") or []) + (m.get("legendary") or []):
        if not isinstance(x, dict):
            continue
        hit = re.search(r"\{@actSave (\w+)\}", entry_text(x))
        dmg, delivery = action_damage(x)
        if hit and delivery == "save" and dmg:
            abil[hit.group(1)] += sum(dmg.values())
    ab = sum(abil.values())
    return {"dpr": round(a + s, 1), "attackShare": a / (a + s), "attacks": round(rolls["total"], 2),
            "types": {t: x / (a + s) for t, x in types.items()},
            "saveAbilities": {k: v / ab for k, v in abil.items()} if ab else {}, "legendary": round(legendary, 1)}


# Conditions a monster can inflict on the party (building block 9). Those the simulator gives an
# effect to; grappled, deafened, invisible and exhaustion change nothing it can see.
CONDITIONS = ["blinded", "charmed", "frightened", "incapacitated", "paralyzed", "petrified", "poisoned",
              "prone", "restrained", "stunned", "unconscious"]
COND_RE = re.compile(r"\{@condition (\w+)")
# How often an ability is used per round: every turn, a Recharge ability about half the time (as
# for damage), a limited "N/Day" one about a third of the time.
DAILY_SHARE = 0.3
# A spell's save when the stat block doesn't say (Hold Person, Charm Person, Fear: WIS; Web: STR).
SPELL_SAVE = {"restrained": "str", "blinded": "con", "poisoned": "con", "prone": "dex"}


def conditions(m):
    """{condition: {use, hit, save: ability or None, repeat, magic}} for one monster: the share of its
    rounds it tries it (its most-used way), whether on a hit (else a save of that ability), whether the
    effect gives a repeat save, and whether it's from a spell (magic)."""
    out = {}
    for kind in ("action", "bonus", "legendary", "trait", "reaction"):
        for a in m.get(kind) or []:
            if not isinstance(a, dict):
                continue
            text, name = entry_text(a), a.get("name", "")
            found = {c.lower() for c in COND_RE.findall(text)} & set(CONDITIONS)
            if not found:
                continue
            use = RECHARGE_SHARE if "{@recharge" in name else DAILY_SHARE if "/Day" in name else (LEGENDARY_USES / 3 if kind == "legendary" else 1.0)
            save = re.search(r"\{@actSave (\w+)\}", text)
            hit = "{@atk" in text   # needs a hit first (then the save, if there is one)
            if not save and not hit:
                continue   # only mentioned (e.g. "while the target is restrained"), not inflicted
            repeat = "repeat" in text.lower() or "end of each of its turns" in text.lower()
            for c in found:
                if c not in out or use > out[c]["use"]:
                    out[c] = {"use": use, "hit": hit, "save": save.group(1) if save else None, "repeat": repeat, "magic": False}
    # From spells (tagged by 5etools): taken as cast in a third of rounds, a save, magical.
    for c in m.get("conditionInflictSpell") or []:
        c = c.lower()
        if c in CONDITIONS and c not in out:
            out[c] = {"use": DAILY_SHARE, "hit": False, "save": SPELL_SAVE.get(c, "wis"), "repeat": True, "magic": True}
    return out


# Spells a monster casts that change the party's spells (party simulator, creature spellcasting):
# Counterspell, Dispel Magic and Shield, read from its Spellcasting entries (5etools {@spell} tags).
SPELL_TAG = re.compile(r"\{@spell ([^}|]+)")
REACT_SPELLS = {"counterspell": "counterspell", "dispel magic": "dispelMagic", "shield": "shield"}


def casts(m):
    """{counterspell, dispelMagic, shield, any}: whether its Spellcasting lists each (any: any spell)."""
    names = {n.lower() for n in SPELL_TAG.findall(json.dumps(m.get("spellcasting") or []))}
    out = {key: name in names for name, key in REACT_SPELLS.items()}
    out["any"] = bool(names)
    return out


def spell_mix(group):
    """Share of a group's monsters that can cast Counterspell, Dispel Magic, Shield, or any spell."""
    n = len(group)
    if not n:
        return {}
    return {k: round(sum(x["casts"][k] for x in group) / n, 4) for k in ("counterspell", "dispelMagic", "shield", "any")}


def condition_mix(group):
    """Per condition over a group of monsters: the share that try it in a round (use-weighted), and
    of those tries the share on a hit, the save abilities, with a repeat save, and from spells."""
    out = {}
    n = len(group)
    if not n:
        return out
    for c in CONDITIONS:
        tries = [x["conditions"][c] for x in group if c in x["conditions"]]
        if not tries:
            continue
        w = sum(t["use"] for t in tries)
        saves = defaultdict(float)
        for t in tries:
            if t["save"]:
                saves[t["save"]] += t["use"]
        sw = sum(saves.values())
        out[c] = {
            "rate": round(w / n, 4),
            "hit": round(sum(t["use"] for t in tries if t["hit"]) / w, 3),
            "save": round(sw / w, 3),   # share of tries that call for a save (the rest land on the hit)
            "saves": {a: round(v / sw, 3) for a, v in saves.items()} if sw else {},
            "repeat": round(sum(t["use"] for t in tries if t["repeat"]) / w, 3),
            "magic": round(sum(t["use"] for t in tries if t["magic"]) / w, 3),
        }
    return out


def initiative(m, cr):
    """The stat block's Initiative modifier (2024 Monster Manual): DEX modifier, plus proficiency (1) or expertise (2)
    times the CR's proficiency bonus, or a fixed value when the block gives one."""
    if "dex" not in m:
        return None
    ini = m.get("initiative")
    base = mod(m["dex"])
    if isinstance(ini, int):
        return ini
    if isinstance(ini, dict):
        if isinstance(ini.get("initiative"), int):
            return ini["initiative"]
        pb = 2 if cr < 1 else 2 + int((cr - 1) // 4)
        return base + ini.get("proficiency", 0) * pb
    return base


# The builder's combat chart (Adam, 26 Nov 2026): a stat block's best attack bonus ({@hit N}) and save DC ({@dc N}) across its
# actions, bonus actions, reactions and legendary actions; None when it has none.
HIT_RE, DC_RE = re.compile(r"\{@hit (-?\d+)\}"), re.compile(r"\{@dc (\d+)\}")


def offence_numbers(m):
    text = json.dumps([m.get(k) or [] for k in ("action", "bonus", "reaction", "legendary", "trait")])
    hits, dcs = [int(x) for x in HIT_RE.findall(text)], [int(x) for x in DC_RE.findall(text)]
    return (max(hits) if hits else None), (max(dcs) if dcs else None)


def role_features(m):
    """What the role sort reads (package T, R1): damaging actions by delivery, speed, a mobility trait."""
    melee = ranged = saves = 0.0
    for a in (m.get("action") or []) + (m.get("bonus") or []):
        if not isinstance(a, dict) or "Multiattack" in a.get("name", ""):
            continue
        t = json.dumps(a.get("entries", []))
        if "{@damage" not in t and "{@h}" not in t:
            continue
        k = re.search(r"\{@atkr? ([a-z, ]+)\}", t)
        if k:
            kinds = k.group(1)
            if "r" in kinds and "m" in kinds:
                melee += 0.5; ranged += 0.5
            elif "r" in kinds:
                ranged += 1
            else:
                melee += 1
        elif "{@actSave" in t or "saving throw" in t:
            saves += 1
    sp = m.get("speed") or {}
    num = lambda v: v.get("number", 0) if isinstance(v, dict) else (v if isinstance(v, int) else 0)
    text = json.dumps([m.get("trait") or [], m.get("action") or [], m.get("bonus") or []])
    return {"melee": melee, "ranged": ranged, "saves": saves, "caster": bool(m.get("spellcasting")),
            "speed": max(num(sp.get("walk", 0)), num(sp.get("fly", 0))), "mobile": bool(MOBILITY_RE.search(text))}


def assign_roles(pool):
    """Each monster's role (package T, R1), against its CR's medians in this pool: legendary → solo; damage mostly at range or by
    saves → artillery; fast or mobile and not tough for its CR → skirmisher; AC 1+ over the median → soldier; HP at or over the
    median → brute; else the nearer of soldier (AC at the median or more) and brute."""
    by_cr = defaultdict(list)
    for x in pool:
        by_cr[round(min(x["cr"], 30))].append(x)
    med = {k: (statistics.median([x["ac"] for x in v]), statistics.median([x["hp"] for x in v if x["hp"]] or [1])) for k, v in by_cr.items()}
    for x in pool:
        f, (mac, mhp) = x["roleFeat"], med[round(min(x["cr"], 30))]
        hp = x["hp"] or mhp
        if x["legendary"]:
            r = "solo"
        elif f["ranged"] + f["saves"] + (1 if f["caster"] and f["melee"] <= 1 else 0) > f["melee"]:
            r = "artillery"
        elif (f["speed"] >= 40 or f["mobile"]) and x["ac"] < mac + 2 and hp < mhp * 1.25:
            r = "skirmisher"
        elif x["ac"] >= mac + 1:
            r = "soldier"
        elif hp >= mhp:
            r = "brute"
        else:
            r = "soldier" if x["ac"] >= mac else "brute"
        x["role"] = r


# Package Y (Adam, 9 Dec 2026: the encounter forecaster, Y2): what the engine reads from a stat block, and what it doesn't, for the
# forecast's notes ("Frightful Presence: not modelled"). Read: damaging actions (offence), conditions inflicted, Counterspell /
# Dispel Magic / Shield, Magic Resistance, Legendary Resistance, damage resistances. Not read: other traits and reactions, and
# actions that neither deal damage nor inflict a condition.
READ_TRAITS = re.compile(r"^(Magic Resistance|Legendary Resistance|Multiattack|Spellcasting)", re.I)


def unread(m):
    out = []
    for kind in ("trait", "action", "bonus", "reaction", "legendary"):
        for a in m.get(kind) or []:
            if not isinstance(a, dict) or not a.get("name"):
                continue
            name = re.sub(r"\s*\{@[^}]*\}", "", a["name"]).strip()
            if READ_TRAITS.match(name):
                continue
            text = entry_text(a)
            dmg, delivery = action_damage(a)
            # Package Z: a legendary or bonus action that calls a damaging action or casts a damage spell is read (Z1-Z3).
            if kind in ("legendary", "bonus") and (any(action_damage(b)[0] for b in (m.get("action") or []) if isinstance(b, dict) and
                    any(clean_name(b.get("name", "")) == (n or u).strip().lower() for _, n, u in CALL_RE.findall(text)))
                    or any(spell_damage(sp, parse_cr(m) or 0) for sp in SPELL_RE.findall(text))):
                continue
            if kind == "trait" and AURA_RE.search(text) and dmg:
                continue   # Z5: counted once a round
            inflicts = bool(set(c.lower() for c in COND_RE.findall(text)) & set(CONDITIONS)) and ("{@actSave" in text or "{@atk" in text)
            if kind in ("trait", "reaction") or not ((dmg and delivery) or inflicts):
                out.append(name)
    return out


def legendary_resistances(m):
    for a in m.get("trait") or []:
        hit = re.search(r"Legendary Resistance[^(]*\((\d+)/Day", (a or {}).get("name", "") if isinstance(a, dict) else "")
        if hit:
            return int(hit.group(1))
    return 0


_GROUPS = None
SAVE_WORDS = {"strength": "str", "dexterity": "dex", "constitution": "con", "intelligence": "int", "wisdom": "wis", "charisma": "cha"}


def lair_info(m, offence_out):
    """Package Z, Z9 (Adam, 9 Dec 2026: "Yes, add Z9"): what fighting it in its lair adds, for the forecast's "Fought in its lair".
    Lair actions (older books; data/bestiary/legendarygroups.json): once a round on initiative 20, never the same effect two rounds
    running, so the average of the damaging options (one damaging option: every other round); an area one on two targets (Z4); the
    conditions they inflict, each in its share of rounds. A 2024 monster: one more legendary action where the block says so
    (legendaryActionsLair), and its in-lair Legendary Resistance. None when it has nothing for a lair."""
    global _GROUPS
    if _GROUPS is None:
        try:
            with open(os.path.join(BESTIARY, "legendarygroups.json"), encoding="utf8") as f:
                _GROUPS = {(g["name"], g["source"]): g for g in json.load(f).get("legendaryGroup", [])}
        except OSError:
            _GROUPS = {}
    ref = m.get("legendaryGroup") or {}
    g = _GROUPS.get((ref.get("name"), ref.get("source"))) or {}
    items = []
    for e in g.get("lairActions") or []:
        if isinstance(e, dict) and e.get("type") == "list":
            items += [json.dumps(x) for x in e.get("items") or []]
    out = {}
    dmgs, conds = [], {}
    for t in items:
        amount = sum(int(a) for a, dt in DMG_RE.findall(t) if dt.lower() in DAMAGE_TYPES)
        if amount and re.search(r"saving throw|\{@actSave|\{@atk", t):
            dmgs.append(amount * (AREA_TARGETS if AREA_RE.search(t) else 1))
        for c in {c.lower() for c in COND_RE.findall(t)} & set(CONDITIONS):
            sv = re.search(r"\{@actSave (\w+)\}|(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw", t)
            save = (sv.group(1) or SAVE_WORDS[sv.group(2).lower()]) if sv else None
            if save or "{@atk" in t:
                conds[c] = {"use": round(1 / max(2, len(items)), 3), "hit": "{@atk" in t and not save, "save": save, "repeat": False, "magic": False}
    if dmgs:
        out["dpr"] = round(sum(dmgs) / len(dmgs) * (1 if len(dmgs) >= 2 else 0.5), 1)
    if conds:
        out["c"] = conds
    uses, lair_uses = m.get("legendaryActions") or LEGENDARY_USES, m.get("legendaryActionsLair")
    if lair_uses and offence_out and offence_out.get("legendary"):
        out["dpr"] = round(out.get("dpr", 0) + offence_out["legendary"] * (lair_uses / uses - 1), 1)
    for a in m.get("trait") or []:
        hit = re.search(r"or (\d+)/Day in Lair", (a or {}).get("name", "") if isinstance(a, dict) else "")
        if hit:
            out["lr"] = int(hit.group(1))
    return out or None


def normalise(m):
    cr, ac = parse_cr(m), parse_ac(m)
    saves, prof = parse_saves(m)
    if cr is None or ac is None or saves is None:
        return None
    hp = m.get("hp") or {}
    out = {
        "name": m["name"],
        "source": m["source"],
        "cr": cr,
        "ac": ac,
        "hp": hp.get("average") if isinstance(hp.get("average"), int) else None,
        "saves": saves,
        "prof": prof,
        "mr": has_trait(m, "Magic Resistance", "Magic Resistance"),
        "lr": has_trait(m, "Legendary Resistances", "Legendary Resistance"),
        "type": parse_type(m),
        # Size as an index into SIZES (the largest listed, for "Medium or Small" entries).
        "size": max((SIZES.index(s) for s in (m.get("size") or ["M"]) if s in SIZES), default=2),
        "legendary": bool(m.get("legendary")),
        # Immune to Frightened (package 4a: Enemies Abound succeeds automatically against it).
        "frightImmune": "frightened" in json.dumps(m.get("conditionImmune") or []).lower(),
        # Package AO (AO7, 19 Dec 2026): every condition it's immune to, a bitmask in CONDITIONS order (the party's control spells).
        "condImmune": sum(1 << i for i, c in enumerate(IMMUNE_CONDITIONS) if c in json.dumps(m.get("conditionImmune") or []).lower()),
        # Package AP23 (Q3, 20 Dec 2026): it has a fly speed (Levitate leaves it free to move).
        "flies": bool((m.get("speed") or {}).get("fly")),
        "init": initiative(m, cr),
        "resist": type_mask(m.get("resist")),
        "immune": type_mask(m.get("immune")),
        "vuln": type_mask(m.get("vulnerable")),
        "offence": offence(m),
        "lair": None,
        "conditions": conditions(m),
        "casts": casts(m),
        "atkBonus": offence_numbers(m)[0],
        "dc": offence_numbers(m)[1],
        "roleFeat": role_features(m),
        "lrN": legendary_resistances(m),
        "fly": bool((m.get("speed") or {}).get("fly")),
        "unread": unread(m),
    }
    out["lair"] = lair_info(m, out["offence"])
    return out


def monster_list(entries):
    """Package Y (Y3): every official stat block but WoW, newest printing, for the encounter forecaster: its sim row (as the
    fights' target rows) and its own offence, conditions, spells, initiative and legendary resistances; [name, book, CR, ...]."""
    pool = [dict(x) for x in entries if x["source"] not in WOW_SOURCES]
    assign_roles(pool)
    # Adam, 9 Dec 2026 ("Ratio, and improve the parser"): the parser reads only part of a monster's damage (not legendary actions that
    # call other attacks, spells, lair actions, auras: about 55% at CR 17), so a named monster's damage is the CR benchmark (Dunn, as
    # every other fight) times its parsed damage over its CR's average (the party simulator's pool, within 1 CR, widened to 5 stat
    # blocks; legendary ones against legendary ones), as the roles' ratios (package T, R3). r: that ratio.
    ref = [x for x in entries if x["source"] in MONSTER_BOOKS and x["offence"]]
    def avg_dpr(cr, legendary):
        same = [x for x in ref if x["legendary"] == legendary] or ref
        for span in range(0, 31):
            near = [x["offence"]["dpr"] for x in same if abs(x["cr"] - cr) <= 1 + span]
            if len(near) >= 5:
                return sum(near) / len(near)
        return None
    r = lambda v, k=3: round(v, k) if isinstance(v, float) else v
    out = []
    for x in sorted(pool, key=lambda x: (x["name"], x["source"])):
        o = x["offence"]
        out.append({
            "n": x["name"], "s": x["source"], "cr": x["cr"], "row": sim_row(x), "leg": int(x["legendary"]), "lr": x["lrN"],
            "o": {"dpr": o["dpr"], "r": r(o["dpr"] / avg_dpr(x["cr"], x["legendary"])) if avg_dpr(x["cr"], x["legendary"]) else 1, "atk": r(o["attackShare"]), "n": o["attacks"], "types": {t: r(v) for t, v in o["types"].items()},
                  "saves": {t: r(v) for t, v in o["saveAbilities"].items()}} if o else None,
            "h": x["atkBonus"], "d": x["dc"], "i": x["init"],
        })
        m = out[-1]
        # Compact (3,700 stat blocks): spells as a bitmask (1 Counterspell, 2 Dispel Magic, 4 Shield, 8 any); empty fields left out.
        k = x["casts"]
        if any(k.values()):
            m["k"] = int(k["counterspell"]) + 2 * int(k["dispelMagic"]) + 4 * int(k["shield"]) + 8 * int(k["any"])
        if x["conditions"]:
            m["c"] = {c: [r(v["use"], 2), int(v["hit"]), v["save"], int(v["repeat"]), int(v["magic"])] for c, v in x["conditions"].items()}
        if x["fly"]:
            m["fly"] = 1
        if x["unread"]:
            m["u"] = x["unread"]
        # Z9: in its lair: extra damage a round (nominal, the parser's scale), the lair's conditions, its Legendary Resistance there.
        lr = x.get("lair")
        if lr:
            m["L"] = {k: v for k, v in {"d": lr.get("dpr"), "lr": lr.get("lr"),
                      "c": {c: [r(v["use"], 2), int(v["hit"]), v["save"], int(v["repeat"]), int(v["magic"])] for c, v in (lr.get("c") or {}).items()} or None}.items() if v}
        for f in ("leg", "lr"):
            if not m[f]:
                del m[f]
    return out


def p_fail(dc, bonus, advantage=False):
    """Chance a d20 + bonus save fails against dc (no auto-fail/succeed on saves)."""
    p_success = min(max((21 - (dc - bonus)) / 20, 0), 1)
    if advantage:
        p_success = 1 - (1 - p_success) ** 2
    return 1 - p_success


def p_hit(attack_bonus, ac):
    """Attack roll: nat 1 always misses, nat 20 always hits."""
    return min(max((21 - (ac - attack_bonus)) / 20, 0.05), 0.95)


def mean(xs):
    return round(statistics.mean(xs), 2) if xs else None


def pct(xs):
    return round(100 * sum(xs) / len(xs), 1) if xs else None


def cr_stats(group):
    acs = sorted(x["ac"] for x in group)
    hps = [x["hp"] for x in group if x["hp"] is not None]
    q = statistics.quantiles(acs, n=4) if len(acs) >= 4 else [acs[0], acs[len(acs) // 2], acs[-1]]
    return {
        "n": len(group),
        "ac": {"mean": mean(acs), "median": statistics.median(acs), "p25": q[0], "p75": q[2],
               "min": acs[0], "max": acs[-1]},
        "hp": mean(hps),
        "save": {a: mean([x["saves"][a] for x in group]) for a in ABILS},
        "saveProfPct": {a: pct([x["prof"][a] for x in group]) for a in ABILS},
        "magicResistPct": pct([x["mr"] for x in group]),
        "legendaryResistPct": pct([x["lr"] for x in group]),
    }


def window(by_cr, cr, crs):
    """Monsters at this CR plus the neighbouring CR on each side, to smooth thin CRs."""
    i = crs.index(cr)
    out = []
    for c in crs[max(0, i - 1): i + 2]:
        out.extend(by_cr[c])
    return out


def dmg14_ac(cr):
    ac = 13
    for lo, v in DMG14_AC:
        if cr >= lo:
            ac = v
    return ac


def level_table(by_cr, crs):
    rows = []
    for level in range(1, 21):
        cr = target_cr(level)
        group = window(by_cr, cr, crs)
        pb, pm = prof_bonus(level), primary_mod(level)
        atk, dc = pb + pm, 8 + pb + pm
        fail = {a: round(100 * statistics.mean(p_fail(dc, x["saves"][a], x["mr"]) for x in group), 1)
                for a in ABILS}
        fail_no_mr = {a: round(100 * statistics.mean(p_fail(dc, x["saves"][a]) for x in group), 1)
                      for a in ABILS}
        rows.append({
            "level": level,
            "pb": pb,
            "primaryMod": pm,
            "attackBonus": atk,
            "saveDC": dc,
            "targetCR": cr,
            "n": len(group),
            "ac": mean([x["ac"] for x in group]),
            "dmg2014AC": dmg14_ac(cr),
            "hitPct": round(100 * statistics.mean(p_hit(atk, x["ac"]) for x in group), 1),
            "hp": mean([x["hp"] for x in group if x["hp"] is not None]),
            "save": {a: mean([x["saves"][a] for x in group]) for a in ABILS},
            "failPct": fail,
            "failPctIgnoringMR": fail_no_mr,
            "magicResistPct": pct([x["mr"] for x in group]),
            "legendaryResistPct": pct([x["lr"] for x in group]),
            # The monsters' own best attack bonus and save DC (median), for the builder's combat chart.
            "monsterAttack": statistics.median([x["atkBonus"] for x in group if x["atkBonus"] is not None]),
            "monsterDC": statistics.median([x["dc"] for x in group if x["dc"] is not None]),
            "undeadPct": pct([x["type"] == "undead" for x in group]),
            "fiendPct": pct([x["type"] == "fiend" for x in group]),
            # Per-monster rows for the calculator:
            # [ac, str, dex, con, int, wis, cha, magicResist, legendaryResist, undead, fiend]
            "targets": [[x["ac"]] + [x["saves"][a] for a in ABILS]
                        + [int(x["mr"]), int(x["lr"]), int(x["type"] == "undead"), int(x["type"] == "fiend")]
                        for x in group],
        })
    return rows


CREATURE_TYPES = ["aberration", "beast", "celestial", "construct", "dragon", "elemental", "fey",
                  "fiend", "giant", "humanoid", "monstrosity", "ooze", "plant", "undead"]


def sim_row(x):
    """Per-monster row for the party simulator. The first 11 entries match the calculator's
    target rows; then printed HP, resist / immune / vulnerable bitmasks (DAMAGE_TYPES order)
    and creature type index (CREATURE_TYPES, -1 if none)."""
    return ([x["ac"]] + [x["saves"][a] for a in ABILS]
            + [int(x["mr"]), int(x["lr"]), int(x["type"] == "undead"), int(x["type"] == "fiend")]
            + [x["hp"] or 0, x["resist"], x["immune"], x["vuln"],
               CREATURE_TYPES.index(x["type"]) if x["type"] in CREATURE_TYPES else -1, x["size"], int(x["frightImmune"]),
               ROLES.index(x.get("role", "soldier")), int(x.get("condImmune", 0)), int(x.get("flies", False))])


def type_pcts(group, key):
    return {t: pct([bool(x[key] & (1 << i)) for x in group]) for i, t in enumerate(DAMAGE_TYPES)}


def type_mix(group):
    """Average share of nominal damage by type, each monster weighted equally."""
    off = [x["offence"] for x in group if x["offence"]]
    if not off:
        return {}
    mix = {t: sum(o["types"].get(t, 0) for o in off) / len(off) for t in DAMAGE_TYPES}
    return {t: round(v, 3) for t, v in mix.items() if v > 0.0005}


def save_mix(group):
    """Average share of save-effect damage by the save it calls for, over monsters that have one."""
    off = [x["offence"]["saveAbilities"] for x in group if x["offence"] and x["offence"]["saveAbilities"]]
    if not off:
        return {}
    return {a: round(sum(o.get(a, 0) for o in off) / len(off), 3) for a in ABILS if any(a in o for o in off)}


def attack_shares(group):
    off = [x for x in group if x["offence"]]
    def avg(xs):
        return round(statistics.mean(xs), 3) if xs else None
    shares = [x["offence"]["attackShare"] for x in off]
    return {
        "all": avg(shares),
        "nonLegendary": avg([x["offence"]["attackShare"] for x in off if not x["legendary"]]),
        "legendary": avg([x["offence"]["attackShare"] for x in off if x["legendary"]]),
        # Save-heavy monsters (under half their damage from attack rolls): the artillery role.
        "saveHeavy": avg([s for s in shares if s < 0.5]),
        "saveHeavyPct": pct([s < 0.5 for s in shares]),
    }


def sim_table(by_cr, crs):
    rows = []
    for cr in crs:
        group = window(by_cr, cr, crs)
        off = [x["offence"]["dpr"] for x in group if x["offence"]]
        rows.append({
            "cr": cr,
            "n": len(group),
            "nAtCR": len(by_cr[cr]),
            "hp": mean([x["hp"] for x in group if x["hp"] is not None]),
            "parsedDpr": round(statistics.median(off), 1) if off else None,
            "attackShare": attack_shares(group),
            # Median attack rolls a round, among monsters that make any (the builder's Teamwork by impact).
            "attacksPerRound": statistics.median([x["offence"]["attacks"] for x in group if x["offence"] and x["offence"]["attacks"] > 0] or [0]),
            # Mean Initiative modifier (stat blocks; Adam, 8 Nov 2026: the 2024 DMG uses the Monster Manual's scores).
            "initiative": {
                "nonLegendary": mean([x["init"] for x in group if x["init"] is not None and not x["legendary"]]),
                "legendary": mean([x["init"] for x in group if x["init"] is not None and x["legendary"]]),
            },
            "typeMix": type_mix(group),
            "saveMix": save_mix(group),
            "conditions": condition_mix(group),
            "spellcasting": spell_mix(group),
            "resistPct": type_pcts(group, "resist"),
            "immunePct": type_pcts(group, "immune"),
            "vulnPct": type_pcts(group, "vuln"),
            "rows": [sim_row(x) for x in group],
            "roles": role_stats(by_cr, cr, crs),
        })
    return rows


def role_stats(by_cr, cr, crs):
    """Per role at this CR (package T, R2/R3): HP, and its offence against all the CR's monsters: damage as a ratio, to-hit and DC
    as differences (non-legendary roles against the non-legendary monsters; the solo against the legendary ones). Thin roles widen
    the window a CR step at a time, up to 3 either side; below 5 monsters, no figures (the CR's own)."""
    i = crs.index(cr)
    out = {}
    for role in ROLES:
        for span in range(1, 4):
            group = [x for c in crs[max(0, i - span): i + span + 1] for x in by_cr[c]]
            base = [x for x in group if x["legendary"] == (role == "solo")]
            mine = [x for x in base if x.get("role") == role]
            if len(mine) >= 5:
                break
        if len(mine) < 5:
            continue
        def ratio(key):
            a = [x["offence"]["dpr"] for x in mine if x["offence"]]
            b = [x["offence"]["dpr"] for x in base if x["offence"]]
            return round(statistics.mean(a) / statistics.mean(b), 3) if a and b and statistics.mean(b) > 0 else 1
        def diff(key):
            a = [x[key] for x in mine if x[key] is not None]
            b = [x[key] for x in base if x[key] is not None]
            return round(statistics.mean(a) - statistics.mean(b), 2) if a and b else 0
        out[role] = {"n": len(mine), "span": span, "hp": mean([x["hp"] for x in mine if x["hp"]]), "dprRatio": ratio("dpr"),
                     "hitDiff": diff("atkBonus"), "dcDiff": diff("dc")}
    return out


def sim_themes(pool):
    """Per creature type, pooled across all CRs (too thin per CR): what they deal and resist."""
    out = {}
    for t in CREATURE_TYPES:
        group = [x for x in pool if x["type"] == t]
        if len(group) < 5:
            continue
        out[t] = {"n": len(group), "typeMix": type_mix(group), "saveMix": save_mix(group), "conditions": condition_mix(group),
                  "spellcasting": spell_mix(group), "attackShare": attack_shares(group)["all"],
                  "resistPct": type_pcts(group, "resist"), "immunePct": type_pcts(group, "immune")}
    return out


def build_sim(entries, name="2024 Monster Manual (XMM)", predicate=lambda x: x["source"] == "XMM"):
    pool = [x for x in entries if predicate(x)]
    assign_roles(pool)
    by_cr = defaultdict(list)
    for x in pool:
        by_cr[x["cr"]].append(x)
    crs = sorted(by_cr)
    return {
        "name": name,
        "count": len(pool),
        "roles": ROLES,
        "roleCount": {r: sum(1 for x in pool if x.get("role") == r) for r in ROLES},
        # Every stat block's role (package T, R1; Adam, 8 Dec 2026: "We should add the monster role to the assumptions"): [name, book, CR, role index].
        "roleList": [[x["name"], x["source"], x["cr"], ROLES.index(x["role"])] for x in sorted(pool, key=lambda x: (x["cr"], x["name"]))],
        "damageTypes": DAMAGE_TYPES,
        "creatureTypes": CREATURE_TYPES,
        "rowFormat": "[ac, str, dex, con, int, wis, cha, magicResist, legendaryResist, undead, fiend, "
                     "hp, resistMask, immuneMask, vulnMask, creatureTypeIndex, sizeIndex, frightenedImmune, roleIndex, conditionImmuneMask (IMMUNE_CONDITIONS order)]",
        "sizes": SIZES,
        "rules": {
            "window": "each CR pools that CR with one CR either side",
            "conditional": "conditional resistances count as unconditional, except those against nonmagical attacks, which are left out (the 2024 rules have none; 8 Dec 2026)",
            "offence": "parsed from action text, nominal (all hit, all fail): Multiattack counts from its text, "
                       f"Recharge save actions replace it in {RECHARGE_SHARE:.0%} of rounds, damaging bonus "
                       f"actions every round, legendary actions as {LEGENDARY_USES} uses of the average damaging "
                       "option; spells ignored",
            "conditions": "per condition, the share of monsters trying it in a round (an ability every turn; "
                          f"Recharge {RECHARGE_SHARE:.0%} of rounds; N/Day and spells {DAILY_SHARE:.0%}), on a hit or "
                          "a save (its ability), with a repeat save, or from a spell (magical)",
            "spellcasting": "share of monsters whose Spellcasting lists Counterspell, Dispel Magic, Shield, or any spell",
        },
        "byCR": sim_table(by_cr, crs),
        "themes": sim_themes(pool),
    }


def build_pool(entries, name, predicate):
    pool = [x for x in entries if predicate(x)]
    by_cr = defaultdict(list)
    for x in pool:
        by_cr[x["cr"]].append(x)
    crs = sorted(by_cr)
    return {
        "name": name,
        "count": len(pool),
        "byCR": [dict(cr=c, **cr_stats(by_cr[c])) for c in crs],
        "byLevel": level_table(by_cr, crs),
    }


def main():
    raw = load_all()
    resolved = resolve_copies(raw)
    entries, skipped = [], 0
    for m in resolved:
        if m.get("reprintedAs"):
            continue
        n = normalise(m)
        if n is None:
            skipped += 1
            continue
        entries.append(n)

    data = {
        "generated": "from data/bestiary via dpr/tools/build_assumptions.py",
        "rules": {
            "pool": "2014 + 2024 mixed; reprinted stat blocks dropped in favour of the newest printing",
            "targetCR": "the highest-CR single monster within the 2024 DMG Low XP budget for four characters "
                        "(DMG p.114: a lone monster of CR = party level is a Low-difficulty fight); "
                        "works out to CR 1, 1, 2, 3 at levels 1-4, then CR = level",
            "smoothing": "per-level figures pool the target CR with one CR either side",
            "character": "primary stat 17 at L1, 18 at L4, 20 at L8; attack = PB + mod; DC = 8 + PB + mod; no magic items",
            "magicResistance": "treated as advantage on all saves (it only applies to spells and magical effects)",
            "hit": "nat 1 always misses, nat 20 always hits; saves have no auto results",
        },
        # The adventuring day lives in day.js (DPR_DAY), which every page reads; these copy its default
        # for reference: four fights of four rounds, a short rest after the second (Adam, 5 Nov 2026,
        # after Treantmonk). Neither DMG gives a fight length.
        "encounter": {
            "roundsPerEncounter": 4,
            "encountersPerLongRest": 4,
            "shortRestsPerLongRest": 1,
            # Creatures besides the primary target, for area spells and leaping attacks only.
            "otherCreatures": 2,
            "source": "day.js (Adam, 5 Nov 2026, after Treantmonk: four fights per long rest); long-rest resources shared by each fight's XP",
        },
        "skippedNoStats": skipped,
        "pools": {
            "monsterBooks": build_pool(entries, MONSTER_BOOKS_NAME, lambda x: x["source"] in MONSTER_BOOKS),
            "allOfficial": build_pool(entries, "All official sources (World of Warcraft left out)", lambda x: x["source"] not in WOW_SOURCES),
        },
        # Party simulator (dpr/party.html): what the party hits, per CR. Package T, M2 (Adam, 8 Dec 2026: "have it widened by default"):
        # every monster book; simXmm, the 2024 Monster Manual alone, for the Scenario option.
        "sim": build_sim(entries, MONSTER_BOOKS_NAME, lambda x: x["source"] in MONSTER_BOOKS),
        "simXmm": build_sim(entries),
    }

    os.makedirs(OUT_DIR, exist_ok=True)
    # Package Y: the named monsters, apart from the assumptions (only the forecast page loads them).
    monsters = monster_list(entries)
    with open(os.path.join(OUT_DIR, "monsters.js"), "w", encoding="utf8") as f:
        f.write("// Generated by dpr/tools/build_assumptions.py (package Y): every official stat block but WoW, newest printing.\n")
        f.write("window.DPR_MONSTERS = ")
        json.dump({"rowFormat": data["sim"]["rowFormat"], "damageTypes": DAMAGE_TYPES, "creatureTypes": CREATURE_TYPES, "roles": ROLES, "list": monsters}, f, separators=(",", ":"))
        f.write(";\n")
    with open(os.path.join(OUT_DIR, "assumptions.json"), "w", encoding="utf8") as f:
        json.dump(data, f, indent=1)
    with open(os.path.join(OUT_DIR, "assumptions.js"), "w", encoding="utf8") as f:
        f.write("window.DPR_ASSUMPTIONS = ")
        json.dump(data, f)
        f.write(";\n")

    for key, pool in data["pools"].items():
        print(f"\n== {pool['name']}: {pool['count']} monsters")
        print("Lv CR   n   AC  (DMG) hit%  atk DC  | fail% STR DEX CON INT WIS CHA | MR%  LR%")
        for r in pool["byLevel"]:
            f_ = r["failPct"]
            print(f"{r['level']:>2} {r['targetCR']:<4} {r['n']:>3} {r['ac']:>5} ({r['dmg2014AC']}) {r['hitPct']:>4} "
                  f"+{r['attackBonus']:<2} {r['saveDC']} | "
                  + " ".join(f"{f_[a]:>3.0f}" for a in ABILS)
                  + f" | {r['magicResistPct']:>4} {r['legendaryResistPct']:>4}")
    print(f"\nskipped (no CR/AC/abilities): {skipped}")

    sim = data["sim"]
    print(f"\n== Party sim pool: {sim['name']}: {sim['count']} monsters")
    print("CR     n  hp    parsedDPR dunnDPR atkShare  phys%  top types")
    for r in sim["byCR"]:
        cr = r["cr"]
        dunn = 6 + 6 * cr if cr < 20 else 132 + 12 * (cr - 20)
        mix = r["typeMix"]
        phys = sum(mix.get(t, 0) for t in PHYSICAL)
        top = ", ".join(f"{t} {v:.0%}" for t, v in sorted(mix.items(), key=lambda kv: -kv[1])[:3] if t not in PHYSICAL)
        print(f"{cr:<5} {r['n']:>3} {r['hp'] or 0:>6} {r['parsedDpr'] or 0:>8} {dunn:>7.0f} "
              f"{r['attackShare']['all'] or 0:>8} {phys:>6.0%}  {top}")


if __name__ == "__main__":
    main()
