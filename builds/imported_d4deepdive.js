// Imported character builds: d4: D&D Deep Dive (Adam, 29 Nov 2026). 18 builds from the summaries in dpr/imports/raw_2026-11-29/,
// drafted and triaged in imports/drafts/ and imports/triage/, imported 30 Nov 2026 under the same rulings as builds/imported_treantmonk.js
// (2024 rules over slips, stop at the last given level, open picks as sheet.ours, positional tricks as sheet.outsideModel).
(function () {
  window.DPR_BUILD_SOURCES = Object.assign(window.DPR_BUILD_SOURCES || {}, {
    d4deepdive: {
      name: "d4: D&D Deep Dive", short: "d4", url: null,
      picked: "The d4: D&D Deep Dive builds among the 46 build summaries Adam supplied on 29 Nov 2026 (DND Builds.zip), each from its video.",
    },
  });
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
    // ---------------- 28: The New Bladelock (d4) ----------------
    {
      id: "d4-28-new-bladelock", name: "The New Bladelock (d4)", short: "Bladelock (d4)",
      group: D4, show: false, imported: true, useFeats: true,
      importedFrom: src("d4deepdive", V28, "build_28_the_new_bladelock.md"),
      classes: Object.assign(lv(1, 2, "warlock"), lv(3, 17, "warlock:greatOldOne")),
      // Point buy STR 13, DEX 14, CON 13, INT 8, WIS 8, CHA 15 (26); background + 2 CHA, + 1 CON. WIS 10 in the summary is over 27.
      abilities: { str: 13, dex: 14, con: 14, int: 8, wis: 8, cha: 17 },
      species: { name: "Human" }, originFeat: ["magicInitiate", "alert"], initiateList: "wizard",
      asi: { 4: { feat: "greatWeaponMaster", str: 1 }, 8: { feat: "inspiringLeader", cha: 1 }, 12: { cha: 2 }, 16: { feat: "mageSlayer", dex: 1 } },
      weapon: "greatsword", armor: "leather", invocationFeats: ["tough"],
      invocations: ["pactOfTheBlade", "lessonsOfTheFirstOnes", "fiendishVigor", "thirstingBlade", "eldritchMind", "otherworldlyLeap", "lifedrinker", "devouringBlade", "witchSight"],
      // Great Old One spells (Detect Thoughts, Dissonant Whispers, Phantasmal Force, Tasha's Hideous Laughter, ...) come with the subclass.
      spells: [{ id: "bladeWard", source: "feat", feat: "magicInitiate" }, { id: "trueStrike", source: "feat", feat: "magicInitiate" },
        { id: "shield", arma: true, source: "feat", feat: "magicInitiate" }, "hex", "armorOfAgathys",
        { id: "spiritShroud", minLevel: 5 }, { id: "hungerOfHadar", minLevel: 5 }, { id: "hypnoticPattern", minLevel: 5 }, { id: "counterspell", minLevel: 5 },
        { id: "shadowOfMoil", minLevel: 7 }, { id: "summonAberration", minLevel: 7 }, { id: "dimensionDoor", minLevel: 7 },
        { id: "synapticStatic", minLevel: 9 }, { id: "holdMonster", minLevel: 9 },
        { id: "mentalPrison", arcanum: true }, { id: "forcecage", arcanum: true }, { id: "dominateMonster", arcanum: true }, { id: "foresight", arcanum: true }],
      notes: [
        "Stops at 17, the summary's class line (\"Great Old One Warlock 17, with options through Level 20\"). Its 18-20 options: Visions of Distant Realms or Master of Myriad Forms (18), Boon of Combat Prowess + 1 CHA or Irresistible Offense + 1 STR (19), Eldritch Master (20).",
        "Correction: the scores cost 28 points (STR 13, DEX 14, CON 13, WIS 10, CHA 15); WIS is 8 here to fit (26 points; WIS 9 would spend all 27 for the same − 1).",
        "Correction: Lifedrinker needs Warlock 9 (optionalfeatures.json, XPHB), not 7: Otherworldly Leap (level 9 in the summary) is taken at 7 and Lifedrinker at 9.",
        "Correction: Clairvoyant Combatant's Advantage needs the creature to fail a Wisdom save against the spell DC (class-warlock.json, XPHB); the summary calls it reliable.",
        "Correction: Eldritch Hex (10) makes Hex always prepared and adds Disadvantage on the chosen ability's saves; it doesn't let Hex be cast without a slot.",
        "Correction: Wall of Force isn't on the Warlock list (Wizard only) and Great Old One doesn't give it: left out. Mage Slayer's auto-success covers INT, WIS and CHA saves, not CON.",
        "Lessons of the First Ones takes Tough (invocationFeats, from Warlock 2). Fiendish Vigor (12 temporary HP before fights) and Eldritch Mind are modelled.",
        "Human: Magic Initiate (Wizard: Blade Ward, True Strike, Shield) and Alert, as the summary; Tough is its other Origin option. Level 8: Inspiring Leader (War Caster the alternative). Level 16: Mage Slayer + 1 DEX (+ 1 CON the alternative). Arcana: Mental Prison, Forcecage, Dominate Monster, Foresight (Bubbling Cauldron / True Seeing, Plane Shift, Glibness the alternatives).",
        "Armour: Leather, the Warlock's kit; the summary's medium armour needs Moderately Armored, which it never takes. The summary names no Warlock cantrips beyond Magic Initiate's; none added.",
        "No Weapon Mastery or Fighting Style: a pure Warlock has neither (the summary's Graze is \"if accessed via feat/dip\").",
      ],
    },

    // ---------------- 29: The Faerûn Bladesinger (d4) ----------------
    {
      id: "d4-29-faerun-bladesinger", name: "The Faerûn Bladesinger (d4)", short: "Faerûn Bladesinger (d4)",
      group: D4, show: false, imported: true, useFeats: true,
      importedFrom: src("d4deepdive", V29, "build_29_the_faerun_bladesinger.md"),
      classes: Object.assign({ 1: "fighter" }, lv(2, 3, "wizard"), lv(4, 11, "wizard:bladesinger"), { 12: "fighter" }, lv(13, 17, "wizard:bladesinger")),
      // Point buy STR 8, DEX 15, CON 14, INT 15, WIS 10, CHA 8 (27); background + 2 INT, + 1 DEX.
      abilities: { str: 8, dex: 16, con: 14, int: 17, wis: 10, cha: 8 },
      species: { name: "Elf", lineage: "high" }, originFeat: ["spellfireSpark"],
      asi: { 5: { feat: "dualWielder", dex: 1 }, 9: { int: 2 }, 14: { feat: "warCaster", int: 1 } },
      weapon: "shortsword", offhand: "scimitar", armor: "none", fightingStyle: "twoWeaponFighting", position: "front",
      spells: [{ id: "trueStrike", minLevel: 2 }, { id: "shield", minLevel: 2 }, { id: "absorbElements", minLevel: 2 }, { id: "findFamiliar", minLevel: 2 }, { id: "mageArmor", minLevel: 2 },
        { id: "silveryBarbs", minLevel: 3 }, { id: "protectionFromEvilAndGood", minLevel: 3 },
        { id: "shadowBlade", minLevel: 4 }, { id: "mistyStep", minLevel: 4 }, { id: "mirrorImage", minLevel: 4 },
        { id: "spiritShroud", minLevel: 6 }, { id: "haste", minLevel: 6 }, { id: "fireball", minLevel: 6 }, { id: "counterspell", minLevel: 6 },
        { id: "conjureMinorElementals", minLevel: 8 },
        { id: "steelWindStrike", minLevel: 10 }, { id: "wallOfForce", minLevel: 10 }, { id: "synapticStatic", minLevel: 10 }, { id: "animateObjects", minLevel: 10 },
        { id: "tensersTransformation", minLevel: 13 }, { id: "contingency", minLevel: 13 }, { id: "scatter", minLevel: 13 }, { id: "elminstersEffulgentSpheres", minLevel: 13 }, { id: "disintegrate", minLevel: 13 },
        { id: "boomingBlade", minLevel: 14 },
        { id: "crownOfStars", minLevel: 15 }, { id: "forcecage", minLevel: 15 }, { id: "simulacrum", minLevel: 15 },
        { id: "mindBlank", minLevel: 17 }, { id: "maze", minLevel: 17 }, { id: "antimagicField", minLevel: 17 }],
      notes: [
        "Stops at 17 (Wizard 15 / Fighter 2), the summary's class line; its 18-20 options: Resilient (WIS), Alert or Fey Touched + 1 DEX (18), 9th-level spells (19), Spell Mastery (20). Its Spell Mastery picks (Shield, Misty Step) wouldn't be legal: 2024 Spell Mastery needs spells with a casting time of an action.",
        "Correction: Dual Wielder raises STR or DEX, not INT (feats.json, XPHB): + 1 DEX (17) at 5, so INT is 19 at 9 and 20 at 14. Spellfire Adept (+ 1 INT, needs Spellfire Spark) is the alternative at 5.",
        "Correction: War Caster raises INT, WIS or CHA, not CON or DEX (feats.json, XPHB): + 1 INT at 14.",
        "Correction: Fighter levels give no spell slots, so Wizard 2 (level 3) has only level 1 slots; 2nd-level spells come at Wizard 3 (level 4), as its own level 4 line says.",
        "Correction: the 2024 (Heroes of Faerûn) Bladesong is used INT mod times a day, not PB; Song of Victory (14) is a bonus-action weapon attack after casting an action spell, not + INT to melee damage (class-wizard.json, FRHoF).",
        "Correction: a High Elf gets Prestidigitation, Detect Magic at 3 and Misty Step at 5 (races.json, XPHB); Fey Step is the Eladrin's.",
        "Action Surge can't take the Magic action (XPHB): the level 12 nova is Conjure Minor Elementals with the action, then the Attack action with Action Surge, as its combat loop describes.",
        "Species: High Elf (Human the alternative). Origin feat: Spellfire Spark (Tough, or Magic Initiate (Druid / Cleric) the alternatives).",
        "Shortsword (Vex) and Scimitar (Nick) with Two-Weapon Fighting from Fighter 1. Mage Armor each morning; no armour, for Bladesong. Booming Blade from 14 (named for War Caster opportunity attacks). Prestidigitation (species) and rituals are utility, left out.",
      ],
    },
  ];

  const IMPORTED_SHEETS = [].concat(SHEETS);
  window.DPR_SHEETS.push(...IMPORTED_SHEETS);
  window.DPR_BUILDS.push(...IMPORTED_SHEETS.map(s => window.DPR_CLASSES.expand(s)));
})();

