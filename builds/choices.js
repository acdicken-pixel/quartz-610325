// The sub-choices a character makes (BUILDER_SCOPE.md): one row for each, read by the build check (builds/classes.js) and by the
// builder's menus, so a new choice is one new row here. Option names for long lists come from the local library.
//
// A row:
//   field     the sheet field it fills
//   name      how it's shown
//   at        { class, level, sub } or { feat }, or a list of them: when it applies. level is a class level.
//   count     [[class level, how many], ...]: how many picks at that level. Without it, one pick.
//   default   what the templates use when the sheet leaves it out
//   options   [{ id, name, modelled }]: modelled false means it can be picked but has no effect here
//   spells    true: the options are spells from the given class's list, not a fixed list
//   countCheck false: the build check has its own rule for the count (Metamagic Adept's extra two)
(function () {
  const camel = name => name.replace(/[^A-Za-z ]/g, "").split(" ").map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w.toLowerCase())).join("");
  // Names to options; `modelled` lists the ids the simulator acts on.
  const list = (names, modelled) => names.map(name => { const id = camel(name); return { id, name, modelled: !modelled || modelled.includes(id) }; });
  const words = (pairs, off = []) => Object.entries(pairs).map(([id, name]) => ({ id, name, modelled: !off.includes(id) }));
  const ELEMENTS = words({ acid: "Acid", cold: "Cold", fire: "Fire", lightning: "Lightning", poison: "Poison" });

  const INVOCATIONS = ["Agonizing Blast", "Armor of Shadows", "Ascendant Step", "Aspect of the Moon", "Beast Speech", "Beguiling Influence", "Bewitching Whispers", "Bond of the Talisman", "Chains of Carceri",
    "Cloak of Flies", "Devil's Sight", "Devouring Blade", "Dreadful Word", "Eldritch Mind", "Eldritch Sight", "Eldritch Smite", "Eldritch Spear", "Eyes of the Rune Keeper", "Far Scribe", "Fiendish Vigor",
    "Gaze of Two Minds", "Ghostly Gaze", "Gift of the Depths", "Gift of the Ever-Living Ones", "Gift of the Protectors", "Grasp of Hadar", "Improved Pact Weapon", "Investment of the Chain Master", "Lance of Lethargy",
    "Lessons of the First Ones", "Lifedrinker", "Maddening Hex", "Mask of Many Faces", "Master of Myriad Forms", "Minions of Chaos", "Mire the Mind", "Misty Visions", "One with Shadows", "Otherworldly Leap",
    "Pact of the Blade", "Pact of the Chain", "Pact of the Tome", "Protection of the Talisman", "Rebuke of the Talisman", "Relentless Hex", "Repelling Blast", "Sculptor of Flesh", "Shroud of Shadow", "Sign of Ill Omen",
    "Thief of Five Fates", "Thirsting Blade", "Tomb of Levistus", "Trickster's Escape", "Undying Servitude", "Visions of Distant Realms", "Voice of the Chain Master", "Whispers of the Grave", "Witch Sight",
    // World of Warcraft (Import P 3f-3).
    "Pact of the Legion", "Call of the Void", "Curse of Corruption", "Expendable Minions", "Health Funnel", "Legion Summoning", "Master Demonologist"];
  const MANEUVERS = ["Ambush", "Bait and Switch", "Brace", "Commander's Strike", "Commanding Presence", "Disarming Attack", "Distracting Strike", "Evasive Footwork", "Feinting Attack", "Goading Attack", "Grappling Strike",
    "Lunging Attack", "Maneuvering Attack", "Menacing Attack", "Parry", "Precision Attack", "Pushing Attack", "Quick Toss", "Rally", "Riposte", "Sweeping Attack", "Tactical Assessment", "Trip Attack",
    // World of Warcraft (Import P 3f-3).
    "Battle Shout", "Demoralizing Shout", "Heroic Leap", "Mortal Strike", "Warding Maneuver"];
  // The World of Warcraft ones (the build check's book use).
  window.DPR_WOW_CHOICES = new Set(["pactOfTheLegion", "callOfTheVoid", "curseOfCorruption", "expendableMinions", "healthFunnel", "legionSummoning", "masterDemonologist", "battleShout", "demoralizingShout", "heroicLeap", "mortalStrike", "wardingManeuver"]);
  const STYLES = words({ archery: "Archery", defense: "Defense", dueling: "Dueling", greatWeaponFighting: "Great Weapon Fighting", twoWeaponFighting: "Two-Weapon Fighting", protection: "Protection", interception: "Interception",
    thrownWeaponFighting: "Thrown Weapon Fighting", unarmedFighting: "Unarmed Fighting", blessedWarrior: "Blessed Warrior", druidicWarrior: "Druidic Warrior", voidWarrior: "Void Warrior" });
  const METAMAGIC = ["Careful Spell", "Distant Spell", "Empowered Spell", "Extended Spell", "Heightened Spell", "Quickened Spell", "Seeking Spell", "Subtle Spell", "Transmuted Spell", "Twinned Spell"];

  // Spells a class prepares and cantrips it knows, by class level (2024, from the local class data). The build check doesn't
  // use these: the builder shows the count and warns, and sheets list only the spells that matter in a fight.
  // Fighter and Rogue are Eldritch Knight and Arcane Trickster, whose tables match; DPR_CLASSES.spellAccess reaches them only for those subclasses.
  const THIRD = { prepared: [0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13], cantrips: [0, 0, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3] };
  const FULL = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22], HALF = [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15];
  window.DPR_SPELL_COUNTS = {
    bard: { prepared: FULL, cantrips: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4] },
    cleric: { prepared: FULL, cantrips: [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5] },
    druid: { prepared: FULL, cantrips: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4] },
    fighter: THIRD, rogue: THIRD,
    monk: THIRD,   // Warrior of the Mystic Arts (Arcana Unleashed): the third casters' table (Import P 3a)
    paladin: { prepared: HALF }, ranger: { prepared: HALF },
    // Artificer (2025): the half casters' prepared table; cantrips 2, 3 at 10, 4 at 14.
    artificer: { prepared: HALF, cantrips: [2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4] },
    sorcerer: { prepared: [2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22], cantrips: [4, 4, 4, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6] },
    warlock: { prepared: [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15], cantrips: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4] },
    wizard: { prepared: [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25], cantrips: [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5] },
  };

  window.DPR_CHOICES = [
    { field: "fightingStyle", name: "Fighting Style", at: [{ class: "fighter", level: 1 }, { class: "paladin", level: 2 }, { class: "ranger", level: 2 }, { class: "bard", sub: "swords", level: 3 }],
      options: STYLES, many: true },
    { field: "metamagic", name: "Metamagic", at: { class: "sorcerer", level: 2 }, count: [[2, 2], [10, 4], [17, 6]], countCheck: false,
      options: list(METAMAGIC, ["empoweredSpell", "quickenedSpell", "twinnedSpell", "heightenedSpell", "transmutedSpell", "seekingSpell"]) },
    { field: "invocations", name: "Eldritch Invocations", at: { class: "warlock", level: 1 }, count: [[1, 1], [2, 3], [5, 5], [7, 6], [9, 7], [12, 8], [15, 9], [18, 10]],
      options: list(INVOCATIONS, ["agonizingBlast", "pactOfTheBlade", "thirstingBlade", "lifedrinker", "devouringBlade", "eldritchSmite", "devilsSight", "fiendishVigor", "eldritchMind", "lessonsOfTheFirstOnes",
        "pactOfTheLegion", "callOfTheVoid", "curseOfCorruption", "expendableMinions", "masterDemonologist"]) },
    // Import P 3a (Adam, 6 Dec 2026): the Vestige Patron's vestige and domain spells (R5: "a character sheet option"); Lunar Sorcery's phase (R4).
    { field: "vestigeType", name: "Vestige", at: { class: "warlock", sub: "vestige", level: 3 }, default: "undead", options: words({ undead: "Undead", celestial: "Celestial", fiend: "Fiend" }) },
    { field: "vestigeSpells", name: "Vestige Spells (a Cleric domain's list)", at: { class: "warlock", sub: "vestige", level: 3 }, default: "light", options: words({ life: "Life", light: "Light", trickery: "Trickery", war: "War" }) },
    { field: "lunarPhase", name: "Lunar Embodiment phase", at: { class: "sorcerer", sub: "lunar", level: 3 }, default: "crescent", options: words({ crescent: "Crescent Moon", full: "Full Moon", newMoon: "New Moon" }) },
    // Import P 3f (Adam, 6 Dec 2026): World of Warcraft's class options (book: offered only with the book on, or once set).
    { field: "totems", name: "Totems (a Shaman's, in place of Primal Knowledge)", at: { class: "barbarian", level: 3 }, book: "WoW", options: words({ tremor: "Totems (Tremor Totem in fights)" }) },
    { field: "petSpec", name: "Pet Specialization (a Hunter's, in place of Roving)", at: { class: "ranger", sub: "beastMaster", level: 6 }, book: "WoW",
      options: words({ cunning: "Cunning", ferocity: "Ferocity", tenacity: "Tenacity" }) },
    { field: "evokerSpells", name: "Evoker Spells (an Evoker's, in place of the Draconic Spells)", at: { class: "sorcerer", sub: "draconic", level: 3 }, book: "WoW",
      options: words({ augmentation: "Augmentation", devastation: "Devastation", preservation: "Preservation" }) },
    { field: "steedType", name: "Steed's creature type", at: { class: "paladin", level: 5 }, options: words({ celestial: "Celestial", fey: "Fey", fiend: "Fiend", undead: "Undead (Death Knight)" }) },
    { field: "legionFamiliar", name: "Pact of the Legion familiar (Call of the Void)", at: { class: "warlock", level: 5 }, book: "WoW", options: words({ felImp: "Fel Imp", voidwalker: "Voidwalker" }) },
    { field: "metamorphosisForm", name: "Metamorphosis form", at: { class: "ranger", level: 9 }, book: "WoW", default: "havoc", options: words({ havoc: "Havoc", vengeance: "Vengeance", devourer: "Devourer" }) },
    { field: "divineOrder", name: "Divine Order", at: { class: "cleric", level: 1 }, options: words({ protector: "Protector", thaumaturge: "Thaumaturge" }) },
    { field: "primalOrder", name: "Primal Order", at: { class: "druid", level: 1 }, options: words({ warden: "Warden", magician: "Magician" }) },
    { field: "blessedStrikes", name: "Blessed Strikes", at: { class: "cleric", level: 7 }, default: "divineStrike", options: words({ divineStrike: "Divine Strike", potentSpellcasting: "Potent Spellcasting" }) },
    { field: "elementalFury", name: "Elemental Fury", at: { class: "druid", level: 7 }, default: "potentSpellcasting", options: words({ potentSpellcasting: "Potent Spellcasting", primalStrike: "Primal Strike" }) },
    { field: "spellMastery", name: "Spell Mastery", at: { class: "wizard", level: 18 }, count: [[18, 2]], spells: "wizard", options: [] },
    { field: "signatureSpells", name: "Signature Spells", at: { class: "wizard", level: 20 }, count: [[20, 2]], spells: "wizard", options: [] },

    { field: "rageOfTheWilds", name: "Rage of the Wilds", at: { class: "barbarian", sub: "wildHeart", level: 3 }, default: "bear", options: words({ bear: "Bear", eagle: "Eagle", wolf: "Wolf" }, ["eagle"]) },
    { field: "powerOfTheWilds", name: "Power of the Wilds", at: { class: "barbarian", sub: "wildHeart", level: 14 }, default: "ram", options: words({ falcon: "Falcon", lion: "Lion", ram: "Ram" }, ["falcon"]) },
    { field: "stormAura", name: "Storm Aura", at: { class: "barbarian", sub: "stormHerald", level: 3 }, default: "sea", options: words({ desert: "Desert", sea: "Sea", tundra: "Tundra" }) },
    { field: "forgeBlessing", name: "Blessing of the Forge", at: { class: "cleric", sub: "forge", level: 3 }, default: "armor", options: words({ armor: "Armor", weapon: "Weapon" }) },
    { field: "scionResist", name: "Dread Allegiance", at: { class: "rogue", sub: "scionOfTheThree", level: 3 }, default: "necrotic", options: words({ psychic: "Bane: Psychic", poison: "Bhaal: Poison", necrotic: "Myrkul: Necrotic" }) },
    { field: "drakeElement", name: "Draconic Essence", at: { class: "ranger", sub: "drakewarden", level: 3 }, default: "lightning", options: ELEMENTS },
    { field: "primalBeast", name: "Primal Companion", at: { class: "ranger", sub: "beastMaster", level: 3 }, default: "land", options: words({ land: "Beast of the Land", sea: "Beast of the Sea", sky: "Beast of the Sky" }) },
    { field: "genieKind", name: "Genie Kind", at: { class: "warlock", sub: "genie", level: 3 }, default: "efreeti", options: words({ dao: "Dao", djinni: "Djinni", efreeti: "Efreeti", marid: "Marid" }) },
    { field: "dragonElement", name: "Draconic Element", at: [{ class: "sorcerer", sub: "draconic", level: 3 }, { class: "monk", sub: "ascendantDragon", level: 3 }], default: "fire", options: ELEMENTS },
    { field: "maneuvers", name: "Maneuvers", at: { class: "fighter", sub: "battleMaster", level: 3 }, count: [[3, 3], [7, 5], [10, 7], [15, 9]],
      options: list(MANEUVERS, ["tripAttack", "precisionAttack", "riposte", "menacingAttack", "sweepingAttack", "goadingAttack", "parry", "rally", "distractingStrike",
        "battleShout", "demoralizingShout", "heroicLeap", "mortalStrike", "wardingManeuver"]) },
    { field: "arcaneShots", name: "Arcane Shots", at: { class: "fighter", sub: "arcaneArcher", level: 3 }, count: [[3, 2], [7, 3], [10, 4], [15, 5], [18, 6]],
      options: words({ banishing: "Banishing Shot", beguiling: "Beguiling Shot", bursting: "Bursting Shot", enfeebling: "Enfeebling Shot", grasping: "Grasping Shot", piercing: "Piercing Shot", seeking: "Seeking Shot", shadow: "Shadow Shot" }, ["piercing", "seeking"]) },
    { field: "runes", name: "Runes", at: { class: "fighter", sub: "runeKnight", level: 3 }, count: [[3, 2], [7, 3], [10, 4], [15, 5]],
      options: words({ cloud: "Cloud Rune", fire: "Fire Rune", frost: "Frost Rune", hill: "Hill Rune", stone: "Stone Rune", storm: "Storm Rune" }, ["frost"]) },
    { field: "landType", name: "Land", at: { class: "druid", sub: "land", level: 3 }, default: "temperate", options: words({ arid: "Arid", polar: "Polar", temperate: "Temperate", tropical: "Tropical" }) },
    { field: "starryForm", name: "Starry Form", at: { class: "druid", sub: "stars", level: 3 }, default: "archer", options: words({ archer: "Archer", chalice: "Chalice", dragon: "Dragon" }) },
    { field: "spiritTotem", name: "Spirit Totem", at: { class: "druid", sub: "shepherd", level: 3 }, default: "bear", options: words({ bear: "Bear", hawk: "Hawk", unicorn: "Unicorn" }) },

    { field: "resilientSave", name: "Resilient save", at: { feat: "resilient" }, default: "con", options: words({ str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" }) },
    { field: "adeptElements", name: "Elemental Adept type", at: { feat: "elementalAdept" }, many: true, default: ["fire"], options: words({ acid: "Acid", cold: "Cold", fire: "Fire", lightning: "Lightning", thunder: "Thunder" }) },
    { field: "scarResist", name: "Dragonscarred resistance", at: { feat: "dragonscarred" }, default: "fire", options: ELEMENTS },
    // Feats that give a class's options (Adam, 24 Nov 2026). Their own fields, so they don't share a count with the class's;
    // DPR_CLASSES.resolved() adds them to the class fields (invocations, metamagic, fightingStyle) the engine reads.
    { field: "initiateStyle", name: "Fighting Initiate style", at: { feat: "fightingInitiate" }, options: STYLES },
    { field: "adeptInvocation", name: "Eldritch Adept invocation", at: { feat: "eldritchAdept" }, options: list(INVOCATIONS, ["agonizingBlast", "pactOfTheBlade", "thirstingBlade", "lifedrinker", "devouringBlade", "eldritchSmite"]) },
    { field: "adeptMetamagic", name: "Metamagic Adept", at: { feat: "metamagicAdept" }, picks: 2, options: list(METAMAGIC, ["empoweredSpell", "quickenedSpell", "twinnedSpell", "heightenedSpell", "transmutedSpell", "seekingSpell"]) },
    // initiateList: one list, or a list of lists when the feat is taken twice (C4, Adam, 30 Nov 2026), one for each copy.
    { field: "initiateList", name: "Magic Initiate list", at: { feat: "magicInitiate" }, default: "wizard", options: words({ cleric: "Cleric", druid: "Druid", wizard: "Wizard" }) },
  ];

  // Feats that teach spells of the player's choice: the builder shows a picker for each on the feat's level row and saves the picks
  // as { id, source: "feat", feat, minLevel } (arma: true for a spell with a free cast a day, then slots).
  //   lists   the class lists it draws from; listField: a choice field above names the list
  //   schools the schools it draws from (any class's list)
  //   picks   [{ level, n }]
  //   fixed   spells it always gives, shown as a note (the sheet lists them when they matter in a fight)
  window.DPR_FEAT_SPELLS = {
    magicInitiate: { listField: "initiateList", lists: ["cleric", "druid", "wizard"], picks: [{ level: 0, n: 2 }, { level: 1, n: 1 }] },
    feyTouched: { schools: ["D", "E"], picks: [{ level: 1, n: 1 }], fixed: ["mistyStep"] },
    shadowTouched: { schools: ["I", "N"], picks: [{ level: 1, n: 1 }], fixed: ["invisibility"] },
    artificerInitiate: { lists: ["artificer"], picks: [{ level: 0, n: 1 }, { level: 1, n: 1 }] },
    woodElfMagic: { lists: ["druid"], picks: [{ level: 0, n: 1 }], fixed: ["longstrider", "passWithoutTrace"] },
  };
})();
