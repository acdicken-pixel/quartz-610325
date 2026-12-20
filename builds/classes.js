// Class feature templates, Phase A (27 Oct 2026): the 12 base classes of the 2024 Player's
// Handbook, no subclasses yet. A short character sheet is expanded into the build format both
// engines read (see the header of reference.js), so a new character needs no hand-written turns.
//
// Sheet format (window.DPR_CLASSES.expand(sheet) → build; check(sheet) → findings):
//   id, name, summary?, group?, show?, color?
//   classes      { <character level>: "<class>" }: the class taken at each level, 1 up to 20 at most
//                (subclasses come in Phase B: "fighter:battleMaster" is read as "fighter" for now).
//   abilities    { str, dex, con, int, wis, cha }: level 1 scores with the background's increases.
//   abilityMethod "pointBuy" | "standardArray" (checked) | "rolled" | "gm" (not checked; default:
//                point buy or standard array, whichever fits).
//   asi          { <character level>: { str: 2 } | { str: 1, dex: 1 } | "<feat>" | { feat, str: 1 } }:
//                feats aren't modelled until Phase C (the build check lists them).
//   weapon       a key of WEAPONS ("unarmed" for none); weaponBonus +N (magic weapon).
//   offhand      a Light weapon for two-weapon fighting (needs the main weapon Light too).
//   gear         [{ from, weapon?, offhand?, shield?, armor?, armorBest?, weaponBonus?, thrown? }]: the gear from that level on (a
//                Glaive from 12 for Polearm Master, Half Plate once Moderately Armored comes); checked at the end of each stretch.
//   armor        a key of ARMOR ("none" by default); shield true/false; acBonus +N (magic armour).
//   fightingStyle  "archery" | "defense" | "dueling" | "greatWeaponFighting" | "twoWeaponFighting" |
//                "protection" | "interception" (or a list, for a Fighter / Paladin / Ranger multiclass).
//   metamagic    Sorcerer: ["empoweredSpell", "quickenedSpell", "twinnedSpell", "heightenedSpell"].
//   invocations  Warlock: ["agonizingBlast", "pactOfTheBlade", "thirstingBlade", "lifedrinker",
//                "devouringBlade", "eldritchSmite", ...]; metamagic: Sorcerer ["empoweredSpell", ...].
//   agonizingCantrips  Warlock: the Warlock damage cantrips Agonizing Blast adds CHA to (2024: "one of your known
//                Warlock cantrips that deals damage", the invocation taken again for another); default ["eldritchBlast"].
//   invocationFeats  Warlock, Lessons of the First Ones: ["tough"] or [{ id, level }], one Origin feat a copy (default from Warlock 2).
//   initiateList  Magic Initiate's list: "wizard", or ["cleric", "wizard"] when the feat is taken twice.
//   spellMastery    Wizard 18: [a level 1 id, a level 2 id] (action spells), cast at will at their level.
//   signatureSpells Wizard 20: [two level 3 ids], each once per short rest with no slot.
//   blessedStrikes  Cleric 7: "divineStrike" (default) | "potentSpellcasting".
//   elementalFury   Druid 7: "potentSpellcasting" (default) | "primalStrike".
//   thrown       true: the weapon is thrown as its attack (Thrown Weapon Fighting's + 2).
//   useFeats     true: the sheet's feats count (Phase C, builds/feats.js). originFeat: [ids], one (a Human
//                two); asi entries { feat: "id", str: 1 } give the rest (ids from data/feats.js). Off, feats
//                are listed only. Choices: adeptElements ["fire"], resilientSave ("con").
//   species      { name, ... } (Phase C, builds/feats.js): one of the ten XPHB species, with its choice:
//                Dragonborn ancestry ("fire"), Elf lineage ("drow" | "high" | "wood"), Goliath giant ("fire" |
//                "frost" | "hill" | "stone" | "storm" | "cloud"), Tiefling legacy ("infernal" | "abyssal" | "chthonic").
//   spells       the one spell list (as build.spells); { id, arcanum: true } for a Mystic Arcanum
//                (free once a day); { id, source: "item" | "feat" | "species" } skips the class-list check.
//                { id, seat: true | N }: N uses a day, never with slots; { id, arma: true, freeLevel }: free once
//                a day, then slots; dc: its own DC; dmgType: a narrower damage type; round1Only: before Rage;
//                noOpener: Innate Sorcery doesn't reach it.
//   castingAbility  for a multiclass with two spellcasting abilities (default: the class with the
//                most caster levels).
//   position     "front" | "back" (default: front for a melee weapon on a martial first class).
//   gmBonus      { str: 2, ... }: declared GM grants, added to the scores and never flagged.
//   notes        [text]
//   outsideModel  "why": the build's main trick needs what the simulator doesn't have (positions, items it can't stock): it charts as its
//                plain chassis; the build check warns (import ruling 2, Adam 30 Nov 2026).
//   ours         [text]: picks the source leaves open, made by us (the guides' top legal pick: import ruling 4, Adam 30 Nov 2026), shown as notes.
// Real characters (see CHARACTER_BUILD_GUIDE.md):
//   levelFrom    the sheet's level: the build starts there (levelRange), levels below it are only its history.
//   expect       { <level>: { ac, hp, init, saves: { str, ... }, toHit, dc, slots: [1st, 2nd, ...], pact: [level, count] } }:
//                the numbers printed on the sheet, which the build check compares with the build. Needed with levelFrom.
//   items        [ids from builds/custom_library.js]: custom content the sheet picks. A sheet is plain data: code lives only there.
//   custom       [{ name, kind, from, status, note }]: labels for what no item covers. kind "gm" | "thirdParty" |
//                "notInLibrary" | "otherBook"; status "full" | "part" | "none" | "noEffect".
//   species      { name, custom: true }: a species from the sheet, not one of the ten XPHB species.
//   weaponToHit  + N to hit only (a sheet's bonus with no damage). saveBonus: + N to every save (Cloak of Protection).
//   defence      {}: merged into the build's defence (lists add up).
//   alwaysReckless  true: Reckless Attack every turn, not a choice turn by turn.
//   gmMulticlass true: a multiclass without the scores is shown as information, not an error.
(function () {
  "use strict";

  const ABILS = ["str", "dex", "con", "int", "wis", "cha"];
  // Custom content the sheet picks (builds/custom_library.js). resolved(): the sheet with its items' spells and labels added.
  const library = () => (typeof window !== "undefined" && window.DPR_CUSTOM_ITEMS) || {};
  // Package 3 (20 Nov 2026): a spell on the sheet that works as an item gives it (Shillelagh, Find Steed; and the 2024 Paladin's Faithful
  // Steed at 5), unless the sheet already has an item that covers it (Adam's Shillelagh XL and Faithful Steed).
  // Their definitions live here, not in the custom library: the sheets of builds/sheets.js are expanded before that loads.
  const SPELL_ITEM_DEFS = {
      // Shillelagh (2024 cantrip): a Club or Quarterstaff with the spellcasting ability, d8 (d10 at 5, d12 at 11, 2d6 at 17), Force.
      shillelaghSpell: {
        name: "Shillelagh", core: true, spellGranted: true,
        support: [{ id: "shillelaghPrecast", name: "Shillelagh cast before the fight", default: true, precast: "shillelagh" }],
        weapon(k, comps) {
          const a = comps[0];
          if (a.type !== "attack" || a.tag !== "weapon" || !["club", "quarterstaff"].includes(k.sheet.weapon)) return;
          comps.splice(1, 0, Object.assign({}, a, { withoutBuff: "shillelagh" }));
          Object.assign(a, { toHit: "{dc - 8}", dmg: "{shDie}+{smod}", dmgType: "force", needsBuff: "shillelagh" });
        },
        step(k, s) {
          if (!["club", "quarterstaff"].includes(k.sheet.weapon)) return;
          s.vars.shDie = k.L >= 17 ? "2d6" : k.L >= 11 ? "1d12" : k.L >= 5 ? "1d10" : "1d8";
          s.buffs.push({ id: "shillelagh", name: "Shillelagh" }, { id: "shillelagh", name: "Shillelagh", start: "cast" });
          s.options.push({ name: "Shillelagh + Attack", bonusAction: true, startsBuff: "shillelagh", components: s.options[0].components });
        },
      },
      // Find Steed (2024) at 2nd level, as Adam's Faithful Steed: AC 12, 25 HP, Otherworldly Slam 1d8 + 2 at the caster's spell attack.
      findSteedSpell: {
        name: "Find Steed", core: true, spellGranted: true,
        support: [{ id: "steedPrecast", name: "Find Steed cast before combat", default: true }, { id: "steedFights", name: "Steed fights on its own (unticked: the character rides it)", default: true, precast: "steed" }],
        bodies: [{ id: "steed", name: "Steed", tag: "steed", precast: "steedPrecast", position: "front", ac: 12, hp: 25, saves: { str: 4, dex: 1, con: 2, int: -2, wis: 1, cha: -1 }, summon: { slot: 2 }, lifeBond: true }],
        buffs: [{ id: "steed", name: "Otherworldly Steed", components: [{ type: "attack", count: 1, toHit: "{dc - 8}", dmg: "1d8+2", tag: "steed", dmgType: "psychic", companion: true }] }],
      },
      // Shadow Blade (XGE, 2nd level; import package B1, B9, Adam, 30 Nov 2026): a bonus-action cast, concentration, that makes it the
      // build's weapon for the fight: 2d8 psychic, finesse, light, thrown; + 1d8 from a 3rd or 4th-level slot, 2d8 from 5th or 6th,
      // 3d8 from 7th. Its Extra Attack, Sneak Attack and Bladesong count; no Weapon Mastery (it has none) and no magic weapon's bonus.
      // Its Advantage in dim light or darkness isn't counted (no light in the model).
      shadowBladeSpell: {
        name: "Shadow Blade", core: true, spellGranted: true,
        weapon(k, comps) {
          const from = knowsSpell(k.sheet, "shadowBlade");
          if (!from || k.L < from) return;
          const i = comps.findIndex(c => c.type === "attack" && c.tag === "weapon" && !c.othersOnly && !c.companion && !c.needsBuff);
          if (i < 0) return;
          const a = comps[i], st = stylesOn(k), dueling = st.includes("dueling") && !k.off ? 2 : 0;
          // The sheet's weapon attack (and its Cleave) without the spell; the blade with it.
          for (const c of comps) if (c.type === "attack" && c.tag === "weapon" && c !== a && c.othersOnly && !c.needsBuff) c.withoutBuff = "shadowBlade";
          const blade = Object.assign({}, a, { toHit: "{pb + Math.max(str, dex)}", dmg: `2d8+{Math.max(str, dex)}${dueling ? `+${dueling}` : ""}`, dmgType: "psychic", needsBuff: "shadowBlade" });
          for (const f of ["ranged", "ammunition", "gwf", "onMiss", "topple", "rollWithout"]) delete blade[f];
          if (blade.roll === "vex") delete blade.roll;
          comps.splice(i, 1, blade, Object.assign({}, a, { withoutBuff: "shadowBlade" }));
        },
        step(k, s) {
          const from = knowsSpell(k.sheet, "shadowBlade");
          if (!from || k.L < from) return;
          s.buffs.push({ id: "shadowBlade", name: "Shadow Blade", start: "cast", concentration: true, minSlot: 2,
            riders: [{ on: "everyHit", tag: "weapon", onBuffComp: "shadowBlade", spell: true, dmgType: "psychic", dmg: "{slot >= 7 ? '3d8' : slot >= 5 ? '2d8' : slot >= 3 ? '1d8' : 0}" }] });
          s.options.push({ name: `Shadow Blade + ${s.options[0].name}`, bonusAction: true, slot: { min: 2 }, startsBuff: "shadowBlade", components: s.options[0].components });
        },
      },
  };
  const SPELL_ITEMS = [{ spell: "shillelagh", item: "shillelaghSpell", covered: ["shillelaghXL"] }, { spell: "findSteed", item: "findSteedSpell", covered: ["faithfulSteed"] },
    { spell: "shadowBlade", item: "shadowBladeSpell", covered: [] }];
  // The level a sheet has a spell from (its minLevel; Find Steed also at Paladin 5, the 2024 Faithful Steed), or 0 if never.
  const knowsSpell = (sheet, id) => {
    const r = (sheet.spells || []).map(x => (typeof x === "string" ? { id: x } : x)).find(x => x.id === id), from = [];
    if (r) from.push(r.minLevel || 1);
    if (id === "findSteed") {
      const pal = Object.keys(sheet.classes || {}).map(Number).sort((x, y) => x - y).filter(L => String(sheet.classes[L]).split(":")[0] === "paladin");
      if (pal.length >= 5) from.push(pal[4]);
    }
    return from.length ? Math.min(...from) : 0;
  };
  // The item, its toggles and bodies from that level.
  const atLevel = (it, L) => Object.assign({}, it, { support: (it.support || []).map(s => Object.assign({}, s, { minLevel: L })), bodies: (it.bodies || []).map(b => Object.assign({}, b, { minLevel: L })) });
  // L: only what counts at that level. Custom library items on the item table (point 7) come from their row's level: their spells,
  // toggles, bodies and step parts (buffs, options, weapon riders) from then; their defences and reactions from the start.
  const customRows = (sheet, L) => (sheet.itemProgression || []).filter(r => !ITEMS[r.item] && library()[r.item] && (L === undefined || rowOn(r, L)))
    .map(r => Object.assign(atLevel(library()[r.item], r.from || 1), { spells: (library()[r.item].spells || []).map(x => Object.assign({}, x, { minLevel: Math.max(x.minLevel || 1, r.from || 1) }, r.until ? { maxLevel: r.until } : {})) }));
  const itemsOf = (sheet, L) => (sheet.items || []).map(id => library()[id]).filter(Boolean)
    .concat(SPELL_ITEMS.filter(x => knowsSpell(sheet, x.spell) && !x.covered.some(id => (sheet.items || []).includes(id))).map(x => atLevel(SPELL_ITEM_DEFS[x.item], knowsSpell(sheet, x.spell))))
    .concat(customRows(sheet, L));
  // Feats' own choice fields (builds/choices.js) join the class fields the engine reads.
  const FEAT_FIELDS = { initiateStyle: "fightingStyle", adeptInvocation: "invocations", adeptMetamagic: "metamagic" };
  function resolved(sheet0) {
    let sheet = sheet0;
    for (const [from, to] of Object.entries(FEAT_FIELDS)) {
      if (sheet0[from] === undefined) continue;
      if (sheet === sheet0) sheet = Object.assign({}, sheet0);
      sheet[to] = [...new Set([].concat(sheet[to] || [], sheet0[from]))];
    }
    const items = itemsOf(sheet);
    if (!items.length) return sheet;
    return Object.assign({}, sheet, {
      spells: (sheet.spells || []).concat(...items.map(it => (it.spells || []).map(r => Object.assign({}, r, { custom: it.name })))),
      custom: (sheet.custom || []).concat(...items.map(it => it.entries || [])),
    });
  }
  // A plain copy, so a build can't change the library's own data.
  const copy = x => JSON.parse(JSON.stringify(x));
  // Lists add up, objects merge, anything else is set.
  function mergeDefence(d, add) {
    for (const [key, v] of Object.entries(copy(add))) {
      if (Array.isArray(v)) d[key] = (d[key] || []).concat(v);
      else if (v && typeof v === "object") d[key] = Object.assign({}, d[key], v);
      else d[key] = v;
    }
  }
  const abMod = s => Math.floor((s - 10) / 2);
  const pbOf = L => 2 + Math.floor((L - 1) / 4);
  const dieMean = d => { const m = /^(\d+)d(\d+)$/.exec(d); return m ? Number(m[1]) * (Number(m[2]) + 1) / 2 : Number(d) || 0; };

  // ---------- 2024 weapons (XPHB): dice, damage type, category, properties, mastery ----------
  const W = (name, dice, type, cat, props, mastery, versatile) => ({ name, dice, type, cat, props, mastery, versatile: versatile || null });
  const WEAPONS = {
    unarmed: W("Unarmed Strike", "1", "bludgeoning", "unarmed", [], null),
    // The Armorer's Guardian model's special weapon (Artificer 3): a Simple Melee weapon, 1d8 thunder (INT: builds/subclasses.js).
    thunderPulse: W("Thunder Pulse", "1d8", "thunder", "simple", [], null),
    club: W("Club", "1d4", "bludgeoning", "simple", ["light"], "slow"),
    dagger: W("Dagger", "1d4", "piercing", "simple", ["finesse", "light", "thrown"], "nick"),
    greatclub: W("Greatclub", "1d8", "bludgeoning", "simple", ["twoHanded"], "push"),
    handaxe: W("Handaxe", "1d6", "slashing", "simple", ["light", "thrown"], "vex"),
    javelin: W("Javelin", "1d6", "piercing", "simple", ["thrown"], "slow"),
    lightHammer: W("Light Hammer", "1d4", "bludgeoning", "simple", ["light", "thrown"], "nick"),
    mace: W("Mace", "1d6", "bludgeoning", "simple", [], "sap"),
    quarterstaff: W("Quarterstaff", "1d6", "bludgeoning", "simple", ["versatile"], "topple", "1d8"),
    sickle: W("Sickle", "1d4", "slashing", "simple", ["light"], "nick"),
    spear: W("Spear", "1d6", "piercing", "simple", ["thrown", "versatile"], "sap", "1d8"),
    dart: W("Dart", "1d4", "piercing", "simple", ["finesse", "thrown", "ranged"], "vex"),
    lightCrossbow: W("Light Crossbow", "1d8", "piercing", "simple", ["ranged", "loading", "twoHanded"], "slow"),
    shortbow: W("Shortbow", "1d6", "piercing", "simple", ["ranged", "twoHanded"], "vex"),
    sling: W("Sling", "1d4", "bludgeoning", "simple", ["ranged"], "slow"),
    battleaxe: W("Battleaxe", "1d8", "slashing", "martial", ["versatile"], "topple", "1d10"),
    flail: W("Flail", "1d8", "bludgeoning", "martial", [], "sap"),
    glaive: W("Glaive", "1d10", "slashing", "martial", ["heavy", "reach", "twoHanded"], "graze"),
    greataxe: W("Greataxe", "1d12", "slashing", "martial", ["heavy", "twoHanded"], "cleave"),
    greatsword: W("Greatsword", "2d6", "slashing", "martial", ["heavy", "twoHanded"], "graze"),
    halberd: W("Halberd", "1d10", "slashing", "martial", ["heavy", "reach", "twoHanded"], "cleave"),
    lance: W("Lance", "1d10", "piercing", "martial", ["heavy", "reach", "twoHanded"], "topple"),
    longsword: W("Longsword", "1d8", "slashing", "martial", ["versatile"], "sap", "1d10"),
    maul: W("Maul", "2d6", "bludgeoning", "martial", ["heavy", "twoHanded"], "topple"),
    morningstar: W("Morningstar", "1d8", "piercing", "martial", [], "sap"),
    pike: W("Pike", "1d10", "piercing", "martial", ["heavy", "reach", "twoHanded"], "push"),
    rapier: W("Rapier", "1d8", "piercing", "martial", ["finesse"], "vex"),
    scimitar: W("Scimitar", "1d6", "slashing", "martial", ["finesse", "light"], "nick"),
    shortsword: W("Shortsword", "1d6", "piercing", "martial", ["finesse", "light"], "vex"),
    trident: W("Trident", "1d8", "piercing", "martial", ["thrown", "versatile"], "topple", "1d10"),
    warhammer: W("Warhammer", "1d8", "bludgeoning", "martial", ["versatile"], "push", "1d10"),
    warPick: W("War Pick", "1d8", "piercing", "martial", ["versatile"], "sap", "1d10"),
    whip: W("Whip", "1d4", "slashing", "martial", ["finesse", "reach"], "slow"),
    blowgun: W("Blowgun", "1", "piercing", "martial", ["ranged", "loading"], "vex"),
    handCrossbow: W("Hand Crossbow", "1d6", "piercing", "martial", ["ranged", "light", "loading"], "vex"),
    heavyCrossbow: W("Heavy Crossbow", "1d10", "piercing", "martial", ["ranged", "heavy", "loading", "twoHanded"], "push"),
    longbow: W("Longbow", "1d8", "piercing", "martial", ["ranged", "heavy", "twoHanded"], "slow"),
    musket: W("Musket", "1d12", "piercing", "martial", ["ranged", "loading", "twoHanded"], "slow"),
    pistol: W("Pistol", "1d10", "piercing", "martial", ["ranged", "loading"], "vex"),
    // Subclass weapons (Phase B): Path of the Beast's natural weapons, a Soulknife's Psychic Blade.
    beastBite: W("Bite", "1d8", "piercing", "natural", [], null),
    beastClaws: W("Claws", "1d6", "slashing", "natural", [], null),
    beastTail: W("Tail", "1d8", "piercing", "natural", ["reach"], null),
    psychicBlade: W("Psychic Blade", "1d6", "psychic", "simple", ["finesse", "thrown"], "vex"),
    // Eberron: Rising from the Last War's double-bladed scimitar (Import P 3c, Adam 6 Dec 2026, E3: "we should add the weapon"): 2d4 slashing,
    // two-handed, and a bonus-action attack with it (1d4) after the Attack action; no 2024 mastery. Revenant Blade makes it finesse and + 1 AC.
    doubleBladedScimitar: W("Double-Bladed Scimitar", "2d4", "slashing", "martial", ["twoHanded"], null),
  };
  const SUBS = () => window.DPR_SUBCLASS_FEATURES || {};
  // The subclass hooks for a level state's subclasses (builds/subclasses.js).
  const FEATS = () => window.DPR_FEAT_FEATURES || {};
  const SPECIES = () => window.DPR_SPECIES_FEATURES || {};
  const hooks = k => Object.entries(k.sub).map(([cls, key]) => SUBS()[`${cls}:${key}`]).concat(k.feats.map(f => FEATS()[f.id]), k.species ? [SPECIES()[k.species.name]] : []).filter(Boolean);

  // ---------- armour (XPHB) ----------
  const ARMOR = {
    none: { name: "No armour", ac: 10, type: "none", gp: 0 },
    padded: { name: "Padded", ac: 11, type: "light", gp: 5 }, leather: { name: "Leather", ac: 11, type: "light", gp: 10 },
    studdedLeather: { name: "Studded Leather", ac: 12, type: "light", gp: 45 },
    hide: { name: "Hide", ac: 12, type: "medium", gp: 10 }, chainShirt: { name: "Chain Shirt", ac: 13, type: "medium", gp: 50 },
    scaleMail: { name: "Scale Mail", ac: 14, type: "medium", gp: 50 }, breastplate: { name: "Breastplate", ac: 14, type: "medium", gp: 400 },
    halfPlate: { name: "Half Plate", ac: 15, type: "medium", gp: 750 },
    ringMail: { name: "Ring Mail", ac: 14, type: "heavy", gp: 30 }, chainMail: { name: "Chain Mail", ac: 16, type: "heavy", str: 13, gp: 75 },
    splint: { name: "Splint", ac: 17, type: "heavy", str: 15, gp: 200 }, plate: { name: "Plate", ac: 18, type: "heavy", str: 15, gp: 1500 },
  };

  // The armour in each class's 2024 starting kit (PHB XPHB; the Artificer's EFA): what a template wears at levels 1 to 4.
  const KIT_ARMOR = { fighter: "chainMail", paladin: "chainMail", cleric: "chainShirt", druid: "leather", ranger: "studdedLeather", bard: "leather",
    rogue: "leather", warlock: "leather", artificer: "studdedLeather" };
  // ---------- classes (XPHB) ----------
  //   hd, saves, caster (full | half | pact), spell (spellcasting ability), armor / shield / weapons
  //   (training at level 1), multi (training gained by multiclassing into it), prereq (multiclass,
  //   each [abilities, 13] needs one of them), asi (class levels with an Ability Score Improvement;
  //   19 is the Epic Boon), mastery (Weapon Mastery).
  const STD_ASI = [4, 8, 12, 16, 19];
  const CLASSES = {
    barbarian: { name: "Barbarian", hd: 12, saves: ["str", "con"], armor: ["light", "medium"], shield: true, weapons: "martial",
      multi: { armor: [], shield: true, weapons: "martial" }, prereq: [[["str"], 13]], asi: STD_ASI, mastery: true },
    bard: { name: "Bard", hd: 8, saves: ["dex", "cha"], caster: "full", spell: "cha", armor: ["light"], weapons: "simple",
      multi: { armor: ["light"] }, prereq: [[["cha"], 13]], asi: STD_ASI },
    cleric: { name: "Cleric", hd: 8, saves: ["wis", "cha"], caster: "full", spell: "wis", armor: ["light", "medium"], shield: true, weapons: "simple",
      multi: { armor: ["light", "medium"], shield: true }, prereq: [[["wis"], 13]], asi: STD_ASI },
    druid: { name: "Druid", hd: 8, saves: ["int", "wis"], caster: "full", spell: "wis", armor: ["light"], shield: true, weapons: "simple",
      multi: { armor: ["light"], shield: true }, prereq: [[["wis"], 13]], asi: STD_ASI },
    fighter: { name: "Fighter", hd: 10, saves: ["str", "con"], armor: ["light", "medium", "heavy"], shield: true, weapons: "martial",
      multi: { armor: ["light", "medium"], shield: true, weapons: "martial" }, prereq: [[["str", "dex"], 13]], asi: [4, 6, 8, 12, 14, 16, 19], mastery: true },
    monk: { name: "Monk", hd: 8, saves: ["str", "dex"], armor: [], weapons: "monk",
      multi: { armor: [] }, prereq: [[["dex"], 13], [["wis"], 13]], asi: STD_ASI },
    paladin: { name: "Paladin", hd: 10, saves: ["wis", "cha"], caster: "half", spell: "cha", armor: ["light", "medium", "heavy"], shield: true, weapons: "martial",
      multi: { armor: ["light", "medium"], shield: true, weapons: "martial" }, prereq: [[["str"], 13], [["cha"], 13]], asi: STD_ASI, mastery: true },
    ranger: { name: "Ranger", hd: 10, saves: ["str", "dex"], caster: "half", spell: "wis", armor: ["light", "medium"], shield: true, weapons: "martial",
      multi: { armor: ["light", "medium"], shield: true, weapons: "martial" }, prereq: [[["dex"], 13], [["wis"], 13]], asi: STD_ASI, mastery: true },
    rogue: { name: "Rogue", hd: 8, saves: ["dex", "int"], armor: ["light"], weapons: "rogue",
      multi: { armor: ["light"] }, prereq: [[["dex"], 13]], asi: [4, 8, 10, 12, 16, 19], mastery: true },
    sorcerer: { name: "Sorcerer", hd: 6, saves: ["con", "cha"], caster: "full", spell: "cha", armor: [], weapons: "simple",
      multi: { armor: [] }, prereq: [[["cha"], 13]], asi: STD_ASI },
    warlock: { name: "Warlock", hd: 8, saves: ["wis", "cha"], caster: "pact", spell: "cha", armor: ["light"], weapons: "simple",
      multi: { armor: ["light"] }, prereq: [[["cha"], 13]], asi: STD_ASI },
    wizard: { name: "Wizard", hd: 6, saves: ["int", "wis"], caster: "full", spell: "int", armor: [], weapons: "simple",
      multi: { armor: [] }, prereq: [[["int"], 13]], asi: STD_ASI },
    // Eberron: Forge of the Artificer (2025; Adam, 23 Nov 2026): a half caster rounding up, like the 2024 Paladin and Ranger.
    artificer: { name: "Artificer", hd: 8, saves: ["con", "int"], caster: "half", spell: "int", armor: ["light", "medium"], shield: true, weapons: "simple",
      multi: { armor: ["light", "medium"], shield: true }, prereq: [[["int"], 13]], asi: STD_ASI },
  };
  // Replicate Magic Item (Artificer 2; Adam, 23 Nov 2026: the guides' items, on the Artificer only): sheet.replicate lists plans in the
  // order taken; each counts from the level its plan opens, while the Magic Items count (2, 3 at 6, 4 at 10, 5 at 14, 6 at 18) and,
  // for those needing it, Attunement (3, 4 at 10, 5 at 14, 6 at 18) allow. By Artificer level: bonus.
  const REPLICATE = {
    weapon: { name: "+1/+2 Weapon", by: { 2: 1, 10: 2 }, field: "weapon" },
    shield: { name: "+1/+2 Shield", by: { 2: 1, 10: 2 }, field: "ac", needsShield: true },
    armor: { name: "+1/+2 Armor", by: { 6: 1, 14: 2 }, field: "ac", needsArmor: true },
    wand: { name: "Wand of the War Mage", by: { 2: 1, 10: 2 }, field: "warMage", attune: true },
    ringOfProtection: { name: "Ring of Protection", by: { 14: 1 }, field: "ring", attune: true },
    // Import C3 (Adam, 30 Nov 2026: "New books: add them"), Eberron: Forge of the Artificer's plans: the Cloak of Protection (an uncommon
    // wondrous item, from 10: + 1 AC and saves), the Amulet of Health (a rare one, from 14: CON 19, set in itemScores), the Repulsion
    // Shield (6: + 1 AC; its push isn't modelled) and the Mind Sharpener (6: a failed concentration save succeeds, 4 charges, 1d4 back a day).
    cloakOfProtection: { name: "Cloak of Protection", by: { 10: 1 }, field: "ring", attune: true },
    amuletOfHealth: { name: "Amulet of Health", by: { 14: 1 }, field: "none", attune: true },
    repulsionShield: { name: "Repulsion Shield", by: { 6: 1 }, field: "ac", needsShield: true },
    mindSharpener: { name: "Mind Sharpener", by: { 6: 1 }, field: "mindSharpener", attune: true },
  };
  function replicateItems(k) {
    const a = k.n.artificer;
    if (a < 2) return;
    const most = a >= 18 ? 6 : a >= 14 ? 5 : a >= 10 ? 4 : a >= 6 ? 3 : 2, attune = a >= 18 ? 6 : a >= 14 ? 5 : a >= 10 ? 4 : 3;
    let n = 0, att = 0;
    k.replicated = [];
    for (const id of [].concat(k.sheet.replicate || [])) {
      const it = REPLICATE[id];
      if (!it || n >= most || (it.attune && att >= attune)) continue;
      if (it.needsShield && !k.shield) continue;
      if (it.needsArmor && (ARMOR[k.sheet.armor || "none"] || ARMOR.none).type === "none") continue;
      const lv = Object.keys(it.by).map(Number).filter(x => a >= x).sort((x, y) => y - x)[0];
      if (!lv) continue;
      const b = it.by[lv];
      n++; if (it.attune) att++;
      k.replicated.push(id);
      if (it.field === "weapon") k.extraWeaponBonus = (k.extraWeaponBonus || 0) + b;
      if (it.field === "ac") k.extraAc = (k.extraAc || 0) + b;
      if (it.field === "warMage") k.warMage = (k.warMage || 0) + b;
      if (it.field === "ring") { k.extraAc = (k.extraAc || 0) + b; k.extraSaveAll = (k.extraSaveAll || 0) + b; }
      if (it.field === "mindSharpener") k.mindSharpener = true;
    }
  }
  const CLASS_IDS = Object.keys(CLASSES);
  // World of Warcraft's hero classes (Import P 3f, A2; Adam, 6 Dec 2026): a variant of a base class (sheet.classVariant { base: variant }),
  // its levels the base class's (the texts say "Paladin level"), its spell list its own. The book's other classes are the base classes
  // under another name (A1): nothing to model.
  const VARIANTS = {
    deathKnight: { base: "paladin", name: "Death Knight", list: "death knight" },
    demonHunter: { base: "ranger", name: "Demon Hunter", list: "demon hunter" },
  };
  const variantOf = (sheet, c) => { const v = ((sheet || {}).classVariant || {})[c]; return v && VARIANTS[v] && VARIANTS[v].base === c ? v : null; };
  // The Evoker's spells (Draconic Sorcery for a WoW Evoker, A3): the All column and one other, in place of the Draconic Spells.
  const EVOKER_SPELLS = {
    all: { 3: ["chromaticOrb", "dragonsBreath"], 5: ["fly"], 7: ["arcaneEye"], 9: ["summonDragon"] },
    augmentation: { 3: ["ebonMight", "eruption"], 5: ["blisteringScales"], 7: ["upheaval"], 9: ["breathOfEons"] },
    devastation: { 3: ["azureStrike", "scorchingRay"], 5: ["fireball"], 7: ["emberstorm"], 9: ["shatteringStar"] },
    preservation: { 3: ["dreamBreath", "livingFlame"], 5: ["emeraldBlossom"], 7: ["timeDilation"], 9: ["dreamFlight"] },
  };
  // A steed's slam by its creature type (2024 Find Steed; the Death Knight's Undead, 3f B3).
  const STEED_DMG = { celestial: "radiant", fey: "psychic", fiend: "necrotic", undead: "necrotic" };

  // ---------- magic items by level (point 7, Adam 24 Nov 2026; rulings in OPEN_QUESTIONS.md) ----------
  // sheet.itemProgression [{ item, from, until? }]: each row counts from its level (to until). item: an ITEMS id (2024 DMG and
  // Tasha's items whose effect the engines count) or a custom library id. In each family (fam: the weapon, the armour, the shield,
  // a belt, a focus) the item gained later replaces the earlier one (Adam: "a weapon or armour received later is used instead").
  // Attunement: three at once (an Artificer's own count); past that the rarest count (the latest among equals), and the build
  // check warns. needs: what the item needs to do anything (armour worn, a shield, a bow, ...); attune: true, "caster" or classes.
  // fx: weapon +N (attack and damage), ac, save (all saves), focus (+N to spell attacks and DC), spellAttack (spell attacks only),
  // set { ab: score } (at least that score), tome (an ability +2), archery (+ damage with a bow), slot (a slot up to that level
  // back once a day), pactSlot (a pact slot back once a day), robe (AC 15 + DEX unarmoured), resist [types], staff { weapon, bonus }
  // (+ to attacks and damage when the sheet's weapon is that one: a staff wielded as a Quarterstaff).
  // charges (Adam, 24 Nov 2026: charged items, "future proof"): { max, regain (dice regained at dawn), dc (the item's own save DC;
  // else the caster's), spells: [{ id, cost, level (cast at; default the spell's own), upTo (one charge more for each level above
  // level, up to this one: Wand of Fireballs) }], onHit: { dice, dmgType, max } (charges spent on a hit, dice each: Staff of
  // Striking) }. A day has the charges regained on average (the regain's mean, at most max): the steady state from day to day.
  const RARITY = ["common", "uncommon", "rare", "very rare", "legendary"];
  const URV = ["uncommon", "rare", "very rare"];
  const tiered = (id, name, fam, rar, f) => [1, 2, 3].map(n => [`${id}${n}`, Object.assign({ name: `${name} +${n}`, fam, rarity: rar[n - 1], src: "XDMG" }, f(n))]);
  const focusItem = (id, name, src, classes) => tiered(id, name, id, URV, n => ({ src, attune: classes, fx: { focus: n } }));
  const ITEMS = Object.fromEntries([].concat(
    tiered("weapon", "Weapon", "weapon", URV, n => ({ fx: { weapon: n } })),
    tiered("armor", "Armor", "armor", ["rare", "very rare", "legendary"], n => ({ fx: { ac: n }, needs: "armor" })),
    tiered("shield", "Shield", "shield", URV, n => ({ fx: { ac: n }, needs: "shield" })),
    tiered("warMage", "Wand of the War Mage", "warMage", URV, n => ({ attune: "caster", fx: { spellAttack: n } })),
    tiered("pactKeeper", "Rod of the Pact Keeper", "pactKeeper", URV, n => ({ attune: ["warlock"], fx: { focus: n, pactSlot: 1 } })),
    focusItem("devout", "Amulet of the Devout", "TCE", ["cleric", "paladin"]), focusItem("bloodwell", "Bloodwell Vial", "TCE", ["sorcerer"]),
    focusItem("moonSickle", "Moon Sickle", "TCE", ["druid", "ranger"]), focusItem("allPurposeTool", "All-Purpose Tool", "TCE", ["artificer"]),
    focusItem("arcaneGrimoire", "Arcane Grimoire", "TCE", ["wizard"]), focusItem("rhythmDrum", "Rhythm-Maker's Drum", "TCE", ["bard"]),
    [["beltHill", "Belt of Hill Giant Strength", "rare", 21], ["beltFrost", "Belt of Frost Giant Strength", "very rare", 23], ["beltStone", "Belt of Stone Giant Strength", "very rare", 23],
      ["beltFire", "Belt of Fire Giant Strength", "very rare", 25], ["beltCloud", "Belt of Cloud Giant Strength", "legendary", 27], ["beltStorm", "Belt of Storm Giant Strength", "legendary", 29]]
      .map(([id, name, rarity, str]) => [id, { name, fam: "belt", rarity, src: "XDMG", attune: true, fx: { set: { str } } }]),
    [["manualBodilyHealth", "Manual of Bodily Health", "con"], ["manualGainfulExercise", "Manual of Gainful Exercise", "str"], ["manualQuickness", "Manual of Quickness of Action", "dex"],
      ["tomeClearThought", "Tome of Clear Thought", "int"], ["tomeUnderstanding", "Tome of Understanding", "wis"], ["tomeLeadership", "Tome of Leadership and Influence", "cha"]]
      .map(([id, name, ab]) => [id, { name, fam: id, rarity: "very rare", src: "XDMG", fx: { tome: ab } }]),
    Object.entries({
      cloakOfProtection: { name: "Cloak of Protection", rarity: "uncommon", attune: true, fx: { ac: 1, save: 1 } },
      ringOfProtection: { name: "Ring of Protection", rarity: "rare", attune: true, fx: { ac: 1, save: 1 } },
      bracersOfDefense: { name: "Bracers of Defense", rarity: "rare", attune: true, fx: { ac: 2 }, needs: "unarmored" },
      bracersOfArchery: { name: "Bracers of Archery", rarity: "uncommon", attune: true, fx: { archery: 2 }, needs: "bow" },
      gauntletsOfOgrePower: { name: "Gauntlets of Ogre Power", rarity: "uncommon", attune: true, fx: { set: { str: 19 } } },
      headbandOfIntellect: { name: "Headband of Intellect", rarity: "uncommon", attune: true, fx: { set: { int: 19 } } },
      amuletOfHealth: { name: "Amulet of Health", rarity: "rare", attune: true, fx: { set: { con: 19 } } },
      pearlOfPower: { name: "Pearl of Power", rarity: "uncommon", attune: "caster", fx: { slot: 3 } },
      flameTongue: { name: "Flame Tongue", fam: "weapon", rarity: "rare", attune: true, fx: { weaponDice: { dmg: "2d6", dmgType: "fire" } }, needs: "melee" },
      daggerOfVenom: { name: "Dagger of Venom", fam: "weapon", rarity: "rare", fx: { weapon: 1 }, needs: "dagger" },
      staffOfStriking: { name: "Staff of Striking", fam: "weapon", rarity: "very rare", attune: true, fx: { weapon: 3 }, needs: "quarterstaff",
        charges: { max: 10, regain: "1d6+4", onHit: { dice: "1d6", dmgType: "force", max: 3 } } },
      vorpalSword: { name: "Vorpal Sword", fam: "weapon", rarity: "legendary", attune: true, fx: { weapon: 3 }, needs: "vorpal" },   // 2024: a Glaive, Greatsword, Longsword or Scimitar
      holyAvenger: { name: "Holy Avenger", fam: "weapon", rarity: "legendary", attune: ["paladin"], fx: { weapon: 3 }, note: "its 2d10 radiant against Fiends and Undead isn't counted" },
      animatedShield: { name: "Animated Shield", rarity: "very rare", attune: true, fx: { ac: 2 }, needs: "noShield" },
      armorOfInvulnerability: { name: "Armor of Invulnerability", fam: "armor", rarity: "legendary", attune: true, fx: { resist: ["bludgeoning", "piercing", "slashing"] }, needs: "armor" },
      staffOfPower: { name: "Staff of Power", rarity: "very rare", attune: ["sorcerer", "warlock", "wizard"], fx: { spellAttack: 2, ac: 2, save: 2 } },
      robeOfTheArchmagi: { name: "Robe of the Archmagi", rarity: "legendary", attune: ["sorcerer", "warlock", "wizard"], fx: { focus: 2, robe: true }, needs: "unarmored" },
      // Charged items (2024 DMG): their spells and costs from the item text (data/items.json attachedSpells).
      staffOfPower: { name: "Staff of Power", rarity: "very rare", attune: ["sorcerer", "warlock", "wizard"], fx: { spellAttack: 2, ac: 2, save: 2, staff: { weapon: "quarterstaff", bonus: 2 } },
        note: "its Retributive Strike isn't counted",
        charges: { max: 20, regain: "2d8+4", spells: [{ id: "coneOfCold", cost: 5 }, { id: "fireball", cost: 5, level: 5 }, { id: "globeOfInvulnerability", cost: 6 }, { id: "holdMonster", cost: 5 }, { id: "levitate", cost: 2 },
          { id: "lightningBolt", cost: 5, level: 5 }, { id: "magicMissile", cost: 1 }, { id: "rayOfEnfeeblement", cost: 1 }, { id: "wallOfForce", cost: 5 }] } },
      staffOfTheMagi: { name: "Staff of the Magi", rarity: "legendary", attune: ["sorcerer", "warlock", "wizard"], fx: { spellAttack: 2, staff: { weapon: "quarterstaff", bonus: 2 } },
        note: "its Spell Absorption and Retributive Strike aren't counted",
        charges: { max: 50, regain: "4d6+2", spells: [{ id: "flamingSphere", cost: 2 }, { id: "invisibility", cost: 2 }, { id: "web", cost: 2 }, { id: "dispelMagic", cost: 3 }, { id: "iceStorm", cost: 4 }, { id: "wallOfFire", cost: 4 },
          { id: "telekinesis", cost: 5 }, { id: "conjureElemental", cost: 7 }, { id: "fireball", cost: 7, level: 7 }, { id: "lightningBolt", cost: 7, level: 7 }] } },
      staffOfFire: { name: "Staff of Fire", rarity: "very rare", attune: ["druid", "sorcerer", "warlock", "wizard"], fx: { resist: ["fire"] },
        charges: { max: 10, regain: "1d6+4", spells: [{ id: "burningHands", cost: 1 }, { id: "fireball", cost: 3 }, { id: "wallOfFire", cost: 4 }] } },
      staffOfFrost: { name: "Staff of Frost", rarity: "very rare", attune: ["druid", "sorcerer", "warlock", "wizard"], fx: { resist: ["cold"] },
        charges: { max: 10, regain: "1d6+4", spells: [{ id: "coneOfCold", cost: 5 }, { id: "fogCloud", cost: 1 }, { id: "iceStorm", cost: 4 }, { id: "wallOfIce", cost: 4 }] } },
      staffOfHealing: { name: "Staff of Healing", rarity: "rare", attune: ["bard", "cleric", "druid"], fx: {},
        charges: { max: 10, regain: "1d6+4", spells: [{ id: "cureWounds", cost: 1, upTo: 4 }, { id: "lesserRestoration", cost: 2 }, { id: "massCureWounds", cost: 5 }] } },
      staffOfTheWoodlands: { name: "Staff of the Woodlands", rarity: "rare", attune: ["druid"], fx: { spellAttack: 2, staff: { weapon: "quarterstaff", bonus: 2 } },
        charges: { max: 6, regain: "1d6", spells: [{ id: "barkskin", cost: 2 }, { id: "passWithoutTrace", cost: 2 }, { id: "wallOfThorns", cost: 6 }] } },
      wandOfFireballs: { name: "Wand of Fireballs", rarity: "rare", attune: "caster", fx: {}, charges: { max: 7, regain: "1d6+1", dc: 15, spells: [{ id: "fireball", cost: 1, upTo: 5 }] } },
      wandOfLightningBolts: { name: "Wand of Lightning Bolts", rarity: "rare", attune: "caster", fx: {}, charges: { max: 7, regain: "1d6+1", dc: 15, spells: [{ id: "lightningBolt", cost: 1, upTo: 5 }] } },
      wandOfMagicMissiles: { name: "Wand of Magic Missiles", rarity: "uncommon", fx: {}, charges: { max: 7, regain: "1d6+1", spells: [{ id: "magicMissile", cost: 1, upTo: 3 }] } },
      wandOfBinding: { name: "Wand of Binding", rarity: "rare", attune: true, fx: {}, charges: { max: 7, regain: "1d6+1", dc: 17, spells: [{ id: "holdMonster", cost: 5 }, { id: "holdPerson", cost: 2 }] } },
      wandOfWeb: { name: "Wand of Web", rarity: "uncommon", attune: "caster", fx: {}, charges: { max: 7, regain: "1d6+1", dc: 13, spells: [{ id: "web", cost: 1 }] } },
    }).map(([id, it]) => [id, Object.assign({ fam: id, src: "XDMG" }, it)])
  ));
  const CASTERS = ["bard", "cleric", "druid", "paladin", "ranger", "sorcerer", "warlock", "wizard", "artificer"];
  const attuneLimit = n => (n.artificer >= 18 ? 6 : n.artificer >= 14 ? 5 : n.artificer >= 10 ? 4 : 3);
  const rowOn = (r, L) => (r.from || 1) <= L && (!r.until || r.until >= L);
  // The catalogue rows that count at L: in each family the latest; then the attunement limit.
  function itemRowsAt(sheet, L, n) {
    const fam = {};
    (sheet.itemProgression || []).map((r, i) => [r, i]).filter(([r]) => ITEMS[r.item] && rowOn(r, L))
      .sort((a, b) => (a[0].from || 1) - (b[0].from || 1) || a[1] - b[1]).forEach(([r]) => { fam[ITEMS[r.item].fam] = r; });
    const rows = Object.values(fam), att = rows.filter(r => ITEMS[r.item].attune)
      .sort((a, b) => RARITY.indexOf(ITEMS[b.item].rarity) - RARITY.indexOf(ITEMS[a.item].rarity) || (b.from || 1) - (a.from || 1));
    const out = new Set(att.slice(attuneLimit(n)));
    return { rows: rows.filter(r => !out.has(r)), over: att.length - attuneLimit(n) };
  }
  // Whether an item works for this character at this level (class attunement and needs).
  function itemWorks(it, k) {
    const a = it.attune, s = k.sheet, w = k.w;
    if (Array.isArray(a) && !a.some(c => k.n[c] >= 1)) return false;
    if (a === "caster" && !CASTERS.some(c => k.n[c] >= 1) && !Object.keys(k.third || {}).length) return false;
    const need = it.needs;
    if (it.fam === "weapon" && (s.weapon || "unarmed") === "unarmed") return false;   // a magic weapon needs a weapon
    return !need || (need === "armor" ? k.armorType !== "none" : need === "shield" ? k.shield : need === "noShield" ? !k.shield
      : need === "unarmored" ? k.armorType === "none" && !k.shield : need === "bow" ? /bow$/i.test(w.name || "") && !/crossbow/i.test(w.name || "")
      : need === "dagger" || need === "quarterstaff" ? (s.weapon || "") === need : need === "melee" ? !k.ranged
      : need === "vorpal" ? ["glaive", "greatsword", "longsword", "scimitar"].includes(s.weapon || "") : true);
  }
  // Scores first (levelState reads them before the modifiers): tomes +2, then "at least" items.
  function itemScores(sheet, L, n, sc) {
    // A replicated Amulet of Health (Artificer 14, import C3): CON 19.
    if (n.artificer >= 14 && [].concat(sheet.replicate || []).includes("amuletOfHealth")) sc.con = Math.max(sc.con, 19);
    for (const r of itemRowsAt(sheet, L, n).rows) { const fx = ITEMS[r.item].fx; if (fx.tome) sc[fx.tome] += 2; }
    for (const r of itemRowsAt(sheet, L, n).rows) for (const [ab, v] of Object.entries(ITEMS[r.item].fx.set || {})) sc[ab] = Math.max(sc[ab], v);
  }
  function applyItems(k) {
    for (const r of itemRowsAt(k.sheet, k.L, k.n).rows) {
      const it = ITEMS[r.item], fx = it.fx;
      if (!itemWorks(it, k)) continue;
      const add = (key, v) => { if (v) k[key] = (k[key] || 0) + v; };
      add("extraWeaponBonus", fx.weapon); add("extraAc", fx.ac); add("extraSaveAll", fx.save); add("itemFocus", fx.focus); add("itemSpellAttack", fx.spellAttack); add("itemArchery", fx.archery);
      if (fx.weaponDice) k.itemDice = (k.itemDice || []).concat(fx.weaponDice);
      if (fx.slot) k.itemSlot = Math.max(k.itemSlot || 0, fx.slot);
      if (fx.pactSlot) k.itemPactSlot = (k.itemPactSlot || 0) + fx.pactSlot;
      if (fx.robe) k.robe = true;
      if (fx.resist) k.itemResist = (k.itemResist || []).concat(fx.resist);
      // A staff wielded as a Quarterstaff: its bonus instead of another magic weapon's when that's lower (one weapon in hand).
      if (fx.staff && (k.sheet.weapon || "") === fx.staff.weapon) k.staffBonus = Math.max(k.staffBonus || 0, fx.staff.bonus);
      if (it.charges) k.itemCharges = (k.itemCharges || []).concat({ id: r.item, key: `charges:${r.item}`, it });
    }
    if (k.staffBonus) k.extraWeaponBonus = Math.max(k.extraWeaponBonus || 0, k.staffBonus);
  }
  // A day's charges: the mean regained at dawn (dice + flat), at most max (Adam: about 13 for a Staff of Power).
  const diceMean = e => String(e).split("+").reduce((t, x) => t + (x.includes("d") ? (([n, d]) => (n || 1) * (d + 1) / 2)(x.split("d").map(Number)) : Number(x) || 0), 0);
  const dailyCharges = ch => Math.min(ch.max, Math.round(diceMean(ch.regain || ch.max)));

  // 2024 Warlock Pact Magic: [slots, slot level] by Warlock level (as plan/core.js).
  const PACT = [[0, 0], [1, 1], [2, 1], [2, 2], [2, 2], [2, 3], [2, 3], [2, 4], [2, 4], [2, 5], [2, 5],
    [3, 5], [3, 5], [3, 5], [3, 5], [3, 5], [3, 5], [4, 5], [4, 5], [4, 5], [4, 5]];
  // Highest ordinary slot by caster level on the multiclass (full) table.
  const FULL_MAX = [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 9, 9];
  const HALF_MAX = [0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5];

  const RAGES = [0, 2, 2, 3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 6, 6, 6, 6];
  const FAVORED = [0, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6];
  const BPS = ["bludgeoning", "piercing", "slashing"];

  // ---------- reading a sheet ----------
  const parseClass = v => { const [cls, sub] = String(v).split(":"); return { cls, sub: sub || null }; };
  function takenAt(sheet) {
    const out = [];
    for (const [k, v] of Object.entries(sheet.classes || {})) out[Number(k)] = parseClass(v);
    return out;
  }
  const maxLevelOf = sheet => Math.max(0, ...Object.keys(sheet.classes || {}).map(Number));
  function countsAt(taken, L) {
    const n = Object.fromEntries(CLASS_IDS.map(c => [c, 0]));
    for (let l = 1; l <= L; l++) if (taken[l] && n[taken[l].cls] !== undefined) n[taken[l].cls]++;
    return n;
  }
  // First character level at which the sheet has `lvl` levels in `cls` (99: never).
  function reach(sheet, cls, lvl) {
    const taken = takenAt(sheet);
    let n = 0;
    for (let l = 1; l < taken.length; l++) if (taken[l] && taken[l].cls === cls && ++n >= lvl) return l;
    return 99;
  }
  // The ASI entry at character level k as { abilities: { str: 2 }, feat }.
  function asiAt(sheet, k) {
    const a = (sheet.asi || {})[k];
    if (!a) return null;
    if (typeof a === "string") return { abilities: {}, feat: a };
    const abilities = {};
    for (const ab of ABILS) if (a[ab]) abilities[ab] = a[ab];
    return { abilities, feat: a.feat || null };
  }
  // The feats a sheet counts at level L, each once: [{ id, level }]. Only with useFeats: the example
  // sheets name boons at 19 that must not move their numbers (Adam, 30 Oct 2026).
  function featsAt(sheet, L) {
    if (!sheet.useFeats) return [];
    const out = [].concat(sheet.originFeat || []).map(id => ({ id, level: 1 }));
    for (let l = 1; l <= L; l++) {
      const a = asiAt(sheet, l);
      if (a && a.feat) out.push({ id: a.feat, level: l });
    }
    // Lessons of the First Ones (import package B1, B3/C4; Adam, 30 Nov 2026): sheet.invocationFeats ["tough"] or [{ id, level }], one Origin
    // feat per copy of the invocation, from the character level given (default: the level the Warlock reaches 2, its prerequisite).
    for (const x of [].concat(sheet.invocationFeats || [])) {
      const f = typeof x === "string" ? { id: x } : x, level = f.level || reach(sheet, "warlock", 2);
      if (level <= L) out.push({ id: f.id, level });
    }
    return out.filter((f, i) => out.findIndex(x => x.id === f.id) === i);
  }
  // Ability scores at level L: level 1 scores, GM grants, ASIs (cap 20; 30 for the Epic Boon at
  // class level 19), then the capstones (Barbarian 20: STR and CON +4, cap 25; Monk 20: DEX and WIS).
  function scoresAt(sheet, L) {
    const taken = takenAt(sheet);
    const sc = Object.assign({}, sheet.abilities);
    for (const ab of ABILS) sc[ab] = (sc[ab] || 10) + ((sheet.gmBonus || {})[ab] || 0);
    for (let k = 1; k <= L; k++) {
      const a = asiAt(sheet, k);
      if (!a) continue;
      const clsLvl = taken[k] ? countsAt(taken, k)[taken[k].cls] : 0;
      const cap = clsLvl === 19 ? 30 : 20;
      for (const [ab, v] of Object.entries(a.abilities)) sc[ab] = Math.min(cap, Math.max(sc[ab], sc[ab] + v));
    }
    const n = countsAt(taken, L);
    if (n.barbarian >= 20) for (const ab of ["str", "con"]) sc[ab] = Math.min(25, sc[ab] + 4);
    if (n.monk >= 20) for (const ab of ["dex", "wis"]) sc[ab] = Math.min(25, sc[ab] + 4);
    return sc;
  }

  const has = (list, x) => [].concat(list || []).includes(x);
  const styles = sheet => [].concat(sheet.fightingStyle || []);
  // A sheet's Fighting Styles count only from the level a class gives one (Fighter 1, Paladin 2, Ranger 2) or a subclass does.
  // A Fighting Style feat taken at an ASI (2024: it needs the Fighting Style feature) also names its style in fightingStyle; the style
  // is on only from that level (Adam, 29 Nov 2026: "Make sure that fighting style feats are only available when appropriate").
  const styleFeatLevel = (sheet, st) => { const l = Object.keys(sheet.asi || {}).find(x => { const a = sheet.asi[x]; return a && typeof a === "object" && a.feat === st; }); return l ? Number(l) : 0; };
  const stylesOn = k => (k.n.fighter >= 1 || k.n.paladin >= 2 || k.n.ranger >= 2 || (k.extraStyle || []).length ? styles(k.sheet).filter(st => styleFeatLevel(k.sheet, st) <= k.L) : []);
  const invoc = (sheet, id) => has(sheet.invocations, id);
  const MA_DIE = m => (m >= 17 ? "1d12" : m >= 11 ? "1d10" : m >= 5 ? "1d8" : "1d6");

  // Everything a level's turns need: class levels, scores, modifiers, the weapon and how it's used.
  // sheet.gear [{ from, weapon?, offhand?, shield?, armor?, armorBest?, weaponBonus?, thrown? }] (Adam, 30 Nov 2026: "let characters have
  // multiple weapons"): from that character level on, those fields replace the sheet's own (offhand: null drops the off-hand weapon).
  // Rows count in order of from; the sheet's own fields are its gear before the first row.
  const GEAR_FIELDS = ["weapon", "offhand", "shield", "armor", "armorBest", "weaponBonus", "thrown"];
  function gearAt(sheet, L) {
    const rows = (sheet.gear || []).filter(r => (r.from || 1) <= L).sort((x, y) => (x.from || 1) - (y.from || 1));
    if (!rows.length) return sheet;
    const out = Object.assign({}, sheet);
    for (const r of rows) for (const f of GEAR_FIELDS) if (f in r) out[f] = r[f];
    return out;
  }
  // The levels where a sheet's gear changes (its first level, then each row's from), up to top.
  const gearStarts = (sheet, top) => [...new Set([1].concat((sheet.gear || []).map(r => r.from || 1)).filter(l => l <= top))].sort((x, y) => x - y);
  function levelState(sheet, L) {
    sheet = gearAt(sheet, L);
    const taken = takenAt(sheet), n = countsAt(taken, L), pb = pbOf(L);
    const sc = scoresAt(sheet, L);
    itemScores(sheet, L, n, sc);   // the item table's Belts, Amulets, Manuals (point 7)
    const m = Object.fromEntries(ABILS.map(a => [a, abMod(sc[a])]));
    const first = (taken[1] || {}).cls;
    const w = WEAPONS[sheet.weapon || "unarmed"] || WEAPONS.unarmed;
    const off = sheet.offhand ? WEAPONS[sheet.offhand] : null;
    const ranged = w.props.includes("ranged");
    const blade = n.warlock >= 1 && invoc(sheet, "pactOfTheBlade") && w.cat !== "unarmed" && !ranged;
    // Monk weapons (2024): Simple Melee weapons and Martial Melee weapons with the Light property.
    const monkWeapon = n.monk >= 1 && !ranged && (w.cat === "unarmed" || w.cat === "simple" || (w.cat === "martial" && w.props.includes("light")));
    // Revenant Blade (Import P 3c): the double-bladed scimitar has finesse for it.
    const revenant = (sheet.weapon === "doubleBladedScimitar") && [].concat(sheet.originFeat || []).concat(Object.entries(sheet.asi || {}).filter(([l]) => Number(l) <= L).map(([, a]) => (typeof a === "string" ? a : a && a.feat))).includes("revenantBlade");
    const allowed = ranged ? ["dex"] : (w.props.includes("finesse") || monkWeapon || revenant) ? ["str", "dex"] : ["str"];
    if (blade) allowed.push("cha");
    const ability = allowed.reduce((a, b) => (m[b] > m[a] ? b : a));
    const shield = !!sheet.shield;
    const twoHanded = w.props.includes("twoHanded") || (!!w.versatile && !shield && !off);
    let dice = twoHanded && w.versatile ? w.versatile : w.dice;
    if (monkWeapon && dieMean(MA_DIE(n.monk)) > dieMean(dice)) dice = MA_DIE(n.monk);
    // Unarmed Fighting: 1d6, or 1d8 holding no weapons or shield.
    const unarmedStyle = w.cat === "unarmed" && styles(sheet).includes("unarmedFighting");
    if (unarmedStyle && dieMean(!off && !shield ? "1d8" : "1d6") > dieMean(dice)) dice = !off && !shield ? "1d8" : "1d6";
    // Weapon Mastery (package R, Adam 7 Dec 2026): the kinds it has mastered: the sheet's picks (weaponMasteries), else its main and off-hand
    // weapons (so a sheet without picks plays as before). A weapon not among them has no mastery.
    const mastered = sheet.weaponMasteries || [sheet.weapon || "unarmed", sheet.offhand].filter(Boolean);
    const mastery = CLASS_IDS.some(c => n[c] >= 1 && CLASSES[c].mastery) && w.mastery && mastered.includes(sheet.weapon || "unarmed") ? w.mastery : null;
    const reckless = n.barbarian >= 2 && ability === "str" && !ranged;
    // Extra Attack doesn't stack; Thirsting Blade (Warlock 5) and Devouring Blade (12) count as it.
    const attacks = Math.max(1,
      n.fighter >= 20 ? 4 : n.fighter >= 11 ? 3 : n.fighter >= 5 ? 2 : 1,
      ["barbarian", "paladin", "ranger", "monk"].some(c => n[c] >= 5) ? 2 : 1,
      blade && invoc(sheet, "thirstingBlade") && n.warlock >= 5 ? (invoc(sheet, "devouringBlade") && n.warlock >= 12 ? 3 : 2) : 1);
    // Subclasses chosen (any level's "class:subclass"), by class.
    const sub = {};
    for (let l = 1; l < taken.length; l++) if (taken[l] && taken[l].sub) sub[taken[l].cls] = taken[l].sub;
    // Armour by wealth (Adam, 27 Nov 2026, after the DMG / PHB "Starting Equipment at Higher Levels"): the class templates (tpl-
    // sheets, or wealthByLevel: true; wealthByLevel: false opts out) wear their class's 2024 starting armour at levels 1 to 4 (none if
    // the kit has none), at 5 to 10 what about 637 gp buys (500 gp plus 1d10 x 25: the template's armour if it costs that or less,
    // else the best of its type that does: Splint, Breastplate), and their own armour from 11 (5,000 gp plus). A shield is kept.
    const wealthy = sheet.wealthByLevel === true || (sheet.wealthByLevel !== false && /^tpl-/.test(sheet.id || ""));
    if (wealthy && first) {
      const kit = KIT_ARMOR[first] || "none", budgetGp = L <= 4 ? null : L <= 10 ? 637 : Infinity;
      const afford = id => {
        const a = ARMOR[id] || ARMOR.none;
        if (a.type === "none") return id;
        if (budgetGp === null) return kit;
        if (a.gp <= budgetGp) return id;
        return Object.keys(ARMOR).filter(x => ARMOR[x].type === a.type && ARMOR[x].gp <= budgetGp).sort((x, y) => ARMOR[y].ac - ARMOR[x].ac)[0] || kit;
      };
      if (Array.isArray(sheet.armorBest) && sheet.armorBest.length) sheet = Object.assign({}, sheet, { armorBest: [...new Set(sheet.armorBest.map(afford))] });
      else if (sheet.armor) sheet = Object.assign({}, sheet, { armor: afford(sheet.armor) });
    }
    // armorBest [armour ids] (Adam, 26 Nov 2026: the Barbarian "should take whatever is best"): the one that gives the highest AC at
    // this level, before shields and bonuses; "none" is Unarmored Defense where the class has it. It's worn as sheet.armor.
    if (Array.isArray(sheet.armorBest) && sheet.armorBest.length) {
      const raw = id => { const a = ARMOR[id] || ARMOR.none;
        return a.type === "light" ? a.ac + m.dex : a.type === "medium" ? a.ac + Math.min(2, m.dex) : a.type === "heavy" ? a.ac
          : Math.max(10 + m.dex, n.barbarian >= 1 ? 10 + m.dex + m.con : 0, n.monk >= 1 && !sheet.shield ? 10 + m.dex + m.wis : 0); };
      sheet = Object.assign({}, sheet, { armor: sheet.armorBest.reduce((x, y) => (raw(y) > raw(x) ? y : x)) });
    }
    const armorType = (ARMOR[sheet.armor || "none"] || ARMOR.none).type;
    const k = { sheet, L, n, pb, sc, m, first, w, off, ranged, blade, monkWeapon, ability, mod: m[ability], shield, twoHanded, dice, mastery, reckless, attacks, sub, armorType, feats: featsAt(sheet, L), species: sheet.species || null };
    if (unarmedStyle) k.unarmedDice = true;
    // 2024 Divine Order (Cleric 1) and Primal Order (Druid 1): Protector and Warden give martial weapons and heavy or
    // medium armour (sheet.divineOrder, sheet.primalOrder). Thaumaturge's and Magician's extra cantrip has no number here.
    const order = (t, armor) => { const x = k.extraTraining || {}; k.extraTraining = { weapons: "martial", armor: (x.armor || []).concat(armor), shield: x.shield }; };
    if (n.cleric >= 1 && sheet.divineOrder === "protector") order(k, ["heavy"]);
    if (n.druid >= 1 && sheet.primalOrder === "warden") order(k, ["medium"]);
    replicateItems(k);   // Artificer 2 (before the subclass: Battle Ready reads the magic weapon)
    applyItems(k);   // the item table (point 7)
    k.mastered = mastered;
    for (const h of hooks(k)) if (h.state) h.state(k);
    // Blessed Warrior, Druidic Warrior: two cantrips from the other list.
    if (styles(sheet).includes("blessedWarrior")) k.extraCantrips = (k.extraCantrips || []).concat("cleric");
    if (styles(sheet).includes("druidicWarrior")) k.extraCantrips = (k.extraCantrips || []).concat("druid");
    if (styles(sheet).includes("arcaneWarrior")) k.extraCantrips = (k.extraCantrips || []).concat("wizard");   // Arcana Unleashed (package Q-3, E1)
    // Void Warrior (World of Warcraft, a Ranger's Fighting Style; 3f B8): two Warlock cantrips, WIS (the Ranger's ability).
    if (styles(sheet).includes("voidWarrior")) k.extraCantrips = (k.extraCantrips || []).concat("warlock");
    // The hero classes (3f A2): a Death Knight's Paladin levels, a Demon Hunter's Ranger levels.
    k.dk = k.n.paladin >= 1 && variantOf(sheet, "paladin") === "deathKnight";
    k.dh = k.n.ranger >= 1 && variantOf(sheet, "ranger") === "demonHunter";
    // Pet Specialization (a WoW Hunter's Beast Master 6, in place of Roving; 3f B10): Tenacity + 6 HP, + 1 a Ranger level after.
    if (k.n.ranger >= 6 && k.sub.ranger === "beastMaster" && sheet.petSpec === "tenacity") k.extraHp = (k.extraHp || 0) + k.n.ranger;
    // Spellcasting: the ability of the caster class with the most levels (or the sheet's choice);
    // a third caster (Eldritch Knight, Arcane Trickster) counts with its subclass's ability.
    const casters = CLASS_IDS.filter(c => (CLASSES[c].caster || (k.third || {})[c]) && n[c] >= 1).sort((a, b) => n[b] - n[a]);
    k.casters = casters;
    k.spellAb = sheet.castingAbility || (casters.length ? CLASSES[casters[0]].spell || k.third[casters[0]] : ability);
    return k;
  }

  // Slots: ordinary (multiclass table: full levels + half of Paladin and Ranger rounded up; a lone
  // half caster on its own table) and Warlock pact slots apart.
  // A subclass's always-prepared spells: the sheet's pick among named lists (data spellsBy, sheet field choiceField: the Vestige
  // Patron's domain; Import P 3a, 6 Dec 2026), else its one list. The pick's default is the subclass hook's choiceDefault.
  function subSpells(d, sheet) {
    if (!d) return {};
    // A WoW Evoker's Draconic Sorcery (3f B11): the Evoker Spells in place of the Draconic Spells.
    if (sheet && sheet.evokerSpells && EVOKER_SPELLS[sheet.evokerSpells] && d.name === "Draconic Sorcery") {
      const out = {};
      for (const col of ["all", sheet.evokerSpells]) for (const [l, ids] of Object.entries(EVOKER_SPELLS[col])) out[l] = (out[l] || []).concat(ids);
      return out;
    }
    if (d.spellsBy && d.choiceField) {
      const hook = (typeof window !== "undefined" && window.DPR_SUBCLASS_FEATURES || {})[Object.keys((typeof window !== "undefined" && window.DPR_SUBCLASSES) || {}).find(k => window.DPR_SUBCLASSES[k] === d)] || {};
      const pick = (sheet || {})[d.choiceField] || hook.choiceDefault;
      if (pick && d.spellsBy[pick]) return d.spellsBy[pick];
    }
    return d.spells || {};
  }
  function casterOf(k) {
    const full = ["bard", "cleric", "druid", "sorcerer", "wizard"].reduce((s, c) => s + k.n[c], 0);
    const half = k.n.paladin + k.n.ranger + k.n.artificer;
    const halfClasses = ["paladin", "ranger", "artificer"].filter(c => k.n[c] > 0).length;
    // Third casters (Eldritch Knight, Arcane Trickster): a third of their levels, rounded down on the
    // multiclass table; alone, their own table (the full table at a third, rounded up).
    const third = Object.keys(k.third || {}).reduce((s, c) => s + k.n[c], 0);
    const out = [];
    if (full === 0 && half > 0 && third === 0 && halfClasses === 1) out.push({ type: "half", level: half });
    else if (full === 0 && half === 0 && third >= 3) out.push({ type: "full", level: Math.ceil(third / 3) });
    else if (full + half + third > 0) out.push({ type: "full", level: full + Math.ceil(half / 2) + Math.floor(third / 3) });
    if (k.n.warlock > 0) out.push({ type: "pact", level: k.n.warlock });
    return out;
  }
  function maxSlotOf(k) {
    let best = 0;
    for (const c of casterOf(k)) best = Math.max(best, c.type === "pact" ? PACT[c.level][1] : c.type === "half" ? HALF_MAX[c.level] : FULL_MAX[c.level]);
    return best;
  }

  // Weapon Mastery's count at level L (package R, Adam 7 Dec 2026: "We shall stack them"): each class's feature adds its own (Fighter 3/4/5/6 at
  // 1/4/10/16, Barbarian 2/3/4 at 1/4/10, melee only, Paladin, Ranger, Rogue 2), + 1 for Weapon Master. { total, meleeOnly, why }.
  function masteryCount(sheet, L) {
    const n = countsAt(takenAt(sheet), L), parts = [];
    const f = n.fighter >= 1 ? (n.fighter >= 16 ? 6 : n.fighter >= 10 ? 5 : n.fighter >= 4 ? 4 : 3) : 0, b = n.barbarian >= 1 ? (n.barbarian >= 10 ? 4 : n.barbarian >= 4 ? 3 : 2) : 0;
    const two = ["paladin", "ranger", "rogue"].filter(c => n[c] >= 1).length * 2, feat = featsAt(sheet, L).some(x => (x.id || x) === "weaponMaster") ? 1 : 0;
    if (f) parts.push(`Fighter ${f}`); if (b) parts.push(`Barbarian ${b}`); for (const c of ["paladin", "ranger", "rogue"]) if (n[c] >= 1) parts.push(`${CLASSES[c].name} 2`); if (feat) parts.push("Weapon Master 1");
    return { total: f + b + two + feat, meleeOnly: b, why: parts.join(" + ") || "no Weapon Mastery" };
  }
  // AC: armour (light + DEX, medium + DEX up to 2, heavy flat) or Unarmored Defense (Barbarian:
  // 10 + DEX + CON, shield allowed; Monk: 10 + DEX + WIS, no shield), shield +2, Defense +1 in armour.
  function acOf(k) {
    const s = k.sheet, a = ARMOR[s.armor || "none"] || ARMOR.none, m = k.m;
    let base = a.type === "light" ? a.ac + m.dex : a.type === "medium" ? a.ac + Math.min(2, m.dex) : a.type === "heavy" ? a.ac : 10 + m.dex;
    if (a.type === "none") {
      if (k.n.barbarian >= 1) base = Math.max(base, 10 + m.dex + m.con);
      if (k.n.monk >= 1 && !k.shield) base = Math.max(base, 10 + m.dex + m.wis);
      if (k.robe) base = Math.max(base, 15 + m.dex);   // Robe of the Archmagi
    }
    // Natural armour (package Q, 7 Dec 2026): k.naturalAc { base, mod, how }: "unarmored" only without armour (Autognome, Thri-kreen),
    // "better" its formula or the armour's, whichever is higher (Loxodon, Locathah, Lizardfolk), "only" its flat AC whatever the sheet
    // wears (a Tortle can't wear armour). A shield adds as normal.
    if (k.naturalAc) {
      const nat = k.naturalAc.base + (k.naturalAc.mod ? m[k.naturalAc.mod] : 0);
      if (k.naturalAc.how === "only") base = nat;
      else if (k.naturalAc.how === "better" || a.type === "none") base = Math.max(base, nat);
    }
    return base + (k.shield ? 2 : 0) + (a.type !== "none" && stylesOn(k).includes("defense") ? 1 : 0) + (s.acBonus || 0) + (k.extraAc || 0) + (k.unarmoredAc || 0);   // unarmoredAc: an unarmoured AC formula (Draconic Resilience), not with Mage Armor
  }
  // HP: the first class's die in full at level 1, then each class's average (half the die + 1), plus
  // CON at every level (later CON increases count back to level 1).
  function hpOf(k) {
    const taken = takenAt(k.sheet);
    let hp = 0;
    for (let l = 1; l <= k.L; l++) {
      const hd = CLASSES[taken[l].cls].hd;
      hp += Math.max(1, (l === 1 ? hd : hd / 2 + 1) + k.m.con);
    }
    return hp + (k.extraHp || 0);   // k.extraHp: a subclass's HP (Draconic Resilience)
  }
  // Saves: the first class's proficiencies (multiclassing adds none); Rogue 15 Slippery Mind adds
  // WIS and CHA; Monk 14 Disciplined Survivor all of them; Aura of Protection on the Paladin's own.
  function saveOf(k, ab) {
    const prof = CLASSES[k.first].saves.includes(ab) || (k.n.rogue >= 15 && (ab === "wis" || ab === "cha")) || k.n.monk >= 14 || (k.extraSaves || []).includes(ab);
    return k.m[ab] + (prof ? k.pb : 0) + auraOf(k) + (k.extraSaveAll || 0);   // extraSaveAll: a Ring of Protection (Replicate Magic Item)
  }
  const auraOf = k => (k.n.paladin >= 6 ? Math.max(1, k.m.cha) : 0);

  // ---------- the weapon attack and what rides on it ----------
  function weaponParts(k, opts = {}) {
    const s = k.sheet, w = k.w, st = stylesOn(k);
    const melee = !k.ranged;
    const archery = k.ranged && st.includes("archery") ? 2 : 0, bracers = k.itemArchery || 0;   // bracers: Bracers of Archery (only works with a bow: itemWorks)
    const dueling = melee && st.includes("dueling") && !k.twoHanded && !k.off ? 2 : 0;
    const magic = (s.weaponBonus || 0) + (k.extraWeaponBonus || 0);
    const toHit = `{pb + mod${archery + magic + (s.weaponToHit || 0) ? ` + ${archery + magic + (s.weaponToHit || 0)}` : ""}}`;
    // Thrown Weapon Fighting: + 2 when the sheet's weapon is thrown as its attack (sheet.thrown).
    const flat = dueling + magic + bracers + (s.thrown && st.includes("thrownWeaponFighting") && w.props.includes("thrown") ? 2 : 0);
    // k.unarmedDice (a subclass: College of Dance's Bardic Damage): Unarmed Strikes roll k.dice.
    const dmg = w.cat === "unarmed" && !k.monkWeapon && !k.unarmedDice ? `1+{mod}` : `${k.dice}+{mod}${flat ? `+${flat}` : ""}`;
    // Monk 6 Empowered Strikes: Unarmed Strikes may deal Force damage (the better one against each target).
    const dmgType = w.cat === "unarmed" && k.n.monk >= 6 ? [w.type, "force"] : w.type;
    const atk = { type: "attack", count: opts.count || "{attacks}", toHit, dmg, tag: "weapon", dmgType };
    // Studied Attacks (Fighter 13; import package B2): Advantage on the attack after a miss (plan/turn.js).
    if (k.n.fighter >= 13) atk.studied = true;
    // A weapon that fires Ammunition (a ranged weapon that isn't thrown): what Swift Quiver needs (19 Nov 2026).
    if (k.ranged && !w.props.includes("thrown")) atk.ammunition = true;
    if (k.ranged) atk.ranged = true;   // a meleeOnly rider (Fount of Moonlight) skips it
    if (k.ranged && /crossbow/i.test(w.name || "")) atk.crossbow = true;   // Crossbow Expert's Firing in Melee (package AD)
    if (melee && k.twoHanded && st.includes("greatWeaponFighting")) atk.gwf = "2024";
    // Reckless Attack: Advantage, marked so the party simulator can price the turn without it.
    // opts.noMastery (Tactical Master, package R): this attack's own mastery is swapped for Sap (Vex, Graze, Topple off on it).
    const ms = opts.noMastery ? null : k.mastery;
    if (opts.roll) atk.roll = opts.roll;
    else if (k.reckless) Object.assign(atk, { roll: "adv", reckless: true }, ms === "vex" ? { rollWithout: "vex" } : {});
    else if (ms === "vex") atk.roll = "vex";
    if (ms === "graze") atk.onMiss = "{mod}";
    if (ms === "topple") atk.topple = { dc: "{8 + pb + mod}" };
    const comps = [atk];
    // Cleave (2024): once a turn, a hit lets you attack a second creature next to it; no modifier to its damage.
    if (k.mastery === "cleave" && melee) comps.push({ type: "attack", count: 1, others: 1, othersOnly: true, toHit, dmg: `${k.dice}${flat ? `+${flat}` : ""}${k.mod < 0 ? "+{mod}" : ""}`, tag: "weapon", dmgType });
    // Two-weapon fighting: the off-hand Light weapon's attack. Nick puts it in the Attack action.
    if (k.off && nickOn(k)) comps.push(offhandAttack(k));
    // Sneak Attack (finesse or ranged weapon): Advantage, or an ally next to the target (sneak: true).
    const sa = Math.ceil(k.n.rogue / 2) - (opts.cunning ? opts.cunning.cost || 1 : 0);
    if (k.n.rogue >= 1 && (w.props.includes("finesse") || k.ranged)) {
      const r = { type: "rider", on: "firstHit", dmg: `${Math.max(0, sa)}d6`, sneak: true };
      if (opts.cunning && opts.cunning.effect) r.onHit = opts.cunning;
      comps.push(r);
    }
    // Paladin 11 Radiant Strikes: +1d8 radiant on every melee weapon hit (a Death Knight's Runic Strikes: necrotic, 3f B4).
    if (k.n.paladin >= 11 && melee) comps.push({ type: "rider", on: "everyHit", dmg: "1d8", dmgType: k.dk ? "necrotic" : "radiant", tag: "weapon" });
    // Cleric 7 Blessed Strikes (Divine Strike): once on each turn, 1d8 (2d8 at 14).
    if (k.n.cleric >= 7 && (s.blessedStrikes || "divineStrike") === "divineStrike")
      comps.push({ type: "rider", on: "firstHit", dmg: k.n.cleric >= 14 ? "2d8" : "1d8", dmgType: ["necrotic", "radiant"] });
    // Druid 7 Elemental Fury (Primal Strike): once on each turn, 1d8 (2d8 at 15).
    if (k.n.druid >= 7 && s.elementalFury === "primalStrike")
      comps.push({ type: "rider", on: "firstHit", dmg: k.n.druid >= 15 ? "2d8" : "1d8", dmgType: ["cold", "fire", "lightning", "thunder"] });
    // Warlock 9 Lifedrinker (Pact of the Blade): once a turn, +1d6 necrotic, psychic or radiant.
    if (k.blade && k.n.warlock >= 9 && invoc(s, "lifedrinker")) comps.push({ type: "rider", on: "firstHit", dmg: "1d6", dmgType: ["necrotic", "psychic", "radiant"] });
    for (const h of hooks(k)) if (h.weapon) h.weapon(k, comps, opts);
    for (const it of itemsOf(s, k.L)) if (it.weapon) it.weapon(k, comps, opts);
    // The item table's weapon dice (Flame Tongue, lit before the fight): on every hit with the weapon.
    for (const d of k.itemDice || []) comps.push({ type: "rider", on: "everyHit", dmg: d.dmg, dmgType: d.dmgType, tag: "weapon" });
    return comps;
  }
  // k.masteryFeat: Weapon Master gives the mastery without a Weapon Mastery class.
  // Nick: the main or off-hand weapon's, when that weapon is mastered (package R).
  const nickOn = k => k.off && (k.masteryFeat || CLASS_IDS.some(c => k.n[c] >= 1 && CLASSES[c].mastery))
    && ((k.w.mastery === "nick" && (k.mastered || []).includes(k.sheet.weapon)) || (k.off.mastery === "nick" && (k.mastered || []).includes(k.sheet.offhand)));
  function offhandAttack(k, count = 1) {
    // k.offMod: Crossbow Expert adds the modifier as Two-Weapon Fighting does.
    const o = k.off, twf = (styles(k.sheet).includes("twoWeaponFighting") && o.props.includes("light")) || k.offMod;
    return { type: "attack", count, toHit: "{pb + mod}", dmg: `${o.dice}${twf ? "+{mod}" : k.mod < 0 ? "+{mod}" : ""}`, tag: "weapon", dmgType: o.type };
  }

  // ---------- one level's step ----------
  function stepAt(sheet, L) {
    const k = levelState(sheet, L), n = k.n, m = k.m, s = sheet;
    // focus: the item table's spellcasting focus (+ spell attacks and DC); the engine's smod leaves it out.
    const vars = Object.assign({ mod: k.mod, attacks: k.attacks, dc: 8 + k.pb + m[k.spellAb] + (k.itemFocus || 0), focus: k.itemFocus || 0 }, m, n, {
      ac: acOf(k), hp: hpOf(k), aura: auraOf(k),
      // mageAc (Mage Armor, package 8): the AC with Mage Armor when it wears no armour (13 + DEX, shield and bonuses), else 0.
      mageAc: (ARMOR[s.armor || "none"] || ARMOR.none).type === "none" ? 13 + m.dex + (k.shield ? 2 : 0) + (s.acBonus || 0) + (k.extraAc || 0) : 0,
      rageDmg: n.barbarian >= 16 ? 4 : n.barbarian >= 9 ? 3 : 2,
      sa: Math.ceil(n.rogue / 2),
      // Wild Shape: CR limit (1/4 at Druid 2, 1/2 at 4, 1 at 8) and uses a day (2, 3 at 6, 4 at 17;
      // one back on each of the day's two short rests).
      wsCr: n.druid >= 8 ? 1 : n.druid >= 4 ? 0.5 : 0.25, wsDay: n.druid >= 2 ? (n.druid >= 17 ? 4 : n.druid >= 6 ? 3 : 2) : 0,   // the table's uses; one more each short rest (the spell ref's shortRest, package V, D3)
      bardDie: n.bard >= 15 ? 12 : n.bard >= 10 ? 10 : n.bard >= 5 ? 8 : 6,
      // Primal Strike's d8s on a Wild Shape form's hit, once a turn (the weapon's are its rider below).
      formStrikeD8: n.druid >= 7 && s.elementalFury === "primalStrike" ? (n.druid >= 15 ? 2 : 1) : 0,
      rages: RAGES[n.barbarian] || 0,
    });
    for (const ab of ABILS) vars[`sv_${ab}`] = saveOf(k, ab);
    for (const d of [6, 8, 10, 12]) vars[`hd${d}`] = CLASS_IDS.filter(c => CLASSES[c].hd === d).reduce((t, c) => t + n[c], 0);

    const resources = {
      rage: { name: "Rage", max: (RAGES[n.barbarian] || 0) * (n.barbarian >= 15 ? 2 : 1), refresh: 1 },
      actionSurge: { name: "Action Surge", max: n.fighter >= 17 ? 2 : n.fighter >= 2 ? 1 : 0, refresh: "short" },
      focus: { name: "Focus Points", max: n.monk >= 2 ? n.monk : 0, refresh: "short" },
      // k.metaFeat: Metamagic Adept's 2 points, which come back on a long rest.
      sp: { name: "Sorcery Points", max: (n.sorcerer >= 2 ? n.sorcerer : 0) + (k.metaFeat ? 2 : 0), refresh: n.sorcerer >= 5 ? { short: Math.floor(n.sorcerer / 2), times: 1 } : "long" },
      innate: { name: "Innate Sorcery", max: n.sorcerer >= 1 ? 2 : 0, refresh: "long" },
      cd: { name: "Channel Divinity", max: Math.max(n.cleric >= 18 ? 4 : n.cleric >= 6 ? 3 : n.cleric >= 2 ? 2 : 0, n.paladin >= 11 ? 3 : n.paladin >= 3 ? 2 : 0), refresh: 1 },
      favoredEnemy: { name: "Favored Enemy (free Hunter's Mark)", max: FAVORED[n.ranger] || 0, refresh: "long" },
      paladinsSmite: { name: k.dk ? "Runic Smite (free Rune Strike)" : "Paladin's Smite (free Divine Smite)", max: n.paladin >= 2 ? 1 : 0, refresh: "long" },
      // Death Coil (Death Knight 1, in place of Lay on Hands; 3f B1): a pool of 1 + CHA d8s (at least one).
      deathCoil: { name: "Death Coil (d8s)", max: k.dk ? Math.max(1, 1 + m.cha) : 0, refresh: "long" },
      // Pet Specialization (3f B10): Ferocity's Haste or Tenacity's Stoneskin, cast by the beast once a day.
      petSpec: { name: "Pet Specialization", max: n.ranger >= 6 && k.sub.ranger === "beastMaster" && ["cunning", "ferocity", "tenacity"].includes(s.petSpec) ? 1 : 0, refresh: "long" },
    };

    const options = [], buffs = [], addons = [];
    // Death Coil (3f B1, B5): a bonus action, up to CHA dice from the pool, CON save, necrotic, half on a save; Improved Death Coil (14)
    // + CHA whether it saves or not. The full handful, or one die (the pool's last).
    if (k.dk) for (const x of [...new Set([Math.max(1, m.cha), 1])]) addons.push({ name: `Death Coil (${x}d8)`, bonusAction: true, cost: { deathCoil: x },
      components: [{ type: "save", ability: "con", dc: "{dc}", dmg: `${x}d8`, dmgType: "necrotic", onSave: "half" }].concat(n.paladin >= 14 ? [{ type: "auto", dmg: `${Math.max(1, m.cha)}`, dmgType: "necrotic" }] : []) });
    // Pact of the Legion (World of Warcraft, Import P 3f-3, E6-E9): the Fel Imp (AC 13, 21 HP, Fel Firebolt + 4, 2d6 fire; a Fiend).
    // In place of one of its Attack action's attacks, the imp attacks with its reaction; Call of the Void (5): its bonus action, the imp's
    // two Firebolts with its spell attack; Master Demonologist (5): + Hex's 1d6 on the imp's hits.
    if (n.warlock >= 1 && invoc(s, "pactOfTheLegion")) {
      const hexD = n.warlock >= 5 && invoc(s, "masterDemonologist") ? [{ type: "rider", on: "everyHit", dmg: "1d6", dmgType: "necrotic", needsBuff: "gen:hex", tag: "felImp" }] : [];
      const imp = (count, toHit) => [{ type: "attack", count, toHit, dmg: "2d6", dmgType: "fire", tag: "felImp", companion: true }].concat(hexD);
      // Call of the Void (5): the Voidwalker in its place (sheet legionFamiliar "voidwalker"): AC 16, 38 HP, Consuming Shadows + 6, 1d4 + 4
      // necrotic (it regains 3), on the front line; one attack where the imp has two.
      const vw = n.warlock >= 5 && invoc(s, "callOfTheVoid") && s.legionFamiliar === "voidwalker";
      const pet = vw ? (count, toHit) => [{ type: "attack", count: 1, toHit, dmg: "1d4+4", dmgType: "necrotic", tag: "voidwalker", companion: true }].concat(hexD.map(c => Object.assign({}, c, { tag: "voidwalker" }))) : imp;
      const petName = vw ? "Voidwalker" : "Fel Imp";
      if (k.blade) { const wp = weaponParts(k); options.push({ name: `${k.w.name} + ${petName} (Pact of the Legion)`, components: [Object.assign({}, wp[0], { count: "{attacks - 1}" })].concat(wp.slice(1), pet(1, vw ? "6" : "4")) }); }
      if (n.warlock >= 5 && invoc(s, "callOfTheVoid")) addons.push({ name: `Call of the Void (the ${petName} attacks)`, bonusAction: true, components: pet(2, "{dc - 8}") });
    }
    // Tremor Totem (a Shaman's Totems, Barbarian 3; 3f B9): planted for the fight (the party's immunity is defence.auraImmune).
    if (n.barbarian >= 3 && s.totems) buffs.push({ id: "tremorTotem", name: "Tremor Totem" });
    // Weapon turns: the Attack action, with Action Surge (Fighter 2), Brutal Strike (Barbarian 9,
    // with Reckless Attack), Steady Aim (Rogue 3, bonus action, when it doesn't already have
    // Advantage) and Cunning Strike (Rogue 5: one Sneak Attack die for Trip or Poison).
    const surge = [false].concat(n.fighter >= 2 ? [true] : []);
    // Package AP23 (Q11, 20 Dec 2026): Improved Brutal Strike (Barbarian 13) adds Staggering Blow and Sundering Blow; at 17 two effects (both).
    // Forceful Blow and Hamstring Blow (9) only move it or slow it: no positions here, so the plain +1d10 stands for them.
    const brutal = [false].concat(n.barbarian >= 9 && k.reckless ? [true] : [], !k.reckless ? [] : n.barbarian >= 17 ? ["both"] : n.barbarian >= 13 ? ["stagger", "sunder"] : []);
    const BRUTAL_FX = {
      // Staggering Blow: Disadvantage on its next saving throw, no Opportunity Attacks (not modelled: no positions), to the start of the Barbarian's next turn.
      stagger: { id: "brutalStagger", name: "Brutal Strike: Staggering Blow", untilCasterTurn: true, effect: { saveDis: true } },
      // Sundering Blow: + 5 on the next attack roll another creature makes against it, to the start of the Barbarian's next turn.
      sunder: { id: "brutalSunder", name: "Brutal Strike: Sundering Blow", untilCasterTurn: true, effect: { nextAtk: 5 } },
    };
    const steady = [false].concat(n.rogue >= 3 && !k.reckless ? [true] : []);
    const dcDex = "{8 + pb + dex}";
    const cunning = [null].concat(n.rogue >= 5 ? [
      { label: "Trip", spec: { id: "cunningTrip", name: "Cunning Strike: Trip", save: "dex", dc: dcDex, maxSize: 3, effect: { prone: true } } },
      // Assassin 13 Envenom Weapons: the Poison option also deals 2d6 poison (ignoring resistance) on a failed save.
      { label: "Poison", spec: { id: "cunningPoison", name: "Cunning Strike: Poison", save: "con", dc: dcDex, repeatSave: true, effect: { poisoned: true } },
        extra: k.sub.rogue === "assassin" && n.rogue >= 13 ? [{ type: "rider", on: "firstHit", dmg: "2d6", dmgType: "poison", ignoreResist: true, save: { ability: "con", dc: dcDex } }] : [] },
    ] : []).concat(n.rogue >= 14 ? [
      // Package AP23 (Q10): Devious Strikes (Rogue 14). Daze (2 dice): CON save, its next turn only one of move, action or Bonus Action
      // (oneOf, as Abjure Foes). Knock Out (6): CON save, Unconscious for a minute or until it takes damage, a CON save at the end of each of
      // its turns. Obscure (3): DEX save, Blinded until the end of its next turn.
      { label: "Daze", spec: { id: "cunningDaze", name: "Cunning Strike: Daze", save: "con", dc: dcDex, turns: 1, cost: 2, effect: { oneOf: true, loseTurn: 0.012 } } },
      { label: "Knock Out", spec: { id: "cunningKnockOut", name: "Cunning Strike: Knock Out", save: "con", dc: dcDex, cost: 6, repeatSave: true, endsOnDamage: true, conditions: ["unconscious"], effect: { loseTurn: true, advAll: true, critMelee: true } } },
      { label: "Obscure", spec: { id: "cunningObscure", name: "Cunning Strike: Obscure", save: "dex", dc: dcDex, turns: 1, cost: 3, conditions: ["blinded"], effect: { advAll: true, attackDis: true } } },
    ] : []).concat(k.sub.rogue === "swashbucklerWoW" && n.rogue >= 9 ? [
      // WoW Swashbuckler 9 Panache: Goad (1 die), WIS save or Disadvantage on attacks against others until the end of its next turn;
      // 13 Parrying Stance (2 dice): + 1d6 AC (sim feature, onTurn). Awe (3 dice) only protects the Rogue: no effect here.
      { label: "Goad", spec: { id: "cunningGoad", name: "Cunning Strike: Goad", save: "wis", dc: dcDex, turns: 1, effect: { othersDis: true } } },
      // Awe (3 dice): creatures of its choice within 30 feet, WIS save or Charmed until the end of its next turn: they can't attack it
      // (ownerAc 20 while it holds; most of the creatures near it are in the 30 feet).
      { label: "Awe", spec: { id: "cunningAwe", name: "Cunning Strike: Awe", save: "wis", dc: dcDex, turns: 1, cost: 3, conditions: ["charmed"], effect: { charmer: true } } },   // package AP (AP25): the charmer rule (was +20 AC against the Rogue)
    ].concat(n.rogue >= 13 ? [{ label: "Parrying Stance", spec: { id: "cunningParry", name: "Cunning Strike: Parrying Stance", turns: 1, cost: 2, effect: { ownerAc: 3.5 } } }] : []) : []).concat(k.sub.rogue === "scionOfTheThree" && n.rogue >= 9 ? [
      // Scion of the Three 9 Strike Fear: Terrify, WIS save or Frightened (Disadvantage on its attacks), repeating.
      { label: "Terrify", spec: { id: "cunningTerrify", name: "Cunning Strike: Terrify", conditions: ["frightened"], save: "wis", dc: dcDex, repeatSave: true, effect: { attackDis: true } } },
    ] : []);
    const wname = k.w.name;
    // Tactical Master (Fighter 9; package R, Adam 7 Dec 2026: "T2 choosing each attack"): one attack's mastery swapped for Sap (Push and Slow have
    // no effect here), Disadvantage on the creature's next attack; the turn's other attacks keep the weapon's own. A simulator choice (an on-hit
    // effect weighed by the value slider, as Goad), on plain and Action Surge turns.
    const tactical = [false].concat(n.fighter >= 9 && k.mastery && k.mastery !== "sap" && k.mastery !== "nick" ? [true] : []);
    for (const su of surge) for (const br of brutal) for (const sa of steady) for (const cs of cunning) for (const tm of tactical) {
      if (cs && !(k.n.rogue >= 1 && (k.w.props.includes("finesse") || k.ranged))) continue;
      if (tm && (sa || br || cs)) continue;
      const count = su ? k.attacks * 2 : k.attacks;
      let comps;
      if (tm) {
        comps = weaponParts(k, { count: 1, noMastery: true });
        if (count > 1) comps.splice(1, 0, Object.assign({}, weaponParts(k, { count: count - 1 })[0]));
        comps.push({ type: "rider", on: "firstHit", dmg: "0", onHit: { id: "tacticalSap", name: "Tactical Master: Sap", turns: 1, effect: { sap: true } } });
      } else if (sa) {
        // Steady Aim: Advantage on the turn's next attack roll (the first).
        comps = weaponParts(k, { count: 1, roll: "adv", cunning: cs && cs.spec });
        if (count > 1) comps.splice(1, 0, Object.assign({}, weaponParts(k, { count: count - 1 })[0]));
      } else comps = weaponParts(k, { count, cunning: cs && cs.spec });
      if (cs && cs.extra) comps = comps.concat(cs.extra);
      if (br) {
        // Brutal Strike: one attack forgoes Advantage for +1d10 (2d10 at Barbarian 17).
        const a = comps[0];
        comps[0] = Object.assign({}, a, { count: count - 1 });
        comps.splice(1, 0, Object.assign({}, a, { count: 1, roll: "normal", forgoAdvantage: true, dmg: `${a.dmg}+${n.barbarian >= 17 ? 2 : 1}d10` }));
        // Its effect on the creature hit (on the turn's first hit, as the Brutal Strike's own).
        for (const fk of br === "both" ? ["stagger", "sunder"] : BRUTAL_FX[br] ? [br] : []) comps.push({ type: "rider", on: "firstHit", dmg: "0", onHit: BRUTAL_FX[fk] });
      }
      const name = [su ? "Action Surge" : null, sa ? "Steady Aim" : null, wname, br ? `(Brutal Strike${br === true ? "" : br === "both" ? ": Staggering + Sundering" : br === "stagger" ? ": Staggering Blow" : ": Sundering Blow"})` : null, cs ? `(Cunning Strike: ${cs.label})` : null, tm ? "(Tactical Master: Sap)" : null].filter(Boolean).join(" ").replace("Surge Steady", "Surge + Steady");
      options.push(Object.assign({ name, components: comps }, su ? { cost: { actionSurge: 1 } } : {}, sa ? { bonusAction: true } : {}, br ? { needsReckless: true } : {}));
    }
    // Package AP23 (Q12, 20 Dec 2026): Shove (2024 Unarmed Strike option) in place of the first attack, for a melee build with Extra Attack:
    // STR or DEX save (its better), DC 8 + STR + PB, no more than one size larger (Large), or Prone; the turn's later attacks have
    // Advantage with its fail chance (as War Stomp), and the party's melee too until it stands.
    if (!k.ranged && k.attacks >= 2) {
      const dcS = "{8 + pb + str}";
      options.push({ name: `Shove (Prone) + ${wname}`, components: [
        { type: "save", ability: "str", dc: dcS, dmg: "0", advAfterFail: true, maxSize: 3,
          onFail: { id: "shove", name: "Shove (Prone)", saveBest: ["str", "dex"], dc: dcS, maxSize: 3, conditions: ["prone"], effect: { prone: true } } },
      ].concat(weaponParts(k, { count: k.attacks - 1 })) });
    }
    // Import package B1, B1 (Adam, 30 Nov 2026): the Ready action, for a build with Sneak Attack: the action readies one attack, released on
    // an ally's turn (offTurn: its own Sneak Attack, Sneak Attack being once a turn). The turn's own Sneak Attack then needs a bonus-action
    // attack (Quickened True Strike, War Priest) or an Action Surge (the Attack action, then Ready). Not the Light property's extra attack
    // or Dual Wielder's: they need the Attack action (2024), so add-ons marked needsAttackAction stay off a Ready turn. Vex carries to the
    // readied attack (its roll); Steady Aim doesn't (a separate option). The party simulator holds the reaction and can turn it down.
    if (n.rogue >= 1 && (k.w.props.includes("finesse") || k.ranged)) {
      const parts = weaponParts(k, { count: 1 }), ready = Object.assign({}, parts[0], { count: 1, offTurn: true });
      options.push({ name: `Ready ${wname} (an ally's turn)`, ready: true, components: [ready].concat(parts.filter(c => c.type === "rider")) });
      if (n.fighter >= 2) options.push({ name: `Action Surge ${wname} + Ready ${wname}`, ready: true, attackAction: true, cost: { actionSurge: 1 }, components: weaponParts(k, { count: k.attacks }).concat(ready) });
    }
    // Barbarian: Rage (bonus action, round 1): rage damage on Strength weapon hits; B/P/S resistance.
    if (n.barbarian >= 1) buffs.push({ id: "rage", name: "Rage", cost: { rage: 1 }, bonusAction: true,
      riders: k.ability === "str" ? [{ on: "everyHit", dmg: "{rageDmg}", tag: "weapon" }] : [] });
    // Sorcerer: Innate Sorcery (bonus action, 1 minute, 2 a day): Advantage on spell attacks and +1
    // spell DC, spells only. Started with the bonus action on a spell turn when that turn and the rest of
    // the fight gain from it (Sorcery Incarnate, 7: with 2 SP once the uses are gone).
    const openers = [];
    if (n.sorcerer >= 1) {
      buffs.push({ id: "innate", name: "Innate Sorcery", start: "cast", advantage: true, dcBonus: 1, spellOnly: true });
      openers.push({ name: "Innate Sorcery", buff: "innate", cost: { innate: 1 } });
      if (n.sorcerer >= 7) openers.push({ name: "Innate Sorcery (2 SP)", buff: "innate", cost: { sp: 2 }, whenOut: "innate" });
    }
    // Metamagic: one option a spell; two while Innate Sorcery is up from Sorcerer 7 (Sorcery
    // Incarnate); from 20 one a turn free while it's up (Arcane Apotheosis). Empowered goes on top.
    const metamagicRules = n.sorcerer >= 2 ? { twoWith: n.sorcerer >= 7 ? "innate" : null, freeWith: n.sorcerer >= 20 ? "innate" : null } : null;
    // Empowered Spell (1 SP): reroll up to CHA mod dice of one spell damage roll.
    if ((n.sorcerer >= 2 || k.metaFeat) && has(s.metamagic, "empoweredSpell")) addons.push({ name: "Empowered Spell", cost: { sp: 1 }, metamagic: true, anyMetamagic: true, spellMod: { reroll: "{Math.max(1, cha)}" } });
    // Heightened Spell (2 SP): the spell's main target saves with Disadvantage.
    if ((n.sorcerer >= 2 || k.metaFeat) && has(s.metamagic, "heightenedSpell")) addons.push({ name: "Heightened Spell", cost: { sp: 2 }, metamagic: true, spellMod: { heighten: true } });
    // Import package B1, B6 (Adam, 30 Nov 2026). Transmuted Spell (1 SP): a spell's acid, cold, fire, lightning, poison or thunder damage
    // becomes the best of those against each target; a Draconic Sorcerer's Elemental Affinity (+ CHA on one damage roll) then counts
    // when its element is among them, the spell not having had it already. Seeking Spell (1 SP, with another Metamagic too): a missed
    // spell attack's d20 rolled again, on one attack of the cast; the planner spends the points as it weighs them against Quickened.
    if ((n.sorcerer >= 2 || k.metaFeat) && has(s.metamagic, "transmutedSpell")) {
      const affinity = n.sorcerer >= 6 && k.sub.sorcerer === "draconic" ? { type: s.dragonElement || "fire", flat: "{Math.max(1, cha)}" } : null;
      addons.push({ name: "Transmuted Spell", cost: { sp: 1 }, metamagic: true, spellMod: Object.assign({ types: ["acid", "cold", "fire", "lightning", "poison", "thunder"] }, affinity ? { affinity } : {}) });
    }
    if ((n.sorcerer >= 2 || k.metaFeat) && has(s.metamagic, "seekingSpell")) addons.push({ name: "Seeking Spell", cost: { sp: 1 }, metamagic: true, anyMetamagic: true, spellMod: { seek: true } });
    // Quickened Spell (2 SP): an action spell as a bonus action, with a cantrip as the action.
    const quicken = (n.sorcerer >= 2 || k.metaFeat) && has(s.metamagic, "quickenedSpell") ? { cost: { sp: 2 } } : null;
    // Monk: a bonus-action Unarmed Strike (Martial Arts), or Flurry of Blows (1 Focus Point: 2 strikes, 3 at 10).
    if (n.monk >= 1) {
      const ua = Object.assign({}, levelState(Object.assign({}, s, { weapon: "unarmed", offhand: null }), L));
      const strike = c => Object.assign(weaponParts(ua, { count: c })[0], { tag: "weapon" });
      addons.push({ name: "Martial Arts strike", bonusAction: true, components: [strike(1)] });
      if (n.monk >= 2) addons.push({ name: "Flurry of Blows", cost: { focus: 1 }, bonusAction: true, components: [strike(n.monk >= 10 ? 3 : 2)] });
      // Stunning Strike (Monk 5, once a turn): CON save or Stunned until the start of the Monk's next turn.
      if (n.monk >= 5) addons.push({ name: "Stunning Strike", cost: { focus: 1 }, exclusive: "stun", payOnHit: true,   // package S: spent only on a turn that hits
        components: [{ type: "rider", on: "firstHit", dmg: "0",
          onHit: { id: "stunningStrike", name: "Stunning Strike", conditions: ["stunned"], save: "con", dc: "{8 + pb + wis}", turns: 1, effect: { loseTurn: true, advAll: true } } }] });
    }
    // Two-weapon fighting without Nick: the off-hand attack takes the bonus action.
    if (k.off && !nickOn(k)) addons.push({ name: `Off-hand ${k.off.name}`, bonusAction: true, needsAttackAction: true, components: [offhandAttack(k)] });
    // The double-bladed scimitar (Import P 3c): after the Attack action, a bonus-action attack with its other blade, 1d4 + the modifier.
    if (s.weapon === "doubleBladedScimitar") addons.push({ name: "Double-Bladed Scimitar (bonus attack)", bonusAction: true, needsAttackAction: true,
      components: [{ type: "attack", count: 1, toHit: "{pb + mod}", dmg: "1d4+{mod}", tag: "weapon", dmgType: "slashing" }] });
    // Cleric 2: Divine Spark (Channel Divinity): CON save for half, 1d8 + WIS (2d8 at 7, 3d8 at 13, 4d8 at 18).
    if (n.cleric >= 2) options.push({ name: "Divine Spark", cost: { cd: 1 }, addons: false,
      components: [{ type: "save", ability: "con", onSave: "half", dc: "{8 + pb + wis}", dmg: `${n.cleric >= 18 ? 4 : n.cleric >= 13 ? 3 : n.cleric >= 7 ? 2 : 1}d8+{wis}`, dmgType: ["necrotic", "radiant"] }] });
    // Ranger: Hunter's Mark (bonus action, concentration), free with Favored Enemy then with slots;
    // 1d6 force on every hit (1d10 at Ranger 20), Advantage against the target from Ranger 17.
    // Lasts as the 2024 text says by slot: 1 hour (to the next short rest) at 1st–2nd, the day from 3rd.
    if (n.ranger >= 1) {
      buffs.push({ id: "huntersMark", name: "Hunter's Mark", start: "cast", concentration: true, minSlot: 1, lasts: "{slot >= 3 ? 'day' : 'rest'}",
        advantage: n.ranger >= 17 || undefined, selfOnly: true, riders: [{ on: "everyHit", dmg: n.ranger >= 20 ? "1d10" : "1d6", dmgType: "force", spell: true }] });
      options.push({ name: `Hunter's Mark + ${wname}`, bonusAction: true, slot: { min: 1, free: "favoredEnemy" }, startsBuff: "huntersMark", components: weaponParts(k) });
    }
    // Warlock 5 Eldritch Smite (Pact of the Blade): a pact slot on a hit, +1d8 + 1d8 per slot level
    // force, and a Huge or smaller target falls Prone (no save). Pact slots only (2024: "expend a Pact Magic spell slot"), the
    // bonus-slot pool included since Magical Cunning's slots live there (30 Nov 2026, gap A7).
    // payOnHit / critSmite (package S): the pact slot spent only on a turn that hits; also held for a crit.
    if (k.blade && n.warlock >= 5 && invoc(s, "eldritchSmite")) options.push({ name: `${wname} + Eldritch Smite`, slot: { min: 1, kinds: ["pact", "extra"] }, payOnHit: true, critSmite: true,
      components: weaponParts(k).concat({ type: "rider", on: "firstHit", smitePart: true, dmg: "2d8", perSlotAbove: { dmg: "1d8" }, dmgType: "force",
        onHit: { id: "eldritchSmite", name: "Eldritch Smite", maxSize: 4, effect: { prone: true } } }) });

    // Magical Cunning (Warlock 2): half the pact slots back (rounded up) once a day; all at 20.
    const pact = PACT[n.warlock] || [0, 0];
    const extraSlots = n.warlock >= 2 ? [{ level: pact[1], count: n.warlock >= 20 ? pact[0] : Math.ceil(pact[0] / 2) }] : [];
    // Artificer: Wand of the War Mage (Replicate Magic Item) as + to attack rolls each fight (spell attacks; weapon attacks aren't told apart).
    if (k.warMage) buffs.push({ id: "warMage", name: "Wand of the War Mage", toHit: k.warMage });
    // The item table (point 7): spell attacks only (Wand of the War Mage, Staff of Power); a slot back once a day (Pearl of Power:
    // up to 3rd, the highest it reaches), a pact slot back (Rod of the Pact Keeper).
    if (k.itemSpellAttack) buffs.push({ id: "itemSpellAttack", name: "Spell attack item", toHit: k.itemSpellAttack, spellOnly: true });
    const slotMax = Math.max(0, ...casterOf(k).filter(c => c.type !== "pact").map(c => (c.type === "half" ? HALF_MAX[c.level] : FULL_MAX[c.level])));
    if (k.itemSlot && slotMax) extraSlots.push({ level: Math.min(k.itemSlot, slotMax), count: 1 });
    if (k.itemPactSlot && n.warlock >= 1) extraSlots.push({ level: pact[1], count: k.itemPactSlot });
    // Charged items: a pool of the day's charges (a long-rest resource); charges spent on a hit as add-ons (Staff of Striking).
    for (const ch of k.itemCharges || []) {
      resources[ch.key] = { name: `${ch.it.name} (charges)`, max: dailyCharges(ch.it.charges), refresh: "long" };
      const oh = ch.it.charges.onHit;
      if (oh) for (let c = 1; c <= (oh.max || 1); c++) addons.push({ name: `${ch.it.name}: ${c} charge${c > 1 ? "s" : ""}`, cost: { [ch.key]: c }, exclusive: ch.key,
        components: [{ type: "rider", on: "firstHit", dmg: `${c}${oh.dice.slice(oh.dice.indexOf("d"))}`, dmgType: oh.dmgType, tag: "weapon" }] });
    }
    // Subclass features (builds/subclasses.js) change the step.
    const step = { vars, caster: casterOf(k), resources, options, buffs, addons, extraSlots, arcaneRecovery: n.wizard >= 1, quicken, openers, metamagicRules, round1: null,
      weaponAttack: weaponParts(k)[0] };
    // Wild Resurgence (Druid 5; import package B1, B5, Adam, 30 Nov 2026): plan/build.js variants() lets a turn that needs a Wild Shape use
    // pay a spell slot instead, and once a day a use pay for a level 1 slot (pool wildResurgence), the planner choosing.
    if (n.druid >= 5) { step.wildResurgence = true; resources.wildResurgence = { name: "Wild Resurgence (a use for a level 1 slot)", max: 1, refresh: "long" }; }
    for (const h of hooks(k)) if (h.step) h.step(k, step);
    for (const it of itemsOf(s, L)) {
      if (it.resources) Object.assign(step.resources, copy(it.resources));
      for (const f of ["buffs", "addons", "options", "extraSlots"]) if (it[f]) step[f].push(...copy(it[f]));
      if (it.step) it.step(k, step);
    }
    // Master Demonologist (5): Hex's 1d6 on its Summon Fiend's fiend's hits too (the imp's in its own components).
    if (n.warlock >= 5 && invoc(s, "masterDemonologist")) step.tagRiders = (step.tagRiders || []).concat({ tag: "summon:summonFiend", rider: { type: "rider", on: "everyHit", dmg: "1d6", dmgType: "necrotic", needsBuff: "gen:hex" } });
    // Curse of Corruption (World of Warcraft, Warlock 2, Import P 3f-3 E8): a creature starting its turn cursed by its Hex makes a CHA save
    // or takes CHA necrotic: each later round Hex is up.
    if (n.warlock >= 2 && invoc(s, "curseOfCorruption")) {
      const prev = (step.buffMods || {})["gen:hex"] || {};
      step.buffMods = Object.assign({}, step.buffMods, { "gen:hex": Object.assign({}, prev, { components: [{ type: "save", ability: "cha", dc: "{dc}", dmg: "{Math.max(1, cha)}", dmgType: "necrotic", laterTurns: true }] }) });
    }
    // Metamorphosis's Vengeance and Devourer forms: no Havoc dice; Devourer's force dice 1s and 2s as 3s (Import P 3f-5 fixes).
    if (["vengeance", "devourer"].includes(s.metamorphosisForm)) {
      step.buffMods = Object.assign({}, step.buffMods, { "gen:metamorphosis": Object.assign({}, (step.buffMods || {})["gen:metamorphosis"], { riders: [] }) });
      if (s.metamorphosisForm === "devourer") step.spellDamage = (step.spellDamage || []).concat({ types: ["force"], minDie: 3 });
    }
    // The steed's slam by its type (sheet steedType).
    if (s.steedType && STEED_DMG[s.steedType]) for (const b of step.buffs) if (b.id === "steed") b.components = b.components.map(c => Object.assign({}, c, { dmgType: STEED_DMG[s.steedType] }));
    delete step.weaponAttack;
    return step;
  }

  // The sheet's spell list for the engines: Mystic Arcanum as once a day; Agonizing Blast and Potent
  // Spellcasting as damage on the cantrip; plus the spells the classes give (Divine Smite free once a
  // day from Paladin 2; Wild Shape). Hunter's Mark is the template's own (Favored Enemy).
  function spellList(sheet, top) {
    const lib = (typeof window !== "undefined" && window.DPR_SPELLS) || {};
    const out = [];
    const ids = (sheet.spells || []).map(r => (typeof r === "string" ? r : r.id));
    // Mystic Arcanum: the 6th-level spell from Warlock 11, 7th from 13, 8th from 15, 9th from 17.
    const ARCANUM = { 6: 11, 7: 13, 8: 15, 9: 17 };
    // Innate Sorcery reaches Sorcerer spells only (2024 RAW; Adam, 4 Dec 2026: "It should only impact sorcerer spells RAW"). On a
    // multiclass Sorcerer a class spell is a Sorcerer spell when the Sorcerer's lists have it (Divine Soul's Cleric list too) and,
    // if another class's list has it as well, it was picked at a Sorcerer level (or swapped in for the Sorcerer).
    const access = top.n.sorcerer >= 1 && Object.keys(top.n).filter(c => top.n[c] > 0).length > 1 ? spellAccess(sheet, Math.max(...Object.keys(sheet.classes).map(Number))) : null;
    const notSorcerer = r => {
      const fits = spellFits(access, r.id).map(row => row.cls);
      if (!fits.includes("sorcerer")) return true;
      const at = r.swapFor || String(sheet.classes[r.minLevel || 1] || "").split(":")[0];
      return fits.length > 1 && at !== "sorcerer" && fits.includes(at);
    };
    for (const r0 of sheet.spells || []) {
      const r = Object.assign({}, typeof r0 === "string" ? { id: r0 } : r0);
      if (r.id === "huntersMark" && top.n.ranger >= 1) continue;
      const g = lib[r.id];
      if (r.arcanum) {
        r.seat = true;
        if (g) r.minLevel = Math.max(r.minLevel || 1, reach(sheet, "warlock", ARCANUM[g.level] || 11));
        delete r.arcanum;
      }
      // A spell from a feat or an item isn't a Sorcerer spell, so Innate Sorcery doesn't reach it.
      if (r.source && top.n.sorcerer >= 1) r.noOpener = true;
      else if (access && !r.seat && !r.arma && !r.arcanum && notSorcerer(r)) r.noOpener = true;
      delete r.source;
      // A mark (Hex, Divine Favor) rides Eldritch Blast when the build has it, not the weapon.
      if (g && g.dpr && g.dpr.kind === "mark" && ids.includes("eldritchBlast") && !r.with) r.with = "Eldritch Blast";
      if (g && g.level === 0) {
        // Agonizing Blast (2024): CHA on the damage of the chosen Warlock damage cantrip(s) (sheet.agonizingCantrips), from Warlock 2.
        if (has(sheet.invocations, "agonizingBlast") && (sheet.agonizingCantrips || ["eldritchBlast"]).includes(r.id)
          && (g.classes || []).includes("warlock") && g.dpr) r.addDmg = "{warlock >= 2 ? cha : 0}";
        const potent = [];
        if ((sheet.blessedStrikes === "potentSpellcasting") && (g.classes || []).includes("cleric")) potent.push("cleric >= 7");
        if ((sheet.elementalFury || "potentSpellcasting") === "potentSpellcasting" && (g.classes || []).includes("druid")) potent.push("druid >= 7");
        if (potent.length && !r.addDmg) r.addDmg = `{${potent.map(p => `(${p})`).join(" || ")} ? wis : 0}`;
      }
      out.push(r);
    }
    // Wizard 18 Spell Mastery: a 1st- and a 2nd-level spell at their own level with no slot, any
    // number of times (beside their ordinary entries). Wizard 20 Signature Spells: two 3rd-level spells
    // once each per short rest with no slot.
    for (const id of sheet.spellMastery || []) out.push({ id, atWill: true, minLevel: reach(sheet, "wizard", 18) });
    for (const id of sheet.signatureSpells || []) out.push({ id, signature: true, minLevel: reach(sheet, "wizard", 20) });
    // Cantrips first, so a mark or smite read later finds the cantrip's turn to ride on.
    out.sort((a, b) => ((lib[a.id] || {}).level === 0 ? 0 : 1) - ((lib[b.id] || {}).level === 0 ? 0 : 1));
    // 2024: Divine Smite needs a melee hit, so a bow-using Paladin has no use for it.
    // A Death Knight's Runic Smite (3f B2): Rune Strike in its place (also a bonus action after a melee hit); Divine Smite only if prepared.
    const smite = top.dk ? "runeStrike" : "divineSmite";
    if (top.n.paladin >= 2 && !top.ranged && !out.some(r => r.id === smite)) out.push({ id: smite, free: "paladinsSmite", minLevel: reach(sheet, "paladin", 2) });
    if (top.n.druid >= 2) out.push({ id: "wildShape", seat: "{wsDay}", shortRest: 1, minLevel: reach(sheet, "druid", 2) });
    return out;
  }

  // ---------- the whole build ----------
  // Package T (U1-U4, 8 Dec 2026): a shipped sheet's spells take their level rows from data/spell_rows.js, on the sheet itself (so the
  // builder shows them on their rows too), once; a spell already on a row keeps it; "drop": the subclass already prepares it.
  function placeRows(sheet) {
    const rows = (window.DPR_SPELL_ROWS || {})[sheet && sheet.id];
    if (!rows || sheet.rowsPlaced || !Array.isArray(sheet.spells)) return;
    sheet.spells = sheet.spells.filter(r => rows[typeof r === "string" ? r : r.id] !== "drop" || (typeof r !== "string" && r.minLevel)).map(r => {
      const o = typeof r === "string" ? { id: r } : r, L = rows[o.id];
      return typeof L === "number" && !o.minLevel && !o.replaces && !o.arcanum && !o.source ? Object.assign({}, o, { minLevel: L }) : r;
    });
    Object.defineProperty(sheet, "rowsPlaced", { value: true, enumerable: false });
  }
  function expand(sheet0) {
    placeRows(sheet0);
    const sheet = resolved(sheet0);
    const top = maxLevelOf(sheet);
    if (!top) throw new Error(`${sheet.id}: no class levels`);
    const kTop = levelState(sheet, top);
    const levels = {};
    for (let L = 1; L <= top; L++) levels[L] = stepAt(sheet, L);
    const front = !kTop.ranged && kTop.w.cat !== "unarmed" ? ["barbarian", "fighter", "monk", "paladin", "rogue", "ranger"].includes(kTop.first)
      : kTop.first === "monk";
    const position = sheet.position || (front ? "front" : "back");
    const lvl = (c, l) => reach(sheet, c, l);
    const defence = {
      ac: "{ac}", hp: "{hp}", init: "{dex}", position, con: "{con}",
      saves: Object.fromEntries(ABILS.map(a => [a, `{sv_${a}}`])),
      hitDice: [12, 10, 8, 6].map(d => ({ die: d, count: `{hd${d}}` })),
    };
    if (kTop.n.barbarian >= 1) defence.buffResist = { rage: BPS.slice() };
    // A spell whose library entry has selfResist (Fount of Moonlight): those resistances while its buff is up.
    for (const r of sheet.spells || []) {
      const g = ((typeof window !== "undefined" && window.DPR_SPELLS) || {})[typeof r === "string" ? r : r.id];
      if (g && g.status === "auto" && g.dpr && g.dpr.selfResist) defence.buffResist = Object.assign({}, defence.buffResist, { [`gen:${typeof r === "string" ? r : r.id}`]: g.dpr.selfResist.slice() });
    }
    if (kTop.reckless) defence.grantsAdvantage = true;   // while Reckless Attack is in use (a turn-by-turn choice: recklessChoice)
    if (kTop.n.barbarian >= 2) defence.advSaves = ["dex"];   // Danger Sense
    // Rage: Advantage on STR saves while raging; from Barbarian 3, when its uses cover every fight of the day (Adam, 27 Nov 2026).
    if (kTop.n.barbarian >= 3) defence.advSavesFrom = Object.assign({}, defence.advSavesFrom, { str: lvl("barbarian", 3) });
    if (kTop.n.barbarian >= 7) defence.initAdvFrom = lvl("barbarian", 7);   // Feral Instinct
    const ev = Math.min(lvl("monk", 7), lvl("rogue", 7));
    if (ev < 99) defence.evasion = { minLevel: ev };
    if (kTop.n.paladin >= 6) defence.aura = { saves: "{aura}", position, otherShare: "{paladin >= 18 ? 1 : 0.5}" };
    // Aura of Courage (Paladin 10): it and the allies in its aura immune to Frightened (as Aura of Devotion's Charmed).
    if (kTop.n.paladin >= 10) defence.auraImmune = [{ name: "Aura of Courage", conditions: ["frightened"], otherShare: "{paladin >= 18 ? 1 : 0.5}", minLevel: lvl("paladin", 10) }];
    // Self-Restoration (Monk 10): Charmed, Frightened or Poisoned ends at the end of each of its turns (2024 text).
    if (kTop.n.monk >= 10) defence.endsOnOwnTurn = [{ conditions: ["charmed", "frightened", "poisoned"], minLevel: lvl("monk", 10) }];

    const heals = [], restHeals = [], reactions = [], rescues = [], support = [];
    if (kTop.n.fighter >= 1) {
      // Second Wind (2024): 1d10 + Fighter level, a bonus action; 2 uses (3 at 4, 4 at 10), one back per short rest.
      heals.push({ id: "secondWind", name: "Second Wind", uses: "{fighter >= 10 ? 4 : fighter >= 4 ? 3 : 2}", shortRest: 1, dice: "1d10+{fighter}", bonusAction: true, targets: "self", minLevel: lvl("fighter", 1) });
      restHeals.push({ id: "secondWindRest", name: "Second Wind", heal: "secondWind", minLevel: lvl("fighter", 1) });
      // Indomitable (Fighter 9): reroll a failed save (the + Fighter level isn't counted); 1 a day, 2 at 13, 3 at 17.
      if (kTop.n.fighter >= 9) rescues.push({ id: "indomitable", name: "Indomitable", uses: "{fighter >= 17 ? 3 : fighter >= 13 ? 2 : 1}", kind: "reroll", plus: "{fighter}", on: ["ownSave"], minLevel: lvl("fighter", 9) });
    }
    // Bard 7 Countercharm (2024): a reaction when it or an ally fails a save against Charmed or Frightened: the save rerolled with
    // Advantage. No uses but the reaction.
    if (kTop.n.bard >= 7) rescues.push({ id: "countercharm", name: "Countercharm", kind: "rerollAdv", on: ["ownSave", "allySave"], condOnly: true, conditions: ["charmed", "frightened"], reaction: true, uses: 999, minLevel: lvl("bard", 7) });
    // Monk 14 Disciplined Survivor (2024): reroll a failed save for 1 Focus Point (the proficiency in every save is in saveOf).
    if (kTop.n.monk >= 14) rescues.push({ id: "disciplinedSurvivor", name: "Disciplined Survivor", kind: "reroll", on: ["ownSave"], resource: "focus", minLevel: lvl("monk", 14) });
    // Artificer 7 Flash of Genius: a reaction adding INT to its own or an ally's failed save, INT times a day; one back on a short
    // rest from 14 (Refreshed Genius), all of them from 20 (Soul of Artifice's Magical Guidance). Ability checks don't matter here.
    if (kTop.n.artificer >= 7) rescues.push({ id: "flashOfGenius", name: "Flash of Genius", kind: "bonus", amount: "{Math.max(1, int)}", uses: "{Math.max(1, int)}",
      shortRest: kTop.n.artificer >= 20 ? "{Math.max(1, int)}" : kTop.n.artificer >= 14 ? 1 : 0, on: ["ownSave", "allySave"], reaction: true, minLevel: lvl("artificer", 7) });
    // Lay on Hands: 5 × Paladin level a day, a bonus action, spent only as needed.
    if (kTop.n.paladin >= 1 && !kTop.dk) heals.push({ id: "layOnHands", name: "Lay on Hands", pool: "{5 * paladin}", bonusAction: true, targets: "ally", minLevel: lvl("paladin", 1) });
    if (kTop.n.rogue >= 5) reactions.push({ id: "uncannyDodge", name: "Uncanny Dodge", kind: "halveHit", minLevel: lvl("rogue", 5) });
    // Elusive (Rogue 18; import package B2, Adam, 30 Nov 2026): no attack roll has Advantage against it unless it's Incapacitated.
    if (kTop.n.rogue >= 18) defence.elusive = { minLevel: lvl("rogue", 18) };
    // Deflect Attacks (Monk 3): 1d10 + DEX + Monk level off a B/P/S hit; any damage type from 13.
    if (kTop.n.monk >= 3) {
      reactions.push({ id: "deflectAttacks", name: "Deflect Attacks", kind: "reduce", dice: "1d10+{dex}+{monk}", types: BPS.slice(), minLevel: lvl("monk", 3), maxLevel: lvl("monk", 13) - 1 });
      if (kTop.n.monk >= 13) reactions.push({ id: "deflectEnergy", name: "Deflect Attacks", kind: "reduce", dice: "1d10+{dex}+{monk}", minLevel: lvl("monk", 13) });
    }
    if (kTop.n.rogue >= 20) rescues.push({ id: "strokeOfLuck", name: "Stroke of Luck", uses: 1, shortRest: 1, kind: "autoHit", on: ["ownAttack"], minLevel: lvl("rogue", 20) });
    // Protection fighting style (with a shield): Disadvantage on an attack against a nearby ally.
    if (styles(sheet).includes("protection") && kTop.sheet.shield)
      rescues.push({ id: "protection", name: "Protection", kind: "advantage", on: ["attackOnAlly"], reaction: true, uses: 999 });
    // Interception fighting style (a shield or a weapon in hand): 1d10 + PB off a hit on an ally next to it.
    if (styles(sheet).includes("interception") && (kTop.sheet.shield || (kTop.sheet.weapon && kTop.sheet.weapon !== "unarmed")))
      reactions.push({ id: "interception", name: "Interception", kind: "interception", dice: "1d10+{pb}" });
    // Bardic Inspiration before each fight (no action in combat): CHA mod uses (at least 1).
    if (kTop.n.bard >= 1) support.push({ id: "bardic", name: "Bardic Inspiration before each fight", default: true, die: "{bardDie}", uses: "{Math.max(1, cha)}" });

    const build = {
      id: sheet.id, name: sheet.name, short: sheet.short, color: sheet.color, dash: sheet.dash,
      group: sheet.group || "Class templates", show: sheet.show === undefined ? false : sheet.show,
      // hidden: kept for tests and as builder starting points, left out of the party seats and the DPR page's list.
      // importedFrom { source, guide, url, updated, read }: a build taken from an outside source (builds/imported_*.js).
      hidden: !!sheet.hidden, retired: !!sheet.retired, importedFrom: sheet.importedFrom || null,
      summary: sheet.summary || describe(sheet),
      template: true, sheet: sheet0,
      levelRange: sheet.levelFrom ? [sheet.levelFrom, top] : top < 20 ? [1, top] : undefined,
      custom: sheet.custom || [],
      defence, heals, restHeals, reactions, rescues, support,
      mastery: kTop.mastery === "sap" || kTop.mastery === "topple" ? kTop.mastery : null,
      spells: spellList(sheet, kTop),
      notes: (sheet.outsideModel ? [`Outside the model: ${sheet.outsideModel}`] : []).concat(sheet.notes || [], (sheet.ours || []).map(t => `Our pick, not the author's: ${t}`), templateNotes(sheet, kTop)),
      outsideModel: sheet.outsideModel || null,
      levels,
    };
    if (kTop.reckless) build.recklessChoice = true;
    // The Ready action (import package B1): the party simulator may turn it down on a turn (its reaction is worth more).
    if (kTop.n.rogue >= 1 && (kTop.w.props.includes("finesse") || kTop.ranged)) build.readyChoice = true;
    // Pact slots still unspent just before a short rest (they come back) go on Cure Wounds, when the build has it.
    if (kTop.n.warlock >= 1 && build.spells.some(r => r.id === "cureWounds")) restHeals.push({ id: "cureWoundsPact", name: "Cure Wounds (pact slot before a rest)", slots: "pact", spell: "cureWounds" });
    // Metamagic the party simulator can add to its spell choices (Quickened, Twinned, Heightened).
    const mm = (sheet.metamagic || []).filter(x => ["quickenedSpell", "twinnedSpell", "heightenedSpell"].includes(x));
    if (kTop.n.sorcerer >= 2 && mm.length) build.metamagic = { from: lvl("sorcerer", 2), list: mm };
    else if (kTop.metaFeat && mm.length) build.metamagic = { from: kTop.feats.find(f => f.id === "metamagicAdept").level, list: mm };
    if (kTop.n.barbarian >= 11) build.relentless = { from: lvl("barbarian", 11), hp: "{2 * barbarian}" };
    // Subclasses (Phase B): their always-prepared spells (data/subclasses.js), then their own features.
    const SUBDATA = (typeof window !== "undefined" && window.DPR_SUBCLASSES) || {};
    for (const [cls, key] of Object.entries(kTop.sub)) {
      const data = SUBDATA[`${cls}:${key}`];
      for (const [cl, ids] of Object.entries(subSpells(data, sheet))) {
        if (!/^\d+$/.test(cl)) continue;
        // Another class's subclass spells (a Paladin's Oath spells) aren't Sorcerer spells: Innate Sorcery doesn't reach them.
        for (const id of ids) if (!build.spells.some(r => r.id === id)) build.spells.push(Object.assign({ id, minLevel: lvl(cls, Number(cl)), subclass: true }, cls !== "sorcerer" && kTop.n.sorcerer >= 1 ? { noOpener: true } : {}));
      }
      const h = SUBS()[`${cls}:${key}`];
      if (!h) continue;
      if (h.build) h.build(kTop, build, l => lvl(cls, l));
      build.notes = build.notes.concat(`${data ? data.name : key}: ${h.notes ? h.notes.join(" ") : "all its combat features are modelled."}`);
    }
    // Feats (Phase C, builds/feats.js): at() = the level it's taken.
    const FEATDATA = (typeof window !== "undefined" && window.DPR_FEATS) || {};
    for (const f of kTop.feats) {
      const h = FEATS()[f.id], name = (FEATDATA[f.id] || {}).name || f.id;
      if (!h) { build.notes = build.notes.concat(`${name}: not modelled yet.`); continue; }
      if (h.build) h.build(kTop, build, () => f.level);
      build.notes = build.notes.concat(`${name}: ${h.notes ? h.notes.join(" ") : "all its combat benefits are modelled."}`);
    }
    // Species (Phase C): at(level) = that character level, for a trait that starts later.
    if (sheet.species && SPECIES()[sheet.species.name]) {
      const h = SPECIES()[sheet.species.name];
      if (h.build) h.build(kTop, build, l => l);
      build.notes = build.notes.concat(`${sheet.species.name}: ${h.notes ? h.notes.join(" ") : "all its combat traits are modelled."}`);
    }
    // Package 2 (Adam, 20 Nov 2026: on by default; Aid at 2nd level on the three with the least HP; Death Ward on whoever is most likely to go
    // down): a character with Aid or Death Ward on its list (a subclass's included) casts it each morning, from the level it has it. The
    // party page's card can switch it off.
    // Artificer 11 Spell-Storing Item (Adam, 23 Nov 2026: its best 1st–3rd level spell, for itself): sheet.storedSpell, cast free
    // twice its INT modifier a day (as a Seat spell: no slot).
    if (kTop.n.artificer >= 11 && sheet.storedSpell) build.spells.push({ id: sheet.storedSpell, seat: Math.max(2, 2 * kTop.m.int), source: "Spell-Storing Item", minLevel: lvl("artificer", 11) });
    const knows = id => build.spells.find(r => r.id === id && !r.seat && !r.arma);
    const aidRef = knows("aid"), wardRef = knows("deathWard");
    if (aidRef) build.support.push({ id: "aid", name: "Aid cast each morning", default: true, hp: 5, targets: 3, slot: 2, minLevel: aidRef.minLevel || 1 });
    if (wardRef) build.support.push({ id: "deathWard", name: "Death Ward cast each morning", default: true, slot: 4, minLevel: wardRef.minLevel || 1 });
    // Tasha's Bubbling Cauldron (package 3, Adam, 20 Nov 2026: healing potions in the morning): a 6th-level slot each morning for Potions of
    // Greater Healing (4d4 + 4, 14 on average), as many as the spellcasting modifier, drunk between fights by whoever is most hurt.
    const cauldronRef = knows("tashasBubblingCauldron");
    if (cauldronRef) {
      build.support.push({ id: "cauldron", name: "Tasha's Bubbling Cauldron each morning (healing potions)", default: true, slot: 6, minLevel: cauldronRef.minLevel || 1 });
      build.heals = (build.heals || []).concat({ id: "cauldron", name: "Potions of Greater Healing (Bubbling Cauldron)", pool: "{14 * Math.max(1, smod)}", betweenOnly: true, morning: "cauldron", minLevel: cauldronRef.minLevel || 1 });
    }
    // Package 5 (Adam, 23 Nov 2026): Heroes' Feast each morning like Aid (a 6th-level slot, the 1,000 gp ignored; the whole party: +2d10 max HP
    // and HP, Poison resistance, immune to Frightened and Poisoned); Motivational Speech before each fight (the lowest 3rd-level slot, five
    // allies, 5 temporary HP and 5 more a slot level above 3rd), cast in the share of fights where it adds temporary HP.
    const feastRef = knows("heroesFeast"), speechRef = knows("motivationalSpeech");
    if (feastRef) build.support.push({ id: "heroesFeast", name: "Heroes' Feast each morning", default: true, hp: 11, slot: 6, minLevel: feastRef.minLevel || 1 });
    if (speechRef) build.support.push({ id: "motivationalSpeech", name: "Motivational Speech before each fight", default: true, temp: 5, targets: 5, slot: 3, minLevel: speechRef.minLevel || 1 });
    // Package 10 (Adam, 23 Nov 2026: "Simulator decides"): undead kept each morning, the simulator picking the slots.
    const undeadRef = knows("animateDead") || knows("createUndead");
    if (undeadRef) build.support.push({ id: "undead", name: "Animate Dead / Create Undead each morning (the simulator picks the slots)", default: true, minLevel: Math.min(...["animateDead", "createUndead"].map(knows).filter(Boolean).map(r => r.minLevel || 1)) });
    // Package 9 (Adam, 23 Nov 2026): sees in magical darkness (Darkness's teamwork): Devil's Sight; a sheet can set defence.seesDark
    // itself for blindsight or truesight.
    if (invoc(sheet, "devilsSight")) build.defence.seesDark = true;
    // Import package B1, B3 (Adam, 30 Nov 2026). Invocations carry no level on the sheet: each counts from the first Warlock level its
    // prerequisite allows. Fiendish Vigor (Warlock 2): False Life with no slot before every fight, its die not rolled (2d4 + 4 = 12
    // temporary HP); temporary HP don't add up, so Armor of Agathys replaces them only when higher, and False Life is no longer
    // cast from a slot. Eldritch Mind (Warlock 1): Advantage on concentration saves, as War Caster's (the two don't add up).
    if (kTop.n.warlock >= 2 && invoc(sheet, "fiendishVigor")) {
      const at = lvl("warlock", 2), old = build.fightTemp;
      if (!old) build.fightTemp = { amount: "12", minLevel: at, name: "Fiendish Vigor" };
      else build.fightTemp = Object.assign({}, old, { amount: `{Math.max(level >= ${at} ? 12 : 0, level >= ${old.minLevel || 1} ? ${String(old.amount).replace(/^\{|\}$/g, "")} : 0)}`, minLevel: Math.min(at, old.minLevel || 1) });
      build.spells = build.spells.map(r => (r.id === "falseLife" && !r.seat && !r.arma ? Object.assign({}, r, { maxLevel: Math.min(r.maxLevel || 20, at - 1) }) : r)).filter(r => !r.maxLevel || r.maxLevel >= (r.minLevel || 1));
    }
    // Import package B1, B2 (Adam, 30 Nov 2026): Abjure Foes (Paladin 9), a Channel Divinity use the simulator weighs against the plan's
    // own (Sacred Weapon, Vow of Enmity), charged at what the use is worth to the plan.
    // Improved Blessed Strikes with Potent Spellcasting (Cleric 14; import package B2, Adam, 30 Nov 2026): a Cleric cantrip that deals damage
    // gives 2 × WIS temporary HP to it or an ally: on each plan turn that casts one (and hits), to the ally who gains most; temporary HP
    // don't add up, so an ally's higher ones stay (Adam's addition).
    if (kTop.n.cleric >= 14 && sheet.blessedStrikes === "potentSpellcasting") {
      const lib = (typeof window !== "undefined" && window.DPR_SPELLS) || {};
      const names = [...new Set(build.spells.map(r => lib[r.id]).filter(g => g && g.level === 0 && g.status === "auto" && g.dpr && (g.classes || []).includes("cleric")).map(g => g.name))];
      build.onTurn = (build.onTurn || []).concat(names.map(match => ({ match, name: "Potent Spellcasting (temporary HP)", allyTemp: "{2 * wis}", hit: true, minLevel: lvl("cleric", 14) })));
    }
    // A replicated Mind Sharpener (Artificer 6, import C3): a failed concentration save succeeds, 4 charges with 1d4 back each dawn,
    // taken as 2.5 a day in the steady state (defence.concRescue).
    if (kTop.mindSharpener) build.defence.concRescue = { perDay: 2.5, name: "Mind Sharpener", minLevel: lvl("artificer", 6) };
    // Wild Resurgence (Druid 5), the simulator's part: Wild Shape and the Moon forms take a spell slot (its lowest) once no uses are left.
    if (kTop.n.druid >= 5) build.wildResurgence = { minLevel: lvl("druid", 5) };
    if (kTop.n.paladin >= 9) {
      build.spells.push({ id: "abjureFoes", minLevel: lvl("paladin", 9) });
      build.featureUses = Object.assign({}, build.featureUses, { abjureFoes: { resource: "cd" } });
    }
    if (kTop.n.warlock >= 1 && invoc(sheet, "eldritchMind")) {
      const at = lvl("warlock", 1);
      if (!build.defence.advConcentration || (build.defence.advConcentrationFrom || 1) > at) Object.assign(build.defence, { advConcentration: true, advConcentrationFrom: at });
    }
    // Package 8 (Adam, 23 Nov 2026): Mage Armor and Goodberry each morning (a 1st-level slot; Mage Armor only when it wears no armour,
    // AC 13 + DEX if higher; Goodberry's ten berries as 10 HP of healing between fights), Jim's Glowing Coin before each fight (a 2nd-level slot).
    const mageRef = knows("mageArmor"), berryRef = knows("goodberry"), coinRef = knows("jimsGlowingCoin");
    if (mageRef) build.support.push({ id: "mageArmor", name: "Mage Armor cast each morning", default: true, slot: 1, ac: "{mageAc}", minLevel: mageRef.minLevel || 1 });
    if (berryRef) {
      build.support.push({ id: "goodberry", name: "Goodberry each morning (10 HP between fights)", default: true, slot: 1, minLevel: berryRef.minLevel || 1 });
      build.heals = (build.heals || []).concat({ id: "goodberry", name: "Goodberries", pool: "10", betweenOnly: true, morning: "goodberry", minLevel: berryRef.minLevel || 1 });
    }
    if (coinRef) build.support.push({ id: "jimsGlowingCoin", name: "Jim's Glowing Coin before each fight (initiative)", default: true, slot: 2, minLevel: coinRef.minLevel || 1 });
    // selfAc (Holy Star of Mystra's cover): + AC while the library spell's buff is up (defence.buffAc).
    for (const r of build.spells || []) {
      const g = ((typeof window !== "undefined" && window.DPR_SPELLS) || {})[r.id];
      if (g && g.dpr && g.dpr.selfAc && !r.seat) build.defence.buffAc = Object.assign({}, build.defence.buffAc, { [`gen:${r.id}`]: g.dpr.selfAc });
    }
    // Package Q-3 (Adam, 7 Dec 2026, E1): Arcane Warrior's two Wizard cantrips: the sheet's (arcaneWarriorCantrips), else Booming Blade and
    // Green-Flame Blade in melee, Ray of Frost (and Mage Hand, no effect here) at range.
    if (styles(sheet).includes("arcaneWarrior")) {
      const from = styleFeatLevel(sheet, "arcaneWarrior") || 1;
      for (const id of sheet.arcaneWarriorCantrips || (kTop.ranged ? ["rayOfFrost", "mageHand"] : ["boomingBlade", "greenFlameBlade"]))
        if (!(build.spells || []).some(r => (typeof r === "string" ? r : r.id) === id)) build.spells = (build.spells || []).concat({ id, minLevel: from });
    }
    // Package Q-2 (Adam, 7 Dec 2026, D1): Enervation's life drain, half the necrotic it deals back as HP, on its turns (the cast's 6d8, taken
    // as failed three times in five: 0.5 × (0.6 × 27 + 0.4 × 13.5)); later turns' 2d8 drains aren't counted.
    const enervRef = knows("enervation");
    if (enervRef) build.selfHeals = (build.selfHeals || []).concat({ name: "Enervation (life drain)", match: "Enervation", amount: "10.8", minLevel: enervRef.minLevel || 1 });
    // Package 7 (Adam, 23 Nov 2026): Death Armor before each fight (the lowest slot of 2nd level or above), on the front-line ally most hit in melee.
    const armorRef = knows("deathArmor");
    if (armorRef) build.support.push({ id: "deathArmor", name: "Death Armor before each fight", default: true, slot: 2, minLevel: armorRef.minLevel || 1 });
    for (const it of itemsOf(sheet)) {
      if (it.defence) mergeDefence(build.defence, it.defence);
      // An item's toggle the spell list already gives (Adam's "Aid cast each morning") isn't added twice.
      if (it.support) build.support = build.support.concat(copy(it.support).filter(s => !build.support.some(x => x.id === s.id)));
      for (const f of ["rescues", "reactions", "heals", "helps", "bodies"]) if (it[f]) build[f] = (build[f] || []).concat(copy(it[f]));
      if (it.tempOnTurn) build.tempOnTurn = copy(it.tempOnTurn);
      if (it.build) it.build(kTop, build);
    }
    // The item table's resistances (Armor of Invulnerability), level by level, as { type, minLevel, maxLevel } runs.
    if ((sheet.itemProgression || []).length) {
      const top = maxLevelOf(sheet), runs = {};
      for (let l = 1; l <= top; l++) for (const t of new Set(levelState(sheet, l).itemResist || [])) {
        const r = runs[t] && runs[t][runs[t].length - 1];
        if (r && r.maxLevel === l - 1) r.maxLevel = l; else (runs[t] = runs[t] || []).push({ type: t, minLevel: l, maxLevel: l });
      }
      const list = Object.values(runs).flat().map(r => (r.maxLevel >= top ? { type: r.type, minLevel: r.minLevel } : r));
      if (list.length) build.defence.resist = (build.defence.resist || []).concat(list);
    }
    // Charged items' spells: one entry per item, spell and cast level, over the levels the item counts (runs), cast from its
    // charges (cost) at that level (castLevel), never with slots; the item's own DC when it has one. The party simulator's own
    // spells (control, healing) are paid from the same pool (featureUses), unless the character casts that spell anyway.
    if ((sheet.itemProgression || []).length) {
      const top = maxLevelOf(sheet), runs = {}, lib = (typeof window !== "undefined" && window.DPR_SPELLS) || {};
      const simLib = (typeof window !== "undefined" && window.SIM && window.SIM.SPELLS) || {};
      for (let l = 1; l <= top; l++) for (const ch of levelState(sheet, l).itemCharges || []) {
        const r = runs[ch.id] && runs[ch.id][runs[ch.id].length - 1];
        if (r && r.maxLevel === l - 1) r.maxLevel = l; else (runs[ch.id] = runs[ch.id] || []).push({ ch, minLevel: l, maxLevel: l });
      }
      const own = new Set((sheet.spells || []).map(x => (typeof x === "string" ? x : x.id)));
      const refs = [];
      for (const run of Object.values(runs).flat()) for (const sp of run.ch.it.charges.spells || []) {
        const base = sp.level || (lib[sp.id] || simLib[sp.id] || {}).level || 1;
        for (let lv = base; lv <= (sp.upTo || base); lv++) {
          const cost = sp.cost + (lv - base);
          refs.push(Object.assign({ id: sp.id, cost: { [run.ch.key]: cost }, castLevel: lv, via: run.ch.it.name, source: "item", noOpener: true, minLevel: run.minLevel },
            run.maxLevel < top ? { maxLevel: run.maxLevel } : {}, run.ch.it.charges.dc ? { dc: run.ch.it.charges.dc } : {}));
          if (simLib[sp.id] && !own.has(sp.id) && lv === base) build.featureUses = Object.assign({}, build.featureUses, { [sp.id]: { resource: run.ch.key, amount: cost } });
        }
      }
      if (refs.length) build.spells = (build.spells || []).concat(refs);
    }
    if (sheet.defence) mergeDefence(build.defence, sheet.defence);
    if (sheet.saveBonus) for (const ab of ABILS) build.defence.saves[ab] = `{sv_${ab} + ${sheet.saveBonus}}`;
    if (sheet.alwaysReckless) delete build.recklessChoice;
    // A steed's creature type (Find Steed: Celestial, Fey or Fiend; sheet steedType, Celestial by default): Aura of Hate reaches a Fiend (Import P 3e).
    for (const bd of build.bodies || []) if (bd.id === "steed") bd.ctype = sheet.steedType || "celestial";
    // World of Warcraft (Import P 3f).
    const kW = levelState(sheet, maxLevelOf(sheet)), lvW = (c, l) => reach(sheet, c, l);
    // Holy Nova (3f-5 S1): each party member on its line regains 3d6 (+ 1d6 a slot level above 4) when it's cast.
    const novaRef = (build.spells || []).find(r => r.id === "holyNova");
    if (novaRef) for (let L = 4; L <= 9; L++) build.onTurn = (build.onTurn || []).concat({ match: `Holy Nova (L${L}`, name: "Holy Nova (healing)", heal: `${L - 1}d6`, healBand: true, minLevel: novaRef.minLevel || 1 });
    // Combustion (3f-5 S4): immune to fire while it burns.
    if ((build.spells || []).some(r => r.id === "combustion")) {
      build.defence.buffImmune = Object.assign({}, build.defence.buffImmune, { "gen:combustion": ["fire"] });
      // Its 3d8 on the creatures next to it at the end of each of its turns while it burns.
      build.auraTurn = (build.auraTurn || []).concat({ name: "Combustion", dmg: "3d8", dmgType: "fire", whileBuff: "gen:combustion", near: true });
    }
    // Self heals and temporary HP of WoW spells (Import P 3f-5 fixes): Consume Soul (half the force dealt), Leeching Strike (3d4).
    const has3f = id => (build.spells || []).find(r => r.id === id);
    if (has3f("consumeSoul")) build.onTurn = (build.onTurn || []).concat({ match: "Consume Soul", name: "Consume Soul (temporary HP)", temp: "4", minLevel: has3f("consumeSoul").minLevel || 1 });
    if (has3f("leechingStrike")) build.selfHeals = (build.selfHeals || []).concat({ name: "Leeching Strike", match: "Leeching Strike", hit: true, amount: "3d4", minLevel: has3f("leechingStrike").minLevel || 1 });
    // Metamorphosis's form (sheet metamorphosisForm, Havoc by default): Vengeance + 2 AC while it's up (the spell's Havoc dice off: stepAt).
    if (has3f("metamorphosis") && sheet.metamorphosisForm === "vengeance") build.defence.buffAc = Object.assign({}, build.defence.buffAc, { "gen:metamorphosis": "2" });
    if (kW.dk) build.creatureType = "undead";   // A6: no other effect
    // Pact of the Legion's Fel Imp (3f-3): a body there from the fight's start (Find Familiar cast before), back with its Magic action.
    if (kW.n.warlock >= 1 && invoc(sheet, "pactOfTheLegion")) {
      build.support = (build.support || []).concat({ id: "felImpPrecast", name: "Fel Imp out before combat", default: true });
      build.bodies = (build.bodies || []).concat({ id: "felImp", name: "Fel Imp", tag: "felImp", precast: "felImpPrecast", position: "back", ac: 13, hp: 21, ctype: "fiend",
        saves: { str: -2, dex: 3, con: 1, int: 0, wis: 1, cha: 2 }, resist: ["cold"], immune: ["fire", "poison"], summon: { slot: 1 }, minLevel: lvW("warlock", 1),
        maxLevel: sheet.legionFamiliar === "voidwalker" && invoc(sheet, "callOfTheVoid") ? lvW("warlock", 5) - 1 : undefined });
      if (sheet.legionFamiliar === "voidwalker" && invoc(sheet, "callOfTheVoid")) build.selfHeals = (build.selfHeals || []).concat({ name: "Consuming Shadows", match: "Voidwalker", hit: true, body: "voidwalker", bodyOnly: true, amount: "3", minLevel: lvW("warlock", 5) });
      if (sheet.legionFamiliar === "voidwalker" && invoc(sheet, "callOfTheVoid")) build.bodies.push({ id: "voidwalker", name: "Voidwalker", tag: "voidwalker", precast: "felImpPrecast", position: "front", ac: 16, hp: 38, ctype: "fiend", taunt: true,
        saves: { str: 4, dex: 0, con: 1, int: -1, wis: 1, cha: 2 }, resist: ["poison"], immune: ["necrotic"], summon: { slot: 1 }, minLevel: lvW("warlock", 5) });
    }
    // Expendable Minions (Warlock 9): Warlock level + CHA HP when its familiar or summon drops.
    if (kW.n.warlock >= 9 && invoc(sheet, "expendableMinions")) build.expendableMinions = { amount: "{warlock + cha}", minLevel: lvW("warlock", 9) };
    // Tremor Totem (B9): it and the allies within 30 feet immune to Charmed and Frightened while the totem stands (taken as the fight).
    // Planted with round 2's bonus action (round 1's is Rage): from round 2.
    if (sheet.totems && kW.n.barbarian >= 3) build.defence.auraImmune = [].concat(build.defence.auraImmune || [], { name: "Tremor Totem", conditions: ["charmed", "frightened"], otherShare: 1, fromRound: 2, minLevel: lvW("barbarian", 3) });
    // Death Coil's healing (B1): an Undead ally (another Death Knight) regains the roll (+ Paladin level at 14), once a day, a bonus action.
    if (kW.dk) build.heals = (build.heals || []).concat({ id: "deathCoilHeal", name: "Death Coil (healing an Undead ally)", uses: 1, dice: `{Math.max(1, cha)}d8+{paladin >= 14 ? paladin : 0}`,
      bonusAction: true, targets: "ally", onlyTypes: ["undead"], minLevel: lvW("paladin", 1) });
    // Pet Specialization (B10): the beast's once-a-day spell on the Hunter (the beast's concentration); Tenacity's beast + Ranger level HP.
    if (kW.n.ranger >= 6 && kW.sub.ranger === "beastMaster" && ["cunning", "ferocity", "tenacity"].includes(sheet.petSpec)) {
      const id = { cunning: "petFreedom", ferocity: "petHaste", tenacity: "petStoneskin" }[sheet.petSpec];
      // Ferocity: when the Bloodied beast hits with Beast's Strike, it and the Hunter regain WIS HP.
      if (sheet.petSpec === "ferocity") build.selfHeals = (build.selfHeals || []).concat({ name: "Ferocity", match: "Beast's Strike", hit: true, body: "beast", amount: "{Math.max(1, wis)}", minLevel: lvW("ranger", 6) });
      build.spells = (build.spells || []).concat({ id, minLevel: lvW("ranger", 6) });
      build.featureUses = Object.assign({}, build.featureUses, { [id]: { resource: "petSpec" } });
      if (sheet.petSpec === "tenacity") for (const bd of build.bodies || []) if (bd.id === "beast") bd.hp = `{(${String(bd.hp).replace(/^\{|\}$/g, "")}) + (ranger >= 6 ? ranger : 0)}`;
    }
    return build;
  }

  function describe(sheet0) {
    const sheet = gearAt(sheet0, maxLevelOf(sheet0)), taken = takenAt(sheet), n = countsAt(taken, maxLevelOf(sheet));
    const cls = CLASS_IDS.filter(c => n[c]).sort((a, b) => n[b] - n[a]).map(c => `${CLASSES[c].name} ${n[c]}`).join(" / ");
    const w = WEAPONS[sheet.weapon || "unarmed"];
    return `${cls}, ${w ? w.name : sheet.weapon}${sheet.shield ? " and shield" : ""}`;
  }
  function templateNotes(sheet, k) {
    const out = [sheet.useFeats ? "Built from a sheet by the class templates, feats counted (Phase C)." : "Built from a sheet by the class templates (2024 base classes and subclasses; feats aren't counted on this sheet)."];
    if (k.reckless) out.push("Reckless Attack: on every turn here (Advantage on its Strength attacks); the party simulator chooses each turn whether to use it, by what the fight scores (enemies attack it with Advantage while it does).");
    if (k.n.rogue >= 1) out.push("Sneak Attack needs Advantage or an ally next to the target: in the party simulator, taken as there whenever someone else in the party fights on the front line.");
    return out;
  }

  // ---------- the build check ----------
  // Findings: { level: "error" | "warn" | "info", area, text }.
  const POINT_COST = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
  const STANDARD = [15, 14, 13, 12, 10, 8];
  // Whether the level 1 scores come from point buy or the standard array plus a 2024 background
  // (+2 / +1, or +1 to three).
  // prefer: the sheet's declared method, returned when the scores fit it (the standard array is also a legal point buy).
  function abilityOrigin(scores, prefer) {
    const base = ABILS.map(a => scores[a]);
    const tries = [[]];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if (i !== j) tries.push([[i, 2], [j, 1]]);
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) for (let l = j + 1; l < 6; l++) tries.push([[i, 1], [j, 1], [l, 1]]);
    let first = null;
    for (const t of tries) {
      const b = base.slice();
      for (const [i, v] of t) b[i] -= v;
      const fits = [];
      if (b.every(x => POINT_COST[x] !== undefined) && b.reduce((s, x) => s + POINT_COST[x], 0) <= 27) fits.push("pointBuy");
      if (b.slice().sort((x, y) => y - x).join() === STANDARD.join()) fits.push("standardArray");
      if (prefer && fits.includes(prefer)) return prefer;
      if (!first && fits.length) first = fits[0];
    }
    return first;
  }
  // k.extraTraining { weapons: "martial" | [weapon names], armor: [types], shield }: training a subclass
  // gives (College of Valor's Martial Training, College of Swords' Bonus Proficiencies).
  const WEAPON_TRAINING = (k, w) => {
    if (w.cat === "unarmed" || w.cat === "simple" || w.cat === "natural") return true;
    if (k.blade) return true;
    const xt = (k.extraTraining || {}).weapons;
    if (xt && (xt === "martial" ? w.cat === "martial" : xt.includes(w.name))) return true;
    const martialFrom = CLASS_IDS.filter(c => k.n[c] >= 1 && (CLASSES[c].weapons === "martial" || (CLASSES[c].multi || {}).weapons === "martial"));
    if (martialFrom.length) return true;
    if (k.n.rogue >= 1 && (w.props.includes("finesse") || w.props.includes("light"))) return true;
    if (k.n.monk >= 1 && w.props.includes("light") && !w.props.includes("ranged")) return true;
    return false;
  };

  // Feats on a useFeats sheet: known, right category, prerequisites at the level taken (any one library
  // entry is enough), repeats, the half-feat's +1. Uses scores from before the level.
  function featMeets(sheet, id, l, p) {
    const sc = scoresAt(sheet, l - 1), k = levelState(sheet, l), before = featsAt(sheet, l - 1).map(f => f.id);
    if (p.level && l < p.level) return false;
    if (p.ability && !p.ability.some(a => Object.entries(a).every(([ab, v]) => sc[ab] >= v))) return false;
    if (p.spellcasting2020 && !casterOf(k).length) return false;
    if (p.feat && !p.feat.some(x => before.includes(x))) return false;
    for (const pr of p.proficiency || []) {
      const xt = k.extraTraining || {}, cl = CLASSES[k.first];
      const armor = t => cl.armor.includes(t) || (xt.armor || []).includes(t) || CLASS_IDS.some(c => c !== k.first && k.n[c] >= 1 && (CLASSES[c].multi.armor || []).includes(t));
      if (pr.armor === "shield" ? !(cl.shield || xt.shield || CLASS_IDS.some(c => c !== k.first && k.n[c] >= 1 && CLASSES[c].multi.shield)) : pr.armor && !armor(pr.armor)) return false;
      if (pr.weaponGroup === "martial" && !WEAPON_TRAINING(k, { cat: "martial", props: [] })) return false;
    }
    if (p.feature) {
      const spell = casterOf(k).length > 0;
      if (!p.feature.some(f => (f === "Fighting Style" ? k.n.fighter >= 1 || k.n.paladin >= 2 || k.n.ranger >= 2 || !!(k.extraStyle || []).length : spell))) return false;
    }
    if (p.race) {
      // Orcish Fury names the Half-Orc: open to the Orc (Adam, 30 Oct 2026). Half-Elf isn't an XPHB species.
      const sp = sheet.species || {}, name = String(sp.name || "").toLowerCase();
      if (!p.race.some(r => (r.name === name || (r.name === "half-orc" && name === "orc")) && (!r.subrace || r.subrace === sp.lineage) || (r.name === "small race" && sp.size === "small"))) return false;
    }
    return true;
  }
  function checkFeats(sheet, top, taken, add) {
    const D = (typeof window !== "undefined" && window.DPR_FEATS) || {};
    const origin = [].concat(sheet.originFeat || []), human = (sheet.species || {}).name === "Human";
    if (origin.length > (human ? 2 : 1)) add("error", "Feats", `${origin.length} Origin feats; ${human ? "a Human has 2" : "one, or two for a Human"}.`);
    for (const id of origin) {
      if (!D[id]) add("error", "Feats", `Origin feat "${id}": not in the library.`);
      // Dragonmark (D) and Dark Gift (DG) feats take the Origin feat's place (Eberron's backgrounds, Ravenloft's Dark Gifts; Import P 3b).
      // An older book's feat that comes with a background (Squire of Solamnia, Initiate of High Sorcery, Strike of the Giants, Rune Shaper;
      // Import P 3c) takes that place too.
      else if (!["O", "D", "DG"].includes(D[id].category) && !(D[id].prereq || []).some(p => p.background)) add("error", "Feats", `${D[id].name} isn't an Origin feat.`);
    }
    // Lessons of the First Ones: each feat of invocationFeats is an Origin feat, and the sheet has the invocation (once a feat: it's repeatable).
    const lessons = [].concat(sheet.invocationFeats || []).map(x => (typeof x === "string" ? x : x.id));
    if (lessons.length && !has(sheet.invocations, "lessonsOfTheFirstOnes")) add("error", "Feats", `invocationFeats lists ${lessons.length} feat${lessons.length > 1 ? "s" : ""}; the sheet hasn't the Lessons of the First Ones invocation.`);
    for (const id of lessons) {
      if (!D[id]) add("error", "Feats", `Lessons of the First Ones: "${id}": not in the library.`);
      else if (D[id].category !== "O") add("error", "Feats", `Lessons of the First Ones: ${D[id].name} isn't an Origin feat.`);
    }
    // Taken without its feat chosen (builder review, 4 Dec 2026): the invocation then gives nothing here.
    const lessonsTaken = [].concat(sheet.invocations || []).filter(x => x === "lessonsOfTheFirstOnes").length;
    if (lessonsTaken > lessons.length) add("warn", "Feats", `Lessons of the First Ones: taken ${lessonsTaken === 1 ? "once" : `${lessonsTaken} times`}, ${lessons.length ? `${lessons.length} Origin feat${lessons.length > 1 ? "s" : ""}` : "no Origin feat"} chosen: it gives nothing without one.`);
    if (new Set(lessons).size < lessons.length) add("error", "Feats", "Lessons of the First Ones: each copy takes a different Origin feat.");
    const all = origin.map(id => ({ id, l: 1 })).concat(lessons.map(id => ({ id, l: reach(sheet, "warlock", 2) })));
    for (const key of Object.keys(sheet.asi || {})) { const a = asiAt(sheet, Number(key)); if (a.feat) all.push({ id: a.feat, l: Number(key), a }); }
    for (const { id, l, a } of all) {
      const d = D[id];
      if (!d) { if (a) add("error", "Feats", `Level ${l}: "${id}": not in the library.`); continue; }
      if (a) {
        // A Fighting Style feat (2024): the prerequisite below checks the Fighting Style feature; the style itself is read from fightingStyle.
        if ((d.category === "FS" || d.category === "FS:P" || d.category === "FS:R") && !styles(sheet).includes(id)) add("error", "Feats", `Level ${l}: ${d.name} is a Fighting Style feat: add "${id}" to fightingStyle as well.`);
        // The library's entries are alternatives; a level given in only some of them applies to all, as
        // the printed text reads (Purple Dragon Commandant: "Level 4+, Purple Dragon Rook or Martial Weapon
        // Proficiency"; Spellfire Adept likewise). Every other feat with several entries gives the level in each.
        const minLevel = Math.max(0, ...d.prereq.map(p => p.level || 0));
        if (d.prereq.length && !d.prereq.some(p => featMeets(sheet, id, l, Object.assign({}, p, minLevel ? { level: minLevel } : {})))) add("error", "Feats", `Level ${l}: ${d.name}: prerequisite not met.`);
        const inc = Object.keys(a.abilities);
        if (d.ability.length && inc.length !== 1) add("warn", "Feats", `Level ${l}: ${d.name} gives +1 to ${d.ability.map(x => x.toUpperCase()).join(" or ")}; the sheet takes ${inc.length ? "more" : "none"}.`);
        for (const ab of inc) if (!d.ability.includes(ab)) add("error", "Feats", `Level ${l}: ${d.name} can't raise ${ab.toUpperCase()}.`);
      }
      if (!d.repeatable && all.filter(x => x.id === id).length > 1) add("error", "Feats", `${d.name} isn't repeatable.`);
      const h = FEATS()[id];
      add("info", "Feats", `Level ${l}: ${d.name}${!h ? ": not modelled yet" : h.skip ? ": no combat effect in the model" : ""}.`);
    }
  }

  // Custom content: every entry is well formed, and everything the add-on block adds is on the list.
  function checkCustom(sheet, top, add) {
    const list = sheet.custom || [], names = new Set(list.map(e => e.name));
    for (const e of list) {
      if (!["gm", "thirdParty", "notInLibrary", "otherBook"].includes(e.kind)) add("error", "Custom", `${e.name}: kind "${e.kind}" isn't gm, thirdParty, notInLibrary or otherBook.`);
      if (!["full", "part", "none", "noEffect"].includes(e.status)) add("error", "Custom", `${e.name}: status "${e.status}" isn't full, part, none or noEffect.`);
      if (!e.from) add("error", "Custom", `${e.name}: no source.`);
      if ((e.status === "part" || e.status === "none") && !e.note) add("error", "Custom", `${e.name}: ${e.status === "part" ? "partly modelled" : "not modelled"}, and the note doesn't say why.`);
    }
    // Items: known ids, and no code on the sheet itself, so it can be saved as plain data.
    for (const id of sheet.items || []) if (!library()[id]) add("error", "Custom", `Item "${id}": not in the custom library.`);
    for (const [key, v] of Object.entries(sheet)) if (typeof v === "function") add("error", "Custom", `${key}: a sheet can't hold code. Add it to the custom library.`);
    for (const it of itemsOf(sheet)) names.add(it.name);
    for (const r of sheet.spells || []) if (r.custom && !names.has(r.custom)) add("error", "Custom", `${r.id}: labelled "${r.custom}", which isn't on the custom list.`);
  }
  // Sheet numbers: what the sheet prints, against what the build computes at that level.
  function checkExpected(sheet, add) {
    if (sheet.levelFrom && !(sheet.expect || {})[sheet.levelFrom]) add("error", "Sheet numbers", `Level ${sheet.levelFrom} is the sheet's level, and expect has no numbers for it.`);
    if (!sheet.expect || typeof DPR === "undefined") return;
    const build = expand(sheet);
    for (const [key, e] of Object.entries(sheet.expect)) {
      const L = Number(key), st = DPR.buildAtLevel(build, L), num = x => Number(DPR.fill(x, st.vars));
      const same = (what, got, want) => { if (want !== undefined && got !== want) add("error", "Sheet numbers", `Level ${L}: ${what} is ${got}, the sheet says ${want}.`); };
      same("AC", num(build.defence.ac), e.ac);
      same("HP", num(build.defence.hp), e.hp);
      same("Initiative", num(build.defence.init), e.init);
      for (const ab of ABILS) same(`${ab.toUpperCase()} save`, num(build.defence.saves[ab]), (e.saves || {})[ab]);
      if (e.toHit !== undefined) {
        const atk = st.options.flatMap(o => o.components || []).find(c => c.type === "attack" && c.tag === "weapon");
        same("Weapon to hit", atk ? num(atk.toHit) : NaN, e.toHit);
      }
      same("Spell DC", st.vars.dc, e.dc);
      (e.slots || []).forEach((n, i) => same(`Level ${i + 1} slots`, (st.pools[`slot${i + 1}`] || { max: 0 }).max, n));
      if (e.pact) same(`Pact slots at level ${e.pact[0]}`, (st.pools[`pact${e.pact[0]}`] || { max: 0 }).max, e.pact[1]);
    }
  }

  // The sub-choices a level has (builds/choices.js): each row that applies, with how many picks.
  function choicesAt(sheet, L) {
    const k = levelState(resolved(sheet), L);
    const applies = a => (a.feat ? k.feats.some(f => f.id === a.feat) : k.n[a.class] >= (a.level || 1) && (!a.sub || k.sub[a.class] === a.sub));
    return ((typeof window !== "undefined" && window.DPR_CHOICES) || []).filter(row => [].concat(row.at).some(applies) && (!row.book || bookOn(sheet, row.book) || sheet[row.field] !== undefined)).map(row => {
      const a = [].concat(row.at).find(applies), n = a.class ? k.n[a.class] : 0;
      return Object.assign({}, row, { picks: row.count ? row.count.filter(([l]) => l <= n).pop()[1] : row.picks || 1 });
    });
  }
  // Picks that aren't options, or too many of them. Warnings only: a sheet's GM rulings win. Unset choices use their default.
  function checkChoices(sheet, top, add) {
    const AREA = { fightingStyle: "Equipment" }, LABEL = { fightingStyle: "Fighting Style", invocations: "Invocation", metamagic: "Metamagic" };
    for (const row of (typeof window !== "undefined" && window.DPR_CHOICES) || []) {
      for (const v of [].concat(sheet[row.field] === undefined ? [] : sheet[row.field])) {
        if (row.spells) continue;
        const opt = row.options.find(o => o.id === v);
        if (!opt) add("warn", AREA[row.field] || "Features", `${row.name}: "${v}" isn't an option.`);
        else if (!opt.modelled) add("info", AREA[row.field] || "Features", `${LABEL[row.field] || row.name} "${v}": not modelled.`);
      }
    }
    for (const row of choicesAt(sheet, top)) {
      const picked = [].concat(sheet[row.field] === undefined ? [] : sheet[row.field]).length;
      if (row.count && row.countCheck !== false && picked > row.picks) add("warn", "Features", `${row.name}: ${picked} picked; ${row.picks} at this level.`);
    }
  }

  // Who can take which spell at level L, for the build check and the builder. One row per casting class, with the lists it draws on:
  // its own; a third caster and Arcana Domain the Wizard's; a subclass's expanded lists. cap is the highest level that class reaches
  // alone, because a multiclass prepares each class's spells as if single-classed. given: spells a subclass supplies, whatever their class.
  function spellAccess(sheet, L) {
    const k = levelState(sheet, L), subsLib = (typeof window !== "undefined" && window.DPR_SUBCLASSES) || {}, counts = (typeof window !== "undefined" && window.DPR_SPELL_COUNTS) || {};
    const subOf = c => subsLib[`${c}:${k.sub[c]}`] || {}, given = new Set(), prepared = new Set();
    for (const c of Object.keys(k.sub)) {
      const d = subOf(c);
      for (const [cl, ids] of Object.entries(subSpells(d, sheet))) for (const id of ids) { given.add(id); if (k.n[c] >= Number(cl)) prepared.add(id); }
      for (const id of d.expanded || []) given.add(id);
    }
    // A feat's spells (Import P 3b, D2): the Marks' Spells of the Mark join the lists it can prepare from; the Adepts' are always prepared.
    for (const f of k.feats || []) {
      const fs = (((typeof window !== "undefined" && window.DPR_FEATS) || {})[f.id] || {}).spells || {};
      for (const ids of Object.values(fs.expanded || {})) ids.forEach(id => given.add(id));
      for (const ids of Object.values(fs.prepared || {})) ids.forEach(id => { given.add(id); prepared.add(id); });
    }
    const rows = CLASS_IDS.filter(c => k.n[c] >= 1 && (CLASSES[c].caster || (k.third || {})[c])).map(c => {
      const alone = { n: Object.fromEntries(CLASS_IDS.map(x => [x, x === c ? k.n[c] : 0])), third: (k.third || {})[c] ? { [c]: k.third[c] } : {} }, d = subOf(c);
      const v = variantOf(sheet, c);   // a hero class's own list (3f A2)
      const lists = new Set((k.third || {})[c] ? [(k.thirdList || {})[c] || "wizard"] : [v ? VARIANTS[v].list : c]);
      for (const x of d.expandedClasses || []) lists.add(x);
      if (c === "cleric" && k.sub.cleric === "arcana") lists.add("wizard");
      // Bard 10, Magical Secrets. k.anyList: Lore's Magical Discoveries. k.extraCantrips: Moon's Primal Lore, Druid cantrips.
      if (c === "bard" && k.n.bard >= 10) ["cleric", "druid", "wizard"].forEach(x => lists.add(x));
      const t = counts[c] || {};
      return { cls: c, name: v ? VARIANTS[v].name : CLASSES[c].name, lists: [...lists], any: !!(k.anyList && c === "bard"), cantripLists: [...lists].concat(k.extraCantrips || []), extra: new Set(Object.values(d.spells || {}).flat().concat(d.expanded || [])), cap: maxSlotOf(alone),
        arcanum: c === "warlock" ? (k.n.warlock >= 17 ? 9 : k.n.warlock >= 15 ? 8 : k.n.warlock >= 13 ? 7 : k.n.warlock >= 11 ? 6 : 0) : 0,
        preparedLimit: (t.prepared || [])[k.n[c] - 1] || 0, cantripLimit: (t.cantrips || [])[k.n[c] - 1] || 0 };
    });
    return { rows, given, prepared };
  }
  function onSpellList(row, id, g) { return row.any || row.extra.has(id) || (g.classes || []).some(c => (g.level === 0 ? row.cantripLists : row.lists).includes(c)); }
  // The rows that can take a spell now: on the list, with a cantrip allowance or a high enough slot (or a Mystic Arcanum).
  function spellFits(access, id) {
    const g = ((typeof window !== "undefined" && window.DPR_SPELLS) || {})[id];
    if (!g) return [];
    return access.rows.filter(row => onSpellList(row, id, g) && (g.level === 0 ? row.cantripLimit > 0 : g.level <= Math.max(row.cap, row.arcanum)));
  }
  // Spells against each class's limits at level L. Spells from feats, items, species, Seats and Armas don't count, nor do a subclass's,
  // nor a Mystic Arcanum. A spell on two lists goes to the class with the most room; one no class can take isn't counted here.
  function spellTally(sheet, L) {
    const access = spellAccess(sheet, L), lib = (typeof window !== "undefined" && window.DPR_SPELLS) || {};
    const rows = access.rows.map(row => ({ cls: row.cls, name: row.name, cantrips: 0, spells: 0, cantripLimit: row.cantripLimit, preparedLimit: row.preparedLimit }));
    const want = (sheet.spells || []).map(r => (typeof r === "string" ? { id: r } : r))
      .filter(r => !r.source && !r.seat && !r.arma && !r.arcanum && !r.custom && (r.minLevel || 0) <= L && (!r.maxLevel || r.maxLevel >= L) && !access.prepared.has(r.id) && lib[r.id])   // maxLevel: swapped out after it (package 6)
      .map(r => ({ kind: lib[r.id].level === 0 ? "cantrips" : "spells", fits: spellFits(access, r.id).map(row => rows.find(x => x.cls === row.cls)) }))
      .filter(w => w.fits.length).sort((a, b) => a.fits.length - b.fits.length);
    const room = (row, kind) => (kind === "cantrips" ? row.cantripLimit - row.cantrips : row.preparedLimit - row.spells);
    for (const w of want) w.fits.reduce((a, b) => (room(b, w.kind) > room(a, w.kind) ? b : a))[w.kind]++;
    return { rows, over: rows.reduce((s, r) => s + Math.max(0, r.cantrips - r.cantripLimit) + Math.max(0, r.spells - r.preparedLimit), 0) };
  }

  // Books (the builder's tick boxes, Adam 24 Nov 2026): the official books with content in the library, newest-printing rules
  // apart. The PHB 2024 is always on (the base classes and the species are its). A source not listed (the "PL" playtest,
  // homebrew) is never offered. sheet.booksOff: the books turned off, so a book added later starts on.
  const BOOKS = [["XPHB", "Player's Handbook (2024)"], ["XDMG", "Dungeon Master's Guide (2024)"], ["XGE", "Xanathar's Guide to Everything"], ["TCE", "Tasha's Cauldron of Everything"],
    ["FTD", "Fizban's Treasury of Dragons"], ["SCAG", "Sword Coast Adventurer's Guide"], ["EGW", "Explorer's Guide to Wildemount"], ["AI", "Acquisitions Incorporated"],
    ["SCC", "Strixhaven: A Curriculum of Chaos"], ["FRHoF", "Forgotten Realms: Heroes of Faerûn"], ["ABH", "Astarion's Book of Hungers"], ["LFL", "Lorwyn: First Light"],
    ["EFA", "Eberron: Forge of the Artificer"], ["RHW", "Ravenloft: The Horrors Within"], ["AU", "Arcana Unleashed"],
    ["MPMM", "Mordenkainen Presents: Monsters of the Multiverse"],
    // Import P (Adam, 6 Dec 2026, OPEN_QUESTIONS.md B1-B6): the 2014 core books for what the 2024 ones never reprinted (B1), and
    // the other official books with player content. The setting books new here start off (B2: sheet.booksOn turns one on); the
    // books listed before keep starting on, so no sheet changes.
    ["PHB", "Player's Handbook (2014)"], ["DMG", "Dungeon Master's Guide (2014)"], ["BGG", "Bigby Presents: Glory of the Giants"], ["BMT", "The Book of Many Things"],
    ["VRGR", "Van Richten's Guide to Ravenloft"], ["MTF", "Mordenkainen's Tome of Foes"],
    ["DSotDQ", "Dragonlance: Shadow of the Dragon Queen", true], ["SatO", "Sigil and the Outlands", true], ["ERLW", "Eberron: Rising from the Last War", true],
    ["GGR", "Guildmasters' Guide to Ravnica", true], ["MOT", "Mythic Odysseys of Theros", true], ["AAG", "Astral Adventurer's Guide", true],
    ["LLK", "Lost Laboratory of Kwalish", true], ["IDRotF", "Icewind Dale: Rime of the Frostmaiden", true], ["AitFR-AVT", "Adventures in the Forgotten Realms: A Verdant Tomb", true],
    ["WoW", "World of Warcraft", true]].map(([code, name, offByDefault]) => ({ code, name, locked: code === "XPHB", offByDefault: !!offByDefault }));
  const BOOK_NAME = Object.fromEntries(BOOKS.map(b => [b.code, b.name]));
  const OFF_BY_DEFAULT = new Set(BOOKS.filter(b => b.offByDefault).map(b => b.code));
  const bookOn = (sheet, code) => !!BOOK_NAME[code] && (code === "XPHB" || (OFF_BY_DEFAULT.has(code) ? ((sheet || {}).booksOn || []).includes(code) : !((sheet || {}).booksOff || []).includes(code)));
  // The book a piece of content comes from: kind spell | subclass ("cls:key") | feat | background | species. Hand-written spells
  // with no library entry and the species (all PHB 2024 here) count as the PHB.
  function sourceOf(kind, id) {
    const w = typeof window !== "undefined" ? window : {};
    if (kind === "species") return (SPECIES()[id] || {}).source || "XPHB";   // import C2: species outside the PHB carry their book
    const d = kind === "item" ? ITEMS[id] && { source: ITEMS[id].src } : kind === "spell" ? (w.DPR_SPELLS || {})[id] : kind === "subclass" ? (w.DPR_SUBCLASSES || {})[id] : kind === "feat" ? (w.DPR_FEATS || {})[id] : kind === "background" ? (w.DPR_BACKGROUNDS || {})[id] : null;
    return (d && d.source) || "XPHB";
  }
  // What a sheet takes from each book: { code: [names] }. Custom content (items, Seats and Armas, custom spells) is apart from the books.
  function booksUsed(sheet) {
    const w = typeof window !== "undefined" ? window : {}, out = {};
    const put = (kind, id, name) => { const c = sourceOf(kind, id); (out[c] = out[c] || []).includes(name) || out[c].push(name); };
    put("species", (sheet.species || {}).name || "", (sheet.species || {}).name || "species");
    for (const v of Object.values(sheet.classes || {})) { const key = String(v).includes(":") ? String(v) : ""; if (key) put("subclass", key, ((w.DPR_SUBCLASSES || {})[key] || {}).name || key); }
    const feats = [].concat(sheet.originFeat || []).concat(Object.values(sheet.asi || {}).map(a => (typeof a === "string" ? a : (a || {}).feat)).filter(Boolean));
    for (const id of feats) put("feat", id, ((w.DPR_FEATS || {})[id] || {}).name || id);
    if (sheet.background && sheet.background.id) put("background", sheet.background.id, ((w.DPR_BACKGROUNDS || {})[sheet.background.id] || {}).name || sheet.background.id);
    const spells = (sheet.spells || []).map(r => (typeof r === "string" ? { id: r } : r)).filter(r => !r.seat && !r.arma && !r.custom && r.source !== "item");
    for (const r of sheet.itemProgression || []) if (ITEMS[r.item]) put("item", r.item, ITEMS[r.item].name);
    for (const id of spells.map(r => r.id).concat(sheet.spellMastery || [], sheet.signatureSpells || [])) put("spell", id, ((w.DPR_SPELLS || {})[id] || (w.SIM && w.SIM.SPELLS || {})[id] || {}).name || id);
    // World of Warcraft's class pieces (Import P 3f): the hero classes and the sheet options.
    const wow = name => (out.WoW = out.WoW || []).includes(name) || out.WoW.push(name);
    for (const v of Object.values(sheet.classVariant || {})) if (VARIANTS[v]) wow(VARIANTS[v].name);
    if (sheet.totems) wow("Totems");
    if (sheet.petSpec) wow("Pet Specialization");
    if (sheet.evokerSpells) wow("Evoker Spells");
    if (sheet.steedType === "undead") wow("Undead steed");
    if (styles(sheet).includes("voidWarrior")) wow("Void Warrior");
    const wc = (typeof window !== "undefined" && window.DPR_WOW_CHOICES) || new Set();
    for (const id of [].concat(sheet.invocations || [], sheet.maneuvers || [])) if (wc.has(id)) wow(id.replace(/([A-Z])/g, " $1").replace(/^./, c => c.toUpperCase()));
    return out;
  }

  // The item table (point 7): unknown items; rarity above the DMG tier's (rare in 1–4, very rare in 5–10, legendary from 11);
  // more attuned items than the limit; items that do nothing for this character. Warnings: they never block saving.
  const TIER_MAX = L => (L <= 4 ? "rare" : L <= 10 ? "very rare" : "legendary");
  function checkItems(sheet, top, add) {
    const rows = sheet.itemProgression || [];
    for (const r of rows) {
      const it = ITEMS[r.item];
      if (!r.item) continue;   // a row added in the builder, not chosen yet
      if (!it && !library()[r.item]) { add("error", "Equipment", `Item table: "${r.item}" isn't in the item list or the custom library.`); continue; }
      if (!it) continue;
      const from = r.from || 1;
      if (RARITY.indexOf(it.rarity) > RARITY.indexOf(TIER_MAX(from))) add("warn", "Equipment", `${it.name} (${it.rarity}) at level ${from}: the DMG's items for levels ${from <= 4 ? "1–4 go up to rare" : "5–10 go up to very rare"}.`);
      const k = levelState(sheet, Math.min(top, Math.max(from, 1)));
      if (!itemWorks(it, k)) add("warn", "Equipment", `${it.name} from level ${from}: no effect for this character (${Array.isArray(it.attune) ? `attunement by a ${it.attune.join(" or ")}` : it.attune === "caster" ? "attunement by a spellcaster" : { armor: "needs armour worn", shield: "needs a shield", noShield: "only without a shield", unarmored: "only without armour or a shield", bow: "needs a bow", melee: "needs a melee weapon", vorpal: "needs a glaive, greatsword, longsword or scimitar", dagger: "needs a dagger", quarterstaff: "needs a quarterstaff" }[it.needs] || "not usable"}).`);
      if (it.note) add("info", "Equipment", `${it.name}: ${it.note}.`);
    }
    const over = [];
    for (let l = 1; l <= top; l++) if (rows.length && itemRowsAt(sheet, l, levelState(sheet, l).n).over > 0) over.push(l);
    if (over.length) add("warn", "Equipment", `More attuned items than attunement allows at level${over.length > 1 ? "s" : ""} ${over[0]}${over.length > 1 ? `–${over[over.length - 1]}` : ""}: only the rarest count.`);
  }

  // "Fill from the guides" (point 7; Adam 24 Nov 2026): a party of four, so a quarter of the 2024 DMG's Magic Items Awarded by Level,
  // uncommon and above, rounded on the running total (levels 1–4: 1 uncommon; 5–10: 4 uncommon, 2 rare; 11–16: 2 uncommon, 3 rare,
  // 2 very rare, 1 legendary; 17–20: 1 rare, 3 very rare, 2 legendary), spread through each tier, rarest first in each tier's picks.
  // The order: the class's published list (data/item_guides.md: Runic Dice's "Best Magic Items for <class>"), items the engines
  // can't count left out; then FALLBACK (no guide: marked). A family's later item replaces the earlier (a +2 weapon the +1).
  const ITEM_TIERS = [{ from: 1, to: 4, uncommon: 1 }, { from: 5, to: 10, uncommon: 4, rare: 2 }, { from: 11, to: 16, uncommon: 2, rare: 3, "very rare": 2, legendary: 1 }, { from: 17, to: 20, rare: 1, "very rare": 3, legendary: 2 }];
  const ITEM_GUIDES = {
    barbarian: ["belt", "amuletOfHealth", "bracersOfDefense", "manualBodilyHealth", "manualGainfulExercise", "weapon"],
    fighter: ["bracersOfArchery", "cloakOfProtection", "animatedShield", "belt", "gauntletsOfOgrePower", "manualBodilyHealth", "manualGainfulExercise", "vorpalSword", "armor"],
    paladin: ["gauntletsOfOgrePower", "amuletOfHealth", "cloakOfProtection", "belt", "devout", "armorOfInvulnerability", "holyAvenger"],
    ranger: ["bracersOfArchery", "amuletOfHealth", "manualQuickness", "weapon"],
    rogue: ["daggerOfVenom", "manualQuickness"],
    monk: ["bracersOfDefense", "cloakOfProtection", "amuletOfHealth", "staffOfStriking", "manualQuickness"],
    cleric: ["cloakOfProtection", "devout", "staffOfHealing", "shield"],
    druid: ["staffOfTheWoodlands", "pearlOfPower", "amuletOfHealth", "moonSickle", "manualBodilyHealth"],
    wizard: ["warMage", "pearlOfPower", "cloakOfProtection", "robeOfTheArchmagi", "staffOfPower", "staffOfTheMagi"],
    sorcerer: ["warMage", "pearlOfPower", "cloakOfProtection", "staffOfPower", "robeOfTheArchmagi", "bloodwell", "manualQuickness", "manualBodilyHealth"],
    warlock: ["warMage", "cloakOfProtection", "pactKeeper", "tomeLeadership", "bracersOfDefense", "weapon", "staffOfTheMagi"],
    artificer: ["cloakOfProtection", "headbandOfIntellect", "allPurposeTool"],
    bard: [],
  };
  const FALLBACK = ["weapon", "devout", "bloodwell", "moonSickle", "allPurposeTool", "arcaneGrimoire", "rhythmDrum", "pactKeeper", "warMage", "armor", "shield", "cloakOfProtection", "ringOfProtection", "amuletOfHealth", "flameTongue"];
  // An entry is a family (its items by rarity: "weapon", "belt", "warMage") or one item by its id (Holy Avenger).
  const famItems = f => Object.entries(ITEMS).filter(([id, it]) => (ITEMS[f] ? id === f : it.fam === f));
  function presetItems(sheet) {
    const top = maxLevelOf(sheet), taken = takenAt(sheet), n = countsAt(taken, top);
    const main = CLASS_IDS.filter(c => n[c]).sort((a, b) => n[b] - n[a])[0];
    // Weapons only for a character whose turns are weapon attacks (the martial classes, a Pact of the Blade Warlock).
    const weaponUser = ["barbarian", "fighter", "monk", "paladin", "ranger", "rogue"].includes(main) || !!levelState(sheet, top).blade;
    // Adam (24 Nov): the fallback's Wand of the War Mage only for the classes whose turns are spells and have no other pick for it
    // (Wizard, Sorcerer, Warlock, Bard, Artificer); no Moon Sickle (spells only) for a weapon user.
    const fallbackOk = f => (f !== "warMage" || ["wizard", "sorcerer", "warlock", "bard", "artificer"].includes(main)) && !(weaponUser && f === "moonSickle");
    const order = (ITEM_GUIDES[main] || []).map(f => [f, "guide"]).concat(FALLBACK.filter(f => !(ITEM_GUIDES[main] || []).includes(f) && fallbackOk(f)).map(f => [f, "fallback"]))
      .filter(([f]) => weaponUser || f !== "weapon");
    // Adam (24 Nov): no fallback item needing attunement once the guide's own attuned picks fill the slots.
    const guideAtt = new Set();
    const rows = [], held = {};
    for (const t of ITEM_TIERS) {
      if (t.from > top) break;
      const picks = [];
      for (const rar of ["legendary", "very rare", "rare", "uncommon"]) for (let i = 0; i < (t[rar] || 0); i++) {
        const lvl = Math.min(top, t.to);
        const k = levelState(Object.assign({}, sheet, { itemProgression: [] }), lvl);
        const hit = order.map(([f, why]) => [famItems(f).find(([id, it]) => it.rarity === rar && bookOn(sheet, it.src) && itemWorks(it, k)
          && !(why === "fallback" && it.attune && guideAtt.size >= attuneLimit(k.n))
          && !(held[it.fam] !== undefined && RARITY.indexOf(held[it.fam]) >= RARITY.indexOf(rar))
          // a "set" item only when it raises the score
          && Object.entries(it.fx.set || {}).every(([ab, v]) => v > scoresAt(sheet, lvl)[ab])), why]).find(x => x[0]);
        if (!hit) continue;
        held[hit[0][1].fam] = rar;
        if (hit[1] === "guide" && hit[0][1].attune) guideAtt.add(hit[0][1].fam);
        picks.push({ item: hit[0][0], why: hit[1], rar });
      }
      // Spread through the tier, the commonest first.
      picks.sort((a, b) => RARITY.indexOf(a.rar) - RARITY.indexOf(b.rar));
      const span = Math.min(top, t.to) - t.from + 1;
      picks.forEach((p, i) => rows.push(Object.assign({ item: p.item, from: t.from + Math.floor((i + 0.5) * span / picks.length) }, p.why === "fallback" ? { fallback: true } : {})));
    }
    // Attunement: at the limit, a rarer item ends the weakest attuned one (its until); one no rarer than all of them is left out.
    const out = [], active = [], lastOfFam = {};
    for (const r of rows) {
      const it = ITEMS[r.item];
      const others = active.filter(a => ITEMS[a.item].fam !== it.fam);   // a family's later item takes its own family's place
      if (it.attune && others.length >= attuneLimit(countsAt(taken, r.from))) {
        const weakest = others.slice().sort((a, b) => RARITY.indexOf(ITEMS[a.item].rarity) - RARITY.indexOf(ITEMS[b.item].rarity) || a.from - b.from)[0];
        if (RARITY.indexOf(ITEMS[weakest.item].rarity) >= RARITY.indexOf(it.rarity)) continue;
        weakest.until = r.from - 1;
        active.splice(active.indexOf(weakest), 1);
      }
      // The earlier item of the family ends here (so ending this one later never brings it back).
      if (lastOfFam[it.fam] && !lastOfFam[it.fam].until) lastOfFam[it.fam].until = r.from - 1;
      const same = active.findIndex(a => ITEMS[a.item].fam === it.fam);
      if (same >= 0) active.splice(same, 1);
      if (it.attune) active.push(r);
      lastOfFam[it.fam] = r;
      out.push(r);
    }
    return out;
  }

  // Whether the engines act on a spell: the library's automatic ones, the party simulator's own, and those played by hand (Aid and
  // Death Ward as morning casts, package 2; Shillelagh and Find Steed as class features; packages 3 and 5). The build check and the
  // builder's "no effect" marks both use it (Adam, 24 Nov 2026: Shillelagh was marked no effect in the builder).
  const HAND_SPELLS = ["shadowBlade", "aid", "deathWard", "tashasBubblingCauldron", "findSteed", "shillelagh", "heroesFeast", "motivationalSpeech", "mageArmor", "goodberry", "jimsGlowingCoin", "animateDead", "createUndead"];
  function spellModelled(id) {
    const g = ((typeof window !== "undefined" && window.DPR_SPELLS) || {})[id], sim = ((typeof window !== "undefined" && window.SIM && window.SIM.SPELLS) || {})[id];
    return !!((g && g.status === "auto") || sim || HAND_SPELLS.includes(id));
  }
  function check(sheet0, opts = {}) {
    const sheet = resolved(sheet0), out = [];
    const add = (level, area, text) => out.push({ level, area, text });
    // Books first (the builder shows this line in blue at the top): the names only; what comes from a book only when it's off.
    {
      const used = booksUsed(sheet), codes = Object.keys(used).sort((a, b) => BOOKS.findIndex(x => x.code === a) - BOOKS.findIndex(x => x.code === b));
      add("info", "Books", `Books: ${codes.map(c => BOOK_NAME[c] || c).join(", ")}.`);
      for (const c of codes) if (!bookOn(Object.assign({}, sheet, { booksOff: sheet0.booksOff || sheet.booksOff, booksOn: sheet0.booksOn || sheet.booksOn }), c))
        add("warn", "Books", `${BOOK_NAME[c] || `"${c}"`} is ${BOOK_NAME[c] ? "turned off" : "not an offered book"}, but the character uses: ${used[c].join(", ")}.`);
    }
    const taken = takenAt(sheet), top = maxLevelOf(sheet);
    // Legality: levels, classes, multiclass prerequisites, ability scores, ASIs.
    if (!top) { add("error", "Legality", "No class levels."); return out; }
    // World of Warcraft's class pieces (Import P 3f): each needs its class (and subclass) to do anything.
    {
      const kT = levelState(sheet, top);
      for (const [c, v] of Object.entries(sheet.classVariant || {})) if (!VARIANTS[v] || VARIANTS[v].base !== c) add("error", "Legality", `classVariant: "${v}" isn't a variant of ${c}.`);
        else if (!kT.n[c]) add("warn", "Legality", `${VARIANTS[v].name} is set, but the character has no ${CLASSES[c].name} levels.`);
      if (sheet.steedType === "undead" && !kT.dk) add("error", "Legality", "An Undead steed is the Death Knight's (Faithful Steed).");
      if (sheet.totems && !kT.n.barbarian) add("warn", "Legality", "Totems (a Shaman's) need Barbarian levels.");
      for (const [c, sub] of Object.entries(kT.sub)) { const d = ((typeof window !== "undefined" && window.DPR_SUBCLASSES) || {})[`${c}:${sub}`] || {}, need = { "Death Knight": "deathKnight", "Demon Hunter": "demonHunter" }[d.className];
        if (need && variantOf(sheet, c) !== need) add("error", "Legality", `${d.name} is a ${d.className}'s subclass.`); }
      if (sheet.petSpec && kT.sub.ranger !== "beastMaster") add("warn", "Legality", "Pet Specialization is a Beast Master's.");
      if (sheet.petSpec && !["cunning", "ferocity", "tenacity"].includes(sheet.petSpec)) add("error", "Legality", `petSpec: "${sheet.petSpec}" isn't Cunning, Ferocity or Tenacity.`);
      if (sheet.evokerSpells && kT.sub.sorcerer !== "draconic") add("warn", "Legality", "Evoker Spells are a Draconic Sorcerer's.");
      if (sheet.evokerSpells && !EVOKER_SPELLS[sheet.evokerSpells]) add("error", "Legality", `evokerSpells: "${sheet.evokerSpells}" isn't Augmentation, Devastation or Preservation.`);
    }
    if (top > 20) add("error", "Legality", `Levels go to ${top}; the cap is 20.`);
    for (let l = 1; l <= top; l++) {
      if (!taken[l]) add("error", "Legality", `No class at level ${l}.`);
      else if (!CLASSES[taken[l].cls]) add("error", "Legality", `Level ${l}: unknown class "${taken[l].cls}".`);
      else if (taken[l].sub) {
        const key = `${taken[l].cls}:${taken[l].sub}`, data = ((typeof window !== "undefined" && window.DPR_SUBCLASSES) || {})[key];
        if (!data) add("error", "Legality", `Level ${l}: unknown subclass "${taken[l].sub}" for ${CLASSES[taken[l].cls].name}.`);
        else if (!SUBS()[key]) add("warn", "Legality", `${data.name}: not modelled yet; base ${CLASSES[taken[l].cls].name} features only.`);
        if (countsAt(taken, l)[taken[l].cls] < 3) add("info", "Legality", `Level ${l}: the subclass is chosen at ${CLASSES[taken[l].cls].name} 3; its features start there.`);
      }
    }
    if (out.some(f => f.level === "error")) return out;
    const method = sheet.abilityMethod;
    if (!method || method === "pointBuy" || method === "standardArray") {
      const o = abilityOrigin(sheet.abilities || {}, method);
      if (!o) add("error", "Legality", "Level 1 scores don't come from point buy (27 points, 8–15) or the standard array plus a background's +2/+1 or +1/+1/+1. Set abilityMethod: \"rolled\" or \"gm\" if that's intended.");
      else if (method && o !== method) add("warn", "Legality", `Scores fit ${o === "pointBuy" ? "point buy" : "the standard array"}, not ${method}.`);
      else add("info", "Legality", `Level 1 scores: ${o === "pointBuy" ? "point buy" : "standard array"} plus a background's increases.`);
    } else add("info", "Legality", `Ability scores: ${method} (not checked).`);
    // A named background (the builder, Adam 24 Nov 2026): its bonus is +2/+1 or +1/+1/+1 among its own three abilities, the base scores
    // (before it) fit the method exactly, and its Origin feat is the first one (unless it gives any).
    const bgs = (typeof window !== "undefined" && window.DPR_BACKGROUNDS) || {}, bgr = sheet.background, bgd = bgr && bgs[bgr.id];
    if (bgr && method !== "gm") {
      if (!bgd) add("warn", "Legality", `Background "${bgr.id}": not in the background list.`);
      else {
        const plus = bgr.plus || {}, vals = Object.values(plus).sort().join();
        if (Object.keys(plus).some(a => !bgd.abilities.includes(a)) || !(vals === "1,2" || vals === "1,1,1"))
          add("error", "Legality", `${bgd.name}: its increases must be +2/+1 or +1/+1/+1 among ${bgd.abilities.map(a => a.toUpperCase()).join(", ")}.`);
        const base = Object.fromEntries(ABILS.map(a => [a, (sheet.abilities || {})[a] - (plus[a] || 0)]));
        const b = ABILS.map(a => base[a]);
        const fits = method === "standardArray" ? b.slice().sort((x, y) => y - x).join() === STANDARD.join()
          : method === "pointBuy" ? b.every(x => POINT_COST[x] !== undefined) && b.reduce((t, x) => t + POINT_COST[x], 0) <= 27 : true;
        if (!fits) add("error", "Legality", `The scores before ${bgd.name}'s increases don't fit ${method === "pointBuy" ? "point buy (27 points, 8–15)" : "the standard array"}.`);
        if (bgd.feat && [].concat(sheet.originFeat || [])[0] !== bgd.feat) add("warn", "Legality", `${bgd.name} gives ${bgd.featName}; the first Origin feat is something else.`);
        add("info", "Legality", `Background: ${bgd.name} (${bgd.source}), ${Object.entries(plus).map(([a, n]) => `${a.toUpperCase()} +${n}`).join(", ")}, Origin feat ${bgd.featName}${bgd.featNote ? ` (${bgd.featNote})` : ""}.`);
      }
    }
    checkItems(sheet, top, add);
    if (sheet.gmBonus) add("info", "Legality", `GM grants declared: ${Object.entries(sheet.gmBonus).map(([a, v]) => `${a.toUpperCase()} +${v}`).join(", ")} (not flagged).`);
    // Multiclass prerequisites (2024): 13 in the class's abilities, for every class held when adding a new one.
    const seen = new Set([taken[1].cls]);
    for (let l = 2; l <= top; l++) {
      const c = taken[l].cls;
      if (seen.has(c)) continue;
      const sc = scoresAt(sheet, l - 1);
      for (const held of [...seen, c]) for (const [abs, min] of CLASSES[held].prereq) {
        // gmMulticlass: the sheet has this multiclass without the scores; shown, not an error (a question for the GM).
        if (!abs.some(a => sc[a] >= min)) add(sheet.gmMulticlass ? "info" : "error", "Legality", `Level ${l}: multiclassing into ${CLASSES[c].name} needs ${abs.map(a => a.toUpperCase()).join(" or ")} ${min} (for ${CLASSES[held].name}); it's ${abs.map(a => sc[a]).join(" / ")}.`);
      }
      seen.add(c);
    }
    // ASIs at class levels that give one; +2 in total (or a feat).
    for (const key of Object.keys(sheet.asi || {})) {
      const l = Number(key), cls = taken[l] && taken[l].cls;
      if (!cls) { add("error", "Legality", `ASI at level ${l}: no class there.`); continue; }
      const cl = countsAt(taken, l)[cls];
      if (!CLASSES[cls].asi.includes(cl)) add("error", "Legality", `ASI at level ${l}: ${CLASSES[cls].name} ${cl} gives no Ability Score Improvement (${CLASSES[cls].asi.join(", ")}).`);
      const a = asiAt(sheet, l), total = Object.values(a.abilities).reduce((s, v) => s + v, 0);
      if (a.feat && !sheet.useFeats) add("info", "Feats", `Level ${l}: feat "${a.feat}"${cl === 19 ? " (Epic Boon)" : ""}: not counted on this sheet (no useFeats)${total ? `; its +${total} is` : ""}.`);
      else if (!a.feat && total !== 2) add("error", "Legality", `ASI at level ${l} adds ${total}, not 2.`);
      if (a.feat && total > 1) add("error", "Legality", `Level ${l}: a feat with +${total}: half-feats give +1.`);
    }
    if (sheet.useFeats) checkFeats(sheet, top, taken, add);
    for (const c of CLASS_IDS) {
      const due = CLASSES[c].asi.map(cl => reach(sheet, c, cl)).filter(l => l <= top && !(sheet.asi || {})[l]);
      for (const l of due) add("warn", "Legality", `Level ${l}: ${CLASSES[c].name} ${countsAt(taken, l)[c]} gives an ASI or feat; the sheet has none.`);
    }
    if (sheet.outsideModel) add("warn", "Model", `Outside the model: ${sheet.outsideModel} It charts as its plain chassis.`);
    if (sheet.species) {
      const sp = sheet.species, h = SPECIES()[sp.name];
      if (!h && sp.custom) add("info", "Legality", `Species "${sp.name}": from the sheet, its traits are on the custom list.`);
      else if (!h) add("error", "Legality", `Species "${sp.name}": not in the library (pick one from the list, or Other from a sheet).`);
      else for (const [field, list] of Object.entries(h.choices || {})) if (sp[field] !== undefined && !list.includes(sp[field])) add("error", "Legality", `${sp.name}: ${field} "${sp[field]}" isn't one of ${list.join(", ")}.`);
    }
    // Battlerager's own restriction (Dwarves Only), when the sheet says what it is.
    if (sheet.species && sheet.species.name !== "Dwarf" && Object.values(levelState(sheet, top).sub).includes("battlerager") && levelState(sheet, top).n.barbarian >= 3) add("error", "Legality", "Path of the Battlerager is for Dwarves only.");
    const scTop = scoresAt(sheet, top);
    for (const ab of ABILS) if (scTop[ab] > 20 && !sheet.gmBonus) add("info", "Legality", `${ab.toUpperCase()} ${scTop[ab]} at ${top} (over 20: Epic Boon or capstone).`);

    // Equipment: at the last level, or with sheet.gear at the end of each stretch of the same gear (training and STR then).
    const k = levelState(sheet, top), w = k.w, a = ARMOR[k.sheet.armor || "none"];   // k.sheet: armorBest and gear resolved
    const starts = gearStarts(sheet, top);
    // A gear change with nothing in it (builder review, 4 Dec 2026).
    for (const r of sheet.gear || []) if (Object.keys(r).every(x => x === "from")) add("warn", "Equipment", `Gear change from level ${r.from || 2}: nothing chosen, so it changes nothing.`);
    starts.forEach((L0, i) => {
      const L1 = i + 1 < starts.length ? starts[i + 1] - 1 : top, g = gearAt(sheet, L1), kL = levelState(sheet, L1), wL = kL.w, aL = ARMOR[kL.sheet.armor || "none"];
      const at = (sheet.gear || []).length ? `Levels ${L0}-${L1}: ` : "", scL = scoresAt(sheet, L1);
      if (!WEAPONS[g.weapon || "unarmed"]) add("error", "Equipment", `${at}Unknown weapon "${g.weapon}".`);
      if (!aL) add("error", "Equipment", `${at}Unknown armour "${kL.sheet.armor}".`);
      if (g.offhand && !WEAPONS[g.offhand]) add("error", "Equipment", `${at}Unknown off-hand weapon "${g.offhand}".`);
      // Dual Wielder: the second weapon needs only to be a one-handed melee weapon.
      const dualOk = kL.feats.some(f => f.id === "dualWielder") && WEAPONS[g.offhand] && !WEAPONS[g.offhand].props.includes("twoHanded") && !WEAPONS[g.offhand].props.includes("ranged");
      if (g.offhand && WEAPONS[g.offhand] && !(wL.props.includes("light") && (WEAPONS[g.offhand].props.includes("light") || dualOk))) add("error", "Equipment", `${at}Two-weapon fighting needs Light weapons in both hands.`);
      if (g.shield && (wL.props.includes("twoHanded") || g.offhand)) add("error", "Equipment", `${at}A shield with a two-handed weapon or an off-hand weapon.`);
      const first = CLASSES[kL.first];
      const xt = kL.extraTraining || {};
      const armorOk = aL && (aL.type === "none" || first.armor.includes(aL.type) || (xt.armor || []).includes(aL.type) || CLASS_IDS.some(c => c !== kL.first && kL.n[c] >= 1 && (CLASSES[c].multi.armor || []).includes(aL.type)));
      if (aL && !armorOk) add("error", "Equipment", `${at}No ${aL.type} armour training (${aL.name}).`);
      const shieldOk = !g.shield || first.shield || xt.shield || CLASS_IDS.some(c => c !== kL.first && kL.n[c] >= 1 && CLASSES[c].multi.shield);
      if (!shieldOk) add("error", "Equipment", `${at}No shield training.`);
      // The Armorer's Arcane Armor (Artificer 3) has no Strength requirement.
      const arcaneArmor = (takenAt(sheet).find(x => x && x.cls === "artificer" && x.sub === "armorer")) && reach(sheet, "artificer", 3) <= L1;
      if (aL && aL.str && scL.str < aL.str && !arcaneArmor) add("warn", "Equipment", `${at}${aL.name} needs STR ${aL.str} (speed −10 ft otherwise; not modelled).`);
      if (!WEAPON_TRAINING(kL, wL)) add("error", "Equipment", `${at}No proficiency with ${wL.name} (martial).`);
      if (kL.n.monk >= 1 && (aL && aL.type !== "none" || g.shield)) add("warn", "Equipment", `${at}A Monk in armour or with a shield loses Unarmored Defense and Martial Arts.`);
    });
    // How many styles (Adam, 29 Nov 2026): one with the Fighting Style feature (Fighter 1, Paladin 2, Ranger 2, a subclass's own),
    // one more at Champion 7 (Additional Fighting Style), one per Fighting Style feat taken at an ASI, one from Fighting Initiate.
    {
      // Each class's Fighting Style feature grants its own Fighting Style feat (2024: a multiclass Paladin / Fighter has two, never the
      // same one twice; import build 5, 30 Nov 2026).
      const feature = (k.n.fighter >= 1 ? 1 : 0) + (k.n.paladin >= 2 ? 1 : 0) + (k.n.ranger >= 2 ? 1 : 0) + ((k.extraStyle || []).length > 0 ? 1 : 0);
      // A Fighting Style feat adds a style only on a sheet that counts its feats (useFeats).
      const featStyles = sheet.useFeats ? styles(sheet).filter(st => styleFeatLevel(sheet, st) > 0 && styleFeatLevel(sheet, st) <= top).length : 0;
      const allowed = feature + (k.sub.fighter === "champion" && k.n.fighter >= 7 ? 1 : 0) + featStyles + (k.feats.some(f => f.id === "fightingInitiate") ? 1 : 0);
      if (styles(sheet).length > allowed) add("error", "Equipment", `${styles(sheet).length} Fighting Styles; the character has ${allowed} at ${top}.`);
      // A style that can't work with the sheet's gear (it adds nothing in the model either).
      const unarmed = w.cat === "unarmed", melee = !k.ranged && !unarmed;
      const misfit = {
        archery: !k.ranged && "needs a ranged weapon",
        dueling: !(melee && !k.twoHanded && !k.off) && "needs a one-handed melee weapon and no other weapon",
        greatWeaponFighting: !(melee && k.twoHanded) && "needs a two-handed or versatile melee weapon held in two hands",
        twoWeaponFighting: !k.off && "needs an off-hand weapon",
        defense: (!a || a.type === "none") && "needs armour",
        unarmedFighting: !unarmed && "needs Unarmed Strikes as the weapon",
      };
      for (const st of styles(sheet)) if (misfit[st]) add("error", "Equipment", `Fighting Style "${st}" ${misfit[st]}.`);
    }
    for (const st of styles(sheet)) {
      const ok = st === "blessedWarrior" ? { paladin: 2 } : st === "druidicWarrior" || st === "voidWarrior" ? { ranger: 2 } : { fighter: 1, paladin: 2, ranger: 2 };
      // k.extraStyle [styles]: a subclass's Fighting Style (College of Swords: Dueling or Two-Weapon Fighting).
      if (!Object.entries(ok).some(([c, l]) => k.n[c] >= l) && !(k.extraStyle || []).includes(st)) add("error", "Equipment", `Fighting Style "${st}" needs Fighter 1, Paladin 2 or Ranger 2.`);
      if (st === "protection" && !k.sheet.shield) add("warn", "Equipment", "Protection needs a shield.");
      if (st === "interception" && !k.sheet.shield && (!k.sheet.weapon || k.sheet.weapon === "unarmed")) add("warn", "Equipment", "Interception needs a shield or a weapon.");
      if (st === "thrownWeaponFighting" && !k.sheet.thrown) add("info", "Equipment", "Thrown Weapon Fighting counts only with thrown: true on the sheet.");
    }
    // Package R (M1, M4, M5): the picks against the count (the classes' counts added, + 1 for Weapon Master), a Barbarian's melee only.
    {
      const mc = masteryCount(sheet0, top), picks = sheet.weaponMasteries;
      if (picks) {
        const bad = picks.filter(id => !WEAPONS[id] || id === "unarmed");
        if (bad.length) add("error", "Equipment", `Weapon Mastery: ${bad.join(", ")} isn't a weapon with a mastery.`);
        if (picks.length > mc.total) add("error", "Equipment", `Weapon Mastery: ${picks.length} weapons; ${mc.total} at level ${top} (${mc.why}).`);
        const notMelee = picks.filter(id => WEAPONS[id] && WEAPONS[id].props.includes("ranged")).length;
        if (mc.total > 0 && notMelee > mc.total - mc.meleeOnly) add("error", "Equipment", `Weapon Mastery: a Barbarian's ${mc.meleeOnly} are melee weapons; ${notMelee} ranged picked.`);
        if (mc.total > 0 && w.mastery && !picks.includes(sheet.weapon || "unarmed")) add("warn", "Equipment", `Weapon Mastery: ${w.name}'s ${w.mastery} isn't among its masteries, so it isn't used.`);
      }
    }
    if (k.mastery) add("info", "Equipment", `Weapon Mastery: ${w.name} → ${k.mastery}${["push", "slow"].includes(k.mastery) ? " (not modelled: needs positions)" : k.mastery === "nick" ? "" : ""}.`);
    checkChoices(sheet0, top, add);
    const mmKnown = (k.n.sorcerer >= 17 ? 6 : k.n.sorcerer >= 10 ? 4 : k.n.sorcerer >= 2 ? 2 : 0) + (k.metaFeat ? 2 : 0);
    if ((sheet.metamagic || []).length > mmKnown) add("error", "Features", `${sheet.metamagic.length} Metamagic options; Sorcerer ${k.n.sorcerer} knows ${mmKnown}.`);

    // Spells: modelled or not, slot level, class lists.
    const lib = (typeof window !== "undefined" && window.DPR_SPELLS) || {};
    const simSpells = (typeof window !== "undefined" && window.SIM && window.SIM.SPELLS) || {};
    const maxSlot = maxSlotOf(k), access = spellAccess(sheet, top);
    const classNames = [...new Set(CLASS_IDS.filter(c => k.n[c] >= 1).concat(Object.keys(k.third || {}).map(c => (k.thirdList || {})[c] || "wizard"), k.sub.cleric === "arcana" ? ["wizard"] : []))];
    for (const r0 of sheet.spells || []) {
      const r = typeof r0 === "string" ? { id: r0 } : r0, g = lib[r.id], hand = simSpells[r.id];
      if (!g && !hand) { add("error", "Spells", `"${r.id}": not in the library.`); continue; }
      const name = (g || hand).name, level = g ? g.level : hand.level;
      // Aid and Death Ward are played as morning casts (package 2, the support toggles), not as turn choices.
      const modelled = spellModelled(r.id);
      // A spell with no effect in a fight (g.noCombat, the library's mark: package 1, 20 Nov 2026) is information, not a gap in the model.
      if (!modelled && g && g.noCombat) add("info", "Spells", `${name}: no effect in a fight as the simulator plays it.`);
      else if (!modelled) add("warn", "Spells", `${name}: not modelled (${g.status}${(g.why || []).length ? `: ${g.why.join("; ")}` : ""}).`);
      if (level > maxSlot && !r.arcanum && !r.seat && !r.source) add("warn", "Spells", `${name} (level ${level}) is above the highest slot at ${top} (${maxSlot}).`);
      if (r.arcanum && !(k.n.warlock >= 11)) add("error", "Spells", `${name}: Mystic Arcanum needs Warlock 11.`);
      if (!r.source && g && (g.classes || []).length && !access.given.has(r.id) && !access.rows.some(row => onSpellList(row, r.id, g)))
        add("warn", "Spells", `${name} isn't on the ${classNames.map(c => CLASSES[c].name).join(" / ")} list${classNames.length > 1 ? "s" : ""} (${g.classes.join(", ")}).`);
    }
    // Spell Mastery (Wizard 18): one level 1 and one level 2 action spell; Signature Spells (20): two level 3.
    const mastery = sheet.spellMastery || [], sig = sheet.signatureSpells || [];
    if (mastery.length && k.n.wizard < 18) add("error", "Spells", "Spell Mastery needs Wizard 18.");
    if (mastery.length && (mastery.length !== 2 || mastery.map(id => (lib[id] || {}).level).sort().join() !== "1,2"))
      add("error", "Spells", "Spell Mastery takes one level 1 and one level 2 spell.");
    for (const id of mastery) if (lib[id] && lib[id].time !== "action") add("error", "Spells", `${lib[id].name}: Spell Mastery needs a casting time of an action.`);
    if (sig.length && k.n.wizard < 20) add("error", "Spells", "Signature Spells needs Wizard 20.");
    if (sig.length && (sig.length !== 2 || sig.some(id => (lib[id] || {}).level !== 3))) add("error", "Spells", "Signature Spells takes two level 3 spells.");
    for (const id of mastery.concat(sig)) {
      if (!lib[id]) add("error", "Spells", `"${id}": not in the library.`);
      else if (!(lib[id].classes || []).includes("wizard")) add("warn", "Spells", `${lib[id].name} isn't on the Wizard list.`);
      else if (!spellModelled(id)) add("warn", "Spells", `${lib[id].name}: not modelled (${lib[id].status}).`);
    }
    const conc = (sheet.spells || []).map(r => (typeof r === "string" ? r : r.id)).filter(id => (lib[id] && lib[id].concentration) || (simSpells[id] && simSpells[id].concentration));
    if (conc.length > 1) add("info", "Turns", `Concentration spells (one at a time): ${conc.map(id => (lib[id] || simSpells[id]).name).join(", ")}.`);
    if (classNames.some(c => CLASSES[c].caster) && !(sheet.spells || []).some(r => { const g = lib[typeof r === "string" ? r : r.id]; return g && g.level === 0 && g.status === "auto"; }))
      add("info", "Turns", "No damage cantrip listed: the at-will turn is the weapon attack.");

    checkCustom(sheet, top, add);
    checkExpected(sheet, add);

    // Turns: what the DPR engine actually picks across the levels (opts.ctx: the DPR page's context).
    if (opts.ctx && typeof DPR !== "undefined") {
      const build = expand(sheet), used = new Set(), offered = new Set();
      for (let l = 1; l <= top; l++) {
        const st = DPR.buildAtLevel(build, l);
        for (const o of st.options) offered.add(o.name);
        const res = DPR.simulateLevel(build, l, opts.ctx);
        for (const p of res.dayPlan) for (const t of p.turns) for (const o of st.options) if (t.startsWith(o.name)) used.add(o.name);
      }
      const never = [...offered].filter(x => !used.has(x));
      if (never.length) add("info", "Turns", `Never picked by the DPR engine at any level: ${never.join("; ")}.`);
    }
    return out;
  }

  // Fighting Styles the sheet's gear can use at level L (the builder's picker; the build check's misfit rule).
  function stylesFit(sheet, L) {
    const k = levelState(resolved(sheet), L), w = k.w, a = ARMOR[k.sheet.armor || "none"], unarmed = w.cat === "unarmed", melee = !k.ranged && !unarmed;
    // Blessed Warrior and Druidic Warrior are the Paladin's and the Ranger's own styles.
    return { blessedWarrior: k.n.paladin >= 2, druidicWarrior: k.n.ranger >= 2, voidWarrior: k.n.ranger >= 2 && bookOn(sheet, "WoW"), arcaneWarrior: bookOn(sheet, "AU"),
      archery: k.ranged, dueling: melee && !k.twoHanded && !k.off, greatWeaponFighting: melee && k.twoHanded, twoWeaponFighting: !!k.off,
      defense: !!a && a.type !== "none", unarmedFighting: unarmed, protection: !!k.sheet.shield, interception: !!k.sheet.shield || (!!k.sheet.weapon && k.sheet.weapon !== "unarmed") };
  }
  window.DPR_CLASSES = { featMeets, masteryCount, VARIANTS, variantOf, EVOKER_SPELLS, REPLICATE, stylesFit, gearAt, spellModelled, WEAPONS, ARMOR, CLASSES, CLASS_IDS, SPECIES, BOOKS, bookOn, sourceOf, booksUsed, ITEMS, RARITY, ITEM_GUIDES, presetItems, itemRowsAt, expand, check, resolved, choicesAt, spellAccess, spellFits, spellTally, levelState, scoresAt, acOf, hpOf, saveOf, casterOf, maxSlotOf, reach, takenAt, nickOn, weaponParts };
})();
