// Imported character builds: Treantmonk's Temple (Adam, 29 Nov 2026: "I have around 45 new characters to introduce into the
// simulation"). 28 builds from the summaries in dpr/imports/raw_2026-11-29/ (authors in imports/manifest_2026-11-29.json), drafted and
// triaged in imports/drafts/ and imports/triage/, then imported once the gap list (imports/GAP_LIST.md) was built (30 Nov 2026).
// Under Adam's rulings (IMPORT_PLAN.md, GAP_LIST.md): the 2024 rules over a summary's slips (each correction in the sheet's notes), a
// build stops at its last given level, open picks are the guides' top legal pick (sheet.ours), and a build whose main trick needs
// positions is imported as its chassis with sheet.outsideModel. Every sheet carries importedFrom { source, guide, url, videos, read, summary }.
(function () {
  window.DPR_BUILD_SOURCES = Object.assign(window.DPR_BUILD_SOURCES || {}, {
    treantmonk: {
      name: "Treantmonk's Temple", short: "TM", url: null,
      picked: "The Treantmonk's Temple builds among the 46 build summaries Adam supplied on 29 Nov 2026 (DND Builds.zip), each from its video or video series.",
    },
  });
})();

// Import drafts, batch 1 (29 Nov 2026): Treantmonk's Temple builds 1-6, from dpr/imports/raw_2026-11-29/build_<n>_*.md.
// Drafts only: the lead reviews them (dpr/imports/triage/batch_1.md) before any goes into builds/.
// Every 2024-rules correction, alternative not taken and thing not encoded is in the sheet's notes.
(function () {
  const lv = (from, to, cls) => Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, cls]));
  const GROUP = "Treantmonk's Temple builds", READ = "2026-11-29";
  const TM = (n, slug, name, short, guide, videos, summary, extra) => Object.assign({
    id: `tm-${n}-${slug}`, name, short, group: GROUP, show: false, imported: true, useFeats: true,
    importedFrom: { source: "treantmonk", guide, url: videos[0].url, videos, updated: null, read: READ, summary },
  }, extra);
  const V = (title, id) => ({ title, id: id || null, url: id ? `https://www.youtube.com/watch?v=${id}` : null, channelInSummary: id ? null : "Treantmonk's Temple" });
  // Magic Initiate (Wizard): two cantrips and a 1st-level spell free once a day, then with slots.
  const mi = (cantrips, first) => cantrips.map(id => ({ id, source: "feat", feat: "magicInitiate" })).concat({ id: first, arma: true, source: "feat", feat: "magicInitiate" });

  const SHEETS = [
    // ---------------- Build 1: Straight Wizard Flagship (Diviner), levels 1-16 ----------------
    TM(1, "flagship-diviner", "Flagship Diviner Wizard (Treantmonk)", "Flagship Diviner (TM)", "Straight Wizard Flagship Tier 1: D&D 5.5",
      [V("Straight Wizard Flagship Tier 1: D&D 5.5"), V("Flagship Wizard Tier 2: D&D 5.5", "_p9_h0Rxp3s"), V("Wizard Flagship Tier 3: D&D 5.5", "t6CafJoIeIw")],
      "build_1_straight_wizard_flagship_tiers_1_3_d_d_5_5.md", {
      classes: Object.assign(lv(1, 16, "wizard"), lv(3, 16, "wizard:diviner")),
      // Point buy INT 15, DEX 14, CON 14, WIS 12, STR 8, CHA 8 (27); background +2 INT, +1 CON.
      abilities: { str: 8, dex: 14, con: 15, int: 17, wis: 12, cha: 8 },
      species: { name: "Dwarf" }, originFeat: ["alert"],
      asi: { 4: { feat: "warCaster", int: 1 }, 8: { feat: "resilient", con: 1 }, 12: { feat: "keenMind", int: 1 }, 16: { feat: "skillExpert", int: 1 } }, resilientSave: "con",
      weapon: "dagger", armor: "none",
      spells: ["mindSliver", "fireBolt", "minorIllusion", "mageArmor", "shield", "absorbElements", "sleep",
        { id: "grease", minLevel: 2 }, { id: "web", minLevel: 3 }, { id: "mistyStep", minLevel: 3 }, { id: "mindSpike", minLevel: 3 },
        { id: "rimesBindingIce", minLevel: 4 }, { id: "mirrorImage", minLevel: 4 }, { id: "slow", minLevel: 5 },
        { id: "fireball", minLevel: 6 }, { id: "counterspell", minLevel: 6 }, { id: "dimensionDoor", minLevel: 7 },
        { id: "summonAberration", minLevel: 8 }, { id: "wallOfForce", minLevel: 9 }, { id: "synapticStatic", minLevel: 9 },
        { id: "bigbysHand", minLevel: 10 }, { id: "wallOfStone", minLevel: 10 }, { id: "reverseGravity", minLevel: 13 },
        { id: "planeShift", minLevel: 14 }, { id: "maze", minLevel: 15 }, { id: "antimagicField", minLevel: 16 }, { id: "mindBlank", minLevel: 16 }],
      notes: [
        "Ends at 16, as the summary does (Tier 4 was announced, not covered).",
        "Scores: the summary's \"CON 15 (+1 Background to 16 via Resilient)\" read as point-buy CON 14 + 1 (Sage-style +2 INT / +1 CON) = 15 at level 1, 16 with Resilient at 8: the only reading that fits 27 points.",
        "Origin feat Alert in place of Sage's own Magic Initiate (older-books sidebar).",
        "Divination Savant (XPHB): two Divination spells of level 2 or lower at 3, then one only when the Wizard gains a new level of spell slots (5, 7, 9, 11, 13, 15), not one every level as the summary says. Its free picks are Mind Spike at 3 (the second at 3 is unnamed), Sending 5, Divination 7, Rary's Telepathic Bond 9, True Seeing 11; Clairvoyance (6), Locate Creature (8), Contact Other Plane (9) and Scrying (10) are ordinary spellbook picks instead.",
        "The Third Eye is the 2024 version: Darkvision 120 ft, Greater Comprehension or See Invisibility, once per short or long rest. There is no Ethereal Sight, and See Invisibility isn't \"every 30 minutes\".",
        "\"Binding Ice\" is Rime's Binding Ice (Fizban's).",
        "Fire Bolt is the summary's first pick; Ray of Frost is the alternative. Synaptic Static at 9 (Transmute Rock the alternative).",
        "Utility and ritual spells left out (no fight effect): Find Familiar, Detect Magic, Comprehend Languages, Phantom Steed, Sending, Clairvoyance, Divination, Leomund's Tiny Hut, Locate Creature, Arcane Eye, Rary's Telepathic Bond, Contact Other Plane, Scrying, True Seeing, Contingency, Tasha's Bubbling Cauldron, Magic Jar, Programmed Illusion, Simulacrum, Teleport, Demiplane.",
        "Weapon: the Wizard kit's dagger (the summary names none). Mage Armor each morning.",
      ] }),

    // ---------------- Build 2: The Second Greatest Paladin Ever, Paladin 12 / Clockwork Sorcerer 8 ----------------
    TM(2, "second-greatest-paladin", "Second Greatest Paladin (Treantmonk)", "2nd Greatest Paladin (TM)", "The Second Greatest Paladin Ever (D&D 2024)",
      [V("The Second Greatest Paladin Ever (D&D 2024)")], "build_2_the_second_greatest_paladin_ever_d_d_5_5.md", {
      classes: Object.assign(lv(1, 12, "paladin"), lv(3, 12, "paladin:devotion"), lv(13, 20, "sorcerer"), lv(15, 20, "sorcerer:clockwork")),
      // Point buy CHA 15, STR 15, CON 14, WIS 10, DEX 8, INT 8 (27); +2 CHA, +1 STR.
      abilities: { str: 16, dex: 8, con: 14, int: 8, wis: 10, cha: 17 },
      species: { name: "Human" }, originFeat: ["magicInitiate", "alert"], initiateList: "wizard",
      asi: { 4: { feat: "greatWeaponMaster", str: 1 }, 8: { cha: 2 }, 12: { feat: "feyTouched", cha: 1 }, 16: { feat: "warCaster", wis: 1 }, 20: { feat: "resilient", con: 1 } }, resilientSave: "con",
      weapon: "greatsword", armor: "plate", wealthByLevel: true, fightingStyle: "greatWeaponFighting", metamagic: ["quickenedSpell", "twinnedSpell"],
      ours: ["War Caster (+ 1 WIS) at 16 and Resilient (CON) at 20, the ASIs the summary leaves empty (CHA is 20 from 12): RPGBOT's and Dungeon Mister's top picks for a casting gish.",
        "Plate as the same author's builds 3 and 4 wear, bought by wealth: Chain Mail at 1-4, Splint at 5-10, Plate from 11 (\"heavy armor\" in the summary).",
        "Twinned Spell as the second Metamagic option (unnamed in the summary)."],
      spells: mi(["trueStrike", "bladeWard"], "shield").concat(
        { id: "mistyStep", arma: true, source: "feat", feat: "feyTouched", minLevel: 12 },
        "divineFavor", "bless", { id: "searingSmite", minLevel: 2 }, { id: "command", minLevel: 3 },
        { id: "shiningSmite", minLevel: 5 }, { id: "lesserRestoration", minLevel: 5 },
        { id: "spiritShroud", minLevel: 9 }, { id: "auraOfVitality", minLevel: 9 }, { id: "crusadersMantle", minLevel: 9 },
        { id: "absorbElements", minLevel: 13 }, { id: "web", minLevel: 15 }, { id: "hypnoticPattern", minLevel: 17 }),
      notes: [
        "Primary chassis Paladin 12 (Devotion) then Clockwork Sorcerer 8 (13-20), as the class line gives; the Straight Paladin 20 variant is the alternative.",
        "Human primary (Aasimar or Goliath the alternatives). Origin feats Magic Initiate (Wizard) and Alert (Tough the alternative). Magic Initiate: True Strike and Blade Ward (Minor Illusion the alternative), Shield.",
        "Great Weapon Fighting with a Greatsword (Defense the alternative; Maul/Halberd/Pike as second masteries; the engine uses the main weapon's Graze only).",
        "Paladin 1 prepares 2 spells (XPHB table: 2, 3, 4 at levels 1-3), not 4: Divine Favor and Bless at 1, Searing Smite at 2, Command at 3. Aid is a Devotion oath spell (always prepared) so isn't listed. Divine Smite comes with Paladin's Smite.",
        "Paladin 9 prepares 9: Revivify (utility) is left out so the list fits.",
        "Fey-Touched at 12: Misty Step plus Gift of Alacrity (Wildemount), which isn't in the library, so only Misty Step is listed. Silvery Barbs was the other named pick; Inspiring Leader the alternative feat.",
        "Sorcerer levels: spells can only be of a level the Sorcerer levels alone reach (Web at Sorcerer 3 = 15, Hypnotic Pattern at Sorcerer 5 = 17). Shield is already Magic Initiate's. Wall of Force is a Clockwork spell only at Sorcerer 9 and isn't on the Sorcerer list, so Sorcerer 8 never gets it: left out.",
        "Metamagic: only Quickened Spell is named; the second Sorcerer 2 pick (and the two at Sorcerer 10 never come) is open. Sorcerer cantrips aren't named.",
        "ASIs at 16 (Sorcerer 4) and 20 (Sorcerer 8) aren't given by the summary: left empty.",
        "Armour: the summary says only \"heavy armor\": the Paladin kit's Chain Mail all day.",
        "Sacred Weapon (2024) is used as part of the Attack action, as the summary says. Radiant Strikes at 11 is melee only (this build is melee, so it applies).",
      ] }),

    // ---------------- Build 3: Secundus the Silver Paladin, Paladin 6 / Draconic Sorcerer 14 ----------------
    TM(3, "secundus-silver-paladin", "Secundus the Silver Paladin (Treantmonk)", "Secundus (TM)", "Practical Build: Secundus the Silver Paladin",
      [V("Practical Build: Secundus the Silver Paladin")], "build_3_practical_build_secundus_the_silver_paladin_d_d_5_5.md", {
      classes: Object.assign(lv(1, 6, "paladin"), lv(3, 6, "paladin:devotion"), lv(7, 20, "sorcerer"), lv(9, 20, "sorcerer:draconic")),
      abilities: { str: 16, dex: 8, con: 14, int: 8, wis: 10, cha: 17 },
      species: { name: "Dragonborn", ancestry: "cold" }, originFeat: ["magicInitiate"], initiateList: "wizard", dragonElement: "cold",
      asi: { 4: { feat: "warCaster", cha: 1 }, 10: { cha: 2 }, 14: { feat: "inspiringLeader", wis: 1 }, 18: { feat: "resilient", con: 1 } }, resilientSave: "con",
      ours: ["Inspiring Leader at 14 and Resilient (CON) at 18: the summary only lists them as examples (\"like Inspiring Leader, Resilient (Con), or Alert\"), taken in its order.", "Oath of Devotion, the level 3 entry's oath (the class line also names Ancients and Glory)."],
      weapon: "longsword", armor: "plate", shield: true, fightingStyle: "defense", metamagic: ["quickenedSpell", "transmutedSpell"],
      spells: mi(["trueStrike", "rayOfFrost"], "shield").concat(
        "bless", "divineFavor", { id: "command", minLevel: 2 }, { id: "shiningSmite", minLevel: 5 }, { id: "lesserRestoration", minLevel: 5 },
        { id: "absorbElements", minLevel: 7 }, { id: "silveryBarbs", minLevel: 7 }, { id: "iceKnife", minLevel: 8 },
        { id: "hypnoticPattern", minLevel: 11 }, { id: "counterspell", minLevel: 11 }, { id: "fireball", minLevel: 11 }, { id: "sleetStorm", minLevel: 11 },
        { id: "wallOfFire", minLevel: 13 }, { id: "dimensionDoor", minLevel: 13 }, { id: "polymorph", minLevel: 13 }, { id: "iceStorm", minLevel: 13 },
        { id: "coneOfCold", minLevel: 15 }, { id: "synapticStatic", minLevel: 15 }, { id: "wallOfStone", minLevel: 15 },
        { id: "scatter", minLevel: 17 }, { id: "massSuggestion", minLevel: 17 }),
      notes: [
        "Paladin 6 / Sorcerer 14, the summary's level-by-level split (its class line says Paladin 6-8 / Sorcerer 12-14).",
        "Oath: the level 3 entry names Devotion first (\"Oath of Devotion for Sacred Weapon accuracy, or Oath of the Ancients\"); the class line names Ancients first, then Glory or Devotion. Devotion taken; Ancients and Glory are the alternatives.",
        "Silver Dragonborn (cold); Human or Goliath the alternatives. Origin feat Magic Initiate (Wizard): True Strike, Ray of Frost (Minor Illusion the alternative), Shield; Tough or Alert the alternatives.",
        "Defense with Longsword (Sap) and shield (Dueling the alternative; Warhammer, Lance or Quarterstaff as other masteries). Plate all day for the summary's 21 AC (the kit's Chain Mail until it's bought isn't modelled).",
        "Paladin 1 prepares 2 spells, not 3: Bless and Divine Favor at 1, Command at 2. Aid is a Devotion oath spell, not listed.",
        "Sorcerer 1 prepares 2 spells, not 3: Absorb Elements and Silvery Barbs at 7 (Chromatic Orb the alternative, a Draconic spell from 9 anyway), Ice Knife at 8.",
        "Draconic Spells (XPHB) are Alter Self, Chromatic Orb, Command, Dragon's Breath (3), Fear, Fly (5), Arcane Eye, Charm Monster (7), Legend Lore, Summon Dragon (9). Ice Storm isn't one: kept as an ordinary Sorcerer pick at Sorcerer 7 (13). Fear, named at 11, comes free.",
        "Levels 13-20: the summary lists the feats only as \"like Inspiring Leader, Resilient (Constitution), or Alert\"; taken in that order at 14 (Inspiring Leader, +1 WIS as CHA is 20) and 18 (Resilient CON). Alert is the alternative.",
        "Transmuted Spell is picked (fire spells to cold for Elemental Affinity), but the engine doesn't model it.",
        "Dragon Wings at Sorcerer 14 (level 20).",
      ] }),

    // ---------------- Build 4: The Chromatic Paladin, Paladin 6 / Draconic Sorcerer 14 ----------------
    TM(4, "chromatic-paladin", "Chromatic Paladin (Treantmonk)", "Chromatic Paladin (TM)", "The Chromatic Paladin (Sorcerer Multi)",
      [V("The Chromatic Paladin (Sorcerer Multi)")], "build_4_the_chromatic_paladin_d_d_5_5.md", {
      classes: Object.assign(lv(1, 6, "paladin"), lv(3, 6, "paladin:devotion"), lv(7, 20, "sorcerer"), lv(9, 20, "sorcerer:draconic")),
      // Point buy CHA 15, STR 15, CON 14, WIS 10, DEX 8, INT 8 (27); +2 CHA, +1 STR.
      abilities: { str: 16, dex: 8, con: 14, int: 8, wis: 10, cha: 17 },
      species: { name: "Elf" }, originFeat: ["magicInitiate"], initiateList: "wizard",
      asi: { 4: { feat: "warCaster", cha: 1 }, 10: { feat: "elvenAccuracy", cha: 1 }, 14: { feat: "spellSniper", cha: 1 }, 18: { feat: "resilient", con: 1 } }, resilientSave: "con",
      weapon: "longsword", armor: "plate", shield: true, fightingStyle: "defense", metamagic: ["empoweredSpell", "seekingSpell"],
      ours: ["Resilient (CON) at 18, the ASI the summary leaves empty (CHA is 20 from 14).", "Fire as the Draconic element (the engine default; Chromatic Orb picks its own type each cast) and Wood Elf as the lineage: neither is named."],
      spells: mi(["trueStrike", "minorIllusion"], "shield").concat(
        "bless", "divineFavor", { id: "command", minLevel: 2 }, { id: "lesserRestoration", minLevel: 5 },
        { id: "chromaticOrb", minLevel: 7 }, { id: "absorbElements", minLevel: 7 }, { id: "silveryBarbs", minLevel: 8 },
        { id: "hypnoticPattern", minLevel: 11 }, { id: "counterspell", minLevel: 11 },
        { id: "wallOfStone", minLevel: 15 }, { id: "synapticStatic", minLevel: 15 }, { id: "massSuggestion", minLevel: 17 }),
      notes: [
        "Draconic Sorcery primary (Wild Magic, Aberrant or Clockwork the alternatives).",
        "Elf (lineage not given: the engine's default Wood Elf); Human the alternative. \"Half-Elf\" isn't a 2024 species; Elven Accuracy (Xanathar's) needs an Elf, which a 2024 Elf meets.",
        "Sacred Weapon (XPHB) adds CHA only to attack rolls with the imbued Melee weapon, not to Chromatic Orb or any spell attack, so it doesn't feed the Orb engine the summary describes; it still helps the Longsword turns.",
        "Magic Initiate (Wizard): True Strike, Minor Illusion, Shield; Alert or Tough the alternatives. Defense, Longsword (Sap) and shield, Plate all day (Warhammer/Push the other mastery).",
        "Paladin 1 prepares 2 spells, not 3: Bless and Divine Favor at 1, Command at 2. Protection from Evil and Good, Shield of Faith and Aid are Devotion oath spells (always prepared), not listed.",
        "Sorcerer 1 prepares 2 spells, not 3: Chromatic Orb and Absorb Elements at 7, Silvery Barbs at 8 (Fog Cloud the alternative). Fear (named at 11) and Dragon's Breath and Command come free as Draconic Spells.",
        "Elven Accuracy at 10 (Spell Sniper the alternative there); Spell Sniper at 14 (an ASI the alternative). The ASI at 18 (Sorcerer 12) isn't given: left empty.",
        "Elemental Affinity's element isn't fixed (\"e.g. Fire/Lightning/Cold\"): dragonElement left to the engine's default, fire.",
        "Chromatic Orb (XPHB): a leap on any repeated d8, up to the slot's level in leaps, each creature once. The summary's \"~83%\" for doubles on 5d8 is about 79%. Empowered Spell is one reroll per casting (CHA mod dice), so it can't \"force the chain\" on every leap; Seeking Spell rerolls one missed spell attack.",
      ] }),

    // ---------------- Build 5: "Ranger" That's a Paladin, Paladin 12 / Fighter 1, levels 1-13 ----------------
    TM(5, "ranger-paladin", "\"Ranger\" That's a Paladin (Treantmonk)", "Archer Paladin (TM)", "\"Ranger\" That's a Paladin (Practical Builds)",
      [V("\"Ranger\" That's a Paladin (Practical Builds)")], "build_5_ranger_that_s_a_paladin_d_d_5_5.md", {
      classes: Object.assign(lv(1, 6, "paladin"), lv(3, 6, "paladin:devotion"), { 7: "fighter" }, lv(8, 13, "paladin:devotion")),
      // Corrected point buy: DEX 15, CHA 15, STR 13, CON 12, WIS 8, INT 8 (27); +2 DEX, +1 CHA.
      abilities: { str: 13, dex: 17, con: 12, int: 8, wis: 8, cha: 16 },
      species: { name: "Human" }, originFeat: ["alert", "magicInitiate"], initiateList: "wizard",
      asi: { 4: { feat: "greatWeaponMaster", str: 1 }, 9: { dex: 2 }, 13: { feat: "sharpshooter", dex: 1 } },
      weapon: "longbow", armor: "breastplate", fightingStyle: ["defense", "archery"],
      spells: mi(["trueStrike", "minorIllusion"], "shield").concat(
        "divineFavor", "bless", { id: "command", minLevel: 2 }, { id: "auraOfVitality", minLevel: 10 }, { id: "crusadersMantle", minLevel: 10 }),
      notes: [
        "Ends at 13 (Paladin 12 / Fighter 1), the summary's last level. Fighter 1 at level 7 for Archery, as its level list does (the class line also offers Straight Paladin or a Warlock 1 dip; the level 12 note mentions Bard, Sorcerer or Battle Master pivots after Paladin 8-10).",
        "Scores corrected: STR 13, DEX 15, CON 14, CHA 15, WIS 10 cost 32 points, not 27. STR 13 is needed (Paladin multiclass and Great Weapon Master), so CON drops to 12 and WIS to 8.",
        "Sacred Weapon (XPHB) imbues a Melee weapon only: it doesn't work with a Longbow, so the build's main accuracy source is gone. Devotion kept for the author's intent (Aura of Devotion, oath spells); the engine still applies it to the bow (see the triage note).",
        "Great Weapon Master works with the Longbow (Heavy) in 2024: + PB damage; Hew is melee only.",
        "Ensnaring Strike isn't on the 2024 Paladin list (it's an Oath of the Ancients spell); Command taken (Heroism the other named alternative). Paladin 1 prepares 2: Divine Favor and Bless; Command at 2.",
        "Fighting Style: Defense at Paladin 2, Archery from Fighter 1 at 7. A 2024 Paladin can take Archery as its own Fighting Style at 2, which makes the dip optional.",
        "Human with Alert and Magic Initiate (Wizard): True Strike, Minor Illusion, Shield. Wood Elf the alternative. Guide or Wayfarer background (any Origin feat, older-books sidebar).",
        "Breastplate (Half Plate the alternative) all day; Longbow (Slow, not modelled) main weapon, Shortbow (Vex) the other mastery.",
        "Level 9: + 2 DEX (to 19); + 2 CHA the alternative. Level 13: the summary says \"Mage Slayer or Sharpshooter\" but describes only Sharpshooter's benefits: Sharpshooter taken, Mage Slayer the alternative.",
        "Radiant Strikes (Paladin 11, level 12) is melee only: no effect on this build.",
        "Revivify (utility) and Find Steed (Faithful Steed, given at Paladin 5) aren't listed.",
      ] }),

    // ---------------- Build 6: Stealth Archer, Assassin Rogue 5 / Battle Master Fighter 5, levels 1-10 ----------------
    TM(6, "stealth-archer", "Stealth Archer (Treantmonk)", "Stealth Archer (TM)", "Stealth Archer (Practical Builds)",
      [V("Stealth Archer (Practical Builds)")], "build_6_stealth_archer_d_d_5_5.md", {
      classes: Object.assign(lv(1, 5, "rogue"), lv(3, 5, "rogue:assassin"), lv(6, 10, "fighter"), lv(8, 10, "fighter:battleMaster")),
      // Point buy DEX 15, WIS 15, CON 14, INT 10, STR 8, CHA 8 (27); +2 DEX, +1 WIS.
      abilities: { str: 8, dex: 17, con: 14, int: 10, wis: 16, cha: 8 },
      species: { name: "Elf", lineage: "wood" }, originFeat: ["alert"],
      asi: { 4: { feat: "skulker", dex: 1 }, 9: { feat: "elvenAccuracy", dex: 1 } },
      outsideModel: "Hiding between shots for Advantage (Skulker, the Invisible condition) needs positions and cover.",
      ours: ["The sheet stops at 10, the summary's last fixed level (levels 11-20 are only options: Rogue 6-15 or Gloom Stalker): import ruling 2."],
      weapon: "shortbow", armor: "leather", fightingStyle: "archery", maneuvers: ["ambush", "precisionAttack", "tripAttack"],
      notes: [
        "Ends at 10 (Rogue 5 / Fighter 5): levels 11-20 are only options (back to Rogue 6-15, or Gloom Stalker Ranger 3-4) with no level-by-level picks.",
        "Assassin and Battle Master primary (Thief; Eldritch Knight or Gloom Stalker the alternatives). Wood Elf primary (Halfling the alternative). Alert; Wayfarer or Criminal background.",
        "WIS: the summary's \"14 (+1 to 15 or 16)\": 16 taken, since 14 + 1 leaves 2 of the 27 points unspent.",
        "Shortbow (Vex) all day; a Rogue isn't proficient with the Longbow until Fighter 1 (6), and the Longbow (Slow) / Heavy Crossbow (Push) masteries are the alternatives then. Leather (the Rogue kit): the summary names no armour.",
        "Hide (XPHB): the Invisible condition ends as soon as you make an attack roll. Skulker's Sniper only keeps a missed attack from revealing your location, so the second arrow doesn't come from invisibility. Supreme Sneak is a Thief feature (Rogue 9), not the Assassin's.",
        "Manoeuvres: Ambush, Precision Attack, Trip Attack (Menacing Attack the alternative). Elven Accuracy at 9 (Sharpshooter the alternative). Cunning Strike Trip or Poison from Rogue 5.",
        "Action Surge's Readied attack for a second, off-turn Sneak Attack isn't modelled.",
      ] }),
  ];

  const IMPORTED_SHEETS = [].concat(SHEETS);
  window.DPR_SHEETS.push(...IMPORTED_SHEETS);
  window.DPR_BUILDS.push(...IMPORTED_SHEETS.map(s => window.DPR_CLASSES.expand(s)));
})();

