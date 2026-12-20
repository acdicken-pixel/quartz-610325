// Imported character builds: Nat 1 Gaming (Adam, 9 Nov 2026). One file per outside source, so a later import
// (RPGBOT, D&D Beyond, a forum build) sits beside this one the same way. Every sheet here carries
//   importedFrom: { source, guide, url, updated, read }
// naming the source (a key of DPR_BUILD_SOURCES) and the guide it was taken from; expand() passes it to the build,
// and the pages show it. A saved copy keeps it, so an edited build still says where it started.
//
// Which builds: each class's top tier (S and A) in nat1gaming's per-class subclass tier lists, read 9 Nov 2026,
// and the best B for Paladin, Ranger and Warlock, which have one A each. Necromancy Wizard (S) is left out: a 2014
// subclass the simulator doesn't model. Each build is its subclass's nat1gaming build guide: species, background
// (its Origin feat), ability scores, feats and ASIs by level from its "Quick Level Up Guide" table, spells with the
// level the guide adds or drops them (minLevel / maxLevel), and gear. Subclass spells that are always prepared
// come with the subclass and aren't listed. Deviations from the guide are in each sheet's notes.
(function () {
  window.DPR_BUILD_SOURCES = Object.assign(window.DPR_BUILD_SOURCES || {}, {
    nat1gaming: {
      name: "Nat 1 Gaming", short: "N1G", url: "https://nat1gaming.com/dnd/dnd-classes-and-subclasses-guide/",
      picked: "Each class's S and A tier in nat1gaming's per-class subclass tier lists (nat1gaming.com/dnd/tier-list/<class>-subclass-tier-list/), read 9 Nov 2026; the best B for Paladin, Ranger and Warlock.",
    },
  });
  const SHEETS = window.DPR_SHEETS;
  const READ = "2026-11-09";
  const subclassAt3 = (cls, sub) => Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, i + 1 >= 3 ? `${cls}:${sub}` : cls]));
  // A build from a guide: id n1g-<class>-<subclass>, its own group, the source record.
  const N1G = (cls, sub, label, guide, url, updated, extra) => Object.assign({
    id: `n1g-${cls}-${sub}`, name: `${label} (Nat 1 Gaming)`, short: `${label} (N1G)`,
    classes: subclassAt3(cls, sub), useFeats: true, imported: true, group: "Nat 1 Gaming builds", show: false,
    importedFrom: { source: "nat1gaming", guide, url, updated, read: READ },
  }, extra);
  const GOLIATH = { name: "Goliath", giant: "hill" }, AASIMAR = { name: "Aasimar" }, HUMAN = { name: "Human" }, HALFLING = { name: "Halfling" };
  const g = slug => `https://nat1gaming.com/dnd/build-guide/${slug}-build-guide/`;
  const NOT_IN_LIBRARY = list => `${list} isn't in the spell library, so it's left out.`;

  const BUILDS = [
    // ---------------- Barbarian (A: World Tree, Wild Heart) ----------------
    N1G("barbarian", "worldTree", "World Tree Barbarian", "World Tree Barbarian Build Guide – D&D 5.5e", g("world-tree-barbarian"), "2026-01-30", {
      species: GOLIATH, originFeat: ["tough"],   // Farmer
      abilities: { str: 17, dex: 14, con: 16, int: 8, wis: 10, cha: 8 },
      asi: { 4: { feat: "greatWeaponMaster", str: 1 }, 8: { feat: "mageSlayer", str: 1 }, 12: { feat: "sentinel", str: 1 }, 16: { con: 2 }, 19: { feat: "boonOfCombatProwess", str: 1 } },
      weapon: "greataxe", armor: "scaleMail",
      notes: ["Medium armour as the guide's loadout asks (\"the best medium armor\"; its Wild Heart guide names Scale Mail as the cheapest): Scale Mail all day."] }),
    N1G("barbarian", "wildHeart", "Wild Heart Barbarian", "Wild Heart Barbarian Build Guide – D&D 5.5e", g("wild-heart-barbarian"), "2026-03-31", {
      species: GOLIATH, originFeat: ["tough"],
      abilities: { str: 17, dex: 14, con: 16, int: 8, wis: 10, cha: 8 },
      asi: { 4: { feat: "greatWeaponMaster", str: 1 }, 8: { feat: "mageSlayer", str: 1 }, 12: { feat: "sentinel", str: 1 }, 16: { con: 2 }, 19: { feat: "boonOfCombatProwess", str: 1 } },
      weapon: "greataxe", armor: "scaleMail", rageOfTheWilds: "bear", powerOfTheWilds: "lion",
      notes: ["Bear at 3, Owl at 6, Lion at 14, as the guide recommends. Scale Mail, the medium armour the guide names."] }),

    // ---------------- Bard (S: Lore; A: Eloquence, Swords) ----------------
    // Lore: the yardstick party's Lore Bard, taken from the same guide (7 Nov 2026); added below from its sheet.
    N1G("bard", "eloquence", "Eloquence Bard", "Eloquence Bard Build Guide – D&D 5.5e", g("eloquence-bard"), "2026-05-26", {
      species: AASIMAR, originFeat: ["musician"],   // Entertainer
      abilities: { str: 8, dex: 16, con: 15, int: 8, wis: 8, cha: 17 },
      asi: { 4: { feat: "inspiringLeader", cha: 1 }, 8: { feat: "resilient", con: 1 }, 12: { cha: 2 }, 16: { con: 2 }, 19: { feat: "boonOfFate", cha: 1 } }, resilientSave: "con",
      weapon: "dagger", armor: "leather",
      spells: ["prestidigitation", "viciousMockery", "detectMagic", { id: "faerieFire", maxLevel: 9 }, "featherFall", "healingWord", { id: "comprehendLanguages", minLevel: 2, maxLevel: 10 }, { id: "suggestion", minLevel: 3 },
        { id: "mageHand", minLevel: 4 }, { id: "aid", minLevel: 4, maxLevel: 12 }, { id: "dispelMagic", minLevel: 5 }, { id: "hypnoticPattern", minLevel: 5 }, { id: "leomundsTinyHut", minLevel: 6 },
        { id: "polymorph", minLevel: 7, maxLevel: 15 }, { id: "dimensionDoor", minLevel: 8 }, { id: "greaterRestoration", minLevel: 9 }, { id: "rarysTelepathicBond", minLevel: 9 },
        { id: "minorIllusion", minLevel: 10 }, { id: "revivify", minLevel: 10 }, { id: "wallOfForce", minLevel: 10 }, { id: "counterspell", minLevel: 11 }, { id: "massSuggestion", minLevel: 11 },
        { id: "crownOfStars", minLevel: 13 }, { id: "teleport", minLevel: 13 }, { id: "maze", minLevel: 15 }, { id: "simulacrum", minLevel: 16 }, { id: "wish", minLevel: 17 }, { id: "truePolymorph", minLevel: 18 },
        { id: "massHeal", minLevel: 19 }, { id: "powerWordHeal", minLevel: 20 }, { id: "powerWordKill", minLevel: 20 }, { id: "shapechange", minLevel: 20 }],
      notes: ["Its 19th-level \"Boon of Luck\" isn't a 2024 boon: Boon of Fate is taken in its place."] }),
    N1G("bard", "swords", "Swords Bard", "Swords Bard Build Guide – D&D 5.5e", g("swords-bard"), "2026-02-27", {
      species: AASIMAR, originFeat: ["musician"],
      abilities: { str: 8, dex: 16, con: 14, int: 8, wis: 10, cha: 17 },
      asi: { 4: { feat: "dualWielder", dex: 1 }, 8: { feat: "weaponMaster", dex: 1 }, 12: { feat: "warCaster", cha: 1 }, 16: { cha: 2 }, 19: { feat: "boonOfFate", cha: 1 } },
      weapon: "scimitar", offhand: "scimitar", armor: "leather", fightingStyle: "twoWeaponFighting", position: "front",
      spells: ["prestidigitation", "viciousMockery", "detectMagic", { id: "faerieFire", maxLevel: 9 }, "featherFall", "healingWord", { id: "comprehendLanguages", minLevel: 2, maxLevel: 10 }, { id: "suggestion", minLevel: 3 },
        { id: "mageHand", minLevel: 4 }, { id: "aid", minLevel: 4 }, { id: "dispelMagic", minLevel: 5 }, { id: "hypnoticPattern", minLevel: 5 }, { id: "leomundsTinyHut", minLevel: 6 },
        { id: "polymorph", minLevel: 7, maxLevel: 15 }, { id: "dimensionDoor", minLevel: 8 }, { id: "greaterInvisibility", minLevel: 9 }, { id: "rarysTelepathicBond", minLevel: 9 },
        { id: "minorIllusion", minLevel: 10 }, { id: "scorchingRay", minLevel: 10 }, { id: "conjureMinorElementals", minLevel: 10 }, { id: "spiritGuardians", minLevel: 11 }, { id: "massSuggestion", minLevel: 11 },
        { id: "teleport", minLevel: 13 }, { id: "maze", minLevel: 15 }, { id: "simulacrum", minLevel: 16 }, { id: "wish", minLevel: 17 }, { id: "truePolymorph", minLevel: 18 },
        { id: "massHeal", minLevel: 19 }, { id: "powerWordHeal", minLevel: 20 }, { id: "powerWordKill", minLevel: 20 }, { id: "shapechange", minLevel: 20 }],
      notes: ["Two Scimitars with Two-Weapon Fighting and Dual Wielder, as the guide plans. Its \"Weapon Mastery\" feat is Weapon Master. Leather Armour (its starting gear); the guide notes medium armour adds little at its DEX. \"Boon of Luck\" taken as Boon of Fate."] }),

    // ---------------- Cleric (S: Twilight; A: Peace, Trickery) ----------------
    N1G("cleric", "twilight", "Twilight Cleric", "Twilight Cleric Build Guide – D&D 5.5e", g("twilight-cleric"), "2026-06-14", {
      species: HUMAN, originFeat: ["tough", "musician"],   // Farmer; the Human's own Origin feat
      abilities: { str: 15, dex: 8, con: 16, int: 8, wis: 17, cha: 8 },
      asi: { 4: { feat: "warCaster", wis: 1 }, 8: { feat: "resilient", con: 1 }, 12: { wis: 2 }, 16: { feat: "heavyArmorMaster", con: 1 }, 19: { feat: "boonOfFate", wis: 1 } }, resilientSave: "con",
      weapon: "mace", armor: "chainMail", shield: true, divineOrder: "protector", blessedStrikes: "potentSpellcasting",
      spells: ["guidance", "light", "sacredFlame", "tollTheDead", "bless", "detectMagic", { id: "guidingBolt", maxLevel: 12 }, "healingWord", { id: "command", minLevel: 2 }, { id: "aid", minLevel: 3 },
        { id: "wordOfRadiance", minLevel: 4 }, { id: "lesserRestoration", minLevel: 4 }, { id: "revivify", minLevel: 5 }, { id: "spiritGuardians", minLevel: 5 }, { id: "dispelMagic", minLevel: 6 },
        { id: "banishment", minLevel: 7 }, { id: "divination", minLevel: 8 }, { id: "commune", minLevel: 9 }, { id: "greaterRestoration", minLevel: 9 }, { id: "thaumaturgy", minLevel: 10 },
        { id: "summonCelestial", minLevel: 10 }, { id: "heal", minLevel: 11 }, { id: "conjureCelestial", minLevel: 13 }, { id: "planeShift", minLevel: 13 }, { id: "holyAura", minLevel: 15 },
        { id: "massHeal", minLevel: 17 }, { id: "antimagicField", minLevel: 18 }, { id: "gate", minLevel: 19 }, { id: "trueResurrection", minLevel: 20 }],
      notes: ["Divine Order: Protector, not the guide's Thaumaturge: the sheet wears one armour all day, and Twilight's own heavy armour only comes at 3 (the guide notes Protector as the choice for low levels). The Human's Origin feat is Musician (the guide's pick; Alert if the party already has two Musicians)."] }),
    N1G("cleric", "peace", "Peace Cleric", "Peace Cleric Build Guide – D&D 5.5e", g("peace-cleric"), "2026-06-12", {
      species: HUMAN, originFeat: ["tough", "musician"],
      abilities: { str: 15, dex: 8, con: 16, int: 8, wis: 17, cha: 8 },
      asi: { 4: { feat: "warCaster", wis: 1 }, 8: { feat: "resilient", con: 1 }, 12: { wis: 2 }, 16: { feat: "heavyArmorMaster", con: 1 }, 19: { feat: "boonOfFate", wis: 1 } }, resilientSave: "con",
      weapon: "mace", armor: "chainMail", shield: true, divineOrder: "protector", blessedStrikes: "potentSpellcasting",
      spells: ["guidance", "light", "sacredFlame", "bless", "detectMagic", { id: "guidingBolt", maxLevel: 12 }, "healingWord", { id: "command", minLevel: 2 }, { id: "lesserRestoration", minLevel: 3 },
        { id: "wordOfRadiance", minLevel: 4 }, { id: "augury", minLevel: 4 }, { id: "revivify", minLevel: 5 }, { id: "spiritGuardians", minLevel: 5 }, { id: "dispelMagic", minLevel: 6 },
        { id: "banishment", minLevel: 7 }, { id: "divination", minLevel: 8 }, { id: "deathWard", minLevel: 9 }, { id: "commune", minLevel: 9 }, { id: "tollTheDead", minLevel: 10 },
        { id: "summonCelestial", minLevel: 10 }, { id: "heal", minLevel: 11 }, { id: "conjureCelestial", minLevel: 13 }, { id: "planeShift", minLevel: 13 }, { id: "holyAura", minLevel: 15 },
        { id: "massHeal", minLevel: 17 }, { id: "antimagicField", minLevel: 18 }, { id: "gate", minLevel: 19 }, { id: "trueResurrection", minLevel: 20 }],
      notes: ["Divine Order: Protector (Chain Mail and a shield). The Human's Origin feat is Musician, the guide's pick."] }),
    N1G("cleric", "trickery", "Trickery Cleric", "Trickery Cleric Build Guide – D&D 5.5e", g("trickery-cleric"), "2026-06-13", {
      species: HUMAN, originFeat: ["tough", "musician"],
      abilities: { str: 15, dex: 8, con: 16, int: 8, wis: 17, cha: 8 },
      asi: { 4: { feat: "warCaster", wis: 1 }, 8: { feat: "resilient", con: 1 }, 12: { wis: 2 }, 16: { feat: "heavyArmorMaster", con: 1 }, 19: { feat: "boonOfFate", wis: 1 } }, resilientSave: "con",
      weapon: "mace", armor: "chainMail", shield: true, divineOrder: "protector", blessedStrikes: "potentSpellcasting",
      spells: ["guidance", "light", "sacredFlame", "bless", "detectMagic", { id: "guidingBolt", maxLevel: 12 }, "healingWord", { id: "command", minLevel: 2 }, { id: "aid", minLevel: 3 },
        { id: "wordOfRadiance", minLevel: 4 }, { id: "lesserRestoration", minLevel: 4 }, { id: "revivify", minLevel: 5 }, { id: "spiritGuardians", minLevel: 5 }, { id: "dispelMagic", minLevel: 6 },
        { id: "banishment", minLevel: 7 }, { id: "divination", minLevel: 8 }, { id: "commune", minLevel: 9 }, { id: "greaterRestoration", minLevel: 9 }, { id: "tollTheDead", minLevel: 10 },
        { id: "summonCelestial", minLevel: 10 }, { id: "heal", minLevel: 11 }, { id: "conjureCelestial", minLevel: 13 }, { id: "planeShift", minLevel: 13 }, { id: "holyAura", minLevel: 15 },
        { id: "massHeal", minLevel: 17 }, { id: "antimagicField", minLevel: 18 }, { id: "gate", minLevel: 19 }, { id: "trueResurrection", minLevel: 20 }],
      notes: ["The guide's level 1 section didn't load; species, background, scores and gear are its summary's and the Peace guide's (the same author's matching template). Protector assumed, for Heavy Armor Master at 16."] }),

    // ---------------- Druid (A: Land, Stars) ----------------
    N1G("druid", "land", "Land Druid", "Land Druid Build Guide – D&D 5.5e", g("land-druid"), "2026-06-18", {
      species: HUMAN, originFeat: ["tough", "musician"],
      abilities: { str: 8, dex: 14, con: 15, int: 10, wis: 17, cha: 10 },
      asi: { 4: { feat: "warCaster", wis: 1 }, 8: { feat: "resilient", con: 1 }, 12: { wis: 2 }, 16: { con: 2 }, 19: { feat: "boonOfFate", wis: 1 } }, resilientSave: "con",
      weapon: "sickle", armor: "scaleMail", shield: true, primalOrder: "warden", landType: "temperate",
      spells: ["guidance", "starryWisp", { id: "detectMagic", maxLevel: 4 }, "entangle", { id: "faerieFire", maxLevel: 7 }, "healingWord", { id: "goodberry", minLevel: 2, maxLevel: 10 },
        { id: "spikeGrowth", minLevel: 3 }, { id: "shapeWater", minLevel: 4 }, { id: "passWithoutTrace", minLevel: 4 }, { id: "conjureAnimals", minLevel: 5 }, { id: "revivify", minLevel: 5 },
        { id: "sleetStorm", minLevel: 5 }, { id: "dispelMagic", minLevel: 6 }, { id: "polymorph", minLevel: 7 }, { id: "conjureWoodlandBeings", minLevel: 8 }, { id: "wallOfFire", minLevel: 8 },
        { id: "absorbElements", minLevel: 9 }, { id: "transmuteRock", minLevel: 9 }, { id: "thornWhip", minLevel: 10 }, { id: "wallOfStone", minLevel: 10 }, { id: "heal", minLevel: 11 },
        { id: "transportViaPlants", minLevel: 11 }, { id: "planeShift", minLevel: 13 }, { id: "animalShapes", minLevel: 15 }, { id: "shapechange", minLevel: 17 }, { id: "foresight", minLevel: 18 },
        { id: "trueResurrection", minLevel: 19 }, { id: "antipathySympathy", minLevel: 20 }],
      notes: ["Primal Order: Warden, for medium armour as the guide advises (it caps DEX at 14 for it): Scale Mail and a shield. Land: Temperate (the guide calls Arid and Temperate close; it can change each long rest). \"Boon of Luck\" taken as Boon of Fate."] }),
    N1G("druid", "stars", "Stars Druid", "Stars Druid Build Guide – D&D 5.5e", g("stars-druid"), "2026-06-29", {
      species: HUMAN, originFeat: ["tough", "musician"],
      abilities: { str: 8, dex: 14, con: 15, int: 10, wis: 17, cha: 10 },
      asi: { 4: { feat: "warCaster", wis: 1 }, 8: { feat: "resilient", con: 1 }, 12: { wis: 2 }, 16: { con: 2 }, 19: { feat: "boonOfFate", wis: 1 } }, resilientSave: "con",
      weapon: "sickle", armor: "scaleMail", shield: true, primalOrder: "warden", starryForm: "archer",
      spells: ["shapeWater", "starryWisp", { id: "detectMagic", maxLevel: 4 }, "entangle", { id: "faerieFire", maxLevel: 7 }, "healingWord", { id: "goodberry", minLevel: 2, maxLevel: 10 },
        { id: "spikeGrowth", minLevel: 3 }, { id: "thornWhip", minLevel: 4 }, { id: "passWithoutTrace", minLevel: 4 }, { id: "conjureAnimals", minLevel: 5 }, { id: "revivify", minLevel: 5 },
        { id: "sleetStorm", minLevel: 5 }, { id: "dispelMagic", minLevel: 6 }, { id: "polymorph", minLevel: 7 }, { id: "conjureWoodlandBeings", minLevel: 8 }, { id: "wallOfFire", minLevel: 8 },
        { id: "absorbElements", minLevel: 9 }, { id: "transmuteRock", minLevel: 9 }, { id: "moldEarth", minLevel: 10 }, { id: "wallOfStone", minLevel: 10 }, { id: "heal", minLevel: 11 },
        { id: "transportViaPlants", minLevel: 11 }, { id: "planeShift", minLevel: 13 }, { id: "animalShapes", minLevel: 15 }, { id: "shapechange", minLevel: 17 }, { id: "foresight", minLevel: 18 },
        { id: "trueResurrection", minLevel: 19 }, { id: "antipathySympathy", minLevel: 20 }],
      notes: ["Starry Form: Archer, the guide's default. Warden, Scale Mail and a shield, as for the Land Druid. \"Boon of Luck\" taken as Boon of Fate."] }),

    // ---------------- Fighter (S: Echo Knight; A: Rune Knight, Eldritch Knight) ----------------
    // Echo Knight: the yardstick party's, from the same guide; added below.
    N1G("fighter", "runeKnight", "Rune Knight Fighter", "Rune Knight Fighter Build Guide – D&D 5.5e", g("rune-knight-fighter"), "2026-07-14", {
      species: GOLIATH, originFeat: ["tough"],
      abilities: { str: 17, dex: 10, con: 16, int: 8, wis: 14, cha: 8 },
      asi: { 4: { feat: "greatWeaponMaster", str: 1 }, 6: { feat: "heavyArmorMaster", str: 1 }, 8: { feat: "mageSlayer", str: 1 }, 12: { con: 2 }, 14: { con: 2 }, 16: { feat: "resilient", wis: 1 }, 19: { feat: "boonOfCombatProwess", str: 1 } },
      resilientSave: "wis", weapon: "greataxe", armor: "chainMail", fightingStyle: "defense", runes: ["fire", "stone", "hill", "storm", "cloud"],
      notes: ["Runes as the guide takes them: Fire and Stone at 3, Hill at 7, Storm at 10, Cloud at 15. Chain Mail, its starting armour."] }),
    N1G("fighter", "eldritchKnight", "Eldritch Knight Fighter", "Eldritch Knight Fighter Build Guide – D&D 5.5e", g("eldritch-knight-fighter"), "2026-07-11", {
      species: GOLIATH, originFeat: ["tough"],
      abilities: { str: 17, dex: 8, con: 16, int: 15, wis: 8, cha: 8 },
      asi: { 4: { feat: "greatWeaponMaster", str: 1 }, 6: { feat: "warCaster", int: 1 }, 8: { feat: "mageSlayer", str: 1 }, 12: { feat: "heavyArmorMaster", str: 1 }, 14: { int: 2 }, 16: { feat: "resilient", wis: 1 }, 19: { feat: "boonOfCombatProwess", str: 1 } },
      resilientSave: "wis", weapon: "greataxe", armor: "chainMail", fightingStyle: "defense",
      spells: [{ id: "boomingBlade", minLevel: 3 }, { id: "fireBolt", minLevel: 3 }, { id: "findFamiliar", minLevel: 3 }, { id: "shield", minLevel: 3 }, { id: "silveryBarbs", minLevel: 3 },
        { id: "featherFall", minLevel: 4 }, { id: "mistyStep", minLevel: 7 }, { id: "suggestion", minLevel: 8 }, { id: "bladeWard", minLevel: 10 }, { id: "mirrorImage", minLevel: 10 },
        { id: "absorbElements", minLevel: 11 }, { id: "counterspell", minLevel: 13 }, { id: "haste", minLevel: 14 }, { id: "dispelMagic", minLevel: 16 }, { id: "greaterInvisibility", minLevel: 19 }, { id: "dimensionDoor", minLevel: 20 }],
      notes: ["The Greataxe two-handed, so no shield (the starting gear lists one). Chain Mail."] }),

    // ---------------- Monk (A: Mercy, Shadow) ----------------
    N1G("monk", "mercy", "Mercy Monk", "Mercy Monk Build Guide – D&D 5.5e", g("mercy-monk"), "2026-07-23", {
      species: GOLIATH, originFeat: ["alert"],   // Criminal
      abilities: { str: 8, dex: 17, con: 16, int: 8, wis: 15, cha: 8 },
      asi: { 4: { feat: "grappler", dex: 1 }, 8: { dex: 2 }, 12: { feat: "inspiringLeader", wis: 1 }, 16: { con: 2 }, 19: { feat: "boonOfCombatProwess", dex: 1 } },
      weapon: "unarmed", armor: "none",
      notes: ["Unarmed Strikes (the starting Spear isn't its main weapon)."] }),
    N1G("monk", "shadow", "Shadow Monk", "Shadow Monk Build Guide – D&D 5.5e", g("shadow-monk"), "2026-07-26", {
      species: GOLIATH, originFeat: ["alert"],
      abilities: { str: 8, dex: 17, con: 16, int: 8, wis: 15, cha: 8 },
      asi: { 4: { feat: "grappler", dex: 1 }, 8: { dex: 2 }, 12: { feat: "inspiringLeader", wis: 1 }, 16: { con: 2 }, 19: { feat: "boonOfCombatProwess", dex: 1 } },
      weapon: "unarmed", armor: "none",
      notes: ["Unarmed Strikes. Shadow Arts' Darkness isn't modelled (light isn't), so the subclass reads low here."] }),

    // ---------------- Paladin (A: Watchers; best B: Vengeance) ----------------
    N1G("paladin", "watchers", "Watchers Paladin", "Watchers Paladin Build Guide – D&D 5.5e", g("watchers-paladin"), "2025-05-14", {
      species: GOLIATH, originFeat: ["tough"],
      abilities: { str: 17, dex: 8, con: 16, int: 8, wis: 8, cha: 15 },
      asi: { 4: { feat: "shieldMaster", str: 1 }, 8: { feat: "warCaster", cha: 1 }, 12: { cha: 2 }, 16: { cha: 2 }, 19: { feat: "boonOfCombatProwess", str: 1 } },
      weapon: "trident", armor: "chainMail", shield: true, fightingStyle: "protection",
      // Divine Smite comes with Paladin's Smite (2): listing it as a spell would replace the class's free use.
      spells: ["bless", "thunderousSmite", { id: "wrathfulSmite", minLevel: 2 }, { id: "shieldOfFaith", minLevel: 3 }, { id: "compelledDuel", minLevel: 4 }, { id: "aid", minLevel: 5 }, { id: "findSteed", minLevel: 5 },
        { id: "lesserRestoration", minLevel: 7 }, { id: "dispelMagic", minLevel: 9 }, { id: "revivify", minLevel: 9 }, { id: "auraOfVitality", minLevel: 11 }, { id: "crusadersMantle", minLevel: 13 },
        { id: "deathWard", minLevel: 15 }, { id: "holyWeapon", minLevel: 17 }, { id: "circleOfPower", minLevel: 19 }],
      notes: ["Oath spells come with the subclass. Find Steed is listed, but the steed only fights on a sheet with the Faithful Steed item."] }),
    N1G("paladin", "vengeance", "Vengeance Paladin", "Vengeance Paladin Build Guide – D&D 5.5e", g("vengeance-paladin"), "2026-08-05", {
      species: GOLIATH, originFeat: ["tough"],
      abilities: { str: 17, dex: 8, con: 16, int: 8, wis: 8, cha: 15 },
      asi: { 4: { feat: "greatWeaponMaster", str: 1 }, 8: { feat: "warCaster", cha: 1 }, 12: { cha: 2 }, 16: { cha: 2 }, 19: { feat: "boonOfCombatProwess", str: 1 } },
      weapon: "greataxe", armor: "chainMail", fightingStyle: "defense",
      spells: ["bless", "thunderousSmite", { id: "wrathfulSmite", minLevel: 2 }, { id: "shieldOfFaith", minLevel: 3 }, { id: "compelledDuel", minLevel: 4 }, { id: "aid", minLevel: 5 }, { id: "findSteed", minLevel: 5 },
        { id: "lesserRestoration", minLevel: 7 }, { id: "dispelMagic", minLevel: 9 }, { id: "revivify", minLevel: 9 }, { id: "auraOfVitality", minLevel: 11 }, { id: "deathWard", minLevel: 15 },
        { id: "holyWeapon", minLevel: 17 }, { id: "circleOfPower", minLevel: 19 }],
      notes: ["B tier, the best B in nat1gaming's Paladin list (Watchers is its only A). The guide's table says Defense, its notes Protection: Defense, since the Greataxe leaves no hand for a shield. Oath spells come with the subclass."] }),

    // ---------------- Ranger (A: Gloom Stalker; best B: Swarmkeeper) ----------------
    N1G("ranger", "gloomStalker", "Gloom Stalker Ranger", "Gloom Stalker Ranger Build Guide – D&D 5.5e", g("gloom-stalker-ranger"), "2026-08-11", {
      species: GOLIATH, originFeat: ["alert"],
      abilities: { str: 8, dex: 17, con: 16, int: 8, wis: 15, cha: 8 },
      asi: { 4: { feat: "dualWielder", dex: 1 }, 8: { feat: "defensiveDuelist", dex: 1 }, 12: { feat: "mageSlayer", dex: 1 }, 16: { feat: "warCaster", wis: 1 }, 19: { feat: "boonOfCombatProwess", dex: 1 } },
      weapon: "scimitar", offhand: "shortsword", armor: "studdedLeather", fightingStyle: "twoWeaponFighting", position: "front",
      spells: ["entangle", "goodberry", { id: "cureWounds", minLevel: 2 }, { id: "absorbElements", minLevel: 3 }, { id: "detectMagic", minLevel: 4, maxLevel: 4 }, { id: "passWithoutTrace", minLevel: 5 },
        { id: "spikeGrowth", minLevel: 5 }, { id: "aid", minLevel: 7 }, { id: "dispelMagic", minLevel: 9 }, { id: "revivify", minLevel: 9 }, { id: "lesserRestoration", minLevel: 11 },
        { id: "conjureWoodlandBeings", minLevel: 13 }, { id: "stoneskin", minLevel: 15 }, { id: "steelWindStrike", minLevel: 17 }, { id: "swiftQuiver", minLevel: 17 }, { id: "greaterRestoration", minLevel: 19 }],
      notes: ["Scimitar and Shortsword with Two-Weapon Fighting, as the guide's gear and feats plan (its Longbow is the backup). Hunter's Mark comes with Favored Enemy; subclass spells with the subclass."] }),
    N1G("ranger", "swarmkeeper", "Swarmkeeper Ranger", "Swarmkeeper Ranger Build Guide – D&D 5.5e", g("swarmkeeper-ranger"), "2026-08-17", {
      species: GOLIATH, originFeat: ["alert"],
      abilities: { str: 8, dex: 17, con: 16, int: 8, wis: 15, cha: 8 },
      asi: { 4: { feat: "dualWielder", dex: 1 }, 8: { feat: "defensiveDuelist", dex: 1 }, 12: { feat: "mageSlayer", dex: 1 }, 16: { feat: "warCaster", wis: 1 }, 19: { feat: "boonOfCombatProwess", dex: 1 } },
      weapon: "scimitar", offhand: "shortsword", armor: "studdedLeather", fightingStyle: "twoWeaponFighting", position: "front",
      spells: ["entangle", "goodberry", { id: "cureWounds", minLevel: 2 }, { id: "absorbElements", minLevel: 3 }, { id: "detectMagic", minLevel: 4, maxLevel: 4 }, { id: "passWithoutTrace", minLevel: 5 },
        { id: "spikeGrowth", minLevel: 5 }, { id: "aid", minLevel: 7 }, { id: "dispelMagic", minLevel: 9 }, { id: "revivify", minLevel: 9 }, { id: "lesserRestoration", minLevel: 11 },
        { id: "conjureWoodlandBeings", minLevel: 13 }, { id: "stoneskin", minLevel: 15 }, { id: "steelWindStrike", minLevel: 17 }, { id: "swiftQuiver", minLevel: 17 }, { id: "greaterRestoration", minLevel: 19 }],
      notes: ["B tier, the best B in nat1gaming's Ranger list (Gloom Stalker is its only A). Two weapons, as the Gloom Stalker guide."] }),

    // ---------------- Rogue (A: Arcane Trickster, Soulknife) ----------------
    N1G("rogue", "arcaneTrickster", "Arcane Trickster Rogue", "Arcane Trickster Rogue Build Guide – D&D 5.5e", g("arcane-trickster-rogue"), "2026-08-18", {
      species: HALFLING, originFeat: ["alert"],
      abilities: { str: 8, dex: 17, con: 16, int: 14, wis: 10, cha: 8 },
      asi: { 4: { feat: "skulker", dex: 1 }, 8: { feat: "warCaster", int: 1 }, 10: { feat: "defensiveDuelist", dex: 1 }, 12: { feat: "mageSlayer", dex: 1 }, 16: { int: 2 }, 19: { feat: "boonOfCombatProwess", dex: 1 } },
      weapon: "scimitar", offhand: "dagger", armor: "leather",
      spells: [{ id: "mageHand", minLevel: 3 }, { id: "boomingBlade", minLevel: 3 }, { id: "minorIllusion", minLevel: 3 }, { id: "featherFall", minLevel: 3 }, { id: "findFamiliar", minLevel: 3 },
        { id: "shield", minLevel: 3 }, { id: "absorbElements", minLevel: 4 }, { id: "mistyStep", minLevel: 7 }, { id: "suggestion", minLevel: 8 }, { id: "prestidigitation", minLevel: 10 },
        { id: "knock", minLevel: 10 }, { id: "augury", minLevel: 11 }, { id: "counterspell", minLevel: 13 }, { id: "dispelMagic", minLevel: 14 }, { id: "haste", minLevel: 16 },
        { id: "dimensionDoor", minLevel: 19 }, { id: "greaterInvisibility", minLevel: 20 }],
      notes: ["Scimitar in the main hand (its Nick mastery), a Dagger in the other, Booming Blade as the guide plays it. The guide's \"Intelligence to 18\" at 16 is + 2 here: INT 15 becomes 17."] }),
    N1G("rogue", "soulknife", "Soulknife Rogue", "Soulknife Rogue Build Guide – D&D 5.5e", g("soulknife-rogue"), "2026-08-28", {
      species: HALFLING, originFeat: ["alert"],
      abilities: { str: 8, dex: 17, con: 16, int: 8, wis: 14, cha: 10 },
      asi: { 4: { feat: "defensiveDuelist", dex: 1 }, 8: { feat: "mageSlayer", dex: 1 }, 10: { feat: "sharpshooter", dex: 1 }, 12: { con: 2 }, 16: { con: 2 }, 19: { feat: "boonOfCombatProwess", dex: 1 } },
      weapon: "psychicBlade", armor: "leather",
      notes: ["Psychic Blades from 3; the starting Scimitar before that isn't modelled separately."] }),

    // ---------------- Sorcerer (A: Divine Soul, Wild Magic) ----------------
    N1G("sorcerer", "divineSoul", "Divine Soul Sorcerer", "Divine Soul Sorcerer Build Guide – D&D 5.5e", g("divine-soul-sorcerer"), "2026-10-28", {
      species: AASIMAR, originFeat: ["musician"],
      abilities: { str: 8, dex: 16, con: 15, int: 8, wis: 8, cha: 17 },
      asi: { 4: { feat: "feyTouched", cha: 1 }, 8: { feat: "speedy", con: 1 }, 12: { cha: 2 }, 16: { con: 2 }, 19: { feat: "boonOfFate", cha: 1 } },
      weapon: "dagger", armor: "none", metamagic: ["heightenedSpell", "quickenedSpell", "subtleSpell", "carefulSpell"],
      spells: [{ id: "fireBolt", maxLevel: 6 }, "mageHand", "minorIllusion", "prestidigitation", { id: "magicMissile", maxLevel: 10 }, "shield", { id: "absorbElements", minLevel: 2 },
        { id: "featherFall", minLevel: 2 }, { id: "bless", minLevel: 3 }, { id: "healingWord", minLevel: 3 }, { id: "web", minLevel: 3 }, { id: "guidance", minLevel: 4 },
        { id: "silveryBarbs", arma: true, source: "feat", minLevel: 4 }, { id: "mistyStep", arma: true, source: "feat", minLevel: 4 }, { id: "suggestion", minLevel: 4 }, { id: "fireball", minLevel: 5 },
        { id: "revivify", minLevel: 5 }, { id: "counterspell", minLevel: 6 }, { id: "sorcerousBurst", minLevel: 7 }, { id: "polymorph", minLevel: 7 }, { id: "wallOfFire", minLevel: 8 },
        { id: "bigbysHand", minLevel: 9 }, { id: "commune", minLevel: 9 }, { id: "shapeWater", minLevel: 10 }, { id: "dimensionDoor", minLevel: 10 }, { id: "heal", minLevel: 11 },
        { id: "massSuggestion", minLevel: 11 }, { id: "teleport", minLevel: 13 }, { id: "holyAura", minLevel: 15 }, { id: "wish", minLevel: 17 }, { id: "massHeal", minLevel: 18 },
        { id: "powerWordFortify", minLevel: 19 }, { id: "meteorSwarm", minLevel: 20 }],
      notes: ["The guide's affinity is Law (Bless); the subclass here gives Good's Cure Wounds, so Bless is listed as an ordinary pick from 3. Silvery Barbs and Misty Step from Fey-Touched (free once a day)."] }),
    N1G("sorcerer", "wildMagic", "Wild Magic Sorcerer", "Wild Magic Sorcerer Build Guide – D&D 5.5e", g("wild-magic-sorcerer"), "2026-02-10", {
      species: AASIMAR, originFeat: ["musician"],
      abilities: { str: 8, dex: 16, con: 15, int: 8, wis: 8, cha: 17 },
      asi: { 4: { feat: "inspiringLeader", cha: 1 }, 8: { feat: "speedy", con: 1 }, 12: { cha: 2 }, 16: { con: 2 }, 19: { feat: "boonOfFate", cha: 1 } },
      weapon: "dagger", armor: "none", metamagic: ["heightenedSpell", "quickenedSpell", "subtleSpell", "carefulSpell"],
      spells: [{ id: "fireBolt", maxLevel: 6 }, "mageHand", "minorIllusion", "prestidigitation", { id: "chromaticOrb", maxLevel: 12 }, "shield", { id: "featherFall", minLevel: 2 },
        { id: "silveryBarbs", minLevel: 2 }, { id: "suggestion", minLevel: 3 }, { id: "web", minLevel: 3 }, { id: "shapeWater", minLevel: 4 }, { id: "mistyStep", minLevel: 4 },
        { id: "counterspell", minLevel: 5 }, { id: "fireball", minLevel: 5 }, { id: "dispelMagic", minLevel: 6 }, { id: "sorcerousBurst", minLevel: 7 }, { id: "polymorph", minLevel: 7 },
        { id: "wallOfFire", minLevel: 8 }, { id: "dimensionDoor", minLevel: 9 }, { id: "wallOfStone", minLevel: 9 }, { id: "elementalism", minLevel: 10 }, { id: "absorbElements", minLevel: 10 },
        { id: "massSuggestion", minLevel: 11 }, { id: "crownOfStars", minLevel: 13 }, { id: "teleport", minLevel: 13 }, { id: "dominateMonster", minLevel: 15 }, { id: "wish", minLevel: 17 },
        { id: "meteorSwarm", minLevel: 18 }, { id: "gate", minLevel: 19 }, { id: "scatter", minLevel: 20 }],
      notes: [] }),

    // ---------------- Warlock (A: Genie; best B: Celestial) ----------------
    N1G("warlock", "genie", "Genie Warlock", "Genie Warlock Build Guide – D&D 5.5e", g("genie-warlock"), "2025-07-10", {
      species: AASIMAR, originFeat: ["musician"],
      abilities: { str: 8, dex: 16, con: 15, int: 8, wis: 8, cha: 17 },
      asi: { 4: { feat: "crusher", con: 1 }, 8: { feat: "inspiringLeader", cha: 1 }, 12: { cha: 2 }, 16: { con: 2 }, 19: { feat: "boonOfFate", cha: 1 } },
      weapon: "dagger", armor: "leather", genieKind: "dao",
      invocations: ["pactOfTheChain", "agonizingBlast", "repellingBlast", "ascendantStep", "visionsOfDistantRealms", "giftOfTheProtectors", "lessonsOfTheFirstOnes"],
      spells: ["eldritchBlast", "prestidigitation", "armorOfAgathys", { id: "hex", maxLevel: 4 }, { id: "witchBolt", minLevel: 2, maxLevel: 6 }, { id: "detectEvilAndGood", minLevel: 3 },
        { id: "sanctuary", minLevel: 3 }, { id: "phantasmalForce", minLevel: 3 }, { id: "spikeGrowth", minLevel: 3 }, { id: "suggestion", minLevel: 3, maxLevel: 8 }, { id: "mageHand", minLevel: 4 },
        { id: "invisibility", minLevel: 4 }, { id: "counterspell", minLevel: 5 }, { id: "createFoodAndWater", minLevel: 5 }, { id: "hypnoticPattern", minLevel: 5 }, { id: "meldIntoStone", minLevel: 5 },
        { id: "dispelMagic", minLevel: 6 }, { id: "dimensionDoor", minLevel: 7 }, { id: "phantasmalKiller", minLevel: 7 }, { id: "shadowOfMoil", minLevel: 7 }, { id: "stoneShape", minLevel: 7 },
        { id: "banishment", minLevel: 8 }, { id: "creation", minLevel: 9 }, { id: "teleportationCircle", minLevel: 9 }, { id: "wallOfStone", minLevel: 9 }, { id: "minorIllusion", minLevel: 10 },
        { id: "fly", minLevel: 11 }, { id: "scatter", arcanum: true }, { id: "synapticStatic", minLevel: 13 }, { id: "crownOfStars", arcanum: true }, { id: "holdMonster", minLevel: 15 },
        { id: "dominateMonster", arcanum: true }, { id: "holdPerson", minLevel: 17 }, { id: "wish", arcanum: true }, { id: "scrying", minLevel: 19 }],
      notes: ["Dao, as the guide picks. Its plan (Spike Growth, then Repelling Blast and Crusher to drag creatures through it) needs positions, so Spike Growth's damage and the pushes aren't counted here: this build reads low. " + NOT_IN_LIBRARY("Storm of Radiance")] }),
    N1G("warlock", "celestial", "Celestial Warlock", "Celestial Warlock Build Guide – D&D 5.5e", g("celestial-warlock"), "2026-02-24", {
      species: AASIMAR, originFeat: ["musician"],
      abilities: { str: 8, dex: 16, con: 15, int: 8, wis: 8, cha: 17 },
      asi: { 4: { feat: "warCaster", cha: 1 }, 8: { feat: "resilient", con: 1 }, 12: { cha: 2 }, 16: { con: 2 }, 19: { feat: "boonOfFate", cha: 1 } }, resilientSave: "con",
      weapon: "dagger", armor: "leather",
      invocations: ["pactOfTheChain", "agonizingBlast", "pactOfTheTome", "ascendantStep", "visionsOfDistantRealms", "giftOfTheProtectors", "lessonsOfTheFirstOnes"],
      spells: ["eldritchBlast", "prestidigitation", "armorOfAgathys", { id: "hex", maxLevel: 4 }, { id: "witchBolt", minLevel: 2, maxLevel: 6 }, { id: "suggestion", minLevel: 3, maxLevel: 8 },
        { id: "mageHand", minLevel: 4 }, { id: "invisibility", minLevel: 4 }, { id: "counterspell", minLevel: 5 }, { id: "hypnoticPattern", minLevel: 5 }, { id: "dispelMagic", minLevel: 6 },
        { id: "dimensionDoor", minLevel: 7 }, { id: "shadowOfMoil", minLevel: 7 }, { id: "banishment", minLevel: 8 }, { id: "summonCelestial", minLevel: 9 }, { id: "teleportationCircle", minLevel: 9 },
        { id: "minorIllusion", minLevel: 10 }, { id: "fly", minLevel: 11 }, { id: "scatter", arcanum: true }, { id: "synapticStatic", minLevel: 13 }, { id: "crownOfStars", arcanum: true },
        { id: "holdMonster", minLevel: 15 }, { id: "dominateMonster", arcanum: true }, { id: "holdPerson", minLevel: 17 }, { id: "truePolymorph", arcanum: true }, { id: "scrying", minLevel: 19 }],
      notes: ["B tier, the best B in nat1gaming's Warlock list (Genie is its only A). Patron spells come with the subclass. " + NOT_IN_LIBRARY("Storm of Radiance")] }),

    // ---------------- Wizard (A: Divination, Illusion, Bladesinging, War Magic; S: Chronurgy) ----------------
    // Divination: the yardstick party's, from the same guide; added below.
    N1G("wizard", "chronurgy", "Chronurgy Wizard", "Chronurgy Wizard Build Guide – D&D 5.5e", g("chronurgy-wizard"), "2026-01-20", {
      species: AASIMAR, originFeat: ["alert"],
      abilities: { str: 8, dex: 16, con: 15, int: 17, wis: 8, cha: 8 },
      asi: { 4: { feat: "warCaster", int: 1 }, 8: { feat: "resilient", con: 1 }, 12: { int: 2 }, 16: { con: 2 }, 19: { feat: "boonOfFate", int: 1 } }, resilientSave: "con",
      weapon: "dagger", armor: "none", spellMastery: ["detectMagic", "suggestion"],
      spells: ["fireBolt", "minorIllusion", "prestidigitation", "detectMagic", "featherFall", "findFamiliar", "magicMissile", "shield", "silveryBarbs", { id: "absorbElements", minLevel: 2 },
        { id: "comprehendLanguages", minLevel: 2 }, { id: "mistyStep", minLevel: 3 }, { id: "web", minLevel: 3 }, { id: "mageHand", minLevel: 4 }, { id: "augury", minLevel: 4 }, { id: "suggestion", minLevel: 4 },
        { id: "counterspell", minLevel: 5 }, { id: "fireball", minLevel: 5 }, { id: "dispelMagic", minLevel: 6 }, { id: "leomundsTinyHut", minLevel: 6 }, { id: "dimensionDoor", minLevel: 7 },
        { id: "polymorph", minLevel: 7 }, { id: "conjureMinorElementals", minLevel: 8 }, { id: "wallOfFire", minLevel: 8 }, { id: "rarysTelepathicBond", minLevel: 9 }, { id: "wallOfForce", minLevel: 9 },
        { id: "tollTheDead", minLevel: 10 }, { id: "scorchingRay", minLevel: 10 }, { id: "fly", minLevel: 10 }, { id: "contingency", minLevel: 11 }, { id: "massSuggestion", minLevel: 11 },
        { id: "scatter", minLevel: 12 }, { id: "crownOfStars", minLevel: 13 }, { id: "teleport", minLevel: 13 }, { id: "reverseGravity", minLevel: 14 }, { id: "simulacrum", minLevel: 14 },
        { id: "dominateMonster", minLevel: 15 }, { id: "maze", minLevel: 15 }, { id: "antimagicField", minLevel: 16 }, { id: "antipathySympathy", minLevel: 16 }, { id: "truePolymorph", minLevel: 17 },
        { id: "wish", minLevel: 17 }, { id: "meteorSwarm", minLevel: 18 }, { id: "shapechange", minLevel: 18 }, { id: "planeShift", minLevel: 19 }, { id: "gate", minLevel: 19 },
        { id: "forcecage", minLevel: 20 }, { id: "demiplane", minLevel: 20 }],
      notes: ["S tier in nat1gaming's Wizard list. Spell Mastery as the guide (Detect Magic, Suggestion); it names no Signature Spells. " + NOT_IN_LIBRARY("Bubbling Cauldron")] }),
    N1G("wizard", "illusionist", "Illusion Wizard", "Illusion Wizard Build Guide – D&D 5.5e", g("illusion-wizard"), "2026-03-11", {
      species: AASIMAR, originFeat: ["alert"],
      abilities: { str: 8, dex: 16, con: 15, int: 17, wis: 8, cha: 8 },
      asi: { 4: { feat: "warCaster", int: 1 }, 8: { feat: "resilient", con: 1 }, 12: { int: 2 }, 16: { con: 2 }, 19: { feat: "boonOfFate", int: 1 } }, resilientSave: "con",
      weapon: "dagger", armor: "none", spellMastery: ["silentImage", "suggestion"],
      spells: ["fireBolt", "prestidigitation", "shapeWater", "detectMagic", "featherFall", "findFamiliar", "magicMissile", "shield", "silveryBarbs", { id: "absorbElements", minLevel: 2 },
        { id: "comprehendLanguages", minLevel: 2 }, { id: "silentImage", minLevel: 3 }, { id: "invisibility", minLevel: 3 }, { id: "mistyStep", minLevel: 3 }, { id: "web", minLevel: 3 },
        { id: "mageHand", minLevel: 4 }, { id: "augury", minLevel: 4 }, { id: "suggestion", minLevel: 4 }, { id: "counterspell", minLevel: 5 }, { id: "hypnoticPattern", minLevel: 5 },
        { id: "leomundsTinyHut", minLevel: 5 }, { id: "dispelMagic", minLevel: 6 }, { id: "fly", minLevel: 6 }, { id: "greaterInvisibility", minLevel: 7 }, { id: "dimensionDoor", minLevel: 7 },
        { id: "polymorph", minLevel: 7 }, { id: "conjureMinorElementals", minLevel: 8 }, { id: "wallOfFire", minLevel: 8 }, { id: "majorImage", minLevel: 9 }, { id: "rarysTelepathicBond", minLevel: 9 },
        { id: "wallOfForce", minLevel: 9 }, { id: "tollTheDead", minLevel: 10 }, { id: "scorchingRay", minLevel: 10 }, { id: "bigbysHand", minLevel: 10 }, { id: "contingency", minLevel: 11 },
        { id: "massSuggestion", minLevel: 11 }, { id: "mentalPrison", minLevel: 11 }, { id: "scatter", minLevel: 12 }, { id: "soulCage", minLevel: 12 }, { id: "crownOfStars", minLevel: 13 },
        { id: "simulacrum", minLevel: 13 }, { id: "teleport", minLevel: 13 }, { id: "planeShift", minLevel: 14 }, { id: "reverseGravity", minLevel: 14 }, { id: "dominateMonster", minLevel: 15 },
        { id: "maze", minLevel: 15 }, { id: "antimagicField", minLevel: 16 }, { id: "forcecage", minLevel: 16 }, { id: "mirageArcane", minLevel: 17 }, { id: "truePolymorph", minLevel: 17 },
        { id: "wish", minLevel: 17 }, { id: "meteorSwarm", minLevel: 18 }, { id: "shapechange", minLevel: 18 }, { id: "antipathySympathy", minLevel: 19 }, { id: "gate", minLevel: 19 },
        { id: "etherealness", minLevel: 20 }, { id: "demiplane", minLevel: 20 }],
      notes: ["Minor Illusion, Summon Beast and Summon Fey come with the subclass. Spell Mastery as the guide (Silent Image, Suggestion). " + NOT_IN_LIBRARY("Illusory Dragon")] }),
    N1G("wizard", "bladesinger", "Bladesinging Wizard", "Bladesinging Wizard Build Guide – D&D 5.5e", g("bladesinging-wizard"), "2026-01-15", {
      species: AASIMAR, originFeat: ["alert"],
      abilities: { str: 8, dex: 16, con: 15, int: 17, wis: 8, cha: 8 },
      asi: { 4: { feat: "warCaster", int: 1 }, 8: { feat: "resilient", con: 1 }, 12: { int: 2 }, 16: { con: 2 }, 19: { feat: "boonOfFate", int: 1 } }, resilientSave: "con",
      weapon: "dagger", armor: "none", position: "front", spellMastery: ["detectMagic", "suggestion"],
      spells: ["boomingBlade", "prestidigitation", "tollTheDead", "detectMagic", "featherFall", "findFamiliar", "magicMissile", "shield", "silveryBarbs", { id: "absorbElements", minLevel: 2 },
        { id: "comprehendLanguages", minLevel: 2 }, { id: "mistyStep", minLevel: 3 }, { id: "web", minLevel: 3 }, { id: "greenFlameBlade", minLevel: 4 }, { id: "augury", minLevel: 4 },
        { id: "suggestion", minLevel: 4 }, { id: "counterspell", minLevel: 5 }, { id: "fireball", minLevel: 5 }, { id: "dispelMagic", minLevel: 6 }, { id: "leomundsTinyHut", minLevel: 6 },
        { id: "dimensionDoor", minLevel: 7 }, { id: "polymorph", minLevel: 7 }, { id: "conjureMinorElementals", minLevel: 8 }, { id: "wallOfFire", minLevel: 8 }, { id: "rarysTelepathicBond", minLevel: 9 },
        { id: "wallOfForce", minLevel: 9 }, { id: "bladeWard", minLevel: 10 }, { id: "scorchingRay", minLevel: 10 }, { id: "hypnoticPattern", minLevel: 10 }, { id: "contingency", minLevel: 11 },
        { id: "massSuggestion", minLevel: 11 }, { id: "arcaneEye", minLevel: 12 }, { id: "greaterInvisibility", minLevel: 12 }, { id: "crownOfStars", minLevel: 13 }, { id: "teleport", minLevel: 13 },
        { id: "reverseGravity", minLevel: 14 }, { id: "simulacrum", minLevel: 14 }, { id: "dominateMonster", minLevel: 15 }, { id: "maze", minLevel: 15 }, { id: "antimagicField", minLevel: 16 },
        { id: "truePolymorph", minLevel: 17 }, { id: "wish", minLevel: 17 }, { id: "meteorSwarm", minLevel: 18 }, { id: "prismaticWall", minLevel: 18 }, { id: "gate", minLevel: 19 },
        { id: "shapechange", minLevel: 19 }, { id: "forcecage", minLevel: 20 }, { id: "demiplane", minLevel: 20 }],
      notes: ["A Dagger, its starting weapon, with Booming Blade; the guide names no other. On the front line while Bladesong is up. " + NOT_IN_LIBRARY("Illusory Dragon")] }),
    N1G("wizard", "war", "War Magic Wizard", "War Magic Wizard Build Guide – D&D 5.5e", g("war-magic-wizard"), "2025-08-01", {
      species: AASIMAR, originFeat: ["alert"],
      abilities: { str: 8, dex: 16, con: 15, int: 17, wis: 8, cha: 8 },
      asi: { 4: { feat: "warCaster", int: 1 }, 8: { feat: "resilient", con: 1 }, 12: { int: 2 }, 16: { con: 2 }, 19: { feat: "boonOfFate", int: 1 } }, resilientSave: "con",
      weapon: "dagger", armor: "none", spellMastery: ["detectMagic", "suggestion"],
      spells: ["fireBolt", "minorIllusion", "prestidigitation", "detectMagic", "featherFall", "findFamiliar", "magicMissile", "shield", "silveryBarbs", { id: "absorbElements", minLevel: 2 },
        { id: "comprehendLanguages", minLevel: 2 }, { id: "mistyStep", minLevel: 3 }, { id: "web", minLevel: 3 }, { id: "mageHand", minLevel: 4 }, { id: "augury", minLevel: 4 }, { id: "suggestion", minLevel: 4 },
        { id: "counterspell", minLevel: 5 }, { id: "fireball", minLevel: 5 }, { id: "dispelMagic", minLevel: 6 }, { id: "leomundsTinyHut", minLevel: 6 }, { id: "dimensionDoor", minLevel: 7 },
        { id: "polymorph", minLevel: 7 }, { id: "conjureMinorElementals", minLevel: 8 }, { id: "wallOfFire", minLevel: 8 }, { id: "rarysTelepathicBond", minLevel: 9 }, { id: "wallOfForce", minLevel: 9 },
        { id: "tollTheDead", minLevel: 10 }, { id: "scorchingRay", minLevel: 10 }, { id: "fly", minLevel: 10 }, { id: "contingency", minLevel: 11 }, { id: "massSuggestion", minLevel: 11 },
        { id: "scatter", minLevel: 12 }, { id: "crownOfStars", minLevel: 13 }, { id: "teleport", minLevel: 13 }, { id: "reverseGravity", minLevel: 14 }, { id: "simulacrum", minLevel: 14 },
        { id: "dominateMonster", minLevel: 15 }, { id: "maze", minLevel: 15 }, { id: "antimagicField", minLevel: 16 }, { id: "antipathySympathy", minLevel: 16 }, { id: "truePolymorph", minLevel: 17 },
        { id: "wish", minLevel: 17 }, { id: "meteorSwarm", minLevel: 18 }, { id: "shapechange", minLevel: 18 }, { id: "planeShift", minLevel: 19 }, { id: "gate", minLevel: 19 },
        { id: "forcecage", minLevel: 20 }, { id: "demiplane", minLevel: 20 }],
      notes: ["Spell Mastery as the guide (Detect Magic, Suggestion). " + NOT_IN_LIBRARY("Bubbling Cauldron")] }),
  ];

  // The yardstick party's Lore Bard, Echo Knight and Divination Wizard came from the same nat1gaming guides (7 Nov 2026):
  // the same sheets, as imported builds.
  const FROM_YARD = [
    ["yard-bard", "bard", "lore", "Lore Bard", "Lore Bard Build Guide – D&D 5.5e", g("lore-bard")],
    ["yard-fighter", "fighter", "echoKnight", "Echo Knight Fighter", "Echo Knight Fighter Build Guide – D&D 5.5e", g("echo-knight-fighter")],
    ["yard-wizard", "wizard", "diviner", "Divination Wizard", "Divination Wizard Build Guide – D&D 5.5e", g("divination-wizard")],
  ];
  for (const [yid, cls, sub, label, guide, url] of FROM_YARD) {
    const y = SHEETS.find(s => s.id === yid);
    const { id, name, short, group, show, subclass, notes, ...rest } = y;
    BUILDS.push(N1G(cls, sub, label, guide, url, null, Object.assign(rest, { notes: (notes || []).map(n => n.replace(/^nat1gaming [^.(]*?guide( \([^)]*\))?\.?\s*/, "")).filter(Boolean),
      importedFrom: { source: "nat1gaming", guide, url, updated: null, read: "2026-11-07" } })));
  }

  SHEETS.push(...BUILDS);
  window.DPR_BUILDS.push(...BUILDS.map(s => window.DPR_CLASSES.expand(s)));
})();
