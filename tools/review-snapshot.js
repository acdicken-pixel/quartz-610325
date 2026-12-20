// Rebuilds dpr/dist/class-templates-review.html (the Class Templates Review artifact) from the live
// templates. Run it from the browser console on classes.html served by dpr/tools/serve.py (the page
// has DPR, DPR_CLASSES, DPR_SHEETS, SIM.A, ctx, BENCH, ABILS and signed in scope):
//   const s = document.createElement("script"); s.src = "tools/review-snapshot.js"; document.body.append(s);
//   await reviewSnapshot();
// It fills dist/class-templates-template.html's /*__DATA__*/ with every sheet's level table, build
// check, notes and (for a subclass) each feature's status: the Phase B plan's
// (dist/phase-b-plan.html) with the build's own changes (builds/subclasses.js), then POSTs it to
// /save. Republish the file with the Artifact tool afterwards.
async function reviewSnapshot() {
  const planText = await (await fetch("dist/phase-b-plan.html")).text();
  const PLAN = Function(planText.slice(planText.indexOf("const DATA = "), planText.indexOf("const ORDER")).replace("const DATA = ", "return "))();
  const planSubs = Object.values(PLAN).flat();
  const MAP = { E: "built", N: "built", P: "partial", S: "skipped" };
  // Phase C: a feat sheet's feats, with the status of dist/phase-c-plan.html.
  const planC = await (await fetch("dist/phase-c-plan.html")).text();
  const FEAT_ROWS = Object.values(Function(planC.slice(planC.indexOf("const ROWS = "), planC.indexOf("const SHEETS")).replace("const ROWS = ", "return "))()).flat();
  const C = DPR_CLASSES, problems = [];
  const data = DPR_SHEETS.map(sheet => {
    const build = DPR_BUILDS.find(b => b.id === sheet.id);
    const top = Math.max(...Object.keys(sheet.classes).map(Number));
    const order = { error: 0, warn: 1, info: 2 };
    const findings = C.check(sheet, { ctx }).sort((a, b) => order[a.level] - order[b.level]).map(f => [f.level, f.area, f.text]);
    const kTop = C.levelState(sheet, top);
    const main = Object.keys(kTop.n).sort((a, b) => kTop.n[b] - kTop.n[a])[0];
    const bench = DPR_BUILDS.find(b => b.id === BENCH[main]);
    let features = null, subName = null;
    const subEntry = Object.entries(kTop.sub)[0];
    if (subEntry) {
      const key = `${subEntry[0]}:${subEntry[1]}`, info = DPR_SUBCLASSES[key], hook = DPR_SUBCLASS_FEATURES[key] || {};
      subName = info.name;
      const plan = planSubs.find(p => p[0] === info.name);
      if (!plan) problems.push(`no plan entry for ${info.name}`);
      else {
        const ch = hook.changes || {};
        for (const name of Object.keys(ch)) if (!plan[3].some(r => r[1] === name)) problems.push(`${info.name}: change "${name}" not on the plan`);
        features = plan[3].map(([l, f, st, note]) => (ch[f] ? [l, f, ch[f][0], ch[f][1]] : [l, f, MAP[st], note]));
      }
    }
    if (sheet.featSheet || sheet.speciesSheet) {
      subName = sheet.speciesSheet ? `${sheet.species.name} and feats` : "Feats";
      features = kTop.feats.map(f => {
        const d = DPR_FEATS[f.id], row = FEAT_ROWS.find(r => r[0] === d.name || `Boon of ${r[0]}` === d.name);
        if (!row) problems.push(`no plan row for ${d.name}`);
        return [f.level, d.name, DPR_FEAT_FEATURES[f.id] ? MAP[row ? row[2] : "S"] : "not yet", DPR_FEAT_FEATURES[f.id] ? (row ? row[3] : "") : "A later batch."];
      });
      if (sheet.speciesSheet) { const row = FEAT_ROWS.find(r => r[0] === sheet.species.name); features.unshift([1, sheet.species.name, MAP[row[2]], row[3]]); }
    }
    const rows = [];
    for (let L = 1; L <= top; L++) {
      const k = C.levelState(sheet, L), st = DPR.buildAtLevel(build, L), r = DPR.simulateLevel(build, L, ctx), br = DPR.simulateLevel(bench, L, ctx);
      const cls = Object.entries(k.n).filter(([, v]) => v).map(([c, v]) => `${C.CLASSES[c].name} ${v}`).join(" / ");
      const slots = Object.entries(st.pools).filter(([p]) => /^(slot|pact|extra)\d$/.test(p)).map(([p, v]) => `${p.replace("slot", "").replace("pact", "P").replace("extra", "+")}:${v.max}`).join(" ");
      const res = Object.entries(st.pools).filter(([p]) => !/^(slot|pact|extra)\d$/.test(p)).map(([, v]) => `${v.label || ""} ${v.max}`).join(", ");
      const atk = st.options[0].components[0];
      rows.push([L, cls, ABILS.map(a => k.sc[a]).join(" "), st.vars.ac, st.vars.hp, ABILS.map(a => signed(st.vars["sv_" + a])).join(" "),
        `${k.attacks}× ${signed(DPR.fill(atk.toHit, st.vars))} ${DPR.fill(atk.dmg, st.vars)}`, k.casters.length ? st.vars.dc : "", slots, res,
        +r.day.toFixed(1), +br.day.toFixed(1), r.dayPlan[0].turns.join(" → ")]);
    }
    return { id: sheet.id, name: sheet.name.replace("Template: ", ""), summary: build.summary, bench: bench.name, findings, rows, features, subName, notes: build.notes };
  });
  const rules = Object.values(SIM.A).filter(a => a.group === "Class templates" || a.group === "Subclasses (Phase B)" || a.group === "Feats (Phase C)" || a.group === "Species (Phase C)").map(a => [a.label, a.value, a.why]);
  const tpl = await (await fetch("dist/class-templates-template.html")).text();
  const html = tpl.replace("/*__DATA__*/null", JSON.stringify({ data, rules }).replace(/<\//g, "<\\/"));
  const saved = await (await fetch("/save?name=class-templates-review.html", { method: "POST", body: html })).text();
  return { saved, problems };
}