// Import drafts, batch 6 (29 Nov 2026): builds 30-35, all d4: D&D Deep Dive. Drafts only: the lead reviews them before
// they join a builds file. Made from dpr/imports/raw_2026-11-29/build_<n>_*.md under dpr/imports/HELPER_BRIEF.md; every
// correction to the 2024 rules and every alternative the summary offers is in the sheet's notes. Triage: dpr/imports/triage/batch_6.md.
(function () {
  const READ = "2026-11-29";
  const GROUP = "d4: D&D Deep Dive builds";
  // classes from a list of [first level, last level, "class" or "class:sub"] runs.
  const runs = list => Object.fromEntries([].concat(...list.map(([a, b, c]) => Array.from({ length: b - a + 1 }, (_, i) => [a + i, c]))));
  const d4 = (n, slug, name, short, video, summary, extra) => Object.assign({
    id: `d4-${n}-${slug}`, name: `${name} (d4)`, short: `${short} (d4)`, group: GROUP, show: false, imported: true, useFeats: true,
    importedFrom: { source: "d4deepdive", guide: video.title, url: video.url, videos: [video], updated: null, read: READ, summary },
  }, extra);
  const vid = (title, id) => ({ title, id, url: `https://www.youtube.com/watch?v=${id}` });

  const SHEETS = [
    // ---------------- 30: The Pyromancer (Draconic Sorcerer 3 / Lore Bard 17 by 20) ----------------
    d4(30, "pyromancer", "The Pyromancer", "Pyromancer", vid("The Pyromancer: D&D Ep #221", "UAoFydVsSIM"), "build_30_the_pyromancer.md", {
      classes: runs([[1, 2, "sorcerer"], [3, 3, "sorcerer:draconic"], [4, 5, "bard"], [6, 20, "bard:lore"]]),
      species: { name: "Elf", lineage: "high" }, originFeat: ["magicInitiate"], initiateList: "wizard",
      abilities: { str: 8, dex: 14, con: 16, int: 8, wis: 10, cha: 17 },
      asi: { 7: { feat: "elvenAccuracy", cha: 1 }, 11: { cha: 2 }, 15: { feat: "warCaster", wis: 1 }, 19: { feat: "resilient", wis: 1 } }, resilientSave: "wis",
      ours: ["War Caster's + 1 goes to WIS at 15: it can't raise CON (2024: INT, WIS or CHA), and CHA is 20 from 11."],
      metamagic: ["quickenedSpell", "empoweredSpell"], dragonElement: "fire",
      weapon: "dagger", armor: "none", position: "back", castingAbility: "cha",
      // Sorcerer spells keep Innate Sorcery; Bard and feat spells get noOpener (2024: it reaches only Sorcerer spells).
      spells: ["sorcerousBurst", { id: "chromaticOrb", maxLevel: 2 }, "burningHands", "shield", "absorbElements", { id: "scorchingRay", minLevel: 3 },
        { id: "fireBolt", source: "feat", feat: "magicInitiate", noOpener: true }, { id: "findFamiliar", arma: true, source: "feat", feat: "magicInitiate" },
        { id: "healingWord", minLevel: 4 }, { id: "dissonantWhispers", minLevel: 4, noOpener: true },
        { id: "hypnoticPattern", minLevel: 8, noOpener: true }, { id: "slow", minLevel: 8, noOpener: true },
        { id: "spiritGuardians", minLevel: 9, noOpener: true }, { id: "counterspell", minLevel: 9, maxLevel: 9 }, { id: "conjureMinorElementals", minLevel: 10 },
        { id: "greaterInvisibility", minLevel: 10 }, { id: "synapticStatic", minLevel: 12, noOpener: true }, { id: "wallOfForce", minLevel: 13 },
        { id: "ottosIrresistibleDance", minLevel: 14, noOpener: true }, { id: "forcecage", minLevel: 16 }],
      notes: [
        "2024 Magical Discoveries (Bard 6) takes only spells of a level the Bard table has slots for (3rd at Bard 6): Conjure Minor Elementals (4th) can't come at 9. Taken as Spirit Guardians and Counterspell at 9, Counterspell swapped for Conjure Minor Elementals at 10 (Bard 7; the feature lets one be replaced each Bard level).",
        "2024 One Spell with a Spell Slot per Turn: Conjure Minor Elementals and a Quickened Scorching Ray can't both take slots on one turn, nor two Scorching Rays. Quickened goes on a cantrip (Sorcerous Burst, Fire Bolt) on a slotted turn; the engine enforces the rule.",
        "Innate Sorcery gives Advantage and + 1 DC to Sorcerer spells only (XPHB): Scorching Ray, Chromatic Orb, Sorcerous Burst and Burning Hands are Sorcerer spells here; Bard and Magic Initiate spells are marked noOpener.",
        "Draconic Spells (XPHB) are Alter Self, Chromatic Orb, Command and Dragon's Breath at 3; Scorching Ray is the Sorcerer's own list, not a Draconic spell. Chromatic Orb comes with the subclass from 3.",
        "No Song of Rest in 2024 (level 12): Bard 9 gives Expertise only.",
        "Magic Initiate (Wizard): Find Familiar and Fire Bolt (its second cantrip isn't named); Shield is prepared as a Sorcerer spell. Origin feat alternative: Alert.",
        "Alternatives not taken: Wood Elf; Gold Dragon (fire either way); Transmuted Spell in place of Empowered; Fireball in place of Counterspell at 9; Elemental Adept (Fire) at 15; Fey Touched at 19. Background Sage or Wayfarer (+2 CHA / +1 CON).",
        "Left out: rituals and utility (Detect Magic, Misty Step, Dimension Door, Polymorph, Plant Growth, Mass Suggestion, Heroes' Feast, Contingency, Tasha's Bubbling Cauldron, Simulacrum, Plane Shift, Crown of Stars, Mind Blank, Maze, Wish, Foresight, True Polymorph); Animate Objects. Ruby of the War Mage is a focus only.",
      ] }),

    // ---------------- 31: The Knight of Whispers (Devotion Paladin 13 / Whispers Bard 6 / Warlock 1 by 20) ----------------
    d4(31, "knight-of-whispers", "The Knight of Whispers", "Knight of Whispers", vid("The Knight of Whispers: D&D Ep #202", "q7DLPBcxdo0"), "build_31_the_knight_of_whispers.md", {
      classes: runs([[1, 1, "paladin"], [2, 2, "warlock"], [3, 3, "paladin"], [4, 9, "paladin:devotion"], [10, 11, "bard"], [12, 13, "bard:whispers"],
        [14, 17, "paladin:devotion"], [18, 19, "bard:whispers"], [20, 20, "paladin:devotion"]]),
      species: { name: "Elf", lineage: "high" }, originFeat: ["alert"],
      abilities: { str: 13, dex: 10, con: 14, int: 8, wis: 12, cha: 17 },
      asi: { 5: { feat: "elvenAccuracy", cha: 1 }, 9: { feat: "greatWeaponMaster", str: 1 }, 13: { cha: 2 }, 17: { feat: "mageSlayer", str: 1 } },
      invocations: ["pactOfTheBlade"], fightingStyle: "defense",
      weapon: "greatsword", armor: "plate", castingAbility: "cha",
      // Divine Smite comes with Paladin's Smite (Paladin 2) and Find Steed with Faithful Steed (Paladin 5); oath spells with the subclass.
      spells: [{ id: "eldritchBlast", minLevel: 2 }, { id: "hex", minLevel: 2 }, { id: "armorOfAgathys", minLevel: 2 },
        { id: "shiningSmite", minLevel: 6 }, { id: "healingWord", minLevel: 10 }, { id: "dissonantWhispers", minLevel: 10 },
        { id: "blindingSmite", minLevel: 14 }, { id: "crusadersMantle", minLevel: 14 }, { id: "staggeringSmite", minLevel: 20 }],
      notes: [
        "Mage Slayer (2024) raises STR or DEX, not CON: taken at 17 with + 1 STR (14 → 15). Inspiring Leader, the alternative, raises WIS or CHA.",
        "Pact of the Blade bonds one weapon at a time: the Greatsword (Graze). The Maul (Topple) is the other mastery, but swapping the pact weapon mid-fight takes a bonus action, so it isn't encoded.",
        "Banishing Smite is a level 5 Paladin spell (Paladin 17): this build (Paladin 12 at 19, 13 at 20) never prepares it, whatever its slots.",
        "Slots: from 18 (Paladin 12 + Bard 5 = caster level 11) it has 6th-level slots, not the summary's 5th at 19.",
        "Plate (the summary's 19 AC with Defense) all day; below STR 15 (until 17) its speed is 10 ft less, which the simulator doesn't count.",
        "Point buy as given spends 26 of 27 points (WIS 11 base).",
        "Alternatives not taken: Wood Elf; Tough or Magic Initiate (Wizard) for Shield and True Strike as the Origin feat; Great Weapon Fighting in place of Defense; Medium armour with DEX 14 / WIS 10; Inspiring Leader at 17. Background Noble or custom (+2 CHA / +1 WIS).",
        "Left out: utility spells (Lesser Restoration, Revivify, Death Ward, Find Greater Steed); Find Steed comes with Faithful Steed.",
      ] }),

    // ---------------- 32: The Arcane Sniper (Arcane Trickster Rogue 18 / Sorcerer 2 by 20) ----------------
    d4(32, "arcane-sniper", "The Arcane Sniper", "Arcane Sniper", vid("The Arcane Sniper: D&D Ep #214", "PCy1vBY7IVc"), "build_32_the_arcane_sniper.md", {
      classes: runs([[1, 2, "rogue"], [3, 8, "rogue:arcaneTrickster"], [9, 10, "sorcerer"], [11, 20, "rogue:arcaneTrickster"]]),
      species: { name: "Elf", lineage: "high" }, originFeat: ["magicInitiate"], initiateList: "wizard",
      abilities: { str: 8, dex: 16, con: 12, int: 17, wis: 8, cha: 13 },
      asi: { 4: { feat: "elvenAccuracy", int: 1 }, 8: { int: 2 }, 12: { feat: "sharpshooter", dex: 1 }, 14: { feat: "mageSlayer", dex: 1 }, 18: { feat: "skulker", dex: 1 } },
      metamagic: ["quickenedSpell", "subtleSpell"],
      weapon: "shortbow", armor: "studdedLeather", position: "back", castingAbility: "int",
      ours: ["A Shortbow (Vex) in place of the Light Crossbow (Slow in 2024): the build is written around Vex chaining its attacks."],
      spells: [{ id: "trueStrike", source: "feat", feat: "magicInitiate", noOpener: true }, { id: "findFamiliar", arma: true, source: "feat", feat: "magicInitiate" },
        { id: "shield", minLevel: 3 }, { id: "silveryBarbs", minLevel: 3 }, { id: "holdPerson", minLevel: 11 }, { id: "hypnoticPattern", minLevel: 15 }],
      notes: [
        "Point buy as given (DEX 15, CON 14, INT 15, CHA 13 base) costs 32, over 27: CON 14 → 12 and WIS 10 → 8 bring it to 27, keeping DEX 16, INT 17 and the CHA 13 the Sorcerer multiclass needs.",
        "Innate Sorcery gives Advantage to Sorcerer spells only, and a multiclass spell uses its own class's ability (XPHB multiclassing): an INT True Strike (Magic Initiate or Arcane Trickster) gets no Advantage from it; a CHA True Strike learned as a Sorcerer cantrip would, at CHA + 1. Encoded as the INT True Strike with noOpener.",
        "The Light Crossbow's 2024 mastery is Slow, not Vex (the Shortbow, Hand Crossbow and Rapier have Vex). Kept the summary's Light Crossbow.",
        "Versatile Trickster (2024) lets a Trip Cunning Strike also hit a second creature near the Mage Hand; it no longer gives Advantage.",
        "Hypnotic Pattern (3rd) needs Rogue 13 as an Arcane Trickster (single-class table), so from 15; Hold Person from 11 as the summary's Magical Ambush example.",
        "The Ready-a-second-True-Strike off-turn Sneak Attack isn't modelled (no Ready action): the simulator gives one Sneak Attack a round.",
        "Magic Initiate (Wizard): True Strike and Find Familiar (its second cantrip isn't named); Shield, Silvery Barbs and Disguise Self prepared as Arcane Trickster spells. Origin feat alternative: Alert.",
        "Alternatives not taken: Wood Elf; Resilient (WIS) at 14; Shortbow or Rapier. Background Sage or Criminal (+2 INT / +1 DEX).",
        "Left out: utility (Mage Hand, Disguise Self, Find Familiar's Help).",
      ] }),

    // ---------------- 33: The Holy Blade (Assassin Rogue 15 / War Cleric 5 by 20) ----------------
    d4(33, "holy-blade", "The Holy Blade", "Holy Blade", vid("The Holy Blade: D&D Ep #199", "RWi0aY2u0CI"), "build_33_the_holy_blade.md", {
      classes: runs([[1, 2, "rogue"], [3, 3, "rogue:assassin"], [4, 5, "cleric"], [6, 7, "cleric:war"], [8, 19, "rogue:assassin"], [20, 20, "cleric:war"]]),
      species: { name: "Human" }, originFeat: ["alert", "magicInitiate"], initiateList: "wizard",
      abilities: { str: 8, dex: 17, con: 14, int: 8, wis: 16, cha: 8 },
      asi: { 7: { feat: "mageSlayer", dex: 1 }, 8: { dex: 2 }, 12: { feat: "sentinel", str: 1 }, 14: { feat: "feyTouched", wis: 1 }, 16: { feat: "tough" } },
      divineOrder: "thaumaturge",
      weapon: "rapier", shield: true, armor: "halfPlate", castingAbility: "wis",
      // War domain spells (Guiding Bolt, Magic Weapon, Shield of Faith, Spiritual Weapon; Spirit Guardians at Cleric 5) come with the subclass.
      spells: [{ id: "trueStrike", source: "feat", feat: "magicInitiate" }, { id: "boomingBlade", source: "feat", feat: "magicInitiate" },
        { id: "shield", arma: true, source: "feat", feat: "magicInitiate" },
        { id: "bless", minLevel: 4 }, { id: "healingWord", minLevel: 4 }, { id: "shieldOfFaith", minLevel: 4, maxLevel: 5 },
        { id: "hex", arma: true, source: "feat", feat: "feyTouched", minLevel: 14 }, { id: "massHealingWord", minLevel: 20 }],
      notes: [
        "Sentinel (2024) raises STR or DEX, not WIS: taken at 12 with + 1 STR (DEX is already 20). So WIS is 16 → 17 at 14 (Fey Touched), not 18, and War Priest stays at 3 uses a short rest.",
        "Tough (16) gives no ability increase in 2024 (the summary's + 1 CON is Resilient's); Tough taken, CON stays 14.",
        "Mage Slayer's Guarded Mind turns a failed INT, WIS or CHA save into a success, not CON.",
        "True Strike uses the spellcasting ability (XPHB): WIS here (Magic Initiate's ability is chosen from INT / WIS / CHA), not DEX.",
        "The Ready-a-True-Strike off-turn Sneak Attack isn't modelled (no Ready action): one Sneak Attack a round, with War Priest's bonus-action attack.",
        "Point buy as given spends 25 of 27 points.",
        "Alternatives not taken: a plain + 1 DEX at 7 (as a half ASI it would be + 2 DEX or + 1 / + 1); War Caster (+ 1 WIS) at 12; Resilient (CON) at 16; Silvery Barbs from Fey Touched; Scimitar or Dagger (Nick) backup. Background Wayfarer or Guard (+2 DEX / +1 WIS).",
        "Left out: utility (Guidance, Aid, Lesser Restoration, Revivify, Misty Step).",
      ] }),

    // ---------------- 34: The Elemental Monk (Elements Monk 15 / Land Druid 4 / Fighter 1 by 20) ----------------
    d4(34, "elemental-monk", "The Elemental Monk", "Elemental Monk", vid("The Elemental Monk: D&D Ep #182", "0y2Nr3xsrN4"), "build_34_the_elemental_monk.md", {
      classes: runs([[1, 1, "monk"], [2, 2, "fighter"], [3, 3, "monk"], [4, 6, "monk:elements"], [7, 8, "druid"], [9, 9, "druid:land"],
        [10, 16, "monk:elements"], [17, 17, "druid:land"], [18, 20, "monk:elements"]]),
      species: { name: "Goliath", giant: "cloud" }, originFeat: ["tavernBrawler"],
      abilities: { str: 8, dex: 17, con: 14, int: 8, wis: 16, cha: 8 },
      asi: { 5: { feat: "grappler", dex: 1 }, 12: { feat: "charger", dex: 1 }, 16: { wis: 2 }, 17: { feat: "speedy", con: 1 } },
      fightingStyle: "unarmedFighting", primalOrder: "magician", landType: "arid",
      outsideModel: "Pushing and grappling creatures through Spike Growth needs positions.",
      ours: ["Unarmed Fighting as the Fighter dip's style: Two-Weapon Fighting needs an off-hand weapon, and the build fights unarmed."],
      weapon: "unarmed", armor: "none", castingAbility: "wis",
      spells: [{ id: "entangle", minLevel: 7 }, { id: "healingWord", minLevel: 7 }, { id: "goodberry", minLevel: 7 }, { id: "spikeGrowth", minLevel: 9 }],
      notes: [
        "Speedy (2024) raises DEX or CON, not WIS: taken at 17 with + 1 CON (DEX is 20).",
        "Elemental Attunement (XPHB) costs 1 Focus at the start of the turn (no bonus action); Elemental Burst costs 2 Focus, 120 ft range, three Martial Arts dice.",
        "Grappler's Punch and Grab still lets the target save against the grapple (DEX-based DC for a Monk); it isn't automatic.",
        "Unarmed Strikes as the weapon (Grappler, Tavern Brawler and Elemental Attunement need them). The Fighter dip's Nick attack (Scimitar and Dagger) can't be encoded alongside unarmed strikes, so Two-Weapon Fighting has no effect here.",
        "Circle of the Land: Arid, the first the summary names (it can change each long rest). Web is Tropical and Fireball needs Druid 5, so neither comes here.",
        "The Spike Growth grapple-drag loop isn't modelled: Spike Growth counts once, in round 1, as creatures walk in.",
        "Point buy as given spends 25 of 27 points.",
        "Alternatives not taken: Hill's Tumble Goliath, or Human (Tavern Brawler and Alert); a + 2 WIS ASI at 17 in place of Speedy. Background Sailor or Guide (+2 DEX / +1 WIS).",
        "Left out: utility (Jump, Longstrider, Pass without Trace, Wild Companion's owl).",
      ] }),

    // ---------------- 35: The Full-Metal Abjurist (Abjurer Wizard 12 / Armorer Artificer 7 / Warlock 1 by 20) ----------------
    d4(35, "full-metal-abjurist", "The Full-Metal Abjurist", "Full-Metal Abjurist", vid("The Full-Metal Abjurist: D&D Ep #210", "uuZt1tJYVYk"), "build_35_the_full_metal_abjurist.md", {
      classes: runs([[1, 2, "artificer"], [3, 3, "artificer:armorer"], [4, 4, "warlock"], [5, 6, "wizard"], [7, 8, "wizard:abjurer"], [9, 10, "artificer:armorer"],
        [11, 16, "wizard:abjurer"], [17, 18, "artificer:armorer"], [19, 20, "wizard:abjurer"]]),
      species: { name: "Shadar-kai" }, originFeat: ["tough"],
      abilities: { str: 8, dex: 10, con: 16, int: 17, wis: 10, cha: 13 },
      asi: { 8: { feat: "heavyArmorMaster", con: 1 }, 9: { feat: "warCaster", int: 1 }, 14: { int: 2 }, 20: { feat: "resilient", wis: 1 } }, resilientSave: "wis",
      invocations: ["armorOfShadows"], replicate: ["armor", "repulsionShield"],
      weapon: "thunderPulse", armor: "plate", shield: true, castingAbility: "int",
      // Armorer spells come with the subclass.
      spells: ["absorbElements", "cureWounds", "faerieFire", { id: "armorOfAgathys", minLevel: 4 }, { id: "shield", minLevel: 5 }, { id: "protectionFromEvilAndGood", minLevel: 5 },
        { id: "web", minLevel: 10 }, { id: "heatMetal", minLevel: 10 }, { id: "counterspell", minLevel: 11 }, { id: "dispelMagic", minLevel: 11 },
        { id: "hypnoticPattern", minLevel: 11 }, { id: "sleetStorm", minLevel: 11 }, { id: "banishment", minLevel: 13 }, { id: "fireShield", minLevel: 13 },
        { id: "wallOfFire", minLevel: 13 }, { id: "wallOfForce", minLevel: 15 }, { id: "synapticStatic", minLevel: 15 }, { id: "bigbysHand", minLevel: 15 },
        { id: "globeOfInvulnerability", minLevel: 19 }],
      notes: [
        "Point buy as given (DEX 12, CON 15, INT 15, CHA 13 base) costs 29, over 27: DEX 12 → 10 (heavy armour makes it idle).",
        "Slots: the 2025 Artificer counts half its levels rounded up. At 11 (Artificer 5 + Wizard 5 = caster level 8) the top slot is 4th, not 5th (Armor of Agathys 20, not 25); at 15 (caster level 12) 6th, not 7th; at 17 (13) 7th; at 19 (15) 8th, as the summary says.",
        "Arcane Ward (XPHB) is created and recharged only by Abjuration spells cast with a spell slot (or a bonus action spending a slot): ritual Alarm and Armor of Shadows' slotless Mage Armor don't refill it. Mage Armor also needs the target unarmoured.",
        "Guardian (EFA): the weapon is Thunder Pulse (the summary's Thunder Gauntlets are the 2020 name); its Disadvantage lasts until the start of the Armorer's next turn. Defensive Field is a bonus action only while Bloodied, with no daily limit (not PB a day).",
        "Replicate Magic Item (EFA): +1 Armor is a level 6 plan, so it comes at Artificer 6 (17), not 2; +1 Weapon can't go on Thunder Pulse (an armour feature, not a weapon item). Repulsion Shield (a level 6 plan) is replicated beside the +1 Armor; Cloak of Protection (Uncommon wondrous) needs Artificer 10, and Radiant Weapon is a 2020 infusion with no 2025 plan.",
        "Artificer 6 is Magic Item Tinker in 2025, not Tool Expertise.",
        "Spell Breaker (XPHB) casts Dispel Magic as a bonus action; Counterspell stays a reaction.",
        "Heavy armour needs Armorer 3: levels 1 and 2 can't wear the Plate the sheet lists.",
        "Layers: the Arcane Ward isn't temporary HP, so it stacks with Armor of Agathys (the ward takes damage first); Defensive Field's temporary HP and Agathys's don't stack (the larger stays).",
        "Alternatives not taken: Magic Initiate (Cleric or Druid) for Guidance and Healing Word; Fiendish Vigor (needs Warlock 2). Background Sage or Guard (+2 INT / +1 CON).",
        "Left out: utility (Sanctuary, Find Familiar, Alarm, Aid, Vortex Warp, Glyph of Warding, Dimension Door, Planar Binding, Contingency, Scatter); Booming Blade (no class names it as a cantrip).",
      ] }),
  ];

  const IMPORTED_SHEETS = [].concat(SHEETS);
  window.DPR_SHEETS.push(...IMPORTED_SHEETS);
  window.DPR_BUILDS.push(...IMPORTED_SHEETS.map(s => window.DPR_CLASSES.expand(s)));
})();

