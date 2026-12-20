// Spells the party simulator can choose to cast, as data. The engine (sim/fight/) reads
// these fields; anything a spell does beyond them isn't counted (the note says what).
//
//   level          spell level (the lowest slot it needs)
//   concentration  true: ends if the caster loses concentration or casts another one, and the
//                  caster's own concentration plan (Hex, Conjure Minor Elementals) is given up
//   targets        "area" (the template's area count), a number of creatures, or "allies"
//   maxTargets     cap on "area" (Slow: 6)
//   save           the target's saving throw; the caster's spell DC; Magic Resistance applies
//   onlyTypes / notTypes   creature types it works on (Hold Person: Humanoid)
//   effect         what a failed save does:
//                    loseTurn   the creature loses its turns
//                    advAll     attacks against it have Advantage
//                    critMelee  front-line hits on it are crits (Paralyzed, Unconscious)
//                    slowed     Slow: one attack a turn, −2 AC and DEX saves
//                    hitBonus / saveBonus   on allies (Bless)
//                    attackMod / saveMod    subtracted from its attack rolls / saves (Bane: 2.5)
//   targets "self" / "ally"   a protection on the caster, or on the ally expected to take the
//                  most attack damage, with allyEffect:
//                    acBonus        + to AC (Shield of Faith)
//                    attackedDis    attacks against it have Disadvantage (Blur); vsTypes: only
//                                   from creatures of those types (Protection from Evil and Good)
//                    attackedMod    subtracted from attacks against it (Blade Ward: 2.5)
//                    duplicates     Mirror Image's duplicates
//                    advantage      its attacks have Advantage (Greater Invisibility, Foresight)
//                    extraAttack    one more attack a turn (Haste); lethargy: it loses a turn when the spell ends
//                    resist         [types] or "all": resistance while it's up (Stoneskin, Warding Bond)
//                    saveBonus      + to its saves (Warding Bond)
//                    tempEachTurn   temporary HP = the caster's spellcasting modifier at the start of its turns (Heroism)
//                    weaponBuff     { toHit, dice, flat, dmgType }: on its attack rolls, each a value or { slot level: value }
//                                   tiers (Elemental Weapon); priced as a variant of the ally's own plan
//                    rangedOnly     only on an ally who fights from range (Flame Arrows)
//                    acFloor        its AC becomes this if lower (Barkskin)
//                    tempOnCast     temporary HP when cast (Tenser's Transformation)
//                    retaliate      { dmg, type }: damage to each creature that hits it in melee (Shadow of Moil)
//                    healEachTurn   dice healed on each of the caster's turns, to whoever needs it most (Aura of Vitality)
//                    tempOnCast     also on targets "allies" (Power Word Fortify); a number or dice
//   effect flags may be a share (loseTurn: 0.7, Confusion); effect.turncoat: its turn goes on its allies (Dominate)
//   noInitialSave  lands with no save, its save is the repeat one (Power Word Stun); maxHp: only creatures at or under it
//   kill           { maxHp, otherwise }: dies at or under maxHp HP, else takes that damage (Power Word Kill)
//   reaction       a reaction spell (Shield, Absorb Elements, Hellish Rebuke, Silvery Barbs, Counterspell): a build
//                  listing it gets it as a reaction or rescue with these fields (slot: its level); never a turn choice
//                  A boost (advantage, extraAttack) goes to the ally whose damage gains most, plus the attack
//                  damage it faces; a protection to the ally facing the most attack damage.
//   heal.upDice    per slot level above its own; targets "party" heals the most hurt first, up to maxTargets
//   betweenFights  only cast between fights (a 10-minute cast: Prayer of Healing)
//   cure           with heal: also ends these conditions on the target (Heal, Power Word Heal)
//   bonusAction    cast with the bonus action: the caster still attacks, without its bonus
//                  action and spell slot that turn
//   cure           [conditions] it ends on the ally most affected by them (Lesser Restoration, block 9)
//   heal           { dice, mod }: heals the one who needs it most (someone down first), or with
//                  targets "party" everyone (block 7); mod adds the caster's spellcasting modifier;
//                  upDice: added per slot level above its own (block 10: healing between fights only)
//   tempHp / tempDmg   temporary HP on the caster per slot level, and damage per slot level on each
//                  creature that hits it in melee while they last (Armor of Agathys)
//   allyEffect.retaliate { dmg } / resistChoice [types]: Fire Shield — resistance to the type the
//                  creatures deal more of, its dice of the other type back at melee attackers
//   upcast         { targets }: extra targets per slot level above the spell's own (2024 text);
//                  each higher level whose extra targets exist is one more option in the choice
//   repeatSave     saves again at the end of each of its turns, ending it on a success
//   endsOnDamage   ends when the creature takes damage; "any": when any creature does (Calm Emotions)
//   effect.proneAfter  a lost turn leaves it Prone (Command's Grovel)
//   effect.silenced    it can't cast verbal spells (Silence); vsCasters: offered only against creatures that cast spells
//   no save        it lands on every creature it can affect
//   prone          a failed save also knocks it Prone (generated spells: Sleet Storm, Tasha's Hideous Laughter)
//   generated      read from the library by tools/build_spells.py (merged in at the end of this file)
//   turns          lasts this many of the creature's turns (Command: 1)
//   saveEachTurn   a fresh save on each of its turns for the duration, the effect only on the turns it fails (Stinking
//                  Cloud, Bestow Curse); lands on every creature it can affect, never ends early (Adam, 26 Nov 2026)
//   sleep          2024 Sleep's two stages: Incapacitated, then a second failed save = Unconscious
(function () {
  "use strict";
  window.SIM = window.SIM || {};
  // Circle of the Moon Spells (2024): cast in a Wild Shape form (import package B2, transform castList).
  const MOON_LIST = ["cureWounds", "moonbeam", "starryWisp", "conjureAnimals", "fountOfMoonlight", "massCureWounds"];
  window.SIM.SPELLS = {
    bless: {
      name: "Bless", level: 1, concentration: true, targets: "allies", allies: 3, upcast: { targets: 1 },
      effect: { hitBonus: 2.5, saveBonus: 2.5 },
      note: "+1d4 to 3 allies' attacks and saves (the three biggest damage dealers other than the caster).",
    },
    // The Illrigger Revised, p. 33 (Adam's Seat of Fire). Its speed effect isn't modelled (no positions).
    infernalChallenge: {
      name: "Infernal Challenge", level: 2, concentration: true, targets: 1, save: "cha", bonusAction: true,
      effect: { othersDis: true, ownerAc: 2 },
      note: "A failed save gives the creature Disadvantage on attacks against anyone but the caster, and the caster + 2 AC while it holds and the creature lives. A bonus action: the caster still attacks that turn.",
    },
    faerieFire: {
      name: "Faerie Fire", level: 1, concentration: true, targets: "area", save: "dex",
      effect: { advAll: true },
      note: "Attacks against affected creatures have Advantage. No repeat save.",
    },
    command: {
      conditions: null,   // package AO (AO7): none counted: Prone is only Grovel's; Halt, Flee or Approach work on a prone-immune creature
      name: "Command", level: 1, concentration: false, targets: 1, save: "wis", turns: 1, upcast: { targets: 1 },
      effect: { loseTurn: true, proneAfter: true, notIncap: true },   // AP8: Halt or Grovel ends its turn; not Incapacitated
      note: "Grovel: the creature falls Prone and loses its next turn, so front-line allies attack it with Advantage until it stands at the start of its turn after that.",
    },
    sleep: {
      conditions: ["exhaustion"],   // package AP (AP21): "or that have Immunity to the Exhaustion condition" (2024), beside the creatures that don't sleep (notTypes)
      name: "Sleep", level: 1, concentration: true, targets: "small", save: "wis", endsOnDamage: true, sleep: true, shake: true,
      notTypes: ["construct", "undead", "elemental", "ooze", "plant"],
      effect: { loseTurn: true },
      note: "5-ft sphere: 1 creature, 2 in a horde. Incapacitated until the end of its next turn, then a second failed save makes it Unconscious (Advantage and front-line crits). Creatures that don't sleep are taken to be Constructs, Undead, Elementals, Oozes and Plants.",
    },
    holdPerson: {
      name: "Hold Person", level: 2, concentration: true, targets: 1, save: "wis", repeatSave: true, upcast: { targets: 1 },
      onlyTypes: ["humanoid"],
      effect: { loseTurn: true, advAll: true, critMelee: true },
      note: "Humanoids only: Paralyzed. Repeats the save at the end of each of its turns.",
    },
    hypnoticPattern: {
      name: "Hypnotic Pattern", level: 3, concentration: true, targets: "area", save: "wis", endsOnDamage: true, shake: true,
      effect: { loseTurn: true },
      note: "30-ft cube: Charmed and Incapacitated until it takes damage, or until an ally spends its action to shake it (package AO, AO4: an awake creature does so when waking it is worth more than its own round). No repeat save, so the party leaves them for last.",
    },
    slow: {
      name: "Slow", level: 3, concentration: true, targets: "area", maxTargets: 6, save: "wis", repeatSave: true,
      effect: { slowed: true, noReact: true },
      note: "One attack a turn (its save effects still work), −2 AC and DEX saves, no reactions, and a quarter of its spells fail (package AO, AO11). Repeats the save each turn.",
    },
    silence: {
      conditions: null,   // package AO (AO7): none counted: a creature immune to Deafened still can't cast a Verbal spell inside
      name: "Silence", level: 2, concentration: true, targets: "area", vsCasters: true,
      effect: { silenced: true },
      note: "20-ft radius, no save: creatures inside can't cast spells with a Verbal component, so no Counterspell, Dispel Magic, Shield or spell-cast conditions from them (their measured spell share). Placed on the most dangerous creatures, taken as away from the party's own casters. Offered only against creatures that cast spells. Their damage from spells isn't separated in the measured damage, so it isn't reduced.",
    },
    // D&D Beyond Drops (a spell Blu knows, cast with her slots). No save.
    buzzingBee: {
      name: "Buzzing Bee", level: 1, concentration: true, targets: 1, vsCasters: true,
      effect: { concDis: true },
      note: "An action, 120 ft, no save: the creature has Disadvantage on CON saves to keep its concentration, so the party's damage ends its spells on them more often. Offered only against creatures that cast spells. Its Perception, Stealth and Invisible parts have no fight effect here.",
    },
    calmEmotions: {
      name: "Calm Emotions", level: 2, concentration: true, targets: "area", save: "cha", endsOnDamage: "any",
      onlyTypes: ["humanoid"],
      effect: { loseTurn: true },
      note: "Humanoids in a 20-ft radius, CHA save: Indifferent, so they stop fighting until one of them takes damage or sees an ally take damage, which ends it for all of them. The party has to hold back to keep it, so it mostly buys a round.",
    },
    // ---------- building block 4: penalties on enemies, protections on allies ----------
    // ---------- Package 10 (Adam, 23 Nov 2026): undead, kept each morning (setup.js: the simulator picks the slots), never a turn ----------
    // The 2024 Monster Manual's Skeleton and Ghoul; perSlot: creatures a cast keeps at each slot level.
    animateDead: {
      name: "Animate Dead", level: 3, concentration: false, targets: "self", beforeFight: true,
      // perSlot: creatures a cast keeps when yesterday's undead carry over (it reasserts control of up to four, two more a slot level);
      // animate: creatures a cast raises fresh (one, two more a slot level), the default (assumption undead.carryOver, 10 Dec 2026).
      undead: { name: "Skeleton", minSlot: 3, perSlot: { 3: 4, 4: 6, 5: 8, 6: 10, 7: 12, 8: 14, 9: 16 }, animate: { 3: 1, 4: 3, 5: 5, 6: 7, 7: 9, 8: 11, 9: 13 }, ac: 14, hp: 13, position: "back",
        saves: { str: 0, dex: 3, con: 2, int: -2, wis: -1, cha: -3 }, immune: ["poison"], vuln: ["bludgeoning"],
        attack: { toHit: 5, dmg: "1d6+3", count: 1, dmgType: "piercing" },
        // Its Shortsword (the same +5, 1d6 + 3): used when melee pays more (Aura of Hate, Import P 3e fixes).
        melee: { toHit: 5, dmg: "1d6+3", count: 1, dmgType: "piercing" } },
      note: "Each morning the simulator spends the caster's slots worth least to its own plan on keeping Skeletons (4 a 3rd-level cast, +2 a level above), while they're worth more than the slot. Each Skeleton is its own ally (AC 14, 13 HP, Shortbow +5, 1d6 + 3), commanded with the bonus action; when it isn't commanded, it Dodges. The horde is taken as already built, bones as available.",
    },
    createUndead: {
      name: "Create Undead", level: 6, concentration: false, targets: "self", beforeFight: true,
      undead: { name: "Ghoul", minSlot: 6, perSlot: { 6: 3, 7: 4, 8: 5, 9: 6 }, ac: 12, hp: 22, position: "front",
        saves: { str: 1, dex: 2, con: 0, int: -2, wis: 0, cha: -2 }, immune: ["poison"],
        attack: { toHit: 4, dmg: "1d6+2+1d6", count: 2, dmgType: "piercing" } },
      note: "Cast at night before the day, its slots chosen by the simulator as Animate Dead's: Ghouls only (3, 4, 5, 6 by slot), each its own ally (AC 12, 22 HP, two Bites +4, 1d6 + 2 piercing + 1d6 necrotic, counted as piercing), commanded with the bonus action. The Claw's paralysis isn't used.",
    },
    // ---------- Package 9 (Adam, 23 Nov 2026): control. Limitations logged in OPEN_QUESTIONS.md and each note. ----------
    compelledDuel: {
      name: "Compelled Duel", level: 1, concentration: true, bonusAction: true, targets: 1, save: "wis", notFocus: true, endsOnDamage: true, untilCasterTurn: true,   // AP18: it ends when the caster attacks another creature: the party's focus, on its next turn (one character's own target isn't modelled)
      effect: { othersDis: true },
      note: "A bonus action, WIS save: Disadvantage on its attacks against anyone but the caster, on the most dangerous creature the party isn't focusing. It ends when the creature takes damage (the party's area damage reaching it, as nobody else targets it). Not counted: the 30-ft tether, and the caster's own attacks going to the party's focus (which by the text would end it).",
    },
    globeOfInvulnerability: {
      name: "Globe of Invulnerability", level: 6, concentration: true, targets: "allies", band: true,
      allyEffect: { globe: true },
      note: "The caster and the allies on its line (front or back) are untouched by creatures' spells: the spell-cast share of their conditions, and the spell share of save damage (assumption circleOfPower: half). Every creature spell taken as 5th level or lower; up-casting adds nothing; creatures' spell attack rolls aren't blocked (the engine doesn't separate them from weapon attacks).",
    },
    reverseGravity: {
      name: "Reverse Gravity", level: 7, concentration: true, targets: "area", save: "dex", notRoles: ["artillery"], fallDmg: "10d6",
      effect: { loseTurn: true, notIncap: true },   // AP8: falling up, not Incapacitated
      note: "50-ft cylinder (the area cap): a melee creature that fails a DEX save falls up and hovers, out of the fight while the caster concentrates; artillery isn't counted (it still shoots). Its 10d6 fall when the spell ends is counted once, at the cast. Not counted: the party's melee can't reach hovering creatures either; a ceiling.",
    },
    wallOfStone: {
      name: "Wall of Stone", level: 5, concentration: true, targets: 1, save: "dex", maxSize: 3,
      effect: { loseTurn: true },
      note: "A box of panels around the most dangerous creature (Large or smaller): a DEX save escapes as it forms; enclosed, it's out of the fight while the caster concentrates (180 HP a panel is too much to break in a fight). Not counted: other shapes (walls, ramps), and that the party can't reach it either.",
    },
    darkness: {
      name: "Darkness", level: 2, concentration: true, targets: "area", darkAlly: true,
      effect: {},
      note: "Cast on the fight around a party member who sees in magical darkness (Devil's Sight, blindsight, truesight): the creatures the 15-ft sphere catches (the area cap) are attacked by that ally with Advantage, and attack it with Disadvantage; everyone else's attacks cancel out. Offered only when someone has the sight. Not counted: party spells that need sight can't target creatures inside (an overvalue).",
    },
    // Package 8 (Adam, 23 Nov 2026). Cast before the day or the fight (setup.js), never a turn: Mage Armor, Goodberry, Jim's Glowing Coin.
    mageArmor: { name: "Mage Armor", level: 1, concentration: false, targets: "self", beforeFight: true, note: "Cast each morning on the caster when it wears no armour: AC 13 + DEX (with a shield and bonuses) if higher." },
    goodberry: { name: "Goodberry", level: 1, concentration: false, targets: "self", beforeFight: true, note: "Cast each morning: ten berries, 10 HP of healing between fights." },
    jimsGlowingCoin: { name: "Jim's Glowing Coin", level: 2, concentration: false, targets: "area", save: "wis", beforeFight: true, note: "Cast before each fight: creatures that fail a WIS save roll initiative with Disadvantage (−3.3 on their place in the fixed turn order)." },
    // Package 8 (Adam, 23 Nov 2026). The whole party is taken as inside the emanations (no positions).
    alustrielsMooncloak: {
      name: "Alustriel's Mooncloak", level: 5, concentration: true, targets: "allies", allies: 6,
      allyEffect: { acBonus: 2, dexSave: 2, resist: ["cold", "lightning", "radiant"] },
      note: "20-ft emanation, the whole party taken as in it: half cover (+2 AC and DEX saves) and resistance to cold, lightning and radiant. Its two options that end the spell (a failed save turned, a 4d10 heal) aren't counted.",
    },
    circleOfPower: {
      name: "Circle of Power", level: 5, concentration: true, targets: "allies", allies: 6,
      allyEffect: { spellAdv: true, spellEvasion: true },
      note: "30-ft emanation, the whole party taken as in it: Advantage on saves against creatures' spells (their spell-cast share of conditions), and on save damage taken as spells or magical effects (assumption circleOfPower: half) Advantage and no damage on a success.",
    },
    invulnerability: {
      name: "Invulnerability", level: 9, concentration: true, targets: "self",
      allyEffect: { immuneAll: true },
      note: "Immune to all damage while it concentrates (so no concentration saves either).",
    },
    // Package 7 (Adam, 23 Nov 2026). Death Armor: cast before each fight (setup.js), never a turn; 2d4 necrotic back on a melee attacker.
    deathArmor: {
      name: "Death Armor", level: 2, concentration: false, targets: "ally", beforeFight: true,
      allyEffect: { retaliate: { dmg: "2d4", type: "necrotic" } },
      note: "Cast before each fight (an hour) on the front-line ally most hit in melee: a creature that hits it in melee takes 2d4 necrotic (counted on each hit; the text says once a turn, nearly the same for most creatures). Its Advantage on death saves doesn't matter here.",
    },
    // Package 7 (Adam, 23 Nov 2026). Wail of the Banshee: up to ten creatures; 50 HP or fewer left dies, the others 12d10 psychic, CON half.
    wailOfTheBanshee: {
      name: "Wail of the Banshee", level: 9, concentration: false, targets: 10, save: "con", kill: { maxHp: 50, dmg: "12d10", save: "con", half: true },
      note: "Up to ten creatures that hear it: each with 50 HP or fewer left dies; the others make a CON save, 12d10 psychic, half on a success (its Deafened doesn't matter). Hearing isn't checked.",
    },
    // Divine Word: a bonus action, every creature of the caster's choice in range (all of them) makes a CHA save; on a failure by its HP left.
    divineWord: {
      name: "Divine Word", level: 7, concentration: false, bonusAction: true, targets: "all", save: "cha",
      hpBands: [{ maxHp: 20, kill: true }, { maxHp: 30, name: "Blinded and Stunned", effect: { loseTurn: true, advAll: true, attackDis: true } },
        { maxHp: 40, name: "Blinded", effect: { advAll: true, attackDis: true } }],
      banishTypes: ["celestial", "elemental", "fey", "fiend"],
      note: "A bonus action: every creature in range, CHA save. On a failure: 20 HP or fewer left dies; 21–30 Blinded and Stunned, 31–40 Blinded, for the fight; 41–50 only Deafened (nothing). A Celestial, Elemental, Fey or Fiend that fails is banished whatever its HP.",
    },
    // Package AP23 (Adam, 20 Dec 2026: "Build as proposed, Incite Greed included"; imports/AP23_UNMODELLED_CONTROL_RULINGS.md).
    compulsion: {
      name: "Compulsion", level: 4, concentration: true, targets: "area", save: "wis", repeatSave: true, conditions: ["charmed"],
      notRoles: ["artillery"], upkeep: "bonus",
      effect: { loseTurn: true, fled: true, notIncap: true },
      note: "Creatures of the caster's choice in 30 feet (the template's count), WIS save or Charmed. Each turn the caster's Bonus Action sends them away: a melee creature uses all its movement going, so it can't attack that turn (not Incapacitated), then saves again; once free it spends a turn coming back, as from Fear. Artillery shoots wherever it is, so it isn't picked. The Bonus Action is the caster's each round while it holds someone.",
    },
    wavesOfExhaustion: {
      name: "Waves of Exhaustion", level: 5, concentration: true, targets: "area", save: "con", conditions: ["exhaustion"], upkeep: true,
      waves: { max: 4, per: 2 }, effect: {},
      note: "Arcana Unleashed: cast with a Bonus Action, then a Magic action each turn (the cast turn too) sends a 60-ft cone: CON save or one Exhaustion level, at most 4, gone when the spell ends. Each level −2 on its attack rolls and saves (2024 Exhaustion). The caster's action goes on the waves while it concentrates; the same creatures are caught each time.",
    },
    levitate: {
      name: "Levitate", level: 2, concentration: true, targets: 1, save: "con", grounded: true, notRoles: ["artillery"],
      effect: { loseTurn: true, notIncap: true },
      note: "One creature, CON save, or it hangs 20 feet up for the duration (no repeat save): a creature with no fly speed and no ranged attack can't reach anyone, so its turns are lost (not Incapacitated). A flying creature (the 2024 Monster Manual's fly speeds) isn't affected; artillery isn't picked (it shoots from up there).",
    },
    inciteGreed: {
      name: "Incite Greed", level: 3, concentration: true, targets: "area", save: "wis", repeatSave: true, endsOnDamage: true, conditions: ["charmed"],
      effect: { loseTurn: true, notIncap: true, noReact: true },
      note: "Acquisitions Incorporated: any number of creatures in 30 feet that see the gem (the template's count), WIS save or Charmed: it can only move toward the caster and stare at the gem, so its turns and reactions go. Anything harmful from the party ends it (damage), and it saves again at the end of each of its turns. The party leaves them for last, as with Hypnotic Pattern.",
    },
    // Package AP23, the last eight and three damage spells (Adam, 20 Dec 2026: "Add those eight to the package too", "Yes, add those three too").
    charmPerson: {
      name: "Charm Person", level: 1, concentration: false, targets: 1, save: "wis", saveAdv: true, endsOnDamage: true, onlyTypes: ["humanoid"],
      upcast: { targets: 1 }, conditions: ["charmed"], effect: { charmer: true },
      note: "A Humanoid, WIS save at Advantage (the party is fighting it), or Charmed until the party damages it: it can't attack the caster (the charmer rule), so those attacks go to the others.",
    },
    charmMonster: {
      name: "Charm Monster", level: 4, concentration: false, targets: 1, save: "wis", saveAdv: true, endsOnDamage: true,
      upcast: { targets: 1 }, conditions: ["charmed"], effect: { charmer: true },
      note: "Any creature, WIS save at Advantage (the party is fighting it), or Charmed until the party damages it: it can't attack the caster (the charmer rule).",
    },
    fastFriends: {
      name: "Fast Friends", level: 3, concentration: true, targets: 1, save: "wis", onlyTypes: ["humanoid"], upcast: { targets: 1 },
      repeatSave: true, repeatAdv: true, endsOnDamage: true, conditions: ["charmed"], effect: { loseTurn: true, notIncap: true },
      note: "Acquisitions Incorporated: a Humanoid, WIS save or Charmed, doing what it's asked: told to stand aside, it loses its turns (not Incapacitated). The task goes against it, so it saves again each turn, at Advantage while the party fights its side; damage ends it.",
    },
    bonesOfTheEarth: {
      name: "Bones of the Earth", level: 6, concentration: false, targets: 6, save: "dex", maxSize: 2, grounded: true, notRoles: ["artillery"],
      turns: 1, fallDmg: "3d6", effect: { loseTurn: true, notIncap: true },
      note: "Up to six pillars under Medium or smaller creatures, DEX save or lifted 30 feet: a melee creature spends its next turn getting down (3d6 falling). Its Restrained and 6d6 need a ceiling (none in the default fights). Flying creatures and artillery aren't picked.",
    },
    transmuteRock: {
      name: "Transmute Rock", level: 5, concentration: false, targets: "area", save: "str", repeatSave: true, repeatRate: 0.5, conditions: ["restrained"],
      effect: { restrained: true, pin: true },
      note: "Rock to Mud, a 40-ft cube (the ground taken to be stone where it's cast): STR save or Restrained, sunk in the mud; an action frees it, so a melee creature away from the party spends its turn getting out (half its turns), one next to it fights on Restrained.",
    },
    wallOfSand: {
      name: "Wall of Sand", level: 3, concentration: true, targets: "area", notRoles: ["artillery"], turns: 1, conditions: ["blinded"],
      effect: { advAll: true, attackDis: true },
      note: "A wall 30 ft long, 10 thick: melee creatures crossing it to reach the party are Blinded that turn (no save). It blocks sight both ways for the rest (positions: not modelled); artillery isn't picked.",
    },
    prismaticWall: {
      name: "Prismatic Wall", level: 9, concentration: false, targets: "area", save: "con", conditions: ["blinded"],
      effect: { advAll: true, attackDis: true },
      note: "Creatures that see it within 20 feet: CON save or Blinded for a minute (no repeat save). Its seven layers on anyone passing through aren't modelled: creatures go around (positions).",
    },
    elementalBane: {
      name: "Elemental Bane", level: 4, concentration: true, targets: 1, save: "con", upcast: { targets: 1 }, focusFirst: true,
      effect: { baneOwner: 7 },
      note: "CON save: the first damage of the chosen type it takes each turn adds 2d6, counted on the caster's own turns against it (the party's damage isn't split by type); its lost resistance isn't counted. On the creature the party is focusing.",
    },
    investitureOfWind: {
      name: "Investiture of Wind", level: 6, concentration: true, targets: "self", save: "con", areaTargets: 2,
      allyEffect: { attackedDis: true, vsRoles: ["artillery"], flyOut: true },
      actionDamage: { dmg: "2d10", half: true },
      note: "Ranged attacks (artillery) on the caster at Disadvantage; flying out of reach, melee creatures can't attack it (their attacks go to the others). Its later turns are a 15-ft cube, CON save, 2d10 (half on a success), in place of its plan. The push isn't modelled.",
    },
    // Package 6 (Adam, 23 Nov 2026): Arcana Unleashed. Disadvantage on D20 Tests: its attacks and saves (ability checks don't come up).
    inflictDoubt: {
      name: "Inflict Doubt", level: 3, concentration: true, targets: 1, save: "wis", repeatSave: true,
      effect: { attackDis: true, saveDis: true },
      note: "120 ft, WIS save: Disadvantage on its attack rolls and saves (taken as −4), so the party's later spells and effects land more often; a WIS save again at the end of each of its turns ends it.",
    },
    bane: {
      name: "Bane", level: 1, concentration: true, targets: 3, save: "cha", upcast: { targets: 1 },
      effect: { attackMod: 2.5, saveMod: 2.5 },
      note: "Up to 3 creatures: −1d4 (2.5) on their attack rolls and saves, which also helps the party's later spells and on-hit effects land.",
    },
    shieldOfFaith: {
      name: "Shield of Faith", level: 1, concentration: true, targets: "ally", bonusAction: true,
      allyEffect: { acBonus: 2 },
      note: "+2 AC on the ally expected to take the most attack damage. A bonus action: the caster still attacks that turn.",
    },
    protectionFromEvilAndGood: {
      name: "Protection from Evil and Good", level: 1, concentration: true, targets: "ally",
      allyEffect: { attackedDis: true, vsTypes: ["aberration", "celestial", "elemental", "fey", "fiend", "undead"] },
      note: "Aberrations, Celestials, Elementals, Fey, Fiends and Undead attack the ally with Disadvantage (counted by their share of the priced monsters). The charm / fright protection isn't counted.",
    },
    bladeWard: {
      name: "Blade Ward", level: 0, concentration: true, targets: "self",
      allyEffect: { attackedMod: 2.5 },
      note: "Cantrip, an action: attackers subtract 1d4 (2.5) from attack rolls against the caster.",
    },
    // Humblewood Campaign Setting, p. 50 (Dem). No positions: ranged attackers are taken to be the artillery.
    gustBarrier: {
      name: "Gust Barrier", level: 0, concentration: false, targets: "self",
      allyEffect: { attackedDis: true, vsRoles: ["artillery"], meleeHitProne: true, untilNextTurn: true },
      note: "Cantrip, an action, until the caster's next turn: ranged attacks (artillery) against it have Disadvantage, and a creature that hits it in melee makes a CON save against its DC or is knocked Prone (pushed 10 ft isn't modelled).",
    },
    blur: {
      name: "Blur", level: 2, concentration: true, targets: "self",
      allyEffect: { attackedDis: true },
      note: "Attacks against the caster have Disadvantage. Blindsight and Truesight aren't counted.",
    },
    // ---------- ally buffs (27 Oct 2026): allyEffect advantage, extraAttack, resist, saveBonus, tempEachTurn ----------
    greaterInvisibility: {
      name: "Greater Invisibility", level: 4, concentration: true, targets: "ally",
      allyEffect: { advantage: true, attackedDis: true },
      note: "Invisible: Advantage on its attacks and Disadvantage on attacks against it (Blindsight and Truesight aren't counted). On the ally whose damage gains most from Advantage, plus the attack damage it faces.",
    },
    haste: {
      name: "Haste", level: 3, concentration: true, targets: "ally",
      allyEffect: { acBonus: 2, extraAttack: true, lethargy: true },
      note: "+2 AC and one extra attack a turn (2024: the extra action allows one weapon attack). If it ends (concentration lost), the target can't act until the end of its next turn. Advantage on DEX saves and doubled speed aren't counted.",
    },
    stoneskin: {
      name: "Stoneskin", level: 4, concentration: true, targets: "ally",
      allyEffect: { resist: ["bludgeoning", "piercing", "slashing"] },
      note: "Resistance to bludgeoning, piercing and slashing damage, on the ally expected to take the most attack damage.",
    },
    protectionFromEnergy: {
      name: "Protection from Energy", level: 3, concentration: true, targets: "ally",
      allyEffect: { resistChoice: ["acid", "cold", "fire", "lightning", "thunder"] },
      note: "Resistance to the one of acid, cold, fire, lightning or thunder the creatures deal most of, on the ally expected to take the most attack damage.",
    },
    wardingBond: {
      name: "Warding Bond", level: 2, concentration: false, targets: "ally",
      allyEffect: { acBonus: 1, saveBonus: 1, resist: "all" },
      note: "+1 AC and saves, resistance to all damage. The caster taking the same damage isn't counted.",
    },
    heroism: {
      name: "Heroism", level: 1, concentration: true, targets: "ally",
      allyEffect: { tempEachTurn: true },
      note: "Temporary HP equal to the caster's spellcasting modifier at the start of each of the ally's turns. Its immunity to Frightened isn't counted.",
    },
    foresight: {
      name: "Foresight", level: 9, concentration: false, targets: "ally",
      allyEffect: { advantage: true, attackedDis: true },
      note: "Advantage on its attacks and Disadvantage on attacks against it (its Advantage on checks and saves isn't counted). Cast before a fight in play; here it's a choice in the fight.",
    },
    // ---------- weapon enchantments and self-buffs (27 Oct 2026): allyEffect weaponBuff, acFloor, tempOnCast ----------
    elementalWeapon: {
      name: "Elemental Weapon", level: 3, concentration: true, targets: "ally",
      allyEffect: { weaponBuff: { toHit: { 3: 1, 5: 2, 7: 3 }, dice: { 3: "1d4", 5: "2d4", 7: "3d4" }, dmgType: ["acid", "cold", "fire", "lightning", "thunder"] } },
      note: "+1 to hit and +1d4 of the element the creature resists least on each hit (+2 / 2d4 from a 5th-level slot, +3 / 3d4 from 7th). On the ally whose attacks gain most.",
    },
    magicWeapon: {
      name: "Magic Weapon", level: 2, concentration: false, targets: "ally", bonusAction: true,
      allyEffect: { weaponBuff: { toHit: { 2: 1, 3: 2, 6: 3 }, flat: { 2: 1, 3: 2, 6: 3 } } },
      note: "2024: +1 to attack and damage rolls (+2 from a 3rd-level slot, +3 from 6th), no concentration, a bonus action. Taken as a nonmagical weapon (the party's magic weapons aren't flagged).",
    },
    holyWeapon: {
      name: "Holy Weapon", level: 5, concentration: true, targets: "ally", bonusAction: true,
      allyEffect: { weaponBuff: { dice: "2d8", dmgType: "radiant" } },
      note: "Xanathar's: +2d8 radiant on each hit. Ending it early for the burst (4d8 and Blinded around the wielder) isn't counted.",
    },
    flameArrows: {
      name: "Flame Arrows", level: 3, concentration: true, targets: "ally",
      allyEffect: { weaponBuff: { dice: "1d6", dmgType: "fire" }, rangedOnly: true },
      note: "Xanathar's: +1d6 fire on hits with the ammunition, on an ally who fights from range. Its 12 pieces of ammunition are taken as enough for the fight.",
    },
    enlargeReduce: {
      name: "Enlarge/Reduce", level: 2, concentration: true, targets: "ally",
      allyEffect: { weaponBuff: { dice: "1d4" } },
      note: "Enlarge on an ally: +1d4 on its weapon hits. Its Advantage on STR checks and saves, and Reduce on a creature, aren't counted.",
    },
    crusadersMantle: {
      name: "Crusader's Mantle", level: 3, concentration: true, targets: "allies", allies: 6,
      allyEffect: { weaponBuff: { dice: "1d4", dmgType: "radiant" } },
      note: "+1d4 radiant on each weapon hit by the caster and every ally (the party is taken as within its 30 ft).",
    },
    barkskin: {
      name: "Barkskin", level: 2, concentration: false, targets: "ally", bonusAction: true,
      allyEffect: { acFloor: 17 },
      note: "2024: AC 17 if lower, no concentration, a bonus action. On the ally it helps most against the attacks it faces.",
    },
    tensersTransformation: {
      name: "Tenser's Transformation", level: 6, concentration: true, targets: "self",
      allyEffect: { advantage: true, extraAttack: true, weaponBuff: { dice: "2d12", dmgType: "force" }, tempOnCast: 50 },
      note: "On the caster: 50 temporary HP, Advantage on weapon attacks, +2d12 force on weapon hits, one extra attack. Its proficiencies, and not being able to cast spells, aren't counted.",
    },
    shadowOfMoil: {
      name: "Shadow of Moil", level: 4, concentration: true, targets: "self",
      allyEffect: { attackedDis: true, resist: ["radiant"], retaliate: { dmg: "2d8", type: "necrotic" } },
      note: "Xanathar's: attacks against the caster have Disadvantage (Heavily Obscured; Blindsight and Truesight aren't counted), resistance to radiant, and 2d8 necrotic to each creature that hits it in melee.",
    },
    investitureOfFlame: {
      name: "Investiture of Flame", level: 6, concentration: true, targets: "self",
      allyEffect: { resist: ["fire"], retaliate: { dmg: "1d10", type: "fire" } },
      note: "Xanathar's: resistance to fire (immunity in the text) and 1d10 fire to each creature that hits the caster in melee. Its 4d8 line action isn't counted.",
    },
    investitureOfIce: {
      name: "Investiture of Ice", level: 6, concentration: true, targets: "self",
      allyEffect: { resist: ["cold"] },
      note: "Xanathar's: resistance to cold (immunity in the text). Its 4d6 cone action isn't counted.",
    },
    investitureOfStone: {
      name: "Investiture of Stone", level: 6, concentration: true, targets: "self",
      allyEffect: { resist: ["bludgeoning", "piercing", "slashing"] },
      note: "Xanathar's: resistance to bludgeoning, piercing and slashing from nonmagical attacks (taken as all). Its shockwave action isn't counted.",
    },
    // ---------- group 2 (27 Oct 2026): buffs and defences ----------
    falseLife: {
      name: "False Life", level: 1, concentration: false, targets: "self",
      allyEffect: { tempOnCast: "2d4+4" },
      note: "2024: 2d4 + 4 temporary HP on the caster (the up-cast's +5 a slot isn't counted). Usually cast before a fight; here a choice in it.",
    },
    protectionFromPoison: {
      name: "Protection from Poison", level: 2, concentration: false, targets: "ally",
      allyEffect: { resist: ["poison"] },
      note: "Resistance to poison on the ally facing the most attack damage (its Advantage against being Poisoned isn't counted).",
    },
    // Import package B1, B4 (Adam, 30 Nov 2026: the simulator decides when; every healing die maximised). healMax: healing dice on its
    // targets at their maximum (sim/fight/hp.js giveHeal); advWis: Advantage on their WIS saves.
    beaconOfHope: {
      name: "Beacon of Hope", level: 3, concentration: true, targets: "allies", allies: 6,
      allyEffect: { healMax: true, advWis: true },
      note: "The caster and every ally within 30 ft (the party): Advantage on WIS saves, and healing dice on them (spells and features: Healing Word, Cure Wounds, Mass Healing Word, Aura of Vitality, Second Wind) at their maximum while it's up. Its Advantage on Death Saves isn't counted (no death saves in the model); temporary HP aren't healing.",
    },
    holyAura: {
      name: "Holy Aura", level: 8, concentration: true, targets: "allies", allies: 6,
      allyEffect: { attackedDis: true },
      note: "The caster and every ally: attacks against them have Disadvantage (their Advantage on saves and the blinding of Fiends and Undead that hit them aren't counted).",
    },
    auraOfLife: {
      name: "Aura of Life", level: 4, concentration: true, targets: "allies", allies: 6,
      allyEffect: { resist: ["necrotic"] },
      note: "Resistance to necrotic for the caster and allies (taken as all within its 30 ft). Its 1 HP for an ally at 0 isn't counted.",
    },
    auraOfPurity: {
      name: "Aura of Purity", level: 4, concentration: true, targets: "allies", allies: 6,
      allyEffect: { resist: ["poison"] },
      note: "Resistance to poison for the caster and allies (its Advantage on saves against conditions isn't counted).",
    },
    dispelEvilAndGood: {
      name: "Dispel Evil and Good", level: 5, concentration: true, targets: "self",
      allyEffect: { attackedDis: true, vsTypes: ["celestial", "elemental", "fey", "fiend", "undead"] },
      note: "Celestials, Elementals, Fey, Fiends and Undead attack the caster with Disadvantage (counted by their share of the priced monsters). Its Break Enchantment and Dismissal aren't counted.",
    },
    guardianOfNature: {
      name: "Guardian of Nature", level: 4, concentration: true, targets: "self", bonusAction: true,
      allyEffect: { advantage: true, weaponBuff: { dice: "1d6", dmgType: "force" } },
      note: "Xanathar's, Primal Beast: Advantage on STR weapon attacks and +1d6 force on weapon hits (taken for all its attacks).",
    },
    powerWordFortify: {
      name: "Power Word Fortify", level: 7, concentration: false, targets: "allies", allies: 6,
      allyEffect: { tempOnCast: 20 },
      note: "120 temporary HP shared among up to 6 creatures: 20 each for the party (24 each with five).",
    },
    massHeal: {
      name: "Mass Heal", level: 9, concentration: false, targets: "party", maxTargets: 6, heal: { dice: "140", mod: false },
      note: "700 HP shared out: taken as 140 each for a party of five (more than anyone's missing HP, so a full heal).",
    },
    auraOfVitality: {
      name: "Aura of Vitality", level: 3, concentration: true, targets: "self",
      allyEffect: { healEachTurn: "2d6" },
      note: "2d6 healing on each of the caster's turns while it lasts, to whoever needs it most (its bonus action isn't charged).",
    },
    healingSpirit: {
      name: "Healing Spirit", level: 2, concentration: true, targets: "self", bonusAction: true,
      allyEffect: { healEachTurn: "1d6" },
      note: "Xanathar's: 1d6 healing on each of the caster's turns while it lasts (its limited uses and movement aren't counted).",
    },
    // ---------- group 3 (27 Oct 2026): charm, compulsion and odd control ----------
    suggestion: {
      name: "Suggestion", level: 2, concentration: true, targets: 1, save: "wis", endsOnDamage: true,
      effect: { loseTurn: true },
      note: "A failed WIS save: it follows a suggestion such as leaving the fight, until it or an ally takes damage from the party (taken as when it does).",
    },
    massSuggestion: {
      name: "Mass Suggestion", level: 6, concentration: false, targets: 12, save: "wis", endsOnDamage: true,
      effect: { loseTurn: true },
      note: "Up to 12 creatures, as Suggestion, no concentration.",
    },
    dominatePerson: {
      name: "Dominate Person", level: 5, concentration: true, targets: 1, save: "wis", saveAdv: true, repeatOnDamage: true, onlyTypes: ["humanoid"],   // package AP (AP6): Advantage on the save while fighting it; a new save only when it takes damage
      effect: { loseTurn: true, turncoat: true },
      note: "Humanoids, WIS save: it fights for the party, its turn spent on the creature with the most HP left (half its damage taken to land). Its repeat save when it takes damage is taken as each turn.",
    },
    dominateBeast: {
      name: "Dominate Beast", level: 4, concentration: true, targets: 1, save: "wis", saveAdv: true, repeatOnDamage: true, onlyTypes: ["beast"],   // package AP (AP6): Advantage on the save while fighting it; a new save only when it takes damage
      effect: { loseTurn: true, turncoat: true },
      note: "Beasts, as Dominate Person.",
    },
    dominateMonster: {
      name: "Dominate Monster", level: 8, concentration: true, targets: 1, save: "wis", saveAdv: true, repeatOnDamage: true,   // package AP (AP6): Advantage on the save while fighting it; a new save only when it takes damage
      effect: { loseTurn: true, turncoat: true },
      note: "Any creature, as Dominate Person.",
    },
    crownOfMadness: {
      name: "Crown of Madness", level: 2, concentration: true, targets: 1, save: "wis", repeatSave: true, onlyTypes: ["humanoid"], upkeep: true,   // AP18: the caster's action each later turn
      effect: { loseTurn: true, turncoat: true, notIncap: true },   // AP8: Charmed, not Incapacitated
      note: "Humanoids: it attacks a creature of the caster's choice (one of its allies). The caster's action each later turn keeps it (upkeep: its own damage that turn goes, while the crown holds someone).",
    },
    confusion: {
      name: "Confusion", level: 4, concentration: true, targets: "area", save: "wis", repeatSave: true,
      effect: { loseTurn: 0.7, noReact: true },
      note: "A failed WIS save: random behaviour; taken as losing 70% of its turns (the d10's 1–6 and half of 7–8), and no reactions (package AO, AO13).",
    },
    ottosIrresistibleDance: {
      name: "Otto's Irresistible Dance", level: 6, concentration: true, targets: 1, save: "wis", repeatSave: true, repeatRate: 0.5,
      effect: { dance: true, advAll: true, notIncap: true },
      note: "2024: Charmed, it dances in place: attacks at Disadvantage, attacks on it with Advantage; on its turn it can spend its action on the repeat save. Package AP (AP26): one that can still attack does (artillery always; a melee creature on half its turns, positions aren't modelled), one that can't spends its turn on the save (half a melee creature's turns: repeatRate 0.5).",
    },
    rayOfEnfeeblement: {
      name: "Ray of Enfeeblement", level: 2, concentration: true, targets: 1, save: "con", repeatSave: true,
      effect: { attackDis: 0.7, dmgMinus: "1d8" },
      note: "2024: a failed CON save gives Disadvantage on its STR-based attacks (taken as 70% of its attacks: most monsters' melee) and −1d8 on all its damage rolls (package AP, AP12).",
    },
    powerWordStun: {
      name: "Power Word Stun", level: 8, concentration: false, targets: 1, save: "con", noInitialSave: true, repeatSave: true, maxHp: 150,
      effect: { loseTurn: true, advAll: true },
      note: "A creature with 150 HP or fewer is Stunned with no save, then repeats a CON save at the end of its turns.",
    },
    powerWordKill: {
      name: "Power Word Kill", level: 9, concentration: false, targets: 1, kill: { maxHp: 100, otherwise: "12d12" },
      note: "The most dangerous creature dies if it has 100 HP or fewer; otherwise it takes 12d12 psychic.",
    },
    otilukesResilientSphere: {
      maxSize: 3,   // package AP (AP22): Large or smaller
      name: "Otiluke's Resilient Sphere", level: 4, concentration: true, targets: 1, save: "dex",
      effect: { loseTurn: true },
      note: "A failed DEX save: enclosed, out of the fight while the caster concentrates (the party wasting attacks on the sphere isn't counted).",
    },
    // Package 3 (Adam, 20 Nov 2026: Wall of Force as a dome on the strongest).
    wallOfForce: {
      name: "Wall of Force", level: 5, concentration: true, targets: 1,
      effect: { loseTurn: true },
      note: "No save: a dome of force traps the most dangerous creature, out of the fight while the caster concentrates (the party can't reach it either).",
    },
    maze: {
      name: "Maze", level: 8, concentration: true, targets: 1, save: "int", noInitialSave: true, repeatSave: true, dc: "20",
      effect: { loseTurn: true },
      note: "No save: banished into a maze. Each turn it tries to escape with an Intelligence check against 20, taken here as its Intelligence save against DC 20.",
    },
    forcecage: {
      maxSize: 4,   // package AP (AP22): a creature too large for the 20-ft cage is pushed out (Huge or smaller)
      name: "Forcecage", level: 7, concentration: true, targets: 1,   // AP9: Concentration in 2024
      effect: { loseTurn: true },
      note: "No save: caged for the fight (teleporting out isn't counted).",
    },
    // Package 4a (Adam, 20 Nov 2026, rulings 2-3). terrain: damage with no save, once, to each creature of these roles the area
    // catches (the 2024 DMG table's count for its area, less the "spread out" share), as they walk through it (A.spikeGrowth).
    // firstRound: only offered in round 1, before the creatures close.
    spikeGrowth: {
      name: "Spike Growth", level: 2, concentration: true, targets: "terrain", firstRound: true,
      terrain: { dmg: "8d4", dmgType: "piercing", areaTargets: 10, roles: ["brute", "soldier", "skirmisher", "leader", "solo"] },
      note: "Cast in round 1: each melee creature (brute, soldier, skirmisher, leader, solo; not artillery) the 20-ft-radius area catches walks 20 ft through it to reach the party, 8d4 piercing with no save, once. Difficult terrain, pushes and pulls through it aren't counted.",
    },
    polymorph: {
      name: "Polymorph", level: 4, concentration: true, targets: 1, save: "wis", endsOnDamage: true, alsoAs: ["polymorphAlly"],
      effect: { loseTurn: true },
      note: "On a creature: a harmless beast until its new HP run out, taken as until it takes damage (the party leaves it for last). A build listing it also gets it on an ally (Polymorph (on an ally)).",
    },
    // ---------- reaction spells (27 Oct 2026): a build listing one gets it as a reaction ----------
    // reaction: the rescue or reaction it becomes (block 3 / 6 fields); never a turn choice.
    // Package 8 (Adam, 23 Nov 2026): Backlash, a reaction on taking damage: 4d6 + modifier off that hit, and 4d6 force (CON half) back at
    // the creature (taken as within 60 ft). Its lowest slot of 4th level or above; higher slots' extra dice aren't counted.
    backlash: {
      name: "Backlash", level: 4, concentration: false, targets: "self",
      reaction: { kind: "reduce", slot: 4, dice: "4d6+{smod}", rebuke: { dmg: "4d6", save: "con", dmgType: "force" } },
      note: "Reaction when it takes damage from a hit: 4d6 + spellcasting modifier off that hit, and the attacker makes a CON save or takes 4d6 force (half on a success). A 4th-level slot each.",
    },
    // Import P 3f-5 (Adam, 7 Dec 2026): World of Warcraft's self and ally buffs.
    blisteringScales: {
      name: "Blistering Scales", level: 3, concentration: true, targets: "ally", bonusAction: true,
      allyEffect: { acBonus: 1, retaliate: { dmg: "1d8", type: "fire" } },
      note: "+ 1 AC on an ally, and 1d8 fire to each creature that hits it in melee (its five scales taken as lasting the fight).",
    },
    demonSpikes: {
      name: "Demon Spikes", level: 3, concentration: false, targets: "self", bonusAction: true,
      allyEffect: { acBonus: 2, retaliate: { dmg: "10", type: "piercing" } },
      note: "A minute: + 2 AC, and 10 piercing to each creature next to it that hits it in melee.",
    },
    ebonMight: {
      name: "Ebon Might", level: 1, concentration: false, targets: "allies", band: true,
      allyEffect: { weaponBuff: { dice: "1d4" }, untilNextTurn: true },
      note: "Allies in 10 feet (it and the allies on its line): + 1d4 force on their attack hits until the end of the caster's next turn.",
    },
    apotheosis: {
      name: "Apotheosis", level: 9, concentration: false, targets: "self", bonusAction: true,
      allyEffect: { resist: ["bludgeoning", "piercing", "slashing", "radiant"] },
      note: "A minute: resistance to bludgeoning, piercing, slashing and radiant; its slot heals and radiant slot spells two slot levels higher while it's up (the simulator boosts them without re-planning: Adam, 7 Dec 2026). Its flight has no effect here.",
    },
    treeOfLife: {
      name: "Tree of Life", level: 8, concentration: false, targets: "self", bonusAction: true,
      allyEffect: { acBonus: 2, tempOnCast: "10", immuneConds: ["paralyzed", "restrained"], advantage: true },
      note: "A minute: + 2 AC, 10 temporary HP, immune to Paralyzed and Restrained, Advantage on its (Druid) spell attacks; Source of Life's + 1d8 on its slot heals (turns_party.js). The + 1 to its Druid spells' DC isn't counted.",
    },
    vampiricBlood: {
      name: "Vampiric Blood", level: 1, concentration: true, targets: "self",
      allyEffect: { tempOnCast: "10", healedBonus: 3.5 },
      note: "+ 10 HP maximum (taken as 10 temporary HP); + 1d6 on each heal it receives while it's up.",
    },
    // Import P 3f-5 (Adam, 7 Dec 2026, rulings S1-S13): World of Warcraft's reaction and healing spells.
    livingFlame: {
      name: "Living Flame (Healing Flames)", level: 1, concentration: false, targets: "ally", heal: { dice: "2d6", mod: false },
      note: "Its Healing Flames: 2d6 to a creature (its Searing Flames are the damage plan's). One more target for every two slot levels above 1 isn't counted for the healing.",
    },
    divineShield: {
      name: "Divine Shield", level: 4, concentration: false, targets: "self", reaction: { kind: "immune", slot: 4 },
      note: "Reaction on taking damage: immune to all damage until the start of its next turn, the triggering hit too (a 4th-level slot).",
    },
    timeDilation: {
      name: "Time Dilation", level: 4, concentration: false, targets: "self", reaction: { kind: "interception", slot: 4, dice: "4d8", self: true, range: "party", delayed: 4.5 },
      note: "Reaction on it or an ally within 60 feet taking damage: 4d8 less, then the target loses 1d8 at the end of each of its turns until 4d8 is lost (the fight's later rounds take it back).",
    },
    guidedPrayer: {
      name: "Guided Prayer", level: 3, concentration: false, targets: "self",
      note: "Reaction on becoming Bloodied (or taking damage while Bloodied): 8d4 + its modifier back and Advantage on its next attack, once a fight, a 3rd-level slot (turns_enemy.js).",
    },
    dreamFlight: {
      name: "Dream Flight", level: 5, concentration: true, targets: "self",
      allyEffect: { healEachTurn: "5d4", healTargets: "line" },
      note: "A minute: 5d4 to each creature it moves next to, once a turn each: each party member on its line (its flight has no effect here).",
    },
    emeraldBlossom: {
      name: "Emerald Blossom", level: 3, concentration: true, targets: "self", bonusAction: true,
      allyEffect: { healEachTurn: "5", healTargets: "front", healCap: 20, healCapUp: 5 },
      note: "A bulb: 5 HP to each ally near it at the end of its turns (the front line, where it's placed), until 20 HP in all (+ 5 a slot level above 3).",
    },
    tranquility: {
      name: "Tranquility", level: 6, concentration: true, targets: "allies", allies: 6, alsoSelf: true,
      allyEffect: { resist: ["bludgeoning", "piercing", "slashing"], healEachTurn: "2d8+{smod}", healAll: true },
      note: "The party resists bludgeoning, piercing and slashing while it's up; its bonus action heals each ally 2d8 + its modifier each turn (the bonus action isn't charged).",
    },
    massPolymorphWoW: {
      name: "Mass Polymorph (World of Warcraft)", level: 9, concentration: true, targets: "area", save: "wis", endsOnDamage: true,
      onlyTypes: ["beast", "giant", "humanoid", "monstrosity"], effect: { loseTurn: true },
      note: "Creatures in 30 feet, WIS save or a CR 0 Beast (a goat) until its temporary HP (the goat's few HP) are gone: taken as out of the fight until damaged; other creature types succeed.",
    },
    shield: {
      name: "Shield", level: 1, concentration: false, targets: "self", reaction: { kind: "shield", slot: 1 },
      note: "Reaction on being hit: +5 AC for the rest of the round (a 1st-level slot).",
    },
    absorbElements: {
      name: "Absorb Elements", level: 1, concentration: false, targets: "self",
      reaction: { kind: "absorb", slot: 1, types: ["acid", "cold", "fire", "lightning", "thunder"], rider: "1d6" },
      note: "Reaction on taking acid, cold, fire, lightning or thunder damage: resistance to it, and 1d6 on the next melee hit.",
    },
    hellishRebuke: {
      name: "Hellish Rebuke", level: 1, concentration: false, targets: "self", reaction: { kind: "rebuke", slot: 1, dmg: "2d10", save: "dex", dmgType: "fire" },
      note: "Reaction on being damaged: 2d10 fire to the creature, DEX save for half.",
    },
    silveryBarbs: {
      name: "Silvery Barbs", level: 1, concentration: false, targets: "self",
      reaction: { kind: "forceReroll", slot: 1, on: ["attackOnSelf", "attackOnAlly", "enemySave"], rescue: true },
      note: "Reaction when a creature hits or saves: it rerolls and keeps the lower (a 1st-level slot each). Its Advantage for an ally isn't counted.",
    },
    // Package 6 (Adam, 23 Nov 2026): Transfix's Magic action on later turns, adding another target (the earlier ones stay).
    // followOf: offered only while the caster concentrates on that spell, with no slot, ending with its concentration (holdsConc).
    transfixAgain: {
      name: "Transfix (another target)", level: 7, followOf: "transfix", noSlot: true, holdsConc: true, concentration: false, targets: 1, save: "cha",
      effect: { loseTurn: true },
      note: "While Transfix is up, a Magic action: another creature makes a CHA save or is Charmed and Incapacitated too, until the caster's concentration ends. Once a fight. Its 4d8 a turn on this second creature isn't counted.",
    },
    // Package 6 (Adam, 23 Nov 2026): when an ally fails a save against a creature's condition, a reroll with Advantage, and 6d10 (33)
    // temporary HP if it then succeeds. A 7th-level slot each.
    reweaveFate: {
      name: "Reweave Fate", level: 7, concentration: false, targets: "self",
      reaction: { kind: "rerollAdv", slot: 7, on: ["ownSave", "allySave"], condOnly: true, tempOnSuccess: 33, rescue: true },
      note: "Reaction when the caster or an ally fails a save against a creature's condition: a reroll with Advantage, and 6d10 (33) temporary HP if it then succeeds. A 7th-level slot each. Its use on attacks and checks isn't counted.",
    },
    counterspell: {
      name: "Counterspell", level: 3, concentration: false, targets: "self", reaction: { kind: "counterspell", slot: 3 },
      note: "Reaction on a creature casting a spell (its spell-cast conditions and its Dispel Magic): it makes a CON save against the caster's DC or the spell is wasted. A 3rd-level slot each.",
    },
    // ---------- transformations (27 Oct 2026): allyEffect.transform ----------
    polymorphAlly: {
      name: "Polymorph (on an ally)", level: 4, concentration: true, targets: "ally",
      // Package W (9 Dec 2026, W1/W2a): the caster may be the target too (PHB p. 238, Targeting Yourself); a willing target takes the
      // form without a save (Adam: "auto-fail").
      allyEffect: { transform: { types: ["beast"], cr: "level", endsWithTemp: true } },
      note: "An ally or the caster itself (package W) becomes the beast (CR up to its level) that does best here (e.g. a Giant Ape or Tyrannosaurus Rex): temporary HP equal to its HP, its attacks and AC instead of the ally's, no spellcasting; it ends when the temporary HP run out or concentration breaks. On the ally who gains most, not the caster.",
    },
    truePolymorph: {
      name: "True Polymorph", level: 9, concentration: true, targets: "ally",
      allyEffect: { transform: { types: null, cr: "level" } },   // package W: the caster may be the target too
      note: "An ally becomes any creature up to its level in CR (the one that does best here), with temporary HP equal to its HP; unlike Polymorph it doesn't end when they run out. No spellcasting. Turning a creature into an object isn't counted.",
    },
    shapechange: {
      name: "Shapechange", level: 9, concentration: true, targets: "self",
      allyEffect: { transform: { types: null, exclude: ["construct", "undead"], cr: "level", keepsCasting: true } },
      note: "The caster becomes a creature up to its level in CR (not a Construct or Undead; having seen it is assumed), with temporary HP equal to its HP; it keeps its Spellcasting, INT, WIS and CHA (its saves aren't changed in the model).",
    },
    // Class feature, not a spell (class templates, 27 Oct 2026): the build lists it as
    // { id: "wildShape", seat: "<uses a day>" }, so it's limited by uses, never by slots.
    // ---------- the sweep of the "not yet" features (30 Oct 2026) ----------
    callTheHunt: {
      name: "Call the Hunt", level: 1, feature: true, concentration: false, targets: "allies", allies: 3, noAction: true,
      allyEffect: { weaponBuff: { dice: "1d6", once: true } },
      note: "Beast 14: when it rages, allies add 1d6 once a turn on a hit; three allies taken, not CON mod. PB a day.",
    },
    warGodsShield: {
      name: "Shield of Faith (War God's Blessing)", level: 1, feature: true, concentration: false, targets: "ally", bonusAction: true,
      allyEffect: { acBonus: 2 },
      note: "War 6: Shield of Faith by Channel Divinity, without Concentration.",
    },
    // Import package B1, B2 (Adam, 30 Nov 2026). targetsFrom: the number of creatures from the caster's vars (CHA modifier, at least 1).
    abjureFoes: {
      conditions: ["frightened"],   // package AP (AP13): immune creatures aren't affected
      name: "Abjure Foes", level: 1, feature: true, concentration: false, targets: 1, targetsFrom: "{Math.max(1, cha)}", save: "wis",
      endsOnDamage: true, notFocus: true, savesIfImmune: "frightened",
      effect: { attackDis: true, loseTurn: 0.012, oneOf: true },   // AP20: one of move, action or Bonus Action
      note: "Paladin 9, Channel Divinity, a Magic action: CHA modifier creatures (at least 1) other than the one the party is focusing, WIS save or Frightened for a minute or until it takes damage: Disadvantage on its attacks, and it gives up its Bonus Action (it takes its action): 1.2% of creatures' damage, measured on the 2024 Monster Manual (17 of 503 deal damage with one). Its movement isn't modelled; a creature immune to Frightened isn't affected.",
    },
    ordersDemand: {
      name: "Order's Demand", level: 1, feature: true, concentration: false, targets: "area", save: "wis", endsOnDamage: true, untilCasterTurn: "end", conditions: ["charmed"],
      effect: { charmer: true },
      note: "Order 3, Channel Divinity (TCE): WIS save or Charmed by the Cleric until the end of its next turn or until it takes damage. Charmed: it can't attack the Cleric, so those attacks go to the others; no lost turn (package AP, AP25: Adam, 'O1 built as O3'; before, a lost turn). The dropped weapon is picked up as its free object interaction.",
    },
    fortifyingSpell: {
      name: "Fortifying Spell", level: 1, feature: true, concentration: false, targets: "ally", noAction: true,
      allyEffect: { tempOnCast: "2d8+{cleric}" },
      note: "Arcana 3, Modify Magic, Channel Divinity: 2d8 + Cleric level temporary HP on one ally, as it casts. Taken as free of the spell it rides on.",
    },
    panache: {
      name: "Panache", level: 1, feature: true, concentration: false, targets: 1, save: "wis", endsOnDamage: true,
      effect: { othersDis: true },
      note: "Swashbuckler 9: an action. The contested check is taken as a WIS save against the build's DC. It ends when a companion attacks the target or affects it with a spell: taken as when it's damaged (checked against the vault, Adam 26 Nov 2026).",
    },
    dragonsTerror: {
      conditions: ["frightened"],   // package AP (AP13): immune creatures aren't affected
      name: "Dragon's Terror", level: 1, concentration: false, targets: 1, save: "wis", turns: 1, feature: true,
      effect: { attackDis: true },
      note: "Cult of the Dragon Initiate: a Magic action, WIS save or Frightened (Disadvantage on its attacks). Until the end of the character's next turn (checked against the vault, Adam 26 Nov 2026). Uses the build's DC, not 8 + WIS + PB.",
    },
    fluidForms: {
      name: "Boon of Fluid Forms", level: 1, concentration: false, targets: "self", feature: true,
      allyEffect: { transform: { types: ["beast", "humanoid", "monstrosity"], cr: 10, keepsCasting: true, tempPlus: 20 } },
      note: "Epic Boon, a Magic action once a day: the best form up to CR 10, temporary HP equal to its HP + 20, keeping Spellcasting.",
    },
    wildShape: {
      name: "Wild Shape", level: 1, concentration: false, targets: "self", bonusAction: true, feature: true,
      allyEffect: { transform: { types: ["beast"], wildShape: true, crVar: "wsCr", tempVar: "druid" } },
      note: "Druid 2 (2024): a bonus action, the beast (CR 1/4 at Druid 2, 1/2 at 4, 1 at 8) that does best here; the Druid keeps its own HP and gains temporary HP equal to its Druid level; no spellcasting in the form. Uses a day: 2 (3 at Druid 6, 4 at 17) plus one back on each short rest.",
    },
    // Package W (9 Dec 2026, W4/W6): a circle Druid's beast form (Land, Sea, Stars, Spores, Wildfire), paid from the same Wild Shape uses as
    // its circle feature (featureUses: wsUses), so a use goes to the beast form only when that's worth more than the feature in the plan.
    wildShapeShared: {
      name: "Wild Shape (beast form)", level: 1, concentration: false, targets: "self", bonusAction: true, feature: true,
      allyEffect: { transform: { types: ["beast"], wildShape: true, crVar: "wsCr", tempVar: "druid" } },
      note: "A circle Druid's Wild Shape into a Beast (as Wild Shape), paid from the Wild Shape uses its circle feature also spends; the use is charged at what it's worth to that feature.",
    },
    // ---------- subclass features (Phase B batch 1, 28 Oct 2026): feature: true, paid from uses ----------
    // A build lists them as { id, seat: <uses a day> } or with build.featureUses[id] = { resource: "cd" }
    // (Channel Divinity). dc: the feature's own DC on the character's vars.
    intimidatingPresence: {
      conditions: ["frightened"],   // package AP (AP13): immune creatures aren't affected
      name: "Intimidating Presence", level: 1, feature: true, concentration: false, targets: "area", save: "wis", dc: "{8 + pb + str}",
      repeatSave: true, bonusAction: true, effect: { attackDis: true },
      note: "Berserker 14, a bonus action: creatures within 30 ft WIS save or Frightened for a minute (Disadvantage on their attacks), repeating the save. Once a day.",
    },
    zealousPresence: {
      name: "Zealous Presence", level: 1, feature: true, concentration: false, targets: "allies", allies: 10, bonusAction: true,
      allyEffect: { advantage: true, saveBonus: 4, untilNextTurn: true },
      note: "Zealot 10, a bonus action: up to 10 allies have Advantage on attacks and saves until its next turn (Advantage on saves taken as +4). Once a day.",
    },
    bolsteringMagic: {
      name: "Bolstering Magic", level: 1, feature: true, concentration: false, targets: "ally",
      allyEffect: { weaponBuff: { toHit: 2 } },
      note: "Wild Magic 6, an action (Tasha's, not a bonus action (checked against the vault, Adam 26 Nov 2026)): an ally adds 1d3 (taken as 2) to its attack rolls for 10 minutes. PB a day.",
    },
    preserveLife: {
      name: "Preserve Life", level: 1, feature: true, concentration: false, targets: "party", maxTargets: 3, heal: { dice: "{Math.floor(5 * cleric / 3)}" },
      note: "Life 3, Channel Divinity: 5 × Cleric level of healing shared among creatures below half HP (taken as the three most hurt, a third each).",
    },
    balmOfPeace: {
      name: "Balm of Peace", level: 1, feature: true, concentration: false, targets: "party", maxTargets: 6, heal: { dice: "2d6", mod: true },
      note: "Peace 3, Channel Divinity: 2d6 + WIS to each creature it passes (taken as the whole party).",
    },
    emboldeningBond: {
      name: "Emboldening Bond", level: 1, feature: true, concentration: false, targets: "allies", allies: 4,
      effect: { hitBonus: 2.5, saveBonus: 2.5 },
      note: "Peace 3: PB creatures add 1d4 once a turn to an attack or save, for 10 minutes (like Bless). PB a day.",
    },
    twilightSanctuary: {
      name: "Twilight Sanctuary", level: 1, feature: true, concentration: false, targets: "allies", allies: 6,
      allyEffect: { tempEachTurn: "1d6+{cleric}" },
      note: "Twilight 3, Channel Divinity: for a minute, allies in the sphere gain 1d6 + Cleric level temp HP at the start of their turns (the party taken as inside).",
    },
    twilightShroud: {
      name: "Twilight Sanctuary (Twilight Shroud)", level: 1, feature: true, concentration: false, targets: "allies", allies: 6,
      allyEffect: { tempEachTurn: "1d6+{cleric}", acBonus: 2 },
      note: "Twilight 17: the sanctuary also gives half cover (+2 AC).",
    },
    pathToTheGrave: {
      name: "Path to the Grave", level: 1, feature: true, concentration: false, targets: 1, bonusAction: true, turns: 1,
      effect: { attackDis: true, saveDis: true, nextHit: "{cleric}" },
      note: "Grave 3 (newest printing), Channel Divinity, a bonus action: until its next turn the creature has Disadvantage on attacks and saves; the first hit on it adds Cleric level necrotic or radiant.",
    },
    ghostWalk: {
      name: "Ghost Walk", level: 1, feature: true, concentration: false, targets: "self", bonusAction: true,
      allyEffect: { attackedDis: true },
      note: "Phantom 13 (newest printing), a bonus action: attacks against it have Disadvantage for 10 minutes. Once a day.",
    },
    // ---------- Phase B batch 2 (29 Oct 2026): Ranger, Paladin, Bard ----------
    // noAction: the feature rides on the turn (no action or bonus action), which goes on as planned.
    // alsoSelf: with targets "allies", the caster too.
    fortifyingSoul: {
      name: "Fortifying Soul", level: 1, feature: true, concentration: false, targets: "party", maxTargets: 3, heal: { dice: "1d10+{ranger}" },
      note: "Winter Walker 7, an action: WIS mod creatures (taken as the three most hurt) regain 1d10 + Ranger level. Once a day. (Their Advantage against Frightened isn't counted.)",
    },
    naturesWrath: {
      conditions: ["restrained"],   // package AP (AP13): immune creatures aren't affected
      name: "Nature's Wrath", level: 1, feature: true, concentration: false, targets: "area", save: "str", dc: "{8 + pb + cha}", repeatSave: true,
      effect: { advAll: true, attackDis: true, restrained: true },   // AP15: the Restrained flag (DEX saves, Frostbite)
      note: "Ancients 3, Channel Divinity, an action: creatures in 15 ft STR save or Restrained for a minute (attacks on them with Advantage, theirs with Disadvantage), repeating the save.",
    },
    // Import P 3f-3 (Adam, 6 Dec 2026): World of Warcraft's maneuvers.
    battleShout: {
      name: "Battle Shout", level: 1, feature: true, concentration: false, targets: "allies", meleeAllies: true, bonusAction: true,
      allyEffect: { weaponBuff: { dice: "1d{fighter >= 18 ? 12 : fighter >= 10 ? 10 : 8}", once: true }, untilNextTurn: true },
      note: "Battle Master (World of Warcraft), a bonus action and a superiority die: allies within 30 feet add the die to their next melee hit before its next turn (the front-line allies, once each).",
    },
    demoralizingShout: {
      name: "Demoralizing Shout", level: 1, feature: true, concentration: false, targets: "area", bonusAction: true, turns: 1,
      effect: { dmgMinus: "{fighter >= 18 ? 6.5 : fighter >= 10 ? 5.5 : 4.5}" },
      note: "Battle Master (World of Warcraft), a bonus action and a superiority die: enemies within 30 feet subtract the die (by Fighter level) from their next melee hit on another creature (taken as off each damage roll until its next turn).",
    },
    // Import P 3f-2 (Adam, 6 Dec 2026): World of Warcraft's subclasses.
    luminousBarrier: {
      name: "Luminous Barrier", level: 1, feature: true, concentration: false, targets: "allies", allies: 2, bonusAction: true,
      allyEffect: { tempOnCast: "{2 * (cleric + wis)}" },
      note: "Discipline 6, Channel Divinity, a bonus action: the creatures blessed by Atonement (taken as two allies) get Cleric level + WIS temporary HP with resistance to all damage while they last (taken as twice the temporary HP).",
    },
    beaconOfLight: {
      name: "Beacon of Light", level: 1, feature: true, concentration: false, targets: "ally", allyEffect: { beacon: true },
      note: "Holy 3, Channel Divinity, a Magic action: for a minute, its spell and Lay on Hands heals on others heal the beacon ally half as much.",
    },
    // Import P 3f (Adam, 6 Dec 2026): Pet Specialization (a WoW Hunter's Beast Master 6), the beast's spell on the Hunter once a day, its
    // concentration (not the Hunter's): no action of the Hunter's.
    petHaste: {
      name: "Haste (Pet Specialization: Ferocity)", level: 3, feature: true, concentration: false, targets: "self", noAction: true,
      petConc: true, allyEffect: { acBonus: 2, extraAttack: true, lethargy: true },
      note: "The primal beast casts Haste on itself and the Hunter once a day: + 2 AC and one extra attack a turn for the Hunter, while the beast stands (its concentration); when it drops, the Hunter's lethargy.",
    },
    petStoneskin: {
      name: "Stoneskin (Pet Specialization: Tenacity)", level: 4, feature: true, concentration: false, targets: "self", noAction: true,
      petConc: true, allyEffect: { resist: ["bludgeoning", "piercing", "slashing"] },
      note: "The primal beast casts Stoneskin on itself and the Hunter once a day: resistance to bludgeoning, piercing and slashing while the beast stands (its concentration).",
    },
    petFreedom: {
      name: "Freedom of Movement (Pet Specialization: Cunning)", level: 4, feature: true, concentration: false, targets: "self", noAction: true,
      allyEffect: { immuneConds: ["paralyzed", "restrained"] },
      note: "The primal beast casts Freedom of Movement on itself and the Hunter once a day: an hour immune to being Paralyzed or Restrained by magic or creatures (taken as all of it); the speed has no effect here.",
    },
    // Import P 3e (Adam, 6 Dec 2026).
    charmAnimalsAndPlants: {
      conditions: ["charmed"],   // package AP (AP13): immune creatures aren't affected
      name: "Charm Animals and Plants", level: 1, feature: true, concentration: false, targets: "area", save: "wis", dc: "{8 + pb + wis}", endsOnDamage: true, onlyTypes: ["beast", "plant"],
      effect: { loseTurn: true },
      note: "Nature Domain, Channel Divinity, an action: beasts and plants within 30 feet WIS save or are Charmed (friendly) for a minute, until they take damage.",
    },
    charmAnimalsAndPlantsMaster: {
      conditions: ["charmed"],   // package AP (AP13): immune creatures aren't affected
      name: "Charm Animals and Plants (Master of Nature)", level: 1, feature: true, concentration: false, targets: "area", save: "wis", dc: "{8 + pb + wis}", onlyTypes: ["beast", "plant"],
      effect: { loseTurn: true, turncoat: true },
      note: "Nature Domain 17: the charmed beasts and plants take its commands (its bonus action each turn) and fight for the party; the party doesn't damage them.",
    },
    dreadfulAspect: {
      conditions: ["frightened"],   // package AP (AP13): immune creatures aren't affected
      name: "Dreadful Aspect", level: 1, feature: true, concentration: false, targets: "area", save: "wis", dc: "{8 + pb + cha}", repeatSave: true, repeatAfter: 1,
      effect: { attackDis: true },
      note: "Oathbreaker 3, Channel Divinity, an action: creatures within 30 feet WIS save or Frightened for a minute; they repeat the save once they've had a turn to run more than 30 feet away (Adam, 6 Dec 2026: \"after a turn or so\").",
    },
    // Import P 3c (Adam, 6 Dec 2026).
    maelstromAura: {
      name: "Maelstrom Aura", level: 1, feature: true, concentration: false, targets: "self", bonusAction: true,
      allyEffect: { attackedDis: true, untilNextTurn: true },
      note: "Soul of the Storm Giant, a bonus action, PB a long rest: until its next turn, attacks against it have Disadvantage (its lightning and thunder resistance and the speed-halving aura aren't counted).",
    },
    commandingRally: {
      name: "Commanding Rally", level: 1, feature: true, concentration: false, targets: "self", bonusAction: true, allyAttack: { die: 4.5 },
      note: "Knight of the Crown, a bonus action, PB a long rest: the ally whose one weapon attack is worth most attacks with its reaction, + 1d8 on a hit.",
    },
    bolsteringRally: {
      name: "Bolstering Rally", level: 1, feature: true, concentration: false, targets: "ally", bonusAction: true, allyEffect: { tempOnCast: "1d8+{pb}+{Math.max(str, con, wis, cha)}" },
      note: "Knight of the Rose, a bonus action, PB a long rest: the ally most at risk gains 1d8 + PB + the raised ability's modifier temporary HP.",
    },
    // Import P 3b (Adam, 6 Dec 2026): the Dodge action as a bonus action (Arcane Infiltrator's Cunning Diversion, Boon of Looming Shadows).
    cunningDiversion: {
      name: "Dodge (bonus action)", level: 1, feature: true, concentration: false, targets: "self", bonusAction: true,
      allyEffect: { attackedDis: true, untilNextTurn: true },
      note: "The Dodge action as a Bonus Action: attacks against it have Disadvantage until its next turn.",
    },
    // Import P 3a (Adam, 6 Dec 2026): the Enchanter's Hypnotic Presence (R6).
    hypnoticPresence: {
      conditions: ["charmed"],   // package AP (AP13): immune creatures aren't affected
      name: "Hypnotic Presence", level: 1, feature: true, concentration: false, targets: 1, save: "wis", dc: "{8 + pb + int}", endsOnDamage: true,
      effect: { loseTurn: true },
      note: "Enchanter 3, a Magic action, INT-modifier times a day: one creature within 10 feet WIS saves or is Charmed (Incapacitated, speed 0) for a minute, until it takes damage.",
    },
    conqueringPresence: {
      conditions: ["frightened"],   // package AP (AP13): immune creatures aren't affected
      name: "Conquering Presence", level: 1, feature: true, concentration: false, targets: "area", save: "wis", dc: "{8 + pb + cha}", repeatSave: true,
      effect: { attackDis: true },
      note: "Conquest 3, Channel Divinity, an action: creatures in 30 ft WIS save or Frightened for a minute (Disadvantage on their attacks), repeating the save.",
    },
    abjureTheExtraplanar: {
      name: "Abjure the Extraplanar", level: 1, feature: true, concentration: false, targets: "area", save: "wis", dc: "{8 + pb + cha}", endsOnDamage: true,
      onlyTypes: ["aberration", "celestial", "elemental", "fey", "fiend"], effect: { loseTurn: true },
      note: "Watchers 3, Channel Divinity, an action: aberrations, celestials, elementals, fey and fiends in 30 ft WIS save or Turned for a minute (it flees: taken as losing its turns), ending if it takes damage.",
    },
    watchersWill: {
      name: "Watcher's Will", level: 1, feature: true, concentration: false, targets: "allies", allies: 3, allyEffect: { saveBonus: 2 },
      note: "Watchers 3, Channel Divinity, an action: CHA mod creatures (taken as 3) have Advantage on INT, WIS and CHA saves for a minute (taken as +2 on every save: +4 on about half the saves that come).",
    },
    turnTheTide: {
      name: "Turn the Tide", level: 1, feature: true, concentration: false, targets: "party", maxTargets: 6, bonusAction: true, heal: { dice: "1d6", mod: true },
      note: "Crown 3, Channel Divinity, a bonus action: each creature below half HP within 30 ft regains 1d6 + CHA (taken as the whole party, the most hurt first).",
    },
    inspiringSmite: {
      name: "Inspiring Smite", level: 1, feature: true, concentration: false, targets: "allies", allies: 3, noAction: true,
      allyEffect: { tempOnCast: "{Math.round((9 + paladin) / 3)}" },
      note: "Glory 3, Channel Divinity, right after Divine Smite (no action): 2d8 + Paladin level temporary HP shared out (taken as a third each to three allies). Taken as following a smite of the turn's plan.",
    },
    smiteOfProtection: {
      name: "Smite of Protection", level: 1, feature: true, concentration: false, targets: "self", allyEffect: { acBonus: 2, untilNextTurn: true },
      note: "Devotion 15: casting Divine Smite gives it and allies in its aura half cover (+2 AC) until its next turn (build.onTurn: never a choice of its own).",
    },
    beguilingMagic: {
      conditions: ["frightened"],   // package AP (AP13): immune creatures aren't affected
      name: "Beguiling Magic", level: 1, feature: true, concentration: false, targets: 1, save: "wis", repeatSave: true, noAction: true, effect: { attackDis: true },
      // after: only as an add-on to a spell of these schools (the library's letters) cast that turn; slot: with a spell slot.
      after: { schools: ["E", "I"], slot: true },
      note: "Glamour 3: right after an enchantment or illusion spell cast with a slot, a creature WIS save or Frightened for a minute (Disadvantage on its attacks), repeating the save. Once a day (restoring it with a Bardic die isn't counted).",
    },
    mantleOfInspiration: {
      name: "Mantle of Inspiration", level: 1, feature: true, concentration: false, targets: "allies", allies: 3, bonusAction: true,
      allyEffect: { tempOnCast: "{bardDie + 1}" },
      note: "Glamour 3, a bonus action and a Bardic die: CHA mod allies (taken as 3) gain twice the roll in temporary HP (the move isn't counted).",
    },
    mantleOfMajesty: {
      name: "Mantle of Majesty", level: 1, feature: true, concentration: true, targets: 1, save: "wis", turns: 1, bonusAction: true,
      effect: { loseTurn: true, proneAfter: true, notIncap: true },   // AP8: Command
      note: "Glamour 6: Command (Grovel) as a bonus action with no slot each turn for a minute, concentration. Once a day, taken as three casts (one fight).",
    },
    unbreakableMajesty: {
      name: "Unbreakable Majesty", level: 1, feature: true, concentration: false, targets: "self", bonusAction: true, allyEffect: { attackedDis: true },
      note: "Glamour 14, a bonus action, a minute: a creature's first hit on it each turn misses unless it passes a CHA save (taken as Disadvantage on attacks against it). Once a short rest.",
    },
    unsettlingWords: {
      name: "Unsettling Words", level: 1, feature: true, concentration: false, targets: 1, bonusAction: true, turns: 1, effect: { saveMod: "1d{bardDie}" },
      note: "Eloquence 3, a bonus action and a Bardic die: the creature subtracts the roll from its next save before the start of the bard's next turn (taken as from every save until then).",
    },
    wordsOfTerror: {
      outOfFight: true,   // package AP (AP22): a minute's conversation first: not usable in a fight
      conditions: ["frightened"],   // package AP (AP13): immune creatures aren't affected
      name: "Words of Terror", level: 1, feature: true, concentration: false, targets: 1, save: "wis", endsOnDamage: true, effect: { attackDis: true },
      note: "Whispers 3: a creature WIS save or Frightened (Disadvantage on its attacks), ending when it's attacked or damaged. Once a short rest. (Its minute of talking is taken as done before the fight.)",
    },
    shadowLore: {
      conditions: ["charmed"],   // package AP (AP13): immune creatures aren't affected
      name: "Shadow Lore", level: 1, feature: true, concentration: false, targets: 1, save: "wis", endsOnDamage: true, effect: { loseTurn: true, notIncap: true },   // AP8: Charmed, not Incapacitated
      note: "Whispers 14, an action: a creature WIS save or Charmed for 8 hours (taken as it stops fighting), until the bard or its allies attack it, damage it or force a save on it: taken as when it's damaged (checked against the vault, Adam 26 Nov 2026). Once a day.",
    },
    inspiredEclipse: {
      name: "Inspired Eclipse", level: 1, feature: true, concentration: false, targets: "self", bonusAction: true, allyEffect: { attackedDis: true, untilNextTurn: true },
      note: "Moon 3: giving Bardic Inspiration as a bonus action, it turns Invisible until its next turn (attacks on it with Disadvantage; the teleport isn't counted). The die given isn't counted here.",
    },
    // ---------- Phase B batch 3 (29 Oct 2026): Warlock, Sorcerer, Wizard ----------
    refreshingStep: {
      name: "Steps of the Fey: Refreshing Step", level: 1, feature: true, concentration: false, targets: "ally", bonusAction: true, allyEffect: { tempOnCast: "1d10" },
      note: "Archfey 3: a free Misty Step (bonus action); it or an ally gains 1d10 temporary HP. CHA mod a day, shared with Taunting Step.",
    },
    tauntingStep: {
      name: "Steps of the Fey: Taunting Step", level: 1, feature: true, concentration: false, targets: 1, bonusAction: true, save: "wis", turns: 1, effect: { othersDis: true },
      note: "Archfey 3: a free Misty Step (bonus action); a creature near where it left WIS saves or has Disadvantage on attacks against anyone else until its next turn (taken as one creature).",
    },
    clairvoyantCombatant: {
      name: "Clairvoyant Combatant", level: 1, feature: true, concentration: false, targets: 1, bonusAction: true, save: "wis", effect: { attackDis: 0.25, advAll: 0.25 },
      note: "Great Old One 6, with Awakened Mind (a bonus action): WIS save or the creature has Disadvantage on attacks against the warlock, and the warlock Advantage on its attacks against it, for the bond. Only the warlock's, so taken as a quarter of Disadvantage on all its attacks and of Advantage on all attacks against it. Once a short rest.",
    },
    darknessShadow: {
      name: "Darkness (Eyes of the Dark)", level: 2, concentration: true, targets: "self", allyEffect: { advantage: true, attackedDis: true },
      note: "Shadow Sorcery 3: it sees through its own Darkness, so inside it its attacks have Advantage and attacks on it Disadvantage (allies in it are blinded too: taken as only itself inside).",
    },
    bastionOfLaw: {
      name: "Bastion of Law", level: 1, feature: true, concentration: false, targets: "ally", allyEffect: { tempOnCast: "3d8" },
      note: "Clockwork 6, an action and 1–5 Sorcery Points: a ward of that many d8s on a creature (taken as 3 points, 3d8 temporary HP).",
    },
    clockworkCavalcade: {
      name: "Clockwork Cavalcade", level: 1, feature: true, concentration: false, targets: "party", maxTargets: 6, heal: { dice: "17" },
      note: "Clockwork 18, an action, once a day: 100 HP of healing shared among creatures in a 30 ft cube (taken as 17 each to the party, the most hurt first; repairing and dispelling aren't counted).",
    },
    momentaryStasis: {
      name: "Momentary Stasis", level: 1, feature: true, concentration: false, targets: 1, save: "con", turns: 1, endsOnDamage: true, effect: { loseTurn: true },   // AP9: "or until it takes any damage"
      note: "Chronurgy 6, an action: a Large or smaller creature CON saves or is Incapacitated until the end of the wizard's next turn. INT mod a day.",
    },
    // ---------- Phase B batch 4 (30 Oct 2026): Fighter, Monk, Druid ----------
    groupRecovery: {
      name: "Group Recovery", level: 1, feature: true, concentration: false, targets: "allies", allies: 2, bonusAction: true, allyEffect: { healOnCast: "1d4+{fighter}" },
      note: "Banneret 3, with Second Wind (a bonus action): CHA mod allies (taken as two) regain 1d4 + Fighter level. Once a short rest.",
    },
    groupRecoveryTactics: {
      name: "Group Recovery (Team Tactics)", level: 1, feature: true, concentration: false, targets: "allies", allies: 2, bonusAction: true,
      allyEffect: { healOnCast: "1d4+{fighter}", advantage: true, saveBonus: 4, untilNextTurn: true },
      note: "Banneret 7: those allies also have Advantage on attacks and saves until its next turn (Advantage on saves taken as +4).",
    },
    // Import C2: the Shadar-kai's Blessing of the Raven Queen from level 3 (a bonus action, PB a day; the teleport isn't modelled).
    blessingOfTheRavenQueen: {
      name: "Blessing of the Raven Queen", level: 1, feature: true, concentration: false, targets: "self", bonusAction: true, allyEffect: { resist: "all", untilNextTurn: true },
      note: "Shadar-kai: teleport 30 ft as a bonus action, PB a day; from level 3, Resistance to all damage until the start of its next turn.",
    },
    // Package Q-1 (Adam, 7 Dec 2026; imports/Q_SPECIES_SPELLS_RULINGS.md): species features as simulator choices, paid from the species' own uses.
    kenderTaunt: {
      name: "Taunt (Kender)", level: 1, feature: true, concentration: false, targets: 1, save: "wis", dc: "{8 + pb + Math.max(int, wis, cha)}", bonusAction: true, turns: 1,
      effect: { othersDis: true },
      note: "Kender, a bonus action, PB a day: WIS save or Disadvantage on attacks against anyone but the Kender until the start of its next turn (C7, as Goad).",
    },
    dauntingRoar: {
      conditions: ["frightened"],   // package AP (AP13): immune creatures aren't affected
      name: "Daunting Roar", level: 1, feature: true, concentration: false, targets: "area", maxTargets: 2, save: "wis", dc: "{8 + pb + con}", bonusAction: true, turns: 1,
      effect: { attackDis: true },
      note: "Leonin, a bonus action once a short rest: the creatures next to it WIS save or Frightened until the end of its next turn (C8).",
    },
    feyStepWinter: {
      conditions: ["frightened"],   // package AP (AP13): immune creatures aren't affected
      name: "Fey Step (Winter)", level: 1, feature: true, concentration: false, targets: 1, save: "wis", dc: "{8 + pb + Math.max(int, wis, cha)}", bonusAction: true, turns: 1,
      effect: { attackDis: true },
      note: "Eladrin (Winter), a bonus action, PB a day from 3: a creature within 5 feet WIS save or Frightened until the end of its next turn (C13); the teleport has no effect here.",
    },
    earthBladeWard: {
      name: "Blade Ward (Earth Genasi)", level: 1, feature: true, concentration: true, targets: "self", bonusAction: true,
      allyEffect: { attackedMod: 2.5 },
      note: "Earth Genasi: Blade Ward as a bonus action, PB a day (C20): attackers subtract 1d4 from attack rolls against it.",
    },
    draconicCry: {
      name: "Draconic Cry", level: 1, feature: true, concentration: false, targets: "area", maxTargets: 2, bonusAction: true, noInitialSave: true, focusFirst: true, untilCasterTurn: true,
      effect: { advAll: true },
      note: "Kobold, a bonus action, PB a day: the party has Advantage on attacks against the creatures next to it until its next turn (C5).",
    },
    lupinHowl: {
      name: "Howl (Lupin)", level: 1, feature: true, concentration: false, targets: "area", maxTargets: 3, save: "wis", dc: "{8 + pb + con}", bonusAction: true, turns: 1,
      effect: { attackDis: true, saveDis: true },
      note: "Lupin, a bonus action, PB a day: chosen creatures within 15 feet WIS save or Disadvantage on attacks and saves until the start of its next turn (C6).",
    },
    // Import package B2 (Adam, 30 Nov 2026): Battle Master manoeuvres as simulator choices (a superiority die each). acBonus may be a template
    // on the caster's vars ({sd}: the die's size).
    baitAndSwitch: {
      name: "Bait and Switch", level: 1, feature: true, concentration: false, targets: "ally", noAction: true, allyEffect: { acBonus: "{(sd + 1) / 2}", untilNextTurn: true },
      note: "Battle Master, a superiority die and 5 ft of movement, no action: + the die to the AC of the ally most attacked (or its own) until its next turn; the swap of places isn't modelled.",
    },
    evasiveFootwork: {
      name: "Evasive Footwork", level: 1, feature: true, concentration: false, targets: "self", bonusAction: true, allyEffect: { acBonus: "{(sd + 1) / 2}", untilNextTurn: true },
      note: "Battle Master, a bonus action and a superiority die: + the die to its own AC until its next turn; the Disengage isn't modelled.",
    },
    commandersStrike: {
      name: "Commander's Strike", level: 1, feature: true, concentration: false, targets: "self", noAction: true, attackCost: 1, allyAttack: { die: "{(sd + 1) / 2}" },
      note: "Battle Master, a superiority die: one attack of its Attack action given to the ally whose one attack is worth most, that ally's reaction spent, + the die on a hit.",
    },
    rally: {
      name: "Rally", level: 1, feature: true, concentration: false, targets: "ally", bonusAction: true, allyEffect: { tempOnCast: "1d{sd}+{Math.floor(fighter / 2)}" },
      note: "Battle Master, a bonus action and a superiority die: an ally gains the die + half the Fighter level temporary HP (2024 (checked against the vault, Adam 26 Nov 2026)).",
    },
    bulwarkOfForce: {
      name: "Bulwark of Force", level: 1, feature: true, concentration: false, targets: "allies", allies: 6, bonusAction: true, allyEffect: { acBonus: 2 },
      note: "Psi Warrior 15, a bonus action: INT mod creatures, taken as the party, have half cover (+2 AC) for a minute. Once a day (restoring it with an energy die isn't counted).",
    },
    stoneRune: {
      conditions: ["charmed"],   // package AP (AP13): immune creatures aren't affected
      name: "Stone Rune", level: 1, feature: true, concentration: false, targets: 1, save: "wis", dc: "{8 + pb + con}", repeatSave: true, noAction: true, effect: { loseTurn: true },
      note: "Rune Knight, reaction: a creature ending its turn near it WIS saves or is Charmed and Incapacitated for a minute, repeating the save at the end of each of its turns (checked against the vault, Adam 26 Nov 2026).",
    },
    shadowArts: {
      name: "Shadow Arts (Darkness)", level: 1, feature: true, concentration: true, targets: "self", allyEffect: { advantage: true, attackedDis: true },
      note: "Warrior of Shadow 3, 1 Focus: Darkness it sees through: Advantage on its attacks, Disadvantage on attacks on it (taken as only itself inside).",
    },
    cloakOfShadows: {
      name: "Cloak of Shadows", level: 1, feature: true, concentration: false, targets: "self", allyEffect: { attackedDis: true },
      note: "Warrior of Shadow 17, a Magic action and 3 Focus (checked against the vault, Adam 26 Nov 2026): Invisible for a minute (attacks on it at Disadvantage). Its free Flurry of Blows isn't counted.",
    },
    hourOfReaping: {
      conditions: ["frightened"],   // package AP (AP13): immune creatures aren't affected
      name: "Hour of Reaping", level: 1, feature: true, concentration: false, targets: "area", save: "wis", dc: "{8 + pb + wis}", turns: 1, effect: { attackDis: true },
      note: "Long Death 6, an action and 1 Focus: creatures within 30 ft WIS save or Frightened (Disadvantage on their attacks) until the end of the monk's next turn (checked against the vault, Adam 26 Nov 2026).",
    },
    handOfHealing: {
      name: "Hand of Healing", level: 1, feature: true, concentration: false, targets: "party", maxTargets: 1, bonusAction: true, heal: { dice: "1d{maDie}+{wis}" },
      note: "Warrior of Mercy 3, 1 Focus: heal a creature the Martial Arts die + WIS (taken as a bonus action in place of a Flurry strike).",
    },
    moonShape: {
      name: "Wild Shape (Circle Forms)", level: 1, concentration: false, targets: "self", bonusAction: true, feature: true,
      allyEffect: { transform: { types: ["beast"], wildShape: true, crVar: "moonCr", tempVar: "moonTemp", acFloorVar: "moonAc", castList: MOON_LIST } },
      note: "Moon 3: forms up to CR Druid level ÷ 3 (at least 1), AC at least 13 + WIS, 3 × Druid level temporary HP.",
    },
    moonShapeRadiant: {
      name: "Wild Shape (Circle Forms)", level: 1, concentration: false, targets: "self", bonusAction: true, feature: true,
      allyEffect: { transform: { types: ["beast"], wildShape: true, crVar: "moonCr", tempVar: "moonTemp", acFloorVar: "moonAc", altType: "radiant", castList: MOON_LIST } },
      note: "Moon 6: its form attacks may deal radiant (the better type).",
    },
    moonShapeLunar: {
      name: "Wild Shape (Circle Forms)", level: 1, concentration: false, targets: "self", bonusAction: true, feature: true,
      allyEffect: { transform: { types: ["beast"], wildShape: true, crVar: "moonCr", tempVar: "moonTemp", acFloorVar: "moonAc", altType: "radiant", bonusDmg: "2d10", castList: MOON_LIST } },
      note: "Moon 14, Lunar Form: + 2d10 radiant once a turn on a form attack.",
    },
    naturesSanctuary: {
      name: "Nature's Sanctuary", level: 1, feature: true, concentration: false, targets: "allies", allies: 6, allyEffect: { acBonus: 2 },
      note: "Land 14, a Wild Shape use: half cover (+2 AC) for allies in the area for a minute (the party taken as inside).",
    },
    bearTotem: {
      name: "Spirit Totem: Bear", level: 1, feature: true, concentration: false, targets: "allies", allies: 6, bonusAction: true, allyEffect: { tempOnCast: "{5 + druid}" },
      note: "Shepherd 3, a bonus action: allies gain 5 + Druid level temporary HP (the party taken as inside). Once a short rest.",
    },
    cauterizingFlames: {
      name: "Cauterizing Flames", level: 1, feature: true, concentration: false, targets: "party", maxTargets: 1, noAction: true, heal: { dice: "2d10+{wis}" },
      note: "Wildfire 10, reaction: 2d10 + WIS healing at a flame left by a dead creature (taken as available on any turn). PB a day.",
    },
    inspiredEclipseSplendor: {
      name: "Inspired Eclipse (Eventide's Splendor)", level: 1, feature: true, concentration: false, targets: "allies", allies: 1, alsoSelf: true, bonusAction: true,
      allyEffect: { attackedDis: true, untilNextTurn: true },
      note: "Moon 14: Inspired Eclipse also hides the ally given the die until its next turn.",
    },
    animalShapes: {
      name: "Animal Shapes", level: 8, concentration: false, targets: "allies",
      allyEffect: { transform: { types: ["beast"], cr: 4, maxSize: 3 } },
      note: "Every ally (not the caster) who gains from it becomes the Large or smaller beast of CR 4 or lower that does best here, with temporary HP equal to its HP; no spellcasting. Lasts the day (no concentration); cast in the fight here.",
    },
    eyebite: {
      conditions: null,   // package AO (AO7): none counted: it picks among Asleep, Panicked and Sickened, one the target isn't immune to
      name: "Eyebite", level: 6, concentration: true, targets: 1, save: "wis", endsOnDamage: true, shake: true,   // AP9: Asleep: "or someone uses an action to wake it"
      effect: { loseTurn: true, advAll: true, critMelee: true },
      note: "Asleep: Unconscious until it takes damage. A new target each turn with its action isn't counted.",
    },
    telekinesis: {
      maxSize: 4,   // package AP (AP22): Huge or smaller
      name: "Telekinesis", level: 5, concentration: true, targets: 1, save: "str", repeatSave: true, upkeep: true,   // AP18: the caster's Magic action each turn, a new contest (the repeat save)
      effect: { advAll: true, attackDis: true, restrained: true },   // AP15: the Restrained flag (DEX saves, Frostbite)
      note: "Held (Restrained); its contest each turn taken as a STR save.",
    },
    // ---------- building block 7: healing and temporary hit points ----------
    healingWord: {
      name: "Healing Word", level: 1, concentration: false, targets: "ally", bonusAction: true, heal: { dice: "2d4", mod: true, upDice: "2d4" },
      note: "2d4 + spellcasting modifier at 60 ft, a bonus action (the caster still attacks): the usual way to pick someone up.",
    },
    cureWounds: {
      name: "Cure Wounds", level: 1, concentration: false, targets: "ally", heal: { dice: "2d8", mod: true, upDice: "2d8" },
      note: "2d8 + spellcasting modifier (2024), an action, by touch (taken as always in reach).",
    },
    massCureWounds: {
      name: "Mass Cure Wounds", level: 5, concentration: false, targets: "party", maxTargets: 6, heal: { dice: "5d8", mod: true },
      note: "5d8 + spellcasting modifier to up to 6 creatures (the whole party).",
    },
    armorOfAgathys: {
      name: "Armor of Agathys", level: 1, concentration: false, targets: "self", tempHp: 5, tempDmg: 5,
      note: "5 temporary HP a slot level; while they last, a creature that hits the caster in melee takes 5 cold a slot level. Lasts the fight.",
    },
    fireShield: {
      name: "Fire Shield", level: 4, concentration: false, targets: "self",
      allyEffect: { resistChoice: ["fire", "cold"], retaliate: { dmg: "2d8" } },
      note: "Warm or chill: resistance to the one of fire / cold the creatures deal more of, and 2d8 of the other type to each creature that hits the caster in melee. Lasts the fight.",
    },
    // ---------- building block 9: conditions on the party ----------
    greaterRestoration: {
      name: "Greater Restoration", level: 5, concentration: false, targets: "ally",
      cure: ["charmed", "petrified"],
      note: "An action: ends Charmed or Petrified on the ally most affected (its other cures, curses and exhaustion, aren't counted).",
    },
    // Package 4a (Adam, 20 Nov 2026, ruling 6). effect.abound: a share of its attacks go on its own side (sim/fight/turns_party.js aboundShare,
    // A.enemiesAbound); repeatOnDamage: a save again each time it takes damage; savesIfImmune: no effect on a creature immune to Frightened.
    enemiesAbound: {
      name: "Enemies Abound", level: 3, concentration: true, targets: 1, save: "int", repeatOnDamage: true, savesIfImmune: "frightened",
      effect: { abound: true },
      note: "A failed INT save: it can't tell friend from foe and picks its targets at random among the creatures around it. The share of its attacks that land on its own side is its allies' share of the creatures standing (against the party and its bodies), halved once it's in melee with the party (any role but artillery), renewed each turn; that share of its turn goes on the creature with the most HP left (half its damage taken to land, as Dominate). It saves again each time it takes damage (once a damaging turn); a creature immune to Frightened succeeds automatically. Its forced opportunity attacks aren't counted.",
    },
    // Package 4a (Adam, 20 Nov 2026, rulings 4-5). cureSpells: ends every condition a creature's spell put on the ally worst affected.
    dispelMagic: {
      name: "Dispel Magic", level: 3, concentration: false, targets: "ally", cureSpells: true,
      note: "An action on the ally worst affected by creatures' spells: ends every condition those spells put on it, always (no check for a spell of 4th level or higher). Offered only while such a condition is on someone. Dispelling a creature's own buffs or summons isn't counted.",
    },
    lesserRestoration: {
      name: "Lesser Restoration", level: 2, concentration: false, targets: "ally", bonusAction: true,
      cure: ["blinded", "deafened", "paralyzed", "poisoned"],
      note: "2024: a bonus action. Ends blinded, deafened, paralyzed or poisoned on the ally most affected (the caster still attacks).",
    },
    mirrorImage: {
      name: "Mirror Image", level: 2, concentration: false, targets: "self",
      allyEffect: { duplicates: 3 },
      note: "3 duplicates: each hit, a d6 per duplicate left, any 3+ means a duplicate is hit (and destroyed) instead. Lasts the fight. Blindsight and Truesight aren't counted.",
    },
  };
  // Condition spells generated from the library (dpr/data/spells_generated.js, read cleanly or
  // reviewed): any build may list them in build.spells. The entries above win where both exist.
  const S = window.SIM.SPELLS;
  // Embodiment of the Law (Order 6): enchantment spells as a bonus action, a copy "<id>BA" of each the simulator has.
  for (const id of ["bless", "command", "holdPerson", "heroism", "calmEmotions", "holdMonster", "dominatePerson", "massSuggestion", "suggestion"]) {
    if (S[id]) S[`${id}BA`] = Object.assign({}, S[id], { name: `${S[id].name} (Embodiment of the Law)`, bonusAction: true, alsoAs: undefined });
  }
  for (const [id, g] of Object.entries(window.DPR_SPELLS || {})) {
    if (g.status !== "auto" || !g.sim || S[id]) continue;
    S[id] = Object.assign({ note: `Generated from the library text (${g.source}).` }, g.sim, { save: g.sim.save || undefined });
  }
  // Package AP (AP9): Embodiment of the Law's copies of spells that only the library gives (Hold Monster), made once they're in.
  for (const id of ["bless", "command", "holdPerson", "heroism", "calmEmotions", "holdMonster", "dominatePerson", "massSuggestion", "suggestion"]) {
    if (S[id] && !S[`${id}BA`]) S[`${id}BA`] = Object.assign({}, S[id], { name: `${S[id].name} (Embodiment of the Law)`, bonusAction: true, alsoAs: undefined });
  }
  // Package AO (AO2, 19 Dec 2026): an area control spell written here (Hypnotic Pattern, Slow, Confusion...) takes the 2024 DMG's count for
  // its shape and size from the library (tools/build_spells.py areaTargets), as damage areas do; its own count wins.
  for (const [id, sp] of Object.entries(S)) {
    if (sp.targets !== "area" || sp.areaTargets !== undefined) continue;
    const g = (window.DPR_SPELLS || {})[id] || (window.DPR_SPELLS || {})[id.replace(/BA$/, "")];
    if (g && g.areaTargets) sp.areaTargets = g.areaTargets;
  }
  // Package AO (AO7): the conditions a spell written here makes, from the library, so a creature immune to them isn't affected.
  for (const [id, sp] of Object.entries(S)) {
    if (sp.conditions !== undefined || sp.feature) continue;
    const g = (window.DPR_SPELLS || {})[id] || (window.DPR_SPELLS || {})[id.replace(/BA$/, "")];
    if (g && g.conditions) sp.conditions = g.conditions;
  }
})();
