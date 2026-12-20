"""Classify spells by the combat mechanics a party-simulator effects system would need.

Usage (from the project root):
    python dpr/tools/classify_spells.py

Reads the 2024 spells (XPHB) plus the party's spells from other books, and writes
dpr/data/spell_effects.json and dpr/data/spell_effects.js (viewed in dpr/spells.html).

Each spell gets a list of "primitives": the building blocks the effects system needs, such as
"+ to attack rolls" or "loses its turn". They come from three places, in order of trust:
  1. CHECKED: hand-written notes for the party's spells and the main combat spells (below);
  2. conditions the spell inflicts, mapped to their 2024 effects;
  3. the library's own tags and patterns in the spell text.
"""
import glob
import json
import os
import re
from collections import Counter, defaultdict

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SPELLS = os.path.join(ROOT, "data", "spells")
OUT_DIR = os.path.join(ROOT, "dpr", "data")

# ---------- the building blocks ----------
# status: "ready" = the simulator can already do it; "new" = needs building; "out" = needs a
# battle map or isn't combat damage, so out of scope for this engine.
PRIMITIVES = {
    # on allies
    "hitBonus":     ("ally", "+ to attack rolls", "ready", "Bless, True Strike (2024 is a damage cantrip, not this)"),
    "attackAdv":    ("ally", "Advantage on its attacks", "ready", "Greater Invisibility, Innate Sorcery"),
    "dmgRider":     ("ally", "Extra damage on hits", "ready", "Hunter's Mark, Hex, smites, Conjure Minor Elementals"),
    "extraAction":  ("ally", "Extra action or attack", "new", "Haste"),
    "saveBonus":    ("ally", "+ to saves or advantage on saves", "ready", "Bless, Aura of Protection"),
    "acBonus":      ("ally", "+ AC", "new", "Shield of Faith, Haste, Shield (exists only as Shield)"),
    "attackedDis":  ("ally", "Attacks against it have Disadvantage", "new", "Blur, Mirror Image, Protection from Evil and Good"),
    "resist":       ("ally", "Damage resistance or immunity", "ready", "Absorb Elements, Protection from Energy, Stoneskin"),
    "hpBuffer":     ("ally", "Temp HP, healing or more max HP", "new", "Aid, Heroism, Cure Wounds (counts once characters can drop)"),
    "reroll":       ("either", "Forces or grants a reroll", "new", "Silvery Barbs, Guidance"),
    "retaliate":    ("ally", "Damages creatures that hit it", "new", "Hellish Rebuke, Fire Shield, Armor of Agathys"),
    # on enemies
    "loseTurn":     ("enemy", "Loses its turn (Incapacitated, etc.)", "new", "Hypnotic Pattern, Hold Person, Sleep, Command"),
    "autoCrit":     ("enemy", "Hits within 5 ft are crits", "new", "Paralyzed or Unconscious: Hold Person, Sleep"),
    "attackedAdv":  ("enemy", "Attacks against it have Advantage", "ready", "Faerie Fire, Restrained, Prone (Topple)"),
    "attackDis":    ("enemy", "Its attacks have Disadvantage", "ready", "Blindness, Poisoned, Sap"),
    "rollPenalty":  ("enemy", "− to its attacks or saves", "new", "Bane, Mind Sliver, Synaptic Static"),
    "fewerAttacks": ("enemy", "Fewer attacks or actions", "new", "Slow"),
    "defencePenalty": ("enemy", "− AC, or worse / failed saves", "new", "Slow (−2 AC and DEX saves), Paralyzed (fails STR/DEX)"),
    "wontAttackAlly": ("enemy", "Won't attack (some of) the party", "new", "Charm Person, Calm Emotions, Sanctuary"),
    "control":      ("enemy", "Movement, terrain, zones, forced movement", "out", "Web's area, Spike Growth, Gust, Wind Wall"),
    # other
    "summon":       ("other", "Summons a creature", "ready", "Summon Construct, Find Steed (damage ready; soaking hits isn't)"),
    "damage":       ("other", "Deals damage", "ready", "Priced by the DPR engine already"),
    "utility":      ("other", "No combat effect in this simulator", "out", "Mending, Fly, Misty Step"),
}

