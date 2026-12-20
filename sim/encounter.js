// Encounter builder: the 2024 DMG XP budget spent by one of four templates.
// Rules and their sources live in sim/assumptions.js (xpBudget, crXp, templates, templateRoles).
(function () {
  "use strict";
  const A = window.SIM.A;
  const DIFFICULTY = { low: 0, moderate: 1, high: 2 };
  const CRS = Object.keys(A.crXp.value).map(Number).sort((a, b) => a - b);
  const xp = cr => A.crXp.value[cr];

  function budgetFor(level, chars, difficulty) {
    return A.xpBudget.value[level][DIFFICULTY[difficulty]] * chars;
  }

  // Highest CR (at most maxCr) whose XP times `count` fits within `budget`; null if none does.
  function highestFitting(budget, count = 1, maxCr = Infinity) {
    let best = null;
    for (const cr of CRS) if (cr <= maxCr && xp(cr) * count <= budget) best = cr;
    return best;
  }

  const crLabel = cr => (cr === 0.125 ? "1/8" : cr === 0.25 ? "1/4" : cr === 0.5 ? "1/2" : String(cr));

  // The 2024 DMG: spend as much of the budget as you can. What's left, when it's more than a few XP (A.spendBudget),
  // buys one more group: the highest CR that fits, up to the party's level, unlike the groups so far (a horde's may be
  // stronger than the horde, as the DMG's Wight among Skeletons). Not solo: one creature is its point.
  function lesserGroup(level, budget, groups, roleList) {
    const s = A.spendBudget.value, left = budget - groups.reduce((t, g) => t + g.count * xp(g.cr), 0);
    if (left <= s.leftover * budget) return null;
    let cr = highestFitting(left, 1, level);
    while (cr && groups.some(g => g.cr === cr)) cr = highestFitting(left, 1, cr - 1e-6);
    if (!cr) return null;   // none fits, or only CR 0, which the DMG says to use sparingly
    const count = Math.min(s.maxCreatures, Math.floor(left / xp(cr)));
    return { cr, count, roles: Array.from({ length: count }, (_, i) => roleList[i % roleList.length]), legendary: false, kind: "extra" };
  }

  // A role's name for k creatures (artillery and solo don't take an s).
  const roleName = (role, k) => (k === 1 || role === "artillery" || role === "solo" ? role : `${role}s`);
  // Returns { budget, spent, groups: [{ key, cr, count, roles, legendary, kind }], flags, label, roleLabel }.
  // spendAll false: the one or two groups the template makes, with what's left unspent (the older rule).
  // opts.density: Mixed's creatures a character, in place of A.recipeDensity (cfg.recipeDensity, for tests and calibration);
  // opts.recipes: Mixed recipes in place of A.recipes (cfg.recipes).
  function build(level, chars, difficulty, template, spendAll = true, opts = {}) {
    const budget = budgetFor(level, chars, difficulty);
    const roles = A.templateRoles.value;
    const groups = [];
    const alternate = (list, n) => Array.from({ length: n }, (_, i) => list[i % list.length]);

    if (template === "solo") {
      const cr = highestFitting(budget);
      groups.push({ cr, count: 1, roles: roles.solo, legendary: true, kind: "solo" });
    } else if (template === "matched") {
      const cr = highestFitting(budget, 1, level);
      const count = Math.floor(budget / xp(cr));
      groups.push({ cr, count, roles: alternate(roles.matched, count), legendary: false, kind: "matched" });
    } else if (template === "leader") {
      const leaderCr = highestFitting(budget / 2, 1, level) ?? highestFitting(budget, 1, level);
      groups.push({ cr: leaderCr, count: 1, roles: [roles.leader.leader], legendary: false, kind: "leader" });
      const left = budget - xp(leaderCr);
      const minionCr = highestFitting(left / chars);
      if (minionCr !== null) {
        const count = Math.min(2 * chars, Math.floor(left / xp(minionCr)));
        if (count > 0) groups.push({ cr: minionCr, count, roles: alternate([roles.leader.minions], count), legendary: false, kind: "minions" });
      }
    } else if (template === "horde") {
      let count = 2 * chars, cr = highestFitting(budget, count);
      while (cr === null && count > 1) cr = highestFitting(budget, --count);
      groups.push({ cr, count, roles: alternate(roles.horde, count), legendary: false, kind: "horde" });
    }
    if (template === "mixed") {
      // A recipe for each difficulty (A.recipes): each line a share of the budget and a share of the creatures; the creatures
      // are the party's size × A.recipeDensity, at most two a character (8 Nov 2026). Each group at the highest CR that fits its
      // count, no two groups at one CR. What's left adds creatures back (up to that number) to groups that had to shrink.
      // opts.recipes: { difficulty: recipe } in place of A.recipes (cfg.recipes, for calibration tests).
      const recipe = (opts.recipes && opts.recipes[difficulty]) || A.recipes.value[difficulty];
      const density = opts.density !== undefined && opts.density !== null ? opts.density : A.recipeDensity.value;
      const want = Math.max(1, Math.min(2 * chars, Math.round(chars * density)));
      const counts = recipe.map(() => 0);
      // Lines by priority: the biggest budget share first (earlier line on ties).
      const order = recipe.map((_, i) => i).sort((a, b) => recipe[b][0] - recipe[a][0] || a - b);
      if (want <= recipe.length) order.slice(0, want).forEach(i => { counts[i] = 1; });
      else {
        // At least one each, then the rest by share, largest remainders first.
        const extra = want - recipe.length, exact = recipe.map(([, c]) => c * want);
        const raw = exact.map(x => Math.max(0, x - 1)), tot = raw.reduce((s, x) => s + x, 0) || 1;
        const scaled = raw.map(x => (x * extra) / tot);
        scaled.forEach((x, i) => { counts[i] = 1 + Math.floor(x + 1e-9); });
        let left = want - counts.reduce((s, x) => s + x, 0);
        const rem = scaled.map((x, i) => [x - Math.floor(x + 1e-9), i]).sort((a, b) => b[0] - a[0] || order.indexOf(a[1]) - order.indexOf(b[1]));
        for (const [, i] of rem) if (left-- > 0) counts[i]++;
      }
      const used = [];
      for (const [li, [share, , role]] of recipe.entries()) {
        let count = counts[li], cr = null;
        if (!count) continue;
        const pick = k => { let best = null; for (const c of CRS) if (c >= 0.125 && c <= level && xp(c) * k <= budget * share && !used.includes(c)) best = c; return best; };
        while ((cr = pick(count)) === null && count > 1) count--;
        if (cr === null) continue;
        used.push(cr);
        groups.push({ cr, count, roles: Array(count).fill(role), legendary: false, kind: role });
      }
      const bodies = () => groups.reduce((t, g) => t + g.count, 0), total = () => groups.reduce((t, g) => t + g.count * xp(g.cr), 0);
      for (let more = true; more;) {
        more = false;
        for (const g of groups) if (bodies() < want && total() + xp(g.cr) <= budget) { g.count++; g.roles.push(g.roles[0]); more = true; break; }
      }
      // Then what's still left raises each group a CR in turn, while it fits: the DMG's "spend as much as you can".
      for (let more = true; more;) {
        more = false;
        for (const g of groups) {
          const up = CRS.find(c => c > g.cr && c <= level && !groups.some(o => o.cr === c));
          if (up !== undefined && total() + g.count * (xp(up) - xp(g.cr)) <= budget) { g.cr = up; more = true; }
        }
      }
    }
    if (spendAll && template !== "solo" && template !== "mixed") {
      const roleList = template === "matched" ? roles.matched : template === "horde" ? roles.horde : [roles.leader.minions];
      const g = lesserGroup(level, budget, groups, roleList);
      if (g) groups.push(g);
    }

    const spent = groups.reduce((s, g) => s + g.count * xp(g.cr), 0);
    const flags = [];
    for (const g of groups) {
      g.key = `${g.kind}:${g.cr}`;
      g.label = `${g.count} × CR ${crLabel(g.cr)}${g.legendary ? " (legendary)" : ""}`;
      if (g.cr > level) flags.push(`CR ${crLabel(g.cr)} is above party level: it can drop a character in one action.`);
    }
    const total = groups.reduce((s, g) => s + g.count, 0);
    if (total > 2 * chars) flags.push("More than two creatures per character: they should be fragile.");
    // roleLabel: the same creatures by role ("1 × CR 8 soldier, 2 × CR 5 brutes"), for tooltips and headings.
    const roleLabel = groups.flatMap(g => {
      const n = {};
      for (const r of g.roles) n[r] = (n[r] || 0) + 1;
      return Object.entries(n).map(([r, k]) => `${k} × CR ${crLabel(g.cr)} ${roleName(r, k)}${g.legendary ? " (legendary)" : ""}`);
    }).join(", ");
    return { budget, spent, groups, flags, label: groups.map(g => g.label).join(" + "), roleLabel };
  }

  // Package Y (Y1): an encounter of named monsters ([{ m: a data/monsters.js record, count }]), one group each; dmg: the 2024 DMG's
  // difficulty for this party (the XP spent against the Low, Moderate and High budgets).
  function named(list, level, chars) {
    const groups = list.filter(x => x && x.m && x.count > 0).map((x, k) => ({
      cr: x.m.cr, count: x.count, roles: [window.DPR_ASSUMPTIONS.sim.roles[x.m.row[18]] || "soldier"], legendary: !!x.m.leg, kind: "named", named: x.m,
      key: `named${k}:${x.m.n}`, label: `${x.count} × ${x.m.n}` }));
    const spent = groups.reduce((s, g) => s + g.count * (xp(g.cr) || 0), 0);
    const budgets = Object.keys(DIFFICULTY).map(d => budgetFor(level, chars, d));
    const dmg = spent > budgets[2] ? "above High" : spent > budgets[1] ? "High" : spent > budgets[0] ? "Moderate" : "Low";
    const flags = groups.filter(g => g.cr > level).map(g => `${g.named.n} (CR ${crLabel(g.cr)}) is above party level: it can drop a character in one action.`);
    return { budget: budgets[2], budgets, spent, dmg, groups, flags, label: groups.map(g => g.label).join(" + "), roleLabel: groups.map(g => `${g.count} × ${g.named.n} (CR ${crLabel(g.cr)} ${g.roles[0]})`).join(", ") };
  }

  window.SIM.encounter = { build, named, budgetFor, crLabel, DIFFICULTIES: Object.keys(DIFFICULTY), TEMPLATES: ["solo", "matched", "leader", "horde", "mixed"] };
})();
