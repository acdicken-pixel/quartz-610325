"""Generate simulator spell entries from the local 5etools library (spells generated from the library).

Reads the 2024 Player's Handbook plus Xanathar's, Tasha's, Fizban's, Strixhaven and Heroes of
Faerun (the books the party's spells come from), skipping any spell reprinted in the 2024 book, and
writes dpr/data/spells_generated.{json,js} (window.DPR_SPELLS): one entry per spell, keyed by a
camelCase id ("Melf's Acid Arrow" -> "melfsAcidArrow").

Each entry:
  name, source, level, school, time ("action" | "bonus" | "reaction" | other), concentration
  status   "auto"    read cleanly: usable by the DPR engine (dpr) or the party simulator (sim)
           "check"   read, but something needs a person to look (why says what); not used until a
                     hand entry or a correction here makes it auto
           "skip"    nothing the simulator models (why says what)
  why      [reasons] for check / skip
  classes  lower-case class names whose spell lists have it (any book), for the build check
  dpr     a damage spell, for the DPR engine (plan/spells.js):
             kind "save" | "attack", ability, half, dmg (dice, "{...}" template for cantrips),
             dmgType (a type, or a list when the caster chooses), area (true: catches the
             template's other creatures), upDice (per slot level above), ongoing (concentration:
             again on each later turn), bonusAction, effect / effectSave (a condition on a failed
             save or a hit, as party-simulator flags), onlyTypes
  sim      a condition spell, in sim/spells.js's format (targets, save, effect, repeatSave,
             turns, endsOnDamage, onlyTypes, upcast, prone)

Run: python dpr/tools/build_spells.py   (from the project folder; reads data/spells/)
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SPELL_DIR = os.path.join(ROOT, "data", "spells")
OUT_DIR = os.path.join(ROOT, "dpr", "data")
# Newest printing first, as the first read of a name wins (Adam: newest printing wins). Package 1 (Adam, 20 Nov 2026): Arcana Unleashed (AU, Sept
# 2026), whose reprints the older books mark "reprintedAs" and skip, so without it those spells (Illusory Dragon, Catnap, ...) were missing; and
# Acquisitions Incorporated (AI, 2019; Motivational Speech, Jim's Glowing Coin), read last.
BOOKS = ["au", "xphb", "xge", "tce", "ftd", "scc", "frhof", "ai"]
# Import P (Adam, 6 Dec 2026, OPEN_QUESTIONS.md B1-B6): the other official books with spells, newest first; the 2014 Player's
# Handbook last, so only what the 2024 book never reprinted comes from it (B1); World of Warcraft after it, apart (B6): a name
# another book has is kept under its own key ("fireballWoW"), never replacing that one.
BOOKS += ["efa", "sato", "bmt", "aag", "egw", "ggr", "idrotf", "llk", "aitfr-avt", "phb", "wow"]
APART = {"wow"}

ABIL = {"strength": "str", "dexterity": "dex", "constitution": "con", "intelligence": "int", "wisdom": "wis", "charisma": "cha"}
# What a condition does in the party simulator (flags it already understands). Charmed, deafened,
# grappled, invisible and exhaustion change nothing it can see.
COND_FLAGS = {
    "paralyzed": {"loseTurn": True, "advAll": True, "critMelee": True},
    "unconscious": {"loseTurn": True, "advAll": True, "critMelee": True},
    "stunned": {"loseTurn": True, "advAll": True},
    "petrified": {"loseTurn": True, "advAll": True},
    "incapacitated": {"loseTurn": True},
    "restrained": {"advAll": True, "attackDis": True},
    "blinded": {"advAll": True, "attackDis": True},
    "frightened": {"attackDis": True},
    "poisoned": {"attackDis": True},
    "prone": {"prone": True},
}
AREA_TAGS = {"S", "C", "N", "L", "Y", "Q", "H", "R", "W"}   # sphere, cube, cone, line, cylinder, ...
WORDS = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10, "twelve": 12}

DMG = re.compile(r"\{@damage ([^}]+)\}")
SCALE = re.compile(r"\{@scaledamage [^|}]+\|[^|}]+\|([^}]+)\}")
MANY = re.compile(r"\b(two|three|four|five|six|seven|eight|nine|ten)\b[^.]{0,30}\b(rays|beams|darts|bolts|motes|meteors|attacks|missiles)\b", re.I)
REPEAT = re.compile(r"end of each of its turns|repeats? the sav", re.I)
NEXT_TURN = re.compile(r"until the (start|end) of your next turn", re.I)
ENDS_ON_DAMAGE = re.compile(r"(if it|the target|the creature|an affected creature) takes (any )?damage|takes damage[^.]{0,40}(ends|end)", re.I)
# Escaping with an action (Entangle: "can take an action to make a Strength (Athletics) check against your spell save DC"):
# read as a repeat save each turn, unless the area catches it again when it starts its turn there (Web). Adam, 26 Nov 2026.
ESCAPE = re.compile(r"take an action to make an? (Strength|Dexterity) \(\{@skill (Athletics|Acrobatics)[^}]*\}\) check", re.I)
RECATCH = re.compile(r"starts its turn there|enters the [^.]{0,30} on a turn", re.I)
# A fresh save on each of its turns, the effect only on turns it fails (Stinking Cloud: "starts its turn in the Sphere must
# succeed ... until the end of the current turn"; Bestow Curse: "at the start of each of its turns or be forced to").
EACH_TURN = re.compile(r"starts its turn in[^.]*saving throw[^.]*until the end of the current turn|saving throw at the start of each of its turns or be forced", re.I)
RECURRING = re.compile(r"on each of your (later )?turns|starts its turn|ends its turn|enters the|first time on a turn", re.I)
UP_TARGETS = re.compile(r"\b(one|two|three) additional (creature|target)", re.I)
UP_TO = re.compile(r"up to (\w+) creatures", re.I)
# "regains Hit Points equal to {@dice 2d8} plus your spellcasting ability modifier" / "regain {@dice 2d8} Hit Points"
HEAL = re.compile(r"regains? (?:a number of )?\{@variantrule Hit Points[^}]*\} equal to \{@dice ([^}]+)\}( plus your spellcasting ability modifier)?|regains? \{@dice ([^}]+)\}")
SCALE_DICE = re.compile(r"\{@scaledice [^|}]+\|[^|}]+\|([^}]+)\}")


# Hand review of the automatic reads (27 Oct 2026): ids whose read is wrong or needs more than the
# generator sees. Either a patch merged into the entry (dpr / sim fields), or status "check" / "skip"
# with the reason.
REVIEW = {
    # Import P 3c (Adam, 6 Dec 2026): Frost Fingers' up-cast is plain extra dice; Reality Break (E10) as the d10 table's average at the start
    # of each of the target's turns: 1-2 6d12 psychic and Stunned that turn, 3-5 8d12 force (DEX half), 6-8 10d12 force and Prone, 9-10 10d12
    # cold and Blinded that turn: 7.8 + 11.7 + 19.5 + 13 = 52 a turn; Stunned 20%, Blinded 20% (its attacks), Prone 30% (half of attacks on it);
    # it repeats the WIS save each turn to end it.
    # Package AO (AO2): the fireworks blind "each creature within 10 feet of the target" (a 10-ft radius: 3); the size reader takes the 5-ft cube of flame.
    "pyrotechnics": {"sim": {"areaTargets": 3, "untilCasterTurn": "end"}},
    # Package AP (AP15, 19 Dec 2026): Restrained's Speed 0 pins a melee creature away from the party (pin: it spends its action on the
    # escape check, a STR (Athletics) check against the DC, half a melee creature's turns); Entangle has no free save each turn (only that).
    "entangle": {"sim": {"effect": {"advAll": True, "attackDis": True, "restrained": True, "pin": True}, "repeatRate": 0.5}},
    # AP15, AP22: Watery Sphere Restrains (no Prone on the failed save) and holds up to four Medium creatures.
    "waterySphere": {"sim": {"effect": {"advAll": True, "attackDis": True, "restrained": True}, "prone": False, "areaTargets": 4, "maxSize": 3}},
    # AP22: a creature in the area saves each turn or falls Prone again (Grease; Sleet Storm while it lasts).
    # Package AP23 (Q13): a creature concentrating in it saves (CON) as its turn starts or loses its concentration (turns_enemy.js).
    "sleetStorm": {"sim": {"effect": {"proneHold": True, "concStorm": True}, "saveEachTurn": True}},
    "freezingTrap": {"sim": {"effect": {"advAll": True, "attackDis": True, "restrained": True}}},
    # Package AP (AP21): Blindness/Deafness blinds in a fight (the caster's choice): a creature immune to Blinded only is unaffected.
    "blindnessDeafness": {"sim": {"conditions": ["blinded"]}},   # AP3: Blinded "until the end of your next turn"
    # Package AO (AO13): Blinded "until the end of your next turn": the caster's turn, not the creature's.
    "colorSpray": {"sim": {"untilCasterTurn": "end"}},   # AP3: to the end of the caster's next turn
    "frostFingers": {"dpr": {"kind": "save", "ability": "con", "half": True, "dmg": "2d8", "dmgType": "cold", "area": True, "areaTargets": 2, "upDice": "1d8"}},
    "realityBreak": {"dpr": {"kind": "save", "ability": "wis", "half": False, "dmg": "52", "dmgType": ["psychic", "force", "cold"], "castNoDamage": True, "ongoing": True,
                     "effect": {"loseTurn": 0.2, "attackDis": 0.2, "advAll": 0.15}, "effectRepeat": True}},
    # Not a damage spell: the fire is only the burning webs; the spell is the Restrained condition.
    "web": {"drop": "dpr", "sim": {"name": "Web", "level": 2, "concentration": True, "targets": "area", "save": "dex",
            "effect": {"advAll": True, "attackDis": True, "restrained": True, "pin": True}, "catchEachTurn": True, "repeatSave": True, "repeatRate": 0.5, "escapeSave": "str", "generated": True}},   # AP15: pinned; the escape (an action, a STR check) on the pinned turns   # AO10: Restrained; a creature in the webs saves again at the start of its turns
    # 2024 Fear: a Frightened creature drops what it holds and must Dash away on its turns.
    # Package AO (19 Dec 2026): fled (F1, F2: left for last; a melee creature that saves spends its next turn coming back; F4: not under
    # Aura of Conquest, whose speed 0 leaves it nowhere to go); repeatRate 0.5 (F6: it saves only when it ends a turn out of the caster's sight; Adam, 26 Nov 2026 had
    # taken a save each turn as the nearest rule, and 19 Dec 2026 "Build the recommended set": half the turns).
    "fear": {"sim": {"effect": {"loseTurn": True, "attackDis": True, "fled": True, "notIncap": True}, "repeatSave": True, "repeatRate": 0.5}},
    # 2024 Stinking Cloud: Poisoned this way, it can't take an action or a Bonus Action.
    # Package AO (S2, 19 Dec 2026): a failed save costs that turn's action and Bonus Action, not its move: it walks out. One turn.
    "stinkingCloud": {"sim": {"effect": {"loseTurn": True, "attackDis": True, "notIncap": True}, "saveEachTurn": True, "turns": 1}},
    # Flesh to Stone: Restrained first; Petrified only after three failed saves.
    # Package AP (AP9, 19 Dec 2026; 2024 text): Restrained; Constructs succeed; it saves at the end of each of its turns until three
    # successes (free) or three failures (Petrified for the duration): threeOfAKind, not a repeat save that ends on the first success.
    "fleshToStone": {"sim": {"effect": {"advAll": True, "attackDis": True, "restrained": True}, "repeatSave": False, "threeOfAKind": True, "notTypes": ["construct"]}},
    # AP9: it saves again at the end of its turns and when it takes damage (with Advantage), and can't end its own Prone.
    "tashasHideousLaughter": {"sim": {"effect": {"loseTurn": True, "proneHold": True}, "repeatOnDamage": True, "damageSaveAdv": True}},
    "powerWordStun": {"status": "check", "why": "no save if it has 150 HP or fewer"},
    "eyebite": {"status": "check", "why": "a choice of three effects, a new target each turn"},
    "telekinesis": {"status": "check", "why": "a contest, not a save"},
    "holyAura": {"status": "skip", "why": "a protection on allies (blinds creatures that hit them)"},
    "modifyMemory": {"status": "skip", "why": "not a combat spell"},
    "investitureOfStone": {"status": "skip", "why": "a buff on the caster"},
    "investitureOfIce": {"status": "skip", "why": "a buff on the caster"},
    "investitureOfWind": {"status": "skip", "why": "a buff on the caster: a hand entry (sim/spells.js, package AP23 Q26)"},
    # dragonsBreath: package AP23 (Q24), its damage entry below (was skipped as a buff on an ally).
    "enlargeReduce": {"status": "skip", "why": "a buff or debuff on weapon damage, not damage of its own"},
    "elementalBane": {"status": "skip", "why": "a hand entry (sim/spells.js, package AP23 Q25): 2d6 on the caster's own damage"},
    "controlWater": {"status": "skip", "why": "terrain control; its damage needs positions"},
    # ---- 27 Oct 2026, Adam: True Strike, Conjure Elemental, Conjure Fey, Guardian of Faith ----
    # True Strike (2024): one weapon attack with the spellcasting ability for attack and damage (the
    # build's {mod} in the weapon's damage becomes the spellcasting modifier), + radiant from level 5.
    "trueStrike": {"dpr": {"kind": "rider", "singleAttack": True, "spellAbility": True,
                   "dmg": "{level >= 17 ? 3 : level >= 11 ? 2 : level >= 5 ? 1 : 0}d6", "dmgType": "radiant"}},
    # Conjure Elemental (2024): the spirit grabs a creature (DEX save: 8d8 of its element and Restrained,
    # repeating the save each turn), and each later round 4d8 again (a repeat save failed, or a new grab).
    "conjureElemental": {"dpr": {"kind": "save", "ability": "dex", "half": False, "dmg": "8d8", "dmgType": ["lightning", "thunder", "fire", "cold"], "upDice": "1d8",
                         "effect": {"advAll": True, "attackDis": True}, "effectRepeat": True, "ongoing": True,
                         "repeat": {"kind": "save", "ability": "dex", "half": False, "dmg": "4d8", "dmgType": ["lightning", "thunder", "fire", "cold"], "upDice": "1d8"}}},
    # Conjure Fey (2024): a melee spell attack when it appears, 3d12 + the spellcasting modifier psychic
    # and Frightened until the caster's next turn; the same with the bonus action on later turns.
    "conjureFey": {"dpr": {"kind": "attack", "dmg": "3d12+{smod}", "dmgType": "psychic", "upDice": "1d12",
                   "effect": {"attackDis": True}, "effectTurns": 1, "ongoing": True,
                   "repeat": {"kind": "attack", "dmg": "3d12+{smod}", "dmgType": "psychic", "upDice": "1d12", "bonusAction": True}}},
    # Guardian of Faith: no damage the turn it appears; from the next round 20 radiant (DEX save for half)
    # to one enemy a round (about 16 a round, under its 60 total within a 3-round fight). No concentration.
    "guardianOfFaith": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "20", "dmgType": "radiant", "castNoDamage": True, "ongoing": True,
                        "repeat": {"kind": "save", "ability": "dex", "half": True, "dmg": "20", "dmgType": "radiant"}}},
    # ---- Quick wins (27 Oct 2026): for any build that lists them (Adam's and Blu's hand entries stay) ----
    # Spiritual Weapon (2024, concentration): cast with the bonus action and swing at once; later
    # swings take the bonus action. 1d8 + the spellcasting modifier force, +1d8 a slot above 2nd.
    "spiritualWeapon": {"dpr": {"kind": "attack", "dmg": "1d8+{smod}", "dmgType": "force", "upDice": "1d8", "bonusAction": True, "ongoing": True, "withAttack": True,
                        "repeat": {"kind": "attack", "dmg": "1d8+{smod}", "dmgType": "force", "upDice": "1d8", "bonusAction": True}}},
    # Heat Metal: 2d8 fire with no roll on a creature holding or wearing metal (taken as Humanoids and
    # Giants, as Adam's), again with the bonus action on later turns; Disadvantage on its attacks.
    "heatMetal": {"dpr": {"kind": "auto", "dmg": "2d8", "dmgType": "fire", "upDice": "1d8", "onlyTypes": ["humanoid", "giant"],
                  "effect": {"attackDis": True}, "ongoing": True,
                  "repeat": {"kind": "auto", "dmg": "2d8", "dmgType": "fire", "upDice": "1d8", "onlyTypes": ["humanoid", "giant"], "bonusAction": True}}},
    # Bigby's Hand: the Clenched Fist when cast and with the bonus action on later turns, 5d8 force (+2d8 a slot).
    # The hand (AC 20, the caster's max HP) isn't a body: enemies rarely attack it.
    # Package AP23 (Q19, 20 Dec 2026): cast with the Grasping Hand (Huge or smaller, DEX save or Grappled: Disadvantage on attacks against
    # anyone but the hand, speed 0, escape as Grappler's against the spell DC), then the Clenched Fist on later turns.
    "bigbysHand": {"dpr": {"kind": "save", "ability": "dex", "half": False, "dmg": "0", "dmgType": "force", "ongoing": True,
                   "effect": {"attackDis": True, "pin": True}, "effectSpec": {"maxSize": 4, "escape": {"rate": 0.25}, "conditions": ["grappled"], "name": "Bigby's Hand (Grasping Hand)"},
                   "repeat": {"kind": "attack", "dmg": "5d8", "dmgType": "force", "upDice": "2d8", "bonusAction": True}}},
    # Package AP23 (Q24): on the caster itself, its action each turn (the cast turn too, cast with the Bonus Action): a 15-ft cone, DEX
    # save, 3d6 of the best of its five types (+3d6 a slot above 2nd).
    "dragonsBreath": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "3d6", "dmgType": ["acid", "cold", "fire", "lightning", "poison"], "area": True, "upDice": "3d6", "ongoing": True}},
    # Animate Objects (2024): as many Medium objects as the spellcasting modifier, each a Slam at the
    # spell attack for 1d4 + 3 force (+1d4 a slot above 5th), commanded with the bonus action (the turn
    # it's cast too). One body: AC 15, 10 HP an object (all of them standing or none: a simplification).
    "animateObjects": {"dpr": {"kind": "summon", "creature": {"name": "Animated Objects", "acFixed": 15, "hpEach": 10,
                       "saves": {"str": 3, "dex": 0, "con": 0, "int": -4, "wis": -4, "cha": -5}, "resist": [], "immune": ["poison", "psychic"],
                       "attack": {"name": "Slam", "dmg": "1d4+3", "dmgType": "force", "upDice": "1d4"}, "count": "{smod}",
                       "bonusAction": True, "position": "front"}}},
    # Weapon cantrips (Tasha's): one weapon attack (the Magic action, so no Extra Attack) with dice on the hit.
    "boomingBlade": {"dpr": {"kind": "rider", "singleAttack": True, "dmg": "{level >= 17 ? 3 : level >= 11 ? 2 : level >= 5 ? 1 : 0}d8", "dmgType": "thunder"}},
    "greenFlameBlade": {"dpr": {"kind": "rider", "singleAttack": True, "dmg": "{level >= 17 ? 3 : level >= 11 ? 2 : level >= 5 ? 1 : 0}d8", "dmgType": "fire",
                        "extra": [{"kind": "auto", "others": 1, "dmg": "{level >= 17 ? 3 : level >= 11 ? 2 : level >= 5 ? 1 : 0}d8+{smod}", "dmgType": "fire"}]}},
    # ---- Group 1 (27 Oct 2026): damage spells with an unusual shape ----
    "delayedBlastFireball": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "12d6", "dmgType": "fire", "area": True, "upDice": "1d6"}},
    # Immolation: 8d6, then 4d6 on each later turn while it burns (its repeat save not counted).
    "immolation": {"dpr": {"kind": "save", "ability": "con", "half": True, "dmg": "8d6", "dmgType": "fire",
                   "extra": [{"kind": "save", "ability": "con", "half": False, "dmg": "4d6", "dmgType": "fire", "dot": {}}]}},
    "mentalPrison": {"dpr": {"kind": "save", "ability": "int", "half": True, "dmg": "5d10", "dmgType": "psychic", "effect": {"advAll": True, "attackDis": True}}},
    "weird": {"dpr": {"kind": "save", "ability": "wis", "half": True, "dmg": "10d10", "dmgType": "psychic", "area": True, "effect": {"attackDis": True}, "effectRepeat": True}},
    # Prismatic Spray: the damaging colours' 12d6 (each creature's best-resisted colour not counted); Indigo and Violet ignored.
    # Package AP23 (Q9, 20 Dec 2026): by its table, a d8 a target: 1-5 a damage ray, 6 Indigo, 7 Violet, 8 two rays (rerolling 8s).
    # Damage rays a target: 5/8 + 1/8 x 2 x 5/7 = 0.804 (count); Indigo and Violet each 1/8 + 1/8 x 2/7 = 0.161 (chance). Indigo:
    # Restrained, CON saves tallied to three (Petrified on three failures); Violet: Blinded to the start of the caster's next turn, then a
    # WIS save or sent to another plane (out of the fight).
    "prismaticSpray": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "12d6", "dmgType": ["fire", "acid", "lightning", "poison", "cold"], "area": True,
                               "count": 0.804, "effect": {"restrained": True},
                               "effectSpec": {"chance": 0.161, "threeOfAKind": True, "tallySave": "con", "conditions": ["restrained"], "name": "Prismatic Spray (Indigo)"},
                               "extra": [{"kind": "save", "ability": "dex", "half": False, "dmg": "0", "area": True, "effect": {"advAll": True, "attackDis": True},
                                          "effectName": "Prismatic Spray (Violet)",
                                          "effectSpec": {"chance": 0.161, "untilCasterTurn": True, "conditions": ["blinded"],
                                                         "thenOnCaster": {"save": "wis", "effect": {"loseTurn": True}, "name": "Prismatic Spray (another plane)"}}}]}},
    # Package AP23 (Q6): Disadvantage on its attack rolls while it lasts; a WIS save at the end of each of its turns, a failure the 4d10
    # again (dot.repeatSave), a success ends it.
    "phantasmalKiller": {"dpr": {"kind": "save", "ability": "wis", "half": True, "dmg": "4d10", "dmgType": "psychic", "upDice": "1d10", "dot": {"repeatSave": True},
                                 "effect": {"attackDis": True}, "effectRepeat": True}},
    # Package AP23 (Q7): no reactions until the end of its next turn, and that turn only one of move, action or Bonus Action (oneOf, as
    # Abjure Foes; its Bonus Action share 1.2%). One more target a slot level above 2nd (counted as one more of the same).
    "tashasMindWhip": {"dpr": {"kind": "save", "ability": "int", "half": True, "dmg": "3d6", "dmgType": "psychic", "perSlotCount": 1,
                               "effect": {"oneOf": True, "loseTurn": 0.012, "noReact": True}, "effectTurns": 1}},
    # Package AP23 (Q8): it can't cast spells (as Silence: its Counterspell, Shield, Dispel Magic go), for 30 days.
    "befuddlement": {"dpr": {"kind": "save", "ability": "int", "half": True, "dmg": "10d12", "dmgType": "psychic", "effect": {"silenced": True}}},
    "psychicScream": {"dpr": {"kind": "save", "ability": "int", "half": True, "dmg": "14d6", "dmgType": "psychic", "area": 9, "effect": {"loseTurn": True, "advAll": True}, "effectRepeat": True}},
    # Melf's Minute Meteors: two meteors when cast, then two with the bonus action on each later turn.
    "melfsMinuteMeteors": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "2d6", "dmgType": "fire", "area": 1, "count": 2, "ongoing": True,
                           "repeat": {"kind": "save", "ability": "dex", "half": True, "dmg": "2d6", "dmgType": "fire", "area": 1, "count": 2, "bonusAction": True}}},
    # Crown of Stars: no damage when cast; a 4d12 mote with the bonus action on each later turn (no concentration).
    "crownOfStars": {"dpr": {"kind": "attack", "dmg": "4d12", "dmgType": "radiant", "castNoDamage": True, "ongoing": True,
                     "repeat": {"kind": "attack", "dmg": "4d12", "dmgType": "radiant", "bonusAction": True}}},
    "mordenkainensSword": {"dpr": {"kind": "attack", "dmg": "4d12", "dmgType": "force", "ongoing": True,
                           "repeat": {"kind": "attack", "dmg": "4d12", "dmgType": "force", "bonusAction": True}}},
    # Follow-up actions (followUp): on each later turn the caster can use its action to do it again,
    # with no slot, while the spell is up (concentration). Call Lightning: a bolt when cast, then one
    # with the Magic action on later turns (the storm's 4d10 and the cloud's height not counted).
    "callLightning": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "3d10", "dmgType": "lightning", "area": 1, "upDice": "1d10",
                      "followUp": {"kind": "save", "ability": "dex", "half": True, "dmg": "3d10", "dmgType": "lightning", "area": 1, "upDice": "1d10"}}},
    # Flame Blade (2024): cast with the bonus action, then a melee spell attack with the Magic action,
    # that turn and on later turns: 3d6 fire + the spellcasting modifier, +1d6 a slot above 2nd.
    "flameBlade": {"dpr": {"kind": "attack", "dmg": "3d6+{smod}", "dmgType": "fire", "upDice": "1d6", "bonusAction": True,
                   "followUp": {"kind": "attack", "dmg": "3d6+{smod}", "dmgType": "fire", "upDice": "1d6"}}},
    # Vampiric Touch: a melee spell attack when cast and with the Magic action on later turns (its healing not counted).
    "vampiricTouch": {"dpr": {"kind": "attack", "dmg": "3d6", "dmgType": "necrotic", "upDice": "1d6",
                      "followUp": {"kind": "attack", "dmg": "3d6", "dmgType": "necrotic", "upDice": "1d6"}}},
    # Bestow Curse: the curse that wastes its action on a failed WIS save at the start of each of its turns (saveEachTurn,
    # Adam, 26 Nov 2026; it was taken as half its turns).
    # Package AP (AP5, 19 Dec 2026): a first save, then the Dodge curse's save each turn; a Dodge isn't Incapacitated, and attacks on it
    # have Disadvantage that turn (taken as +4 AC: acMod -4).
    "bestowCurse": {"drop": "dpr", "sim": {"name": "Bestow Curse", "level": 3, "concentration": True, "targets": 1, "save": "wis", "effect": {"loseTurn": True, "notIncap": True, "acMod": -4}, "saveEachTurn": True, "firstSave": True, "generated": True}},

    # ---- Flagged spells fixed by hand (27 Oct 2026). A "dpr" here replaces the read one entirely. ----
    # Several rays, beams or darts: count (a template for cantrips), perSlotCount per slot level above.
    "scorchingRay": {"dpr": {"kind": "attack", "dmg": "2d6", "dmgType": "fire", "count": 3, "perSlotCount": 1}},
    "eldritchBlast": {"dpr": {"kind": "attack", "dmg": "1d10", "dmgType": "force", "count": "{level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1}"}},
    "magicMissile": {"dpr": {"kind": "auto", "dmg": "1d4+1", "dmgType": "force", "count": 3, "perSlotCount": 1}},
    # Chromatic Orb (2024): when two or more of its d8s show the same number, the orb leaps to another creature
    # within 30 ft with a new attack roll, at most as many leaps as the slot's level (12 Nov 2026: the read entry
    # had no leap, so the spell read as one target's worth; the engine's attack.leap prices the chain).
    "chromaticOrb": {"dpr": {"kind": "attack", "dmg": "3d8", "dmgType": ["acid", "cold", "fire", "lightning", "poison", "thunder"], "upDice": "1d8",
                     "leap": {"sides": 8, "max": "slot"}}},
    # Several targets: area as a number of other creatures, or the same attack at others.
    "chainLightning": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "10d8", "dmgType": "lightning", "area": 3}},
    "acidSplash": {"dpr": {"kind": "save", "ability": "dex", "half": False, "dmg": "{level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1}d6", "dmgType": "acid", "area": 1}},
    "wordOfRadiance": {"dpr": {"kind": "save", "ability": "con", "half": False, "dmg": "{level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1}d6", "dmgType": "radiant", "area": 1}},
    "steelWindStrike": {"dpr": {"kind": "attack", "dmg": "6d10", "dmgType": "force", "others": 4}},
    # Thunder and radiant together: counted as radiant.
    "destructiveWave": {"dpr": {"kind": "save", "ability": "con", "half": True, "dmg": "10d6", "dmgType": "radiant", "area": True, "effect": {"prone": True}}},
    # Two damage parts: extra parts are more components of the same turn.
    "iceKnife": {"dpr": {"kind": "attack", "dmg": "1d10", "dmgType": "piercing",
                 "extra": [{"kind": "save", "ability": "dex", "half": False, "dmg": "2d6", "dmgType": "cold", "area": 1, "upDice": "1d6"}]}},
    "iceStorm": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "2d10+4d6", "dmgType": "cold", "area": True, "upDice": "1d10"}},
    # The 2d4 at the end of its next turn counted with the hit; half on a miss not counted.
    "melfsAcidArrow": {"dpr": {"kind": "attack", "dmg": "6d4", "dmgType": "acid", "upDice": "2d4"}},
    "vitriolicSphere": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "10d4", "dmgType": "acid", "area": True, "upDice": "2d4",
                        "extra": [{"kind": "save", "ability": "dex", "half": False, "dmg": "5d4", "dmgType": "acid", "area": True}]}},
    # Witch Bolt (2024): 2d12 on the hit, then 1d12 with the bonus action on each later turn.
    "witchBolt": {"dpr": {"kind": "attack", "dmg": "2d12", "dmgType": "lightning", "upDice": "1d12", "ongoing": True,
                  "repeat": {"kind": "auto", "dmg": "1d12", "dmgType": "lightning", "upDice": "1d12", "bonusAction": True}}},
    "synapticStatic": {"dpr": {"kind": "save", "ability": "int", "half": True, "dmg": "8d6", "dmgType": "psychic", "area": True,
                       "effect": {"attackMod": 3.5}, "effectRepeat": True}},
    # Heal: 70 HP (+10 a slot above 6th); Power Word Heal: all of them, and ends several conditions.
    "heal": {"sim": {"name": "Heal", "level": 6, "concentration": False, "targets": "ally", "heal": {"dice": "70", "mod": False, "upDice": "10"},
             "cure": ["blinded", "deafened", "poisoned"], "generated": True}},
    "powerWordHeal": {"sim": {"name": "Power Word Heal", "level": 9, "concentration": False, "targets": "ally", "heal": {"dice": "999", "mod": False},
                      "cure": ["charmed", "frightened", "paralyzed", "poisoned", "stunned"], "generated": True}},
    "grease": {"sim": {"name": "Grease", "level": 1, "concentration": False, "targets": "area", "save": "dex", "effect": {"proneHold": True}, "saveEachTurn": True, "prone": True, "generated": True}},   # AP22: Prone again on a failed save each turn there
    # Riders on the caster's weapon hit (kind "rider"): added to the build's at-will attack, or the
    # option named in its damageSpells entry ("with"). The bonus action in 2024. extraRiders: more
    # dice on the same hit; save: the rider's damage needs a failed save; dot: damage over time;
    # effect + effectSave: a condition on a failed save (turns 1: until the end of the caster's next turn).
    "divineSmite": {"dpr": {"kind": "rider", "dmg": "2d8", "dmgType": "radiant", "upDice": "1d8",
                    "extraRiders": [{"dmg": "1d8", "dmgType": "radiant", "vs": "fiend|undead"}]}},
    # Rune Strike (World of Warcraft; the Death Knight's Runic Smite, Import P 3f B2): Divine Smite's shape, necrotic, + 1d8 against a Celestial.
    "runeStrike": {"dpr": {"kind": "rider", "dmg": "2d8", "dmgType": "necrotic", "upDice": "1d8",
                   "extraRiders": [{"dmg": "1d8", "dmgType": "necrotic", "vs": "celestial"}]}},
    # ---- Import P 3f-5 (Adam, 7 Dec 2026, ruling G): World of Warcraft's spells read by hand. Speed changes, light and movement have no
    # effect here; a rider's self-heal or temporary HP isn't counted unless said.
    "azureStrike": {"dpr": {"kind": "attack", "dmg": "2d6", "dmgType": "force", "count": 2, "upDice": "1d6"}},
    "chainsOfIce": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "1d10", "dmgType": "cold", "upDice": "1d10"}},
    "consumeSoul": {"dpr": {"kind": "save", "ability": "con", "half": True, "dmg": "4d4", "dmgType": "force", "upDice": "1d4"}},
    # Death and Decay: the curse's 1d6 on a party attack's hit next turn taken as landing on each cursed creature.
    "deathAndDecay": {"dpr": {"kind": "save", "ability": "wis", "half": True, "dmg": "2d6", "dmgType": "necrotic", "area": True,
                      "extra": [{"kind": "save", "ability": "wis", "half": False, "dmg": "1d6", "dmgType": "necrotic", "area": True}]}},
    # Emberstorm: its burning 1d8 for two of each creature's turns (A5).
    "emberstorm": {"dpr": {"kind": "save", "ability": "con", "half": True, "dmg": "6d8", "dmgType": "fire", "area": True, "upDice": "1d8",
                   "extra": [{"kind": "auto", "dmg": "2d8", "dmgType": "fire", "area": True}]}},
    "eruption": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "3d8", "dmgType": "fire", "area": True, "upDice": "1d8"}},
    "eyeBeam": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "3d6", "dmgType": "force", "area": 2, "upDice": "1d6",
                "followUp": {"kind": "save", "ability": "dex", "half": True, "dmg": "3d6", "dmgType": "force", "area": 2, "upDice": "1d6"}}},
    "felRush": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "2d6", "dmgType": "fire", "area": 2, "upDice": "1d6"}},
    # Flurry: three shards (+ one a slot level); a crit's Restrained not counted.
    "flurry": {"dpr": {"kind": "attack", "dmg": "3d6", "dmgType": "cold", "count": 3, "perSlotCount": 1, "effect": {"restrained": True}, "effectOnCrit": True, "effectTurns": 1}},
    "frostNova": {"dpr": {"kind": "save", "ability": "con", "half": True, "dmg": "2d6", "dmgType": "cold", "area": True, "upDice": "1d6",
                  "effect": {"restrained": True}, "effectTurns": 1}},
    "frostscythe": {"dpr": {"kind": "save", "ability": "con", "half": True, "dmg": "3d8", "dmgType": "cold", "area": True, "upDice": "1d8"}},
    "infernalStrike": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "2d6", "dmgType": "fire", "area": 2, "upDice": "1d6",
                       "effect": {"othersDis": True}, "effectTurns": 1}},
    "leechingStrike": {"dpr": {"kind": "rider", "dmg": "3d8", "dmgType": "necrotic", "upDice": "1d8"}},
    # Living Flame: Searing Flames on a creature (Healing Flames not counted); one more target for every two slot levels above 1.
    "livingFlame": {"dpr": {"kind": "attack", "dmg": "2d8", "dmgType": "fire", "count": 1, "perSlotCount": 0.5}},
    # Moonfire (a bonus action): its 1d8 at the end of the creature's next turn on a failed save.
    "moonfire": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "2d8", "dmgType": "radiant", "upDice": "1d8", "bonusAction": True,
                 "extra": [{"kind": "save", "ability": "dex", "half": False, "dmg": "1d8", "dmgType": "radiant", "upDice": "1d8"}]}},
    # Psychic Horror: Stunned until the end of the caster's next turn on a failed save (Frightened after it: the stun counted).
    "psychicHorror": {"dpr": {"kind": "save", "ability": "wis", "half": True, "dmg": "2d10", "dmgType": "psychic", "upDice": "1d10",
                      "effect": {"loseTurn": True, "advAll": True}, "effectTurns": 1}},
    "remorselessWinter": {"dpr": {"kind": "save", "ability": "con", "half": True, "dmg": "6d6", "dmgType": "cold", "area": True, "upDice": "1d6"}},
    "scourgeStrike": {"dpr": {"kind": "rider", "dmg": "2d6", "dmgType": "necrotic", "upDice": "1d6", "effect": {"attackDis": True}, "effectSave": "con", "effectRepeat": True}},
    # Serpent Sting: Poisoned with no save; 2d6 on each failed save at the end of its turns until one succeeds.
    "serpentSting": {"dpr": {"kind": "rider", "dmg": "4d6", "dmgType": "poison", "extraRiders": [{"dmg": "2d6", "dmgType": "poison", "dot": {"ability": "con"}}],
                     "effect": {"attackDis": True}, "effectRepeat": True}},
    # Shadow Word: Pain: 1d10 + its modifier, then 1d10 at the start of each of its turns until it saves.
    "shadowWordPain": {"dpr": {"kind": "save", "ability": "wis", "half": True, "dmg": "1d10+{smod}", "dmgType": "psychic", "upDice": "1d10",
                       "extra": [{"kind": "save", "ability": "wis", "half": False, "dmg": "1d10", "dmgType": "psychic", "dot": {}}]}},
    # Shattering Star: its − 2 AC until the caster's next turn not counted.
    "shatteringStar": {"dpr": {"kind": "attack", "dmg": "10d8", "dmgType": "force", "upDice": "1d8", "effect": {"acMod": 2}, "effectTurns": 1}},
    "sigilOfFlame": {"dpr": {"kind": "save", "ability": "con", "half": True, "dmg": "2d8", "dmgType": "fire", "upDice": "1d8",
                     "extra": [{"kind": "save", "ability": "con", "half": False, "dmg": "1d8", "dmgType": "fire", "area": 1, "upDice": "1d8"}]}},
    # Soul Reap: the 6s that roll again (at most its modifier): about one more d6.
    # Soul Reap's 6s: each d6 a 1 in 6 to add another (which can roll 6 again): n / 5 more dice, at most its modifier.
    "soulReap": {"dpr": {"kind": "attack", "dmg": "6d6+{Math.min(smod, 1.2) * 3.5}", "dmgType": "force", "upDice": "1d6"}},
    # Starfall: its Druid level on each creature still in the cylinder at the end of its turn (until the caster's next turn).
    "starfall": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "7d8", "dmgType": "radiant", "area": True,
                 "extra": [{"kind": "auto", "dmg": "{druid}", "dmgType": "radiant", "area": True}]}},
    # Throw Glaive: 1d8 slashing + 1d8 fire, then a ricochet to another creature for each slot level.
    "throwGlaive": {"dpr": {"kind": "attack", "dmg": "1d8+1d8", "dmgType": "fire", "count": 2, "perSlotCount": 1}},
    # Upheaval: 3d8 fire + 1d12 bludgeoning, and the 10-foot fall (1d6) on a failed save.
    "upheaval": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "3d8", "dmgType": "fire", "area": True,
                 "extra": [{"kind": "save", "ability": "dex", "half": True, "dmg": "1d12", "dmgType": "bludgeoning", "area": True, "upDice": "1d12"},
                           {"kind": "save", "ability": "dex", "half": False, "dmg": "1d6", "dmgType": "bludgeoning", "area": True}]}},
    # Void Eruption (a bonus action): the burst, then a Void Bolt with the bonus action on each later turn.
    "voidEruption": {"dpr": {"kind": "save", "ability": "con", "half": True, "dmg": "5d6", "dmgType": "necrotic", "area": True, "bonusAction": True, "ongoing": True,
                     "repeat": {"kind": "attack", "dmg": "2d6+{smod}", "dmgType": "necrotic", "bonusAction": True}}},
    # Consecration: 1d8 radiant on each enemy starting its turn in it (as Spirit Guardians' aura, no save).
    "consecration": {"dpr": {"kind": "auto", "dmg": "1d8", "dmgType": "radiant", "area": True, "ongoing": True, "castNoDamage": True}},
    # Breath of Eons: the curse's 1d10 on its target's next damage, once a turn (as a mark on its own turns).
    "breathOfEons": {"dpr": {"kind": "mark", "dmg": "1d10", "dmgType": "force", "castAction": True}},
    # Metamorphosis (a bonus action, no concentration): Havoc's 1d6 fire on its melee weapon hits (Devourer and Vengeance not chosen).
    "metamorphosis": {"dpr": {"kind": "mark", "dmg": "1d6", "dmgType": "fire", "meleeOnly": True}},
    # Self and ally buffs: hand entries in sim/spells.js (Import P 3f-5).
    "blisteringScales": {"status": "skip", "why": "a hand entry in sim/spells.js (Import P 3f-5)"},
    "demonSpikes": {"status": "skip", "why": "a hand entry in sim/spells.js (Import P 3f-5)"},
    "ebonMight": {"status": "skip", "why": "a hand entry in sim/spells.js (Import P 3f-5)"},
    "apotheosis": {"status": "skip", "why": "a hand entry in sim/spells.js (Import P 3f-5)"},
    "treeOfLife": {"status": "skip", "why": "a hand entry in sim/spells.js (Import P 3f-5)"},
    "vampiricBlood": {"status": "skip", "why": "a hand entry in sim/spells.js (Import P 3f-5)"},
    "regrowth": {"sim": {"name": "Regrowth", "level": 3, "concentration": True, "targets": "ally", "heal": {"dice": "3d8+9", "mod": False}, "generated": True}},
    # 3f-5 rulings (Adam, 7 Dec 2026; imports/P_3F5_SPELLS_RULINGS.md).
    # S5 Curse of Agony: damage on every save, the die stepping up on each failure (d4 to d12), until a success or the fight's end.
    "curseOfAgony": {"dpr": {"kind": "save", "ability": "con", "half": False, "dmg": "1d4", "dmgType": "psychic", "escalate": [2.5, 3.5, 4.5, 5.5, 6.5]}},
    # S2 Hand of Gul'dan: the burst, then 1d8 fire + 1d8 necrotic on the creatures in it each later round.
    "handOfGuldan": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "2d8", "dmgType": "fire", "area": True, "ongoing": True,
                     "extra": [{"kind": "save", "ability": "dex", "half": True, "dmg": "2d8", "dmgType": "necrotic", "area": True}],
                     "repeat": {"kind": "save", "ability": "dex", "half": True, "dmg": "1d8", "dmgType": "fire", "area": True},
                     "alsoOngoing": [{"kind": "save", "ability": "dex", "half": True, "dmg": "1d8", "dmgType": "necrotic", "area": True}]}},
    # S3 Rain of Fire: the burst, then 3d8 on the creatures in it each later round; the caster's spell attacks at Advantage, + 1d6 necrotic.
    "rainOfFire": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "3d8", "dmgType": "fire", "area": True, "upDice": "1d8", "ongoing": True,
                   "repeat": {"kind": "save", "ability": "dex", "half": True, "dmg": "3d8", "dmgType": "fire", "area": True, "upDice": "1d8"},
                   "buffExtra": {"advantage": True, "spellOnly": True, "riders": [{"on": "everyHit", "dmg": "1d6", "dmgType": "necrotic", "spell": True}]}}},
    # S4 Combustion (no concentration): 3d8 on a creature next to it on half its turns; its spell attacks at Advantage (fire immunity: the build).
    # Combustion's 3d8: build.auraTurn on the creatures next to it (builds/classes.js); the spell here the buff (Advantage on its spell attacks).
    "combustion": {"dpr": {"kind": "mark", "dmg": "0", "dmgType": "fire", "castAction": True, "buffOnly": True,
                   "buffExtra": {"advantage": True, "spellOnly": True, "riders": []}}},
    # S1 Holy Nova: the damage (its healing: builds/classes.js onTurn).
    "holyNova": {"dpr": {"kind": "save", "ability": "con", "half": True, "dmg": "5d6", "dmgType": "radiant", "area": True, "upDice": "1d6"}},
    # S12, S13: no effect here.
    "roarOfUrsoc": {"status": "skip", "why": "no effect here (Import P 3f-5 S12: a round's taunt in a Wild Shape form)"},
    "deathGrip": {"status": "skip", "why": "no effect here (Import P 3f-5 S13: a pull)"},
    "rescue": {"status": "skip", "why": "no effect here (Import P 3f-5 S13: a teleport)"},
    "feralProwl": {"status": "skip", "why": "no effect here (Import P 3f-5 S13: invisible until it attacks)"},
    "innervate": {"status": "skip", "why": "no effect here (Import P 3f-5 S13: a 4th-level slot for a 5th)"},
    "entropicEmbrace": {"status": "skip", "why": "no effect here (Import P 3f-5 S13: its trigger, both dice the same)"},
    "searingSmite": {"dpr": {"kind": "rider", "dmg": "1d6", "dmgType": "fire", "upDice": "1d6",
                     "extraRiders": [{"dmg": "1d6", "dmgType": "fire", "upDice": "1d6", "dot": {"ability": "con"}}]}},
    "thunderousSmite": {"dpr": {"kind": "rider", "dmg": "2d6", "dmgType": "thunder", "upDice": "1d6", "effect": {"prone": True}, "effectSave": "str"}},
    "wrathfulSmite": {"dpr": {"kind": "rider", "dmg": "1d6", "dmgType": "necrotic", "upDice": "1d6", "effect": {"attackDis": True}, "effectSave": "wis", "effectRepeat": True}},
    "blindingSmite": {"dpr": {"kind": "rider", "dmg": "3d8", "dmgType": "radiant", "upDice": "1d8", "effect": {"advAll": True, "attackDis": True}, "effectSave": "con", "effectRepeat": True}},
    "staggeringSmite": {"dpr": {"kind": "rider", "dmg": "4d6", "dmgType": "psychic", "upDice": "1d6", "effect": {"loseTurn": True, "advAll": True}, "effectSave": "wis", "effectTurns": 1}},
    # Package AP23 (Q5): left at 50 HP or fewer by the hit, a CHA save or banished (Incapacitated, gone) while the spell lasts: as Banishment.
    "banishingSmite": {"dpr": {"kind": "rider", "dmg": "5d10", "dmgType": "force", "upDice": "1d10", "effect": {"loseTurn": True}, "effectSave": "cha",
                               "effectSpec": {"maxHpLeft": 50, "conditions": ["incapacitated"]}}},
    "shiningSmite": {"dpr": {"kind": "rider", "dmg": "2d6", "dmgType": "radiant", "upDice": "1d6", "effect": {"advAll": True}}},
    "ensnaringStrike": {"dpr": {"kind": "rider", "dmg": "1d6", "dmgType": "piercing", "upDice": "1d6", "dot": {"gate": {"ability": "str"}},
                        "effect": {"advAll": True, "attackDis": True}, "effectSave": "str", "advFromSize": 3}},
    # Hail of Thorns (2024): 1d10 (+1d10 a slot above 1st) on the creature hit, DEX save for half; was 2d10 from the first commit
    # with no reason given (fixed 11 Dec 2026). The creatures within 5 feet of it aren't counted (assumption).
    "hailOfThorns": {"dpr": {"kind": "rider", "dmg": "1d10", "dmgType": "piercing", "upDice": "1d10", "save": {"ability": "dex", "onSave": "half"}}},
    # Lightning Arrow replaces the arrow's damage; counted on top of it (a small overcount).
    "lightningArrow": {"dpr": {"kind": "rider", "dmg": "4d8", "dmgType": "lightning", "upDice": "1d8"}},
    # Marks: a bonus-action cast with the turn's attack, then dice on every hit for the fight (lasts:
    # Hunter's Mark and Hex last through a short rest from a 3rd-level slot, as the 2024 durations).
    # moves (package AH, AH11): the mark is moved to a new creature with a bonus action when its creature drops to 0 HP.
    "huntersMark": {"dpr": {"kind": "mark", "dmg": "1d6", "dmgType": "force", "lasts": "{slot >= 3 ? 'day' : 'rest'}", "moves": True}},
    "hex": {"dpr": {"kind": "mark", "dmg": "1d6", "dmgType": "necrotic", "lasts": "{slot >= 3 ? 'day' : slot === 2 ? 1 : 'rest'}", "moves": True}},
    "divineFavor": {"dpr": {"kind": "mark", "dmg": "1d4", "dmgType": "radiant"}},
    # Swift Quiver (2024): when you cast it and as a Bonus Action on later turns, two attacks with a weapon that fires
    # Ammunition, while you concentrate. kind weaponAttacks: the build's own weapon attack, count times (19 Nov 2026).
    # Package 3 (20 Nov 2026). Cloud of Daggers (2024): 4d4 with no save to the creature in its 5-ft Cube when it appears and when a creature ends
    # its turn there, +4d4 a slot level above 2nd.
    "cloudOfDaggers": {"dpr": {"kind": "auto", "dmg": "4d4", "dmgType": "slashing", "upDice": "4d4", "ongoing": True}},
    # Draconic Transformation: cast with the bonus action beside the turn's attack, a 60-ft cone of 6d8 Force (DEX half) that turn and as the
    # bonus action on each later turn while it lasts (as Spiritual Weapon is played).
    "draconicTransformation": {"dpr": {"kind": "save", "dmg": "6d8", "dmgType": "force", "ability": "dex", "half": True, "area": True, "bonusAction": True,
                               "ongoing": True, "withAttack": True,
                               "repeat": {"kind": "save", "dmg": "6d8", "dmgType": "force", "ability": "dex", "half": True, "area": True, "bonusAction": True}}},
    # Arcana Unleashed (package 1, 20 Nov 2026), read wrongly by the generic reader:
    # Power Word Pain: 6d8 Force with no save (the CON save only ends the Charmed condition, not modelled).
    "powerWordPain": {"dpr": {"kind": "auto", "dmg": "6d8", "dmgType": "force"}},
    "swiftQuiver": {"dpr": {"kind": "weaponAttacks", "count": 2, "ammunition": True}},
    # Package 4a (20 Nov 2026). Grasping Vine (2024): cast with the bonus action beside the turn's attack, a melee spell attack of 4d8 bludgeoning,
    # and the same attack with the bonus action on later turns (as Spiritual Weapon). A hit Grapples a Huge or smaller creature (2024: Disadvantage on
    # its attacks against anyone but the grappler, the vine: attackDis), with no save; its escape check is played as a STR save against the spell DC
    # at the end of each of its turns (ruling 7). One grapple counted, higher slots add nothing (ruling 8); the pull isn't counted.
    # ---- Package 8 (Adam, 23 Nov 2026: "I'm happy with them. Proceed"): buffs, summons, protections ----
    # Battle Familiar: the Brute form (AC 13 + spell level: the stat block's "+ 2 (Brute only)"); its Rend read from the bestiary.
    "battleFamiliar": {"summonPatch": {"acBase": 13, "form": "Brute"}},
    # Summon Dinosaur: the Tyrannosaur (its Bite, the best attack the reader picks; AC 11 + spell level, the Ankylosaur's +2 not taken).
    "summonDinosaur": {"summonPatch": {"form": "Tyrannosaur"}},
    # ---- Package Q-2 (Adam, 7 Dec 2026; imports/Q_SPECIES_SPELLS_RULINGS.md D1-D17): the uncast "to check" spells ----
    # D1 Enervation (Arcana Unleashed): DEX save, 6d8 necrotic (half on a success, when it also ends); then 2d8 with the bonus action on
    # later turns while it lasts; half the necrotic back as HP (builds/classes.js selfHeals on its turns).
    "enervation": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "6d8", "dmgType": "necrotic", "upDice": "1d8", "ongoing": True,
                   "repeat": {"kind": "auto", "dmg": "2d8", "dmgType": "necrotic", "bonusAction": True}}},
    # D2 Negative Energy Flood (Arcana Unleashed): CON save, 3d10 + 25 necrotic, half on a success; not on Undead (it heals them); the Zombie none.
    "negativeEnergyFlood": {"dpr": {"kind": "save", "ability": "con", "half": True, "dmg": "3d10+25", "dmgType": "necrotic", "upDice": "1d10", "onlyTypes": ["aberration", "beast", "celestial", "dragon", "elemental", "fey", "fiend", "giant", "humanoid", "monstrosity", "ooze", "plant", "construct"]}},
    # D3 Spirit Lantern (Arcana Unleashed, no concentration): soul fragments from the creatures that die in its light, spent with the bonus
    # action: 4d8 + modifier necrotic, CON save for half. Nothing when cast; on later turns a fragment three times in four (the fight's kills).
    "spiritLantern": {"dpr": {"kind": "save", "ability": "con", "half": True, "dmg": "0", "dmgType": "necrotic", "ongoing": True,
                      "repeat": {"kind": "save", "ability": "con", "half": True, "dmg": "{0.75 * (18 + smod)}", "dmgType": "necrotic", "bonusAction": True}}},
    # D4 Abi-Dalzim's Horrid Wilting: 30-foot cube, CON save, 12d8 necrotic; Constructs and Undead unaffected.
    "abiDalzimsHorridWilting": {"dpr": {"kind": "save", "ability": "con", "half": True, "dmg": "12d8", "dmgType": "necrotic", "area": True, "onlyTypes": ["aberration", "beast", "celestial", "dragon", "elemental", "fey", "fiend", "giant", "humanoid", "monstrosity", "ooze", "plant"]}},
    # D5 Wall of Light: CON save, 4d8 radiant and Blinded (a repeat save each turn) on the creatures in its line; then its action's beam,
    # a 4d8 ranged spell attack, on later turns while it lasts.
    "wallOfLight": {"dpr": {"kind": "save", "ability": "con", "half": True, "dmg": "4d8", "dmgType": "radiant", "area": True, "areaTargets": 3, "upDice": "4d8",
                    "effect": {"attackDis": True, "advAll": True}, "effectRepeat": True,
                    "followUp": {"kind": "attack", "dmg": "4d8", "dmgType": "radiant", "upDice": "4d8"}}},
    # D6 Wall of Ice: 10d6 cold (DEX half) on the creatures inside a 10-foot globe when it appears; the wall and its frigid air none.
    "wallOfIce": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "10d6", "dmgType": "cold", "area": True, "areaTargets": 3, "upDice": "2d6"}},
    # D7 Whirlwind: 10d6 bludgeoning (DEX half) and Restrained on the creatures in it when it appears; its action moves it onto one creature
    # on later turns (10d6, Restrained on a failed save).
    "whirlwind": {"dpr": {"kind": "save", "ability": "dex", "half": True, "dmg": "10d6", "dmgType": "bludgeoning", "area": True, "areaTargets": 3, "effect": {"restrained": True},
                  "followUp": {"kind": "save", "ability": "dex", "half": True, "dmg": "10d6", "dmgType": "bludgeoning", "effect": {"restrained": True}}}},
    # D8 Wrath of Nature: from its next turn, half the cube's creatures (trees aren't everywhere) DEX save or 4d6 slashing; a rock with the
    # bonus action, 3d8 bludgeoning at the spell attack.
    "wrathOfNature": {"dpr": {"kind": "save", "ability": "dex", "dmg": "0", "dmgType": "slashing", "area": True, "areaTargets": 10, "ongoing": True,
                      "repeat": {"kind": "save", "ability": "dex", "dmg": "4d6", "dmgType": "slashing", "area": True, "areaTargets": 10},
                      "alsoOngoing": [{"kind": "attack", "dmg": "3d8", "dmgType": "bludgeoning", "bonusAction": True}]}},
    # D9 Earthquake: on the enemies only (cast at range): DEX save or Prone when cast and at the end of each of its turns; fissures none.
    "earthquake": {"dpr": {"kind": "save", "ability": "dex", "dmg": "0", "dmgType": "bludgeoning", "area": True, "areaTargets": 20, "effect": {"prone": True}, "ongoing": True,
                   "repeat": {"kind": "save", "ability": "dex", "dmg": "0", "dmgType": "bludgeoning", "area": True, "areaTargets": 20, "effect": {"prone": True}}}},
    # D10 Storm of Vengeance: on the enemies only: CON save or 2d6 thunder when it forms; then the rounds in order, taken as their average
    # over the next three (acid 4d6 on all, six 10d6 lightning bolts with a DEX save for half, hail 2d6 on all).
    "stormOfVengeance": {"dpr": {"kind": "save", "ability": "con", "dmg": "2d6", "dmgType": "thunder", "area": True, "areaTargets": 20, "ongoing": True,
                         "repeat": {"kind": "auto", "dmg": "{14 / 3}", "dmgType": "acid", "area": True, "areaTargets": 20},
                         "alsoOngoing": [{"kind": "save", "ability": "dex", "half": True, "dmg": "{35 / 3}", "dmgType": "lightning", "area": True, "areaTargets": 6},
                                         {"kind": "auto", "dmg": "{7 / 3}", "dmgType": "bludgeoning", "area": True, "areaTargets": 20}]}},
    # D11 Mordenkainen's Faithful Hound (8 hours, no concentration): on each of its later turns, one front-line creature DEX save or 4d8 force;
    # it lasts the day's fights.
    "mordenkainensFaithfulHound": {"dpr": {"kind": "save", "ability": "dex", "dmg": "0", "dmgType": "force", "ongoing": True,
                                   "repeat": {"kind": "save", "ability": "dex", "dmg": "4d8", "dmgType": "force"}, "buffExtra": {"lasts": "day"}}},
    # D12 Summon Shadowspawn: the Shadow Spirit (Fury), Chilling Rend 1d12 + 3 + the spell's level cold at the caster's spell attack.
    "summonShadowspawn": {"summonPatch": {"form": "Fury", "attack": {"name": "Chilling Rend", "dmg": "1d12+3+{slot}", "dmgType": "cold"}}},
    # D13 Elminster's Effulgent Spheres (an hour): a sphere each turn with the bonus action, 3d6 (the best of acid, cold, fire, lightning,
    # thunder) at the spell attack, the casting turn included; the fight's spheres only (six would last most fights).
    "elminstersEffulgentSpheres": {"dpr": {"kind": "attack", "dmg": "3d6", "dmgType": ["acid", "cold", "fire", "lightning", "thunder"], "bonusAction": True, "ongoing": True,
                                    "repeat": {"kind": "attack", "dmg": "3d6", "dmgType": ["acid", "cold", "fire", "lightning", "thunder"], "bonusAction": True}}},
    # D14 Life Transference: the caster takes 4d8 necrotic (+ 1d8 a slot level above 3rd) and an ally regains twice that: a heal of 8d8
    # (+ 2d8 a level) costing 4d8 (+ 1d8): sim heal.selfCost. The scaling was + 8d8 / + 4d8 a level until package AF (12 Dec 2026).
    "lifeTransference": {"sim": {"name": "Life Transference", "level": 3, "concentration": False, "targets": "ally", "heal": {"dice": "8d8", "mod": False, "upDice": "2d8", "selfCost": "4d8", "selfCostUp": "1d8"}}, "drop": "dpr"},
    # D15 Jim's Magic Missile: three ranged spell attacks of 2d4 force (+ a dart a slot level); its 5d4 crit and the natural 1 not counted.
    "jimsMagicMissile": {"dpr": {"kind": "attack", "dmg": "2d4", "dmgType": "force", "count": 3, "perSlotCount": 1}},
    # D16 No effect here.
    "catnap": {"status": "skip", "why": "a short rest's benefit out of combat (the day's rests are fixed)"},
    "alterSelf": {"status": "skip", "why": "no effect in a fight as the simulator plays it (forms, swimming, appearance)"},
    "cordonOfArrows": {"status": "skip", "why": "a guard spell on a place (needs positions)"},
    "dimensionDoor": {"status": "skip", "why": "a teleport (needs positions)"},
    "feignDeath": {"status": "skip", "why": "no effect in a fight as the simulator plays it"},
    "meldIntoStone": {"status": "skip", "why": "no effect in a fight as the simulator plays it"},
    "sequester": {"status": "skip", "why": "not a combat spell"},
    "prismaticWall": {"status": "skip", "why": "a barrier (needs positions)"},
    "transmuteRock": {"status": "skip", "why": "terrain control (needs positions)"},
    "wallOfSand": {"status": "skip", "why": "terrain control (needs positions)"},
    "bonesOfTheEarth": {"status": "skip", "why": "terrain control: its damage needs a ceiling and positions"},
    "ashardalonsStride": {"status": "skip", "why": "movement: its damage needs positions"},
    "kineticJaunt": {"status": "skip", "why": "movement (needs positions)"},
    # D17 Played elsewhere.
    "shillelagh": {"status": "skip", "why": "a hand entry: played through its own entry, not the library's"},
    "shadowBlade": {"status": "skip", "why": "played by builds/classes.js (import package B1, Shadow Blade)"},
    # Holy Star of Mystra: a bonus action; a ranged spell attack of 4d10 + modifier force or radiant when cast and as the bonus action on
    # later turns; selfAc: half cover on the caster while it's up (builds/classes.js turns it into defence.buffAc).
    "holyStarOfMystra": {"dpr": {"kind": "attack", "dmg": "4d10+{smod}", "dmgType": ["force", "radiant"], "bonusAction": True, "ongoing": True,
                         "repeat": {"kind": "attack", "dmg": "4d10+{smod}", "dmgType": ["force", "radiant"], "bonusAction": True}, "selfAc": 2}},
    # ---- Package 7 (Adam, 23 Nov 2026: "Yes all ok"): library review of the top-rated spells ----
    # Blade of Disaster: a bonus action, two melee spell attacks of 10d6 force, a critical on 18-20; the same two as the bonus action on later turns.
    "bladeOfDisaster": {"dpr": {"kind": "attack", "dmg": "10d6", "dmgType": "force", "count": 2, "critOn": 18, "bonusAction": True, "ongoing": True,
                        "repeat": {"kind": "attack", "dmg": "10d6", "dmgType": "force", "count": 2, "critOn": 18, "bonusAction": True}}},
    # Detonate: 10d10 fire on the target (CON half), then 10d10 fire on the other creatures the 60-ft emanation catches (DEX half);
    # their Disadvantage when the target drops isn't counted.
    "detonate": {"dpr": {"kind": "save", "ability": "con", "half": True, "dmg": "10d10", "dmgType": "fire",
                 "extra": [{"kind": "save", "ability": "dex", "half": True, "dmg": "10d10", "dmgType": "fire", "area": True, "othersOnly": True}]}},
    # Illusory Dragon: Frightened (WIS save, Disadvantage on its attacks) for the duration, no save again (it stays in sight), on the creatures
    # the breath catches; the breath 6d6 (INT half) as the bonus action from the casting turn on (the damage type of the caster's choice).
    "illusoryDragon": {"dpr": {"kind": "save", "ability": "int", "half": True, "dmg": "6d6", "dmgType": ["acid", "cold", "fire", "lightning", "necrotic", "poison"],
                       "area": True, "ongoing": True, "effect": {"attackDis": True}, "effectSave": "wis", "effectRepeat": False, "savesIfImmune": "frightened",
                       "repeat": {"kind": "save", "ability": "int", "half": True, "dmg": "6d6", "dmgType": ["acid", "cold", "fire", "lightning", "necrotic", "poison"], "area": True, "bonusAction": True}}},
    # Lightning Ring: a bonus action; each round 3d6 lightning + 3d6 thunder (CON half) on the melee creatures the 10-ft emanation holds, only when
    # the caster is on the front line; on later turns a Magic action for a 6d6 lightning line (DEX half). Deafened not counted.
    "lightningRing": {"dpr": {"kind": "save", "ability": "con", "half": True, "dmg": "3d6", "dmgType": "lightning", "area": True, "bonusAction": True, "if": "{front}",
                      "castNoDamage": True, "ongoing": True,
                      "alsoOngoing": [{"kind": "save", "ability": "con", "half": True, "dmg": "3d6", "dmgType": "thunder", "area": True, "if": "{front}"}],
                      "followUp": {"kind": "save", "ability": "dex", "half": True, "dmg": "6d6", "dmgType": "lightning", "area": True}}},
    # Festering Blast: a line; CON save: 4d10 necrotic (+1d10 a slot above 4th) and Poisoned (Disadvantage on its attacks), 2d10 poison at the start
    # of each of its turns while Poisoned, a CON save each turn ends it. No concentration.
    "festeringBlast": {"dpr": {"kind": "save", "ability": "con", "half": False, "dmg": "4d10", "dmgType": "necrotic", "upDice": "1d10", "area": True,
                       "effect": {"attackDis": True}, "effectRepeat": True,
                       "extra": [{"kind": "save", "ability": "con", "half": False, "dmg": "2d10", "dmgType": "poison", "area": True, "dot": {}}]}},
    # Grave Ground: concentration; four 10-ft squares catch 4 creatures (the DMG table's 20-ft cube); each round a STR save, 6d6 necrotic
    # (+1d6 a slot above 5th) and -1d6 (3.5) on its damage rolls until the end of its next turn.
    "graveGround": {"dpr": {"kind": "save", "ability": "str", "half": False, "dmg": "6d6", "dmgType": "necrotic", "upDice": "1d6", "area": True, "areaTargets": 4,
                    "ongoing": True, "effect": {"dmgMinus": 3.5}, "effectTurns": 1}},
    # Wither and Bloom: 3d6 necrotic (CON half, +1d6 a slot); one ally heals one Hit Die + the caster's modifier (healAlly: the fight engine,
    # on the most hurt ally when the plan's turn casts it).
    "witherAndBloom": {"dpr": {"kind": "save", "ability": "con", "half": True, "dmg": "3d6", "dmgType": "necrotic", "upDice": "1d6", "area": True,
                       "healAlly": {"hitDice": 1, "mod": True}}},
    # ---- Package 6 (Adam, 23 Nov 2026): Arcana Unleashed's Bard blues ----
    # Entrancing Mirrors: three creatures, an INT save: 7d6 psychic and Stunned on a failure (half damage only on a success), a save again each turn.
    "entrancingMirrors": {"dpr": {"kind": "save", "ability": "int", "half": True, "dmg": "7d6", "dmgType": "psychic", "area": 2,
                          "effect": {"loseTurn": True, "advAll": True}, "effectRepeat": True}},
    # Transfix: a CHA save or Charmed and Incapacitated, no save again (the damaging-terrain save never comes up); no damage when cast,
    # 4d8 psychic (+1d8 a slot above 7th) on later turns while it stands beside the caster (as a CHA save with no half: the same
    # expectation as the first failed save, since it never saves again).
    "transfix": {"dpr": {"kind": "save", "ability": "cha", "half": False, "dmg": "4d8", "dmgType": "psychic", "upDice": "1d8", "castNoDamage": True, "ongoing": True,
                 "effect": {"loseTurn": True},
                 "repeat": {"kind": "save", "ability": "cha", "half": False, "dmg": "4d8", "dmgType": "psychic", "upDice": "1d8"}}},
    "graspingVine": {"dpr": {"kind": "attack", "dmg": "4d8", "dmgType": "bludgeoning", "bonusAction": True, "ongoing": True, "withAttack": True,
                     "effect": {"attackDis": True}, "effectRepeat": True, "effectRepeatSave": "str", "maxSize": 4,
                     "repeat": {"kind": "attack", "dmg": "4d8", "dmgType": "bludgeoning", "bonusAction": True}}},
    "spiritShroud": {"dpr": {"kind": "mark", "dmg": "1d8", "dmgType": "radiant", "upDice": "1d8", "upEvery": 2}},   # 2024: +1d8 for every two slot levels above 3 (19 Nov 2026)
    # castAction: a mark cast with the action, with no attack that turn (Quickened Spell can keep the attack).
    # The caster picks the damage type on each hit; a ref's dmgType narrows it (a fire-only Arma).
    "conjureMinorElementals": {"dpr": {"kind": "mark", "castAction": True, "dmg": "2d8", "dmgType": ["acid", "cold", "fire", "lightning"], "upDice": "1d8"}},
    # Fount of Moonlight (2024): a self buff, not a save spell (30 Nov 2026, gap A4). Cast with the action; while it lasts the
    # caster's melee attacks deal + 2d6 radiant and it resists radiant (selfResist: the build's defence). The reaction
    # (CON save or Blinded when a creature within 60 ft damages it) and the light aren't modelled.
    "fountOfMoonlight": {"dpr": {"kind": "mark", "castAction": True, "meleeOnly": True, "dmg": "2d6", "dmgType": "radiant", "selfResist": ["radiant"]}},
    "spellfireFlare": {"dpr": {"kind": "attack", "dmg": "2d10", "dmgType": "radiant", "perSlotCount": 1}},
    # Once, Advantage on one weapon attack and 1d8 force on its hit. Its speed and free movement need positions.
    "zephyrStrike": {"dpr": {"kind": "rider", "dmg": "1d8", "dmgType": "force", "oneAdv": True}},
    # The sphere's save each round, and a bonus-action lightning bolt with Advantage for creatures in it.
    "stormSphere": {"dpr": {"kind": "save", "ability": "str", "half": False, "area": True, "dmg": "2d6", "dmgType": "bludgeoning", "upDice": "1d6", "ongoing": True,
                    "alsoOngoing": [{"kind": "attack", "dmg": "4d6", "dmgType": "lightning", "upDice": "1d6", "roll": "adv", "bonusAction": True, "castTurn": True}]}},
}


# ---- summons: the creature a spell summons, read from the bestiary (summonedBySpell) ----
BESTIARY_DIR = os.path.join(ROOT, "data", "bestiary")
ATTACK_TAG = re.compile(r"\{@atkr? ([mr,]+)\}")
SUMMON_DMG = re.compile(r"\{@damage ([^}]+)\}\s*(\w+)")
WORD_N = {"one": 1, "two": 2, "three": 3, "four": 4}


def summon_creatures():
    """{spell name lowercased: creature} for every creature in the bestiaries a spell summons."""
    out = {}
    for book in ("xphb", "tce", "ftd", "scc", "au"):   # au: Battle Familiar, Summon Dinosaur (package 8)
        p = os.path.join(BESTIARY_DIR, f"bestiary-{book}.json")
        if not os.path.exists(p):
            continue
        for m in json.load(open(p, encoding="utf8")).get("monster", []):
            sp = m.get("summonedBySpell")
            if sp:
                out.setdefault(sp.split("|")[0].lower(), m)
    return out


def read_summon(m, level):
    """A summoned creature in the engine's terms; templates use {slot} (the level it's cast at)."""
    why = []
    ac_s = text(m.get("ac"))
    ac = re.search(r"(\d+) \+ the (?:spell's level|level of the spell)", ac_s)
    hp_s = (m.get("hp") or {}).get("special", "")
    hp_base = [int(x) for x in re.findall(r"(\d+)(?=[^+]*\+ \d+ for each)", hp_s)] or [int(x) for x in re.findall(r"^(\d+)", hp_s)]
    hp_per = re.search(r"\+ (\d+) for each spell level above (\d+)", hp_s)
    attacks = []
    for a in m.get("action") or []:
        t = text(a)
        if not ATTACK_TAG.search(t) or "hitYourSpellAttack" not in t:
            continue
        d = SUMMON_DMG.search(t)
        if not d:
            continue
        dice = d.group(1).replace(" ", "").replace("summonSpellLevel", "{slot}")
        mean = sum(int(n) * (int(s) + 1) / 2 for n, s in re.findall(r"(\d+)d(\d+)", dice)) + sum(int(x) for x in re.findall(r"\+(\d+)(?!d)", dice))
        attacks.append({"name": a.get("name"), "dmg": dice, "dmgType": d.group(2).lower(), "ranged": "r" in ATTACK_TAG.search(t).group(1) and "m" not in ATTACK_TAG.search(t).group(1), "mean": mean})
    multi = text([a for a in m.get("action") or [] if a.get("name") == "Multiattack"])
    if re.search(r"half (?:this|the) spell's level", multi):
        count = "{Math.floor(slot / 2)}"
    else:
        w = re.search(r"makes (\w+) ", multi)
        count = WORD_N.get(w.group(1).lower(), 1) if w else 1
    if not ac:
        why.append("AC not read")
    if not hp_base:
        why.append("HP not read")
    if not attacks:
        why.append("no attack at the caster's spell attack")
    best = max(attacks, key=lambda x: x["mean"]) if attacks else None
    mod = lambda s: (s - 10) // 2
    flat = lambda xs: [x for x in xs or [] if isinstance(x, str)]
    creature = {
        "name": m["name"], "acBase": int(ac.group(1)) if ac else None,
        "hpBase": max(hp_base) if hp_base else None, "hpPer": int(hp_per.group(1)) if hp_per else 0, "hpAbove": int(hp_per.group(2)) if hp_per else level,
        "saves": {k: mod(m.get(k, 10)) for k in ("str", "dex", "con", "int", "wis", "cha")},
        "resist": flat(m.get("resist")), "immune": flat(m.get("immune")),
        "attack": {k: best[k] for k in ("name", "dmg", "dmgType")} if best else None, "count": count,
        "position": "back" if best and best["ranged"] else "front",
    }
    return creature, why


# ---- forms: creatures a transformation can turn someone into (Polymorph, Shapechange, Animal Shapes) ----
HIT = re.compile(r"\{@hit (-?\d+)\}")
FORM_DMG = re.compile(r"\{@damage ([^}]+)\}\)?\s*(\w+)")
SIZES = ["T", "S", "M", "L", "H", "G"]
COUNT_WORDS = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6}


def cr_num(c):
    c = c.get("cr") if isinstance(c, dict) else c
    if c is None:
        return None
    if "/" in str(c):
        n, d = str(c).split("/")
        return int(n) / int(d)
    return float(c)


def read_form(m):
    """A creature as a form: its attacks a round (Multiattack read by attack name), AC, HP, saves,
    resistances. None if it has no attack roll to make (forms are chosen for their attacks and HP)."""
    attacks = {}
    for a in m.get("action") or []:
        t = text(a)
        h, d = HIT.search(t), FORM_DMG.search(t)
        if "{@atk" in t and h and d:
            attacks[a["name"]] = {"toHit": int(h.group(1)), "dmg": d.group(1).replace(" ", ""), "dmgType": d.group(2).lower()}
            r = form_riders(t)
            if r:
                attacks[a["name"]].update(r)
    if not attacks:
        return None
    multi = text([a for a in m.get("action") or [] if a.get("name") == "Multiattack"])
    counts = {}
    for name in attacks:
        mm = re.search(r"\b(one|two|three|four|five|six)\s+(?:\w+\s+)?" + re.escape(name.split(" (")[0]), multi, re.I)
        if mm:
            counts[name] = COUNT_WORDS[mm.group(1).lower()]
    mean = lambda dmg: sum(int(n) * (int(s) + 1) / 2 for n, s in re.findall(r"(\d+)d(\d+)", dmg)) + sum(int(x) for x in re.findall(r"[+](\d+)(?![d\d])", dmg))
    if not counts:   # no Multiattack, or one not naming its attacks: its best attack, that many times
        best = max(attacks, key=lambda k: attacks[k]["toHit"] * 0 + mean(attacks[k]["dmg"]))
        n = re.search(r"makes (one|two|three|four|five|six) attacks", multi)
        counts = {best: COUNT_WORDS[n.group(1)] if n else 1}
    t = m.get("type")
    ctype = t.get("type") if isinstance(t, dict) else t
    if isinstance(ctype, dict):
        ctype = (ctype.get("choose") or ["?"])[0]
    ac = m.get("ac", [10])[0]
    ac = ac.get("ac", 10) if isinstance(ac, dict) else ac
    mod = lambda s: (s - 10) // 2
    saves = {k: mod(m.get(k, 10)) for k in ("str", "dex", "con", "int", "wis", "cha")}
    for k, v in (m.get("save") or {}).items():
        try:
            saves[k] = int(str(v).replace("+", ""))
        except ValueError:
            pass
    flat = lambda xs: [x for x in xs or [] if isinstance(x, str)]
    spd = lambda v: (v.get("number", 0) if isinstance(v, dict) else v) if isinstance(v, (int, dict)) else 0
    sp = m.get("speed") or {}
    return {
        # Speeds (package V, D2): a form needs a walking or flying speed on land; a fly speed only from Druid 8 in Wild Shape.
        "speed": {k: spd(sp.get(k, 0)) for k in ("walk", "fly", "swim", "climb", "burrow")},
        # Pack Tactics (package V, D8): Advantage on its attack rolls with an ally next to the target.
        "packTactics": any(tr.get("name") == "Pack Tactics" for tr in m.get("trait") or []),
        "name": m["name"], "cr": cr_num(m.get("cr")), "type": ctype, "swarm": isinstance(t, dict) and "swarmSize" in t,
        "size": max((SIZES.index(s) for s in m.get("size") or ["M"] if s in SIZES), default=2),
        "ac": ac, "hp": (m.get("hp") or {}).get("average") or 0, "saves": saves, "resist": flat(m.get("resist")), "immune": flat(m.get("immune")),
        "attacks": [dict(attacks[k], name=k, count=c) for k, c in counts.items()],
    }


# A form attack's riders (package V, D8; Adam, 8 Dec 2026: "add the form special abilities"): the condition it puts on a hit
# (Prone, Grappled, Restrained, Blinded, Poisoned, Frightened), with its size limit, save and DC or escape DC, whether it needs a
# charge first (moved N feet straight: the first round only), and a charge's extra damage.
SIZE_NAMES = ["Tiny", "Small", "Medium", "Large", "Huge", "Gargantuan"]
ABIL_NAMES = {"str": "str", "dex": "dex", "con": "con", "int": "int", "wis": "wis", "cha": "cha", "strength": "str", "dexterity": "dex", "constitution": "con",
              "intelligence": "int", "wisdom": "wis", "charisma": "cha"}


def form_riders(t):
    out = {}
    conds = [c.lower() for c in re.findall(r"\{@condition (Prone|Grappled|Restrained|Blinded|Poisoned|Frightened)", t)]
    if conds:
        r = {"conds": sorted(set(conds))}
        sz = re.search(r"(Tiny|Small|Medium|Large|Huge|Gargantuan) or smaller", t)
        if sz:
            r["maxSize"] = SIZE_NAMES.index(sz.group(1))
        esc = re.search(r"escape DC (\d+)", t)
        sv = re.search(r"\{@actSave (\w+)\}[^{]*\{@dc (\d+)\}", t) or re.search(r"DC (\d+) (Strength|Dexterity|Constitution|Wisdom) saving throw", t)
        if esc:
            r["escape"] = int(esc.group(1))
        elif sv:
            g = sv.groups()
            ab, dc = (g[0], g[1]) if not g[0].isdigit() else (g[1], g[0])
            r["save"], r["dc"] = ABIL_NAMES.get(ab.lower(), "str"), int(dc)
        if re.search(r"moved \d+\+? feet", t):
            r["charge"] = True
        out["riders"] = r
    if re.search(r"moved \d+\+? feet", t):
        ex = re.search(r"extra \d+ \(\{@damage ([^}]+)\}\)", t)
        if ex:
            out["chargeDmg"] = ex.group(1).replace(" ", "")
    return out


def forms():
    out = []
    for m in json.load(open(os.path.join(BESTIARY_DIR, "bestiary-xmm.json"), encoding="utf8"))["monster"]:
        if m.get("_copy") or m.get("cr") is None:
            continue
        f = read_form(m)
        if f and f["hp"] and f["cr"] is not None:
            out.append(f)
    return out


def camel(name):
    words = re.sub(r"[^A-Za-z0-9 ]", " ", name.replace("'", "")).split()
    return words[0].lower() + "".join(w[:1].upper() + w[1:].lower() for w in words[1:])


def text(x):
    return json.dumps(x, ensure_ascii=False)


def cantrip_dice(s, body):
    """A cantrip's dice by character level as a template, from scalingLevelDice or the text."""
    sld = s.get("scalingLevelDice")
    if isinstance(sld, list):
        sld = sld[0]
    if isinstance(sld, dict):
        sc = {int(k): v for k, v in sld["scaling"].items()}
    else:
        dice = DMG.findall(body)
        if not dice:
            return None
        base = dice[0]
        m = re.match(r"(\d+)d(\d+)(.*)", base)
        if not m:
            return None
        sides, rest = m.group(2), m.group(3)
        sc = {1: base, 5: f"2d{sides}{rest}", 11: f"3d{sides}{rest}", 17: f"4d{sides}{rest}"}
    lv = sorted(sc)
    # "{level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1}d10": the count only, when the die is the same.
    parts = [re.match(r"(\d+)(d\d+.*)", sc[k]) for k in lv]
    if all(parts) and len({p.group(2) for p in parts}) == 1:
        expr = "".join(f"level >= {k} ? {p.group(1)} : " for k, p in reversed(list(zip(lv, parts))) if k > 1) + parts[0].group(1)
        return "{" + expr + "}" + parts[0].group(2)
    return None


