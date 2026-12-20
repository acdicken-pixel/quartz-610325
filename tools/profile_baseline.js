// The builder's combat chart baseline (Adam, 26 Nov 2026): every subclass template, every level, measured as the chart measures
// a character (DPR_PROFILE.metrics, the default day), and the median of each number at each level. Run by
//     python dpr/tools/build_profile_baseline.py
// which writes data/profile_baseline.js. Re-run it when the results version changes (tests.html says so).
// First, realistic uses: the share of each kind of feature the party simulator spends in a played day. Then two passes a level:
// the damage numbers and the average ally (the median of each template as an ally), then each template's Support and
// Protection (Teamwork by impact) helping that ally, with those shares. Support and Protection's 50 is the support line: the
// lower quartile of the Bard, Cleric, Druid and Paladin templates that give any (Adam: "over 50 should indicate a support character").
// Run in the background workers (7 Dec 2026, Adam: "Yes" to the speed-up; about 19 minutes on one thread before): the played days through
// SIM_POOL.runDay, then each level's two passes as one worker job (a level needs only its own numbers). The same numbers as one thread.
if (!window.DPR_PROFILE) await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "builds/combat_profile.js"; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
if (!(await SIM_POOL.prepare())) throw new Error("The background workers can't start here.");
const P = window.DPR_PROFILE, t0 = Date.now(), secs = () => Math.round((Date.now() - t0) / 1000);
const sheets = DPR_SHEETS.filter(s => s.subclass && s.hidden && /^tpl-/.test(s.id));
// The 46 import builds (Adam, 29 Nov 2026, ruling 3: "We will fold them in when all is done"): in the medians beside the templates, each at
// the levels it reaches (a build stops at its last given level). The realistic-use shares and the support and protection lines stay the
// templates' own (SUPPORT_CLASSES): a fixed reference that doesn't move with which builds were imported.
const imports = DPR_SHEETS.filter(s => s.importedFrom && ["treantmonk", "d4deepdive"].includes(s.importedFrom.source));
const topOf = s => Math.max(...Object.keys(s.classes || {}).map(Number));
const r2 = x => Math.round(x * 100) / 100;

// ---- Realistic uses: the simulator's spent share of each kind, at three levels, the template with a Fighter, a Rogue and a Wizard.
const KINDS = ["rescue", "rider", "heal", "feature"], est = {}, got = {};
for (const k of KINDS) { est[k] = 0; got[k] = 0; }
const ALLIES = ["tpl-fighter-feats", "tpl-rogue-feats", "tpl-wizard-feats"];   // package T, F2: the feat twins (were the retired featless templates)
const cfg = extra => Object.assign({ party: [], level: 8, difficulty: "moderate", template: "mixed", theme: "generic", mode: "sustained", rounds: DPR_DAY.DEFAULT.rounds,
  kill: "sequential", targeting: "roles", focus: "efficient", typeMix: "measured", support: {}, spells: {}, interactions: true, autoSpells: true, fullHp: true,
  spendBudget: true, dayShape: "weighted", choiceWeights: { removed: 1, taken: 1 } }, extra);
const base = n => String(n).replace(/\s*\(.*\)$/, "");
let days = 0;
for (const L of [5, 11, 17]) {
  // Every template's day at this level at once, in the workers; then counted in template order.
  const played = [];
  for (const s of sheets) {
    const b = DPR_BUILDS.find(x => x.id === s.id);
    if (!b) continue;
    let items;
    try { items = P.impact(b, DPR.buildAtLevel(b, L), L, undefined, {}).used.filter(o => KINDS.includes(o.kind)); } catch (e) { continue; }
    if (!items.length) continue;
    const fights = [];
    played.push({ s, items, fights, done: SIM_POOL.runDay(cfg({ party: [s.id].concat(ALLIES), level: L }), f => fights.push(f)) });
  }
  for (const p of played) await p.done;
  SIM_POOL.stop();   // fresh workers for the next level: each keeps what it worked out for every level it played
  for (const { s, items, fights } of played) {
    days++;
    const me = (fights[0] && fights[0].chars.find(c => c.id === s.id) || {}).name;
    for (const o of items) {
      let n = 0;
      for (const f of fights) {
        const ch = (f.chars || []).find(c => c.id === s.id) || {};
        if (o.kind === "rescue") for (const r of f.rescues || []) { if (r.holder === s.id && base(r.name) === base(o.name)) n += r.uses || 0; }
        else if (o.kind === "heal") { const ft = (ch.features || []).find(x => x.name === o.name); if (ft && ft.day) n += (ft.used || 0) / ft.day; }
        else {
          for (const x of f.decisions || []) if (x.who === me && base(x.name) === base(o.name)) n += 1;
          const ft = (ch.features || []).find(x => x.name === o.name);
          if (ft && o.pool) n += ft.used || 0;
        }
      }
      est[o.kind] += o.n; got[o.kind] += Math.min(n, o.n);
    }
  }
  log(`shares, level ${L}: ${days} days played (${secs()} s)`);
}
const shares = Object.fromEntries(KINDS.map(k => [k, est[k] > 0 ? Math.round(Math.min(1, Math.max(0.1, got[k] / est[k])) * 1000) / 1000 : 1]));
const sharesFrom = Object.fromEntries(KINDS.map(k => [k, { estimated: r2(est[k]), spent: r2(got[k]) }]));
log(`shares: ${JSON.stringify(shares)}`);

