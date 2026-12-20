// The Compare page, driven as a person would (15 Nov 2026). Run by tools/compare_test.py through tools/probe.py with
// --page=compare.html, so it's the body of an async function at the end of the real page, in a browser with empty
// storage: the page's own names (view, engine, running, METRICS, renderCompare, ...) are in reach.
// Returns { checks: [{ name, ok, detail }] }. Sweeps are kept small (two or three levels) so it runs in a few minutes.
const $$ = id => document.getElementById(id), checks = [], errs = [];
const check = (name, ok, detail) => { checks.push({ name, ok: !!ok, detail: detail === undefined ? "" : String(detail).slice(0, 300) }); log(`${ok ? "ok" : "FAIL"} ${name}`); };
addEventListener("error", e => errs.push(e.message)); addEventListener("unhandledrejection", e => errs.push(String(e.reason)));
const wait = async (f, ms = 900000) => { const t = performance.now(); while (performance.now() - t < ms) { try { const v = f(); if (v) return v; } catch (e) { /* not yet */ } await new Promise(r => setTimeout(r, 250)); } return null; };
const fire = (el, type) => el.dispatchEvent(new Event(type, { bubbles: true }));
const rows = id => [...$$(id).rows].map(r => r.innerText.replace(/\t/g, " | "));
const pick = (key, levels) => { $$("party").value = key; fire($$("party"), "change"); $$("levels").value = levels; fire($$("levels"), "input"); };
const sweepRow = name => [...$$("sweeps").rows].find(r => r.cells[1] && r.cells[1].innerText.trim().startsWith(name));
const chipsOf = name => [...sweepRow(name).querySelectorAll(".chip")].map(c => c.textContent + (c.classList.contains("old") ? "[old]" : ""));
window.alert = () => {}; window.confirm = () => true;