def read(s):
    body, hi = text(s.get("entries", [])), text(s.get("entriesHigherLevel", []))
    unit = (s.get("time") or [{}])[0].get("unit")
    conc = any(d.get("concentration") for d in s.get("duration", []))
    instant = all(d.get("type") == "instant" for d in s.get("duration", []))
    out = {"name": s["name"], "source": s["source"], "level": s["level"], "school": s.get("school"),
           "time": unit if unit in ("action", "bonus", "reaction") else unit or "?", "concentration": conc}
    why = []
    saves = [ABIL[a] for a in s.get("savingThrow", []) if a in ABIL]
    atk = s.get("spellAttack") or []
    dmg = DMG.findall(body)
    conds = [c for c in s.get("conditionInflict", []) if c in COND_FLAGS]
    flags = {}
    for c in conds:
        flags.update(COND_FLAGS[c])
    only = s.get("affectsCreatureType")

    # Healing (no concentration): one creature, or several (up to N, or an area: the party).
    # A 10-minute cast (Prayer of Healing) heals between fights only.
    heal = HEAL.search(body)
    if heal and s["level"] > 0 and not conc and unit in ("action", "bonus", "minute") and not dmg and not conds:
        many = "MT" in s.get("areaTags", []) or bool(set(s.get("areaTags", [])) & AREA_TAGS)
        m = UP_TO.search(body)
        sd = SCALE_DICE.search(hi)
        out["sim"] = {"name": s["name"], "level": s["level"], "concentration": False, "targets": "party" if many else "ally",
                      "heal": {"dice": (heal.group(1) or heal.group(3)).replace(" ", ""), "mod": bool(heal.group(2))}, "generated": True}
        if many:
            out["sim"]["maxTargets"] = WORDS.get(m.group(1).lower(), 6) if m else 6
        if sd:
            out["sim"]["heal"]["upDice"] = sd.group(1)
        if unit == "bonus":
            out["sim"]["bonusAction"] = True
        if unit == "minute":
            out["sim"]["betweenFights"] = True
        out.update(status="auto", why=[])
        return out
    if unit not in ("action", "bonus"):
        out.update(status="skip", why=["cast as a " + str(unit) + ", not a turn option" if unit == "reaction" else "not cast in a fight (" + str(unit) + ")"])
        return out
    if not dmg and not conds:
        out.update(status="skip", why=["no damage or modelled condition (a buff or utility: a hand entry if it matters)"])
        return out
    cast_when = text(s.get("time", []))   # 2024 smites: "a Bonus Action, which you take immediately after hitting ..."
    if re.search(r"after hitting|hit a (target|creature) with (a|an attack)|next time you hit", body + cast_when, re.I):
        why.append("a rider on a weapon hit (needs a hand entry)")
    if len(saves) > 1:
        why.append("several saves")
    if saves and atk:
        why.append("both an attack and a save")
    if MANY.search(body):
        why.append("several rays or attacks")

    if dmg:
        if s["level"] == 0:
            dice = cantrip_dice(s, body)
            if not dice:
                why.append("cantrip scaling not read")
        else:
            dice = dmg[0].replace(" ", "")
            if len(set(dmg)) > 1:
                why.append("several damage rolls: " + ", ".join(sorted(set(dmg))))
        types = s.get("damageInflict") or []
        choice = bool(re.search(r"of your choice|you choose|choose one", body, re.I))
        area = bool(set(s.get("areaTags", [])) & AREA_TAGS)
        up = SCALE.search(hi)
        if s["level"] > 0 and s.get("entriesHigherLevel") and not up and not UP_TARGETS.search(hi):
            why.append("higher-level slots do something else")
        ongoing = conc and bool(RECURRING.search(body))
        if not conc and not instant and RECURRING.search(body):
            why.append("damage over later turns without concentration")
        if "MT" in s.get("areaTags", []):
            why.append("several targets")
        dpr = {"kind": "attack" if atk else "save", "dmg": dice, "dmgType": (types if choice and len(types) > 1 else types[0]) if types else None,
               "area": area, "ongoing": ongoing, "bonusAction": unit == "bonus"}
        if not atk and saves:
            dpr["ability"] = saves[0]
            dpr["half"] = bool(re.search(r"half as much", body, re.I))
        if not atk and not saves:
            why.append("damage with no attack or save")
        if up:
            dpr["upDice"] = up.group(1)
        if only:
            why.append("damage only to some creature types")
        if flags:
            dpr["effect"] = flags
            dpr["effectRepeat"] = bool(REPEAT.search(body))
        out["dpr"] = dpr
    else:
        if not saves:
            why.append("a condition with no save")
        if set(s.get("conditionInflict", [])) <= {"charmed"} and not flags:
            why.append("charmed only")
        tags = s.get("areaTags", [])
        if set(tags) & AREA_TAGS:
            targets = "area"
        elif "MT" in tags:
            m = UP_TO.search(body)
            targets = WORDS.get(m.group(1).lower()) if m else None
            if not targets:
                why.append("several targets, count not read")
                targets = 1
        else:
            targets = 1
        sim = {"name": s["name"], "level": s["level"], "concentration": conc, "targets": targets,
               "save": saves[0] if saves else None, "effect": {k: v for k, v in flags.items() if k != "prone"},
               "generated": True}
        if flags.get("prone"):
            sim["prone"] = True
        if EACH_TURN.search(body):
            sim["saveEachTurn"] = True
        elif REPEAT.search(body) or (ESCAPE.search(body) and not RECATCH.search(body)):
            sim["repeatSave"] = True
        elif NEXT_TURN.search(body):
            sim["turns"] = 1
        elif not conc:
            why.append("how long it lasts isn't read (no concentration, no repeat save)")
        if ENDS_ON_DAMAGE.search(body):
            sim["endsOnDamage"] = True
        if only:
            sim["onlyTypes"] = only
        m = UP_TARGETS.search(hi)
        if m and targets != "area":
            sim["upcast"] = {"targets": WORDS[m.group(1).lower()]}
        if unit == "bonus":
            sim["bonusAction"] = True
        if not sim["effect"] and not sim.get("prone"):
            why.append("its conditions change nothing the simulator models")
        out["sim"] = sim
    out["status"] = "check" if why else "auto"
    out["why"] = why
    return out


