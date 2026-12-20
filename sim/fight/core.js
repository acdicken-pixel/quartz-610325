// Engine A: expected-value party fight, turn by turn.
//
//   SIM.run(cfg) -> { rows, chars, encounter, decisions, ... }
//
// The party's damage comes from the DPR engine (window.DPR.simulateLevel), priced against the
// encounter's own bestiary monsters. Interactions between characters (Bless, Bardic Inspiration,
// a Prone or Paralyzed target, losing concentration) are handled by pricing a few variants of
// each character's plan and mixing them each turn by the chance the effect is in play.
//
// Spells from sim/spells.js are chosen automatically: on a caster's turn the fight is copied and
// played out to the end of the window once per option (each castable spell, or the usual damage
// turn), and the option that leaves the party best off is taken (see choiceWeights).
//
// Enemy damage follows the handover formula:
//   T[c] = Σ_e a_e · w_ec · D_e · [ f·hit(c) + (1−f)·(fail(c) + ½(1 − fail(c))) ] · typeFactor(c) − reduction
// with hit(c) adjusted for Sap, Lucky, Shield, Uncanny Dodge and Slow, and D_e reduced by the
// chance the creature has lost its turn.
// Every rule and default is listed, with its source, in sim/assumptions.js.
//
// The fight engine: settings, the characters as the fight sees them, and the rescues each one brings.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.SIM._fight.
(function () {
  "use strict";
  const E = window.SIM._fight = window.SIM._fight || { link: [] };

  const SIM = window.SIM, A = SIM.A;
  const ABILS = ["str", "dex", "con", "int", "wis", "cha"];
  const ROW = { ac: 0, str: 1, dex: 2, con: 3, int: 4, wis: 5, cha: 6, mr: 7, type: 15, frightImmune: 17, condImmune: 19, fly: 20 };   // fly: package AP23 (Q3)   // frightImmune: package 4a
  // Package AO (AO7): the conditions of the monster rows' condImmune bitmask, in order (tools/build_assumptions.py CONDITIONS).
  const COND_BITS = ["blinded", "charmed", "deafened", "exhaustion", "frightened", "grappled", "incapacitated", "invisible", "paralyzed", "petrified", "poisoned", "prone", "restrained", "stunned", "unconscious"];
  // Immune to the effect: to every condition it's made of (Hypnotic Pattern: Charmed). A row without the column: none.
  // Package AP (AP13, 19 Dec 2026): the conditions an effect makes. Its own list (conditions; a Wild Shape rider's conds), else read off
  // the flags that are one condition only (Prone, Restrained, Poisoned); none for the rest (Disadvantage or a lost turn can come from
  // several conditions: those name theirs, tests.html checks they do).
  function conditionsOf(spec) {
    if (!spec) return null;
    if (spec.conditions !== undefined) return spec.conditions;
    if (spec.conds) return spec.conds;
    const ef = spec.effect || {}, out = [];
    if (ef.prone || spec.prone) out.push("prone");
    if (ef.restrained) out.push("restrained");
    if (ef.poisoned) out.push("poisoned");
    return out.length ? out : null;
  }
  const condImmune = (row, conds) => !!(conds && conds.length && conds.every(c => { const b = COND_BITS.indexOf(c); return b >= 0 && ((row[ROW.condImmune] || 0) >> b) & 1; }));
  const HP_STEPS = 40, HIT_CV2 = 0.15;   // hit points as a distribution over HP_STEPS steps; a hit's spread (see the hit points part)

  const DEFAULTS = {
    level: 8, difficulty: "moderate", template: "matched", theme: "generic",
    rounds: A.rounds.value, mode: "sustained", kill: "sequential", targeting: "roles",
    focus: "efficient", typeMix: "measured", areaCap: null,
    acShift: 0, saveShift: 0, attackShareShift: 0, hpScale: 1, interactions: true,
    support: null,     // { buildId: { bardic: bool } }; null = each build's defaults
    autoSpells: true,  // choose spells from sim/spells.js automatically
    spells: null,      // { buildId: { spellId: bool } } spells a character may use; null = all on its list
    budgetChars: null,
    spendBudget: true, // spend what a template leaves of the XP budget on a lesser group (assumptions: spendBudget)
    dayShape: "weighted", // "weighted": the day of A.dayShape; "six": six identical fights (A.sustained), the stress test
    forceCast: null,   // [{ id: buildId, round, spell }]: cast this whatever the choice would be
    initSwap: true,    // Alert's Initiative Swap (false: every character keeps its own initiative)
    conditions: true,  // block 9: enemies' conditions on the party (off for tests and what-ifs)
    fullHp: false,     // block 10: start the fight at full HP instead of the day's average HP
    start: null,       // block 10 (set by run): { hp, bodyHp, drain, slotParty } from the first pass
    partyWorth: true,  // charge slots spent in fights at their worth to the party, support included
    healReserve: true, // between fights, only the slots a caster's support needs are held back from healing (assumptions: dayHealing)
    healReplay: true,  // a choice's play-out replays the heals the first pass chose later in the fight (assumptions: healReplay)
    nearTieDeep: true,  // package AE: near-tie choices look one round deeper (assumptions: nearTieDeep)
    controlAP23: true,  // package AP23: Compulsion, Waves of Exhaustion, Levitate, Incite Greed, the control parts of damage spells, Devious Strikes, Brutal Strike 13, Shove
    controlAP: true,    // package AP part B: Prone hampers ranged attacks (AP14), held creatures' saves (AP16), Restrained pins (AP15)...
    controlAO: true,    // package AO: the party's focus counts every lost turn (AO8); a hold spills when all the others are held (AO12)
    condImmunity: true, // package AO (AO7): a creature immune to the condition a spell or effect makes isn't affected
    enemyShake: true,   // package AO (AO4): an awake creature wakes a held ally (Hypnotic Pattern, Sleep) when that's worth more than its round
    blendNearTies: true,  // package AN: near ties and the critical-heal ramp played as a blend (assumptions: blendNearTies)
    creatureSpells: true,   // creature spellcasting: Counterspell, Dispel Magic, Shield, concentration
  };

  // ---------- characters ----------
  function evalNum(value, vars) {
    if (value === undefined || value === null) return 0;
    return Number(DPR.fill(value, vars));
  }

  // ---------- rescues (building block 3) ----------
  // A rescue changes one d20 roll: build.rescues entries, plus Guided Strike (build.guidedStrike)
  // and Lucky (defence.lucky) written the older way.
  //   kind     autoHit (a miss becomes a hit, not on a 1) | bonus (+amount after seeing the roll) |
  //            die (+1d<amount> after seeing it) | reroll (roll one d20 again) |
  //            advantage (Advantage; on an attack against the holder, Disadvantage instead) |
  //            forceReroll (a creature that succeeded rerolls and takes the lower: Silvery Barbs)
  //   on       ownAttack, allyAttack, ownSave, allySave, attackOnSelf, attackOnAlly, enemySave
  //   uses     a day (+ shortRest per short rest); resource: spend a build resource instead (a
  //            superiority die); slot: also spends a spell slot of this level or higher
  //   reaction true, or "ally" (only when used for someone else, e.g. Guided Strike)
  //   opportunity  damage the resource would otherwise add (Precision Attack's lost Maneuver die)
  // Reactions (block 6), same fields plus:
  //   kind     shield (+5 AC once hit, the rest of the round) | halveHit (Uncanny Dodge) |
  //            absorb (types: resistance to the triggering damage till its next turn; rider: on its
  //            next melee hit) | rebuke (dmg, save, dmgType: back at the creature that damaged it) |
  //            attack (one attack: trigger "allyHitNearby" Sentinel, "damaged" Retaliation,
  //            "missed" Riposte; die: + that die's damage) |
  //            reduce (dice off one hit, types: only hits of those types; Deflect Attacks) |
  //            interception (dice off one hit on an ally in the holder's band; Interception)
  function rescuesOf(build, d, vars) {
    const list = (build.rescues || []).slice();
    if (build.guidedStrike) list.push({ id: "guidedStrike", name: "Guided Strike", uses: build.guidedStrike.uses, shortRest: build.guidedStrike.shortRest,
      kind: "autoHit", on: ["ownAttack", "allyAttack"], reaction: "ally" });
    if (d.lucky) list.push({ id: "lucky", name: "Lucky", uses: d.lucky, kind: "advantage", on: ["ownAttack", "ownSave", "attackOnSelf"] });
    // Reactions (block 6) share the allocator: build.reactions, plus Shield and Uncanny Dodge
    // written the older way in defence. No uses limit (999) means only slots or nothing limit it.
    for (const r of build.reactions || []) list.push(Object.assign({ uses: 999, on: [] }, r, { reaction: true }));
    if (d.shield) list.push({ id: "shield", name: "Shield", kind: "shield", uses: d.shield.uses, on: [], reaction: true });
    if (d.uncannyDodge) list.push({ id: "uncannyDodge", name: "Uncanny Dodge", kind: "halveHit", uses: 999, on: [], reaction: true });
    // Reaction spells in the build's spell list (Shield, Silvery Barbs, ...), unless it has them already:
    // no limit but the slots (uses 999), one reaction a round.
    for (const s of DPR.spellRefs(build)) {
      const id = s.id, sp = (SIM.SPELLS || {})[id];
      if (!sp || !sp.reaction || sp.reaction.kind === "counterspell" || list.some(r => r.id === id)) continue;
      // { id, seat: true | N }: that many casts a day with no slot (Fey Touched's Silvery Barbs).
      // Its level range comes with it (19 Nov 2026: a reaction spell taken at 9 was in play at 8).
      const range = { minLevel: s.minLevel, maxLevel: s.maxLevel };
      list.push(Object.assign({ id, name: sp.name, uses: 999, on: [] }, sp.reaction, { reaction: true }, range, s.seat ? { uses: s.seat === true ? 1 : s.seat, slot: undefined } : {}));
      // { id, arma: true }: one cast a day with no slot as well (Magic Initiate's Shield, an Arma's Hellish Rebuke).
      if (s.arma) list.push(Object.assign({ on: [] }, sp.reaction, { id: `${id}Free`, name: `${sp.name} (free)`, uses: 1, slot: undefined, reaction: true }, range));
    }
    return list.filter(r => (r.minLevel || 1) <= vars.level && (!r.maxLevel || r.maxLevel >= vars.level)).map(r => Object.assign({}, r, {
      uses: evalNum(r.uses, vars), shortRest: evalNum(r.shortRest || 0, vars), amount: evalNum(r.amount || 0, vars), plus: evalNum(r.plus || 0, vars),
      opportunity: r.opportunity ? (m => m.dice + m.flat)(DPR.damageMeans(DPR.fill(r.opportunity, vars))) : 0,
      // reduce (Deflect Attacks): dice taken off one hit, as their mean.
      amountMean: r.dice ? (m => m.dice + m.flat)(DPR.damageMeans(DPR.fill(r.dice, vars))) : 0,
    }));
  }

  // Summons from the library a build casts (its spell list): each creature as a body (block 8)
  // there while its owner's plan has the spell up and keeps concentration. AC and HP are taken at the
  // highest slot level the character has (its plan usually up-casts summons for their damage).
  const vars0 = state => state.vars;
  // The creature type of a library summon (Aura of Hate, Import P 3e): its fiend and undead ones.
  const SUMMON_TYPE = { summonFiend: "fiend", summonUndead: "undead", createThrall: "undead" };   // summonHp.flat (Durable Summons, Import P 3a): a template on the character's numbers
  function genSummonBodies(build, level, state) {
    const lib = window.DPR_SPELLS || {};
    return DPR.spellRefs(build).map(r => ({ r, g: lib[r.id] }))
      .filter(x => x.g && x.g.status === "auto" && x.g.dpr && x.g.dpr.kind === "summon" && (x.r.minLevel || 1) <= level && state.maxSlot >= x.g.level)
      .map(({ r, g }) => {
        const cr = g.dpr.creature, L = Math.min(9, state.maxSlot);
        // acFixed / hpEach (Animate Objects): a fixed AC, and HP for each of its count (several objects as one body).
        const n = cr.hpEach ? Math.max(1, Number(DPR.fill(String(cr.count), Object.assign({}, state.vars, { slot: L })))) : 0;
        return { id: `gen-${r.id}`, name: cr.name, tag: `summon:${r.id}`, ctype: SUMMON_TYPE[r.id] || null, ac: cr.acFixed !== undefined ? cr.acFixed : cr.acBase + L,
          // ref.halfHp (Phantasmal Creatures): an illusory summon with half its HP.
          // build.summonHp { perSlot, spells, minLevel } (Mighty Summoner): more HP, by the spell's level, on the summons of those spells.
          hp: (cr.hpEach ? cr.hpEach * n : cr.hpBase + cr.hpPer * Math.max(0, L - cr.hpAbove)) * (r.halfHp ? 0.5 : 1)
            + (build.summonHp && level >= build.summonHp.minLevel && build.summonHp.spells.includes(r.id) ? (build.summonHp.perSlot || 0) * L + (build.summonHp.flat ? evalNum(build.summonHp.flat, vars0(state)) : 0) : 0),
          saves: cr.saves, position: cr.position, resist: cr.resist, immune: cr.immune, whileBuff: `gen:${r.id}`, castMatch: g.name,
          // noConc (Create Thrall, Dragon Companion): there without its owner's concentration.
          // and a summon with no concentration in its text (Battle Familiar, package 8).
          noConc: !!(r.noConc || (r.noConcFrom && level >= r.noConcFrom) || g.concentration === false) };
      });
  }

  function character(build, level) {
    const d = build.defence || {};
    const state = DPR.buildAtLevel(build, level), vars = state.vars;
    const saves = {};
    for (const a of ABILS) saves[a] = evalNum((d.saves || {})[a], vars);
    return {
      id: build.id, name: build.name, build, vars, pools: state.pools,
      color: build.color || 1,
      ac: evalNum(d.ac || 10, vars), hp: evalNum(d.hp || 1, vars), init: evalNum(d.init, vars) + evalNum(d.initPlus || 0, vars) + (d.initAdvFrom && level >= d.initAdvFrom ? A.initAdvantage.value : 0),
      position: d.position || "front", saves,
      // Alert's Initiative Swap (build.initSwap { minLevel }): may swap its initiative with an ally each fight (setup()).
      initSwap: !!(build.initSwap && level >= (build.initSwap.minLevel || 1)),
      // melee: attacks in melee, so gains from Prone and Paralyzed targets (defaults to the front line).
      melee: d.melee !== undefined ? !!d.melee : (d.position || "front") === "front",
      rescues: rescuesOf(build, d, vars),
      // Help as a bonus action (block 4): [{ id, name, uses, spite?, tempHp? }], e.g. Fey Gift.
      helps: (build.helps || []).filter(h => (h.minLevel || 1) <= level).map(h => Object.assign({}, h, { uses: evalNum(h.uses, vars),
        tempHp: h.tempHp ? (m => m.dice + m.flat)(DPR.damageMeans(DPR.fill(h.tempHp, vars))) : 0 })),
      // Block 7: heals that aren't spells (Lay on Hands: a pool spent as needed; Second Wind: dice),
      // temporary HP after each rest (Inspiring Leader), on a plan turn (Hungry Jaws), Relentless Rage.
      creatureType: build.creatureType || null,
      // radiantUp (Apotheosis, Import P 3f-5): its radiant slot spells' names and extra dice a slot level, for the boost while it's up.
      radiantUp: DPR.spellRefs(build).map(s => [s, (window.DPR_SPELLS || {})[s.id]]).filter(([s, g]) => g && g.level > 0 && g.dpr && g.dpr.upDice && [].concat(g.dpr.dmgType || []).includes("radiant") && (s.minLevel || 1) <= level)
        .map(([, g]) => ({ name: g.name, up: (m => m.dice + m.flat)(DPR.damageMeans(g.dpr.upDice)) })),
      guidedPrayer: DPR.spellRefs(build).some(s => s.id === "guidedPrayer" && (s.minLevel || 1) <= level && (!s.maxLevel || s.maxLevel >= level)),   // Import P 3f-5
      atonement: !!build.atonement && level >= (build.atonement.minLevel || 1),   // Discipline (Import P 3f-2 fixes)
      // Import P 3f-3: Enveloping Mist, Expendable Minions (HP when its summon drops), Will to Survive (uses a day).
      envelopingMist: !!build.envelopingMist && level >= (build.envelopingMist.minLevel || 1),
      expendableMinions: build.expendableMinions && level >= (build.expendableMinions.minLevel || 1) ? evalNum(build.expendableMinions.amount, vars) : 0,
      willToSurvive: build.willToSurvive && level >= (build.willToSurvive.minLevel || 1) ? build.willToSurvive.uses : 0,
      // Frostbite (Fingers of Frost): PB d4 on a Restrained creature its cold deals damage to; coldTurns: its options that deal cold.
      frostbite: build.frostbite && level >= (build.frostbite.minLevel || 1) ? evalNum("{pb}", vars) * 2.5 : 0,
      coldTurns: build.frostbite ? state.options.filter(o => (o.components || []).some(c => c.dmg && [].concat(c.dmgType || []).includes("cold"))).map(o => o.name) : [],
      // auraRegen { name, amount, share, otherShare, minLevel } (Holy Deliverance, Import P 3f-2).
      auraRegen: build.auraRegen && level >= (build.auraRegen.minLevel || 1) ? Object.assign({}, build.auraRegen, { amount: evalNum(build.auraRegen.amount, vars),
        share: evalNum(build.auraRegen.share, vars), otherShare: evalNum(build.auraRegen.otherShare || 0, vars) }) : null,   // a Death Knight's Undead (Import P 3f): Death Coil can heal it
      heals: (build.heals || []).filter(h => (h.minLevel || 1) <= level).map(h => Object.assign({}, h, {
        pool: h.pool !== undefined ? evalNum(h.pool, vars) : 0, uses: h.uses !== undefined ? evalNum(h.uses, vars) : 0,
        shortRest: evalNum(h.shortRest || 0, vars), amount: h.dice ? (m => m.dice + m.flat)(DPR.damageMeans(DPR.fill(h.dice, vars))) : 0,
        // maxExtra: its dice at their maximum less their mean (Beacon of Hope).
        maxExtra: h.dice ? (s => Math.max(0, DPR.parseDamage(s).dice.reduce((t, [n, sd]) => t + n * sd, 0) - DPR.damageMeans(s).dice))(String(DPR.fill(h.dice, vars))) : 0 })),
      tempHpRest: build.tempHpRest ? Object.assign({}, build.tempHpRest, { amount: evalNum(build.tempHpRest.amount, vars) }) : null,
      // build.tempHpDay { name, amount, targets, minLevel } (Greater Mark of Hospitality, Import P): temporary HP to the party once a long rest.
      tempHpDay: build.tempHpDay && level >= (build.tempHpDay.minLevel || 1) ? Object.assign({}, build.tempHpDay, { amount: evalNum(build.tempHpDay.amount, vars) }) : null,
      tempOnTurn: build.tempOnTurn ? Object.assign({}, build.tempOnTurn, { amount: evalNum(build.tempOnTurn.amount, vars) }) : null,
      // uses (Undying Sentinel): no save, that many a day, at any time (not only while raging).
      relentless: build.relentless && level >= evalNum(build.relentless.from, vars)
        ? Object.assign({ hp: evalNum(build.relentless.hp, vars) }, build.relentless.uses !== undefined ? { uses: evalNum(build.relentless.uses, vars), name: build.relentless.name } : {},
          // save { ability, dc } (Strength of the Grave): a save to stay up, at a fixed DC.
          build.relentless.save ? { save: build.relentless.save } : {}, build.relentless.misty ? { misty: true } : {}) : null,
      // Phase B batch 2: regeneration at the start of its turns (engine piece 12), damage on each
      // creature that hits it (Scornful Rebuke), allies in its band immune to conditions (Aura of
      // Devotion), an ally effect from a plan turn (Smite of Protection), damage each turn to creatures
      // under its effects (Aura of Conquest), and how its Bardic Inspiration dice work for others.
      regen: (build.regen || []).filter(x => (x.minLevel || 1) <= level).map(x => Object.assign({}, x, { amount: (v => (typeof v === "number" ? v : (m => m.dice + m.flat)(DPR.damageMeans(String(v)))))(DPR.fill(x.amount, vars)) })),   // a number as it is (a fractional heal spread over the day, Import P 3e)
      retaliate: (d.retaliate || []).filter(x => (x.minLevel || 1) <= level).map(x => Object.assign({}, x, { mean: (m => m.dice + m.flat)(DPR.damageMeans(String(DPR.fill(x.dmg, vars)))) })),
      // auraImmune: one entry or a list (Aura of Courage at 10 beside a subclass's Aura of Devotion at 7), each from its level.
      auraImmune: [].concat(d.auraImmune || []).filter(x => level >= (x.minLevel || 1)).map(x => Object.assign({}, x, { otherShare: evalNum(x.otherShare || 0, vars) })),
      // halflingLuck: natural 1s rerolled on its saves too (attacks: the plan's "+luck").
      halflingLuck: !!vars.halflingLuck,
      // defence.endsOnOwnTurn [{ conditions, minLevel }] (Self-Restoration): those conditions end at the end of each of its turns.
      endsOnOwnTurn: (d.endsOnOwnTurn || []).filter(x => level >= (x.minLevel || 1)).reduce((l, x) => l.concat(x.conditions), []),
      onTurn: (build.onTurn || []).filter(x => (x.minLevel || 1) <= level),
      // selfHeals [{ name, amount, uses?, match?, hit?, share? }] (Import P 3e fixes: Sanguine Feast, Life Manipulation, Grasp of Avarice):
      // HP back on the turn it triggers (a plan turn whose label has match, or any attack turn; hit: it must hit; share: of those
      // turns it qualifies), only when it's hurt; uses: a day (none: the plan's own cost limits it).
      selfHeals: (build.selfHeals || []).filter(x => (x.minLevel || 1) <= level).map(x => Object.assign({}, x, {
        mean: (m => m.dice + m.flat)(DPR.damageMeans(String(DPR.fill(x.amount, vars)))), uses: x.uses !== undefined ? evalNum(x.uses, vars) : null })),
      auraTurn: (build.auraTurn || []).filter(x => (x.minLevel || 1) <= level).map(x => Object.assign({}, x, { mean: x.dmg ? (m => m.dice + m.flat)(DPR.damageMeans(String(DPR.fill(x.dmg, vars)))) : 0 })),
      // A feature that stops a creature's spell like Counterspell, paid from a resource (Magic-User's Nemesis).
      counterFeature: build.counterFeature && level >= (build.counterFeature.minLevel || 1) ? build.counterFeature : null,
      // Phase B batch 3: temporary HP when it drops a creature (engine piece 8: Dark One's Blessing);
      // its own AC / save buffs (piece 13): defence.buffAc { buffId: amount } and buffConc (Bladesong),
      // defence.concDefence { ac, saves } while it concentrates (Durable Magic); attacks from some creature
      // types at Disadvantage (defence.attackedDis { name, vsTypes }: Among the Dead); Advantage on saves
      // against creatures' spells (defence.spellResist: Spell Resistance); a Counterspell slot kept when
      // it fails (counterRefund: Spell Breaker).
      tempOnKill: build.tempOnKill && level >= (build.tempOnKill.minLevel || 1) ? evalNum(build.tempOnKill.amount, vars) : 0,
      dropAttack: build.dropAttack && level >= (build.dropAttack.minLevel || 1) ? build.dropAttack : null,
      // Phase C batch C2: when a creature drops, Advantage on the next attack (Killer's Fortune) or HP back,
      // this fight's share of its uses (Siphon Life); while Bloodied, damage on a turn's hit and resistances.
      dropAdvantage: build.dropAdvantage && level >= (build.dropAdvantage.minLevel || 1) ? build.dropAdvantage : null,
      dropHeal: build.dropHeal && level >= (build.dropHeal.minLevel || 1) ? Object.assign({}, build.dropHeal, { amount: evalNum(build.dropHeal.amount, vars) }) : null,
      // build.reactionReserve { perFight, name, minLevel }: reactions it spends each fight on its own (Unstable Backlash).
      reactionReserve: build.reactionReserve && level >= (build.reactionReserve.minLevel || 1) ? build.reactionReserve : null,
      // build.summonRegen { amount, spells, minLevel }: HP each round for the summons of those spells (Guardian Spirit).
      summonRegen: build.summonRegen && level >= (build.summonRegen.minLevel || 1) ? Object.assign({}, build.summonRegen, { amount: evalNum(build.summonRegen.amount, vars) }) : null,
      // defence.buffSave { buffId: amount }: + to its saves in the share of fights the buff is up (Trance of Order).
      buffSave: Object.entries(d.buffSave || {}).map(([id, v]) => ({ id, amount: evalNum(v, vars) })),
      bloodiedDamage: build.bloodiedDamage && level >= (build.bloodiedDamage.minLevel || 1) ? evalNum(build.bloodiedDamage.amount, vars) : 0,
      bloodiedResist: d.bloodiedResist && level >= (d.bloodiedResist.minLevel || 1) ? d.bloodiedResist : null,
      // build.healedBonus: HP more on each heal it receives (Boon of Fortitude); maxHitDice: Hit Dice at their maximum.
      healedBonus: build.healedBonus && level >= (build.healedBonus.minLevel || 1) ? evalNum(build.healedBonus.amount, vars) : 0,
      maxHitDice: !!build.maxHitDice && level >= build.maxHitDice,
      // build.inspireAllies { name, count, minLevel }: rerolls allies hold, one each, after each rest (Musician).
      inspireAllies: build.inspireAllies && level >= (build.inspireAllies.minLevel || 1) ? Object.assign({}, build.inspireAllies, { count: evalNum(build.inspireAllies.count, vars) }) : null,
      bloodiedAdv: !!build.bloodiedAdv && level >= build.bloodiedAdv,   // Advantage on attacks while Bloodied (Purple Dragon Commandant)
      // build.hitDieBonus [{ amount, minLevel }]: HP more on every Hit Die the party spends at a short rest (Chef, Healer).
      // build.battleMedic [{ amount, minLevel }] (Healer, package AG): Hit Dice spent between any two fights, each + this.
      battleMedic: (build.battleMedic || []).filter(x => level >= (x.minLevel || 1)).reduce((s, x) => Math.max(s, (m => m.dice + m.flat)(DPR.damageMeans(String(DPR.fill(x.amount, vars))))), 0),
      hitDieBonus: (build.hitDieBonus || []).filter(x => level >= (x.minLevel || 1)).reduce((s, x) => s + (m => m.dice + m.flat)(DPR.damageMeans(String(DPR.fill(x.amount, vars)))), 0),
      ownHitDieBonus: build.ownHitDieBonus || 0,   // HP more on each of its own Hit Dice (Pandaren's Inner Peace, Earthen's Quiet Contemplation: Import P 3f-4)
      // Phase B batch 4: crits on it count as normal hits (defence.noCrit: Fungal Body); a slotted spell on
      // an ally also lets that ally make a reaction attack (build.voiceOfAuthority); + healing on its
      // slotted heals (build.healExtra { dice, whileBuff, minLevel }: Chalice, Unicorn, Enhanced Bond).
      noCrit: !!d.noCrit && level >= d.noCrit.minLevel,
      elusive: !!d.elusive && level >= d.elusive.minLevel,
      // Arcane Jolt's healing (Battle Smith 9, import package B2): its mean, offered instead of the jolt's force.
      joltHeal: build.joltHeal && level >= (build.joltHeal.minLevel || 1) ? (m => m.dice + m.flat)(DPR.damageMeans(String(DPR.fill(build.joltHeal.dice, vars)))) : 0,
      ambush: !!build.ambush && level >= (build.ambush.minLevel || 1),
      // concRescue (Mind Sharpener): failed concentration saves turned into successes, this many a fight (a day's uses over its fights).
      concRescue: d.concRescue && level >= (d.concRescue.minLevel || 1) ? d.concRescue.perDay / Math.max(1, vars.dayFights || 6) : 0,
      concBreaker: !!build.concBreaker && level >= (build.concBreaker.minLevel || 1),   // Mage Slayer's Concentration Breaker
      arcaneWard: build.arcaneWard && level >= (build.arcaneWard.minLevel || 1) ? evalNum(build.arcaneWard.max, vars) : 0,   // its HP maximum   // Ambush (Battle Master, import package B2)   // Elusive (Rogue 18): no Advantage on attacks against it unless Incapacitated
      voiceOfAuthority: !!build.voiceOfAuthority && level >= build.voiceOfAuthority.minLevel,
      healExtra: build.healExtra && level >= (build.healExtra.minLevel || 1)
        ? Object.assign({}, build.healExtra, { mean: (m => m.dice + m.flat)(DPR.damageMeans(String(DPR.fill(build.healExtra.dice, vars)))) }) : null,   // bloodied, layOnHands: Lightbringer's Aura
      buffAc: Object.entries(d.buffAc || {}).map(([id, v]) => ({ id, amount: evalNum(v, vars) })),
      buffConc: Object.entries(d.buffConc || {}).map(([id, v]) => ({ id, amount: evalNum(v, vars) })),
      concNever: Object.entries(d.concNever || {}).filter(([, v]) => level >= (v.minLevel || 1)).map(([id, v]) => ({ id, freeOnly: !!v.freeOnly })),
      // restFail (Mist Walker's Poisoned Roots, Import P 3e fixes): the share of its short rests that give nothing.
      restFail: build.restFail && level >= (build.restFail.minLevel || 1) ? Math.min(1, Math.max(0, evalNum(build.restFail.share, vars))) : 0,
      concDefence: d.concDefence && level >= (d.concDefence.minLevel || 1) ? d.concDefence : null,
      attackedDis: d.attackedDis && level >= (d.attackedDis.minLevel || 1) ? d.attackedDis : null,
      spellResist: !!d.spellResist && level >= d.spellResist.minLevel,
      spellResistAbs: (d.spellResist && d.spellResist.abilities) || null,   // only these saves (a Deep Gnome's INT, WIS and CHA; package Q)
      counterRefund: !!build.counterRefund && level >= build.counterRefund.minLevel,
      bardic: build.bardic && level >= (build.bardic.minLevel || 1) ? Object.assign({}, build.bardic, { extraUses: evalNum(build.bardic.extraUses || 0, vars), keep: evalNum(build.bardic.keep || 1, vars) }) : null,
      // Block 10: Hit Dice by size (largest first) and the CON modifier, for short rests between fights,
      // and what it spends just before a short rest because the rest gives it back (Divine Spark).
      // build.hitDiceSpent { id: count } (Evocation Adept's Fueled Evocation, Import P 3b, D5): Hit Dice spent on a feature each day, off the smallest dice.
      hitDice: (spent => (d.hitDice || []).map(x => ({ die: x.die, count: evalNum(x.count, vars) })).sort((a, b) => a.die - b.die)
        .map(x => { const off = Math.min(x.count, spent.n); spent.n -= off; return { die: x.die, count: x.count - off }; })
        .filter(x => x.count > 0).sort((a, b) => b.die - a.die))({ n: Object.values(build.hitDiceSpent || {}).reduce((s, v) => s + evalNum(v, vars), 0) }),
      con: evalNum(d.con, vars),
      restHeals: (build.restHeals || []).filter(h => (h.minLevel || 1) <= level).map(h => Object.assign({}, h, {
        amount: h.dice ? (m => m.dice + m.flat)(DPR.damageMeans(DPR.fill(h.dice, vars))) : 0 })),
      // Arma spells (free once a day, then slots) and Signature Spells (free once per short rest, then slots).
      armaSpells: DPR.spellRefs(build).filter(s => s.arma || (s.armaFrom && level >= s.armaFrom) || (s.signature && (s.minLevel || 1) <= level)).map(s => s.id),
      // armaMax: that many free casts a day (Star Map's Guiding Bolt, WIS mod).
      // Signature Spells: once after each rest, so the day's short rests + 1 (filled in by setup, which knows the day).
      armaUses: Object.fromEntries(DPR.spellRefs(build).filter(s => s.armaMax).map(s => [s.id, evalNum(s.armaMax, vars)])),
      signatureSpells: DPR.spellRefs(build).filter(s => s.signature && (s.minLevel || 1) <= level).map(s => s.id),
      // An entry { type, minLevel } starts at that level (Alex's lightning resistance from Bond of Fang and Scale).
      resist: (d.resist || []).filter(r => typeof r === "string" || (level >= (r.minLevel || 1) && (!r.maxLevel || level <= r.maxLevel))).map(r => (typeof r === "string" ? r : r.type)),
      immune: (d.immune || []).filter(r => typeof r === "string" || level >= r.minLevel).map(r => (typeof r === "string" ? r : r.type)), vuln: d.vuln || [],
      // Block 8: pets and summons as bodies on the party's side.
      bodies: (build.bodies || []).concat(genSummonBodies(build, level, state)).filter(b => (b.minLevel || 1) <= level && !(b.maxLevel && b.maxLevel < level)).map(b => {
        const sv = {};
        for (const a of ABILS) sv[a] = evalNum((b.saves || {})[a], vars);
        return Object.assign({}, b, { ac: evalNum(b.ac, vars), hp: evalNum(b.hp, vars), saves: sv });
      }),
      // buffResistFrom { buffId: level }: that buff's resistance only from that level (Stormborn, Full of Stars).
      buffImmune: d.buffImmune || {},   // Combustion's fire immunity (Import P 3f-5)
      buffResist: Object.fromEntries(Object.entries(d.buffResist || {}).filter(([id]) => level >= ((d.buffResistFrom || {})[id] || 1))), reduce: d.reduce ? Object.assign({}, d.reduce, { amount: evalNum(d.reduce.amount, vars) }) : null,
      // advSavesFrom { ability: level }: Advantage on that save from a later level (Tokens of the Departed).
      grantsAdvantage: d.grantsAdvantage || false, advSaves: (d.advSaves || []).concat(Object.entries(d.advSavesFrom || {}).filter(([, L]) => level >= L).map(([ab]) => ab)),
      // Metamagic on its spell choices (class templates): quickenedSpell, twinnedSpell, heightenedSpell.
      metamagic: build.metamagic && level >= build.metamagic.from ? build.metamagic.list : [],
      // Reckless Attack chosen turn by turn (class templates) rather than always on.
      recklessChoice: !!build.recklessChoice && !!d.grantsAdvantage,
      readyChoice: !!build.readyChoice,   // the Ready action (import package B1)
      evasion: !!d.evasion && level >= (d.evasion.minLevel || 1),
      // defence.interpose (Shield Master): no damage on a successful DEX save for half; a failure still takes it all.
      interpose: !!d.interpose && level >= (d.interpose.minLevel || 1),
      // Sneak Attack (a rider with sneak: true) needs an ally next to the target or Advantage.
      sneak: Object.values(build.levels).some(st => (st.options || []).concat(st.addons || []).some(o => (o.components || []).some(cp => cp.sneak))),
      // Block 9: { always | buffId | "magic": [conditions] } it can't be given (Mindless Rage while
      // raging; Blu's ring against magical paralysis and restraint), and conditions it saves against
      // with Advantage (Fey Ancestry: charmed).
      // defence.lateConditions [{ conditions, minLevel }]: always immune from that level (Epic Boons).
      // lateConditions src: while that buff is up (Mindless Rage from 6), or "magic"; none: always.
      immuneConditions: (d.lateConditions || []).filter(x => level >= x.minLevel).reduce((o, x) => Object.assign({}, o, { [x.src || "always"]: (o[x.src || "always"] || []).concat(x.conditions) }), d.immuneConditions || {}),
      // condAdvantage: conditions, or { conditions, minLevel } from a level (Beguiling Twist from 7).
      condAdvantage: [].concat(d.condAdvantage || []).reduce((l, x) => (typeof x === "string" ? l.concat(x) : level >= (x.minLevel || 1) ? l.concat(x.conditions) : l), []),
      seesDark: !!d.seesDark,
      // partyInit (Cartographer's Adventurer's Atlas): + to the whole party's place in the turn order.
      partyInit: build.partyInit && level >= (build.partyInit.minLevel || 1) ? build.partyInit.amount : 0,   // sees in magical darkness (Devil's Sight, blindsight, truesight): Darkness, package 9
      advConcentration: !!d.advConcentration && level >= (d.advConcentrationFrom || 1), concentrationBonus: evalNum(d.concentrationBonus, vars), aura: d.aura || null,
      auraBonus: d.aura ? evalNum(d.aura.saves, vars) : 0,
      mastery: build.mastery || null,
      dc: vars.dc,
      // build.spells entries: an id, or { id, seat: true } for a Seat-granted spell (once a day, no
      // slots), or { id, arma: true }: free once a day, then with slots (block 7).
      // alsoAs: a spell with a second use as its own entry (Polymorph on a creature, and on an ally).
      // Reaction spells aren't turn choices (they're rescues and reactions above).
      // One spell list: here the party simulator's choices (damage spells are the DPR engine's options).
      // Only entries for this level: minLevel and maxLevel (a subclass feature replaced by its better form).
      spells: [...new Set(DPR.spellRefs(build).filter(s => (s.minLevel || 1) <= level && (!s.maxLevel || s.maxLevel >= level)).map(s => s.id))]
        .filter(id => SIM.SPELLS && SIM.SPELLS[id] && !SIM.SPELLS[id].reaction)
        .flatMap(id => [id].concat((SIM.SPELLS[id].alsoAs || []).filter(x => SIM.SPELLS[x])))
        // followOf (Transfix's another target, package 6): a hand entry for a spell the build knows (a library spell, not in SIM.SPELLS).
        .concat(Object.keys(SIM.SPELLS || {}).filter(x => SIM.SPELLS[x].followOf
          && DPR.spellRefs(build).some(s => s.id === SIM.SPELLS[x].followOf && (s.minLevel || 1) <= level && (!s.maxLevel || s.maxLevel >= level)))),
      // healAlly (Wither and Bloom, package 7): library spells whose plan turn also heals an ally ({ name, hitDice, mod }).
      turnHeals: DPR.spellRefs(build).filter(s => (s.minLevel || 1) <= level && (!s.maxLevel || s.maxLevel >= level)
        && ((((window.DPR_SPELLS || {})[s.id] || {}).dpr || {}).healAlly)).map(s => Object.assign({ name: window.DPR_SPELLS[s.id].name }, window.DPR_SPELLS[s.id].dpr.healAlly)),
      // Spell Mastery (atWill): cast at its own level with no slot.
      // Wild Resurgence (Druid 5, import package B1): a Wild Shape transform takes a slot once its uses are gone.
      wildResurgence: !!(build.wildResurgence && level >= (build.wildResurgence.minLevel || 1)),
      atWillSpells: DPR.spellRefs(build).filter(s => s.atWill && (s.minLevel || 1) <= level).map(s => s.id),
      // Innate Sorcery's +1 DC also reaches the control spells, with the share of fights it's up.
      innateDc: Object.values(build.levels).some(st => (st.buffs || []).some(b => b.id === "innate" && b.dcBonus)),
      // Counterspell (a reaction spell): against the creatures' spells (see counterTheirSpell).
      counterspell: DPR.spellRefs(build).some(s => s.id === "counterspell" && (s.minLevel || 1) <= level) || !!(build.counterFeature && level >= (build.counterFeature.minLevel || 1)),
      counterSpellKnown: DPR.spellRefs(build).some(s => s.id === "counterspell" && (s.minLevel || 1) <= level),   // from its level (19 Nov 2026: one taken at 13 was known at 8)
      seatSpells: DPR.spellRefs(build).filter(s => s.seat).map(s => s.id),
      round1Spells: DPR.spellRefs(build).filter(s => s.round1Only).map(s => s.id),
      spellDc: Object.fromEntries(DPR.spellRefs(build).filter(s => s.dc !== undefined).map(s => [s.id, evalNum(s.dc, vars)])),   // { id, dc }: a spell's own DC (an item's)
      opensBonus: (st => st.buffs.some(b => b.bonusAction && !b.start && b.cost && Object.entries(b.cost).every(([r]) => (st.pools[r] || { max: 0 }).max >= window.DPR_DAY.current().fights.length)))(DPR.buildAtLevel(build, level)),
      // seat: n (a template) instead of true: that many a day (Wild Shape's uses, short rests included).
      seatUses: Object.fromEntries(DPR.spellRefs(build).filter(s => s.seat).map(s => [s.id, s.seat === true ? 1 : evalNum(s.seat, vars)])),
      // shortRest: uses it regains on each short rest (Wild Shape: one; package V, D3), added by the day's rests (state.js).
      seatRest: Object.fromEntries(DPR.spellRefs(build).filter(s => s.seat && s.shortRest).map(s => [s.id, s.shortRest])),
      auraOther: d.aura ? evalNum(d.aura.otherShare || 0, vars) : 0,
      // defence.auraResist { name, types, otherShare, minLevel }: allies in its band resist these types.
      // choose [types]: the one of them the creatures deal most of (Aura of Elemental Shielding, which
      // can change each turn); self: the holder resists it too.
      auraResist: d.auraResist && level >= (d.auraResist.minLevel || 1)
        ? { name: d.auraResist.name, types: d.auraResist.types || [], choose: d.auraResist.choose || null, count: d.auraResist.count || 1, self: !!d.auraResist.self, selfOnly: !!d.auraResist.selfOnly, otherShare: evalNum(d.auraResist.otherShare || 0, vars) } : null,
      // build.featureUses { id: { resource, amount } }: feature spells paid from a build resource
      // (Channel Divinity), not slots.
      featureCost: build.featureUses || {},
      // Sneak Attack also counts with no ally near (Swashbuckler's Rakish Audacity).
      sneakAlone: !!build.sneakAlone,
      // Temporary HP at the start of each fight (World Tree's Vitality Surge) and to an ally (or the
      // party) at the start of each of its turns (Life-Giving Force, Storm Herald Tundra).
      fightTemp: build.fightTemp && level >= (build.fightTemp.minLevel || 1) ? evalNum(build.fightTemp.amount, vars) : 0,
      // selfLose (Import P 3b, D4: a Ravenloft Dark Gift's drawback): after a natural 1 on a d20 test (taken as two tests a round), a save
      // (DC 13 + PB) or it loses its next turn: the chance each round.
      selfLose: build.darkGift && level >= (build.darkGift.minLevel || 1)
        ? (1 - Math.pow(0.95, 2)) * DPR.saveFail(13 + evalNum("{pb}", vars), evalNum(`{sv_${build.darkGift.save}}`, vars), false) : 0,
      // selfDis (Import P 3e, G2: Watchers' drawback): after a natural 1, a WIS save (DC 13 + PB) or Disadvantage on its d20 tests
      // until a repeat save at the end of a turn: the share of rounds it's under it (the chance a round starts it, over the repeat's chance).
      selfDis: build.darkGiftDis && level >= (build.darkGiftDis.minLevel || 1)
        ? (f => { const start = (1 - Math.pow(0.95, 2)) * f; return Math.min(1, start / Math.max(0.05, 1 - f)); })(DPR.saveFail(13 + evalNum("{pb}", vars), evalNum(`{sv_${build.darkGiftDis.save}}`, vars), false)) : 0,
      // auraOfHate (Oathbreaker 7, Import P 3e): + CHA (at least 1) to the melee weapon damage of the party's fiends and undead (and its own).
      auraOfHate: build.auraOfHate && level >= (build.auraOfHate.minLevel || 1) ? { amount: evalNum(build.auraOfHate.amount, vars) } : null,
      // dreadLordShadow (Oathbreaker 20): while that buff is up, attacks against the party have Disadvantage (its shadow).
      dreadLordShadow: build.dreadLordShadow && level >= (build.dreadLordShadow.minLevel || 1) ? build.dreadLordShadow.buff : null,
      // undeadBoost (the Necromancer's Undead Thralls; Import P 3a, 6 Dec 2026): its undead's HP and damage, and a free Animate Dead a day,
      // each cast one level higher.
      undeadBoost: build.undeadBoost && level >= (build.undeadBoost.minLevel || 1)
        ? { hp: evalNum(build.undeadBoost.hp, vars), dmg: evalNum(build.undeadBoost.dmg, vars), free: !!build.undeadBoost.free, up: build.undeadBoost.up || 0 } : null,
      // fightTemp.round1Free (Adrenaline Rush): a bonus action, so only when round 1's is otherwise free;
      // perDay: uses a day, spread over the day's fights.
      fightTempRound1: !!(build.fightTemp && build.fightTemp.round1Free),
      fightTempShare: build.fightTemp && build.fightTemp.perDay !== undefined ? Math.min(1, evalNum(build.fightTemp.perDay, vars) / Math.max(1, vars.dayFights || 1)) : 1,
      allyTempEachTurn: build.allyTempEachTurn && level >= (build.allyTempEachTurn.minLevel || 1)
        ? { amount: (m => m.dice + m.flat)(DPR.damageMeans(String(DPR.fill(build.allyTempEachTurn.amount, vars)))), targets: build.allyTempEachTurn.targets || 1 } : null,
      // Healing bonuses (Life Domain): healing spells +2 + slot level, at maximum dice, and self-healing.
      //   build.healBonus { plus, max, self }: the level each starts at (Disciple of Life, Supreme Healing, Blessed Healer).
      healBonus: build.healBonus ? Object.fromEntries(Object.entries(build.healBonus).map(([k, from]) => [k, level >= from])) : {},
      // Effects its turns can put on a target (on-hit and on-failed-save specs in its options and add-ons).
      effectIds: [...new Set(Object.values(build.levels).flatMap(st => (st.options || []).concat(st.addons || [], st.afterSpell || []))   // afterSpell: Runic Power Unholy (Import P 3f-2)
        .flatMap(o => (o.components || []).map(c => (c.onHit || c.onFail || {}).id)).filter(Boolean))],
      support: (build.support || []).filter(s => (s.minLevel || 1) <= level).map(s => Object.assign({}, s, {   // from its level (20 Nov 2026)
        die: s.die !== undefined ? evalNum(s.die, vars) : 0,
        uses: s.uses !== undefined ? evalNum(s.uses, vars) : 0,
      })),
      missingDefence: !build.defence,
      // Weapon buffs only help a character whose turns include a weapon attack: an attack tagged
      // "weapon" or dealing bludgeoning, piercing or slashing damage (Dem's Eldritch Blast is neither).
      weaponUser: state.options.some(o => (o.components || []).some(cp => cp.type === "attack"
        && (cp.tag === "weapon" || [].concat(cp.dmgType || []).some(t => ["bludgeoning", "piercing", "slashing"].includes(t))))),
    };
  }

  // This part's names, for the others.
  Object.assign(E, {
    A, SIM, ABILS, ROW, COND_BITS, condImmune, conditionsOf, HP_STEPS, HIT_CV2, DEFAULTS, evalNum, rescuesOf, genSummonBodies, character
  });
})();