// ---- A level's two passes, run in a worker (its source is sent as the job's code): the damage numbers and the average ally, then each
// build's Support and Protection helping that ally, with the shares. Returns the level's row and any errors as log lines.
function levelRow({ L, ids, shares }) {
  const A = window.DPR_ASSUMPTIONS, P = window.DPR_PROFILE;
  const ctx = Object.assign({ assumptions: A, pool: "monsterBooks", mr: true, others: A.encounter.otherCreatures, countOthers: false }, DPR_DAY.ctx(DPR_DAY.DEFAULT));
  const keys = ["atWill", "day", "burst", "sustained", "aoe"], r2 = x => Math.round(x * 100) / 100, logs = [];
  const ABILS = ["str", "dex", "con", "int", "wis", "cha"];
  const SUPPORT_CLASSES = /^tpl-(bard|cleric|druid|paladin)-/;
  const quantile = (xs, q) => { const s = xs.slice().sort((a, b) => a - b); if (!s.length) return 0; const i = (s.length - 1) * q, lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo); };
  const vals = Object.fromEntries(keys.map(k => [k, []])), allies = [], builds = [], areaVals = [];
  for (const id of ids) {
    const s = DPR_SHEETS.find(x => x.id === id);
    try {
      const b = DPR_CLASSES.expand(Object.assign({}, s, { itemProgression: [] })), m = P.metrics(b, L, ctx);
      for (const k of keys) vals[k].push(m[k]);
      if (m.aoeOtherShare >= 0.25) areaVals.push(m.aoe);   // the area line: templates with a real area attack
      allies.push(m.asAlly);
      builds.push([s.id, b, m.st]);
    } catch (e) { logs.push(`${id} ${L}: ${e.message}`); }
  }
  const med = f => r2(P.median(allies.map(f).filter(x => x !== null && x !== undefined)));
  const ally = { attacks: med(a => a.attacks), hit: Math.round(P.median(allies.map(a => a.hit)) * 1000) / 1000, perHit: med(a => a.perHit), dpr: med(a => a.dpr),
    ac: med(a => a.ac), hp: med(a => a.hp), atk: med(a => a.atk), saves: Object.fromEntries(ABILS.map(x => [x, med(a => a.saves[x])])) };
  const sup = [], pro = [], supS = [], proS = [], hitE = [], fails = [], effAc = [], ehps = [];
  for (const [id, b, st] of builds) {
    try {
      const im = P.impact(b, st, L, ally, shares), df = P.defence(b, st, L, shares);
      hitE.push(df.hitEff); fails.push(df.saveFail); effAc.push(df.effAc); ehps.push(P.effectiveHp(b, st, L, shares).ehp);
      sup.push(im.support); pro.push(im.protection);
      if (SUPPORT_CLASSES.test(id)) { supS.push(im.support); proS.push(im.protection); }
    } catch (e) { logs.push(`impact ${id} ${L}: ${e.message}`); }
  }
  const row = Object.assign({ level: L, n: vals.day.length }, Object.fromEntries(keys.map(k => [k, r2(P.median(vals[k]))])), { aoeDayLine: r2(areaVals.length ? P.median(areaVals) : P.median(vals.aoe)), areaN: areaVals.length },
    // The stretch (Adam, 27 Nov 2026): the 10th and 90th percentile templates' Burst and Sustained as multiples of the median (they
    // score 20 and 80).
    Object.fromEntries(["burst", "sustained"].flatMap(k => { const m = P.median(vals[k]); return [[`${k}P10`, Math.round(quantile(vals[k], 0.1) / m * 1000) / 1000], [`${k}P90`, Math.round(quantile(vals[k], 0.9) / m * 1000) / 1000]]; })),
    // The support line (50 on Support and Protection): the lower quartile of the support classes' templates. The mean and median
    // of all templates are kept for reference.
    // Among those that give some (at level 2 over a quarter of them give none yet, which would put the line at 0).
    { supportLine: r2(quantile(supS.filter(x => x > 0), 0.25)), protectionLine: r2(quantile(proS.filter(x => x > 0), 0.25)),
      support: r2(sup.reduce((s, x) => s + x, 0) / (sup.length || 1)), protection: r2(pro.reduce((s, x) => s + x, 0) / (pro.length || 1)),
      supportMedian: r2(P.median(sup)), protectionMedian: r2(P.median(pro)),
      // AC and Saves' 50 (Adam: the median template, wearing the armour the guides would): the share of attacks that hit it (with its
      // temporary defences) and of saves it fails.
      acHit: Math.round(P.median(hitE) * 1000) / 1000, saveFail: Math.round(P.median(fails) * 1000) / 1000, effAc: r2(P.median(effAc)), ehp: r2(P.median(ehps)), ally });
  return { row, logs };
}
const code = (await (await fetch("builds/combat_profile.js")).text()) + "\n;\nwindow.DPR_PROFILE_BASE = " + JSON.stringify(window.DPR_PROFILE_BASE || null) +
  ";\nwindow.DPR_ROLE_LINES = " + JSON.stringify(window.DPR_ROLE_LINES || null) + ";\n(" + levelRow.toString() + ")";
const key = SIM_POOL.fingerprint(code);
const jobs = [];
for (let L = 1; L <= 20; L++) {
  const ids = sheets.concat(imports.filter(x => topOf(x) >= L)).map(s => s.id);
  jobs.push(SIM_POOL.run("job", { key, code, args: { L, ids, shares } }).then(r => { for (const l of r.logs) log(l); log(`level ${L}: ${r.row.n} builds (${secs()} s)`); return r.row; }));
}
const rows = await Promise.all(jobs);
SIM_POOL.stop();
const v = await SIM_POOL.engineVersion();
return { engine: v.id, results: DPR_ENGINE_LOG.resultsOf(v.id), builds: sheets.length, imports: imports.length, day: DPR_DAY.label(DPR_DAY.DEFAULT), shares, sharesFrom, sharesDays: days, byLevel: rows };