// Import drafts, batch 2 (29-30 Nov 2026): Treantmonk's Temple builds 7-12, from dpr/imports/raw_2026-11-29/build_<n>_*.md.
// Drafts only: the lead reviews them (dpr/imports/triage/batch_2.md) before any goes into builds/.
// Every 2024-rules correction, alternative not taken and thing not encoded is in the sheet's notes.
(function () {
  const lv = (from, to, cls) => Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, cls]));
  const GROUP = "Treantmonk's Temple builds", READ = "2026-11-29";
  const TM = (n, slug, name, short, guide, videos, summary, extra) => Object.assign({
    id: `tm-${n}-${slug}`, name, short, group: GROUP, show: false, imported: true, useFeats: true,
    importedFrom: { source: "treantmonk", guide, url: videos[0].url, videos, updated: null, read: READ, summary },
  }, extra);
  // The manifest's video rows (dpr/imports/manifest_2026-11-29.json), as given.
  const V = (title, id, channelInSummary) => ({ title, id: id || null, url: id ? `https://www.youtube.com/watch?v=${id}` : null, channelInSummary });
  // Magic Initiate (Wizard): two cantrips and a 1st-level spell free once a day, then with slots.
  const mi = (cantrips, first) => cantrips.map(id => ({ id, source: "feat", feat: "magicInitiate" })).concat({ id: first, arma: true, source: "feat", feat: "magicInitiate" });

  const SHEETS = [
    // ---------------- Build 7: The Launcher (World Tree Barbarian), levels 1-12 ----------------
    TM(7, "launcher", "The Launcher (Treantmonk)", "Launcher (TM)", "The Launcher (Send Your Enemy Flying!)",
      [V("The Launcher (Send Your Enemy Flying!)", null, "Treantmonk's Temple")],
      "build_7_the_launcher_d_d_5_5.md", {
      classes: Object.assign(lv(1, 12, "barbarian"), lv(3, 12, "barbarian:worldTree")),
      // Point buy STR 15, CON 15, DEX 14, WIS 10, INT 8, CHA 8 (27); background +2 STR, +1 CON.
      abilities: { str: 17, dex: 14, con: 16, int: 8, wis: 10, cha: 8 },
      species: { name: "Goliath", giant: "hill" }, originFeat: ["alert"],
      asi: { 4: { feat: "charger", str: 1 }, 8: { feat: "greatWeaponMaster", str: 1 }, 12: { str: 1, con: 1 } },
      outsideModel: "Launching creatures away (Charger's push, Hill's Tumble, the Pike's reach) needs positions.",
      weapon: "pike", armor: "halfPlate",
      notes: [
        "Ends at 12, the last level the summary commits to (\"Barbarian 10+\"; levels 11 and 13+ aren't given).",
        "Straight Barbarian, the summary's main line. Not taken: the Paladin 1-2 dip (Thunderous Smite, Great Weapon Fighting) and the Fighter / Warlock dips. The dip needs CHA 13 and STR 13 (2024 multiclassing), which these scores (CHA 8) don't have. The summary says CHA 13 if you dip, so the point buy would change. Great Weapon Fighting comes at Paladin 2, not 1.",
        "Level 12: \"Ability Score Improvement\" (the first option). STR is 19, so +1 STR (20, the cap) and +1 CON. Not taken: Polearm Master or Mage Slayer (+1 STR).",
        "Level 8: Great Weapon Master. Not taken: Polearm Master (Pole Strike with the Pike's butt; Reactive Strike).",
        "Origin feat Alert. Not taken: Tough.",
        "Half Plate (15 + DEX 2 = 17), as the summary has. Unarmored Defense would be 15.",
        "2024 corrections: Thunderous Smite pushes 10 ft and knocks Prone only on a failed STR save, not \"push, and Prone on a failure\". Life-Giving Force gives temporary HP to one creature within 10 ft each turn, not to all allies. Branches of the Tree allows a STR save (DC 8 + STR + PB), and the speed 0 lasts until the end of the current turn. Push mastery, Charger's push and Hill's Tumble need a Large or smaller target, so Large Form doesn't let them work on Huge creatures (only Forceful Blow has no size limit). Battering Roots' extra 10 ft reach is on your turn only, so Polearm Master's Reactive Strike uses the Pike's normal 10 ft.",
        "Not modelled: every push (Push mastery, Charger, Forceful Blow, Thunderous Smite), reach, falling damage and launching into allies' hazards. The simulator has no positions, so the build reads as a plain World Tree Great Weapon Master with a Pike. Modelled: Charger's 1d8 (round 1 only), Brutal Strike's 1d10, Battering Roots' Topple, Hill's Tumble's Prone.",
      ] }),

    // ---------------- Build 8: Practical Trickery Cleric, levels 1-17 ----------------
    TM(8, "trickery-cleric", "Practical Trickery Cleric (Treantmonk)", "Trickery Cleric (TM)", "Practical Build Series: Trickery Cleric",
      [V("Practical Build Series: Trickery Cleric", null, "Treantmonk's Temple")],
      "build_8_practical_build_series_trickery_cleric_d_d_5_5.md", {
      classes: Object.assign(lv(1, 17, "cleric"), lv(3, 17, "cleric:trickery")),
      // Point buy WIS 15, CON 15, DEX 14, INT 10, STR 8, CHA 8 (27); background +2 WIS, +1 CON.
      abilities: { str: 8, dex: 14, con: 16, int: 10, wis: 17, cha: 8 },
      species: { name: "Human" }, originFeat: ["magicInitiate", "alert"], initiateList: "wizard",
      asi: { 4: { feat: "warCaster", wis: 1 }, 8: { wis: 2 }, 12: { feat: "resilient", con: 1 }, 16: { feat: "inspiringLeader", cha: 1 } }, resilientSave: "con",
      weapon: "rapier", armor: "breastplate", shield: true, divineOrder: "protector", blessedStrikes: "potentSpellcasting",
      ours: ["Inspiring Leader (+ 1 CHA; WIS is 20 from 8) at 16, the ASI the summary leaves empty: Dungeon Mister's 5/5 for a Cleric."],
      spells: ["tollTheDead", ...mi(["trueStrike"], "shield"), "bless", "command", "healingWord", "guidingBolt",
        { id: "inflictWounds", minLevel: 3 }, { id: "cureWounds", minLevel: 3 },
        { id: "spiritGuardians", minLevel: 5 }, { id: "massHealingWord", minLevel: 5 }, { id: "banishment", minLevel: 7 },
        { id: "greaterRestoration", minLevel: 9 }, { id: "massCureWounds", minLevel: 9 }],
      notes: [
        "Ends at 17 (Improved Duplicity), the last level the summary names. Its level 16 feat isn't given, so the sheet has none at 16 (the build check will warn). It's an open question in the triage.",
        "Level 8: +2 WIS (20), then Resilient (CON) at 12, the route the summary itself calls standard. Its level 8 line names Resilient first and its level 12 line names Resilient again, and the feat can't be taken twice. Not taken: Fey Touched / Telekinetic / Skill Expert (+1 WIS) at 8. At 12: Mage Slayer (it gives +1 STR or DEX, not WIS) or Alert (an Origin feat, and this Human already has it).",
        "Human with Magic Initiate (Wizard) and Alert. Not taken: Wood Elf. Magic Initiate gives True Strike and Shield. Its second cantrip, Minor Illusion (or Message), is utility and left out. The optional Wizard 1 / Druid 1 dip isn't taken.",
        "Divine Order Protector, Breastplate and a shield (14 + 2 + 2 = 18), a Rapier for True Strike. Not taken: Half Plate, Thaumaturge, Light Crossbow.",
        "Level 1 names five spells, but Cleric 1 prepares four. Detect Magic (utility) is left out. Inflict Wounds and Cure Wounds come at 3, from the Invoke Duplicity line. The only cantrip named is Toll the Dead. Trickery domain spells come with the subclass. Left out as utility: Detect Magic, Revivify, Planar Binding, Hallow, Raise Dead.",
        "2024 corrections: Blessing of the Trickster is a Magic action on yourself OR one willing creature, not both. Potent Spellcasting (7) and Improved Blessed Strikes (14) add to Cleric cantrips only, so the Wizard True Strike from Magic Initiate gets neither. Swapping places with the duplicate is Trickster's Transposition (6), not part of Invoke Duplicity at 3. Spirit Guardians is an Emanation from the caster, so it goes wherever the cleric teleports. It can't be dropped among enemies and left there.",
      ] }),

    // ---------------- Build 9: Glamour Bard, levels 1-20 ----------------
    TM(9, "glamour-bard", "Glamour Bard (Treantmonk)", "Glamour Bard (TM)", "Glamour Bard Build (D&D 5.5)",
      [V("Glamour Bard Build (D&D 5.5)", null, "Treantmonk's Temple")],
      "build_9_glamour_bard_build_d_d_5_5.md", {
      classes: Object.assign(lv(1, 20, "bard"), lv(3, 20, "bard:glamour")),
      // Point buy CHA 15, CON 15, DEX 14, WIS 10, INT 8, STR 8 (27); background +2 CHA, +1 CON.
      abilities: { str: 8, dex: 14, con: 16, int: 8, wis: 10, cha: 17 },
      species: { name: "Human" }, originFeat: ["magicInitiate", "alert"], initiateList: "wizard",
      asi: { 4: { feat: "warCaster", cha: 1 }, 8: { cha: 2 }, 12: { feat: "resilient", con: 1 }, 16: { feat: "mageSlayer", dex: 1 }, 19: { feat: "boonOfFate", con: 1 } }, resilientSave: "con",
      weapon: "dagger", armor: "studdedLeather",
      spells: ["viciousMockery", "trueStrike", ...mi(["mindSliver"], "shield"), "command", "dissonantWhispers", "healingWord", "sleep",
        { id: "silveryBarbs", minLevel: 2 }, { id: "aid", minLevel: 3 }, { id: "phantasmalForce", minLevel: 3 }, { id: "suggestion", minLevel: 3 },
        { id: "hypnoticPattern", minLevel: 5 }, { id: "fear", minLevel: 5 }, { id: "polymorph", minLevel: 7 }, { id: "raulothimsPsychicLance", minLevel: 7 },
        { id: "synapticStatic", minLevel: 9 }, { id: "holdMonster", minLevel: 9 }, { id: "greaterRestoration", minLevel: 9 },
        { id: "wallOfForce", minLevel: 10 }, { id: "counterspell", minLevel: 10 }, { id: "spiritGuardians", minLevel: 10 }, { id: "conjureWoodlandBeings", minLevel: 10 },
        { id: "massSuggestion", minLevel: 11 }, { id: "forcecage", minLevel: 13 }, { id: "maze", minLevel: 15 },
        { id: "truePolymorph", minLevel: 17 }, { id: "foresight", minLevel: 17 }, { id: "powerWordHeal", minLevel: 20 }, { id: "powerWordKill", minLevel: 20 }],
      notes: [
        "Scores: the summary's CHA 15, DEX 14, CON 15, WIS 12 base costs 29 points. WIS is lowered to 10, the score the build leans on least, so it fits 27. CHA, DEX and CON stay as given.",
        "Human with Magic Initiate (Wizard: Mind Sliver, Shield; Minor Illusion is utility and left out) and Alert. Not taken: High Elf / Wood Elf.",
        "Level 1 names five spells, but Bard 1 prepares four. Silvery Barbs comes at 2. Not taken: Detect Magic. The summary's picks also run one or two past the Bard prepared count at 3-5. They're kept as given (the build check doesn't count prepared spells).",
        "Level 16 Mage Slayer (+1 DEX). Not taken: Alert (already taken) / Lucky. Level 19 Boon of Fate (+1 CON, which Boon of Fate allows). Not taken: Boon of Spell Recall, which can't raise CON (INT, WIS or CHA only).",
        "Left out as utility: Dimension Door, Contingency (or Heroes' Feast), Simulacrum, Teleport, Plane Shift, Mind Blank, Antipathy/Sympathy, Wish. Power Word Heal and Power Word Kill come from Words of Creation at 20, listed here. Its second target isn't modelled.",
        "Studded Leather (12 + 2 = 14, the summary's \"14 AC base\"). A Dagger for True Strike: the 2024 Bard has Simple weapons only.",
        "2024 corrections: Beguiling Magic works once per long rest (restored by spending a Bardic Inspiration die), not on every enchantment or illusion cast, and the target repeats its save each turn. Mantle of Majesty needs Concentration, so the plan's Mantle of Majesty plus Hypnotic Pattern / Wall of Force in the same rounds doesn't work. Unbreakable Majesty triggers when a creature hits you (the attack then misses on a failed CHA save). It doesn't stop the creature attacking for the rest of its turn.",
      ] }),

    // ---------------- Build 10: The Mercy Killer (Mercy Monk), levels 1-20 ----------------
    TM(10, "mercy-killer", "The Mercy Killer (Treantmonk)", "Mercy Killer (TM)", "The Mercy Killer (D&D 2024 Build Series)",
      [V("The Mercy Killer (D&D 2024 Build Series)", null, "Treantmonk's Temple")],
      "build_10_the_mercy_killer_d_d_5_5.md", {
      classes: Object.assign(lv(1, 20, "monk"), lv(3, 20, "monk:mercy")),
      // Point buy DEX 15, WIS 15, CON 14, CHA 10, STR 8, INT 8 (27); background +2 DEX, +1 WIS.
      abilities: { str: 8, dex: 17, con: 14, int: 8, wis: 16, cha: 10 },
      species: { name: "Goliath", giant: "cloud" }, originFeat: ["tavernBrawler"],
      asi: { 4: { feat: "grappler", dex: 1 }, 8: { dex: 2 }, 12: { wis: 2 }, 16: { wis: 2 }, 19: { feat: "boonOfIrresistibleOffense", dex: 1 } },
      weapon: "unarmed", armor: "none",
      notes: [
        "Goliath (Cloud Giant) with Tavern Brawler. Not taken: Hill Giant ancestry, and Human (Alert plus Tough or Tavern Brawler). Unarmed Strikes. Not taken: Dagger / Quarterstaff.",
        "Level 19 Boon of Irresistible Offense. Not taken: Boon of Combat Prowess.",
        "2024 corrections: Deflect Attacks works only on Bludgeoning, Piercing or Slashing damage until Deflect Energy (13). Its redirect deals two Martial Arts dice + DEX (DEX save), not the damage it stopped. Carrying an ally with Step of the Wind comes at 10 (Heightened Focus), not 2. Level 7 is Evasion only: there is no \"Mind of Matter\" in 2024. Ending Charmed / Frightened / Poisoned is Self-Restoration (10), which isn't immunity to disease and poison. Unarmored Movement reaches +15 ft at 6 and doesn't rise at 9. Flurry of Healing and Harm's free uses are WIS modifier per long rest, not unlimited. Hand of Ultimate Mercy restores 4d10 + WIS, not 4d12 + 5. Grappler's Punch and Grab is once per turn, on the Attack action. Fast Wrestler lets you drag at full speed only creatures your size or smaller. Disciplined Survivor's proficiency covers ability saves, not Death Saving Throws.",
        "Not modelled: Cloud's Jaunt, Large Form, dragging grappled creatures into hazards, Tavern Brawler's push, Patient Defense / Step of the Wind, Deflect Attacks' redirect, Uncanny Metabolism, Perfect Focus, Superior Defense, Hand of Ultimate Mercy.",
      ] }),

    // ---------------- Build 11: The Elemental Overlord (Land Druid), levels 1-20 ----------------
    TM(11, "elemental-overlord", "The Elemental Overlord (Treantmonk)", "Elemental Overlord (TM)", "2024 PHB Build: The Elemental Overlord D&D 5.24",
      [V("2024 PHB Build: The Elemental Overlord D&D 5.24", "IFLZ4TBe2U8", null)],
      "build_11_the_elemental_overlord_druid_d_d_5_5.md", {
      classes: Object.assign(lv(1, 20, "druid"), lv(3, 20, "druid:land")),
      // Point buy WIS 15, CON 15, DEX 14, INT 10, STR 8, CHA 8 (27); background +2 WIS, +1 CON.
      abilities: { str: 8, dex: 14, con: 16, int: 10, wis: 17, cha: 8 },
      species: { name: "Goliath", giant: "cloud" }, originFeat: ["magicInitiate"], initiateList: "wizard",
      asi: { 4: { feat: "warCaster", wis: 1 }, 8: { wis: 2 }, 12: { feat: "resilient", con: 1 }, 16: { feat: "mageSlayer", dex: 1 }, 19: { feat: "boonOfDimensionalTravel", con: 1 } }, resilientSave: "con",
      weapon: "rapier", armor: "halfPlate", shield: true, primalOrder: "warden", landType: "temperate", elementalFury: "potentSpellcasting",
      ours: ["Temperate land (Misty Step), the land the summary's spells point to; it names none."],
      spells: ["starryWisp", "thornWhip", ...mi(["trueStrike"], "shield"), "entangle", "healingWord", "faerieFire", "iceKnife",
        { id: "goodberry", minLevel: 2 }, { id: "thunderwave", minLevel: 3 }, { id: "spikeGrowth", minLevel: 4 },
        { id: "conjureAnimals", minLevel: 5 }, { id: "sleetStorm", minLevel: 5 }, { id: "dispelMagic", minLevel: 5 },
        { id: "conjureWoodlandBeings", minLevel: 7 }, { id: "conjureMinorElementals", minLevel: 7 }, { id: "wallOfFire", minLevel: 7 }, { id: "polymorph", minLevel: 7 },
        { id: "wallOfStone", minLevel: 9 }, { id: "transmuteRock", minLevel: 9 }, { id: "conjureElemental", minLevel: 9 }, { id: "massCureWounds", minLevel: 9 },
        { id: "heal", minLevel: 11 }, { id: "sunbeam", minLevel: 11 }, { id: "heroesFeast", minLevel: 11 },
        { id: "reverseGravity", minLevel: 13 }, { id: "fireStorm", minLevel: 13 }, { id: "sunburst", minLevel: 15 }, { id: "animalShapes", minLevel: 15 },
        { id: "shapechange", minLevel: 17 }, { id: "foresight", minLevel: 17 }],
      notes: [
        "Goliath (Cloud Giant) with Magic Initiate (Wizard: True Strike, Shield; Minor Illusion / Message is utility and left out). Not taken: Human (Alert + Magic Initiate), and the Wizard 1 / Sorcerer 1 dip for Shield.",
        "Land: Temperate (Misty Step, used in the plan). The summary swaps land each long rest. The sheet holds one. Not taken: Arid, Polar, Tropical (Web is Tropical).",
        "Primal Order Warden. Not taken: Magician. Half Plate and a shield (15 + 2 + 2 = 19, the summary's \"18-19 with a Shield\"). The summary's main pick, Hide / Studded Leather, rests on a no-metal rule the 2024 Druid doesn't have, and its sum is off (Hide + shield is 16, not 17). A Rapier for True Strike. Not taken: Longbow, which needs both hands.",
        "Level 1 names three cantrips and six spells. A Warden Druid 1 has two cantrips and four prepared spells, so Guidance (utility) is left out, Goodberry comes at 2 and Thunderwave at 3. Spike Growth comes at 4 (the War Caster line names it). Later levels run past the prepared count and are kept as given. Circle spells come with the subclass. Left out as utility: Plant Growth, Revivify, Antilife Shell, Transport via Plants, Plane Shift, Mirage Arcane, Antipathy/Sympathy, True Resurrection.",
        "Level 16 Mage Slayer (+1 DEX). Not taken: Alert / Lucky, Origin feats that give no +1. Level 19 Boon of Dimensional Travel (+1 CON, allowed). Not taken: Boon of Spell Recall, which can't raise CON.",
        "2024 corrections: Land's Aid is a Magic action, not a bonus action, and its heal is a separate 2d6 roll. Wild Shape forbids spellcasting until Beast Spells (18), so 'full spellcasting' in form is wrong before 18. Wild Resurgence turns a spell slot into a Wild Shape use only when you have none left (once a turn), and a use into a level 1 slot once a long rest, so Land's Aid isn't unlimited. Archdruid restores one use on Initiative and converts uses into one slot a long rest, not unlimited uses and slots. Nature's Ward gives one resistance (by land), not two. Arid's circle spells are Blur, Burning Hands, Fire Bolt, Fireball, Blight and Wall of Stone, not Wall of Fire. Scrying isn't a circle spell. Natural Recovery's free cast is any level 1+ circle spell. Conjure Minor Elementals (2024) adds 2d8 to your hits in its 15 ft emanation and does no damage on entry. Only Conjure Woodland Beings is the \"sweep\" spell, and it triggers when a creature enters it or ends its turn there, not when its turn starts.",
        "Not modelled: sweeping Conjure Woodland Beings across several creatures (the library plays it as one ongoing save), Cloud's Jaunt, Large Form, Natural Recovery's free cast, Wild Shape flight (Land doesn't take beast forms here), Boon of Dimensional Travel.",
      ] }),

    // ---------------- Build 12: The Searing Blade (Paladin 1 / Celestial Blade Warlock 19), levels 1-20 ----------------
    TM(12, "searing-blade", "The Searing Blade (Treantmonk)", "Searing Blade (TM)", "Searing Smite Build: DnD 5e 2024 (\"The Searing Blade\")",
      [V("Searing Smite Build: DnD 5e 2024 (\"The Searing Blade\")", "gbHpTnJL_kc", null)],
      "build_12_the_searing_blade_celestial_warlock_d_d_5_5.md", {
      classes: Object.assign({ 1: "paladin" }, lv(2, 20, "warlock"), lv(4, 20, "warlock:celestial")),
      // Point buy CHA 15, STR 15, CON 15, WIS 8, DEX 8, INT 8 (27); background +2 CHA, +1 CON.
      abilities: { str: 15, dex: 8, con: 16, int: 8, wis: 8, cha: 17 },
      species: { name: "Dragonborn", ancestry: "fire" }, originFeat: ["alert"],
      asi: { 5: { feat: "greatWeaponMaster", str: 1 }, 9: { cha: 2 }, 13: { feat: "warCaster", cha: 1 }, 17: { feat: "mageSlayer", str: 1 }, 20: { feat: "boonOfCombatProwess", cha: 1 } },
      weapon: "greatsword", armor: "plate", invocationFeats: ["tough"],
      ours: ["Dragonborn (fire), the species the summary names first (Human is its alternative)."],
      invocations: ["pactOfTheBlade", "fiendishVigor", "lessonsOfTheFirstOnes", "thirstingBlade", "eldritchSmite", "oneWithShadows", "lifedrinker", "devouringBlade", "witchSight", "visionsOfDistantRealms"],
      spells: ["searingSmite", "divineFavor", { id: "eldritchBlast", minLevel: 2 }, { id: "trueStrike", minLevel: 2 }, { id: "hex", minLevel: 2 }, { id: "armorOfAgathys", minLevel: 2 },
        { id: "spiritShroud", minLevel: 6 }, { id: "hypnoticPattern", minLevel: 6 }, { id: "shadowOfMoil", minLevel: 8 },
        { id: "synapticStatic", minLevel: 10 }, { id: "holdMonster", minLevel: 10 },
        { id: "massSuggestion", arcanum: true, minLevel: 12 }, { id: "forcecage", arcanum: true, minLevel: 14 }, { id: "foresight", arcanum: true, minLevel: 18 }],
      notes: [
        "Gold Dragonborn (fire). Not taken: Human. As a Dragonborn it has one Origin feat: Alert, the first named. Magic Initiate (Wizard: Shield, True Strike, Minor Illusion) would need the Human's second feat, so Shield, which the plan counts on, isn't on this sheet.",
        "Lessons of the First Ones (Warlock 2) takes Tough, the other feat the summary names, because Alert is already taken. Tough is the sheet's invocationFeats (counted from Warlock 2). Not taken at Warlock 2: Agonizing Blast.",
        "Paladin 1 prepares two spells. The summary names four (Searing Smite, Divine Favor, Bless, Command), so the first two are kept. The character never goes past Paladin 1, so Bless and Command can't be prepared. Paladin 1 has no Fighting Style (that comes at 2). Weapon Mastery: Greatsword (Graze), Halberd (Cleave).",
        "Invocations by Warlock level: Pact of the Blade (1); Fiendish Vigor and Lessons of the First Ones (2); Thirsting Blade and Eldritch Smite (5); One with Shadows (7). Not taken: Otherworldly Leap. Then Lifedrinker (9), Devouring Blade (12), Witch Sight (15) and Visions of Distant Realms (18). Not taken: Master of Myriad Forms.",
        "Feats: Great Weapon Master (Warlock 4), +2 CHA (8), War Caster (12; not taken: Fey Touched), Mage Slayer (16), Boon of Combat Prowess (19; not taken: Irresistible Offense). Arcana: Mass Suggestion (not taken: Tasha's Bubbling Cauldron), Forcecage (not taken: Plane Shift), Demiplane (not taken: Maddening Darkness; utility, left out), Foresight. Wall of Fire is a Celestial patron spell (Warlock 7) and comes with the subclass. Left out as utility: Fly, Dimension Door, Demiplane.",
        "2024 corrections: Eldritch Smite spends a pact slot (1d8 + 1d8 per slot level force, and Prone on Huge or smaller), so it isn't free. Searing Vengeance reaches allies within 60 ft (the summary says 30), and its burst hits creatures within 30 ft of the ally. Searing Smite as a Paladin spell cast with pact slots is fine under the 2024 multiclass rules.",
        "Not modelled: Searing Vengeance, Draconic Flight. Fiendish Vigor (12 temporary HP before each fight) is.",
      ] }),
  ];

  const IMPORTED_SHEETS = [].concat(SHEETS);
  window.DPR_SHEETS.push(...IMPORTED_SHEETS);
  window.DPR_BUILDS.push(...IMPORTED_SHEETS.map(s => window.DPR_CLASSES.expand(s)));
})();