# 2024 conditions and what they do in a fight.
CONDITIONS = {
    "blinded": ["attackDis", "attackedAdv"],
    "charmed": ["wontAttackAlly"],
    "frightened": ["attackDis", "control"],
    "grappled": ["control"],
    "incapacitated": ["loseTurn"],
    "paralyzed": ["loseTurn", "autoCrit", "attackedAdv", "defencePenalty"],
    "petrified": ["loseTurn", "attackedAdv", "defencePenalty"],
    "poisoned": ["attackDis"],
    "prone": ["attackDis", "attackedAdv"],
    "restrained": ["attackDis", "attackedAdv", "defencePenalty", "control"],
    "stunned": ["loseTurn", "attackedAdv", "defencePenalty"],
    "unconscious": ["loseTurn", "autoCrit", "attackedAdv", "defencePenalty"],
    "deafened": [],
}
# Conditions that are put on allies (Invisibility) rather than enemies.
ALLY_CONDITIONS = {"invisible"}

# ---------- hand-checked notes ----------
# prims: the primitives, as read from the 2024 text (or the book noted). note: how it works in a
# fight and anything the effects system must respect.
CHECKED = {
    # Adam
    "Bless": (["hitBonus", "saveBonus"], "+1d4 to attacks and saves for up to 3 creatures. Concentration, 1 minute."),
    "Command": (["loseTurn", "attackedAdv", "attackDis", "control"], "WIS save or obey on its next turn: Grovel = Prone and ends its turn; Halt/Drop also waste the turn. One turn only, no concentration."),
    "Silvery Barbs": (["reroll", "hitBonus"], "SCC. Reaction when a creature succeeds on an attack, check or save: it rerolls and takes the lower; an ally gets Advantage on its next roll."),
    "Absorb Elements": (["resist", "dmgRider"], "XGE. Reaction: resistance to the triggering elemental damage until your next turn, +1d6 on your next melee hit."),
    "Chromatic Orb": (["damage"], "Already in Adam's build (with leaps)."),
    "Ensnaring Strike": (["dmgRider", "attackDis", "attackedAdv", "defencePenalty"], "Next hit: STR save or Restrained, 1d6 piercing each turn; it can use an action to try to break free. Concentration."),
    "Shield": (["acBonus"], "Reaction: +5 AC until the start of your next turn (already modelled for the wizard stand-in)."),
    "Faerie Fire": (["attackedAdv"], "DEX save; attacks against affected creatures have Advantage. Concentration, 1 minute, no repeat save."),
    "Spellfire Flare": (["damage"], "FRHoF. Already in Adam's build."),
    "Hellish Rebuke": (["retaliate"], "Reaction when damaged: DEX save, 2d10 fire (half on a save)."),
    "Protection from Evil and Good": (["attackedDis", "saveBonus"], "One creature: Aberrations, Celestials, Elementals, Fey, Fiends and Undead have Disadvantage to attack it; it can't be Charmed, Frightened or possessed by them. Concentration."),
    "Shield of Faith": (["acBonus"], "+2 AC to one creature. Concentration, 10 minutes."),
    "Divine Smite": (["dmgRider"], "Already in Adam's build."),
    "Searing Smite": (["dmgRider"], "Bonus action spell (2024): +1d6 fire on the hit, then 1d6 at the start of each of its turns until a CON save."),
    "Shining Smite": (["dmgRider", "attackedAdv"], "+2d6 radiant on the hit; the target sheds light and attacks against it have Advantage. Concentration."),
    "Lesser Restoration": (["utility"], "Ends a condition. Matters once conditions on the party are modelled."),
    "Protection from Poison": (["resist", "saveBonus"], "Resistance to poison and Advantage on saves against being Poisoned. 1 hour, no concentration."),
    "Heat Metal": (["damage", "attackDis"], "2d8 fire each turn (bonus action to repeat); if it holds on, Disadvantage on attacks and checks. Concentration."),
    "Aid": (["hpBuffer"], "+5 max and current HP for 3 creatures, 8 hours: cast before the day."),
    "Find Steed": (["summon"], "A mount; its attacks aren't in the build."),
    "Fireball": (["damage"], "Already in Adam's build."),
    "Ashardalon's Stride": (["damage", "control"], "FTD. Extra speed and fire damage to creatures you move past: needs a map."),
    "Fire Shield": (["retaliate", "resist"], "Cold or fire resistance; 2d8 to creatures that hit you in melee. 10 minutes, no concentration."),
    "Conjure Minor Elementals": (["dmgRider"], "Already in Adam's build (+2d8 on hits within 15 ft). Its area also makes the ground Difficult Terrain for enemies."),
    "Mind Sliver": (["damage", "rollPenalty"], "INT save: 1d6 psychic and −1d4 on its next save before the end of your next turn."),
    "Blade Ward": (["acBonus"], "2024: attack rolls against you subtract 1d4, worth about +2.5 AC. Concentration, 1 minute."),
    "True Strike": (["damage"], "2024: attack with your weapon using your spellcasting ability, + radiant damage at 5th level."),
    "Sorcerous Burst": (["damage"], "Sorcerer cantrip, d8s that can explode."),
    "Fire Bolt": (["damage"], "Damage cantrip."),
    "Infernal Challenge": (["attackedDis", "acBonus"], "The Illrigger Revised p. 33: CHA save; Disadvantage on its attacks on others, + 2 AC for the caster. In the simulator."),
    "Zone of Truth": (["utility"], ""),
    "Sending": (["utility"], ""),
    "Jump": (["utility"], ""),
    # Dem
    "Dissonant Whispers": (["damage", "control"], "Already in Dem's build; the target also uses its reaction to move away."),
    "Hex": (["dmgRider", "rollPenalty"], "Already in Dem's build: +1d6 necrotic on hits; also Disadvantage on checks with one ability (not saves)."),
    "Sleep": (["loseTurn", "autoCrit", "attackedAdv", "defencePenalty"], "2024: 5-ft sphere, WIS save or Incapacitated until the end of its next turn, then a second failed save = Unconscious. Ends on damage or a shake. Concentration."),
    "Charm Person": (["wontAttackAlly"], "Humanoid, WIS save (Advantage if you're fighting it): mostly out of combat."),
    "Suggestion": (["wontAttackAlly", "control"], "WIS save, follows a reasonable suggestion, e.g. leave the fight. Ends if you or allies damage it. Concentration."),
    "Shatter": (["damage"], "Already in Dem's build."),
    "Hold Person": (["loseTurn", "autoCrit", "attackedAdv", "defencePenalty"], "Humanoid only, WIS save, Paralyzed; repeats the save at the end of each of its turns. Concentration. Up-casting adds targets."),
    "Invisibility": (["attackAdv", "attackedDis"], "Ends when the target attacks or casts: one attack with Advantage."),
    "Silence": (["control"], "Stops verbal spells inside: matters against casters only."),
    "Calm Emotions": (["wontAttackAlly"], "CHA save: can't be Charmed/Frightened, or indifference until attacked."),
    "Phantasmal Force": (["damage", "control"], "INT save: an illusion that deals 2d8 psychic a turn if the creature is in or next to it. Concentration."),
    "Mirror Image": (["attackedDis"], "2024: 3 duplicates; each attack that would hit you has a chance (3+ on a d6 with 3) to hit a duplicate instead. 1 minute, no concentration."),
    "Hypnotic Pattern": (["loseTurn", "wontAttackAlly"], "30-ft cube, WIS save: Charmed + Incapacitated, Speed 0. Ends on any damage or if shaken awake. No repeat save. Concentration."),
    "Dispel Magic": (["utility"], ""),
    "Wind Wall": (["control", "attackedDis"], "Blocks ranged weapon attacks through it; needs a map."),
    "Slow": (["fewerAttacks", "defencePenalty", "control"], "Up to 6 creatures in a 40-ft cube, WIS save: −2 AC and DEX saves, no reactions, action or bonus action (not both), one attack only. Repeats the save each turn. Concentration."),
    "Fly": (["utility"], ""),
    "Summon Construct": (["summon"], "TCE. Already in Dem's build (damage only)."),
    "Storm Sphere": (["damage"], "XGE. Already in Dem's build."),
    "Steel Wind Strike": (["damage"], "XGE. Already in Dem's build."),
    "Gust": (["control"], "XGE cantrip: push a creature 5 ft."),
    "Gust Barrier": (["attackedDis", "control"], "Humblewood p. 50 cantrip: ranged attacks on you at Disadvantage, melee hitters CON save or Prone, until your next turn. In the simulator."),
    "Veil of Dusk": (["utility"], "Not in the library (homebrew): text unknown."),
    "Cure Wounds": (["hpBuffer"], "Healing."),
    "Guidance": (["utility"], "2024: +1d4 to one ability check (not attacks or saves)."),
    "Feather Fall": (["utility"], ""),
    "Synaptic Static": (["damage", "rollPenalty"], "XGE. Already in Dem's build as damage; failed save also gives −1d6 to attacks, checks and concentration saves for 1 minute (INT save each turn)."),
    # Jarrod (Seat of Earth)
    "Earth Tremor": (["damage", "attackDis", "attackedAdv", "control"], "XGE. DEX save: 1d6 bludgeoning and Prone around you; loose ground becomes Difficult Terrain."),
    "Enlarge/Reduce": (["dmgRider", "saveBonus"], "Enlarge: +1d4 weapon damage and Advantage on STR checks and saves. Reduce on an enemy: −1d4 weapon damage. Concentration."),
    "Earthbind": (["control"], "XGE. STR save: flying speed 0."),
    "Erupting Earth": (["damage", "control"], "XGE. DEX save, 3d12 bludgeoning in a 20-ft cube, Difficult Terrain."),
    "Polymorph": (["loseTurn", "hpBuffer"], "WIS save turns an enemy into a harmless beast (effectively out of the fight), or makes an ally a big beast with a pool of temp HP. Concentration."),
    "Stone Shape": (["utility"], ""), "Transmute Rock": (["control"], "XGE. Mud (Difficult Terrain) or rock to entomb."),
    "Transport via Plants": (["utility"], ""), "Speak with Animals": (["utility"], ""), "Detect Magic": (["utility"], ""),
    "Mold Earth": (["utility"], ""), "Spare the Dying": (["hpBuffer"], "Stabilises: matters once characters drop."),
    "Eldritch Blast": (["damage"], "Already in Dem's build (Agonizing Blast; Repelling Blast's push isn't counted)."),
    **{n: (["utility"], "") for n in ["Comprehend Languages", "Disguise Self", "Fabricate", "Knock", "Levitate", "Mage Hand",
                                      "Mending", "Message", "Minor Illusion", "Misty Step", "Move Earth", "Passwall",
                                      "Prestidigitation", "Thaumaturgy", "Wind Walk"]},
    # Other main combat spells worth checking by hand
    "Haste": (["extraAction", "acBonus", "saveBonus"], "+2 AC, Advantage on DEX saves, doubled speed, one extra action (one attack, Dash, Disengage, Hide or Utilize). If it ends (e.g. concentration lost), the target is Incapacitated until the end of its next turn. Concentration."),
    "Bane": (["rollPenalty"], "Up to 3 creatures, CHA save: −1d4 on attacks and saves. Concentration."),
    "Banishment": (["loseTurn"], "CHA save: gone for the fight (if native here, back after 1 minute). Concentration."),
    "Blindness/Deafness": (["attackDis", "attackedAdv"], "CON save: Blinded, repeats the save each turn. No concentration."),
    "Blur": (["attackedDis"], "Attacks against you have Disadvantage. Concentration."),
    "Greater Invisibility": (["attackAdv", "attackedDis"], "Invisible while attacking: Advantage on attacks, Disadvantage against you. Concentration."),
    "Hunter's Mark": (["dmgRider"], "+1d6 force on weapon hits. Concentration."),
    "Spirit Guardians": (["damage", "control"], "Already in Adam's build; also halves enemies' speed near you."),
    "Web": (["attackDis", "attackedAdv", "defencePenalty", "control"], "DEX save or Restrained in a 20-ft cube; STR check to escape. Concentration."),
    "Heroism": (["hpBuffer", "saveBonus"], "Temp HP equal to your spellcasting mod each turn; can't be Frightened. Concentration."),
    "Spiritual Weapon": (["damage"], "2024: concentration; bonus-action melee spell attack."),
    "Tasha's Hideous Laughter": (["loseTurn", "attackedAdv"], "WIS save: Prone and Incapacitated; repeats the save at the end of its turns and when it takes damage. Concentration."),
    "Vicious Mockery": (["damage", "attackDis"], "WIS save: psychic damage and Disadvantage on its next attack."),
    "Shocking Grasp": (["damage"], "Also stops the target's opportunity attacks."),
    "Ray of Frost": (["damage", "control"], ""),
    "Hold Monster": (["loseTurn", "autoCrit", "attackedAdv", "defencePenalty"], "Like Hold Person for any creature (not Undead). Concentration."),
    "Armor of Agathys": (["hpBuffer", "retaliate"], "Temp HP; cold damage to creatures that hit you in melee while they last."),
    "Divine Favor": (["dmgRider"], "+1d4 radiant on weapon hits. 2024: no concentration."),
    "Magic Weapon": (["hitBonus", "dmgRider"], "+1 to attack and damage. 2024: no concentration."),
    "Elemental Weapon": (["hitBonus", "dmgRider"], "+1 to attack and +1d4 elemental damage. Concentration."),
    "Spirit Shroud": (["dmgRider", "control"], "TCE. +1d8 on hits within 10 ft; creatures near you can't regain HP and lose 10 ft of speed. Concentration."),
    "Stoneskin": (["resist"], "Resistance to bludgeoning, piercing and slashing. Concentration."),
    "Protection from Energy": (["resist"], "Resistance to one element. Concentration."),
    "Sanctuary": (["wontAttackAlly"], "WIS save to attack the warded creature; ends if it attacks or casts on an enemy."),
    "Counterspell": (["loseTurn"], "Wastes an enemy spell: matters against casters only."),
    "Wall of Force": (["control"], ""),
    "Forcecage": (["loseTurn", "control"], "Traps a creature out of the fight (no save). No concentration."),
    "Power Word Stun": (["loseTurn", "attackedAdv", "defencePenalty"], "No save if 150 HP or fewer; CON save each turn."),
    "Mass Suggestion": (["wontAttackAlly", "control"], ""),
    "Confusion": (["loseTurn"], "WIS save: random actions each turn, repeat save. Concentration."),
    "Fear": (["attackDis", "loseTurn", "control"], "WIS save: Frightened, drops what it holds, must Dash away. Concentration."),
    "Entangle": (["attackDis", "attackedAdv", "defencePenalty", "control"], "STR save or Restrained in a 20-ft square. Concentration."),
    "Grease": (["attackDis", "attackedAdv", "control"], "DEX save or Prone."),
    "Thunderwave": (["damage", "control"], "Pushes 10 ft."),
    "Spike Growth": (["damage", "control"], ""),
    "Darkness": (["control"], "Blinds everyone inside: depends on Devil's Sight etc."),
    "Healing Word": (["hpBuffer"], "Healing at range as a bonus action: picks characters up once dropping is modelled."),
    "Mass Healing Word": (["hpBuffer"], ""),
    "Aura of Vitality": (["hpBuffer"], ""),
    "Warding Bond": (["acBonus", "saveBonus", "resist"], "+1 AC and saves, resistance to all damage; the caster takes the same damage."),
}

