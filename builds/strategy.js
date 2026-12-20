// Strategy sets (package U, U1-U4; Adam, 8 Dec 2026: "a way to play differently valued sweeps and somehow bring them together.
// Sometimes aggressive strategies aren't the best for the party to be successful"; rulings imports/U_STRATEGY_SWEEPS_RULINGS.md).
// A set is the same party swept at several "Choices favour" settings: each an ordinary saved sweep tagged set: { id, name, favour },
// and one more, the set's best strategy (set.best), made from them: at each level the setting that served the party best (U2).
// Needs saved sweeps (DPR_SWEEPS) and the sweep record (DPR_SWEEP_RECORD).
window.DPR_STRATEGY = (() => {
  const sum = xs => xs.reduce((s, x) => s + x, 0), mean = xs => (xs.length ? sum(xs) / xs.length : 0);
  // "Choices favour" steps (as the pages): -4 dealing damage 4 : 1 … 0 equal … 4 protecting the party 1 : 4.
  const FAVOUR = [4, 3, 2, 1.5, 1, 1 / 1.5, 1 / 2, 1 / 3, 1 / 4];
  const ratio = x => String(Math.round(x * 10) / 10);
  const favourShort = v => { v = Number(v) || 0; const r = FAVOUR[v + 4]; return v === 0 ? "equal" : v < 0 ? `damage ${ratio(r)} : 1` : `protect 1 : ${ratio(1 / r)}`; };
  const DEFAULT = [-2, 0, 2];

  // U2: the party's success at a level, in the order it's judged. survival: each character's chance of being down at some point in
  // the day, averaged (the Party measures' Survival), in points; removed: enemy HP removed, the day's fights averaged, in points;
  // kill: rounds to clear (10 if not cleared); left: the share of its spell slots and limited features the party has left at the
  // day's end, in points (null when the sweep didn't record them).
  function success(l) {
    const fs = l.fights, R = window.DPR_SWEEP_RECORD;
    let left = null;
    if (fs.length && fs.every(f => Array.isArray(f.slots) && Array.isArray(f.slotsDay))) {
      const slots = fs[0].hp.map((_, ci) => R.slotsOf(fs, ci, true)), day = sum(slots.map(x => x.day));
      const feats = fs.every(f => Array.isArray(f.feats)) ? fs[0].hp.map((_, ci) => R.featShare(R.featsOf(fs, ci, true))).filter(v => v !== null) : [];
      const spent = [day > 0 ? sum(slots.map(x => x.spent)) / day : null, feats.length ? mean(feats) : null].filter(v => v !== null);
      left = spent.length ? 100 * (1 - mean(spent)) : null;
    }
    return { survival: 100 * mean(l.anyDown || []), removed: 100 * mean(fs.map(f => f.removed)), kill: mean(fs.map(f => (f.clear === null ? 10 : Math.min(10, f.clear)))), left };
  }
  // The order and the tolerance each needs to decide (U2): within it, a tie, and the next one decides.
  const ORDER = [
    { key: "survival", dir: -1, tol: 1, name: "Survival", unit: " points less chance of being down" },
    { key: "removed", dir: 1, tol: 1, name: "Enemies removed", unit: " points more enemy HP removed" },
    { key: "kill", dir: -1, tol: 0.1, name: "Rounds to clear", unit: " rounds fewer to clear" },
    { key: "left", dir: 1, tol: 1, name: "Resources left", unit: " points more resources left" },
  ];
  // Which of two successes is better: { better: -1 (a), 1 (b) or 0 (a tie on all), key, margin } (margin: in the key's units).
  function compare(a, b) {
    for (const o of ORDER) {
      if (a[o.key] === null || b[o.key] === null) continue;
      const d = (b[o.key] - a[o.key]) * o.dir;   // > 0: b better on this measure
      if (Math.abs(d) > o.tol) return { better: d > 0 ? 1 : -1, key: o.key, margin: Math.abs(d) };
    }
    return { better: 0, key: null, margin: 0 };
  }
  // The best of several settings at one level: entries [{ favour, level }] → { favour, success, key, margin, runnerUp, all }.
  // A tie on every measure goes to the setting nearest to equal (then the more protective), so noise never picks the extremes.
  function best(entries) {
    const all = entries.map(e => ({ favour: e.favour, success: success(e.level) }));
    const sorted = all.slice().sort((x, y) => compare(x.success, y.success).better || Math.abs(x.favour) - Math.abs(y.favour) || y.favour - x.favour);
    const top = sorted[0], second = sorted[1], c = second ? compare(top.success, second.success) : { key: null, margin: 0 };
    return { favour: top.favour, success: top.success, key: c.key, margin: c.margin, runnerUp: second ? second.favour : null, all };
  }

  // A set's sweeps: its members (one a setting) and its best line.
  const members = setId => window.DPR_SWEEPS.list().filter(s => s.set && s.set.id === setId && !s.set.best).sort((a, b) => a.set.favour - b.set.favour);
  const bestOfSet = setId => window.DPR_SWEEPS.list().find(s => s.set && s.set.id === setId && s.set.best) || null;
  // The best-strategy sweep for a set, from the members it has (two or more): each level all of them have, its winner's record, and
  // bestOf[level]: { favour, key, margin, runnerUp, all: [{ favour, success }] }. null with fewer than two members.
  function bestSweep(setId) {
    const ms = members(setId);
    if (ms.length < 2) return null;
    const levels = Object.keys(ms[0].levels).filter(L => ms.every(s => s.levels[L]));
    const bestOf = {}, out = {};
    for (const L of levels) {
      const b = best(ms.map(s => ({ favour: s.set.favour, level: s.levels[L] })));
      bestOf[L] = b;
      out[L] = ms.find(s => s.set.favour === b.favour).levels[L];
    }
    const first = ms[0];
    return { format: first.format, name: `${first.set.name}: best strategy`, when: new Date().toISOString(), minutes: sum(ms.map(s => s.minutes || 0)), engine: first.engine,
      daySig: first.daySig, dayLabel: first.dayLabel, rounds: first.rounds, scenario: Object.assign({}, first.scenario, { favour: 0 }), party: first.party, levels: out,
      set: { id: setId, name: first.set.name, best: true, favours: ms.map(s => s.set.favour) }, bestOf };
  }
  // Makes (or remakes) a set's best line once two or more of its sweeps are saved; keeps its id. Returns the saved sweep or null.
  function refresh(setId) {
    const b = bestSweep(setId), had = bestOfSet(setId);
    if (!b) return null;
    if (had) { window.DPR_SWEEPS.remove(had.id); b.id = had.id; }
    const kept = window.DPR_SWEEPS.save(b);
    return kept.errors.length ? null : kept.sweep;
  }
  // How often each setting wins across a best line's levels: { favour: count }.
  function wins(bestSweepRec) {
    const out = {};
    for (const b of Object.values(bestSweepRec.bestOf || {})) out[b.favour] = (out[b.favour] || 0) + 1;
    return out;
  }
  const newSetId = name => `set-${String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 20) || "set"}-${Date.now().toString(36)}`;

  return { FAVOUR, DEFAULT, ORDER, favourShort, success, compare, best, members, bestOfSet, bestSweep, refresh, wins, newSetId };
})();