// Import drafts, batch 3 (29 Nov 2026): Treantmonk's Temple builds 13, 14, 15, 16, 16b, 17.
// Summaries: dpr/imports/raw_2026-11-29/build_<n>_*.md; authors and videos: dpr/imports/manifest_2026-11-29.json.
// Rules followed (HELPER_BRIEF.md): 2024 rules over the summary (each correction in notes), stop at the build's last level,
// backgrounds as the PHB's older-books sidebar (no background field), the primary pick of each "or" (others in notes).
// Triage: dpr/imports/triage/batch_3.md.
(function () {
  const READ = "2026-11-29";
  const GROUP = "Treantmonk's Temple builds";
  // Level → class, the subclass marked from the level it's taken.
  const run = (from, to, cls, sub, subAt) => Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => {
    const L = from + i, classLevel = i + 1 + (sub && sub.offset || 0);
    return [L, sub && classLevel >= subAt ? `${cls}:${sub.key}` : cls];
  }));
  const TM = (n, slug, extra) => Object.assign({
    id: `tm-${n}-${slug}`, group: GROUP, show: false, imported: true, useFeats: true,
  }, extra);
  const from = (guide, url, videos, summary) => ({ source: "treantmonk", guide, url, videos, updated: null, read: READ, summary });
  const feat = (id, minLevel, extra) => Object.assign({ id, source: "feat", feat: "magicInitiate" }, minLevel ? { minLevel } : {}, extra || {});

  const IMPORTED_SHEETS = [].concat([
    // ---------------- Build 13: Gloom Stalker of the Sea (Ranger 5 / Druid 15) ----------------
    TM(13, "gloom-stalker-of-the-sea", {
      name: "The Gloom Stalker of the Sea (Treantmonk)", short: "Gloom Stalker of the Sea (TM)",
      importedFrom: from("Ranger Best Multiclass Discovery! Dnd", "https://www.youtube.com/watch?v=LlSNlctdXJc",
        [{ title: "Ranger Best Multiclass Discovery! Dnd", id: "LlSNlctdXJc", url: "https://www.youtube.com/watch?v=LlSNlctdXJc", channelInSummary: null }],
        "build_13_the_gloom_stalker_of_the_sea_d_d_5_5.md"),
      classes: Object.assign(run(1, 5, "ranger"), { 3: "ranger:gloomStalker", 4: "ranger:gloomStalker", 5: "ranger:gloomStalker" },
        run(6, 7, "druid"), Object.fromEntries(Array.from({ length: 13 }, (_, i) => [8 + i, "druid:sea"]))),
      species: { name: "Goliath", giant: "cloud" }, originFeat: ["magicInitiate"], initiateList: "druid",   // Guide background
      abilities: { str: 8, dex: 14, con: 16, int: 10, wis: 17, cha: 8 },
      asi: { 4: { feat: "warCaster", wis: 1 }, 9: { wis: 2 }, 13: { feat: "resilient", con: 1 }, 17: { feat: "mageSlayer", dex: 1 } }, resilientSave: "con",
      outsideModel: "Pushing creatures back into Conjure Woodland Beings' aura needs positions.",
      weapon: "club", offhand: "scimitar", armor: "halfPlate", shield: false, fightingStyle: "twoWeaponFighting", position: "front",
      primalOrder: "warden", elementalFury: "primalStrike",
      spells: [feat("shillelagh"), feat("thornWhip"), feat("goodberry", 0, { arma: true }), "entangle",
        { id: "starryWisp", minLevel: 6 },
        { id: "conjureAnimals", minLevel: 10 }, { id: "sleetStorm", minLevel: 10 },
        { id: "conjureWoodlandBeings", minLevel: 12 }, { id: "conjureMinorElementals", minLevel: 12 }, { id: "polymorph", minLevel: 12 },
        { id: "wallOfStone", minLevel: 14 }, { id: "transmuteRock", minLevel: 14 }, { id: "massCureWounds", minLevel: 14 },
        { id: "heal", minLevel: 16 }, { id: "sunbeam", minLevel: 16 },
        { id: "reverseGravity", minLevel: 18 },
        { id: "animalShapes", minLevel: 20 }, { id: "sunburst", minLevel: 20 }],
      notes: [
        "Goliath (Cloud Giant), the summary's first species; Human (Alert + Magic Initiate: Wizard) is its alternative. The Guide background's Magic Initiate (Druid) is the Origin feat: Shillelagh, Thorn Whip, Goodberry (Healing Word is the summary's alternative).",
        "Scores: WIS 15 + 2 and CON 15 + 1 from the background. Feats at character 4 (Ranger 4), 9, 13 and 17 (Druid 4, 8, 12); the build ends at Druid 15, so it has no Epic Boon.",
        "Club with Shillelagh in the main hand (Slow), Scimitar off-hand (Nick) with Two-Weapon Fighting; Half Plate. The off-hand Scimitar uses DEX, not WIS.",
        "2024 fix: Wrath of the Sea's save comes when it's manifested and then as a Bonus Action on later turns, not at the end of every turn; the push-back plan spends the bonus action each turn.",
        "2024 fix: the emanation grows to 10 ft at Druid 6 (Aquatic Affinity, character 11), not Druid 10 as the summary's opening says.",
        "2024 fix: Roving is Ranger 6, so this Ranger 5 never gets the + 10 ft speed, climb or swim from it (the summary's 45–50 ft assumes it).",
        "2024 fix: Ranger 1 prepares 2 spells (the summary lists 4); Druid 1 knows 2 cantrips (3 listed: Elementalism waits for Druid 4).",
        "2024 fix: Warden gives Martial weapons and Medium armour only (no shields; the Druid multiclass gives Light armour and Shields); all redundant after Ranger.",
        "2024 fix: Wild Resurgence turns any spell slot into a Wild Shape use only when none are left (once a turn), and once a long rest a use into a level 1 slot.",
        "2024 fix: 8th-level Druid spells come at Druid 15 (character 20), not Druid 14: Antipathy/Sympathy and Animal Shapes move to 20. Slots follow the multiclass table (Druid 15 + half Ranger 5 rounded up = caster level 18).",
        "2024 fix: Conjure Woodland Beings deals Force damage (not Radiant), WIS save for half, once a turn per creature.",
        "The summary's + 10 to + 12 initiative assumes Alert, which only the Human option has.",
        "Left out as utility: Jump, Longstrider, Pass without Trace, Aid, Lesser Restoration, Guidance, Elementalism, Plant Growth, Revivify, Freedom of Movement, Greater Restoration, Heroes' Feast, Transport via Plants, Plane Shift, Mirage Arcane, Antipathy/Sympathy, Tsunami. Gloom Stalker and Circle of the Sea spells come with the subclasses.",
      ],
    }),

    // ---------------- Build 14: Straight Ranger 20 (Hunter) ----------------
    TM(14, "straight-ranger-hunter", {
      name: "Straight Ranger 20, Hunter (Treantmonk)", short: "Hunter Ranger (TM)",
      importedFrom: from("Straight \"Ranger\" 20 level D&D 5.5", "https://www.youtube.com/watch?v=fHptQy2jsB4",
        [{ title: "Straight \"Ranger\" 20 level D&D 5.5", id: "fHptQy2jsB4", url: "https://www.youtube.com/watch?v=fHptQy2jsB4", channelInSummary: null }],
        "build_14_straight_ranger_20_hunter_d_d_5_5.md"),
      classes: run(1, 20, "ranger", { key: "hunter" }, 3),
      species: { name: "Human" }, originFeat: ["lucky", "tough"],
      abilities: { str: 8, dex: 17, con: 15, int: 8, wis: 16, cha: 8 },
      asi: { 4: { feat: "mageSlayer", dex: 1 }, 8: { dex: 2 }, 12: { wis: 2 }, 16: { wis: 2 }, 19: { feat: "boonOfCombatProwess", con: 1 } },
      weapon: "shortbow", armor: "studdedLeather", fightingStyle: "archery", position: "back",
      spells: [{ id: "cureWounds" }, { id: "hailOfThorns", minLevel: 2 }, { id: "ensnaringStrike", minLevel: 2 },
        { id: "conjureAnimals", minLevel: 9 }, { id: "conjureWoodlandBeings", minLevel: 13 },
        { id: "steelWindStrike", minLevel: 17 }, { id: "swiftQuiver", minLevel: 17 }],
      notes: [
        "Standard 2024 Ranger: the summary's \"Ranger Revision\" buffs (Treantmonk's homebrew for his Curse of Strahd game: both Hunter's Prey options, spell points, extra effects on Hunter's Lore, Defensive Tactics, Tireless, Superior Hunter's Prey, Relentless Hunter, Nature's Veil, Precise Hunter, Feral Senses, Foe Slayer) aren't encoded.",
        "Origin feats Lucky and Tough (the Human's two); Alert was the video's alternative to Tough. Alert is also named as an alternative to the + 2 WIS at 12.",
        "Shortbow (Vex) with Archery; the Scimitar (Nick) and Longbow backups aren't encoded. Armour isn't named: Studded Leather (the Ranger kit's) assumed.",
        "2024 fix: Ranger 1 prepares 2 spells (Cure Wounds, Jump, Longstrider listed). Hail of Thorns and Ensnaring Strike, which the Revision gives at 1, are taken here as prepared spells from 2.",
        "2024 fix: the final list has 17 spells beside Hunter's Mark; Ranger 20 prepares 15.",
        "2024 fix: Superior Hunter's Defense gives Resistance to the damage's type for the turn (the summary says it halves an attack's damage).",
        "Hunter's Prey and Defensive Tactics: the summary names no pick; the engine chooses Colossus Slayer or Horde Breaker turn by turn and uses Multiattack Defense.",
        "Left out as utility: Jump, Longstrider, Darkvision, Pass without Trace, Lesser Restoration, Locate Object, Plant Growth, Daylight, Revivify, Freedom of Movement.",
      ],
    }),

    // ---------------- Build 15: Playing a Barbarian in a Campaign (World Tree) ----------------
    TM(15, "world-tree-barbarian", {
      name: "Practical World Tree Barbarian (Treantmonk)", short: "World Tree Barbarian (TM)",
      importedFrom: from("Playing a Barbarian in a campaign D&D 5.5 2024 (Practical Builds)", "https://www.youtube.com/watch?v=hDv1VpPrh3Q",
        [{ title: "Playing a Barbarian in a campaign D&D 5.5 2024 (Practical Builds)", id: "hDv1VpPrh3Q", url: "https://www.youtube.com/watch?v=hDv1VpPrh3Q", channelInSummary: null }],
        "build_15_playing_a_barbarian_in_a_campaign_d_d_5_5.md"),
      classes: run(1, 20, "barbarian", { key: "worldTree" }, 3),
      species: { name: "Goliath", giant: "cloud" }, originFeat: ["tough"],   // Farmer
      abilities: { str: 17, dex: 14, con: 16, int: 8, wis: 10, cha: 8 },
      asi: { 4: { feat: "greatWeaponMaster", str: 1 }, 8: { feat: "mageSlayer", str: 1 }, 12: { feat: "polearmMaster", str: 1 },
        16: { feat: "resilient", wis: 1 }, 19: { feat: "boonOfIrresistibleOffense", str: 1 } }, resilientSave: "wis",
      weapon: "greatsword", armor: "halfPlate", gear: [{ from: 12, weapon: "glaive" }],
      ours: ["A Glaive from 12, when Polearm Master (its first pick) comes: the feat needs a Heavy Reach weapon (2024), so the Greatsword goes then. The Glaive keeps Graze."],
      notes: [
        "Goliath (Cloud Giant), the summary's first species; Human (Alert + Tough, or Magic Initiate: Druid or Cleric) is its alternative. Farmer (Tough); Guide is its alternative background.",
        "Greatsword (Graze), the summary's damage weapon; Maul (Topple) and Halberd / Pike (reach) are its alternatives. Half Plate, as the summary says, over Unarmored Defense.",
        "Polearm Master at 12, the summary's first pick (ASI + 1 STR / + 1 CON is the alternative): it does nothing with a Greatsword (it needs a Quarterstaff, Spear or Heavy Reach weapon). See the triage's open question.",
        "Epic Boon of Irresistible Offense (+ 1 STR to 21), the first pick; Combat Prowess is the alternative. Primal Champion takes STR to 25 and CON to 20.",
        "2024 fix: Travel Along the Tree's once-a-Rage long jump is 150 ft, not 500 ft.",
        "The header mentions Zealot and Berserker notes; the summary gives none, so nothing is taken from them.",
      ],
    }),

    // ---------------- Build 16: Valor Bard 20 ----------------
    TM(16, "valor-bard", {
      name: "Valor Bard: S Tier? (Treantmonk)", short: "Valor Bard (TM)",
      importedFrom: from("Valor Bard: S Tier? D&D 5.5", "https://www.youtube.com/watch?v=AT9kS4EYeco",
        [{ title: "Valor Bard: S Tier? D&D 5.5", id: "AT9kS4EYeco", url: "https://www.youtube.com/watch?v=AT9kS4EYeco", channelInSummary: null }],
        "build_16_valor_bard_s_tier_d_d_5_5.md"),
      classes: run(1, 20, "bard", { key: "valor" }, 3),
      species: { name: "Human" }, originFeat: ["magicInitiate", "alert"], initiateList: "wizard",
      abilities: { str: 8, dex: 16, con: 14, int: 8, wis: 10, cha: 17 },
      asi: { 4: { feat: "warCaster", cha: 1 }, 8: { cha: 2 }, 12: { feat: "resilient", con: 1 }, 16: { feat: "mageSlayer", dex: 1 },
        19: { feat: "boonOfCombatProwess", con: 1 } }, resilientSave: "con",
      weapon: "rapier", shield: true, armor: "halfPlate", position: "front",
      spells: ["trueStrike", "viciousMockery", feat("mindSliver"), feat("minorIllusion"), feat("shield", 0, { arma: true }),
        "command", "dissonantWhispers", "healingWord", "sleep", { id: "silveryBarbs", minLevel: 2 },
        { id: "mirrorImage", minLevel: 3 }, { id: "aid", minLevel: 3 }, { id: "suggestion", minLevel: 3 }, { id: "phantasmalForce", minLevel: 3 },
        { id: "hypnoticPattern", minLevel: 5 }, { id: "fear", minLevel: 5 }, { id: "slow", minLevel: 5 }, { id: "dispelMagic", minLevel: 5 },
        { id: "dimensionDoor", minLevel: 7 }, { id: "polymorph", minLevel: 7 }, { id: "raulothimsPsychicLance", minLevel: 7 },
        { id: "synapticStatic", minLevel: 9 }, { id: "holdMonster", minLevel: 9 }, { id: "greaterRestoration", minLevel: 9 },
        { id: "spiritGuardians", minLevel: 10 }, { id: "conjureMinorElementals", minLevel: 10 }, { id: "wallOfForce", minLevel: 10 }, { id: "counterspell", minLevel: 10 },
        { id: "massSuggestion", minLevel: 11 }, { id: "forcecage", minLevel: 13 }, { id: "maze", minLevel: 15 }, { id: "mindBlank", minLevel: 15 },
        { id: "truePolymorph", minLevel: 17 }, { id: "foresight", minLevel: 17 }, { id: "powerWordHeal", minLevel: 20 }, { id: "powerWordKill", minLevel: 20 }],
      notes: [
        "Human, the summary's first species (Goliath, Cloud Giant, is the alternative). Origin feats Magic Initiate (Wizard: Shield, Mind Sliver, Minor Illusion) and Alert; Wayfarer or Entertainer background, not encoded.",
        "Rapier and Shield, Half Plate (Breastplate is the alternative); a Longbow or Shortbow backup isn't encoded. The sheet wears Half Plate and the Shield from level 1, though Valor's Martial Training gives them at 3.",
        "Feats: Mage Slayer at 16 (Weapon Master + 1 DEX is the alternative); Combat Prowess at 19 (Dimensional Travel is the alternative). The summary's Warlock 1–2 or Paladin 1 dip is a side note (build 16b is the Warlock version).",
        "2024 fix: Bard 1 prepares 4 spells; the fifth (Silvery Barbs, or Detect Magic) joins at 2.",
        "2024 fix: Jack of All Trades adds to ability checks with a skill the Bard lacks; it doesn't add to Initiative.",
        "Silvery Barbs is a Strixhaven spell (SCC), not the 2024 PHB; Raulothim's Psychic Lance is Fizban's (FTD).",
        "Left out as utility: Heroes' Feast / Heal (11), Contingency, Simulacrum, Teleport, Plane Shift, Antipathy/Sympathy, Wish, Freedom of Movement.",
      ],
    }),

    // ---------------- Build 16b: CME + Eldritch Blast Valor Bard (Bard 19 / Warlock 1) ----------------
    TM("16b", "cme-eldritch-blast-valor-bard", {
      name: "CME + Eldritch Blast Valor Bard (Treantmonk)", short: "Valor Bard / Warlock 1 (TM)",
      importedFrom: from("Valor Bard Damage: D&D 5.24e 2024 Player's Handbook", "https://www.youtube.com/watch?v=M1j2LTtQ6v8",
        [{ title: "Valor Bard Damage: D&D 5.24e 2024 Player's Handbook", id: "M1j2LTtQ6v8", url: "https://www.youtube.com/watch?v=M1j2LTtQ6v8", channelInSummary: null }],
        "build_16b_the_cme_eldritch_blast_valor_bard_d_d_5_5.md"),
      classes: Object.assign(run(1, 10, "bard", { key: "valor" }, 3), { 11: "warlock" },
        Object.fromEntries(Array.from({ length: 9 }, (_, i) => [12 + i, "bard:valor"]))),
      originFeat: ["magicInitiate"], initiateList: "druid",
      abilities: { str: 8, dex: 14, con: 16, int: 8, wis: 10, cha: 17 },
      asi: { 4: { feat: "warCaster", cha: 1 }, 8: { cha: 2 }, 13: { feat: "spellSniper", wis: 1 }, 17: { feat: "resilient", con: 1 },
        20: { feat: "boonOfCombatProwess", cha: 1 } }, resilientSave: "con",
      weapon: "quarterstaff", shield: false, armor: "halfPlate", position: "front", invocations: ["pactOfTheBlade"],
      ours: ["Pact of the Blade as the Warlock 1 invocation (none is named): RPGBOT's pick for a melee dip; with Shillelagh already on CHA it changes little."],
      spells: ["trueStrike", feat("shillelagh"),
        { id: "cloudOfDaggers", minLevel: 3 }, { id: "fountOfMoonlight", minLevel: 7 }, { id: "animateObjects", minLevel: 9 },
        { id: "conjureMinorElementals", minLevel: 10 }, { id: "eldritchBlast", minLevel: 11 }, { id: "foresight", minLevel: 18 }],
      notes: [
        "Only CHA is given (17: 15 + 2). The rest is assumed (a 27-point buy: DEX 14, CON 15 + 1, WIS 10, STR and INT 8); no species or background is named, so no species is set.",
        "Warlock 1 at character 11, Bard 11–19 at 12–20: feats at character 4, 8, 13, 17 and 20 (Bard 4, 8, 12, 16, 19).",
        "Spell Sniper's + 1 goes to WIS (CHA is already 20 at 8); Boon of Combat Prowess's + 1 assumed on CHA (21). Neither is named.",
        "Quarterstaff with Shillelagh from Magic Initiate (Druid), no shield (the summary's free-hand ruling for the mistletoe); armour isn't named: Half Plate assumed (Valor gives medium armour at 3).",
        "Not named: the Warlock 1 invocation, the second Warlock cantrip, the second Bard cantrip, and Magic Initiate's second cantrip and level 1 spell.",
        "2024 fix: Shillelagh's die is d10 from character 5, d12 from 11 and 2d6 from 17 (the summary has d10 at 11 and d12 at 17).",
        "2024 fix: at Bard 6 the Attack action is two attacks, one of them a cantrip (True Strike): not three as the level 6 row says.",
        "Foresight lasts 8 hours on one creature (the summary says permanent).",
        "Treantmonk's DPR table (4 fights of 4 rounds, 1 short rest): 4.7 at 1, 14.3 at 6, 28.9 at 10, 46.6 at 11, 75.1 at 15, 124.8 at 17, 158.3 at 20.",
      ],
    }),

    // ---------------- Build 17: Draconic Sorcerer Chromatic Orb Blaster ----------------
    TM(17, "draconic-chromatic-orb", {
      name: "Draconic Sorcerer Chromatic Orb Blaster (Treantmonk)", short: "Draconic Orb Sorcerer (TM)",
      importedFrom: from("Sorcerer Damage: D&D 5.24e 2024 Player's Handbook", null,
        [{ title: "Sorcerer Damage: D&D 5.24e 2024 Player's Handbook", id: null, url: null, channelInSummary: "Treantmonk's Temple" }],
        "build_17_draconic_sorcerer_chromatic_orb_blaster_d_d_5_5.md"),
      classes: run(1, 20, "sorcerer", { key: "draconic" }, 3),
      species: { name: "Human" }, originFeat: ["alert", "tough"],
      abilities: { str: 8, dex: 16, con: 14, int: 8, wis: 10, cha: 17 },
      asi: { 4: { feat: "warCaster", cha: 1 }, 8: { feat: "mageSlayer", dex: 1 }, 12: { feat: "lucky" }, 16: { dex: 2 }, 19: { feat: "boonOfSpellRecall", cha: 1 } },
      weapon: "dagger", armor: "none", position: "back",
      metamagic: ["empoweredSpell", "quickenedSpell", "heightenedSpell", "transmutedSpell"], dragonElement: "fire",
      spells: ["sorcerousBurst", "mindSliver", "rayOfFrost", "chromaticOrb", "shield",
        { id: "absorbElements", minLevel: 2 }, { id: "sleep", minLevel: 2 }, { id: "magicMissile", minLevel: 3 },
        { id: "web", minLevel: 3 }, { id: "mistyStep", minLevel: 3 }, { id: "scorchingRay", minLevel: 3 },
        { id: "fireball", minLevel: 5 }, { id: "hypnoticPattern", minLevel: 5 }, { id: "slow", minLevel: 5 }, { id: "counterspell", minLevel: 5 },
        { id: "dimensionDoor", minLevel: 7 }, { id: "wallOfFire", minLevel: 7 }, { id: "banishment", minLevel: 7 }, { id: "polymorph", minLevel: 7 },
        { id: "synapticStatic", minLevel: 9 }, { id: "wallOfStone", minLevel: 9 }, { id: "holdMonster", minLevel: 9 },
        { id: "chainLightning", minLevel: 11 }, { id: "massSuggestion", minLevel: 11 }, { id: "disintegrate", minLevel: 11 },
        { id: "reverseGravity", minLevel: 13 }, { id: "sunburst", minLevel: 15 }, { id: "meteorSwarm", minLevel: 17 }],
      notes: [
        "Human, the summary's first species (Gnome is the alternative); Origin feats Alert and Tough. Sage or Wayfarer background, not encoded. The Cleric 1 / Bard 1 armour dip notes aren't taken.",
        "Fire as the Draconic element (the summary's first example; any of the five fits Chromatic Orb). No weapon is named: a Dagger as a placeholder.",
        "2024 fix: CHA starts at 17 (15 + 2; the summary's \"17 (+ 2 = 19)\" isn't possible with point buy), so War Caster at 4 makes it 18, not 20. AC (Draconic Resilience from 3, not 1) is 16 at 3, 17 from 4, 18 from 16.",
        "2024 fix: War Caster can't be taken twice, so 8 is Mage Slayer (the summary's alternative, and the one whose + 1 DEX it gives). 12's Mage Slayer is then taken and Alert is an Origin feat already held: Lucky, which has no + 1, so DEX stays 17 until + 2 at 16 (19). The summary's other pick at 4 was Spell Sniper.",
        "2024 fix: Boon of Spell Recall raises INT, WIS or CHA, not CON: + 1 CHA (19). Boon of Fate is the alternative.",
        "2024 fix: Sorcerer 1 prepares 2 spells (5 listed): Chromatic Orb and Shield at 1, the rest as the prepared count rises.",
        "2024 fix: Forcecage, Maze and True Polymorph aren't on the Sorcerer list (data/spells: Bard / Warlock / Wizard, Wizard, Bard / Warlock / Wizard): left out.",
        "2024 fix: Sorcerous Restoration is once a long rest; Elemental Affinity adds CHA to one damage roll a spell, not to each leap of the orb. Seeking Spell, named in its bounce plan, isn't among its four Metamagic picks; the two at 17 aren't named.",
        "Left out as utility: Minor Illusion, Teleportation Circle, Teleport, Plane Shift, Demiplane, Wish. Draconic spells come with the subclass (Command, Fear, Fly, Charm Monster, Summon Dragon, ...).",
      ],
    }),
  ]);
  window.DPR_SHEETS.push(...IMPORTED_SHEETS);
  window.DPR_BUILDS.push(...IMPORTED_SHEETS.map(s => window.DPR_CLASSES.expand(s)));
})();

