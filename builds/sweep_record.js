// What a sweep keeps of a played day, shared by the pages that make sweeps (15 Nov 2026): the Compare page runs
// them, and the party page saves the day it plays into the same list (Adam: "it should automatically save into the
// party comparison tab (assuming they are compatible)"). One place, so both keep exactly the same record.
// Needs builds (DPR_BUILDS), the build check (DPR_CLASSES), the day (DPR_DAY), saved sweeps (DPR_SWEEPS), the
// engine log (DPR_ENGINE_LOG) and the pool's fingerprint (SIM_POOL).
(function () {
  const FORMAT = 5;
  const sum = xs => xs.reduce((s, x) => s + x, 0);
  const build = id => window.DPR_BUILDS.find(b => b.id === id);
  const isSlot = k => /^(slot|pact|extra)\d$/.test(k);

  // One fight as a sweep keeps it. f: a fight's result, whole (SIM.run) or as the workers send it (sim/pool.js slim).
  // Format 2 added enemyHp, healed, healing, lost, start and hitDice; format 3 the spell slots (slots spent in the fight
  // by the plan and by the choices, slotsDay all a character has, healSlots those cast on healing before it); format 4
  // the other limited features (feats: for each character [name, uses for the day, spent in the fight, spent between
  // fights before it]); format 5 (5 Dec 2026, the party chart's Toughness and Turns denied) stand, the rounds the enemies
  // stood in the window (each round the share of their HP left at its start), and denied and enemyTurns, the enemy turns
  // the party's conditions took and those the enemies had while standing (null when the fight's result lacks them).
  function fightRow(f) {
    const R = f.cfg.rounds, last = a => a[a.length - 1], drain = (f.day && f.day.drain) || [];
    const healSlots = f.day ? f.day.healSlots || drain.map(d => sum(Object.values(d.slots || {}))) : null;
    const healPools = f.day ? f.day.healPools || drain.map(d => d.pools || {}) : [];
    const planSlots = c => (c.slotsPlan !== undefined ? c.slotsPlan : sum(Object.entries(c.spend || {}).map(([k, n]) => (isSlot(k) ? n : 0))));
    const inWindow = metric => (f.rows ? sum(f.rows.filter(x => x.metric === metric && x.round <= R).map(x => x.value)) : null);
    const stand = Array.isArray(f.enemyHpByRound) ? Array.from({ length: R }, (_, r) => (r === 0 ? 1 : Math.max(0, (f.enemyHpByRound[r - 1] || 0) / (f.totalHp || 1)))).reduce((s, x) => s + x, 0) : null;
    const denied = f.enemyTurnsLost !== undefined ? f.enemyTurnsLost : inWindow("turnLost"), enemyTurns = f.enemyTurns !== undefined ? f.enemyTurns : inWindow("enemyTurn");
    return { stand, denied, enemyTurns: enemyTurns || null, difficulty: f.cfg.difficulty, template: f.cfg.template, label: f.encounter.roleLabel || f.encounter.label, removed: f.removedPct,
      clear: Number.isFinite(f.clearTime) ? f.clearTime : null, enemyHp: f.totalHp, down: f.chars.map(c => c.downByRound[R - 1] || 0),
      dealt: f.chars.map(c => c.dealt), taken: f.chars.map(c => c.taken), hp: f.chars.map(c => c.hp),
      healed: f.chars.map(c => c.healedIn || 0), healing: f.chars.map(c => c.healedOut || 0), lost: f.chars.map(c => (c.turnsLost !== undefined ? c.turnsLost : c.turnsLostCond) || 0),
      start: f.day ? f.day.startShare.map(last) : f.chars.map(() => 1), hitDice: f.day ? f.day.hitDice : f.chars.map(() => 0),
      slots: f.chars.map(c => planSlots(c) + (c.slotsChosen || 0)),
      slotsDay: f.chars.map((c, ci) => (c.slotsDay || 0) + ((healSlots || [])[ci] || 0)),   // the fight's own count leaves out those already cast on healing
      healSlots: healSlots && healSlots.length ? healSlots : f.chars.map(() => 0),
      moves: f.moves || null,   // what each move did (package U, U8: sim/pool.js movesOf); null in a fight played on the page
      feats: f.chars.map((c, ci) => (c.features || []).map(x => { const b = (healPools[ci] || {})[x.id] || 0; return [x.name, +(x.day + b).toFixed(3), +x.used.toFixed(3), +b.toFixed(3)]; })) };
  }

  // A character's spell slots over some of a day's fights (rows from fightRow, in order): { day: all it has, spent }.
  // wholeDay adds the slots cast on healing between fights. null when the rows didn't record slots.
  function slotsOf(rows, ci, wholeDay) {
    if (!rows.length || !rows.every(f => Array.isArray(f.slots) && Array.isArray(f.slotsDay))) return null;
    const day = rows[0].slotsDay[ci], heal = wholeDay && Array.isArray(rows[rows.length - 1].healSlots) ? rows[rows.length - 1].healSlots[ci] || 0 : 0;
    return { day, spent: Math.min(day, sum(rows.map(f => f.slots[ci])) + heal) };
  }
  // Its other limited features over those fights: [{ name, day, used }] (wholeDay adds what went between fights), or null.
  function featsOf(rows, ci, wholeDay) {
    if (!rows.length || !rows.every(f => Array.isArray(f.feats))) return null;
    const last = rows[rows.length - 1];
    return (rows[0].feats[ci] || []).map(([name, day], j) => ({ name, day,
      used: Math.min(day, sum(rows.map(f => ((f.feats[ci] || [])[j] || [])[2] || 0)) + (wholeDay ? ((last.feats[ci] || [])[j] || [])[3] || 0 : 0)) }));
  }
  // The share of its features spent, each feature weighted the same; null for a character with none (or no record).
  const featShare = list => (list && list.length ? sum(list.map(x => x.used / x.day)) / list.length : null);

  // What the build check says the simulator doesn't model on a sheet: a character with such features is undervalued.
  const notModelled = sheet => { try { return sheet ? window.DPR_CLASSES.check(sheet).filter(f => /not modelled|partly modelled|no combat effect/.test(f.text)).map(f => f.text) : []; } catch (e) { return []; } };
  // A fingerprint of the characters as they are now, with the seats' options.
  const partyPrint = (seats, support, spells) => window.SIM_POOL.fingerprint(JSON.stringify([seats.map(id => build(id) || null), support || {}, spells || {}])).slice(0, 8);
  const onlyFor = (map, seats) => Object.fromEntries(Object.entries(map || {}).filter(([id]) => seats.includes(id)));
  // A sweep's party: who, with what options, their sheets as they are and what of each isn't modelled.
  function partyRecord(name, seats, support, spells) {
    const sup = onlyFor(support, seats), sp = onlyFor(spells, seats);
    return { name, seats: seats.slice(), names: seats.map(id => build(id).name), support: sup, spells: sp, print: partyPrint(seats, sup, sp),
      sheets: seats.map(id => build(id).sheet || null), coverage: seats.map(id => notModelled(build(id).sheet)) };
  }

  // The settings every sweep is played with, apart from the party, the level and what the choices favour.
  const STANDARD = { difficulty: "low", template: "mixed", theme: "generic", mode: "sustained", kill: "sequential", targeting: "roles", focus: "efficient", typeMix: "measured",
    enemyPool: "books", roleStats: true,   // package T (M2, R5)
    interactions: true, autoSpells: true, fullHp: true, spendBudget: true, dayShape: "weighted" };
  const sweepCfg = (seats, level, support, spells, choiceWeights) => Object.assign({ party: seats, level, rounds: window.DPR_DAY.current().rounds, support, spells, choiceWeights }, STANDARD);
  const WORDS = { theme: "the enemies' theme", mode: "Nova", kill: "how enemy HP is counted", targeting: "who the enemies attack", focus: "how the party focuses its damage", typeMix: "the damage type mix", enemyPool: "the 2024 Monster Manual's enemies only", roleStats: "enemy stats by role switched off",
    interactions: "interactions switched off", autoSpells: "automatic spells switched off", fullHp: "the six identical fights", spendBudget: "the leftover XP budget", dayShape: "the six identical fights", rounds: "the rounds a fight" };
  // Why a day played with these settings can't be kept as a sweep (the settings that aren't a sweep's), in words. [] when it can.
  function differences(cfg) {
    const out = new Set();
    for (const [k, v] of Object.entries(Object.assign({ rounds: window.DPR_DAY.current().rounds }, STANDARD))) if (k !== "difficulty" && k !== "template" && cfg[k] !== v) out.add(WORDS[k] || k);
    return [...out];
  }

  // Keeps the day the party page played as a sweep in the Compare list. One sweep for each party (as its characters and
  // options are), day, "choices favour" setting and engine results version: playing another level adds it to that
  // sweep, playing a level again replaces it. Older ones of the party page's are dropped beyond KEEP.
  // o: { name, seats, support, spells, level, fights (results, in order), anyDown, favour, engine: { id, full } }.
  const KEEP = 12;
  function saveFromPartyPage(o) {
    const S = window.DPR_SWEEPS, LOG = window.DPR_ENGINE_LOG;
    const party = partyRecord(o.name, o.seats, o.support, o.spells), results = LOG.resultsOf(o.engine.id);
    // favour "adaptive" (package AG): the day's fights each at their best setting; a number: all at that fixed setting.
    const scenario = { enemies: "day", favour: o.favour === "adaptive" ? "adaptive" : Number(o.favour) || 0 }, daySig = window.DPR_DAY.sig();
    const same = s => s.auto && s.party.print === party.print && s.party.seats.join() === party.seats.join() && s.daySig === daySig
      && JSON.stringify(Object.assign({ enemies: "day", favour: 0 }, s.scenario)) === JSON.stringify(scenario)
      && (results !== null ? s.engine.results === results : s.engine.id === o.engine.id);
    const had = S.list().find(same);
    const sweep = Object.assign({}, had || { format: FORMAT, name: `${o.name} (party page)`, auto: true, rounds: window.DPR_DAY.current().rounds, scenario, daySig, dayLabel: window.DPR_DAY.label(), levels: {} },
      { format: FORMAT, when: new Date().toISOString(), engine: Object.assign({}, o.engine, { results }), party });
    sweep.levels = Object.assign({}, sweep.levels, { [o.level]: { fights: o.fights.map(fightRow), anyDown: o.anyDown } });
    if (had) S.remove(had.id);
    const kept = S.save(sweep);
    if (!kept.errors.length) for (const old of S.list().filter(s => s.auto && s.id !== kept.sweep.id).slice(KEEP - 1)) S.remove(old.id);
    return Object.assign(kept, { added: !had, levels: Object.keys(sweep.levels).map(Number).sort((a, b) => a - b) });
  }

  // Package AA (L5): a Party lab variant's day, kept as a sweep named "<party>: <change> (party lab)", one sweep a variant (its levels
  // added as they're played), kept until deleted (not trimmed like the party page's). o as saveFromPartyPage's.
  function saveFromLab(o) {
    const S = window.DPR_SWEEPS, LOG = window.DPR_ENGINE_LOG;
    const party = partyRecord(o.name, o.seats, o.support, o.spells), results = LOG.resultsOf(o.engine.id), daySig = window.DPR_DAY.sig(), name = `${o.name} (party lab)`;
    const had = S.list().find(s => s.lab && s.name === name && s.party.print === party.print && s.daySig === daySig && (results !== null ? s.engine.results === results : s.engine.id === o.engine.id));
    const sweep = Object.assign({}, had || { format: FORMAT, name, lab: true, rounds: window.DPR_DAY.current().rounds, scenario: { enemies: "day", favour: "adaptive" }, daySig, dayLabel: window.DPR_DAY.label(), levels: {} },
      { format: FORMAT, when: new Date().toISOString(), engine: Object.assign({}, o.engine, { results }), party });
    sweep.levels = Object.assign({}, sweep.levels, { [o.level]: { fights: o.fights.map(fightRow), anyDown: o.anyDown } });
    if (had) S.remove(had.id);
    return S.save(sweep);
  }

  window.DPR_SWEEP_RECORD = { FORMAT, fightRow, slotsOf, featsOf, featShare, notModelled, partyPrint, partyRecord, sweepCfg, differences, saveFromPartyPage, saveFromLab, STANDARD };
})();