def class_lists():
    """Spell name (lower case) -> class names whose lists have it, from the library's source lookup:
    every book's class lists (2024, 2014 and Tasha's expanded lists), and the spells a later book adds to
    a class's list (classVariant: Chaos Bolt, Absorb Elements and the rest of Xanathar's). Used by the build check."""
    lookup = json.load(open(os.path.join(ROOT, "data", "generated", "gendata-spell-source-lookup.json"), encoding="utf8"))
    out = {}
    for spells in lookup.values():
        for name, e in spells.items():
            for key in ("class", "classVariant"):
                for classes in (e.get(key) or {}).values():
                    out.setdefault(name, set()).update(classes)
    return out


# The 2024 DMG's Targets in Area of Effect table (p. 82, "Adjudicating Areas of Effect"): about how many creatures an area
# catches, by shape and size (Adam, 8 Nov 2026). Circular covers Spheres, Cylinders and Emanations (by their size).
AOE_TABLE = {
    "cone": [(10, 1), (20, 2), (25, 3), (30, 5), (35, 6), (40, 8), (45, 9), (50, 10), (55, 12), (60, 16)],
    "cube": [(10, 1), (15, 2), (20, 4), (25, 6), (30, 8), (35, 10), (40, 12), (45, 16), (50, 20)],
    "circ": [(5, 1), (10, 3), (15, 6), (20, 10), (25, 16), (30, 20)],
    "line5": [(30, 2), (60, 3), (100, 4), (120, 5)],
    "line10": [(30, 3), (60, 5), (100, 8), (120, 10)],
}
AOE_WORD = {"radius": "circ", "sphere": "circ", "cylinder": "circ", "emanation": "circ", "cube": "cube", "square": "cube", "cone": "cone", "line": "line"}