// Import drafts, batch 4 (29 Nov 2026): builds 18-23 of dpr/imports/raw_2026-11-29 (all Treantmonk's Temple).
// Drafts only: the lead reviews them (dpr/imports/triage/batch_4.md) before any goes into a builds/ file.
// Rules applied (HELPER_BRIEF.md): 2024 rules over the summary (corrections in notes), stop where the summary stops,
// backgrounds as the PHB's older-books sidebar (no background field), the primary pick where it offers alternatives.
// The Artificer is the 2025 Eberron: Forge of the Artificer class (class id "artificer").
(function () {
  const READ = "2026-11-29";
  const subclassAt3 = (cls, sub) => Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, i + 1 >= 3 ? `${cls}:${sub}` : cls]));
  const TM = (n, slug, name, short, classes, guide, url, videos, summary, extra) => Object.assign({
    id: `tm-${n}-${slug}`, name, short, group: "Treantmonk's Temple builds", show: false, imported: true, useFeats: true, classes,
    importedFrom: { source: "treantmonk", guide, url, videos, updated: null, read: READ, summary },
  }, extra);
  const V_ARTIFICER = [
    { title: "The New Artificer (official) Dnd 5.5", id: "Cvs-so8QBqo", url: "https://www.youtube.com/watch?v=Cvs-so8QBqo" },
    { title: "New Subclasses for Artificer Ranked Dnd 5.5", id: "Rw8lqGba2X8", url: "https://www.youtube.com/watch?v=Rw8lqGba2X8" },
  ];
  const MI = (id, extra) => Object.assign({ id, source: "feat", feat: "magicInitiate" }, extra);

  const SHEETS = [
    // ---------------- Build 18: Eldritch Knight GWM striker (Fighter 20) ----------------
    TM(18, "eldritch-knight-gwm", "Eldritch Knight GWM Striker (Treantmonk)", "EK GWM (TM)", subclassAt3("fighter", "eldritchKnight"),
      "FIGHTER Damage 2024 Player's Handbook", null,
      [{ title: "FIGHTER Damage 2024 Player's Handbook", id: null, url: null }],
      "build_18_eldritch_knight_gwm_striker_d_d_5_5.md", {
        species: { name: "Goliath", giant: "cloud" }, originFeat: ["alert"],   // Farmer or Guard: +2 STR, +1 CON
        abilities: { str: 17, dex: 8, con: 16, int: 12, wis: 12, cha: 8 },
        asi: { 4: { feat: "greatWeaponMaster", str: 1 }, 6: { str: 2 }, 8: { feat: "mageSlayer", dex: 1 }, 12: { feat: "polearmMaster", dex: 1 },
          14: { feat: "resilient", wis: 1 }, 16: { con: 2 }, 19: { feat: "boonOfIrresistibleOffense", str: 1 } },
        resilientSave: "wis",
        weapon: "greatsword", armor: "plate", fightingStyle: "greatWeaponFighting", position: "front", gear: [{ from: 12, weapon: "glaive" }],
        ours: ["The Greatsword as the weapon until 11 (the loop opens with the Maul's Topple and makes most swings with the Greatsword); switching weapons within a fight isn't modelled.",
          "A Glaive from 12, when Polearm Master comes: the feat needs a Heavy Reach weapon (2024). The Glaive keeps Graze."],
        spells: [{ id: "boomingBlade", minLevel: 3 }, { id: "greenFlameBlade", minLevel: 3 }, { id: "shield", minLevel: 3 }, { id: "absorbElements", minLevel: 3 },
          { id: "findFamiliar", minLevel: 3 }, { id: "mistyStep", minLevel: 7 }, { id: "mirrorImage", minLevel: 7 },
          { id: "spiritShroud", minLevel: 13 }, { id: "fly", minLevel: 13 }],
        notes: [
          "Point buy STR 15, CON 15, INT 12, WIS 12, DEX 8, CHA 8 (26 of 27 points: the summary's own array) with the background's +2 STR / +1 CON.",
          "One weapon all day: the Maul (Topple), the summary's opener and its advantage engine. Its loop swaps to a Greatsword (Graze) after the first hit and carries a Halberd/Pike for Polearm Master; the sheet can't switch weapons, so Graze and the swap aren't counted.",
          "2024 Mage Slayer and Polearm Master give + 1 STR or DEX, not CON (data/feats.json): the summary's + 1 CON at 8 and 12 are + 1 DEX here (STR is already 20). CON ends at 18, not 20.",
          "Polearm Master (12) does nothing with a Maul or Greatsword (it needs a Quarterstaff, Spear or a Heavy Reach weapon); kept as the summary's primary pick. Sentinel was its alternative.",
          "Eldritch Knight knows 2 cantrips at 3 and 3 at 10 (XPHB): Minor Illusion (its third cantrip at 3) waits for 10 and is left out (utility).",
          "Great Weapon Fighting's floor on 2d6 is about 8.3, not 8.0 (minor).",
          "Spells left out: Minor Illusion, and the alternatives Web, Shadow Blade (7), Counterspell, Haste (13) and Shatter (18, Improved War Magic). Find Familiar's Help from the owl isn't modelled.",
          "Alternatives not taken: Human (Alert + Tough, or Magic Initiate Cleric/Druid), Frost Giant ancestry, Defense style, Sentinel (12), Boon of Combat Prowess (19), and the whole Battle Master version.",
        ],
      }),

    // ---------------- Build 19: Aberrant Sorcerer controller (Sorcerer 20) ----------------
    TM(19, "aberrant-controller", "Aberrant Sorcerer Controller (Treantmonk)", "Aberrant Sorc (TM)", subclassAt3("sorcerer", "aberrant"),
      "Aberrant Sorcerer Guide: Dnd 2024", "https://www.youtube.com/watch?v=btDrFIvHMC0",
      [{ title: "Aberrant Sorcerer Guide: Dnd 2024", id: "btDrFIvHMC0", url: "https://www.youtube.com/watch?v=btDrFIvHMC0" }],
      "build_19_aberrant_sorcerer_psionic_controller_d_d_5_5.md", {
        species: { name: "Gnome" }, originFeat: ["alert"],   // Wayfarer or Entertainer: +2 CHA, +1 CON
        abilities: { str: 8, dex: 14, con: 16, int: 8, wis: 10, cha: 17 },
        asi: { 4: { feat: "warCaster", cha: 1 }, 8: { feat: "resilient", wis: 1 }, 12: { feat: "skillExpert", con: 1 }, 16: { dex: 2 }, 19: { feat: "boonOfFate", con: 1 } },
        resilientSave: "wis",
        armor: "none", metamagic: ["heightenedSpell", "quickenedSpell", "subtleSpell", "twinnedSpell", { id: "empoweredSpell", minLevel: 17 }, { id: "extendedSpell", minLevel: 17 }].map(x => (typeof x === "string" ? x : x.id)),
        ours: ["Empowered and Extended Spell as the two Metamagic options at 17 (unnamed in the summary): RPGBOT's next picks."],
        // Psionic Spells (Arms of Hadar, Dissonant Whispers, Hunger of Hadar, Evard's Black Tentacles, Summon Aberration, Telekinesis, ...) come with the subclass.
        spells: ["mindSliver", "rayOfFrost", "minorIllusion", "prestidigitation", "mageArmor", "shield",
          { id: "absorbElements", minLevel: 2, maxLevel: 6 }, { id: "sleep", minLevel: 2, maxLevel: 4 }, { id: "web", minLevel: 3 }, { id: "mistyStep", minLevel: 3 },
          { id: "suggestion", minLevel: 4 }, { id: "hypnoticPattern", minLevel: 5 }, { id: "slow", minLevel: 5 }, { id: "counterspell", minLevel: 5 },
          { id: "fear", minLevel: 6, maxLevel: 16 }, { id: "dimensionDoor", minLevel: 7 }, { id: "banishment", minLevel: 7 },
          { id: "synapticStatic", minLevel: 9 }, { id: "wallOfStone", minLevel: 9 }, { id: "holdMonster", minLevel: 9 },
          { id: "massSuggestion", minLevel: 11 }, { id: "scatter", minLevel: 11 }, { id: "reverseGravity", minLevel: 13 }, { id: "dominateMonster", minLevel: 15 },
          { id: "wish", minLevel: 17 }, { id: "meteorSwarm", minLevel: 17 }],
        notes: [
          "Point buy CHA 15, CON 15, DEX 14, WIS 10, INT 8, STR 8 with the background's +2 CHA / +1 CON.",
          "War Caster's + 1 takes CHA 17 to 18, not 20 (the summary's DC 16 at 4 and DC 17 at 5 are one high). CHA stays 18: the summary puts its later increases elsewhere.",
          "Resilient (WIS) at 8 raises WIS (10 to 11), not CON (data/feats.json: the chosen save's ability). CON: 16, 17 at 12 (Skill Expert), 18 at 19 (Boon of Fate).",
          "A level 1 Sorcerer prepares 2 spells, not 5 (XPHB table): Mage Armor and Shield at 1; Absorb Elements and Sleep at 2; Fog Cloud left out. Later picks are spread or dropped (maxLevel) to fit the Prepared Spells column.",
          "Not Sorcerer spells (data spell lists): Forcecage, Maze, Antipathy/Sympathy and True Polymorph are Wizard/Bard/Warlock spells; left out. Plane Shift, Teleport (utility) left out.",
          "Mind Sliver is picked at 1 and comes with Psionic Spells at 3; the pick can be swapped then (left as is).",
          "Heightened Spell (2024) gives one target Disadvantage on its saves, not all targets. Sorcerous Restoration is once per Long Rest, not per Short Rest. Revelation in Flesh takes a Bonus Action, and its fly speed equals the walking speed (30 ft for a Gnome), not 40 ft. Warping Implosion is level 18, not 14.",
          "Metamagic: Heightened and Quickened at 2, Subtle and Twinned at 10; the summary names nothing for the two picks at 17.",
          "Alternatives not taken: Human (Alert + Magic Initiate), Tasha's Mind Whip / Blindness/Deafness / Mirror Image (3), Sleet Storm (5), Polymorph (7), Globe of Invulnerability (11), Inspiring Leader / Fey Touched (8), Mage Slayer / Alert (12), Boon of Spell Recall (19), the Cleric 1 / Bard 1 armour dip.",
          "No weapon named.",
        ],
      }),

    // ---------------- Build 20: Cartographer Artificer support (Artificer 20, 2025 EFA) ----------------
    TM(20, "cartographer-artificer", "Cartographer Artificer Support (Treantmonk)", "Cartographer (TM)", subclassAt3("artificer", "cartographer"),
      "The New Artificer (official) Dnd 5.5", "https://www.youtube.com/watch?v=Cvs-so8QBqo", V_ARTIFICER,
      "build_20_2024_artificer_support_int_specialist_d_d_5_5.md", {
        species: { name: "Gnome" }, originFeat: ["magicInitiate"], initiateList: "wizard",   // Sage or Artisan: +2 INT, +1 CON
        abilities: { str: 8, dex: 14, con: 16, int: 17, wis: 10, cha: 8 },
        asi: { 4: { feat: "warCaster", int: 1 }, 8: { int: 2 }, 12: { feat: "skillExpert", con: 1 }, 16: { feat: "resilient", wis: 1 }, 19: { feat: "boonOfFate", con: 1 } },
        resilientSave: "wis",
        weapon: "quarterstaff", armor: "breastplate", shield: true,
        replicate: ["shield", "cloakOfProtection", "amuletOfHealth", "ringOfProtection"], storedSpell: "web",
        outsideModel: "Handing the Spell-Storing Item to a familiar or companion to cast (a second concentration) isn't modelled: the Artificer casts it.",
        // Cartographer spells (Faerie Fire, Guiding Bolt, Healing Word, Mind Spike, Call Lightning, Banishment, ...) come with the subclass.
        spells: ["trueStrike", "guidance", MI("minorIllusion"), MI("shield", { arma: true }),
          "cureWounds", "absorbElements", { id: "grease", minLevel: 2, maxLevel: 8 },
          { id: "web", minLevel: 5 }, { id: "aid", minLevel: 5 }, { id: "vortexWarp", minLevel: 5 },
          { id: "revivify", minLevel: 9 }, { id: "dispelMagic", minLevel: 9 }, { id: "haste", minLevel: 9 }, { id: "fly", minLevel: 9 },
          { id: "freedomOfMovement", minLevel: 13 }, { id: "otilukesResilientSphere", minLevel: 13 },
          { id: "wallOfStone", minLevel: 17 }, { id: "greaterRestoration", minLevel: 17 }, { id: "bigbysHand", minLevel: 17 }],
        notes: [
          "Point buy INT 15, CON 15, DEX 14, WIS 10, STR 8, CHA 8 with the background's +2 INT / +1 CON.",
          "Weapon: a Quarterstaff with the shield. The summary's first weapon, a Light Crossbow, is Two-Handed and can't go with its shield; the Heavy Crossbow is a Martial weapon the Cartographer can't use.",
          "Armour: Breastplate (its first-named medium armour) and a shield.",
          "Magic Initiate (Wizard) gives two cantrips and one level 1 spell: Shield (and Minor Illusion). The summary's Find Familiar as well is a second level 1 spell: left out. The second cantrip isn't named.",
          "A level 1 Artificer prepares 2 spells (EFA table): Cure Wounds and Absorb Elements; Grease from 2; Detect Magic and Identify (utility) left out.",
          "Not on the Artificer list (data spell lists): Dimension Door (13). Arcane Eye and Transmute Rock left out to fit the Prepared Spells column (and as utility).",
          "Replicate Magic Item (EFA plan tables): Winged Boots and Cloak of Protection are Uncommon Wondrous items, from level 10, not 6; Ring of Protection, Bracers of Defense and Cube of Force are Rare (from 14), not 10; Enspelled Armor/Staff, Staff of Power, Robe of Stars and the Manuals/Tomes are on no plan table; there is no Very Rare tier. Items here: +1 Shield from 2 (+2 from 10) as the summary's AC asks, Cloak of Protection from 10, Amulet of Health from 14, Ring of Protection from 14 (Replicate's rule; Pipes of Haunting makes way for it).",
          "Not modelled items: Bag of Holding (2) and Pipes of Haunting (6-13).",
          "EFA has no Tool Expertise at 6 (it's Magic Item Tinker), no 'ignore requirements' at 14 (Advanced Artifice: a fifth attunement and Refreshed Genius), and Soul of Artifice (20) is Cheat Death and Magical Guidance, not + 1 to saves per attuned item.",
          "Cartographer (EFA): Portal Jump is level 3 (Mapping Magic), not 5; level 5 is Guided Precision; Superior Atlas (15) is Safe Haven and Unerring Path (Find the Path), not resistances or Mind Blank. The 'Scouting Gadgets' Faerie Fire is Illuminated Cartography.",
          "Spell-Storing Item (11): Web, the summary's first pick. Using the item takes a Magic action, not a Bonus Action; the model has the Artificer cast it itself (no familiar).",
          "Alternatives not taken: Human (Alert + Magic Initiate), Artillerist / Armorer, Half Plate, Goggles of Night / Alchemy Jug / Spellwrought Tattoo / Wand of the War Mage (2), Winged Boots, Boon of Spell Recall (19).",
        ],
      }),

    // ---------------- Build 21: Light Cleric (Cleric 20) ----------------
    TM(21, "light-cleric", "Light Cleric Radiant Blaster (Treantmonk)", "Light Cleric (TM)", subclassAt3("cleric", "light"),
      "2024 Player's Handbook: Cleric and Subclasses D&D 5.24", "https://www.youtube.com/watch?v=aPvA2Hb0MmU",
      [{ title: "2024 Player's Handbook: Cleric and Subclasses D&D 5.24", id: "aPvA2Hb0MmU", url: "https://www.youtube.com/watch?v=aPvA2Hb0MmU" }],
      "build_21_light_cleric_support_radiant_blaster_d_d_5_5.md", {
        species: { name: "Human" }, originFeat: ["magicInitiate", "alert"], initiateList: "wizard",   // Farmer or Guard: +2 WIS, +1 CON; the Human's Alert
        abilities: { str: 15, dex: 8, con: 16, int: 8, wis: 17, cha: 8 },
        asi: { 4: { feat: "warCaster", wis: 1 }, 8: { wis: 2 }, 12: { feat: "resilient", con: 1 }, 16: { feat: "mageSlayer", str: 1 }, 19: { feat: "boonOfFate", con: 1 } },
        resilientSave: "con",
        weapon: "mace", armor: "plate", shield: true, divineOrder: "protector", blessedStrikes: "potentSpellcasting", position: "front",
        // Light Domain spells (Burning Hands, Faerie Fire, Scorching Ray, Fireball, Wall of Fire, Flame Strike, ...) come with the subclass.
        spells: ["tollTheDead", "sacredFlame", "guidance", MI("trueStrike"), MI("message"), MI("shield", { arma: true }),
          "bless", "healingWord", "cureWounds", { id: "command", maxLevel: 4 },
          { id: "aid", minLevel: 3 }, { id: "lesserRestoration", minLevel: 3 }, { id: "spiritualWeapon", minLevel: 4, maxLevel: 14 },
          { id: "spiritGuardians", minLevel: 5 }, { id: "revivify", minLevel: 5 }, { id: "massHealingWord", minLevel: 5 }, { id: "dispelMagic", minLevel: 6 },
          { id: "prayerOfHealing", minLevel: 7, maxLevel: 10 }, { id: "massCureWounds", minLevel: 9 }, { id: "greaterRestoration", minLevel: 9 }, { id: "dawn", minLevel: 9 },
          { id: "summonCelestial", minLevel: 10 }, { id: "heal", minLevel: 11 }, { id: "sunbeam", minLevel: 11 }, { id: "conjureCelestial", minLevel: 13 },
          { id: "holyAura", minLevel: 15 }, { id: "sunburst", minLevel: 15 }, { id: "massHeal", minLevel: 18 }],
        notes: [
          "Point buy WIS 15, CON 15, STR 15, DEX 8, INT 8, CHA 8 with the background's +2 WIS / +1 CON. Plate and a shield (Protector), a Mace.",
          "2024 Mage Slayer gives + 1 STR or DEX, not CON (data/feats.json): + 1 STR at 16. CON is 17 from 12 and 18 at 19 (Boon of Fate), not 18 and 19.",
          "A level 1 Cleric prepares 4 spells (XPHB table): Bless, Healing Word, Cure Wounds, Command; Detect Magic (a ritual) left out. Later picks are spread or dropped (maxLevel) to fit the Prepared Spells column.",
          "Warding Flare (XPHB) needs the attacker within 30 feet of the Cleric (any attack roll, on anyone); the summary says that limit is gone. Channel Divinity: 2 uses at 2, 3 at 6 (not a second use at 6).",
          "Magic Initiate (Wizard): True Strike and Message (its first-named second cantrip), Shield.",
          "Left out as utility or out of combat: Detect Magic, Daylight, Arcane Eye, Scrying, Raise Dead, Heroes' Feast, Word of Recall, Plane Shift, Regenerate, Antimagic Field, Gate, True Resurrection. Aura of Vitality (italic, an alternative at 5) left out.",
          "Alternatives not taken: Goliath (Cloud or Hill Giant), Minor Illusion for Message, Warhammer, Boon of Spell Recall (19).",
        ],
      }),

    // ---------------- Build 22: Abjurer Wizard (Wizard 20) ----------------
    TM(22, "abjurer-wizard", "Abjurer Wizard Ward Tank (Treantmonk)", "Abjurer (TM)", subclassAt3("wizard", "abjurer"),
      "2024 Player's Handbook: Wizard and Subclasses D&D 5.24", "https://www.youtube.com/watch?v=oXUzx624oJ4",
      [{ title: "2024 Player's Handbook: Wizard and Subclasses D&D 5.24", id: "oXUzx624oJ4", url: "https://www.youtube.com/watch?v=oXUzx624oJ4" }],
      "build_22_abjurer_wizard_arcane_ward_tank_d_d_5_5.md", {
        species: { name: "Dwarf" }, originFeat: ["alert"],   // Sage: +2 INT, +1 CON
        abilities: { str: 8, dex: 14, con: 16, int: 17, wis: 10, cha: 8 },
        asi: { 4: { feat: "warCaster", int: 1 }, 8: { feat: "resilient", con: 1 }, 12: { feat: "skillExpert", int: 1 }, 16: { int: 1, wis: 1 }, 19: { feat: "boonOfSpellRecall", wis: 1 } },
        resilientSave: "con",
        armor: "none", spellMastery: ["magicMissile", "mirrorImage"], signatureSpells: ["counterspell", "slow"],
        ours: ["Magic Missile as Spell Mastery's level 1 spell: the summary's Shield isn't eligible (a reaction, not an action)."],
        // Counterspell and Dispel Magic come with Spell Breaker (10).
        spells: ["bladeWard", "mindSliver", "rayOfFrost", "magicMissile", { id: "minorIllusion", minLevel: 4 },
          "mageArmor", "shield", { id: "absorbElements" }, { id: "sleep", maxLevel: 2 }, { id: "grease", minLevel: 2, maxLevel: 7 },
          { id: "web", minLevel: 3 }, { id: "mistyStep", minLevel: 3 }, { id: "mirrorImage", minLevel: 4 }, { id: "slow", minLevel: 5 }, { id: "fireball", minLevel: 6 },
          { id: "banishment", minLevel: 7 }, { id: "dimensionDoor", minLevel: 7, maxLevel: 9 }, { id: "summonAberration", minLevel: 8 }, { id: "otilukesResilientSphere", minLevel: 8 },
          { id: "wallOfForce", minLevel: 9 }, { id: "synapticStatic", minLevel: 9 }, { id: "bigbysHand", minLevel: 10 }, { id: "wallOfStone", minLevel: 10 },
          { id: "globeOfInvulnerability", minLevel: 11 }, { id: "reverseGravity", minLevel: 13 }, { id: "maze", minLevel: 15 }, { id: "truePolymorph", minLevel: 17 }],
        notes: [
          "Point buy fixed: the summary's INT 15, CON 15, DEX 14, WIS 12 costs 29 points. WIS 10 here (27 points), keeping DEX 14 for Mage Armor; with the background's +2 INT / +1 CON.",
          "CON is 16 at 1 (15 + 1), so Resilient (CON) at 8 takes it to 17, not 16. WIS 11 from 16, 12 from 19.",
          "A Wizard knows 3 cantrips at 1 (4 at 4): Blade Ward, Mind Sliver, Ray of Frost; Minor Illusion from 4. Blade Ward (XPHB) takes an action, not a Bonus Action.",
          "Abjuration Savant (XPHB) adds a free Abjuration spell only when the Wizard gains a new level of spell slots (5, 7, 9, 11, 13, 15, 17), not every level. Fire Shield is Evocation and Sequester and Stoneskin (XPHB) are Transmutation, so they aren't Savant picks; Magic Circle (6), Stoneskin (10) and Guards and Wards (12) fall on levels with no new slot level. They're spellbook-only and none is prepared here, so the sheet is unchanged.",
          "Arcane Ward at 3 is 9 HP (2 × 3 + INT 3), not 10.",
          "Spell Breaker (XPHB) adds the Proficiency Bonus to Dispel Magic's check only; 2024 Counterspell is a CON save by the caster, with no check.",
          "Spell Mastery (18) needs action spells: Shield (a reaction) and Misty Step (a bonus action, and level 2) can't be taken. Level 1: Sleep (one of its prepared action spells; an open question for Adam); level 2: Mirror Image (the summary's).",
          "Signature Spells (20): Counterspell and Slow, the summary's primary pair.",
          "Prepared spells spread or dropped (maxLevel) to fit the Prepared Spells column. Left out as rituals, utility or out of combat: Find Familiar, Detect Magic, Comprehend Languages, Phantom Steed, Leomund's Tiny Hut, Arcane Eye, Rary's Telepathic Bond, Contingency, Tasha's Bubbling Cauldron, Magic Jar, True Seeing, Simulacrum, Teleport, Plane Shift, Demiplane, Wish, and the Savant spells. Binding Ice (4; Fizban's) isn't in the spell library.",
          "Dwarf: Tremorsense (2024 Stonecunning) is a bonus action, PB times a day, on stone only.",
          "Alternatives not taken: Gnome, Keen Mind (12), Boon of Fate (19), Fireball as a Signature Spell, Web for Mirror Image, and the Artificer 1 / Cleric 1 armour dip. No weapon named.",
        ],
      }),

    // ---------------- Build 23: Battle Smith Artificer (Artificer 20, 2025 EFA) ----------------
    TM(23, "battle-smith", "Battle Smith Artificer Striker (Treantmonk)", "Battle Smith (TM)", subclassAt3("artificer", "battleSmith"),
      "The New Artificer (official) Dnd 5.5", "https://www.youtube.com/watch?v=Cvs-so8QBqo", V_ARTIFICER,
      "build_23_battle_smith_artificer_frontline_int_striker_d_d_5_5.md", {
        species: { name: "Gnome" }, originFeat: ["magicInitiate"], initiateList: "wizard",   // Guard or Sage: +2 INT, +1 STR
        abilities: { str: 13, dex: 14, con: 14, int: 17, wis: 8, cha: 8 },
        asi: { 4: { feat: "greatWeaponMaster", str: 1 }, 8: { int: 1, con: 1 }, 12: { feat: "warCaster", wis: 1 }, 16: { feat: "resilient", wis: 1 }, 19: { feat: "boonOfIrresistibleOffense", str: 1 } },
        resilientSave: "wis",
        weapon: "greatsword", armor: "halfPlate", position: "front",
        replicate: ["weapon", "cloakOfProtection", "amuletOfHealth", "ringOfProtection"], storedSpell: "conjureBarrage",
        outsideModel: "The Steel Defender casting the Spell-Storing Item (Conjure Barrage) isn't modelled: the Artificer casts it.",
        // Battle Smith spells (Heroism, Shield, Shining Smite, Warding Bond, Aura of Vitality, Conjure Barrage, ...) come with the subclass.
        spells: ["trueStrike", "guidance", MI("shield", { arma: true, maxLevel: 2 }), MI("expeditiousRetreat", { arma: true, minLevel: 3 }),
          "cureWounds", "absorbElements", { id: "grease", minLevel: 2 },
          { id: "web", minLevel: 5 }, { id: "aid", minLevel: 5 }, { id: "lesserRestoration", minLevel: 5 },
          { id: "revivify", minLevel: 9 }, { id: "haste", minLevel: 9 }, { id: "fly", minLevel: 9 },
          { id: "freedomOfMovement", minLevel: 13 }, { id: "otilukesResilientSphere", minLevel: 13 },
          { id: "wallOfStone", minLevel: 17 }, { id: "greaterRestoration", minLevel: 17 }, { id: "bigbysHand", minLevel: 17 }],
        notes: [
          "Point buy fixed: the summary's GWM array (STR 13, DEX 14, CON 14, INT 15, WIS 10, CHA 8) costs 30 points. Here STR 12, DEX 14, CON 14, INT 15, WIS 8, CHA 8 (27) with the background's +2 INT / +1 STR: STR 13 for Great Weapon Master, WIS 8.",
          "INT is 17 at 1, so the + 1 at 8 makes 18, not 20; the summary's 'INT 17 (+2 = 19)' counts the background twice. INT ends at 18.",
          "Boon of Irresistible Offense gives + 1 STR or DEX, not INT (data/feats.json): + 1 STR (15). Its Overwhelming Strike adds that score (15) on a 20. Boon of Combat Prowess (the alternative) could take INT.",
          "Battle Ready (EFA) uses INT only with a magic weapon: the +1 Weapon from Replicate Magic Item (2; +2 from 10) is what makes it work.",
          "Greatsword proficiency comes with Battle Ready at 3 (Martial weapons); at 1-2 it's not proficient (the summary plays True Strike there).",
          "Magic Initiate (Wizard) gives one level 1 spell: Shield (Find Familiar as well is a second; left out). Swapped for Expeditious Retreat at 3, when Battle Smith Spells give Shield, as the summary plans (2024 Magic Initiate allows a swap on level up). Its True Strike repeats the class cantrip; the second cantrip isn't named.",
          "A level 1 Artificer prepares 2 spells (EFA table): Cure Wounds and Absorb Elements; Grease from 2. Not on the Artificer list: Dimension Door (13). Branding Smite (5) isn't a 2024 spell; Shining Smite comes with the subclass. Arcane Eye (utility) left out.",
          "Replicate Magic Item (EFA plan tables): Cloak of Protection and Winged Boots are Uncommon Wondrous items (from 10, not 6); Ring of Protection is Rare (from 14, not 10); Enspelled Armor and Speed / Frost Brand / Defender weapons are on no plan table. Items here: +1 Weapon from 2 (+2 from 10), Cloak of Protection from 10, Ring of Protection and Amulet of Health from 14. Bag of Holding and Pipes of Haunting (not modelled) fill the other slots.",
          "EFA has no Tool Expertise (6 is Magic Item Tinker); Soul of Artifice (20) is Cheat Death and Magical Guidance, not + 1 to saves per attuned item. The Steel Defender acts during the Artificer's turn (not after), and its Rend is 1d8 + 2 + INT.",
          "Spell-Storing Item (11): Conjure Barrage. The summary hands it to the Steel Defender (an action it's commanded to take with the Bonus Action); the model has the Artificer cast it itself. Using the item is a Magic action.",
          "Artificers have no Weapon Mastery (as the summary notes): the Greatsword's Graze isn't used.",
          "Alternatives not taken: Goliath (Cloud Giant), Maul or Heavy Crossbow, the sword-and-shield War Caster array (STR 8 / CON 16), Mage Slayer (12), Boon of Combat Prowess (19), Web or Aura of Vitality stored.",
        ],
      }),
  ];

  const IMPORTED_SHEETS = [].concat(SHEETS);
  window.DPR_SHEETS.push(...IMPORTED_SHEETS);
  window.DPR_BUILDS.push(...IMPORTED_SHEETS.map(s => window.DPR_CLASSES.expand(s)));
})();

