// Example character sheets for the class templates (Phase A, 27 Oct 2026): one plain 2024
// character per base class, 1–20, and one multiclass. Arrays (Adam, 29 Nov 2026): RPGBOT's recommended array for each class, by
// point buy (27 points) or the standard array, with a background's +2 / +1 or +1 / +1 / +1 (the PHB's older-books sidebar).
// They're yardsticks for the templates and the build check, not party members. Format: see the
// header of builds/classes.js.
(function () {
  const all = (cls, extra = {}) => Object.assign(Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, cls])), extra);
  const SHEETS = [
    {
      id: "tpl-barbarian", name: "Template: Barbarian", short: "Barbarian",
      classes: all("barbarian"),
      abilities: { str: 17, dex: 14, con: 16, int: 8, wis: 10, cha: 8 },
      asi: { 4: { str: 1, con: 1 }, 8: { str: 2 }, 12: { con: 2 }, 16: { con: 1, dex: 1 }, 19: "boonOfCombatProwess" },
      // armorBest (Adam, 26 Nov 2026): Half Plate until Unarmored Defense (10 + DEX + CON) beats it.
      weapon: "greataxe", armor: "none", armorBest: ["halfPlate", "none"],
    },
    {
      id: "tpl-bard", name: "Template: Bard", short: "Bard",
      classes: all("bard"),
      abilities: { str: 8, dex: 16, con: 14, int: 8, wis: 10, cha: 17 },
      asi: { 4: { cha: 1, dex: 1 }, 8: { cha: 2 }, 12: { dex: 1, con: 1 }, 16: { con: 2 }, 19: "boonOfSpellRecall" },
      weapon: "dagger", armor: "studdedLeather",
      // Package AM (18 Dec 2026): Aid in Hold Person's place, both guides' pick (RPGBOT blue, Dungeon Mister 4/5; Hold Person 3/5).
      spells: ["viciousMockery", "dissonantWhispers", "healingWord", "shatter", "aid", "hypnoticPattern", "synapticStatic"],
    },
    {
      id: "tpl-cleric", name: "Template: Cleric", short: "Cleric",
      classes: all("cleric"),
      abilities: { str: 8, dex: 14, con: 15, int: 10, wis: 17, cha: 10 },
      asi: { 4: { wis: 1, con: 1 }, 8: { wis: 2 }, 12: { con: 2 }, 16: { dex: 2 }, 19: "boonOfFate" },
      weapon: "mace", armor: "halfPlate", shield: true,
      spells: ["sacredFlame", "tollTheDead", "bless", "guidingBolt", "healingWord", "spiritualWeapon", "spiritGuardians", "flameStrike"],
    },
    {
      id: "tpl-druid", name: "Template: Druid", short: "Druid",
      classes: all("druid"),
      abilities: { str: 8, dex: 14, con: 15, int: 10, wis: 17, cha: 10 },
      asi: { 4: { wis: 1, con: 1 }, 8: { wis: 2 }, 12: { con: 2 }, 16: { dex: 2 }, 19: "boonOfSpellRecall" },
      weapon: "quarterstaff", armor: "studdedLeather", shield: true,
      spells: ["produceFlame", "starryWisp", "healingWord", "moonbeam", "summonBeast", "callLightning", "coneOfCold"],
    },
    {
      id: "tpl-fighter", name: "Template: Fighter", short: "Fighter",
      classes: all("fighter"),
      abilities: { str: 17, dex: 8, con: 16, int: 8, wis: 15, cha: 8 },
      asi: { 4: { str: 1, con: 1 }, 6: { str: 2 }, 8: { con: 1, wis: 1 }, 12: { con: 2 }, 14: { wis: 2 }, 16: { dex: 2 }, 19: "boonOfCombatProwess" },
      weapon: "greatsword", armor: "plate", fightingStyle: "greatWeaponFighting",
    },
    {
      id: "tpl-monk", name: "Template: Monk", short: "Monk",
      classes: all("monk"),
      abilities: { str: 8, dex: 17, con: 15, int: 8, wis: 16, cha: 8 },
      asi: { 4: { dex: 1, wis: 1 }, 8: { dex: 2 }, 12: { wis: 1, con: 1 }, 16: { con: 2 }, 19: "boonOfIrresistibleOffense" },
      weapon: "unarmed", armor: "none",
    },
    {
      id: "tpl-paladin", name: "Template: Paladin", short: "Paladin",
      classes: all("paladin"),
      abilities: { str: 17, dex: 8, con: 16, int: 8, wis: 8, cha: 15 },
      asi: { 4: { str: 1, cha: 1 }, 8: { str: 2 }, 12: { cha: 2 }, 16: { cha: 2 }, 19: "boonOfCombatProwess" },
      weapon: "longsword", armor: "plate", shield: true, fightingStyle: "dueling",
      spells: ["bless", "shieldOfFaith", "searingSmite", "cureWounds"],
    },
    {
      id: "tpl-ranger", name: "Template: Ranger", short: "Ranger",
      classes: all("ranger"),
      abilities: { str: 10, dex: 17, con: 16, int: 8, wis: 14, cha: 8 },
      asi: { 4: { dex: 1, wis: 1 }, 8: { dex: 2 }, 12: { wis: 1, con: 1 }, 16: { wis: 2 }, 19: "boonOfCombatProwess" },
      weapon: "longbow", armor: "studdedLeather", fightingStyle: "archery",
      spells: ["huntersMark", "cureWounds", "hailOfThorns", "summonBeast", "conjureBarrage", "lightningArrow"],
    },
    {
      id: "tpl-rogue", name: "Template: Rogue", short: "Rogue",
      classes: all("rogue"),
      abilities: { str: 8, dex: 17, con: 15, int: 10, wis: 14, cha: 10 },
      asi: { 4: { dex: 1, con: 1 }, 8: { dex: 2 }, 10: { con: 2 }, 12: { wis: 2 }, 16: { con: 2 }, 19: "boonOfIrresistibleOffense" },
      weapon: "rapier", armor: "studdedLeather",
    },
    {
      id: "tpl-sorcerer", name: "Template: Sorcerer", short: "Sorcerer",
      classes: all("sorcerer"),
      abilities: { str: 8, dex: 14, con: 15, int: 10, wis: 10, cha: 17 },
      asi: { 4: { cha: 1, con: 1 }, 8: { cha: 2 }, 12: { con: 2 }, 16: { dex: 2 }, 19: "boonOfSpellRecall" },
      weapon: "dagger", armor: "none", metamagic: ["quickenedSpell", "empoweredSpell", "heightenedSpell", "twinnedSpell"],
      // Web (10 Dec 2026, the level-up advisor's consensus test): the concentration spell the imported Sorcerer guide builds take most
      // (7 of 9, with Hypnotic Pattern); the template had only Hold Person, which its plan never chose, so War Caster did nothing.
      // Package AM (18 Dec 2026): Hold Person out (Dungeon Mister 3/5, RPGBOT unrated); Web already holds its place.
      spells: ["fireBolt", "chromaticOrb", "mageArmor", "shield", "web", "scorchingRay", "fireball", "synapticStatic", "disintegrate", "fingerOfDeath", "meteorSwarm"],
    },
    {
      id: "tpl-warlock", name: "Template: Warlock", short: "Warlock",
      classes: all("warlock"),
      abilities: { str: 8, dex: 14, con: 15, int: 10, wis: 10, cha: 17 },
      asi: { 4: { cha: 1, con: 1 }, 8: { cha: 2 }, 12: { con: 2 }, 16: { dex: 2 }, 19: "boonOfSpellRecall" },
      weapon: "dagger", armor: "studdedLeather", invocations: ["agonizingBlast", "repellingBlast"],
      spells: ["eldritchBlast", "hex", "shatter", "hypnoticPattern", "synapticStatic", { id: "circleOfDeath", arcanum: true }, { id: "fingerOfDeath", arcanum: true }],
    },
    {
      id: "tpl-wizard", name: "Template: Wizard", short: "Wizard",
      classes: all("wizard"),
      abilities: { str: 8, dex: 14, con: 15, int: 17, wis: 10, cha: 10 },
      asi: { 4: { int: 1, con: 1 }, 8: { int: 2 }, 12: { con: 2 }, 16: { dex: 2 }, 19: "boonOfSpellRecall" },
      weapon: "quarterstaff", armor: "none",
      // Package AM (18 Dec 2026): Web in Hold Person's place (RPGBOT blue, Dungeon Mister 5/5; Hold Person 3/5), in the Spell Mastery too.
      spells: ["fireBolt", "magicMissile", "mageArmor", "shield", "web", "scorchingRay", "fireball", "lightningBolt", "coneOfCold", "disintegrate", "fingerOfDeath", "meteorSwarm"],
      spellMastery: ["magicMissile", "web"], signatureSpells: ["fireball", "lightningBolt"],
    },
    {
      // A defensive Fighter: longsword and shield, Interception (a reaction for the ally next to it).
      id: "tpl-fighter-shield", name: "Template: Fighter (sword and board)", short: "Fighter (shield)",
      classes: all("fighter"),
      abilities: { str: 17, dex: 8, con: 16, int: 8, wis: 15, cha: 8 },
      asi: { 4: { str: 1, con: 1 }, 6: { str: 2 }, 8: { con: 1, wis: 1 }, 12: { con: 2 }, 14: { wis: 2 }, 16: { dex: 2 }, 19: "boonOfFortitude" },
      weapon: "longsword", armor: "plate", shield: true, fightingStyle: "interception",
    },
    {
      // A multiclass to exercise slots, prerequisites and two spellcasting classes: Paladin 6 then Sorcerer.
      id: "tpl-paladin-sorcerer", name: "Template: Paladin 6 / Sorcerer 14", short: "Paladin / Sorcerer",
      classes: all("paladin", Object.fromEntries(Array.from({ length: 14 }, (_, i) => [i + 7, "sorcerer"]))),
      abilities: { str: 15, dex: 10, con: 13, int: 8, wis: 12, cha: 17 },
      asi: { 4: { cha: 1, str: 1 }, 10: { cha: 2 }, 14: { str: 2 }, 18: { con: 2 } },
      weapon: "longsword", armor: "plate", shield: true, fightingStyle: "dueling", metamagic: ["empoweredSpell"],
      spells: ["bless", "searingSmite", "chromaticOrb", "scorchingRay", "fireball", "shield"],
    },
    {
      // The 2025 Artificer (Eberron: Forge of the Artificer; Adam, 23 Nov 2026): INT first (standard array 15 14 13 12 10 8 with a
      // background's +2 / +1), a crossbow and medium armour with a shield isn't possible (two-handed), so a light crossbow and half plate.
      // Replicate Magic Item (replicate, in the order taken): the guides' items for a caster, on itself. Spell-Storing Item (11): storedSpell.
      id: "tpl-artificer", name: "Template: Artificer", short: "Artificer",
      classes: all("artificer"),
      abilities: { str: 8, dex: 14, con: 16, int: 17, wis: 10, cha: 8 },
      asi: { 4: { int: 1, con: 1 }, 8: { int: 2 }, 12: { con: 1, dex: 1 }, 16: { con: 2 }, 19: "boonOfSpellRecall" },
      weapon: "lightCrossbow", armor: "halfPlate",
      spells: ["fireBolt", "shockingGrasp", "catapult", "cureWounds", "web", "heatMetal", "tashasCausticBrew"],
      replicate: ["wand", "armor", "ringOfProtection"], storedSpell: "web",
    },
  ];
  // Phase B examples: each subclass on its class's base example (the subclass from level 3), with the
  // sheet choices that subclass needs. subclass: true keeps them apart from the base examples.
  const SUBCLASS_EXAMPLES = {
    barbarian: { berserker: {}, wildHeart: { rageOfTheWilds: "bear", powerOfTheWilds: "ram" }, worldTree: {}, zealot: {}, ancestralGuardian: {},
      battlerager: { armor: "none" }, beast: { weapon: "beastClaws" }, stormHerald: { stormAura: "sea" }, wildMagic: {},
      giant: {} },   // Import P 3a (6 Dec 2026)
    cleric: { war: {}, life: {}, light: {}, trickery: {}, knowledge: {}, forge: { forgeBlessing: "armor" }, grave: {}, order: {}, peace: {}, twilight: {}, arcana: {},
      tempest: {}, nature: {}, death: { spells: ["tollTheDead", "guidingBolt", "bless", "spiritualWeapon", "spiritGuardians", "guardianOfFaith", "flameStrike", "harm", "fireStorm", "massHeal"] } },
    rogue: { thief: {}, assassin: {}, arcaneTrickster: { abilities: { str: 8, dex: 17, con: 15, int: 14, wis: 12, cha: 8 }, spells: ["fireBolt", "shield", "magicMissile", "scorchingRay", "fireball"] }, soulknife: { weapon: "psychicBlade" },
      phantom: {}, inquisitive: {}, mastermind: {}, scout: {}, swashbuckler: {}, scionOfTheThree: { scionResist: "necrotic" } },
    // Batch 2 (29 Oct 2026).
    ranger: { drakewarden: { drakeElement: "lightning" }, hunter: {}, beastMaster: { primalBeast: "land" }, gloomStalker: {}, feyWanderer: {}, horizonWalker: {},
      monsterSlayer: {}, swarmkeeper: {}, winterWalker: {},
      // Hollow Warden (Import P 3a): a melee subclass (its aura and Prowling Retribution reach 5-10 feet), so in front with a rapier and shield.
      hollowWarden: { weapon: "rapier", shield: true, position: "front", fightingStyle: "dueling" } },
    paladin: { devotion: {}, glory: {}, ancients: {}, vengeance: {}, conquest: {}, redemption: {}, crown: {}, watchers: {}, oathbreaker: { steedType: "fiend" },
      // Genie's Splendor wants no armour: DEX in place of STR (point buy), with a rapier.
      nobleGenies: { armor: "none", weapon: "rapier", abilities: { str: 8, dex: 17, con: 16, int: 8, wis: 8, cha: 15 } } },
    bard: { glamour: {}, lore: {}, valor: { weapon: "rapier", armor: "chainShirt", shield: true }, dance: { weapon: "unarmed", armor: "none" }, creation: {}, eloquence: {},
      swords: { weapon: "scimitar", armor: "chainShirt", fightingStyle: "dueling" }, whispers: {}, spirits: {},
      moon: { spells: ["viciousMockery", "produceFlame", "dissonantWhispers", "healingWord", "shatter", "aid", "hypnoticPattern", "synapticStatic"] } },
    // Batch 3 (29 Oct 2026). The Hexblade fights in melee with its pact weapon; the Bladesinger with a rapier and no armour.
    warlock: { archfey: {}, fiend: {}, celestial: {}, greatOldOne: {}, fathomless: {}, genie: { genieKind: "efreeti" }, undying: {},
      hexblade: { weapon: "longsword", armor: "breastplate", shield: true, position: "front",
        invocations: ["agonizingBlast", "pactOfTheBlade", "thirstingBlade", "lifedrinker", "eldritchSmite"] },
      undead: {}, vestige: { vestigeType: "undead", vestigeSpells: "light" } },   // Import P 3a (6 Dec 2026)
    sorcerer: { lunar: { lunarPhase: "crescent", booksOn: ["DSotDQ"] }, divineSoul: { spells: ["fireBolt", "chromaticOrb", "mageArmor", "shield", "healingWord", "web", "scorchingRay", "fireball", "spiritGuardians", "synapticStatic", "disintegrate", "fingerOfDeath", "meteorSwarm"] },
      draconic: { dragonElement: "fire" }, wildMagic: {}, aberrant: {}, clockwork: {}, shadow: {},
      storm: { spells: ["fireBolt", "chromaticOrb", "mageArmor", "shield", "web", "shatter", "lightningBolt", "synapticStatic", "disintegrate", "fingerOfDeath", "meteorSwarm"] }, spellfire: {} },
    wizard: { evoker: {}, abjurer: {}, diviner: {}, illusionist: {}, bladesinger: { weapon: "rapier", position: "front" }, war: {}, chronurgy: {}, graviturgy: {}, scribes: {},
      // Import P 3a: the Arcana Unleashed schools; the Conjurer's list with its summons in place of Lightning Bolt and Cone of Cold.
      conjurer: { spells: ["fireBolt", "magicMissile", "mageArmor", "shield", "web", "scorchingRay", "fireball", "summonFey", "summonElemental", "disintegrate", "fingerOfDeath", "meteorSwarm"] },
      enchanter: {}, necromancer: {}, transmuter: {} },
    // Batch 4 (30 Oct 2026). Eldritch Knight and Psi Warrior want INT, the Banneret CHA, the Arcane Archer DEX and INT
    // (RPGBOT: INT 14 for the INT subclasses, the Arcane Archer trims CON for INT; point buy, Adam 29 Nov 2026).
    fighter: { battleMaster: {}, champion: {}, samurai: {}, cavalier: {}, echoKnight: {}, runeKnight: { runes: ["fire", "stone"] },
      eldritchKnight: { abilities: { str: 17, dex: 8, con: 16, int: 14, wis: 10, cha: 8 }, spells: ["fireBolt", "shield", "magicMissile", "scorchingRay", "fireball"] },
      psiWarrior: { abilities: { str: 17, dex: 8, con: 16, int: 14, wis: 10, cha: 8 } },
      banneret: { abilities: { str: 17, dex: 8, con: 16, int: 8, wis: 10, cha: 14 } },
      arcaneArcher: { weapon: "longbow", armor: "studdedLeather", fightingStyle: "archery", position: "back", abilities: { str: 8, dex: 17, con: 15, int: 14, wis: 12, cha: 8 },
        asi: { 4: { dex: 1, con: 1 }, 6: { dex: 2 }, 8: { con: 2 }, 12: { con: 2 }, 14: { int: 2 }, 16: { wis: 2 }, 19: "boonOfCombatProwess" } } },
    monk: { openHand: {}, mercy: {}, shadow: {}, elements: {}, ascendantDragon: { dragonElement: "fire" }, astralSelf: {}, drunkenMaster: {}, kensei: {}, longDeath: {}, sunSoul: {},
      // Warrior of the Mystic Arts (R3): the book's suggested spells (Jump left out: not modelled), RPGBOT's top Sorcerer picks for its 2nd- to 4th-level slots.
      mysticArts: { spells: ["bladeWard", "thunderclap", "shield", "magicMissile", "chromaticOrb", "mirrorImage", "scorchingRay", "haste", "greaterInvisibility"] } },
    // The 2025 Artificer's subclasses (Adam, 23 Nov 2026): the guides' items and stored spell for each. The Armorer (Guardian) and the
    // Battle Smith fight in melee: Thunder Pulse in plate with a shield; a longsword (its +1 Weapon makes Battle Ready use INT) and a shield.
    artificer: {
      alchemist: { storedSpell: "melfsAcidArrow" },
      armorer: { weapon: "thunderPulse", armor: "plate", shield: true, position: "front", replicate: ["shield", "armor", "ringOfProtection"], storedSpell: "lightningBolt" },
      artillerist: { storedSpell: "fireball" },
      battleSmith: { weapon: "longsword", armor: "halfPlate", shield: true, position: "front", replicate: ["weapon", "shield", "armor", "ringOfProtection"], storedSpell: "heatMetal" },
      cartographer: { storedSpell: "callLightning" },
      reanimator: { storedSpell: "lightningBolt" },
    },
    druid: { moon: {}, land: { landType: "temperate" }, sea: {}, stars: { starryForm: "archer" }, dreams: {}, shepherd: { spiritTotem: "bear" }, spores: {}, wildfire: {} },
  };
  // Phase C feat sheets (Adam, 30 Oct 2026): one per class on its base example, kept apart so Phase A and B
  // yardsticks don't move. Picks follow the optimisation guides, what's best at the table, not what the
  // simulator rewards: the main ability to 20 (through half-feats where they fit), then each class's top-scored
  // feats. Their Origin picks and scores are on the plan page. Boons at 19 count from batch C2. 29 Nov 2026 (Adam): Paladin
  // Magic Initiate (top in both guides), Monk Tavern Brawler, Sorcerer and Wizard Boon of Fate, an Artificer sheet; the subclass
  // templates are built on these.
  const FEAT_SHEETS = {
    barbarian: { originFeat: ["lucky"], weapon: "glaive", asi: { 4: { feat: "greatWeaponMaster", str: 1 }, 8: { str: 2 }, 12: { feat: "polearmMaster", dex: 1 }, 16: { feat: "sentinel", dex: 1 }, 19: { feat: "boonOfCombatProwess", con: 1 } } },
    bard: { originFeat: ["musician"], asi: { 4: { feat: "warCaster", cha: 1 }, 8: { cha: 2 }, 12: { feat: "feyTouched", wis: 1 }, 16: { feat: "mageSlayer", dex: 1 }, 19: { feat: "boonOfFate", cha: 1 } }, extraSpells: [{ id: "bless", arma: true, source: "feat", feat: "feyTouched", minLevel: 12 }] },
    cleric: { originFeat: ["magicInitiate"], asi: { 4: { feat: "warCaster", wis: 1 }, 8: { wis: 2 }, 12: { feat: "inspiringLeader", cha: 1 }, 16: { feat: "feyTouched", cha: 1 }, 19: { feat: "boonOfFate", wis: 1 } }, extraSpells: [{ id: "shield", arma: true, source: "feat", feat: "magicInitiate" }, { id: "command", arma: true, source: "feat", feat: "feyTouched", minLevel: 16 }] },
    druid: { originFeat: ["magicInitiate"], asi: { 4: { feat: "warCaster", wis: 1 }, 8: { wis: 2 }, 12: { feat: "feyTouched", cha: 1 }, 16: { feat: "inspiringLeader", cha: 1 }, 19: { feat: "boonOfTheBrightSun", wis: 1 } }, extraSpells: [{ id: "shield", arma: true, source: "feat", feat: "magicInitiate" }, { id: "bless", arma: true, source: "feat", feat: "feyTouched", minLevel: 12 }] },
    fighter: { originFeat: ["lucky"], weapon: "glaive", asi: { 4: { feat: "greatWeaponMaster", str: 1 }, 6: { feat: "polearmMaster", str: 1 }, 8: { str: 1, con: 1 }, 12: { feat: "sentinel", dex: 1 }, 14: { feat: "heavyArmorMaster", con: 1 }, 16: { feat: "mageSlayer", dex: 1 }, 19: { feat: "boonOfCombatProwess", con: 1 } } },
    monk: { originFeat: ["tavernBrawler"], asi: { 4: { feat: "grappler", dex: 1 }, 8: { feat: "mageSlayer", dex: 1 }, 12: { feat: "skulker", dex: 1 }, 16: { feat: "inspiringLeader", wis: 1 }, 19: { feat: "boonOfCombatProwess", dex: 1 } } },
    paladin: { originFeat: ["magicInitiate"], initiateList: "wizard", asi: { 4: { feat: "sentinel", str: 1 }, 8: { str: 2 }, 12: { feat: "warCaster", cha: 1 }, 16: { feat: "inspiringLeader", cha: 1 }, 19: { feat: "boonOfCombatProwess", cha: 1 } }, extraSpells: [{ id: "shield", arma: true, source: "feat", feat: "magicInitiate" }] },
    ranger: { originFeat: ["magicInitiate"], asi: { 4: { feat: "mageSlayer", dex: 1 }, 8: { dex: 2 }, 12: { feat: "warCaster", wis: 1 }, 16: { feat: "feyTouched", wis: 1 }, 19: { feat: "boonOfCombatProwess", dex: 1 } }, extraSpells: [{ id: "shield", arma: true, source: "feat", feat: "magicInitiate" }, { id: "bless", arma: true, source: "feat", feat: "feyTouched", minLevel: 16 }] },
    rogue: { originFeat: ["lucky"], asi: { 4: { feat: "skulker", dex: 1 }, 8: { feat: "mageSlayer", dex: 1 }, 10: { dex: 1, con: 1 }, 12: { wis: 1, con: 1 }, 16: { feat: "inspiringLeader", wis: 1 }, 19: { feat: "boonOfCombatProwess", dex: 1 } } },
    sorcerer: { originFeat: ["lucky"], asi: { 4: { feat: "warCaster", cha: 1 }, 8: { cha: 2 }, 12: { feat: "feyTouched", wis: 1 }, 16: { feat: "mageSlayer", dex: 1 }, 19: { feat: "boonOfFate", cha: 1 } }, extraSpells: [{ id: "command", arma: true, source: "feat", feat: "feyTouched", minLevel: 12 }] },
    warlock: { originFeat: ["lucky"], asi: { 4: { feat: "warCaster", cha: 1 }, 8: { cha: 2 }, 12: { feat: "feyTouched", wis: 1 }, 16: { feat: "mageSlayer", dex: 1 }, 19: { feat: "boonOfFate", cha: 1 } }, extraSpells: [{ id: "command", arma: true, source: "feat", feat: "feyTouched", minLevel: 12 }] },
    wizard: { originFeat: ["lucky"], asi: { 4: { feat: "warCaster", int: 1 }, 8: { int: 2 }, 12: { feat: "feyTouched", wis: 1 }, 16: { feat: "mageSlayer", dex: 1 }, 19: { feat: "boonOfFate", int: 1 } }, extraSpells: [{ id: "command", arma: true, source: "feat", feat: "feyTouched", minLevel: 12 }] },
    // The 2025 Artificer (Adam, 29 Nov 2026): Magic Initiate (top in both guides; Shield, as the other casters' sheets), War Caster, INT,
    // Fey Touched (Command, as the arcane casters), CON, Boon of Fate.
    artificer: { originFeat: ["magicInitiate"], initiateList: "wizard", asi: { 4: { feat: "warCaster", int: 1 }, 8: { int: 2 }, 12: { feat: "feyTouched", wis: 1 }, 16: { con: 2 }, 19: { feat: "boonOfFate", int: 1 } },
      extraSpells: [{ id: "shield", arma: true, source: "feat", feat: "magicInitiate" }, { id: "command", arma: true, source: "feat", feat: "feyTouched", minLevel: 12 }] },
  };
  for (const [cls, f] of Object.entries(FEAT_SHEETS)) {
    const base = SHEETS.find(s => s.id === `tpl-${cls}`), { extraSpells, ...rest } = f;
    SHEETS.push(Object.assign({}, base, rest, {
      id: `tpl-${cls}-feats`, name: `Template: ${base.short} (feats)`, short: `${base.short} (feats)`, useFeats: true, featSheet: true, group: "Feat templates",
      // A feat spell the class list already has stays its ordinary entry, so nothing is lost at low levels.
      spells: (base.spells || []).concat((extraSpells || []).filter(x => !(base.spells || []).some(r => (typeof r === "string" ? r : r.id) === x.id))),
    }));
  }
  // The subclass templates, the chart's baseline (Adam, 29 Nov 2026, dpr/TEMPLATE_FEATS_PLAN.md): each subclass on its class's feat
  // sheet (useFeats: its Origin feat, feats by level, Epic Boon), with the class's species. Subclass extras win (weapon, armour,
  // abilities, spells), then the subclass's own feat list where the class list doesn't suit its kit. Species: RPGBOT's top modelled
  // pick, or Human "when in doubt" (Adam) with the next Origin feat the guides rate top. Backgrounds: the PHB's older-books
  // sidebar (any Origin feat, +2 / +1 or +1 / +1 / +1), so no background field.
  const featSpell = (id, feat, extra) => Object.assign({ id, arma: true, source: "feat", feat }, extra);
  const SPECIES_BY_CLASS = {
    barbarian: { species: { name: "Goliath", giant: "fire" } },
    bard: { species: { name: "Orc" } },
    cleric: { species: { name: "Orc" } },
    druid: { species: { name: "Orc" } },
    fighter: { species: { name: "Goliath", giant: "fire" } },
    monk: { species: { name: "Elf", lineage: "wood" } },
    // Human "when in doubt" (Adam): no modelled species is RPGBOT's top pick for these five.
    paladin: { species: { name: "Human" }, originFeat: ["magicInitiate", "lucky"] },
    ranger: { species: { name: "Human" }, originFeat: ["magicInitiate", "lucky"] },
    // Magic Initiate (Cleric) for a Human arcane caster: Healing Word (RPGBOT's Sorcerer guide names it).
    sorcerer: { species: { name: "Human" }, originFeat: ["lucky", "magicInitiate"], initiateList: "cleric", extraSpells: [featSpell("healingWord", "magicInitiate")] },
    wizard: { species: { name: "Human" }, originFeat: ["lucky", "magicInitiate"], initiateList: "cleric", extraSpells: [featSpell("healingWord", "magicInitiate")] },
    artificer: { species: { name: "Human" }, originFeat: ["magicInitiate", "alert"] },
    rogue: { species: { name: "Halfling" } },
    warlock: { species: { name: "Tiefling", legacy: "infernal" } },
  };
  // Subclasses whose kit the class feat list doesn't suit (Adam, 29 Nov 2026: "The feat list stuff is ok"). Abilities the feats
  // raise: Mage Slayer and Sentinel STR or DEX; War Caster and Fey Touched INT, WIS or CHA; Sharpshooter and Defensive Duelist DEX.
  // Each subclass's own feats (Adam, 29 Nov 2026). asi: a whole list where the class list doesn't suit the kit ("The feat list stuff
  // is ok"); asiPatch: levels changed on the class list by the variety pass ("Yes build as proposed", TEMPLATE_FEATS_PLAN.md):
  // a feat a guide names for that subclass first, then the guides' other top picks spread by what suits the subclass's play.
  // Abilities the feats raise: Mage Slayer, Sentinel, Weapon Master STR or DEX; War Caster, Fey Touched, Shadow Touched, Elemental
  // Adept, Cold Caster, Genie Magic INT, WIS or CHA; Inspiring Leader WIS or CHA; Sharpshooter and Defensive Duelist DEX; Shield
  // Master STR; Heavy Armor Master STR or CON; Chef CON or WIS; Poisoner DEX or INT; Desperate Resilience STR or CON.
  // Shadow Touched's spell: Cause Fear (necromancy, a WIS-save condition). Genie Magic's: Chromatic Orb (a Sorcerer level 1 action spell).
  const SHADOW = minLevel => featSpell("causeFear", "shadowTouched", { minLevel });
  const SUBCLASS_FEATS = {
    barbarian: {
      // Beast claws aren't heavy: no Great Weapon Master or Polearm Master.
      beast: { asi: { 4: { feat: "sentinel", str: 1 }, 8: { str: 2 }, 12: { feat: "mageSlayer", dex: 1 }, 16: { con: 2 }, 19: { feat: "boonOfCombatProwess", con: 1 } } },
      battlerager: { species: { name: "Dwarf" } },   // Dwarves only (the build check's rule).
      zealot: { asiPatch: { 19: { feat: "boonOfFortitude", con: 1 } } },                 // RPGBOT (Zealot)
      berserker: { asiPatch: { 19: { feat: "boonOfIrresistibleOffense", str: 1 } } },    // RPGBOT praises it for Barbarians
      // The plan had Zhentarim Tactics here, but it needs the Zhentarim Ruffian Origin feat: Mage Slayer (DM 5/5) instead.
      stormHerald: { asiPatch: { 16: { feat: "mageSlayer", dex: 1 } } },
      wildMagic: { asiPatch: { 16: { feat: "mageSlayer", dex: 1 } } },
      ancestralGuardian: { originFeat: ["tough"] },                                      // the tank: RPGBOT Green, DM 4/5
    },
    bard: {
      // RPGBOT: Defensive Duelist is consistent for a Valor Bard; the same for the Swords Bard's blade.
      valor: { asi: { 4: { feat: "warCaster", cha: 1 }, 8: { cha: 2 }, 12: { feat: "feyTouched", wis: 1 }, 16: { feat: "defensiveDuelist", dex: 1 }, 19: { feat: "boonOfFate", cha: 1 } } },
      swords: { asi: { 4: { feat: "warCaster", cha: 1 }, 8: { cha: 2 }, 12: { feat: "feyTouched", wis: 1 }, 16: { feat: "defensiveDuelist", dex: 1 }, 19: { feat: "boonOfFate", cha: 1 } } },
      // The support bards: Inspiring Leader (DM 5/5) for Mage Slayer.
      glamour: { asiPatch: { 16: { feat: "inspiringLeader", wis: 1 } } },
      lore: { asiPatch: { 16: { feat: "inspiringLeader", wis: 1 } } },
      eloquence: { asiPatch: { 16: { feat: "inspiringLeader", wis: 1 } } },
      whispers: { asiPatch: { 12: { feat: "shadowTouched", wis: 1 } }, extraSpells: [SHADOW(12)] },   // DM 5/5
    },
    cleric: {
      light: { asiPatch: { 12: { feat: "elementalAdept", cha: 1 } }, adeptElements: ["fire"] },        // RPGBOT (Light)
      war: { asiPatch: { 16: { feat: "weaponMaster", dex: 1 }, 19: { feat: "boonOfCombatProwess", wis: 1 } } },   // RPGBOT (War)
      life: { originFeat: ["healer"] },                                                                  // RPGBOT (Life)
      trickery: { asiPatch: { 12: { feat: "shadowTouched", cha: 1 } }, extraSpells: [SHADOW(12)] },     // DM 5/5
    },
    druid: {
      moon: { originFeat: ["tough"], asiPatch: { 16: { feat: "sentinel", dex: 1 } } },                  // RPGBOT (Moon)
      spores: { asiPatch: { 12: { feat: "coldCaster", cha: 1 } } },                                     // RPGBOT (Spores)
      wildfire: { asiPatch: { 12: { feat: "elementalAdept", cha: 1 } }, adeptElements: ["fire"] },      // RPGBOT (Wildfire)
    },
    fighter: {
      // A bow: Sharpshooter (its +1 counts; cover and long range aren't modelled) in place of the melee feats.
      arcaneArcher: { asi: { 4: { feat: "sharpshooter", dex: 1 }, 6: { dex: 2 }, 8: { con: 2 }, 12: { con: 2 }, 14: { int: 2 }, 16: { wis: 2 }, 19: { feat: "boonOfCombatProwess", dex: 1 } } },
      // RPGBOT: War Caster is essential for an Eldritch Knight (Heavy Armor Master's place), Fey Touched recommended (Sentinel's).
      eldritchKnight: { asi: { 4: { feat: "greatWeaponMaster", str: 1 }, 6: { feat: "polearmMaster", str: 1 }, 8: { str: 1, con: 1 }, 12: { feat: "feyTouched", int: 1 }, 14: { feat: "warCaster", int: 1 }, 16: { feat: "mageSlayer", dex: 1 }, 19: { feat: "boonOfCombatProwess", con: 1 } },
        extraSpells: [featSpell("command", "feyTouched", { minLevel: 12 })] },
      banneret: { asiPatch: { 12: { feat: "inspiringLeader", cha: 1 } } },                      // DM 4/5; its CHA
      champion: { asiPatch: { 19: { feat: "boonOfFortunesFavor", con: 1 } } },                  // RPGBOT Blue for Fighters
      battleMaster: { asiPatch: { 19: { feat: "boonOfFortunesFavor", con: 1 } } },
      cavalier: { asiPatch: { 19: { feat: "boonOfDesperateResilience", con: 1 } } },            // RPGBOT Blue for melee; DM 5/5
      echoKnight: { asiPatch: { 19: { feat: "boonOfDesperateResilience", con: 1 } } },
      samurai: { asiPatch: { 19: { feat: "boonOfDesperateResilience", con: 1 } } },
    },
    monk: {
      openHand: { asiPatch: { 19: { feat: "boonOfFortitude", con: 1 } } },                      // RPGBOT (Open Hand)
      elements: { asiPatch: { 8: { feat: "coldCaster", wis: 1 } } },                            // RPGBOT (Elements)
      drunkenMaster: { asiPatch: { 19: { feat: "boonOfFortunesFavor", con: 1 } } },              // RPGBOT Green for Monks
      kensei: { asiPatch: { 19: { feat: "boonOfFortunesFavor", con: 1 } } },
    },
    paladin: {
      // DEX in place of STR: the feats that raise STR raise DEX.
      nobleGenies: { asi: { 4: { feat: "sentinel", dex: 1 }, 8: { dex: 2 }, 12: { feat: "warCaster", cha: 1 }, 16: { feat: "inspiringLeader", cha: 1 }, 19: { feat: "boonOfCombatProwess", cha: 1 } } },
      // The damage oaths: a greatsword and Great Weapon Fighting, Great Weapon Master at 4 (RPGBOT Blue; DM 5/5).
      vengeance: { weapon: "greatsword", shield: false, fightingStyle: "greatWeaponFighting", asiPatch: { 4: { feat: "greatWeaponMaster", str: 1 } } },
      conquest: { weapon: "greatsword", shield: false, fightingStyle: "greatWeaponFighting", asiPatch: { 4: { feat: "greatWeaponMaster", str: 1 } } },
      // The protector oaths: Shield Master at 4 (RPGBOT Blue; DM 4/5).
      crown: { asiPatch: { 4: { feat: "shieldMaster", str: 1 } } },
      redemption: { asiPatch: { 4: { feat: "shieldMaster", str: 1 } } },
      ancients: { asiPatch: { 16: { feat: "resilient", con: 1 } }, resilientSave: "con" },      // RPGBOT Blue
      devotion: { asiPatch: { 19: { feat: "boonOfFortunesFavor", con: 1 } } },                  // RPGBOT Blue
      glory: { asiPatch: { 19: { feat: "boonOfFortunesFavor", con: 1 } } },
    },
    ranger: {
      feyWanderer: { asiPatch: { 16: { feat: "inspiringLeader", wis: 1 } } },                   // DM 5/5; its WIS
      hunter: { asiPatch: { 19: { feat: "boonOfFortunesFavor", con: 1 } } },                    // RPGBOT Blue
      gloomStalker: { asiPatch: { 19: { feat: "boonOfFortunesFavor", con: 1 } } },
    },
    rogue: {
      thief: { originFeat: ["healer"] },                                                        // RPGBOT (Thief, Fast Hands)
      assassin: { asiPatch: { 16: { feat: "poisoner", dex: 1 } } },                             // RPGBOT (Assassin, Envenom)
      // Fey Touched for its WIS +1 (Inspiring Leader at 16 needs WIS 13): RPGBOT names spell feats for it.
      arcaneTrickster: { asiPatch: { 12: { feat: "feyTouched", wis: 1 } }, extraSpells: [featSpell("command", "feyTouched", { minLevel: 12 })] },
      inquisitive: { asiPatch: { 19: { feat: "boonOfFortunesFavor", con: 1 } } },               // RPGBOT Blue
      scout: { asiPatch: { 19: { feat: "boonOfFortunesFavor", con: 1 } } },
    },
    sorcerer: {
      draconic: { asiPatch: { 12: { feat: "elementalAdept", wis: 1 } }, adeptElements: ["fire"] },        // RPGBOT (Draconic)
      storm: { asiPatch: { 12: { feat: "elementalAdept", wis: 1 } }, adeptElements: ["lightning"] },      // one damage type
      shadow: { asiPatch: { 12: { feat: "shadowTouched", wis: 1 } }, extraSpells: [SHADOW(12)] },          // DM 5/5
      divineSoul: { asiPatch: { 16: { feat: "inspiringLeader", wis: 1 } } },                              // the support sorcerer
    },
    warlock: {
      genie: { asiPatch: { 12: { feat: "genieMagic", cha: 1 } }, extraSpells: [{ id: "chromaticOrb", seat: 1, source: "feat", feat: "genieMagic", minLevel: 12 }] },   // RPGBOT Green, DM 4/5
      celestial: { asiPatch: { 16: { feat: "inspiringLeader", wis: 1 } } },                     // DM 5/5; the healing pact
      greatOldOne: { asiPatch: { 12: { feat: "shadowTouched", wis: 1 } }, extraSpells: [SHADOW(12)] },   // DM 5/5
      fathomless: { asiPatch: { 16: { feat: "resilient", con: 1 } }, resilientSave: "con" },    // RPGBOT Green
    },
    wizard: {
      evoker: { asiPatch: { 12: { feat: "elementalAdept", wis: 1 } }, adeptElements: ["fire"] },          // RPGBOT (Evoker)
      illusionist: { asiPatch: { 12: { feat: "shadowTouched", wis: 1 } }, extraSpells: [SHADOW(12)] },   // DM 5/5
      diviner: { asiPatch: { 19: { feat: "boonOfFortunesFavor", con: 1 } } },                   // RPGBOT Blue
      abjurer: { asiPatch: { 19: { feat: "boonOfFortunesFavor", con: 1 } } },
    },
    artificer: {
      battleSmith: { asiPatch: { 12: { feat: "sentinel", dex: 1 } } },                          // RPGBOT (Battle Smith), DM 5/5
      armorer: { asiPatch: { 16: { feat: "heavyArmorMaster", con: 1 } } },                      // DM 5/5; it wears plate
      artillerist: { asiPatch: { 16: { feat: "chef", con: 1 } } },                              // RPGBOT (Artillerist)
    },
  };
  const names = (window.DPR_SUBCLASSES || {});
  const refId = r => (typeof r === "string" ? r : r.id);
  const addSpells = (list, more) => (list || []).concat((more || []).filter(x => !(list || []).some(r => refId(r) === x.id)));
  for (const [cls, subs] of Object.entries(SUBCLASS_EXAMPLES)) {
    const base = SHEETS.find(s => s.id === `tpl-${cls}`), { extraSpells: featSpells, ...featRest } = FEAT_SHEETS[cls];
    const { extraSpells: speciesSpells, ...species } = SPECIES_BY_CLASS[cls];
    for (const [sub, extra] of Object.entries(subs)) {
      const data = names[`${cls}:${sub}`] || { name: sub }, { asiPatch, extraSpells: ownSpells, ...own } = (SUBCLASS_FEATS[cls] || {})[sub] || {};
      // The feat levels: the subclass's own list, or the class feat list with the subclass's changes.
      const asi = Object.assign({}, own.asi || featRest.asi, asiPatch);
      const origin = own.originFeat || species.originFeat || featRest.originFeat;
      const taken = new Set([].concat(origin).concat(Object.values(asi).map(x => (typeof x === "string" ? x : x && x.feat)).filter(Boolean)));
      // The subclass's spell list (or the class's), then the spells of the feats it takes (a spell naming a feat it swapped out is
      // dropped), the species' and the subclass's own feats' spells.
      const keep = list => (list || []).filter(x => !x.feat || taken.has(x.feat));
      const spells = addSpells(addSpells(addSpells(extra.spells || base.spells, keep(featSpells)), keep(speciesSpells)), ownSpells);
      // The Epic Boon's + 1 (Adam, 29 Nov 2026: "ensure epic boons are selected properly"): where a player puts it, on a score it
      // raises a modifier for, the highest odd score the boon allows at 18; the sheet's own pick when none is odd.
      const boon = asi[19] && typeof asi[19] === "object" && asi[19].feat;
      if (boon && window.DPR_CLASSES && window.DPR_FEATS) {
        const allowed = (window.DPR_FEATS[boon] || {}).ability || [];
        const sc = window.DPR_CLASSES.scoresAt(Object.assign({}, base, featRest, species, extra, own, { asi }), 18);
        const odd = allowed.filter(ab => sc[ab] % 2 === 1 && sc[ab] < 30).sort((x, y) => sc[y] - sc[x] || allowed.indexOf(x) - allowed.indexOf(y));
        if (odd.length) asi[19] = { feat: boon, [odd[0]]: 1 };
      }
      SHEETS.push(Object.assign({}, base, featRest, species, extra, own, { asi, originFeat: origin }, {
        id: `tpl-${cls}-${sub}`, name: `Template: ${base.short} - ${data.name}`, short: `${base.short} - ${data.name}`, subclass: true, useFeats: true,
        // Hidden from the menus since the refined Nat 1 Gaming builds (Adam, 9 Nov 2026); tests and the builder still use them.
        hidden: true, spells,
        classes: Object.fromEntries(Object.entries(base.classes).map(([l, c]) => [l, Number(l) >= 3 ? `${c}:${sub}` : c])),
      }));
    }
  }
  // Phase C species sheets (30 Oct 2026): each of the ten on a feat sheet that suits it, kept apart from the feat sheets.
  const SPECIES_SHEETS = {
    aasimar: { on: "paladin", species: { name: "Aasimar" } },
    dragonborn: { on: "fighter", species: { name: "Dragonborn", ancestry: "fire" } },
    dwarf: { on: "cleric", species: { name: "Dwarf" } },
    elf: { on: "ranger", species: { name: "Elf", lineage: "wood" } },
    gnome: { on: "wizard", species: { name: "Gnome" } },
    goliath: { on: "barbarian", species: { name: "Goliath", giant: "fire" } },
    halfling: { on: "rogue", species: { name: "Halfling" } },
    human: { on: "bard", species: { name: "Human" }, originFeat: ["musician", "lucky"] },
    orc: { on: "fighter", species: { name: "Orc" } },
    tiefling: { on: "warlock", species: { name: "Tiefling", legacy: "infernal" } },
  };
  for (const [id, { on, ...rest }] of Object.entries(SPECIES_SHEETS)) {
    const base = SHEETS.find(s => s.id === `tpl-${on}-feats`), who = rest.species.name;
    SHEETS.push(Object.assign({}, base, rest, { id: `tpl-species-${id}`, name: `Template: ${who} ${SHEETS.find(s => s.id === `tpl-${on}`).short}`, short: `${who} ${SHEETS.find(s => s.id === `tpl-${on}`).short}`, featSheet: false, speciesSheet: true, group: "Species templates" }));
  }
  // The yardstick party for calibration (Adam, 7 Nov 2026): five full-power characters, subclass and feats both,
  // a balanced group by role (nat1gaming.com's 5.5e hub role table: martial, tank, control, support, ranged), each
  // subclass the top one its class guide ranks for the role and each build as that subclass's nat1gaming guide gives it.
  // Deviations, each noted on its sheet. Spells listed without a level open when the build has the slots for them.
  const YARD = (cls, sub, extra) => Object.assign({
    classes: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, i + 1 >= 3 ? `${cls}:${sub}` : cls])),
    useFeats: true, subclass: true, group: "Yardstick party", show: true,
  }, extra);
  SHEETS.push(
    YARD("fighter", "echoKnight", { id: "yard-fighter", name: "Yardstick: Echo Knight Fighter", short: "Echo Knight Fighter",
      species: { name: "Goliath", giant: "hill" }, originFeat: ["tough"],   // Farmer background
      abilities: { str: 17, dex: 10, con: 16, int: 8, wis: 14, cha: 8 },
      asi: { 4: { feat: "greatWeaponMaster", str: 1 }, 6: { feat: "sentinel", str: 1 }, 8: { feat: "mageSlayer", str: 1 }, 12: { con: 2 }, 14: { con: 2 },
        16: { feat: "resilient", wis: 1 }, 19: { feat: "boonOfCombatProwess", str: 1 } }, resilientSave: "wis",
      weapon: "greataxe", armor: "chainMail", fightingStyle: "defense", spells: [],
      notes: ["nat1gaming Echo Knight guide. Its level table takes Shield Master at 4, but its own build is a two-hander (Greataxe, Defense), so Great Weapon Master (A+ in its Fighter guide) is taken there instead."] }),
    YARD("paladin", "conquest", { id: "yard-paladin", name: "Yardstick: Conquest Paladin", short: "Conquest Paladin",
      species: { name: "Goliath", giant: "hill" }, originFeat: ["tough"],   // Farmer background
      abilities: { str: 17, dex: 8, con: 16, int: 8, wis: 8, cha: 15 },
      asi: { 4: { feat: "shieldMaster", str: 1 }, 8: { feat: "warCaster", cha: 1 }, 12: { cha: 2 }, 16: { cha: 2 }, 19: { feat: "boonOfCombatProwess", str: 1 } },
      weapon: "trident", armor: "chainMail", shield: true, fightingStyle: "protection",
      // Divine Smite comes with Paladin's Smite (2): listing it as a spell would replace the class's free use.
      spells: ["bless", "thunderousSmite", "wrathfulSmite", "shieldOfFaith", "compelledDuel", "aid", "lesserRestoration", "dispelMagic", "revivify",
        "auraOfVitality", "banishment", "deathWard", "holyWeapon", "circleOfPower"],
      notes: ["nat1gaming Conquest Paladin guide (Conquest and Vengeance both A tier in its Paladin guide; Conquest for the tank seat). Oath spells come with the subclass."] }),
    YARD("wizard", "diviner", { id: "yard-wizard", name: "Yardstick: Divination Wizard", short: "Divination Wizard",
      species: { name: "Aasimar" }, originFeat: ["alert"],   // Criminal background
      abilities: { str: 8, dex: 16, con: 15, int: 17, wis: 8, cha: 8 },
      asi: { 4: { feat: "warCaster", int: 1 }, 8: { feat: "resilient", con: 1 }, 12: { int: 2 }, 16: { con: 2 }, 19: { feat: "boonOfFate", int: 1 } }, resilientSave: "con",
      weapon: "dagger", armor: "none",
      spells: ["fireBolt", "tollTheDead", "magicMissile", "shield", "silveryBarbs", "absorbElements", "silentImage", "web", "suggestion", "scorchingRay", "counterspell", "hypnoticPattern",
        "dispelMagic", "polymorph", "dimensionDoor", "conjureMinorElementals", "wallOfFire", "wallOfForce", "massSuggestion", "crownOfStars", "reverseGravity", "dominateMonster",
        "maze", "antimagicField", "foresight", "truePolymorph", "wish", "meteorSwarm", "shapechange", "forcecage"],
      spellMastery: ["silentImage", "suggestion"], signatureSpells: ["counterspell", "dispelMagic"],
      notes: ["nat1gaming Divination Wizard guide (A+ in its Wizard guide). Illusory Dragon isn't in the spell library, so it's left out."] }),
    YARD("bard", "lore", { id: "yard-bard", name: "Yardstick: Lore Bard", short: "Lore Bard",
      species: { name: "Aasimar" }, originFeat: ["musician"],   // Entertainer background
      abilities: { str: 8, dex: 16, con: 15, int: 8, wis: 8, cha: 17 },
      asi: { 4: { feat: "inspiringLeader", cha: 1 }, 8: { feat: "resilient", con: 1 }, 12: { cha: 2 }, 16: { con: 2 }, 19: { feat: "boonOfFate", cha: 1 } }, resilientSave: "con",
      weapon: "dagger", armor: "leather",
      spells: ["viciousMockery", { id: "faerieFire", maxLevel: 9 }, "healingWord", "suggestion", { id: "aid", maxLevel: 12 }, "dispelMagic", "hypnoticPattern",
        { id: "counterspell", minLevel: 6 }, { id: "revivify", minLevel: 6 }, { id: "polymorph", maxLevel: 15 }, "dimensionDoor", "greaterRestoration",
        { id: "scorchingRay", minLevel: 10 }, { id: "conjureMinorElementals", minLevel: 10 }, { id: "wallOfForce", minLevel: 11 }, "massSuggestion", { id: "crownOfStars", minLevel: 13 },
        "maze", "simulacrum", "wish", { id: "truePolymorph", minLevel: 18 }, { id: "massHeal", minLevel: 19 }, { id: "powerWordHeal", minLevel: 20 }, { id: "powerWordKill", minLevel: 20 }, { id: "shapechange", minLevel: 20 }],
      notes: ["nat1gaming Lore Bard guide (A- in its Bard guide; Swords is A+ but a melee build, and this is the support seat). Its 19th-level \"Boon of Luck\" isn't a 2024 boon: Boon of Fate is taken in its place. Counterspell and Revivify come from Magical Discoveries (6); the level-10 picks from Magical Secrets."] }),
    YARD("warlock", "fiend", { id: "yard-warlock", name: "Yardstick: Fiend Warlock", short: "Fiend Warlock",
      species: { name: "Aasimar" }, originFeat: ["musician"],   // Entertainer background
      abilities: { str: 8, dex: 16, con: 15, int: 8, wis: 8, cha: 17 },
      asi: { 4: { feat: "inspiringLeader", cha: 1 }, 8: { feat: "resilient", con: 1 }, 12: { cha: 2 }, 16: { con: 2 }, 19: { feat: "boonOfFate", cha: 1 } }, resilientSave: "con",
      weapon: "dagger", armor: "leather", invocations: ["pactOfTheChain", "agonizingBlast", "pactOfTheTome"],
      spells: ["eldritchBlast", "armorOfAgathys", { id: "hex", maxLevel: 4 }, { id: "witchBolt", minLevel: 2, maxLevel: 6 }, "burningHands", "command", "scorchingRay", "suggestion",
        "mirrorImage", "counterspell", "fireball", "hypnoticPattern", "stinkingCloud", "dispelMagic", "fireShield", "shadowOfMoil", "wallOfFire", "banishment", "insectPlague",
        "holdMonster", { id: "holdPerson", minLevel: 17 },
        { id: "scatter", arcanum: true }, { id: "crownOfStars", arcanum: true }, { id: "dominateMonster", arcanum: true }, { id: "truePolymorph", arcanum: true }],
      notes: ["nat1gaming Fiend Warlock guide (A in its Warlock guide; picked over Genie, A+, whose plan needs positions: Adam, 7 Nov). Storm of Radiance isn't in the spell library, so it's left out. Pact of the Chain and Pact of the Tome have no fight effect here."] }),
  );
  // Import P 3f (Adam, 6 Dec 2026, A4): World of Warcraft example sheets, hidden, for the tests only: never a template, yardstick or
  // baseline (B6). Each is a subclass template with the book on and its WoW pieces.
  const WOW = (id, from, patch) => {
    const b = SHEETS.find(s => s.id === from);
    if (b) SHEETS.push(Object.assign({}, b, { booksOn: [].concat(b.booksOn || [], "WoW") }, patch,
      { id: `wow-${id}`, name: `WoW example: ${patch.short}`, hidden: true, group: "World of Warcraft examples", subclass: false, featSheet: false, speciesSheet: false }));
  };
  WOW("deathKnight", "tpl-paladin-vengeance", { short: "Death Knight (Vengeance)", classVariant: { paladin: "deathKnight" }, steedType: "undead" });
  WOW("demonHunter", "tpl-ranger-hunter", { short: "Demon Hunter (Hunter, Void Warrior)", classVariant: { ranger: "demonHunter" }, fightingStyle: "voidWarrior",
    spells: ["eldritchBlast", "mindSliver"].concat((SHEETS.find(s => s.id === "tpl-ranger-hunter") || {}).spells || []) });
  WOW("shaman", "tpl-barbarian-berserker", { short: "Shaman (Berserker, Totems)", totems: "tremor" });
  WOW("hunter", "tpl-ranger-beastMaster", { short: "Hunter (Beast Master, Ferocity)", petSpec: "ferocity" });
  WOW("hunterTenacity", "tpl-ranger-beastMaster", { short: "Hunter (Beast Master, Tenacity)", petSpec: "tenacity" });
  WOW("evoker", "tpl-sorcerer-draconic", { short: "Evoker (Devastation)", evokerSpells: "devastation" });
  // 3f-2: the subclasses, each on its class's base template (subclass from 3).
  const WOWSUB = (id, cls, sub, patch) => { const b = SHEETS.find(s => s.id === `tpl-${cls}`); if (b) WOW(id, `tpl-${cls}`, Object.assign({
    classes: Object.fromEntries(Object.entries(b.classes).map(([l, c]) => [l, Number(l) >= 3 && String(c).split(":")[0] === cls ? `${cls}:${sub}` : c])) }, patch)); };
  WOWSUB("elements", "barbarian", "elements", { short: "Path of the Elements" });
  WOWSUB("spiritualGuardian", "barbarian", "spiritualGuardian", { short: "Path of the Spiritual Guardian" });
  WOWSUB("discipline", "cleric", "discipline", { short: "Discipline Domain" });
  WOWSUB("shadow", "cleric", "shadow", { short: "Shadow Domain", spells: ["mindSpike", "dissonantWhispers", "sacredFlame", "tollTheDead", "bless", "healingWord", "spiritualWeapon", "spiritGuardians", "vampiricTouch"] });
  WOWSUB("mysticBrews", "monk", "mysticBrews", { short: "Warrior of Mystic Brews", mysticBrew: ["cinnamonDragon", "stumblingMonk"] });
  WOWSUB("holy", "paladin", "holy", { short: "Oath of the Holy" });
  WOWSUB("swashbuckler", "rogue", "swashbucklerWoW", { short: "Swashbuckler (WoW)" });
  WOWSUB("ebonBlade", "paladin", "ebonBlade", { short: "Death Knight (Ebon Blade, Unholy)", classVariant: { paladin: "deathKnight" }, ebonBladeSpells: "unholy", steedType: "undead" });
  WOWSUB("ebonBladeFrost", "paladin", "ebonBlade", { short: "Death Knight (Ebon Blade, Frost)", classVariant: { paladin: "deathKnight" }, ebonBladeSpells: "frost" });
  WOWSUB("ebonBladeBlood", "paladin", "ebonBlade", { short: "Death Knight (Ebon Blade, Blood)", classVariant: { paladin: "deathKnight" }, ebonBladeSpells: "blood" });
  WOWSUB("demonHunterSub", "ranger", "demonHunter", { short: "Demon Hunter (Havoc)", classVariant: { ranger: "demonHunter" }, demonHunterSpells: "havoc", weapon: "scimitar", offhand: "scimitar", shield: false, fightingStyle: "twoWeaponFighting" });
  // 3f-3: the feats, maneuvers and invocations.
  const asiAt = (from, l, patch) => Object.assign({}, (SHEETS.find(s => s.id === from) || {}).asi, { [l]: patch });
  WOW("battleMaster", "tpl-fighter-battleMaster", { short: "Battle Master (WoW maneuvers)", maneuvers: ["mortalStrike", "battleShout", "wardingManeuver", "demoralizingShout", "heroicLeap", "tripAttack", "precisionAttack", "riposte", "parry"] });
  WOW("legion", "tpl-warlock-fiend", { short: "Warlock (Pact of the Legion)", invocations: ["pactOfTheLegion", "agonizingBlast", "curseOfCorruption", "callOfTheVoid", "masterDemonologist", "expendableMinions"] });
  WOW("fireMage", "tpl-wizard-evoker", { short: "Mage (Hot Streak, Clearcasting)", asi: Object.assign(asiAt("tpl-wizard-evoker", 4, { feat: "hotStreak", int: 1 }), { 8: { feat: "clearcasting", int: 1 } }) });
  WOW("frostMage", "tpl-wizard-evoker", { short: "Mage (Fingers of Frost)", asi: asiAt("tpl-wizard-evoker", 4, { feat: "fingersOfFrost", int: 1 }) });
  WOW("brawler", "tpl-monk", { short: "Monk (Fists of Fury, Stagger and Sway, Elusive Brawler)", useFeats: true,
    asi: Object.assign(asiAt("tpl-monk", 4, { feat: "fistsOfFury", dex: 1 }), { 12: { feat: "staggerAndSway", wis: 1 }, 16: { feat: "elusiveBrawler", wis: 1 }, 19: { feat: "boonOfIrresistibleOffense", dex: 1 } }) });
  WOW("mistweaver", "tpl-cleric-life", { short: "Cleric (Enveloping Mist)", asi: asiAt("tpl-cleric-life", 4, { feat: "envelopingMist", wis: 1 }) });
  WOW("arathi", "tpl-paladin", { short: "Human Paladin (Arathi Heritage, Will to Survive)", species: { name: "Human" }, originFeat: ["arathiHeritage", "willToSurvive"], useFeats: true,
    asi: Object.assign(asiAt("tpl-paladin", 19, { feat: "boonOfCombatProwess", str: 1 })) });
  // 3f-4: the species, each on a subclass template that suits it.
  // One Origin feat (a Human template has two).
  const sp3 = (id, from, species, short) => WOW(`sp-${id}`, from, { short, species, originFeat: [].concat((SHEETS.find(s => s.id === from) || {}).originFeat || []).slice(0, 1) });
  sp3("elfNightborne", "tpl-wizard-evoker", { name: "Elf (WoW)", lineage: "nightborne" }, "Nightborne Elf Wizard");
  sp3("elfVoid", "tpl-warlock-fiend", { name: "Elf (WoW)", lineage: "voidElf" }, "Void Elf Warlock");
  sp3("gnome", "tpl-wizard-evoker", { name: "Gnome (WoW)" }, "Gnome Wizard");
  sp3("dracthyr", "tpl-sorcerer-draconic", { name: "Dracthyr" }, "Dracthyr Sorcerer");
  sp3("draenei", "tpl-cleric-life", { name: "Draenei", lineage: "lightforged" }, "Lightforged Draenei Cleric");
  sp3("earthen", "tpl-fighter-champion", { name: "Earthen" }, "Earthen Fighter");
  sp3("forsaken", "tpl-rogue-assassin", { name: "Forsaken" }, "Forsaken Rogue");
  sp3("haranir", "tpl-druid-land", { name: "Haranir" }, "Haranir Druid");
  sp3("mechagnome", "tpl-wizard-evoker", { name: "Mechagnome" }, "Mechagnome Wizard");
  sp3("pandaren", "tpl-monk-openHand", { name: "Pandaren" }, "Pandaren Monk");
  sp3("taurenMulgore", "tpl-fighter-champion", { name: "Tauren", lineage: "mulgore" }, "Mulgore Tauren Fighter");
  sp3("taurenHighmountain", "tpl-barbarian-berserker", { name: "Tauren", lineage: "highmountain" }, "Highmountain Tauren Barbarian");
  sp3("taurenTaunka", "tpl-paladin-devotion", { name: "Tauren", lineage: "taunka" }, "Taunka Tauren Paladin");
  sp3("troll", "tpl-barbarian-berserker", { name: "Troll", lineage: "zandalari" }, "Zandalari Troll Barbarian");
  sp3("vulpera", "tpl-rogue-thief", { name: "Vulpera" }, "Vulpera Rogue");
  sp3("worgen", "tpl-fighter-battleMaster", { name: "Worgen" }, "Worgen Fighter");
  // Package T (F1-F4; Adam, 8 Dec 2026: "Let's try it"; 4 Dec: "phase out the featless templates in favour of the ones with feats"):
  // the 15 featless templates are retired: hidden from every picker, named "(retired)", kept as the tests' fixtures and for saved parties
  // and sweeps that hold one (they still run). The defaults moved to the "(feats)" twins.
  const RETIRED = ["barbarian", "bard", "cleric", "druid", "fighter", "monk", "paladin", "ranger", "rogue", "sorcerer", "warlock", "wizard", "artificer"].map(c => `tpl-${c}`)
    .concat(["tpl-fighter-shield", "tpl-paladin-sorcerer"]);
  for (const s of SHEETS) if (RETIRED.includes(s.id)) Object.assign(s, { hidden: true, retired: true, name: `${s.name} (retired)` });
  window.DPR_SHEETS = SHEETS;
  (window.DPR_BUILDS = window.DPR_BUILDS || []).push(...SHEETS.map(s => window.DPR_CLASSES.expand(s)));
})();
