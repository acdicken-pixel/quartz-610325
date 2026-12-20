// The Healer and Controller lines (Adam, 5 Dec 2026), for tools/build_role_lines.py: at each level, the lower quartile of what the
// subclass templates of the healing classes (Cleric, Druid, Bard, Paladin) could heal in a day, and of what the control classes'
// (Bard, Druid, Sorcerer, Wizard) could hold enemies with (DPR_PROFILE.roleNeeds): as the Support line ("over 50 should indicate a
// support character"). Run by the tool through tools/probe.py; the page has every build loaded.
const load = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
await load("data/profile_baseline.js"); await load("builds/combat_profile.js");
// World of Warcraft is in no baseline (Adam, 6 Dec 2026, B6): its hidden wow- example sheets are left out (they were counted, 7 Dec 2026).
const T = DPR_BUILDS.filter(b => b.template && b.sheet && !/^wow-/.test(b.id) && /:/.test(Object.values(b.sheet.classes || {}).join(" ")));
const first = b => String(b.sheet.classes[1]).split(":")[0];
const q = (xs, f) => { xs = xs.slice().sort((a, b) => a - b); if (!xs.length) return 0; const i = f * (xs.length - 1), lo = Math.floor(i); return xs[lo] + (xs[Math.min(lo + 1, xs.length - 1)] - xs[lo]) * (i - lo); };
const byLevel = [];
for (let L = 1; L <= 20; L++) {
  const at = T.filter(b => Object.keys(b.sheet.classes).length >= L);
  const need = b => DPR_PROFILE.roleNeeds(b, DPR.buildAtLevel(DPR_PROFILE.chartBuild(b), L), L);
  const H = at.filter(b => ["cleric", "druid", "bard", "paladin"].includes(first(b))).map(b => need(b).heal);
  const C = at.filter(b => ["bard", "druid", "sorcerer", "wizard"].includes(first(b))).map(b => need(b).control);
  byLevel.push({ level: L, healLine: Math.round(q(H, 0.25) * 10) / 10, healN: H.length, controlLine: Math.round(q(C, 0.25) * 10) / 10, controlN: C.length });
}
return byLevel;
