// Teamwork by impact, checked against the party simulator (Adam, 26 Nov 2026, ruling T7): for about twenty features, the same
// adventuring day played with the feature and without it, and the change in what the three allies deal (Support) and take net of
// healing (Protection), beside the builder's estimate (DPR_PROFILE.impact). Run by
//     python dpr/tools/probe.py dpr/tools/teamwork_check.js
// Both are hit points a day; the simulator's party is the character plus a Fighter, a Rogue and a Wizard template.
for (const src of ["data/profile_baseline.js", "builds/combat_profile.js"]) {
  await new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}
const ALLIES = ["tpl-fighter-feats", "tpl-rogue-feats", "tpl-wizard-feats"];   // package T, F2: the feat twins (were the retired featless templates)
// [character, level, the feature's name in the estimate, how to take it out of the build]
const CASES = [
  ["tpl-paladin-devotion", 10, "Bless", { spell: "bless" }],
  ["tpl-paladin-devotion", 10, "Aura of Protection", { aura: true }],
  ["tpl-paladin-devotion", 10, "Lay on Hands", { heal: "layOnHands" }],
  ["tpl-paladin-devotion", 10, "Shield of Faith", { spell: "shieldOfFaith" }],
  ["tpl-cleric-war", 10, "Guided Strike", { rescue: "guidedStrike" }],
  ["tpl-cleric-war", 10, "Magic Weapon", { spell: "magicWeapon" }],
  ["tpl-cleric-life", 10, "Healing Word", { spell: "healingWord" }],
  ["tpl-cleric-life", 10, "Mass Healing Word", { spell: "massHealingWord" }],
  ["tpl-cleric-life", 10, "Preserve Life", { spell: "preserveLife" }],
  ["tpl-bard-lore", 10, "Hypnotic Pattern", { spell: "hypnoticPattern" }],
  ["tpl-bard-lore", 10, "Bardic Inspiration", { support: "bardic" }],
  ["tpl-bard-lore", 10, "Cutting Words", { rescue: "cuttingWords", reaction: "cuttingWordsDamage" }],
  ["tpl-bard-glamour", 6, "Mantle of Inspiration", { spell: "mantleOfInspiration" }],
  ["tpl-cleric-peace", 6, "Emboldening Bond", { spell: "emboldeningBond" }],
  ["tpl-wizard-diviner", 6, "Portent", { rescue: "portentHigh", rescue2: "portentLow" }],
  ["tpl-wizard-diviner", 6, "Hold Person", { spell: "holdPerson" }],
  ["tpl-druid-stars", 10, "Cosmic Omen", { rescue: "cosmicWeal", rescue2: "cosmicWoe" }],
  ["tpl-druid-shepherd", 10, "Spirit Totem", { spell: "spiritTotem" }],
  ["tpl-fighter-banneret", 10, "Group Recovery", { spell: "groupRecovery", spell2: "groupRecoveryTactics" }],
  ["tpl-sorcerer-wildMagic", 10, "Bend Luck", { rescue: "bendLuck", rescue2: "bendLuckAlly" }],
];
const cfg = extra => Object.assign({ party: [], level: 8, difficulty: "moderate", template: "mixed", theme: "generic", mode: "sustained", rounds: DPR_DAY.current().rounds,
  kill: "sequential", targeting: "roles", focus: "efficient", typeMix: "measured", support: {}, spells: {}, interactions: true, autoSpells: true, fullHp: true,
  spendBudget: true, dayShape: "weighted", choiceWeights: { removed: 1, taken: 1 } }, extra);
