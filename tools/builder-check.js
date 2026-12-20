// The builder's pass check (BUILDER_SCOPE.md, stage 4): remake sheets by hand. On builder.html, in the browser console or through a
// tool: load this script, then await builderCheck() for the nine party sheets, or builderCheck(sheets) for any others. From a blank
// character it sets the page's real controls, then compares the result with the original build, level by level.
async function builderCheck(sheets = DPR_PARTY_SHEETS) {
  const change = el => el.dispatchEvent(new Event("change", { bubbles: true }));
  const set = (sel, v) => { const el = document.querySelector(sel); if (!el) throw new Error(`no control ${sel}`); if (el.type === "checkbox") el.checked = !!v; else el.value = v; change(el); };
  const refsOf = s => (s.spells || []).map(r => (typeof r === "string" ? { id: r } : r));

  function remake(s) {
    document.getElementById("new").click();
    // Real sheets have GM and item spells, off the character's own lists.
    set("#spellAll", true);
    set("#spellLevel", "all");
    set("#name", s.name);
    set("#topLevel", Math.max(...Object.keys(s.classes).map(Number)));
    const sp = s.species;
    if (sp && sp.custom) { set("#species", "__other"); set("#speciesName", sp.name); } else if (sp) set("#species", sp.name);
    if (sp) for (const key of Object.keys(sp)) if (key !== "name" && key !== "custom") set("#speciesChoice", sp[key]);
    [].concat(s.originFeat || []).forEach((id, i) => set(`#origin${i}`, id));
    for (const [a, v] of Object.entries(s.abilities)) set(`#ab-${a}`, v);
    if (s.abilityMethod) set("#abilityMethod", s.abilityMethod);
    set("#weapon", s.weapon || "unarmed");
    if (s.offhand) set("#offhand", s.offhand);
    if (s.armor) set("#armor", s.armor);
    set("#shield", !!s.shield);
    if ((s.defence || {}).melee) set("#position", "backMelee"); else if (s.position) set("#position", s.position);

    const levels = Object.keys(s.classes).map(Number).sort((a, b) => a - b);
    for (const L of levels) set(`[data-class="${L}"]`, String(s.classes[L]).split(":")[0]);
    // A sheet may name its subclass on every level from then on; the page asks once, at class level 3.
    const asked = new Set();
    for (const L of levels) {
      const [cls, sub] = String(s.classes[L]).split(":");
      if (sub && !asked.has(cls)) { asked.add(cls); set(`[data-sub="${levels.filter(l => l <= L && String(s.classes[l]).split(":")[0] === cls)[2]}"]`, sub); }
    }
    for (const [L, a0] of Object.entries(s.asi || {})) {
      const a = typeof a0 === "string" ? { feat: a0 } : a0, abs = ["str", "dex", "con", "int", "wis", "cha"].filter(x => a[x]);
      if (a.feat) { set(`[data-asi="${L}"][data-part="kind"]`, "feat"); set(`[data-asi="${L}"][data-part="feat"]`, a.feat); if (abs[0]) set(`[data-asi="${L}"][data-part="a"]`, abs[0]); }
      else if (abs.length === 2) { set(`[data-asi="${L}"][data-part="kind"]`, "split"); set(`[data-asi="${L}"][data-part="a"]`, abs[0]); set(`[data-asi="${L}"][data-part="b"]`, abs[1]); }
      else { set(`[data-asi="${L}"][data-part="kind"]`, "two"); set(`[data-asi="${L}"][data-part="a"]`, abs[0]); }
    }
    // Every sub-choice the page offers, as a player would meet them going down the levels.
    const done = new Set();
    for (let again = true; again;) {
      again = false;
      for (const el of document.querySelectorAll("[data-choice]")) {
        const key = `${el.dataset.choice}|${el.dataset.idx ?? ""}`, field = el.dataset.choice;
        if (done.has(key)) continue;
        done.add(key);
        const v = s[field], val = el.dataset.idx !== undefined ? [].concat(v || [])[Number(el.dataset.idx)] : Array.isArray(v) ? v[0] : v;
        if (val !== undefined) { el.value = val; change(el); again = true; break; }
      }
    }
    // Lessons of the First Ones' feats and Agonizing Blast's cantrips, beside their invocations.
    [].concat(s.invocationFeats || []).forEach((x, j) => set(`[data-lessons="${j}"]`, typeof x === "string" ? x : x.id));
    [].concat(s.agonizingCantrips || []).forEach((id, j) => set(`[data-agon="${j}"]`, id));
    // Spells a feat teaches, on the feat's level row; the rest through the spell list.
    // A feat's fixed spell (Fey Touched's Misty Step) comes with it; a feat spell changed on a level up (one ending the level before
    // it starts) is made with the Change box afterwards.
    const fixed = r => ((window.DPR_FEAT_SPELLS || {})[r.feat] || {}).fixed || [];
    const lvlOf = r => ((window.DPR_SPELLS[r.id] || {}).level) || 0;
    const before = r => refsOf(s).find(o => o !== r && o.feat === r.feat && lvlOf(o) === lvlOf(r) && o.maxLevel && o.maxLevel === (r.minLevel || 1) - 1);
    const later = [];
    for (const r of refsOf(s).filter(r => r.feat && !fixed(r).includes(r.id))) {
      if (before(r)) { later.push(r); continue; }
      const lvl = lvlOf(r);
      const box = [...document.querySelectorAll(`[data-fspell][data-feat="${r.feat}"][data-lvl="${lvl}"]`)].find(el => !el.value);
      if (!box) throw new Error(`no free ${r.feat} box for ${r.id}`);
      box.value = r.id; change(box);
    }
    for (const r of later) { set("#chgLevel", r.minLevel); set("#chgOld", before(r).id); set("#chgNew", r.id); document.getElementById("chgDo").click(); }
    const own = refsOf(s).filter(r => !r.feat);
    own.forEach((r, i0) => { const i = refsOf(S).length;
      const box = document.getElementById("spellSearch"), name = (window.DPR_SPELLS[r.id] || window.SIM.SPELLS[r.id]).name;
      box.value = name; box.dispatchEvent(new Event("input", { bubbles: true }));
      const add = document.querySelector(`[data-add-spell="${r.id}"]`);
      if (!add) throw new Error(`can't find the spell ${r.id}`);
      add.click();
      void i0;
      if (r.source) set(`[data-spell="${i}"][data-part="source"]`, r.source);
      if (r.arma) set(`[data-spell="${i}"][data-part="uses"]`, "arma");
      if (r.arcanum) set(`[data-spell="${i}"][data-part="uses"]`, "arcanum");
      if (r.seat) set(`[data-spell="${i}"][data-part="uses"]`, r.seat === true ? "seat1" : `seat${r.seat}`);
      if (r.minLevel) set(`[data-spell="${i}"][data-part="from"]`, r.minLevel);
    });
    // A spell the sheet stops at a level (maxLevel) with no swap: the Change box's Drop it.
    for (const r of refsOf(s)) if (r.maxLevel) { set("#chgLevel", r.maxLevel + 1); set("#chgOld", r.id); document.getElementById("chgDrop").click(); }
    for (const id of s.items || []) document.querySelector(`[data-item="${id}"]`).click();
    // Gear changes by level, the Artificer's plans and stored spell, armour by wealth, and the two notes.
    [...(s.gear || [])].sort((a, b) => (a.from || 2) - (b.from || 2)).forEach((g, i) => {
      document.getElementById("gearAdd").click();
      set(`[data-gear="${i}"][data-part="from"]`, g.from);
      for (const part of ["weapon", "armor"]) if (g[part]) set(`[data-gear="${i}"][data-part="${part}"]`, g[part]);
      if (g.offhand !== undefined) set(`[data-gear="${i}"][data-part="offhand"]`, g.offhand === null ? "none" : g.offhand);
      if (g.shield !== undefined) set(`[data-gear="${i}"][data-part="shield"]`, g.shield ? "yes" : "no");
    });
    [].concat(s.replicate || []).forEach((id, i) => set(`[data-replicate="${i}"]`, id));
    if (s.storedSpell) set("#storedSpell", s.storedSpell);
    if (s.wealthByLevel) set("#wealthByLevel", true);
    if (s.ours) set("#ours", [].concat(s.ours).join("\n"));
    if (s.outsideModel) set("#outsideModel", s.outsideModel);
    for (const key of ["levelFrom", "acBonus", "saveBonus", "weaponBonus", "weaponToHit", "castingAbility"]) if (s[key] !== undefined) set(`#${key}`, s[key]);
    for (const key of ["alwaysReckless", "gmMulticlass", "thrown"]) if (s[key]) set(`#${key}`, true);
    for (const [a, v] of Object.entries(s.gmBonus || {})) set(`#gm-${a}`, v);
    return JSON.parse(JSON.stringify(S));
  }

  // replaces: the builder's note of which spell a change took the place of (the sheet's maxLevel says the same).
  const DROP = ["replaces", "custom", "sheet", "notes", "source", "group", "summary", "name", "id", "short", "color", "show", "template", "levelRange", "expect", "dash"];
  const norm = o => (Array.isArray(o) ? o.map(norm) : o && typeof o === "object"
    ? Object.fromEntries(Object.keys(o).sort().filter(k => !DROP.includes(k) && typeof o[k] !== "function" && o[k] !== undefined).map(k => [k, norm(o[k])])) : o);
  const sorted = list => (list || []).map(x => JSON.stringify(norm(x))).sort();
  function print(sheet) {
    const b = DPR_CLASSES.expand(sheet), out = {};
    out.defence = norm(b.defence);
    for (const f of ["heals", "restHeals", "reactions", "rescues", "support", "spells", "bodies", "helps"]) out[f] = sorted(b[f]);
    for (const L of [8, 12, 16, 20].filter(l => l <= Math.max(...Object.keys(sheet.classes).map(Number)))) {
      const st = JSON.parse(JSON.stringify(DPR.buildAtLevel(b, L))), r = DPR.simulateLevel(b, L, ctx);
      out[L] = { vars: norm(st.vars), pools: norm(st.pools), options: sorted(st.options), addons: sorted(st.addons), buffs: sorted(st.buffs), day: r.day.toFixed(4), nova: r.nova.toFixed(4) };
    }
    return out;
  }
  const report = [];
  for (const s of sheets) {
    let diffs = [];
    try {
      // The builder always counts feats; a template that predates them is compared with them on.
      const made = remake(s), a = print(Object.assign({}, s, { useFeats: true })), b = print(made);
      const walk = (x, y, p) => {
        if (diffs.length > 6) return;
        if (x && y && typeof x === "object" && typeof y === "object") { for (const k of new Set(Object.keys(x).concat(Object.keys(y)))) walk(x[k], y[k], `${p}.${k}`); }
        else if (x !== y) diffs.push(`${p}: ${String(x).slice(0, 90)} -> ${String(y).slice(0, 90)}`);
      };
      walk(a, b, "");
    } catch (e) { diffs = [`stopped: ${e.message}`]; }
    report.push({ id: s.id, ok: !diffs.length, diffs });
    await new Promise(r => setTimeout(r, 0));
  }
  return report;
}
