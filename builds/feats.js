// Feat templates, Phase C (class templates). Batch C1 (30 Oct 2026): XPHB General, Origin and Fighting
// Style feats. Batch C2: Epic Boons (XPHB, Heroes of Faerûn). Batch C3: species. Batch C4: Heroes of Faerûn and
// legacy feats, so every one of the 134 feats has an entry. The plan, feat by feat, is dpr/dist/phase-c-plan.html; every rule is in sim/assumptions.js.
//
// A sheet with useFeats: true names feats in originFeat and in its asi entries (ids from data/feats.js).
// Each entry here hooks into builds/classes.js as a subclass does (builds/subclasses.js):
//   state(k), weapon(k, comps, o), step(k, s)   from the level it's taken (k.feats holds it)
//   build(k, b, at)      once; at() = the level it's taken, for minLevel
//   notes                what's left out, shown with the build
//   skip: true           nothing in the model changes (its +1 still counts)
// Sheet choices with defaults: adeptElements (["fire"]), resilientSave ("con").
// Fighting Style feats are the sheet's fightingStyle field (builds/classes.js), not entries here.
(function () {
  "use strict";
  const BPS = ["bludgeoning", "piercing", "slashing"];
  const ENERGY = ["acid", "cold", "fire", "lightning", "necrotic", "poison", "psychic", "radiant", "thunder"];
  const ALL_TYPES = BPS.concat(ENERGY, "force");
  const add =(b, key, ...items) => { b[key] = (b[key] || []).concat(items); };
  // Two after-rest temporary HP sources (Inspiring Leader, Celestial Resilience): temporary HP doesn't stack, so the larger at each level.
  const inner = x => String(x).replace(/^\{([\s\S]*)\}$/, "$1");
  const mergeTempHpRest = (a, b) => (!a ? b : { name: `${a.name} or ${b.name}`, amount: `{Math.max(${inner(a.amount)}, ${inner(b.amount)})}`, targets: Math.max(a.targets || 6, b.targets || 6) });
  window.DPR_MERGE_TEMP_HP_REST = mergeTempHpRest;
  const zero = spec => ({ type: "rider", on: "firstHit", dmg: "0", onHit: spec });
  const train = (k, t) => {
    const x = k.extraTraining || {};
    k.extraTraining = { weapons: t.weapons || x.weapons, armor: (x.armor || []).concat(t.armor || []), shield: t.shield || x.shield };
  };
  const dieMean = d => { const m = /(\d+)d(\d+)/.exec(d); return m ? m[1] * (Number(m[2]) + 1) / 2 : 0; };
  const melee = k => !k.ranged;
  // A spell free once a day, then with slots, unless the list already has it.
  // Its free cast even when the class already lists the spell (Import P 3f-4 check, 7 Dec 2026: before, skipped).
  const spellOnce = (b, id, minLevel) => { if (!b.spells.some(r => r.id === id && (r.arma || r.seat))) b.spells.push({ id, arma: true, minLevel }); };

  const FEATS = {
    // ---------------- Origin ----------------
    alert: {
      // Initiative Swap (b.initSwap): each fight, the swap that plays out best (sim fight()).
      build(k, b, at) { b.defence.init = `{level >= ${at()} ? dex + pb : dex}`; b.initSwap = { minLevel: at() }; },
      notes: ["Initiative Swap: each fight, it tries swapping its initiative with each ally where that changes a place against an enemy group, plays each out, and keeps the best (or none). Within the fixed turn order."],
    },
    crafter: { skip: true, notes: ["Crafting isn't modelled."] },
    healer: {
      // Healing Rerolls, and Battle Medic: counted on the Hit Dice the party spends at short rests, and (package AG, AG15) between any
      // two fights, Hit Dice spent with a Healer's Kit (battleMedic: the PB each adds).
      build(k, b, at) {
        b.healBonus = Object.assign({}, b.healBonus, { rerollOnes: at() });
        add(b, "hitDieBonus", { amount: "{pb}", minLevel: at() });
        add(b, "battleMedic", { amount: "{pb}", minLevel: at() });
      },
      notes: ["Battle Medic is counted between fights only: + PB on Hit Dice spent at a short rest."],
    },
    lucky: { build(k, b) { b.defence.lucky = "{pb}"; } },
    magicInitiate: { notes: ["The sheet lists its spells, { id, arma: true, source: \"feat\" } for the free one; they use the build's casting ability."] },
    musician: {
      build(k, b, at) { b.inspireAllies = { name: "Heroic Inspiration (Musician)", count: "{pb}", minLevel: at() }; },
      notes: ["Goes to the party's best damage dealers, each holding one reroll from rest to rest."],
    },
    savageAttacker: {
      weapon(k, comps) {
        if (k.w.cat !== "unarmed") comps.push({ type: "rider", on: "firstHit", dmg: k.dice, dice: { best2: true, gainOnly: true } });
      },
    },
    skilled: { skip: true, notes: ["Skills aren't modelled."] },
    tavernBrawler: {
      state(k) { if (k.w.cat === "unarmed" && !k.monkWeapon && !k.unarmedDice) { k.unarmedDice = true; k.dice = "1d4"; } },
      // Damage Rerolls: a 1 on an Unarmed Strike's damage die is rerolled, its own 1d4 or a Monk's Martial Arts die (2024 text; 29 Nov 2026,
      // was the below-average reroll on the 1d4 only, so nothing for a Monk).
      weapon(k, comps) { if (k.w.cat === "unarmed") for (const c of comps) if (c.type === "attack") c.dice = Object.assign({}, c.dice, { ones: true }); },
      notes: ["Push and improvised weapons aren't modelled."],
    },
    tough: { state(k) { k.extraHp = (k.extraHp || 0) + 2 * k.L; } },

    // ---------------- General ----------------
    actor: { skip: true, notes: ["Social."] },
    athlete: { skip: true, notes: ["Movement."] },
    charger: {
      // Adam, 30 Oct 2026: no positions, so the 1d8 counts in round 1 only, when the sides close.
      step(k, s) {
        if (!melee(k)) return;
        const r1 = s.round1 || {};
        s.round1 = Object.assign({}, r1, { buffs: (r1.buffs || []).concat({ buff: { id: "charger", name: "Charger", riders: [{ on: "firstHit", dmg: "1d8", tag: "weapon" }] }, share: 1 }) });
      },
      notes: ["1d8 in round 1 only. Dash and the push aren't modelled."],
    },
    chef: {
      build(k, b, at) { add(b, "hitDieBonus", { amount: "1d8", minLevel: at() }); },
      notes: ["Replenishing Meal is counted for the whole party. Bolstering Treats aren't modelled."],
    },
    crossbowExpert: {
      state(k) { if (k.off && /Crossbow/.test(k.off.name)) k.offMod = true; },
      step(k, s) { s.vars.crossbowExpert = 1; },
      notes: ["Crossbow attacks with an enemy within 5 feet without Disadvantage, in the party simulator (package AD). Loading isn't modelled (one attack per action never applies)."],
    },
    crusher: {
      weapon(k, comps) {
        if (k.w.type === "bludgeoning") comps.push(zero({ id: "crusher", name: "Crusher", onCrit: true, turns: 1, effect: { advAll: true } }));
      },
      notes: ["The push isn't modelled."],
    },
    defensiveDuelist: {
      build(k, b, at) {
        if (k.w.props.includes("finesse")) add(b, "rescues", { id: "parry", name: "Defensive Duelist", kind: "subtract", flat: true, amount: "{pb}", on: ["attackOnSelf"], reaction: true, uses: 999, minLevel: at() });
      },
      notes: ["Counted on one hit a round, melee or not (creatures' attacks aren't told apart)."],
    },
    dualWielder: {
      // With Nick the off-hand attack is in the Attack action, so this bonus-action attack is extra. Without
      // it, the off-hand add-on already is this attack, and the sheet's second weapon needn't be Light.
      step(k, s) {
        if (!k.w.props.includes("light") || !window.DPR_CLASSES.nickOn(k)) return;
        s.addons.push({ name: "Dual Wielder attack", bonusAction: true, needsAttackAction: true, components: [{ type: "attack", count: 1, toHit: "{pb + mod}", dmg: `${k.off.dice}${k.mod < 0 ? "+{mod}" : ""}`, tag: "weapon", dmgType: k.off.type }] });
      },
      notes: ["The extra attack uses the off-hand weapon. Quick Draw isn't modelled."],
    },
    durable: {
      build(k, b, at) {
        add(b, "heals", { id: "speedyRecovery", name: "Speedy Recovery", uses: "{Math.floor(level / 2)}", shortRest: 0, dice: `1d${window.DPR_CLASSES.CLASSES[k.first].hd}`, bonusAction: true, targets: "self", minLevel: at() });
      },
      notes: ["Speedy Recovery is capped at half the Hit Dice, the ones short rests leave. Death saves aren't modelled."],
    },
    elementalAdept: {
      step(k, s) {
        for (const t of k.sheet.adeptElements || ["fire"]) s.spellDamage = (s.spellDamage || []).concat({ types: [t], ignoreResist: true, minDie: 2 });
      },
    },
    feyTouched: { notes: ["The sheet lists the level 1 spell, { id, arma: true, source: \"feat\" }. Misty Step has no fight effect."] },
    grappler: {
      weapon(k, comps) {
        if (k.w.cat !== "unarmed") return;
        // A Monk may use DEX for the save DC (Dexterous Attacks).
        // Street Justice: allies have Advantage on it too.
        const allies = k.feats.some(f => f.id === "streetJustice");
        comps.push(zero({ id: "grappler", conditions: ["grappled"], name: "Grappled", save: "str", saveBest: ["str", "dex"], dc: k.n.monk >= 1 ? "{8 + pb + Math.max(str, dex)}" : "{8 + pb + str}", maxSize: 3, escape: { rate: 0.25 }, effect: { loseTurn: 0.25, notIncap: true, othersDis: true, advOwner: true, advAll: allies } }));
        // Unarmed Fighting's 1d4 a turn on a creature it grapples.
        if ([].concat(k.sheet.fightingStyle || []).includes("unarmedFighting")) comps.push({ type: "rider", on: "firstHit", dmg: "1d4", dmgType: "bludgeoning" });
      },
      notes: ["Needs an Unarmed Strike as the sheet's weapon. A grapple lasts to its next turn and is renewed by the next hit. Fast Wrestler isn't modelled."],
    },
    greatWeaponMaster: {
      weapon(k, comps) {
        const heavy = k.w.props.includes("heavy"), a = comps[0];
        // Hew's attack is a bonus action, not the Attack action, so it has no + PB; needsBonus: not on a
        // turn whose bonus action is already used.
        if (melee(k)) comps.push(Object.assign({}, a, { count: 1, condition: "anyCrit", topple: undefined, needsBonus: true }));
        if (heavy) a.dmg += "+{pb}";
      },
      build(k, b, at) {
        if (melee(k)) b.dropAttack = { name: "Hew", minLevel: at() };
        // 2024: the + PB is "as part of the Attack action on your turn": a reaction attack (Retaliation, Sentinel, an
        // opportunity attack) is priced without it (30 Nov 2026, gap A7).
        if (k.w.props.includes("heavy")) b.ownTurnFlat = `{level >= ${at()} ? pb : 0}`;
      },
      notes: ["Hew (after a crit, or on the next creature when it drops one) only on a turn whose bonus action is free."],
    },
    heavilyArmored: { state(k) { train(k, { armor: ["heavy"] }); } },
    heavyArmorMaster: {
      build(k, b, at) { if (k.armorType === "heavy") b.defence.reduce = { amount: `{level >= ${at()} ? pb : 0}`, types: BPS.slice() }; },
    },
    inspiringLeader: {
      build(k, b, at) { b.tempHpRest = mergeTempHpRest(b.tempHpRest, { name: "Inspiring Leader", amount: `{level >= ${at()} ? level + Math.max(wis, cha) : 0}`, targets: 6 }); },
    },
    keenMind: { skip: true, notes: ["Skills and the Study action."] },
    lightlyArmored: { state(k) { train(k, { armor: ["light"], shield: true }); } },
    mageSlayer: {
      build(k, b, at) {
        add(b, "rescues", { id: "guardedMind", name: "Guarded Mind", kind: "autoHit", on: ["ownSave"], saveAbilities: ["int", "wis", "cha"], uses: 1, shortRest: 1, minLevel: at() });
        // Concentration Breaker (Adam, 30 Nov 2026): a creature it damages saves at Disadvantage to keep its concentration (the conditions
        // its spells put on the party: sim/fight/creature_spells.js enemyConcHit).
        b.concBreaker = { minLevel: at() };
      },
      notes: ["Concentration Breaker: a creature it damages keeps its concentration (its spells' conditions on the party) only with Disadvantage on the save."],
    },
    martialWeaponTraining: { state(k) { train(k, { weapons: "martial" }); } },
    mediumArmorMaster: { state(k) { if (k.armorType === "medium" && k.sc.dex >= 16) k.extraAc = (k.extraAc || 0) + 1; } },
    moderatelyArmored: { state(k) { train(k, { armor: ["medium"] }); } },
    mountedCombatant: { skip: true, notes: ["Mounts aren't modelled on templates."] },
    observant: { skip: true, notes: ["Skills and the Search action."] },
    piercer: {
      weapon(k, comps) {
        if (k.w.type !== "piercing") return;
        comps.push({ type: "rider", on: "firstHit", dmg: k.dice, dice: { reroll: 1, gainOnly: true } });
        comps[0].critExtra = dieMean(k.dice) / Number(k.dice.split("d")[0]);
      },
    },
    poisoner: {
      step(k, s) {
        s.resources.poisonDose = { name: "Poison doses", max: k.pb, refresh: "long" };
        s.spellDamage = (s.spellDamage || []).concat({ types: ["poison"], ignoreResist: true });
        const dc = "{8 + pb + Math.max(dex, int)}";
        const dose = [{ type: "rider", on: "firstHit", dmg: "2d8", dmgType: "poison", ignoreResist: true, save: { ability: "con", dc, magical: false },
          onHit: { id: "poisonerDose", name: "Poisoned", save: "con", dc, turns: 1, effect: { poisoned: true } } }];
        // A dose lasts a minute: the first of a fight is put on before it (round 1, no bonus action, as a precast
        // Shillelagh is: Adam, 5 Nov 2026); a later one takes the bonus action of the turn it's used.
        s.addons.push({ name: "Poisoned weapon (put on before the fight)", round1Only: true, exclusive: "poison", cost: { poisonDose: 1 }, components: dose });
        s.addons.push({ name: "Poisoned weapon", bonusAction: true, exclusive: "poison", cost: { poisonDose: 1 }, components: dose });
      },
      notes: ["PB doses a day, brewed for free. The first dose of a fight is put on before it (no bonus action); a later one takes the bonus action of the turn it's used."],
    },
    polearmMaster: {
      step(k, s) {
        if (!(["Quarterstaff", "Spear"].includes(k.w.name) || (k.w.props.includes("heavy") && k.w.props.includes("reach")))) return;
        const magic = k.sheet.weaponBonus || 0;
        s.addons.push({ name: "Pole Strike", bonusAction: true, components: [Object.assign({}, s.weaponAttack, { count: 1, dmg: `1d4+{mod}${magic ? `+${magic}` : ""}`, dmgType: "bludgeoning", topple: undefined })] });
      },
      build(k, b, at) {
        if (["Quarterstaff", "Spear"].includes(k.w.name) || (k.w.props.includes("heavy") && k.w.props.includes("reach")))
          add(b, "reactions", { id: "reactiveStrike", name: "Reactive Strike", kind: "attack", trigger: "closing", minLevel: at() });
      },
      notes: ["Reactive Strike counts once a fight, in round 1, when the sides close."],
    },
    resilient: { state(k) { k.extraSaves = (k.extraSaves || []).concat(k.sheet.resilientSave || "con"); } },
    ritualCaster: { skip: true, notes: ["Out of combat."] },
    sentinel: {
      build(k, b, at) { if (melee(k)) add(b, "reactions", { id: "sentinel", name: "Sentinel", kind: "attack", trigger: "allyHitNearby", minLevel: at() }); },
      notes: ["Halt isn't modelled."],
    },
    shadowTouched: { notes: ["The sheet lists the level 1 spell, { id, arma: true, source: \"feat\" }. Invisibility has no fight effect."] },
    sharpshooter: {
      step(k, s) { s.vars.sharpshooter = 1; },
      notes: ["Ranged weapon attacks ignore half and three-quarters cover, long range and an enemy within 5 feet, in the party simulator (package AD: assumptions cover and longRange; the DPR page plays an open field). The 2024 feat has no −5/+10."],
    },
    shieldMaster: {
      weapon(k, comps) {
        if (melee(k) && k.shield) comps.push(zero({ id: "shieldBash", name: "Shield Bash", save: "str", dc: "{8 + pb + str}", effect: { prone: true } }));
      },
      build(k, b, at) { if (k.shield) b.defence.interpose = { minLevel: at() }; },
      notes: ["Interpose Shield takes the reaction when a DEX save for half comes and the reaction is still free that round. The push isn't modelled."],
    },
    skillExpert: { skip: true, notes: ["Skills."] },
    skulker: { skip: true, notes: ["Hiding and Blindsight."] },
    slasher: {
      weapon(k, comps) {
        if (k.w.type === "slashing") comps.push(zero({ id: "slasher", name: "Slasher", onCrit: true, turns: 1, effect: { attackDis: true } }));
      },
      notes: ["Hamstring isn't modelled."],
    },
    speedy: { skip: true, notes: ["Movement."] },
    spellSniper: {
      step(k, s) { s.vars.spellSniper = 1; },
      notes: ["Ranged spell attacks ignore half and three-quarters cover and an enemy within 5 feet, in the party simulator (package AD). The +60 feet of range isn't counted: no maps."],
    },
    telekinetic: { skip: true, notes: ["The shove only moves a creature: no positions."] },
    telepathic: { skip: true, notes: ["Out of combat."] },
    warCaster: {
      build(k, b, at) { b.defence.advConcentration = true; b.defence.advConcentrationFrom = at(); },
      notes: ["Reactive Spell needs movement."],
    },
    weaponMaster: {
      state(k) { if (!k.mastery && k.w.mastery && (k.mastered || []).includes(k.sheet.weapon || "unarmed")) { k.mastery = k.w.mastery; k.masteryFeat = true; } },
      notes: ["The sheet's main weapon, all day."],
    },

    // ---------------- Epic Boons, XPHB (batch C2) ----------------
    boonOfCombatProwess: {
      build(k, b, at) { add(b, "rescues", { id: "peerlessAim", name: "Peerless Aim", kind: "autoHit", on: ["ownAttack"], uses: 999, minLevel: at() }); },
    },
    boonOfDimensionalTravel: { skip: true, notes: ["Teleporting: no positions."] },
    boonOfEnergyResistance: {
      build(k, b, at) {
        if (!b.defence.auraResist) b.defence.auraResist = { name: "Energy Resistances", choose: ENERGY.slice(), count: 2, self: true, selfOnly: true, minLevel: at() };
        add(b, "reactions", { id: "energyRedirection", name: "Energy Redirection", kind: "rebuke", dmg: "2d12+{con}", save: "dex", dc: "{8 + pb + con}", noHalf: true, minLevel: at() });
      },
      notes: ["Resists the two listed types the creatures deal most. Energy Redirection counts on any hit, not only of those types."],
    },
    boonOfFate: {
      build(k, b, at) {
        add(b, "rescues",
          { id: "improveFate", name: "Improve Fate", kind: "bonus", amount: 5, on: ["ownAttack", "allyAttack", "ownSave", "allySave"], uses: 1, oncePerFight: true, minLevel: at() },
          { id: "improveFate", name: "Improve Fate (penalty)", kind: "subtract", flat: true, amount: 5, on: ["attackOnSelf", "attackOnAlly"], uses: 1, oncePerFight: true, minLevel: at() });
      },
      notes: ["2d4 taken as 5, once a fight. Making a creature fail its own save isn't counted."],
    },
    boonOfFortitude: {
      state(k) { k.extraHp = (k.extraHp || 0) + 40; },
      build(k, b, at) { b.healedBonus = { amount: "{con}", minLevel: at() }; },
      notes: ["CON more on every heal it receives; the once-a-turn limit isn't tracked."],
    },
    boonOfIrresistibleOffense: {
      weapon(k, comps) {
        for (const c of comps) if (c.tag === "weapon" || !c.dmgType || BPS.includes(c.dmgType)) c.ignoreResist = BPS.slice();
        // The ability this boon raised, on a natural 20.
        const ab = Object.keys((k.sheet.asi[Object.keys(k.sheet.asi).find(l => (k.sheet.asi[l] || {}).feat === "boonOfIrresistibleOffense")] || {})).find(x => x === "str" || x === "dex") || k.ability;
        comps[0].onNat20 = k.sc[ab];
      },
    },
    boonOfRecovery: {
      build(k, b, at) {
        if (!b.relentless) b.relentless = { from: at(), hp: "{Math.floor(hp / 2)}", uses: 1, name: "Last Stand" };
        add(b, "heals", { id: "recoverVitality", name: "Recover Vitality", pool: "55", bonusAction: true, targets: "self", minLevel: at() });
      },
      notes: ["Ten d10s taken as 55 HP a day, spent as needed. Last Stand leaves it at half HP, not 1 + half."],
    },
    boonOfSkill: { skip: true, notes: ["Skills."] },
    boonOfSpeed: { skip: true, notes: ["Movement."] },
    boonOfSpellRecall: {
      // A quarter of level 1–4 casts keep their slot: + 1 slot per 3 at each level, on the rest-of-day pools only.
      step(k, s) {
        if (!window.DPR_CLASSES.casterOf(k).some(c => c.type !== "pact")) return;
        const third = Object.keys(k.third || {}).length > 0;
        for (const level of [1, 2, 3, 4]) if (!(third && level === 4)) s.extraSlots.push({ level, count: 1 });
      },
      notes: ["Counted as one extra slot of each level 1–4. No effect on Warlock pact slots, or on any slot above level 4."],
    },
    boonOfTheNightSpirit: { skip: true, notes: ["Needs Dim Light or Darkness: light isn't modelled."] },
    boonOfTruesight: { skip: true, notes: ["Senses."] },

    // ---------------- Epic Boons, Heroes of Faerûn (batch C2) ----------------
    boonOfBloodshed: {
      build(k, b, at) {
        b.bloodiedDamage = { amount: "{pb}", minLevel: at() };
        b.dropAdvantage = { name: "Killer's Fortune", minLevel: at() };
      },
      notes: ["Power from Pain is simulator-only: the DPR page has no HP. Killer's Fortune counts when this character drops the creature, not when anyone does."],
    },
    boonOfBountifulHealth: {
      build(k, b, at) { b.maxHitDice = at(); },
      notes: ["The + 5 on temporary HP isn't modelled."],
    },
    boonOfCommunication: { skip: true, notes: ["Social."] },
    boonOfDesperateResilience: {
      build(k, b, at) { b.defence.bloodiedResist = { name: "Defense of Body and Mind", types: ALL_TYPES.filter(t => t !== "force"), minLevel: at() }; },
      notes: ["Applied by the chance it's Bloodied as the creature's attacks land."],
    },
    boonOfExquisiteRadiance: { skip: true, notes: ["One maximum Radiant roll a day isn't modelled: the engine has no once-a-day maximum on a chosen roll."] },
    boonOfFluidForms: {
      build(k, b, at) { add(b, "spells", { id: "fluidForms", seat: 1, minLevel: at() }); },
      notes: ["Humanoid forms are in the bestiary rows only if they make attack rolls."],
    },
    boonOfFortunesFavor: {
      build(k, b, at) { add(b, "rescues", { id: "fortunesFavor", name: "Saving Throw Reroll", kind: "reroll", on: ["ownSave"], uses: 999, minLevel: at() }); },
    },
    boonOfPoisonMastery: {
      build(k, b, at) {
        add(b.defence, "immune", { type: "poison", minLevel: at() });
        add(b.defence, "lateConditions", { conditions: ["poisoned"], minLevel: at() });
      },
      notes: ["Perfect Poisoner's maximum dice aren't modelled."],
    },
    boonOfRevelry: {
      build(k, b, at) { add(b, "spells", { id: "ottosIrresistibleDance", seat: 1, minLevel: at() }); },
      notes: ["Free once a day. Damage not breaking its Concentration and Sing Out aren't modelled."],
    },
    boonOfTerror: {
      build(k, b, at) { add(b.defence, "lateConditions", { conditions: ["frightened"], minLevel: at() }); },
      notes: ["Flee, Fools! isn't modelled."],
    },
    boonOfTheBrightSun: {
      // Daylight Presence: a bonus action, taken at the start of each fight (round 1's bonus action).
      step(k, s) { s.buffs.push({ id: "brightSun", name: "Daylight Presence", bonusAction: true }); },
      build(k, b, at) { b.allyTempEachTurn = { amount: "10", targets: "party", minLevel: at() }; },
      notes: ["Up from the start of each fight, taking round 1's bonus action."],
    },
    boonOfTheFuriousStorm: {
      step(k, s) { s.spellDamage = (s.spellDamage || []).concat({ types: ["lightning", "thunder"], dcBonus: 4 }); },
      build(k, b, at) { add(b.defence, "resist", { type: "lightning", minLevel: at() }, { type: "thunder", minLevel: at() }); },
      notes: ["Disadvantage on saves taken as + 4 DC. Immunity while Bloodied isn't modelled: resistance stands."],
    },
    boonOfTheSoulDrinker: {
      build(k, b, at) {
        add(b.defence, "resist", { type: "cold", minLevel: at() }, { type: "necrotic", minLevel: at() });
        b.dropHeal = { amount: 50, name: "Siphon Life", minLevel: at() };
      },
      notes: ["Counts when this character drops the creature, not when anyone does. It takes the reaction, when it's still free that round."],
    },

    // ---------------- Heroes of Faerûn (batch C4) ----------------
    coldCaster: {
      step(k, s) { s.spellDamage = (s.spellDamage || []).concat({ types: ["cold"], onHit: { id: "frostbite", name: "Frostbite", turns: 1, effect: { saveMod: "1d4" } } }); },
      build(k, b, at) { if (!b.spells.some(r => r.id === "rayOfFrost")) b.spells.push({ id: "rayOfFrost", minLevel: at() }); },
      notes: ["Frostbite counts on cold attack spells; a cold weapon's hit isn't told apart."],
    },
    cultOfTheDragonInitiate: {
      build(k, b, at) {
        add(b, "spells", { id: "dragonsTerror", seat: 6, minLevel: at() });
        add(b, "rescues", { id: "inspiredByFear", name: "Inspired by Fear", kind: "reroll", on: ["ownAttack", "ownSave"], uses: 1, shortRest: 1, minLevel: at() });
      },
      notes: ["Inspired by Fear counts as one reroll per rest, whether or not a creature was frightened. Dragon's Terror uses the build's DC."],
    },
    dragonscarred: {
      step(k, s) {
        s.addons.push({ name: "Fearsome Power", bonusAction: true, components: [zero({ id: "fearsomePower", name: "Frightened", save: "wis", dc: "{8 + pb + wis}", turns: 1, effect: { attackDis: true } })] });
      },
      build(k, b) { add(b.defence, "resist", k.sheet.scarResist || "fire"); },
      notes: ["The creature's 24-hour immunity after a save isn't tracked."],
    },
    emeraldEnclaveFledgling: { skip: true, notes: ["Swapping places."] },
    enclaveMagic: { skip: true, notes: ["Beast Sense."] },
    fairyTrickster: {
      step(k, s) {
        s.resources.fluster = { name: "Flustering Strike", max: k.pb, refresh: "long" };
        s.addons.push({ name: "Flustering Strike", cost: { fluster: 1 }, components: [zero({ id: "flusteringStrike", name: "Flustered", save: "wis", dc: "{8 + pb + Math.max(dex, cha)}", turns: 1, effect: { saveDis: true } })] });
      },
    },
    genieMagic: { notes: ["The sheet lists the spell, { id, seat: 1, source: \"feat\" }. Its higher cast level at 11 and 17 isn't counted."] },
    harperAgent: { skip: true, notes: ["Help range: positions."] },
    harperTeamwork: { skip: true, notes: ["Templates have no Help action to hang it on."] },
    lordsAllianceAgent: {
      build(k, b, at) {
        b.inspireAllies = b.inspireAllies || { name: "Heroic Inspiration (Inspiring Strike)", count: 1, perDay: true, minLevel: at() };
        if (!k.ranged) add(b, "rescues", { id: "reassertHonor", name: "Reassert Honor", kind: "advantage", on: ["ownAttack"], uses: 999, minLevel: at() });
      },
      notes: ["Inspiring Strike is taken as one ally's reroll a day. Reassert Honor is one attack with Advantage a round, for melee characters."],
    },
    lordlyResolve: { skip: true, notes: ["One fight's immunity for three chosen allies has no engine piece yet."] },
    mythalTouched: { skip: true, notes: ["A random table on spell hits, mostly with no fight effect."] },
    ordersResilience: { build(k, b) { if (!k.ranged) add(b.defence, "advSaves", "str"); }, notes: ["For melee characters, an ally taken as adjacent."] },
    purpleDragonCommandant: {
      build(k, b, at) {
        b.bloodiedAdv = at();
        if (!b.tempHpRest) b.tempHpRest = { name: "Encourage Ally", amount: `{level >= ${at()} ? 7 + Math.max(str, dex) : 0}`, targets: k.pb };
      },
      notes: ["Encourage Ally is taken as temporary HP for PB allies, half of them a fight, without its bonus actions. Inspiring Leader takes its place on a sheet with both (one field)."],
    },
    purpleDragonRook: {
      build(k, b, at) { b.inspireAllies = { name: "Heroic Inspiration (Rallying Cry)", count: "{pb}", perDay: true, minLevel: at() }; },
      notes: ["Goes to the best damage dealers. On a sheet with Musician, the later feat replaces it (one field)."],
    },
    spellfireAdept: {
      step(k, s) {
        const die = window.DPR_CLASSES.CLASSES[k.first].hd;
        // Package AH (14 Dec 2026; Adam: "Fix both feats"): the two Hit Point Dice are spent, from a budget of half the level's Hit
        // Dice a day (a Long Rest gives them all back); a Smite or spell without them stays on offer.
        s.resources.fueledSpellfire = { name: "Fueled Spellfire (2 Hit Dice)", max: Math.floor(k.L / 2), refresh: "long" };
        s.spellDamage = (s.spellDamage || []).concat({ types: ["radiant"], ignoreResist: true }, { types: ["radiant"], flat: String(die + 1), cost: { fueledSpellfire: 1 }, name: "Fueled Spellfire" });
      },
      notes: ["Two Hit Dice (their average) on one Radiant spell a turn, two of the day's Hit Dice each: half the level in uses a Long Rest. Hit Dice spent healing on a Short Rest aren't taken off."],
    },
    spellfireSpark: {
      step(k, s) {
        s.resources.sparkFlame = { name: "Spellfire Flame", max: k.pb, refresh: "long" };
        const n = k.L >= 17 ? 4 : k.L >= 11 ? 3 : k.L >= 5 ? 2 : 1;
        s.addons.push({ name: "Spellfire Flame", bonusAction: true, cost: { sparkFlame: 1 }, components: [{ type: "save", ability: "dex", dmg: `${n}d8`, dmgType: "radiant", spell: true, dc: "{dc}" }] });
      },
      notes: ["Sacred Flame by bonus action, PB a day. Magic Absorption's 1d4 isn't modelled."],
    },
    streetJustice: { notes: ["Needs Grappler on the sheet to grapple: then allies have Advantage on the grappled creature too. The rest is out of combat."] },
    tyroOfTheGauntlet: { skip: true, notes: ["Pushes and the Ready action."] },
    zhentarimRuffian: { skip: true, notes: ["Opportunity attacks and Initiative rolls barely register."] },
    zhentarimTactics: {
      build(k, b, at) { if (!k.ranged) add(b, "reactions", { id: "retaliate", name: "Zhentarim Tactics", kind: "attack", trigger: "damaged", minLevel: at() }); },
      notes: ["Versatile Merc isn't modelled."],
    },

    // ---------------- Legacy feats (batch C4): General, in an ASI slot ----------------
    artificerInitiate: { notes: ["The sheet lists the spells, { id, arma: true, source: \"feat\" }."] },
    eldritchAdept: { skip: true, notes: ["Without Warlock prerequisites, the invocations left have no fight effect."] },
    fightingInitiate: {
      state(k) { k.extraStyle = (k.extraStyle || []).concat(k.sheet.initiateStyle || k.sheet.fightingStyle || []); },
      notes: ["The sheet names the style in initiateStyle (older sheets: fightingStyle)."],
    },
    gunner: { skip: true, notes: ["Firearms aren't in the weapon table."] },
    metamagicAdept: {
      state(k) { k.metaFeat = true; },
      notes: ["Empowered, Quickened, Twinned and Heightened only, as Phase A; the sheet lists them in metamagic."],
    },
    bountifulLuck: {
      build(k, b, at) { add(b, "rescues", { id: "bountifulLuck", name: "Bountiful Luck", kind: "reroll", on: ["allyAttack"], onlyOnes: true, reaction: true, uses: 999, minLevel: at() }); },
      notes: ["On allies' attack rolls only. Losing its own Luck for a turn isn't counted."],
    },
    dragonFear: {
      step(k, s) {
        if (!(k.species && k.species.name === "Dragonborn")) return;
        const rest = k.attacks > 1 ? window.DPR_CLASSES.weaponParts(k, { count: k.attacks - 1 }) : [];
        s.options.push({ name: `Dragon Fear + ${k.w.name}`, cost: { breath: 1 }, components: rest.concat({ type: "save", ability: "wis", dc: "{8 + pb + cha}", dmg: "0", area: 2, onFail: { id: "dragonFear", conditions: ["frightened"], name: "Frightened", repeatSave: true, effect: { attackDis: true } } }) });
      },
      notes: ["Catches the target and two others. Taking damage letting a creature save again is taken as a repeat save each round."],
    },
    dragonHide: {
      state(k) {
        if (k.armorType === "none") {
          const d = k.m.dex, have = Math.max(10 + d, k.n.barbarian >= 1 ? 10 + d + k.m.con : 0, k.n.monk >= 1 && !k.shield ? 10 + d + k.m.wis : 0);
          k.unarmoredAc = (k.unarmoredAc || 0) + Math.max(0, 13 + d - have);
        }
        if (k.w.cat === "unarmed" && !k.monkWeapon && !k.unarmedDice) { k.unarmedDice = true; k.dice = "1d4"; }
      },
    },
    drowHighMagic: { skip: true, notes: ["Dispel Magic isn't aimed at creatures' effects well enough to count."] },
    dwarvenFortitude: { skip: true, notes: ["The Dodge action isn't a turn option."] },
    elvenAccuracy: {
      step(k, s) { s.vars.elvenAccuracy = 1; },
      weapon(k, comps) { if (k.ability === "str") for (const c of comps) if (c.type === "attack") c.noElven = true; },
      notes: ["A third die on Advantage, not with a Strength weapon attack."],
    },
    fadeAway: { skip: true, notes: ["Invisibility isn't modelled."] },
    feyTeleportation: { skip: true, notes: ["Teleporting."] },
    flamesOfPhlegethos: {
      step(k, s) { s.spellDamage = (s.spellDamage || []).concat({ types: ["fire"], minDie: 2 }); },
      build(k, b, at) { add(b.defence, "retaliate", { name: "Flames of Phlegethos", dmg: "1d4", dmgType: "fire", melee: true, minLevel: at() }); },
      notes: ["Rerolling 1s is taken as 1s counting as 2s (a little low on large dice). The flames count all fight, not only after a fire spell."],
    },
    infernalConstitution: {
      build(k, b, at) { add(b.defence, "resist", { type: "cold", minLevel: at() }, { type: "poison", minLevel: at() }); add(b.defence, "condAdvantage", { conditions: ["poisoned"], minLevel: at() }); },
    },
    orcishFury: {
      step(k, s) {
        s.resources.orcishFury = { name: "Orcish Fury", max: 1, refresh: "short" };
        s.addons.push({ name: "Orcish Fury", cost: { orcishFury: 1 }, components: [{ type: "rider", on: "firstHit", dmg: `1d${k.dice.split("d")[1]}` }] });
      },
      notes: ["The reaction attack after Relentless Endurance isn't modelled."],
    },
    prodigy: { skip: true, notes: ["Skills."] },
    secondChance: {
      build(k, b, at) { add(b, "rescues", { id: "secondChance", name: "Second Chance", kind: "forceReroll", on: ["attackOnSelf"], reaction: true, uses: 1, oncePerFight: true, minLevel: at() }); },
    },
    squatNimbleness: { skip: true, notes: ["Movement."] },
    woodElfMagic: { skip: true, notes: ["No fight effect."] },
    giftOfTheChromaticDragon: {
      step(k, s) {
        s.resources.chromatic = { name: "Chromatic Infusion", max: 1, refresh: "long" };
        s.buffs.push({ id: "chromaticInfusion", name: "Chromatic Infusion", start: "cast", riders: [{ on: "everyHit", dmg: "1d4", dmgType: ["acid", "cold", "fire", "lightning", "poison"], tag: "weapon" }] });
        s.openers.push({ name: "Chromatic Infusion", buff: "chromaticInfusion", cost: { chromatic: 1 }, turns: "any" });
      },
      build(k, b, at) { add(b, "reactions", { id: "reactiveResistance", name: "Reactive Resistance", kind: "absorb", types: ["acid", "cold", "fire", "lightning", "poison"], uses: "{pb}", minLevel: at() }); },
    },
    giftOfTheGemDragon: {
      build(k, b, at) { add(b, "reactions", { id: "telekineticReprisal", name: "Telekinetic Reprisal", kind: "rebuke", dmg: "2d8", dmgType: "force", save: "str", dc: "{8 + pb + Math.max(int, wis, cha)}", uses: "{pb}", minLevel: at() }); },
      notes: ["Counts on any hit, not only from within 10 feet. The push isn't modelled."],
    },
    giftOfTheMetallicDragon: {
      build(k, b, at) {
        spellOnce(b, "cureWounds", at());
        add(b, "rescues", { id: "protectiveWings", name: "Protective Wings", kind: "subtract", flat: true, amount: "{pb}", on: ["attackOnSelf", "attackOnAlly"], reaction: true, uses: "{pb}", minLevel: at() });
      },
      notes: ["Any ally, not only one within 5 feet."],
    },
  };

  // ---------------- Species (batch C3): the same hooks, keyed by name; at(level) = that level ----------------
  const SPECIES = {
    Aasimar: {
      step(k, s) {
        if (k.L < 3) return;
        // Celestial Revelation: a bonus action once a day. The engine picks the transformation.
        s.resources.revelation = { name: "Celestial Revelation", max: 1, refresh: "long" };
        const rider = dmgType => ({ on: "firstHit", dmg: "{pb}", dmgType });
        s.buffs.push({ id: "innerRadiance", name: "Inner Radiance", start: "cast", riders: [rider("radiant")], components: [{ type: "auto", dmg: "{pb}", dmgType: "radiant" }, { type: "auto", others: 1, dmg: "{pb}", dmgType: "radiant" }] });
        s.buffs.push({ id: "necroticShroud", name: "Necrotic Shroud", start: "cast", riders: [rider("necrotic")] });
        s.openers.push({ name: "Inner Radiance", buff: "innerRadiance", cost: { revelation: 1 }, turns: "any" });
        s.openers.push({ name: "Necrotic Shroud", buff: "necroticShroud", cost: { revelation: 1 }, turns: "any", components: [{ type: "save", ability: "cha", dc: "{8 + pb + cha}", dmg: "0", area: 1, onFail: { id: "necroticShroud", name: "Necrotic Shroud", turns: 1, effect: { attackDis: true } } }] });
      },
      build(k, b, at) {
        add(b.defence, "resist", "necrotic", "radiant");
        add(b, "heals", { id: "healingHands", name: "Healing Hands", uses: 1, shortRest: 0, dice: "{pb}d4", targets: "ally", minLevel: at(1) });
      },
      notes: ["The extra damage is on a turn's first hit, so a save spell doesn't get it. Heavenly Wings' flight isn't modelled."],
    },
    Dragonborn: {
      choices: { ancestry: ["acid", "cold", "fire", "lightning", "poison"] },
      step(k, s) {
        s.resources.breath = { name: "Breath Weapon", max: k.pb, refresh: "long" };
        const type = (k.species.ancestry || "fire"), dice = k.L >= 17 ? 4 : k.L >= 11 ? 3 : k.L >= 5 ? 2 : 1;
        const rest = k.attacks > 1 ? window.DPR_CLASSES.weaponParts(k, { count: k.attacks - 1 }) : [];
        s.options.push({ name: `Breath Weapon + ${k.w.name}`, cost: { breath: 1 }, components: rest.concat({ type: "save", ability: "dex", onSave: "half", dc: "{8 + pb + con}", dmg: `${dice}d10`, dmgType: type, area: 1 }) });
      },
      build(k, b) { add(b.defence, "resist", k.species.ancestry || "fire"); },
      notes: ["Breath Weapon replaces one attack of an Attack action, catching the target and one other. Draconic Flight isn't modelled."],
    },
    Dwarf: {
      state(k) { k.extraHp = (k.extraHp || 0) + k.L; },
      build(k, b) { add(b.defence, "resist", "poison"); add(b.defence, "condAdvantage", "poisoned"); },
      notes: ["Stonecunning isn't modelled."],
    },
    Elf: {
      choices: { lineage: ["drow", "high", "wood"] },
      build(k, b, at) {
        add(b.defence, "condAdvantage", "charmed");
        if ((k.species.lineage || "wood") === "drow") spellOnce(b, "faerieFire", at(3));
      },
      notes: ["Only Drow's Faerie Fire has a fight effect; Darkness and the High and Wood Elf spells don't. Trance isn't modelled."],
    },
    Gnome: {
      build(k, b) { add(b.defence, "advSaves", "int", "wis", "cha"); },
      notes: ["Lineage spells have no fight effect."],
    },
    Goliath: {
      choices: { giant: ["cloud", "fire", "frost", "hill", "stone", "storm"] },
      step(k, s) {
        const g = k.species.giant || "fire";
        s.resources.giantBoon = { name: "Giant Ancestry", max: k.pb, refresh: "long" };
        const boon = (name, comp) => s.addons.push({ name, cost: { giantBoon: 1 }, components: [comp] });
        if (g === "fire") boon("Fire's Burn", { type: "rider", on: "firstHit", dmg: "1d10", dmgType: "fire" });
        if (g === "frost") boon("Frost's Chill", { type: "rider", on: "firstHit", dmg: "1d6", dmgType: "cold" });
        if (g === "hill") boon("Hill's Tumble", zero({ id: "hillsTumble", name: "Hill's Tumble", maxSize: 3, effect: { prone: true } }));
      },
      build(k, b, at) {
        const g = k.species.giant || "fire";
        if (g === "stone") add(b, "reactions", { id: "stonesEndurance", name: "Stone's Endurance", kind: "reduce", dice: "1d12+{con}", uses: "{pb}", minLevel: at(1) });
        if (g === "storm") add(b, "reactions", { id: "stormsThunder", name: "Storm's Thunder", kind: "rebuke", dmg: "1d8", dmgType: "thunder", uses: "{pb}", minLevel: at(1) });
      },
      notes: ["One use a turn at most. Cloud's Jaunt and Large Form have no effect here."],
    },
    Halfling: {
      step(k, s) {
        s.vars.halflingLuck = 1;
        // Luck on saves: a success gains 5% of itself, taken as + 0.5 at an even chance.
        for (const ab of ["str", "dex", "con", "int", "wis", "cha"]) s.vars[`sv_${ab}`] += 0.5;
      },
      build(k, b) { add(b.defence, "condAdvantage", "frightened"); },
      notes: ["Luck is exact on attack rolls and + 0.5 on saves. Nimbleness and Naturally Stealthy aren't modelled."],
    },
    Human: {
      build(k, b, at) { add(b, "rescues", { id: "heroic", name: "Heroic Inspiration", uses: 1, kind: "reroll", on: ["ownAttack", "ownSave"], minLevel: at(1) }); },
      notes: ["Versatile is the sheet's second originFeat. Skillful isn't modelled."],
    },
    Orc: {
      // Adrenaline Rush: Dash as a bonus action for PB temporary HP, PB times a day: in round 1, only when its
      // turn leaves the bonus action free (a Polearm Master's attack is worth more), and in as many fights as its uses reach.
      build(k, b, at) {
        if (!b.relentless) b.relentless = { from: at(1), hp: 1, uses: 1, name: "Relentless Endurance" };
        b.fightTemp = { amount: "{pb}", round1Free: true, perDay: "{pb}", minLevel: at(1) };
      },
      notes: ["Adrenaline Rush is PB temporary HP at the start of a fight, when round 1's bonus action is otherwise free and in as many fights as its PB uses a day reach; its Dash isn't modelled. A character with Relentless Rage keeps that and loses Relentless Endurance (one field)."],
    },
    // Import C2 (Adam, 30 Nov 2026: "New books: add them"): three species outside the PHB, each with its book (source).
    "Shadar-kai": {
      source: "MPMM", size: "medium",
      step(k, s) { s.resources.ravenQueen = { name: "Blessing of the Raven Queen", max: k.pb, refresh: "long" }; },
      build(k, b, at) {
        add(b.defence, "resist", "necrotic");
        add(b.defence, "condAdvantage", "charmed");
        // Blessing of the Raven Queen: a bonus-action teleport, PB a day; from level 3, Resistance to all damage until its next turn.
        add(b, "spells", { id: "blessingOfTheRavenQueen", minLevel: at(3) });
        b.featureUses = Object.assign({}, b.featureUses, { blessingOfTheRavenQueen: { resource: "ravenQueen" } });
      },
      notes: ["Blessing of the Raven Queen: a simulator choice (bonus action, PB a day) for Resistance to all damage until its next turn, from level 3; the teleport isn't modelled. Trance isn't modelled."],
    },
    Goblin: {
      source: "MPMM", size: "small",
      step(k, s) {
        // Fury of the Small: + PB damage once a turn on a hit against a creature larger than it (Medium or larger), PB a day.
        s.resources.furyOfTheSmall = { name: "Fury of the Small", max: k.pb, refresh: "long" };
        s.addons.push({ name: "Fury of the Small", cost: { furyOfTheSmall: 1 }, exclusive: "fury", components: [{ type: "rider", on: "firstHit", dmg: "{pb}", minSize: 2 }] });
      },
      build(k, b) { add(b.defence, "condAdvantage", "charmed"); },
      notes: ["Fury of the Small on a weapon or spell attack's first hit (a save spell's damage isn't counted). Nimble Escape isn't modelled."],
    },
    Shifter: {
      source: "EFA", size: "medium",
      choices: { shift: ["beasthide", "longtooth", "swiftstride", "wildhunt"] },
      step(k, s) {
        // Shifting: a bonus action, PB a day, for a minute: taken as the fight's opening bonus action (as Rage).
        s.resources.shifting = { name: "Shifting", max: k.pb, refresh: "long" };
        s.buffs.push({ id: "shifted", name: "Shifting", cost: { shifting: 1 }, bonusAction: true });
        // Longtooth: while shifted, a bonus-action Unarmed Strike for 1d6 + STR piercing.
        if ((k.species.shift || "beasthide") === "longtooth")
          s.addons.push({ name: "Longtooth bite", bonusAction: true, components: [{ type: "attack", count: 1, toHit: "{pb + str}", dmg: "1d6+{str}", dmgType: "piercing", tag: "weapon", needsBuff: "shifted" }] });
      },
      build(k, b, at) {
        const opt = k.species.shift || "beasthide";
        // The temporary HP on shifting: 2 × PB (+ 1d6 Beasthide), in as many fights as its PB uses reach (as an Orc's Adrenaline Rush).
        const temp = opt === "beasthide" ? "{2 * pb + 3.5}" : "{2 * pb}";
        if (!b.fightTemp) b.fightTemp = { amount: temp, round1Free: true, perDay: "{pb}", minLevel: at(1) };
        if (opt === "beasthide") b.defence.buffAc = Object.assign({}, b.defence.buffAc, { shifted: "1" });
      },
      notes: ["Shifting: the fight's opening bonus action while uses last: its temporary HP and Beasthide's + 1 AC, or Longtooth's bite each turn. Swiftstride's movement and Wildhunt's denial of Advantage aren't modelled."],
    },
    Tiefling: {
      choices: { legacy: ["abyssal", "chthonic", "infernal"] },
      build(k, b, at) {
        const L = { abyssal: ["poison", "poisonSpray", "rayOfSickness", "holdPerson"], chthonic: ["necrotic", "chillTouch", "falseLife", "rayOfEnfeeblement"], infernal: ["fire", "fireBolt", "hellishRebuke", null] }[k.species.legacy || "infernal"];
        add(b.defence, "resist", L[0]);
        if (!b.spells.some(r => r.id === L[1])) b.spells.push({ id: L[1] });
        spellOnce(b, L[2], at(3));
        if (L[3]) spellOnce(b, L[3], at(5));
      },
      notes: ["Its spells use the build's casting ability. Darkness has no fight effect. Hellish Rebuke's free cast isn't counted: reaction spells spend slots."],
    },
  };

  // ---------------- Import P, step 3b (Adam, 6 Dec 2026; rulings D1-D10 in OPEN_QUESTIONS.md) ----------------
  // A feat's fixed spells from the library (data/feats.js spells): cantrips known, always-prepared ones by slot level, free once a day.
  const libSpells = id => ((window.DPR_FEATS || {})[id] || {}).spells || {};
  function featSpells(k, b, at, id, kinds = ["known", "prepared", "daily"]) {
    const sp = libSpells(id), has = x => b.spells.some(r => r.id === x);
    if (kinds.includes("known")) for (const x of sp.known || []) if (!has(x)) b.spells.push({ id: x, minLevel: at(), source: "feat", feat: id });
    if (kinds.includes("prepared")) for (const ids of Object.values(sp.prepared || {})) for (const x of ids) if (!has(x)) b.spells.push({ id: x, minLevel: at(), source: "feat", feat: id });
    if (kinds.includes("daily")) for (const x of sp.daily || []) spellOnce(b, x, at());
  }
  // A Hit Die's size for a feat that rolls them: d6 for a Wizard or Sorcerer at heart, d12 a Barbarian, d10 a Fighter, Paladin or Ranger, else d8.
  const hdSize = k => (k.n.wizard + k.n.sorcerer >= k.L / 2 ? 6 : k.n.barbarian >= k.L / 2 ? 12 : k.n.fighter + k.n.paladin + k.n.ranger >= k.L / 2 ? 10 : 8);
  // A feat spell free once a short rest (the sheet lists it { id, arma: true, source: "feat", feat }): its free cast becomes a Signature-style
  // cast (once a short rest, no slot), and it stays castable with slots.
  function shortRestFree(b, feat) {
    for (const r of b.spells.filter(x => x.feat === feat && x.arma)) { delete r.arma; b.spells.push(Object.assign({}, r, { signature: true })); }
  }
  const dodgeBA = (b, at, uses) => {
    add(b, "spells", { id: "cunningDiversion", minLevel: at() });
    if (uses) b.featureUses = Object.assign({}, b.featureUses, { cunningDiversion: { resource: "cunningDiversion" } });
  };
  // A Ravenloft Dark Gift's drawback (D4): after a natural 1, a save (DC 13 + PB) or it loses its next turn.
  const darkGift = (b, at, save) => { b.darkGift = { save, minLevel: at() }; };
  // A Mark's spells through Potent Dragonmark's extra slot (half its level rounded up, at most 5; back on a short rest): its Spells of the
  // Mark and prepared ones, cast with that slot only, a band of levels at a time.
  function potentMarkSpells(k, b, at) {
    const mark = (k.feats || []).map(f => f.id).find(id => /^markOf|^aberrantDragonmark$/.test(id)), sp = libSpells(mark);
    const list = Object.entries(Object.assign({}, sp.expanded || {})).flatMap(([lvl, ids]) => ids.map(id => ({ id, lvl: Number(lvl) })));
    for (const [from, to, slot] of [[4, 4, 2], [5, 6, 3], [7, 8, 4], [9, 20, 5]]) {
      if (to < at()) continue;
      for (const x of list) if (x.lvl <= slot) b.spells.push({ id: x.id, cost: { potentMark: 1 }, castLevel: slot, via: "Potent Dragonmark", minLevel: Math.max(from, at()), maxLevel: to, source: "feat", feat: "potentDragonmark" });
    }
  }
  // ---------------- Import P, step 3f-3 (Adam, 6 Dec 2026, rulings D1-D11): World of Warcraft's feats.
  Object.assign(FEATS, {
    arathiHeritage: {
      build(k, b, at) {
        b.defence.condAdvantage = [].concat(b.defence.condAdvantage || [], "charmed");
        // Lethargy Resilience: a failed save against Unconscious succeeds, once every 1d4 long rests (0.4 a day).
        add(b, "rescues", { id: "lethargyResilience", name: "Lethargy Resilience", kind: "bonus", amount: 20, on: ["ownSave"], condOnly: true, conditions: ["unconscious"], uses: 0.4, minLevel: at() });
      },
      notes: ["Lethargy Resilience as a sure success on an Unconscious save 0.4 times a day (once every 1d4 long rests)."],
    },
    childOfTheSea: { skip: true, notes: ["Swimming and holding its breath have no effect here."] },
    inscriptionAdept: { skip: true, notes: ["Illusory Script, Glyph of Warding and Symbol aren't cast in a fight here."] },
    clearcasting: {
      // Clearcasting: a crit with a spell attack, an action cantrip as a reaction: taken as a cantrip die (d10, by its tier) on 1 hit in 13
      // (5% of attack rolls, about two thirds of them hitting). Force Adept: force damage dice's 1s as 2s.
      step(k, s) {
        // Its own best damage cantrip with an action (its dice's mean at this level; Fire Bolt's d10 if it lists none).
        const lib = (typeof window !== "undefined" && window.DPR_SPELLS) || {}, tier = k.L >= 17 ? 4 : k.L >= 11 ? 3 : k.L >= 5 ? 2 : 1;
        const per = (k.sheet.spells || []).map(r => lib[typeof r === "string" ? r : r.id]).filter(g => g && g.level === 0 && g.time === "action" && g.dpr && g.dpr.dmg)
          .map(g => { const m = /(\d*)d(\d+)/.exec(g.dpr.dmg); return m ? (Number(m[1] || 1)) * (Number(m[2]) + 1) / 2 : 0; });
        const best = Math.max(5.5, ...per);
        s.spellDamage = (s.spellDamage || []).concat({ perAttack: `{0.077 * ${best} * ${tier}}` }, { types: ["force"], minDie: 2 });
      },
      notes: ["Clearcasting's cantrip (its best action damage cantrip, at its level's dice) taken as its average on spell attacks (a crit in 20, about two thirds hitting); the cantrip's own riders aren't counted."],
    },
    elusiveBrawler: {
      // Reactive Dodge: when it takes damage, a reaction to Dodge: the round's later attacks on it at Disadvantage (as Shield's rest of the round).
      build(k, b, at) { add(b, "reactions", { id: "reactiveDodge", name: "Reactive Dodge", kind: "dodge", minLevel: at() }); },
      notes: ["The Dodge: the round's attacks after the hit at Disadvantage (not the hit that triggered it)."],
    },
    envelopingMist: { build(k, b, at) { b.envelopingMist = { minLevel: at() }; }, notes: ["The Life Cocoon as temporary HP on each healed creature (a d8's 4.5); the reaction version taken as the same."] },
    fingersOfFrost: {
      step(k, s) { s.spellDamage = (s.spellDamage || []).concat({ types: ["cold"], ignoreResist: true }); },
      // Frostbite: PB d4 cold on a Restrained creature (the simulator: its cold turns, in the share its target is Restrained).
      build(k, b, at) { b.frostbite = { minLevel: at() }; },
      notes: ["Frostbite on its cold turns' target, in the share that creature is Restrained (by the party's Web, Entangle, Grappler and the like)."],
    },
    fistsOfFury: {
      weapon(k, comps) {
        if (!(k.w.cat === "unarmed" || k.w.props.includes("light"))) return;
        for (const c of comps) if (c.type === "attack" && c.tag === "weapon") c.dice = Object.assign({}, c.dice, { min: Math.max(2, (c.dice || {}).min || 0) });
        // Combo Strikes: + 1 on an unarmed hit for each earlier melee hit on it this turn (about two thirds of its earlier strikes).
        // Over all its strikes that turn: the Attack action's and the bonus action's (Martial Arts, Flurry of Blows: 3 at Monk 10).
        if (k.w.cat === "unarmed") comps.push({ type: "rider", on: "everyHit", dmg: "{0.65 * (attacks + (monk >= 10 ? 3 : monk >= 2 ? 2 : monk >= 1 ? 1 : 0) - 1) / 2}", tag: "weapon" });
      },
      notes: ["Combo Strikes: two thirds of its earlier strikes that turn hitting (the Attack action's and Flurry of Blows')."],
    },
    hotStreak: {
      // Fire Mastery: its spells ignore fire resistance. Ignite: its fire spells set each creature burning (1d4 at the start of two of its turns, A5).
      // Ignite again: fire on a creature already burning + 1d4 to its burning (two more turns): taken as half its fire turns (3d4 in all).
      step(k, s) { s.spellDamage = (s.spellDamage || []).concat({ types: ["fire"], ignoreResist: true, addEach: "3d4" }); },
      notes: ["Burning as two of the creature's turns (A5); fire on an already burning creature (+ 1d4 for those turns) taken as half the time."],
    },
    staggerAndSway: {
      // Defer Damage: each hit − DEX (at least 1), then a d6 of force at the end of its turn: − DEX + 3.5 a hit (Purify not used).
      build(k, b, at) { if (!b.defence.reduce) b.defence.reduce = { amount: `{level >= ${at()} ? Math.max(1, dex) - 3.5 : 0}` }; },
      notes: ["Each hit − DEX + 3.5 (the deferred d6); Purify's bonus action not used."],
    },
    willToSurvive: { build(k, b, at) { b.willToSurvive = { uses: 2, minLevel: at() }; }, notes: ["Incapacitated turns (not Unconscious) taken anyway twice a day; each Exhaustion level − 2 on its saves and attacks for the rest of that fight (not the day's later fights)."] },
  });

  // ---------------- Import P, step 3e (Adam, 6 Dec 2026; rulings G1-G32 in OPEN_QUESTIONS.md) ----------------
  const onceShort = (s, id, name) => { s.resources[id] = { name, max: 1, refresh: "short" }; };
  // A once-a-turn rider paid from a resource: on its first hit of the turn (of a damage type it deals, when types is given).
  const dealsType = (k, types) => !types || [].concat(k.w ? k.w.type : []).concat(...(k.sheet.spells || []).map(r => { const g = (window.DPR_SPELLS || {})[typeof r === "string" ? r : r.id]; return g && g.dpr ? [].concat(g.dpr.dmgType || []) : []; })).some(t => types.includes(t));
  Object.assign(FEATS, {
    echoingSoul: { build(k, b, at) { darkGift(b, at, "con"); }, notes: ["Its skills count in the skills; its drawback (Incapacitated after a natural 1) counted as losing its turn (G1)."] },
    watchers: { build(k, b, at) { b.darkGiftDis = { save: "wis", minLevel: at() }; }, notes: ["Beast Sense and Speak with Animals have no effect here; its drawback: Disadvantage on its attacks after a natural 1 and a failed WIS save, until a repeat save (G2)."] },
    mistWalker: {
      // Poisoned Roots (G3): a short rest fails at the CON save's chance (DC 13 + PB): that share of its short rests (rounded) give nothing.
      build(k, b, at) { b.restFail = { share: "{Math.min(0.95, Math.max(0.05, (12 + pb - sv_con) / 20))}", minLevel: at() }; },
      notes: ["Mist Walk's teleport has no effect here; Poisoned Roots: its short rests fail at the CON save's chance, rounded to whole rests (the day's last ones), and give nothing (G3)."],
    },
    secondSkin: { skip: true, notes: ["Alter Self has no effect here; its catalysts are story triggers (G4)."] },
    touchOfDeath: { notes: ["The sheet lists Chill Touch; its necrotic ignores Resistance. Disadvantage on death saves isn't counted (a down character is out of the fight) (G5)."],
      step(k, s) { s.spellDamage = (s.spellDamage || []).concat({ spells: ["chillTouch"], types: ["necrotic"], ignoreResist: true }); } },
    bloodlust: {
      build(k, b, at) {
        // Sanguine Feast: once a turn on a hit against a Bloodied creature, a Hit Die + CON back, PB a long rest (G6): about half its targets are Bloodied.
        const hd = robeHd(k);
        add(b, "selfHeals", { name: "Sanguine Feast", amount: `1d${hd}+{con}`, uses: "{pb}", hit: true, share: 0.5, minLevel: at() });
        b.hitDiceSpent = Object.assign({}, b.hitDiceSpent, { sanguineFeast: "{pb}" });
      },
      notes: ["Powerful Recovery's Hit Dice 1s and 2s as 3s isn't counted; Sanguine Feast: a Hit Die + CON back on a turn it hits while hurt, PB a day, half its hits on a Bloodied creature (G6)."],
    },
    boonOfBlazingDawn: {
      weapon(k, comps) { for (const c of comps) if (c.type === "attack" && c.tag === "weapon") c.dmgType = [].concat(c.dmgType || []).concat("radiant"); },
      build(k, b, at) { add(b.defence, "immune", "radiant"); },
      notes: ["Its weapon damage the better of its own type and radiant against each target (G7); the sunlight has no effect here."],
    },
    boonOfMistyEscape: {
      build(k, b, at) { if (!b.relentless) b.relentless = { from: at(), hp: 1, uses: 1, misty: true, name: "Misty Escape" }; },
      notes: ["At 0 HP, once a long rest: 1 HP, then a turn in Gaseous Form (no attack or spell, 10 HP back), then it fights on (G8). A character with another stay-up feature (Relentless Rage) keeps that one."],
    },
    deliciousPain: { build(k, b, at) { add(b, "reactions", { id: "toughenedFlesh", name: "Toughened Flesh", kind: "reduce", halve: true, types: BPS, uses: 1, shortRest: 1, minLevel: at() }); }, notes: ["B/P/S resistance until its next turn, taken on one hit."] },
    loveBites: {
      step(k, s) {
        if (k.ranged) return;
        onceShort(s, "loveBites", "Love Bites");
        s.addons.push({ name: "Love Bites", cost: { loveBites: 1 }, bonusAction: true, components: [{ type: "rider", on: "firstHit", dmg: "0", tag: "weapon", onHit: { id: "loveBites", name: "Love Bites (charmed)", turns: 1, effect: { attackDis: 0.5 } } }] });
      },
      notes: ["The charm taken as half its attacks lost that turn (it won't attack the holder; an ally's damage ends it) (G10)."],
    },
    putrefy: {
      step(k, s) { if (!dealsType(k, ["necrotic"])) return; onceShort(s, "putrefy", "Putrefy");
        s.addons.push({ name: "Putrefy", cost: { putrefy: 1 }, components: [{ type: "rider", on: "firstHit", dmg: "0", onHit: { id: "putrefy", name: "Putrefy (poisoned)", turns: 1, effect: { attackDis: true } } }] }); },
      notes: ["Only for a character that deals necrotic damage; taken on its first hit of a turn."],
    },
    rebuke: {
      step(k, s) { if (!dealsType(k, ["radiant"])) return; onceShort(s, "rebukeFeat", "Rebuke");
        s.addons.push({ name: "Rebuke (Radiant Strike)", cost: { rebukeFeat: 1 }, components: [{ type: "rider", on: "firstHit", dmg: "0", onHit: { id: "rebukeFeat", name: "Rebuke (prone)", maxSize: 4, effect: { prone: true } } }] }); },
      notes: ["Only for a character that deals radiant damage; taken on its first hit of a turn."],
    },
    treacherousAllure: { skip: true, notes: ["Charm Person ends when its target is attacked, so its Advantage has no effect here (G12)."] },
    vampireHunter: { build(k, b, at) { add(b, "reactions", { id: "vitalityWard", name: "Vitality Ward", kind: "reduce", dice: "{pb}d6", types: ["necrotic"], uses: 1, shortRest: 1, minLevel: at() }); } },
    vampireTouched: { notes: ["The sheet lists its level 1 spell; Spider Climb has no effect here."] },
    lightBringer: { skip: true, notes: ["Sun's Healing needs sunlight, which isn't tracked (G15)."] },
    abjurationAdept: {
      build(k, b, at) { featSpells(k, b, at, "abjurationAdept", ["prepared"]); if (!b.fightTemp) b.fightTemp = { amount: 2, perDay: "{Math.max(1, Math.floor(level / 4))}", minLevel: at() }; },
      notes: ["Protective Ward's temporary HP (twice the slot level, on an Abjuration spell cast with a slot) taken as 2 a cast (Shield's level 1 slot), a quarter of its level in casts a day."],
    },
    enchantmentAdept: { build(k, b, at) { featSpells(k, b, at, "enchantmentAdept", ["prepared"]); }, notes: ["No components has no effect here."] },
    illusionAdept: { build(k, b, at) { featSpells(k, b, at, "illusionAdept", ["prepared"]); }, notes: ["No components has no effect here."] },
    necromancyAdept: {
      build(k, b, at) {
        featSpells(k, b, at, "necromancyAdept", ["prepared"]);
        // Life Manipulation: on a Necromancy spell cast with a slot, up to two Hit Dice + the slot level back, on that turn while hurt;
        // its Hit Dice (half its level a day) last a quarter of its level in uses.
        const lib = window.DPR_SPELLS || {}, necro = DPR.spellRefs(b).map(r => lib[r.id]).filter(g => g && g.school === "N" && g.level > 0);
        if (necro.length) add(b, "selfHeals", { name: "Life Manipulation", match: necro.map(g => g.name), amount: `2d${robeHd(k)}`, plusSlot: true,
          uses: "{Math.max(1, Math.floor(level / 4))}", minLevel: at() });
        b.hitDiceSpent = Object.assign({}, b.hitDiceSpent, { lifeManipulation: "{Math.floor(level / 2)}" });
      },
      notes: ["Life Manipulation: two Hit Dice + the slot's level back on a turn it casts a Necromancy spell with a slot while hurt, a quarter of its level a day."],
    },
    arcaneArtist: { build(k, b, at) { b.inspireAllies = b.inspireAllies || { name: "Arcane Artist (Heroic Inspiration)", count: 1, minLevel: at() }; }, notes: ["Inspiring Magic: one ally's Heroic Inspiration a day (G19)."] },
    boonOfEruptingSpellpower: {
      step(k, s) {
        s.resources.eruptingSpellpower = { name: "Spell Overload", max: 1, refresh: "short" };
        s.addons.push({ name: "Spell Overload", cost: { eruptingSpellpower: 1 }, spellMod: { reroll: 2, prone: true } });
      },
      notes: ["Once a fight (taken as once a short rest): its slotted damage spell's 1s and 2s as 3s (taken as rerolling them) and every creature it damages Prone."],
    },
    portalJumper: { build(k, b, at) { add(b.defence, "resist", { type: k.sheet.portalResist || "necrotic", minLevel: at() }); }, notes: ["Resistance by the sheet's portalResist (necrotic by default); Portal Step has no effect here."] },
    cartomancer: {
      build(k, b, at) { if (k.sheet.cartomancerSpell) add(b, "spells", { id: k.sheet.cartomancerSpell, seat: 1, bonusCast: true, via: "Hidden Ace", source: "Hidden Ace", minLevel: at() }); },
      notes: ["Hidden Ace: the sheet's cartomancerSpell once a day without a slot, cast with a bonus action beside a cantrip or weapon attack (G22); a slot spell with the action as well isn't counted."],
    },
    greaterMarkOfSentinel: {
      build(k, b, at) { add(b, "reactions", { id: "improvedSentinel", name: "Improved Sentinel (attack)", kind: "attack", trigger: "allyHitNearby", uses: "{pb}", minLevel: at() }); },
      notes: ["Improved Sentinel's weapon attack as a reaction attack when an ally next to it is hit, PB a day (its own uses, not tied to Vigilant Guardian's)."],
    },
    childOfTheSun: {
      build(k, b, at) { spellOnce(b, "faerieFire", at()); b.defence.concNever = Object.assign({}, b.defence.concNever, { "gen:faerieFire": { freeOnly: true, minLevel: at() } }); },
      notes: ["Faerie Fire free once a day, damage unable to break its concentration on that cast (one fight's worth a day); Eyes of Eirdu's Advantage against Blinded isn't counted."],
    },
    shadowmoorHexer: {
      build(k, b, at) { spellOnce(b, "hex", at()); add(b.defence, "retaliate", { name: "Curse Magic", dmg: "{pb}", dmgType: "psychic", whileBuff: "gen:hex", markedOnly: true, minLevel: at() }); },
      notes: ["Curse Magic only on the Hexed creature, taken to be the party's focus target, at most once a turn (package AH, 14 Dec 2026)."],
    },
    svirfneblinMagic: { build(k, b, at) { spellOnce(b, "blindnessDeafness", at()); spellOnce(b, "blur", at()); }, notes: ["Nondetection and Disguise Self have no effect here."] },
    survivor: {
      build(k, b, at) {
        b.defence.init = typeof b.defence.init === "string" ? `{(${b.defence.init.replace(/^\{|\}$/g, "")}) + (level >= ${at()} ? 2.475 : 0)}` : b.defence.init;
        add(b, "rescues", { id: "steelYourself", name: "Steel Yourself", kind: "bonus", amount: "{pb}", on: ["ownSave"], condOnly: true, conditions: ["charmed", "frightened"], reaction: true, uses: 1, minLevel: at() });
      },
      notes: ["Hypervigilance: rerolling 9 or lower is worth + 2.475 to initiative on average (0.45 of rolls, from 5 to 10.5)."],
    },
    agentOfOrder: {
      step(k, s) { s.resources.stasisStrike = { name: "Stasis Strike", max: k.pb, refresh: "long" };
        s.addons.push({ name: "Stasis Strike", cost: { stasisStrike: 1 }, exclusive: "planar", components: [{ type: "rider", on: "firstHit", dmg: "1d8", dmgType: "force", onHit: { id: "stasisStrike", name: "Stasis Strike", save: "wis", dc: "{8 + pb + Math.max(int, wis, cha)}", turns: 1, effect: { restrained: true } } }] }); },
    },
    balefulScion: {
      step(k, s) { s.resources.graspOfAvarice = { name: "Grasp of Avarice", max: k.pb, refresh: "long" };
        s.addons.push({ name: "Grasp of Avarice", cost: { graspOfAvarice: 1 }, exclusive: "planar", components: [{ type: "rider", on: "firstHit", dmg: "1d6+{pb}", dmgType: "necrotic" }] }); },
      build(k, b, at) { add(b, "selfHeals", { name: "Grasp of Avarice", match: "Grasp of Avarice", hit: true, amount: "1d6+{pb}", minLevel: at() }); },
      notes: ["Its healing (the necrotic dealt) on the turn it hits with it, while hurt."],
    },
    righteousHeritor: { build(k, b, at) { add(b, "reactions", { id: "sootheePain", name: "Soothe Pain", kind: "interception", self: true, range: "party", dice: "1d10+{pb}", uses: "{pb}", minLevel: at() }); } },
    cohortOfChaos: {
      build(k, b, at) {
        // Chaotic Flare (G31): on a natural 1 or 20 on its attacks (a tenth of them), the d4 table's average: taken as + 1d4 force on a hit a turn.
        add(b, "rescues", { id: "chaoticFlare", name: "Chaotic Flare (average)", kind: "damage", amount: 4, on: ["ownAttack"], uses: 999, minLevel: at() });
      },
      notes: ["The Chaotic Flares table's average, as a small damage gain on its hits (G31)."],
    },
    planarWanderer: { build(k, b, at) { b.defence.auraResist = b.defence.auraResist || { name: "Planar Adaptation", choose: ["acid", "cold", "fire"], self: true, selfOnly: true, otherShare: 0, minLevel: at() }; }, notes: ["The resistance the day's creatures deal most of (G32); Portal Cracker has no effect here."] },
    scionOfTheOuterPlanes: { build(k, b, at) { const t = { chaotic: "poison", evil: "necrotic", good: "radiant", lawful: "force", outlands: "psychic" }[k.sheet.outerPlane || "evil"]; add(b.defence, "resist", { type: t, minLevel: at() }); }, notes: ["The plane by the sheet's outerPlane (evil by default: necrotic and Chill Touch); its cantrip is the sheet's."] },
  });

  // ---------------- Import P, step 3d (Adam, 6 Dec 2026): feats with no combat effect, and the Marks whose only fight effect is their
  // free spells (the library's lists). Their skill dice count in the skills (D9).
  const markSpells = id => ({ build(k, b, at) { featSpells(k, b, at, id, ["known", "daily"]); },
    notes: ["Its free spells once a day (the library's list), castable with slots; its skill die counts in the skills; its Spells of the Mark are on its list in the builder."] });
  Object.assign(FEATS, {
    markOfDetection: markSpells("markOfDetection"), markOfFinding: markSpells("markOfFinding"), markOfHandling: markSpells("markOfHandling"),
    markOfHospitality: markSpells("markOfHospitality"), markOfScribing: markSpells("markOfScribing"), markOfShadow: markSpells("markOfShadow"),
    markOfWarding: markSpells("markOfWarding"),
    greaterMarkOfDetection: { skip: true, notes: ["Its bigger skill die counts in the skills."] },
    greaterMarkOfFinding: { skip: true, notes: ["Its bigger skill die counts in the skills; Hunter's Mark's range has no effect here."] },
    greaterMarkOfHandling: { skip: true, notes: ["Its mount's reaction and frightening beasts and monstrosities aren't counted (mounts and beasts aren't modelled)."] },
    greaterMarkOfHealing: { skip: true, notes: ["Cure Wounds' 1s and 2s as 3s isn't counted (a small healing gain)."] },
    greaterMarkOfPassage: { skip: true, notes: ["The shared Misty Step has no effect here."] },
    greaterMarkOfScribing: { skip: true, notes: ["No combat effect."] },
    greaterMarkOfShadow: { skip: true, notes: ["The free Invisibility's higher level has no effect here."] },
    outlandsEnvoy: { skip: true, notes: ["Misty Step and Tongues have no effect here."] },
    strixhavenMascot: { skip: true, notes: ["Familiars aren't modelled (D3)."] },
    strixhavenInitiate: { notes: ["The sheet lists its college's cantrips and level 1 spell ({ id, arma: true, source: \"feat\" })."] },
    sharpEye: { skip: true, notes: ["Advantage on Search and Study checks isn't counted in the skills."] },
    arcaneUndertaker: { skip: true, notes: ["The sheet lists its Necromancy cantrip; stabilising has no effect here."] },
    spellSubterfuge: { skip: true, notes: ["Dash and Hide after a spell, and staying invisible while casting, have no effect here."] },
    elementalFamiliar: { skip: true, notes: ["Familiars aren't modelled (D3)."] },
    otherworldlyFamiliar: { skip: true, notes: ["Familiars aren't modelled (D3)."] },
    soothingFamiliar: { skip: true, notes: ["Familiars aren't modelled (D3)."] },
    bomber: { skip: true, notes: ["Thrown vials and long-range throws aren't modelled."] },
    cloyingMists: { skip: true, notes: ["Fog Cloud and the slowing mist have no effect here."] },
    dungeonDelver: { skip: true, notes: ["Traps and secret doors aren't modelled."] },
    linguist: { skip: true, notes: ["Languages and ciphers have no effect here."] },
  });

  // ---------------- Import P, step 3c (Adam, 6 Dec 2026; rulings E1-E10 in OPEN_QUESTIONS.md) ----------------
  const STRIKES = {
    fire: { name: "Fire Strike", dmg: "1d10", type: "fire" },
    cloud: { name: "Cloud Strike", dmg: "1d4", type: "thunder" },
    frost: { name: "Frost Strike", dmg: "1d6", type: "cold" },
    hill: { name: "Hill Strike", dmg: "1d6", save: "str", effect: { prone: true }, turns: 1 },
    stone: { name: "Stone Strike", dmg: "1d6", type: "force" },
    storm: { name: "Storm Strike", dmg: "1d6", type: "lightning", save: "con", effect: { attackDis: true }, turns: 1 },
  };
  const giantDc = "{8 + pb + Math.max(str, con)}";
  const DPR_CLASSES_MAXSLOT = k => (window.DPR_CLASSES && window.DPR_CLASSES.maxSlotOf ? window.DPR_CLASSES.maxSlotOf(k) : 1);
  const robeHd = k => (k.n.wizard + k.n.sorcerer >= k.L / 2 ? 6 : k.n.barbarian >= k.L / 2 ? 12 : k.n.fighter + k.n.paladin + k.n.ranger >= k.L / 2 ? 10 : 8);
  Object.assign(FEATS, {
    // Bigby Presents: Glory of the Giants.
    strikeOfTheGiants: {
      // E1: the sheet's giantStrike (fire by default); once a turn on a melee or thrown weapon hit, PB a long rest.
      step(k, s) {
        if (k.ranged && !k.w.props.includes("thrown")) return;
        const g = STRIKES[k.sheet.giantStrike || "fire"] || STRIKES.fire;
        s.resources.giantStrike = { name: `Strike of the Giants (${g.name})`, max: k.pb, refresh: "long" };
        s.addons.push({ name: g.name, cost: { giantStrike: 1 }, exclusive: "giantStrike",
          components: [Object.assign({ type: "rider", on: "firstHit", dmg: g.dmg, tag: "weapon" }, g.type ? { dmgType: g.type } : {},
            g.save ? { onHit: { id: `giant:${g.name}`, name: g.name, save: g.save, dc: giantDc, effect: g.effect, turns: g.turns } } : {})] });
      },
      notes: ["The sheet's strike (giantStrike: fire by default; cloud, frost, hill, stone, storm). Cloud's invisibility, Frost's speed 0 and Stone's push aren't counted; Hill's Prone and Storm's Disadvantage are."],
    },
    emberOfTheFireGiant: {
      step(k, s) {
        // Searing Ignition: one attack of the Attack action becomes a 15-foot burst, DEX save, 1d8 + PB fire (half on a success), Blinded
        // until the start of its next turn on a failure; PB a long rest, once a turn.
        s.resources.searingIgnition = { name: "Searing Ignition", max: k.pb, refresh: "long" };
        if (s.weaponAttack) {
          const n = Number(s.weaponAttack.count) || 1;
          s.options.push({ name: "Attack, one a Searing Ignition", cost: { searingIgnition: 1 }, components: (n > 1 ? [Object.assign({}, s.weaponAttack, { count: n - 1 })] : []).concat({
            type: "save", ability: "dex", onSave: "half", dc: giantDc, dmg: "1d8+{pb}", dmgType: "fire", area: 2,
            onFail: { id: "searingIgnition", name: "Searing Ignition (blinded)", turns: 1, effect: { attackDis: true, advAll: true } } }) });
        }
      },
      build(k, b, at) { add(b.defence, "resist", { type: "fire", minLevel: at() }); },
    },
    furyOfTheFrostGiant: {
      build(k, b, at) {
        add(b.defence, "resist", { type: "cold", minLevel: at() });
        // Frigid Retaliation: a reaction when a creature within 30 feet hits it: CON save or 1d8 + PB cold (no damage on a success); its speed 0 isn't counted.
        add(b, "reactions", { id: "frigidRetaliation", name: "Frigid Retaliation", kind: "rebuke", dmg: "1d8+{pb}", save: "con", dc: giantDc, noHalf: true, dmgType: "cold", uses: "{pb}", minLevel: at() });
      },
      notes: ["Frigid Retaliation's speed 0 isn't counted."],
    },
    guileOfTheCloudGiant: {
      build(k, b, at) { add(b, "reactions", { id: "cloudyEscape", name: "Cloudy Escape", kind: "halveHit", uses: "{pb}", minLevel: at() }); },
      notes: ["Cloudy Escape: resistance to the hit's damage; the teleport has no effect here."],
    },
    keennessOfTheStoneGiant: {
      step(k, s) {
        // Stone Throw: a bonus action, PB a long rest: a ranged spell attack, 1d10 force, STR save or Prone.
        s.resources.stoneThrow = { name: "Stone Throw", max: k.pb, refresh: "long" };
        s.addons.push({ name: "Stone Throw", cost: { stoneThrow: 1 }, bonusAction: true, components: [{ type: "attack", count: 1, toHit: "{pb + Math.max(str, dex, con)}", dmg: "1d10", dmgType: "force", tag: "stoneThrow" },
          { type: "rider", on: "firstHit", dmg: "0", tag: "stoneThrow", onHit: { id: "stoneThrow", name: "Stone Throw", save: "str", dc: "{8 + pb + Math.max(str, dex, con)}", effect: { prone: true }, turns: 1 } }] });
      },
      notes: ["Cavernous Sight's darkvision counts in the skills."],
    },
    soulOfTheStormGiant: {
      step(k, s) { s.resources.maelstromAura = { name: "Maelstrom Aura", max: k.pb, refresh: "long" }; },
      build(k, b, at) { add(b, "spells", { id: "maelstromAura", minLevel: at() }); b.featureUses = Object.assign({}, b.featureUses, { maelstromAura: { resource: "maelstromAura" } }); },
      notes: ["Maelstrom Aura: attacks against it have Disadvantage until its next turn; its lightning and thunder resistance and the speed-halving aura aren't counted."],
    },
    vigorOfTheHillGiant: {
      build(k, b, at) {
        // Bulwark (E8a): its reaction stops being knocked Prone (a failed save against Prone turned).
        add(b, "rescues", { id: "bulwark", name: "Bulwark", kind: "autoHit", on: ["ownSave"], condOnly: true, conditions: ["prone"], reaction: true, uses: 999, minLevel: at() });
        // Iron Stomach (E8b): CON + PB more HP once a short rest when it spends Hit Dice (the default day has one short rest).
        add(b, "heals", { id: "ironStomach", name: "Iron Stomach", pool: "{con + pb}", betweenOnly: true, targets: "self", minLevel: at() });
      },
      notes: ["Bulwark only against Prone that comes with a save; the forced movement has no effect here. Iron Stomach is counted once a day (one short rest)."],
    },
    runeShaper: { skip: true, notes: ["The sheet lists its rune spells (E9); Comprehend Languages has no effect here."] },
    // Player's Handbook (2014).
    martialAdept: {
      // E2: two manoeuvres (sheet martialAdeptManeuvers; Precision Attack and Trip Attack by default) and one d6 Superiority Die, with any it has.
      step(k, s) {
        const sup = s.resources.superiority;
        if (sup) s.resources.superiority = Object.assign({}, sup, { max: `{${String(sup.max).replace(/^\{|\}$/g, "")} + 1}` });
        else {
          s.resources.superiority = { name: "Superiority dice", max: 1, refresh: "short" };
          s.vars.sd = 6;
          const list = k.sheet.martialAdeptManeuvers || ["precisionAttack", "tripAttack"], dc = "{8 + pb + Math.max(str, dex)}";
          if (list.includes("tripAttack")) s.addons.push({ name: "Trip Attack", cost: { superiority: 1 }, exclusive: "maneuver",
            components: [{ type: "rider", on: "firstHit", dmg: "1d6", onHit: { id: "tripAttack", name: "Trip Attack", save: "str", dc, maxSize: 3, effect: { prone: true } } }] });
          if (list.includes("menacingAttack")) s.addons.push({ name: "Menacing Attack", cost: { superiority: 1 }, exclusive: "maneuver",
            components: [{ type: "rider", on: "firstHit", dmg: "1d6", onHit: { id: "menacingAttack", name: "Menacing Attack", conditions: ["frightened"], save: "wis", dc, turns: 1, effect: { attackDis: true } } }] });   // package AP (AP3): "until the end of your next turn" is one of its turns
        }
      },
      build(k, b, at) {
        const list = k.sheet.martialAdeptManeuvers || ["precisionAttack", "tripAttack"];
        if (list.includes("precisionAttack") && !(b.rescues || []).some(r => r.id === "precisionAttack"))
          add(b, "rescues", { id: "precisionAttack", name: "Precision Attack", kind: "die", amount: 6, on: ["ownAttack"], resource: "superiority", minLevel: at() });
        if (list.includes("riposte") && !(b.reactions || []).some(r => r.id === "riposte"))
          add(b, "reactions", { id: "riposte", name: "Riposte", kind: "attack", trigger: "missed", resource: "superiority", die: 6, minLevel: at() });
      },
      notes: ["Its manoeuvres (sheet martialAdeptManeuvers: Precision Attack and Trip Attack by default; Menacing Attack and Riposte also modelled) and one d6 Superiority Die; a Battle Master adds the die to its own and uses its own manoeuvres."],
    },
    // Eberron: Rising from the Last War.
    revenantBlade: {
      state(k) { if (k.sheet.weapon === "doubleBladedScimitar") k.extraAc = (k.extraAc || 0) + 1; },
      notes: ["With the double-bladed scimitar: + 1 AC and finesse (E3)."],
    },
    // Dragonlance: Shadow of the Dragon Queen.
    squireOfSolamnia: {
      build(k, b, at) {
        // Precise Strike: Advantage on a weapon attack roll, + 1d8 if it hits, PB hits a long rest: taken on an attack that missed.
        add(b, "rescues", { id: "preciseStrike", name: "Precise Strike", kind: "advantage", plusDie: 8, on: ["ownAttack"], uses: "{pb}", minLevel: at() });
      },
      notes: ["Precise Strike is taken on an attack that missed (Advantage then, + 1d8 on the hit), not declared before the roll."],
    },
    knightOfTheCrown: {
      step(k, s) { s.resources.commandingRally = { name: "Commanding Rally", max: k.pb, refresh: "long" }; },
      build(k, b, at) { add(b, "spells", { id: "commandingRally", minLevel: at() }); b.featureUses = Object.assign({}, b.featureUses, { commandingRally: { resource: "commandingRally" } }); },
    },
    knightOfTheRose: {
      step(k, s) { s.resources.bolsteringRally = { name: "Bolstering Rally", max: k.pb, refresh: "long" }; },
      build(k, b, at) { add(b, "spells", { id: "bolsteringRally", minLevel: at() }); b.featureUses = Object.assign({}, b.featureUses, { bolsteringRally: { resource: "bolsteringRally" } }); },
    },
    knightOfTheSword: {
      step(k, s) {
        // Demoralizing Strike: once a turn on a weapon hit, PB a long rest: WIS save or Frightened until the end of its next turn.
        s.resources.demoralizingStrike = { name: "Demoralizing Strike", max: k.pb, refresh: "long" };
        s.addons.push({ name: "Demoralizing Strike", cost: { demoralizingStrike: 1 }, exclusive: "demoralizing",
          components: [{ type: "rider", on: "firstHit", dmg: "0", tag: "weapon", onHit: { id: "demoralizingStrike", conditions: ["frightened"], name: "Demoralizing Strike", save: "wis", dc: "{8 + pb + Math.max(str, dex, con, wis, cha)}", turns: 1, effect: { attackDis: true } } }] });   // package AP (AP3): one of its turns
      },
      notes: ["A successful save's Disadvantage on its next attack isn't counted."],
    },
    initiateOfHighSorcery: { notes: ["The sheet lists its Wizard cantrip and its moon's two level 1 spells ({ id, arma: true, source: \"feat\" }) (E6)."] },
    divinelyFavored: { notes: ["The sheet lists its Cleric cantrip, its alignment spell and Augury ({ id, arma: true, source: \"feat\" }) (E6)."] },
    adeptOfTheBlackRobes: {
      step(k, s) {
        // Life Channel (E7a): when a creature fails its save against its damaging spell, Hit Dice equal to the spell's level added to that
        // creature's damage; up to half its Hit Dice a day. The spell's level is taken as its highest slot's.
        const lvl = Math.max(1, Math.min(9, DPR_CLASSES_MAXSLOT(k))), hd = robeHd(k);
        s.resources.lifeChannel = { name: "Life Channel", max: Math.max(1, Math.floor(k.L / 2 / lvl)), refresh: "long" };
        s.addons.push({ name: "Life Channel", cost: { lifeChannel: 1 }, spellMod: { failExtra: `${lvl}d${hd}` } });
      },
      build(k, b, at) { b.hitDiceSpent = Object.assign({}, b.hitDiceSpent, { lifeChannel: "{Math.floor(level / 2)}" }); },
      notes: ["The sheet lists its level 2 spell (E6). Life Channel's dice only on the creature that fails, the spell taken at its highest slot, up to half its Hit Dice a day (E7a)."],
    },
    adeptOfTheRedRobes: {
      build(k, b, at) { add(b, "rescues", { id: "magicalBalance", name: "Magical Balance", kind: "floor10", on: ["ownAttack"], uses: "{pb}", minLevel: at() }); },
      notes: ["The sheet lists its level 2 spell (E6). Magical Balance on attack rolls as written (E7b); on ability checks it isn't counted in the skills."],
    },
    adeptOfTheWhiteRobes: {
      build(k, b, at) {
        // Protective Ward (E7c): a reaction and a spell slot, the damage to it or a creature within 30 feet reduced by (slot level)d6 + its
        // spellcasting modifier: one entry a slot level, the simulator spending the slot worth it.
        for (let L = 1; L <= 9; L++) add(b, "reactions", { id: `protectiveWard${L}`, name: `Protective Ward (level ${L} slot)`, kind: "interception", self: true, dice: `${L}d6+{Math.max(int, wis, cha)}`, slot: L, range: "party", minLevel: at() });
      },
      notes: ["The sheet lists its level 2 spell (E6). Protective Ward: one choice a slot level, the simulator picking the slot (E7c)."],
    },
    // Eberron: Forge of the Artificer: the Dragonmarks (D1, D2). The open cantrip and level 1 spell are the sheet's ({ id, arma: true, source: "feat" }).
    aberrantDragonmark: {
      build(k, b, at) {
        shortRestFree(b, "aberrantDragonmark");
        // Aberrant Fortitude: a reaction, + 1d4 to a failed CON save, once a long rest.
        add(b, "rescues", { id: "aberrantFortitude", name: "Aberrant Fortitude", kind: "die", amount: 4, on: ["ownSave"], saveAbilities: ["con"], reaction: true, uses: 1, minLevel: at() });
      },
      notes: ["The sheet lists its Sorcerer cantrip and level 1 spell ({ id, arma: true, source: \"feat\", feat: \"aberrantDragonmark\" }): the level 1 spell is free once a short rest, and castable with slots. Aberrant Surge (temporary HP or damage from a Hit Die) isn't counted."],
    },
    greaterAberrantMark: {
      step(k, s) {
        // Mark of Inspiration: when it casts a cantrip, two Hit Dice rolled: one creature within 30 feet takes that much force damage
        // (and it gains that much + CON in temporary HP, below), PB times a long rest.
        s.resources.markInspiration = { name: "Mark of Inspiration", max: k.pb, refresh: "long" };
        s.addons.push({ name: "Mark of Inspiration", cost: { markInspiration: 1 }, withCantrip: true, components: [{ type: "auto", dmg: `2d${hdSize(k)}`, dmgType: "force" }] });
      },
      build(k, b, at) {
        // Improved Fortitude: a d6, back on a short rest.
        const r = (b.rescues || []).find(x => x.id === "aberrantFortitude");
        if (r) Object.assign(r, { amount: 6, shortRest: 1 });
        const d = hdSize(k);
        b.fightTemp = { amount: `{${d + 1} + con}`, perDay: "{pb}", minLevel: at() };
        b.hitDiceSpent = Object.assign({}, b.hitDiceSpent, { markInspiration: "{2 * pb}" });
      },
      notes: ["Mark of Inspiration: on a cantrip turn, two Hit Dice of force damage to one creature, and their total + CON in temporary HP (spread over the day's fights by its PB uses); the dice come out of its Hit Dice for short rests. Taken as two dice every use (the rules let it roll one or two)."],
    },
    potentDragonmark: {
      step(k, s) { s.resources.potentMark = { name: "Potent Dragonmark slot", max: 1, refresh: "short" }; },
      build(k, b, at) { potentMarkSpells(k, b, at); },
      notes: ["The extra slot casts only the Mark's spells (D2), at half its level rounded up (at most 5), back on a short rest."],
    },
    boonOfSiberys: { build(k, b, at) { shortRestFree(b, "boonOfSiberys"); }, notes: ["The sheet lists its chosen spell ({ id, arma: true, source: \"feat\", feat: \"boonOfSiberys\" }): free once a short rest, and castable with slots."] },
    markOfStorm: { build(k, b, at) { add(b.defence, "resist", "lightning"); featSpells(k, b, at, "markOfStorm", ["known"]); }, notes: ["Gust of Wind has no effect here; the Mark's spells are on its list in the builder."] },
    markOfHealing: { build(k, b, at) { featSpells(k, b, at, "markOfHealing", ["daily"]); }, notes: ["Cure Wounds and Lesser Restoration free once a day; the Mark's spells are on its list in the builder."] },
    markOfMaking: { build(k, b, at) { featSpells(k, b, at, "markOfMaking", ["daily"]); }, notes: ["Magic Weapon free once a day; Mending has no effect here."] },
    greaterMarkOfMaking: {
      build(k, b, at) { const r = b.spells.find(x => x.id === "magicWeapon" && x.arma); if (r) r.castLevel = 3; },
      notes: ["The free Magic Weapon at its level 3 version (+2)."],
    },
    markOfSentinel: {
      build(k, b, at) {
        featSpells(k, b, at, "markOfSentinel", ["daily"]);
        // Vigilant Guardian: a reaction, PB a day, takes a hit meant for an ally within 5 feet.
        add(b, "reactions", { id: "vigilantGuardian", name: "Vigilant Guardian", kind: "interception", transfer: true, uses: "{pb}", minLevel: at() });
      },
    },
    greaterMarkOfWarding: { build(k, b, at) { add(b, "rescues", { id: "improvedWarding", name: "Improved Warding", kind: "advantage", on: ["attackOnSelf", "attackOnAlly"], reaction: true, uses: "{pb}", minLevel: at() }); } },
    markOfPassage: { skip: true, notes: ["Misty Step and the speed have no effect here (D8)."] },
    greaterMarkOfStorm: { skip: true, notes: ["The flight has no effect here (D8)."] },
    greaterMarkOfHospitality: {
      build(k, b, at) {
        // Improved Hospitality: once a long rest, each creature of its choice within 30 feet gains PB + the chosen modifier temporary HP:
        // the party, before the first fight of the day (a once-a-day share of the fights, as Aid's morning HP are).
        b.tempHpDay = { name: "Improved Hospitality", amount: `{pb + Math.max(int, wis, cha)}`, targets: 6, minLevel: at() };
      },
      notes: ["Improved Hospitality's temporary HP go to the whole party before the day's first fight; its Exhaustion relief has no effect here."],
    },
    // Arcana Unleashed.
    divinationAdept: {
      build(k, b, at) {
        featSpells(k, b, at, "divinationAdept", ["prepared"]);
        // Prescient Intervention: a reaction, Advantage or Disadvantage on any d20 test it sees, once a long rest.
        add(b, "rescues", { id: "prescientIntervention", name: "Prescient Intervention", kind: "advantage", on: ["ownAttack", "allyAttack", "ownSave", "allySave", "attackOnSelf", "attackOnAlly"], reaction: true, uses: 1, minLevel: at() });
      },
      notes: ["Regaining Prescient Intervention by casting a Divination spell isn't counted."],
    },
    evocationAdept: {
      step(k, s) {
        // Fueled Evocation (D5): up to two Hit Dice on an Evocation spell's damage, up to half its Hit Dice a day (a quarter as uses of two).
        s.resources.fueledEvocation = { name: "Fueled Evocation", max: Math.max(1, Math.floor(k.L / 4)), refresh: "long" };
        const hd = k.n.wizard + k.n.sorcerer >= k.L / 2 ? 6 : 8;
        s.addons.push({ name: "Fueled Evocation", cost: { fueledEvocation: 1 }, spellMod: { flat: `2d${hd}`, school: "V" } });
      },
      build(k, b, at) { featSpells(k, b, at, "evocationAdept", ["prepared"]); b.hitDiceSpent = Object.assign({}, b.hitDiceSpent, { fueledEvocation: "{Math.floor(level / 2)}" }); },
      notes: ["Fueled Evocation, on an Evocation spell only, spends up to half its Hit Dice a day (D5): a quarter of its level in uses of two dice (d6 for a Wizard or Sorcerer, else d8)."],
    },
    conjurationAdept: {
      build(k, b, at) {
        featSpells(k, b, at, "conjurationAdept", ["prepared"]);
        // Persistent Conjuration: + the raised ability's modifier to keep concentration on Conjuration spells (their summons).
        const lib = window.DPR_SPELLS || {}, ab = k.spellAb || "int";
        b.defence.buffConc = Object.assign({}, b.defence.buffConc, Object.fromEntries(Object.keys(lib).filter(id => lib[id].school === "C" && lib[id].dpr && lib[id].dpr.kind === "summon").map(id => [`gen:${id}`, `{level >= ${at()} ? ${ab} : 0}`])));
      },
    },
    transmutationAdept: { build(k, b, at) { featSpells(k, b, at, "transmutationAdept", ["prepared"]); }, notes: ["Magical Augmentation's speed has no effect here (D8)."] },
    arcaneOmens: {
      build(k, b, at) {
        // Helpful Premonition: a reaction, + 1d4 to a failed save of its own or an ally's, PB a long rest.
        add(b, "rescues", { id: "helpfulPremonition", name: "Helpful Premonition", kind: "die", amount: 4, on: ["ownSave", "allySave"], reaction: true, uses: "{pb}", minLevel: at() });
      },
      notes: ["Guidance counts in the skills (the party's Guidance)."],
    },
    arcaneEloquence: { build(k, b, at) { if (!b.spells.some(r => r.id === "viciousMockery")) b.spells.push({ id: "viciousMockery", minLevel: at(), source: "feat", feat: "arcaneEloquence" }); }, notes: ["Smooth Talker's d4 counts in the skills."] },
    arcaneInfiltrator: {
      step(k, s) { s.resources.cunningDiversion = { name: "Cunning Diversion", max: k.pb, refresh: "long" }; },
      build(k, b, at) { dodgeBA(b, at, true); },
      notes: ["Friends has no effect here."],
    },
    arcaneOverload: {
      step(k, s) {
        s.resources.overloadSurge = { name: "Power Surge (Arcane Overload)", max: 1, refresh: "long" };
        s.addons.push({ name: "Power Surge (Arcane Overload)", cost: { overloadSurge: 1 }, spellMod: { flat: "{pb}", school: "V" } });
      },
      build(k, b, at) { if (!b.spells.some(r => r.id === "fireBolt")) b.spells.push({ id: "fireBolt", minLevel: at(), source: "feat", feat: "arcaneOverload" }); },
      notes: ["Power Surge on an Evocation spell only, once a long rest."],
    },
    arcaneSafeguard: { skip: true, notes: ["The Resistance cantrip (a d4 to a save, as a bonus action) and Sheltering Aid aren't counted."] },
    magicConnoisseur: { notes: ["The sheet lists its level 1 and level 2 spells ({ id, arma: true, source: \"feat\" })."] },
    transmutedAnatomy: { build(k, b, at) { add(b, "rescues", { id: "resilientAnatomy", name: "Resilient Anatomy", kind: "die", amount: 4, on: ["ownSave"], saveAbilities: ["con"], reaction: true, uses: "{pb}", minLevel: at() }); }, notes: ["The speed has no effect here."] },
    familiarFriend: { skip: true, notes: ["Familiars aren't modelled (D3)."] },
    warlikeFamiliar: {
      build(k, b, at) {
        spellOnce(b, "battleFamiliar", at());
        // Intercept Attack: the familiar's reaction, + PB AC for a creature within 5 feet of it against a hit (taken on its owner's band, while it's out).
        add(b, "rescues", { id: "interceptAttack", name: "Intercept Attack (familiar)", kind: "subtract", flat: true, amount: "{pb}", on: ["attackOnSelf", "attackOnAlly"], uses: 999, free: true, whileBuff: "gen:battleFamiliar", minLevel: at() });
      },
      notes: ["Intercept Attack: the familiar's own reaction (not its owner's), each round the Battle Familiar is out, on a hit against its owner or an ally."],
    },
    spellResistant: {
      build(k, b, at) {
        // Magical Resilience: Resistance to the sheet's choice (spellResistType: necrotic, psychic, radiant or thunder; necrotic by default).
        add(b.defence, "resist", { type: k.sheet.spellResistType || "necrotic", minLevel: at() });
        add(b, "rescues", { id: "magicResistant", name: "Magic Resistant", kind: "die", amount: 6, on: ["ownSave"], uses: "{pb}", vsCasters: true, minLevel: at() });
      },
      notes: ["Magic Resistant's d6 is taken on saves against creatures that cast spells, at their rate (D7)."],
    },
    boonOfTheIronMind: { build(k, b, at) { b.defence.concentrationBonus = `{level >= ${at()} ? 99 : 0}`; }, notes: ["Damage never breaks its concentration."] },
    boonOfMagicSchoolMastery: { notes: ["The sheet lists its chosen level 1 spell ({ id, atWill: true }) and level 7 or lower spell ({ id, arma: true, source: \"feat\" })."] },
    // Ravenloft: The Horrors Within: Dark Gifts, their drawbacks counted (D4).
    gatheredWhispers: {
      build(k, b, at) { add(b, "rescues", { id: "unearthlyScream", name: "Unearthly Scream", kind: "subtract", flat: true, amount: "{pb}", on: ["attackOnSelf"], reaction: true, uses: "{pb}", minLevel: at() }); darkGift(b, at, "wis"); },
      notes: ["Its drawback (deafened after a natural 1) is taken as a chance of losing its turn, as the other Dark Gifts'."],
    },
    livingShadow: { build(k, b, at) { darkGift(b, at, "wis"); }, notes: ["Lengthened Strike's reach has no effect here (D8); its drawback (Incapacitated after a natural 1) is counted (D4)."] },
    symbioticBeing: {
      build(k, b, at) {
        const hd = k.n.wizard + k.n.sorcerer >= k.L / 2 ? 6 : k.n.barbarian >= k.L / 2 ? 12 : k.n.fighter + k.n.paladin + k.n.ranger >= k.L / 2 ? 10 : 8;
        add(b, "rescues", { id: "sustainedSymbiosis", name: "Sustained Symbiosis", kind: "die", amount: hd, on: ["ownSave"], reaction: true, uses: "{pb}", minLevel: at() });
        darkGift(b, at, "cha");
      },
      notes: ["Its drawback (Charmed after a natural 1) is counted as a chance of losing its turn (D4)."],
    },
    aberrantAnatomy: { build(k, b, at) { darkGift(b, at, "con"); }, notes: ["Perception Expertise counts in the skills; Blindsight has no effect here; its drawback (Stunned after a natural 1) is counted (D4)."] },
    // Astarion's Book of Hungers.
    boonOfLoomingShadows: { build(k, b, at) { dodgeBA(b, at, false); }, notes: ["The Dodge as a bonus action, any turn; the reach has no effect here (D8)."] },
    tirelessReveler: {
      build(k, b, at) {
        // D6: with a Heroic Inspiration giver in the party, one more use each time an ally spends one, PB a rest: taken as + PB Heroic Inspiration a day.
        add(b, "rescues", { id: "tirelessReveler", name: "Tireless Reveler (Heroic Inspiration)", kind: "reroll", on: ["ownAttack", "ownSave"], uses: "{pb}", shortRest: "{pb}", needsPartyInspiration: true, minLevel: at() });
      },
      notes: ["Counted only when someone in the party gives Heroic Inspiration (D6)."],
    },
    vampiresPlaything: {
      build(k, b, at) { add(b, "heals", { id: "decanting", name: "Potion of Healing (Decanting)", pool: 7, betweenOnly: true, targets: "self", minLevel: at() }); },
      notes: ["Timely Retreat (Dash, Disengage) has no effect here (D8)."],
    },
  });
  window.DPR_FEAT_FEATURES = FEATS;
  // ---------------- Import P, step 3f-4 (Adam, 6 Dec 2026, rulings F1-F14): World of Warcraft's species ----------------
  // F1: its Dwarf, Orc and Human are the 2024 ones (no entry of their own); F7: its Goblin is the Goblin already in (same traits).
  const cantrip = (b, id) => { if (!b.spells.some(r => r.id === id)) b.spells.push({ id }); };
  // A lineage's spells: the cantrip, then the level 3 and 5 spells free once a day (and with slots).
  // A spell it already has (a Cleric's Guiding Bolt) gets the free daily cast too, from that level.
  const freeDaily = (b, id, lvl) => { if (lvl < 99) spellOnce(b, id, lvl); };
  const lineage = (b, at, list) => { if (list[0]) cantrip(b, list[0]); if (list[1]) freeDaily(b, list[1], at(3)); if (list[2]) freeDaily(b, list[2], at(5)); };
  Object.assign(SPECIES, {
    "Elf (WoW)": {
      source: "WoW", dataId: "elfWoW",
      choices: { lineage: ["bloodElf", "highElf", "nightElf", "nightborne", "voidElf"] },
      build(k, b, at) {
        add(b.defence, "condAdvantage", "charmed");
        const l = k.species.lineage || "nightborne", wiz = k.species.cantrip || "fireBolt";
        // Blood and High Elves: a Wizard cantrip changed each long rest (the sheet's cantrip, Fire Bolt by default).
        lineage(b, at, { bloodElf: [wiz, null, "arcaneVigor"], highElf: [wiz, null, "mistyStep"], nightElf: [null, null, null], nightborne: ["arcanePulse", "faerieFire", null], voidElf: ["mindSliver", "entropicEmbrace", "mistyStep"] }[l]);
      },
      notes: ["Azeroth Elven Lineages: the cantrip and spells by lineage (Night Elf's Hide and Pass without Trace have no effect here); Fey Ancestry kept."],
    },
    "Gnome (WoW)": {
      source: "WoW", dataId: "gnomeWoW", size: "small",
      build(k, b) { add(b.defence, "advSaves", "int", "wis", "cha"); },
      notes: ["Gnomish Lineage's Mending, Prestidigitation and clockwork devices have no effect here; Gnomish Cunning kept."],
    },
    Dracthyr: { source: "WoW", notes: ["Its wing Shove, gliding, visage and flight have no effect here (F3)."] },
    Draenei: {
      source: "WoW",
      choices: { lineage: ["draenei", "krokul", "lightforged", "manari"] },
      build(k, b, at) {
        const L = { draenei: ["necrotic", "spareTheDying", "healingWord", "prayerOfHealing"], krokul: ["poison", "poisonSpray", "rayOfSickness", "holdPerson"],
          lightforged: ["radiant", "sacredFlame", "guidingBolt", "aid"], manari: ["fire", "fireBolt", "hellishRebuke", "darkness"] }[k.species.lineage || "lightforged"];
        add(b.defence, "resist", L[0]);
        lineage(b, at, L.slice(1));
        // Heroic Presence: Heroic Inspiration on casting a lineage spell, once a short rest: once a rest when its class lists hold a lineage spell
        // (cast with slots too), otherwise its free casts (one from 3, two from 5).
        const onList = (k.sheet.spells || []).some(r => [L[2], L[3]].includes(typeof r === "string" ? r : r.id));
        add(b, "rescues", Object.assign({ id: "heroicPresence", name: "Heroic Presence", kind: "reroll", on: ["ownAttack", "ownSave"], minLevel: at(3) },
          onList ? { uses: 1, shortRest: 1 } : { uses: "{level >= 5 ? 2 : 1}" }));
      },
      notes: ["Heroic Presence: once a short rest when its class can cast a lineage spell with slots, else once for each free cast (one from 3, two from 5)."],
    },
    Earthen: {
      source: "WoW",
      step(k, s) {
        // Azerite Surge: in place of an attack, a 15-foot cone: allies regain d10s (onTurn), enemies DEX save or d10s radiant; PB a day.
        const n = k.L >= 17 ? 4 : k.L >= 11 ? 3 : k.L >= 5 ? 2 : 1, w = s.weaponAttack;
        s.resources.azeriteSurge = { name: "Azerite Surge", max: k.pb, refresh: "long" };
        if (w) s.options.push({ name: "Azerite Surge", cost: { azeriteSurge: 1 }, components: [Object.assign({}, w, { count: "{attacks - 1}" }),
          { type: "save", ability: "dex", dc: "{8 + pb + con}", dmg: `${n}d10`, dmgType: "radiant", onSave: "half", area: 2 }] });
      },
      build(k, b, at) {
        add(b.defence, "resist", "poison");
        add(b.defence, "condAdvantage", "poisoned");
        const n = `{level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1}`;
        add(b, "onTurn", { match: "Azerite Surge", name: "Azerite Surge (healing)", heal: `${n}d10`, healBand: true, minLevel: at(1) });
        b.ownHitDieBonus = (b.ownHitDieBonus || 0) + 1;   // Quiet Contemplation
      },
      notes: ["Azerite Surge's healing on each party member on its line (the cone's allies); its damage on two creatures."],
    },
    Forsaken: {
      source: "WoW",
      step(k, s) {
        // Touch of the Grave: once a long rest, + PB d4 necrotic on a damaging hit, and it regains that much.
        s.resources.touchOfTheGrave = { name: "Touch of the Grave", max: 1, refresh: "long" };
        s.addons.push({ name: "Touch of the Grave", cost: { touchOfTheGrave: 1 }, components: [{ type: "rider", on: "firstHit", dmg: `${k.pb}d4`, dmgType: "necrotic" }] });
      },
      build(k, b, at) {
        add(b.defence, "resist", "necrotic");
        add(b.defence, "condAdvantage", "charmed", "frightened");
        add(b, "selfHeals", { name: "Touch of the Grave", match: "Touch of the Grave", hit: true, amount: "{pb * 2.5}", minLevel: at(1) });
      },
      notes: ["Touch of the Grave on a weapon or spell attack's hit (a save spell's damage not counted)."],
    },
    Haranir: {
      source: "WoW",
      build(k, b, at) { cantrip(b, "thornWhip"); spellOnce(b, "entangle", at(3)); spellOnce(b, "spikeGrowth", at(5)); },
      notes: ["Druidcraft has no effect here; Gift of the World Tree's skills count in the skills."],
    },
    Mechagnome: {
      source: "WoW", size: "small",
      build(k, b, at) {
        add(b.defence, "resist", "poison");
        add(b.defence, "condAdvantage", "paralyzed", "poisoned");
        // Built for Success: + 1d4 to a d20 test after the roll, PB a day.
        add(b, "rescues", { id: "builtForSuccess", name: "Built for Success", kind: "die", amount: 4, on: ["ownAttack", "ownSave"], uses: "{pb}", minLevel: at(1) });   // amount: the die's faces (it read "1d4" as nothing until 7 Dec 2026)
        // Emergency Fail-Safe: a reaction on becoming Bloodied, a Hit Die + CON, once a short rest (the turns it's Bloodied).
        add(b, "selfHeals", { name: "Emergency Fail-Safe", amount: `1d${({ barbarian: 12, fighter: 10, paladin: 10, ranger: 10, sorcerer: 6, wizard: 6 })[k.first] || 8}+{con}`, uses: 3, bloodiedOnly: true, minLevel: at(1) });
        b.hitDiceSpent = Object.assign({}, b.hitDiceSpent, { emergencyFailSafe: 3 });
      },
      notes: ["Emergency Fail-Safe once a short rest (three a day), on its turns while Bloodied."],
    },
    Pandaren: { source: "WoW", build(k, b) { b.ownHitDieBonus = (b.ownHitDieBonus || 0) + 1; }, notes: ["Inner Peace: + 1 a Hit Die at a short rest; Quaking Palm and Bouncy have no effect here."] },
    Tauren: {
      source: "WoW",
      choices: { lineage: ["mulgore", "highmountain", "taunka"] },
      state(k) {
        // Horns: an Unarmed Strike 1d6 + STR (a Monk's die if larger).
        if (k.w.cat === "unarmed" && (!k.monkWeapon || DPR.damageMeans(String(k.dice)).dice < 3.5)) { k.unarmedDice = true; k.dice = "1d6"; }
        if ((k.species.lineage || "mulgore") === "taunka") k.extraAc = (k.extraAc || 0) + 1;
      },
      step(k, s) {
        const l = k.species.lineage || "mulgore", w = s.weaponAttack, dc = "{8 + pb + Math.max(str, con, wis)}";
        // Mulgore War Stomp: in place of an attack, creatures within 5 feet CON save or Stunned until the end of its turn: its later attacks
        // that turn at Advantage on them (taken as half the time: the save failed).
        if (l === "mulgore" && w && !k.ranged) s.options.push({ name: "War Stomp", components: [
          { type: "save", ability: "con", dc, dmg: "0", area: 1, advAfterFail: true },
          Object.assign({}, w, { count: "{attacks - 1}" })] });
        // Highmountain: an action, moving through creatures: STR save, PB + STR damage and Prone (Medium or smaller).
        if (l === "highmountain") s.options.push({ name: "Highmountain charge", components: [{ type: "save", ability: "str", dc, dmg: "{pb + str}", dmgType: "bludgeoning", area: 2, maxSize: 2,
          onFail: { id: "highmountainCharge", name: "Highmountain charge (Prone)", maxSize: 2, effect: { prone: true } } }] });
      },
      build(k, b) { if ((k.species.lineage || "mulgore") === "taunka") add(b.defence, "resist", "cold"); },
      notes: ["War Stomp's Advantage on its later attacks with the target's chance of failing the CON save; the shoves have no effect here."],
    },
    Troll: {
      source: "WoW",
      choices: { lineage: ["amani", "darkspear", "zandalari"] },
      build(k, b, at) {
        b.bloodiedAdv = b.bloodiedAdv || at(1);   // Bloodied Frenzy
        b.maxHitDice = b.maxHitDice || at(1);     // Troll Healing
        // Zandalari: a natural 1 on a d20 test gives Heroic Inspiration (about one a fight).
        // Zandalari: a natural 1 on any d20 test (its attacks over a fight's three rounds and about two saves, 5% each).
        if ((k.species.lineage || "zandalari") === "zandalari") add(b, "rescues", { id: "zandalari", name: "Zandalari (Heroic Inspiration)", kind: "reroll", on: ["ownAttack", "ownSave"], uses: "{dayFights * 0.05 * (3 * attacks + 2)}", minLevel: at(1) });
      },
      notes: ["Zandalari's Heroic Inspiration at its natural 1s' rate (5% of its attack rolls and saves); Amani's Hit Die on Heroic Inspiration and Darkspear have no effect here."],
    },
    Vulpera: {
      source: "WoW", size: "small",
      build(k, b, at) {
        add(b.defence, "resist", "fire");
        // Nose for Trouble: the first damage after initiative − its level: once a fight, its first hit.
        add(b, "reactions", { id: "noseForTrouble", name: "Nose for Trouble", kind: "reduce", dice: "{level}", uses: "{dayFights}", free: true, minLevel: at(1) });
      },
      notes: ["Nose for Trouble once a fight, on its first hit, without using its reaction."],
    },
    Worgen: {
      source: "WoW",
      step(k, s) {
        // Darkflight: PB a day, free at initiative: a fight in its form (its temporary HP: fightTemp; necrotic resistance while in it).
        s.resources.darkflight = { name: "Darkflight", max: k.pb, refresh: "long" };
        s.buffs.push({ id: "darkflight", name: "Darkflight", cost: { darkflight: 1 } });
      },
      build(k, b, at) {
        if (!b.fightTemp) b.fightTemp = { amount: "{2 * pb}", perDay: "{pb}", minLevel: at(1) };
        b.defence.buffResist = Object.assign({}, b.defence.buffResist, { darkflight: [].concat((b.defence.buffResist || {}).darkflight || [], "necrotic") });
      },
      notes: ["Darkflight in PB fights a day from the start (Instinctual Shift); its speed and Reactive Movement have no effect here."],
    },
  });

  // ---------------- Package Q-1 (Adam, 7 Dec 2026; imports/Q_SPECIES_SPELLS_RULINGS.md): the other books' player species ----------------
  // Newest printing of each (A2); traits counted by kind (B1-B7) and the ones with their own shape (C1-C21). Movement, flight, teleports,
  // reach, size, senses and telepathy have no effect here (B7). Every choice is a sheet option; its default is noted.
  // Natural armour (B4): "unarmored" without armour, "better" the higher of it and the armour's, "only" whatever the sheet wears.
  const natArmor = (k, base, mod, how) => { k.naturalAc = { base, mod, how }; };
  // Natural weapons (B5): the Unarmed Strike's die, for sheets that fight unarmed (a Monk's die if larger), as the Tauren's Horns.
  const natWeapon = (k, die) => { if (k.w.cat === "unarmed" && (!k.monkWeapon || DPR.damageMeans(String(k.dice)).dice < (die + 1) / 2)) { k.unarmedDice = true; k.dice = `1d${die}`; } };
  // A species' own uses of a simulator feature entry (sim/spells.js), paid from its pool.
  const feature = (b, at, id, resource, lvl = 1) => { add(b, "spells", { id, minLevel: at(lvl) }); b.featureUses = Object.assign({}, b.featureUses, { [id]: { resource } }); };
  const firstDie = k => ({ barbarian: 12, fighter: 10, paladin: 10, ranger: 10, sorcerer: 6, wizard: 6 })[k.first] || 8;
  const breath = (k, s, type, area) => {
    s.resources.breath = { name: "Breath Weapon", max: k.pb, refresh: "long" };
    const dice = k.L >= 17 ? 4 : k.L >= 11 ? 3 : k.L >= 5 ? 2 : 1, rest = k.attacks > 1 ? window.DPR_CLASSES.weaponParts(k, { count: k.attacks - 1 }) : [];
    s.options.push({ name: `Breath Weapon + ${k.w.name}`, cost: { breath: 1 }, components: rest.concat({ type: "save", ability: "dex", onSave: "half", dc: "{8 + pb + con}", dmg: `${dice}d10`, dmgType: type, area }) });
  };
  // C17's next attack: + the bite's damage (2.5 + CON) on its roll, at the bite's chance of hitting (taken as 0.65).
  const plusHit = (toHit, extra) => (typeof toHit === "string" && /^\{.*\}$/.test(toHit) ? `{(${toHit.slice(1, -1)}) + ${extra}}` : `{${toHit || 0} + ${extra}}`);
  Object.assign(SPECIES, {
    // ---- Astral Adventurer's Guide ----
    "Astral Elf": {
      source: "AAG", choices: { cantrip: ["sacredFlame", "light", "dancingLights"] },
      build(k, b) { add(b.defence, "condAdvantage", "charmed"); cantrip(b, k.species.cantrip || "sacredFlame"); },
      notes: ["Astral Fire's cantrip (Sacred Flame by default); Starlight Step's teleport and Astral Trance have no effect here."],
    },
    Autognome: {
      source: "AAG", size: "small",
      state(k) { natArmor(k, 13, "dex", "unarmored"); },
      build(k, b, at) {
        b.creatureType = "construct";
        add(b.defence, "resist", "poison"); add(b.defence, "condAdvantage", "paralyzed", "poisoned");
        add(b, "rescues", { id: "builtForSuccess", name: "Built for Success", kind: "die", amount: 4, on: ["ownAttack", "ownSave"], uses: "{pb}", minLevel: at(1) });
      },
      notes: ["Armored Casing 13 + DEX without armour; Built for Success as the Mechagnome's (C3). Healing Machine and its tools have no effect here."],
    },
    Giff: {
      source: "AAG",
      step(k, s) {
        s.resources.astralSpark = { name: "Astral Spark", max: k.pb, refresh: "long" };
        s.addons.push({ name: "Astral Spark", cost: { astralSpark: 1 }, exclusive: "astralSpark", components: [{ type: "rider", on: "firstHit", dmg: "{pb}", dmgType: "force", tag: "weapon" }] });
      },
      build(k, b) { add(b.defence, "advSaves", "str"); },
      notes: ["Astral Spark: + PB force on a weapon hit, PB a day (C1). Firearms Mastery has no effect here (no firearms on the sheets)."],
    },
    Hadozee: {
      source: "AAG",
      build(k, b, at) { add(b, "reactions", { id: "hadozeeDodge", name: "Hadozee Dodge", kind: "reduce", dice: "1d6+{pb}", uses: "{pb}", minLevel: at(1) }); },
      notes: ["Hadozee Dodge: its reaction takes 1d6 + PB off a hit, PB a day (C2). Glide and Dexterous Feet have no effect here."],
    },
    Plasmoid: {
      source: "AAG",
      build(k, b) { b.creatureType = "ooze"; add(b.defence, "resist", "acid", "poison"); add(b.defence, "condAdvantage", "poisoned"); },
      notes: ["Amorphous, Shape Self and Hold Breath have no effect here."],
    },
    "Thri-kreen": {
      source: "AAG",
      state(k) { natArmor(k, 13, "dex", "unarmored"); },
      build(k, b) { b.creatureType = "monstrosity"; },
      notes: ["Chameleon Carapace 13 + DEX without armour; its camouflage, Secondary Arms and telepathy have no effect here."],
    },
    // ---- Acquisitions Incorporated, Dragonlance ----
    Verdan: {
      source: "AI", size: "small",
      build(k, b) {
        add(b.defence, "advSaves", "wis", "cha");
        // Black Blood Healing: 1s and 2s on Hit Dice rerolled (C19): the die's mean rises from (d + 1) / 2 to (3 + ... + d + 2 (d + 1) / 2) / d.
        const d = firstDie(k), up = (2 * (d + 1) / 2 + (d * (d + 1) / 2 - 3)) / d - (d + 1) / 2;
        b.ownHitDieBonus = (b.ownHitDieBonus || 0) + up;
      },
      notes: ["Black Blood Healing on its first class's Hit Die; it becomes Medium at 5 (no effect here); telepathy has no effect here."],
    },
    Kender: {
      source: "DSotDQ", size: "small",
      step(k, s) { s.resources.kenderTaunt = { name: "Taunt", max: k.pb, refresh: "long" }; },
      build(k, b, at) { add(b.defence, "condAdvantage", "frightened"); feature(b, at, "kenderTaunt", "kenderTaunt"); },
      notes: ["Taunt as Goad (C7), PB a day; Fearless's once-a-day success counted as its Advantage only."],
    },
    // ---- Eberron: Forge of the Artificer ----
    Changeling: { source: "EFA", notes: ["Shape-Shifter has no effect here; its skills count in the skills."] },
    Kalashtar: { source: "EFA", build(k, b) { add(b.defence, "advSaves", "wis", "cha"); add(b.defence, "resist", "psychic"); }, notes: ["Mind Link has no effect here."] },
    Khoravar: {
      source: "EFA", choices: { cantrip: ["fireBolt", "sacredFlame", "tollTheDead", "thornWhip", "rayOfFrost", "friends"] },
      build(k, b) { add(b.defence, "condAdvantage", "charmed"); cantrip(b, k.species.cantrip || "fireBolt"); },
      notes: ["Fey Gift's cantrip a sheet choice (Fire Bolt by default, to check against the guides); Lethargy Resilience has no effect here (C21)."],
    },
    Warforged: {
      source: "EFA",
      state(k) { k.extraAc = (k.extraAc || 0) + 1; },
      build(k, b) { add(b.defence, "resist", "poison"); add(b.defence, "condAdvantage", "poisoned"); },
      notes: ["Integrated Protection + 1 AC; Sentry's Rest and Tireless have no effect here."],
    },
    // ---- Fizban's Treasury of Dragons (C15) ----
    "Dragonborn (Chromatic)": {
      source: "FTD", choices: { ancestry: ["acid", "cold", "fire", "lightning", "poison"] },
      step(k, s) {
        const t = k.species.ancestry || "fire";
        breath(k, s, t, 1);
        if (k.L >= 5) { s.resources.chromaticWarding = { name: "Chromatic Warding", max: 1, refresh: "long" }; s.buffs.push({ id: "chromaticWarding", name: "Chromatic Warding", cost: { chromaticWarding: 1 } }); }
      },
      build(k, b) { const t = k.species.ancestry || "fire"; add(b.defence, "resist", t); b.defence.buffImmune = Object.assign({}, b.defence.buffImmune, { chromaticWarding: [t] }); },
      notes: ["Breath Weapon (30-foot line) replaces one attack, PB a day; Chromatic Warding's immunity in one fight a day from 5 (taken as at the fight's start, its action not charged)."],
    },
    "Dragonborn (Gem)": {
      source: "FTD", choices: { ancestry: ["force", "necrotic", "psychic", "radiant", "thunder"] },
      step(k, s) { breath(k, s, k.species.ancestry || "force", 1); },
      build(k, b) { add(b.defence, "resist", k.species.ancestry || "force"); },
      notes: ["Breath Weapon (15-foot cone) replaces one attack, PB a day. Gem Flight and Psionic Mind have no effect here."],
    },
    "Dragonborn (Metallic)": {
      source: "FTD", choices: { ancestry: ["acid", "cold", "fire", "lightning"], breath2: ["enervating", "repulsion"] },
      step(k, s) {
        breath(k, s, k.species.ancestry || "fire", 1);
        if (k.L < 5) return;
        // Metallic Breath Weapon: a second breath once a long rest, in place of an attack: Enervating (CON save or Incapacitated until its next
        // turn) by default, or Repulsion (STR save or pushed and Prone).
        s.resources.metallicBreath = { name: "Metallic Breath Weapon", max: 1, refresh: "long" };
        const rest = k.attacks > 1 ? window.DPR_CLASSES.weaponParts(k, { count: k.attacks - 1 }) : [], rep = k.species.breath2 === "repulsion";
        s.options.push({ name: `${rep ? "Repulsion" : "Enervating"} Breath + ${k.w.name}`, cost: { metallicBreath: 1 }, components: rest.concat({ type: "save", ability: rep ? "str" : "con", dc: "{8 + pb + con}", dmg: "0", area: 1,
          onFail: rep ? { id: "repulsionBreath", name: "Repulsion Breath", turns: 1, effect: { prone: true, pushed: 20 } } : { id: "enervatingBreath", name: "Enervating Breath", turns: 1, effect: { loseTurn: true } } }) });
      },
      build(k, b) { add(b.defence, "resist", k.species.ancestry || "fire"); },
      notes: ["Breath Weapon (15-foot cone) replaces one attack, PB a day; the second breath at 5 once a day (Enervating by default, a sheet choice)."],
    },
    // ---- Ravnica, Theros, Locathah Rising, One Grung Above ----
    Loxodon: {
      source: "GGR",
      state(k) { natArmor(k, 12, "con", "better"); },
      build(k, b) { add(b.defence, "condAdvantage", "charmed", "frightened"); },
      notes: ["Natural Armor 12 + CON when better than its armour; Trunk and Keen Smell have no effect here."],
    },
    "Simic Hybrid": {
      source: "GGR", choices: { enhancement1: ["mantaGlide", "nimbleClimber", "underwaterAdaptation"], enhancement5: ["carapace", "acidSpit", "grapplingAppendages", "mantaGlide", "nimbleClimber", "underwaterAdaptation"] },
      state(k) {
        const e = k.species.enhancement5 || "carapace";
        if (k.L >= 5 && e === "carapace" && k.armorType !== "heavy") k.extraAc = (k.extraAc || 0) + 1;
        if (k.L >= 5 && e === "grapplingAppendages") natWeapon(k, 6);
      },
      step(k, s) {
        if (k.L < 5 || (k.species.enhancement5 || "carapace") !== "acidSpit") return;
        // Acid Spit: an action, DEX save, 2d10 acid (+ 1d10 at 11 and 17), CON modifier times a long rest.
        s.resources.acidSpit = { name: "Acid Spit", max: Math.max(1, k.m.con), refresh: "long" };
        s.options.push({ name: "Acid Spit", cost: { acidSpit: 1 }, components: [{ type: "save", ability: "dex", dc: "{8 + pb + con}", dmg: `${k.L >= 17 ? 4 : k.L >= 11 ? 3 : 2}d10`, dmgType: "acid" }] });
      },
      notes: ["Animal Enhancement: both picks sheet options (C18); Carapace at 5 by default (+ 1 AC without heavy armour); Acid Spit an action when picked; gliding, climbing and swimming have no effect here."],
    },
    Vedalken: { source: "GGR", build(k, b) { add(b.defence, "advSaves", "int", "wis", "cha"); }, notes: ["Tireless Precision's d4 on checks and Partially Amphibious have no effect here."] },
    Leonin: {
      source: "MOT",
      state(k) { natWeapon(k, 4); },
      step(k, s) { s.resources.dauntingRoar = { name: "Daunting Roar", max: 1, refresh: "short" }; },
      build(k, b, at) { feature(b, at, "dauntingRoar", "dauntingRoar"); },
      notes: ["Daunting Roar on the creatures next to it, once a short rest (C8); Claws 1d4 for unarmed sheets; its speed has no effect here."],
    },
    Locathah: {
      source: "LR",
      state(k) { natArmor(k, 12, "dex", "better"); },
      build(k, b) { add(b.defence, "condAdvantage", "charmed", "frightened", "paralyzed", "poisoned", "stunned"); },
      notes: ["Natural Armor 12 + DEX when better; Leviathan Will's sleep and Limited Amphibiousness have no effect here."],
    },
    Grung: {
      source: "OGA", size: "small",
      build(k, b) { add(b.defence, "immune", "poison"); const ic = b.defence.immuneConditions = Object.assign({}, b.defence.immuneConditions); ic.always = [].concat(ic.always || [], "poisoned"); },
      notes: ["Poison immunity; Poisonous Skin, Standing Leap and Water Dependency have no effect here."],
    },
    // ---- Monsters of the Multiverse ----
    Aarakocra: { source: "MPMM", state(k) { natWeapon(k, 6); }, notes: ["Talons 1d6 for unarmed sheets; flight and Wind Caller's Gust of Wind have no effect here."] },
    Bugbear: {
      source: "MPMM",
      step(k, s) {
        // Surprise Attack (C9): round 1 only, against the creatures that haven't acted yet: half of them.
        const r1 = s.round1 || {};
        s.round1 = Object.assign({}, r1, { buffs: (r1.buffs || []).concat({ buff: { id: "surpriseAttack", name: "Surprise Attack", riders: [{ on: "firstHit", dmg: "2d6" }] }, share: 0.5 }) });
      },
      build(k, b) { add(b.defence, "condAdvantage", "charmed"); },
      notes: ["Surprise Attack in round 1, on the half of the creatures it acts before (C9). Long-Limbed's reach and Sneaky have no effect here."],
    },
    Centaur: {
      source: "MPMM",
      state(k) { natWeapon(k, 6); },
      step(k, s) {
        if (!melee(k)) return;
        // Charge (C10): as Charger, once in round 1 for melee characters: the hoof attack taken as + 1d6 + STR on its first hit.
        const r1 = s.round1 || {};
        s.round1 = Object.assign({}, r1, { buffs: (r1.buffs || []).concat({ buff: { id: "centaurCharge", name: "Charge", riders: [{ on: "firstHit", dmg: "1d6+{str}", tag: "weapon" }] }, share: 1 }) });
      },
      build(k, b) { b.creatureType = "fey"; },
      notes: ["Charge once in round 1 (its hoof attack taken as landing with its first hit, its bonus action not charged). Equine Build has no effect here."],
    },
    "Deep Gnome": {
      source: "MPMM", size: "small",
      build(k, b, at) { b.defence.spellResist = { minLevel: at(1), abilities: ["int", "wis", "cha"] }; },
      notes: ["Gnomish Magic Resistance on INT, WIS and CHA saves against creatures' spells (B3); Gift of the Svirfneblin and Camouflage have no effect here."],
    },
    Duergar: {
      source: "MPMM",
      build(k, b, at) { add(b.defence, "resist", "poison"); add(b.defence, "condAdvantage", "poisoned", "charmed", "stunned"); spellOnce(b, "enlargeReduce", at(3)); },
      notes: ["Duergar Magic's Enlarge free once a day from 3; its Invisibility has no effect here."],
    },
    Eladrin: {
      source: "MPMM", choices: { season: ["summer", "winter", "autumn", "spring"] },
      step(k, s) {
        s.resources.feyStep = { name: "Fey Step", max: k.pb, refresh: "long" };
        // Summer (C13): fire damage equal to its spellcasting modifier to each creature within 5 feet of where it appears.
        if (k.L >= 3 && (k.species.season || "summer") === "summer")
          s.addons.push({ name: "Fey Step (Summer)", cost: { feyStep: 1 }, bonusAction: true, components: [{ type: "auto", dmg: "{Math.max(1, int, wis, cha)}", dmgType: "fire" }, { type: "auto", others: 1, dmg: "{Math.max(1, int, wis, cha)}", dmgType: "fire" }] });
      },
      build(k, b, at) {
        add(b.defence, "condAdvantage", "charmed");
        if (k.species.season === "winter") feature(b, at, "feyStepWinter", "feyStep", 3);
      },
      notes: ["Fey Step's season a sheet choice: Summer (fire on the creatures next to it, by default) or Winter (one creature Frightened) from 3, PB a day; the teleport, Autumn and Spring have no effect here."],
    },
    Fairy: {
      source: "MPMM", size: "small",
      build(k, b, at) { b.creatureType = "fey"; spellOnce(b, "faerieFire", at(3)); spellOnce(b, "enlargeReduce", at(5)); },
      notes: ["Fairy Magic's Faerie Fire (3) and Enlarge/Reduce (5) free once a day; flight and Druidcraft have no effect here."],
    },
    Firbolg: {
      source: "MPMM",
      step(k, s) {
        // Hidden Step (C12): a bonus action, PB a day: invisible until it attacks: Advantage on its next attack.
        s.resources.hiddenStep = { name: "Hidden Step", max: k.pb, refresh: "long" };
        const W = window.DPR_CLASSES.weaponParts, rest = k.attacks > 1 ? W(k, { count: k.attacks - 1 }) : [];
        s.options.push({ name: `Hidden Step + ${k.w.name}`, cost: { hiddenStep: 1 }, bonusAction: true, components: W(k, { count: 1, roll: "adv" }).concat(rest) });
      },
      notes: ["Hidden Step: Advantage on the turn's first weapon attack, PB a day (C12); Firbolg Magic and Speech of Beast and Leaf have no effect here."],
    },
    Genasi: {
      source: "MPMM", choices: { element: ["fire", "air", "earth", "water"] },
      step(k, s) {
        // Earth: Blade Ward as a bonus action, PB a day (C20).
        if ((k.species.element || "fire") === "earth") s.resources.earthWard = { name: "Blade Ward (Earth Genasi)", max: k.pb, refresh: "long" };
      },
      build(k, b, at) {
        const e = k.species.element || "fire";
        if (e === "fire") add(b.defence, "resist", "fire");
        if (e === "air") add(b.defence, "resist", "lightning");
        if (e === "water") add(b.defence, "resist", "acid");
        lineage(b, at, { fire: ["produceFlame", "burningHands", "flameBlade"], air: ["shockingGrasp", null, null], earth: [null, null, null], water: ["acidSplash", null, null] }[e]);
        if (e === "earth") { cantrip(b, "bladeWard"); feature(b, at, "earthBladeWard", "earthWard"); }
      },
      notes: ["Its lineage a sheet choice (Fire by default, C20): resistance and spells; Air's Feather Fall and Levitate, Earth's Pass without Trace and Water's spells have no effect here."],
    },
    Githyanki: { source: "MPMM", build(k, b) { add(b.defence, "resist", "psychic"); }, notes: ["Githyanki Psionics (Mage Hand, Jump, Misty Step) and Astral Knowledge have no effect here."] },
    Githzerai: {
      source: "MPMM",
      build(k, b, at) { add(b.defence, "resist", "psychic"); add(b.defence, "condAdvantage", "charmed", "frightened"); spellOnce(b, "shield", at(3)); },
      notes: ["Githzerai Psionics' Shield free once a day from 3 (then with slots); Mage Hand and Detect Thoughts have no effect here."],
    },
    Harengon: {
      source: "MPMM",
      build(k, b, at) {
        b.defence.initPlus = "{pb}";   // Hare-Trigger (C14)
        add(b, "rescues", { id: "luckyFootwork", name: "Lucky Footwork", kind: "die", amount: 4, on: ["ownSave"], saveAbilities: ["dex"], reaction: true, uses: 999, minLevel: at(1) });
      },
      notes: ["Hare-Trigger + PB initiative; Lucky Footwork a reaction d4 on failed DEX saves (C14); Rabbit Hop has no effect here."],
    },
    Hobgoblin: {
      source: "MPMM",
      build(k, b, at) {
        add(b.defence, "condAdvantage", "charmed");
        // Fey Gift (C4): Help as a bonus action, PB a day, with Spite or Hospitality from 3; Fortune from the Many: + 3 on a miss or failed save.
        b.helps = (b.helps || []).concat({ id: "feyGift", name: "Fey Gift (Help + Spite)", uses: "{pb}", spite: true, minLevel: at(1) }, { id: "feyGiftHospitality", name: "Fey Gift (Help + Hospitality)", pool: "feyGift", tempHp: "1d6+{pb}", minLevel: at(3) });
        add(b, "rescues", { id: "fortune", name: "Fortune from the Many", uses: "{pb}", kind: "bonus", amount: 3, on: ["ownAttack", "ownSave"], minLevel: at(1) });
      },
      notes: ["Fortune from the Many as + 3 (its allies in sight, at most 3); Fey Gift's Help as a bonus action with Spite or Hospitality (C4)."],
    },
    Kenku: { source: "MPMM", notes: ["Kenku Recall's Advantage on checks and Mimicry have no effect here."] },
    Kobold: {
      source: "MPMM", size: "small", choices: { legacy: ["draconicSorcery", "craftiness", "defiance"] },
      step(k, s) { s.resources.draconicCry = { name: "Draconic Cry", max: k.pb, refresh: "long" }; },
      build(k, b, at) {
        feature(b, at, "draconicCry", "draconicCry");
        if ((k.species.legacy || "draconicSorcery") === "draconicSorcery") cantrip(b, k.species.cantrip || "fireBolt");
        if (k.species.legacy === "defiance") add(b.defence, "condAdvantage", "frightened");
      },
      notes: ["Draconic Cry: the party's attacks on the creatures next to it at Advantage for a round, PB a day (C5); Kobold Legacy a sheet choice (Draconic Sorcery's cantrip, Fire Bolt by default)."],
    },
    Lizardfolk: {
      source: "MPMM",
      state(k) { natWeapon(k, 6); natArmor(k, 13, "dex", "better"); },
      step(k, s) {
        // Hungry Jaws (C11): a bonus-action Bite, PB temporary HP on a hit, PB a day.
        s.resources.jaws = { name: "Hungry Jaws", max: k.pb, refresh: "long" };
        s.addons.push({ name: "Hungry Jaws", cost: { jaws: 1 }, bonusAction: true, components: [{ type: "attack", toHit: "{pb + str}", dmg: "1d6+{str}", tag: "weapon", dmgType: "slashing" }] });
      },
      build(k, b) { if (!b.tempOnTurn) b.tempOnTurn = { match: "Hungry Jaws", amount: "{pb}" }; },
      notes: ["Bite 1d6 for unarmed sheets; Natural Armor 13 + DEX when better; Hungry Jaws a bonus-action bite with PB temporary HP, PB a day (C11)."],
    },
    Minotaur: { source: "MPMM", state(k) { natWeapon(k, 6); }, notes: ["Horns 1d6 for unarmed sheets; Goring Rush and Hammering Horns' push have no effect here."] },
    Satyr: {
      source: "MPMM",
      state(k) { natWeapon(k, 6); },
      build(k, b, at) { b.creatureType = "fey"; b.defence.spellResist = { minLevel: at(1) }; },
      notes: ["Magic Resistance on saves against creatures' spells (B3); Ram 1d6 for unarmed sheets; Mirthful Leaps has no effect here."],
    },
    "Sea Elf": { source: "MPMM", build(k, b) { add(b.defence, "resist", "cold"); add(b.defence, "condAdvantage", "charmed"); }, notes: ["Swimming, Friend of the Sea and Trance have no effect here."] },
    Tabaxi: { source: "MPMM", state(k) { natWeapon(k, 6); }, notes: ["Cat's Claws 1d6 for unarmed sheets; Feline Agility and climbing have no effect here."] },
    Tortle: {
      source: "MPMM",
      state(k) { natArmor(k, 17, null, "only"); natWeapon(k, 6); },
      notes: ["Natural Armor 17 whatever the sheet wears (a shield adds); Claws 1d6 for unarmed sheets; Shell Defense has no effect here."],
    },
    Triton: { source: "MPMM", build(k, b) { add(b.defence, "resist", "cold"); }, notes: ["Control Air and Water's spells and its swimming have no effect here."] },
    "Yuan-Ti": {
      source: "MPMM",
      build(k, b, at) { add(b.defence, "resist", "poison"); add(b.defence, "condAdvantage", "poisoned"); b.defence.spellResist = { minLevel: at(1) }; cantrip(b, "poisonSpray"); spellOnce(b, "suggestion", at(3)); },
      notes: ["Magic Resistance on saves against creatures' spells (B3); Poison Spray; Suggestion free once a day from 3."],
    },
    // ---- 2014 Player's Handbook (B1), Tasha's ----
    "Half-Elf": { source: "PHB", build(k, b) { add(b.defence, "condAdvantage", "charmed"); }, notes: ["2014 rules. Skill Versatility counts in the skills."] },
    "Half-Orc": {
      source: "PHB",
      weapon(k, comps) { if (!k.ranged && k.dice) comps[0].critExtra = (comps[0].critExtra || 0) + dieMean(k.dice) / Number(String(k.dice).split("d")[0] || 1); },
      build(k, b, at) { if (!b.relentless) b.relentless = { from: at(1), hp: 1, uses: 1, name: "Relentless Endurance" }; },
      notes: ["2014 rules. Relentless Endurance as the Orc's; Savage Attacks: one more weapon die on a melee crit (C16)."],
    },
    "Custom Lineage": { source: "TCE", notes: ["Its feat is the sheet's Origin feat; Darkvision or a skill counts in the skills."] },
    // ---- Ravenloft: The Horrors Within ----
    Dhampir: {
      source: "RHW",
      step(k, s) {
        // Vampiric Bite (C17, revised): in place of one attack, 1d4 + CON piercing; PB times a day it empowers itself: its heal (on Bloodied
        // turns, selfHeals) or + its damage on the turn's next attack roll (at the bite's chance of hitting).
        s.resources.vampiricBite = { name: "Vampiric Bite", max: k.pb, refresh: "long" };
        const W = window.DPR_CLASSES.weaponParts, ab = k.monkWeapon ? "Math.max(str, dex)" : "str";
        const bite = { type: "attack", count: 1, toHit: `{pb + ${ab}}`, dmg: "1d4+{con}", dmgType: "piercing", tag: "weapon" };
        const next = k.attacks > 1 ? W(k, { count: 1 }).map(c => Object.assign({}, c, { toHit: plusHit(c.toHit, "0.65 * (2.5 + con)") })) : [];
        const rest = k.attacks > 2 ? W(k, { count: k.attacks - 2 }) : [];
        s.options.push({ name: `Vampiric Bite + ${k.w.name}`, cost: { vampiricBite: 1 }, components: [bite].concat(next, rest) });
      },
      build(k, b, at) {
        add(b.defence, "resist", "necrotic");
        add(b, "selfHeals", { name: "Vampiric Bite", match: "Vampiric Bite", hit: true, amount: "{2.5 + con}", bloodiedOnly: true, minLevel: at(1) });
      },
      notes: ["Vampiric Bite in place of an attack, PB a day (C17): on its Bloodied turns it heals the bite's damage, otherwise the bite's damage goes on its next attack roll (both are counted on a Bloodied turn, a small overcount); Constructs and Undead aren't told apart. Spider Climb has no effect here."],
    },
    Hexblood: {
      source: "RHW",
      build(k, b, at) { spellOnce(b, "hex", at(1)); },
      notes: ["Hex free once a day; Eerie Token and Disguise Self have no effect here."],
    },
    Lupin: {
      source: "RHW",
      step(k, s) { s.resources.lupinHowl = { name: "Howl", max: k.pb, refresh: "long" }; },
      build(k, b, at) { feature(b, at, "lupinHowl", "lupinHowl"); },
      notes: ["Howl on the creatures near it, PB a day (C6); Feral Pounce's shove has no effect here."],
    },
    Reborn: {
      source: "RHW", choices: { resist: ["necrotic", "cold", "poison"] },
      build(k, b) { add(b.defence, "resist", k.species.resist || "necrotic"); },
      notes: ["Strange Endurance a sheet choice (necrotic by default); death saves and Knowledge from a Past Life have no effect here (C21)."],
    },
    Owlin: { source: "SCC", notes: ["Flight and Silent Feathers have no effect here."] },
    // ---- Lorwyn: First Light (A5): its copies with their changes ----
    Rimekin: {
      source: "LFL",
      build(k, b, at) { add(b.defence, "resist", "cold"); lineage(b, at, ["rayOfFrost", "iceKnife", "flameBlade"]); },
      notes: ["Cold Fire Magic: Ray of Frost, Ice Knife (3) and Flame Blade (5) free once a day."],
    },
    "Lorwyn Changeling": { source: "LFL", notes: ["Shape Self and Unpredictable Movement have no effect here."] },
  });
  // Lorwyn's copies: Boggart is the Goblin, Faerie the Fairy, Kithkin the Halfling; Flamekin the Genasi with fire resistance and Reach to the Blaze.
  SPECIES.Boggart = Object.assign({}, SPECIES.Goblin, { source: "LFL" });
  SPECIES.Faerie = Object.assign({}, SPECIES.Fairy, { source: "LFL" });
  SPECIES.Kithkin = Object.assign({}, SPECIES.Halfling, { source: "LFL", size: "small" });
  SPECIES.Flamekin = { source: "LFL", build(k, b, at) { add(b.defence, "resist", "fire"); lineage(b, at, ["produceFlame", "burningHands", "flameBlade"]); }, notes: ["The Genasi with Fire Resistance and Reach to the Blaze (Produce Flame; Burning Hands at 3, Flame Blade at 5)."] };

  window.DPR_SPECIES_FEATURES = SPECIES;
})();