# Lingering spells with no damage when they appear (Adam, 13 Nov 2026, on Spirit Guardians: "It does NOT deal damage
# when it is cast, but on the creature's turn as it begins within, or moves into it"). Their text gives damage only
# when a creature enters the area or starts or ends its turn there (or the area is moved onto it), so the round they're
# cast counts their damage once, like every later round. Hand-checked against each spell's text; the other lingering
# spells say "when it appears" (Moonbeam, Wall of Fire, Cloudkill, ...) and keep the damage on appearing as well.
# Spells with no effect in a fight as the simulator plays it: out of combat, ability checks only, or death (which it doesn't model). Package 1
# (Adam, 20 Nov 2026: "Yes, all of them", on Claude's list). They're marked noCombat, as are those not cast in a fight (a minute or more):
# the build check shows them as information, not as "not modelled", and a sweep doesn't count them as leaving a character undervalued.
NO_COMBAT = {"alarm", "arcaneEye", "augury", "clairvoyance", "clone", "commune", "comprehendLanguages", "contingency", "continualFlame", "creation", "darkvision", "enhanceAbility", "etherealness", "featherFall", "findFamiliar", "forbiddance", "guidance", "invisibility", "knock", "leomundsTinyHut", "mageHand", "majorImage", "minorIllusion", "mirageArcane", "passWithoutTrace", "prestidigitation", "rarysTelepathicBond", "revivify", "scrying", "seeInvisibility", "shapeWater", "silentImage", "simulacrum", "skillEmpowerment", "stoneShape", "teleport", "tinyServant", "tongues", "trueSeeing", "wish", "wordOfRecall",
             # Package 7 (Adam, 23 Nov 2026): utility only, rated top by Dungeon Mister
             "detectMagic", "disguiseSelf", "unseenServant", "speakWithDead", "passwall", "seeming", "programmedIllusion", "glibness", "gaseousForm", "plantGrowth",
             # Package 9 (Adam, 23 Nov 2026): anything that touches another creature ends it; its use is setup the simulator doesn't track
             "timeStop"}

