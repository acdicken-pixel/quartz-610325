// The spell coverage report's data (run by tools/spell_coverage.py through tools/probe.py): every spell on the party's sheets and
// every spell the guides rate (data/spell_plan.js), with what the simulator does with it and, if nothing, what it would need.
eval(await (await fetch("data/spell_plan.js")).text());
const PLAN = window.DPR_SPELL_PLAN, LIB = window.DPR_SPELLS;
const norm = s => String(s).toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const byName = {}; for (const [id, g] of Object.entries(LIB)) byName[norm(g.name)] = id;
const rows = {}, row = (key, name) => (rows[key] = rows[key] || { key, name, ratings: [], holders: [] });
// Rated spells.
for (const [cls, byL] of Object.entries(PLAN.ratings)) for (const [lv, r] of Object.entries(byL)) for (const [grade, names] of Object.entries(r)) for (const name of names) {
  const id = byName[norm(name)] || null, x = row(id || "?" + norm(name), name);
  x.id = id; x.listLevel = Number(lv); x.ratings.push(`${cls} ${grade}`);
}
// Dungeon Mister's 2024 guides (data/ratings_dungeonmister.txt; Adam, 23 Nov 2026): scores out of 5. 4 and 5 are covered, as RPGBOT's
// green and blue; a 5 counts as top, as blue does. Lower scores are kept on the rows the report covers anyway (the party's spells).
const DM = {};
{
  let list = null;
  for (const line of (await (await fetch("data/ratings_dungeonmister.txt")).text()).split(/\r?\n/)) {
    if (line.startsWith("== ")) { list = line.slice(3).replace(/^book:/, ""); continue; }
    const m = /^L(\d)\|([^|]+)\|(\d)/.exec(line);
    if (!m || !list) continue;
    const key = norm(m[2]), d = (DM[key] = DM[key] || { name: m[2], level: Number(m[1]), scores: {} });
    d.scores[list] = Number(m[3]);
  }
}
const dmBest = name => { const d = DM[norm(name)]; return d ? Math.max(...Object.values(d.scores)) : null; };
for (const d of Object.values(DM)) {
  if (Math.max(...Object.values(d.scores)) < 4) continue;
  const id = byName[norm(d.name)] || null, x = row(id || "?" + norm(d.name), d.name);
  x.id = id; x.listLevel = d.level;
}
// Spells on the party's sheets (the real party: those with show and group Party), with the level each comes at and where from.
for (const b of DPR_BUILDS.filter(b => b.group === "Party" && b.show !== false && b.sheet)) {
  for (const r of DPR.spellRefs(b)) {
    if ((r.minLevel || 1) > 20) continue;
    const g = LIB[r.id], s = SIM.SPELLS[r.id], x = row(r.id, (g || s || { name: r.id }).name);
    x.id = r.id;
    const from = r.subclass ? "subclass" : r.seat ? "Seat" : r.arma ? "Arma" : r.free ? "free" : r.custom ? "item" : r.source ? r.source : "";
    x.holders.push(`${b.name}${(r.minLevel || 1) > ((b.levelRange || [1])[0]) ? ` from ${r.minLevel}` : ""}${from ? ` (${from})` : ""}`);
  }
}
const pkgOf = name => Object.entries(PLAN.packages).find(([, p]) => p.items.some(n => norm(n) === norm(name)));
const out = Object.values(rows).map(x => {
  const g = x.id ? LIB[x.id] : null, s = x.id ? SIM.SPELLS[x.id] : null, pkg = pkgOf(x.name);
  const why = g ? (g.why || []).join("; ") : "";
  const played = !!(g && g.status === "auto") || !!s || ["aid", "deathWard", "tashasBubblingCauldron", "findSteed", "shillelagh", "heroesFeast", "motivationalSpeech", "mageArmor", "goodberry", "jimsGlowingCoin", "animateDead", "createUndead"].includes(x.id);   // cast each morning (package 2)
  const category = played ? "played"
    : pkg ? `package ${pkg[0]}: ${pkg[1].name}`
    : !g ? "not in the library"
    : g.noCombat ? "no combat effect"
    : PLAN.needsPositions.some(n => norm(n) === norm(x.name)) ? "needs positions"
    : /reaction/.test(why) ? "a reaction: needs a hand entry"
    : g.status === "check" ? `needs review: ${why}`
    : "a buff or utility: needs a hand entry";
  // Dungeon Mister's scores, by list ("DM bard 5"), highest first.
  const d = DM[norm(x.name)], dm = d ? Object.entries(d.scores).sort((a, b) => b[1] - a[1]).map(([l, n]) => `DM ${l} ${n}`) : [];
  const best = dmBest(x.name);
  return { name: x.name, id: x.id, level: g ? g.level : s ? s.level : x.listLevel, ratings: x.ratings.concat(dm), holders: x.holders, category, status: g ? g.status : s ? "hand" : "none", why,
    blue: x.ratings.some(r => / blue$/.test(r)) || best === 5, rpgbotBlue: x.ratings.some(r => / blue$/.test(r)), dm5: best === 5, dmBest: best, conc: !!(g && g.concentration) };
});
return out;
