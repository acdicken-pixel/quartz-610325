// The plan engine (DPR): a build resolved at a level: its options, pools, buffs and attack rolls.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.DPR_PARTS.
(function () {
  "use strict";
  const DPR_SPELLS_LIB = () => (typeof window !== "undefined" && window.DPR_SPELLS) || (typeof self !== "undefined" && self.DPR_SPELLS) || null;
  const E = window.DPR_PARTS = window.DPR_PARTS || { link: [] };
  // From the parts before this one.
  const {
    PACT, SLOTS, SLOT_KINDS, baseOption, fill, genSpell, num, profBonus, slotLevelOf, slotsIn, spellRefs, withSpellDamage, withSpellMods
  } = E;
  // From the parts after this one: functions, bound once every part has loaded (the last file runs E.link).
  let scaled;
  E.link.push(() => { ({
    scaled
  } = E); });

  // ---------- resolve a build at a level ----------
  function buildAtLevel(build, level) {
    const pb = profBonus(level);
    let vars = { level, pb };
    let tagRiders = null;
    let options = [], buffs = [], addons = [], resources = {}, caster = null, arcaneRecovery = false, extraSlots = [], spellDamage = null, quicken = null, openers = null, metamagicRules = null, round1 = null, afterSpell = null, spellWeapon = null, buffMods = null, expertDivination = false, wildResurgence = false, psionicSpells = null;
    const keys = Object.keys(build.levels).map(Number).filter(l => l <= level).sort((a, b) => a - b);
    for (const k of keys) {
      const step = build.levels[k];
      if (step.vars) vars = Object.assign({}, vars, step.vars);
      if (step.options) options = step.options;
      if (step.buffs) buffs = step.buffs;
      if (step.addons) addons = step.addons;
      if (step.resources) resources = Object.assign({}, resources, step.resources);
      if (step.caster) caster = step.caster;
      if (step.arcaneRecovery !== undefined) arcaneRecovery = step.arcaneRecovery;
      if (step.extraSlots) extraSlots = step.extraSlots;
      if (step.spellDamage) spellDamage = step.spellDamage;
      if (step.quicken !== undefined) quicken = step.quicken;
      if (step.tagRiders) tagRiders = step.tagRiders;   // Master Demonologist (Import P 3f-3)
      if (step.openers !== undefined) openers = step.openers;
      if (step.metamagicRules !== undefined) metamagicRules = step.metamagicRules;
      if (step.round1 !== undefined) round1 = step.round1;
      if (step.afterSpell !== undefined) afterSpell = step.afterSpell;
      if (step.spellWeapon !== undefined) spellWeapon = step.spellWeapon;
      if (step.buffMods !== undefined) buffMods = step.buffMods;
      if (step.expertDivination !== undefined) expertDivination = step.expertDivination;
      if (step.wildResurgence !== undefined) wildResurgence = step.wildResurgence;
      if (step.psionicSpells !== undefined) psionicSpells = step.psionicSpells;
    }
    // Spells generated from the library that this build casts: its one spell list (build.spells; the
    // older build.damageSpells still works). Damage spells become options here; condition, support,
    // healing and reaction spells are the party simulator's. { id, seat: true }: once a day, never
    // with slots; { id, arma: true }: free once a day, then with slots (a resource made for it).
    for (const ref of spellRefs(build)) {
      const g = ((typeof window !== "undefined" && window.DPR_SPELLS) || {})[ref.id];
      // Not yet, or swapped out after maxLevel (24 Nov 2026: the plan read only minLevel, so a spell a sheet dropped kept being cast): no turn, no once-a-day pool.
      if (!g || g.status !== "auto" || !g.dpr || (ref.minLevel || 1) > level || (ref.maxLevel && ref.maxLevel < level)) continue;
      // armaFrom / noConcFrom: free once a day, or cast without concentration, only from that level
      // (Fey Reinforcements, Dragon Companion, Create Thrall).
      if (ref.armaFrom && level >= ref.armaFrom) ref.arma = true;
      if (ref.noConcFrom && level >= ref.noConcFrom) ref.noConc = true;
      if (ref.seat || ref.arma) {
        const key = `free:${ref.id}`;
        // armaMax: that many free casts a day (Star Map's Guiding Bolt).
        resources = Object.assign({}, resources, { [key]: { name: `${g.name} (${ref.seat ? "once a day" : "free once a day"})`, max: ref.armaMax || (ref.seat && ref.seat !== true ? ref.seat : 1), refresh: "long" } });
        Object.assign(ref, ref.seat ? { cost: { [key]: 1 } } : { free: key });
      }
      // { id, signature: true } (Signature Spells): once at its own level with no slot, back on a short rest.
      if (ref.signature) {
        const key = `signature:${ref.id}`;
        resources = Object.assign({}, resources, { [key]: { name: `${g.name} (Signature Spell)`, max: 1, refresh: "short" } });
        ref.cost = { [key]: 1 };
      }
      const s = genSpell(ref, options);   // smites and marks build on the options so far
      if (!s) continue;
      // round1Only: only on the fight's first turn (a spell cast before Rage, which stops casting).
      if (ref.round1Only) [].concat(s.option).forEach(o => { o.round1Only = true; });
      // noOpener: Innate Sorcery doesn't reach it (a spell from an item or feat, not a Sorcerer spell).
      if (ref.noOpener) [].concat(s.option).forEach(o => { o.noOpener = true; });
      // bonusCast (Cartomancer's Hidden Ace, Import P 3e fixes): cast with a bonus action (variants with the action's turn below).
      if (ref.bonusCast) [].concat(s.option).forEach(o => { o.bonusCast = true; });
      options = options.concat(s.option, s.follow || []);
      if (s.buff) buffs = buffs.concat(s.buff);
    }
    // step.afterSpell [{ spell, name, cost, components, minLevel }] (Phase B batch 2: Elemental Smite):
    // right after casting that library spell, a feature adds to it. Each option casting it gets a
    // variant "<option> (<name>)" with those components and that cost added.
    // step.buffMods { buffId: fields }: a feature changing a library spell's buff (Eldritch Hex: Hex's target
    // saves at Disadvantage, saveDis).
    if (buffMods) buffs = buffs.map(b => (buffMods[b.id] ? Object.assign({}, b, buffMods[b.id]) : b));
    const before = options;   // one feature at a time: variants aren't stacked
    for (const a of afterSpell || []) {
      if ((a.minLevel || 1) > level) continue;
      // types (Heart of the Storm): every library spell of level ≥ minSpellLevel dealing one of these
      // types gets the components in place, no variant and no cost.
      if (a.types) {
        const lib = (typeof window !== "undefined" && window.DPR_SPELLS) || {};
        options = options.map(o => (o.generated && (lib[o.generated] || {}).level >= (a.minSpellLevel || 1)
          && (o.components || []).some(c => c.spell && [].concat(c.dmgType || []).some(t => a.types.includes(t)))
          ? Object.assign({}, o, { components: o.components.concat(a.components || []) }) : o));
        continue;
      }
      options = options.concat(before.filter(o => o.generated === a.spell && !o.followUp).map(o => Object.assign({}, o, {
        name: `${o.name} (${a.name})`, cost: Object.assign({}, o.cost, a.cost), components: (o.components || []).concat(a.components || []),
      })));
    }
    // step.spellWeapon { cantrip?, battleMagic?, minLevel? } (engine piece 9: College of Valor; later the
    // Eldritch Knight and Bladesinger). cantrip (from cantrip.minLevel): a damage cantrip cast with the
    // action in place of one attack of the Attack action, "<cantrip> + <weapon>" = the cantrip plus the
    // at-will weapon turn with one attack fewer. battleMagic (from its minLevel): after a spell cast with
    // an action, one weapon attack as a bonus action, "<turn> + <weapon> (Battle Magic)".
    if (spellWeapon) {
      const lib = (typeof window !== "undefined" && window.DPR_SPELLS) || {};
      const weapon = baseOption(options);
      const actionSpell = o => o.generated && (lib[o.generated] || {}).time === "action" && !o.bonusAction && !o.followUp
        && !(o.components || []).some(c => c.tag === "weapon");
      const on = x => x && (x.minLevel || 1) <= level;
      if (weapon && on(spellWeapon.cantrip)) {
        const fewer = weapon.components.map(c => (c.type === "attack" && c.tag === "weapon" && !c.others ? Object.assign({}, c, { count: "{attacks - 1}" }) : c));
        options = options.concat(options.filter(o => actionSpell(o) && (lib[o.generated] || {}).level === 0 && !o.cost && !o.slot).map(o => Object.assign({}, o, {
          name: `${o.name} + ${weapon.name}`, components: (o.components || []).concat(fewer), generated: o.generated, spellWeapon: true,
        })));
      }
      // improved (Improved War Magic): a level 1 or 2 action spell in place of two attacks.
      if (weapon && on(spellWeapon.improved)) {
        const fewer2 = weapon.components.map(c => (c.type === "attack" && c.tag === "weapon" && !c.others ? Object.assign({}, c, { count: "{Math.max(0, attacks - 2)}" }) : c));
        options = options.concat(options.filter(o => actionSpell(o) && [1, 2].includes((lib[o.generated] || {}).level)).map(o => Object.assign({}, o, {
          name: `${o.name} + ${weapon.name} (Improved War Magic)`, components: (o.components || []).concat(fewer2), spellWeapon: true,
        })));
      }
      if (weapon && on(spellWeapon.battleMagic)) {
        const one = weapon.components.filter(c => c.type === "attack" && c.tag === "weapon" && !c.others).slice(0, 1).map(c => Object.assign({}, c, { count: 1 }));
        const riders = weapon.components.filter(c => c.type === "rider");
        if (one.length) options = options.concat(options.filter(o => actionSpell(o) || (o.spellWeapon && !o.bonusAction)).map(o => Object.assign({}, o, {
          name: `${o.name} + ${weapon.name} (Battle Magic)`, bonusAction: true, components: (o.components || []).concat(one, o.spellWeapon ? [] : riders),
        })));
      }
    }
    // step.quicken { cost } (Quickened Spell): each library spell cast with an action can be cast as a
    // bonus action instead, with the turn's action on a damage cantrip or the weapon attack.
    // Still one spell slot a turn.
    if (quicken) {
      const lib = (typeof window !== "undefined" && window.DPR_SPELLS) || {};
      const plain = o => !o.cost && !o.slot && !o.startsBuff && !o.bonusAction && !o.followUp;
      const cantrips = options.filter(o => plain(o) && o.generated && (lib[o.generated] || {}).level === 0);
      const atWills = cantrips.concat(options.filter(o => plain(o) && !o.generated).slice(0, 1));
      const spells = options.filter(o => o.generated && (lib[o.generated] || {}).level > 0 && lib[o.generated].time === "action" && !o.bonusAction && !o.followUp);
      for (const s of spells) for (const a of atWills) {
        // quicken.components: added to every Quickened turn (Spellfire Burst when Sorcery Points are spent).
        options = options.concat(Object.assign({}, s, {
          name: `Quickened ${s.name} + ${a.name}`, bonusAction: true, quickened: true, mmCost: (quicken.cost || {}).sp || 0,
          minLevel: Math.max(s.minLevel || 1, a.minLevel || 1, quicken.minLevel || 1),
          cost: Object.assign({}, s.cost, quicken.cost), components: (s.components || []).concat(a.components || [], quicken.components || []),
        }));
      }
    }
    // bonusCast: the spell cast with the bonus action, the action on a damage cantrip or the weapon attack (no slot is spent on the
    // card, so a slot spell could go with it too: not counted).
    {
      const lib = (typeof window !== "undefined" && window.DPR_SPELLS) || {};
      const plain = o => !o.cost && !o.slot && !o.startsBuff && !o.bonusAction && !o.followUp;
      const atWills = options.filter(o => plain(o) && o.generated && (lib[o.generated] || {}).level === 0).concat(options.filter(o => plain(o) && !o.generated).slice(0, 1));
      for (const s of options.filter(o => o.bonusCast && !o.bonusAction && !o.followUp)) for (const a of atWills) {
        options = options.concat(Object.assign({}, s, { name: `${s.name} + ${a.name}`, bonusAction: true, bonusCast: false,   // the name carries its via (Hidden Ace)
          minLevel: Math.max(s.minLevel || 1, a.minLevel || 1), components: (s.components || []).concat(a.components || []) }));
      }
      options = options.filter(o => !o.bonusCast);   // the card is cast only with the bonus action
    }
    // step.openers [{ name, buff, cost }] (Innate Sorcery): a cast buff started with the bonus action
    // on the same turn as a spell: each spell turn (one with spell damage that doesn't use the bonus
    // action or start a buff of its own) gets a version "<name> + <turn>" paying cost.
    // op.turns "any": any turn without a bonus action or buff of its own, not only spell turns (Invoke Duplicity).
    for (const op of openers || []) {
      const spellTurn = o => !o.bonusAction && !o.startsBuff && !o.noOpener && (op.turns === "any" || (o.components || []).some(c => c.spell));
      if (op.minLevel && op.minLevel > level) continue;
      options = options.concat(options.filter(spellTurn).map(o => Object.assign({}, o, {
        // op.components: what the opener itself does on that turn (Starry Form's Archer, Tentacle of the Deeps' first attack).
        name: `${op.name} + ${o.name}`, bonusAction: true, startsBuff: op.buff, cost: Object.assign({}, o.cost, op.cost), opener: true,
        components: (o.components || []).concat(op.components || []),
        // whenOut: only once that pool is spent (Sorcery Incarnate: 2 SP when no uses are left).
        needsEmpty: op.whenOut,
      })));
    }
    // dayFights, restFights: the day's fights, and the most between two rests (DPR_DAY), for features
    // that come back at each fight (Ever-Ready Shot, Legion of One).
    const day = window.DPR_DAY;
    // front: 1 on the front line (defence.position isn't "back"): a component with if "{front}" counts only there (Lightning Ring, package 7).
    vars = Object.assign({ level, pb, dayFights: day ? day.current().fights.length : 4, restFights: day ? day.restFights() : 2,
      front: (build.defence || {}).position === "back" ? 0 : 1 }, vars);
    if (vars.atk === undefined) vars.atk = vars.pb + vars.mod;
    if (vars.dc === undefined) vars.dc = 8 + vars.pb + vars.mod;
    // focus: a spellcasting focus item's + to spell attacks ({dc - 8}) and the spell DC, already in dc (point 7, 24 Nov 2026).
    // smod: the spellcasting modifier, which such an item doesn't raise (healing, Spiritual Weapon's damage, ...).
    if (vars.focus === undefined) vars.focus = 0;
    if (vars.smod === undefined) vars.smod = vars.dc - 8 - vars.pb - vars.focus;

    const pools = {};
    for (const [name, r] of Object.entries(resources)) {
      const max = num(r.max, vars);
      let refresh = r.refresh || "long";
      if (typeof refresh === "object") refresh = { short: num(refresh.short, vars), times: num(refresh.times || 1, vars) };
      if (max > 0) pools[name] = { max, refresh, label: r.name || null };   // label: for display only
    }
    // Spell slots live in three kinds of pool, all usable for a spell of their level:
    //   slotN  ordinary slots (long rest), pactN  Warlock Pact Magic (short rest),
    //   extraN bonus slots once a day (e.g. a Spell-Refueling Ring, Magical Cunning).
    // caster can be one entry or a list, e.g. [{ type: "full", level: ... }, { type: "pact", level: ... }].
    for (const c of [].concat(caster || [])) {
      const casterLevel = c.level !== undefined ? num(c.level, vars) : level;
      if (c.type === "pact") {
        const [n, slotLevel] = PACT[casterLevel] || [0, 0];
        if (n) pools[`pact${slotLevel}`] = { max: n, refresh: "short" };
      } else {
        (SLOTS[c.type][casterLevel] || []).forEach((n, i) => { pools[`slot${i + 1}`] = { max: n, refresh: "long" }; });
      }
    }
    // extraSlots: [{ level, count }] (templates allowed); sources at the same level add up.
    for (const e of extraSlots) {
      const l = num(e.level, vars), count = num(e.count, vars);
      if (l > 0 && count > 0) pools[`extra${l}`] = { max: ((pools[`extra${l}`] || {}).max || 0) + count, refresh: "long" };
    }
    // Readied cantrips (import package B1): a build with a Ready option may ready True Strike or Booming Blade (one attack, on an ally's
    // turn). A readied spell is held with Concentration, so it ends the build's concentration spell (a concentration buff that does nothing).
    if (options.some(o => o.ready)) {
      const ready = options.filter(o => ["trueStrike", "boomingBlade"].includes(o.generated) && !o.bonusAction && !o.cost && !o.slot && !o.startsBuff).map(o => {
        const first = (o.components || []).find(c => c.type === "attack" && !c.othersOnly);
        if (!first) return null;
        return { name: `Ready ${o.name} (an ally's turn)`, ready: true, generated: o.generated, startsBuff: "readiedSpell", minLevel: o.minLevel, maxLevel: o.maxLevel,
          // Its riders on the readied attack (offTurn): the spell's own and the weapon's once-a-turn ones; Sneak Attack counts on both turns anyway.
          components: [Object.assign({}, first, { count: 1, offTurn: true })].concat(o.components.filter(c => c.type !== "attack").map(c => (c.type === "rider" && !c.sneak ? Object.assign({}, c, { offTurn: true }) : c))) };
      }).filter(Boolean);
      if (ready.length) { options = options.concat(ready); buffs = buffs.concat({ id: "readiedSpell", name: "Readied spell (held with Concentration)", start: "cast", concentration: true }); }
    }
    const maxSlot = Math.max(0, ...Object.keys(pools).map(slotLevelOf).filter(Boolean));
    // step.tagRiders [{ tag, rider }] (Master Demonologist): a rider after each component carrying that tag (its summoned fiend's attacks).
    const withTagRiders = list => (!tagRiders ? list : list.map(o => (!o.components ? o : Object.assign({}, o, { components: o.components.flatMap(c => {
      const extra = tagRiders.filter(t => c.tag === t.tag && c.type === "attack").map(t => Object.assign({}, t.rider, { tag: c.tag }));
      return extra.length ? [c].concat(extra) : [c];
    }) }))));
    const live = list => withTagRiders(withSpellDamage(list.filter(o => (o.minLevel || 1) <= level && (!o.maxLevel || o.maxLevel >= level)), spellDamage));
    // Buffs with start: "cast" only begin when an option casts them; the rest start each fight.
    const allBuffs = live(buffs);
    return {
      level, vars, pools, maxSlot, arcaneRecovery, options: live(options), addons: live(addons), metamagicRules, round1, expertDivination, wildResurgence, psionicSpells,
      buffs: allBuffs.filter(b => b.start !== "cast"), castBuffs: allBuffs.filter(b => b.start === "cast"),
    };
  }

  // Expand slot-scaled options into one variant per castable slot level (plus free casts),
  // then combine each with every set of add-ons it can take (at most one bonus action a turn).
  function variants(state) {
    const base = [], lib = (typeof window !== "undefined" && window.DPR_SPELLS) || {}, expertDivination = !!state.expertDivination;
    for (const o of state.options) {
      const cost = o.cost || {};
      // slot.fixed (a charged item's spell): one cast at that level, paid by the option's cost (its charges), no slot.
      if (o.slot && o.slot.fixed) { base.push({ option: o, slotLevel: num(o.slot.fixed, state.vars), cost, label: o.name }); continue; }
      if (o.slot) {
        const min = o.slot.min || 1;
        for (let s = min; s <= state.maxSlot; s++) {
          // One variant per kind of slot this level has (a Warlock only has its pact level).
          for (const kind of SLOT_KINDS) {
            const pool = `${kind}${s}`;
            if (!state.pools[pool]) continue;
            if (o.slot.kinds && !o.slot.kinds.includes(kind)) continue;   // slot.kinds: only those pools (Eldritch Smite: Pact Magic)
            const tag = kind === "slot" ? "slot" : kind === "pact" ? "pact slot" : "bonus slot";
            const c2 = Object.assign({}, cost, { [pool]: 1 });
            // step.expertDivination (Diviner 6, import package B1): a Divination spell from a 2nd-level slot or higher gives back a slot one
            // level lower (5th at most), taken as one that was expended (a negative cost).
            const back = Math.min(s - 1, 5), g = o.generated ? lib[o.generated] : null;
            if (expertDivination && kind === "slot" && s >= 2 && g && g.school === "D" && state.pools[`slot${back}`]) c2[`slot${back}`] = (c2[`slot${back}`] || 0) - 1;
            base.push({ option: o, slotLevel: s, cost: c2, label: `${o.name} (L${s} ${tag})` });
          }
        }
        // step.psionicSpells (Psionic Sorcery, import package B2): at its own level for Sorcery Points equal to it.
        if (state.psionicSpells && state.psionicSpells.includes(o.generated) && state.pools.sp && min >= 1)
          base.push({ option: o, slotLevel: min, cost: Object.assign({}, cost, { sp: (cost.sp || 0) + min }), label: `${o.name} (Psionic Sorcery, ${min} SP)` });
        if (o.slot.free) {
          // A free cast happens at the spell's lowest level unless freeLevel says otherwise.
          const lvl = o.slot.freeLevel ? num(o.slot.freeLevel, state.vars) : min;
          base.push({ option: o, slotLevel: lvl, cost: Object.assign({}, cost, { [o.slot.free]: 1 }), label: `${o.name} (free${lvl !== min ? `, L${lvl}` : ""})`, free: true });
        }
      } else {
        base.push({ option: o, slotLevel: 0, cost, label: o.name });
      }
    }
    // step.wildResurgence (Druid 5, import package B1): a turn needing a Wild Shape use may pay a spell slot instead (any pool, the planner
    // weighing them: its lowest it can spare), and a level 1 slot's turn may be paid by a Wild Shape use once a day (pool wildResurgence).
    // One slot a turn still holds (slotsIn below), so it's once a turn.
    if (state.wildResurgence) for (const v of base.slice()) {
      const c = v.cost || {};
      if (c.wsUses && !slotsIn(c)) for (const pool of Object.keys(state.pools).filter(p => slotLevelOf(p))) {
        const c2 = Object.assign({}, c, { [pool]: 1 }); delete c2.wsUses;
        base.push(Object.assign({}, v, { cost: c2, label: `${v.label} (Wild Resurgence: ${pool})` }));
      }
      if (c.slot1 && v.slotLevel === 1 && state.pools.wsUses && state.pools.wildResurgence) {
        const c2 = Object.assign({}, c, { wsUses: (c.wsUses || 0) + 1, wildResurgence: 1 }); delete c2.slot1;
        base.push(Object.assign({}, v, { cost: c2, label: `${v.label.replace(/ \(L1 slot\)$/, "")} (Wild Resurgence slot)` }));
      }
    }
    // An option can cast a buff (startsBuff: id) that then lasts the rest of the fight.
    for (const v of base) {
      if (!v.option.startsBuff) continue;
      const def = state.castBuffs.find(b => b.id === v.option.startsBuff);
      if (def) v.newBuff = instBuff(def, v.slotLevel, state.vars);
    }
    const out = [];
    for (const v of base) {
      const o = v.option;
      if (o.startsBuff && !v.newBuff) continue;
      const addons = o.addons === false ? [] : state.addons;
      for (let mask = 0; mask < 1 << addons.length; mask++) {
        const picked = addons.filter((_, i) => mask & (1 << i));
        const bonusActions = (o.bonusAction ? 1 : 0) + picked.filter(a => a.bonusAction).length;
        if (bonusActions > 1) continue;
        // Add-ons sharing an exclusive group are alternatives (e.g. two manoeuvres on the same first hit).
        const groups = picked.filter(a => a.exclusive).map(a => a.exclusive);
        if (new Set(groups).size < groups.length) continue;
        // Import P fixes (Adam, 6 Dec 2026): spellMod.school, only on a spell of that school (Fueled Evocation, Power Surge: "V");
        // withCantrip, only on a turn that casts a cantrip (Mark of Inspiration).
        const gSpell = o.generated ? (DPR_SPELLS_LIB() || {})[o.generated] : null;
        if (picked.some(a => a.spellMod && a.spellMod.school && !(gSpell && gSpell.school === a.spellMod.school))) continue;
        if (picked.some(a => a.withCantrip && !(gSpell && gSpell.level === 0))) continue;
        // Import P 3f-2: slotOnly (Shadowform's die: a spell cast with a slot), needsSave (Devouring Plague: a turn with a save to fail),
        // needsBuff (Raging Elements: while Rage is up).
        if (picked.some(a => a.spellMod && a.spellMod.slotOnly && !(gSpell && gSpell.level > 0))) continue;
        if (picked.some(a => a.needsSave) && !(o.components || []).some(c => c.type === "save")) continue;
        const nb = picked.filter(a => a.needsBuff).map(a => a.needsBuff);
        if (new Set(nb).size > 1) continue;
        // needsAttackAction (the Light property's extra attack, Dual Wielder's): not on a Ready turn without the Attack action.
        if (o.ready && !o.attackAction && picked.some(a => a.needsAttackAction)) continue;
        const cost = Object.assign({}, v.cost);
        for (const a of picked) for (const [r, n] of Object.entries(a.cost || {})) cost[r] = (cost[r] || 0) + n;
        // 2024: only one spell slot can be spent on a turn (free casts and cantrips don't count).
        if (slotsIn(cost) > 1) continue;
        // Metamagic (add-ons with metamagic: true, and a Quickened turn): one option a spell, two while
        // the rules' buff is up (Sorcery Incarnate: Innate Sorcery). anyMetamagic (Empowered Spell)
        // goes on top of another.
        const mmParts = picked.filter(a => a.metamagic).map(a => (a.cost || {}).sp || 0).concat(o.quickened ? [o.mmCost || 0] : []);
        const limited = picked.filter(a => a.metamagic && !a.anyMetamagic).length + (o.quickened ? 1 : 0);
        const rules = state.metamagicRules || {};
        let needsBuffUp = nb[0] || null;
        if (limited > 1) {
          if (needsBuffUp) continue;
          if (!rules.twoWith || limited > 2) continue;
          needsBuffUp = rules.twoWith;
        }
        // copySave (Devouring Plague, Import P 3f-2 fixes): the add-on's save is the turn's own spell's (its ability and DC).
        const sv0 = (o.components || []).find(c => c.type === "save");
        let components = (o.components || []).concat(...picked.map(a => (a.components || []).map(c => (a.copySave && sv0 && c.type === "save" ? Object.assign({}, c, { ability: sv0.ability, dc: sv0.dc }) : c))));
        const mods = picked.filter(a => a.spellMod);
        if (mods.length && !(components = withSpellMods(components, mods, state.vars))) continue;
        const label = [v.label, ...picked.map(a => a.name)].join(" + ");
        // round1Only on an add-on (a dose put on before the fight): the turn is round 1's only.
        // Package S: what's paid only after a hit (the option's cost when it's cast after the hit, add-ons marked payOnHit).
        const onHit = {};
        if (o.payOnHit) for (const [r, n] of Object.entries(v.cost)) onHit[r] = (onHit[r] || 0) + n;
        for (const a of picked) if (a.payOnHit) for (const [r, n] of Object.entries(a.cost || {})) onHit[r] = (onHit[r] || 0) + n;
        const hasOnHit = Object.keys(onHit).length ? { onHit } : {};
        // The smite on the turn's best hit (8 Dec 2026, Adam: "I'm looking for optimum play"): on a crit if any of the turn's attacks crits, else
        // on a hit; paid on a turn that hits. A smite of damage alone does at least as well this way as on the first hit at the same cost, so it
        // takes this way in place of the first hit (no more turns to weigh); one with a condition (Thunderous Smite's Prone) keeps both, as an
        // early condition can be worth more, and the plan picks.
        const dmgOnly = o.critSmite && components.filter(c => c.smitePart).every(c => !c.onHit && !c.effect);
        const best = cs => cs.map(c => (c.smitePart && c.type === "rider" ? Object.assign({}, c, { on: "bestHit" }) : c));
        out.push(Object.assign({}, v, { cost, components: dmgOnly ? best(components) : components, bonusAction: bonusActions > 0, label, needsBuffUp, round1Only: picked.some(a => a.round1Only) }, hasOnHit));
        if (o.critSmite && !dmgOnly) out.push(Object.assign({}, v, { cost, components: best(components),
          bonusAction: bonusActions > 0, label: `${label} (best hit)`, needsBuffUp, round1Only: picked.some(a => a.round1Only), onHit }));
        // A smite held for a crit (package S, C1): its dice on the turn's first crit (doubled), paid at the turn's chance of a crit.
        if (o.critSmite) out.push(Object.assign({}, v, { cost, components: components.map(c => (c.smitePart && c.type === "rider" ? Object.assign({}, c, { on: "anyCrit" }) : c)),
          bonusAction: bonusActions > 0, label: `${label} (on a crit)`, needsBuffUp, round1Only: picked.some(a => a.round1Only), onHit, payOn: "crit" }));
        // Arcane Apotheosis (Sorcerer 20): while that buff is up, one Metamagic option a turn costs no
        // Sorcery Points (the dearest one used).
        if (rules.freeWith && mmParts.length) {
          const save = Math.max(...mmParts), c2 = Object.assign({}, cost, { sp: (cost.sp || 0) - save });
          if (!(c2.sp > 0)) delete c2.sp;
          if (needsBuffUp && needsBuffUp !== rules.freeWith) continue;
          out.push(Object.assign({}, v, { cost: c2, components, bonusAction: bonusActions > 0, label: `${label} (Arcane Apotheosis)`, needsBuffUp: rules.freeWith }));
        }
      }
    }
    return out;
  }

  // A cast buff fixed at the slot level it was cast with: its riders and per-round
  // components are pre-scaled, so later turns don't rescale them by their own slot.
  function instBuff(def, slotLevel, vars) {
    // Templates in its components can use {slot}, the level it was cast at (a summon's attacks and damage).
    // A cast with no slot (an item's, once a day) counts as the spell's own level.
    const cast = slotLevel || def.minSlot || 0, sv = Object.assign({}, vars, { slot: cast });
    const fix = c => { const s = scaled(c, cast, def.minSlot || 0, sv); return Object.assign({}, c, { dmg: s.dmg, count: c.count !== undefined ? s.count : undefined, perSlotAbove: undefined }); };
    return Object.assign({}, def, {
      id: `${def.id}@${slotLevel}`,
      baseId: def.id,
      riders: (def.riders || []).map(fix),
      components: (def.components || []).map(fix),
      lasts: resolveLasts(def, slotLevel, vars),
    });
  }

  // How long a buff lasts, fixed when it starts (it can depend on the slot: `slot` in the template):
  //   "fight" (default), "rest" (until the next short rest), "day", or a number n: it lasts through
  //   n short rests and ends at the one after (Hex from a 2nd-level slot: 4 hours, one rest).
  function resolveLasts(def, slotLevel, vars) {
    return def.lasts === undefined ? undefined : fill(def.lasts, Object.assign({}, vars, { slot: slotLevel || 0 }));
  }

  // To-hit bonus from buffs. A buff with a tag (e.g. Sacred Weapon: "weapon") only helps
  // attacks carrying the same tag.
  function buffToHit(buffs, attack, vars) {
    // spellOnly (a Wand of the War Mage on the item table): only spell attacks get it.
    return buffs.reduce((s, b) => s + (b.toHit && (!b.tag || b.tag === attack.tag) && (!b.spellOnly || attack.spell) ? num(b.toHit, vars) : 0), 0);
  }

  // The attack's roll ("normal" / "adv" / ...), upgraded to advantage by a buff with
  // advantage: true and a matching tag (e.g. Innate Sorcery for Sorcerer spell attacks).
  function attackRoll(attack, buffs, vars) {
    const roll = plainAttackRoll(attack, buffs, vars);
    return vars.halflingLuck ? `${roll}+luck` : roll;
  }
  // vars.elvenAccuracy (the feat): a third die whenever it has Advantage, unless the attack's noElven says otherwise.
  function plainAttackRoll(attack, buffs, vars) {
    const roll = baseAttackRoll(attack, buffs, vars);
    return roll === "adv" && vars.elvenAccuracy && !attack.noElven ? "elven" : roll;
  }
  function baseAttackRoll(attack, buffs, vars) {
    const roll = attack.roll ? fill(attack.roll, vars) : "normal";
    // A buff with disadvantage (the party simulator's poisoned / frightened / restrained / blinded
    // attacker): Advantage and Disadvantage cancel.
    const buffDis = buffs.some(b => b.disadvantage);
    if (attack.forgoAdvantage) return buffDis ? "dis" : roll;   // Brutal Strike gives up any Advantage on this roll
    // spellOnly (Innate Sorcery): only spell attacks (components marked spell) get it.
    const buffAdv = buffs.some(b => b.advantage && (!b.tag || b.tag === attack.tag) && (!b.spellOnly || attack.spell) && !(b.selfOnly && attack.companion));
    if (buffDis) {
      if (buffAdv || roll === "adv" || roll === "elven") return "normal";
      return "dis";   // a normal or Vex roll (Vex's Advantage would cancel it only sometimes)
    }
    if (roll === "vex") return buffAdv ? "adv" : roll;   // full Advantage beats Vex's sometimes-Advantage
    if (roll !== "normal") return roll;
    return buffAdv ? "adv" : roll;
  }

  // Save DC bonus from buffs, matched by tag the same way (e.g. Innate Sorcery: "sorcerer"); dcTypes
  // (Corona of Light): only on saves of those damage types.
  function buffDC(buffs, comp, vars) {
    const typed = b => !b.dcTypes || [].concat(comp.dmgType || []).some(t => b.dcTypes.includes(t));
    return buffs.reduce((s, b) => s + (b.dcBonus && (!b.tag || b.tag === comp.tag) && (!b.spellOnly || comp.spell) && typed(b) ? num(b.dcBonus, vars) : 0), 0);
  }

  // This part's names, for the others.
  Object.assign(E, {
    buildAtLevel, variants, instBuff, resolveLasts, buffToHit, attackRoll, plainAttackRoll, baseAttackRoll, buffDC
  });
})();