# Cast a minute or more before a fight, with an effect in it: not marked noCombat (packages 2 and 3 are to play them).
CAST_BEFORE = {"motivationalSpeech", "heroesFeast", "animateDead", "createUndead", "findGreaterSteed", "foresight"}

NO_CAST_DAMAGE = {"spiritLantern", "wrathOfNature", "mordenkainensFaithfulHound", "spiritGuardians", "conjureWoodlandBeings", "yolandesRegalPresence", "cacophonicShield", "dirge", "conjureAnimals",
                  "flamingSphere", "dustDevil", "hungerOfHadar", "maddeningDarkness", "maelstrom", "sickeningRadiance"}
# Package AP23 (Q18, 20 Dec 2026): Sickening Radiance's Exhaustion: a level on each failed save, gone when the spell ends (as Waves of
# Exhaustion's levels, stepped as each creature caught starts its turn: state.js waves, turns_enemy.js).
REVIEW_PATCH = {"sickeningRadiance": {"effect": {}, "effectSpec": {"waves": {"per": 2, "max": 6, "onTurn": True}, "conditions": ["exhaustion"], "name": "Sickening Radiance (Exhaustion)"}}}


def aoe_targets(s):
    """Creatures the spell's area catches by the 2024 DMG table (the target included), or None when the text doesn't say.
    A wall counts as a line of its length (Wall of Fire's 60 feet: 3)."""
    txt = re.sub(r"\{@\w+ ([^|}]*)[^}]*\}", r"\1", json.dumps(s.get("entries"), ensure_ascii=False))
    shape = size = None
    width = 5
    m = re.search(r"(\d+)-foot[- ](radius|sphere|cylinder|emanation|cube|square|cone|line|long)", txt, re.I)
    if m:
        size, word = int(m.group(1)), m.group(2).lower()
        shape = "line" if word == "long" else AOE_WORD[word]
    elif "W" in s.get("areaTags", []):
        w = re.search(r"up to (\d+) feet long", txt)
        if w:
            size, shape = int(w.group(1)), "line"
    if not shape:
        return None
    if shape == "line":
        w = re.search(r"(\d+)[- ]f(?:oo|ee)t[- ](?:wide|thick)", txt)
        width = int(w.group(1)) if w else 5
        shape = "line10" if width >= 10 else "line5"
    rows = AOE_TABLE[shape]
    return next((n for lim, n in rows if size <= lim), rows[-1][1])


