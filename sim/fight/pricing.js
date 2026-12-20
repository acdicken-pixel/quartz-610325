// The fight engine: what each character's plan is worth (cached), and enemy damage on one character.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.SIM._fight.
(function () {
  "use strict";
  const E = window.SIM._fight = window.SIM._fight || { link: [] };
  // From the parts before this one.
  const {
    A, ROW
  } = E;
  // From the parts after this one: functions, bound once every part has loaded (the last file runs E.link).
  let concShare;
  E.link.push(() => { ({
    concShare
  } = E); });

  // ---------- party pricing (cached) ----------
  // variant: { key, noConcentration?, roundBuffs?(round), profShift?: { ac, dex } }
  const cache = new Map();
  // The weighted day (DPR_DAY): the day's fights in order, each one's resource share by its XP budget, and where this
  // fight's difficulty comes in it. restAfter: the fights a short rest follows (1-based). null: the identical
  // fights of A.sustained, or Nova.
  function dayShapeOf(cfg) {
    if (cfg.mode === "nova" || cfg.dayShape !== "weighted") return null;
    let day = window.DPR_DAY.current();
    // cfg.dayPos: which of the day's fights this is (the played day); else the first of its difficulty.
    // A difficulty the day doesn't have (an edited day with no Low fight) is taken as one more fight at its end.
    let pos = cfg.dayPos !== undefined && cfg.dayPos !== null ? cfg.dayPos : day.fights.indexOf(cfg.difficulty);
    if (pos < 0) { day = Object.assign({}, day, { fights: day.fights.concat(cfg.difficulty) }); pos = day.fights.length - 1; }
    const xp = window.DPR_DAY.weights(cfg.level, day), total = xp.reduce((s, x) => s + x, 0);
    return { xp, pos, weights: xp.map(x => x / total), share: xp[pos] / total, fights: day.fights.length, rests: day.restsAfter.length, restAfter: day.restsAfter.slice() };
  }

  function price(build, level, prof, cfg, cap, variant = { key: "base" }) {
    const shape = dayShapeOf(cfg);
    const fights = shape ? shape.fights : cfg.mode === "nova" ? 1 : A.sustained.value.fights;
    const rests = shape ? shape.rests : cfg.mode === "nova" ? 0 : A.sustained.value.shortRests;
    const tagPlus = cfg._tagPlus && cfg._tagPlus[build.id];   // Aura of Hate on its pets and summons (Import P 3e)
    // Package AD: cover and long range (assumptions cover, longRange) and the chance an enemy is within 5 feet of this character
    // (variant.enemyNear, from the fight's melee creatures: setup's withOwn) for its ranged attacks (plan/turn.js rangedHit).
    const range = { half: A.cover.value.half, threeQuarters: A.cover.value.threeQuarters, long: A.longRange.value, near: variant.enemyNear || 0 };
    const key = [build.id, level, JSON.stringify(tagPlus || null), prof.cr, prof.legendary, prof.key, cfg.theme, cfg.acShift, cfg.saveShift, cap, cfg._othersAll, cfg._aoeSpread, cfg.rounds, cfg.mode, shape ? `day${shape.pos}` : "flat", window.DPR_DAY.sig(), variant.key, JSON.stringify(range)].join("|");
    if (cache.has(key)) return cache.get(key);
    let rows = prof.rows;
    if (variant.profShift) {
      const s = variant.profShift;
      rows = rows.map(r => r.map((v, i) => (i === ROW.ac ? v + (s.ac || 0) : i === ROW.dex ? v + (s.dex || 0) : v)));
    }
    const res = DPR.simulateLevel(build, level, {
      assumptions: window.DPR_ASSUMPTIONS, pool: "monsterBooks", mr: true,
      rounds: cfg.rounds, fights, shortRests: rests, fightWeights: shape ? shape.weights : undefined, restAfter: shape ? shape.restAfter : undefined,
      others: cap, countOthers: cap > 0, targets: rows, targetCR: prof.cr, othersAll: cfg._othersAll, aoeSpread: cfg._aoeSpread,
      noConcentration: !!variant.noConcentration, noOpening: variant.noOpening, roundBuffs: variant.roundBuffs, dropFightBuffs: variant.dropFightBuffs,
      limitRound: variant.limitRound, limitBonusRound: variant.limitBonusRound, hitValue: true, dropTags: variant.dropTags, tagPlus, allyNear: variant.allyNear, range, noReckless: variant.noReckless, noReady: variant.noReady, dropAddons: variant.dropAddons,
    });
    // A weighted day: this fight's own plan, not the day's average.
    if (shape) res.dayPlan = [res.dayPlan[shape.pos]];
    const R = cfg.rounds, F = res.dayPlan.length;
    const avg = f => Array.from({ length: R }, (_, r) => res.dayPlan.reduce((s, p) => s + f(p, r), 0) / F);
    const concIds = new Set(Object.values(build.levels).flatMap(s => (s.buffs || []).filter(x => x.concentration).map(x => x.id)));
    const buffShare = {};
    for (const p of res.dayPlan) for (const id of new Set(p.buffIds)) buffShare[id] = (buffShare[id] || 0) + 1 / F;
    const concShare = res.dayPlan.reduce((s, p) => s + (p.buffIds.some(id => concIds.has(id)) ? 1 : 0), 0) / F;
    const spend = {};
    for (const p of res.dayPlan) for (const [k, n] of Object.entries(p.spend)) spend[k] = (spend[k] || 0) + n / F;
    // Effects the plan's turns put on the target (Shining Smite, Tidal Wave's Prone), per round:
    // each spec with the share of the day's fights whose turn that round used it.
    const effects = Array.from({ length: R }, (_, r) => {
      const byId = {};
      for (const p of res.dayPlan) for (const s of (p.effects[r] || [])) {
        byId[s.id] = byId[s.id] || { spec: s, share: 0 };
        byId[s.id].share += 1 / F;
      }
      return Object.values(byId);
    });
    const out = {
      effects,
      primary: avg((p, r) => p.values[r]), other: avg((p, r) => p.others[r]),
      turns: res.dayPlan.map(p => p.turns), starts: res.dayPlan.map(p => p.starts || []), buffShare, concShare, spend,
      // By round: the share of the day's fights whose turn uses the bonus action (Hew needs it free).
      bonusByRound: Array.from({ length: R }, (_, r) => res.dayPlan.filter(p => (p.bonus || [])[r]).length / Math.max(1, res.dayPlan.length)),
      spendByFight: res.dayPlan.map(p => p.spend),   // block 10: what's left of short-rest pools before a rest
      // Creature spellcasting: by round, the share of the day's fights whose turn casts a spell of 2nd
      // level or higher (a slot of that level, or a free Seat / Arma / Lyre cast): what Counterspell is
      // kept for.
      spellRound: Array.from({ length: R }, (_, r) => res.dayPlan.filter(p => {
        const cost = (p.costs || [])[r] || {}, label = p.turns[r] || "";
        return Object.keys(cost).some(k => { const m = /^(slot|pact|extra)(\d)$/.exec(k); return m && Number(m[2]) >= 2; })
          || /\((free|Seat|Arma|Lyre)|arcanum/.test(label);
      }).length / F),
      // Hit chance of the main at-will attack, each round with the buffs up then (Sacred Weapon, a Shillelagh cast in round 1).
      pools: DPR.buildAtLevel(build, level).pools, hitPct: res.hitPctDay || res.hitPct || 0,
      attacks: res.attacksDay,   // that turn's own attack rolls (0: it makes none, e.g. Sacred Flame)
      weaponShare: res.weaponShareDay,   // the share of rounds it's a weapon attack (weapon mastery)
      hitValue: res.hitValueDay,   // damage one more hit of the main attack adds
      dayRate: res.day + (cap > 0 ? res.dayOther : 0),   // the whole day's damage a round, for what a slot is worth on a weighted day
      hasAdv: res.hitPctAdvDay !== null && Math.abs(res.hitPctAdvDay - (res.hitPctDay || 0)) < 1e-9,   // it already rolls with Advantage
      hitAdv: res.hitPctAdvDay,    // the main attack's hit chance with Advantage
    };
    cache.set(key, out);
    return out;
  }

  // ---------- enemy damage on one character ----------
  function typeMult(c, type, buffShare) {
    if (c.immune.includes(type)) return 0;
    // buffImmune { buffId: [types] } (Combustion's fire immunity, Import P 3f-5): immune in the share of fights the buff is up.
    let imm = 0;
    for (const [id, types] of Object.entries(c.buffImmune || {})) if (types.includes(type)) imm = Math.max(imm, buffShare[id] || 0);
    if (imm > 0) return (1 - imm) * typeMult(Object.assign({}, c, { buffImmune: {} }), type, buffShare);
    let resist = c.resist.includes(type) ? 1 : 0;
    for (const [id, types] of Object.entries(c.buffResist)) if (!resist && types.includes(type)) resist = Math.max(resist, buffShare[id] || 0);
    const vuln = c.vuln.includes(type) ? 1 : 0;
    return (1 - resist) * (vuln ? 2 : 1) + resist * (vuln ? 1 : 0.5);
  }

  // One creature's nominal damage D aimed at character c, after hits, saves, types and defences.
  //   o: { reckless, sapFrac, shieldP, slowFrac, saveBonus, aura, bless, buffShare,
  //        rescues: [{ name, kind: "dis" | "reroll" | "save" | "halve", uses, s }],   (blocks 3, 6)
  //        absorb: [{ types, p }] }   (block 6)
  function core(c, prof, role, D, o) {
    const f = prof.attackShareFor(role);
    const critK = c.noCrit ? 0 : A.critDiceShare.value;   // noCrit (Fungal Body): crits on it count as normal hits
    // o.reckless: true, or the chance Reckless Attack is in use this round (a template's choice).
    const pReck = c.grantsAdvantage && !c.elusive ? (o.reckless === true ? 1 : Number(o.reckless) || 0) : 0;   // Elusive: none (import package B2)
    // Block 4: penalties on the creature (o.attackMods: [{ name, mod }], e.g. Bane, Synaptic Static)
    // and protections on c (o.protections: [{ name, ac, dis, mod }]: Shield of Faith's +2 AC, Blur's
    // and Protection from Evil and Good's Disadvantage, Blade Ward's −1d4), all as expected values.
    const prot = o.protections || [], sum = (xs, k) => xs.reduce((s, x) => s + (x[k] || 0), 0);
    const bonus = prof.attackBonus - sum(o.attackMods || [], "mod") - sum(prot, "mod"), acUp = sum(prot, "ac");
    const attackedDis = 1 - prot.reduce((k, x) => k * (1 - (x.dis || 0)), 1);
    // Block 9: o.autoCrit, the chance c is paralyzed or unconscious: every hit is a crit then.
    const ac9 = o.autoCrit || 0;
    const at0 = (ac, rl) => { const h = DPR.hitChances(bonus, ac + acUp, 20, rl); return h.p + (ac9 * h.p + (1 - ac9) * h.c) * critK; };
    // Package AD6: artillery attacks from range, so its target is behind half or three-quarters cover at the assumption's rates
    // (cover: the party's front line and the field stand between); a party member within 5 feet of it gives it Disadvantage
    // (o.disFrac, set by its turn: turns_enemy).
    const cov = role === "artillery" ? A.cover.value : null;
    const at = cov ? (ac, rl) => (1 - cov.half - cov.threeQuarters) * at0(ac, rl) + cov.half * at0(ac + 2, rl) + cov.threeQuarters * at0(ac + 5, rl) : at0;
    // Rescues used against this creature's attacks and saves, counted in uses (each one attack or save).
    const resc = o.rescues || [];
    const aimed = Math.max(1e-9, prof.attacks * (D / prof.dpr) * f);   // its attacks at c this turn
    const usesOf = k => resc.filter(x => x.kind === k).reduce((s, x) => s + x.uses, 0);
    // Share of its attacks at Disadvantage: Sap and Lucky on single attacks, and a Restrained or
    // Poisoned creature (o.disFrac: chance it is) on all of them.
    // attackedDis: chance all its attacks on c have Disadvantage (Blur, Protection from Evil and Good).
    const dFrac = 1 - (1 - Math.min(1, (o.sapFrac || 0) + usesOf("dis") / aimed)) * (1 - (o.disFrac || 0)) * (1 - attackedDis);
    // Advantage from c's own state (Reckless Attack) or its conditions (o.advFrac: prone, restrained,
    // blinded, stunned, ...), Disadvantage from the rest: one of each cancels.
    const pA = 1 - (1 - pReck) * (1 - (o.advFrac || 0));
    const atAC = ac => pA * (1 - dFrac) * at(ac, "adv") + dFrac * (1 - pA) * at(ac, "dis") + (pA * dFrac + (1 - pA) * (1 - dFrac)) * at(ac, "normal");
    // Slow: a slowed creature makes one attack instead of all of them.
    const slowK = 1 - (o.slowFrac || 0) * (1 - 1 / prof.attacks);
    let atk = ((1 - (o.shieldP || 0)) * atAC(c.ac) + (o.shieldP || 0) * atAC(c.ac + 5)) * slowK;
    // Silvery Barbs on a hit: that attack rerolls one d20 and must hit again.
    const rr = usesOf("reroll");
    if (rr > 0 && atk > 0) {
      const p1 = DPR.hitChances(bonus, c.ac + acUp, 20, "normal").p;
      atk *= 1 - Math.min(1, rr / (aimed * atk)) * (1 - p1);
    }
    // A die off a hit's attack roll (engine piece 6: Cutting Words; Combat Inspiration's AC): each use
    // turns a hit into a miss when the roll beat the AC by less than the die (a natural 20 still hits).
    for (const x of resc.filter(x => x.kind === "subtract")) {
      if (!(atk > 0) || !(x.amount > 0)) break;
      const p1 = DPR.hitChances(bonus, c.ac + acUp, 20, "normal").p, room = Math.max(0, p1 - 0.05);
      // flat (Glorious Defense): a fixed amount added to AC, not a die.
      let conv = 0;
      if (x.flat) conv = Math.min(0.05 * x.amount, room) / Math.max(p1, 1e-9);
      else { for (let v = 1; v <= x.amount; v++) conv += Math.min(0.05 * v, room); conv /= x.amount * Math.max(p1, 1e-9); }
      atk *= 1 - Math.min(1, x.uses / (aimed * atk)) * conv;
    }
    // Uncanny Dodge: one hit halved per use.
    const hv = usesOf("halve");
    if (hv > 0 && atk > 0) atk *= 1 - 0.5 * Math.min(1, hv / (aimed * atk));
    // Mirror Image: the share of hits that land on c, not a duplicate (worked out by the caller).
    if (o.mirrorLand !== undefined) atk *= o.mirrorLand;
    let sv = 0, pfAvg = 0;
    // Interpose Shield (Shield Master): the chance its reaction is free for it (o.interpose, set by the
    // creature's turn from what's left of the round's reaction); in pricing, always.
    const ip = o.interpose !== undefined ? o.interpose : c.interpose ? 1 : 0;
    // Circle of Power (package 8): on the share of save damage taken as spells or magical effects (assumption circleOfPower), Advantage
    // (o.spellAdv) and no damage on a success (o.spellEvasion).
    const spSh = (o.spellAdv || o.spellEvasion) ? A.circleOfPower.value.spellShare : 0;
    for (const [ab, share] of Object.entries(prof.saveMix)) {
      // advSavesShare (Motivational Speech): Advantage on that save in a share of the tries.
      // o.wisAdv (Beacon of Hope): Advantage on WIS saves while an ally's spell is up.
      const adv = c.advSaves.includes(ab), ash = adv ? 0 : 1 - (1 - ((c.advSavesShare || {})[ab] || 0)) * (1 - (o.spellAdv || 0) * spSh) * (1 - (ab === "wis" ? o.wisAdv || 0 : 0));
      const bon = (o.saveBonus || 0) + (ab === "dex" ? o.dexBonus || 0 : 0);   // dexBonus: half cover (Alustriel's Mooncloak)
      const pf = (1 - ash) * DPR.saveFail(prof.saveDC, c.saves[ab] + bon, adv, c.halflingLuck) + ash * DPR.saveFail(prof.saveDC, c.saves[ab] + bon, true, c.halflingLuck);
      // Evasion (Monk 7, Rogue 7): a DEX save for half takes none on a success, half on a failure.
      const normal = c.evasion && ab === "dex" ? 0.5 * pf : ip > 0 && ab === "dex" ? ip * pf + (1 - ip) * (pf + 0.5 * (1 - pf)) : pf + 0.5 * (1 - pf);
      const ev = (o.spellEvasion || 0) * spSh;
      sv += share * ((1 - ev) * normal + ev * (c.evasion && ab === "dex" ? 0.5 * pf : pf));
      pfAvg += share * pf;
    }
    // Rescued saves (Lucky, Fortune from the Many, Bardic Inspiration): each turns a failed save into
    // a success with chance s, halving that piece of damage. A creature's turn is split into as many
    // pieces as it has attacks.
    const savePieces = prof.attacks * (D / prof.dpr) * (1 - f);
    let saved = 0, fails = savePieces * pfAvg;
    for (const x of resc.filter(x => x.kind === "save")) {
      const n = Math.min(x.uses, fails);
      saved += n * x.s * 0.5 * (prof.dpr / prof.attacks);
      fails -= n;
    }
    let typeF = 0;
    const byType = {};
    // Absorb Elements (o.absorb: [{ types, p }]): resistance to its types with chance p (not on top
    // of a resistance already there).
    for (const [t, share] of Object.entries(prof.typeMix)) {
      let m = typeMult(c, t, o.buffShare || {});
      const pAbs = 1 - (o.absorb || []).filter(x => x.types.includes(t)).reduce((k, x) => k * (1 - x.p), 1);
      if (pAbs > 0) m = (1 - pAbs) * m + pAbs * typeMult(Object.assign({}, c, { resist: c.resist.concat(t) }), t, o.buffShare || {});
      byType[t] = share * m;
      typeF += byType[t];
    }
    // o.globeP (Globe of Invulnerability, package 9): the spell share of its save damage (assumption circleOfPower) doesn't reach it.
    if (o.globeP > 0) sv *= 1 - o.globeP * A.circleOfPower.value.spellShare;
    let total = Math.max(0, D * (f * atk + (1 - f) * sv) - saved) * typeF;
    if (c.reduce) {
      const hits = prof.attacks * (D / prof.dpr) * f * atk;
      const physShare = (c.reduce.types || ["bludgeoning", "piercing", "slashing"]).reduce((s, t) => s + (prof.typeMix[t] || 0), 0);
      total -= Math.min(total, hits * physShare * c.reduce.amount);
    }
    // o.immuneP (Invulnerability, package 8): the chance it's immune to all damage now.
    if (o.immuneP > 0) total *= 1 - Math.min(1, o.immuneP);
    // o.dmgMinus (Grave Ground, package 7): that much off each of its damage rolls (each hit and each save piece), at most what it deals.
    if (o.dmgMinus > 0) total -= Math.min(total, (prof.attacks * (D / prof.dpr) * f * atk + savePieces) * o.dmgMinus * typeF);
    // o.halfAtk (package AP, AP10: Enfeebling Arrow): its weapon attacks' damage halved, with that chance.
    if (o.halfAtk > 0) total -= Math.min(total, D * f * atk * typeF * 0.5 * Math.min(1, o.halfAtk));
    // Reduce reactions (Deflect Attacks): each use takes amount off one hit of its types (at most the hit).
    // whole (Aura of the Guardian, Divine Allegiance): the whole hit, which its holder takes instead (moved).
    const moved = {};
    for (const x of resc.filter(x => x.kind === "reduce")) {
      const hitsN = prof.attacks * (D / prof.dpr) * f * atk;
      if (!(hitsN > 1e-9)) continue;
      const perHit = D * f * atk * typeF / hitsN;
      const share = x.types ? x.types.reduce((s, t) => s + (prof.typeMix[t] || 0), 0) : 1;
      // acDie (Warding Maneuver): the share of hits the die on AC turns to misses, and half of the rest.
      const missed = x.acDie > 0 ? Math.max(0, Math.min(1, (atAC(c.ac) - atAC(c.ac + x.acDie)) / Math.max(1e-9, atAC(c.ac)))) : 0;
      const off = Math.min(total, Math.min(x.uses, hitsN) * (x.acDie > 0 ? (missed + (1 - missed) * (x.halve ? 0.5 : 0)) * perHit : x.halve ? 0.5 * perHit : x.whole ? perHit : Math.min(x.amount, perHit)) * share);
      total -= off;
      if (x.whole) moved[x.name] = (moved[x.name] || 0) + off;
    }
    // Damage instances (for concentration): attacks that hit, plus save effects, with a creature's
    // round split into as many pieces as it has attacks.
    const hits = prof.attacks * (D / prof.dpr) * (f * atk + (1 - f));
    return { total, hits, atkHits: prof.attacks * (D / prof.dpr) * f * atk, moved, byType: Object.fromEntries(Object.entries(byType).map(([t, x]) => [t, x / (typeF || 1) * total])) };
  }

  // core() plus, when asked, what each defence prevented (damage without it minus damage with it).
  function incoming(c, prof, role, D, o, withPrevented) {
    const base = core(c, prof, role, D, o);
    if (!withPrevented) return base;
    const without = {
      "Resistances": () => core(Object.assign({}, c, { resist: [], immune: [], vuln: [] }), prof, role, D, o),
      "Rage resistance": () => core(Object.assign({}, c, { buffResist: {} }), prof, role, D, o),
      "Aura of Protection": () => core(c, prof, role, D, Object.assign({}, o, { saveBonus: o.saveBonus - o.aura })),
      "Bless (saves)": () => core(c, prof, role, D, Object.assign({}, o, { saveBonus: o.saveBonus - o.bless })),
      "Advantage on saves": () => core(Object.assign({}, c, { advSaves: [] }), prof, role, D, o),
      "Reckless Attack (extra taken)": () => core(c, prof, role, D, Object.assign({}, o, { reckless: false })),
      "Conditions on them (extra taken)": () => core(c, prof, role, D, Object.assign({}, o, { advFrac: 0, autoCrit: 0 })),
      "Sap": () => core(c, prof, role, D, Object.assign({}, o, { sapFrac: 0 })),
      "Restrained / Poisoned attacker": () => core(c, prof, role, D, Object.assign({}, o, { disFrac: 0 })),
      "Shield": () => core(c, prof, role, D, Object.assign({}, o, { shieldP: 0 })),
      "Slow": () => core(c, prof, role, D, Object.assign({}, o, { slowFrac: 0 })),
      "Flat reduction": () => core(Object.assign({}, c, { reduce: null }), prof, role, D, o),
    };
    // Each rescue, protection and penalty by name (Lucky, Shield of Faith, Bane, ...).
    for (const name of new Set((o.rescues || []).map(x => x.name))) {
      without[name] = () => core(c, prof, role, D, Object.assign({}, o, { rescues: o.rescues.filter(x => x.name !== name) }));
    }
    // Each resistance it has for the round by name (Absorb Elements, Fire Shield, Stoneskin, Warding Bond, an aura's; 8 Dec 2026: all
    // were counted as "Absorb Elements" before).
    for (const name of new Set((o.absorb || []).map(x => x.name))) {
      without[name] = () => core(c, prof, role, D, Object.assign({}, o, { absorb: o.absorb.filter(x => x.name !== name) }));
    }
    for (const name of new Set((o.protections || []).map(x => x.name))) {
      without[name] = () => core(c, prof, role, D, Object.assign({}, o, { protections: o.protections.filter(x => x.name !== name) }));
    }
    for (const name of new Set((o.attackMods || []).map(x => x.name))) {
      without[`${name} (enemy's attacks)`] = () => core(c, prof, role, D, Object.assign({}, o, { attackMods: o.attackMods.filter(x => x.name !== name) }));
    }
    if (o.mirrorLand !== undefined) without["Mirror Image"] = () => core(c, prof, role, D, Object.assign({}, o, { mirrorLand: undefined }));
    base.prevented = {};
    for (const [k, fn] of Object.entries(without)) {
      const v = fn().total - base.total;
      if (Math.abs(v) > 1e-9) base.prevented[k] = v;
    }
    return base;
  }

  // Share of a creature's damage aimed at each character (targeting policy).
  // cfg.soldierEven (the chance an enemy is within 5 feet, set before the party's damage is known): soldiers spread over the front line.
  function weights(party, role, index, policy, cfg = {}) {
    const n = party.length;
    const even = list => party.map(c => (list.includes(c) ? 1 / list.length : 0));
    const front = party.filter(c => c.position === "front"), back = party.filter(c => c.position !== "front");
    const lowest = key => { const m = Math.min(...party.map(c => c[key])); return even(party.filter(c => c[key] === m)); };
    if (policy === "random") return party.map(() => 1 / n);
    if (policy === "frontline") return front.length ? even(front) : even(party);
    if (policy === "lowest_ac") return lowest("ac");
    if (policy === "lowest_hp") return lowest("hp");
    switch (role) {
      case "brute": {
        if (!front.length || !back.length) return even(party);
        const fs = A.frontShare.value;
        return party.map(c => (c.position === "front" ? fs / front.length : (1 - fs) / back.length));
      }
      case "soldier": {
        // Each soldier locks onto one front-liner for the fight, taken in order of the damage they deal (c.threat: the character's own
        // priced damage for the fight; a body has none, so after the party), then the lower AC, then the higher HP (11 Dec 2026, Adam:
        // "Threat"). It went by seat order before, so the same party in another seat order fought a different fight.
        let pool = front.length ? front : party;
        if (cfg.soldierEven) return even(pool);
        pool = pool.slice().sort((a, b) => (b.threat || 0) - (a.threat || 0) || (a.ac || 0) - (b.ac || 0) || (b.maxHp || b.hp || 0) - (a.maxHp || a.hp || 0));
        const target = pool[index % pool.length];
        return party.map(c => (c === target ? 1 : 0));
      }
      case "skirmisher": return lowest("ac");
      case "artillery": {
        // Package AL (15 Dec 2026; Adam: "Split 70/30"): mostly the back line, some on the front line, as brutes the other way round.
        if (!front.length || !back.length) return even(party);
        const bs = A.artilleryBackShare.value;
        return party.map(c => (c.position === "front" ? (1 - bs) / front.length : bs / back.length));
      }
      default: return party.map(() => 1 / n);
    }
  }

  // This part's names, for the others.
  Object.assign(E, {
    cache, dayShapeOf, price, typeMult, core, incoming, weights
  });
})();