PARTY = {
    "Adam": ["Mending", "Sorcerous Burst", "True Strike", "Mage Hand", "Mind Sliver", "Blade Ward", "Fire Bolt",
             "Thaumaturgy", "Bless", "Searing Smite", "Command", "Silvery Barbs", "Absorb Elements", "Chromatic Orb",
             "Jump", "Ensnaring Strike", "Shield", "Faerie Fire", "Spellfire Flare", "Hellish Rebuke",
             "Protection from Evil and Good", "Shield of Faith", "Divine Smite", "Lesser Restoration", "Shining Smite",
             "Protection from Poison", "Infernal Challenge", "Heat Metal", "Aid", "Zone of Truth", "Find Steed",
             "Sending", "Fireball", "Ashardalon's Stride", "Fire Shield", "Conjure Minor Elementals"],
    "Dem": ["Prestidigitation", "Minor Illusion", "Gust Barrier", "Mage Hand", "Eldritch Blast", "Mending", "Message",
            "Gust", "Guidance", "Thaumaturgy", "Cure Wounds", "Dissonant Whispers", "Silvery Barbs", "Feather Fall",
            "Command", "Hex", "Comprehend Languages", "Veil of Dusk", "Disguise Self", "Faerie Fire", "Sleep",
            "Charm Person", "Suggestion", "Shatter", "Hold Person", "Invisibility", "Knock", "Silence", "Levitate",
            "Calm Emotions", "Misty Step", "Phantasmal Force", "Mirror Image", "Hypnotic Pattern", "Dispel Magic",
            "Wind Wall", "Fireball", "Slow", "Fly", "Fabricate", "Summon Construct", "Storm Sphere", "Passwall",
            "Steel Wind Strike", "Move Earth", "Wind Walk"],
    "Jarrod": ["Mending", "Mold Earth", "Prestidigitation", "Spare the Dying", "Detect Magic", "Speak with Animals",
               "Earth Tremor", "Enlarge/Reduce", "Silence", "Earthbind", "Fly", "Erupting Earth", "Polymorph",
               "Stone Shape", "Transmute Rock", "Transport via Plants"],
}
# Not every party spell is a damage spell in the DPR builds; these are the ones that are.
IN_BUILDS = {"Chromatic Orb", "Spellfire Flare", "Divine Smite", "Fireball", "Conjure Minor Elementals",
             "Eldritch Blast", "Hex", "Dissonant Whispers", "Shatter", "Storm Sphere", "Steel Wind Strike",
             "Summon Construct", "Spirit Guardians", "Scorching Ray", "Synaptic Static"}

