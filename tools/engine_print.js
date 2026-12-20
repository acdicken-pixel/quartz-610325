// A fingerprint of what the engines compute, for changes that mustn't move a number (splitting a file, tidying):
//     python dpr/tools/probe.py dpr/tools/engine_print.js
// before and after; the same "all" means every number below came out the same. Much wider than the four reference
// fights of sim/engine_log.js: 24 fights (every party, level 2 to 20, every difficulty and kind of enemy) with everything a
// fight reports (every row, every character, every choice), two played days, and the plan engine's day for every seat.
const P = { real: ["party-jarrod", "party-adam", "party-dem", "party-blu", "party-alex"], yard: ["yard-fighter", "yard-paladin", "yard-wizard", "yard-bard", "yard-warlock"],
  tpl: ["tpl-fighter", "tpl-cleric", "tpl-wizard"], feats: ["tpl-barbarian-feats", "tpl-paladin-feats", "tpl-rogue-feats", "tpl-cleric-feats", "tpl-wizard-feats"] };
const D = ["low", "moderate", "high"], T = ["solo", "matched", "leader", "horde", "mixed"];
const round = x => (Array.isArray(x) ? x.map(round) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).filter(([, v]) => typeof v !== "function").map(([k, v]) => [k, round(v)])) : typeof x === "number" ? +x.toPrecision(10) : x);
const print = x => SIM_POOL.fingerprint(JSON.stringify(round(x))).slice(0, 8);
const out = { fights: [], days: [], plans: [] };
let n = 0;
for (const [name, party] of Object.entries(P)) for (const level of name === "real" ? [8, 9, 11, 14, 17, 20] : [2, 5, 8, 11, 16, 20]) {
  const r = SIM.run(cfg({ party, level, difficulty: D[n % 3], template: T[n % 5] })); n++;
  out.fights.push(`${name} ${level} ${r.cfg.difficulty} ${r.cfg.template}: ${print([r.rows, r.chars, r.decisions, r.enemyHpByRound, r.bodies, r.rescues, r.removedPct, r.clearTime, r.totalHp, r.day && [r.day.startShare, r.day.hitDice, r.day.drain, r.day.bySource], r.encounter.label])}`);
}
for (const [party, level] of [[P.tpl, 12], [P.yard, 7]]) {
  const d = SIM.playDay(cfg({ party, level }));
  out.days.push(print([d.anyDown, d.fights.map(f => [f.rows, f.chars, f.decisions, f.removedPct])]));
}
const ctx = { assumptions: window.DPR_ASSUMPTIONS, pool: "monsterBooks", mr: true, rounds: 4, fights: 4, shortRests: 1 };
for (const id of [...new Set(Object.values(P).flat())]) for (const level of [3, 9, 15, 20]) {
  const b = DPR_BUILDS.find(x => x.id === id);
  try { const r = DPR.simulateLevel(b, level, ctx); out.plans.push(print([r.dayPlan, r.dpr, r.hitPct])); } catch (e) { out.plans.push("x:" + String(e.message).slice(0, 40)); }
}
out.all = SIM_POOL.fingerprint(JSON.stringify(out)).slice(0, 8);
return { all: out.all, fights: out.fights, days: out.days, plans: print(out.plans) };