const without = (b, cut) => {
  // A shallow copy: only the top-level lists that lose an entry are replaced.
  const c = Object.assign({}, b);
  const drop = (list, ids) => (list || []).filter(x => !ids.includes(x.id));
  const spells = [cut.spell, cut.spell2].filter(Boolean), rescues = [cut.rescue, cut.rescue2].filter(Boolean);
  if (spells.length) c.spells = drop(c.spells, spells);
  if (rescues.length) c.rescues = drop(c.rescues, rescues);
  if (cut.reaction) c.reactions = drop(c.reactions, [cut.reaction]);
  if (cut.heal) c.heals = drop(c.heals, [cut.heal]);
  if (cut.support) c.support = drop(c.support, [cut.support]);
  if (cut.aura) { c.defence = Object.assign({}, c.defence); delete c.defence.aura; }
  return c;
};
// The day for the three allies, per round of fighting (help that ends a fight sooner leaves the allies less time to deal and take
// damage, so totals would hide it), scaled back to the day's nominal rounds; healing as a total.
// Also how many times the character used the feature that day (its rescues, its casts of the spells, its feature pools).
const allyDay = (id, L, spellsOff, feature) => {
  SIM.clearCache();
  const d = SIM.playDay(cfg(Object.assign({ party: [id].concat(ALLIES), level: L }, spellsOff ? { spells: { [id]: Object.fromEntries(spellsOff.map(s => [s, false])) } } : {})));
  const t = { dealt: 0, taken: 0, healed: 0, uses: 0 }, nominal = DPR_DAY.current().rounds;
  const me = (d.fights[0] && d.fights[0].chars.find(c => c.id === id) || {}).name;
  for (const f of d.fights) {
    const rounds = Math.max(1, f.clearTime || nominal), k = nominal / rounds;
    for (const ch of f.chars || []) if (ALLIES.includes(ch.id)) { t.dealt += (ch.dealt || 0) * k; t.taken += (ch.taken || 0) * k; t.healed += ch.healedIn || 0; }
    if (!feature) continue;
    for (const r of f.rescues || []) if (r.holder === id && r.name.replace(/\s*\(.*\)$/, "").replace(/:.*$/, "") === feature.name) t.uses += r.uses || 0;
    for (const x of f.decisions || []) if (x.caster === me && feature.spells.includes(x.spell)) t.uses += 1;
  }
  return t;
};
const out = [];
for (const [id, L, name, cut] of CASES) {
  const i = DPR_BUILDS.findIndex(b => b.id === id);
  if (i < 0) { out.push(`${id}: not in DPR_BUILDS`); continue; }
  const orig = DPR_BUILDS[i];
  const on = allyDay(id, L, null, { name, spells: [cut.spell, cut.spell2].filter(Boolean) });
  // Spells through the simulator's own switch (cfg.spells); the rest by taking them out of the build.
  const spellsOff = [cut.spell, cut.spell2].filter(Boolean);
  DPR_BUILDS[i] = without(orig, Object.assign({}, cut, { spell: undefined, spell2: undefined }));
  const off = allyDay(id, L, spellsOff.length ? spellsOff : null);
  DPR_BUILDS[i] = orig;
  SIM.clearCache();
  const st = DPR.buildAtLevel(orig, L), im = DPR_PROFILE.impact(orig, st, L);
  const est = im.used.filter(o => o.name.replace(/\s*\(.*\)$/, "").replace(/:.*$/, "") === name);
  const eSup = est.reduce((s, o) => s + o.support, 0), ePro = est.reduce((s, o) => s + o.protection, 0);
  const sSup = on.dealt - off.dealt, sPro = (off.taken - on.taken) + (on.healed - off.healed);
  const eUses = est.reduce((s, o) => s + o.n, 0), per = (x, n) => (n > 0.05 ? Math.round(x / n * 10) / 10 : null);
  out.push({ case: `${id.replace("tpl-", "")} L${L} ${name}`, estimate: { support: Math.round(eSup), protection: Math.round(ePro), uses: eUses, perUse: per(eSup + ePro, eUses) },
    simulator: { support: Math.round(sSup), protection: Math.round(sPro), uses: Math.round(on.uses * 100) / 100, perUse: per(sSup + sPro, on.uses) } });
  log(`${name}: estimate ${Math.round(eSup)}/${Math.round(ePro)} (${eUses} uses, ${per(eSup + ePro, eUses)} a use), simulator ${Math.round(sSup)}/${Math.round(sPro)} (${Math.round(on.uses * 100) / 100} uses, ${per(sSup + sPro, on.uses)} a use)`);
}
return out;