def add_aoe(dpr, n):
    """areaTargets on every part of a damage entry with area: true (main, extra, repeat, followUp, alsoOngoing)."""
    if not isinstance(dpr, dict) or n is None:
        return dpr
    out = dict(dpr)
    if out.get("area") is True and "areaTargets" not in out:   # a REVIEW row's own count wins (Grave Ground's four squares)
        out["areaTargets"] = n
    for k in ("repeat", "followUp"):
        if isinstance(out.get(k), dict):
            out[k] = add_aoe(out[k], n)
    for k in ("extra", "alsoOngoing"):
        if isinstance(out.get(k), list):
            out[k] = [add_aoe(p, n) for p in out[k]]
    return out


def check_review_keys():
    """A key written twice in REVIEW: Python keeps the last silently, so an earlier entry is dead text (19 Dec 2026: Grease's new rule
    was lost to an older entry further down, and three old placeholders sat above their built entries). Stop instead."""
    import collections
    src = open(__file__, encoding="utf8").read()
    i = src.index("REVIEW = {")
    j = src.index("\n}\n", i)
    twice = [k for k, n in collections.Counter(re.findall(r'^    "(\w+)": \{', src[i:j], re.M)).items() if n > 1]
    if twice:
        raise SystemExit("REVIEW has keys written twice (merge them): " + ", ".join(twice))


