// The plan engine (DPR): the adventuring day: which turn each round of each fight, with what resources.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.DPR_PARTS.
(function () {
  "use strict";
  const E = window.DPR_PARTS = window.DPR_PARTS || { link: [] };
  // From the parts before this one.
  const {
    ABIL_INDEX, MR_INDEX, SLOT_KINDS, areaCaught, attackRoll, buffDC, buffToHit, buildAtLevel, damageMeans, diceMods, effectsOf, fill, hitChances,
    hitOdds, isEnabled, mainAttacks, mainHitChance, mainHitValue, mainToHit, meanTurn, num, resolveLasts, saveFail, scaled, slotLevelOf, slotsIn, spillover,
    variants
  } = E;

  // ---------- adventuring day ----------
  function arcaneRecoverySlots(state) {
    let budget = Math.ceil(state.level / 2);
    const out = {};
    for (let s = Math.min(5, state.maxSlot); s >= 1 && budget > 0; s--) {
      if (!state.pools[`slot${s}`]) continue;
      while (budget >= s && (out[`slot${s}`] || 0) < state.pools[`slot${s}`].max) {
        out[`slot${s}`] = (out[`slot${s}`] || 0) + 1;
        budget -= s;
      }
    }
    return out;
  }

  // Turn values kept between simulateLevel calls: by build (the object), then by level and every setting that can change
  // a turn's damage (all of ctx except the plan's own: resources, day, round limits, what's reported), then by the
  // monsters priced against (the array itself). null when two of the build's turns can't be told apart by name and cost.
  // Emptied when it grows past SCORE_SETS sets, and by DPR.clearScores() (a build edited in place).
  const SCORE_PLAN_ONLY = new Set(["assumptions", "pool", "targets", "poolDelta", "limitRound", "limitBonusRound", "fights", "rounds", "shortRests", "fightWeights", "restAfter",
    "hitValue", "roundBuffs", "noConcentration", "dropFightBuffs", "noOpening"]);
  const SCORE_SETS = 600;
  let scoreCache = new WeakMap(), scoreSets = 0;
  function clearScores() { scoreCache = new WeakMap(); scoreSets = 0; }   // SIM.clearCache drops these too
  // A buff that isn't the build's own (another character's Bless, a Prone target's Advantage, an ally's weapon buff) is
  // named in the shared turn values by its content, since the same id can come with other content (4 Dec 2026). Functions
  // are named by their source. Kept per buff object.
  const buffSigs = new WeakMap();
  const buffSig = b => {
    let s = buffSigs.get(b);
    if (s === undefined) { s = JSON.stringify(b, (k, v) => (typeof v === "function" ? String(v) : v)); buffSigs.set(b, s); }
    return s;
  };
  function sharedScores(build, level, ctx, targets, vs) {
    if (typeof window !== "undefined" && window.DPR_SCORE_SHARE === false) return null;
    if (!build || typeof build !== "object" || !targets || typeof targets !== "object") return null;
    const keys = new Map(), seen = new Set();
    for (const v of vs) {
      const k = v.label + "|" + JSON.stringify(v.cost);
      if (seen.has(k)) return null;
      seen.add(k); keys.set(v, k);
    }
    const sig = level + "|" + JSON.stringify(Object.keys(ctx).sort().filter(k => !SCORE_PLAN_ONLY.has(k) && typeof ctx[k] !== "function").map(k => [k, ctx[k]]));
    let bySig = scoreCache.get(build);
    if (!bySig) scoreCache.set(build, bySig = new Map());
    let byTargets = bySig.get(sig);
    if (!byTargets) bySig.set(sig, byTargets = new WeakMap());
    let set = byTargets.get(targets);
    if (!set) {
      if (++scoreSets > SCORE_SETS) { scoreCache = new WeakMap(); scoreSets = 1; scoreCache.set(build, bySig = new Map()); bySig.set(sig, byTargets = new WeakMap()); }
      byTargets.set(targets, set = { value: new Map(), spill: new Map() });
    }
    return { value: set.value, spill: set.spill, keys };
  }

  // The level's plan: the day planned with each cast buff weighed by the rest of its fight (pickTurn), unless the day
  // planned turn by turn (as before 14 Nov 2026) deals more. A fight can't see what its turns cost the later fights
  // (Sorcery Points, a buff that would have lasted), so now and then the older plan is the better day; then it's kept.
  // window.DPR_PLAN_LOOK = false gives the older plan alone (for comparisons).
  function simulateLevel(build, level, ctx) {
    const off = typeof window !== "undefined" && window.DPR_PLAN_LOOK === false;
    if (off) return simulateLevelRaw(build, level, ctx, false);
    // Two lookaheads (27 Nov 2026): one weighing cast buffs and pool spending, one cast buffs only (the plan before then). The wider
    // one finds better fights, but a fight can't see the later fights, and its extra candidates can crowd out a buff the narrower
    // one weighs, so the best day of the two (and of the plain plan when either changed a turn) is kept.
    const looked = simulateLevelRaw(build, level, ctx, true), buffsOnly = simulateLevelRaw(build, level, ctx, "buffs");
    if (!looked.lookUsed && !buffsOnly.lookUsed) return looked;   // no turn was changed: the same day either way
    const plain = simulateLevelRaw(build, level, ctx, false);
    const dayOf = r => r.day + (ctx.countOthers ? r.dayOther : 0);
    return [looked, buffsOnly, plain].reduce((a, b) => (dayOf(b) > dayOf(a) + 1e-9 ? b : a));
  }
  // Two turn labels the same but for the slot they use ("(L2 pact slot)", "(free)"): package X's next best opening rules out both.
  const turnCore = l => String(l).replace(/\s*\((?:L\d+ (?:pact |extra )?slot|free)\)/g, "").trim();
  const sameTurn = (a, b) => turnCore(a) === turnCore(b);
  function simulateLevelRaw(build, level, ctx, look) {
    let lookUsed = false;
    const state = buildAtLevel(build, level);
    // ctx.allyNear: chance an ally is next to the target (Sneak Attack); the DPR page assumes one is.
    if (ctx.allyNear !== undefined) state.allyNear = ctx.allyNear;
    // ctx.range (package AD): cover, long range and an enemy within 5 feet for ranged attacks (plan/turn.js rangedHit). The party
    // simulator sets it; the DPR page leaves it out (an open field, as before).
    if (ctx.range) state.range = ctx.range;
    // ctx.dropTags: leave out every component and rider with one of these tags (the party
    // simulator prices a turn without a pet's or summon's attacks: the drake's Bite and Infused
    // Strikes, a construct's slams). An add-on left with nothing in it goes too.
    if (ctx.dropTags && ctx.dropTags.length) {
      const keep = c => !ctx.dropTags.includes(c.tag);
      const strip = o => Object.assign({}, o, o.components ? { components: o.components.filter(keep) } : {}, o.riders ? { riders: o.riders.filter(keep) } : {});
      state.options = state.options.map(strip);
      state.addons = state.addons.map(strip).filter(a => (a.components || []).length || a.spellMod);
      state.buffs = state.buffs.map(strip);
      state.castBuffs = state.castBuffs.map(strip);
    }
    // ctx.tagPlus { tag: n } (Aura of Hate, Import P 3e): + n to the damage of components and riders with that tag (a fiend or undead pet's or
    // summon's melee attacks).
    if (ctx.tagPlus && Object.keys(ctx.tagPlus).length) {
      const plus = c => (c.tag && ctx.tagPlus[c.tag] && c.dmg ? Object.assign({}, c, { dmg: `${c.dmg}+${ctx.tagPlus[c.tag]}` }) : c);
      const up = o => Object.assign({}, o, o.components ? { components: o.components.map(plus) } : {}, o.riders ? { riders: o.riders.map(plus) } : {});
      state.options = state.options.map(up); state.addons = state.addons.map(up); state.buffs = state.buffs.map(up); state.castBuffs = state.castBuffs.map(up);
    }
    // ctx.noReckless (party simulator, class templates): the turns without Reckless Attack: an attack
    // marked reckless rolls as rollWithout (normal, or Vex), and options that need it (Brutal Strike) go.
    if (ctx.noReckless) {
      // needsReckless on a component (Frenzy's rider): it goes too.
      const plain = c => (c.reckless ? Object.assign({}, c, { roll: c.rollWithout }) : c);
      const strip = o => Object.assign({}, o, o.components ? { components: o.components.filter(c => !c.needsReckless).map(plain) } : {});
      state.options = state.options.filter(o => !o.needsReckless).map(strip);
      state.addons = state.addons.map(strip);
    }
    // ctx.noReady (party simulator, import package B1): the turns without the Ready action.
    if (ctx.noReady) state.options = state.options.filter(o => !o.ready);
    // ctx.dropAddons (party simulator, import package B2): add-ons left out by name (Arcane Jolt, when its use heals instead).
    if (ctx.dropAddons) state.addons = state.addons.filter(a => !ctx.dropAddons.includes(a.name));
    // ctx.poolDelta: { pool: change } to the day's pools (the party simulator prices what one spell
    // slot is worth to the plan: the day with one fewer).
    if (ctx.poolDelta) {
      for (const [k, d] of Object.entries(ctx.poolDelta)) {
        if (state.pools[k]) state.pools[k] = Object.assign({}, state.pools[k], { max: Math.max(0, state.pools[k].max + d) });
      }
    }
    // The party simulator passes its own encounter's monsters (ctx.targets, ctx.targetCR).
    const row = ctx.targets ? { targets: ctx.targets, targetCR: ctx.targetCR, ac: null } : ctx.assumptions.pools[ctx.pool].byLevel[level - 1];
    const targets = row.targets;
    // ctx.noConcentration: the plan if this build can't keep a concentration spell going (lost it,
    // or spent its concentration on something else such as Bless).
    if (ctx.noConcentration) {
      const conc = new Set(state.buffs.concat(state.castBuffs).filter(b => b.concentration).map(b => b.id));
      state.options = state.options.filter(o => !conc.has(o.startsBuff));
      state.buffs = state.buffs.filter(b => !b.concentration);
    }
    // ctx.dropFightBuffs: fight-start buffs to leave out, from the party simulator's toggles (e.g.
    // Shillelagh not precast: it's then only up if a turn casts it).
    if (ctx.dropFightBuffs) state.buffs = state.buffs.filter(b => !ctx.dropFightBuffs.includes(b.id));
    const vs = variants(state);
    // Turn values shared between calls (14 Nov 2026): the simulator plans the same build against the same monsters many
    // times over with only the resources, the round limits or the day changed, and a turn's damage doesn't depend on
    // those. The build's own buffs are named by id; another character's by content as well (4 Dec 2026: before, a turn
    // under one went to this call's own cache, priced again by every call, about a fifth of a fight's time).
    const shared = sharedScores(build, level, ctx, targets, vs);
    const ownBuffs = shared ? new Set(state.buffs.concat(state.castBuffs).map(b => b.id).concat(vs.filter(v => v.newBuff).map(v => v.newBuff.id))) : null;
    const bkey = b => (ownBuffs.has(b.id) ? b.id : b.id + "#" + buffSig(b));
    const vkey = shared ? shared.keys : null;
    // Worked out once per turn and once per list of buffs in this call, not each time a turn is weighed (5 Dec 2026, speed
    // only: the same keys and values as before). A buff list is never changed once made (withConc and concat make new ones).
    const vInfo = new Map();
    const infoOf = v => {
      let i = vInfo.get(v);
      if (!i) {
        const costs = Object.entries(v.cost);
        i = { costs, dot: v.components.some(c => c.dot), weight: Object.keys(v.cost).reduce((s, r) => s + (slotLevelOf(r) || 0.5), 0), slots: slotsIn(v.cost) > 0,
          note: (v.newBuff ? v.newBuff.baseId || v.newBuff.id : "") + (look === "buffs" ? "" : "|" + costs.filter(([, n]) => n > 0).map(([r, n]) => r + n).sort().join(",")) };
        vInfo.set(v, i);
      }
      return i;
    };
    const bInfo = new WeakMap();
    const buffsOf = buffs => {
      let i = bInfo.get(buffs);
      if (!i) {
        i = { dot: buffs.some(b => (b.riders || []).some(r => r.dot)), ba: buffs.some(b => (b.components || []).some(c => c.bonusAction)),
          key: shared ? buffs.map(bkey).join(",") : buffs.map(b => b.id).join(","), conc: null };
        bInfo.set(buffs, i);
      }
      return i;
    };
    const cache = new Map();
    const value = (v, buffs) => {
      if (shared) {
        const bi = buffsOf(buffs);
        const vi = infoOf(v), dot = vi.dot || bi.dot;
        const ba = bi.ba ? (state.noBonusAction ? "B" : "b") : "";
        const key = vkey.get(v) + "|" + bi.key + "|" + (dot ? state.roundsLeft || 0 : "") + ba;
        let x = shared.value.get(key);
        if (x === undefined) { x = meanTurn(v, buffs, state, targets, ctx.mr); shared.value.set(key, x); }
        return x;
      }
      // Only damage over time depends on the rounds left, so other turns share one cache entry; a
      // buff's bonus-action component depends on whether the bonus action is free this round.
      const dot = v.components.some(c => c.dot) || buffs.some(b => (b.riders || []).some(r => r.dot));
      const ba = buffs.some(b => (b.components || []).some(c => c.bonusAction)) ? (state.noBonusAction ? "B" : "b") : "";
      const key = vs.indexOf(v) + "|" + buffs.map(b => b.id).join(",") + "|" + (dot ? state.roundsLeft || 0 : "") + ba;
      if (!cache.has(key)) cache.set(key, meanTurn(v, buffs, state, targets, ctx.mr));
      return cache.get(key);
    };
    const spillCache = new Map();
    const spill = (v, buffs) => {
      if (shared) {
        const key = vkey.get(v) + "|" + buffsOf(buffs).key;
        let x = shared.spill.get(key);
        if (x === undefined) { x = spillover(v, state, targets, ctx, buffs); shared.spill.set(key, x); }
        return x;
      }
      const key = vs.indexOf(v) + "|" + buffs.map(b => b.id).join(",");
      if (!spillCache.has(key)) spillCache.set(key, spillover(v, state, targets, ctx, buffs));
      return spillCache.get(key);
    };
    const score = (v, buffs) => value(v, buffs) + (ctx.countOthers ? spill(v, buffs) : 0);
    // A turn's spend (package S): the part paid only after a hit (v.onHit: a smite, a manoeuvre, Stunning Strike) at the turn's chance of
    // a hit, or of a crit for a smite held for one (v.payOn "crit"). The whole cost must still be there to take the turn (affordable).
    // With the turn's active buffs (8 Dec 2026): their to-hit and Advantage count (Bless, a Prone target), kept per turn and buff list.
    const oddsOf = new Map();
    const spendOf = (v, buffs = []) => {
      if (!v.onHit) return Object.entries(v.cost);
      const key = v.label + "|" + buffsOf(buffs).key;
      let o = oddsOf.get(key);
      if (!o) { o = hitOdds(v, state, targets, buffs); oddsOf.set(key, o); }
      const sh = v.payOn === "crit" ? o.crit : o.hit;
      return Object.entries(v.cost).map(([r, n]) => [r, n - (v.onHit[r] || 0) * (1 - sh)]);
    };
    // The largest single spend of each resource by any one turn.
    const chunk = {};
    for (const v of vs) for (const [r, n] of Object.entries(v.cost)) chunk[r] = Math.max(chunk[r] || 0, n);
    const affordable = (v, budget) => { for (const [r, n] of infoOf(v).costs) if (!((budget[r] || 0) >= n)) return false; return true; };
    const weight = v => infoOf(v).weight;
    // Casting a concentration buff ends any other concentration buff that's up (e.g. Storm
    // Sphere replaces Hex), so the new buff list drops those first. The same list each time for the same two (kept per call).
    const withConc = (buffs, nb) => {
      const bi = buffsOf(buffs), conc = bi.conc || (bi.conc = new Map());
      let out = conc.get(nb);
      if (!out) { out = (nb.concentration ? buffs.filter(b => !b.concentration) : buffs).concat(nb); conc.set(nb, out); }
      return out;
    };
    const withNew = (v, buffs) => (v.newBuff ? withConc(buffs, v.newBuff) : buffs);
    // A cast buff isn't recast while it's already up.
    const blocked = (v, buffs) => v.newBuff && buffs.some(b => (b.baseId || b.id) === v.newBuff.baseId);

    // What a cast buff adds to each later round: the best free turn with it minus without it
    // (negative when it replaces a better concentration buff).
    const gainCache = new Map();
    const bestFree = bs => Math.max(0, ...vs.filter(v => !Object.keys(v.cost).length && !v.newBuff).map(v => score(v, bs)));
    function buffGain(buffs, nb) {
      const key = buffs.map(b => b.id).join(",") + "+" + nb.id;
      if (!gainCache.has(key)) {
        gainCache.set(key, bestFree(withConc(buffs, nb)) - bestFree(buffs));
      }
      return gainCache.get(key);
    }

    // With ctx.countOthers the build picks turns by total damage to every creature;
    // otherwise by damage to the primary target alone. Both figures are always reported.
    // noBonusAction: a buff started this turn already used it (e.g. entering Rage).
    // roundsLeft: later rounds in this fight, over which a newly cast buff keeps paying off.
    // noSlot: a buff started this turn already spent its spell slot (e.g. Hex opening the fight),
    // so the turn can't spend another (2024: one spell slot per turn).
    // out (optional): filled with the best turn for each buff cast (or none) and each set of pools spent, for pickTurn.
    function bestTurn(budget, buffs, noBonusAction = false, roundsLeft = 0, noSlot = false, out = null) {
      // Damage over time (Searing Smite) is worth more with more rounds to come.
      state.roundsLeft = roundsLeft;
      state.noBonusAction = noBonusAction;   // a buff's bonus-action swing can't happen this round
      let best = null, bestScore = -1;
      const note = (v, s) => {
        // One candidate a buff cast and a set of pools spent (27 Nov 2026: Flurry of Blows' 1 Focus and Quivering Palm's 4 were one
        // key, so pickTurn never weighed one against the other).
        const k = infoOf(v).note;
        if (!out[k] || s > out[k].s + 1e-9) out[k] = { v, s };
      };
      for (const v of vs) {
        if (!affordable(v, budget)) continue;
        if (noBonusAction && v.bonusAction) continue;
        if (noSlot && infoOf(v).slots) continue;
        if (blocked(v, buffs)) continue;
        if ((v.option.round1Only || v.round1Only) && state.round > 1) continue;
        // ctx.noOpening (package X, X7a): that turn ruled out in round 1, for "the next best opening" (the day planned again without it).
        if (ctx.noOpening && state.round === 1 && sameTurn(v.label, ctx.noOpening)) continue;   // on any slot level (Hex on a level 1 or a pact slot)
        // needsBuffUp: a turn only allowed while that buff is up (two Metamagic options: Innate Sorcery).
        if (v.needsBuffUp && !withNew(v, buffs).some(b => (b.baseId || b.id) === v.needsBuffUp)) continue;
        if (v.option.needsEmpty && (budget[v.option.needsEmpty] || 0) > 0) continue;
        let s = score(v, withNew(v, buffs));
        if (v.newBuff && roundsLeft > 0) s += roundsLeft * buffGain(buffs, v.newBuff);
        if (out) note(v, s);
        if (!best || s > bestScore + 1e-9 || (Math.abs(s - bestScore) <= 1e-9 && weight(v) < weight(best))) { best = v; bestScore = s; }
      }
      // noOpening left nothing to take (the ruled-out turn was the only one): no other opening, so the same turn.
      if (!best && ctx.noOpening && state.round === 1) {
        const keep = ctx.noOpening; ctx.noOpening = null;
        try { return bestTurn(budget, buffs, noBonusAction, roundsLeft, noSlot, out); } finally { ctx.noOpening = keep; }
      }
      const bs = withNew(best, buffs);
      return { v: best, val: value(best, bs), other: spill(best, bs), newBuff: best.newBuff };
    }

    // The fight's turn, with a cast buff weighed by what the rest of the fight really does with it (Adam, 14 Nov 2026:
    // "In game you would never buff yourself just to make a basic attack the next turn"). bestTurn alone values a new
    // buff's later rounds by the best free turn with it up (buffGain), so Conjure Minor Elementals never saw the
    // Scorching Rays cast under it. Here each candidate turn (bestTurn's own pick, the best turn casting each other buff,
    // and the best turn casting none) is followed by the rest of the fight played with bestTurn's rules from the
    // resources left, and the largest total is taken. bestTurn's pick is one of the candidates, so the fight never
    // comes out worse than before. active: the buffs that last (without this round's extras); later(r): the turn
    // limits and other buffs of a later round r; outlasts(b): the buff is still up in a later fight.
    // What a single fight can't see is left to bestTurn: its pick stands when it casts a buff that outlasts the fight
    // (Hex, Hunter's Mark), no candidate may end one that's up, and another turn replaces the pick only when the fight
    // gains more than LOOK_MARGIN of its total (the resources it spends are the later fights' too).
    const LOOK_MAX = 4, LOOK_MARGIN = 0.02;
    let lookMemo = new Map();   // cleared at the start of each fight
    function pickTurn(budget, buffs, noBonusAction, roundsLeft, noSlot, active, round, later, outlasts) {
      const out = roundsLeft > 0 && look ? {} : null;
      const base = bestTurn(budget, buffs, noBonusAction, roundsLeft, noSlot, out);
      if (!out || (base.v.newBuff && outlasts(base.v.newBuff))) return base;
      const ends = v => v.newBuff && v.newBuff.concentration && active.some(b => b.concentration && outlasts(b));
      const cands = Object.values(out).filter(c => c.v !== base.v && !ends(c.v)).sort((x, y) => y.s - x.s).slice(0, LOOK_MAX - 1).map(c => c.v);
      // Nothing to weigh unless some candidate, or the pick itself, casts a buff or spends from a pool (27 Nov 2026: a Quivering Palm
      // round a little better than Flurry of Blows left the fight's later rounds without Focus).
      const spends = v => Object.keys(v.cost || {}).length > 0;
      if (!cands.length || (!base.v.newBuff && !cands.some(v => v.newBuff) && (look === "buffs" || !spends(base.v)))) return base;
      const kept = { round: state.round, roundsLeft: state.roundsLeft, noBonusAction: state.noBonusAction };
      const last = round + roundsLeft;
      // The rest of the fight from round r on, by bestTurn's rules. Remembered by what's left and what's up (lookMemo,
      // one fight's worth): the next round's own weighing starts from a state this round already played out.
      const rest = (b, act, r) => {
        if (r > last) return 0;
        const key = r + "|" + Object.keys(b).map(k => k + b[k]).join(",") + "|" + act.map(x => x.id).join(",");
        if (lookMemo.has(key)) return lookMemo.get(key);
        const l = later(r);
        state.round = r;
        const t = bestTurn(b, l.extra.length ? act.concat(l.extra) : act, l.limited, last - r, l.limited);
        const nb = Object.assign({}, b);
        for (const [k, n] of spendOf(t.v, act)) nb[k] -= n;
        const sum = t.val + (ctx.countOthers ? t.other : 0) + rest(nb, t.newBuff ? withConc(act, t.newBuff) : act, r + 1);
        lookMemo.set(key, sum);
        return sum;
      };
      const total = v => {
        const b = Object.assign({}, budget);
        for (const [r, n] of spendOf(v, withNew(v, buffs))) b[r] -= n;
        state.round = kept.round; state.roundsLeft = kept.roundsLeft; state.noBonusAction = kept.noBonusAction;
        return score(v, withNew(v, buffs)) + rest(b, v.newBuff ? withConc(active, v.newBuff) : active, round + 1);
      };
      const baseTotal = total(base.v);
      let pick = base.v, top = baseTotal + LOOK_MARGIN * Math.abs(baseTotal);
      for (const v of cands) { const s = total(v); if (s > top + 1e-9) { top = s; pick = v; } }
      state.round = kept.round; state.roundsLeft = kept.roundsLeft; state.noBonusAction = kept.noBonusAction;
      if (pick === base.v) return base;
      lookUsed = true;
      const bs = withNew(pick, buffs);
      return { v: pick, val: value(pick, bs), other: spill(pick, bs), newBuff: pick.newBuff };
    }

    // A buff cost of { slot: n } means n of the lowest-level spell slot available, of any kind.
    function resolveCost(cost, budget) {
      const out = {};
      for (const [r, n] of Object.entries(cost || {})) {
        if (r !== "slot") { out[r] = n; continue; }
        let pool = null;
        for (let s = 1; s <= state.maxSlot && !pool; s++) {
          pool = SLOT_KINDS.map(k => `${k}${s}`).find(p => (budget[p] || 0) >= n) || null;
        }
        if (!pool) return null;
        out[pool] = n;
      }
      return out;
    }

    // Start each fight-start buff that's affordable. Buffs in `carried` (lasts longer than a fight)
    // are still running from an earlier fight and cost nothing again.
    function startBuffs(budget, spend, carried = []) {
      const active = [...carried];
      active.slotSpent = false;   // whether starting these spent a spell slot (round 1's one slot)
      for (const b of state.buffs) {
        if (carried.some(x => (x.baseId || x.id) === b.id)) continue;
        const cost = resolveCost(b.cost, budget);
        if (cost && Object.entries(cost).every(([r, n]) => (budget[r] || 0) >= n)) {
          for (const [r, n] of Object.entries(cost)) { budget[r] -= n; spend[r] = (spend[r] || 0) + n; }
          // Its duration can depend on the slot it took (e.g. Hex): fix it now.
          const slot = Math.max(0, ...Object.keys(cost).map(slotLevelOf));
          if (slot) active.slotSpent = true;
          active.push(b.lasts === undefined ? b : Object.assign({}, b, { lasts: resolveLasts(b, slot, state.vars) }));
        }
      }
      return active;
    }

    const free = {}, freeBuffs = state.buffs.filter(b => !b.cost);
    const atWill = bestTurn(free, []);
    // The main attack: the best turn with no cost under these buffs, not a buff's cast. Hit %, Atk
    // and the party simulator's rescues read it, so a caster's is its cantrip, not its weapon.
    function mainTurn(buffs) {
      let best = null, bestScore = -Infinity;
      for (const v of vs) {
        if (Object.keys(v.cost).length || v.newBuff || v.option.round1Only) continue;
        if (v.needsBuffUp && !buffs.some(b => (b.baseId || b.id) === v.needsBuffUp)) continue;
        const s = score(v, buffs);
        if (s > bestScore + 1e-9) { best = v; bestScore = s; }
      }
      return best;
    }

    // Nova: round 1 of a fresh day, everything available.
    const fullBudget = Object.fromEntries(Object.entries(state.pools).map(([k, p]) => [k, p.max]));
    const novaBudget = Object.assign({}, fullBudget);
    const novaBuffs = startBuffs(novaBudget, {});
    const nova = bestTurn(novaBudget, novaBuffs, novaBuffs.some(b => b.bonusAction), 0, novaBuffs.slotSpent);

    // The day: F fights of R rounds. ctx.restAfter: the fights a short rest follows (DPR_DAY);
    // without it, S short rests spaced evenly.
    const F = ctx.fights, R = ctx.rounds, S = ctx.shortRests;
    const restAfter = new Set(ctx.restAfter || []);
    if (!ctx.restAfter) for (let k = 1; k <= S; k++) restAfter.add(Math.round((F * k) / (S + 1)));
    // build.restFail { share, minLevel } (Mist Walker's Poisoned Roots, Import P 3e fixes): that share of its short rests (rounded) give
    // nothing: the day's last ones refill no pool (buffs still end).
    const failShare = build.restFail && level >= (build.restFail.minLevel || 1) ? Math.min(1, Math.max(0, Number(DPR.fill(build.restFail.share, state.vars)) || 0)) : 0;
    const failedRests = new Set([...restAfter].sort((a, b) => b - a).slice(0, Math.round(restAfter.size * failShare)));
    // ctx.fightWeights: one a fight, or by level (DPR_DAY: each fight's XP at this level).
    const fightWeights = typeof ctx.fightWeights === "function" ? ctx.fightWeights(level) : ctx.fightWeights;
    const remaining = Object.assign({}, fullBudget);
    const arSlots = state.arcaneRecovery ? arcaneRecoverySlots(state) : null;
    let arUsed = false, dayTotal = 0, fight1 = 0, dayOther = 0, fight1Other = 0, fightHit = 0, fightHitValue = 0, fightHitAdv = 0, fightAttacks = 0, fightWeapon = 0;
    let carried = [];
    const refills = {};
    const fightTotals = [];
    const dayPlan = [];  // what the build does each round of each fight

    for (let f = 1; f <= F; f++) {
      // Spread each pool over the fights left before it next refills.
      const allowance = {};
      for (const [r, p] of Object.entries(state.pools)) {
        let left = F - f + 1;
        if (p.refresh !== "long") {
          let next = [...restAfter].filter(x => x >= f).sort((a, b) => a - b)[0];
          left = next ? next - f + 1 : F - f + 1;
        }
        // ctx.fightWeights [one a fight]: a long-rest pool is spent by these shares, not evenly: what the
        // running total calls for so far, less what's gone (a level 9 slot waits for the day's big fight).
        if (fightWeights && p.refresh === "long") {
          const sum = fightWeights.reduce((s, w) => s + w, 0), upTo = fightWeights.slice(0, f).reduce((s, w) => s + w, 0) / sum;
          const due = Math.max(0, Math.round(p.max * upTo) - (p.max - remaining[r]));
          allowance[r] = Math.min(remaining[r], due > 0 ? Math.max(due, chunk[r] || 0) : 0);
          continue;
        }
        // Never less than one full use, so a 2-point Quickened Spell can fit even when the
        // even share per fight is under 2.
        allowance[r] = Math.min(remaining[r], Math.max(Math.ceil(remaining[r] / left), chunk[r] || 0));
      }
      const spend = {};
      const buffs = startBuffs(allowance, spend, carried);
      // The main attack each round, with the build's own buffs up after that round's turn (a
      // Shillelagh or Hex cast that turn counts from then on), averaged over the fight's rounds.
      let roundHit = 0, roundValue = 0, roundAdv = 0, roundAttacks = 0, roundWeapon = 0;
      const mainRound = own => {
        const main = mainTurn(own);
        roundHit += mainHitChance(state, targets, own, main) || 0;
        roundAttacks += mainAttacks(state, main, own);
        const first = main && main.components.find(c => c.type === "attack" && isEnabled(c, state.vars, own));
        // Weapon mastery needs a weapon attack: not a spell's (spell: true) or a companion's. Hand-written
        // builds tag their weapons in their own way (Tearulai), so the tag isn't read.
        if (first && !first.spell && !first.companion) roundWeapon++;
        if (ctx.hitValue) {
          const v = mainHitValue(state, targets, own, main);
          roundValue = v === null || roundValue === null ? null : roundValue + v;
          roundAdv += mainHitChance(state, targets, own.concat({ id: "adv", name: "Advantage", advantage: true }), main) || 0;
        }
      };
      const startedWithBonusAction = buffs.some(b => b.bonusAction && !carried.includes(b));
      const lasts = b => (b.lasts !== undefined ? b.lasts : "fight");   // resolved when the buff started
      // The later fights of the day a buff is still up for (its lasts: to the next short rest, the day, or n rests more).
      const fightsLater = b => {
        const l = lasts(b);
        if (l === "fight") return 0;
        let n = 0, rests = typeof l === "number" ? l : l === "day" ? Infinity : 0;
        for (let g = f; g < F; g++) { if (restAfter.has(g)) { if (rests <= 0) break; rests--; } n++; }
        return n;
      };
      lookMemo = new Map();
      let fightTotal = 0, fightOther = 0, active = buffs;
      const plan = [], planValues = [], planOthers = [], planCosts = [], planEffects = [], planBonus = [];
      for (let round = 1; round <= R; round++) {
        // ctx.roundBuffs(round): effects from other party members this round (Bless, a Prone
        // target, ...), as buffs with ids; they don't take concentration from this build.
        const extra = ctx.roundBuffs ? ctx.roundBuffs(round) : [];
        // ctx.limitRound: in that round the turn has no bonus action and no spell slot (the party
        // simulator's bonus-action spells and Help take them).
        const limited = ctx.limitRound === round;
        // ctx.limitBonusRound (package AF): in that round only the bonus action is gone (a bonus action that isn't a slotted spell).
        const noBonus = limited || ctx.limitBonusRound === round;
        // state.round1 (class templates): { buffs: [{ buff, share }], extraTurn } in the fight's first
        // round only. A buff with share < 1 (Assassinate's Advantage: against the creatures that haven't
        // acted yet) is mixed in by that share; extraTurn (Thief's Reflexes) gives a second turn.
        const r1 = round === 1 && state.round1 ? state.round1 : null;
        const r1Full = r1 ? (r1.buffs || []).filter(b => b.share >= 1).map(b => b.buff) : [];
        const r1Part = r1 ? (r1.buffs || []).find(b => b.share < 1) : null;
        const roundActive = (extra.length ? active.concat(extra) : active).concat(r1Full);
        state.round = round;
        const t = pickTurn(allowance, r1Part ? roundActive.concat(r1Part.buff) : roundActive, (round === 1 && startedWithBonusAction) || noBonus, R - round, (round === 1 && buffs.slotSpent) || limited, active, round,
          r => ({ extra: ctx.roundBuffs ? ctx.roundBuffs(r) : [], limited: ctx.limitRound === r }), b => fightsLater(b) > 0);
        if (r1Part) {
          const without = withNew(t.v, roundActive);
          t.val = r1Part.share * t.val + (1 - r1Part.share) * value(t.v, without);
          t.other = r1Part.share * t.other + (1 - r1Part.share) * spill(t.v, without);
        }
        for (const [r, n] of spendOf(t.v, roundActive)) { allowance[r] -= n; spend[r] = (spend[r] || 0) + n; }
        if (t.newBuff) active = withConc(active, t.newBuff);  // lasts the rest of this fight
        let label = t.v.label, costs = Object.fromEntries(spendOf(t.v, roundActive)), fx = effectsOf(t.v);
        if (r1 && r1.extraTurn) {
          const t2 = bestTurn(allowance, active.concat(extra, r1Full), false, R - round, false);
          t.val += t2.val; t.other += t2.other;
          label = `${label} / ${t2.v.label}`; fx = fx.concat(effectsOf(t2.v));
          for (const [r, n] of spendOf(t2.v, active.concat(extra, r1Full))) { allowance[r] -= n; spend[r] = (spend[r] || 0) + n; costs[r] = (costs[r] || 0) + n; }
          if (t2.newBuff) active = withConc(active, t2.newBuff);
        }
        mainRound(active);
        // Whether this round's bonus action is used: by the turn, or by a buff started with it in round 1.
        planBonus.push(!!t.v.bonusAction || (round === 1 && startedWithBonusAction) || limited);
        plan.push(label);
        planValues.push(t.val);
        planOthers.push(t.other);
        planCosts.push(costs);
        planEffects.push(fx);
        fightTotal += t.val;
        fightOther += t.other;
      }
      fightHit += roundHit / R;
      fightAttacks += roundAttacks / R;
      fightWeapon += roundWeapon / R;
      if (ctx.hitValue) {
        fightHitValue = roundValue === null || fightHitValue === null ? null : fightHitValue + roundValue / R;
        fightHitAdv += roundAdv / R;
      }
      // Whatever is still up at the end of the fight and lasts longer carries into the next one.
      carried = active.filter(b => lasts(b) === "rest" || lasts(b) === "day" || typeof lasts(b) === "number");
      for (const [r, n] of Object.entries(spend)) remaining[r] -= n;
      fightTotals.push(fightTotal);
      // starts: the fight-start buffs that take round 1's bonus action (Rage), for the opening's name (package X; Adam: "I don't see Jarrod raging on his opening turn").
      dayPlan.push({ starts: buffs.filter(b => b.bonusAction && !carried.includes(b)).map(b => b.name), buffs: buffs.map(b => b.name), buffIds: active.map(b => b.baseId || b.id), turns: plan, bonus: planBonus, values: planValues, others: planOthers, costs: planCosts, effects: planEffects, spend: Object.assign({}, spend), total: fightTotal });
      dayTotal += fightTotal;
      dayOther += fightOther;
      if (f === 1) { fight1 = fightTotal / R; fight1Other = fightOther / R; }

      if (restAfter.has(f)) {
        // "rest" buffs end at a short rest; "day" buffs (concentration kept up through it) carry on;
        // a number n carries on with one rest fewer to go (0 left: it ends at the next rest).
        carried = carried.flatMap(b => {
          const l = lasts(b);
          if (l === "day") return [b];
          if (typeof l === "number" && l > 0) return [Object.assign({}, b, { lasts: l > 1 ? l - 1 : "rest" })];
          return [];
        });
        if (!failedRests.has(f)) for (const [r, p] of Object.entries(state.pools)) {
          if (p.refresh === "short") remaining[r] = p.max;
          else if (typeof p.refresh === "number") remaining[r] = Math.min(p.max, remaining[r] + p.refresh);
          else if (typeof p.refresh === "object" && (refills[r] || 0) < p.refresh.times) {
            // e.g. Sorcerous Restoration: regain some on a short rest, once a day
            remaining[r] = Math.min(p.max, remaining[r] + p.refresh.short);
            refills[r] = (refills[r] || 0) + 1;
          }
        }
        if (arSlots && !arUsed) {
          for (const [r, n] of Object.entries(arSlots)) remaining[r] = Math.min(state.pools[r].max, remaining[r] + n);
          arUsed = true;
        }
      }
    }

    return {
      lookUsed,   // a turn was changed by weighing a buff over the rest of its fight (pickTurn)
      level,
      targetCR: row.targetCR,
      ac: row.ac,
      // The main attack's to-hit (a spell attack for a caster), or null when it makes no attack roll.
      atk: mainToHit(state, mainTurn(freeBuffs), freeBuffs),
      atkName: (mainTurn(freeBuffs) || {}).label || "",
      dc: state.vars.dc,
      // With free fight-start effects only (a precast Shillelagh), not paid ones like Sacred Weapon.
      hitPct: mainHitChance(state, targets, freeBuffs, mainTurn(freeBuffs)),
      // With each fight's opening buffs (Sacred Weapon, Rage, ...), averaged over the day.
      hitPctDay: fightHit / F,
      // ctx.hitValue: damage one more main-attack hit adds, with each fight's opening buffs (day average).
      hitValueDay: ctx.hitValue && fightHitValue !== null ? fightHitValue / F : null,
      hitPctAdvDay: ctx.hitValue ? fightHitAdv / F : null,   // the same attack given Advantage
      // The main turn's own attack rolls (Extra Attack, beams, a bonus-action attack; not a pet's), day average.
      attacksDay: fightAttacks / F,
      weaponShareDay: fightWeapon / F,   // the share of rounds whose main attack is a weapon attack
      atWill: atWill.val,
      atWillLabel: atWill.v ? atWill.v.label : "",
      nova: nova.val,
      novaLabel: nova.v ? [...novaBuffs.map(b => b.name), nova.v.label].join(" + ") : "",
      // The same in two parts (Adam, 26 Nov 2026: the builder's tooltip separates what's up from before the fight from the round).
      // A buff taking the bonus action is cast this round, not before the fight.
      novaUp: novaBuffs.filter(b => !b.bonusAction).map(b => b.name),
      novaTurn: nova.v ? [...novaBuffs.filter(b => b.bonusAction).map(b => `${b.name} (bonus action)`), nova.v.label].join(" + ") : "",
      fight1,
      day: dayTotal / (F * R),
      fightTotals,
      dayPlan,
      // Damage to other creatures, kept apart from single-target DPR.
      atWillOther: atWill.other,
      novaOther: nova.other,
      fight1Other,
      dayOther: dayOther / (F * R),
    };
  }

  function runBuild(build, ctx) {
    const from = build.levelRange ? build.levelRange[0] : 1, to = build.levelRange ? build.levelRange[1] : 20;
    const rows = [];
    for (let l = from; l <= to; l++) rows.push(simulateLevel(build, l, ctx));
    return rows;
  }

  // Every turn option at one level: damage on paper (every attack hits, every save fails)
  // against what is expected to land, with the hit or fail chance that explains the gap.
  function optionBreakdown(build, level, ctx) {
    const state = buildAtLevel(build, level);
    const targets = ctx.assumptions.pools[ctx.pool].byLevel[level - 1].targets;
    const vars = state.vars;
    const avg = f => targets.reduce((s, t) => s + f(t), 0) / targets.length;
    // Fight-start buffs (Rage, Hex, Sacred Weapon) are shown as active, as they are in play.
    return variants(state).map(v => {
      // A turn that casts a buff (e.g. Quickened Conjure Minor Elementals) is shown with it up.
      const buffs = v.newBuff ? state.buffs.concat(v.newBuff) : state.buffs;
      const enabled = c => isEnabled(c, vars, buffs);
      const buffRiders = [].concat(...buffs.map(b => (b.riders || []).filter(enabled)));
      const o = v.option, minSlot = o.slot ? (o.slot.min || 1) : 0;
      const comps = v.components.concat(...buffs.map(b => b.components || [])).filter(enabled);
      const hasAttack = comps.some(c => c.type === "attack");
      const riders = comps.filter(c => c.type === "rider").concat(hasAttack ? buffRiders : []);
      // Type-limited riders (vs: "undead") are left off "on paper"; Expected counts them per target.
      const everyHit = riders.filter(r => r.on === "everyHit" && !r.vs)
        .reduce((s, r) => { const m = damageMeans(fill(r.dmg, vars), diceMods(r, vars)); return s + m.dice + m.flat; }, 0);
      let paper = 0;
      const checks = [];
      for (const c of comps.concat(hasAttack ? buffRiders : [])) {
        const { dmg, count } = scaled(c, v.slotLevel, minSlot, vars);
        const m = damageMeans(dmg, diceMods(c, vars)), mean = m.dice + m.flat;
        if (c.type === "attack" && !c.condition && !c.othersOnly) {
          paper += count * (mean + everyHit);
          const bonus = num(c.toHit !== undefined ? c.toHit : "{atk}", vars) + buffToHit(buffs, c, vars);
          const crit = c.critOn ? num(c.critOn, vars) : 20;
          checks.push({ kind: "hit", count, pct: avg(t => hitChances(bonus, t[0], crit, attackRoll(c, buffs, vars)).p) });
        } else if (c.type === "save") {
          paper += count * mean;
          const dc = num(c.dc !== undefined ? c.dc : "{dc}", vars) + buffDC(buffs, c, vars);
          checks.push({
            kind: "save", ability: c.ability, onSave: c.onSave || "none", dc,
            pct: avg(t => saveFail(dc, t[ABIL_INDEX[c.ability]], ctx.mr && c.magical !== false && t[MR_INDEX] === 1)),
          });
        } else if (c.type === "auto" && !c.others) {
          paper += count * mean;
          checks.push({ kind: "auto" });
        } else if (c.on && c.on !== "everyHit" && !c.vs) {  // a rider, from the option or a buff
          paper += mean;
          if (c.save) {
            const dc = num(c.save.dc !== undefined ? c.save.dc : "{dc}", vars);
            checks.push({
              kind: "save", ability: c.save.ability, onSave: c.save.onSave || "none", dc, onHit: true,
              pct: avg(t => saveFail(dc, t[ABIL_INDEX[c.save.ability]], ctx.mr && c.save.magical !== false && t[MR_INDEX] === 1)),
            });
          }
        }
      }
      const expected = meanTurn(v, buffs, state, targets, ctx.mr);
      for (const c of comps) {
        if (c.type === "attack" && c.leap) {
          checks.push({ kind: "leap", max: Math.min(ctx.others || 0, c.leap.max === "slot" ? v.slotLevel : num(c.leap.max, vars)) });
        } else if (c.type === "save" && c.area) {
          checks.push({ kind: "area", caught: areaCaught(c, ctx, vars) });
        }
      }
      if (v.newBuff) checks.push({ kind: "buff", name: v.newBuff.name });
      const other = spillover(v, state, targets, ctx, buffs);
      return { label: v.label, slotLevel: v.slotLevel, cost: v.cost, paper, expected, other, checks };
    }).sort((a, b) => (b.expected + (ctx.countOthers ? b.other : 0)) - (a.expected + (ctx.countOthers ? a.other : 0)));
  }

  // This part's names, for the others.
  Object.assign(E, {
    arcaneRecoverySlots, SCORE_PLAN_ONLY, SCORE_SETS, scoreCache, scoreSets, clearScores, sharedScores, simulateLevel, simulateLevelRaw, runBuild,
    optionBreakdown
  });
})();