// Import drafts, batch 5 (29 Nov 2026): builds 24-27 (Treantmonk's Temple) and 28-29 (d4: D&D Deep Dive), from the summaries in
// dpr/imports/raw_2026-11-29/. Corrections to the 2024 rules, alternatives not taken and what couldn't be encoded are in each
// sheet's notes; the triage is dpr/imports/triage/batch_5.md.
(function () {
  const READ = "2026-11-29";
  // { from..to: cls } level maps.
  const lv = (from, to, cls) => Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, cls]));
  const TM = "Treantmonk's Temple builds", D4 = "d4: D&D Deep Dive builds";
  const vid = (title, id) => ({ title, id, url: `https://www.youtube.com/watch?v=${id}` });
  const src = (source, v, summary) => ({ source, guide: v.title, url: v.url, videos: [v], updated: null, read: READ, summary });

  const V24 = vid("BARBARIAN Damage 2024 Player's Handbook D&D 5.24", "l74v_crr8oA");
  const V25 = vid("Circle of the Moon Subclass Rating Dnd 5.5 2024", "44NAK01kDis");
  const V26 = vid("2024 Player's Handbook: Fighter and Subclasses D&D 5.24", "qzSgImPplAU");
  const V27 = vid("2024 Player's Handbook: Rogue and Subclasses", "L5beIP_JiOY");
  const V28 = vid("The New Bladelock: D&D Build #178", "sCeUttHHaQ8");
  const V29 = vid("The Faerûn Bladesinger: D&D Build #235", "BvXx3v7auMY");

  const SHEETS = [
    // ---------------- 24: Berserker Barbarian (Treantmonk) ----------------
    {
      id: "tm-24-berserker-barbarian", name: "Berserker Barbarian (Treantmonk)", short: "Berserker (TM)",
      group: TM, show: false, imported: true, useFeats: true,
      importedFrom: src("treantmonk", V24, "build_24_berserker_zealot_barbarian_damage_engine_d_d_5_5.md"),
      classes: Object.assign(lv(1, 2, "barbarian"), lv(3, 20, "barbarian:berserker")),
      // Point buy STR 15, CON 15, DEX 14, WIS 10, INT 8, CHA 8 (27); background + 2 STR, + 1 CON.
      abilities: { str: 17, dex: 14, con: 16, int: 8, wis: 10, cha: 8 },
      species: { name: "Goliath", giant: "cloud" }, originFeat: ["tough"],
      asi: { 4: { feat: "greatWeaponMaster", str: 1 }, 8: { feat: "mageSlayer", str: 1 }, 12: { str: 1, con: 1 }, 16: { feat: "resilient", wis: 1 },
        19: { feat: "boonOfIrresistibleOffense", str: 1 } },
      resilientSave: "wis",
      weapon: "greatsword", armor: "halfPlate",
      notes: [
        "Path of the Berserker, the summary's primary path. Its Path of the Zealot swaps (Divine Fury, Warrior of the Gods, Fanatical Focus, Zealous Presence, Rage of the Gods) are an alternative, not taken.",
        "Species: Goliath (Cloud Giant), the first named; Goliath (Fire Giant) and Human (Alert + Tough) are its alternatives.",
        "Correction: Unarmored Defense doesn't work in armour (XPHB: \"While you aren't wearing any armor\"); the 17 AC is Half Plate (15 + DEX 2), which the sheet wears.",
        "Correction: Retaliation (Berserker 10) is a Reaction attack, not part of the Attack action on its turn, so Great Weapon Master's + PB doesn't apply to it (\"as part of the Attack action on your turn\"); nor do Frenzy (\"on your turn\") or Brutal Strike (\"on your turn\", with Reckless Attack). Graze only applies on a miss. Its Level 10 damage line overstates the attack.",
        "Correction: Epic Boon of Irresistible Offense adds its score on a natural 20 (\"when you roll a 20 on the d20\"), not on every critical hit.",
        "Weapon Masteries: Greatsword (Graze) is the weapon used; Maul (Topple) and Halberd (Cleave) / Javelin (Slow) are the other masteries it names.",
        "Human alternative's Alert, and Cloud's Jaunt and Large Form, have no effect in the simulator (feats.js: Goliath note).",
      ],
    },

    // ---------------- 25: Circle of the Moon Druid (Treantmonk) ----------------
    {
      id: "tm-25-moon-druid", name: "Circle of the Moon Druid (Treantmonk)", short: "Moon Druid (TM)",
      group: TM, show: false, imported: true, useFeats: true,
      importedFrom: src("treantmonk", V25, "build_25_circle_of_the_moon_druid_frontline_wild_shape_bruiser_d_d_5_5.md"),
      classes: Object.assign(lv(1, 2, "druid"), lv(3, 20, "druid:moon")),
      // Point buy WIS 15, CON 15, DEX 14, INT 10, STR 8, CHA 8 (27); background + 2 WIS, + 1 CON.
      abilities: { str: 8, dex: 14, con: 16, int: 10, wis: 17, cha: 8 },
      species: { name: "Goliath", giant: "cloud" }, originFeat: ["alert"],
      asi: { 4: { feat: "warCaster", wis: 1 }, 8: { wis: 2 }, 12: { feat: "resilient", con: 1 }, 16: { feat: "mageSlayer", dex: 1 },
        19: { feat: "boonOfDimensionalTravel", con: 1 } },
      resilientSave: "con",
      primalOrder: "magician", elementalFury: "primalStrike",
      ours: ["Magician as the Primal Order: the summary names both it and Warden."],
      armor: "leather", shield: true,
      // Circle spells (Cure Wounds, Moonbeam, Starry Wisp at 3; Conjure Animals 5; Fount of Moonlight 7; Mass Cure Wounds 9) come with the subclass.
      spells: ["thornWhip", "guidance", "druidcraft", "entangle", { id: "cureWounds", maxLevel: 2 }, "healingWord", "fogCloud", "goodberry",
        { id: "spikeGrowth", minLevel: 3 }, { id: "passWithoutTrace", minLevel: 3 }, { id: "lesserRestoration", minLevel: 3 }, { id: "aid", minLevel: 3 },
        { id: "revivify", minLevel: 5 }, { id: "dispelMagic", minLevel: 5 }, { id: "sleetStorm", minLevel: 5 }, { id: "plantGrowth", minLevel: 5 },
        { id: "conjureWoodlandBeings", minLevel: 7 }, { id: "polymorph", minLevel: 7 }, { id: "freedomOfMovement", minLevel: 7 },
        { id: "wallOfStone", minLevel: 9 }, { id: "greaterRestoration", minLevel: 9 }, { id: "antilifeShell", minLevel: 9 },
        { id: "heal", minLevel: 11 }, { id: "heroesFeast", minLevel: 11 }, { id: "sunbeam", minLevel: 11 }, { id: "transportViaPlants", minLevel: 11 },
        { id: "planeShift", minLevel: 13 }, { id: "reverseGravity", minLevel: 13 }, { id: "regenerate", minLevel: 13 }, { id: "mirageArcane", minLevel: 13 },
        { id: "animalShapes", minLevel: 15 }, { id: "sunburst", minLevel: 15 }, { id: "antipathySympathy", minLevel: 15 },
        { id: "shapechange", minLevel: 17 }, { id: "foresight", minLevel: 17 }, { id: "trueResurrection", minLevel: 17 }],
      notes: [
        "Primal Order: Magician, the level 1 pick and Treantmonk's stated preference; the setup's Warden (medium armour, martial weapons) is the alternative. Without Warden the summary's Breastplate/Hide isn't allowed: Leather and a shield, the Druid's kit, when out of form.",
        "Elemental Fury: Primal Strike, as the summary plays it (+ 1d8, 2d8 at 15, on beast attacks).",
        "Correction: Wild Shape is a Bonus Action for every 2024 Druid (XPHB Druid 2), not an Action before Moon 3.",
        "Correction: form AC is 13 + WIS mod: 16 at 3 (WIS 17), 17 at 4 (WIS 18), 18 from 8 (WIS 20); the summary's 17 at 3 and 18 at 4-8 are one high.",
        "Correction: Improved Circle Forms (6) gives Lunar Radiance (form attacks may deal Radiant) and Increased Toughness only; there's no + 1d10 at 6. Lunar Form (14) adds 2d10 Radiant once a turn (not \"1d10 to 2d10\"), and Shared Moonlight comes at 14, not 10. Shared Moonlight gives no resistance to all damage (class-druid.json, XPHB Lunar Form).",
        "Correction: Wild Resurgence (5) turns a slot into a Wild Shape use only when none are left; Archdruid's Longevity gives no temporary HP (the 60 is Circle Forms' 3 × level).",
        "Correction: Mage Slayer raises STR or DEX, not CON (feats.json, XPHB): DEX 14 → 15 at 16, so CON is 17 at 12 and 18 after the Epic Boon, not 18 / 19.",
        "Cantrips: Thorn Whip, Guidance, Druidcraft (two plus Magician's one). Starry Wisp, listed at 1, is a circle spell from 3. Detect Magic (ritual) left out; Cure Wounds listed until the circle gives it.",
        "Species: Goliath (Cloud Giant), Alert as the Origin feat; Human (Alert + Tough, or Magic Initiate (Wizard) for Shield) is the alternative. Epic Boon: Dimensional Travel, the first named (Boon of Fate the alternative).",
        "No weapon given: it fights in beast forms (party simulator only) and with spells.",
      ],
    },

    // ---------------- 26: Battle Master Fighter (Treantmonk) ----------------
    {
      id: "tm-26-battle-master-fighter", name: "Battle Master Fighter (Treantmonk)", short: "Battle Master (TM)",
      group: TM, show: false, imported: true, useFeats: true,
      importedFrom: src("treantmonk", V26, "build_26_battle_master_fighter_tactical_controller_striker_d_d_5_5.md"),
      classes: Object.assign(lv(1, 2, "fighter"), lv(3, 20, "fighter:battleMaster")),
      // Point buy STR 15, CON 15, WIS 12, DEX 10, INT 8, CHA 8 (24 of 27, as the summary gives); background + 2 STR, + 1 CON.
      abilities: { str: 17, dex: 10, con: 16, int: 8, wis: 12, cha: 8 },
      species: { name: "Goliath", giant: "cloud" }, originFeat: ["alert"],
      asi: { 4: { feat: "greatWeaponMaster", str: 1 }, 6: { str: 2 }, 8: { feat: "mageSlayer", dex: 1 }, 12: { feat: "polearmMaster", dex: 1 },
        14: { feat: "resilient", wis: 1 }, 16: { con: 2 }, 19: { feat: "boonOfIrresistibleOffense", str: 1 } },
      resilientSave: "wis",
      weapon: "greatsword", armor: "plate", fightingStyle: "greatWeaponFighting", gear: [{ from: 12, weapon: "glaive" }],
      ours: ["A Glaive from 12, when Polearm Master (the primary pick) comes: the feat needs a Heavy Reach weapon (2024), so the Greatsword goes then. The Glaive keeps Graze."],
      maneuvers: ["tripAttack", "precisionAttack", "riposte", "pushingAttack", "baitAndSwitch", "ambush", "commandersStrike", "distractingStrike", "evasiveFootwork"],
      notes: [
        "Correction: Mage Slayer (8) and Polearm Master (12) raise STR or DEX, not CON (feats.json, XPHB); STR is already 20, so each takes + 1 DEX (10 → 12). CON is 18 after the + 2 at 16, not 20.",
        "Polearm Master, the primary pick at 12 (Sentinel the alternative), needs a Quarterstaff, Spear or Heavy Reach weapon: with the Greatsword it does nothing. The summary hints at a Halberd / Pike then: the sheet takes a Glaive from 12 (sheet.gear).",
        "Fighting Style: Great Weapon Fighting (Defense the alternative). Plate from level 1, as the summary's 18 AC (Chain Mail is the starting kit).",
        "Maneuvers: Trip Attack, Precision Attack, Riposte (Menacing Attack the alternative) at 3; Pushing Attack, Bait and Switch at 7; Ambush, Commander's Strike at 10; Distracting Strike, Evasive Footwork at 15.",
        "Species: Goliath (Cloud Giant), the first named; Goliath (Hill Giant) and Human (Alert + Tough, or Magic Initiate) are alternatives. Epic Boon: Irresistible Offense (Combat Prowess the alternative).",
        "Weapon Masteries: Greatsword (Graze) is the weapon used; Maul (Topple), Halberd (Cleave), Pike (Push), Longbow (Slow) are the others named. Tactical Master's mastery swaps aren't encoded.",
        "Pushing Attack's 25 ft with Pike Push needs the Pike; the sheet's Greatsword has Graze.",
      ],
    },

    // ---------------- 27: Thief Rogue (Treantmonk) ----------------
    {
      id: "tm-27-thief-rogue", name: "Thief Rogue (Treantmonk)", short: "Thief (TM)",
      group: TM, show: false, imported: true, useFeats: true,
      importedFrom: src("treantmonk", V27, "build_27_thief_rogue_fast_hands_scroll_magic_item_abuser_d_d_5_5.md"),
      classes: Object.assign(lv(1, 2, "rogue"), lv(3, 20, "rogue:thief")),
      // Point buy DEX 15, INT 14, CON 14, WIS 12, STR 8, CHA 8 (27); background + 2 DEX, + 1 INT.
      abilities: { str: 8, dex: 17, con: 14, int: 15, wis: 12, cha: 8 },
      species: { name: "Human" }, originFeat: ["magicInitiate", "alert"], initiateList: "wizard", castingAbility: "int",
      asi: { 4: { feat: "sharpshooter", dex: 1 }, 8: { dex: 2 }, 10: { int: 1, con: 1 }, 12: { feat: "mageSlayer", str: 1 }, 16: { feat: "resilient", con: 1 },
        19: { feat: "boonOfCombatProwess", dex: 1 } },
      resilientSave: "con",
      weapon: "shortbow", armor: "studdedLeather",
      outsideModel: "Its engine (Spell Scrolls and wands by Fast Hands, Use Magic Device) needs a stock of scrolls and wands the sheet doesn't hold.",
      spells: [{ id: "trueStrike", source: "feat", feat: "magicInitiate" }, { id: "shield", arma: true, source: "feat", feat: "magicInitiate" }],
      notes: [
        "The build's engine (Spell Scrolls and wands by Bonus Action with Fast Hands, then a Readied attack for a second Sneak Attack) isn't encoded: the sheet has no scroll stock, and Fast Hands, Use Magic Device and the Ready action aren't modelled (subclasses.js). It reads as a plain Shortbow Thief.",
        "Correction: a Spell Scroll needs the spell on your spell list (items.json, XDMG Spell Scroll); Magic Initiate lets you pick spells from the Wizard list but gives no spell list, so a Thief can't read True Strike or other Wizard scrolls before Use Magic Device at 13 (which lets it use any scroll, cantrips and level 1 reliably). See the triage's open questions.",
        "Correction: War Caster needs the Spellcasting or Pact Magic feature (feats.json, XPHB); a Thief has neither, so the level 10 pick is the Ability Score Improvement, + 1 INT (the summary's intent) and + 1 CON.",
        "Correction: Mage Slayer raises STR or DEX, not INT or CON (feats.json, XPHB); DEX is already 20, so + 1 STR. Lucky (an Origin feat with no increase) is the alternative.",
        "Level 4: Sharpshooter (Skulker the alternative). Human with Magic Initiate (Wizard: True Strike, Minor Illusion, Shield) and Alert; Gnome is the alternative species. Minor Illusion is utility and left out. Magic Initiate's spells use INT, as the summary's Arcana plan implies.",
        "Shortbow (Vex) as the main weapon; Dagger (Nick) melee is its backup. Expertise (Stealth, Arcana; Perception, Investigation) has no fight effect.",
      ],
    },

  ];

  const IMPORTED_SHEETS = [].concat(SHEETS);
  window.DPR_SHEETS.push(...IMPORTED_SHEETS);
  window.DPR_BUILDS.push(...IMPORTED_SHEETS.map(s => window.DPR_CLASSES.expand(s)));
})();