// Import drafts, batch 7 (29 Nov 2026): builds 36-41, all d4: D&D Deep Dive. Drafted from the summaries in
// dpr/imports/raw_2026-11-29/ under HELPER_BRIEF.md; the triage note is dpr/imports/triage/batch_7.md.
// Each summary gives a level-by-level plan to 20, so every sheet runs to 20 (the "Class & Subclass" line is the level 17 benchmark).
// Primary picks are taken where a summary offers "or"; the others are in notes. Rules corrections are in notes too.
(function () {
  const READ = "2026-11-29";
  const levels = (from, to, cls) => Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, cls]));
  const entry = (name, from, status, note, kind) => ({ name, kind: kind || "notInLibrary", from, status, note: note || "" });
  const D4 = (n, slug, file, guide, vid, extra) => Object.assign({
    id: `d4-${n}-${slug}`, group: "d4: D&D Deep Dive builds", show: false, imported: true, useFeats: true,
    importedFrom: { source: "d4deepdive", guide, url: `https://www.youtube.com/watch?v=${vid}`, videos: [{ title: guide, id: vid, url: `https://www.youtube.com/watch?v=${vid}` }],
      updated: null, read: READ, summary: file },
  }, extra);

  const SHEETS = [
    // ---------------- 36: The Ultimate Healer 2.0 ----------------
    D4(36, "ultimate-healer", "build_36_the_ultimate_healer_2_0.md", "The Ultimate Healer 2.0: D&D Ep #189", "XgdEFXCJEnw", {
      name: "The Ultimate Healer 2.0 (d4)", short: "Ultimate Healer (d4)",
      classes: Object.assign(levels(1, 6, "cleric"), { 3: "cleric:life" }, levels(7, 9, "druid"), { 9: "druid:stars" }, levels(10, 20, "cleric")),
      species: { name: "Aasimar" }, originFeat: ["healer"],
      // Point buy 8/14/15/8/15/8 (25 points), +2 WIS +1 CON.
      abilities: { str: 8, dex: 14, con: 16, int: 8, wis: 17, cha: 8 },
      asi: { 4: { feat: "warCaster", wis: 1 }, 11: { wis: 2 }, 15: { feat: "resilient", con: 1 }, 19: { feat: "tough" } }, resilientSave: "con",
      weapon: "quarterstaff", armor: "halfPlate", shield: true,
      divineOrder: "thaumaturge", primalOrder: "magician", blessedStrikes: "potentSpellcasting", starryForm: "chalice",
      spells: ["tollTheDead", "sacredFlame", "cureWounds", "healingWord", "bless", "command",
        { id: "beaconOfHope", minLevel: 5 }, { id: "auraOfVitality", minLevel: 5 }, { id: "spiritGuardians", minLevel: 5 },
        { id: "starryWisp", minLevel: 7 }, { id: "goodberry", minLevel: 7 }, { id: "absorbElements", minLevel: 7 }, { id: "entangle", minLevel: 7 }, { id: "faerieFire", minLevel: 7 },
        { id: "guidingBolt", minLevel: 9 }, { id: "banishment", minLevel: 10 }, { id: "summonCelestial", minLevel: 12 }, { id: "heal", minLevel: 14 },
        { id: "regenerate", minLevel: 16 }, { id: "conjureCelestial", minLevel: 16 }, { id: "holyAura", minLevel: 18 }, { id: "massHeal", minLevel: 20 }],
      notes: [
        "Species: Aasimar (primary); Human (Magic Initiate (Druid) + Alert) is the alternative. Origin feat Healer (primary); Magic Initiate (Wizard) is the alternative.",
        "Weapon: Quarterstaff. The summary's Warhammer is a Martial weapon, and a Thaumaturge Cleric/Druid has Simple weapons only. Half Plate + Shield (AC 19); the summary's 15 STR + Plate variant isn't taken.",
        "Level 4: War Caster (primary); Fey-Touched is the alternative. Level 15: Resilient (CON) (primary); Inspiring Leader is the alternative (it raises WIS or CHA, not CON as the summary says).",
        "Level 19: Tough (primary; Alert the alternative). Neither raises CON: they are Origin feats with no ability increase, so CON stays 17, not 18.",
        "Blessed Strikes (Cleric 7) isn't named: Potent Spellcasting is taken, as the build lives on cantrips. The summary's Improved Blessed Strikes mixes the two options (2d8 is Divine Strike's; temporary HP is Potent Spellcasting's).",
        "2024 corrections: Disciple of Life adds its 2 + slot level only on the turn the spell is cast, so Aura of Vitality's later pulses and Goodberry's berries don't get it. Aura of Vitality heals at the start of each of the caster's turns, no bonus action. Star Map's free Guiding Bolts are WIS-mod times a day, not PB. Chalice needs a spell cast with a slot. Cosmic Omen is Stars Druid 6: this build stops at Druid 3, so it never has it.",
        "Cleric 1 prepares 4 spells: Sanctuary (the summary's fifth) is left out. Utility and out-of-combat spells are left out: Guidance, Sanctuary, Revivify, Greater Restoration, Heroes' Feast, Resurrection, Temple of the Gods, Antimagic Field, True Resurrection. Wild Companion (Find Familiar) isn't listed.",
      ],
    }),

    // ---------------- 37: Malice in Chains ----------------
    D4(37, "malice-in-chains", "build_37_malice_in_chains.md", "Malice in Chains: D&D Build #259", "dUOMg5hNiLw", {
      name: "Malice in Chains (d4)", short: "Malice in Chains (d4)",
      classes: Object.assign(levels(1, 6, "monk"), { 3: "monk:mercy" }, levels(7, 10, "barbarian"), { 9: "barbarian:wildHeart" }, levels(11, 20, "monk")),
      species: { name: "Goliath", giant: "stone" }, originFeat: ["tavernBrawler"],
      // Point buy 13/15/12/8/15/8 (27), +2 DEX +1 WIS. The summary's 13/15/14/8/15/8 costs 30.
      abilities: { str: 13, dex: 17, con: 12, int: 8, wis: 16, cha: 8 },
      asi: { 4: { feat: "grappler", dex: 1 }, 10: { feat: "streetJustice", dex: 1 }, 12: { feat: "mageSlayer", dex: 1 }, 16: { wis: 2 }, 20: { feat: "resilient", wis: 1 } }, resilientSave: "wis",
      weapon: "unarmed", armor: "none", rageOfTheWilds: "bear",
      outsideModel: "Binding grappled creatures in chains (a Utilize action and a check, Restrained while bound) isn't modelled.",
      custom: [entry("Chains, Manacles and Rope (binding)", "XPHB adventuring gear", "none", "Utilize action: DC 13 STR (Athletics) check on a Grappled, Incapacitated or Restrained creature; Restrained while bound. Not modelled.", "otherBook")],
      notes: [
        "Ability scores: the summary's point buy (13/15/14/8/15/8) costs 30 of 27 points. CON is lowered to 12 (base) to keep DEX 17, WIS 16 and the STR 13 the Barbarian multiclass needs.",
        "Species: Goliath, Stone giant (the first of the three ancestries named); Hill and Cloud are the alternatives, and Human (Tavern Brawler + Alert) is the alternative species.",
        "Feats: Grappler at 4 (+1 DEX, 18) and Street Justice at 10 (+1 DEX, 19, not 20 as the summary says). At 12 the summary's primary is Street Justice again, which can't be taken twice: its alternative Mage Slayer is taken, +1 DEX (20). Mage Slayer and Street Justice raise STR or DEX only, never WIS. Not taken: the summary's variant of an ASI (+2 DEX) at 10 with Street Justice at 12.",
        "Level 16: +2 WIS (16 to 18, not 19, after the CON-for-points fix leaves WIS at 16; the summary's 17 assumed a WIS feat at 12). Level 20: Resilient (WIS) (primary; Boon of Dimensional Travel the alternative), WIS 19. Resilient (WIS) adds nothing to saves after Disciplined Survivor (Monk 14).",
        "2024 corrections: Grappler's Punch and Grab still gives a STR or DEX save against the grapple (DC 8 + PB + DEX for a Monk), it isn't automatic. A Chain needs a DC 13 STR (Athletics) check to wrap; escaping is DC 18 DEX (Acrobatics), bursting DC 20 STR (Athletics) (the summary swaps them). Stunning Strike's success rider (half speed, Advantage on the next attack) is Monk 5, not 9.",
        "2024 corrections: Bear's resistance is to every type except Force, Necrotic, Psychic and Radiant. Reckless Attack and Rage's damage work only with Strength attacks, so a DEX Monk gets neither (Rage still gives resistance). Primal Knowledge lets checks use STR while raging, not WIS. Flurry of Healing and Harm's free Hand of Harm is WIS-mod times a day, not every Flurry, and Hand of Harm stays once a turn. Deflect Energy (Monk 13) works against attack rolls only, not saves or breath weapons. Heightened Focus doesn't add to Hand of Healing.",
        "Weapon Masteries (Barbarian): Nick and Topple are named but the build fights with Unarmed Strikes, which take no mastery; the sheet uses Unarmed Strikes only.",
      ],
    }),

    // ---------------- 38: The Shadow Singer ----------------
    D4(38, "shadow-singer", "build_38_the_shadow_singer.md", "The Shadow Singer: D&D Build #260", "YJ1xxEMhBhA", {
      name: "The Shadow Singer (d4)", short: "Shadow Singer (d4)",
      // College of Spirits (RHW) at Bard 3 (level 6).
      classes: Object.assign(levels(1, 3, "sorcerer"), { 3: "sorcerer:shadow" }, levels(4, 5, "bard"), levels(6, 14, "bard:spirits"), levels(15, 17, "sorcerer"), levels(18, 20, "bard:spirits")),
      species: { name: "Goblin" }, originFeat: ["magicInitiate"], initiateList: "wizard",
      // Point buy 8/14/15/8/10/15 (27), +2 CHA +1 CON.
      abilities: { str: 8, dex: 14, con: 16, int: 8, wis: 10, cha: 17 },
      asi: { 7: { feat: "warCaster", cha: 1 }, 11: { cha: 2 }, 15: { feat: "moderatelyArmored", dex: 1 }, 18: { feat: "resilient", wis: 1 } }, resilientSave: "wis",
      weapon: "dagger", armor: "studdedLeather", position: "front", metamagic: ["quickenedSpell", "subtleSpell"], castingAbility: "cha",
      gear: [{ from: 15, armor: "halfPlate" }],
      ours: ["A Dagger in place of the Rapier: neither Sorcerer (its first class) nor the 2024 Bard gives Martial weapons, and College of Spirits doesn't either."],
      spells: ["mindSliver", { id: "tollTheDead", source: "feat", feat: "magicInitiate" }, { id: "shield", arma: true, source: "feat", feat: "magicInitiate" }, "absorbElements",
        { id: "sleep", minLevel: 2 }, { id: "web", minLevel: 3 }, { id: "phantasmalForce", minLevel: 3 },
        { id: "viciousMockery", minLevel: 4 }, { id: "healingWord", minLevel: 4 }, { id: "command", minLevel: 4 }, { id: "dissonantWhispers", minLevel: 4 },
        { id: "hypnoticPattern", minLevel: 8 }, { id: "slow", minLevel: 8 },
        { id: "greaterInvisibility", minLevel: 10 }, { id: "polymorph", minLevel: 10 },
        { id: "synapticStatic", minLevel: 12 }, { id: "animateObjects", minLevel: 12 }, { id: "massCureWounds", minLevel: 12 },
        { id: "wallOfForce", minLevel: 13 }, { id: "massSuggestion", minLevel: 14 }, { id: "ottosIrresistibleDance", minLevel: 14 },
        { id: "counterspell", minLevel: 16 }, { id: "fireball", minLevel: 16 }, { id: "fear", minLevel: 16 }, { id: "forcecage", minLevel: 19 }],
      notes: [
        "College of Spirits (RHW, the newest printing) from Bard 3 (level 6): its spirits, Power from Beyond and the free Spirit Guardians are modelled (import C1).",
        "2024 (RHW) corrections: Spirits from Beyond channels a spirit when you give Bardic Inspiration with a bonus action, but unleashing it is a Magic action, not a free rider. Spirits 6 has no Magical Discoveries: Counterspell and Fireball wait for Sorcerer 5 (level 16). Empowered Channeling's Cover is once a short rest. Eyes of the Dark gives Darkvision 120 / Blindsight 10 and sight through your own Darkness spells (Darkness is always prepared); it doesn't cast Darkness for 2 Sorcery Points. Beasts of Ill Omen is Summon Beast for 3 Sorcery Points.",
        "Contingency and Tasha's Bubbling Cauldron are 6th level: not at Bard 10 (level 13). Left out as utility, with Misty Step, Plant Growth, Dimension Door, Heroes' Feast, Contingency, Simulacrum, Plane Shift and Guidance.",
        "Sorcerer 1 prepares 2 spells: Shield (Magic Initiate) plus Absorb Elements; Sleep joins at Sorcerer 2. Magic Initiate (Wizard) gives Toll the Dead and Shield; Mind Sliver is a Sorcerer cantrip. Tough is the alternative Origin feat.",
        "Armour: Sorcerer 1-3 has no armour training; Bard (4) gives light armour, Moderately Armored (15) medium armour only (2024: no shields; the summary's Shield needs Lightly Armored or a class). Studded Leather to 14 (AC 14), then Half Plate (AC 17) from 15 (sheet.gear). Level 15: Moderately Armored (primary); Inspiring Leader is the alternative.",
        "Metamagic: Quickened and Subtle (the level 2 picks); Transmuted is named in the concept only.",
      ],
    }),

    // ---------------- 39: The New Valor Bard ----------------
    D4(39, "new-valor-bard", "build_39_the_new_valor_bard.md", "The New Valor Bard! D&D Ep. #180", "9YeX0vLQBQQ", {
      name: "The New Valor Bard (d4)", short: "New Valor Bard (d4)",
      classes: Object.assign({ 1: "fighter" }, levels(2, 7, "bard"), { 4: "bard:valor" }, levels(8, 9, "warlock"), levels(10, 20, "bard")),
      species: { name: "Halfling" }, originFeat: ["alert"],
      // Point buy 8/15/14/8/10/15 (27), +2 CHA +1 DEX.
      abilities: { str: 8, dex: 16, con: 14, int: 8, wis: 10, cha: 17 },
      asi: { 5: { feat: "dualWielder", dex: 1 }, 11: { cha: 2 }, 15: { feat: "warCaster", cha: 1 }, 19: { dex: 2 } },
      weapon: "shortsword", offhand: "scimitar", armor: "halfPlate", fightingStyle: "twoWeaponFighting",
      invocations: ["pactOfTheBlade", "agonizingBlast", "repellingBlast"], castingAbility: "cha",
      spells: [{ id: "trueStrike", minLevel: 2 }, { id: "healingWord", minLevel: 2 }, { id: "command", minLevel: 2 }, { id: "dissonantWhispers", minLevel: 2 },
        { id: "hypnoticPattern", minLevel: 6 }, { id: "slow", minLevel: 6 },
        { id: "eldritchBlast", minLevel: 8 }, { id: "boomingBlade", minLevel: 8 }, { id: "hex", minLevel: 8 },
        { id: "fountOfMoonlight", minLevel: 10 }, { id: "greaterInvisibility", minLevel: 10 },
        { id: "synapticStatic", minLevel: 12 }, { id: "animateObjects", minLevel: 12 }, { id: "massCureWounds", minLevel: 12 },
        { id: "conjureMinorElementals", minLevel: 13 }, { id: "spiritGuardians", minLevel: 13 }, { id: "wallOfForce", minLevel: 13 },
        { id: "massSuggestion", minLevel: 14 }, { id: "forcecage", minLevel: 16 }, { id: "crownOfStars", minLevel: 16 },
        { id: "maze", minLevel: 18 }, { id: "foresight", minLevel: 20 }, { id: "truePolymorph", minLevel: 20 }],
      notes: [
        "Last level 20 is Bard 17 / Warlock 2 / Fighter 1 (the summary's class line, Bard 14, is level 17).",
        "Fountain of Moonlight is the 2024 spell Fount of Moonlight (XPHB, Bard 4th level). Booming Blade isn't a Bard spell: it's a Warlock cantrip here from level 8; True Strike (Bard) is the cantrip for the Valor swap at level 7.",
        "2024 corrections: Dual Wielder gives no +1 AC (that was 2014): AC is Half Plate 15 + 2 = 17, not 18-19. Conjure Minor Elementals rises by 2d8 a slot level above 4th (4d8 at 5th, 6d8 at 6th, 8d8 at 7th), more than the summary's +1d8. It adds only to the caster's own attacks.",
        "Level 19: the summary's +2 CHA is past 20 (CHA reaches 20 at 15), so the ASI goes to DEX (+2, 19). Mage Slayer (+1 DEX) is the alternative not taken. Level 11: +2 CHA (primary); +1 CHA / +1 DEX is the alternative. Level 15: War Caster +1 CHA (primary; +1 DEX the alternative).",
        "Warlock 1: Pact of the Blade (primary), with Eldritch Mind the alternative; Warlock 2: Agonizing Blast and Repelling Blast. Tough is the alternative Origin feat; Wayfarer the alternative background.",
        "Utility left out: Plant Growth, Dimension Door, Tasha's Bubbling Cauldron, Heroes' Feast, Simulacrum, Mind Blank, Wish.",
      ],
    }),

    // ---------------- 40: The Steel Protector ----------------
    D4(40, "steel-protector", "build_40_the_steel_protector.md", "The Steel Protector: D&D Build #247", "OW11SdYCCK4", {
      name: "The Steel Protector (d4)", short: "Steel Protector (d4)",
      classes: Object.assign(levels(1, 3, "artificer"), { 3: "artificer:battleSmith" }, { 4: "fighter" }, levels(5, 6, "artificer"), levels(7, 11, "cleric"), { 9: "cleric:life" }, levels(12, 20, "artificer")),
      species: { name: "Shifter", shift: "beasthide" }, originFeat: ["healer"],
      // Point buy 13/10/14/15/12/8 (27), +2 INT +1 WIS. The summary's 13/12/14/15/13/8 costs 30.
      abilities: { str: 13, dex: 10, con: 14, int: 17, wis: 13, cha: 8 },
      asi: { 5: { feat: "warCaster", int: 1 }, 10: { int: 2 }, 14: { feat: "inspiringLeader", wis: 1 }, 18: { feat: "tough" } },
      weapon: "longsword", armor: "halfPlate", shield: true, fightingStyle: "protection", divineOrder: "protector", position: "front",
      replicate: ["weapon", "shield", "armor"], storedSpell: "auraOfVitality", castingAbility: "int",
      outsideModel: "A companion concentrating on the Spell-Storing Item's Aura of Vitality while the Artificer holds Beacon of Hope (two concentrations) isn't modelled: the Artificer casts it.",
      spells: ["cureWounds", "absorbElements", { id: "faerieFire", minLevel: 2 }, { id: "web", minLevel: 6 }, { id: "aid", minLevel: 6 },
        { id: "bless", minLevel: 7 }, { id: "healingWord", minLevel: 7 }, { id: "command", minLevel: 7 }, { id: "shieldOfFaith", minLevel: 7 },
        { id: "beaconOfHope", minLevel: 11 }, { id: "spiritGuardians", minLevel: 11 },
        { id: "haste", minLevel: 15 }, { id: "protectionFromEnergy", minLevel: 15 }, { id: "dispelMagic", minLevel: 15 },
        { id: "freedomOfMovement", minLevel: 19 }, { id: "otilukesResilientSphere", minLevel: 19 }],
      custom: [
        entry("Spell-Storing Item given to a companion", "Artificer 11", "none", "The summary's double concentration (a companion concentrating on Aura of Vitality while the Artificer holds Beacon of Hope) isn't modelled: storedSpell is cast by the Artificer itself."),
      ],
      notes: [
        "Ability scores: the summary's point buy (13/12/14/15/13/8) costs 30 of 27 points. DEX drops to 10 and WIS to 12 base (13 with the background, still the Cleric multiclass minimum); STR 13 stays for the Fighter dip.",
        "Weapon: Longsword. The summary's Warhammer has Push in 2024, not Sap; the build wants Sap, which the Longsword has. Before Battle Smith (level 3) the Artificer isn't trained in Martial weapons.",
        "Artificer 2025 (EFA) corrections: Infuse Item is now Replicate Magic Item, and Enhanced Defense, Enhanced Weapon, Homunculus Servant and Radiant Weapon are 2014 infusions, not 2025 plans. The plans used: +1 Weapon and +1 Shield (Artificer 2), +1 Armor (6), +2 Weapon and Shield (10), +2 Armor (14), in the order the Magic Items count allows. Cloak of Protection (an Uncommon wondrous plan from Artificer 10) isn't in the Replicate list here, so it's left out.",
        "More EFA corrections: Artificer 6 is Magic Item Tinker, not Tool Expertise. Arcane Jolt and Flash of Genius are INT-mod times a day (5 at INT 20, which matches the summary only by chance). Magic Item Savant (14) is a fifth attunement and Refreshed Genius; it doesn't ignore item requirements. Greater Invisibility isn't an Artificer spell: left out at 19.",
        "Spell-Storing Item: stores a level 1-3 Artificer spell for 2 x INT mod uses (Aura of Vitality, a Battle Smith spell). There's no Homunculus Servant in the 2025 plans; whether the Steel Defender can use the item is an open question. Aura of Vitality heals at the start of the concentrating creature's turns (no bonus action), and Disciple of Life adds only on the turn a spell is cast, so the pulses aren't boosted.",
        "Feats: War Caster at 5 (primary; Heavy Armor Master and Sentinel the alternatives). Inspiring Leader at 14 (+1 WIS, 14; primary; Resilient (WIS) the alternative). Tough at 18 (primary; Alert the alternative): Origin feats have no ability increase, so CON stays 14. Healer (primary) as the Origin feat; Tough the alternative.",
        "Divine Order: Protector (primary; Thaumaturge the alternative); Half Plate kept, as the summary's loadout. Fighting Style: Protection (primary; Interception the alternative). Species: Shifter (Beasthide, EFA) primary, Human the alternative. Its temporary HP is 2 x PB + 1d6, not 1d6 + PB + CON.",
        "Artificer 1 prepares 2 spells, so Faerie Fire joins at 2; Sanctuary is left out (utility), with Lesser Restoration and Revivify; Mass Healing Word comes with Life Domain. No cantrips are named, so none are listed.",
      ],
    }),

    // ---------------- 41: The Holy Nova ----------------
    D4(41, "holy-nova", "build_41_the_holy_nova.md", "The Holy Nova: D&D Build #257", "9Er-sUm2b6E", {
      name: "The Holy Nova (d4)", short: "Holy Nova (d4)",
      classes: Object.assign({ 1: "paladin" }, levels(2, 7, "warlock"), { 4: "warlock:celestial" }, levels(8, 14, "sorcerer"), { 10: "sorcerer:draconic" }, levels(15, 17, "warlock"), levels(18, 20, "sorcerer")),
      species: { name: "Elf", lineage: "wood" }, originFeat: ["alert"],
      // Point buy 13/14/13/8/8/15 (26), +2 CHA +1 CON.
      abilities: { str: 13, dex: 14, con: 14, int: 8, wis: 8, cha: 17 },
      asi: { 5: { feat: "elvenAccuracy", cha: 1 }, 11: { cha: 2 }, 16: { feat: "warCaster", wis: 1 }, 18: { feat: "mageSlayer", dex: 1 } },
      weapon: "rapier", armor: "halfPlate", shield: true, dragonElement: "fire", castingAbility: "cha",
      invocations: ["pactOfTheBlade", "agonizingBlast", "eldritchMind", "eldritchSmite", "lessonsOfTheFirstOnes", "otherworldlyLeap"],
      agonizingCantrips: ["greenFlameBlade"], invocationFeats: [{ id: "tough", level: 15 }],
      metamagic: ["quickenedSpell", "transmutedSpell", "heightenedSpell", "twinnedSpell"],
      spells: ["searingSmite", "bless", { id: "greenFlameBlade", minLevel: 2 }, { id: "eldritchBlast", minLevel: 2 },
        { id: "spiritShroud", minLevel: 6 }, { id: "hypnoticPattern", minLevel: 6 },
        { id: "shield", minLevel: 8 }, { id: "absorbElements", minLevel: 8 }, { id: "silveryBarbs", minLevel: 9 },
        { id: "scorchingRay", minLevel: 10 }, { id: "web", minLevel: 10 },
        { id: "fireball", minLevel: 12 }, { id: "counterspell", minLevel: 12 }, { id: "haste", minLevel: 12 },
        { id: "greaterInvisibility", minLevel: 14 }, { id: "wallOfFire", minLevel: 14 }, { id: "shadowOfMoil", minLevel: 15 },
        { id: "synapticStatic", minLevel: 17 }, { id: "animateObjects", minLevel: 19 }, { id: "holdMonster", minLevel: 19 }],
      notes: [
        "Last level 20 is Sorcerer 10 / Warlock 9 / Paladin 1 (the summary's class line is level 17). Background +2 CHA / +1 CON (primary; +1 DEX the alternative): the summary's CON 14 is 13 base + 1.",
        "Spell slots (2024 multiclass: Paladin 1 counts as 1 caster level, Pact Magic apart): no 5th-level slots at 12 or 13 (Sorcerer 5-6 + 1 gives 3rd-4th level), 5th-level Pact slots from 17 (Warlock 9), 5th-level slots from 18, 6th at 20; never 7th (the summary's level 19). The level 13 nova has at most a 4th-level Searing Smite, and Eldritch Smite with a 3rd-level Pact slot is 4d8, not 5d8.",
        "Agonizing Blast on Green-Flame Blade is legal (2024: any Warlock damage cantrip), but only if Green-Flame Blade is known as a Warlock cantrip, and then it isn't a Sorcerer spell for Innate Sorcery's Advantage. Three dice with Elven Accuracy crit about 14% of the time, not 27%.",
        "Pact of the Blade makes CHA the weapon's attack and damage ability; it doesn't add CHA a second time. Green-Flame Blade's leap damage is to a second creature; only its target's fire damage gets Radiant Soul, Elemental Affinity and Agonizing Blast.",
        "Level 16: War Caster raises INT, WIS or CHA, not CON: +1 WIS (9), as CHA is 20. Level 15: Lessons of the First Ones; Alert is already the Origin feat, so it takes Tough (invocationFeats). Agonizing Blast goes on Green-Flame Blade (agonizingCantrips), as the build intends.",
        "Invocations: Pact of the Blade (W1), Agonizing Blast and Eldritch Mind (W2), Eldritch Smite (W5), Lessons of the First Ones (W7), Otherworldly Leap (W9): 6 of the 7 a Warlock 9 has; the summary names no second W5 pick, so one is left empty.",
        "Metamagic: Quickened and Transmuted at Sorcerer 2 (Empowered the alternative); Sorcerer 10 gives two more in 2024, so both named options, Heightened and Twinned, are taken.",
        "Paladin 1 prepares 2 spells (Searing Smite, Bless): Command and Divine Favor are left out. Sorcerer 1 prepares 2 (Shield, Absorb Elements): Silvery Barbs joins at Sorcerer 2. Death Ward and Wall of Force aren't Warlock spells (left out). Utility left out: Misty Step, Dimension Door, Revivify, Greater Restoration, Wood Elf's Longstrider and Pass without Trace.",
        "Weapon: Rapier (Vex, primary); Longsword (Sap) the alternative. Tough is the alternative Origin feat; Red or Gold dragon (fire).",
      ],
    }),
  ];

  const IMPORTED_SHEETS = [].concat(SHEETS);
  window.DPR_SHEETS.push(...IMPORTED_SHEETS);
  window.DPR_BUILDS.push(...IMPORTED_SHEETS.map(s => window.DPR_CLASSES.expand(s)));
})();

