// Subclass templates, Phase B (class templates). Batch 1 (28 Oct 2026): Barbarian, Cleric, Rogue,
// each subclass in its newest printing (Adam: when printings conflict, the newest wins). The plan,
// feature by feature, is dpr/dist/phase-b-plan.html; every rule is in sim/assumptions.js.
//
// A sheet names a subclass on any of its class levels: classes: { 3: "barbarian:berserker" }.
// Each entry here hooks into builds/classes.js:
//   state(k)            extra numbers on the level state: k.extraAc, k.extraSaves [abilities],
//                       k.extraWeaponBonus, k.third (a third caster's ability: "int")
//   weapon(k, comps, o) adds riders or effects to the weapon turn's components (o: weaponParts' options)
//   step(k, s)          changes a level's step: s.vars, s.resources, s.options, s.buffs, s.addons,
//                       s.openers, s.round1 (k: that level's state)
//   build(k, b, at)     build-level fields: b.defence, b.heals, b.reactions, b.rescues, b.spells,
//                       b.featureUses, ...; at(level) = the character level the class reaches it
//                       (99: never), for minLevel
//   notes               what the template leaves out, shown with the build
//   changes             { "<feature name on the plan page>": [state, reason] } where the build differs
//                       from the Phase B plan (dpr/dist/phase-b-plan.html); state "built" | "partial" |
//                       "not yet" | "skipped". Other features take the plan's status (have / new →
//                       built, part → partial, skip → skipped). The review page shows both.
// Sheet choices (with defaults) are read from the sheet: rageOfTheWilds, powerOfTheWilds,
// stormAura, forgeBlessing, scionResist; batch 2: drakeElement ("lightning"), primalBeast ("land");
// batch 3: genieKind ("efreeti"), dragonElement ("fire"); batch 4: maneuvers, arcaneShots, runes, landType
// ("temperate"), starryForm ("archer"), spiritTotem ("bear"). New fields of batches 3 and 4 are in reference.js.
// Batch 2 (29 Oct 2026): Ranger, Paladin, Bard. New fields they use: step.afterSpell, step.spellWeapon,
// build.regen, build.onTurn, build.auraTurn, build.bardic, build.counterFeature, defence.auraImmune,
// defence.retaliate, auraResist choose / self, relentless uses, reactions with onFail / rebuke / transfer
// / range "party" / triggers hit, foeAttacks, saveForced, rescues kind subtract and damage (all in the
// header of builds/reference.js); state k.extraTraining, k.extraStyle, k.unarmedDice, k.anyList,
// k.extraCantrips (builds/classes.js).
(function () {
  "use strict";
  const BPS = ["bludgeoning", "piercing", "slashing"];
  const ALL_TYPES = BPS.concat("acid", "cold", "fire", "force", "lightning", "necrotic", "poison", "psychic", "radiant", "thunder");
  // Beast Master's primal companions (2024): Beast's Strike damage (plus WIS), HP, saves before Primal Bond's PB.
  const BEASTS = {
    land: { name: "Beast of the Land", dmg: "1d8+2", type: "slashing", hp: "{5 + 5 * ranger}", saves: { str: 2, dex: 2, con: 2, int: -1, wis: 2, cha: 0 } },
    sea: { name: "Beast of the Sea", dmg: "1d6+2", type: "piercing", hp: "{5 + 5 * ranger}", saves: { str: 2, dex: 2, con: 2, int: -1, wis: 2, cha: 0 } },
    sky: { name: "Beast of the Sky", dmg: "1d4+3", type: "slashing", hp: "{4 + 4 * ranger}", saves: { str: -2, dex: 3, con: 1, int: -1, wis: 2, cha: 0 } },
  };
  const rageBuff = s => s.buffs.find(b => b.id === "rage");
  const zero = (spec, extra) => Object.assign({ type: "rider", on: "firstHit", dmg: "0", onHit: spec }, extra);
  const weaponAttack = (k, comps) => comps.find(c => c.type === "attack" && c.tag === "weapon");
  const add = (b, key, ...items) => { b[key] = (b[key] || []).concat(items); };
  // A feature paid from Channel Divinity in the party simulator.
  const cdFeature = (b, id, minLevel) => { add(b, "spells", { id, minLevel }); b.featureUses = Object.assign({}, b.featureUses, { [id]: { resource: "cd" } }); };

  const SUB = {
    // ---------------- Artificer (2025: Eberron: Forge of the Artificer; the Reanimator: Ravenloft: The Horrors Within) ----------------
    // Adam, 23 Nov 2026 (the class's seven questions, all as Claude recommended). Each entry's limitations are in OPEN_QUESTIONS.md.
    "artificer:alchemist": {
      // Alchemical Savant (5): + INT to one damage roll of an acid, fire or poison spell; Chemical Mastery (15) Alchemical Eruption: + 2d8
      // (counted as the spell's own type) on such a spell once a turn.
      step(k, s) {
        const a = k.n.artificer;
        if (a >= 5) s.spellDamage = [{ types: ["acid", "fire", "poison"], flat: a >= 15 ? "{Math.max(1, int)}+2d8" : "{Math.max(1, int)}" }];
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        // Experimental Elixir (3): elixirs each morning (2, 3 at 5, 4 at 9, 5 at 15), drunk between fights; the rolled effect at its
        // average: the Healing sixth (2d8 + INT) as a pool for healing between fights. Swiftness, Resilience, Boldness, Flight and
        // Transformation aren't counted.
        add(b, "heals", { id: "elixirs", name: "Experimental Elixirs (their Healing share)", pool: "{(artificer >= 15 ? 5 : artificer >= 9 ? 4 : artificer >= 5 ? 3 : 2) * (9 + Math.max(1, int)) / 6}",
          betweenOnly: true, minLevel: at(3) });
        // Restorative Reagents (9): Lesser Restoration free INT times a day.
        add(b, "spells", { id: "lesserRestoration", seat: Math.max(1, k.m.int), source: "Restorative Reagents", minLevel: at(9) });
        // Chemical Mastery (15): resistance to acid and poison, immune to Poisoned.
        add(b.defence, "resist", { type: "acid", minLevel: at(15) }, { type: "poison", minLevel: at(15) });
        add(b.defence, "lateConditions", { conditions: ["poisoned"], minLevel: at(15) });
      },
      notes: ["Experimental Elixirs: only their Healing sixth is counted (between fights); the other five effects aren't. Chemical Mastery's free Tasha's Bubbling Cauldron isn't counted."],
    },
    "artificer:armorer": {
      // Arcane Armor, the Guardian model (Adam: as recommended): its Thunder Pulse (sheet weapon "thunderPulse", 1d8 thunder, 1d10 at 15)
      // with INT; Extra Attack (5); Improved Arsenal (9): + 1 to its attack and damage.
      state(k) {
        const a = k.n.artificer;
        // Armor Training (3): heavy armour.
        if (a >= 3) { const x = k.extraTraining || {}; k.extraTraining = Object.assign({}, x, { armor: (x.armor || []).concat("heavy") }); }
        if (a < 3 || k.sheet.weapon !== "thunderPulse") return;
        if (k.m.int >= k.mod) { k.ability = "int"; k.mod = k.m.int; }
        if (a >= 5) k.attacks = Math.max(k.attacks, 2);
        if (a >= 9) k.extraWeaponBonus = (k.extraWeaponBonus || 0) + 1;
        if (a >= 15) k.dice = "1d10";
      },
      // A creature the pulse hits has Disadvantage on attacks against anyone but the Armorer until its next turn.
      weapon(k, comps) {
        if (k.n.artificer >= 3 && k.sheet.weapon === "thunderPulse") comps.push(zero({ id: "thunderPulse", name: "Thunder Pulse", turns: 1, effect: { othersDis: true } }));
      },
      build(k, b, at) {
        // Defensive Field (3): while Bloodied, a bonus action for temporary HP equal to the Artificer level: counted as half of it at
        // each fight's start (it's Bloodied in about half of them; the bonus action's cost isn't counted).
        if (at(3) < 99) b.fightTemp = { amount: "{Math.round(artificer / 2)}", minLevel: at(3) };
      },
      notes: ["Guardian model only. Defensive Field counted as half its temporary HP at each fight's start. Armor Replication's extra armour item and Perfected Armor's pull-and-strike reaction aren't counted."],
    },
    "artificer:artillerist": {
      // Eldritch Cannon (3), the Force Ballista (Adam: as recommended): commanded with the bonus action, a ranged spell attack, 2d8 force
      // (3d8 from 9, Explosive Cannon); two cannons from 15 (Fortified Position). Arcane Firearm (5): + 1d8 to one damage roll of a spell.
      step(k, s) {
        const a = k.n.artificer;
        if (a < 3) return;
        s.addons.push({ name: "Eldritch Cannon: Force Ballista", bonusAction: true,
          components: [{ type: "attack", count: a >= 15 ? 2 : 1, toHit: "{dc - 8}", dmg: a >= 9 ? "3d8" : "2d8", dmgType: "force", tag: "cannon", companion: true }] });
        if (a >= 5) s.spellDamage = [{ types: ALL_TYPES, flat: "1d8" }];
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        // Out before each fight (a tick box), as the drake: made free once a day, again with a slot if destroyed.
        b.support.push({ id: "cannonPrecast", name: "Eldritch Cannon made before combat", default: true });
        const cannon = (id, name, minLevel) => ({ id, name, tag: "cannon", precast: "cannonPrecast", position: "back", minLevel, ac: 18, hp: "{5 * artificer}",
          saves: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 }, immune: ["poison", "psychic"], summon: { slot: 1, freePerDay: 1 } });
        add(b, "bodies", cannon("cannon", "Eldritch Cannon", at(3)));
        if (at(15) < 99) add(b, "bodies", cannon("cannon2", "Eldritch Cannon (second)", at(15)));
      },
      notes: ["Force Ballista only (its push isn't counted). Explosive Cannon's Detonate, Fortified Position's Cover, and the Protector and Flamethrower options aren't counted."],
    },
    "artificer:battleSmith": {
      // Battle Ready (3): INT for attacks with a magic weapon (Replicate Magic Item's +1 Weapon); Extra Attack (5).
      state(k) {
        const a = k.n.artificer;
        if (a < 3) return;
        // Weapon Knowledge (3): martial weapons.
        { const x = k.extraTraining || {}; k.extraTraining = Object.assign({}, x, { weapons: "martial" }); }
        if (((k.sheet.weaponBonus || 0) + (k.extraWeaponBonus || 0)) > 0 && k.m.int >= k.mod) { k.ability = "int"; k.mod = k.m.int; }
        if (a >= 5) k.attacks = Math.max(k.attacks, 2);
      },
      // Steel Defender (3): commanded with the bonus action, Force-Empowered Rend 1d8 + 2 + INT force at the spell attack; Arcane Jolt
      // (9): + 2d6 force (4d6 from 15) on a hit, INT times a day, once a turn.
      step(k, s) {
        const a = k.n.artificer;
        if (a < 3) return;
        s.addons.push({ name: "Force-Empowered Rend", bonusAction: true,
          components: [{ type: "attack", count: 1, toHit: "{dc - 8}", dmg: "1d8+2+{int}", dmgType: "force", tag: "defender", companion: true }] });
        if (a >= 9) {
          s.resources.arcaneJolt = { name: "Arcane Jolt", max: Math.max(1, k.m.int), refresh: "long" };
          s.addons.push({ name: "Arcane Jolt", cost: { arcaneJolt: 1 }, exclusive: "jolt", components: [{ type: "rider", on: "firstHit", dmg: a >= 15 ? "4d6" : "2d6", dmgType: "force" }] });
        }
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        b.support.push({ id: "defenderPrecast", name: "Steel Defender out before combat", default: true });
        // Import package B2 (Adam, 30 Nov 2026). Deflect Attack: the defender's reaction gives Disadvantage to an attack on an ally next to it
        // (as the Protection style), one a round, not the Artificer's own reaction. Arcane Jolt's Restorative Energy: 2d6 (4d6 from 15)
        // healing instead of the force, a simulator choice on a turn that jolts (sim/fight/choices.js).
        add(b, "rescues", { id: "deflectAttack", name: "Deflect Attack (Steel Defender)", kind: "advantage", on: ["attackOnAlly"], free: true, uses: 999, minLevel: at(3) });
        if (at(9) < 99) b.joltHeal = { dice: "{artificer >= 15 ? '4d6' : '2d6'}", minLevel: at(9) };
        add(b, "bodies", { id: "defender", name: "Steel Defender", tag: "defender", precast: "defenderPrecast", position: "front", minLevel: at(3),
          ac: "{12 + int}", hp: "{5 + 5 * artificer}", saves: { str: 2, dex: 1, con: 2, int: 0, wis: 0, cha: -2 }, immune: ["poison"],
          dodgeUnless: "Force-Empowered Rend", summon: { slot: 1 } });
      },
      notes: ["Extra Attack's option to swap an attack for the defender's Rend, the defender's Repair and Improved Deflection aren't counted. Deflect Attack and Arcane Jolt's healing are (import package B2)."],
    },
    "artificer:cartographer": {
      // Guided Precision (5): + INT to one damage roll of a spell once a turn (taken for any spell; by the text its own list's spells, or
      // attacks on a creature under its Faerie Fire).
      step(k, s) { if (k.n.artificer >= 5) s.spellDamage = [{ types: ALL_TYPES, flat: "{Math.max(1, int)}" }]; },
      build(k, b, at) {
        if (at(3) === 99) return;
        // Illuminated Cartography (3): Faerie Fire free INT times a day.
        add(b, "spells", { id: "faerieFire", seat: Math.max(1, k.m.int), source: "Illuminated Cartography", minLevel: at(3) });
        // Adventurer's Atlas (3): the party's map holders (1 + INT, the whole party) add 1d4 to Initiative: + 2.5 in the fixed order.
        b.partyInit = { amount: 2.5, minLevel: at(3) };
      },
      notes: ["Adventurer's Atlas taken as covering the whole party. Portal Jump, Ingenious Movement's teleport, Superior Atlas's Safe Haven and Unerring Path aren't counted."],
    },
    "artificer:reanimator": {
      // Reanimated Companion (3): commanded with the bonus action, Dreadful Swipe 1d4 + INT necrotic at the spell attack (1d6 from 5:
      // Strange Modifications' Ferocity, the template's choice).
      step(k, s) {
        const a = k.n.artificer;
        if (a < 3) return;
        s.addons.push({ name: "Dreadful Swipe", bonusAction: true,
          components: [{ type: "attack", count: 1, toHit: "{dc - 8}", dmg: `${a >= 5 ? "1d6" : "1d4"}+{int}`, dmgType: "necrotic", tag: "companion", companion: true }] });
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        b.support.push({ id: "companionPrecast", name: "Reanimated Companion made before combat", default: true });
        add(b, "bodies", { id: "companion", name: "Reanimated Companion", tag: "companion", precast: "companionPrecast", position: "front", minLevel: at(3),
          ac: "{10 + int}", hp: "{5 + 5 * artificer}", saves: { str: 2, dex: 0, con: 2, int: -2, wis: 0, cha: -2 }, immune: ["poison"],
          dodgeUnless: "Dreadful Swipe", summon: { slot: 1, freePerDay: 1 } });
      },
      notes: ["Ferocity only (from 5); the companion's Death Burst, Jolt to Life, the other modifications, and Refined Reanimation aren't counted."],
    },
    // ---------------- Barbarian ----------------
    "barbarian:berserker": {
      // Frenzy (3): with Reckless Attack while raging, rage-bonus d6s on the first Strength hit each turn.
      weapon(k, comps) {
        if (k.n.barbarian >= 3 && k.reckless) comps.push({ type: "rider", on: "firstHit", dmg: "{rageDmg}d6", needsBuff: "rage", needsReckless: true });
      },
      build(k, b, at) {
        // Mindless Rage (6): immune to Charmed and Frightened while raging.
        if (at(6) < 99) b.defence.lateConditions = (b.defence.lateConditions || []).concat({ src: "rage", conditions: ["charmed", "frightened"], minLevel: at(6) });
        // Retaliation (10): a reaction attack on a creature next to it that damages it.
        add(b, "reactions", { id: "retaliation", name: "Retaliation", kind: "attack", trigger: "damaged", minLevel: at(10) });
        // Intimidating Presence (14): once a day (the Rage use to restore it isn't counted).
        add(b, "spells", { id: "intimidatingPresence", seat: 1, minLevel: at(14) });
      },
    },
    "barbarian:wildHeart": {
      // Rage of the Wilds (3), sheet rageOfTheWilds: "bear" (default) | "wolf"; Eagle not modelled.
      // Power of the Wilds (14), sheet powerOfTheWilds: "ram" (default) | "lion"; Falcon not modelled.
      weapon(k, comps) {
        const s = k.sheet;
        if (k.n.barbarian >= 3 && s.rageOfTheWilds === "wolf")
          comps.push(zero({ id: "wolfRage", name: "Rage of the Wilds: Wolf", effect: { advAll: true }, selfPriced: true, turns: 1 }, { needsBuff: "rage" }));
        if (k.n.barbarian >= 14 && (s.powerOfTheWilds || "ram") === "ram")
          comps.push(zero({ id: "ramPower", name: "Power of the Wilds: Ram", maxSize: 3, effect: { prone: true } }, { needsBuff: "rage" }));
        if (k.n.barbarian >= 14 && s.powerOfTheWilds === "lion")
          comps.push(zero({ id: "lionPower", name: "Power of the Wilds: Lion", effect: { othersDis: true }, turns: 1 }, { needsBuff: "rage" }));
      },
      build(k, b) {
        if ((k.sheet.rageOfTheWilds || "bear") === "bear")
          b.defence.buffResist = { rage: BPS.concat("acid", "cold", "fire", "lightning", "poison", "thunder") };
      },
      notes: ["Rage of the Wilds: Bear or Wolf by sheet (the engine doesn't switch between fights); Eagle, Aspect of the Wilds, Nature Speaker and Falcon aren't modelled."],
      changes: {
        "Rage of the Wilds": ["partial", "Bear or Wolf, fixed by the sheet's rageOfTheWilds (Bear by default): the engine doesn't switch animals between fights. Wolf is taken as Advantage for allies against the creatures it hits. Eagle isn't modelled."],
      },
    },
    "barbarian:worldTree": {
      // Battering Roots (10): Heavy or Versatile weapons also Topple.
      weapon(k, comps) {
        const a = weaponAttack(k, comps);
        if (a && k.n.barbarian >= 10 && !a.topple && (k.w.props.includes("heavy") || k.w.versatile)) a.topple = { dc: "{8 + pb + mod}" };
      },
      build(k, b, at) {
        // Vitality Surge (3): temp HP = Barbarian level on raging (taken as every fight); Life-Giving
        // Force: each of its turns while raging, an ally gains rage-bonus d6s of temp HP.
        b.fightTemp = { amount: "{barbarian}", minLevel: at(3) };
        b.allyTempEachTurn = { amount: "{rageDmg}d6", targets: 1, minLevel: at(3) };
      },
      notes: ["Branches of the Tree and Travel Along the Tree (teleports) aren't modelled; Battering Roots' reach isn't either."],
    },
    "barbarian:zealot": {
      step(k, s) {
        const rage = rageBuff(s);
        // Divine Fury (3): while raging, the first hit each turn +1d6 + half Barbarian level, necrotic or radiant.
        if (rage && k.n.barbarian >= 3) rage.riders = rage.riders.concat({ on: "firstHit", dmg: "1d6+{Math.floor(barbarian / 2)}", dmgType: ["necrotic", "radiant"], tag: "weapon" });
        // Rage of the Gods (14): when it rages, once a day: resistance to necrotic, psychic and radiant.
        if (k.n.barbarian >= 14) {
          s.resources.rageOfTheGods = { name: "Rage of the Gods", max: 1, refresh: "long" };
          s.buffs.push({ id: "rageOfTheGods", name: "Rage of the Gods", cost: { rageOfTheGods: 1 } });
        }
      },
      build(k, b, at) {
        // Warrior of the Gods (3): d12s (4, 5 at 6, 6 at 12, 7 at 17) as a bonus-action self-heal.
        add(b, "heals", { id: "warriorOfTheGods", name: "Warrior of the Gods", uses: "{barbarian >= 17 ? 7 : barbarian >= 12 ? 6 : barbarian >= 6 ? 5 : 4}", dice: "1d12", bonusAction: true, targets: "self", minLevel: at(3) });
        // Fanatical Focus (6): once a rage, reroll a failed save (the + rage bonus isn't counted).
        add(b, "rescues", { id: "fanaticalFocus", name: "Fanatical Focus", kind: "reroll", on: ["ownSave"], uses: "{rages}", minLevel: at(6) });
        // Zealous Presence (10): once a day (the Rage use to restore it isn't counted).
        add(b, "spells", { id: "zealousPresence", seat: 1, minLevel: at(10) });
        if (at(14) < 99) b.defence.buffResist = Object.assign({}, b.defence.buffResist, { rageOfTheGods: ["necrotic", "psychic", "radiant"] });
      },
      notes: ["Rage of the Gods' flight and Revivification aren't modelled."],
    },
    "barbarian:ancestralGuardian": {
      // Ancestral Protectors (3): while raging, the first creature hit each turn has Disadvantage on
      // attacks against anyone else, who also take half its damage, until its next turn.
      weapon(k, comps) {
        if (k.n.barbarian >= 3) comps.push(zero({ id: "ancestralProtectors", name: "Ancestral Protectors", effect: { othersDis: true, othersHalf: true }, turns: 1 }, { needsBuff: "rage" }));
      },
      build(k, b, at) {
        // Spirit Shield (6): reaction, 2d6 (3d6 at 10, 4d6 at 14) off a hit on an ally within 30 ft.
        // Vengeful Ancestors (14): the attacker takes the damage it prevents.
        add(b, "reactions", { id: "spiritShield", name: "Spirit Shield", kind: "interception", range: "party", dice: "{barbarian >= 10 ? 3 : 2}d6", minLevel: at(6), maxLevel: at(14) - 1 },
          { id: "spiritShield", name: "Spirit Shield", kind: "interception", range: "party", dice: "4d6", reflect: "Vengeful Ancestors", minLevel: at(14) });
      },
      notes: ["Consult the Spirits isn't modelled."],
      changes: { "Vengeful Ancestors": ["built", "The attacker takes the 4d6 it prevents, as force (built in the sweep)."] },
    },
    "barbarian:battlerager": {
      step(k, s) {
        // Battlerager Armor (3): a bonus-action spike attack while raging, 1d4 + STR.
        if (k.n.barbarian >= 3) s.addons.push({ name: "Armour spikes", bonusAction: true,
          components: [{ type: "attack", count: 1, toHit: "{pb + mod}", dmg: "1d4+{mod}", tag: "weapon", dmgType: "piercing", needsBuff: "rage" }] });
      },
      build(k, b, at) {
        // Reckless Abandon (6): temp HP = CON mod when it uses Reckless Attack while raging (each turn).
        b.tempOnTurn = { match: "", amount: "{barbarian >= 6 ? Math.max(1, con) : 0}" };
        // Spiked Retribution (14): 3 piercing on a creature that hits it in melee.
        add(b.defence, "retaliate", { name: "Spiked Retribution", dmg: "3", dmgType: "piercing", melee: true, minLevel: at(14) });
      },
      notes: ["Dwarves only, checked when the sheet names a species. Battlerager Charge isn't modelled."],
      changes: { "Spiked Retribution": ["built", "3 piercing on a melee attacker, all fight: it isn't tied to being in a rage (built in the sweep)."] },
    },
    "barbarian:beast": {
      // Form of the Beast (3): the sheet's weapon "beastClaws", "beastBite" or "beastTail" while
      // raging; Claws make one more claw attack each Attack action.
      weapon(k, comps) {
        if (k.n.barbarian >= 3 && k.sheet.weapon === "beastClaws") comps.push(Object.assign({}, weaponAttack(k, comps), { count: 1, needsBuff: "rage" }));
      },
      step(k, s) {
        // Infectious Fury (10): on a hit, WIS save or 2d12 psychic, PB a day.
        if (k.n.barbarian >= 10) {
          s.resources.infectiousFury = { name: "Infectious Fury", max: "{pb}", refresh: "long" };
          s.addons.push({ name: "Infectious Fury", cost: { infectiousFury: 1 },
            components: [{ type: "rider", on: "firstHit", dmg: "2d12", dmgType: "psychic", save: { ability: "wis", dc: "{8 + pb + str}" } }] });
        }
      },
      build(k, b, at) {
        // Call the Hunt (14): allies + 1d6 once a turn; 5 temporary HP for each ally (three taken). PB a day, spread
        // over the day's fights (dayFights: PB 5 covers a four-fight day).
        add(b, "spells", { id: "callTheHunt", seat: "{pb}", minLevel: at(14) });
        b.fightTemp = { amount: "{Math.round(15 * Math.min(1, pb / dayFights))}", minLevel: at(14) };
      },
      notes: ["Bite's healing, Tail's reaction AC and Bestial Soul aren't modelled."],
      changes: {
        "Form of the Beast": ["partial", "The sheet's weapon picks the form (beastClaws, beastBite, beastTail); Claws' extra attack is built. Bite's healing and Tail's reaction AC aren't built yet, and the form doesn't change between rages."],
        "Call the Hunt": ["built", "Three allies, not CON mod; 15 temporary HP each fight while PB uses cover the day's fights (built in the sweep)."],
      },
    },
    "barbarian:stormHerald": {
      // Storm Aura (3), sheet stormAura: "sea" (default) | "desert" | "tundra". It works when it rages
      // and with its bonus action on later turns.
      step(k, s) {
        const env = k.sheet.stormAura || "sea", rage = rageBuff(s), b = k.n.barbarian;
        if (!rage || b < 3) return;
        s.vars.stormFlat = b >= 20 ? 6 : b >= 15 ? 5 : b >= 10 ? 4 : b >= 5 ? 3 : 2;
        s.vars.stormDice = b >= 20 ? 4 : b >= 15 ? 3 : b >= 10 ? 2 : 1;
        if (env === "desert") rage.components = (rage.components || []).concat(
          { type: "auto", dmg: "{stormFlat}", dmgType: "fire", bonusAction: true }, { type: "auto", others: 2, dmg: "{stormFlat}", dmgType: "fire", bonusAction: true });
        if (env === "sea") rage.components = (rage.components || []).concat(
          { type: "save", ability: "dex", onSave: "half", dc: "{8 + pb + con}", dmg: "{stormDice}d6", dmgType: "lightning", bonusAction: true });
      },
      // Raging Storm (14), Sea: when it hits a creature in its aura, its reaction: STR save or Prone.
      weapon(k, comps) {
        if (k.n.barbarian >= 14 && (k.sheet.stormAura || "sea") === "sea")
          comps.push(zero({ id: "ragingStormSea", name: "Raging Storm: Sea", save: "str", dc: "{8 + pb + con}", effect: { prone: true } }, { needsBuff: "rage" }));
      },
      build(k, b, at) {
        const env = k.sheet.stormAura || "sea", type = { desert: "fire", sea: "lightning", tundra: "cold" }[env];
        if (env === "tundra") b.allyTempEachTurn = { amount: "{barbarian >= 20 ? 6 : barbarian >= 15 ? 5 : barbarian >= 10 ? 4 : barbarian >= 5 ? 3 : 2}", targets: "party", minLevel: at(3) };
        // Storm Soul (6) and Shielding Storm (10: allies in its 10 ft aura, taken as its band).
        add(b.defence, "resist", { type, minLevel: at(6) });
        b.defence.auraResist = { name: "Shielding Storm", types: [type], otherShare: 0, minLevel: at(10) };
        // Raging Storm (14), Desert: reaction, fire = half Barbarian level on a creature that hits it (DEX save half).
        if (env === "desert") add(b, "reactions", { id: "ragingStorm", name: "Raging Storm", kind: "rebuke", dmg: "{Math.floor(barbarian / 2)}", save: "dex", noHalf: true, dmgType: "fire", minLevel: at(14) });
      },
      notes: ["Raging Storm's Tundra (speed 0) isn't modelled; Sea's reaction isn't charged against its other reactions."],
      changes: {
        "Shielding Storm": ["built", "Allies in its band (its 10 ft aura taken as the front or back line it fights in) share the resistance."],
        "Raging Storm": ["partial", "Desert (fire back at an attacker) and Sea (on its hit, STR save or Prone; built with batch 2) are built; Tundra (speed 0) needs positions."],
      },
    },
    "barbarian:wildMagic": {
      // Wild Surge (3), as an average of the d8 table (Adam, 30 Oct): the chance a rage has each lasting effect. One roll: 1 in 8.
      // Unstable Backlash (10) gives a second roll in a fight; Controlled Surge (14) takes the better of two each time.
      state(k) { if (k.n.barbarian >= 3) k.extraAc = (k.extraAc || 0) + (k.n.barbarian >= 14 ? 0.41 : k.n.barbarian >= 10 ? 0.23 : 0.125); },
      step(k, s) {
        const b = k.n.barbarian, rage = rageBuff(s);
        if (!rage || b < 3) return;
        // Two of the eight are a bonus action every turn: the spirit's 1d6 force and the bolt's 1d6 radiant.
        const share = b >= 14 ? 0.68 : b >= 10 ? 0.44 : 0.25;
        rage.components = (rage.components || []).concat({ type: "save", ability: "con", dc: "{8 + pb + con}", dmg: "1d6", dmgType: ["force", "radiant"], count: share, bonusAction: true });
      },
      build(k, b, at) {
        // Bolstering Magic (6): an ally +1d3 to attack rolls for 10 minutes (taken as +2), PB a day.
        add(b, "spells", { id: "bolsteringMagic", seat: "{pb}", minLevel: at(6) });
        // Unstable Backlash (10): its second roll a fight takes a reaction (after it's damaged or fails a save while raging).
        if (at(10) < 99) b.reactionReserve = { perFight: 1, name: "Unstable Backlash", minLevel: at(10) };
      },
      notes: ["Wild Surge is an average of its table: a share of + 1 AC and of a bonus-action 1d6, on its own side only. Shadowy Tendrils' one-off damage and temporary HP, retribution, the bolt's blinding, teleporting and difficult terrain aren't counted."],
      changes: {
        "Wild Surge": ["partial", "An average of the d8 table (Adam, 30 Oct): 1 in 8 of + 1 AC, 1 in 4 of a bonus-action 1d6 each turn (built in the sweep)."],
        "Unstable Backlash": ["partial", "Taken as a second roll in each fight: the shares rise to 23% and 44%. Its reaction is reserved, one a fight, spread over the rounds."],
        "Controlled Surge": ["partial", "Each roll the better of two: the shares rise to 41% and 68%."],
      },
    },

    // ---------------- Cleric ----------------
    "cleric:war": {
      step(k, s) {
        // War Priest (3): a bonus-action weapon attack, WIS mod uses, back on a short rest.
        if (k.n.cleric >= 3) {
          s.resources.warPriest = { name: "War Priest", max: "{Math.max(1, wis)}", refresh: "short" };
          s.addons.push({ name: "War Priest attack", cost: { warPriest: 1 }, bonusAction: true, components: [Object.assign({}, s.weaponAttack, { count: 1 })] });
        }
      },
      build(k, b, at) {
        // Guided Strike (3): Channel Divinity, +10 to a missed attack, its own or an ally's (reaction).
        add(b, "rescues", { id: "guidedStrike", name: "Guided Strike", kind: "bonus", amount: 10, on: ["ownAttack", "allyAttack"], reaction: "ally", resource: "cd", minLevel: at(3) });
        // A Channel Divinity left just before a short rest (one comes back) goes on Divine Spark's healing.
        add(b, "restHeals", { id: "divineSpark", name: "Divine Spark", rescue: "guidedStrike", dice: "{cleric >= 7 ? 2 : 1}d8+{wis}", minLevel: at(3) });
        add(b.defence, "resist", ...BPS.map(type => ({ type, minLevel: at(17) })));   // Avatar of Battle
        // War God's Blessing (6): Shield of Faith or Spiritual Weapon by Channel Divinity, without Concentration.
        cdFeature(b, "warGodsShield", at(6));
        const sw = b.spells.find(r => r.id === "spiritualWeapon");
        if (sw && at(6) < 99) Object.assign(sw, { free: "cd", noConcFrom: at(6) });
      },
      changes: { "War God's Blessing": ["built", "Spiritual Weapon's free casts take Channel Divinity, and all its casts lose Concentration from 6 (built in the sweep)."] },
    },
    "cleric:life": {
      build(k, b, at) {
        // Disciple of Life (3), Blessed Healer (6), Supreme Healing (17).
        b.healBonus = { plus: at(3), self: at(6), max: at(17) };
        cdFeature(b, "preserveLife", at(3));
      },
      changes: { "Preserve Life": ["built", "Taken as a third of 5 × Cleric level to each of the three most hurt."] },
    },
    "cleric:light": {
      step(k, s) {
        // Radiance of the Dawn (3): Channel Divinity, 30 ft, CON save, 2d10 + Cleric level radiant, half on a success.
        if (k.n.cleric >= 3) s.options.push({ name: "Radiance of the Dawn", cost: { cd: 1 }, addons: false,
          components: [{ type: "save", area: "all", ability: "con", onSave: "half", dc: "{8 + pb + wis}", dmg: "2d10+{cleric}", dmgType: "radiant" }] });
        // Corona of Light (17): a Magic action, WIS mod times a day: for the fight (a minute), Disadvantage on
        // saves against Radiance of the Dawn and its Fire and Radiant spells (+ 4 DC). Its own turn, so the
        // planner casts it when the rounds left make it worth more than that turn's damage.
        if (k.n.cleric >= 17) {
          s.resources.corona = { name: "Corona of Light", max: "{Math.max(1, wis)}", refresh: "long" };
          s.buffs.push({ id: "corona", name: "Corona of Light", start: "cast", dcBonus: 4, dcTypes: ["fire", "radiant"] });
          s.options.push({ name: "Corona of Light", cost: { corona: 1 }, startsBuff: "corona", addons: false, components: [] });
        }
      },
      build(k, b, at) {
        // Warding Flare (3): reaction, Disadvantage on an attack against it or an ally, WIS mod a day.
        add(b, "rescues", { id: "wardingFlare", name: "Warding Flare", kind: "advantage", on: ["attackOnSelf", "attackOnAlly"], reaction: true, uses: "{Math.max(1, wis)}", minLevel: at(3) });
      },
      notes: ["Improved Warding Flare's temp HP isn't modelled."],
      changes: {
        "Warding Flare": ["partial", "The Disadvantage reaction is built; Improved Warding Flare's temp HP (6) isn't built yet."],
        "Corona of Light": ["built", "Disadvantage on those saves as + 4 DC, while it's up: a turn of its own (its Magic action), WIS mod times a day."],
      },
    },
    "cleric:trickery": {
      step(k, s) {
        // Invoke Duplicity (3): Channel Divinity, a bonus action: Advantage on its attacks (taken as
        // all of them: the duplicate stands next to its targets).
        if (k.n.cleric >= 3) {
          s.buffs.push({ id: "duplicity", name: "Invoke Duplicity", start: "cast", advantage: true });
          // Improved Duplicity (17): allies have Advantage on the creature it's next to, taken as the one it attacks.
          s.openers.push(Object.assign({ name: "Invoke Duplicity", buff: "duplicity", cost: { cd: 1 }, turns: "any" },
            k.n.cleric >= 17 ? { components: [zero({ id: "sharedDistraction", name: "Shared Distraction", turns: 3, effect: { advAll: true } })] } : {}));
        }
      },
      build(k, b, at) { add(b, "onTurn", { match: "Invoke Duplicity", name: "Healing Illusion", heal: "{cleric}", minLevel: at(17) }); },
      notes: ["Casting from the duplicate's space and Trickster's Transposition aren't modelled."],
      changes: {
        "Invoke Duplicity": ["partial", "Advantage on all its attacks for the fight (the duplicate taken as next to its targets), a bonus action and Channel Divinity the engine uses when it pays; casting from the duplicate's space skipped."],
        "Improved Duplicity": ["built", "Allies' Advantage on the creature it hits, for three of its turns; the healing when the turn starts, not when it ends (built in the sweep)."],
      },
    },
    "cleric:knowledge": {
      state(k) { if (k.n.cleric >= 6) k.extraSaves = (k.extraSaves || []).concat("int"); },   // Unfettered Mind
      step(k, s) {
        // Divine Foreknowledge (17): a bonus action, Advantage on its attacks for the fight, once a day.
        if (k.n.cleric >= 17) {
          s.resources.foreknowledge = { name: "Divine Foreknowledge", max: 1, refresh: "long" };
          s.buffs.push({ id: "foreknowledge", name: "Divine Foreknowledge", start: "cast", advantage: true });
          s.openers.push({ name: "Divine Foreknowledge", buff: "foreknowledge", cost: { foreknowledge: 1 }, turns: "any" });
        }
      },
      notes: ["Mind Magic and the saves and checks part of Divine Foreknowledge aren't modelled."],
      changes: { "Divine Foreknowledge": ["partial", "Advantage on its attacks for one fight a day; Advantage on its saves isn't built yet (restoring it with a 6th+ slot isn't counted)."] },
    },
    "cleric:forge": {
      // Blessing of the Forge (3), sheet forgeBlessing: "armor" (default, +1 AC) | "weapon" (+1);
      // Soul of the Forge (6): +1 AC in heavy armour.
      state(k) {
        if (k.n.cleric < 3) return;
        if (k.sheet.forgeBlessing === "weapon") k.extraWeaponBonus = (k.extraWeaponBonus || 0) + 1;
        else k.extraAc = (k.extraAc || 0) + 1;
        if (k.n.cleric >= 6 && k.armorType === "heavy") k.extraAc = (k.extraAc || 0) + 1;
      },
      build(k, b, at) {
        add(b.defence, "resist", { type: "fire", minLevel: at(6) });
        if (at(17) < 99) add(b.defence, "immune", "fire");
        if (k.armorType === "heavy") add(b.defence, "resist", ...BPS.map(type => ({ type, minLevel: at(17) })));
      },
      notes: ["Saint of Forge and Fire's resistance is to non-magical weapons: taken as all bludgeoning, piercing and slashing."],
    },
    "cleric:grave": {
      // Pull of Death (3): once a turn +1d4 necrotic (1d6 at 11) on a creature already hurt (taken as every turn).
      weapon(k, comps) {
        if (k.n.cleric >= 3) comps.push({ type: "rider", on: "firstHit", dmg: k.n.cleric >= 11 ? "1d6" : "1d4", dmgType: "necrotic" });
      },
      build(k, b, at) {
        cdFeature(b, "pathToTheGrave", at(3));
        // Sentinel at Death's Door (6): reaction, halve a hit on itself or a bloodied ally, WIS mod a day.
        add(b, "reactions", { id: "sentinelAtDeathsDoor", name: "Sentinel at Death's Door", kind: "interception", halve: true, self: true, range: "party",
          uses: "{Math.max(1, wis)}", minLevel: at(6) });
        // Divine Reaper (17), Keeper of Souls: twice its Cleric level back when it drops a creature, once a rest.
        b.dropHeal = { amount: "{2 * cleric}", name: "Keeper of Souls", minLevel: at(17) };
      },
      notes: ["Return to Life, Enhanced Necromancy and Pull of Death on spells aren't modelled."],
      changes: {
        "Circle of Mortality": ["partial", "Pull of Death on its weapon hits is built (taken as every turn); on spells it isn't. Return to Life skipped: nobody is at 0 HP in a fight."],
        "Divine Reaper": ["partial", "Keeper of Souls heals the Cleric when it drops a creature, once a rest; Enhanced Necromancy's second target isn't built (built in the sweep)."],
      },
    },
    "cleric:order": {
      // Order's Wrath (17): its Divine Strike curses the creature: the next ally hit adds 2d8 psychic.
      weapon(k, comps) {
        if (k.n.cleric >= 17 && (k.sheet.blessedStrikes || "divineStrike") === "divineStrike")
          comps.push(zero({ id: "ordersWrath", name: "Order's Wrath", effect: { nextHit: "2d8" }, turns: 1 }));
      },
      // Voice of Authority (3): a slotted spell on an ally lets that ally make a reaction attack (engine piece 5).
      build(k, b, at) {
        if (at(3) < 99) b.voiceOfAuthority = { minLevel: at(3) };
        cdFeature(b, "ordersDemand", at(3));
        // Embodiment of the Law (6): each enchantment spell on its list also as a bonus action.
        // (sim/spells.js makes these copies; it loads after the builds, so the list is named here.)
        if (at(6) < 99) for (const r of b.spells.slice()) if (["bless", "command", "holdPerson", "heroism", "calmEmotions", "holdMonster", "dominatePerson", "massSuggestion", "suggestion"].includes(r.id)) b.spells.push({ id: `${r.id}BA`, minLevel: at(6) });
      },
      changes: {
        "Voice of Authority": ["built", "A slotted spell on an ally lets the biggest damage dealer among its allies make a reaction attack (built with batch 4)."],
        "Order's Demand": ["built", "A WIS save or it loses its attacks on the party until it takes damage; the end of the Cleric's next turn isn't tracked (built in the sweep)."],
        "Embodiment of the Law": ["built", "Its enchantment spells also as a bonus action; its WIS-a-day limit isn't tracked (built in the sweep)."],
        "Order's Wrath": ["built", "Only when Blessed Strikes is Divine Strike (the default)."],
      },
    },
    "cleric:peace": {
      build(k, b, at) {
        // Emboldening Bond (3): PB creatures +1d4 once a turn on attacks and saves (like Bless), PB a day.
        add(b, "spells", { id: "emboldeningBond", seat: "{pb}", minLevel: at(3) });
        cdFeature(b, "balmOfPeace", at(3));
      },
      notes: ["Protective Bond and Expansive Bond (teleporting to take a hit) aren't modelled."],
    },
    "cleric:twilight": {
      build(k, b, at) {
        // Twilight Sanctuary (3); with Twilight Shroud's half cover from 17.
        cdFeature(b, "twilightSanctuary", at(3));
        b.spells[b.spells.length - 1].maxLevel = at(17) - 1;
        cdFeature(b, "twilightShroud", at(17));
      },
      notes: ["Vigilant Blessing (initiative), Eyes of Night and Steps of Night aren't modelled."],
    },
    "cleric:arcana": {
      build(k, b, at) { cdFeature(b, "fortifyingSpell", at(3)); },
      notes: ["Student of Arcana's Wizard cantrips are allowed by the build check; Dispelling Recovery isn't modelled yet."],
      changes: { "Modify Magic": ["partial", "Fortifying Spell's temporary HP by Channel Divinity, as a free choice; Tenacious Spell's 1d6 isn't built (built in the sweep)."] },
    },

    // ---------------- Rogue ----------------
    "rogue:thief": {
      // Thief's Reflexes (17): two turns in each fight's first round.
      step(k, s) { if (k.n.rogue >= 17) s.round1 = Object.assign({}, s.round1, { extraTurn: true }); },
      notes: ["Fast Hands, Second-Story Work, Supreme Sneak and Use Magic Device aren't modelled."],
    },
    "rogue:assassin": {
      step(k, s) {
        if (k.n.rogue < 3) return;
        // Assassinate (3): round 1, Advantage against creatures that haven't acted (taken as half of
        // them), and a Sneak Attack hit adds the Rogue level. Death Strike (17): round 1, a Sneak
        // Attack hit makes it CON save or take the Sneak Attack dice again.
        const riders = [{ on: "firstHit", dmg: "{rogue}", sneak: true }];
        if (k.n.rogue >= 17) riders.push({ on: "firstHit", dmg: "{sa}d6", sneak: true, save: { ability: "con", dc: "{8 + pb + dex}" } });
        s.round1 = Object.assign({}, s.round1, { buffs: [{ buff: { id: "assassinate", name: "Assassinate", riders }, share: 1 },
          { buff: { id: "assassinateAdv", name: "Assassinate (Advantage)", advantage: true }, share: 0.5 }] });
      },
      notes: ["Envenom Weapons (13) adds 2d6 poison to the Poison Cunning Strike. Death Strike doubles the Sneak Attack dice only, not the weapon's."],
      changes: { "Death Strike": ["partial", "On a failed CON save the Sneak Attack dice deal again; the weapon's own damage isn't doubled."] },
    },
    "rogue:arcaneTrickster": {
      state(k) { if (k.n.rogue >= 3) k.third = Object.assign({}, k.third, { rogue: "int" }); },
      // Versatile Trickster (13): Trip also on one other creature near the hand, taken as a second chance on the first
      // effect's rider: a Prone rider on another creature, by the same DEX save.
      step(k, s) {
        if (k.n.rogue >= 13) for (const o of s.options) if (/Cunning Strike: Trip/.test(o.name)) o.components = o.components.concat({ type: "save", ability: "dex", dc: "{8 + pb + dex}", dmg: "0", area: 1, onFail: { id: "versatileTrickster", name: "Prone (Versatile Trickster)", maxSize: 3, effect: { prone: true } } });
        if (k.n.rogue >= 17) s.resources.spellThief = { name: "Spell Thief", max: 1, refresh: "long" };
      },
      build(k, b, at) { if (at(17) < 99) b.counterFeature = { name: "Spell Thief", resource: "spellThief", save: "int", minLevel: at(17) }; },
      notes: ["Mage Hand Legerdemain and Magical Ambush aren't modelled."],
      changes: {
        "Versatile Trickster": ["built", "Cunning Strike's Trip also tries one other creature, on a DEX save, on any turn with a hit or not (built in the sweep)."],
        "Spell Thief": ["partial", "Stops one creature's spell a day, on its INT save; casting the stolen spell isn't built (built in the sweep)."],
      },
    },
    "rogue:soulknife": {
      step(k, s) {
        const r = k.n.rogue;
        if (r < 3) return;
        s.vars.psiDie = r >= 17 ? 12 : r >= 11 ? 10 : r >= 5 ? 8 : 6;
        s.resources.psi = { name: "Psionic Energy dice", max: "{2 * pb}", refresh: 1 };
        // Psychic Blades (3): the sheet's weapon "psychicBlade"; a second 1d4 blade as a bonus action.
        if (k.sheet.weapon === "psychicBlade") s.addons.push({ name: "Second psychic blade", bonusAction: true,
          components: [{ type: "attack", count: 1, toHit: "{pb + mod}", dmg: "1d4", tag: "weapon", dmgType: "psychic" }] });
        // Rend Mind (17): a Sneak Attack hit, WIS save or Stunned (repeating), once a day.
        if (r >= 17) {
          s.resources.rendMind = { name: "Rend Mind", max: 1, refresh: "long" };
          const base = s.options[0];
          s.options.push(Object.assign({}, base, { name: `${base.name} (Rend Mind)`, cost: Object.assign({}, base.cost, { rendMind: 1 }),
            components: base.components.map(c => (c.sneak ? Object.assign({}, c, { onHit: { id: "rendMind", conditions: ["stunned"], name: "Rend Mind", save: "wis", dc: "{8 + pb + dex}", repeatSave: true, effect: { loseTurn: true, advAll: true } } }) : c)) }));
        }
      },
      build(k, b, at) {
        // Homing Strikes (9): a missed attack + an energy die.
        add(b, "rescues", { id: "homingStrikes", name: "Homing Strikes", kind: "die", amount: "{psiDie}", on: ["ownAttack"], resource: "psi", minLevel: at(9) });
      },
      notes: ["The second blade adds no ability modifier (as an off-hand Light attack). Psychic Teleportation and Psychic Veil aren't modelled."],
      changes: {
        "Psychic Blades": ["built", "The sheet's weapon psychicBlade (1d6 psychic, finesse, Vex); the bonus-action 1d4 blade adds no ability modifier."],
        "Psychic Veil": ["skipped", "Invisibility isn't modelled (Adam, 30 Oct: a limit of the model, not a weak feature)."],
      },
    },
    "rogue:phantom": {
      step(k, s) {
        if (k.n.rogue < 3) return;
        // Wails from the Grave (3): after Sneak Attack, half its dice (rounded up) as necrotic to a
        // second creature, DEX mod a day; Death's Friend (17): the first creature takes it too.
        // Tokens of the Departed (9): two soul trinkets a day, each a free Wails (Death's Knell).
        s.resources.wails = { name: "Wails from the Grave", max: k.n.rogue >= 9 ? "{Math.max(1, dex) + 2}" : "{Math.max(1, dex)}", refresh: "long" };
        const comps = [{ type: "auto", others: 1, afterHit: true, dmg: "{Math.ceil(sa / 2)}d6", dmgType: "necrotic" }];
        if (k.n.rogue >= 17) comps.push({ type: "rider", on: "firstHit", dmg: "{Math.ceil(sa / 2)}d6", dmgType: "necrotic" });
        s.addons.push({ name: "Wails from the Grave", cost: { wails: 1 }, components: comps });
      },
      build(k, b, at) {
        add(b, "spells", { id: "ghostWalk", seat: 1, minLevel: at(13) });
        // Life Essence: Advantage on CON saves while it has a soul trinket.
        if (at(9) < 99) b.defence.advSavesFrom = Object.assign({}, b.defence.advSavesFrom, { con: at(9) });
      },
      notes: ["Voice of Death isn't modelled; Ghost Walk counts its Disadvantage on attacks against it."],
      changes: {
        "Tokens of the Departed": ["built", "RHW: Advantage on CON saves, and two trinkets a day as two more Wails from the Grave; Spirit Query isn't modelled (built in the sweep)."],
        "Death's Friend": ["partial", "Wails also hit the first creature; a trinket back each fight waits on Tokens of the Departed."],
      },
    },
    "rogue:inquisitive": {
      step(k, s) {
        // Insightful Fighting (3): a bonus action, Sneak Attack against that creature without Advantage
        // or an ally next to it (the opposed check taken as succeeding).
        // A choice: its bonus action on a turn, when Sneak Attack would otherwise miss out.
        if (k.n.rogue >= 3) {
          s.buffs.push({ id: "insightful", name: "Insightful Fighting", start: "cast", sneakFree: true });
          s.openers.push({ name: "Insightful Fighting", buff: "insightful", cost: {}, turns: "any" });
        }
      },
      weapon(k, comps) {
        // Eye for Weakness (17): +3d6 Sneak Attack against the creature it read.
        if (k.n.rogue >= 17) comps.push({ type: "rider", on: "firstHit", dmg: "3d6", sneak: true, needsBuff: "insightful" });
      },
      notes: ["Insightful Fighting is taken as working every fight (its opposed check isn't rolled)."],
      changes: { "Insightful Fighting": ["built", "A bonus action the engine takes when Sneak Attack would otherwise miss out; its opposed check is taken as succeeding."] },
    },
    "rogue:mastermind": {
      // Master of Tactics (3): the Help action as a bonus action at 30 ft.
      build(k, b, at) { if (at(3) < 99) add(b, "helps", { id: "masterOfTactics", name: "Master of Tactics (Help)", uses: 600, minLevel: at(3) }); },
      notes: ["Misdirection and the social features aren't modelled."],
      changes: { "Misdirection": ["skipped", "It needs a creature next to it giving cover: positions (Adam, 30 Oct: a limit of the model)."] },
    },
    "rogue:scout": {
      // Ambush Master (13): the first creature it hits in round 1: attacks on it have Advantage until its next turn.
      weapon(k, comps) { if (k.n.rogue >= 13) comps.push(zero({ id: "ambushMaster", name: "Ambush Master", onlyRound: 1, turns: 1, effect: { advAll: true } })); },
      step(k, s) {
        // Sudden Strike (17): a bonus-action attack with a second Sneak Attack on a different creature.
        if (k.n.rogue >= 17) s.addons.push({ name: "Sudden Strike", bonusAction: true,
          components: [Object.assign({}, s.weaponAttack, { count: 1, others: 1, othersOnly: true, dmg: `${s.weaponAttack.dmg}+{sa}d6` })] });
      },
      notes: ["Skirmisher, Survivalist and Superior Mobility are movement."],
      changes: {
        "Ambush Master": ["built", "Attacks on the creature it hits in round 1 have Advantage until its next turn; Advantage on Initiative isn't counted (built in the sweep)."],
        "Sudden Strike": ["built", "Its damage, with the second Sneak Attack, counts as damage to other creatures."],
      },
    },
    "rogue:swashbuckler": {
      // Rakish Audacity (3): Sneak Attack with no ally near when no other creature is next to it.
      build(k, b, at) {
        if (at(3) < 99) b.sneakAlone = true;
        add(b, "rescues", { id: "masterDuelist", name: "Master Duelist", kind: "advantage", on: ["ownAttack"], uses: 1, shortRest: 1, minLevel: at(17) });
        add(b, "spells", { id: "panache", seat: 6, minLevel: at(9) });   // Panache (9): once a fight at most
      },
      notes: ["Rakish Audacity is taken as working whenever no one else fights on the front line."],
      changes: {
        "Rakish Audacity": ["partial", "Sneak Attack counts even with no one else on the front line (no positions to check that no other creature is next to it); the CHA to initiative skipped."],
        "Panache": ["built", "An action, a choice like a spell: a WIS save stands in for the contested check, and the goad lasts the fight (built in the sweep)."],
      },
    },
    "rogue:scionOfTheThree": {
      weapon(k, comps) {
        // Dread Incarnate (17): Sneak Attack dice of 1 or 2 count as 3.
        if (k.n.rogue >= 17) for (const c of comps) if (c.sneak) c.dice = { min: 3 };
      },
      build(k, b, at) {
        // Dread Allegiance (3), sheet scionResist (default "necrotic").
        add(b.defence, "resist", { type: k.sheet.scionResist || "necrotic", minLevel: at(3) });
        // Bloodthirst (3): reaction melee attack when an enemy becomes bloodied, INT mod a day.
        // Aura of Malevolence (13): INT mod more around it, taken as on one creature (die: a mean of INT mod).
        const die = Math.max(1, 2 * k.m.int - 1);
        add(b, "reactions", { id: "bloodthirst", name: "Bloodthirst", kind: "attack", trigger: "bloodied", uses: "{Math.max(1, int)}", minLevel: at(3), maxLevel: at(13) - 1 },
          { id: "bloodthirst", name: "Bloodthirst", kind: "attack", trigger: "bloodied", uses: "{Math.max(1, int)}", die, minLevel: at(13) });
      },
      notes: ["Strike Fear (9) adds the Terrify Cunning Strike. The cantrip isn't modelled."],
      changes: {
        "Dread Allegiance": ["partial", "The resistance from the sheet's scionResist (necrotic by default); the cantrip isn't built."],
        "Bloodthirst": ["built", "Its trigger is taken as one creature becoming bloodied every other round while any stand."],
        "Aura of Malevolence": ["built", "INT mod on one creature with each Bloodthirst that hits, not everything near it (built in the sweep)."],
      },
    },

    // ---------------- Ranger (batch 2) ----------------
    "ranger:drakewarden": {
      // Drake Companion (3): the drake as a body (build.bodies), Draconic Essence from the sheet's
      // drakeElement ("lightning" by default; acid, cold, fire, lightning or poison). Its Bite takes the
      // ranger's bonus action (+3 + PB, 1d6 + PB piercing), +1d6 of its element from 7 (Bond of Fang and
      // Scale), 2d6 from 15 (Perfected Bond); uncommanded, it dodges. Infused Strikes: once a round 1d6
      // of its element on an ally's weapon hit, counted as the ranger's damage (as Alex's drake).
      step(k, s) {
        const r = k.n.ranger, el = k.sheet.drakeElement || "lightning";
        if (r < 3) return;
        s.buffs.push({ id: "drake", name: "Drake companion", components: [{ type: "auto", dmg: "1d6", dmgType: el, tag: "drake" }] });
        s.addons.push({ name: "Drake Bite", bonusAction: true, components: [{ type: "attack", count: 1, toHit: "{3 + pb}", dmg: "1d6+{pb}", tag: "drake", dmgType: "piercing", companion: true }]
          .concat(r >= 7 ? [{ type: "rider", on: "everyHit", tag: "drake", dmg: r >= 15 ? "2d6" : "1d6", dmgType: el }] : []) });
        // Drake's Breath (11): 30-ft cone, DEX save for half, 8d6 (10d6 at 15), once a day or a 3rd+ slot.
        if (r >= 11) {
          s.resources.drakesBreath = { name: "Drake's Breath", max: 1, refresh: "long" };
          s.options.push({ name: "Drake's Breath", slot: { min: 3, free: "drakesBreath" },
            components: [{ type: "save", area: "all", ability: "dex", onSave: "half", dc: "{8 + pb + wis}", dmg: r >= 15 ? "10d6" : "8d6", dmgType: ["acid", "cold", "fire", "lightning", "poison"] }] });
        }
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        const el = k.sheet.drakeElement || "lightning";
        // Out before each fight (a tick box), or summoned with its action: free once a day, then a slot.
        b.support.push({ id: "drakePrecast", name: "Drake summoned before combat", default: true });
        add(b, "bodies", { id: "drake", name: "Drake", tag: "drake", precast: "drakePrecast", position: "front", minLevel: at(3),
          ac: "{14 + pb}", hp: "{5 + 5 * ranger}", immune: [el], saves: { str: 3, dex: "{1 + pb}", con: 2, int: -1, wis: "{2 + pb}", cha: -1 },
          dodgeUnless: "Drake Bite", summon: { slot: 1, freePerDay: 1 } });
        add(b.defence, "resist", { type: el, minLevel: at(7) });   // Bond of Fang and Scale
        // Perfected Bond (15): Reflexive Resistance, PB a day, its reaction halves a hit.
        add(b, "reactions", { id: "reflexiveResistance", name: "Reflexive Resistance", kind: "halveHit", uses: "{pb}", minLevel: at(15) });
      },
      notes: ["Draconic Gift (languages, Thaumaturgy) and riding the drake aren't modelled; Reflexive Resistance is used on the ranger, not the drake."],
    },
    "ranger:hunter": {
      // Hunter's Prey (3): Colossus Slayer (+1d8 once a turn on a creature missing HP: taken as every
      // turn) rides each weapon turn; Horde Breaker (one more attack on a second creature next to it) is a
      // copy of each weapon turn without it. The engine picks turn by turn (the rules: after each rest).
      weapon(k, comps) {
        if (k.n.ranger >= 3) comps.push({ type: "rider", on: "firstHit", dmg: "1d8", tag: "weapon", colossus: true });
      },
      step(k, s) {
        const r = k.n.ranger;
        if (r < 3) return;
        s.options = s.options.concat(s.options.filter(o => (o.components || []).some(c => c.colossus)).map(o => Object.assign({}, o, {
          name: `${o.name} (Horde Breaker)`,
          components: o.components.filter(c => !c.colossus).concat(Object.assign({}, s.weaponAttack, { count: 1, others: 1, othersOnly: true })),
        })));
        // Superior Hunter's Prey (11): once a turn, Hunter's Mark's die also hits a second creature.
        const hm = s.buffs.find(x => x.id === "huntersMark");
        if (hm && r >= 11) hm.components = (hm.components || []).concat({ type: "auto", others: 1, afterHit: true, dmg: r >= 20 ? "1d10" : "1d6", dmgType: "force", spell: true });
      },
      build(k, b, at) {
        // Defensive Tactics (7), Multiattack Defense: a creature that hits it has Disadvantage on its other
        // attacks on it that turn (taken as one attack a round at Disadvantage, no reaction).
        add(b, "rescues", { id: "multiattackDefense", name: "Multiattack Defense", kind: "advantage", on: ["attackOnSelf"], uses: 999, minLevel: at(7) });
        // Superior Hunter's Defense (15): reaction, resistance to a hit's damage.
        add(b, "reactions", { id: "superiorHuntersDefense", name: "Superior Hunter's Defense", kind: "halveHit", minLevel: at(15) });
      },
      notes: ["Escape the Horde and Hunter's Lore aren't modelled."],
      changes: {
        "Hunter's Prey": ["built", "Colossus Slayer on every weapon turn (taken as every turn: a creature already hurt), Horde Breaker as a copy of each weapon turn: the engine picks turn by turn rather than after each rest."],
        "Defensive Tactics": ["partial", "Multiattack Defense taken as one attack on it a round at Disadvantage; Escape the Horde isn't modelled."],
      },
    },
    "ranger:beastMaster": {
      // Primal Companion (3): the sheet's primalBeast "land" (default) | "sea" | "sky" as a body: AC 13 +
      // WIS, HP 5 + 5 × Ranger level (sky 4 + 4 ×), Beast's Strike at the ranger's spell attack: 1d8 + 2 +
      // WIS (sea 1d6 + 2, sky 1d4 + 3), commanded with the bonus action; uncommanded, it dodges.
      step(k, s) {
        const r = k.n.ranger, beast = BEASTS[k.sheet.primalBeast || "land"] || BEASTS.land;
        if (r < 3) return;
        // Exceptional Training (7): its strikes may deal Force damage (the better type against each target).
        const strike = { type: "attack", count: r >= 11 ? 2 : 1, toHit: "{pb + wis}", dmg: `${beast.dmg}+{wis}`, tag: "beast", dmgType: r >= 7 ? [beast.type, "force"] : beast.type };
        // Bestial Fury (11): two strikes a command, and Hunter's Mark's die on its first hit while the mark is up.
        const comps = [strike].concat(r >= 11 ? [{ type: "rider", on: "firstHit", dmg: r >= 20 ? "1d10" : "1d6", dmgType: "force", tag: "beast", needsBuff: "huntersMark", spell: true }] : []);
        s.addons.push({ name: "Beast's Strike", bonusAction: true, components: comps });
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        const beast = BEASTS[k.sheet.primalBeast || "land"] || BEASTS.land;
        b.support.push({ id: "beastPrecast", name: "Primal companion out before combat", default: true });
        // Primal Bond: + PB to its saves.
        add(b, "bodies", { id: "beast", name: beast.name, tag: "beast", precast: "beastPrecast", position: "front", minLevel: at(3),
          ac: "{13 + wis}", hp: beast.hp, saves: Object.fromEntries(Object.entries(beast.saves).map(([a, v]) => [a, `{${v} + pb}`])), dodgeUnless: "Beast's Strike" });
      },
      notes: ["The primal companion can't be brought back in a fight (reviving it takes a minute); the Attack action's attack given up to command it, the Land beast's charge and the Sea beast's grapple aren't modelled."],
      changes: {
        "Share Spells": ["skipped", "None of the templates' modelled Ranger spells target only the ranger, so there's nothing to share."],
      },
    },
    "ranger:gloomStalker": {
      // Iron Mind (7): WIS save proficiency (INT if it already has WIS).
      state(k) {
        if (k.n.ranger < 7) return;
        const first = window.DPR_CLASSES.CLASSES[k.first].saves;
        k.extraSaves = (k.extraSaves || []).concat(first.includes("wis") ? "int" : "wis");
      },
      step(k, s) {
        const r = k.n.ranger;
        if (r < 3) return;
        // Dread Ambusher (3): Dreadful Strike once a turn, +2d6 psychic (2d8 at 11), WIS mod a day.
        // Stalker's Flurry (11), Sudden Strike: the same damage to another creature next to the target.
        s.resources.dreadfulStrike = { name: "Dreadful Strike", max: "{Math.max(1, wis)}", refresh: "long" };
        const die = r >= 11 ? "2d8" : "2d6";
        s.addons.push({ name: "Dreadful Strike", cost: { dreadfulStrike: 1 }, components: [{ type: "rider", on: "firstHit", dmg: die, dmgType: "psychic", tag: "weapon" }]
          .concat(r >= 11 ? [{ type: "auto", others: 1, afterHit: true, dmg: die, dmgType: "psychic" }] : []) });
      },
      build(k, b, at) {
        // Shadowy Dodge (15): reaction, Disadvantage on an attack against it (the teleport isn't counted).
        add(b, "rescues", { id: "shadowyDodge", name: "Shadowy Dodge", kind: "advantage", on: ["attackOnSelf"], reaction: true, uses: 999, minLevel: at(15) });
      },
      notes: ["Dread Ambusher's initiative bonus and leap, Umbral Sight and Mass Fear aren't modelled."],
    },
    "ranger:feyWanderer": {
      // Dreadful Strikes (3): once a turn, +1d4 psychic on a weapon hit (1d6 at 11).
      weapon(k, comps) {
        if (k.n.ranger >= 3) comps.push({ type: "rider", on: "firstHit", dmg: k.n.ranger >= 11 ? "1d6" : "1d4", dmgType: "psychic", tag: "weapon" });
      },
      build(k, b, at) {
        // Fey Reinforcements (11): Summon Fey (always known from 9) free once a day, and without concentration.
        const sf = b.spells.find(r => r.id === "summonFey");
        if (sf && at(11) < 99) Object.assign(sf, { armaFrom: at(11), noConcFrom: at(11) });
        // Beguiling Twist (7): Advantage on saves against Charmed and Frightened; a reaction on a passed save, WIS save or Frightened.
        if (at(7) < 99) {
          add(b.defence, "condAdvantage", { conditions: ["charmed", "frightened"], minLevel: at(7) });
          add(b, "reactions", { id: "beguilingTwist", name: "Beguiling Twist", kind: "rebuke", trigger: "saved", share: 0.1, save: null, onFail: { id: "beguilingTwist", name: "Frightened", conditions: ["charmed", "frightened"], save: "wis", repeatSave: true, effect: { attackDis: true } }, minLevel: at(7) });
        }
      },
      notes: ["Fey Reinforcements' Summon Fey without concentration lasts the fight (its minute). Otherworldly Glamour and Misty Wanderer aren't modelled."],
      changes: {
        "Beguiling Twist": ["built", "The Advantage, and a reaction on a tenth of its passed saves (those against a charm or fear), its own only (built in the sweep)."],
        "Fey Reinforcements": ["built", "Summon Fey free once a day from Ranger 11, cast without concentration (built with batch 3)."],
      },
    },
    "ranger:horizonWalker": {
      // Distant Strike (11): with the Attack action, one more attack on a third creature (taken as one
      // more attack on another creature).
      weapon(k, comps, o) {
        const a = weaponAttack(k, comps);
        if (a && k.n.ranger >= 11 && !o.count) comps.push(Object.assign({}, a, { count: 1, others: 1, othersOnly: true }));
      },
      step(k, s) {
        // Planar Warrior (3): a bonus action, the next hit this turn adds 1d8 force (2d8 at 11).
        if (k.n.ranger >= 3) s.addons.push({ name: "Planar Warrior", bonusAction: true,
          components: [{ type: "rider", on: "firstHit", dmg: k.n.ranger >= 11 ? "2d8" : "1d8", dmgType: "force", tag: "weapon" }] });
      },
      build(k, b, at) {
        add(b, "reactions", { id: "spectralDefense", name: "Spectral Defense", kind: "halveHit", minLevel: at(15) });   // Spectral Defense (15)
      },
      notes: ["Planar Warrior's turning the hit's own damage into force isn't counted (only its extra die). Detect Portal and Ethereal Step aren't modelled."],
    },
    "ranger:monsterSlayer": {
      step(k, s) {
        // Slayer's Prey (3): a bonus action, the first hit each turn on that creature +1d6, until a rest.
        if (k.n.ranger >= 3) {
          s.buffs.push({ id: "slayersPrey", name: "Slayer's Prey", start: "cast", lasts: "rest", riders: [{ on: "firstHit", dmg: "1d6", tag: "weapon" }] });
          s.openers.push({ name: "Slayer's Prey", buff: "slayersPrey", cost: {}, turns: "any" });
        }
        // Magic-User's Nemesis (11): once a short rest.
        if (k.n.ranger >= 11) s.resources.nemesis = { name: "Magic-User's Nemesis", max: 1, refresh: "short" };
      },
      build(k, b, at) {
        // Supernatural Defense (7): +1d6 to its saves against the prey (taken as against everything,
        // once a round; a d6 added after a failed save turns the same saves as one added before).
        add(b, "rescues", { id: "supernaturalDefense", name: "Supernatural Defense", kind: "die", amount: 6, on: ["ownSave"], uses: 999, minLevel: at(7) });
        // Magic-User's Nemesis (11): a creature's spell fails on a WIS save, like Counterspell.
        b.counterFeature = { name: "Magic-User's Nemesis", resource: "nemesis", save: "wis", minLevel: at(11) };
        // Slayer's Counter (15): a reaction attack when the prey forces a save.
        add(b, "reactions", { id: "slayersCounter", name: "Slayer's Counter", kind: "attack", trigger: "saveForced", minLevel: at(15) });
      },
      notes: ["Slayer's Prey is taken as on the creature it fights. Hunter's Sense isn't modelled."],
      changes: { "Slayer's Counter": ["partial", "The reaction attack when a creature forces a save is built; the save passing on a hit isn't."] },
    },
    "ranger:swarmkeeper": {
      step(k, s) {
        const r = k.n.ranger;
        if (r < 3) return;
        // Gathered Swarm (3): once a turn on a hit, +1d6 piercing (1d8 at 11, Mighty Swarm); or from 11,
        // the push: STR save or moved 15 ft and, Large or smaller, knocked Prone. One a turn (exclusive).
        s.addons.push({ name: "Gathered Swarm", exclusive: "swarm", components: [{ type: "rider", on: "firstHit", dmg: r >= 11 ? "1d8" : "1d6", dmgType: "piercing" }] });
        if (r >= 11) s.addons.push({ name: "Mighty Swarm (Prone)", exclusive: "swarm",
          components: [zero({ id: "mightySwarm", name: "Mighty Swarm", save: "str", dc: "{8 + pb + wis}", turns: 1, effect: { prone: true, pushed: 15 } })] });   // AP19: moved 15 ft, then Prone
      },
      build(k, b, at) {
        // Swarming Dispersal (15): reaction, resistance to a hit, PB a day (the teleport isn't counted).
        add(b, "reactions", { id: "swarmingDispersal", name: "Swarming Dispersal", kind: "halveHit", uses: "{pb}", minLevel: at(15) });
      },
      notes: ["Gathered Swarm's push without Mighty Swarm and its move option, and Writhing Tide, aren't modelled."],
    },
    "ranger:winterWalker": {
      step(k, s) {
        const r = k.n.ranger;
        if (r < 3) return;
        // Frigid Explorer (3): Biting Cold (its cold damage ignores resistance: its weapon riders and its
        // spells) and Polar Strikes (+1d4 cold once a turn on a weapon hit, 1d6 at 11).
        s.spellDamage = [{ types: ["cold"], ignoreResist: true }];
        s.addons.push({ name: "Polar Strikes", components: [{ type: "rider", on: "firstHit", dmg: r >= 11 ? "1d6" : "1d4", dmgType: "cold", tag: "weapon", ignoreResist: ["cold"] }] });
        // Frozen Haunt (15): once a day with Hunter's Mark (taken as the day's first fight): 2d4 cold to the
        // creatures around it each turn, for a build that fights in melee (an archer's foes aren't within 15 ft).
        if (r >= 15) {
          s.resources.frozenHaunt = { name: "Frozen Haunt", max: 1, refresh: "long" };
          s.buffs.push({ id: "frozenHaunt", name: "Frozen Haunt", cost: { frozenHaunt: 1 },
            components: k.ranged ? [] : [{ type: "auto", dmg: "2d4", dmgType: "cold", ignoreResist: ["cold"] }, { type: "auto", others: 2, dmg: "2d4", dmgType: "cold", ignoreResist: ["cold"] }] });
        }
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        add(b.defence, "resist", { type: "cold", minLevel: at(3) });
        // Hunter's Rime (3): casting Hunter's Mark gives 1d10 + Ranger level temporary HP.
        b.tempOnTurn = { match: "Hunter's Mark", amount: "{5.5 + ranger}" };
        add(b, "spells", { id: "fortifyingSoul", seat: 1, minLevel: at(7) });   // Fortifying Soul (7)
        // Chilling Retribution (11): reaction when hit, WIS save or Stunned until the end of its next turn
        // (the creature's turn now ending counts as one), WIS mod a day.
        add(b, "reactions", { id: "chillingRetribution", name: "Chilling Retribution", kind: "rebuke", trigger: "hit", uses: "{Math.max(1, wis)}", minLevel: at(11),
          onFail: { id: "chillingRetribution", name: "Chilling Retribution", conditions: ["stunned"], save: "wis", dc: "{8 + pb + wis}", untilCasterTurn: true, effect: { advAll: true } } });
        // Package AP (AP4, 19 Dec 2026): a reaction on the creature's turn, Stunned "until the end of your next turn", which comes before its
        // next turn: it loses only that turn's attacks after the hit (not split mid-turn: not counted), and attacks on it have Advantage meanwhile.
      },
      notes: ["Hunter's Rime's temporary HP come with the turn that casts Hunter's Mark (counted when the turn hits). Frozen Haunt's cold immunity and incorporeal form aren't modelled."],
      changes: { "Frozen Haunt": ["partial", "The cold aura once a day for builds that fight in melee (none for an archer); the cold immunity and incorporeal form aren't built."] },
    },

    // ---------------- Paladin (batch 2) ----------------
    "paladin:devotion": {
      step(k, s) {
        const p = k.n.paladin;
        // Sacred Weapon (3): Channel Divinity with the Attack action, + CHA to hit for the fight (as Adam's).
        // 2024: "one Melee weapon", so a bow-using Paladin gets nothing from it (30 Nov 2026).
        if (p >= 3 && !k.ranged) s.buffs.push({ id: "sacredWeapon", name: "Sacred Weapon", cost: { cd: 1 }, toHit: "{Math.max(1, cha)}", tag: "weapon" });
        // Holy Nimbus (20): a bonus action, once a day: CHA + PB radiant on each enemy starting its turn in
        // the aura (taken as the target and two others).
        if (p >= 20) {
          s.resources.holyNimbus = { name: "Holy Nimbus", max: 1, refresh: "long" };
          s.buffs.push({ id: "holyNimbus", name: "Holy Nimbus", start: "cast", components: [{ type: "auto", dmg: "{cha + pb}", dmgType: "radiant" }, { type: "auto", others: 2, dmg: "{cha + pb}", dmgType: "radiant" }] });
          s.openers.push({ name: "Holy Nimbus", buff: "holyNimbus", cost: { holyNimbus: 1 }, turns: "any" });
        }
      },
      build(k, b, at) {
        // Aura of Devotion (7): it and allies in its aura immune to Charmed (its band; the other one with
        // the Aura of Protection's share).
        b.defence.auraImmune = [].concat(b.defence.auraImmune || [], { name: "Aura of Devotion", conditions: ["charmed"], otherShare: "{paladin >= 18 ? 1 : 0.5}", minLevel: at(7) });
        // Smite of Protection (15): casting Divine Smite gives it and the allies in its band half cover
        // (+2 AC) until its next turn.
        add(b, "onTurn", { match: "Divine Smite", spell: "smiteOfProtection", hit: true, minLevel: at(15) });
      },
      notes: ["Holy Nimbus's Advantage on saves against fiends and undead isn't modelled."],
      changes: {
        "Aura of Devotion": ["built", "Allies in its band (the other band with the Aura of Protection's share) are immune to Charmed while it stands."],
        "Smite of Protection": ["built", "A plan turn with Divine Smite that hits gives it and the allies in its band +2 AC until its next turn (party simulator)."],
        "Holy Nimbus": ["partial", "The radiant damage (taken as the target and two others each round, once a day) is built; Advantage on saves against fiends and undead isn't."],
      },
    },
    "paladin:glory": {
      build(k, b, at) {
        cdFeature(b, "inspiringSmite", at(3));   // Inspiring Smite (3)
        // Glorious Defense (15): reaction, + CHA to its or an ally's AC against an attack that hits, CHA mod a day.
        add(b, "rescues", { id: "gloriousDefense", name: "Glorious Defense", kind: "subtract", flat: true, amount: "{Math.max(1, cha)}", on: ["attackOnSelf", "attackOnAlly"],
          reaction: true, uses: "{Math.max(1, cha)}", minLevel: at(15) });
        // Living Legend (20): once a day for 10 minutes (taken as one fight of three rounds): a missed
        // attack hits once a turn, and a failed save rerolled (a reaction).
        add(b, "rescues", { id: "unerringStrike", name: "Living Legend: Unerring Strike", kind: "autoHit", on: ["ownAttack"], uses: 3, minLevel: at(20) },
          { id: "livingLegendSave", name: "Living Legend: Saving Throw Reroll", kind: "reroll", on: ["ownSave"], reaction: true, uses: 3, minLevel: at(20) });
      },
      notes: ["Peerless Athlete and Aura of Alacrity aren't modelled."],
      changes: {
        "Inspiring Smite": ["built", "A Channel Divinity choice in the party simulator taken as following the turn's smite (no action): 2d8 + Paladin level temporary HP, a third each to three allies."],
        "Glorious Defense": ["partial", "+ CHA to AC against a hit (its or an ally's) is built; the attack back on a miss isn't."],
        "Living Legend": ["built", "Taken as one fight of three rounds a day: three missed attacks turned into hits, and three saves rerolled."],
      },
    },
    "paladin:ancients": {
      step(k, s) {
        // Elder Champion (20): a bonus action, once a day: 10 HP back at the start of each of its turns.
        if (k.n.paladin >= 20) {
          s.resources.elderChampion = { name: "Elder Champion", max: 1, refresh: "long" };
          s.buffs.push({ id: "elderChampion", name: "Elder Champion", start: "cast" });
          s.openers.push({ name: "Elder Champion", buff: "elderChampion", cost: { elderChampion: 1 }, turns: "any" });
        }
      },
      build(k, b, at) {
        cdFeature(b, "naturesWrath", at(3));   // Nature's Wrath (3)
        // Aura of Warding (7): it and allies in its aura resist necrotic, psychic and radiant.
        if (at(7) < 99) b.defence.auraResist = { name: "Aura of Warding", types: ["necrotic", "psychic", "radiant"], self: true, otherShare: "{paladin >= 18 ? 1 : 0.5}", minLevel: at(7) };
        // Undying Sentinel (15): once a day, at 0 HP it drops to 1 instead and regains 3 × Paladin level.
        if (at(15) < 99) b.relentless = { from: at(15), hp: "{1 + 3 * paladin}", uses: 1, name: "Undying Sentinel" };
        add(b, "regen", { name: "Elder Champion", amount: 10, whileBuff: "elderChampion", minLevel: at(20) });
      },
      notes: ["Elder Champion's bonus-action spells and its Disadvantage on saves against them aren't modelled. Undying Sentinel's other benefits aren't combat."],
      changes: { "Elder Champion": ["partial", "Its 10 HP each turn is built (in the share of fights its plan uses it); casting spells as a bonus action and the save Disadvantage aren't."] },
    },
    "paladin:vengeance": {
      step(k, s) {
        // Vow of Enmity (3, 2024): with the Attack action (no bonus action), Channel Divinity: Advantage on
        // its attacks against the creature for a minute, the vow moving on when it drops (taken as the fight).
        if (k.n.paladin >= 3) s.buffs.push({ id: "vowOfEnmity", name: "Vow of Enmity", cost: { cd: 1 }, advantage: true, tag: "weapon" });
        if (k.n.paladin >= 20) {
          s.resources.avengingAngel = { name: "Avenging Angel", max: 1, refresh: "long" };
          s.buffs.push({ id: "avengingAngel", name: "Avenging Angel", start: "cast" });
          s.openers.push({ name: "Avenging Angel", buff: "avengingAngel", cost: { avengingAngel: 1 }, turns: "any" });
        }
      },
      build(k, b, at) {
        // Soul of Vengeance (15): a reaction attack when the vowed creature attacks.
        add(b, "reactions", { id: "soulOfVengeance", name: "Soul of Vengeance", kind: "attack", trigger: "foeAttacks", needsBuff: "vowOfEnmity", minLevel: at(15) });
        // Avenging Angel (20): its Frightful Aura, while up: an enemy starting its turn there WIS saves or is
        // Frightened (Disadvantage on its attacks; attacks on it with Advantage, ending when it takes
        // damage: taken as half of them).
        add(b, "auraTurn", { name: "Avenging Angel", whileBuff: "avengingAngel", minLevel: at(20),
          onFail: { id: "avengingAngel", name: "Avenging Angel (frightened)", conditions: ["frightened"], save: "wis", dc: "{8 + pb + cha}", magical: true, endsOnDamage: true, effect: { attackDis: true, advAll: 0.5 } } });
        // Package AP (AP11): "for 1 minute or until it takes any damage" (2024): ends on damage, no two-turn timer; the first hit on it ends it.
      },
      notes: ["Relentless Avenger (speed) and Avenging Angel's flight aren't modelled."],
      changes: {
        "Vow of Enmity": ["built", "2024 text: part of the Attack action, not a bonus action; Advantage on its weapon attacks for the fight."],
        "Avenging Angel": ["partial", "The Frightful Aura is built (in the party simulator; attacks on a frightened creature with Advantage taken as half of them, since the fear ends when it takes damage); flight skipped."],
      },
    },
    "paladin:conquest": {
      step(k, s) {
        // Invincible Conqueror (20): an action, once a day, a minute: resistance to all damage and one
        // more attack with the Attack action on its later turns (its crits on 19–20 aren't counted).
        if (k.n.paladin >= 20) {
          s.resources.invincibleConqueror = { name: "Invincible Conqueror", max: 1, refresh: "long" };
          s.buffs.push({ id: "invincibleConqueror", name: "Invincible Conqueror", start: "cast", components: [Object.assign({}, s.weaponAttack, { count: 1, laterTurns: true })] });
          s.options.push({ name: "Invincible Conqueror", cost: { invincibleConqueror: 1 }, startsBuff: "invincibleConqueror", components: [] });
        }
      },
      build(k, b, at) {
        cdFeature(b, "conqueringPresence", at(3));   // Conquering Presence (3)
        // Guided Strike (3): Channel Divinity, +10 to its own missed attack.
        add(b, "rescues", { id: "guidedStrike", name: "Guided Strike", kind: "bonus", amount: 10, on: ["ownAttack"], resource: "cd", minLevel: at(3) });
        // Aura of Conquest (7): a creature Frightened by it (Conquering Presence, Fear) takes half its
        // Paladin level psychic at the start of its turns (in its aura: taken as always).
        add(b, "auraTurn", { name: "Aura of Conquest", dmg: "{Math.floor(paladin / 2)}", dmgType: "psychic", effects: ["conqueringPresence", "fear"], minLevel: at(7) });
        // Scornful Rebuke (15): a creature that hits it takes CHA mod psychic (no reaction).
        add(b.defence, "retaliate", { name: "Scornful Rebuke", dmg: "{Math.max(1, cha)}", dmgType: "psychic", minLevel: at(15) });
        if (at(20) < 99) b.defence.buffResist = Object.assign({}, b.defence.buffResist, { invincibleConqueror: ALL_TYPES });
      },
      notes: ["Aura of Conquest's speed 0 isn't modelled."],
      changes: { "Invincible Conqueror": ["partial", "Resistance to all damage and the extra attack are built; crits on 19–20 aren't."] },
    },
    "paladin:redemption": {
      build(k, b, at) {
        // Rebuke the Violent (3): Channel Divinity reaction, a creature that damaged an ally takes that
        // damage back (radiant; WIS save for half).
        add(b, "reactions", { id: "rebukeTheViolent", name: "Rebuke the Violent", kind: "rebuke", range: "party", dmg: "hit", save: "wis", resource: "cd", minLevel: at(3) });
        // Aura of the Guardian (7): reaction, it takes an ally's hit instead (an ally in its band).
        add(b, "reactions", { id: "auraOfTheGuardian", name: "Aura of the Guardian", kind: "interception", transfer: true, minLevel: at(7) });
        // Protective Spirit (15): 1d6 + half its Paladin level back each turn while below half HP.
        add(b, "regen", { name: "Protective Spirit", amount: "1d6+{Math.floor(paladin / 2)}", bloodied: true, minLevel: at(15) });
        // Emissary of Redemption (20): resistance to all damage from other creatures.
        add(b.defence, "resist", ...ALL_TYPES.map(type => ({ type, minLevel: at(20) })));
      },
      notes: ["Emissary of Peace isn't modelled; Emissary of Redemption's damage back and losing it by attacking aren't either. Protective Spirit heals at the start of its turn (the rules: the end)."],
      changes: {
        "Rebuke the Violent": ["built", "A reaction on a creature that damages an ally: the hit's damage back, WIS save for half, paid from Channel Divinity."],
        "Aura of the Guardian": ["built", "Interception for the whole hit, which lands on the paladin instead; valued as a third of the hit and used only on an ally with fewer HP left."],
      },
    },
    "paladin:crown": {
      build(k, b, at) {
        cdFeature(b, "turnTheTide", at(3));   // Turn the Tide (3)
        // Divine Allegiance (7): reaction, it takes an ally's hit instead (an ally next to it).
        add(b, "reactions", { id: "divineAllegiance", name: "Divine Allegiance", kind: "interception", transfer: true, minLevel: at(7) });
        // Unyielding Spirit (15): Advantage on saves against Paralyzed and Stunned.
        if (at(15) < 99) add(b.defence, "condAdvantage", { conditions: ["paralyzed", "stunned"], minLevel: at(15) });
        // Exalted Champion (20): once a day for an hour (taken as one fight): resistance to bludgeoning,
        // piercing and slashing (from non-magical weapons: taken as all).
        if (at(20) < 99) b.defence.buffResist = Object.assign({}, b.defence.buffResist, { exaltedChampion: BPS });
      },
      step(k, s) {
        if (k.n.paladin >= 20) {
          s.resources.exaltedChampion = { name: "Exalted Champion", max: 1, refresh: "long" };
          s.buffs.push({ id: "exaltedChampion", name: "Exalted Champion", cost: { exaltedChampion: 1 } });
        }
      },
      notes: ["Exalted Champion's Advantage on WIS saves (and allies' death saves) isn't modelled."],
      changes: {
        "Champion Challenge": ["skipped", "It only keeps creatures from moving away: positions (Adam, 30 Oct: a limit of the model)."],
        "Divine Allegiance": ["built", "As Aura of the Guardian: the whole hit moves to the paladin."],
        "Exalted Champion": ["partial", "Its B/P/S resistance in one fight a day is built; Advantage on WIS saves for it and allies isn't."],
      },
    },
    "paladin:watchers": {
      build(k, b, at) {
        cdFeature(b, "watchersWill", at(3));          // Watcher's Will (3)
        cdFeature(b, "abjureTheExtraplanar", at(3));  // Abjure the Extraplanar (3)
        // Vigilant Rebuke (15): a reaction, 2d8 + CHA force, when it passes an INT, WIS or CHA save (taken as 40% of its saves).
        add(b, "reactions", { id: "vigilantRebuke", name: "Vigilant Rebuke", kind: "rebuke", trigger: "saved", share: 0.4, dmg: "2d8+{cha}", dmgType: "force", minLevel: at(15) });
      },
      // Mortal Bulwark (20): a bonus action once a day, a fight: Advantage on five creature types, and each hit a banishing CHA save.
      step(k, s) {
        if (k.n.paladin < 20) return;
        const types = ["aberration", "celestial", "elemental", "fey", "fiend"];
        s.resources.mortalBulwark = { name: "Mortal Bulwark", max: 1, refresh: "long" };
        s.buffs.push({ id: "mortalBulwark", name: "Mortal Bulwark", start: "cast", advTypes: types });
        s.openers.push({ name: "Mortal Bulwark", buff: "mortalBulwark", cost: { mortalBulwark: 1 }, turns: "any" });
      },
      weapon(k, comps) {
        if (k.n.paladin >= 20) comps.push(zero({ id: "mortalBulwark", name: "Banished", save: "cha", dc: "{dc}", onlyTypes: ["aberration", "celestial", "elemental", "fey", "fiend"], magical: true, effect: { loseTurn: true } }, { needsBuff: "mortalBulwark" }));
      },
      notes: ["Aura of the Sentinel (initiative) isn't modelled."],
      changes: {
        "Watcher's Will": ["partial", "Advantage on INT, WIS and CHA saves taken as +2 on every save of three allies for the fight."],
        "Vigilant Rebuke": ["built", "On its own passed saves, 40% of them taken as mental; allies' saves aren't counted (built in the sweep)."],
        "Mortal Bulwark": ["built", "Advantage on the five types and banishing them on a failed CHA save; Truesight and the 5th-level slot to use it again aren't counted (built in the sweep)."],
      },
    },
    "paladin:nobleGenies": {
      // Genie's Splendor (3): unarmoured, AC 10 + DEX + CHA (a shield allowed).
      state(k) { if (k.n.paladin >= 3 && k.armorType === "none") k.unarmoredAc = (k.unarmoredAc || 0) + Math.max(0, k.m.cha); },
      step(k, s) {
        // Elemental Smite (3): right after Divine Smite, Channel Divinity: Efreeti's Fury (+2d4 fire, and
        // 2d4 fire to another creature), Dao's Crush (Grappled and Restrained: taken as for two of its
        // turns), Marid's Surge (STR save or Prone; the others in 10 ft and the push not counted).
        // Djinni's Escape (a teleport and B/P/S resistance to its next turn) isn't modelled.
        if (k.n.paladin < 3) return;
        s.afterSpell = [
          { spell: "divineSmite", name: "Efreeti's Fury", cost: { cd: 1 }, components: [{ type: "rider", on: "firstHit", dmg: "2d4", dmgType: "fire" }, { type: "auto", others: 1, afterHit: true, dmg: "2d4", dmgType: "fire" }] },
          { spell: "divineSmite", name: "Dao's Crush", cost: { cd: 1 }, components: [zero({ id: "daosCrush", name: "Dao's Crush", conditions: ["grappled", "restrained"], escape: { rate: 0.25 }, effect: { restrained: true, loseTurn: 0.25, notIncap: true } })] },   // AP19: Grappled (and Restrained) until it escapes
          { spell: "divineSmite", name: "Marid's Surge", cost: { cd: 1 }, components: [zero({ id: "maridsSurge", name: "Marid's Surge", save: "str", dc: "{8 + pb + cha}", turns: 1, effect: { prone: true, pushed: 15 } })] },   // AP19: pushed 15 ft, then Prone
        ];
      },
      build(k, b, at) {
        // Aura of Elemental Shielding (7): it and allies in its aura resist one of acid, cold, fire,
        // lightning or thunder, changed each turn: the one the creatures deal most of.
        if (at(7) < 99) b.defence.auraResist = { name: "Aura of Elemental Shielding", choose: ["acid", "cold", "fire", "lightning", "thunder"], self: true, otherShare: "{paladin >= 18 ? 1 : 0.5}", minLevel: at(7) };
        // Elemental Rebuke (15): reaction when hit, halve it, and the attacker DEX saves against 2d10 + CHA
        // (the best of acid, cold, fire, lightning, thunder), half on a success; CHA mod a day.
        add(b, "reactions", { id: "elementalRebuke", name: "Elemental Rebuke", kind: "halveHit", uses: "{Math.max(1, cha)}", minLevel: at(15),
          rebuke: { dmg: "2d10+{cha}", save: "dex", dmgType: ["acid", "cold", "fire", "lightning", "thunder"] } });
        // Noble Scion (20): Minor Wish, once a day for 10 minutes (taken as three uses): its reaction makes
        // its own or an ally's failed attack or save succeed.
        add(b, "rescues", { id: "minorWish", name: "Noble Scion: Minor Wish", kind: "autoHit", on: ["ownAttack", "allyAttack", "ownSave", "allySave"], reaction: true, uses: 3, minLevel: at(20) });
      },
      notes: ["Genie's Splendor doesn't stack with another Unarmored Defense (not checked). Noble Scion's flight isn't modelled."],
      changes: {
        "Elemental Smite": ["partial", "Efreeti, Dao and Marid as Channel Divinity versions of each Divine Smite turn (the engine picks); Marid's creatures around it and Djinni's Escape aren't built."],
        "Noble Scion": ["partial", "Minor Wish taken as three uses a day (one fight); flight skipped."],
      },
    },

    // ---------------- Bard (batch 2) ----------------
    // Bardic Inspiration (engine piece 16): a "bardic" pool (CHA mod, back on a short rest from Bard 5)
    // for colleges that spend the dice themselves. Those that spend them on the party simulator's choices
    // (Glamour, Lore, Eloquence, Moon) keep giving dice before each fight (taken off that pool); those
    // whose dice go into the damage plan (Swords, Whispers) start with that support off.
    "bard:glamour": {
      step(k, s) { if (k.n.bard >= 3) bardicPool(k, s); if (k.n.bard >= 14) s.resources.unbreakableMajesty = { name: "Unbreakable Majesty", max: 1, refresh: "short" }; },
      build(k, b, at) {
        add(b, "spells", { id: "beguilingMagic", seat: 1, minLevel: at(3) });     // Beguiling Magic (3)
        bardicFeature(b, "mantleOfInspiration", at(3));                           // Mantle of Inspiration (3)
        add(b, "spells", { id: "mantleOfMajesty", seat: 3, minLevel: at(6) });    // Mantle of Majesty (6)
        add(b, "spells", { id: "unbreakableMajesty", minLevel: at(14) });          // Unbreakable Majesty (14)
        b.featureUses = Object.assign({}, b.featureUses, { unbreakableMajesty: { resource: "unbreakableMajesty" } });
      },
      changes: {
        "Beguiling Magic": ["partial", "Once a day, added to an enchantment or illusion spell cast with a slot that turn (the spell's `after`); restoring it with a Bardic die isn't counted."],
        "Mantle of Majesty": ["partial", "A bonus-action Command (Grovel) with no slot, taken as three casts once a day; the Command spell is always prepared."],
        "Unbreakable Majesty": ["partial", "Taken as Disadvantage on attacks against it for the fight, once a short rest."],
      },
    },
    "bard:lore": {
      // Magical Discoveries (6): two spells from any class's list (the build check allows them).
      state(k) { if (k.n.bard >= 6) k.anyList = true; },
      step(k, s) { if (k.n.bard >= 3) bardicPool(k, s); },
      build(k, b, at) {
        // Cutting Words (3): reaction, a Bardic die off a creature's attack roll that hits (or off its
        // damage: as interception for any ally, itself included).
        add(b, "rescues", { id: "cuttingWords", name: "Cutting Words", kind: "subtract", amount: "{bardDie}", on: ["attackOnSelf", "attackOnAlly"], reaction: true, resource: "bardic", minLevel: at(3) });
        add(b, "reactions", { id: "cuttingWordsDamage", name: "Cutting Words (damage)", kind: "interception", range: "party", self: true, dice: "1d{bardDie}", resource: "bardic", minLevel: at(3) });
        // Peerless Skill (14): a Bardic die on its own missed attack (a die not expended when it still fails isn't counted).
        add(b, "rescues", { id: "peerlessSkill", name: "Peerless Skill", kind: "die", amount: "{bardDie}", on: ["ownAttack"], resource: "bardic", minLevel: at(14) });
      },
      notes: ["Cutting Words on ability checks isn't modelled."],
    },
    "bard:valor": {
      state(k) {
        // Martial Training (3): Martial weapons, medium armour and shields. Extra Attack (6).
        if (k.n.bard >= 3) k.extraTraining = { weapons: "martial", armor: ["medium"], shield: true };
        if (k.n.bard >= 6) k.attacks = Math.max(k.attacks, 2);
      },
      step(k, s) {
        // Extra Attack (6): a cantrip in place of one attack; Battle Magic (14): after an action spell, a
        // bonus-action weapon attack (engine piece 9).
        s.spellWeapon = { cantrip: k.n.bard >= 6 ? {} : null, battleMagic: k.n.bard >= 14 ? {} : null };
      },
      build(k, b, at) {
        // Combat Inspiration (3): an ally with its die may add it to a weapon hit's damage, or to its AC
        // against an attack that hits (a reaction).
        if (at(3) < 99) b.bardic = { damage: true, ac: true, minLevel: at(3) };
      },
    },
    "bard:dance": {
      state(k) {
        if (k.n.bard < 3) return;
        // Dazzling Footwork (3), with no armour and no shield: Unarmored Defense 10 + DEX + CHA, and
        // Unarmed Strikes with DEX dealing the Bardic die + DEX (Bardic Damage).
        if (k.armorType === "none" && !k.shield) k.unarmoredAc = (k.unarmoredAc || 0) + Math.max(0, k.m.cha);
        if (k.w.cat === "unarmed" && k.armorType === "none" && !k.shield) {
          if (k.m.dex > k.m[k.ability]) { k.ability = "dex"; k.mod = k.m.dex; }
          k.dice = `1d${k.n.bard >= 15 ? 12 : k.n.bard >= 10 ? 10 : k.n.bard >= 5 ? 8 : 6}`;
          k.unarmedDice = true;
        }
      },
      step(k, s) {
        // Agile Strikes (3): spending a Bardic die (giving Inspiration with the bonus action) also makes an
        // Unarmed Strike: taken as the dice it gives allies before each fight, given in the fight instead.
        if (k.n.bard >= 3 && k.unarmedDice) {
          s.resources.agileStrikes = { name: "Agile Strikes (Bardic Inspiration given in the fight)", max: "{Math.max(1, cha)}", refresh: k.n.bard >= 5 ? "short" : "long" };
          s.addons.push({ name: "Bardic Inspiration + Unarmed Strike (Agile Strikes)", bonusAction: true, cost: { agileStrikes: 1 }, components: [Object.assign({}, s.weaponAttack, { count: 1 })] });
        }
      },
      build(k, b, at) {
        // Leading Evasion (14): Evasion for itself (allies next to it aren't counted).
        if (at(14) < 99) b.defence.evasion = { minLevel: Math.min((b.defence.evasion || {}).minLevel || 99, at(14)) };
      },
      notes: ["Inspiring Movement and Tandem Footwork aren't modelled."],
    },
    "bard:creation": {
      step(k, s) {
        // Animating Performance (6): its bonus action commands the Dancing Item's slam (its spell attack,
        // 1d10 + PB force); uncommanded, the item dodges.
        if (k.n.bard >= 6) s.addons.push({ name: "Dancing Item", bonusAction: true, components: [{ type: "attack", count: 1, toHit: "{pb + cha}", dmg: "1d10+{pb}", tag: "dancingItem", dmgType: "force" }] });
      },
      build(k, b, at) {
        // Mote of Potential (3): an ally's die used on an attack also deals its roll as thunder to the target (CON save).
        if (at(3) < 99) b.bardic = { mote: true, minLevel: at(3) };
        if (at(6) === 99) return;
        // The Dancing Item (AC 16, HP 10 + 5 × Bard level): made with an action, free once a day or with a 3rd+ slot.
        b.support.push({ id: "itemPrecast", name: "Dancing Item animated before combat", default: false });
        add(b, "bodies", { id: "dancingItem", name: "Dancing Item", tag: "dancingItem", precast: "itemPrecast", position: "front", minLevel: at(6),
          ac: 16, hp: "{10 + 5 * bard}", immune: ["poison", "psychic"], saves: { str: 4, dex: 2, con: 3, int: -3, wis: 0, cha: -2 },
          dodgeUnless: "Dancing Item", summon: { slot: 3, freePerDay: 1 } });
      },
      notes: ["Performance of Creation and Creative Crescendo (items) aren't modelled."],
      changes: { "Mote of Potential": ["partial", "Its thunder on the target of an attack it helps is built (the creatures around and the temporary HP on a save aren't); the check use skipped."] },
    },
    "bard:eloquence": {
      step(k, s) { if (k.n.bard >= 3) bardicPool(k, s); },
      build(k, b, at) {
        bardicFeature(b, "unsettlingWords", at(3));   // Unsettling Words (3)
        // Unfailing Inspiration (6): a die that didn't help isn't lost (taken as each die lasting 1.5 uses);
        // Infectious Inspiration (14): a die that helped passes a free one on, CHA mod a day.
        if (at(3) < 99) b.bardic = { keep: `{bard >= 6 ? 1.5 : 1}`, extraUses: `{bard >= 14 ? Math.max(1, cha) : 0}`, minLevel: at(3) };
      },
      notes: ["Silver Tongue isn't modelled."],
      changes: {
        "Unfailing Inspiration": ["partial", "Taken as each die an ally holds lasting 1.5 uses."],
        "Infectious Inspiration": ["partial", "Taken as CHA mod more dice a day for allies before fights."],
      },
    },
    "bard:swords": {
      state(k) {
        // Bonus Proficiencies (3): medium armour and the scimitar; Fighting Style (3): Dueling or Two-Weapon
        // Fighting (the sheet's fightingStyle); Extra Attack (6).
        if (k.n.bard >= 3) { k.extraTraining = { weapons: ["Scimitar"], armor: ["medium"] }; k.extraStyle = ["dueling", "twoWeaponFighting"]; }
        if (k.n.bard >= 6) k.attacks = Math.max(k.attacks, 2);
      },
      step(k, s) {
        const n = k.n.bard;
        if (n < 3) return;
        bardicPool(k, s);
        // Blade Flourish (3): on a hit, a Bardic die: its roll as damage (Defensive and Mobile), or as damage
        // to the target and another creature next to it (Slashing). One a turn. Master's Flourish (14): a d6
        // in place of spending a die.
        const fl = (name, die, cost) => ({ name, exclusive: "flourish", cost, components: [{ type: "rider", on: "firstHit", dmg: die, tag: "weapon" }]
          .concat(/Slashing/.test(name) ? [{ type: "auto", others: 1, afterHit: true, dmg: die }] : []) });
        s.addons.push(fl("Defensive Flourish", "1d{bardDie}", { bardic: 1 }), fl("Slashing Flourish", "1d{bardDie}", { bardic: 1 }));
        if (n >= 14) s.addons.push(fl("Defensive Flourish (Master's Flourish)", "1d6", {}), fl("Slashing Flourish (Master's Flourish)", "1d6", {}));
      },
      build(k, b) { const bi = b.support.find(x => x.id === "bardic"); if (bi && k.n.bard >= 3) bi.default = false; },
      notes: ["Bardic Inspiration before fights starts off: its dice go to Blade Flourish (ticking it gives allies dice the plan also spends). Defensive Flourish's AC and Mobile Flourish's push aren't counted (Mobile is the same damage)."],
      changes: { "Blade Flourish": ["partial", "Its damage (Defensive, Mobile) and Slashing's second creature are built; Defensive Flourish's AC isn't."] },
    },
    "bard:whispers": {
      step(k, s) {
        const n = k.n.bard;
        if (n < 3) return;
        bardicPool(k, s);
        // Psychic Blades (3): on a weapon hit, a Bardic die: 2d6 psychic (3d6 at 5, 5d6 at 10, 8d6 at 15), once a turn.
        s.addons.push({ name: "Psychic Blades", cost: { bardic: 1 }, components: [{ type: "rider", on: "firstHit", dmg: `${n >= 15 ? 8 : n >= 10 ? 5 : n >= 5 ? 3 : 2}d6`, dmgType: "psychic", tag: "weapon" }] });
      },
      build(k, b, at) {
        const bi = b.support.find(x => x.id === "bardic");
        if (bi && at(3) < 99) bi.default = false;
        // Words of Terror (3) isn't used in a fight: it needs a minute's conversation with a humanoid alone (vault, Adam 26 Nov 2026).
        add(b, "spells", { id: "shadowLore", seat: 1, minLevel: at(14) });         // Shadow Lore (14)
      },
      notes: ["Bardic Inspiration before fights starts off: its dice go to Psychic Blades (ticking it gives allies dice the plan also spends). Mantle of Whispers isn't modelled. Words of Terror isn't a fight feature (a minute's conversation alone)."],
    },
    // College of Spirits (RHW, the newest printing; import C1, Adam, 30 Nov 2026: "New books: add them").
    "bard:spirits": {
      step(k, s) {
        const n = k.n.bard;
        if (n < 3) return;
        bardicPool(k, s);
        // Spirits from Beyond (3), Controlled Channeling: a Bardic die channels a chosen spirit (bonus action, taken as before the fight: it
        // stays channeled until a rest), unleashed with a Magic action. The spirit's number must be at most the die's size; the planner
        // picks among the damaging ones: Sharpshooter (2), Trickster (7), Arsonist (9), Brute (11). Their DC is the Bard's spell DC.
        const die = n >= 15 ? 12 : n >= 10 ? 10 : n >= 5 ? 8 : 6, dice = m => `${m}d{bardDie}`;
        const unleash = (name, num, comps) => { if (die >= num) s.options.push({ name: `Unleash spirit: ${name}`, cost: { bardic: 1 }, components: comps }); };
        unleash("Sharpshooter", 2, [{ type: "auto", count: 1, dmg: "1d{bardDie}+{cha}", dmgType: "force" }]);
        unleash("Trickster", 7, [{ type: "save", ability: "wis", onSave: "half", dc: "{dc}", dmg: dice(2), dmgType: "psychic" }]);
        unleash("Arsonist", 9, [{ type: "save", ability: "dex", onSave: "half", dc: "{dc}", dmg: dice(4), dmgType: "fire" }]);
        unleash("Brute", 11, [{ type: "save", area: "all", ability: "str", onSave: "half", dc: "{dc}", dmg: dice(3), dmgType: "thunder",
          onFail: { id: "spiritBrute", name: "Spirits from Beyond: Brute", save: "str", dc: "{dc}", effect: { prone: true } } }]);
        // Power from Beyond (6): + 1d6 to one damage roll of a Bard spell cast with a slot, once a turn.
        if (n >= 6) s.spellDamage = (s.spellDamage || []).concat({ types: ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"], flat: "1d6", slotOnly: true });
      },
      build(k, b, at) {
        // The dice go to the spirits: Bardic Inspiration before fights starts off (ticking it gives allies dice the plan also spends).
        const bi = b.support.find(x => x.id === "bardic");
        if (bi && at(3) < 99) bi.default = false;
        // Spiritual Manifestation (6): Spirit Guardians always prepared (the data's subclass spells), once a day with no slot.
        const sg = b.spells.find(r => r.id === "spiritGuardians");
        if (sg && at(6) < 99) Object.assign(sg, { armaFrom: at(6) });
      },
      notes: ["Bardic Inspiration before fights starts off: its dice go to the unleashed spirits (Sharpshooter, Trickster, Arsonist, Brute; the planner picks). Guiding Whispers, the Trickster's Charmed, the other spirits (healing, teleport, Advantage, temporary HP, invisibility, fear), Spiritual Manifestation's Cover, Power from Beyond on healing and Mystical Connection aren't counted."],
      changes: {
        "Spirits from Beyond": ["partial", "Controlled Channeling: the damaging spirits unleashed with a Magic action and a Bardic die, the die's size limiting which (the channel taken as before the fight)."],
        "Empowered Channeling": ["partial", "Power from Beyond's 1d6 on a slotted spell's damage; Spirit Guardians free once a day; the Cover isn't built."],
      },
    },
    "bard:moon": {
      // Primal Lore (3): a Druid cantrip (the build check allows Druid cantrips).
      state(k) { if (k.n.bard >= 3) k.extraCantrips = ["druid"]; },
      step(k, s) { if (k.n.bard >= 3) bardicPool(k, s); },
      build(k, b, at) {
        // Moon's Inspiration (3), Inspired Eclipse: giving a die as a bonus action turns it Invisible until its
        // next turn; Eventide's Splendor (14): the inspired ally too.
        bardicFeature(b, "inspiredEclipse", at(3));
        b.spells[b.spells.length - 1].maxLevel = at(14) - 1;
        bardicFeature(b, "inspiredEclipseSplendor", at(14));
      },
      notes: ["Inspired Eclipse's teleport, Lunar Vitality and Vibrance of the Full Moon aren't modelled; the die given with Inspired Eclipse isn't counted for the ally."],
      changes: {
        "Moon's Inspiration": ["partial", "Inspired Eclipse's Invisibility (attacks on it at Disadvantage until its next turn) as a bonus-action choice paid with a Bardic die; the teleport and Lunar Vitality aren't built."],
        "Blessing of Moonlight": ["partial", "Moonbeam is always prepared; the 2d4 heal when a creature fails its save isn't built yet."],
      },
    },

    // ---------------- Warlock (batch 3) ----------------
    "warlock:archfey": {
      step(k, s) {
        // Steps of the Fey (3): a free Misty Step CHA mod a day (shared by its options and Misty Escape).
        if (k.n.warlock >= 3) s.resources.steps = { name: "Steps of the Fey", max: "{Math.max(1, cha)}", refresh: "long" };
      },
      build(k, b, at) {
        featureFrom(b, "refreshingStep", "steps", at(3));
        featureFrom(b, "tauntingStep", "steps", at(3));
        // Misty Escape (6): Misty Step as a reaction when damaged: taken as Disadvantage on one attack
        // against it (its uses of Steps of the Fey).
        add(b, "rescues", { id: "mistyEscape", name: "Misty Escape", kind: "advantage", on: ["attackOnSelf"], reaction: true, resource: "steps", minLevel: at(6) });
        // Beguiling Defenses (10): immune to Charmed.
        if (at(10) < 99) b.defence.lateConditions = (b.defence.lateConditions || []).concat({ conditions: ["charmed"], minLevel: at(10) });
      },
      notes: ["Misty Step's teleport, Misty Escape's Disappearing and Dreadful Step, Beguiling Defenses' reflected charm and Bewitching Magic aren't modelled."],
      changes: { "Misty Escape": ["partial", "Taken as Disadvantage on one attack against it after it's damaged, from its Steps of the Fey uses."] },
    },
    "warlock:fiend": {
      step(k, s) {
        if (k.n.warlock < 14) return;
        // Hurl Through Hell (14): once a day on an attack hit: CHA save or 8d10 psychic and Incapacitated
        // until the end of its next turn (taken as losing that turn), with Eldritch Blast.
        s.resources.hurl = { name: "Hurl Through Hell", max: 1, refresh: "long" };
        s.afterSpell = [{ spell: "eldritchBlast", name: "Hurl Through Hell", cost: { hurl: 1 }, components: [
          { type: "rider", on: "firstHit", dmg: "8d10", dmgType: "psychic", save: { ability: "cha" } },
          zero({ id: "hurlThroughHell", name: "Hurl Through Hell", save: "cha", turns: 1, effect: { loseTurn: true } })] }];   // package AP (AP3): "until the end of your next turn" is one of its turns
      },
      build(k, b, at) {
        // Dark One's Blessing (3): CHA mod + Warlock level temporary HP when it drops a creature.
        b.tempOnKill = { amount: "{Math.max(1, cha + warlock)}", minLevel: at(3) };
        // Dark One's Own Luck (6): + 1d10 to a failed save, CHA mod a day.
        add(b, "rescues", { id: "darkOnesOwnLuck", name: "Dark One's Own Luck", kind: "die", amount: 10, on: ["ownSave"], uses: "{Math.max(1, cha)}", minLevel: at(6) });
        // Fiendish Resilience (10): resistance to a type it picks each rest (not force): the one the creatures deal most of.
        if (at(10) < 99) b.defence.auraResist = { name: "Fiendish Resilience", choose: ALL_TYPES.filter(t => t !== "force"), self: true, selfOnly: true, minLevel: at(10) };
      },
      notes: ["Dark One's Blessing when someone else drops a creature near it, Hurl Through Hell restored with a pact slot and its sparing of fiends aren't modelled."],
      changes: { "Hurl Through Hell": ["built", "Once a day with an Eldritch Blast hit (restoring it with a pact slot isn't counted); its Incapacitated turn taken as one lost turn."] },
    },
    "warlock:celestial": {
      step(k, s) {
        // Radiant Soul (6): + CHA on one damage roll of its radiant and fire spells (engine piece 10).
        if (k.n.warlock >= 6) s.spellDamage = [{ types: ["radiant", "fire"], flat: "{Math.max(1, cha)}" }];
      },
      build(k, b, at) {
        // Healing Light (3): a pool of 1 + Warlock level d6s, bonus-action heals (taken as its average in HP, spent as needed).
        add(b, "heals", { id: "healingLight", name: "Healing Light", pool: "{Math.floor(3.5 * (1 + warlock))}", bonusAction: true, targets: "ally", minLevel: at(3) });
        add(b.defence, "resist", { type: "radiant", minLevel: at(6) });
        // Celestial Resilience (10): after each rest, Warlock level + CHA temporary HP for it, half that for five allies (taken as half for all).
        if (at(10) < 99) {
          const cr = { name: "Celestial Resilience", amount: "{warlock >= 10 ? Math.floor((warlock + cha) / 2) : 0}", targets: 6 };
          // With Inspiring Leader too, the larger at each level (temporary HP doesn't stack).
          b.tempHpRest = b.tempHpRest && window.DPR_MERGE_TEMP_HP_REST ? window.DPR_MERGE_TEMP_HP_REST(b.tempHpRest, cr) : cr;
        }
      },
      notes: ["Searing Vengeance (death saves) isn't modelled; Celestial Resilience's full amount on itself is taken as the allies' half."],
      changes: { "Celestial Resilience": ["partial", "Half of Warlock level + CHA temporary HP after each rest for the party; its own full amount isn't counted."] },
    },
    "warlock:greatOldOne": {
      step(k, s) {
        const w = k.n.warlock;
        // Psychic Spells (3): its Warlock spells' damage may be psychic (the better type against each target).
        if (w >= 3) s.spellDamage = [{ altTypes: ["psychic"] }];
        if (w >= 6) s.resources.clairvoyant = { name: "Clairvoyant Combatant", max: 1, refresh: "short" };
        // Eldritch Hex (10): Hex's target saves at Disadvantage (on the ability it picks: taken as its spells' saves).
        if (w >= 10) s.buffMods = { "gen:hex": { saveDis: true } };
      },
      build(k, b, at) {
        featureFrom(b, "clairvoyantCombatant", "clairvoyant", at(6));
        // Thought Shield (10): psychic resistance, and psychic damage it takes dealt back to the creature.
        add(b.defence, "resist", { type: "psychic", minLevel: at(10) });
        add(b.defence, "retaliate", { name: "Thought Shield", taken: ["psychic"], dmg: "0", minLevel: at(10) });
        // Create Thrall (14): Summon Aberration (prepared from 7) without concentration.
        const sa = b.spells.find(r => r.id === "summonAberration");
        if (sa && at(14) < 99) sa.noConcFrom = at(14);
      },
      notes: ["Psychic Spells applies to every spell on its list (the template's are Warlock spells). Create Thrall's temporary HP and Hex bonus on the aberration aren't modelled."],
      changes: {
        "Eldritch Hex": ["built", "Hex's target saves at Disadvantage against its spells (the chosen ability taken as theirs)."],
        "Create Thrall": ["partial", "Summon Aberration without concentration from 14 (built with batch 3); its temporary HP and Hex bonus aren't."],
      },
    },
    "warlock:hexblade": {
      state(k) {
        if (k.n.warlock < 3) return;
        // Hex Warrior (3): medium armour, shields, martial weapons, and CHA for its weapon.
        k.extraTraining = { weapons: "martial", armor: ["medium"], shield: true };
        if (k.w.cat !== "unarmed" && k.m.cha > k.m[k.ability]) { k.ability = "cha"; k.mod = k.m.cha; }
      },
      step(k, s) {
        const w = k.n.warlock;
        if (w < 3) return;
        // Hexblade's Curse (3): a bonus action, once a short rest: + PB damage on its hits against the target,
        // crits on 19–20 (the heal when it dies isn't counted).
        s.resources.hexbladesCurse = { name: "Hexblade's Curse", max: 1, refresh: "short" };
        s.buffs.push({ id: "hexbladesCurse", name: "Hexblade's Curse", start: "cast", critOn: 19, riders: [{ on: "everyHit", dmg: "{pb}" }] });
        s.openers.push({ name: "Hexblade's Curse", buff: "hexbladesCurse", cost: { hexbladesCurse: 1 }, turns: "any" });
        // Accursed Specter (6): a specter from a humanoid it kills, once a day, until its next long rest
        // (taken as there from the first fight): Life Drain +4 + CHA, 3d6 necrotic, on its own turn.
        if (w >= 6) {
          s.resources.specter = { name: "Accursed Specter", max: 1, refresh: "long" };
          s.buffs.push({ id: "specter", name: "Accursed Specter", cost: { specter: 1 }, lasts: "day",
            components: [{ type: "attack", count: 1, toHit: "{4 + cha}", dmg: "3d6", dmgType: "necrotic", tag: "specter" }] });
        }
      },
      build(k, b, at) {
        if (at(6) < 99) {
          b.support.push({ id: "specterOut", name: "Accursed Specter out (made once a day)", default: true });
          add(b, "bodies", { id: "specter", name: "Specter", tag: "specter", precast: "specterOut", position: "front", minLevel: at(6),
            ac: 12, hp: "{22 + Math.floor(warlock / 2)}", saves: { str: -5, dex: 2, con: 0, int: 0, wis: 0, cha: 0 },
            resist: ["acid", "cold", "fire", "lightning", "thunder", "bludgeoning", "piercing", "slashing"], immune: ["necrotic", "poison"] });
        }
        // Armor of Hexes (10): reaction, a hit from the cursed creature misses on a d6 roll of 4+ (taken as half a hit), while the curse is up.
        add(b, "reactions", { id: "armorOfHexes", name: "Armor of Hexes", kind: "halveHit", whileBuff: "hexbladesCurse", minLevel: at(10) });
      },
      notes: ["Hexblade's Curse's heal when the target dies and Master of Hexes aren't modelled; the specter's temporary HP is counted in its HP."],
      changes: { "Accursed Specter": ["partial", "The specter as a body with its Life Drain, taken as there from the day's first fight (once a day, until a long rest)."] },
    },
    "warlock:fathomless": {
      step(k, s) {
        const w = k.n.warlock;
        if (w < 3) return;
        // Tentacle of the Deeps (3): a bonus action, a minute, PB a day: its 1d8 cold spell attack (2d8 at 10)
        // when it appears, and with the bonus action on later turns.
        s.resources.tentacle = { name: "Tentacle of the Deeps", max: "{pb}", refresh: "long" };
        s.buffs.push({ id: "tentacle", name: "Tentacle of the Deeps", start: "cast",
          components: [{ type: "attack", count: 1, toHit: "{dc - 8}", dmg: w >= 10 ? "2d8" : "1d8", dmgType: "cold", bonusAction: true }] });
        s.openers.push({ name: "Tentacle of the Deeps", buff: "tentacle", cost: { tentacle: 1 }, turns: "any",
          components: [{ type: "attack", count: 1, toHit: "{dc - 8}", dmg: w >= 10 ? "2d8" : "1d8", dmgType: "cold" }] });
      },
      build(k, b, at) {
        // Guardian Coil (6): reaction, 1d8 (2d8 at 10) off a hit on it or an ally near the tentacle, while it's out.
        add(b, "reactions", { id: "guardianCoil", name: "Guardian Coil", kind: "interception", range: "party", self: true, dice: "{warlock >= 10 ? 2 : 1}d8", whileBuff: "tentacle", minLevel: at(6) });
        // Grasping Tentacles (10): Evard's Black Tentacles always prepared, free once a day; Warlock level temporary HP on casting it.
        const eb = b.spells.find(r => r.id === "evardsBlackTentacles");
        if (eb && at(10) < 99) eb.armaFrom = at(10);
        if (at(10) < 99) b.tempOnTurn = { match: "Black Tentacles", amount: "{warlock}" };
      },
      notes: ["The tentacle's speed penalty, Grasping Tentacles' unbreakable concentration, Gift of the Sea and Fathomless Plunge aren't modelled."],
    },
    "warlock:genie": {
      step(k, s) {
        // Genie's Wrath (3): once a turn, + PB damage of its kind's type on an attack hit (the sheet's genieKind).
        if (k.n.warlock >= 3) s.buffs.push({ id: "geniesWrath", name: "Genie's Wrath", riders: [{ on: "firstHit", dmg: "{pb}", dmgType: GENIE[k.sheet.genieKind || "efreeti"] }] });
      },
      build(k, b, at) {
        add(b.defence, "resist", { type: GENIE[k.sheet.genieKind || "efreeti"], minLevel: at(6) });   // Elemental Gift (6)
      },
      notes: ["Genie's Vessel, Bottled Respite, Elemental Gift's flight, Sanctuary Vessel and Limited Wish aren't modelled."],
    },
    "warlock:undying": {
      build(k, b, at) {
        // Among the Dead (3): undead must pass a WIS save to attack it (taken as Disadvantage on their attacks).
        b.defence.attackedDis = { name: "Among the Dead", vsTypes: ["undead"], minLevel: at(3) };
        // Indestructible Life (14): a bonus action, 1d8 + Warlock level HP back, once a short rest.
        add(b, "heals", { id: "indestructibleLife", name: "Indestructible Life", uses: 1, shortRest: 1, dice: "1d8+{warlock}", bonusAction: true, targets: "self", minLevel: at(14) });
      },
      notes: ["Defy Death and Undying Nature aren't modelled (death saves, ageing)."],
    },

    // ---------------- Sorcerer (batch 3) ----------------
    "sorcerer:divineSoul": {
      build(k, b, at) {
        // Favored by the Gods (3): + 2d4 to a failed attack or save (taken as + 5), once a short rest.
        add(b, "rescues", { id: "favoredByTheGods", name: "Favored by the Gods", kind: "bonus", amount: 5, on: ["ownAttack", "ownSave"], uses: 1, shortRest: 1, minLevel: at(3) });
        // Empowered Healing (6): healing dice below average rerolled once (engine piece 11).
        if (at(6) < 99) b.healBonus = Object.assign({}, b.healBonus, { reroll: at(6) });
        // Unearthly Recovery (18): a bonus action below half HP, half its HP back, once a day.
        add(b, "heals", { id: "unearthlyRecovery", name: "Unearthly Recovery", uses: 1, dice: "{Math.floor(hp / 2)}", bonusAction: true, targets: "self", minLevel: at(18) });
      },
      notes: ["Divine Magic: Cleric spells are allowed by the build check; the affinity spell is Cure Wounds (Good). Otherworldly Wings aren't modelled; Empowered Healing's Sorcery Point isn't charged."],
      changes: { "Empowered Healing": ["built", "Its healing spells' below-average dice rerolled once; the Sorcery Point it costs isn't charged."] },
    },
    "sorcerer:draconic": {
      state(k) {
        if (k.n.sorcerer < 3) return;
        // Draconic Resilience (3): + 1 HP a Sorcerer level; unarmoured AC 10 + DEX + CHA.
        k.extraHp = (k.extraHp || 0) + k.n.sorcerer;
        if (k.armorType === "none" && !k.shield) k.unarmoredAc = (k.unarmoredAc || 0) + Math.max(0, k.m.cha);
      },
      step(k, s) {
        // Elemental Affinity (6): + CHA on one damage roll of its spells of its element (the sheet's dragonElement).
        if (k.n.sorcerer >= 6) s.spellDamage = [{ types: [k.sheet.dragonElement || "fire"], flat: "{Math.max(1, cha)}" }];
      },
      build(k, b, at) {
        add(b.defence, "resist", { type: k.sheet.dragonElement || "fire", minLevel: at(6) });
        // Dragon Companion (18): Summon Dragon (prepared from 9) free once a day and without concentration.
        const sd = b.spells.find(r => r.id === "summonDragon");
        if (sd && at(18) < 99) Object.assign(sd, { armaFrom: at(18), noConcFrom: at(18) });
      },
      notes: ["Dragon Wings aren't modelled."],
      changes: { "Dragon Companion": ["built", "Summon Dragon free once a day and without concentration from 18 (built with batch 3)."] },
    },
    "sorcerer:wildMagic": {
      build(k, b, at) {
        // Tides of Chaos (3): Advantage on one roll, back after a surge (taken as twice a day).
        add(b, "rescues", { id: "tidesOfChaos", name: "Tides of Chaos", kind: "advantage", on: ["ownAttack", "ownSave"], uses: 2, minLevel: at(3) });
        // Bend Luck (6): reaction, 1 Sorcery Point: 1d4 off a creature's attack on the party, or onto an ally's attack or save.
        add(b, "rescues", { id: "bendLuck", name: "Bend Luck", kind: "subtract", amount: 4, on: ["attackOnSelf", "attackOnAlly"], reaction: true, resource: "sp", minLevel: at(6) },
          { id: "bendLuckAlly", name: "Bend Luck (ally)", kind: "die", amount: 4, on: ["allyAttack", "allySave"], reaction: true, resource: "sp", minLevel: at(6) });
      },
      notes: ["The surge table isn't modelled (a 1 in 20 roll on a mostly non-combat table). Bend Luck on creatures' saves isn't either."],
      changes: {
        "Wild Magic Surge": ["skipped", "A 1 in 20 roll after a slotted spell, on a table mostly about other things (Adam, 30 Oct)."],
        "Controlled Chaos": ["skipped", "Waits on Wild Magic Surge."],
        "Tamed Surge": ["skipped", "Waits on Wild Magic Surge."],
        "Bend Luck": ["built", "1d4 off creatures' attacks on the party (engine piece 6) or onto an ally's attack or save, for 1 Sorcery Point; creatures' saves aren't counted."],
      },
    },
    "sorcerer:aberrant": {
      step(k, s) {
        // Psionic Sorcery (6; import package B2): its Psionic Spells (level 1+) may be cast with Sorcery Points equal to their level (plan/build.js).
        if (k.n.sorcerer >= 6) s.psionicSpells = [].concat(...Object.values(((window.DPR_SUBCLASSES || {})["sorcerer:aberrant"] || {}).spells || {}));
        // Warping Implosion (18): an action, once a day: creatures within 30 ft STR save, 3d10 force, half on a success.
        if (k.n.sorcerer >= 18) {
          s.resources.warpingImplosion = { name: "Warping Implosion", max: 1, refresh: "long" };
          s.options.push({ name: "Warping Implosion", cost: { warpingImplosion: 1 }, components: [{ type: "save", area: "all", ability: "str", onSave: "half", dmg: "3d10", dmgType: "force" }] });
        }
      },
      build(k, b, at) {
        // Psychic Defenses (6): psychic resistance; Advantage on saves against Charmed and Frightened.
        add(b.defence, "resist", { type: "psychic", minLevel: at(6) });
        if (at(6) < 99) add(b.defence, "condAdvantage", { conditions: ["charmed", "frightened"], minLevel: at(6) });
      },
      notes: ["Telepathic Speech, Revelation in Flesh and Warping Implosion's pull aren't modelled."],
      changes: { "Psionic Sorcery": ["built", "Each Psionic Spell of level 1+ also has a version paid with Sorcery Points equal to its level, at that level (import package B2, Adam, 30 Nov 2026); in the party simulator's own casts it still takes a slot."] },
    },
    "sorcerer:clockwork": {
      // Trance of Order (14): a bonus action, one fight a day (or 5 Sorcery Points): a d20 under 10 counts as 10, taken as + 3
      // on its attack rolls, saves and concentration saves. Attacks on it losing Advantage isn't counted.
      step(k, s) {
        if (k.n.sorcerer < 14) return;
        s.resources.trance = { name: "Trance of Order", max: 1, refresh: "long" };
        s.buffs.push({ id: "tranceOfOrder", name: "Trance of Order", start: "cast", toHit: 3 });
        s.openers.push({ name: "Trance of Order", buff: "tranceOfOrder", cost: { trance: 1 }, turns: "any" },
          { name: "Trance of Order (5 SP)", buff: "tranceOfOrder", cost: { sp: 5 }, turns: "any", whenOut: "trance" });
      },
      build(k, b, at) {
        if (at(14) < 99) {
          b.defence.buffSave = Object.assign({}, b.defence.buffSave, { tranceOfOrder: 3 });
          b.defence.buffConc = Object.assign({}, b.defence.buffConc, { tranceOfOrder: 3 });
        }
        // Restore Balance (3): reaction, cancels Advantage on a roll, PB a day (taken as Disadvantage on an attack against the party).
        add(b, "rescues", { id: "restoreBalance", name: "Restore Balance", kind: "advantage", on: ["attackOnSelf", "attackOnAlly"], reaction: true, uses: "{pb}", minLevel: at(3) });
        featureFrom(b, "bastionOfLaw", "sp", at(6), 3);   // Bastion of Law (6), 3 Sorcery Points
        add(b, "spells", { id: "clockworkCavalcade", seat: 1, minLevel: at(18) });   // Clockwork Cavalcade (18)
      },
      notes: ["Restore Balance is taken as Disadvantage on an attack (it cancels Advantage, so it overstates when the attack had none)."],
      changes: {
        "Restore Balance": ["partial", "Taken as Disadvantage on an attack against it or an ally, PB a day: it can only cancel Advantage, so this overstates."],
        "Trance of Order": ["built", "A minimum roll of 10 taken as + 3 on attacks and saves, once a day or for 5 Sorcery Points; attacks on it losing Advantage isn't counted (built in the sweep)."],
      },
    },
    "sorcerer:shadow": {
      step(k, s) {
        // Umbral Form (18): once a day with Innate Sorcery (taken as the day's first fight): resistance to all but force and radiant.
        if (k.n.sorcerer >= 18) {
          s.resources.umbralForm = { name: "Umbral Form", max: 1, refresh: "long" };
          s.buffs.push({ id: "umbralForm", name: "Umbral Form", cost: { umbralForm: 1 } });
        }
      },
      build(k, b, at) {
        // Strength of the Grave (3): at 0 HP a CHA save (5 + the damage, taken as DC 15) leaves it at CHA mod + Sorcerer level, once a day.
        if (at(3) < 99) b.relentless = { from: at(3), hp: "{Math.max(1, cha + sorcerer)}", uses: 1, name: "Strength of the Grave", save: { ability: "cha", dc: 15 } };
        // Eyes of the Dark (3): its own Darkness, which it sees through.
        add(b, "spells", { id: "darknessShadow", minLevel: at(3) });
        // Beasts of Ill Omen (6): 3 Sorcery Points, Summon Beast with no slot and no concentration.
        add(b, "spells", { id: "summonBeast", cost: { sp: 3 }, noConc: true, minLevel: at(6) });
        if (at(18) < 99) b.defence.buffResist = Object.assign({}, b.defence.buffResist, { umbralForm: ALL_TYPES.filter(t => t !== "force" && t !== "radiant") });
      },
      notes: ["Strength of the Grave's DC is taken as 15. Beasts of Ill Omen's bonus action and the Disadvantage against its spells near the hound, and Shadow Walk, aren't modelled."],
      changes: {
        "Beasts of Ill Omen": ["partial", "Summon Beast for 3 Sorcery Points with no slot and no concentration; its bonus-action casting and the save Disadvantage aren't built."],
        "Umbral Form": ["built", "Once a day, taken as one fight: resistance to all but force and radiant."],
      },
    },
    "sorcerer:storm": {
      step(k, s) {
        // Heart of the Storm (6): a 1st+ level lightning or thunder spell also deals half its Sorcerer level to
        // creatures of its choice within 10 ft (taken as two others).
        if (k.n.sorcerer >= 6) s.afterSpell = [{ types: ["lightning", "thunder"], minSpellLevel: 1,
          components: [{ type: "auto", others: 2, dmg: "{Math.floor(sorcerer / 2)}", dmgType: ["lightning", "thunder"] }] }];
      },
      build(k, b, at) {
        add(b.defence, "resist", { type: "lightning", minLevel: at(6) }, { type: "thunder", minLevel: at(6) });
        // Storm's Fury (14): reaction when hit in melee, Sorcerer level lightning back (the push isn't counted).
        add(b, "reactions", { id: "stormsFury", name: "Storm's Fury", kind: "rebuke", trigger: "hit", melee: true, dmg: "{sorcerer}", dmgType: "lightning", minLevel: at(14) });
        if (at(18) < 99) b.defence.immune = (b.defence.immune || []).concat("lightning", "thunder");   // Wind Soul (18)
      },
      notes: ["Tempestuous Magic, Storm Guide and Wind Soul's flight aren't modelled."],
    },
    "sorcerer:spellfire": {
      step(k, s) {
        const n = k.n.sorcerer;
        if (n < 3) return;
        // Spellfire Burst (3): once a turn when it spends Sorcery Points (Metamagic), Radiant Fire: 1d4 fire or
        // radiant to a creature (1d8 at 14).
        const burst = { type: "auto", dmg: n >= 14 ? "1d8" : "1d4", dmgType: ["fire", "radiant"] };
        s.addons = s.addons.map(a => (a.metamagic && a.cost && a.cost.sp ? Object.assign({}, a, { components: (a.components || []).concat(burst) }) : a));
        if (s.quicken) s.quicken = Object.assign({}, s.quicken, { components: [burst] });
      },
      build(k, b, at) {
        // Crown of Spellfire (18): with Innate Sorcery, once a turn when hit, CHA mod Hit Dice off the damage.
        add(b, "reactions", { id: "burningLifeForce", name: "Burning Life Force", kind: "reduce", dice: "{Math.max(1, cha)}d6", whileBuff: "innate", minLevel: at(18) });
      },
      notes: ["Bolstering Flames' temporary HP, Absorb Spells' Sorcery Points back, and Crown of Spellfire's flight and Spell Avoidance aren't modelled; Burning Life Force doesn't spend its Hit Dice."],
      changes: {
        "Spellfire Burst": ["partial", "Radiant Fire on turns that spend Sorcery Points on Metamagic is built; Bolstering Flames' temporary HP isn't."],
        "Absorb Spells": ["partial", "Counterspell is always prepared; the Sorcery Points back aren't counted."],
        "Honed Spellfire": ["partial", "Radiant Fire's 1d8; Bolstering Flames isn't built."],
        "Crown of Spellfire": ["partial", "Burning Life Force (Hit Dice off a hit while Innate Sorcery is up) is built; flight and Spell Avoidance aren't."],
      },
    },

    // ---------------- Wizard (batch 3) ----------------
    "wizard:evoker": {
      step(k, s) {
        const w = k.n.wizard;
        if (w < 3) return;
        // Potent Cantrip (3): half damage on a missed or saved damage cantrip. Empowered Evocation (10): + INT
        // on one damage roll of its evocation spells.
        s.spellDamage = [{ cantripHalf: true }].concat(w >= 10 ? [{ school: "V", flat: "{Math.max(1, int)}" }] : []);
        // Overchannel (14): once a day, one damage roll of a spell at its maximum (the later necrotic to itself isn't counted).
        if (w >= 14) {
          s.resources.overchannel = { name: "Overchannel", max: 1, refresh: "long" };
          s.addons.push({ name: "Overchannel", cost: { overchannel: 1 }, spellMod: { max: true } });
        }
      },
      notes: ["Sculpt Spells needs nothing (areas never hit allies here). Overchannel isn't limited to 1st–5th-level spells, and its necrotic damage to itself isn't counted."],
      changes: { "Overchannel": ["partial", "One spell damage roll at maximum, once a day (not limited to levels 1–5 here; its damage to itself on later uses isn't counted)."] },
    },
    "wizard:abjurer": {
      build(k, b, at) {
        // Arcane Ward (3; import package B2, Adam, 30 Nov 2026): 2 × Wizard level + INT, made in the morning, its own pool (not temporary
        // HP: it takes damage first, then temporary HP); its damage carries between fights (sim/fight/day.js), + 2 × level for each
        // Abjuration spell cast with a slot in a fight, and topped up between fights with the lowest slot when below half and worth it.
        b.arcaneWard = { max: "{2 * wizard + int}", minLevel: at(3) };
        // Projected Ward (6): reaction, the ward takes an ally's hit, spending the same ward HP (ward: true).
        add(b, "reactions", { id: "projectedWard", name: "Projected Ward", kind: "interception", range: "party", dice: "{2 * wizard + int}", ward: true, minLevel: at(6) });
        // Spell Breaker (10): a Counterspell's slot isn't spent when it fails.
        b.counterRefund = { minLevel: at(10) };
        // Spell Resistance (14): Advantage on saves against spells.
        b.defence.spellResist = { minLevel: at(14) };
      },
      notes: ["Arcane Ward: made in the morning, carried between fights, recharged by Abjuration spells cast with a slot in the party simulator's own casts and reactions (Shield, Absorb Elements, Counterspell...; not the plan's damage spells), topped up between fights by a slot. Spell Resistance's resistance to spell damage isn't modelled."],
      changes: {
        "Arcane Ward": ["partial", "Taken as the full ward (2 × Wizard level + INT) as temporary HP at the start of each fight; recharging it isn't counted."],
        "Projected Ward": ["partial", "Once a fight, the ward's HP off an ally's hit."],
        "Spell Breaker": ["built", "2024 text: Counterspell and Dispel Magic prepared; Counterspell's slot kept when it fails."],
        "Spell Resistance": ["partial", "Advantage on saves against creatures' spells is built; resistance to spell damage isn't."],
      },
    },
    "wizard:diviner": {
      build(k, b, at) {
        // Portent (3): two d20s a day (three at 14). Taken as one a day (1.5 at 14) that makes its own or an
        // ally's attack or save succeed, and one that makes an attack on the party miss.
        add(b, "rescues", { id: "portentHigh", name: "Portent (high die)", kind: "autoHit", on: ["ownAttack", "allyAttack", "ownSave", "allySave"], uses: "{wizard >= 14 ? 1.5 : 1}", minLevel: at(3) },
          { id: "portentLow", name: "Portent (low die)", kind: "subtract", flat: true, amount: 20, on: ["attackOnSelf", "attackOnAlly"], uses: "{wizard >= 14 ? 1.5 : 1}", minLevel: at(3) },
          // Import package B1, B7 (Adam, 30 Nov 2026): the same low die (its uses shared, the same id) on a creature's save against its own or an
          // ally's save spell, the fight's strongest creature without Legendary Resistance: it fails. The simulator weighs it as it does Silvery Barbs.
          { id: "portentLow", name: "Portent (low die, a creature's save)", kind: "forceFail", on: ["enemySave"], uses: "{wizard >= 14 ? 1.5 : 1}", minLevel: at(3) });
      },
      notes: ["Portent's low die goes on an enemy attack or on a creature's save against a party save spell (it fails), whichever the simulator finds worth more. Expert Divination: a Divination spell from a 2nd-level slot or higher gives back a slot one level lower (5th at most), taken as always expended. The Third Eye isn't modelled."],
      // Expert Divination (6): the plan's variants (plan/build.js) give a slot back for a Divination spell from a 2nd-level slot or higher.
      step(k, s) { if (k.n.wizard >= 6) s.expertDivination = true; },
      changes: {
        "Portent": ["built", "Taken as a high die (an own or ally attack or save succeeds) and a low die a day: an attack on the party misses, or a creature fails its save against a party save spell (import package B1), the simulator choosing."],
        "Greater Portent": ["partial", "The third die, split between the two uses."],
        "Expert Divination": ["partial", "A slot one level lower (5th at most) back for each Divination spell from a 2nd-level slot or higher, taken as always expended."],
      },
    },
    "wizard:illusionist": {
      build(k, b, at) {
        // Phantasmal Creatures (6): Summon Beast and Summon Fey always prepared, each free once a day as an illusion with half HP.
        for (const id of ["summonBeast", "summonFey"]) { const r = b.spells.find(x => x.id === id); if (r && at(6) < 99) Object.assign(r, { armaFrom: at(6), halfHp: true }); }
        // Illusory Self (10): reaction, an attack on it misses, once a short rest.
        add(b, "rescues", { id: "illusorySelf", name: "Illusory Self", kind: "subtract", flat: true, amount: 20, on: ["attackOnSelf"], reaction: true, uses: 1, shortRest: 1, minLevel: at(10) });
      },
      notes: ["The illusory summons always have half HP here (also when cast with a slot). Improved Illusions and Illusory Reality aren't modelled."],
    },
    "wizard:bladesinger": {
      state(k) {
        if (k.n.wizard < 3) return;
        // Training in War and Song (3): melee martial weapons without Two-Handed or Heavy.
        k.extraTraining = { weapons: Object.values(window.DPR_CLASSES.WEAPONS).filter(w => w.cat === "martial" && !w.props.includes("ranged") && !w.props.includes("twoHanded") && !w.props.includes("heavy")).map(w => w.name) };
        if (k.n.wizard >= 6) k.attacks = Math.max(k.attacks, 2);   // Extra Attack (6)
      },
      step(k, s) {
        const w = k.n.wizard;
        if (w < 3) return;
        // Bladesong (3): a bonus action (round 1), INT mod a day, with no armour, shield or two-handed attack: INT
        // for its weapon's attack and damage (Bladework), + INT AC and concentration saves (defence, piece 13).
        if (k.armorType === "none" && !k.shield && !k.twoHanded) {
          s.resources.bladesong = { name: "Bladesong", max: "{Math.max(1, int)}", refresh: "long" };
          s.buffs.push({ id: "bladesong", name: "Bladesong", cost: { bladesong: 1 }, bonusAction: true, toHit: "{Math.max(0, int - mod)}", tag: "weapon",
            riders: [{ on: "everyHit", dmg: "{Math.max(0, int - mod)}", tag: "weapon" }] });
        }
        // Extra Attack (6): a cantrip in place of one attack; Song of Victory (14): after an action spell, a bonus-action weapon attack.
        s.spellWeapon = { cantrip: w >= 6 ? {} : null, battleMagic: w >= 14 ? {} : null };
      },
      build(k, b, at) {
        b.defence.buffAc = Object.assign({}, b.defence.buffAc, { bladesong: "{Math.max(1, int)}" });
        b.defence.buffConc = Object.assign({}, b.defence.buffConc, { bladesong: "{Math.max(1, int)}" });
        // Song of Defense (10): reaction while singing, a spell slot takes 5 × its level off the damage (taken as a 2nd-level slot, 10).
        add(b, "reactions", { id: "songOfDefense", name: "Song of Defense", kind: "reduce", dice: "10", slot: 2, whileBuff: "bladesong", minLevel: at(10) });
      },
      notes: ["Song of Defense is taken as a 2nd-level slot for 10. Bladesong's speed and Acrobatics aren't modelled."],
      changes: { "Song of Defense": ["built", "Reaction while Bladesong is up: a 2nd-level slot takes 10 off a hit."] },
    },
    "wizard:war": {
      step(k, s) {
        // Power Surge (6): once a turn, + half its Wizard level force on a spell's damage; one a day, one more after a short rest.
        if (k.n.wizard >= 6) {
          s.resources.powerSurge = { name: "Power Surge", max: 1, refresh: 1 };
          s.addons.push({ name: "Power Surge", cost: { powerSurge: 1 }, spellMod: { flat: "{Math.floor(wizard / 2)}" } });
        }
      },
      build(k, b, at) {
        // Arcane Deflection (3): reaction, + 2 AC against a hit or + 4 to a failed save (only cantrips its next turn:
        // not charged); Deflecting Shroud (14): using it deals half its Wizard level force to up to three creatures.
        const shroud = at(14) < 99 ? { onUse: { dmg: "{wizard >= 14 ? Math.floor(wizard / 2) : 0}", dmgType: "force", creatures: 3 } } : {};
        add(b, "rescues", Object.assign({ id: "arcaneDeflection", name: "Arcane Deflection", kind: "subtract", flat: true, amount: 2, on: ["attackOnSelf"], reaction: true, uses: 999, minLevel: at(3) }, shroud),
          { id: "arcaneDeflectionSave", name: "Arcane Deflection (save)", kind: "bonus", amount: 4, on: ["ownSave"], reaction: true, uses: 999, minLevel: at(3) });
        // Durable Magic (10): + 2 AC and saves while concentrating.
        b.defence.concDefence = { name: "Durable Magic", ac: 2, saves: 2, minLevel: at(10) };
      },
      notes: ["Arcane Deflection's limit to cantrips on its next turn isn't charged; Deflecting Shroud only on the AC use. Tactical Wit isn't modelled; Power Surge's damage takes the spell's type."],
      changes: {
        "Arcane Deflection": ["built", "Reaction: + 2 AC after a hit or + 4 to a failed save; the cantrip-only next turn isn't charged."],
        "Deflecting Shroud": ["partial", "Half its Wizard level force to the attacker and two others when it deflects an attack; not on the save use."],
      },
    },
    "wizard:chronurgy": {
      step(k, s) { if (k.n.wizard >= 6) s.resources.stasis = { name: "Momentary Stasis", max: "{Math.max(1, int)}", refresh: "long" }; },
      build(k, b, at) {
        // Chronal Shift (3): reaction, a creature rerolls an attack or save, twice a day (an ally's failed one, or a creature's success).
        add(b, "rescues", { id: "chronalShift", name: "Chronal Shift", kind: "forceReroll", on: ["attackOnSelf", "attackOnAlly", "enemySave"], reaction: true, uses: 2, minLevel: at(3) },
          { id: "chronalShift", name: "Chronal Shift (ally)", kind: "reroll", on: ["ownAttack", "allyAttack", "ownSave", "allySave"], reaction: true, uses: 2, minLevel: at(3) });
        featureFrom(b, "momentaryStasis", "stasis", at(6));   // Momentary Stasis (6)
        // Convergent Future (14): reaction, a roll succeeds or fails as it chooses (taken as once a day: the exhaustion after).
        add(b, "rescues", { id: "convergentFuture", name: "Convergent Future", kind: "autoHit", on: ["ownAttack", "allyAttack", "ownSave", "allySave"], reaction: true, uses: 1, minLevel: at(14) },
          { id: "convergentFuture", name: "Convergent Future (attack on the party)", kind: "subtract", flat: true, amount: 20, on: ["attackOnSelf", "attackOnAlly"], reaction: true, uses: 1, minLevel: at(14) });
      },
      notes: ["Temporal Awareness and Arcane Abeyance aren't modelled; Convergent Future is taken as once a day (each use costs a level of exhaustion)."],
    },
    "wizard:graviturgy": {
      step(k, s) {
        // Event Horizon (14): an action, concentration, once a day: hostile creatures starting their turn within 30 ft
        // STR save, 2d10 force (half on a success; speed 0 not counted).
        if (k.n.wizard >= 14) {
          s.resources.eventHorizon = { name: "Event Horizon", max: 1, refresh: "long" };
          s.buffs.push({ id: "eventHorizon", name: "Event Horizon", start: "cast", concentration: true,
            components: [{ type: "save", area: "all", ability: "str", onSave: "half", dmg: "2d10", dmgType: "force" }] });
          s.options.push({ name: "Event Horizon", cost: { eventHorizon: 1 }, startsBuff: "eventHorizon", components: [] });
        }
      },
      build(k, b, at) {
        // Violent Attraction (10): reaction, + 1d10 on an ally's weapon hit, INT mod a day.
        add(b, "rescues", { id: "violentAttraction", name: "Violent Attraction", kind: "damage", amount: 10, on: ["allyAttack"], reaction: true, uses: "{Math.max(1, int)}", minLevel: at(10) });
      },
      notes: ["Adjust Density and Gravity Well need positions; Event Horizon's restoring with a 3rd+ slot and its speed effects aren't modelled."],
    },
    "wizard:scribes": {
      step(k, s) {
        // Awakened Spellbook (3): its spells' damage may take a type another of its spells deals (the best one).
        if (k.n.wizard < 3) return;
        const lib = window.DPR_SPELLS || {};
        const types = [...new Set((k.sheet.spells || []).map(r => lib[typeof r === "string" ? r : r.id]).filter(Boolean).flatMap(g => [].concat((g.dpr || {}).dmgType || [])))];
        if (types.length) s.spellDamage = [{ altTypes: types }];
      },
      notes: ["Wizardly Quill, Manifest Mind, Master Scrivener and One with the Word aren't modelled."],
    },

    // ---------------- Fighter (batch 4) ----------------
    "fighter:battleMaster": {
      step(k, s) {
        const f = k.n.fighter;
        if (f < 3) return;
        // Combat Superiority (3): d8s (d10 at 10, d12 at 18), 4 (5 at 7, 6 at 15), back on a short rest.
        s.vars.sd = f >= 18 ? 12 : f >= 10 ? 10 : 8;
        s.resources.superiority = { name: "Superiority dice", max: f >= 15 ? 6 : f >= 7 ? 5 : 4, refresh: "short" };
        const dc = "{8 + pb + mod}", list = knownManeuvers(k);
        // One manoeuvre on a hit each turn; Relentless (15): once a turn a d8 in place of a die.
        // payOnHit (package S): a manoeuvre is used when it hits, so its die is spent only on a turn that hits.
        const add1 = (name, die, cost, comps) => s.addons.push({ name, cost, exclusive: "maneuver", payOnHit: true, components: comps(die) });
        const on = {
          tripAttack: d => [{ type: "rider", on: "firstHit", dmg: d, onHit: { id: "tripAttack", name: "Trip Attack", save: "str", dc, maxSize: 3, effect: { prone: true } } }],
          menacingAttack: d => [{ type: "rider", on: "firstHit", dmg: d, onHit: { id: "menacingAttack", name: "Menacing Attack", conditions: ["frightened"], save: "wis", dc, turns: 1, effect: { attackDis: true } } }],   // AP3
          goadingAttack: d => [{ type: "rider", on: "firstHit", dmg: d, onHit: { id: "goadingAttack", name: "Goading Attack", save: "wis", dc, turns: 1, effect: { othersDis: true } } }],   // AP3
          distractingStrike: d => [{ type: "rider", on: "firstHit", dmg: d, onHit: { id: "distractingStrike", name: "Distracting Strike", turns: 1, effect: { advAll: 0.5 } } }],
          sweepingAttack: d => [{ type: "rider", on: "firstHit", dmg: "0" }, { type: "auto", others: 1, afterHit: true, dmg: d }],
          // Pushing Attack (import package B2, Adam: its die only, the push needs positions).
          pushingAttack: d => [{ type: "rider", on: "firstHit", dmg: d }],
          // Mortal Strike (World of Warcraft, Import P 3f-3): + the die on a hit (no healing for the target has no effect here).
          mortalStrike: d => [{ type: "rider", on: "firstHit", dmg: d }],
        };
        // Heroic Leap (World of Warcraft): a bonus action and a die, STR save, the die on creatures within 5 feet where it lands, half on a success.
        if (list.includes("heroicLeap")) s.addons.push({ name: "Heroic Leap", bonusAction: true, cost: { superiority: 1 }, components: [{ type: "save", ability: "str", dc, dmg: "1d{sd}", dmgType: "bludgeoning", onSave: "half", area: 2 }] });
        for (const [id, comps] of Object.entries(on)) if (list.includes(id)) {
          const label = id.replace(/([A-Z])/g, " $1").replace(/^./, c => c.toUpperCase());
          add1(label, "1d{sd}", { superiority: 1 }, comps);
          if (f >= 15) add1(`${label} (Relentless)`, "1d8", {}, comps);
        }
      },
      build(k, b, at) {
        const list = knownManeuvers(Object.assign({}, k, { n: Object.assign({}, k.n, { fighter: 20 }) }));
        const has = id => list.includes(id);
        if (has("precisionAttack")) add(b, "rescues", { id: "precisionAttack", name: "Precision Attack", kind: "die", amount: "{sd}", on: ["ownAttack"], resource: "superiority", opportunity: "1d{sd}", minLevel: at(3) });
        if (has("riposte")) add(b, "reactions", { id: "riposte", name: "Riposte", kind: "attack", trigger: "missed", resource: "superiority", die: 8, opportunity: "1d{sd}", minLevel: at(3) });
        if (has("parry")) add(b, "reactions", { id: "parry", name: "Parry", kind: "reduce", dice: "1d{sd}+{mod}", resource: "superiority", minLevel: at(3) });
        if (has("rally")) featureFrom(b, "rally", "superiority", at(3));
        // Import package B2 (Adam, 30 Nov 2026): simulator choices, each a superiority die. Bait and Switch (no action: + the die to the AC of
        // the ally most attacked, or its own), Evasive Footwork (bonus action: + the die to its own AC), Commander's Strike (one of its
        // attacks given to the ally whose one attack is worth most, + the die; that ally's reaction). Ambush: + the die to initiative each
        // fight while dice are left beyond the plan's own use (sim/fight/setup.js).
        for (const id of ["baitAndSwitch", "evasiveFootwork", "commandersStrike"]) if (has(id)) featureFrom(b, id, "superiority", at(3));
        if (has("ambush")) b.ambush = { minLevel: at(3) };
        // World of Warcraft (Import P 3f-3): the shouts as simulator choices (a bonus action and a die); Warding Maneuver a reaction for
        // itself or an ally next to it, the die on AC then resistance if it still hits (taken as the hit halved).
        for (const id of ["battleShout", "demoralizingShout"]) if (has(id)) featureFrom(b, id, "superiority", at(3));
        if (has("wardingManeuver")) add(b, "reactions", { id: "wardingManeuver", name: "Warding Maneuver", kind: "interception", self: true, range: "party", halve: true, acDie: "{fighter >= 18 ? 6.5 : fighter >= 10 ? 5.5 : 4.5}", resource: "superiority", minLevel: at(3) });
      },
      notes: ["Manoeuvres come from the sheet's maneuvers (first three at 3, five at 7, seven at 10, nine at 15). Pushing Attack counts its die (the push needs positions). Lunging, Commanding Presence, Tactical Assessment and Feinting Attack aren't modelled."],
      changes: { "Combat Superiority": ["partial", "Trip, Precision, Riposte, Parry, Rally, Distracting, Menacing, Sweeping and Goading built, from the sheet's maneuvers; Feinting and Commander's Strike aren't. Distracting's Advantage taken as half of the attacks that follow."] },
    },
    "fighter:champion": {
      // Improved Critical (3): crits on 19–20 (Superior Critical, 15: 18–20).
      weapon(k, comps) { if (k.n.fighter >= 3) for (const c of comps) if (c.type === "attack" && c.tag === "weapon") c.critOn = k.n.fighter >= 15 ? 18 : 19; },
      build(k, b, at) {
        // Heroic Warrior (10): Heroic Inspiration at the start of each turn it has none: a reroll a round.
        add(b, "rescues", { id: "heroicWarrior", name: "Heroic Warrior", kind: "reroll", on: ["ownAttack", "ownSave"], uses: 999, minLevel: at(10) });
        // Survivor (18): 5 + CON HP back at the start of each turn while bloodied.
        add(b, "regen", { name: "Survivor", amount: "{5 + con}", bloodied: true, minLevel: at(18) });
      },
      notes: ["Remarkable Athlete isn't modelled. Additional Fighting Style: a list in the sheet's fightingStyle. Survivor's Advantage on death saves isn't modelled."],
    },
    "fighter:eldritchKnight": {
      state(k) { if (k.n.fighter >= 3) k.third = Object.assign({}, k.third, { fighter: "int" }); },
      // Eldritch Strike (10): a weapon hit: Disadvantage on its next save against its spell (until its next turn).
      weapon(k, comps) { if (k.n.fighter >= 10) comps.push(zero({ id: "eldritchStrike", name: "Eldritch Strike", turns: 1, effect: { saveDis: true } })); },
      // War Magic (7); Improved War Magic (18): a level 1 or 2 spell in place of two attacks.
      step(k, s) { if (k.n.fighter >= 7) s.spellWeapon = { cantrip: {}, battleMagic: null, improved: k.n.fighter >= 18 ? {} : null }; },
      notes: ["War Bond and Arcane Charge aren't modelled."],
      changes: { "Improved War Magic": ["built", "XPHB: a level 1 or 2 action spell in place of two attacks (built in the sweep)."] },
    },
    "fighter:psiWarrior": {
      step(k, s) {
        const f = k.n.fighter;
        if (f < 3) return;
        // Psionic Power (3): 2 × PB energy dice, d6 (d8 at 5, d10 at 11, d12 at 17), one back on a short rest.
        s.vars.psiDie = f >= 17 ? 12 : f >= 11 ? 10 : f >= 5 ? 8 : 6;
        s.resources.psi = { name: "Psionic Energy dice", max: "{2 * pb}", refresh: 1 };
        const strike = { type: "rider", on: "firstHit", dmg: "1d{psiDie}+{int}", dmgType: "force" };
        s.addons.push({ name: "Psionic Strike", cost: { psi: 1 }, exclusive: "psi", components: [strike] });
        // Telekinetic Thrust (7): after Psionic Strike, STR save or Prone.
        if (f >= 7) s.addons.push({ name: "Psionic Strike + Telekinetic Thrust", cost: { psi: 1 }, exclusive: "psi",
          components: [Object.assign({}, strike, { onHit: { id: "telekineticThrust", name: "Telekinetic Thrust", save: "str", dc: "{8 + pb + int}", effect: { prone: true } } })] });
      },
      build(k, b, at) {
        add(b, "reactions", { id: "protectiveField", name: "Protective Field", kind: "interception", range: "party", self: true, dice: "1d{psiDie}+{int}", resource: "psi", minLevel: at(3) });
        add(b.defence, "resist", { type: "psychic", minLevel: at(10) });   // Guarded Mind (10)
        add(b, "spells", { id: "bulwarkOfForce", seat: 1, minLevel: at(15) });
        add(b, "spells", { id: "telekinesis", armaFrom: at(18), minLevel: at(18) });   // Telekinetic Master (18)
      },
      notes: ["Telekinetic Movement, Psi-Powered Leap and Telekinetic Master's bonus-action attack aren't modelled."],
    },
    "fighter:banneret": {
      step(k, s) { if (k.n.fighter >= 3) s.resources.groupRecovery = { name: "Group Recovery", max: 1, refresh: "short" }; },
      build(k, b, at) {
        featureFrom(b, "groupRecovery", "groupRecovery", at(3));
        b.spells[b.spells.length - 1].maxLevel = at(7) - 1;
        featureFrom(b, "groupRecoveryTactics", "groupRecovery", at(7));
        // Rallying Surge (10): Action Surge lets CHA mod allies make a reaction attack (engine piece 5).
        add(b, "onTurn", { match: "Action Surge", name: "Rallying Surge", allyAttacks: "{Math.max(1, cha)}", minLevel: at(10) });
        // Shared Resilience (15): reaction, an Indomitable use rerolls an ally's failed save (its bonus not counted).
        add(b, "rescues", { id: "indomitable", name: "Shared Resilience", uses: "{fighter >= 17 ? 3 : fighter >= 13 ? 2 : 1}", kind: "reroll", on: ["allySave"], reaction: true, minLevel: at(15) });
        // Inspiring Commander (18): immune to Charmed and Frightened.
        if (at(18) < 99) b.defence.lateConditions = (b.defence.lateConditions || []).concat({ conditions: ["charmed", "frightened"], minLevel: at(18) });
      },
      notes: ["Knightly Envoy, Rallying Surge's move and the wider areas at 18 aren't modelled."],
      changes: { "Team Tactics": ["built", "The allies of Group Recovery have Advantage on attacks and saves until its next turn."] },
    },
    "fighter:arcaneArcher": {
      step(k, s) {
        const f = k.n.fighter;
        if (f < 3) return;
        // Arcane Shot (3): once a turn on a ranged weapon hit, INT mod a short rest; die d6 (d8 at 10, d10 at 15, d12 at 18).
        s.vars.shotDie = f >= 18 ? 12 : f >= 15 ? 10 : f >= 10 ? 8 : 6;
        // Ever-Ready Shot (AU, 10): one use back at each Initiative: one more for each fight between short rests
        // (restFights, the day's longest stretch).
        s.resources.arcaneShot = { name: "Arcane Shot", max: f >= 10 ? "{Math.max(1, int) + restFights}" : "{Math.max(1, int)}", refresh: "short" };
        const dc = "{8 + pb + int}", n = f >= 18 ? 6 : f >= 15 ? 5 : f >= 10 ? 4 : f >= 7 ? 3 : 2;
        const SHOTS = {
          banishing: ["Banishing Arrow", "1d{shotDie}", "psychic", { save: "cha", turns: 1, effect: { loseTurn: true } }],
          beguiling: ["Beguiling Arrow", "2d{shotDie}", "psychic", { save: "wis", turns: 1, conditions: ["charmed"], effect: { othersDis: true } }],
          bursting: ["Bursting Arrow", "2d{shotDie}", "force", null],
          // Package AP (AP10, 19 Dec 2026; XGE, the AU printing's arrows aren't in the library): Enfeebling halves its weapon damage to the start
          // of the archer's next turn; Grasping is no condition (−10 ft and damage when it moves: not counted); Shadow blinds beyond 5 ft only
          // (Disadvantage on its ranged attacks, Advantage for the party's: half each, for the ranged share).
          enfeebling: ["Enfeebling Arrow", "2d{shotDie}", "necrotic", { save: "con", turns: 1, effect: { halfDmg: true } }],
          grasping: ["Grasping Arrow", "1d{shotDie}", "slashing", null],
          shadow: ["Shadow Arrow", "1d{shotDie}", "psychic", { save: "wis", turns: 1, conditions: ["blinded"], effect: { attackDis: 0.5, advAll: 0.5 } }],
        };
        for (const id of (k.sheet.arcaneShots || ["bursting", "banishing", "grasping", "enfeebling", "shadow", "beguiling"]).slice(0, n)) {
          const [name, dmg, type, spec] = SHOTS[id] || [];
          if (!name) continue;
          const comps = [Object.assign({ type: "rider", on: "firstHit", dmg, dmgType: type }, spec ? { onHit: Object.assign({ id, name, dc }, spec) } : {})];
          if (id === "bursting") comps.push({ type: "auto", others: 2, afterHit: true, dmg, dmgType: type });
          s.addons.push({ name, cost: { arcaneShot: 1 }, exclusive: "arcaneShot", components: comps });
        }
      },
      build(k, b, at) {
        // Curving Shot (7): a bonus action after a miss: taken as a reroll of one missed attack a round.
        add(b, "rescues", { id: "curvingShot", name: "Curving Shot", kind: "reroll", on: ["ownAttack"], uses: 999, minLevel: at(7) });
        // Masterful Shots (18): reaction, a ranged attack on a creature that misses it.
        add(b, "reactions", { id: "masterfulShots", name: "Masterful Shots", kind: "attack", trigger: "missed", minLevel: at(18) });
      },
      notes: ["Arcane Shot options from the sheet's arcaneShots (bursting, banishing, grasping, enfeebling, shadow, beguiling by default). Piercing and Seeking Arrow and the Magical Ammunition uses aren't modelled."],
      changes: {
        "Arcane Shot": ["partial", "Banishing, Beguiling, Bursting, Enfeebling, Grasping and Shadow built; Piercing and Seeking aren't."],
        "Ever-Ready Shot": ["built", "AU, from 10: one more use a short rest for each fight between rests on the day (built in the sweep)."],
      },
    },
    "fighter:cavalier": {
      // Unwavering Mark (3): a creature it hits has Disadvantage on attacks against others until its next turn.
      weapon(k, comps) { if (k.n.fighter >= 3) comps.push(zero({ id: "unwaveringMark", name: "Unwavering Mark", turns: 1, effect: { othersDis: true } })); },   // AP3
      build(k, b, at) {
        // Warding Maneuver (7): reaction, +1d8 AC for it or an ally against a hit, CON mod a day.
        add(b, "rescues", { id: "wardingManeuver", name: "Warding Maneuver", kind: "subtract", amount: 8, on: ["attackOnSelf", "attackOnAlly"], reaction: true, uses: "{Math.max(1, con)}", minLevel: at(7) });
        // Vigilant Defender (18): its special reaction is for opportunity attacks. Only Sentinel sets those off in a fight
        // with no movement, so it's a second Sentinel attack a round, on a sheet with Sentinel (Adam, 30 Oct).
        if (k.feats.some(f => f.id === "sentinel")) add(b, "reactions", { id: "vigilantDefender", name: "Vigilant Defender", kind: "attack", trigger: "allyHitNearby", free: true, minLevel: at(18) });
      },
      notes: ["Unwavering Mark's bonus-action attack, the resistance if Warding Maneuver's hit lands anyway, and the mounted features aren't modelled."],
      changes: {
        "Unwavering Mark": ["partial", "The mark's Disadvantage is built (engine piece 3); the bonus-action attack isn't."],
        "Vigilant Defender": ["partial", "A free extra attack a round, only on a sheet with Sentinel: nothing else sets off opportunity attacks in a fight with no movement (Adam, 30 Oct)."],
      },
    },
    "fighter:samurai": {
      state(k) { if (k.n.fighter >= 7) k.extraSaves = (k.extraSaves || []).concat("wis"); },   // Elegant Courtier (7)
      step(k, s) {
        const f = k.n.fighter;
        if (f < 3) return;
        // Fighting Spirit (3): a bonus action, 3 a day: Advantage on its attacks this turn, and 5 temporary HP (10 at 10, 15 at 15).
        // Tireless Spirit (10): one back at Initiative when none are left: one more for each fight past the second
        // (dayFights; three fights gave 4).
        s.resources.fightingSpirit = { name: "Fighting Spirit", max: f >= 10 ? "{3 + Math.max(0, dayFights - 2)}" : 3, refresh: "long" };
        const base = s.options[0], adv = c => (c.type === "attack" && c.tag === "weapon" ? Object.assign({}, c, { roll: "adv" }) : c);
        s.options.push(Object.assign({}, base, { name: `Fighting Spirit + ${base.name}`, bonusAction: true, cost: { fightingSpirit: 1 }, components: base.components.map(adv) }));
        // Rapid Strike (15): gives up Advantage on one attack for one more attack.
        if (f >= 15) s.options.push(Object.assign({}, base, { name: `Fighting Spirit + ${base.name} (Rapid Strike)`, bonusAction: true, cost: { fightingSpirit: 1 },
          components: base.components.map(c => (c === base.components[0] ? Object.assign({}, c, { roll: "adv", count: "{attacks - 1}" }) : c)).concat(Object.assign({}, base.components[0], { count: 2, roll: "normal" })) }));
      },
      build(k, b, at) {
        add(b, "onTurn", { match: "Fighting Spirit", name: "Fighting Spirit", temp: "{fighter >= 15 ? 15 : fighter >= 10 ? 10 : 5}", minLevel: at(3) });
      },
      notes: ["Strength before Death needs death to be modelled."],
      changes: { "Tireless Spirit": ["built", "From 10, one more use a day for each fight past the second: five on the four-fight day (built in the sweep)."] },
    },
    "fighter:echoKnight": {
      step(k, s) {
        // Unleash Incarnation (3): one more attack with the Attack action, CON mod a day.
        if (k.n.fighter >= 3) {
          // Legion of One (18): one back at Initiative when none are left: at least one a fight of the day.
          s.resources.unleash = { name: "Unleash Incarnation", max: k.n.fighter >= 18 ? "{Math.max(dayFights, con)}" : "{Math.max(1, con)}", refresh: "long" };
          s.addons.push({ name: "Unleash Incarnation", cost: { unleash: 1 }, components: [Object.assign({}, s.weaponAttack, { count: 1 })] });
        }
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        // Manifest Echo (3): the echo as a body (AC 14 + PB, 1 HP) enemies can attack.
        b.support.push({ id: "echoOut", name: "Echo manifested at the start of each fight", default: true });
        add(b, "bodies", { id: "echo", name: "Echo", tag: "echo", precast: "echoOut", position: "front", minLevel: at(3), ac: "{14 + pb}", hp: 1,
          saves: { str: "{pb + mod}", dex: 1, con: 2, int: -1, wis: 1, cha: 0 } });
        // Shadow Martyr (10): the echo takes an attack on an ally, once a short rest.
        add(b, "rescues", { id: "shadowMartyr", name: "Shadow Martyr", kind: "subtract", flat: true, amount: 20, on: ["attackOnAlly"], reaction: true, uses: 1, shortRest: 1, minLevel: at(10) });
        // Reclaim Potential (15): 2d6 + CON temporary HP when an echo falls, CON mod a day, over the day's fights.
        b.fightTemp = { amount: "{Math.round((7 + con) * Math.min(1, Math.max(1, con) / dayFights))}", minLevel: at(15) };
      },
      notes: ["Attacking from the echo's space needs positions; a destroyed echo comes back with the next fight. Echo Avatar isn't modelled."],
      changes: {
        "Reclaim Potential": ["built", "Taken as a share of 2d6 + CON temporary HP at each fight's start, not when the echo falls (built in the sweep)."],
        "Legion of One": ["partial", "Unleash Incarnation back at each Initiative; the second echo is positions (Adam, 30 Oct)."],
      },
    },
    "fighter:runeKnight": {
      step(k, s) {
        const f = k.n.fighter;
        if (f < 3) return;
        // Giant's Might (3): a bonus action, a minute, PB a day: +1d6 once a turn (1d8 at 10, 1d10 at 18).
        s.resources.giantsMight = { name: "Giant's Might", max: "{pb}", refresh: "long" };
        s.buffs.push({ id: "giantsMight", name: "Giant's Might", cost: { giantsMight: 1 }, bonusAction: true, riders: [{ on: "firstHit", dmg: f >= 18 ? "1d10" : f >= 10 ? "1d8" : "1d6", tag: "weapon" }] });
        // Rune Carver (3): the sheet's runes, each once a short rest (twice at 15).
        const runes = k.sheet.runes || ["fire", "stone"], uses = f >= 15 ? 2 : 1;
        for (const r of runes) s.resources[`${r}Rune`] = { name: `${r[0].toUpperCase()}${r.slice(1)} Rune`, max: uses, refresh: "short" };
        if (runes.includes("fire")) s.addons.push({ name: "Fire Rune", cost: { fireRune: 1 }, components: [{ type: "rider", on: "firstHit", dmg: "2d6", dmgType: "fire", dot: { gate: { ability: "str", dc: "{8 + pb + con}" } },
          onHit: { id: "fireRune", name: "Fire Rune", save: "str", dc: "{8 + pb + con}", repeatSave: true, effect: { restrained: true } } }] });
        if (runes.includes("hill")) s.buffs.push({ id: "hillRune", name: "Hill Rune", cost: { hillRune: 1 } });
      },
      build(k, b, at) {
        const runes = k.sheet.runes || ["fire", "stone"];
        if (runes.includes("stone")) featureFrom(b, "stoneRune", "stoneRune", at(3));
        if (runes.includes("hill")) b.defence.buffResist = Object.assign({}, b.defence.buffResist, { hillRune: BPS });
        if (runes.includes("cloud")) add(b, "rescues", { id: "cloudRune", name: "Cloud Rune", kind: "subtract", flat: true, amount: 20, on: ["attackOnSelf", "attackOnAlly"], reaction: true, resource: "cloudRune", minLevel: at(3) });
        if (runes.includes("storm")) add(b, "rescues", { id: "stormRune", name: "Storm Rune", kind: "advantage", on: ["ownAttack", "ownSave", "attackOnSelf"], reaction: true, resource: "stormRune", minLevel: at(3) });
        // Runic Shield (7): reaction, an attack on an ally rerolled, PB a day.
        add(b, "rescues", { id: "runicShield", name: "Runic Shield", kind: "forceReroll", on: ["attackOnAlly"], reaction: true, uses: "{pb}", minLevel: at(7) });
      },
      notes: ["Runes from the sheet's runes (fire and stone by default; hill, cloud, storm; Frost isn't modelled). Giant's Might's size isn't modelled."],
      changes: { "Rune Carver": ["partial", "Fire, Stone, Hill, Cloud and Storm by the sheet; Frost and the runes' passive uses aren't built."] },
    },

    // ---------------- Monk (batch 4) ----------------
    "monk:openHand": {
      step(k, s) {
        const m = k.n.monk;
        if (m < 3) return;
        s.vars.maDie = maDie(m);
        // Open Hand Technique (3): a Flurry hit: Topple (DEX save, Prone).
        const fl = s.addons.find(a => a.name === "Flurry of Blows");
        if (fl) s.addons.push(Object.assign({}, fl, { name: "Flurry of Blows (Topple)", components: fl.components.concat(zero({ id: "openHandTopple", name: "Open Hand: Topple", save: "dex", dc: "{8 + pb + wis}", effect: { prone: true } })) }));
        // Quivering Palm (17): 4 Focus on a hit, then an action to end it (taken as its action turn, the hit on an
        // earlier turn): CON save, 10d12 force, half on a success.
        if (m >= 17) s.options.push({ name: "Quivering Palm", cost: { focus: 4 }, addons: false, components: [{ type: "save", ability: "con", onSave: "half", dc: "{8 + pb + wis}", dmg: "10d12", dmgType: "force" }] });
      },
      build(k, b, at) {
        // Wholeness of Body (6): a bonus action, Martial Arts die + WIS back, WIS mod a day.
        add(b, "heals", { id: "wholenessOfBody", name: "Wholeness of Body", uses: "{Math.max(1, wis)}", dice: "1d{maDie}+{wis}", bonusAction: true, targets: "self", minLevel: at(6) });
      },
      notes: ["Addle and Push aren't modelled; Fleet Step is movement."],
    },
    "monk:mercy": {
      step(k, s) {
        const m = k.n.monk;
        if (m < 3) return;
        s.vars.maDie = maDie(m);
        // Hand of Harm (3): once a turn, 1 Focus: Martial Arts die + WIS necrotic. Physician's Touch (6): it also
        // Poisons until the end of its next turn. Flurry of Healing and Harm (11): free uses, WIS mod a day.
        const harm = { type: "rider", on: "firstHit", dmg: "1d{maDie}+{wis}", dmgType: "necrotic" };
        if (m >= 6) harm.onHit = { id: "handOfHarm", name: "Hand of Harm", turns: 1, effect: { poisoned: true } };   // AP3
        s.addons.push({ name: "Hand of Harm", cost: { focus: 1 }, exclusive: "harm", components: [harm] });
        if (m >= 11) {
          s.resources.freeHarm = { name: "Flurry of Healing and Harm", max: "{Math.max(1, wis)}", refresh: "long" };
          s.addons.push({ name: "Hand of Harm (free)", cost: { freeHarm: 1 }, exclusive: "harm", components: [harm] });
        }
      },
      build(k, b, at) { featureFrom(b, "handOfHealing", "focus", at(3)); },
      notes: ["Hand of Healing is taken as a bonus action; Physician's Touch's ending a condition isn't modelled. Hand of Ultimate Mercy is revival."],
    },
    "monk:shadow": {
      step(k, s) {
        const m = k.n.monk;
        if (m < 6) return;
        // Shadow Step (6): a bonus action, Advantage on its next attack this turn.
        const base = s.options[0], a = base.components[0];
        s.options.push(Object.assign({}, base, { name: `Shadow Step + ${base.name}`, bonusAction: true,
          components: [Object.assign({}, a, { count: 1, roll: "adv" }), Object.assign({}, a, { count: "{attacks - 1}" })].concat(base.components.slice(1)) }));
        // Improved Shadow Step (11): 1 Focus for an Unarmed Strike with it.
        if (m >= 11) s.options.push(Object.assign({}, base, { name: `Improved Shadow Step + ${base.name}`, bonusAction: true, cost: { focus: 1 },
          components: [Object.assign({}, a, { count: 2, roll: "adv" }), Object.assign({}, a, { count: "{attacks - 1}" })].concat(base.components.slice(1)) }));
      },
      build(k, b, at) {
        featureFrom(b, "shadowArts", "focus", at(3));
        featureFrom(b, "cloakOfShadows", "focus", at(17), 3);
      },
      notes: ["Shadow Arts counts only itself inside the Darkness."],
    },
    "monk:elements": {
      // Elemental Attunement (3): Unarmed Strikes may deal an element (the better type).
      weapon(k, comps) { const a = weaponAttack(k, comps); if (a && k.n.monk >= 3) a.dmgType = [].concat(a.dmgType, ELEMENTS); },
      step(k, s) {
        const m = k.n.monk;
        if (m < 3) return;
        s.vars.maDie = maDie(m);
        // Elemental Burst (6): 2 Focus, 20 ft sphere, DEX save, 3 Martial Arts dice (taken as the target and two others).
        if (m >= 6) s.options.push({ name: "Elemental Burst", cost: { focus: 2 }, components: [{ type: "save", area: 2, ability: "dex", onSave: "half", dc: "{8 + pb + wis}", dmg: "3d{maDie}", dmgType: ELEMENTS }] });
        if (m >= 17) s.addons.push({ name: "Elemental Epitome", components: [{ type: "rider", on: "firstHit", dmg: "1d{maDie}", dmgType: ELEMENTS }] });
      },
      build(k, b, at) {
        // Elemental Epitome (17): a resistance it picks: the type the creatures deal most of.
        if (at(17) < 99) b.defence.auraResist = { name: "Elemental Epitome", choose: ELEMENTS, self: true, selfOnly: true, minLevel: at(17) };
      },
      notes: ["Elemental Attunement's Focus isn't charged (it's only worth it against a resistance); its reach and push and Stride of the Elements aren't modelled."],
    },
    "monk:ascendantDragon": {
      weapon(k, comps) { const a = weaponAttack(k, comps); if (a && k.n.monk >= 3) a.dmgType = [].concat(a.dmgType, k.sheet.dragonElement || "fire"); },
      step(k, s) {
        const m = k.n.monk;
        if (m < 3) return;
        s.vars.maDie = maDie(m);
        // Breath of the Dragon (3): in place of an attack, a cone, 2 Martial Arts dice (3 at 17), PB a day.
        s.resources.dragonBreath = { name: "Breath of the Dragon", max: "{pb}", refresh: "long" };
        const base = s.options[0], el = k.sheet.dragonElement || "fire";
        s.options.push({ name: `Breath of the Dragon + ${base.name}`, cost: { dragonBreath: 1 },
          components: [Object.assign({}, base.components[0], { count: "{attacks - 1}" }), { type: "save", area: 2, ability: "dex", onSave: "half", dc: "{8 + pb + wis}", dmg: `${m >= 17 ? 3 : 2}d{maDie}`, dmgType: el }]
            .concat(m >= 17 ? [{ type: "auto", others: 2, dmg: "3d10", dmgType: el }] : []) });
      },
      build(k, b, at) {
        // Aspect of the Wyrm (11): allies near it resist its element.
        if (at(11) < 99) b.defence.auraResist = { name: "Aspect of the Wyrm", types: [k.sheet.dragonElement || "fire"], self: true, otherShare: 0, minLevel: at(11) };
      },
      notes: ["Wings Unfurled and Frightful Presence aren't modelled."],
    },
    "monk:astralSelf": {
      // Arms of the Astral Self (3): its strikes may deal force.
      weapon(k, comps) { const a = weaponAttack(k, comps); if (a && k.n.monk >= 3) a.dmgType = [].concat(a.dmgType, "force"); },
      step(k, s) {
        const m = k.n.monk;
        if (m < 3) return;
        s.vars.maDie = maDie(m);
        // Arms (3): 1 Focus, 10 minutes: WIS for its Unarmed Strikes. Body of the Astral Self (11): + a Martial Arts
        // die once a turn. Awakened Astral Self (17): three arm attacks.
        // Only summoned when WIS beats its weapon ability or the later features make it worth a Focus.
        if (k.m.wis > k.mod || m >= 11) s.buffs.push({ id: "astralArms", name: "Arms of the Astral Self", cost: { focus: 1 }, toHit: "{Math.max(0, wis - mod)}", tag: "weapon",
          riders: [{ on: "everyHit", dmg: "{Math.max(0, wis - mod)}", tag: "weapon" }].concat(m >= 11 ? [{ on: "firstHit", dmg: "1d{maDie}", tag: "weapon" }] : []),
          components: m >= 17 ? [Object.assign({}, s.weaponAttack, { count: 1 })] : [] });
      },
      build(k, b, at) {
        add(b, "reactions", { id: "deflectEnergyAstral", name: "Body of the Astral Self", kind: "reduce", dice: "1d10+{wis}", minLevel: at(11) });
        if (at(17) < 99) b.defence.buffAc = Object.assign({}, b.defence.buffAc, { astralArms: "{monk >= 17 ? 2 : 0}" });
      },
      notes: ["The Arms' damage on being summoned, Visage of the Astral Self and the reach aren't modelled."],
      changes: { "Arms of the Astral Self": ["partial", "WIS for its strikes and force damage for one Focus a fight; the DEX save damage on summoning isn't built."] },
    },
    "monk:drunkenMaster": {
      step(k, s) {
        // Intoxicated Frenzy (17): Flurry of Blows up to five strikes, on different creatures.
        const fl = s.addons.find(a => a.name === "Flurry of Blows");
        if (k.n.monk >= 17 && fl) fl.components = fl.components.concat(Object.assign({}, fl.components[0], { count: 2, others: 1, othersOnly: true }));
      },
      build(k, b, at) {
        // Tipsy Sway (6): 1 Focus when a creature misses it: its attack goes to another creature (taken as a reaction attack).
        add(b, "reactions", { id: "tipsySway", name: "Tipsy Sway", kind: "attack", trigger: "missed", resource: "focus", minLevel: at(6) });
        // Drunkard's Luck (11): Focus to cancel Disadvantage: taken as Advantage on a roll at 1 Focus.
        add(b, "rescues", { id: "drunkardsLuck", name: "Drunkard's Luck", kind: "advantage", on: ["ownAttack", "ownSave"], resource: "focus", minLevel: at(11) });
      },
      notes: ["Tipsy Sway's damage is taken as its own attack, not the creature's. Drunkard's Luck is taken as Advantage for 1 Focus (it costs 2 and only cancels Disadvantage): an overstatement."],
    },
    "monk:kensei": {
      state(k) { if (k.n.monk >= 3) k.extraAc = (k.extraAc || 0) + 2; },   // Agile Parry: + 2 AC after an Unarmed Strike (taken as every round)
      step(k, s) {
        const m = k.n.monk;
        if (m < 3) return;
        s.vars.maDie = maDie(m);
        if (m >= 6) s.addons.push({ name: "Deft Strike", cost: { focus: 1 }, components: [{ type: "rider", on: "firstHit", dmg: "1d{maDie}", tag: "weapon" }] });   // One with the Blade (6)
        // Sharpen the Blade (11): 3 Focus: + 3 to hit and damage for a minute.
        if (m >= 11) {
          s.buffs.push({ id: "sharpen", name: "Sharpen the Blade", start: "cast", toHit: 3, tag: "weapon", riders: [{ on: "everyHit", dmg: "3", tag: "weapon" }] });
          s.openers.push({ name: "Sharpen the Blade", buff: "sharpen", cost: { focus: 3 }, turns: "any" });
        }
      },
      build(k, b, at) { add(b, "rescues", { id: "unerringAccuracy", name: "Unerring Accuracy", kind: "reroll", on: ["ownAttack"], uses: 999, minLevel: at(17) }); },
      notes: ["Kensei weapons aren't Monk weapons in the template yet (the example fights unarmed); Kensei's Shot isn't modelled."],
      changes: { "Path of the Kensei": ["partial", "Agile Parry taken as + 2 AC every round; Kensei weapons and Kensei's Shot aren't built."] },
    },
    "monk:longDeath": {
      step(k, s) {
        // Touch of the Long Death (17): up to 10 Focus: CON save, 2d10 necrotic a point, half on a success (taken as 4 points).
        if (k.n.monk >= 17) s.options.push({ name: "Touch of the Long Death", cost: { focus: 4 }, components: [{ type: "save", ability: "con", onSave: "half", dc: "{8 + pb + wis}", dmg: "8d10", dmgType: "necrotic" }] });
      },
      build(k, b, at) {
        b.tempOnKill = { amount: "{Math.max(1, wis + monk)}", minLevel: at(3) };   // Touch of Death (3)
        featureFrom(b, "hourOfReaping", "focus", at(6));                            // Hour of Reaping (6)
        // Mastery of Death (11): 1 Focus to drop to 1 HP instead of 0 (taken as three times a day).
        if (at(11) < 99) b.relentless = { from: at(11), hp: 1, uses: 3, name: "Mastery of Death" };
      },
    },
    "monk:sunSoul": {
      step(k, s) {
        const m = k.n.monk;
        if (m < 3) return;
        s.vars.maDie = maDie(m);
        // Radiant Sun Bolt (3): a ranged spell attack with DEX, Martial Arts die radiant, with the Attack action; two more for 1 Focus.
        const bolt = { type: "attack", count: "{attacks}", toHit: "{pb + dex}", dmg: "1d{maDie}+{dex}", dmgType: "radiant", tag: "weapon" };
        s.options.push({ name: "Radiant Sun Bolt", components: [bolt] });
        s.addons.push({ name: "Sun Bolts (Focus)", bonusAction: true, cost: { focus: 1 }, components: [Object.assign({}, bolt, { count: 2 })] });
        // Searing Arc Strike (6): 2 Focus after the Attack action: Burning Hands (3d6, taken as the target and one other).
        if (m >= 6) s.addons.push({ name: "Searing Arc Strike", bonusAction: true, cost: { focus: 2 }, components: [{ type: "save", area: 1, ability: "dex", onSave: "half", dc: "{8 + pb + wis}", dmg: "3d6", dmgType: "fire" }] });
        // Searing Sunburst (11): an action, 20 ft sphere, CON save, 2d6 radiant, no damage on a success.
        if (m >= 11) s.options.push({ name: "Searing Sunburst", components: [{ type: "save", area: 2, ability: "con", dc: "{8 + pb + wis}", dmg: "2d6", dmgType: "radiant" }] });
      },
      build(k, b, at) {
        // Sun Shield (17): 5 + WIS radiant on a creature that hits it in melee (a reaction).
        add(b, "reactions", { id: "sunShield", name: "Sun Shield", kind: "rebuke", trigger: "hit", melee: true, dmg: "{5 + wis}", dmgType: "radiant", minLevel: at(17) });
      },
      notes: ["Searing Sunburst's extra Focus dice and Sun Shield's light aren't modelled."],
    },

    // ---------------- Druid (batch 4) ----------------
    "druid:moon": {
      step(k, s) {
        const d = k.n.druid;
        if (d < 3) return;
        Object.assign(s.vars, { moonCr: Math.max(1, Math.floor(d / 3)), moonTemp: 3 * d, moonAc: 13 + k.m.wis, moonConWis: d >= 6 ? k.m.wis : 0 });   // moonConWis: Increased Toughness (6), WIS on CON saves in form (package V, D5)
      },
      build(k, b, at) {
        // Circle Forms (3), Improved Circle Forms (6), Lunar Form (14): the Wild Shape turns replaced, same uses.
        const ws = noBeasts(b, at);
        if (ws) {
          add(b, "spells", { id: "moonShape", seat: "{wsDay}", shortRest: 1, minLevel: at(3), maxLevel: at(6) - 1 }, { id: "moonShapeRadiant", seat: "{wsDay}", shortRest: 1, minLevel: at(6), maxLevel: at(14) - 1 },
            { id: "moonShapeLunar", seat: "{wsDay}", shortRest: 1, minLevel: at(14) });
        }
        // Moonlight Step (10): Advantage on one attack, WIS mod a day; the teleport isn't modelled.
        add(b, "rescues", { id: "moonlightStep", name: "Moonlight Step", kind: "advantage", on: ["ownAttack"], uses: "{Math.max(1, wis)}", minLevel: at(10) });
      },
      notes: ["Forms show only in the party simulator: on the DPR page a Moon Druid is a caster (Adam, 30 Oct). Casting its circle spells in form isn't modelled."],
      changes: {
        "Moonlight Step": ["built", "Advantage on one attack, WIS mod a day, without its bonus action; the teleport isn't modelled (built in the sweep)."],
        "Circle Forms": ["built", "In the party simulator: forms up to CR Druid level ÷ 3 (at least 1), AC at least 13 + WIS, 3 × Druid level temporary HP."],
        "Improved Circle Forms": ["partial", "Radiant damage in form; WIS on CON saves isn't built."],
        "Lunar Form": ["built", "+ 2d10 radiant once a turn on a form attack; the teleport with an ally is skipped."],
      },
    },
    "druid:land": {
      step(k, s) {
        const d = k.n.druid;
        if (d < 3) return;
        wildShapePool(k, s);
        // Land's Aid (3): a Wild Shape use, 10 ft sphere, CON save, 2d6 necrotic (3d6 at 10, 4d6 at 14), half on a success;
        // one ally heals the same dice (build.onTurn).
        s.options.push({ name: "Land's Aid", cost: { wsUses: 1 }, components: [{ type: "save", area: 2, ability: "con", onSave: "half", dc: "{8 + pb + wis}", dmg: `${d >= 14 ? 4 : d >= 10 ? 3 : 2}d6`, dmgType: "necrotic" }] });
        if (d >= 6) s.arcaneRecovery = true;   // Natural Recovery (6): slots back on a short rest, like Arcane Recovery
      },
      build(k, b, at) {
        noBeasts(b, at); beastsFromUses(b, at);
        // Circle of the Land's spells by the sheet's landType (temperate by default).
        const land = LANDS[k.sheet.landType || "temperate"];
        b.spells = b.spells.filter(r => !r.subclass || land.spells.includes(r.id));
        add(b, "onTurn", { match: "Land's Aid", name: "Land's Aid", heal: "{druid >= 14 ? 4 : druid >= 10 ? 3 : 2}d6", minLevel: at(3) });
        // Nature's Ward (10): immune to Poisoned; a resistance by land.
        add(b.defence, "resist", { type: land.resist, minLevel: at(10) });
        if (at(10) < 99) b.defence.lateConditions = (b.defence.lateConditions || []).concat({ conditions: ["poisoned"], minLevel: at(10) });
        featureFrom(b, "naturesSanctuary", "wsUses", at(14));
      },
      notes: ["Natural Recovery's free circle spell a day isn't modelled. Land's spells by the sheet's landType (arid, polar, temperate, tropical)."],
      changes: { "Natural Recovery": ["partial", "Slots back on a short rest; the free circle spell isn't built."] },
    },
    "druid:sea": {
      step(k, s) {
        const d = k.n.druid;
        if (d < 3) return;
        wildShapePool(k, s);
        // Wrath of the Sea (3): a Wild Shape use, 10 minutes: as it starts and with the bonus action on later turns,
        // CON save or WIS mod d6 cold on a creature.
        const hit = { type: "save", ability: "con", dc: "{8 + pb + wis}", dmg: "{Math.max(1, wis)}d6", dmgType: "cold" };
        s.buffs.push({ id: "wrathOfTheSea", name: "Wrath of the Sea", start: "cast", components: [Object.assign({}, hit, { bonusAction: true })] });
        s.openers.push({ name: "Wrath of the Sea", buff: "wrathOfTheSea", cost: { wsUses: 1 }, turns: "any", components: [hit] });
      },
      build(k, b, at) {
        noBeasts(b, at); beastsFromUses(b, at);
        // Stormborn (10): cold, lightning and thunder resistance in the emanation.
        if (at(10) < 99) {
          b.defence.buffResist = Object.assign({}, b.defence.buffResist, { wrathOfTheSea: ["cold", "lightning", "thunder"] });
          b.defence.buffResistFrom = Object.assign({}, b.defence.buffResistFrom, { wrathOfTheSea: at(10) });
        }
      },
      notes: ["Wrath of the Sea's push, Aquatic Affinity and Stormborn's flight aren't modelled."],
      changes: {
        "Oceanic Gift": ["skipped", "Moving the emanation onto an ally is positions (Adam, 30 Oct: a limit of the model)."],
      },
    },
    "druid:stars": {
      step(k, s) {
        const d = k.n.druid;
        if (d < 3) return;
        wildShapePool(k, s);
        const form = k.sheet.starryForm || "archer", dice = d >= 10 ? 2 : 1;
        // Starry Form (3): a bonus action, a Wild Shape use, 10 minutes. Archer: a radiant spell attack as it starts and with
        // the bonus action on later turns, 1d8 + WIS (2d8 at 10).
        const arrow = { type: "attack", count: 1, toHit: "{dc - 8}", dmg: `${dice}d8+{wis}`, dmgType: "radiant", tag: "starry" };
        s.buffs.push({ id: "starryForm", name: "Starry Form", start: "cast", components: form === "archer" ? [Object.assign({}, arrow, { bonusAction: true })] : [] });
        s.openers.push({ name: "Starry Form", buff: "starryForm", cost: { wsUses: 1 }, turns: "any", components: form === "archer" ? [arrow] : [] });
      },
      build(k, b, at) {
        noBeasts(b, at); beastsFromUses(b, at);
        // Star Map (3): Guiding Bolt free WIS mod times a day, then with slots.
        const gb = b.spells.find(r => r.id === "guidingBolt");
        if (gb) Object.assign(gb, { arma: true, armaMax: "{Math.max(1, wis)}" });
        const form = k.sheet.starryForm || "archer";
        // Chalice: a slotted heal also heals 1d8 + WIS (2d8 at 10). Dragon: concentration saves of at least 10 (taken as + 3).
        if (form === "chalice") b.healExtra = { dice: "{druid >= 10 ? 2 : 1}d8+{wis}", whileBuff: "starryForm", minLevel: at(3) };
        if (form === "dragon") b.defence.buffConc = Object.assign({}, b.defence.buffConc, { starryForm: 3 });
        // Cosmic Omen (6): WIS mod a day: half Weal, half Woe (rolled each day).
        add(b, "rescues", { id: "cosmicWeal", name: "Cosmic Omen: Weal", kind: "die", amount: 6, on: ["ownAttack", "allyAttack", "ownSave", "allySave"], reaction: true, uses: "{Math.max(1, wis) / 2}", minLevel: at(6) },
          { id: "cosmicWoe", name: "Cosmic Omen: Woe", kind: "subtract", amount: 6, on: ["attackOnSelf", "attackOnAlly"], reaction: true, uses: "{Math.max(1, wis) / 2}", minLevel: at(6) });
        // Full of Stars (14): B/P/S resistance in Starry Form.
        if (at(14) < 99) {
          b.defence.buffResist = Object.assign({}, b.defence.buffResist, { starryForm: BPS });
          b.defence.buffResistFrom = Object.assign({}, b.defence.buffResistFrom, { starryForm: at(14) });
        }
      },
      notes: ["Starry Form's constellation by the sheet's starryForm (archer, chalice, dragon): fixed, not changed each turn at 10. The Archer or Dragon may never be opened by the DPR plan when a turn pays better. Guidance and the Dragon's checks and flight aren't modelled."],
      changes: {
        "Starry Form": ["partial", "One constellation by the sheet; Dragon's minimum 10 taken as + 3 on concentration saves."],
        "Twinkling Constellations": ["partial", "2d8; changing constellation each turn and flight aren't built."],
      },
    },
    "druid:dreams": {
      build(k, b, at) {
        // Balm of the Summer Court (3): a pool of Druid level d6s, bonus-action heals (taken as its average in HP, spent as needed).
        add(b, "heals", { id: "balmOfTheSummerCourt", name: "Balm of the Summer Court", pool: "{Math.floor(3.5 * druid)}", bonusAction: true, targets: "ally", minLevel: at(3) });
      },
      notes: ["The Balm's temporary HP, Hearth of Moonlight and Shadow, Hidden Paths and Walker in Dreams aren't modelled."],
      changes: { "Balm of the Summer Court": ["partial", "The healing pool is built; its temporary HP isn't."] },
    },
    "druid:shepherd": {
      step(k, s) { if (k.n.druid >= 3) s.resources.spiritTotem = { name: "Spirit Totem", max: 1, refresh: "short" }; },
      build(k, b, at) {
        // Spirit Totem (3), the sheet's spiritTotem: bear (default), hawk, unicorn; once a short rest.
        const totem = k.sheet.spiritTotem || "bear";
        if (totem === "bear") featureFrom(b, "bearTotem", "spiritTotem", at(3));
        if (totem === "hawk") add(b, "rescues", { id: "hawkTotem", name: "Spirit Totem: Hawk", kind: "advantage", on: ["ownAttack", "allyAttack"], reaction: true, resource: "spiritTotem", minLevel: at(3) });
        if (totem === "unicorn") b.healExtra = { dice: "{druid}", minLevel: at(3) };
        // Mighty Summoner (6): 2 HP per Hit Die on its Beasts and Fey (a summon's Hit Dice taken as the spell's level).
        // Guardian Spirit (10): half its Druid level back each round on them, the Totem taken as there.
        // spells: the summon spells whose creature is a Beast or a Fey (by spell, not the creature's name:
        // Giant Insect's is a Beast with neither word in it).
        const beastsAndFey = ["summonBeast", "summonFey", "giantInsect"];
        if (at(6) < 99) b.summonHp = { perSlot: 2, spells: beastsAndFey, minLevel: at(6) };
        if (at(10) < 99) b.summonRegen = { amount: "{Math.floor(druid / 2)}", spells: beastsAndFey, minLevel: at(10) };
      },
      notes: ["The Unicorn's healing is taken as always up (Druid level on a slotted heal). Speech of the Woods and Faithful Summons aren't modelled."],
      changes: {
        "Spirit Totem": ["partial", "Bear (temporary HP), Hawk (one Advantage a rest) or Unicorn (Druid level on a slotted heal) by the sheet."],
        "Mighty Summoner": ["built", "2 HP per Hit Die on Summon Beast, Summon Fey and Giant Insect, Hit Dice taken as the spell's level (built in the sweep)."],
        "Guardian Spirit": ["built", "Half its Druid level on them each round, in every fight (built in the sweep)."],
      },
    },
    "druid:spores": {
      step(k, s) {
        const d = k.n.druid;
        if (d < 3) return;
        wildShapePool(k, s);
        // Symbiotic Entity (3): an action, a Wild Shape use: 4 × Druid level temporary HP, + 1d6 necrotic on melee weapon hits.
        s.buffs.push({ id: "symbiotic", name: "Symbiotic Entity", start: "cast", riders: [{ on: "everyHit", dmg: "1d6", dmgType: "necrotic", tag: "weapon" }] });
        s.options.push({ name: "Symbiotic Entity", cost: { wsUses: 1 }, startsBuff: "symbiotic", components: [] });
        // Spreading Spores (10): the halo's damage on a creature each round in the cube, in place of the halo's reaction.
        if (d >= 10) s.buffs[s.buffs.length - 1].components = [{ type: "save", ability: "con", dc: "{8 + pb + wis}", dmg: `1d${d >= 14 ? 10 : 8}`, dmgType: "necrotic" }];
      },
      build(k, b, at) {
        noBeasts(b, at); beastsFromUses(b, at);
        add(b, "onTurn", { match: "Symbiotic Entity", name: "Symbiotic Entity", temp: "{4 * druid}", minLevel: at(3) });
        // Halo of Spores (3): reaction, 1d4 necrotic (1d6 at 6, 1d8 at 10, 1d10 at 14) unless a CON save.
        add(b, "reactions", { id: "haloOfSpores", name: "Halo of Spores", kind: "rebuke", dmg: "1d{druid >= 14 ? 10 : druid >= 10 ? 8 : druid >= 6 ? 6 : 4}", save: "con", noHalf: true, dmgType: "necrotic", minLevel: at(3), maxLevel: at(10) - 1 });
        // Fungal Body (14): can't be blinded, frightened or poisoned; crits on it count as normal hits.
        if (at(14) < 99) {
          b.defence.lateConditions = (b.defence.lateConditions || []).concat({ conditions: ["blinded", "frightened", "poisoned"], minLevel: at(14) });
          b.defence.noCrit = { minLevel: at(14) };
        }
      },
      notes: ["Halo of Spores is taken as a reaction on a creature that damages it. Symbiotic Entity's doubled halo isn't modelled."],
      changes: {
        "Symbiotic Entity": ["partial", "The temporary HP and + 1d6 necrotic are built; the doubled Halo isn't."],
        "Spreading Spores": ["built", "From 10 the halo's damage hits one creature each round while Symbiotic Entity is up, and its reaction stops, on every fight's cube (built in the sweep)."],
      },
    },
    "druid:wildfire": {
      step(k, s) {
        const d = k.n.druid;
        if (d < 3) return;
        wildShapePool(k, s);   // package W, W5: the spirit and the beast forms spend Wild Shape uses
        // Summon Wildfire Spirit (3): its bonus action commands Flame Seed (its spell attack, 1d6 + PB fire); uncommanded, it dodges.
        s.addons.push({ name: "Flame Seed", bonusAction: true, components: [{ type: "attack", count: 1, toHit: "{dc - 8}", dmg: "1d6+{pb}", dmgType: "fire", tag: "wildfireSpirit" }] });
        // Enhanced Bond (6): + 1d8 on one fire damage roll of its spells.
        if (d >= 6) s.spellDamage = [{ types: ["fire"], flat: "1d8" }];
      },
      build(k, b, at) {
        noBeasts(b, at); beastsFromUses(b, at);
        if (at(3) === 99) return;
        b.support.push({ id: "spiritOut", name: "Wildfire Spirit summoned before combat", default: true });
        add(b, "bodies", { id: "wildfireSpirit", name: "Wildfire Spirit", tag: "wildfireSpirit", precast: "spiritOut", precastCost: { wsUses: 1 }, position: "front", minLevel: at(3),
          ac: 13, hp: "{5 + 5 * druid}", saves: { str: -1, dex: 2, con: 2, int: 0, wis: 0, cha: -2 }, immune: ["fire"], dodgeUnless: "Flame Seed" });
        if (at(6) < 99) b.healExtra = { dice: "1d8", minLevel: at(6) };
        add(b, "spells", { id: "cauterizingFlames", seat: "{pb}", minLevel: at(10) });
      },
      notes: ["The spirit is taken as summoned before each fight (it lasts an hour; its Wild Shape use isn't charged), so the 2d6 on its arrival isn't counted. Enhanced Bond applies whether or not the spirit stands."],
      changes: { "Summon Wildfire Spirit": ["partial", "The spirit as a body with Flame Seed, out before each fight; its Wild Shape cost and arrival damage aren't counted."] },
    },
  };
  // Monk: the Martial Arts die's sides by level; the elements of Warrior of the Elements.
  const maDie = m => (m >= 17 ? 12 : m >= 11 ? 10 : m >= 5 ? 8 : 6);
  const ELEMENTS = ["acid", "cold", "fire", "lightning", "thunder"];
  // Battle Master: the sheet's manoeuvres known at this level (3, 5 at 7, 7 at 10, 9 at 15).
  const knownManeuvers = k => (k.sheet.maneuvers || ["tripAttack", "precisionAttack", "riposte", "menacingAttack", "sweepingAttack", "goadingAttack", "parry", "rally", "distractingStrike"])
    .slice(0, k.n.fighter >= 15 ? 9 : k.n.fighter >= 10 ? 7 : k.n.fighter >= 7 ? 5 : 3);
  // Circles that spend Wild Shape on their own feature: its uses as a pool (2, 3 at 6, 4 at 17; one back on a short rest).
  const wildShapePool = (k, s) => { s.resources.wsUses = { name: "Wild Shape uses", max: k.n.druid >= 17 ? 4 : k.n.druid >= 6 ? 3 : 2, refresh: 1 }; };
  // Those circles and Moon take the plain Wild Shape choice away from Druid 3 (Adam, 30 Oct).
  const noBeasts = (b, at) => { const ws = b.spells.find(r => r.id === "wildShape"); if (ws && at(3) < 99) ws.maxLevel = at(3) - 1; return ws; };
  // Package W (9 Dec 2026, W4): beast forms back for the circles that spend Wild Shape uses on a feature, as a choice paid from those uses.
  const beastsFromUses = (b, at) => { if (at(3) < 99) featureFrom(b, "wildShapeShared", "wsUses", at(3)); };
  // Circle of the Land's lands: their always-prepared spells and Nature's Ward resistance.
  const LANDS = {
    arid: { resist: "fire", spells: ["blur", "burningHands", "fireBolt", "fireball", "blight", "wallOfStone"] },
    polar: { resist: "cold", spells: ["fogCloud", "holdPerson", "rayOfFrost", "sleetStorm", "iceStorm", "coneOfCold"] },
    temperate: { resist: "lightning", spells: ["mistyStep", "shockingGrasp", "sleep", "lightningBolt", "freedomOfMovement", "treeStride"] },
    tropical: { resist: "poison", spells: ["acidSplash", "rayOfSickness", "web", "stinkingCloud", "polymorph", "insectPlague"] },
  };
  // A simulator feature paid from a build resource (amount a use).
  function featureFrom(b, id, resource, minLevel, amount) { add(b, "spells", { id, minLevel }); b.featureUses = Object.assign({}, b.featureUses, { [id]: amount ? { resource, amount } : { resource } }); }
  // Genie patrons' damage type (Genie's Wrath, Elemental Gift).
  const GENIE = { dao: "bludgeoning", djinni: "thunder", efreeti: "fire", marid: "cold" };
  // Bardic Inspiration as a pool the college spends (CHA mod, at least 1; back on a short rest from Bard 5).
  function bardicPool(k, s) { s.resources.bardic = { name: "Bardic Inspiration", max: "{Math.max(1, cha)}", refresh: k.n.bard >= 5 ? "short" : "long" }; }
  // A simulator feature paid with a Bardic die.
  function bardicFeature(b, id, minLevel) { add(b, "spells", { id, minLevel }); b.featureUses = Object.assign({}, b.featureUses, { [id]: { resource: "bardic" } }); }

  // ---------------- Import P, step 3a (Adam, 6 Dec 2026; rulings R1-R8 in OPEN_QUESTIONS.md) ----------------
  Object.assign(SUB, {
    "monk:mysticArts": {
      // Spellcasting (3): a third caster from the Sorcerer list, with WIS (R3: the book's suggested spells on the template).
      state(k) {
        if (k.n.monk >= 3) { k.third = Object.assign({}, k.third, { monk: "wis" }); k.thirdList = Object.assign({}, k.thirdList, { monk: "sorcerer" }); }
      },
      step(k, s) {
        const m = k.n.monk;
        // Mystic Fighting Style (6): one Unarmed Strike of the Attack action becomes Thunderclap (each creature within 5 feet: CON save
        // or the cantrip's thunder dice), when the sheet knows it; the planner takes it only when it's worth more than the strike.
        const knows = id => (k.sheet.spells || []).some(r => (typeof r === "string" ? r : r.id) === id);
        if (m >= 6 && knows("thunderclap") && s.weaponAttack) {
          const dice = k.L >= 17 ? 4 : k.L >= 11 ? 3 : k.L >= 5 ? 2 : 1, n = Number(s.weaponAttack.count) || 2;
          s.options.push({ name: "Attack, one strike a Thunderclap (Mystic Fighting Style)", components: [Object.assign({}, s.weaponAttack, { count: Math.max(1, n - 1) }),
            { type: "save", ability: "con", dc: "{8 + pb + wis}", dmg: `${dice}d6`, dmgType: "thunder", area: 1, spell: true }] });
        }
      },
      notes: ["Mystic Focus (turning slots and Focus Points into each other), Focused Strike (11: Disadvantage on saves against its spells after Stunning Strike) and Improved Mystic Fighting Style (17: a spell in place of two Flurry strikes) aren't counted. Thunderclap's area is taken as one more creature."],
    },
    "sorcerer:lunar": {
      // A 2014 subclass on the 2024 Sorcerer: its level 1 features arrive at 3 (R1). Its phase: sheet lunarPhase (R4; Crescent by default).
      step(k, s) {
        const so = k.n.sorcerer, phase = k.sheet.lunarPhase || "crescent";
        if (so < 3) return;
        // Lunar Boons (6): the Metamagic discount, PB times a day: taken as that many more sorcery points a day.
        if (so >= 6 && s.resources.sp) { const m = s.resources.sp.max; s.resources.sp = Object.assign({}, s.resources.sp, { max: typeof m === "number" ? `{${m} + pb}` : `{(${String(m).replace(/^\{|\}$/g, "")}) + pb}` }); }
        // Moon Fire: Sacred Flame on two creatures within 5 feet of each other.
        const dice = k.L >= 17 ? 4 : k.L >= 11 ? 3 : k.L >= 5 ? 2 : 1;
        s.options.push({ name: "Sacred Flame (Moon Fire, two creatures)", components: [{ type: "save", ability: "dex", dc: "{8 + pb + cha}", dmg: `${dice}d8`, dmgType: "radiant", area: 1, spell: true }] });
        // Lunar Phenomenon (18): a bonus action, once a long rest, the phase's power: New Moon 3d10 necrotic on creatures within 30 feet (DEX save).
        if (so >= 18 && phase === "newMoon") {
          s.resources.lunarPhenomenon = { name: "Lunar Phenomenon", max: 1, refresh: "long" };
          s.addons.push({ name: "Lunar Phenomenon (New Moon)", cost: { lunarPhenomenon: 1 }, bonusAction: true,
            components: [{ type: "save", ability: "dex", dc: "{8 + pb + cha}", dmg: "3d10", dmgType: "necrotic", area: "all", noHalf: true }] });
        }
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        const phase = k.sheet.lunarPhase || "crescent";
        // Lunar Embodiment: the phase's level 1 spell once a long rest without a slot (Full Moon Shield, New Moon Ray of Sickness, Crescent Color Spray).
        add(b, "spells", { id: { full: "shield", newMoon: "rayOfSickness", crescent: "colorSpray" }[phase], seat: 1, source: "Lunar Embodiment", minLevel: at(3) });
        // Lunar Empowerment (14): Crescent, resistance to necrotic and radiant.
        if (phase === "crescent") add(b.defence, "resist", { type: "necrotic", minLevel: at(14) }, { type: "radiant", minLevel: at(14) });
      },
      notes: ["A 2014 subclass on the 2024 Sorcerer: its level 1 features arrive at 3. Lunar Boons' discount is taken as PB more sorcery points a day; Waxing and Waning's other free phase spells and phase changes aren't counted. Lunar Empowerment's Full and New Moon benefits (light, Stealth) and Lunar Phenomenon's Full and Crescent powers (blinding light with a heal, a teleport) aren't counted."],
    },
    "warlock:vestige": {
      // Vestige Spells (3): one Cleric domain's list, sheet vestigeSpells (R5; Light by default).
      choiceDefault: "light",
      step(k, s) {
        const w = k.n.warlock, type = { undead: "necrotic", celestial: "radiant", fiend: "fire" }[k.sheet.vestigeType || "undead"];
        if (w < 3) return;
        // Vestige Companion (3): a Bonus Action commands its Vestige's Strike (spell attack, 1d6 + 3 + CHA of its type, reach 5 ft or 60 ft).
        s.addons.push({ name: "Vestige's Strike", bonusAction: true, components: [{ type: "attack", count: 1, toHit: "{atk}", dmg: "1d6+3+{cha}", dmgType: type, tag: "vestige" }] });
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        const kind = k.sheet.vestigeType || "undead", type = { undead: "necrotic", celestial: "radiant", fiend: "fire" }[kind];
        b.support.push({ id: "vestigeOut", name: "Vestige Companion with it", default: true });
        // The vestige as a body (as the drake), from the book's stat block: AC 13 + CHA, HP 4 + 4 × Warlock level, its saves + PB; it Dodges unless commanded.
        add(b, "bodies", { id: "vestige", name: "Vestige Companion", tag: "vestige", precast: "vestigeOut", position: "back", minLevel: at(3),
          ac: "{13 + cha}", hp: "{4 + 4 * warlock}", saves: { str: "{pb - 5}", dex: "{pb + 2}", con: "{pb}", int: "{pb + 2}", wis: "{pb + 2}", cha: "{pb + 3}" },
          resist: [type], dodgeUnless: "Vestige's Strike" });
        // Vestige Power (6): resistance to the vestige's type while within 30 feet of it.
        add(b.defence, "resist", { type, minLevel: at(6) });
      },
      notes: ["The vestige's condition immunities (charmed, frightened, prone) aren't counted. The vestige's Divine Power (Cursed Invocation, Healing Touch, Fiendish Swap), Vestige Recovery (10) and Semblance of Life (14) aren't counted; Vestige Power's resistance is taken as always (it stays within 30 feet)."],
    },
    "ranger:hollowWarden": {
      step(k, s) {
        const r = k.n.ranger;
        if (r < 3) return;
        // Wrath of the Wild (3): a bonus action and a Favored Enemy use (shared with the free Hunter's Mark): for the fight, the form.
        // Started as Rage is, with round 1's bonus action while a use is left: what it gives is defence and fear, which the damage
        // planner can't weigh as an opener (R2's "when worth it" is the simulator's AC, fear and reaction count).
        s.buffs.push({ id: "wrathOfTheWild", name: "Wrath of the Wild", cost: { favoredEnemy: 1 }, bonusAction: true });
      },
      weapon(k, comps) {
        // Rot and Violence (11), Strangling Roots: a weapon hit in the form also applies Sap (Disadvantage on its next attack).
        if (k.n.ranger >= 11) comps.push(zero({ id: "stranglingRoots", name: "Strangling Roots (Sap)", effect: { sap: true } }, { needsBuff: "wrathOfTheWild", tag: "weapon" }));   // AP22: Sap, its next attack only
        // Ancient Might (15), Ominous Strikes: + WIS on a hit against a Frightened creature: taken as the share its Unnerving Aura frightens (about half).
        if (k.n.ranger >= 15) comps.push({ type: "rider", on: "everyHit", dmg: "{Math.max(1, wis) / 2}", needsBuff: "wrathOfTheWild", tag: "weapon" });
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        // Ancient Armor: + 1 AC in the form (+ 2 from Ranger 11).
        b.defence.buffAc = Object.assign({}, b.defence.buffAc, { wrathOfTheWild: "{ranger >= 11 ? 2 : 1}" });
        // Prowling Retribution: a reaction opportunity attack when a creature within 5 feet damages it or an ally, in the form.
        add(b, "reactions", { id: "prowlingRetribution", name: "Prowling Retribution", kind: "attack", trigger: "anyHitNearby", needsBuff: "wrathOfTheWild", minLevel: at(3) });
        // Unnerving Aura: at the start of each of its turns in the form, creatures in 10 feet WIS save or are Frightened until its next turn.
        add(b, "auraTurn", { name: "Unnerving Aura", whileBuff: "wrathOfTheWild", minLevel: at(3),
          onFail: { id: "unnervingAura", conditions: ["frightened"], name: "Unnerving Aura (frightened)", save: "wis", dc: "{8 + pb + wis}", magical: true, turns: 1, effect: { attackDis: true } } });
        // Hungering Might (7): + WIS to CON saves; once a turn on a hit in the form while Bloodied, 1d10 + WIS back (taken at its turn's start).
        if (at(7) < 99) {
          b.defence.saves = Object.assign({}, b.defence.saves, { con: `{sv_con + (level >= ${at(7)} ? Math.max(1, wis) : 0)}` });
          add(b, "regen", { name: "Hungering Might", amount: "1d10+{Math.max(1, wis)}", bloodied: true, whileBuff: "wrathOfTheWild", minLevel: at(7) });
        }
        // Persistent Wrath (15): at 0 HP in the form, HP become twice its Ranger level, once a day.
        if (at(15) < 99) b.relentless = { from: at(15), hp: "{2 * ranger}", uses: 1, name: "Persistent Wrath" };
      },
      notes: ["Wrath of the Wild spends a Favored Enemy use, so the free Hunter's Marks and the form share them. Menacing Aura (11: no healing or reactions for a frightened creature) isn't counted; Ominous Strikes is taken at half its WIS (the share of creatures the aura frightens); Hungering Might's heal at the start of its turn rather than on the hit; Persistent Wrath whether or not the form is up. Timeless (Exhaustion) has no effect here."],
    },
    "warlock:undead": {
      step(k, s) {
        const w = k.n.warlock;
        if (w < 3) return;
        // Form of Dread (3): a bonus action, CHA mod times a day: started as Rage is, with round 1's bonus action while a use is left
        // (its worth is fear and toughness, which the damage planner can't weigh as an opener). Its riders go on any attack roll it
        // hits with (Eldritch Blast too): Frightful Avatar, once a turn, WIS save or Frightened until the end of its next turn;
        // Dreaded Necrosis (6), once a turn, the hit's damage made necrotic (Arcane Necrosis) rolls one more die (a d10).
        s.resources.formOfDread = { name: "Form of Dread", max: "{Math.max(1, cha)}", refresh: "long" };
        s.buffs.push({ id: "formOfDread", name: "Form of Dread", cost: { formOfDread: 1 }, bonusAction: true,
          riders: [{ on: "firstHit", dmg: "0", onHit: { id: "frightfulAvatar", conditions: ["frightened"], name: "Frightful Avatar", save: "wis", dc: "{8 + pb + cha}", magical: true, effect: { attackDis: true }, turns: 1 } }]   // AP3
            .concat(w >= 6 ? [{ on: "firstHit", dmg: "1d10", dmgType: "necrotic", ignoreResist: ["necrotic"] }] : []) });
        // Grave Touched (6): Arcane Necrosis, its necrotic ignores Resistance, and once a turn a damage spell becomes necrotic.
        if (w >= 6) s.spellDamage = (s.spellDamage || []).concat({ types: ["necrotic"], ignoreResist: true });
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        // Facsimile of Life: 1d10 + Warlock level temporary HP when it transforms (taken in each fight).
        b.fightTemp = { amount: "{5.5 + warlock}", perDay: "{Math.max(1, cha)}", minLevel: at(3) };
        // Fearless Form: immune to Frightened in the form.
        b.defence.immuneConditions = Object.assign({}, b.defence.immuneConditions, { formOfDread: ((b.defence.immuneConditions || {}).formOfDread || []).concat("frightened") });
        // Necrotic Husk (10): Resistance to necrotic; Unholy Resuscitation: at 0 HP, HP become twice its Warlock level, once a short rest.
        add(b.defence, "resist", { type: "necrotic", minLevel: at(10) });
        if (at(10) < 99) b.relentless = { from: at(10), hp: "{2 * warlock}", uses: 1, name: "Unholy Resuscitation" };
        // Superior Dread (14): Resistance to bludgeoning, piercing and slashing in the form.
        if (at(14) < 99) b.defence.buffResist = Object.assign({}, b.defence.buffResist, { formOfDread: BPS.slice() });
      },
      notes: ["Facsimile of Life's temporary HP are spread over the day's fights by its CHA-modifier uses. Arcane Necrosis's damage-type change and Dreaded Necrosis count on one hit a turn; Unholy Resuscitation's 30-foot burst and its Exhaustion level aren't counted, and it's taken once a day. Necrotic immunity in the form (10), Ghostly Flight and Profane Casting (14) have no effect here."],
    },
    "wizard:conjurer": {
      build(k, b, at) {
        const lib = window.DPR_SPELLS || {}, summons = Object.keys(lib).filter(id => lib[id].school === "C" && lib[id].dpr && lib[id].dpr.kind === "summon");
        // Durable Summons (6): a Conjuration summon gets twice its Wizard level in temporary HP, with Resistance to most damage while they
        // last: taken as four times its Wizard level in HP (the temporary HP, doubled by the resistance).
        if (at(6) < 99) b.summonHp = { flat: "{4 * wizard}", spells: summons, minLevel: at(6) };
        // Focused Conjuration (10): taking damage can't break its concentration on Conjuration spells.
        if (at(10) < 99) b.defence.buffConc = Object.assign({}, b.defence.buffConc, Object.fromEntries(summons.map(id => [`gen:${id}`, "{level >= " + at(10) + " ? 99 : 0}"])));
      },
      notes: ["Benign Transposition and Distant Transposition (teleports) have no effect here (R8). Durable Summons' resistance is taken as doubling its temporary HP. Splintered Summons (14: two summons at half HP) isn't counted."],
    },
    "wizard:enchanter": {
      step(k, s) {
        // Hypnotic Presence (3): INT-modifier uses a day, a feature choice (sim/spells.js hypnoticPresence).
        if (k.n.wizard >= 3) s.resources.hypnoticPresence = { name: "Hypnotic Presence", max: "{Math.max(1, int)}", refresh: "long" };
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        featureFrom(b, "hypnoticPresence", "hypnoticPresence", at(3));
        // Instinctive Charm (10): once a long rest, a reaction when a creature hits it: WIS save or the attack misses. Taken as Disadvantage on that attack.
        add(b, "rescues", { id: "instinctiveCharm", name: "Instinctive Charm", kind: "advantage", on: ["attackOnSelf"], reaction: true, uses: 1, minLevel: at(10) });
      },
      notes: ["Split Enchantment (6: one more target on an Enchantment spell) isn't counted yet. Instinctive Charm is taken as Disadvantage on one attack a day (its save and the redirected attack aren't). Enchanting Conversationalist counts in the skills; Alter Memories has no combat effect (R8)."],
    },
    "wizard:necromancer": {
      step(k, s) {
        // Grave Power (6): Overwhelming Necrosis, its Wizard spells' damage ignores Resistance to necrotic.
        if (k.n.wizard >= 6) s.spellDamage = (s.spellDamage || []).concat({ types: ["necrotic"], ignoreResist: true });
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        // Necromancy Spellbook (3): Resistance to necrotic.
        add(b.defence, "resist", { type: "necrotic", minLevel: at(3) });
        // Undead Thralls (6): Animate Dead free once a day, each cast one level higher; its undead + INT mod + half its Wizard level HP and
        // + INT mod necrotic on each hit.
        if (at(6) < 99) b.undeadBoost = { hp: "{Math.max(0, int) + Math.floor(wizard / 2)}", dmg: "{Math.max(1, int)}", free: true, up: 1, minLevel: at(6) };
      },
      notes: ["The undead familiar's attack and Undead Vitality's healing aren't counted. Harvest Undead (10) and Death's Master (14) aren't counted. Withering Strike's necrotic is counted with the undead's own damage type."],
    },
    "wizard:transmuter": {
      build(k, b, at) {
        if (at(3) === 99) return;
        // Transmuter's Stone (3): proficiency in CON saves, and Resistance to the type the creatures deal most of among acid, cold,
        // fire, lightning, poison and thunder (R7); Potent Stone (10): Mighty Build too, Advantage on STR saves.
        b.defence.saves = Object.assign({}, b.defence.saves, { con: `{sv_con + (level >= ${at(3)} ? pb : 0)}` });
        b.defence.auraResist = { name: "Transmuter's Stone", choose: ["acid", "cold", "fire", "lightning", "poison", "thunder"], self: true, otherShare: 0, minLevel: at(3) };
        if (at(10) < 99) b.defence.advSaves = (b.defence.advSaves || []).concat({ ability: "str", minLevel: at(10) });
        // Shape-Shifter (10): Polymorph once a day without a slot.
        add(b, "spells", { id: "polymorph", seat: 1, source: "Shape-Shifter", minLevel: at(10) });
      },
      notes: ["Wondrous Alteration's free Alter Self, Empowered Transmutation and Master Transmuter have no combat effect here (R7), apart from Panacea's heal, which isn't counted. The Stone's Darkvision and Speed options aren't counted."],
    },
    // Import P 3e (Adam, 6 Dec 2026, rulings F1-F3): 2014 subclasses on the 2024 classes; level 1-2 features arrive at 3 (R1).
    "cleric:nature": {
      state(k) { if (k.n.cleric >= 3) { const x = k.extraTraining || {}; k.extraTraining = Object.assign({}, x, { armor: (x.armor || []).concat("heavy") }); } },
      weapon(k, comps) {
        // Divine Strike (8): once a turn, a weapon hit + 1d8 cold, fire or lightning (2d8 at 14), beside Blessed Strikes (R1).
        if (k.n.cleric >= 8) comps.push({ type: "rider", on: "firstHit", dmg: k.n.cleric >= 14 ? "2d8" : "1d8", dmgType: ["cold", "fire", "lightning"], tag: "weapon" });
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        // Charm Animals and Plants (2), and with Master of Nature (17) the charmed fight for the party.
        cdFeature(b, "charmAnimalsAndPlants", at(3));
        const ch = b.spells.find(r => r.id === "charmAnimalsAndPlants"); if (ch && at(17) < 99) ch.maxLevel = at(17) - 1;
        if (at(17) < 99) cdFeature(b, "charmAnimalsAndPlantsMaster", at(17));
        // Dampen Elements (6): a reaction, resistance to one hit of acid, cold, fire, lightning or thunder for itself or a creature within 30 feet.
        add(b, "reactions", { id: "dampenElements", name: "Dampen Elements", kind: "interception", transfer: false, self: true, range: "party", halve: true, types: ["acid", "cold", "fire", "lightning", "thunder"], minLevel: at(6) });
      },
      notes: ["A 2014 domain on the 2024 Cleric: level 1-2 features at 3. Acolyte of Nature's Druid cantrip is the sheet's, its skill counts in the skills. Charm Animals and Plants only on beasts and plants; with Master of Nature they fight for the party. Divine Strike beside Blessed Strikes (R1)."],
    },
    "cleric:death": {
      state(k) { if (k.n.cleric >= 3) { const x = k.extraTraining || {}; k.extraTraining = Object.assign({}, x, { weapons: "martial" }); } },
      step(k, s) {
        const c = k.n.cleric;
        if (c < 3) return;
        // Reaper (1): a single-target Necromancy cantrip on two creatures within 5 feet: Toll the Dead and Chill Touch, a second creature.
        const dice = k.L >= 17 ? 4 : k.L >= 11 ? 3 : k.L >= 5 ? 2 : 1, knows = id => (k.sheet.spells || []).some(r => (typeof r === "string" ? r : r.id) === id);
        if (knows("tollTheDead")) s.options.push({ name: "Toll the Dead (Reaper, two creatures)", components: [{ type: "save", ability: "wis", dc: "{8 + pb + wis}", dmg: `${dice}d12`, dmgType: "necrotic", area: 1, spell: true, ignoreResist: c >= 6 ? ["necrotic"] : undefined }] });
        // Touch of Death (2): Channel Divinity, a melee hit + 5 + twice its Cleric level necrotic.
        s.addons.push({ name: "Touch of Death", cost: { cd: 1 }, components: [{ type: "rider", on: "firstHit", dmg: `${5 + 2 * c}`, dmgType: "necrotic", tag: "weapon", ignoreResist: c >= 6 ? ["necrotic"] : undefined }] });
        // Inescapable Destruction (6): its cleric spells' necrotic ignores resistance.
        if (c >= 6) s.spellDamage = (s.spellDamage || []).concat({ types: ["necrotic"], ignoreResist: true });
      },
      weapon(k, comps) {
        if (k.n.cleric >= 8) comps.push({ type: "rider", on: "firstHit", dmg: k.n.cleric >= 14 ? "2d8" : "1d8", dmgType: "necrotic", tag: "weapon" });
      },
      notes: ["A 2014 domain on the 2024 Cleric: level 1-2 features at 3. Reaper: Toll the Dead on two creatures (the sheet's Necromancy cantrip). Improved Reaper (17: a single-target Necromancy spell of levels 1-5 on two) isn't counted yet. Divine Strike beside Blessed Strikes (R1)."],
    },
    "paladin:oathbreaker": {
      step(k, s) {
        const p = k.n.paladin;
        // Dread Lord (20): an action, once a long rest, a minute: its gloom; a bonus action each later turn, a 3d10 + CHA necrotic spell attack.
        if (p >= 20) {
          s.resources.dreadLord = { name: "Dread Lord", max: 1, refresh: "long" };
          s.buffs.push({ id: "dreadLord", name: "Dread Lord", start: "cast", components: [{ type: "attack", count: 1, toHit: "{pb + cha}", dmg: "3d10+{cha}", dmgType: "necrotic", bonusAction: true, laterTurns: true }] });
          s.options.push({ name: "Dread Lord", cost: { dreadLord: 1 }, startsBuff: "dreadLord", components: [] });
        }
      },
      weapon(k, comps, o) {
        // Aura of Hate (7): + CHA (at least 1) to its melee weapon damage (its fiends' and undead's too: build.auraOfHate).
        if (k.n.paladin >= 7 && !k.ranged) comps.push({ type: "rider", on: "everyHit", dmg: "{Math.max(1, cha)}", tag: "weapon" });
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        cdFeature(b, "dreadfulAspect", at(3));
        if (at(7) < 99) b.auraOfHate = { amount: "{Math.max(1, cha)}", minLevel: at(7) };
        // Supernatural Resistance (15): resistance to bludgeoning, piercing and slashing from nonmagical weapons: taken as creatures' weapon attacks (all B/P/S here).
        for (const t of BPS) add(b.defence, "resist", { type: t, minLevel: at(15) });
        if (at(20) < 99) {
          b.dreadLordShadow = { buff: "dreadLord", minLevel: at(20) };
          // The gloom: a creature frightened of it (Dreadful Aspect) takes 4d10 psychic at the start of its turn in the aura.
          add(b, "auraTurn", { name: "Dread Lord", dmg: "4d10", dmgType: "psychic", effects: ["dreadfulAspect"], whileBuff: "dreadLord", minLevel: at(20) });
        }
      },
      notes: ["Control Undead has no effect here (no enemy undead to take). Supernatural Resistance taken as resistance to all B/P/S (creatures' weapons). Aura of Hate: its CHA on the party's fiend and undead pets and summons' melee attacks too, the strongest Oathbreaker's only."],
    },
    // ---------------- Import P 3f-2 (Adam, 6 Dec 2026, rulings C1-C9): World of Warcraft's subclasses ----------------
    "barbarian:elements": {
      step(k, s) {
        const b = k.n.barbarian;
        if (b < 3) return;
        const rd = b >= 16 ? 4 : b >= 9 ? 3 : 2, dc = "{8 + pb + con}", ov = b >= 14;
        // Raging Elements (3): with Rage's bonus action and later bonus actions while raging (needsBuff). The primed follow-up (the next
        // damage of another type) isn't counted: the same turn seldom deals that type. Elemental Overload (14): Lightning Bolt leaps to a
        // second creature; Lava Burst sets it and another burning (two of their turns of 1d4).
        const el = (name, comps) => s.addons.push({ name, bonusAction: true, needsBuff: "rage", exclusive: "ragingElements", components: comps });
        // The primed follow-up (Import P 3f-2 fixes): each option is primed by another (Icefury primes fire for Lava Burst, Lava Burst lightning
        // for Lightning Bolt, Lightning Bolt cold for Icefury), so a rotation gets its die each turn after the first: half the time (the last
        // turn's option landing and being the right one).
        const prime = (dmg, t) => ({ type: "auto", dmg: `{${dmg} / 2}`, dmgType: t });
        el("Icefury", [{ type: "attack", count: 1, toHit: "{pb + con}", dmg: `${rd}d8`, dmgType: "cold", spell: true,
          onHit: ov ? { id: "icefuryOverload", name: "Icefury (Overload)", turns: 1, effect: { dmgMinus: rd * 4.5 / 2 / 2 } } : undefined }, prime(3.5, "cold")]);
        el("Lava Burst", [{ type: "save", ability: "dex", dc, dmg: `${rd}d4`, dmgType: "fire", onSave: "half", spell: true }, prime(5.5, "fire")].concat(ov ? [{ type: "auto", dmg: "2d4", dmgType: "fire" }, { type: "auto", others: 1, dmg: "2d4", dmgType: "fire" }] : []));
        el("Lightning Bolt", [{ type: "save", ability: "dex", dc, dmg: `${rd}d6`, dmgType: "lightning", onSave: "half", spell: true }, prime(4.5, "lightning")].concat(ov ? [{ type: "save", ability: "dex", dc, others: 1, dmg: `${rd}d6`, dmgType: "lightning", onSave: "half", spell: true }] : []));
      },
      build(k, b, at) {
        // Primordial Bond (10): resistance to cold, fire and lightning while raging.
        if (at(10) < 99) b.defence.buffResist = Object.assign({}, b.defence.buffResist, { rage: [].concat((b.defence.buffResist || {}).rage || [], "cold", "fire", "lightning") });
      },
      notes: ["Raging Elements' follow-up as half its die on each option (a rotation); Icefury's Overload as its target's damage rolls lower until the Barbarian's next turn (half the roll, over its two attacks). Echo of the Elements' spells have no effect here."],
    },
    "barbarian:spiritualGuardian": {
      step(k, s) {
        const rage = rageBuff(s), b = k.n.barbarian;
        // Spiritual Protectors (3), each hit while raging: Strike (+ 1d4 cold, fire or lightning) or Distract (Disadvantage on its attacks against
        // others until its next turn): alternatives (the plan takes Strike; the simulator weighs Distract's turns). Hinder isn't counted.
        if (rage && b >= 3) {
          s.addons.push({ name: "Spiritual Protectors: Strike", needsBuff: "rage", exclusive: "spiritualProtectors", components: [{ type: "rider", on: "everyHit", dmg: "1d4", dmgType: ["cold", "fire", "lightning"], tag: "weapon" }] });
          s.addons.push({ name: "Spiritual Protectors: Distract", needsBuff: "rage", exclusive: "spiritualProtectors",
            components: [{ type: "rider", on: "everyHit", dmg: "0", tag: "weapon", onHit: { id: "spiritDistract", name: "Spiritual Protectors: Distract", turns: 1, effect: { othersDis: true } } }] });
        }
      },
      weapon(k, comps) {
        // Spirits' Fury (14): an 18-20 on a melee attack: one more attack, once a turn (15% an attack).
        if (k.n.barbarian >= 14 && !k.ranged && comps[0]) comps.push(Object.assign({}, comps[0], { count: "{Math.min(1, 0.15 * attacks)}", needsBuff: "rage" }));
      },
      build(k, b, at) {
        // Spirit Shield (6): a reaction while raging, an ally within 30 feet takes Rage-damage d6 less.
        add(b, "reactions", { id: "spiritShield", name: "Spirit Shield", kind: "interception", range: "party", dice: "{rageDmg}d6", needsBuff: "rage", minLevel: at(6) });
      },
      notes: ["Spiritual Protectors: Strike or Distract on its hits (the simulator weighs Distract by the value slider); Hinder isn't counted. Consult the Spirits has no effect here."],
    },
    "cleric:discipline": {
      step(k, s) {
        const c = k.n.cleric;
        if (c < 3) return;
        // Holy Bolt (3): Channel Divinity, a bonus action, 2d10 + WIS radiant spell attack (its heal: build.onTurn).
        const bolt = n => ({ type: "attack", count: n, toHit: "{dc - 8}", dmg: "2d10+{wis}", dmgType: "radiant", spell: true });
        s.addons.push({ name: "Holy Bolt", bonusAction: true, cost: { cd: 1 }, exclusive: "holyBolt", components: [bolt(1)] });
        // Ultimate Penitence (17), Ascending Volley: a slot as part of it, one more bolt a slot level.
        if (c >= 17) for (const L of [3, 5]) s.addons.push({ name: `Holy Bolt (Ascending Volley, L${L} slot)`, bonusAction: true, cost: { cd: 1, [`slot${L}`]: 1 }, exclusive: "holyBolt", components: [bolt(1 + L)] });
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        add(b, "onTurn", { match: "Holy Bolt", hit: true, name: "Holy Bolt (healing)", heal: "1d10+{wis}", minLevel: at(3) });
        // Atonement (3): its level 1+ spell heals bless their targets until the end of its next turn; its slot spells then heal each the slot level.
        b.atonement = { minLevel: at(3) };
        cdFeature(b, "luminousBarrier", at(6));
      },
      notes: ["Atonement on the creatures its spells healed since its last turn, on its slot turns (taken as damaging). Luminous Barrier on two allies; its resistance taken as twice the temporary HP. Ascending Step has no effect here."],
    },
    "cleric:shadow": {
      step(k, s) {
        const c = k.n.cleric;
        if (c < 3) return;
        // Shadowform (3): Channel Divinity, a bonus action, a minute: + 1d6 to one damage roll of its psychic or necrotic slot spells.
        s.buffs.push({ id: "shadowform", name: "Shadowform", cost: { cd: 1 }, bonusAction: true });
        s.addons.push({ name: "Void Empowerment", needsBuff: "shadowform", spellMod: { flat: "1d6", types: ["psychic", "necrotic"], slotOnly: true } });
        // Devouring Plague (3): a creature failing its save takes 1d10 necrotic (taken against the spell's WIS save), it heals that; WIS a day.
        s.resources.devouringPlague = { name: "Devouring Plague", max: Math.max(1, k.m.wis), refresh: "long" };
        s.addons.push({ name: "Devouring Plague", cost: { devouringPlague: 1 }, needsSave: true, copySave: true, components: [{ type: "save", ability: "wis", dc: "{dc}", dmg: "1d10", dmgType: "necrotic" }] });
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        add(b, "selfHeals", { name: "Devouring Plague", match: "Devouring Plague", amount: "1d10", share: 0.5, minLevel: at(3) });
        // Dispersion (6): a reaction on being hit, resistance (taken as that hit halved), once a short rest.
        add(b, "reactions", { id: "dispersion", name: "Dispersion", kind: "halveHit", disperse: true, uses: 1, shortRest: 1, minLevel: at(6) });
        // Vampiric Embrace (17): Shadowform's d6 heals an ally too.
        add(b, "onTurn", { match: "Void Empowerment", name: "Vampiric Embrace", heal: "1d6", minLevel: at(17) });
      },
      notes: ["Devouring Plague against the spell's own save. Dispersion halves the hit, then its next turn is lost and half its Hit Dice heal it (its resistance to later hits that round isn't counted). Shadow Stealth has no effect here."],
    },
    "monk:mysticBrews": {
      step(k, s) {
        const m = k.n.monk;
        if (m < 3) return;
        const ua = DPR_CLASSES.levelState(Object.assign({}, k.sheet, { weapon: "unarmed", offhand: null }), k.L);
        const strike = c => Object.assign(DPR_CLASSES.weaponParts(ua, { count: c })[0], { tag: "weapon" });
        // Drunken Technique (3): Patient Defense (1 Focus: Disengage and Dodge) + an Unarmed Strike; Intoxicated Frenzy (17): + a strike on two
        // creatures it passes, DEX save or Prone. The Dodge: build.onTurn on itself.
        const frenzy = m >= 17 ? [Object.assign(strike(2), { onHit: { id: "intoxicatedFrenzy", name: "Intoxicated Frenzy", save: "dex", dc: "{8 + pb + wis}", effect: { prone: true } } })] : [];
        s.addons.push({ name: "Patient Defense (Drunken Technique)", cost: { focus: 1 }, bonusAction: true, components: [strike(1)].concat(frenzy) });
        // Mystic Brew (6): one drink each rest (sheet mysticBrew; two at 17): Cinnamon Dragon a Magic action cone, 4 Martial Arts dice fire + Poisoned.
        const brews = [].concat(k.sheet.mysticBrew || "cinnamonDragon").slice(0, m >= 17 ? 2 : 1);
        if (m >= 6 && brews.includes("cinnamonDragon")) {
          const md = m >= 17 ? 12 : m >= 11 ? 10 : m >= 5 ? 8 : 6;
          s.resources.cinnamonDragon = { name: "Cinnamon Dragon", max: 1, refresh: "short" };
          s.options.push({ name: "Cinnamon Dragon", cost: { cinnamonDragon: 1 }, components: [{ type: "save", ability: "dex", dc: "{8 + pb + wis}", dmg: `4d${md}`, dmgType: "fire", onSave: "half", area: 2,
            onFail: { id: "cinnamonDragon", name: "Cinnamon Dragon (Poisoned)", turns: 1, effect: { poisoned: true } } }] });
        }
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        add(b, "onTurn", { match: "Patient Defense", spell: "cunningDiversion", self: true, name: "Patient Defense (Dodge)", minLevel: at(3) });
        // Redirect Attack (6): an enemy's melee miss turned on another creature next to it, a reaction and 1 Focus (taken as its strike).
        add(b, "reactions", { id: "redirectAttack", name: "Redirect Attack", kind: "attack", trigger: "missed", resource: "focus", minLevel: at(6) });
        const brews = [].concat(k.sheet.mysticBrew || "cinnamonDragon").slice(0, k.n.monk >= 17 ? 2 : 1);
        // Heavenly Spirit: two resistances (necrotic and psychic: the commonest of its four here).
        if (brews.includes("heavenlySpirit")) for (const t of ["necrotic", "psychic"]) add(b.defence, "resist", { type: t, minLevel: at(6) });
        // Refreshing Dip (6): a Martial Arts die more on each heal it receives (a pool of WIS + half its Monk level dice: enough for a day's heals).
        if (brews.includes("refreshingDip")) b.healedBonus = b.healedBonus || { amount: `{(${k.n.monk >= 17 ? 12 : k.n.monk >= 11 ? 10 : 8} + 1) / 2}`, minLevel: at(6) };
        // Drunkard's Luck (11): Heroic Inspiration whenever it lacks it on a save: a reroll on each failed save.
        if (brews.includes("drunkardsLuck")) add(b, "rescues", { id: "drunkardsLuck", name: "Drunkard's Luck", kind: "reroll", on: ["ownSave"], uses: 999, minLevel: at(11) });
        // Stumbling Monk (11): Patient Defense's Dodge free after another bonus action (Flurry of Blows).
        if (brews.includes("stumblingMonk")) add(b, "onTurn", { match: "Flurry of Blows", spell: "cunningDiversion", self: true, name: "Stumbling Monk (Dodge)", minLevel: at(11) });
      },
      notes: ["Patient Defense with Drunken Technique as a bonus-action choice (its Dodge on the Monk until its next turn). Mystic Brew a sheet option (mysticBrew: cinnamonDragon, heavenlySpirit, refreshingDip, drunkardsLuck, stumblingMonk; two at 17): Blue Lightning isn't counted; Refreshing Dip a die on each heal it receives; Drunkard's Luck a reroll on each failed save; Heavenly Spirit's two resistances taken as necrotic and psychic. Redirect Attack's hit taken as the Monk's own strike."],
    },
    "paladin:holy": {
      build(k, b, at) {
        if (at(3) === 99) return;
        cdFeature(b, "beaconOfLight", at(3));
        // Lightbringer's Aura (7): + 1d6 on its heals (most of them go to a Bloodied ally in its aura).
        if (at(7) < 99) b.healExtra = { dice: "1d6", bloodied: true, layOnHands: true, minLevel: at(7) };
        // Infusion of Light (15): its radiant spell damage refills Lay on Hands: taken as the pool doubled.
        for (const h of b.heals || []) if (h.id === "layOnHands" && at(15) < 99) h.pool = "{5 * paladin * (paladin >= 15 ? 2 : 1)}";
        // Holy Deliverance (20): a bonus action, 10 minutes, once a long rest and again on a 5th-level slot: allies starting Bloodied in the aura
        // heal CHA + PB; taken as three of the day's fights.
        if (at(20) < 99) b.auraRegen = { name: "Holy Deliverance", amount: "{cha + pb}", share: "{Math.min(1, 3 / Math.max(1, dayFights || 4))}", otherShare: 1, minLevel: at(20) };
      },
      notes: ["Lightbringer's Aura's die on its spell heals and Lay on Hands on a Bloodied target; Infusion of Light as Lay on Hands doubled; Holy Deliverance in three of the day's fights."],
    },
    "rogue:swashbucklerWoW": {
      build(k, b, at) {
        // Rakish Audacity (3): Sneak Attack alone next to it; + CHA to initiative.
        if (at(3) < 99) { b.sneakAlone = true; b.defence.init = typeof b.defence.init === "string" ? `{(${b.defence.init.replace(/^\{|\}$/g, "")}) + (level >= ${at(3)} ? Math.max(0, cha) : 0)}` : b.defence.init; }
      },
      weapon(k, comps) {
        // Master Duelist (17): another attack after its Sneak Attack, when alone next to the target.
        if (k.n.rogue >= 17 && comps[0] && (k.w.props.includes("finesse") || k.ranged)) comps.push(Object.assign({}, comps[0], { count: 1 }));
      },
      notes: ["Rakish Audacity as the XGE Swashbuckler's (no one else on the front line); Goad and Parrying Stance as Cunning Strikes; Awe (Charmed only against the Rogue) and Invigorate aren't counted. Master Duelist's extra attack taken on every Sneak Attack turn."],
    },
    "paladin:ebonBlade": {
      step(k, s) {
        const p = k.n.paladin;
        if (p < 3) return;
        const rune = k.sheet.ebonBladeSpells || "blood";
        // Runic Power (3): right after Rune Strike, a Channel Divinity: Blood heals the necrotic dealt (selfHeals), Frost 2d6 cold on it and an enemy near it.
        s.afterSpell = (s.afterSpell || []).concat(
          rune === "frost" || p >= 20 ? [{ spell: "runeStrike", name: "Runic Power: Frost", cost: { cd: 1 }, components: [{ type: "auto", dmg: "2d6", dmgType: "cold" }, { type: "auto", others: 1, dmg: "2d6", dmgType: "cold" }] }] : [],
          // Unholy: the target − 1d6 on its next save until the end of its next turn (an effect turn the simulator weighs).
          rune === "unholy" || p >= 20 ? [{ spell: "runeStrike", name: "Runic Power: Unholy", cost: { cd: 1 }, components: [{ type: "rider", on: "firstHit", dmg: "0", onHit: { id: "runicUnholy", name: "Runic Power: Unholy", turns: 1, effect: { saveMod: 3.5 } } }] }] : []);
        // Runic Mastery (15), Frost: in place of an attack, an 8d6 cold cone, DEX save, half on a success; once a day (two from 20: Aspect of the Horsemen).
        if (p >= 15 && (rune === "frost" || p >= 20)) {
          s.resources.runicMastery = { name: "Runic Mastery", max: p >= 20 ? 2 : 1, refresh: "long" };
          const w = s.weaponAttack;
          s.options.push({ name: "Runic Mastery: Frost", cost: { runicMastery: 1 }, components: [Object.assign({}, w, { count: "{attacks - 1}" }), { type: "save", ability: "dex", dc: "{dc}", dmg: "8d6", dmgType: "cold", onSave: "half", area: 2 }] });
        }
        // Runeforging, Unholy: its necrotic ignores resistance (weapon, Paladin spells and features).
        if (rune === "unholy") s.spellDamage = (s.spellDamage || []).concat({ types: ["necrotic"], ignoreResist: true });
      },
      weapon(k, comps) {
        const rune = k.sheet.ebonBladeSpells || "blood";
        if (k.n.paladin < 3) return;
        if (rune === "unholy") {
          for (const c of comps) if (c.dmgType === "necrotic") c.ignoreResist = ["necrotic"];
          // Unholy: a Heavy weapon's first hit each turn + CHA necrotic.
          if (k.w.props.includes("heavy")) comps.push({ type: "rider", on: "firstHit", dmg: "{Math.max(1, cha)}", dmgType: "necrotic", tag: "weapon", ignoreResist: ["necrotic"] });
        }
        // Frost: the Light property's extra attack + 1d4 cold on a hit.
        if (rune === "frost" && k.off) comps.push({ type: "rider", on: "firstHit", dmg: "1d4", dmgType: "cold", tag: "weapon" });
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        const rune = k.sheet.ebonBladeSpells || "blood";
        // Blood: temporary HP of CHA + Paladin level after a long rest and on each kill: taken as each fight.
        if (rune === "blood") { b.fightTemp = b.fightTemp || { amount: "{Math.max(0, cha) + paladin}", minLevel: at(3) }; add(b, "selfHeals", { name: "Runic Power: Blood", match: "Rune Strike", hit: true, amount: "2d8", resource: "cd", minLevel: at(3) }); }
        // Aura of Deathly Endurance (7): it and allies in its aura resist cold, necrotic and psychic.
        if (at(7) < 99 && !b.defence.auraResist) b.defence.auraResist = { name: "Aura of Deathly Endurance", types: ["cold", "necrotic", "psychic"], self: true, otherShare: "{paladin >= 18 ? 1 : 0.5}", minLevel: at(7) };
        // Runic Mastery (15), Blood: a reaction, an ally's hit lowered by its Paladin level (it loses as much: not counted).
        if (at(15) < 99 && (rune === "blood" || at(20) < 99)) add(b, "reactions", { id: "runicMasteryBlood", name: "Runic Mastery: Blood", kind: "interception", range: "party", dice: "{paladin}", uses: 1, selfCost: true, minLevel: at(15) });
        // Runic Mastery (15), Unholy: one Summon Undead a day without concentration.
        if (at(15) < 99 && (rune === "unholy" || at(20) < 99)) add(b, "spells", { id: "summonUndead", noConc: true, via: "Runic Mastery", seat: 1, minLevel: at(15) });
      },
      notes: ["The rune a sheet option (ebonBladeSpells: blood, frost, unholy; its spells too). Blood's temporary HP each fight (the kills); Blood's Runic Power heal on Rune Strike turns, paid from Channel Divinity; Runic Mastery Blood costs it the HP it saves; Unholy's Summon Undead without concentration once a day (taken without its slot; its temporary HP and extra damage not counted); Unholy Runic Power's − 1d6 on a save isn't counted (it adds no damage: the plan never takes it)."],
    },
    "ranger:demonHunter": {
      step(k, s) {
        const r = k.n.ranger;
        if (r < 3) return;
        // Soul Fragments (3): WIS (+ 1 at 13, + 2 at 17) a day; one back on a kill (a reaction): taken as one each short rest.
        // Soul Shatter (15): a fragment at initiative when it has none: taken as two more a day (the fights it runs dry in).
        s.resources.soulFragment = { name: "Soul Fragments", max: Math.max(1, k.m.wis) + (r >= 17 ? 2 : r >= 13 ? 1 : 0) + (r >= 15 ? 2 : 0), refresh: 1 };
        // Soul Cleave: once a turn, an attack swapped for a 10-foot emanation, DEX save, 1d12 + WIS psychic (2d12 at 15); it heals WIS.
        const w = s.weaponAttack;
        if (w && !k.ranged) s.options.push({ name: "Soul Cleave", cost: { soulFragment: 1 }, components: [Object.assign({}, w, { count: "{attacks - 1}" }),
          { type: "save", ability: "dex", dc: "{dc}", dmg: `${r >= 15 ? 2 : 1}d12+{wis}`, dmgType: "psychic", area: 2 }] });
        // Warglaive Mastery (11): 1 fragment, a bonus action: Throw Glaive with no slot (1d8 slashing + 1d8 fire, a ricochet to a second creature).
        if (r >= 11) s.addons.push({ name: "Warglaive Mastery (Throw Glaive)", bonusAction: true, cost: { soulFragment: 1 },
          components: [{ type: "attack", count: 1, toHit: "{dc - 8}", dmg: "1d8", dmgType: "slashing", spell: true }, { type: "rider", on: "everyHit", dmg: "1d8", dmgType: "fire", spell: true },
            { type: "attack", count: 1, others: 1, toHit: "{dc - 8}", dmg: "1d8", dmgType: "slashing", spell: true }] });
        // Torment (7): once a turn on a hit against its Hunter's Mark target, + 1d8 fire (Chaos Strike); the mark's taunt below.
        const hm = s.buffs.find(b => b.id === "huntersMark");
        if (hm && r >= 7) hm.riders = (hm.riders || []).concat({ on: "firstHit", dmg: "1d8", dmgType: "fire", onHit: { id: "torment", name: "Torment", turns: 1, effect: { othersDis: true } } });
      },
      build(k, b, at) {
        if (at(3) === 99) return;
        add(b, "selfHeals", { name: "Soul Cleave", match: "Soul Cleave", amount: "{Math.max(1, wis)}", minLevel: at(3) });
        // Disrupt (11): Counterspell from 2 soul fragments (taken as one use of the pool).
        if (at(11) < 99) b.counterFeature = b.counterFeature || { name: "Disrupt", resource: "soulFragment", cost: 2, save: "con", minLevel: at(11) };
      },
      notes: ["Soul fragments regained on kills taken as one each short rest; Disrupt two fragments; Soul Shatter's initiative fragment as two more a day. The spell column a sheet option (demonHunterSpells). Double Jump and Spectral Sight have no effect here; Soul Shatter's fragment at initiative isn't counted."],
    },
    "barbarian:giant": {
      // Elemental Cleaver (6): while raging, the infused weapon's hits + 1d6 (2d6 at 14) of the chosen type (acid, cold, fire,
      // lightning or thunder): the best against each target, as it can change the type with a bonus action.
      step(k, s) {
        const rage = rageBuff(s), b = k.n.barbarian;
        if (rage && b >= 6) rage.riders = rage.riders.concat({ on: "everyHit", dmg: b >= 14 ? "2d6" : "1d6", dmgType: ["acid", "cold", "fire", "lightning", "thunder"], tag: "weapon" });
      },
      notes: ["Giant's Havoc: Crushing Throw adds nothing in 2024 (Rage Damage already counts on any Strength attack, thrown ones too); Giant Stature's and Demiurgic Colossus's reach and size don't change the expected damage here. Elemental Cleaver's weapon type change isn't counted, only its extra die. Mighty Impel moves a creature: no combat effect here (R8). Giant Power's cantrip has no combat effect."],
    },
    "cleric:tempest": {
      // A 2014 domain on the 2024 Cleric (R1): its level 1 and 2 features arrive at Cleric 3.
      // Bonus Proficiencies (1): martial weapons and heavy armour.
      state(k) {
        if (k.n.cleric >= 3) { const x = k.extraTraining || {}; k.extraTraining = Object.assign({}, x, { weapons: "martial", armor: (x.armor || []).concat("heavy") }); }
      },
      step(k, s) {
        // Destructive Wrath (2): Channel Divinity to deal maximum lightning or thunder damage: one such spell damage roll at its maximum.
        if (k.n.cleric >= 3) s.addons.push({ name: "Destructive Wrath", cost: { cd: 1 }, spellMod: { max: true, maxTypes: ["lightning", "thunder"] } });
      },
      weapon(k, comps) {
        // Divine Strike (8): once on each of its turns, a weapon hit + 1d8 thunder (2d8 at 14); beside the 2024 class's Blessed Strikes (R1: both, as written).
        if (k.n.cleric >= 8) comps.push({ type: "rider", on: "firstHit", dmg: k.n.cleric >= 14 ? "2d8" : "1d8", dmgType: "thunder", tag: "weapon" });
      },
      build(k, b, at) {
        // Wrath of the Storm (1): reaction when a creature within 5 feet hits it: DEX save, 2d8 lightning or thunder, half on a success; WIS mod a day.
        add(b, "reactions", { id: "wrathOfTheStorm", name: "Wrath of the Storm", kind: "rebuke", dmg: "2d8", save: "dex", dc: "{8 + pb + wis}", dmgType: ["lightning", "thunder"], uses: "{Math.max(1, wis)}", minLevel: at(3) });
      },
      notes: ["A 2014 domain on the 2024 Cleric: its level 1 and 2 features arrive at 3. Divine Strike is kept beside Blessed Strikes (both, as written; Adam, 6 Dec 2026). Thunderbolt Strike's push and Stormborn's flight have no combat effect here (R8)."],
    },
  });

  // Sim feature entries the subclasses use live in sim/spells.js (feature: true).
  window.DPR_SUBCLASS_FEATURES = SUB;
})();
