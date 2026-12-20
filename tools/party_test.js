// The party page, driven as a person would (5 Dec 2026, from Adam's feedback on the page: P1-P10, C10). Run by
// tools/compare_test.py through tools/probe.py with --page=party.html, so it's the body of an async function at the end of
// the real page, in a browser with empty storage: the page's own names (state, refresh, RUNNER, ...) are in reach.
// Returns { checks: [{ name, ok, detail }] }.
const $$ = id => document.getElementById(id), checks = [], errs = [];
const check = (name, ok, detail) => { checks.push({ name, ok: !!ok, detail: detail === undefined ? "" : String(detail).slice(0, 300) }); log(`${ok ? "ok" : "FAIL"} ${name}`); };
addEventListener("error", e => errs.push(e.message)); addEventListener("unhandledrejection", e => errs.push(String(e.reason)));
const wait = async (f, ms = 900000) => { const t = performance.now(); while (performance.now() - t < ms) { try { const v = f(); if (v) return v; } catch (e) { /* not yet */ } await new Promise(r => setTimeout(r, 250)); } return null; };
window.alert = () => {}; window.confirm = () => true;

try {
  // ---- the layout (P1, P4, P8) ----
  const order = [...document.querySelectorAll("main > section")].map(s => s.id || (s.querySelector("h2") || {}).textContent);
  check("Party, Scenario, the party at a glance with outside combat, the fights, the detail, the day: in that order (P1)",
    order.join("|").startsWith("Party|Scenario|glanceSec|Which fights the party handles|detail|playDay") && !!$$("glanceSec").querySelector("#outsideSec"), order.join("|"));
  check("Saved parties: load, save and import in view; saved characters are in the builder now (P1)", !!$$("partyPick") && !!$$("loadPicked") && !$$("tbSaved") && !$$("savedBox"));
  check("Resources opens on Sustained (P4)", state.mode === "sustained" && $$("mode").querySelector('[data-v="sustained"]').getAttribute("aria-pressed") === "true");
  check("The day tab is gone (P8)", !document.querySelector('#detailTabs [data-tab="day"]') && !$$("chDay"));

  // ---- Run fights: the progress panel, the day's charts, the choices (P3, P6, P7, P10) ----
  state.level = 5; $$("runFights").click();
  const sawDock = await wait(() => { const d = $$("dpDock"); return d && !d.hidden && /Playing the fights/.test(d.textContent) && d.querySelector(".bar i"); }, 60000);
  check("Run fights shows the progress panel, with a bar and Stop (P3)", !!sawDock && !!$$("dpDock").querySelector("[data-stop]"));
  await wait(() => /Kept for|Not kept/.test($$("playSaved").textContent), 600000);
  check("The progress panel goes once the fights are played", await wait(() => $$("dpDock").hidden, 30000));
  check("The adventuring day draws HP and resources left as charts, the tables folded (P6)", !!$$("chPlayHp").querySelector("polyline") && !!$$("chPlayRes").querySelector("svg") && !$$("playTables").open, $$("playChartNote").textContent);
  showTab("turns");
  check("Spell slots and features show as pips or bars (P7)", document.querySelectorAll("#tbBurn .pips i, #tbBurn .ubar").length > 0);
  showTab("choices");
  const choices = [...$$("tbSpells").querySelectorAll(".choice")];
  check("Choices: a card a choice with its gain as a bar, at most three alternatives in view (P10)", choices.length === 0 ? /No spell|off/.test($$("tbSpells").textContent)
    : choices.every(c => c.querySelector(".gbar") && c.querySelectorAll(".ch-alt > .chip").length <= 3), `${choices.length} choices`);
  const tip = $$("partyChart").querySelector(".ax title");
  check("The radar's tooltip leads with the score on the chart, then what it means (P2, C12)", !!tip && /on the chart \(50 is the yardstick\)\n.+\nMeasured: /.test(tip.textContent), tip && tip.textContent);

  // ---- the deep dive (C10): one level, with every kind of enemy and what each character did ----
  check("The deep dive is here, under Run fights", !!$$("deep") && !!$$("deepFromFile") && $$("deepOut").hidden && $$("deepBox").closest("section") === $$("runFights").closest("section"));
  const seats = DPR_CALIBRATION.PARTIES.templates.seats.slice(), engine = await SIM_POOL.engineVersion();
  const r = await RUNNER.play({ name: "Deep three", partyName: "Three templates", seats, support: {}, spells: {}, levels: [5], scenario: { enemies: "day", favour: 0 }, deep: true });
  const kept = DPR_SWEEPS.save(r.out);
  lastDeep = RUNNER.deepReport(kept.sweep, r.deep, engine);
  showDeepOut(DPR_DEEP_DIVE.markdown(lastDeep), ".");
  const md = DPR_DEEP_DIVE.markdown(lastDeep);
  check("A deep dive keeps every kind of enemy at each difficulty and what each character did, and writes the report and the data",
    !$$("deepOut").hidden && /^# Deep dive: Three templates/.test(md) && /## Level by level/.test(md) && /Each kind of enemy on its own/.test(md) && /Horde \(many weak\)/.test(md) && /Hardest kind at this level/.test(md)
      && /What each character did/.test(md) && /Plan: R1 /.test(md) && /If you are a language model/.test(md) && Object.keys(lastDeep.detail[5].cells).join() === "low,moderate,high" && Object.keys(lastDeep.detail[5].cells.low).length === 5
      && lastDeep.detail[5].fights.length === 4 && JSON.parse(DPR_DEEP_DIVE.json(lastDeep)).format === "dpr-deep-dive" && !!DPR_SWEEPS.list().find(s => s.name === "Deep three"), `${md.length} characters`);
  const fighter = lastDeep.detail[5].options[0], atWill = fighter && fighter.find(x => x.cost === "at will");
  check("A deep dive keeps each character's damage options and ranks them by tier (best every turn, on one target, against a group, what the plan played)",
    /### Each character's best damage options, by tier/.test(md) && /\| Tier \| Best every turn \| Best on one target \| Best against a group \| What the plan played \|/.test(md)
      && lastDeep.detail[5].options.length === 3 && fighter.length > 0 && !!atWill && fighter.every(x => typeof x.single === "number" && typeof x.other === "number" && x.cost),
    fighter && fighter.slice(0, 3).map(x => `${x.label} ${x.single}`).join("; "));
  // A report again from the data file, for a run made before options were kept: they're worked out now, the same as kept.
  const reread = DPR_DEEP_DIVE.parseFile(DPR_DEEP_DIVE.json(lastDeep)), old = reread.deep && JSON.parse(JSON.stringify(reread.deep));
  if (old) for (const x of Object.values(old.detail)) delete x.options;
  check("A report from a deep dive data file works out the damage options a run didn't keep, the same as a run that kept them; a file that isn't one says why",
    reread.errors.length === 0 && JSON.stringify(DPR_DEEP_DIVE.addOptions(old).detail[5].options) === JSON.stringify(lastDeep.detail[5].options) && DPR_DEEP_DIVE.parseFile("{}").errors.length === 1);
  lastDeep.yardstick = kept.sweep;
  check("With a yardstick sweep the report sets the party against it, and says it's an optimised party, not a pass mark", /### Against the yardstick party/.test(DPR_DEEP_DIVE.markdown(lastDeep)) && /not a pass mark/.test(DPR_DEEP_DIVE.markdown(lastDeep)));
} catch (e) { check("The page test ran to its end", false, String((e && e.stack) || e)); }
check("No script errors on the page", !errs.length, errs.join(" | "));
return { checks };