# Already in the party simulator (dpr/sim/spells.js), chosen automatically.
IN_SIM = {"Bless", "Infernal Challenge", "Gust Barrier", "Faerie Fire", "Command", "Sleep", "Hold Person", "Hypnotic Pattern", "Slow",
          # building block 1: on-hit and on-failed-save effects
          "Shining Smite", "Ensnaring Strike", "Tidal Wave",
          # building block 4: penalties on enemies, protections on allies
          "Bane", "Shield of Faith", "Protection from Evil and Good", "Blade Ward", "Blur", "Mirror Image", "Synaptic Static",
          # building block 5: reactions on others' turns; block 7: healing and temporary hit points
          "Silvery Barbs", "Shield", "Absorb Elements", "Hellish Rebuke",
          "Healing Word", "Cure Wounds", "Mass Cure Wounds", "Armor of Agathys", "Fire Shield",
          # block 8: Find Steed as a body; block 9: curing conditions
          "Find Steed", "Lesser Restoration",
          # 27 Oct 2026: Calm Emotions, Silence, and ally buffs
          "Calm Emotions", "Silence", "Greater Invisibility", "Haste", "Stoneskin", "Protection from Energy",
          "Warding Bond", "Heroism", "Foresight",
          # weapon enchantments and self-buffs
          "Elemental Weapon", "Magic Weapon", "Holy Weapon", "Flame Arrows", "Enlarge/Reduce", "Crusader's Mantle",
          "Barkskin", "Tenser's Transformation", "Shadow of Moil", "Investiture of Flame", "Investiture of Ice", "Investiture of Stone",
          # groups 2 and 3: buffs and defences; charm, compulsion and odd control
          "False Life", "Protection from Poison", "Holy Aura", "Aura of Life", "Aura of Purity", "Dispel Evil and Good",
          "Guardian of Nature", "Power Word Fortify", "Mass Heal", "Aura of Vitality", "Healing Spirit",
          "Suggestion", "Mass Suggestion", "Dominate Person", "Dominate Beast", "Dominate Monster", "Crown of Madness",
          "Confusion", "Otto's Irresistible Dance", "Ray of Enfeeblement", "Power Word Stun", "Power Word Kill",
          "Otiluke's Resilient Sphere", "Forcecage", "Polymorph", "Eyebite", "Telekinesis",
          # transformations
          "True Polymorph", "Shapechange", "Animal Shapes",
          # quick wins
          "Counterspell"}

