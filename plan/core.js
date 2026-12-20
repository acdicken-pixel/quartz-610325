// DPR engine: exact expected damage per round against the benchmark targets in
// data/assumptions.js, with resources spread over a standard adventuring day.
//
// Expected values are computed per target monster and then averaged, so the
// spread of AC and saves at each CR is respected (not just the mean).
//
// The plan engine (DPR): constants, damage types, the spell slot tables, and "{pb+mod}" templates.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.DPR_PARTS.
(function () {
  "use strict";
  const E = window.DPR_PARTS = window.DPR_PARTS || { link: [] };

  const ABIL_INDEX = { str: 1, dex: 2, con: 3, int: 4, wis: 5, cha: 6 };
  const MR_INDEX = 7;
  // Share of the other creatures a lingering area catches after the round it's cast (Adam, 8 Nov 2026; sim/assumptions.js lingerShare).
  const LINGER_SHARE = 0.5;
  const TYPE_INDEX = { undead: 9, fiend: 10 };
  // A rider with vs: "undead" (or "fiend|undead") only applies to targets of that type.
  // minSize (Fury of the Small, import C2): only against a creature of that size or larger (target row 16: 0 Tiny … 2 Medium … 5 Gargantuan).
  const matchesVs = (r, target) => (!r.vs || r.vs.split("|").some(t => target[TYPE_INDEX[t]] === 1)) && (r.minSize === undefined || (target[16] ?? 2) >= r.minSize);

  // Damage types. Party-sim target rows (data/assumptions.js "sim") carry resist / immune /
  // vulnerable bitmasks at these indices; calculator rows don't, so their multiplier is 1.
  const DAMAGE_TYPES = ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic",
    "piercing", "poison", "psychic", "radiant", "slashing", "thunder"];
  const RESIST_INDEX = 12, IMMUNE_INDEX = 13, VULN_INDEX = 14;
  // Expected-value multiplier for damage of this type against this target (halving is not rounded).
  // A list of types (Chromatic Orb) means the caster picks the best one against each target.
  // ignoreResist (a component's field): true, or a list of types, whose Resistance the damage
  // ignores (Elemental Adept); Immunity still applies.
  function typeMult(type, target, ignoreResist) {
    if (Array.isArray(type)) return Math.max(...type.map(t => typeMult(t, target, ignoreResist)));
    if (!type || target.length <= VULN_INDEX) return 1;
    const bit = 1 << DAMAGE_TYPES.indexOf(type);
    if (bit < 1) return 1;
    if (target[IMMUNE_INDEX] & bit) return 0;
    const ignored = ignoreResist === true || (Array.isArray(ignoreResist) && ignoreResist.includes(type));
    const resist = !ignored && target[RESIST_INDEX] & bit, vuln = target[VULN_INDEX] & bit;
    return resist && !vuln ? 0.5 : vuln && !resist ? 2 : 1;
  }
  const scaleMeans = (m, k) => (k === 1 ? m : { dice: m.dice * k, flat: m.flat * k, critDice: m.critDice * k });

  // Whether a component applies: its "if" template, and needsBuff / withoutBuff (a buff id that must
  // or mustn't be up, e.g. Adam's Quarterstaff with or without Shillelagh).
  function isEnabled(c, vars, buffs) {
    if (c.if !== undefined && !fill(c.if, vars)) return false;
    if (!c.needsBuff && !c.withoutBuff) return true;
    // A buff matches by its id, or by its id at a slot level ("gen:callLightning@4": a follow-up action
    // available only while that spell, cast at that level, is up).
    const up = id => buffs.some(b => (b.baseId || b.id) === id || b.id === id);
    return (!c.needsBuff || up(c.needsBuff)) && (!c.withoutBuff || !up(c.withoutBuff));
  }
  // A turn's components with its buffs'. A buff component with bonusAction: true (Spiritual Weapon's
  // swing, Heat Metal's repeat) needs the turn's bonus action: not on a turn that uses it, nor on the
  // turn that casts that buff (its later turns only).
  // laterTurns: true (a spell's "on later turns" damage: Conjure Elemental's 4d8, Guardian of Faith)
  // never counts on the turn the buff is cast either.
  // needsBonus (Hew): a turn component that needs the bonus action, so not on a turn that uses it.
  function turnComponents(variant, buffs, state) {
    const busy = variant.bonusAction || state.noBonusAction;
    // lingering: a buff's component on a turn after the one that cast it (spillover() catches fewer creatures with it).
    const comps = variant.components.filter(c => !(c.needsBonus && busy)).concat(...buffs.map(b => (b.components || []).filter(c =>
      !(c.laterTurns && b === variant.newBuff) && (!c.bonusAction || !(busy || (b === variant.newBuff && !c.castTurn))))   // castTurn: the bonus action works the turn it's cast (Storm Sphere's bolt)
      .map(c => (b === variant.newBuff ? c : Object.assign({}, c, { lingering: true })))));
    // Phase B batch 3: a buff's critOn widens the crit range of its attacks (tag-matched: Hexblade's
    // Curse, 19–20); saveDis gives the main target Disadvantage on the turn's spell saves (Eldritch Hex).
    const crit = buffs.filter(b => b.critOn), sdis = buffs.some(b => b.saveDis);
    if (!crit.length && !sdis) return comps;
    return comps.map(c => {
      if (c.type === "attack" && crit.length) {
        const on = crit.filter(b => !b.tag || b.tag === c.tag).map(b => num(b.critOn, state.vars));
        if (on.length) return Object.assign({}, c, { critOn: Math.min(c.critOn ? num(c.critOn, state.vars) : 20, ...on) });
      }
      if (c.type === "save" && c.spell && sdis) return Object.assign({}, c, { heightened: true });
      return c;
    });
  }
  // component.onlyTypes: it only works on these creature types (Heat Metal: creatures with metal).
  // Rows without a creature type (the DPR page's) don't count it.
  function typeOk(c, target) {
    if (!c.onlyTypes) return 1;
    const names = ((typeof window !== "undefined" && window.DPR_ASSUMPTIONS) || {}).sim;
    return names && target.length > 15 && c.onlyTypes.includes(names.creatureTypes[target[15]]) ? 1 : 0;
  }

  // 2024 spell slot tables, indexed by class level.
  const SLOTS = {
    full: [
      [], [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1],
      [4, 3, 3, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1],
      [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1],
      [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1],
    ],
    half: [
      [], [2], [2], [3], [3], [4, 2], [4, 2], [4, 3], [4, 3], [4, 3, 2], [4, 3, 2], [4, 3, 3], [4, 3, 3],
      [4, 3, 3, 1], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2],
    ],
  };
  // 2024 Warlock Pact Magic: [slots, slot level], all regained on a short rest.
  const PACT = [
    [], [1, 1], [2, 1], [2, 2], [2, 2], [2, 3], [2, 3], [2, 4], [2, 4], [2, 5], [2, 5],
    [3, 5], [3, 5], [3, 5], [3, 5], [3, 5], [3, 5], [4, 5], [4, 5], [4, 5], [4, 5],
  ];

  const profBonus = level => 2 + Math.floor((level - 1) / 4);
  // Spell slot level of a pool name ("slot3", "pact2", "extra3"), or 0 for other resources.
  const SLOT_KINDS = ["slot", "pact", "extra"];
  const slotLevelOf = name => { const m = /^(slot|pact|extra)(\d)$/.exec(name); return m ? Number(m[2]) : 0; };
  // Spell slots a cost spends (any kind and level).
  const slotsIn = cost => Object.entries(cost || {}).reduce((s, [r, n]) => s + (slotLevelOf(r) ? n : 0), 0);

  // ---------- templates: "{pb+mod}" -> evaluated against the level's vars ----------
  // Compiled once per expression and set of variable names (compiling is the slow part).
  const exprCache = new Map();
  function evalExpr(expr, vars) {
    const keys = Object.keys(vars), key = keys.join(",") + "|" + expr;
    let f = exprCache.get(key);
    if (!f) { f = Function(...keys, `"use strict"; return (${expr});`); exprCache.set(key, f); }
    return f(...keys.map(k => vars[k]));
  }
  // Results cached per vars object (a level's vars never change once built).
  const fillCache = new WeakMap();
  function fill(value, vars) {
    if (typeof value !== "string") return value;
    let memo = fillCache.get(vars);
    if (!memo) { memo = new Map(); fillCache.set(vars, memo); }
    if (memo.has(value)) return memo.get(value);
    const whole = value.match(/^\{([^}]+)\}$/);
    const out = whole ? evalExpr(whole[1], vars) : value.replace(/\{([^}]+)\}/g, (_, e) => String(evalExpr(e, vars)));
    memo.set(value, out);
    return out;
  }
  const num = (value, vars) => Number(fill(value, vars));

  // This part's names, for the others.
  Object.assign(E, {
    ABIL_INDEX, MR_INDEX, LINGER_SHARE, TYPE_INDEX, matchesVs, DAMAGE_TYPES, IMMUNE_INDEX, RESIST_INDEX, VULN_INDEX, typeMult, scaleMeans, isEnabled,
    turnComponents, typeOk, SLOTS, PACT, profBonus, SLOT_KINDS, slotLevelOf, slotsIn, exprCache, evalExpr, fillCache, fill, num
  });
})();