// Import drafts, batch 8 (29 Nov 2026): builds 42-45, all d4: D&D Deep Dive. Drafted from the summaries in
// dpr/imports/raw_2026-11-29/ under the rules of dpr/imports/HELPER_BRIEF.md; checked against the local 5etools data
// (XPHB; FRHoF for the Bladesinger, its newest printing). Triage: dpr/imports/triage/batch_8.md.
(function () {
const IMPORTED_SHEETS = [].concat([
  // ---------------- Build 42: The Helldritch Blaster (Fiend Warlock 20) ----------------
  {
    id: "d4-42-helldritch-blaster", name: "Helldritch Blaster (d4)", short: "Helldritch Blaster (d4)",
    group: "d4: D&D Deep Dive builds", show: false, imported: true, useFeats: true,
    importedFrom: { source: "d4deepdive", guide: "The Helldritch Blaster: D&D Build #244", url: "https://www.youtube.com/watch?v=2cLnCUXO-wk",
      videos: [{ title: "The Helldritch Blaster: D&D Build #244", id: "2cLnCUXO-wk", url: "https://www.youtube.com/watch?v=2cLnCUXO-wk" }],
      updated: null, read: "2026-11-29", summary: "build_42_the_helldritch_blaster.md" },
    classes: { 1: "warlock", 2: "warlock", 3: "warlock:fiend", 4: "warlock:fiend", 5: "warlock:fiend", 6: "warlock:fiend", 7: "warlock:fiend", 8: "warlock:fiend",
      9: "warlock:fiend", 10: "warlock:fiend", 11: "warlock:fiend", 12: "warlock:fiend", 13: "warlock:fiend", 14: "warlock:fiend", 15: "warlock:fiend",
      16: "warlock:fiend", 17: "warlock:fiend", 18: "warlock:fiend", 19: "warlock:fiend", 20: "warlock:fiend" },
    species: { name: "Goliath", giant: "frost" },
    originFeat: ["magicInitiate"], initiateList: "wizard",
    abilities: { str: 8, dex: 14, con: 16, int: 8, wis: 10, cha: 17 },
    asi: { 4: { feat: "feyTouched", cha: 1 }, 8: { cha: 2 }, 12: { feat: "moderatelyArmored", dex: 1 }, 16: { feat: "resilient", con: 1 }, 19: { feat: "boonOfSpellRecall", cha: 1 } },
    resilientSave: "con",
    weapon: "dagger", armor: "studdedLeather", shield: false, position: "back",
    // Order changed to be legal (see notes): Eldritch Mind at 1, Agonizing + Repelling at 2, Fiendish Vigor + Lessons at 5.
    invocations: ["eldritchMind", "agonizingBlast", "repellingBlast", "fiendishVigor", "lessonsOfTheFirstOnes", "eldritchSpear", "otherworldlyLeap", "witchSight", "visionsOfDistantRealms", "graspOfHadar"],
    invocationFeats: [{ id: "alert", level: 5 }],
    outsideModel: "Repelling Blast pushing creatures into Hunger of Hadar and Wall of Fire needs positions.",
    gear: [{ from: 12, armor: "halfPlate" }],
    ours: ["Grasp of Hadar as the level 12 invocation the summary leaves out (its level 7 alternative, used in its concept).", "Alert, the first named, as Lessons of the First Ones' feat (Warlock 5).", "Half Plate from 12, when Moderately Armored comes (Studded Leather before)."],
    spells: ["eldritchBlast", "hex",
      { id: "mindSliver", source: "feat", feat: "magicInitiate" }, { id: "shield", arma: true, source: "feat", feat: "magicInitiate" },
      { id: "silveryBarbs", arma: true, source: "feat", feat: "feyTouched", minLevel: 4 },
      { id: "hungerOfHadar", minLevel: 5 }, { id: "hypnoticPattern", minLevel: 5 }, { id: "fear", minLevel: 5 },
      { id: "sickeningRadiance", minLevel: 7 }, { id: "banishment", minLevel: 7 },
      { id: "synapticStatic", minLevel: 9 }, { id: "holdMonster", minLevel: 9 },
      { id: "mentalPrison", arcanum: true }, { id: "forcecage", arcanum: true }, { id: "dominateMonster", arcanum: true }, { id: "foresight", arcanum: true }],
    notes: [
      "Agonizing Blast, Repelling Blast and Fiendish Vigor need Warlock 2 (XPHB); the summary takes Agonizing Blast at 1. Eldritch Mind (no prerequisite, the summary's level 5 pick) moves to 1, Agonizing and Repelling Blast to 2, Fiendish Vigor to 5 beside Lessons of the First Ones: the same nine invocations by level 5 onward.",
      "The summary names nine invocations; a level 20 Warlock has ten (the eighth comes at 12, where it names none). One pick is left open.",
      "Command at level 1 isn't on the Warlock list: it comes with the Fiend at 3. Patron spells (Burning Hands, Command, Scorching Ray, Suggestion, Fireball, Stinking Cloud, Fire Shield, Wall of Fire, Geas, Insect Plague) come with the subclass and aren't listed.",
      "Magic Initiate gives one level 1 spell, not two: Shield taken (listed first); Find Familiar dropped. Its second cantrip isn't named (Mind Sliver is the one).",
      "Wall of Force and Cone of Cold (level 9) and Maze (level 15 arcanum) aren't on the Warlock list: dropped; Dominate Monster, the summary's other level 15 pick, is the 8th-level arcanum.",
      "Moderately Armored (XPHB) gives Medium armour only, no Shield: Half Plate is AC 17, not the summary's 19. The sheet wears one armour, so Studded Leather all game (the summary's Half Plate from 12 isn't encoded).",
      "Resilient (CON) at 16 takes CON from 16 to 17, not 18 (no other CON increase on the primary path).",
      "Hurl Through Hell (XPHB) allows a Charisma save and is once a long rest (a pact slot restores it); the summary says no save. Hunger of Hadar (XPHB) deals damage at the start and end of a turn in it, not on entering.",
      "Boon of Spell Recall works on level 1-4 slots only; a Warlock 19's pact slots are level 5, so it does nothing here (Boon of Dimensional Travel is the summary's other pick).",
      "Lessons of the First Ones' Origin feat (Alert, or Tough) isn't encoded: no sheet field for it.",
      "Background (Sage or Wayfarer) by the older-books rule: +2 CHA / +1 CON and Magic Initiate (Wizard).",
      "Alternatives not taken: Alert as the background feat; Telekinetic at 4; Gift of Alacrity in Fey Touched; Grasp of Hadar at 7; Scatter at 11; Plane Shift at 13; True Polymorph or Weird at 17; War Caster at 12; Mage Slayer at 16; Master of Myriad Forms at 18; Boon of Dimensional Travel at 19.",
      "Left out as utility: Misty Step (Fey Touched), Dimension Door, Otherworldly Leap's Jump, Witch Sight, Arcane Eye. Its Rod of the Pact Keeper is named with no level.",
    ],
  },

  // ---------------- Build 43: The Wizard of the Roast (Evoker Wizard 20) ----------------
  {
    id: "d4-43-wizard-of-the-roast", name: "Wizard of the Roast (d4)", short: "Wizard of the Roast (d4)",
    group: "d4: D&D Deep Dive builds", show: false, imported: true, useFeats: true,
    importedFrom: { source: "d4deepdive", guide: "The Wizard of the Roast: D&D Build #240", url: "https://www.youtube.com/watch?v=Rh5Hm3F84WA",
      videos: [{ title: "The Wizard of the Roast: D&D Build #240", id: "Rh5Hm3F84WA", url: "https://www.youtube.com/watch?v=Rh5Hm3F84WA" }],
      updated: null, read: "2026-11-29", summary: "build_43_the_wizard_of_the_roast.md" },
    classes: { 1: "wizard", 2: "wizard", 3: "wizard:evoker", 4: "wizard:evoker", 5: "wizard:evoker", 6: "wizard:evoker", 7: "wizard:evoker", 8: "wizard:evoker",
      9: "wizard:evoker", 10: "wizard:evoker", 11: "wizard:evoker", 12: "wizard:evoker", 13: "wizard:evoker", 14: "wizard:evoker", 15: "wizard:evoker",
      16: "wizard:evoker", 17: "wizard:evoker", 18: "wizard:evoker", 19: "wizard:evoker", 20: "wizard:evoker" },
    species: { name: "Goliath", giant: "cloud" },
    originFeat: ["magicInitiate"], initiateList: "wizard",
    abilities: { str: 8, dex: 14, con: 16, int: 17, wis: 10, cha: 8 },
    asi: { 4: { feat: "telekinetic", int: 1 }, 8: { int: 2 }, 12: { feat: "warCaster", wis: 1 }, 16: { feat: "resilient", con: 1 }, 19: { feat: "boonOfSpellRecall", int: 1 } },
    resilientSave: "con",
    weapon: "dagger", armor: "none", shield: false, position: "back", spellMastery: ["magicMissile", "scorchingRay"],
    outsideModel: "Prismatic Wall, its capstone spell, needs positions (left out of the model, import ruling B9).",
    ours: ["Spell Mastery: Magic Missile and Scorching Ray, a legal pair (the summary's picks aren't action spells of levels 1 and 2)."],
    signatureSpells: ["fireball", "counterspell"],
    spells: ["fireBolt", "tollTheDead", "rayOfFrost", "mindSliver",
      { id: "shield", arma: true, source: "feat", feat: "magicInitiate" },
      "mageArmor", "absorbElements", "sleep", "burningHands",
      { id: "magicMissile", minLevel: 2 }, { id: "thunderwave", minLevel: 2 },
      { id: "shatter", minLevel: 3 }, { id: "scorchingRay", minLevel: 3 }, { id: "web", minLevel: 3 },
      { id: "fireball", minLevel: 5 }, { id: "hypnoticPattern", minLevel: 5 }, { id: "counterspell", minLevel: 5 }, { id: "sleetStorm", minLevel: 5 },
      { id: "wallOfFire", minLevel: 7 }, { id: "sickeningRadiance", minLevel: 7 }, { id: "banishment", minLevel: 7 }, { id: "iceStorm", minLevel: 7 },
      { id: "coneOfCold", minLevel: 9 }, { id: "wallOfForce", minLevel: 9 }, { id: "synapticStatic", minLevel: 9 }, { id: "bigbysHand", minLevel: 9 }, { id: "telekinesis", minLevel: 9 },
      { id: "chainLightning", minLevel: 11 }, { id: "sunbeam", minLevel: 11 }, { id: "disintegrate", minLevel: 11 },
      { id: "forcecage", minLevel: 13 }, { id: "reverseGravity", minLevel: 13 }, { id: "crownOfStars", minLevel: 13 },
      { id: "sunburst", minLevel: 15 }, { id: "maze", minLevel: 15 },
      { id: "meteorSwarm", minLevel: 17 }, { id: "prismaticWall", minLevel: 17 }, { id: "foresight", minLevel: 17 }],
    notes: [
      "Evoker features by the 2024 table: Evocation Savant and Potent Cantrip at 3, Sculpt Spells at 6 (the summary has Sculpt Spells at 3 and Potent Cantrip at 6).",
      "Empowered Evocation adds INT to Evocation spells only: Toll the Dead is Necromancy and doesn't get it.",
      "Overchannel: the first use each long rest is free; later uses cost 2d12 necrotic per slot level (the summary says once a day).",
      "War Caster gives +1 INT, WIS or CHA, not CON. INT is 20 by then, so +1 WIS; CON stays 16 until Resilient (CON) takes it to 17 at 16 (the summary's 18 counted War Caster's CON).",
      "Spell Mastery needs level 1 and 2 spells with a casting time of an action: Shield (reaction) and Misty Step (bonus action) don't qualify, and Shield is the Magic Initiate spell, not in the spellbook. No Spell Mastery set.",
      "Level 1: Shield is the Magic Initiate level 1 spell and Find Familiar a ritual from the book, so the prepared four are Mage Armor, Absorb Elements, Sleep and Burning Hands (a Wizard 1 prepares four). Which two cantrips Magic Initiate gives isn't named; the four cantrips the summary uses are listed.",
      "Alert at 16 (the other pick) gives no +1 DEX: it has no ability increase.",
      "Background (Sage) by the older-books rule: +2 INT / +1 CON and Magic Initiate (Wizard).",
      "Alternatives not taken: Alert as the background feat, Find Familiar as the Magic Initiate spell, Alert at 16, Boon of Fate at 19.",
      "Left out as utility: Find Familiar, Misty Step, Leomund's Tiny Hut, Dimension Door, Contingency, Scatter, Simulacrum, Plane Shift, Mind Blank, Antimagic Field, Wish. Its Staff of Power is named with no level.",
    ],
  },

  // ---------------- Build 44: The 2024 Bladesinger (Fighter 1 / Bladesinger Wizard 19) ----------------
  {
    id: "d4-44-2024-bladesinger", name: "2024 Bladesinger (d4)", short: "2024 Bladesinger (d4)",
    group: "d4: D&D Deep Dive builds", show: false, imported: true, useFeats: true,
    importedFrom: { source: "d4deepdive", guide: "The 2024 Bladesinger! D&D Ep #185", url: "https://www.youtube.com/watch?v=WYZ2opIRBIQ",
      videos: [{ title: "The 2024 Bladesinger! D&D Ep #185", id: "WYZ2opIRBIQ", url: "https://www.youtube.com/watch?v=WYZ2opIRBIQ" }],
      updated: null, read: "2026-11-29", summary: "build_44_the_2024_bladesinger.md" },
    classes: { 1: "fighter", 2: "wizard", 3: "wizard", 4: "wizard:bladesinger", 5: "wizard:bladesinger", 6: "wizard:bladesinger", 7: "wizard:bladesinger",
      8: "wizard:bladesinger", 9: "wizard:bladesinger", 10: "wizard:bladesinger", 11: "wizard:bladesinger", 12: "wizard:bladesinger", 13: "wizard:bladesinger",
      14: "wizard:bladesinger", 15: "wizard:bladesinger", 16: "wizard:bladesinger", 17: "wizard:bladesinger", 18: "wizard:bladesinger", 19: "wizard:bladesinger",
      20: "wizard:bladesinger" },
    species: { name: "Goliath", giant: "hill" },
    originFeat: ["alert"],
    abilities: { str: 8, dex: 17, con: 14, int: 16, wis: 8, cha: 8 },
    asi: { 5: { feat: "dualWielder", dex: 1 }, 9: { dex: 2 }, 13: { feat: "warCaster", int: 1 }, 17: { int: 2 }, 20: { feat: "boonOfCombatProwess", dex: 1 } },
    weapon: "shortsword", offhand: "scimitar", armor: "none", shield: false, fightingStyle: "twoWeaponFighting", position: "front",
    spells: [{ id: "boomingBlade", minLevel: 2 },
      { id: "shield", minLevel: 2 }, { id: "mageArmor", minLevel: 2 }, { id: "absorbElements", minLevel: 2 },
      { id: "shadowBlade", minLevel: 4 }, { id: "mirrorImage", minLevel: 4 },
      { id: "spiritShroud", minLevel: 6 }, { id: "haste", minLevel: 6 }, { id: "counterspell", minLevel: 6 }, { id: "fireball", minLevel: 6 }, { id: "hypnoticPattern", minLevel: 6 },
      { id: "conjureMinorElementals", minLevel: 8 }, { id: "greaterInvisibility", minLevel: 8 }, { id: "fireShield", minLevel: 8 },
      { id: "steelWindStrike", minLevel: 10 }, { id: "wallOfForce", minLevel: 10 }, { id: "synapticStatic", minLevel: 10 }, { id: "animateObjects", minLevel: 10 },
      { id: "tensersTransformation", minLevel: 12 }, { id: "globeOfInvulnerability", minLevel: 12 },
      { id: "crownOfStars", minLevel: 14 }, { id: "forcecage", minLevel: 14 },
      { id: "maze", minLevel: 16 },
      { id: "foresight", minLevel: 18 }, { id: "shapechange", minLevel: 18 }, { id: "bladeOfDisaster", minLevel: 18 }],
    notes: [
      "Bladesinger in its newest printing (FRHoF). Song of Victory (Wizard 14) is a bonus-action weapon attack after casting an action spell, not + INT to melee damage (the summary's is the older Tasha's text). Bladework lets weapon attacks use INT in place of DEX; it doesn't add to it.",
      "Dual Wielder (XPHB) gives no +1 AC, and its bonus-action attack adds no ability modifier: the summary's AC (21 at level 5, 22 at 9) is 1 high, and its '1d6 + 4' bonus attack is 1d6.",
      "Hill's Tumble's Prone doesn't trigger Booming Blade: standing up isn't willingly moving 5 feet.",
      "Wizard 2 has no 2nd-level slots (the summary gives them at Wizard 2): they come at Wizard 3 (character level 4).",
      "Spell Mastery needs action spells: Shield and Misty Step don't qualify. No Spell Mastery set.",
      "War Caster at 13 leaves INT at 17, so the ASI at 17 reaches 19, not the summary's 20 (its numbers assume the +2 INT option at 13).",
      "Ability scores spend 25 of the 27 points (WIS and CHA 8): kept as given.",
      "The class line says Wizard 16 / Fighter 1, but the summary commits to every level through 20: taken to Wizard 19 / Fighter 1.",
      "Background (Criminal or Wayfarer) by the older-books rule: +2 DEX / +1 INT and Alert.",
      "Alternatives not taken: Tough as the background feat; True Strike in place of Booming Blade; Shadow Blade with a Nick Scimitar as the weapon pair; the +2 INT ASI at 13; +1 INT / +1 WIS at 17; Boon of Dimensional Travel at 20.",
      "Left out as utility: Find Familiar, Misty Step, Dimension Door, Contingency, Scatter, Simulacrum, Plane Shift, Mind Blank, Antimagic Field, Wish.",
    ],
  },

  // ---------------- Build 45: The Hammer of the Divine (War Domain Cleric 20) ----------------
  {
    id: "d4-45-hammer-of-the-divine", name: "Hammer of the Divine (d4)", short: "Hammer of the Divine (d4)",
    group: "d4: D&D Deep Dive builds", show: false, imported: true, useFeats: true,
    importedFrom: { source: "d4deepdive", guide: "The Hammer of the Divine: D&D Build #230", url: "https://www.youtube.com/watch?v=tIItV-kBfn4",
      videos: [{ title: "The Hammer of the Divine: D&D Build #230", id: "tIItV-kBfn4", url: "https://www.youtube.com/watch?v=tIItV-kBfn4" }],
      updated: null, read: "2026-11-29", summary: "build_45_the_hammer_of_the_divine.md" },
    classes: { 1: "cleric", 2: "cleric", 3: "cleric:war", 4: "cleric:war", 5: "cleric:war", 6: "cleric:war", 7: "cleric:war", 8: "cleric:war",
      9: "cleric:war", 10: "cleric:war", 11: "cleric:war", 12: "cleric:war", 13: "cleric:war", 14: "cleric:war", 15: "cleric:war",
      16: "cleric:war", 17: "cleric:war", 18: "cleric:war", 19: "cleric:war", 20: "cleric:war" },
    species: { name: "Human" },
    originFeat: ["magicInitiate", "magicInitiate"], initiateList: ["druid", "wizard"],
    abilities: { str: 15, dex: 8, con: 15, int: 8, wis: 17, cha: 8 },
    asi: { 4: { feat: "warCaster", wis: 1 }, 8: { wis: 2 }, 12: { feat: "resilient", con: 1 }, 16: { feat: "mageSlayer", dex: 1 }, 19: { feat: "boonOfSpellRecall", wis: 1 } },
    resilientSave: "con",
    weapon: "quarterstaff", armor: "plate", shield: true, divineOrder: "protector", blessedStrikes: "divineStrike", position: "front",
    spells: [
      { id: "shillelagh", source: "feat", feat: "magicInitiate" }, { id: "thornWhip", source: "feat", feat: "magicInitiate" },
      { id: "goodberry", arma: true, source: "feat", feat: "magicInitiate" },
      { id: "boomingBlade", source: "feat", feat: "magicInitiate" }, { id: "mindSliver", source: "feat", feat: "magicInitiate" },
      { id: "shield", arma: true, source: "feat", feat: "magicInitiate" },
      "tollTheDead", "bless", "healingWord", "cureWounds", "command",
      { id: "massHealingWord", minLevel: 5 }, { id: "auraOfVitality", minLevel: 5 },
      { id: "banishment", minLevel: 7 }, { id: "auraOfLife", minLevel: 7 },
      { id: "flameStrike", minLevel: 9 }, { id: "massCureWounds", minLevel: 9 }, { id: "summonCelestial", minLevel: 9 },
      { id: "heal", minLevel: 11 }, { id: "harm", minLevel: 11 },
      { id: "conjureCelestial", minLevel: 13 }, { id: "regenerate", minLevel: 13 },
      { id: "holyAura", minLevel: 15 }, { id: "sunburst", minLevel: 15 },
      { id: "massHeal", minLevel: 17 }],
    notes: [
      "Two Magic Initiates (background and the Human's Versatile): Druid (Shillelagh, Thorn Whip, Goodberry) and Wizard (Booming Blade, Mind Sliver, Shield), both with WIS. The sheet has one initiateList field, so it says Druid; the Wizard spells are listed by hand.",
      "War Domain spells (Guiding Bolt, Magic Weapon, Shield of Faith, Spiritual Weapon, Crusader's Mantle, Spirit Guardians, Fire Shield, Freedom of Movement, Hold Monster, Steel Wind Strike) come with the subclass and aren't listed.",
      "A Cleric 1 prepares four spells; the summary names five: Sanctuary (utility) left out.",
      "Plate from level 1 is the summary's (1,500 gp; not starting gear); kept.",
      "Ability scores spend 25 of the 27 points (DEX, INT and CHA 8): kept as given.",
      "Mage Slayer at 16 with +1 DEX as the summary says (STR would serve the same).",
      "Background (Guard or Acolyte) by the older-books rule: +2 WIS / +1 STR and Magic Initiate (Druid).",
      "Alternatives not taken: Guidance in place of Thorn Whip, Absorb Elements in place of Goodberry, True Strike in place of Booming Blade; Club in place of the Quarterstaff; Alert or Tough at 16; Boon of Fate at 19.",
      "Left out as utility: Guidance, Sanctuary, Revivify, Dispel Magic, Death Ward, Greater Restoration, Heroes' Feast, Word of Recall, Resurrection, Temple of the Gods, Antimagic Field, Gate, True Resurrection; Divine Intervention's free casts.",
    ],
  },
]);
  window.DPR_SHEETS.push(...IMPORTED_SHEETS);
  window.DPR_BUILDS.push(...IMPORTED_SHEETS.map(s => window.DPR_CLASSES.expand(s)));
})();