# Prefer the 2024 book, then these, for spells the party has from other books.
SOURCE_ORDER = ["XPHB", "FRHoF", "XGE", "TCE", "FTD", "SCC", "AAG", "EGW", "BMT", "PHB"]


def strip(text):
    # {@scaledamage 3d8|1-9|1d8} and {@scaledice ...} show the per-level increase (the last part),
    # as the 5etools site does; other tags show their first part.
    text = re.sub(r"\{@scale(?:damage|dice) [^|}]*\|[^|}]*\|([^|}]*)[^}]*\}", r"\1", text)
    return re.sub(r"\{@\w+ ([^|}]*)[^}]*\}", r"\1", text)


def text_of(s):
    return strip(json.dumps(s.get("entries", []) + s.get("entriesHigherLevel", []), ensure_ascii=False))


def load():
    by_name = defaultdict(list)
    for path in glob.glob(os.path.join(SPELLS, "spells-*.json")):
        with open(path, encoding="utf8") as f:
            for s in json.load(f).get("spell", []):
                by_name[s["name"].lower()].append(s)
    return by_name


def pick(cands):
    return sorted(cands, key=lambda s: SOURCE_ORDER.index(s["source"]) if s["source"] in SOURCE_ORDER else 99)[0]


def auto_prims(s, text):
    """Primitives from conditions, tags and text patterns (the unchecked first pass)."""
    p, why = [], []
    def add(k, reason):
        if k not in p:
            p.append(k); why.append(f"{k}: {reason}")
    for c in s.get("conditionInflict", []):
        if c in ALLY_CONDITIONS:
            add("attackAdv", "makes a creature Invisible"); add("attackedDis", "makes a creature Invisible")
        for k in CONDITIONS.get(c, []):
            add(k, f"inflicts {c}")
    tags = set(s.get("miscTags", []))
    if s.get("damageInflict") or re.search(r"\d+d\d+ \w+ damage", text):
        add("damage", "deals damage")
    if "ADV" in tags:
        if re.search(r"attack rolls? against [^.]{0,60}(have|has) advantage", text, re.I):
            add("attackedAdv", "attacks against it have Advantage")
        else:
            add("attackAdv", "grants Advantage")
    if "MAC" in tags:
        if re.search(r"(-|−|penalty)\s*\d? ?(to|penalty to) AC|AC (decreases|is reduced)", text, re.I):
            add("defencePenalty", "lowers AC")
        else:
            add("acBonus", "changes AC")
    if "THP" in tags or "HL" in tags or re.search(r"regains? (a number of )?hit points|temporary hit points", text, re.I):
        add("hpBuffer", "heals or gives temp HP")
    if "SMN" in tags:
        add("summon", "summons a creature")
    if "AAD" in tags:
        add("dmgRider", "adds damage to attacks")
    if s.get("damageResist") or s.get("damageImmune"):
        add("resist", "gives resistance")
    if re.search(r"(add|roll) (a )?1d4 (to|and add)", text, re.I) and re.search(r"attack roll|saving throw", text, re.I):
        add("hitBonus", "adds a d4")
    if re.search(r"subtract (a )?1d\d|1d\d (from|and subtract)", text, re.I):
        add("rollPenalty", "subtracts a die")
    if re.search(r"Disadvantage on attack rolls against", text):
        add("attackedDis", "Disadvantage on attacks against it")
    elif re.search(r"(has|have) Disadvantage on (its )?attack rolls", text):
        add("attackDis", "Disadvantage on its attack rolls")
    if re.search(r"can't take Reactions|only one attack|either an action or a Bonus Action", text):
        add("fewerAttacks", "limits its actions")
    if s.get("areaTags") and re.search(r"Difficult Terrain|pushed|push(es)? .{0,20}feet|Speed (is|becomes) 0", text):
        add("control", "terrain or movement")
    if not p:
        add("utility", "no combat effect found")
    return p, why


