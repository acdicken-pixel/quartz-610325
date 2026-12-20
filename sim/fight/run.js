// The fight engine: running a fight (both passes) and the played day.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.SIM._fight.
(function () {
  "use strict";
  const E = window.SIM._fight = window.SIM._fight || { link: [] };
  // From the parts before this one.
  const {
    A, advance, dayModel, decide, featuresUsed, healsChosen, initState, limitedVariant, score, setup, supportWorth
  } = E;

  // ---------- the fight ----------
  // Alert's Initiative Swap, priced (Adam, 7 Nov 2026): with no swaps given, each holder in party order tries
  // every swap that changes a place against the enemies, playing the fight out with it, and keeps the one
  // with the best score() (what the spell choices maximise), or none if none beats the order before it.
  // A party without Alert plays once, as before; one with it plays 1 + (its swaps that matter) times.
  function fight(userCfg) {
    if (userCfg.initSwapForced || userCfg.initSwap === false) return playFight(userCfg);
    let forced = [], best = playFight(Object.assign({}, userCfg, { initSwapForced: forced }));
    for (let h = 0; h < best.F.party.length; h++) {
      let pick = null;
      for (const a of best.F.swapOptions(h)) {
        const f = forced.concat([[h, a]]), r = playFight(Object.assign({}, userCfg, { initSwapForced: f }));
        if (r.res.score > best.res.score + 1e-9) { best = r; pick = f; }
      }
      if (pick) forced = pick;
    }
    return best;
  }
  const swapPairs = F => F.initSwap.map(x => [x.holder, x.ally]);
  function playFight(userCfg) {
    const F = setup(userCfg);
    const rows = [];
    const S = advance(F, initState(F), Math.max(F.R, 10), { decide: true, rows, R: F.R });
    const cfg = F.cfg, R = F.R;
    const sumMetric = (metric, filter = () => true) => rows.filter(x => x.metric === metric && filter(x)).reduce((s, x) => s + x.value, 0);
    const removed = S.enemyHpByRound.length ? 1 - S.enemyHpByRound[S.enemyHpByRound.length - 1] / F.totalHp : 0;
    // Rescue uses in the window: { holder, name, on, use: attack | defence | save | enemy save, uses }.
    const USE = { atk: "attack", def: "defence", save: "save", enemySave: "enemy save", react: "reaction", cond: "condition save" };
    const rescueList = Object.entries(S.rescueUsed).map(([k, uses]) => {
      const [hi, name, on, use] = k.split("|");
      return { holder: F.party[hi].id, holderName: F.party[hi].build.name, name, on: on === "enemy" ? "enemy" : F.party[on].build.name, use: USE[use], uses };
    }).sort((a, b) => b.uses - a.uses);
    const chars = F.party.map((c, ci) => {
      const gk = F.enc.groups[0].key;
      const p = F.P(ci, gk);
      const taken = sumMetric("taken", x => x.target === c.id);
      const roles = S.decisions.filter(d => d.ci === ci).map(d => `R${d.round}: ${d.name}`);
      if (S.decisions.some(d => d.spell === "bless" && F.byDamage.filter(x => x !== d.ci).slice(0, 3).includes(ci))) roles.push("blessed");
      // Rescues this character spent in the window, and on whom.
      for (const u of rescueList.filter(u => u.holder === c.id && u.uses > 0.005)) roles.push(`${u.name}${u.on === c.name ? "" : ` → ${u.on}`} (${u.use})`);
      if (ci === F.bardIdx) roles.push(`inspires ${F.inspired.size}`);
      if (F.inspired.has(ci)) roles.push("inspired");
      if (F.on && c.mastery) roles.push(c.mastery === "sap" ? "Sap" : "Topple");
      return {
        id: c.id, name: c.build.name, color: c.color, position: c.position, ac: c.ac, hp: c.hp,
        dealt: sumMetric("dealt", x => x.actor === c.id),
        dealtPriced: sumMetric("dealtPriced", x => x.actor === c.id) + sumMetric("dealtPricedOther", x => x.actor === c.id),
        taken, takenPctHp: taken / c.hp,
        // Block 7 (over the window): max HP with Aid, HP actually lost, healing received and given,
        // damage temporary HP soaked, and the chance it's down at the end of each round.
        maxHp: F.maxHp[ci],
        hpLost: sumMetric("hpLost", x => x.target === c.id),
        healedIn: rows.filter(x => x.target === c.id && x.metric.startsWith("healed:")).reduce((s, x) => s + x.value, 0),
        healedOut: rows.filter(x => x.actor === c.id && x.metric.startsWith("healed:")).reduce((s, x) => s + x.value, 0),
        tempStart: F.startTemp[ci],
        tempSoaked: sumMetric("prevented:Temporary hit points", x => x.target === c.id),
        // A fight that ends before round R (every creature surely dead, as a lone named monster can be: package Y, 9 Dec 2026) has no
        // later rounds: the chance of being down at the end of the fight carries forward to them (it read 0 before).
        downByRound: (() => { const rs = rows.filter(x => x.metric === "down" && x.actor === c.id), last = Math.max(0, ...rs.map(x => x.round));
          let held = 0; return Array.from({ length: R }, (_, r) => (r + 1 <= last ? (held = rs.filter(x => x.round === r + 1).reduce((t, x) => t + x.value, 0)) : held)); })(),
        // Block 9: turns lost to conditions, and each condition's expected landings on it.
        turnsLostCond: sumMetric("turnLostCond", x => x.actor === c.id),
        // Creature spellcasting (over the window): spells countered, concentration dispelled, damage
        // lost to creatures' Shield, and spell-cast conditions ended by breaking a creature's concentration.
        countered: rows.filter(x => x.target === c.id && x.metric.startsWith("countered:") && x.round <= R).reduce((s, x) => s + x.value, 0),
        dispelled: sumMetric("dispelled", x => x.target === c.id),
        shieldLost: sumMetric("shieldPrevented", x => x.target === c.id),
        concBroken: sumMetric("concBroken", x => x.target === c.id),
        conditions: rows.filter(x => x.target === c.id && x.metric.startsWith("cond:")).reduce((o, x) => { const k = x.metric.slice(5); o[k] = (o[k] || 0) + x.value; return o; }, {}),
        turns: p.turns, starts: p.starts, spend: p.spend, pools: p.pools,
        // Spell slots (Adam, 15 Nov 2026, the Compare page's "slots spent"): all it has for the day (pact slots
        // once per rest), and those its choices in this fight took from the fight's share (takeSlots).
        slotsDay: Object.values(F.slotsPerFight[ci]).reduce((s, v) => s + v, 0) * F.fights,
        slotsChosen: Object.entries(F.slotsPerFight[ci]).reduce((s, [L, v]) => s + Math.max(0, v - S.budget[ci][L]), 0),
        // Its other limited features (Adam, 15 Nov 2026, the Compare page's "limited features spent"): for each, its
        // uses for the day (a short-rest feature once for each rest) and those spent in this fight, by the plan and by
        // the fight's choices. Free casts of spells (free:..., Seat, Arma) are left out (Adam). A heal's pool is in HP.
        features: featuresUsed(F, S, ci, p),
        // By round (1-based keys): the plan's turns with no bonus action or slot, for the rounds a
        // bonus-action choice (Lay on Hands, Help, a bonus-action spell) took them (mods.limited).
        limitedTurns: Object.fromEntries([...new Set(S.decisions.filter(d => d.ci === ci && d.round <= R).map(d => d.round))]
          .map(r => [r, F.P(ci, gk, limitedVariant(r)).turns.map(f => f[r - 1])])),
        concentration: F.usesConc[ci] > 0 || S.concOwner[ci] ? S.conc[ci] : null,
        roles, missingDefence: c.missingDefence,
      };
    });
    return { F, S, res: {
      // Package T (R2): a role with too few monsters within 3 CR priced as the CR's monsters, noted with the encounter's flags.
      cfg, encounter: Object.assign({}, F.enc, { notes: F.enc.groups.filter(g => g.named).map(g => ({ name: g.named.n, notes: F.profs[g.key].notes || [] })), flags: F.enc.flags.concat(F.enc.groups.flatMap(g => (F.profs[g.key].thinRoles || []).map(r =>
        `Too few ${r} stat blocks near CR ${g.cr}: its ${r}s use every monster at that CR.`))) }), party: F.party, chars, rows, totalHp: F.totalHp,
      enemyHpByRound: S.enemyHpByRound, removedPct: removed, clearTime: S.clearTime, cap: F.cap,
      profiles: F.profs, decisions: S.decisions, rescues: rescueList,
      initSwap: F.initSwap,   // Alert's Initiative Swap: [{ holderName, allyName, from, to, control }]
      // Block 8: pets and summons over the window: damage aimed at them and taken, and by round the
      // chance each is there and the chance it's destroyed (given it came out).
      // Only those on the field at some point (a pet not summoned, e.g. the steed with its box
      // unticked, or a summon never cast, is left out). k: its index in F.bodies (the day model's pets).
      bodies: F.bodies.map((b, k) => ({
        k, id: b.id, name: b.name, owner: F.party[b.owner].build.name, ownerColor: F.party[b.owner].color, ac: b.ac, hp: b.hp,
        aimed: sumMetric("bodyAimed", x => x.target === b.id), lost: sumMetric("bodyLost", x => x.target === b.id),
        hereByRound: Array.from({ length: R }, (_, r) => sumMetric("bodyHere", x => x.actor === b.id && x.round === r + 1)),
        downByRound: Array.from({ length: R }, (_, r) => sumMetric("bodyDown", x => x.actor === b.id && x.round === r + 1)),
        material: S.material[k], summon: !!b.def.whileBuff,
      })).filter(b => Math.max(0, ...b.hereByRound) > 0.005 || b.aimed > 0.05),
      score: S.windowScore,   // what the automatic choices maximise, at the end of round R
    } };
  }

  // Block 10: two passes. The first plays the fight from full HP; the second plays it again from the
  // day's average starting HP (dayModel; not with cfg.fullHp, in nova mode or with one fight), with
  // slots spent in it charged at their worth to the party (cfg.partyWorth, from the first pass's
  // support choices). With interactions off there's nothing to change, so one pass.
  // ends: the played day's real end states of the fights before this one (runDay).
  const runFull = (userCfg, ends) => secondPass(userCfg, fight(userCfg), ends);
  // What the first pass (one: { F, S, res }) gives the second: the day model and the slots' worth to
  // the party, then the fight played again from the day's start.
  function secondPass(userCfg, one, ends) {
    const cfg = one.F.cfg;
    if (cfg.start || !one.F.on) return { res: Object.assign(one.res, { day: null, slotParty: null }), S: one.S };
    const slotParty = cfg.partyWorth ? supportWorth(one.F, one.res) : null;
    const day = !cfg.fullHp && cfg.mode !== "nova" && (one.F.shape || one.F.fights >= 2) ? dayModel(one.F, one.S, one.res, ends) : null;
    // The heals chosen in this pass, replayed in the second pass's play-outs (cfg.healReplay; none chosen: nothing to replay).
    const replay = cfg.healReplay ? healsChosen(one.res) : [];
    // Death Ward's target (package 2): most likely to go down, read as the most enemy damage aimed at it for its HP in the first pass
    // (which the ward itself doesn't change). A second pass when it's another character than the first pass's guess.
    const wardOrder = one.F.wards.length ? one.res.chars.map((c, i) => [c.taken / c.hp, i]).sort((a, b) => b[0] - a[0]).map(x => x[1]) : null;
    const reward = !!wardOrder && wardOrder.slice(0, one.F.wards.length).join() !== one.F.wards.join();
    if (!day && !(slotParty && slotParty.some(x => x.perSlot > 0)) && !replay.length && !reward) return { res: Object.assign(one.res, { day: null, slotParty }), S: one.S };
    const two = fight(Object.assign({}, userCfg, { start: Object.assign({}, day ? day.start : {}, { slotParty, replay: replay.length ? replay : null }, wardOrder ? { wardOrder } : {}) }));
    return { res: Object.assign(two.res, { day, slotParty, fullHp: day ? { removedPct: one.res.removedPct, clearTime: one.res.clearTime,
      downByRound: one.res.chars.map(c => c.downByRound) } : null }), S: two.S };
  }
  const run = userCfg => runFull(userCfg).res;

  // The adventuring day played in order (stage 2, 5 Nov 2026): each of DPR_DAY's fights, with
  // its own enemies (day.enemies, Mixed by default), starting from what the fights before it really left,
  // with the day model's healing between fights and its short rests. Each fight's long-rest share is
  // its XP's, as everywhere. A stepper, so a page can play one fight at a time and stay responsive:
  // next() plays the next fight and returns its result (null when the day is done).
  // anyDown()[ci]: the chance the character is down at the end of at least one fight (fights taken as independent).
  // ---------- adaptive strategy within a day (package AG, AG9-AG13; assumption adaptiveStrategy) ----------
  // The "Choices favour" steps (as the pages): -4 dealing damage 4 : 1 … 0 equal … 4 protecting the party 1 : 4.
  const FAVOUR = [4, 3, 2, 1.5, 1, 1 / 1.5, 1 / 2, 1 / 3, 1 / 4];
  const favourWeights = v => { const r = FAVOUR[Math.max(-4, Math.min(4, Number(v) || 0)) + 4]; return r >= 1 ? { removed: r, taken: 1 } : { removed: 1, taken: 1 / r }; };
  // The settings a day's fights are tried at, or null for one fixed setting: a "Choices favour" given (cfg.choiceWeights), adaptive
  // switched off (cfg.adaptive false), or no choices to steer (interactions or automatic spells off).
  const adaptiveSettings = cfg => (cfg.adaptive === false || cfg.choiceWeights || cfg.interactions === false || cfg.autoSpells === false ? null : A.adaptiveStrategy.value.settings.slice());
  // A fight's measures for the order (AG11): the average chance of being down at its end, enemy HP removed, rounds to clear, and the day's
  // spell slots left after it (points). Takes a fight result or the workers' slim one.
  function fightSuccess(r) {
    const R = r.cfg.rounds, cs = r.chars, slotsOf = c => (c.slotsPlan !== undefined ? c.slotsPlan : Object.entries(c.spend || {}).reduce((s, [k, n]) => s + (/^(slot|pact|extra)\d$/.test(k) ? n : 0), 0)) + (c.slotsChosen || 0);
    const day = cs.reduce((s, c) => s + (c.slotsDay || 0), 0);
    return { down: 100 * cs.reduce((s, c) => s + (c.downByRound[R - 1] || 0), 0) / cs.length, removed: 100 * (r.removedPct || 0),
      kill: Number.isFinite(r.clearTime) ? Math.min(10, r.clearTime) : 10, left: day > 0 ? 100 * (1 - cs.reduce((s, c) => s + slotsOf(c), 0) / day) : null };
  }
  const ORDER = [["down", -1], ["removed", 1], ["kill", -1], ["left", 1]];
  // Of [{ favour, res }], the best (AG11): { i, favour, key, margin, all: [{ favour, ...success }] }.
  function pickStrategy(tries) {
    const tol = A.adaptiveStrategy.value.tol, all = tries.map(t => Object.assign({ favour: t.favour }, fightSuccess(t.res)));
    const cmp = (a, b) => {   // < 0: a better
      for (const [k, dir] of ORDER) {
        if (a[k] === null || b[k] === null) continue;
        const d = (b[k] - a[k]) * dir;
        if (Math.abs(d) > tol[k]) return { v: d > 0 ? 1 : -1, key: k, margin: Math.abs(d) };
      }
      return { v: 0, key: null, margin: 0 };
    };
    const order = all.map((x, i) => i).sort((i, j) => cmp(all[i], all[j]).v || Math.abs(all[i].favour) - Math.abs(all[j].favour) || all[j].favour - all[i].favour);
    const top = order[0], c = order.length > 1 ? cmp(all[top], all[order[1]]) : { key: null, margin: 0 };
    return { i: top, favour: all[top].favour, key: c.key, margin: c.margin, runnerUp: order.length > 1 ? all[order[1]].favour : null, all };
  }
  const endOf = S => ({ hp: S.hp.map(h => h.p.slice()), bodyHp: S.bodyHp.map(b => (b ? b.p.slice() : null)), exhaust: (S.exhaust || []).slice() });

  function dayStepper(userCfg) {
    const day = window.DPR_DAY.current(), fights = [], ends = [], settings = adaptiveSettings(userCfg);
    return {
      day, fights,
      next() {
        const f = fights.length;
        if (f >= day.fights.length) return null;
        let r;
        if (!settings) r = runFull(dayFightCfg(userCfg, f, day), ends);
        else {
          // AG9: the fight at each setting, the best kept (its end carried on), what decided it noted on the result (AG13).
          const tries = settings.map(v => ({ favour: v, r: runFull(dayFightCfg(Object.assign({}, userCfg, { choiceWeights: favourWeights(v) }), f, day), ends) }));
          const pick = pickStrategy(tries.map(t => ({ favour: t.favour, res: t.r.res })));
          r = tries[pick.i].r;
          r.res.strategy = { favour: pick.favour, key: pick.key, margin: pick.margin, runnerUp: pick.runnerUp, all: pick.all };
        }
        ends.push(endOf(r.S));
        fights.push(r.res);
        return r.res;
      },
      anyDown: () => dayAnyDown(fights),
    };
  }
  // The settings of the day's fight f (its difficulty, enemies and place in the day).
  const dayFightCfg = (userCfg, f, day = window.DPR_DAY.current()) =>
    Object.assign({}, userCfg, { difficulty: day.fights[f], template: day.enemies[f] || "mixed", dayPos: f, fullHp: false, dayShape: "weighted", start: null,
      // Package Y (Y4b): the named monsters only in fight monstersAt of the day (the forecast's "fight N of the saved day").
      monsters: userCfg.monstersAt === undefined || userCfg.monstersAt === null || userCfg.monstersAt === f ? userCfg.monsters : null });
  // The chance each character is down at the end of at least one of these fights (taken as independent).
  function dayAnyDown(fights) {
    if (!fights.length) return [];
    const R = fights[0].cfg.rounds;
    return fights[0].chars.map((_, ci) => 1 - fights.reduce((s, r) => s * (1 - (r.chars[ci].downByRound[R - 1] || 0)), 1));
  }
  // The day split across workers (sim/pool.js, 6 Nov 2026): a fight's first pass doesn't depend on the
  // fights before it, so the day's first passes can run at once and only the second passes in order.
  // firstPassData: the first pass cut down to the plain data secondPass reads (null with interactions
  // off: one pass only). secondPassFrom: secondPass from that data, the setup made again (a fight
  // doesn't change its setup, so it's the same).
  function firstPassData(userCfg) {
    const one = fight(userCfg);
    if (!one.F.on) return null;
    const S = one.S, res = one.res;
    return { swapPairs: swapPairs(one.F), S: { hp: S.hp, bodyHp: S.bodyHp, healLeft: S.healLeft, res: S.res, resc: S.resc, exhaust: S.exhaust },
      res: { rows: res.rows.filter(x => x.metric === "taken"), decisions: res.decisions, removedPct: res.removedPct, clearTime: res.clearTime,
        // taken and hp: Death Ward's order in the second pass (found 7 Dec 2026: without them a split day's ward went by NaN).
        chars: res.chars.map(c => ({ downByRound: c.downByRound, taken: c.taken, hp: c.hp })) } };
  }
  // The first pass's setup is made again with its own Initiative Swap; the second pass picks its own (fight()).
  const secondPassFrom = (userCfg, data, ends) =>
    secondPass(userCfg, { F: setup(Object.assign({}, userCfg, { initSwapForced: data.swapPairs || [] })), S: data.S, res: data.res }, ends);
  function runDay(userCfg) {
    const st = dayStepper(userCfg);
    while (st.next());
    return { day: st.day, fights: st.fights, anyDown: st.anyDown() };
  }

  // This part's names, for the others.
  Object.assign(E, {
    fight, swapPairs, playFight, runFull, secondPass, run, dayStepper, dayFightCfg, dayAnyDown, firstPassData, secondPassFrom, runDay,
    adaptiveSettings, favourWeights, pickStrategy, fightSuccess
  });
})();
