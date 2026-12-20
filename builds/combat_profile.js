// The builder's combat profile (Adam, 26 Nov 2026; spec: combat_effectiveness_visualisation_spec.md, rulings in OPEN_QUESTIONS.md V1-V8).
// Eight axes, 0-100 with 50 on the curve for the level, for the radial chart in builder.html:
//   Burst, Sustained, AOE    against the median of every subclass template at that level (data/profile_baseline.js)
//   Support, Protection      Teamwork by impact (rulings T1-T8): hit points a day the character's help adds to its allies' damage
//                            and keeps off them, against the subclass templates' median. The spec's Teamwork portfolio is still
//                            measured (tests), no longer shown (Adam, 4 Dec 2026).
//   Saves, AC                against the monster books' median save DC and attack bonus for the level (data/assumptions.js)
//   HP                       against the spec's d8 + 2 CON character
// The character is scored without its item table (the baseline builds carry no items); the sheet's own fields stay.
//
// DPR_PROFILE.measure(sheet, L, ctx) → the raw numbers; DPR_PROFILE.score(raw) → the axes; DPR_PROFILE.metrics(build, L, ctx) →
// the DPR numbers alone (the baseline tool uses it, so the character and the baseline are measured the same way).
(function () {
  "use strict";
  const ABILS = ["str", "dex", "con", "int", "wis", "cha"];
  // AOE (Adam, 27 Nov 2026, option B): the damage a round, over the whole day, that lands on the other creatures when every fight has
  // the target and AOE_OTHERS more (each area catches its 2024 DMG count); the planner spends the slots and pools as it would. The
  // best single round against the group is kept for the tooltip.
  const AOE_OTHERS = 4;
  const clampScore = v => Math.min(100, Math.max(0, Math.round(v)));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const median = xs => { const s = xs.slice().sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
  const AXES = [
    { id: "burst", name: "Burst", group: "offense" }, { id: "sustained", name: "Sustained", group: "offense" }, { id: "aoe", name: "AOE", group: "offense" },
    { id: "support", name: "Support", group: "team" }, { id: "protection", name: "Protection", group: "team" },
    { id: "saves", name: "Saves", group: "defense" }, { id: "hp", name: "HP", group: "defense" }, { id: "ac", name: "AC", group: "defense" },
  ];
  const tier = s => (s > 60 ? "Strong" : s >= 40 ? "On curve" : "Low");
  const levelRow = L => window.DPR_ASSUMPTIONS.pools.monsterBooks.byLevel[L - 1];
  const baseHp = L => 10 + 6.5 * (L - 1);
  // The slot weighting the spec gives AOE: the slots in the character's top two spell levels (pact slots count at their level).

  // Sustained's long day (Adam, 27 Nov 2026): the damage a character keeps up when the day runs long, its own resource pool deciding
  // what lasts (Rage and short-rest features stretch across it, slots and nova features thin out): the standard day twice over,
  // 8 fights with 2 short rests (after the 3rd and 6th), the builder's rounds a fight.
  const LONG_DAY = { fights: ["low", "moderate", "moderate", "high", "low", "moderate", "moderate", "high"], enemies: Array(8).fill("mixed"), restsAfter: [3, 6] };
  // The three DPR numbers and the AOE value for a build at L (ctx: the builder's day).
  function metrics(build, L, ctx) {
    const st = DPR.buildAtLevel(build, L);
    // hitValue: the plan also reports what one more hit of the main at-will attack is worth (the party simulator's rescue price).
    const r = DPR.simulateLevel(build, L, Object.assign({}, ctx, { hitValue: true }));
    const g = DPR.simulateLevel(build, L, Object.assign({}, ctx, { countOthers: true, others: AOE_OTHERS }));
    const longDay = DPR_DAY.ctx(Object.assign({}, LONG_DAY, { rounds: ctx.rounds || DPR_DAY.DEFAULT.rounds }));
    const lg = DPR.simulateLevel(build, L, Object.assign({}, ctx, longDay));
    return {
      atWill: r.atWill, day: r.day, burst: r.nova, sustained: lg.day, longLabel: `${LONG_DAY.fights.length} fights, ${LONG_DAY.restsAfter.length} short rests`,
      aoe: g.dayOther || 0, aoeRound: g.nova + (g.novaOther || 0), aoeDayAll: g.day + (g.dayOther || 0),
      // The share of the day's group damage landing on the other creatures (the baseline's area line counts templates with a quarter or more).
      aoeOtherShare: (g.dayOther || 0) / Math.max(1e-9, g.day + (g.dayOther || 0)),
      atWillLabel: r.atWillLabel, novaLabel: r.novaLabel, aoeLabel: g.novaLabel, st,
      novaParts: { up: r.novaUp || [], turn: r.novaTurn || "" }, aoeParts: { up: g.novaUp || [], turn: g.novaTurn || "" },
      // What this build is as an ally (the baseline's average ally is the median of these): attacks a round, hit chance, what one
      // more hit of its main attack is worth over the day (attack rolls only: a save spell's damage isn't a hit; null without
      // one), damage a round, AC, HP, saves, attack bonus.
      asAlly: (() => {
        const num = x => Number(DPR.fill(x, st.vars)), d = build.defence, attacks = r.attacksDay || 1, hit = r.hitPctDay || r.hitPct || 0.6;
        return { attacks, hit, perHit: r.hitValueDay > 0 ? r.hitValueDay : null, dpr: r.day, ac: num(d.ac), hp: num(d.hp), atk: r.atk || st.vars.atk,
          saves: Object.fromEntries(ABILS.map(a => [a, num(d.saves[a])])) };
      })(),
    };
  }

  // A d-expression's mean ("2d4", "1d{bardDie}" once filled), or the number itself.
  // Any sum of dice and numbers ("1d10+4+10", "2d8-1"); a plain number as it is.
  const meanOf = x => {
    const s = String(x).replace(/\s/g, "");
    if (!/^[+-]?(\d+(d\d+)?)([+-]\d+(d\d+)?)*$/.test(s)) return Number(s) || 0;
    return (s.match(/[+-]?\d+(d\d+)?/g) || []).reduce((sum, term) => { const m = /^([+-]?)(\d+)(?:d(\d+))?$/.exec(term), sign = m[1] === "-" ? -1 : 1;
      return sum + sign * (m[3] ? Number(m[2]) * (Number(m[3]) + 1) / 2 : Number(m[2])); }, 0);
  };

  // Teamwork & Control options at L, each { name, potency, grows }: the spec's scores, from the engines' own data.
  // A feature counts as a spell of the level it's gained at (that level / 3, rounded up), and climbs with the character (level / 3)
  // only while the feature itself grows (Adam, 26 Nov 2026: Bend Luck's fixed 2d4 outscored Hold Person at 16): its die, pool or
  // healing is bigger than when gained, or it has more uses, from class levels (Portent's third die at Wizard 14). A size or uses
  // that follow an ability modifier don't count, or every feature would grow with an Ability Score Improvement.
  function teamwork(build, st, L) {
    const vars = st.vars, num = x => Number(DPR.fill(x, vars)), on = x => (x.minLevel || 1) <= L && (!x.maxLevel || x.maxLevel >= L);
    const S = (window.SIM && window.SIM.SPELLS) || {}, row = levelRow(L), best = new Map(), states = {};
    const stateAt = l => states[l] || (states[l] = DPR.buildAtLevel(build, Math.max(1, l)));
    const val = (x, v) => meanOf(DPR.fill(String(x), v));
    function grows(x, size, gain) {
      // Ability modifiers held at the gain level's: growth from class levels only (Flash of Genius adds INT, which isn't growth).
      const g = stateAt(gain).vars, held = Object.assign({}, vars, Object.fromEntries(ABILS.map(a => [a, g[a]])));
      if (size !== undefined && Math.abs(val(size, held) - val(size, g)) > 1e-9) return "size";
      const uses = x && (x.uses !== undefined ? x.uses : typeof x.seat === "string" ? x.seat : undefined);
      if (uses !== undefined && val(uses, held) > val(uses, g) + 1e-9) return "uses";
      return "";
    }
    const featureLevel = (x, size, gain) => { const g = grows(x, size, gain || 1); return { lvl: g ? Math.ceil(L / 3) : Math.ceil((gain || 1) / 3), g }; };
    // One entry for each thing, by name ("Cutting Words (damage)" is Cutting Words; "Cosmic Omen: Weal" and "...: Woe" are one Cosmic
    // Omen; Silvery Barbs as a spell and as a rescue): the higher score.
    const push = (name, potency, g = "") => {
      if (!(potency > 0)) return;
      const label = name.replace(/\s*\(.*\)$/, "").replace(/:.*$/, ""), k = label.toLowerCase(), was = best.get(k);
      if (!was || potency > was.potency) best.set(k, { name: label, potency, grows: g });
    };
    // Only what reaches others: no self heals (Second Wind), rerolls of the character's own rolls (Precision Attack, Lucky) or
    // reactions that guard only the character (Shield, Absorb Elements).
    const forOthers = x => x.targets !== "self" && (!x.on || x.on.some(w => /ally|enemy/i.test(w)));
    const maxSlot = Math.max(0, ...Object.keys(st.pools).map(k => (/^(slot|pact)(\d)$/.exec(k) || [])[2]).filter(Boolean).map(Number));
    const failChance = ab => clamp((vars.dc - 1 - ((row.save || {})[ab] || 0)) / 20, 0.05, 0.95);
    // Spells the party simulator plays (buffs, heals, control, rescues), and subclass features it plays the same way (feature: true,
    // Mantle of Inspiration, Emboldening Bond): those score as features.
    for (const r of build.spells || []) {
      const s = S[r.id];
      if (!s || !on(r)) continue;
      const free = r.source || r.seat || r.arma || r.arcanum || r.castLevel;
      if (!s.feature && s.level > maxSlot && !free) continue;
      const ally = ["ally", "allies", "party"].includes(s.targets) && (s.effect || s.allyEffect);
      const control = !ally && (s.effect || s.prone) && s.targets !== "self";
      const rescue = s.reaction && forOthers(s.reaction) && s.reaction.rescue;
      if (!(s.heal || ally || control || rescue || (s.tempHp && s.targets !== "self"))) continue;
      const f = s.feature ? featureLevel(r, (s.allyEffect && s.allyEffect.tempOnCast) || (s.heal && s.heal.dice), r.minLevel) : { lvl: s.level || 0, g: "" };
      push(s.name, (14 + 6 * f.lvl) * (control && s.save ? failChance(s.save) : 1) * (s.bonusAction || s.reaction ? 1.15 : 1), f.g);
    }
    // Morning casts and the like (Aid, Death Ward, Bardic Inspiration), heals and rescues for others, defensive reactions.
    for (const x of build.support || []) {
      if (!on(x) || x.precast || !(x.slot || x.die || x.hp || x.uses)) continue;
      const f = x.slot ? { lvl: x.slot, g: "" } : featureLevel(x, x.die, x.minLevel);
      push(x.name.replace(/ (cast )?(each morning|before each fight|before combat)$/i, ""), 14 + 6 * f.lvl, f.g);
    }
    for (const x of build.heals || []) if (on(x) && forOthers(x)) { const f = featureLevel(x, x.pool || x.dice, x.minLevel); push(x.name, (14 + 6 * f.lvl) * (x.bonusAction ? 1.15 : 1), f.g); }
    for (const x of build.rescues || []) if (on(x) && forOthers(x)) { const f = featureLevel(x, x.amount, x.minLevel); push(x.name, (14 + 6 * f.lvl) * (x.reaction ? 1.15 : 1), f.g); }
    for (const x of build.reactions || []) {
      if (!on(x)) continue;
      if (/^(interception|protection)$/i.test(x.id)) push(x.name, 20);
      else if (x.kind === "interception") { const f = featureLevel(x, x.dice, x.minLevel); push(x.name, (14 + 6 * f.lvl) * 1.15, f.g); }
    }
    // Control that rides on an attack (Stunning Strike, Battle Master maneuvers, Open Hand Technique): an add-on or turn whose hit
    // makes the target save against an effect. Gained at the first level the build has it.
    const gainOf = (pick, name) => { for (let l = 1; l <= L; l++) if (pick(stateAt(l)).some(o => o.name === name)) return l; return L; };
    for (const [list, pick] of [[st.addons || [], s => s.addons || []], [st.options || [], s => s.options || []]]) {
      for (const o of list) {
        // Only what spends something (Focus, Superiority Dice): the weapon's own Topple is counted with Weapon Mastery below.
        const h = (o.components || []).map(c => c.onHit).find(e => e && e.effect && e.save);
        if (!h || !o.cost || !Object.keys(o.cost).length) continue;
        const f = featureLevel(o, undefined, gainOf(pick, o.name));
        push(o.name.replace(/\s*\+.*$/, ""), (14 + 6 * f.lvl) * failChance(h.save) * (o.bonusAction ? 1.15 : 1), f.g);
      }
    }
    // Aura of Protection.
    if (build.defence && build.defence.aura && num(build.defence.aura.saves) > 0) push("Aura of Protection", 22 + 6 * Math.max(0, vars.cha));
    // At-will control: Topple, Push or Slow Mastery, Repelling Blast.
    const k = DPR_CLASSES.levelState(build.sheet || {}, L), riders = [];
    if (k && ["topple", "push", "slow"].includes(k.mastery)) riders.push(`${k.mastery[0].toUpperCase()}${k.mastery.slice(1)} Mastery`);
    if ((build.sheet && [].concat(build.sheet.invocations || []).includes("repellingBlast")) && k && k.n.warlock >= 2) riders.push("Repelling Blast");
    if (riders.length) push(riders.join(" + "), Math.min(26, 18 + 4 * (riders.length - 1)));
    const out = [...best.values()].sort((a, b) => b.potency - a.potency);
    // Fuel: every spell slot, plus each limited feature.
    const slots = Object.entries(st.pools).filter(([key]) => /^(slot|pact)\d$/.test(key)).reduce((s, [, p]) => s + p.max, 0);
    const uses = slots + (build.support || []).filter(on).length + (build.heals || []).filter(x => on(x) && forOthers(x)).length + (build.rescues || []).filter(x => on(x) && forOthers(x)).length;
    const [p1 = 0, p2 = 0, p3 = 0] = out.map(o => o.potency);
    const raw = (p1 + 0.65 * p2 + 0.40 * p3) * Math.min(1.15, 0.70 + 0.05 * uses);
    return { raw, options: out, uses };
  }

  // ---------- Teamwork by impact (Adam, 26 Nov 2026; rulings T1-T8 in OPEN_QUESTIONS.md) ----------
  // Support and Protection, in hit points a day: the damage the character's help adds to its allies' and the damage it keeps off
  // them (healing at HEAL_SHARE). Worked out from the character, the average ally at the level (the subclass templates' medians,
  // saved with the baseline) and the average monster (the level's pool). No party: PARTY_ALLIES allies, no positions.
  const PARTY_ALLIES = 3, HEAL_SHARE = 0.75, AREA_CAUGHT = 2, FOCUS_SHARE = 1 / 3;
  // Defence audit (Adam, 27 Nov 2026): a character's kills a fight are its share of the fight's enemies (the party of four);
  // features that work only while Bloodied count half its rounds (half the damage it takes lands below half HP).
  const BLOODIED_SHARE = 0.5, killsAt = W => W.E / (PARTY_ALLIES + 1);
  // The pool a plan turn spends whose name contains match (Fighting Spirit, Wild Shape for Land's Aid), as { pool, cost }.
  function turnPool(st, match) {
    if (!match) return null;
    const o = [].concat(st.options || [], st.addons || [], st.buffs || [], st.castBuffs || []).find(x => x && x.name && x.name.includes(match) && x.cost && Object.keys(x.cost).length);
    return o ? { pool: Object.keys(o.cost)[0], cost: Object.values(o.cost)[0] || 1 } : null;
  }
  // A d20 roll's chance to land in a band: rolls r (2..19, the naturals fixed for attacks) with lo <= r <= hi.
  const band = (lo, hi) => Math.max(0, Math.min(hi, 19) - Math.max(lo, 2) + 1) / 20;
  // The average ally a character helps: the medians the baseline saves, or a plain stand-in before there's a baseline.
  function allyAt(L) {
    const b = ((window.DPR_PROFILE_BASE || {}).byLevel || [])[L - 1];
    if (b && b.ally) return b.ally;
    const pb = 2 + Math.floor((L - 1) / 4), mod = L >= 8 ? 5 : L >= 4 ? 4 : 3;
    return { attacks: L >= 5 ? 2 : 1, hit: 0.65, perHit: 8 + L, dpr: 6 + 2 * L, ac: 16, hp: baseHp(L), atk: pb + mod, saves: Object.fromEntries(ABILS.map(a => [a, 2])) };
  }
  // The fight the help happens in: the level's monster, how many of them (the day's average XP over a lone target-CR monster),
  // the day's fights, rounds and short rests.
  // The share of the level's monsters of these creature types (byCR rows, index 15 into sim.creatureTypes).
  function typeShareOf(m, types) {
    const names = (window.DPR_ASSUMPTIONS.sim || {}).creatureTypes || [], rows = (m && m.rows) || [];
    if (!types || !rows.length) return 1;
    return rows.filter(r => types.includes(names[r[15]])).length / rows.length;
  }
  function worldAt(L, ally) {
    const A = window.DPR_ASSUMPTIONS, row = levelRow(L), crs = A.sim.byCR;
    const m = crs.reduce((b, r) => (Math.abs(r.cr - row.targetCR) < Math.abs(b.cr - row.targetCR) ? r : b));
    const day = DPR_DAY.current(), F = day.fights.length, R = day.rounds, S = day.restsAfter.length;
    const w = DPR_DAY.weights(L, day), E = Math.max(1, w.reduce((s, x) => s + x, 0) / w.length / DPR_DAY.xpOf(L, "low"));
    const atkShare = m.attackShare.all, nAtk = m.attacksPerRound || 1, perHitM = m.parsedDpr * atkShare / nAtk;
    const pHitM = clamp((21 - (ally.ac - row.monsterAttack)) / 20, 0.05, 0.95);
    const conds = Object.values(m.conditions || {});
    const condSave = conds.reduce((s, c) => s + c.rate * c.save, 0);
    // One monster's expected damage a round (attacks at their hit chance, save effects at three quarters).
    const monsterRound = m.parsedDpr * (atkShare * pHitM + (1 - atkShare) * 0.75);
    // An ally's saves: weighted by the saves the monsters call for.
    const mix = m.saveMix || {}, mixSum = Object.values(mix).reduce((s, x) => s + x, 0) || 1;
    const allySave = ABILS.reduce((s, a) => s + (mix[a] || 0) / mixSum * (ally.saves[a] || 0), 0);
    const pass = b => clamp((21 - (row.monsterDC - b)) / 20, 0, 1);
    const condCost = 1.5 * ally.dpr;
    // A failed save, on average: half a monster's round of damage (a breath, a blast), or the turns a condition takes.
    const damageSaves = 1 - atkShare, failCost = (damageSaves * 0.5 * m.parsedDpr + condSave * condCost) / ((damageSaves + condSave) || 1);
    // The save-damage and condition saves one ally faces a round: each monster's save effects catch AREA_CAUGHT of the party of four.
    const saveRate = E * (damageSaves * AREA_CAUGHT + condSave) / (PARTY_ALLIES + 1);
    // What +bonus to every save is worth to one ally for one round.
    const saveRound = bonus => (pass(allySave + bonus) - pass(allySave)) * (E * (damageSaves * 0.5 * m.parsedDpr * AREA_CAUGHT + condSave * condCost) / (PARTY_ALLIES + 1));
    return { row, m, F, R, S, E, atkShare, nAtk, perHitM, pHitM, monsterRound, allySave, pass, failCost, saveRate, saveRound };
  }

  // Each way the character helps, as { name, sup, pro (hit points a use), pool, cap (uses a day at most), level (a spell's), conc }.
  function helpOptions(build, st, L, ally, W) {
    const vars = st.vars, num = x => Number(DPR.fill(x, vars)), on = x => (x.minLevel || 1) <= L && (!x.maxLevel || x.maxLevel >= L);
    const S = (window.SIM && window.SIM.SPELLS) || {}, row = W.row, out = [], days = W.R * W.F;
    const forOthers = x => x.targets !== "self" && (!x.on || x.on.some(w => /ally|enemy/i.test(w)));
    const mr = (row.magicResistPct || 0) / 100;
    const failChance = (ab, magical = true) => { const p = clamp((vars.dc - 1 - ((row.save || {})[ab] || 0)) / 20, 0.05, 0.95); return magical ? p * (1 - mr) + p * p * mr : p; };
    // A use that rescues, as the fight engine prices it (sim/fight/rescues.js missToHit and saveRescueChance; subtract as in
    // reactions.js): "bonus" a flat amount, "die" and "subtract" a die of that size (flat: a fixed amount), added after the roll.
    const missToHit = (kind, a, hit) => {
      if (hit <= 0 || hit >= 0.95) return 0;
      const room = 0.95 - hit, miss = 1 - hit;
      if (kind === "autoHit") return room / miss;
      if (kind === "bonus") return Math.min(0.05 * a, room) / miss;
      if (kind === "die") { let s = 0; for (let v = 1; v <= a; v++) s += Math.min(0.05 * v, room); return s / a / miss; }
      if (kind === "reroll" || kind === "advantage") return hit;
      if (kind === "rerollAdv") return 1 - miss * miss;
      return 0;
    };
    const saveRescue = (kind, a, pf) => {
      if (pf <= 0) return 0;
      if (kind === "bonus") return Math.min(0.05 * a, pf) / pf;
      if (kind === "die") { let s = 0; for (let v = 1; v <= a; v++) s += Math.min(0.05 * v, pf); return s / a / pf; }
      if (kind === "reroll" || kind === "advantage") return 1 - pf;
      if (kind === "rerollAdv") return 1 - pf * pf;
      if (kind === "autoHit") return 1;
      return 0;
    };
    const hitToMiss = (kind, a, flat, p1) => {
      if (kind === "forceReroll" || kind === "advantage") return 1 - p1;
      if (kind !== "subtract" || p1 <= 0) return 0;
      const room = Math.max(0, p1 - 0.05);
      if (flat) return Math.min(0.05 * a, room) / p1;
      let conv = 0; for (let v = 1; v <= a; v++) conv += Math.min(0.05 * v, room);
      return conv / (a * p1);
    };
    const allyFail = 1 - W.pass(W.allySave);
    function rescueValue(x) {
      const on = x.on || [], kind = x.kind, a = Number(DPR.fill(String(x.amount !== undefined ? x.amount : 0), vars)) || 0, vals = [];
      if (on.includes("allyAttack")) vals.push({ sup: missToHit(kind, a, ally.hit) * ally.perHit, pro: 0 });
      if (on.includes("attackOnAlly")) vals.push({ sup: 0, pro: hitToMiss(kind, a, x.flat, W.pHitM) * W.perHitM });
      if (on.includes("allySave")) vals.push({ sup: 0, pro: saveRescue(kind, a, allyFail) * W.failCost });
      // An enemy's successful save turned into a failure: worth a turn of that monster (what it was saving against, on average).
      if (on.includes("enemySave")) vals.push({ sup: 0, pro: (kind === "subtract" ? Math.min(1, (x.flat ? a : (a + 1) / 2) / 10) : kind === "forceReroll" || kind === "reroll" ? 0.5 : 0) * W.monsterRound });
      return vals.sort((p, q) => q.sup + q.pro - p.sup - p.pro)[0] || { sup: 0, pro: 0 };
    }
    // Control on enemies: turns held, the damage they don't deal, and the allies' extra damage with Advantage against them.
    function controlValue(p, effect, opts) {
      const k = Math.min(opts.count || 1, W.E);
      // saveEachTurn: a fresh save each turn, the effect on the turns it fails (p of the fight's rounds).
      const held = opts.turns ? p * opts.turns : opts.eachTurn ? p * W.R : opts.repeat ? Array.from({ length: W.R }, (_, t) => p ** (t + 1)).reduce((s, x) => s + x, 0) : opts.endsOnDamage ? p * W.R / 2 : p * W.R;
      // A flag may be a share of turns (Confusion's 0.7), as in the fight engine.
      const share = v => (typeof v === "number" ? v : v ? 1 : 0);
      const loss = effect.loseTurn ? share(effect.loseTurn) : effect.slowed ? 0.5 * share(effect.slowed) : effect.attackDis ? (1 - W.pHitM) * W.atkShare * share(effect.attackDis) : 0;
      // prone (Topple, Trip Attack, Open Hand Technique): Advantage for the allies' melee attacks, taken as half of them, until it stands.
      const adv = Math.max(share(effect.advAll), share(effect.loseTurn), 0.5 * share(effect.prone)) * ally.hit * (1 - ally.hit);
      return { sup: held * (k / W.E) * PARTY_ALLIES * ally.attacks * adv * ally.perHit, pro: held * k * W.monsterRound * loss };
    }
    // Spells the party simulator plays, and subclass features it plays as spells.
    const maxSlot = Math.max(0, ...Object.keys(st.pools).map(k => (/^(slot|pact)(\d)$/.exec(k) || [])[2]).filter(Boolean).map(Number));
    for (const r of build.spells || []) {
      const s = S[r.id];
      if (!s || !on(r)) continue;
      const free = r.source || r.seat || r.arma || r.arcanum || r.castLevel || s.feature;
      if (!free && s.level > maxSlot) continue;
      const n = s.targets === "party" ? PARTY_ALLIES : s.targets === "allies" ? Math.min(PARTY_ALLIES, s.allies || PARTY_ALLIES) : 1;
      // heal, ctrl: the parts of sup + pro that are healing (and temporary HP) for allies, and control of enemies: the Healer and
      // Controller roles read them (roleNeeds, Adam 5 Dec 2026).
      let sup = 0, pro = 0, heal = 0, ctrl = 0;
      const healed = h => { pro += h; heal += h; };
      if (["ally", "allies", "party"].includes(s.targets)) {
        const e = s.effect || {}, a = s.allyEffect || {}, rounds = a.untilNextTurn ? 1 : W.R;
        // The monster attacks one ally takes a round (the one taking the most: FOCUS_SHARE of them), and the damage it takes.
        const attacksOn = W.E * W.nAtk * W.atkShare * FOCUS_SHARE, takes = W.E * W.monsterRound * FOCUS_SHARE;
        // A value keyed by slot level ({ "2": 1, "3": 2 }): the spell's own level's.
        const atLevel = v => (v && typeof v === "object" ? v[Object.keys(v).map(Number).filter(l => l <= Math.max(s.level, 1)).sort((x, y) => y - x)[0]] ?? Object.values(v)[0] : v);
        if (e.hitBonus) sup += n * rounds * ally.attacks * Math.min(e.hitBonus, 20) / 20 * ally.perHit;
        if (e.saveBonus) pro += n * rounds * W.saveRound(e.saveBonus);
        if (a.saveBonus) pro += n * rounds * W.saveRound(a.saveBonus);
        if (a.acBonus) pro += n * rounds * attacksOn * Math.min(a.acBonus, 10) / 20 * W.perHitM;
        if (a.attackedDis) pro += n * rounds * attacksOn * W.pHitM * (1 - W.pHitM) * W.perHitM * typeShareOf(W.m, a.vsTypes);
        if (a.advantage) sup += n * rounds * ally.attacks * ally.hit * (1 - ally.hit) * ally.perHit;
        if (a.extraAttack) sup += n * rounds * ally.hit * ally.perHit;
        if (a.weaponBuff) {
          const wb = a.weaponBuff, toHit = Number(atLevel(wb.toHit)) || 0, extra = (Number(atLevel(wb.flat)) || 0) + (wb.dice ? meanOf(atLevel(wb.dice)) : 0);
          sup += n * rounds * ally.attacks * (toHit / 20 * ally.perHit + ally.hit * extra);
        }
        if (a.resist) {
          // Halved damage of the resisted types (the monsters' damage mix), on the ally taking the most.
          const mix = W.m.typeMix || {}, share = a.resist === "all" ? 1 : [].concat(a.resist).reduce((t, x) => t + (mix[x] || 0), 0);
          pro += n * rounds * takes * share * 0.5;
        }
        if (a.tempEachTurn) healed(n * rounds * vars.smod * HEAL_SHARE);
        if (a.tempOnCast) healed(n * num(a.tempOnCast) * HEAL_SHARE);
        if (a.healOnCast) healed(n * meanOf(DPR.fill(String(a.healOnCast), vars)) * HEAL_SHARE);
        if (a.healEachTurn) healed(n * rounds * meanOf(DPR.fill(String(a.healEachTurn), vars)) * HEAL_SHARE);
        if (s.heal) healed(n * (meanOf(DPR.fill(String(s.heal.dice), vars)) + (s.heal.mod ? vars.smod : 0)) * HEAL_SHARE);
      } else if (s.heal && s.targets !== "self") {
        healed((s.maxTargets ? Math.min(s.maxTargets, PARTY_ALLIES + 1) : 1) * (meanOf(DPR.fill(String(s.heal.dice), vars)) + (s.heal.mod ? vars.smod : 0)) * HEAL_SHARE);
      }
      if (s.effect && !["ally", "allies", "party", "self"].includes(s.targets)) {
        const p = s.save ? failChance(s.save) : 1;
        const c = controlValue(p, s.effect, { count: s.targets === "area" ? (s.maxTargets ? Math.min(s.maxTargets, AREA_CAUGHT) : AREA_CAUGHT) : Number(s.targets) || 1, turns: s.turns, repeat: s.repeatSave, endsOnDamage: s.endsOnDamage, eachTurn: s.saveEachTurn });
        sup += c.sup; pro += c.pro; ctrl += c.sup + c.pro;
      }
      // A penalty on an enemy's saves (effect.saveMod: Unsettling Words, Mind Sliver, Bane): priced as an enemySave rescue of that
      // die (rescueValue), on the half of the rounds a save is forced on that creature before it wears off (Adam, 27 Nov 2026).
      if (s.effect && s.effect.saveMod && !["ally", "allies", "party", "self"].includes(s.targets)) {
        const sm = String(DPR.fill(String(s.effect.saveMod), vars)), m = /^(\d+)d(\d+)$/.exec(sm.trim()), die = m ? Number(m[2]) : 0, flat = m ? 0 : Number(sm) || 0;
        const v = rescueValue({ on: ["enemySave"], kind: "subtract", amount: die || flat, flat: !die });
        const n = s.targets === "area" ? AREA_CAUGHT : Number(s.targets) || 1, p = s.save ? failChance(s.save) : 1;
        sup += 0.5 * n * p * v.sup; pro += 0.5 * n * p * v.pro; ctrl += 0.5 * n * p * (v.sup + v.pro);
      }
      if (s.reaction && s.reaction.rescue && forOthers(s.reaction)) { const v = rescueValue(Object.assign({ on: s.reaction.on, kind: s.reaction.kind }, s.reaction)); sup += v.sup; pro += v.pro; }
      if (!(sup + pro > 0)) continue;
      const pool = s.feature ? (num(r.seat) > 0 ? { uses: num(r.seat) } : (build.featureUses || {})[r.id] ? { pool: build.featureUses[r.id].resource, cost: build.featureUses[r.id].amount || 1 } : { uses: 1 })
        : r.seat ? { uses: num(r.seat === true ? 1 : r.seat) } : r.arma ? { uses: 1, slots: true } : { slots: true };
      out.push(Object.assign({ name: s.name, kind: s.feature ? "feature" : "spell", sup, pro, heal, control: ctrl, level: s.level || 0, conc: !!s.concentration, cap: s.reaction ? days : W.F }, pool));
    }
    // Pools a feature spends (Channel Divinity, Bardic Inspiration, Focus), with what a short rest brings back.
    const poolUses = (x, extra = 0) => {
      if (x.uses !== undefined) { const u = num(x.uses), back = x.shortRest !== undefined ? num(x.shortRest) : 0; return u + back * W.S + extra; }
      return null;
    };
    for (const x of build.support || []) {
      if (!on(x) || x.precast) continue;
      if (x.hp) out.push({ name: x.name.replace(/ (cast )?(each morning|before each fight|before combat)$/i, ""), kind: "spell", sup: 0, pro: num(x.hp) * (num(x.targets || 1)) * HEAL_SHARE, heal: num(x.hp) * (num(x.targets || 1)) * HEAL_SHARE, uses: 1, cap: 1 });
      else if (x.id === "deathWard") out.push({ name: "Death Ward", kind: "spell", sup: 0, pro: 0.25 * ally.hp, uses: 1, cap: 1 });
      else if (x.die) {
        const v = rescueValue({ on: ["allyAttack", "allySave"], kind: "die", amount: x.die });
        // build.bardic (Eloquence): keep (Unfailing Inspiration: a die that didn't help isn't lost, each die lasting that many uses)
        // as a cost of 1 / keep; extraUses (Infectious Inspiration) free dice a day besides.
        const bd = build.bardic && on(build.bardic) ? build.bardic : null, keep = bd && bd.keep ? Math.max(1, num(bd.keep)) : 1, extra = bd && bd.extraUses ? num(bd.extraUses) : 0;
        out.push(Object.assign({ name: x.name.replace(/ (before each fight|each morning)$/i, ""), kind: "feature", sup: v.sup, pro: v.pro, cap: days * PARTY_ALLIES }, st.pools.bardic && /bardDie/.test(String(x.die)) ? { pool: "bardic", cost: 1 / keep } : { uses: poolUses(x) || 1 }));
        if (extra > 0) out.push({ name: `${x.name.replace(/ (before each fight|each morning)$/i, "")} (passed on)`, kind: "feature", sup: v.sup, pro: v.pro, uses: extra, cap: extra });
      }
    }
    for (const x of build.heals || []) {
      if (!on(x) || !forOthers(x)) continue;
      const amount = x.pool ? num(x.pool) : meanOf(DPR.fill(String(x.dice || 0), vars));
      out.push(Object.assign({ name: x.name, kind: x.pool ? "heal" : "feature", sup: 0, pro: amount * HEAL_SHARE, heal: amount * HEAL_SHARE, cap: x.pool ? 1 : days }, x.pool ? { uses: 1 } : x.resource ? { pool: x.resource, cost: 1 } : { uses: poolUses(x) || 1 }));
    }
    for (const x of build.rescues || []) {
      if (!on(x) || !forOthers(x)) continue;
      const v = rescueValue(x);
      if (!(v.sup + v.pro > 0)) continue;
      out.push(Object.assign({ name: x.name, kind: "rescue", sup: v.sup, pro: v.pro, cap: days }, x.resource ? { pool: x.resource, cost: x.cost || 1 } : { uses: poolUses(x) || days }));
    }
    for (const x of build.reactions || []) {
      if (!on(x) || !(x.kind === "interception" || /^(interception|protection)$/i.test(x.id))) continue;
      // Once a round, when an ally next to the character is hit (taken as half the rounds).
      const cut = x.dice ? meanOf(DPR.fill(String(x.dice).replace(/\{(\w+)\}/g, (m0, v) => (vars[v] !== undefined ? vars[v] : m0)), vars)) + (x.flat ? num(x.flat) : 0) : W.perHitM * (1 - W.pHitM);
      out.push(Object.assign({ name: x.name, kind: "rescue", sup: 0, pro: Math.min(cut, W.perHitM), cap: days / 2 }, x.resource ? { pool: x.resource, cost: 1 } : { uses: days }));
    }
    // Temporary HP for allies each turn (build.allyTempEachTurn: Life-Giving Force, Storm Aura's tundra): every round of every fight.
    const ate = build.allyTempEachTurn;
    if (ate && on(ate)) {
      const n = ate.targets === "party" ? PARTY_ALLIES : Math.min(PARTY_ALLIES, Number(ate.targets) || 1);
      out.push({ name: "Temporary HP for allies each turn", kind: "passive", sup: 0, pro: n * meanOf(DPR.fill(String(ate.amount), vars)) * HEAL_SHARE, heal: n * meanOf(DPR.fill(String(ate.amount), vars)) * HEAL_SHARE, uses: days, cap: days });
    }
    // Temporary HP to allies after every short and long rest (build.tempHpRest: Inspiring Leader, Celestial Resilience).
    const thr = build.tempHpRest;
    if (thr && on(thr) && num(thr.amount) > 0) {
      const n = Math.min(PARTY_ALLIES, Math.max(0, num(thr.targets || 1) - 1));
      if (n > 0) out.push({ name: thr.name || "Temporary HP after rests", kind: "passive", sup: 0, pro: n * num(thr.amount) * HEAL_SHARE, heal: n * num(thr.amount) * HEAL_SHARE, uses: Math.min(W.F, 1 + W.S), cap: W.F });
    }
    // Resistance auras on allies (defence.auraResist: Aura of Warding, Shielding Storm): half of those types' share of each covered
    // ally's damage, every round; choose: the type (or count types) the monsters deal most of.
    const ar = build.defence && build.defence.auraResist;
    if (ar && on(ar) && !ar.selfOnly) {
      const share = ar.otherShare !== undefined ? num(ar.otherShare) : 0.5, mix = W.m.typeMix || {};
      const types = auraTypes(ar, mix), cut = types.reduce((s, x) => s + (mix[x] || 0), 0) * 0.5;
      const perAlly = W.E * W.monsterRound / (PARTY_ALLIES + 1);
      if (share > 0 && cut > 0) out.push({ name: ar.name || "Resistance aura", kind: "passive", sup: 0, pro: PARTY_ALLIES * share * cut * perAlly, uses: days, cap: days });
    }
    // A heal on a plan turn (build.onTurn heal: Land's Aid, Healing Illusion): an ally's, each time that turn is taken.
    for (const x of build.onTurn || []) {
      if (!on(x) || !x.heal) continue;
      const tp = turnPool(st, x.match);
      out.push(Object.assign({ name: x.name || x.match, kind: "feature", sup: 0, pro: meanOf(DPR.fill(String(x.heal), vars)) * HEAL_SHARE, heal: meanOf(DPR.fill(String(x.heal), vars)) * HEAL_SHARE, cap: W.F }, tp || { uses: W.F }));
    }
    // The Help action as a bonus action (build.helps: Master of Tactics, Fey Gift): one ally's next attack at Advantage, once a round
    // at most (its uses a day otherwise); spite: the creature it then hits has Disadvantage on its next attack.
    for (const h of build.helps || []) {
      if (!on(h) || h.pool) continue;
      const sup = ally.hit * (1 - ally.hit) * ally.perHit, pro = h.spite ? ally.hit * W.pHitM * (1 - W.pHitM) * W.perHitM : 0;
      out.push({ name: h.name, kind: "feature", sup, pro, uses: Math.min(days, num(h.uses || 0) || days), cap: days });
    }
    // Aura of Protection: + the aura to every ally covered, every round.
    if (build.defence && build.defence.aura && num(build.defence.aura.saves) > 0) {
      const share = build.defence.aura.otherShare !== undefined ? num(build.defence.aura.otherShare) : 0.5;
      out.push({ name: "Aura of Protection", kind: "passive", sup: 0, pro: PARTY_ALLIES * share * W.saveRound(num(build.defence.aura.saves)), uses: days, cap: days });
    }
    // Control riding on an attack that spends something (Stunning Strike, maneuvers): once a turn.
    for (const o of (st.addons || []).concat(st.options || [])) {
      const h = (o.components || []).map(c => c.onHit).find(e => e && e.effect && e.save);
      if (!h || !o.cost || !Object.keys(o.cost).length) continue;
      const [pool, cost] = Object.entries(o.cost)[0];
      const c = controlValue(failChance(h.save, false), h.effect, { turns: h.turns || 1, repeat: h.repeatSave });
      if (c.sup + c.pro > 0) out.push({ name: o.name.replace(/\s*\+.*$/, ""), kind: "rider", sup: c.sup, pro: c.pro, control: c.sup + c.pro, pool, cost, cap: days });
    }
    // Marks (Adam, 27 Nov 2026): a creature it hits has Disadvantage on attacks against anyone else (othersDis), and with
    // othersHalf the others take half its damage (Ancestral Protectors while raging, Unwavering Mark). Each round it hits (its own
    // attacks at its hit chance against the level's monster AC), while the component's buff is up (needsBuff: Rage's share of the
    // fights), the marked creature's attacks on the three allies: Disadvantage turns p into p², othersHalf halves what still hits.
    const marks = {};
    for (const o of (st.options || []).concat(st.addons || [])) for (const c of o.components || []) {
      const h = c.onHit;
      if (!h || !h.effect || !(h.effect.othersDis || h.effect.othersHalf) || marks[h.id || h.name]) continue;
      // A mark the option pays for (Goading Attack: a Superiority Die) is spent from that pool, not every round.
      marks[h.id || h.name] = { h, needsBuff: c.needsBuff, cost: o.cost && Object.keys(o.cost).length ? o.cost : null };
    }
    for (const { h, needsBuff, cost: mc } of Object.values(marks)) {
      const hit = clamp((21 - (row.ac - (vars.atk || 0))) / 20, 0.05, 0.95), pMark = 1 - (1 - hit) ** Math.max(1, vars.attacks || 1);
      let up = 1;
      if (needsBuff) {
        const b = (st.buffs || []).concat(st.castBuffs || []).find(x => x.id === needsBuff), cost = b && b.cost && Object.keys(b.cost).length ? b.cost : st.pools[needsBuff] ? { [needsBuff]: 1 } : null;
        const pool = cost ? Object.keys(cost)[0] : null, x = pool ? st.pools[pool] : null;
        const budget = x ? x.max + (x.refresh === "short" ? x.max * W.S : typeof x.refresh === "number" ? x.refresh * W.S : 0) : 0;
        up = !b ? 0 : pool ? Math.min(1, budget / (cost[pool] || 1) / W.F) : 1;
      }
      const pa = W.pHitM, onAllies = W.nAtk * W.atkShare * PARTY_ALLIES / (PARTY_ALLIES + 1);
      const perRound = pMark * onAllies * W.perHitM * ((h.effect.othersDis ? pa * (1 - pa) : 0) + (h.effect.othersHalf ? 0.5 * (h.effect.othersDis ? pa * pa : pa) : 0));
      if (up > 0 && perRound > 0) out.push(Object.assign({ name: h.name || "Mark", kind: mc ? "rider" : "passive", sup: 0, pro: perRound, cap: days * up },
        mc ? { pool: Object.keys(mc)[0], cost: Object.values(mc)[0] || 1 } : { uses: days * up }));
    }
    // Topple: a hit knocks the target Prone; the allies' melee attacks that round have Advantage.
    const k = DPR_CLASSES.levelState(build.sheet || {}, L);
    if (k && k.mastery === "topple") {
      const p = 1 - (1 - ally.hit) ** Math.max(1, vars.attacks || 1), fail = failChance("con", false);
      out.push({ name: "Topple Mastery", kind: "passive", sup: p * fail * 1.5 * ally.hit * (1 - ally.hit) * ally.perHit, pro: 0, control: p * fail * 1.5 * ally.hit * (1 - ally.hit) * ally.perHit, uses: days, cap: days });
    }
    return out;
  }

  // The day: each option used as often as its pool and its cap allow, the best value a use first. Spells: once a fight each, one
  // concentration spell a fight, each cast from the lowest slot that holds it.
  // Realistic uses (Adam, 26 Nov 2026, after the Monk's 16 Stunning Strikes a day against the simulator's 8): a feature's uses
  // a day times the share the party simulator spends of that kind (rescue, rider, heal pool, other feature), measured with the
  // baseline. Spells keep the once-a-fight cap (the simulator's choices would wipe out Bless); auras and Weapon Mastery are always on.
  const sharesAt = () => ((window.DPR_PROFILE_BASE || {}).shares || {});
  function impact(build, st, L, ally = allyAt(L), shares = sharesAt()) {
    const W = worldAt(L, ally), opts = helpOptions(build, st, L, ally, W);
    const slots = [];
    for (const [k, p] of Object.entries(st.pools)) { const m = /^(slot|pact)(\d)$/.exec(k); if (m) for (let i = 0; i < p.max; i++) slots.push(Number(m[2])); }
    slots.sort((a, b) => a - b);
    const budget = {};
    for (const [k, p] of Object.entries(st.pools)) budget[k] = p.max + (p.refresh === "short" ? p.max * W.S : typeof p.refresh === "number" ? p.refresh * W.S : 0);
    let conc = W.F;
    const used = [];
    for (const o of opts.slice().sort((a, b) => b.sup + b.pro - a.sup - a.pro)) {
      let n = 0;
      const cap = o.cap === undefined ? W.F : o.cap;
      if (o.slots) {
        while (n < cap && (!o.conc || conc > 0)) {
          const i = slots.findIndex(s => s >= o.level);
          if (i < 0) break;
          slots.splice(i, 1); n++; if (o.conc) conc--;
        }
        if (o.uses) n += Math.min(o.uses, cap - n);
      } else if (o.pool) {
        const can = Math.floor((budget[o.pool] || 0) / (o.cost || 1));
        n = Math.min(cap, can);
        budget[o.pool] = (budget[o.pool] || 0) - n * (o.cost || 1);
      } else {
        n = Math.min(cap, o.uses || 0);
        if (o.conc) { n = Math.min(n, conc); conc -= n; }
      }
      const share = o.kind && shares[o.kind] !== undefined ? shares[o.kind] : 1;
      if (n > 0) used.push(Object.assign({}, o, { full: n, n: n * share, share, support: o.sup * n * share, protection: o.pro * n * share }));
    }
    return {
      support: used.reduce((s, o) => s + o.support, 0), protection: used.reduce((s, o) => s + o.protection, 0),
      used: used.sort((a, b) => b.support + b.protection - a.support - a.protection), ally, world: { E: W.E, fights: W.F, rounds: W.R }, slotsLeft: slots.slice(),
    };
  }

  // ---------- Healer and Controller (Adam, 5 Dec 2026: role tags; "Dem is actually capable of a lot of healing") ----------
  // What the character could heal (healing and temporary HP for allies), or hold enemies with (control), in a day if it spent its
  // slots and features on that alone: each slot on the best option of that kind it can hold, each feature its own uses; control
  // that needs concentration once a fight. Not what it picks among all its help, as Support and Protection count it: a Bard whose
  // slots go to Calm Emotions still has the healing. In hit points a day at the realistic share HEAL_SHARE, as Protection.
  function roleNeeds(build, st, L, ally = allyAt(L)) {
    const W = worldAt(L, ally), opts = helpOptions(build, st, L, ally, W), out = {};
    const slotList = [];
    for (const [k, p] of Object.entries(st.pools)) { const m = /^(slot|pact)(\d)$/.exec(k); if (m) for (let i = 0; i < p.max; i++) slotList.push(Number(m[2])); }
    for (const kind of ["heal", "control"]) {
      const budget = {};
      for (const [k, p] of Object.entries(st.pools)) budget[k] = p.max + (p.refresh === "short" ? p.max * W.S : typeof p.refresh === "number" ? p.refresh * W.S : 0);
      const parts = {}, add = (o, n) => { if (n > 0) parts[o.name] = (parts[o.name] || 0) + n * o[kind]; };
      const mine = opts.filter(o => o[kind] > 0);
      // Slots, highest first, each on the best option that fits (concentration: once a fight).
      let conc = W.F;
      for (const sl of slotList.slice().sort((a, b) => b - a)) {
        const fit = mine.filter(o => o.slots && o.level <= sl && (!o.conc || kind !== "control" || conc > 0)).sort((a, b) => b[kind] - a[kind])[0];
        if (!fit) continue;
        add(fit, 1); if (fit.conc && kind === "control") conc--;
      }
      for (const o of mine) {
        if (o.slots) { if (o.uses) add(o, Math.min(o.uses, o.cap === undefined ? o.uses : o.cap)); continue; }
        const cap = o.cap === undefined ? W.F : o.cap;
        const n = o.pool ? Math.min(cap, Math.floor((budget[o.pool] || 0) / (o.cost || 1))) : Math.min(cap, o.uses || 0);
        if (o.pool) budget[o.pool] -= n * (o.cost || 1);
        add(o, n);
      }
      out[kind] = Object.values(parts).reduce((a, b) => a + b, 0);
      out[kind + "Parts"] = Object.entries(parts).sort((a, b) => b[1] - a[1]).map(([name, v]) => ({ name, v }));
    }
    return out;
  }

  // ---------- Defence: effective AC and saves (Adam, 26 Nov 2026) ----------
  // Effective AC: the AC worn (or cast each morning: Mage Armor), plus the temporary defences that make attacks miss, averaged over
  // the attacks a day brings it: reactions only on attacks against itself (Shield, Arcane Deflection, Illusory Self, Shadowy Dodge,
  // Multiattack Defense) and buffs on itself (Blur, Mirror Image, Cloak of Shadows), at the realistic share of uses. Defences that
  // also cover allies (Cutting Words) count in Protection; damage halving (Uncanny Dodge, resistance) isn't AC. Saves: the chance to
  // fail, weighted by how often each save comes up, Advantage where the character has it.
  // Save weights (Adam, 27 Nov 2026): how often the monsters call for each save, from the bestiary (data/assumptions.js byCR), pooled
  // over the CRs within SAVE_BAND of the level's target CR, each CR by its count of monsters (one CR either side is too few
  // monsters at high CRs). Both kinds of save, as worldAt counts them a round: save-effect damage (its share of the damage, each
  // area catching AREA_CAUGHT of the party; saveMix) and conditions (each condition's rate × the share of tries with a save, by
  // ability; Frightful Presence, Hold Person, Mind Blast). Kept as parts { ab, cond (null: damage), w, magic } so condition defences
  // (Fey Ancestry, Mindless Rage, Aura of Courage) apply to their own part; magic: the part's share from spells (conditions tag it;
  // save-effect damage isn't tagged, so it counts as not magical). The old fixed weights are the fallback.
  const SAVE_W = { con: 0.27, wis: 0.27, dex: 0.21, str: 0.09, int: 0.08, cha: 0.08 }, SAVE_BAND = 3;
  const saveWeightCache = {};
  function saveParts(L) {
    if (saveWeightCache[L]) return saveWeightCache[L];
    const A = window.DPR_ASSUMPTIONS, row = levelRow(L), acc = {};
    const put = (ab, cond, w, magic) => { if (!(w > 0)) return; const k = `${ab}|${cond || ""}`; const x = acc[k] = acc[k] || { ab, cond, w: 0, mw: 0 }; x.w += w; x.mw += w * magic; };
    for (const r of (A && A.sim && A.sim.byCR) || []) {
      if (Math.abs(r.cr - row.targetCR) > SAVE_BAND) continue;
      const n = r.n || 1, dmg = (1 - ((r.attackShare || {}).all || 0)) * AREA_CAUGHT;
      for (const a of ABILS) put(a, null, n * dmg * ((r.saveMix || {})[a] || 0), 0);
      for (const [cond, c] of Object.entries(r.conditions || {})) for (const a of ABILS) put(a, cond, n * (c.rate || 0) * (c.save || 0) * ((c.saves || {})[a] || 0), c.magic || 0);
    }
    let parts = Object.values(acc);
    const s = parts.reduce((t, x) => t + x.w, 0);
    parts = s > 0 ? parts.map(x => ({ ab: x.ab, cond: x.cond, w: x.w / s, magic: x.w > 0 ? x.mw / x.w : 0 })) : ABILS.map(a => ({ ab: a, cond: null, w: SAVE_W[a], magic: 0 }));
    return (saveWeightCache[L] = parts);
  }
  // Each save's share of the saves the character faces.
  function saveWeights(L) { const w = Object.fromEntries(ABILS.map(a => [a, 0])); for (const x of saveParts(L)) w[x.ab] += x.w; return w; }
  const passOf = (dc, bonus, adv, luck) => 1 - DPR.saveFail(dc, bonus, adv, luck);
  // A bare share failed from save bonuses (the test helper and old callers): no condition defences.
  function saveFail(saves, adv, dc, weights = SAVE_W) {
    return ABILS.reduce((f, a) => f + weights[a] * (1 - passOf(dc, saves[a], (adv || []).includes(a))), 0);
  }
  // Saves: the share failed against the level's monster DC, part by part (saveParts), with the features on its own saves:
  // Advantage (advSaves, advSavesFrom from a level; condAdvantage against those conditions; Spell Resistance on the magical share),
  // Halfling Luck, + while a buff is up (buffSave: Trance of Order, its pool's share of the fights), immunity to a condition
  // (immuneConditions always / while a buff is up / against magic, lateConditions, its own auraImmune: such a part can't be failed),
  // and rescues on its own saves only (Indomitable, Lucky, Disciplined Survivor; those that can also save an ally count in
  // Protection), each use turning a failed save into a pass by its kind, at the realistic rescue share, up to the saves it fails a day.
  function ownSaves(build, st, L, W, shares, budget) {
    const vars = st.vars, num = x => Number(DPR.fill(x, vars)), on = x => (x.minLevel || 1) <= L && (!x.maxLevel || x.maxLevel >= L), d = build.defence;
    const dc = W.row.monsterDC, luck = !!vars.halflingLuck;
    const upOf = buff => {
      const b = (st.buffs || []).concat(st.castBuffs || []).find(x => x.id === buff);
      if (!b) return 0;
      const cost = b.cost && Object.keys(b.cost).length ? b.cost : st.pools[buff] ? { [buff]: 1 } : null, pool = cost ? Object.keys(cost)[0] : null;
      return pool ? Math.min(1, budget(pool) / (cost[pool] || 1) / W.F) : 1;
    };
    const adv = [].concat(d.advSaves || [], Object.entries(d.advSavesFrom || {}).filter(([, lv]) => L >= lv).map(([a]) => a));
    const condAdv = [].concat(d.condAdvantage || []).reduce((l, x) => (typeof x === "string" ? l.concat(x) : L >= (x.minLevel || 1) ? l.concat(x.conditions) : l), []);
    let bonus = 0;
    for (const [buff, amount] of Object.entries(d.buffSave || {})) bonus += num(amount) * upOf(buff);
    const spellAdv = !!(d.spellResist && on(d.spellResist));
    // Immunity to a condition: the share of its tries that can't land on it.
    const immuneOf = (cond, magic) => {
      let im = 0;
      const add = s => { im = 1 - (1 - im) * (1 - s); };
      for (const [src, list] of Object.entries(d.immuneConditions || {})) if ([].concat(list).includes(cond)) add(src === "always" ? 1 : src === "magic" ? magic : upOf(src));
      for (const x of d.lateConditions || []) if (L >= x.minLevel && x.conditions.includes(cond)) add(!x.src ? 1 : x.src === "magic" ? magic : upOf(x.src));
      for (const x of [].concat(d.auraImmune || [])) if (on(x) && x.conditions.includes(cond)) add(1);
      return im;
    };
    const parts = saveParts(L).map(x => {
      const b = num(d.saves[x.ab]) + bonus, a = adv.includes(x.ab) || (x.cond && condAdv.includes(x.cond));
      const m = a ? 0 : spellAdv ? x.magic : 0;
      const p = (1 - m) * passOf(dc, b, a, luck) + m * passOf(dc, b, true, luck);
      const im = x.cond ? immuneOf(x.cond, x.magic) : 0;
      return Object.assign({}, x, { p, adv: a, immune: im, pass: im + (1 - im) * p });
    });
    const fail = parts.reduce((f, x) => f + x.w * (1 - x.pass), 0);
    // Rescues on its own saves: the saves a day it faces (worldAt's saveRate), the ones it fails, what each kind turns.
    const days = W.R * W.F, savesDay = W.saveRate * days, failsDay = savesDay * fail, share = shares.rescue !== undefined ? shares.rescue : 1;
    const out = [], spent = {};
    let rescued = 0;
    // Biggest uses first (unlimited rerolls before a few a day), so the cap falls on the smaller ones.
    const size = y => (y.resource ? 50 : y.uses === undefined ? 999 : num(y.uses));
    for (const x of (build.rescues || []).slice().sort((a, b) => size(b) - size(a))) {
      if (!on(x) || !(x.on || []).includes("ownSave") || (x.on || []).some(w => /ally/i.test(w))) continue;
      const a = Number(DPR.fill(String(x.amount !== undefined ? x.amount : 0), vars)) || 0, plus = x.plus ? num(x.plus) : 0;
      // The failed saves it can work on: its abilities (Guarded Mind), conditions only (condOnly), these conditions (conditions).
      const covered = parts.filter(y => (!x.saveAbilities || x.saveAbilities.includes(y.ab)) && (!x.condOnly || y.cond) && (!x.conditions || x.conditions.includes(y.cond)));
      const fw = covered.reduce((s, y) => s + y.w * (1 - y.pass), 0);
      if (!(fw > 0)) continue;
      // The chance a use turns a failed save into a pass (as sim/fight/rescues.js saveRescueChance; no automatic results on saves).
      const turn = covered.reduce((s, y) => {
        const pf = 1 - y.p, f = y.w * (1 - y.pass);
        let t = 0;
        if (pf > 0) {
          if (x.kind === "autoHit") t = 1;
          else if (x.kind === "reroll") { const one = y.adv ? Math.sqrt(pf) : pf, g = Math.max(0, one - 0.05 * plus); t = 1 - (y.adv ? g * g : g); }
          else if (x.kind === "rerollAdv") { const g = y.adv ? Math.sqrt(pf) : pf; t = 1 - g * g; }
          else if (x.kind === "advantage") t = y.adv ? 0 : 1 - pf;
          else if (x.kind === "bonus") t = Math.min(0.05 * a, pf) / pf;
          else if (x.kind === "die") { let c = 0; for (let v = 1; v <= a; v++) c += Math.min(0.05 * v, pf); t = c / a / pf; }
        }
        return s + f * t;
      }, 0) / fw;
      const uses = x.resource ? Math.max(0, budget(x.resource) - (spent[x.resource] || 0)) / (x.cost || 1) : x.uses !== undefined ? num(x.uses) + (x.shortRest !== undefined ? num(x.shortRest) * W.S : 0) : days;
      // Each rescue works on the failed saves the earlier ones left (its covered share of them).
      const left = savesDay * fw * Math.max(0, 1 - rescued / Math.max(failsDay, 1e-9));
      const n = Math.min(uses * share, left), saved = n * turn;
      if (x.resource) spent[x.resource] = (spent[x.resource] || 0) + n / share * (x.cost || 1);   // a shared pool (Focus) spent once
      if (saved > 0.005) { rescued += saved; out.push({ name: x.name, saves: saved }); }
    }
    const saveFailEff = savesDay > 0 ? Math.max(0, (failsDay - Math.min(rescued, failsDay)) / savesDay) : fail;
    // Condition defences that changed anything, for the tooltip.
    const condNotes = [];
    const immW = parts.reduce((s, y) => s + y.w * y.immune, 0), advW = parts.filter(y => y.cond && condAdv.includes(y.cond) && !adv.includes(y.ab)).reduce((s, y) => s + y.w, 0);
    if (immW > 0.002) condNotes.push(`immune to ${Math.round(100 * immW)}% of the saves it faces`);
    if (advW > 0.002) condNotes.push(`Advantage on ${Math.round(100 * advW)}% more`);
    return { saveFail: saveFailEff, saveFailRaw: fail, saveWeights: saveWeights(L), saveParts: out.sort((p, q) => q.saves - p.saves), savesDay, condNotes };
  }
  function defence(build, st, L, shares = sharesAt()) {
    const vars = st.vars, num = x => Number(DPR.fill(x, vars)), on = x => (x.minLevel || 1) <= L && (!x.maxLevel || x.maxLevel >= L);
    const W = worldAt(L, allyAt(L)), row = W.row, d = build.defence;
    // AC worn, or cast each morning (Mage Armor) if better.
    let ac = num(d.ac), armour = "";
    for (const x of build.support || []) if (on(x) && x.ac && x.default !== false && num(x.ac) > ac) { ac = num(x.ac); armour = x.name.replace(/ cast each morning$/i, ""); }
    const hit = a => clamp((21 - (a - row.monsterAttack)) / 20, 0.05, 0.95), p = hit(ac);
    // The attacks a round and a day on this character: the fight's monsters' attack rolls, a quarter of them its way.
    const perRound = W.E * W.nAtk * W.atkShare / (PARTY_ALLIES + 1), days = W.R * W.F, attacks = perRound * days, hits = attacks * p;
    const share = shares.rescue !== undefined ? shares.rescue : 1, parts = [];
    let saved = 0;
    const add = (name, misses) => { if (misses > 0.01) { saved += misses; parts.push({ name, misses }); } };
    const slots = Object.entries(st.pools).filter(([k]) => /^(slot|pact)\d$/.test(k)).reduce((s, [, x]) => s + x.max, 0);
    const budget = k => { const x = st.pools[k]; return x ? x.max + (x.refresh === "short" ? x.max * W.S : typeof x.refresh === "number" ? x.refresh * W.S : 0) : 0; };
    // A hit turned into a miss, by kind, as the fight engine prices it.
    const flip = (kind, a, flat) => {
      if (kind === "advantage" || kind === "forceReroll" || kind === "reroll") return 1 - p;
      if (kind !== "subtract" || p <= 0) return 0;
      const room = Math.max(0, p - 0.05);
      if (flat) return Math.min(0.05 * a, room) / p;
      let c = 0; for (let v = 1; v <= a; v++) c += Math.min(0.05 * v, room); return c / (a * p);
    };
    for (const x of build.rescues || []) {
      if (!on(x) || !(x.on || []).includes("attackOnSelf") || (x.on || []).some(w => /ally/i.test(w))) continue;
      const a = Number(DPR.fill(String(x.amount !== undefined ? x.amount : 0), vars)) || 0;
      const uses = x.resource ? budget(x.resource) / (x.cost || 1) : x.uses !== undefined ? num(x.uses) + (x.shortRest !== undefined ? num(x.shortRest) * W.S : 0) : days;
      add(x.name, Math.min(uses, hits, x.reaction ? days : hits) * share * flip(x.kind, a, x.flat));
    }
    // + AC while a buff of its own is up (defence.buffAc: Bladesong's + INT), for its pool's share of the fights.
    for (const [buff, amount] of Object.entries(d.buffAc || {})) {
      const b = (st.buffs || []).concat(st.castBuffs || []).find(x => x.id === buff);
      if (!b) continue;
      const cost = b.cost && Object.keys(b.cost).length ? b.cost : st.pools[buff] ? { [buff]: 1 } : null, pool = cost ? Object.keys(cost)[0] : null;
      const up = pool ? Math.min(1, budget(pool) / (cost[pool] || 1) / W.F) : 1, a = num(amount);
      if (a > 0 && up > 0) add(b.name || buff, up * attacks * Math.min(a, 20 * (p - 0.05)) / 20);
    }
    const S = (window.SIM && window.SIM.SPELLS) || {};
    for (const r of build.spells || []) {
      const s = S[r.id];
      if (!s || !on(r)) continue;
      // Shield: on a hit, +5 AC until its next turn: the hit itself and the rest of that round's attacks on it.
      if (s.reaction && s.reaction.kind === "shield") {
        const uses = Math.min(r.seat ? num(r.seat === true ? 1 : r.seat) : slots, days, hits) * share;
        add(s.name, uses * (flip("subtract", 5, true) + Math.max(0, perRound - 1) * Math.min(5, 20 * (p - 0.05)) / 20));
        continue;
      }
      // Buffs on itself, once a fight from the feature's uses or a free cast. Slot casts (Mirror Image, Blur) count once a day, in one
      // fight of the four (Adam, 27 Nov 2026: the damage plan and Support already spend the slots, and the cast costs the action).
      const e = s.allyEffect || {};
      if (s.targets !== "self" || !(e.acBonus || e.attackedDis || e.duplicates)) continue;
      const free = num(r.seat) > 0 ? num(r.seat) : 0;
      const slotCasts = free > 0 ? free : Object.entries(st.pools).some(([k, x]) => { const m = /^(slot|pact)(\d)$/.exec(k); return m && Number(m[2]) >= Math.max(1, s.level || 1) && x.max > 0; }) ? 1 : 0;
      const casts = Math.min(W.F, s.feature ? (num(r.seat) > 0 ? num(r.seat) : (build.featureUses || {})[r.id] ? budget(build.featureUses[r.id].resource) : 1) : slotCasts) * (s.feature ? (shares.feature !== undefined ? shares.feature : 1) : 1);
      const rounds = e.untilNextTurn ? 1 : W.R;
      let m = 0;
      if (e.acBonus) m += rounds * perRound * Math.min(e.acBonus, 20 * (p - 0.05)) / 20;
      if (e.attackedDis) m += rounds * perRound * p * (1 - p) * typeShareOf(W.m, e.vsTypes);   // vsTypes: those creatures only
      if (e.duplicates) m += Math.min(e.duplicates, rounds * perRound * p);
      add(s.name, casts * m);
    }
    const pEff = Math.max(0.05, (hits - Math.min(saved, hits)) / Math.max(attacks, 1e-9));
    return { ac, armour, effAc: ac + (p - pEff) * 20, hit: p, hitEff: pEff, attacksDay: attacks, parts: parts.sort((x, y) => y.misses - x.misses),
      ...ownSaves(build, st, L, W, shares, budget) };
  }

  // ---------- Effective HP (Adam, 26 Nov 2026) ----------
  // HP for a typical fight: (HP + temporary HP it gains that fight + self-only healing that fight) / (1 - the share of incoming damage
  // it prevents). Prevented: resistances and immunities against the monsters' damage-type mix (a buff's, as Rage, for the fights it's
  // up), flat reductions per hit (Heavy Armor Master), reactions that cut a hit (Deflect Attacks, Uncanny Dodge), Evasion on DEX
  // saves. Healing that can reach allies (Healing Word, Lay on Hands) stays in Protection (Adam: option A), so healing spells don't
  // lift a caster's own HP. Misses belong to the AC spoke.
  const BPS = ["bludgeoning", "piercing", "slashing"];
  // A resistance aura's types: listed, or the ones (count, default 1) the monsters deal most of.
  function auraTypes(ar, mix) {
    if (ar.types) return [].concat(ar.types);
    return [].concat(ar.choose || []).sort((a, b) => (mix[b] || 0) - (mix[a] || 0)).slice(0, ar.count || 1);
  }
  function effectiveHp(build, st, L, shares = sharesAt()) {
    const vars = st.vars, num = x => Number(DPR.fill(x, vars)), on = x => (x.minLevel || 1) <= L && (!x.maxLevel || x.maxLevel >= L);
    const W = worldAt(L, allyAt(L)), row = W.row, m = W.m, d = build.defence, mix = m.typeMix || {}, parts = [];
    const hp = num(d.hp), days = W.R * W.F;
    const budget = k => { const x = st.pools[k]; return x ? x.max + (x.refresh === "short" ? x.max * W.S : typeof x.refresh === "number" ? x.refresh * W.S : 0) : 0; };
    const typeShare = types => [].concat(types).reduce((s, t) => s + (mix[t] || 0), 0);
    const p = clamp((21 - (num(d.ac) - row.monsterAttack)) / 20, 0.05, 0.95);
    // Its share of the fight's damage a round (a quarter of the party), split into attack hits and save effects.
    const perRound = W.E * W.monsterRound / (PARTY_ALLIES + 1), hitsRound = W.E * W.nAtk * W.atkShare / (PARTY_ALLIES + 1) * p;
    // Save effects directly (package T, 8 Dec 2026): the monsters' save share at three quarters, as monsterRound counts it. Before, the
    // round less the attack hits at this character's own AC, which reached 0 for a low AC once the wider pool raised the attack share.
    const atkDmg = hitsRound * W.perHitM, saveDmg = W.E * W.m.parsedDpr * (1 - W.atkShare) * 0.75 / (PARTY_ALLIES + 1);
    let saved = 0;
    const add = (name, perRoundSaved) => { if (perRoundSaved > 0.01) { saved += perRoundSaved; parts.push({ name, perFight: perRoundSaved * W.R }); } };
    // Resistances and immunities: half (or all) of each type's share; a buff's for the share of fights it's up (its pool over the fights).
    const factor = {};
    for (const x of [].concat(d.immune || [])) { const t = x.type || x; if (typeof x === "string" || on(x)) factor[t] = 1; }
    for (const r of [].concat(d.resist || [])) { const t = r.type || r; if ((typeof r === "string" || on(r)) && !factor[t]) factor[t] = Math.max(factor[t] || 0, 0.5); }
    // A buff's share of the fights: its pool's uses over the fights (the cost on the buff, else a pool of its own id: a buff an
    // opener starts, as Elder Champion, Hexblade's Curse, Innate Sorcery).
    const upOf = buff => {
      const b = (st.buffs || []).concat(st.castBuffs || []).find(x => x.id === buff);
      if (!b) return 0;
      const cost = b.cost && Object.keys(b.cost).length ? b.cost : st.pools[buff] ? { [buff]: 1 } : null;
      const pool = cost ? Object.keys(cost)[0] : null;
      return pool ? Math.min(1, budget(pool) / (cost[pool] || 1) / W.F) : 1;
    };
    // A resistance aura on itself (Aura of Warding, Fiendish Resilience, Aspect of the Wyrm).
    const ar = d.auraResist;
    if (ar && on(ar) && (ar.self || ar.selfOnly)) for (const t of auraTypes(ar, mix)) factor[t] = Math.max(factor[t] || 0, 0.5);
    // Resistance only while Bloodied (Defense of Body and Mind): half its rounds.
    if (d.bloodiedResist && on(d.bloodiedResist)) for (const t of [].concat(d.bloodiedResist.types || [])) factor[t] = Math.max(factor[t] || 0, 0.5 * BLOODIED_SHARE);
    for (const [buff, types] of Object.entries(d.buffResist || {})) {
      if ((d.buffResistFrom || {})[buff] !== undefined && L < d.buffResistFrom[buff]) continue;   // Starry Form's resistance from Druid 14
      const up = upOf(buff);
      for (const t of [].concat(types)) factor[t] = Math.max(factor[t] || 0, 0.5 * up);
    }
    const typePrevented = Object.entries(factor).reduce((s, [t, f]) => s + (mix[t] || 0) * f, 0);
    if (typePrevented > 0) add(`Resistances and immunities (${Object.keys(factor).join(", ")})`, perRound * typePrevented);
    const left = 1 - typePrevented;
    // Flat reduction on each hit (Heavy Armor Master).
    if (d.reduce) { const a = num(d.reduce.amount); if (a > 0) add("Damage reduction", hitsRound * Math.min(a, W.perHitM) * (d.reduce.types ? typeShare(d.reduce.types) : 1) * left); }
    // Reactions that cut one hit a round (Deflect Attacks, Uncanny Dodge).
    const slotsFrom = lv => Object.entries(st.pools).filter(([k]) => { const m = /^(slot|pact)(\d)$/.exec(k); return m && Number(m[2]) >= lv; }).reduce((s, [, x]) => s + x.max, 0);
    const rounds = W.R * W.F;
    const reactUp = x => {
      let a = 1;
      if (x.uses !== undefined) a = Math.min(a, (num(x.uses) + (x.shortRest !== undefined ? num(x.shortRest) * W.S : 0)) / rounds);
      if (x.resource) a = Math.min(a, budget(x.resource) / (x.cost || 1) / rounds);
      if (x.slot) a = Math.min(a, slotsFrom(num(x.slot)) / rounds);
      if (x.whileBuff) a *= upOf(x.whileBuff);
      return Math.max(0, a);
    };
    for (const x of build.reactions || []) {
      if (!on(x)) continue;
      const once = Math.min(1, hitsRound) * left * reactUp(x);
      if (x.kind === "absorb") add(x.name, once * W.perHitM / 2 * (x.types ? typeShare(x.types) / Math.max(1e-9, typeShare(Object.keys(mix))) : 1));
      if (x.kind === "halveHit") add(x.name, once * W.perHitM / 2);
      else if (x.kind === "reduce") add(x.name, once * Math.min(meanOf(DPR.fill(String(x.dice), vars)), W.perHitM) * (x.types ? typeShare(x.types) / Math.max(1e-9, typeShare(Object.keys(mix))) : 1));
    }
    // Evasion: no damage on a passed DEX save, half on a failed one.
    if (d.evasion && on(d.evasion)) {
      const dexShare = ((m.saveMix || {}).dex || 0) / (Object.values(m.saveMix || {}).reduce((s, x) => s + x, 0) || 1);
      const f = clamp((row.monsterDC - 1 - num(d.saves.dex)) / 20, 0.05, 0.95);
      add("Evasion", saveDmg * dexShare * (1 / (1 + f)) * left);
    }
    // Spell Resistance (Abjurer 14): resistance to spell damage, taken as the monsters' save-effect damage (Adam, 27 Nov 2026).
    if (d.spellResist && on(d.spellResist)) add("Spell Resistance", saveDmg * 0.5 * left);
    // No Critical Hits on it (Fungal Body): the extra dice of the attacks that would crit (5%), about half a hit's damage.
    if (d.noCrit && on(d.noCrit)) add("No critical hits", W.E * W.nAtk * W.atkShare / (PARTY_ALLIES + 1) * 0.05 * 0.5 * W.perHitM * left);
    const prevented = Math.min(0.9, saved / Math.max(perRound, 1e-9));
    // Temporary HP on itself, and self-only healing, a fight (their uses a day at the realistic share, over the day's fights).
    const S = (window.SIM && window.SIM.SPELLS) || {}, slots = Object.entries(st.pools).filter(([k]) => /^(slot|pact)\d$/.test(k)).reduce((s, [, x]) => s + x.max, 0);
    let thp = 0, heal = 0;
    const featureShare = shares.feature !== undefined ? shares.feature : 1, healShare = shares.heal !== undefined ? shares.heal : 1;
    for (const r of build.spells || []) {
      const s = S[r.id];
      if (!s || !on(r)) continue;
      const self = s.targets === "self" || s.alsoSelf || s.targets === "party" || (s.targets === "allies" && (s.allies || 0) >= 6);
      const e = s.allyEffect || {};
      let per = 0;
      if (s.tempHp && s.targets === "self") per += num(s.tempHp) * Math.max(1, s.level || 1);
      if (self) {
        if (e.tempOnCast) per += num(e.tempOnCast);
        if (e.tempEachTurn) per += W.R * num(e.tempEachTurn);
        if (e.transform && e.transform.tempVar) per += num(`{${e.transform.tempVar}}`);
      }
      if (!(per > 0)) continue;
      const uses = s.feature ? (num(r.seat) > 0 ? num(r.seat) : (build.featureUses || {})[r.id] ? budget(build.featureUses[r.id].resource) / (build.featureUses[r.id].amount || 1) : 1) * featureShare : Math.min(slots, W.F);
      const perFight = per * Math.min(uses, W.F) / W.F;
      thp += perFight; parts.push({ name: s.name, perFight, kind: "temporary HP" });
    }
    for (const x of build.heals || []) {
      if (!on(x) || x.targets !== "self") continue;
      const amount = x.pool ? num(x.pool) : meanOf(DPR.fill(String(x.dice || 0), vars));
      const uses = x.pool ? 1 : x.resource ? budget(x.resource) : x.uses !== undefined ? num(x.uses) + (x.shortRest !== undefined ? num(x.shortRest) * W.S : 0) : 1;
      const perFight = amount * uses * healShare / W.F;
      heal += perFight; parts.push({ name: x.name, perFight, kind: "healing" });
    }
    // Build-level temporary HP each fight (Vitality Surge, Arcane Ward, ...: build.fightTemp, its amount already per fight).
    if (build.fightTemp && on(build.fightTemp)) { const per = num(build.fightTemp.amount); if (per > 0) { thp += per; parts.push({ name: "Temporary HP each fight", perFight: per, kind: "temporary HP" }); } }
    // Arcane Ward (import package B2): its HP, taken as there at each fight's start (the simulator carries its damage over the day).
    if (build.arcaneWard && on(build.arcaneWard)) { const per = num(build.arcaneWard.max); if (per > 0) { thp += per; parts.push({ name: "Arcane Ward", perFight: per, kind: "temporary HP" }); } }
    // Staying up instead of dropping (Relentless Rage, Relentless Endurance, Undying Sentinel: build.relentless): the HP it stays up
    // at, times the chance it works in a fight: its save (Relentless Rage: CON, DC 10 the first time) or its uses a day over the fights.
    const rl = build.relentless;
    if (rl && (rl.from || 1) <= L) {
      const sv = rl.save ? rl.save : { ability: "con", dc: 10 };
      const works = rl.uses !== undefined && !rl.save ? Math.min(1, num(rl.uses) / W.F) : clamp((21 - (num(sv.dc) - num(d.saves[sv.ability]))) / 20, 0, 1) * (rl.uses !== undefined ? Math.min(1, num(rl.uses) / W.F) : 1);
      const per = num(rl.hp) * works;
      if (per > 0) { heal += per; parts.push({ name: rl.name || "Relentless Rage", perFight: per, kind: "HP staying up" }); }
    }
    const gain = (name, perFight, kind) => { if (perFight > 0.05) { if (kind === "healing") heal += perFight; else thp += perFight; parts.push({ name, perFight, kind }); } };
    // Temporary HP after every short and long rest (Inspiring Leader, Celestial Resilience: itself among the targets).
    const thr = build.tempHpRest;
    if (thr && on(thr)) gain(thr.name || "Temporary HP after rests", num(thr.amount) * Math.min(1, (1 + W.S) / W.F), "temporary HP");
    // On each kill (Dark One's Blessing, Touch of Death): its share of the fight's kills.
    if (build.tempOnKill && on(build.tempOnKill)) gain(build.tempOnKill.name || "Temporary HP on a kill", num(build.tempOnKill.amount) * killsAt(W), "temporary HP");
    // Healing when it drops a creature (Siphon Life, Keeper of Souls): once per rest, as the simulator spends it.
    if (build.dropHeal && on(build.dropHeal)) gain(build.dropHeal.name, num(build.dropHeal.amount) * Math.min(1, killsAt(W)) * Math.min(1, (1 + W.S) / W.F), "healing");
    // Temporary HP on a plan turn (build.tempOnTurn; build.onTurn temp: Fighting Spirit, Symbiotic Entity): every turn when it
    // matches any (Battlerager), else once a fight for the pool that turn spends.
    const perTurn = (match, amount) => {
      if (!match) return W.R * amount;
      const tp = turnPool(st, match);
      return amount * (tp ? Math.min(1, budget(tp.pool) / tp.cost / W.F) : 1);
    };
    const tot = build.tempOnTurn;
    if (tot && on(tot)) gain(tot.name || (tot.match ? `Temporary HP on ${tot.match}` : "Temporary HP each turn"), perTurn(tot.match, meanOf(DPR.fill(String(tot.amount), vars))), "temporary HP");
    for (const x of build.onTurn || []) if (on(x) && x.temp) gain(x.name || x.match, perTurn(x.match, meanOf(DPR.fill(String(x.temp), vars))), "temporary HP");
    // HP back at the start of its turns (build.regen: Survivor, Protective Spirit, Elder Champion): bloodied half its rounds, a
    // buff's for its uptime.
    for (const x of build.regen || []) {
      if (!on(x)) continue;
      const share = (x.bloodied ? BLOODIED_SHARE : 1) * (x.whileBuff ? upOf(x.whileBuff) : 1);
      gain(x.name, W.R * meanOf(DPR.fill(String(x.amount), vars)) * share, "healing");
    }
    const ehp = (hp + thp + heal) / (1 - prevented);
    return { hp, thp, heal, prevented, ehp, parts: parts.sort((a, b) => b.perFight - a.perFight) };
  }

  // The rescues and reactions the party simulator makes from older build fields (sim/fight/core.js rescuesOf), so the chart
  // sees them too: defence.lucky (the Lucky feat), build.guidedStrike, defence.shield, defence.uncannyDodge (audit, 29 Nov 2026:
  // Lucky counted nowhere on the chart). A copy; a build that already lists one by id keeps its own.
  function chartBuild(build) {
    if (!build || build.chartReady) return build;
    const d = build.defence || {}, rescues = (build.rescues || []).slice(), reactions = (build.reactions || []).slice();
    const has = (list, id) => list.some(x => x.id === id);
    if (build.guidedStrike && !has(rescues, "guidedStrike")) rescues.push({ id: "guidedStrike", name: "Guided Strike", uses: build.guidedStrike.uses, shortRest: build.guidedStrike.shortRest, kind: "autoHit", on: ["ownAttack", "allyAttack"], reaction: "ally" });
    if (d.lucky && !has(rescues, "lucky")) rescues.push({ id: "lucky", name: "Lucky", uses: d.lucky, kind: "advantage", on: ["ownAttack", "ownSave", "attackOnSelf"] });
    if (d.shield && !has(reactions, "shield")) reactions.push({ id: "shield", name: "Shield", kind: "shield", uses: d.shield.uses, on: [] });
    if (d.uncannyDodge && !has(reactions, "uncannyDodge")) reactions.push({ id: "uncannyDodge", name: "Uncanny Dodge", kind: "halveHit", on: [] });
    return Object.assign({}, build, { rescues, reactions, chartReady: true });
  }

  function measure(sheet, L, ctx) {
    // Without the item table: the baseline builds have none (Adam, 26 Nov 2026). Custom library content and the sheet's own fields stay.
    const bare = Object.assign({}, sheet, { itemProgression: [] });
    const build = chartBuild(DPR_CLASSES.expand(bare)), m = metrics(build, L, ctx), st = m.st, num = x => Number(DPR.fill(x, st.vars));
    const d = build.defence;
    return {
      level: L, build, ac: num(d.ac), hp: num(d.hp), saves: Object.fromEntries(ABILS.map(a => [a, num(d.saves[a])])),
      advSaves: d.advSaves || [], aura: !!(d.aura && num(d.aura.saves) > 0), dc: st.vars.dc, caster: Object.keys(st.pools).some(k => /^(slot|pact)\d$/.test(k)),
      dpr: { atWill: m.atWill, day: m.day, burst: m.burst, sustained: m.sustained, longLabel: m.longLabel, aoe: m.aoe, aoeRound: m.aoeRound, aoeDayAll: m.aoeDayAll },
      labels: { atWill: m.atWillLabel, nova: m.novaLabel, aoe: m.aoeLabel, novaParts: m.novaParts, aoeParts: m.aoeParts }, teamwork: teamwork(build, st, L), impact: impact(build, st, L), roles: roleNeeds(build, st, L), front: !!st.vars.front, defence: defence(build, st, L), ehp: effectiveHp(build, st, L),
      armor: (bare.armor && bare.armor !== "none" ? (DPR_CLASSES.ARMOR[bare.armor] || {}).name : "") || "", shield: !!bare.shield,
      hadItems: (sheet.itemProgression || []).some(r => (r.from || 1) <= L && (!r.until || r.until >= L)),
    };
  }

  const f1 = x => (Math.round(x * 10) / 10).toFixed(1);
  // The round in two parts: what's up from before the fight, then what the round itself does.
  const roundText = (parts, whole) => (parts && parts.turn ? `${parts.up.length ? `Up from before the fight: ${parts.up.join(", ")}. ` : ""}This round: ${parts.turn}.` : whole ? `Round: ${whole}.` : "");
  const sign = x => (x >= 0 ? `+${x}` : `${x}`);
  // The axes: { id, name, group, score, tier, metric, drivers }.
  function score(raw) {
    const L = raw.level, base = (window.DPR_PROFILE_BASE || { byLevel: [] }).byLevel[L - 1], row = levelRow(L);
    const ratio = (x, b, e) => (b > 0 ? 50 * Math.pow(Math.max(0, x) / b, e) : x > 0 ? 100 : 0);
    // Burst and Sustained stretched to the templates' spread at the level (Adam, 27 Nov 2026: "everything falls within 40 - 60 with
    // no real star performers"): the median template 50, the 90th percentile 80 (each step of the damage ratio's log alike above the
    // median), the 10th percentile 20 with a softer floor below the median (50 × ratio^k: only no damage scores 0). Without the
    // percentiles in the baseline, the old ratio formula.
    const stretch = (x, b, p10, p90, e) => {
      if (!(b > 0)) return x > 0 ? 100 : 0;
      if (!(p10 > 0 && p10 < 1 && p90 > 1)) return ratio(x, b, e);
      const r = Math.max(0, x) / b;
      return r >= 1 ? 50 + 30 * Math.log(r) / Math.log(p90) : 50 * Math.pow(r, Math.log(0.4) / Math.log(p10));
    };
    const mAtk = row.monsterAttack, mDC = row.monsterDC, out = {};
    const itemsNote = raw.hadItems ? "Scored without the item table." : "";
    const note = (...xs) => xs.filter(Boolean).join(" ");
    // Offense.
    out.burst = { score: base ? stretch(raw.dpr.burst, base.burst, base.burstP10, base.burstP90, 0.85) : 0, metric: `${f1(raw.dpr.burst)} DPR (level ${L} median: ${base ? f1(base.burst) : "?"})`,
      drivers: note(roundText(raw.labels.novaParts, raw.labels.nova), itemsNote) };
    out.sustained = { score: base ? stretch(raw.dpr.sustained, base.sustained, base.sustainedP10, base.sustainedP90, 0.90) : 0,
      metric: `${f1(raw.dpr.sustained)} DPR a round over a long day (${raw.dpr.longLabel}; the standard day: ${f1(raw.dpr.day)}, nothing spent: ${f1(raw.dpr.atWill)}) (level ${L} median: ${base ? f1(base.sustained) : "?"})`,
      drivers: note(raw.labels.atWill ? `At will: ${raw.labels.atWill}.` : "", itemsNote) };
    // AOE's 50 is the area line (Adam, 27 Nov 2026): the median template with a real area attack (a quarter or more of its day's group
    // damage on the other creatures), not the median of all, which at levels 5 to 8 has no area attack.
    const aoeLine = base ? base.aoeDayLine : 0;
    out.aoe = { score: aoeLine > 0 ? ratio(raw.dpr.aoe, aoeLine, 0.85) : 0,
      metric: `${f1(raw.dpr.aoe)} damage a round to the other creatures over the day, with ${AOE_OTHERS} besides the target in every fight (level ${L} area line: ${aoeLine > 0 ? f1(aoeLine) : "?"}, the median template with an area attack)`,
      drivers: note(`Best round against ${AOE_OTHERS + 1} creatures: ${f1(raw.dpr.aoeRound)} damage.`, roundText(raw.labels.aoeParts, raw.labels.aoe), itemsNote) };
    // Support and Protection (Teamwork by impact): hit points a day on a log scale around the support line, the lower quartile of the
    // Bard, Cleric, Druid and Paladin templates (Adam, 26 Nov 2026: "over 50 should indicate a support character"): each doubling
    // +25, none 0. Uses are the realistic share the simulator spends of each kind of feature (shown beside each driver).
    const im = raw.impact, hp = x => `${Math.round(x)} HP a day`;
    const logScore = (x, line) => (x > 0 && line > 0 ? 50 + 25 * Math.log2(x / line) : 0);
    const uses = o => (o.share < 1 ? `${f1(o.n)} of ${f1(o.full)} uses` : `${f1(o.n)} uses`);
    const drivers = key => im.used.filter(o => o[key] > 0.05).sort((a, b) => b[key] - a[key]).slice(0, 3)
      .map(o => `${o.name} (${uses(o)} × ${f1(o[key] / o.n)})`).join(", ");
    const line = k => (base && base[k] !== undefined ? hp(base[k]) : "?");
    out.support = { score: base ? logScore(im.support, base.supportLine) : 0,
      metric: `${hp(im.support)} added to the allies' damage (level ${L} support line, 50: ${line("supportLine")})`,
      drivers: note(drivers("support") ? `Drivers: ${drivers("support")}.` : "Nothing that adds to the allies' damage.") };
    out.protection = { score: base ? logScore(im.protection, base.protectionLine) : 0,
      metric: `${hp(im.protection)} kept off the allies or healed (level ${L} support line, 50: ${line("protectionLine")})`,
      drivers: note(drivers("protection") ? `Drivers: ${drivers("protection")}.` : "Nothing that protects or heals the allies.") };
    // Saves and AC against the subclass templates at the level (Adam, 26 Nov 2026: bounded accuracy makes everyone fail more saves and
    // take more hits at high levels, so an absolute anchor scored every level-20 character low): 50 is the median template; each
    // halving of the saves it fails, or of the attacks that hit it, +25.
    const dfn = raw.defence, halving = (mine, theirs) => (mine > 0 && theirs > 0 ? 50 + 25 * Math.log2(theirs / mine) : 0);
    const pct = x => `${Math.round(100 * x)}%`;
    out.saves = { score: base && base.saveFail ? halving(dfn.saveFail, base.saveFail) : 0,
      metric: `Fails ${pct(dfn.saveFail)} of saves against DC ${mDC} (level ${L} median template: ${base && base.saveFail ? pct(base.saveFail) : "?"})`,
      drivers: note(dfn.condNotes && dfn.condNotes.length ? `Condition defences: ${dfn.condNotes.join(", ")}.` : "", dfn.saveParts.length ? `Rerolls and bonuses: ${dfn.saveParts.slice(0, 3).map(x => `${x.name} (${f1(x.saves)} failed saves turned a day)`).join(", ")}.` : "", `${ABILS.slice().sort((a, b) => dfn.saveWeights[b] - dfn.saveWeights[a]).filter(a => dfn.saveWeights[a] >= 0.005).map(a => `${a.toUpperCase()} ${sign(raw.saves[a])} (${Math.round(100 * dfn.saveWeights[a])}% of saves)`).join(", ")}.`, raw.aura ? "Includes Aura of Protection." : "", raw.advSaves.length ? `Advantage on ${raw.advSaves.map(a => a.toUpperCase()).join(", ")}.` : "") };
    // Effective HP against the median template at the level (Adam, 26 Nov 2026): each doubling +25.
    const eh = raw.ehp, bits = eh.parts.slice(0, 3).map(x => `${x.name} ${x.kind ? `(${f1(x.perFight)} ${x.kind} a fight)` : `(${f1(x.perFight)} damage prevented a fight)`}`).join(", ");
    out.hp = { score: base && base.ehp ? (eh.ehp > 0 ? 50 + 25 * Math.log2(eh.ehp / base.ehp) : 0) : 0,
      metric: `Effective ${Math.round(eh.ehp)} HP a fight: ${eh.hp} HP${eh.thp > 0.5 ? ` + ${Math.round(eh.thp)} temporary` : ""}${eh.heal > 0.5 ? ` + ${Math.round(eh.heal)} self-healing` : ""}${eh.prevented > 0.005 ? `, ${Math.round(100 * eh.prevented)}% of damage prevented` : ""} (level ${L} median template: ${base && base.ehp ? Math.round(base.ehp) : "?"})`,
      drivers: note(bits ? `${bits}.` : "", itemsNote) };
    const temp = dfn.parts.slice(0, 3).map(x => `${x.name} (${f1(x.misses)} misses a day)`).join(", ");
    out.ac = { score: base && base.acHit ? halving(dfn.hitEff, base.acHit) : 0,
      metric: `AC ${dfn.ac}${dfn.effAc > dfn.ac + 0.05 ? `, effective ${f1(dfn.effAc)}` : ""}: hit by ${pct(dfn.hitEff)} of attacks at +${mAtk} (level ${L} median template: ${base && base.acHit ? pct(base.acHit) : "?"})`,
      drivers: note(dfn.armour ? `${dfn.armour}${raw.shield ? " and a shield" : ""}.` : raw.armor ? `${raw.armor}${raw.shield ? " and a shield" : ""}.` : raw.shield ? "Shield." : "",
        temp ? `Temporary: ${temp}.` : "", itemsNote) };
    return AXES.map(a => { const s = clampScore(out[a.id].score); return Object.assign({}, a, out[a.id], { score: s, tier: tier(s) }); });
  }

  // The Healer and Controller scores from measure()'s roles (data/role_lines.js: 50 is the line at the level; each doubling + 25,
  // none 0, as Support), and whether it fights at the front (the Defender role needs it). Levels whose line is 0 (no template
  // controls at 1-2) use the first level with one.
  function roleScores(raw) {
    const r = raw.roles || {}, all = (window.DPR_ROLE_LINES || {}).byLevel || [], row = all[raw.level - 1] || {};
    const lineOf = k => (row[k] > 0 ? row[k] : (all.find(x => x[k] > 0) || {})[k] || 0);
    const sc = (x, k) => { const line = lineOf(k); return x > 0 && line > 0 ? clampScore(50 + 25 * Math.log2(x / line)) : 0; };
    return { healer: sc(r.heal, "healLine"), controller: sc(r.control, "controlLine"), front: !!raw.front, heal: r.heal || 0, control: r.control || 0,
      healParts: r.healParts || [], controlParts: r.controlParts || [], healLine: lineOf("healLine"), controlLine: lineOf("controlLine") };
  }

  // Callers that pass an expanded build straight in (the baseline tool, the tests) get the same rescues as measure().
  const viaChart = f => (build, ...rest) => f(chartBuild(build), ...rest);
  window.DPR_PROFILE = { AXES, AOE_OTHERS, metrics, measure, score, median, teamwork: viaChart(teamwork), impact: viaChart(impact), roleNeeds: viaChart(roleNeeds), roleScores, allyAt,
    defence: viaChart(defence), saveFail, effectiveHp: viaChart(effectiveHp), saveWeights, saveParts, chartBuild };
})();