def tier_of(prims):
    status = {PRIMITIVES[k][2] for k in prims}
    combat = [k for k in prims if k not in ("utility",)]
    if not combat:
        return "utility"
    if prims == ["damage"] or set(prims) <= {"damage"}:
        return "damage"
    if "new" in status:
        return "new"
    if all(PRIMITIVES[k][2] == "out" or k == "damage" for k in prims):
        return "out"
    return "ready"


def describe(s, text):
    dur = (s.get("duration") or [{}])[0]
    conc = bool(dur.get("concentration"))
    d = dur.get("duration") or {}
    duration = f"{d.get('amount', '')} {d.get('type', '')}".strip() if d else dur.get("type", "")
    t = s.get("time", [{}])[0]
    return {
        "concentration": conc,
        "duration": duration,
        "castTime": f"{t.get('number', '')} {t.get('unit', '')}".strip(),
        "saves": [x[:3] for x in s.get("savingThrow", [])],
        "attack": bool(s.get("spellAttack")),
        "conditions": s.get("conditionInflict", []),
        "repeatSave": bool(re.search(r"repeats? the save|repeat the saving throw|makes? another .{0,20}saving throw at the end", text, re.I)),
        "endsOnDamage": bool(re.search(r"(ends|wakes)[^.]{0,80}takes? (any )?damage|takes any damage", text, re.I)),
        # ST / MT are single and multiple targets; the other area tags are real areas.
        "area": bool(set(s.get("areaTags", [])) - {"ST", "MT"}),
    }