try {
  await wait(() => engine);
  check("The page shows this copy's engine and its results version", /^[0-9a-f]{8}$/.test($$("engineId").textContent) && /results version \d+/.test($$("engineResults").textContent), $$("engineId").textContent + $$("engineResults").textContent);
  check("The engine history lists every logged engine", $$("engineLog").rows.length === DPR_ENGINE_LOG.entries.length + 1);

  // ---- running: two sweeps, the second queued behind the first ----
  pick("cal:templates", "5, 8"); $$("run").click();
  pick("cal:yardstick2", "5, 8"); $$("run").click();
  check("A second Run while one is going waits in the queue", /1|wait|queue/i.test($$("queueNote").textContent), $$("queueNote").textContent);
  await wait(() => !running && DPR_SWEEPS.list().length >= 2);
  const three = DPR_SWEEPS.list().find(s => s.party.seats.length === 3), pair = DPR_SWEEPS.list().find(s => s.party.seats.length === 2);
  check("Both sweeps are saved with their levels, the engine and its results version", three && pair && Object.keys(three.levels).join() === "5,8" && three.engine.id === engine.id && three.engine.results === DPR_ENGINE_LOG.resultsOf(engine.id), three && JSON.stringify(three.engine));
  check("A sweep keeps each character's sheet and what of it isn't modelled", three.party.sheets.length === 3 && three.party.sheets.every(s => s && s.name) && Array.isArray(three.party.coverage) && three.party.coverage.length === 3);
  check("A fight records the slots and limited features", three.levels[8].fights.every(f => Array.isArray(f.slots) && Array.isArray(f.slotsDay) && Array.isArray(f.feats) && f.feats.length === 3));

  // ---- the comparison: every measure, per member, baseline, views ----
  view.picked = [three.id, pair.id]; view.baseline = null; view.asDiff = false; view.perMember = false; renderSweeps(); renderCompare();
  // At a glance (the overhaul, 5 Dec 2026): the scorecard, the small multiples, the ahead-or-behind grid and who carries draw; the
  // numbers below are folded, so they're opened here for the table checks.
  check("A sweep records the new measures (format 5): rounds the enemies stood, enemy turns denied and had", three.format >= 5 && three.levels[8].fights.every(f => typeof f.stand === "number" && f.stand > 0 && typeof f.enemyTurns === "number" && f.enemyTurns > 0 && typeof f.denied === "number"));
  check("At a glance: the baseline's dots sit on 50; a strip a measure, the spider, four small multiples, the grid and who carries", document.querySelectorAll("#gStrips .strip").length === 9 && !!$$("gRadar").querySelector("polygon")
    && document.querySelectorAll("#gMultiples .mini").length === 4 && $$("gGrid").querySelectorAll("tr").length === 9 && $$("gShareChart").querySelectorAll("rect").length > 0
    && [...$$("gTable").rows].slice(1).every(r => r.cells[1].textContent === "50" || r.cells[1].textContent === "–"), $$("gTable").innerText.slice(0, 200));
  $$("numbersBox").open = true;
  check("The numbers open on the tier table (C15)", !$$("byTierBox").hidden && $$("byLevelBox").hidden);
  $$("numTable").querySelector('[data-v="level"]').click();
  const missing = [];
  for (const mk of Object.keys(METRICS)) for (const fk of ["day", 0]) { view.metric = mk; view.fight = fk; renderCompare(); if (!/\d/.test(rows("byLevel")[1].split(" | ")[1] || "")) missing.push(`${mk}/${fk}`); }
  check("Every measure gives a number for the whole day and for one fight", !missing.length, missing.join(", "));
  view.metric = "dealt"; view.fight = "day"; renderCompare();
  const total = parseFloat(rows("byLevel")[1].split(" | ")[1]);
  $$("perMember").checked = true; fire($$("perMember"), "change");
  const each = parseFloat(rows("byLevel")[1].split(" | ")[1]);
  check("Per party member divides a party total by the party's size", Math.abs(each - total / 3) < 1 && each < total /* the table rounds big numbers to whole ones */, `${total} → ${each}`);
  $$("perMember").checked = false; fire($$("perMember"), "change");
  check("The first ticked sweep is the baseline until another is chosen", /\(baseline\)/.test(rows("byLevel")[0].split(" | ")[1]) && /against/.test(rows("byLevel")[0].split(" | ")[2]), rows("byLevel")[0]);
  sweepRow(pair.name).querySelector("button[data-base]").click();
  check("Set as baseline sets the others against that sweep, in the table and the list", /\(baseline\)/.test(rows("byLevel")[0].split(" | ")[2]) && chipsOf(pair.name).includes("baseline") && !chipsOf(three.name).includes("baseline"), rows("byLevel")[0]);
  $$("asDiff").checked = true; fire($$("asDiff"), "change");
  check("The difference view draws the other sweep against the baseline", /the difference from/.test($$("chart").innerText) && document.querySelectorAll("#chart polyline").length === 1, $$("chart").innerText.slice(-90));
  $$("asDiff").checked = false; fire($$("asDiff"), "change");
  view.metric = "down"; view.fight = 3; renderCompare();
  check("One fight's chance of being down has its difficulty band shaded", document.querySelectorAll("#chart rect.band").length === 1);
  view.fight = "day"; view.metric = "feats"; renderCompare();
  check("The tier table, the characters, their resources and who carries are filled", rows("byTier").length >= 3 && rows("byChar").length === 6 && rows("byRes").length === 6 && rows("byShare").length === 3 && document.querySelectorAll("#byRes span[title]").length >= 1,
    [rows("byTier").length, rows("byChar").length, rows("byRes").length, rows("byShare").length].join());

  // ---- staleness: a logged older engine, an unknown one, a changed character, an older format ----
  const mk = (name, extra) => DPR_SWEEPS.save(Object.assign(JSON.parse(JSON.stringify(three)), { id: null, name }, extra)).sweep;
  const older = mk("Older logged", { engine: { id: DPR_ENGINE_LOG.entries[0].id, full: "x" } }), unknown = mk("Unknown engine", { engine: { id: "deadbeef", full: "y" } });
  const changedParty = JSON.parse(JSON.stringify(three.party)); changedParty.sheets[1] = Object.assign({}, changedParty.sheets[1], { feats: ["x"] }); changedParty.print = "00000000";
  mk("Changed sheet", { party: changedParty });
  const oldFormat = JSON.parse(JSON.stringify(three)); oldFormat.format = 1;
  for (const l of Object.values(oldFormat.levels)) for (const f of l.fights) for (const key of ["enemyHp", "healed", "healing", "lost", "start", "hitDice", "slots", "slotsDay", "healSlots", "feats"]) delete f[key];
  const old1 = mk("Format 1", { format: 1, levels: oldFormat.levels });
  renderSweeps();
  const sameResults = DPR_ENGINE_LOG.entries[0].results === DPR_ENGINE_LOG.resultsOf(engine.id);
  check("A sweep from a logged engine of the same results version isn't outdated; one from an unknown engine is", (!sameResults || chipsOf("Older logged").some(c => /same results/.test(c) && !/\[old\]/.test(c))) && chipsOf("Unknown engine").some(c => /deadbeef.*\[old\]/.test(c)), chipsOf("Older logged").join(" / ") + " ; " + chipsOf("Unknown engine").join(" / "));
  check("A changed character is named, with what changed", [...sweepRow("Changed sheet").querySelectorAll(".chip.old")].some(c => c.textContent === "party changed" && /Cleric.*\(feats\)/.test(c.title)), [...sweepRow("Changed sheet").querySelectorAll(".chip.old")].map(c => c.title).join());
  // The unknown engine and the changed character; the logged older engine too once results have moved on from its version.
  check("Run all outdated again counts the outdated sweeps", $$("rerunAll").textContent.includes(`(${sameResults ? 2 : 3})`), $$("rerunAll").textContent);
  view.picked = [three.id, unknown.id]; renderCompare();
  check("Comparing sweeps whose engines give different numbers warns", /don't give the same numbers/.test($$("fairness").innerText));
  view.picked = [old1.id, three.id]; view.metric = "slots"; renderSweeps(); renderCompare();
  check("An older sweep shows a dash for a measure it didn't record, and is marked", /^5 \| – \| [\d.]+%/.test(rows("byLevel")[1]) && chipsOf("Format 1").includes("fewer measures"), rows("byLevel")[1]);
  for (const s of DPR_SWEEPS.list()) if (![three.id, pair.id].includes(s.id)) DPR_SWEEPS.remove(s.id);
  view.picked = [three.id]; renderSweeps(); renderCompare();

  // ---- Stop keeps what's played; Finish plays the rest ----
  pick("cal:yardstick2", "5, 8, 11"); $$("sweepName").value = "Stopped pair"; $$("run").click();
  await wait(() => inHand && Object.keys(inHand.out.levels).length >= 1);
  $$("stop").click();
  const part = DPR_SWEEPS.list().find(s => s.name === "Stopped pair");
  check("Stop keeps the levels already played as a stopped sweep", part && part.partial && part.partial.wanted.join() === "5,8,11" && Object.keys(part.levels).length >= 1 && Object.keys(part.levels).length < 3 && /Kept/.test($$("status").textContent) && chipsOf("Stopped pair").some(c => /^stopped: /.test(c)), $$("status").textContent);
  const before = JSON.stringify(part.levels[Object.keys(part.levels)[0]]);
  sweepRow("Stopped pair").querySelector("button[data-finish]").click();
  await wait(() => !running && (DPR_SWEEPS.get(part.id) || {}).partial === undefined && Object.keys((DPR_SWEEPS.get(part.id) || { levels: {} }).levels).length === 3);
  const fin = DPR_SWEEPS.get(part.id);
  check("Finish plays the missing levels into the same sweep and leaves the played ones as they were", fin && !fin.partial && Object.keys(fin.levels).join() === "5,8,11" && JSON.stringify(fin.levels[Object.keys(part.levels)[0]]) === before && !sweepRow("Stopped pair").querySelector("button[data-finish]"));

  // ---- a failing worker ends the sweep with a message, and the page is ready again ----
  const realRunDay = SIM_POOL.runDay; let calls = 0;
  SIM_POOL.runDay = (...a) => (++calls === 1 ? realRunDay(...a) : Promise.reject(new Error("worker error (test)")));
  pick("cal:yardstick2", "5, 8, 11"); $$("sweepName").value = "Failing pair"; $$("run").click();
  pick("cal:templates", "5"); $$("run").click();
  await wait(() => /The sweep failed/.test($$("status").textContent), 300000);
  SIM_POOL.runDay = realRunDay;
  check("A failed sweep says so, isn't left running, and the sweeps waiting aren't started", /The sweep failed \(worker error \(test\)\)/.test($$("status").textContent) && !running && queue.length === 0 && /waiting sweep wasn't started/.test($$("status").textContent) && !$$("run").disabled, $$("status").textContent);
  for (const s of DPR_SWEEPS.list()) if (s.name === "Failing pair") DPR_SWEEPS.remove(s.id);

  // The deep dive moved to the party page (C10, 5 Dec 2026): tools/party_test.js checks it.
  check("The deep dive is on the party page now, not here", !$$("deep") && /party\.html#deepBox/.test($$("runBox").innerHTML));

  // ---- backup ----
  const n = DPR_SWEEPS.list().length, parsed = DPR_BACKUP.parseFile(DPR_BACKUP.fileText());
  DPR_SWEEPS.remove(pair.id);
  const r1 = DPR_BACKUP.restore(parsed.backup, false);
  localStorage.setItem("dpr.savedSweeps", "{}");
  const r2 = DPR_BACKUP.restore(parsed.backup, true);
  renderSweeps();
  check("A backup restores what's missing, and replaces everything when asked", r1.added === 1 && DPR_SWEEPS.list().length === n && r2.errors.length === 0 && new RegExp(`${n} sweeps`).test($$("backupNow").textContent), `${JSON.stringify(r1)} ${$$("backupNow").textContent.slice(0, 60)}`);
} catch (e) { check("The page test ran to its end", false, String((e && e.stack) || e)); }
check("No script errors on the page", !errs.length, errs.join(" | "));
return { checks };