def main():
    check_review_keys()
    seen, out = set(), {}
    summons = summon_creatures()
    lists = class_lists()
    for book in BOOKS:
        for s in json.load(open(os.path.join(SPELL_DIR, f"spells-{book}.json"), encoding="utf8"))["spell"]:
            if s.get("reprintedAs") or (s["name"].lower() in seen and book not in APART):
                continue   # the 2024 version (read first) wins
            key = camel(s["name"]) + ("WoW" if book in APART and s["name"].lower() in seen else "")
            seen.add(s["name"].lower())
            e = read(s)
            # A summon: the creature from the bestiary, its attacks on the caster's turn while it concentrates.
            cr = summons.get(s["name"].lower())
            if cr and key != "findSteed":
                creature, cwhy = read_summon(cr, s["level"])
                e.pop("sim", None)
                e["dpr"] = {"kind": "summon", "creature": creature}
                e["status"], e["why"] = ("check", cwhy) if cwhy else ("auto", [])
            r = REVIEW.get(key)
            if r and r.get("summonPatch") and e.get("dpr", {}).get("kind") == "summon":
                # A summon's form chosen by hand (package 8): the stat block's form-only numbers the reader can't pick.
                e["dpr"] = dict(e["dpr"], creature=dict(e["dpr"]["creature"], **r["summonPatch"]))
                e["status"], e["why"], e["reviewed"] = "auto", [], True
                r = None
            if r:
                if r.get("drop"):
                    e.pop(r["drop"], None)
                if "dpr" in r:
                    e["dpr"] = dict(r["dpr"])   # a hand-written damage entry replaces the read one
                if "sim" in r:
                    e["sim"] = dict(e.get("sim") or {}, **r["sim"])
                if "status" in r:
                    e["status"], e["why"] = r["status"], [r["why"]]
                elif "drop" in r or "dpr" in r or "sim" in r:
                    e["status"], e["why"] = "auto", []
                e["reviewed"] = True
            e["classes"] = sorted(c.lower() for c in lists.get(s["name"].lower(), ()))
            if key in NO_CAST_DAMAGE and e.get("dpr") and e["dpr"].get("ongoing"):
                e["dpr"]["castNoDamage"] = True
                e["reviewed"] = True
            if key in REVIEW_PATCH and e.get("dpr"):   # package AP23: fields added to a read damage entry
                e["dpr"].update(REVIEW_PATCH[key])
                e["reviewed"] = True
            # Package AO (AO2, 19 Dec 2026; Adam: "Fix the small areas using the DMG count by shape"): every area spell records its
            # count, and a control spell's sim entry takes it (sim/spells.js passes it to the hand-written ones too).
            # Package AO (AO7): the conditions the spell makes (the library's conditionInflict), less those that follow from another
            # (Incapacitated, Prone, Unconscious) while another is named: Hypnotic Pattern Charmed, Stinking Cloud Poisoned, Fear Frightened.
            conds = [c.lower() for c in (s.get("conditionInflict") or [])]
            core = [c for c in conds if c not in ("incapacitated", "prone", "unconscious")] or conds
            if core:
                e["conditions"] = core
                if isinstance(e.get("sim"), dict) and "conditions" not in e["sim"]:
                    e["sim"]["conditions"] = core
            n_area = aoe_targets(s)
            if n_area is not None:
                e["areaTargets"] = n_area
                if isinstance(e.get("sim"), dict) and e["sim"].get("targets") == "area" and "areaTargets" not in e["sim"]:
                    e["sim"]["areaTargets"] = n_area
            if e.get("dpr"):
                e["dpr"] = add_aoe(e["dpr"], n_area)
                # Package AD (10 Dec 2026): a ranged spell attack (the library's spellAttack "R") meets cover and an enemy within
                # 5 feet in the party simulator (plan/turn.js rangedHit); melee spell attacks don't. Its later attacks too.
                # A rider's weapon need from its casting time (11 Dec 2026): the 2024 smites "after hitting a target with a Melee
                # weapon or an Unarmed Strike"; Hail of Thorns and Lightning Arrow a ranged weapon; Ensnaring Strike "with a weapon".
                # plan/turn.js counts a first-hit rider over only the attacks that fit (statsOf).
                cond = ((s.get("time") or [{}])[0].get("condition") or "").lower()
                if e["dpr"].get("kind") == "rider" and cond:
                    if "melee weapon" in cond:
                        e["dpr"]["weapon"] = "melee"
                    elif re.search(r"ranged (weapon|attack using a weapon)", cond):
                        e["dpr"]["weapon"] = "ranged"
                    elif "with a weapon" in cond:
                        e["dpr"]["weapon"] = "any"
                # Booming Blade, Green-Flame Blade: "make a melee attack with it" (the weapon) in the spell's own text.
                if e["dpr"].get("kind") == "rider" and "weapon" not in e["dpr"] and re.search(r"melee attack with (a|the) weapon|make a melee attack with it", text(s.get("entries", [])), re.I):
                    e["dpr"]["weapon"] = "melee"
                if "R" in (s.get("spellAttack") or []) and "M" not in (s.get("spellAttack") or []):
                    for part in (e["dpr"], e["dpr"].get("repeat"), e["dpr"].get("followUp")):
                        if isinstance(part, dict) and part.get("kind") == "attack":
                            part["ranged"] = True
            if (key in NO_COMBAT or (any("not cast in a fight" in w for w in e.get("why") or []) and key not in CAST_BEFORE)) and e.get("status") != "auto":
                e["noCombat"] = True
                if key in NO_COMBAT:
                    e["status"], e["why"] = "skip", ["no effect in a fight as the simulator plays it (out of combat, ability checks only, or death)"]
            out[key] = e
    with open(os.path.join(OUT_DIR, "spells_generated.json"), "w", encoding="utf8") as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
    with open(os.path.join(OUT_DIR, "spells_generated.js"), "w", encoding="utf8") as f:
        f.write("// Generated by dpr/tools/build_spells.py from the local 5etools library. Don't edit by hand.\n")
        f.write("window.DPR_SPELLS = " + json.dumps(out, ensure_ascii=False) + ";\n")
        # Forms for transformations (Polymorph, True Polymorph, Shapechange, Animal Shapes): the 2024
        # Monster Manual's creatures with an attack roll.
        fs = forms()
        f.write("window.DPR_FORMS = " + json.dumps(fs, ensure_ascii=False) + ";\n")
    print(len(fs), "forms")
    counts = {}
    for e in out.values():
        k = (e["status"], "dpr" if "dpr" in e else "sim" if "sim" in e else "-")
        counts[k] = counts.get(k, 0) + 1
    print(len(out), "spells:", ", ".join(f"{a}/{b} {n}" for (a, b), n in sorted(counts.items())))


if __name__ == "__main__":
    main()
