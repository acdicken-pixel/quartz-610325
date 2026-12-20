// Enemy profiles: what the party hits (bestiary monsters at the CR) and what hits the party
// (Tom Dunn's benchmark formulas, with type and save mixes measured from the bestiary).
// See sim/assumptions.js for every rule used here.
(function () {
  "use strict";
  const A = window.SIM.A;
  const HP_INDEX = 11, CTYPE_INDEX = 15, AC_INDEX = 0, SAVE_FROM = 1, SAVE_TO = 6;
  const PHYSICAL = ["bludgeoning", "piercing", "slashing"];

  // Package T, M2 (Adam, 8 Dec 2026: "have it widened by default"): every monster book; cfg.enemyPool "xmm": the 2024 Monster Manual alone.
  const sim = (opts) => (opts && opts.enemyPool === "xmm" && window.DPR_ASSUMPTIONS.simXmm) || window.DPR_ASSUMPTIONS.sim;
  const HP_COL = 11, ROLE_COL = 18;

  function crEntry(cr, opts) {
    const rows = sim(opts).byCR;
    return rows.reduce((best, r) => (Math.abs(r.cr - cr) < Math.abs(best.cr - cr) ? r : best), rows[0]);
  }

  // ---------- Dunn (conclusion formulas) ----------
  function dunn(cr, legendary) {
    const big = cr >= 20;
    const pb = cr < 1 ? 2 : 2 + Math.floor((cr - 1) / 4);
    let init = 2 + (cr >= 12 ? pb : 0);
    if (legendary) init = 2 + 2 * pb;
    return {
      attackBonus: 3.5 + cr / 2,
      saveDC: 11.5 + cr / 2,
      dpr: legendary
        ? (big ? 165 + 15 * (cr - 20) : 7.5 + 7.5 * cr)
        : (big ? 132 + 12 * (cr - 20) : 6 + 6 * cr),
      init,
      legendaryResistance: legendary ? (cr >= 30 ? 6 : cr >= 20 ? 4 : 3) : 0,
      attacks: A.attacksPerRound.value.reduce((n, [from, k]) => (cr >= from ? k : n), 1),
    };
  }

  // Attack-roll share of a role's damage, measured at this CR (assumptions: roleAttackShare).
  function attackShare(role, cr, themeShare, opts) {
    const e = crEntry(cr, opts), s = e.attackShare;
    if (themeShare !== undefined && themeShare !== null && role !== "artillery" && role !== "solo") return themeShare;
    if (role === "artillery") return s.saveHeavy ?? s.all;
    if (role === "solo") {
      if (s.legendary !== null) return s.legendary;
      // nearest CR that has legendary monsters
      const withLeg = sim(opts).byCR.filter(r => r.attackShare.legendary !== null);
      const near = withLeg.reduce((b, r) => (Math.abs(r.cr - cr) < Math.abs(b.cr - cr) ? r : b), withLeg[0]);
      return near ? near.attackShare.legendary : s.all;
    }
    return s.nonLegendary ?? s.all;
  }

  // Monster rows the party's damage is priced against. A theme keeps only that creature type,
  // widening the CR window until there are at least 5 monsters.
  // role (package T, R2/R4): only that role's monsters (the row's role column), widening the CR window like a theme; maxSpan: how far.
  function targetRows(cr, theme, opts, role) {
    const all = sim(opts).byCR, ri = role ? (sim(opts).roles || []).indexOf(role) : -1;
    if ((!theme || theme === "generic") && ri < 0) return crEntry(cr, opts).rows;
    const t = theme && theme !== "generic" ? sim(opts).creatureTypes.indexOf(theme) : -1;
    for (let span = 0; span <= (ri >= 0 ? 2 : 30); span++) {
      const seen = new Set(), rows = [];
      for (const e of all) {
        if (Math.abs(e.cr - cr) > span + 1) continue;  // each entry already pools ±1 CR
        for (const r of e.rows) {
          const k = r.slice(0, 17).join(",");   // the columns before Frightened immunity (package 4a), so themed pools stay as they were
          if ((t < 0 || r[CTYPE_INDEX] === t) && (ri < 0 || r[ROLE_COL] === ri) && !seen.has(k)) { seen.add(k); rows.push(r); }
        }
      }
      if (rows.length >= 5) return rows;
    }
    return ri >= 0 ? null : crEntry(cr, opts).rows;
  }
  // An even spread of n rows (sorted by AC, then HP, so the spread keeps both), repeating rows when there are fewer (package T: the
  // widened pool has up to 4.5 times the rows a CR had, and the plan engine's time goes with them).
  function spread(rows, n) {
    const sorted = rows.slice().sort((a, b) => a[AC_INDEX] - b[AC_INDEX] || a[HP_COL] - b[HP_COL]);
    if (sorted.length === n) return sorted;
    return Array.from({ length: n }, (_, i) => sorted[Math.min(sorted.length - 1, Math.floor((i + 0.5) * sorted.length / n))]);
  }
  // The rows a group's creatures are priced against: with role stats on, each role's own monsters in proportion to its creatures
  // (R2; a role too thin within 3 CR uses the CR's monsters, and says so); at most A.enemyRows rows.
  function groupRows(cr, opts) {
    const cap = (A.enemyRows || { value: 40 }).value, roles = opts.groupRoles || [];
    const themed = r => (opts.theme && opts.theme !== "generic" ? targetRows(cr, opts.theme, opts, r) : null);
    if (opts.roleStats === false || !roles.length) { const rows = targetRows(cr, opts.theme, opts); return { rows: rows.length > cap ? spread(rows, cap) : rows, thin: [] }; }
    const count = {}; for (const r of roles) count[r] = (count[r] || 0) + 1;
    const out = [], thin = [];
    let left = cap;
    const list = Object.entries(count);
    list.forEach(([role, k], j) => {
      // R4: a theme's type and the role; then the type alone; then (R2) the role alone; then the CR's monsters (noted as thin).
      let rows = opts.theme && opts.theme !== "generic" ? themed(role) || targetRows(cr, opts.theme, opts) : targetRows(cr, null, opts, role);
      // Thin: the CR's monsters, the legendary ones left out for any role but the solo (8 Dec 2026), unless that leaves none.
      if (!rows) { thin.push(role); const all = targetRows(cr, opts.theme, opts), solo = (sim(opts).roles || []).indexOf("solo"), plain = all.filter(r => r[ROLE_COL] !== solo); rows = role !== "solo" && plain.length ? plain : all; }
      const n = j === list.length - 1 ? left : Math.max(1, Math.round(cap * k / roles.length));
      left -= n;
      out.push(...spread(rows, n));
    });
    return { rows: out, thin };
  }

  // Everything the simulator needs about one group's creature.
  //   opts.theme       "generic" or a creature type
  //   opts.typeMix     "measured" | "physical"
  //   opts.acShift, opts.saveShift   sensitivity shifts on the priced monsters
  function profile(cr, legendary, opts = {}) {
    const e = crEntry(cr, opts);
    const theme = opts.theme && opts.theme !== "generic" ? sim(opts).themes[opts.theme] : null;
    const gr = groupRows(cr, opts);
    let rows = gr.rows;
    if (opts.acShift || opts.saveShift) {
      rows = rows.map(r => r.map((v, i) => (i === AC_INDEX ? v + (opts.acShift || 0)
        : i >= SAVE_FROM && i <= SAVE_TO ? v + (opts.saveShift || 0) : v)));
    }
    const hps = rows.map(r => r[HP_INDEX]).filter(h => h > 0);
    let mix = (theme ? theme.typeMix : e.typeMix) || {};
    if (opts.typeMix === "physical") mix = { bludgeoning: 1 / 3, piercing: 1 / 3, slashing: 1 / 3 };
    const mixTotal = Object.values(mix).reduce((s, v) => s + v, 0) || 1;
    mix = Object.fromEntries(Object.entries(mix).map(([k, v]) => [k, v / mixTotal]));
    let saveMix = (theme && Object.keys(theme.saveMix).length ? theme.saveMix : e.saveMix) || {};
    if (!Object.keys(saveMix).length) saveMix = { dex: 0.5, con: 0.5 };
    const sTotal = Object.values(saveMix).reduce((s, v) => s + v, 0);
    saveMix = Object.fromEntries(Object.entries(saveMix).map(([k, v]) => [k, v / sTotal]));
    // Initiative from the 2024 Monster Manual's stat blocks (Adam, 8 Nov 2026; the 2024 DMG uses them): the mean at this CR
    // (±1 CR), legendary or not, from the nearest CR that has such monsters. opts.monsterInit "dunn": Dunn's +2 as before.
    const d = dunn(cr, legendary);
    if (opts.monsterInit !== "dunn") {
      const key = legendary ? "legendary" : "nonLegendary";
      const withInit = sim(opts).byCR.filter(r => r.initiative && r.initiative[key] !== null && r.initiative[key] !== undefined);
      if (withInit.length) d.init = withInit.reduce((b, r) => (Math.abs(r.cr - cr) < Math.abs(b.cr - cr) ? r : b), withInit[0]).initiative[key];
    }
    // Package Y (Y7, luck bands): cfg.dcShift raises the creatures' save DCs (the party's saves against them, a bad day for the party).
    if (opts.dcShift) d.saveDC += opts.dcShift;
    return Object.assign(d, {
      cr, legendary, rows,
      hp: hps.length ? hps.reduce((s, h) => s + h, 0) / hps.length : 16 + 16 * cr,
      typeMix: mix,
      physicalShare: PHYSICAL.reduce((s, t) => s + (mix[t] || 0), 0),
      saveMix,
      // Block 9: the conditions they try on the party, measured at this CR (or for the theme's type).
      conditions: (theme && theme.conditions) || e.conditions || {},
      // Creature spellcasting: the share of them with Counterspell, Dispel Magic and Shield (and any spell).
      spellcasting: (theme && theme.spellcasting) || e.spellcasting || {},
      attackShareFor: role => Math.min(1, Math.max(0, attackShare(role, cr, theme ? theme.attackShare : undefined, opts) + (opts.attackShareShift || 0))),
      n: rows.length,
      // Package T, R2/R3: each role's own HP and its offence against the CR's (damage x ratio, to-hit and DC + difference), from its
      // stat blocks; none with role stats off or a role too thin within 3 CR (thinRoles: those, for the fight's notes).
      byRole: opts.roleStats === false ? {} : Object.fromEntries(Object.entries(e.roles || {}).map(([r, x]) => [r, { hp: x.hp, dprRatio: x.dprRatio, hitDiff: x.hitDiff, dcDiff: x.dcDiff }])),
      thinRoles: gr.thin,
    });
  }
  // A creature's own profile: its group's, with its role's HP and offence (package T, R3: Dunn's figures for the CR times the role's
  // measured ratio, so the CR's monsters average exactly Dunn's). Solo: the legendary figures as they are.
  function roleProfile(prof, role) {
    const x = (prof.byRole || {})[role];
    if (!x || role === "solo") return prof;
    return Object.assign(Object.create(prof), { dpr: prof.dpr * x.dprRatio, attackBonus: prof.attackBonus + x.hitDiff, saveDC: prof.saveDC + x.dcDiff, role });
  }

  function themes() {
    return Object.entries(sim().themes).map(([k, v]) => ({ id: k, n: v.n }));
  }

  // Package Y (Y2; Adam, 9 Dec 2026: "Accept all"): a named monster's profile from its own stat block (data/monsters.js, a record
  // { n, s, cr, row, leg, lr, o, c, k, h, d, i, fly, u }): its row is the one the party prices against; its offence (damage a round,
  // the attack / save split, attacks, damage types, the saves it forces), to-hit, DC, initiative, conditions, spells and legendary
  // resistances are its own. What the stat block doesn't give falls back to its CR and role's figures, and notes says which.
  function namedProfile(rec, opts = {}) {
    const roles = window.DPR_ASSUMPTIONS.sim.roles || [];   // the workers don't load data/monsters.js: the records come in the fight's settings
    const role = roles[rec.row[ROLE_COL]] || "soldier", legendary = !!rec.leg;
    // Its damage a round on the engine's scale; o.dpr is what the parser read.
    const base = profile(rec.cr, legendary, Object.assign({}, opts, { groupRoles: [role] }));
    const own = roleProfile(base, role), notes = [];
    let row = rec.row.slice();
    if (opts.acShift || opts.saveShift) row = row.map((v, i) => (i === AC_INDEX ? v + (opts.acShift || 0) : i >= SAVE_FROM && i <= SAVE_TO ? v + (opts.saveShift || 0) : v));
    const o = rec.o;
    if (!o) notes.push("no damaging action read: its damage is the CR average");
    if (rec.h === null || rec.h === undefined) notes.push("no attack bonus read: the CR's");
    if (rec.k & 8) notes.push("its spell list is read only for the spells its actions cast (and when it has no damaging action); Counterspell, Dispel Magic, Shield and the conditions its spells inflict are its own");
    if (rec.fly) notes.push("it flies: melee members may not reach it (positions aren't modelled)");
    for (const u of rec.u || []) notes.push(`${u}: not modelled`);
    const norm = m => { const t = Object.values(m || {}).reduce((s, v) => s + v, 0); return t > 0 ? Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v / t])) : null; };
    const typeMix = (o && norm(o.types)) || base.typeMix, saveMix = (o && norm(o.saves)) || base.saveMix;
    // Package Z, Z9 (Adam, 9 Dec 2026: "Yes, add Z9"): cfg.inLair, fought in its lair: its lair actions' damage (rec.L.d, on the
    // parser's scale, so through the same benchmark ratio), their conditions, and its Legendary Resistance there.
    const lair = opts.inLair ? rec.L || null : null;
    if (opts.inLair) notes.push(lair ? `in its lair: ${[lair.d ? `+${lair.d} damage a round on paper (lair actions${rec.leg ? ", one more legendary action" : ""})` : "", lair.lr ? `${lair.lr} Legendary Resistances` : "", lair.c ? `lair conditions (${Object.keys(lair.c).join(", ")})` : ""].filter(Boolean).join("; ")}` : "nothing for a lair in its stat block");
    const conditions = Object.fromEntries(Object.entries(Object.assign({}, rec.c || {}, (lair && lair.c) || {})).map(([c, [use, hit, save, repeat, magic]]) =>
      [c, { rate: (rec.c && rec.c[c] && lair && lair.c && lair.c[c]) ? Math.min(1, rec.c[c][0] + lair.c[c][0]) : use, hit, save: save ? 1 : 0, saves: save ? { [save]: 1 } : {}, repeat, magic }]));
    const k = rec.k || 0, spellcasting = { counterspell: k & 1 ? 1 : 0, dispelMagic: k & 2 ? 1 : 0, shield: k & 4 ? 1 : 0, any: k & 8 ? 1 : 0 };
    const atk = o ? o.atk : null;
    return Object.assign({}, base, {
      named: rec.n, key: `${rec.n}|${rec.s}${lair ? "|lair" : ""}`, source: rec.s, role, rows: [row], n: 1, notes,
      hp: rec.row[HP_INDEX] > 0 ? rec.row[HP_INDEX] : base.hp,
      // Adam, 9 Dec 2026 ("Ratio, and improve the parser"): the CR benchmark (Dunn, as every other fight) times how its parsed damage
      // compares with its CR's average (o.r), since the parser reads only part of a stat block's damage.
      dpr: (o ? dunn(rec.cr, legendary).dpr * (o.r || 1) : own.dpr) * (o && lair && lair.d ? (o.dpr + lair.d) / o.dpr : 1), attacks: o && o.n > 0 ? o.n : base.attacks,
      attackBonus: rec.h !== null && rec.h !== undefined ? rec.h : own.attackBonus,
      saveDC: (rec.d !== null && rec.d !== undefined ? rec.d : own.saveDC) + (opts.dcShift || 0),
      init: rec.i !== null && rec.i !== undefined ? rec.i : base.init,
      legendaryResistance: (lair && lair.lr) || rec.lr || 0,
      typeMix, physicalShare: PHYSICAL.reduce((s, t) => s + (typeMix[t] || 0), 0), saveMix, conditions, spellcasting,
      attackShareFor: r => (atk === null ? base.attackShareFor(r) : Math.min(1, Math.max(0, atk + (opts.attackShareShift || 0)))),
      byRole: {}, thinRoles: [],
    });
  }

  window.SIM.enemies = { profile, roleProfile, dunn, themes, crEntry, namedProfile };
})();