def main():
    by_name = load()
    owners = defaultdict(list)
    for who, names in PARTY.items():
        for n in names:
            owners[n.lower()].append(who)

    names = {s["name"].lower() for cands in by_name.values() for s in cands if s["source"] == "XPHB"}
    names |= set(owners)
    out = []
    for key in sorted(names):
        cands = by_name.get(key)
        s = pick(cands) if cands else {"name": next(n for v in PARTY.values() for n in v if n.lower() == key), "source": "—", "level": None}
        text = text_of(s) if cands else ""
        auto, why = auto_prims(s, text) if cands else (["utility"], ["not in the library"])
        checked = CHECKED.get(s["name"])
        prims = checked[0] if checked else auto
        row = {
            "name": s["name"], "source": s["source"], "level": s.get("level"),
            "party": owners.get(key, []),
            "inBuild": s["name"] in IN_BUILDS,
            "inSim": s["name"] in IN_SIM,
            "prims": prims, "checked": bool(checked),
            "note": checked[1] if checked else "",
            "auto": auto, "autoWhy": why,
            "tier": tier_of(prims),
            "inLibrary": bool(cands),
        }
        if cands:
            row.update(describe(s, text))
        out.append(row)

    counts = Counter(k for r in out for k in r["prims"])
    data = {
        "generated": "dpr/tools/classify_spells.py from data/spells",
        "primitives": {k: {"side": v[0], "label": v[1], "status": v[2], "examples": v[3], "spells": counts.get(k, 0)} for k, v in PRIMITIVES.items()},
        "conditions": CONDITIONS,
        "spells": out,
    }
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(os.path.join(OUT_DIR, "spell_effects.json"), "w", encoding="utf8") as f:
        json.dump(data, f, indent=1, ensure_ascii=False)
    with open(os.path.join(OUT_DIR, "spell_effects.js"), "w", encoding="utf8") as f:
        f.write("window.SPELL_EFFECTS = ")
        json.dump(data, f, ensure_ascii=False)
        f.write(";\n")

    tiers = Counter(r["tier"] for r in out)
    print(f"{len(out)} spells ({sum(1 for r in out if r['checked'])} hand-checked); tiers: {dict(tiers)}")
    print("party spells not in the library:", [r["name"] for r in out if r["party"] and not r["inLibrary"]])
    print("party spells without a hand check:", [r["name"] for r in out if r["party"] and not r["checked"]])
    for k, v in sorted(counts.items(), key=lambda kv: -kv[1]):
        print(f"  {k:15} {v:4}  {PRIMITIVES[k][2]}")
    # Disagreements between the hand check and the first pass, to review the heuristics.
    for r in out:
        if r["checked"] and r["inLibrary"]:
            missing = set(r["prims"]) - set(r["auto"]) - {"utility"}
            extra = set(r["auto"]) - set(r["prims"]) - {"utility"}
            if missing or extra:
                print(f"  diff {r['name']}: auto missed {sorted(missing)}, auto added {sorted(extra)}")


if __name__ == "__main__":
    main()
