// Plays a sweep: the adventuring day at each level, in background workers (sim/pool.js), and, for a deep dive, each kind of
// enemy on its own at each level and what every character did. Shared by the Compare page's sweeps and the party page's
// deep dive (Adam, 5 Dec 2026, C10: "this whole block should probably appear in the Party tab"); each page keeps its own
// queue, messages and what it does with the result.
// job: { name, partyName, seats, support, spells, levels, scenario: { enemies, favour }, deep, into: a stopped sweep's id,
//        set: { id, name, favour }, a strategy set's sweep (package U, builds/strategy.js) }.
window.DPR_SWEEP_RUNNER = (() => {
  const DIFFS = ["low", "moderate", "high"];
  // "Choices favour", as on the pages: -4 (dealing damage, 4 : 1) … 0 (equal) … 4 (protecting the party, 1 : 4).
  const FAVOUR = [4, 3, 2, 1.5, 1, 1 / 1.5, 1 / 2, 1 / 3, 1 / 4];
  const favourWeights = v => { const r = FAVOUR[Math.max(-4, Math.min(4, Number(v) || 0)) + 4]; return r >= 1 ? { removed: r, taken: 1 } : { removed: 1, taken: 1 / r }; };
  const scenarioOf = s => Object.assign({ enemies: "day", favour: 0 }, s && s.scenario);
  const onlyFor = (map, ids) => Object.fromEntries(Object.entries(map || {}).filter(([id]) => ids.includes(id)));
  const cfgOf = (job, level) => DPR_SWEEP_RECORD.sweepCfg(job.seats, level, job.support, job.spells, favourWeights(job.scenario.favour));
  const build = id => DPR_BUILDS.find(b => b.id === id);
  // The levels every character covers.
  function rangeOf(seats) {
    const rs = seats.map(id => (build(id) || {}).levelRange || [1, 20]);
    return [Math.max(...rs.map(r => r[0])), Math.min(...rs.map(r => r[1]))];
  }
  // An engine's results version: what the sweep recorded, else the log's for its id; null when unknown.
  const resultsOf = e => (e && e.results !== undefined && e.results !== null ? e.results : DPR_ENGINE_LOG.resultsOf(e && e.id));
  const engineSame = (s, engine) => !!engine && (s.engine.id === engine.id || (resultsOf(s.engine) !== null && resultsOf(s.engine) === resultsOf(engine)));
  // The yardstick party's sweep a deep dive is set against: finished, the same results, day, settings and characters.
  const YARDSTICK = () => DPR_CALIBRATION.PARTIES.yardstick.seats;
  const yardstickFor = (sc, engine) => DPR_SWEEPS.list().find(s => s.party.seats.join() === YARDSTICK().join() && !s.partial && s.party.seats.every(build) && engineSame(s, engine) && s.daySig === DPR_DAY.sig()
    && JSON.stringify(scenarioOf(s)) === JSON.stringify(scenarioOf({ scenario: sc })) && s.party.print === DPR_SWEEP_RECORD.partyPrint(s.party.seats, s.party.support, s.party.spells)) || null;

  // play(job, hooks): resolves to { out, deep, ver, minutes } (out not yet saved), or null when stopped.
  // hooks: { alive(): false once stopped; started({ out, wanted }): the record being filled, for Stop to keep;
  //          onLevel(finished, total, minutes) }.
  async function play(job, hooks = {}) {
    const alive = hooks.alive || (() => true), t0 = performance.now();
    // Fresh workers for each sweep (7 Dec 2026): each keeps what it worked out for every level it played (300-400 MB by the end of a
    // long sweep), and since the saved sweeps left the workers' copy of the saved data, saving one no longer gave fresh workers by
    // itself. Not while anything else runs in this page's pool.
    if (SIM_POOL.busy && !SIM_POOL.busy()) SIM_POOL.stop();
    // The sweep's own copy (7 Dec 2026, Adam: "Sweeps pin party"): the page's characters brought up to what's saved, then the saved characters
    // and the day pinned for the workers until it ends, and the day and its rounds taken from that copy, so an edit made while it plays
    // reaches the next sweep, not this one's later levels.
    if (window.DPR_SAVED && DPR_SAVED.reload) DPR_SAVED.reload();
    if (SIM_POOL.pin) SIM_POOL.pin(SIM_POOL.snapshot());
    try { return await playPinned(job, hooks, alive, t0); } finally { if (SIM_POOL.unpin) SIM_POOL.unpin(); }
  }
  async function playPinned(job, hooks, alive, t0) {
    const ver = await SIM_POOL.engineVersion();
    const seats = job.seats.slice(), support = onlyFor(job.support, seats), spells = onlyFor(job.spells, seats), levels = job.levels, base = DPR_DAY.current();
    const day = job.scenario.enemies === "day" ? null : Object.assign({}, base, { enemies: base.fights.map(() => job.scenario.enemies) });
    // Finishing a stopped sweep (job.into): the levels it has stay, the ones it lacks are played and added.
    const had = job.into ? DPR_SWEEPS.get(job.into) : null;
    const out = { format: DPR_SWEEP_RECORD.FORMAT, name: job.name, when: new Date().toISOString(), engine: Object.assign({}, ver, { results: DPR_ENGINE_LOG.resultsOf(ver.id) }), daySig: DPR_DAY.sig(), dayLabel: DPR_DAY.label(), rounds: base.rounds, scenario: job.scenario, ...(job.set ? { set: job.set } : {}),
      party: DPR_SWEEP_RECORD.partyRecord(job.partyName || job.name, seats, support, spells), levels: had ? Object.assign({}, had.levels) : {} };
    if (had) out.id = had.id;
    if (hooks.started) hooks.started({ out, wanted: had && had.partial ? had.partial.wanted : levels });
    // A deep dive also keeps, for each level, what the characters did in each fight and every kind of enemy as a fight of its own.
    const deep = job.deep ? {} : null;
    let finished = 0;
    const tell = () => { if (hooks.onLevel && alive()) hooks.onLevel(finished, levels.length, (performance.now() - t0) / 60000); };
    tell();
    // Several levels at a time: a day's first passes run at once, but its second passes go one by one,
    // so one level at a time would leave most workers idle. One level per worker (5 Dec 2026; one per two before): a 1-20
    // Yardstick sweep 180-220 s -> 158-167 s, the real party's no different; results the same, since only the order changes.
    const todo = levels.slice(), ready = { seats, support, spells, scenario: job.scenario };
    const worker = async () => {
      while (todo.length && alive()) {
        const L = todo.shift(), fights = [];
        const kinds = deep ? DIFFS.flatMap(d => SIM.encounter.TEMPLATES.map(tp => [d, tp])) : [];
        const cfgL = Object.assign(cfgOf(ready, L), { rounds: base.rounds });
        const cellRuns = kinds.map(([d, tp]) => SIM_POOL.run("cell", Object.assign({}, cfgL, { difficulty: d, template: tp })));
        const res = await SIM_POOL.runDay(cfgL, f => fights.push(f), day || base);
        if (!alive()) return;
        if (deep) {
          const cells = {}, done = await Promise.all(cellRuns);
          if (!alive()) return;
          kinds.forEach(([d, tp], i) => { (cells[d] = cells[d] || {})[tp] = DPR_DEEP_DIVE.cellOf(done[i]); });
          deep[L] = { fights: fights.map(DPR_DEEP_DIVE.fightDetail), cells, options: DPR_DEEP_DIVE.optionsAt(seats, L) };
        }
        out.levels[L] = { fights: fights.map(DPR_SWEEP_RECORD.fightRow), anyDown: res.anyDown };
        finished++; tell();
      }
    };
    // A deep dive keeps one per two workers: each level queues its every-kind-of-enemy runs ahead of its day, so more lanes
    // would put a level's day behind more of them (audit, 5 Dec 2026; not timed at one per worker).
    const lanes = Math.max(2, Math.min(levels.length, deep ? Math.ceil(SIM_POOL.size / 2) : SIM_POOL.size));
    await Promise.all(Array.from({ length: lanes }, worker));
    if (!alive()) return null;
    const minutes = (performance.now() - t0) / 60000;
    out.minutes = minutes + (had && had.minutes || 0);
    return { out, deep, ver, minutes, had };
  }
  // The deep dive's report data, as DPR_DEEP_DIVE.markdown reads it.
  function deepReport(sweep, detail, engine) {
    const sc = scenarioOf(sweep), isYard = sweep.party.seats.join() === YARDSTICK().join();
    const scText = [sc.enemies === "day" ? "" : `every fight ${sc.enemies}`, Number(sc.favour) === 0 ? "" : `choices favour ${sc.favour > 0 ? "protecting the party" : "dealing damage"}`].filter(Boolean).join("; ");
    return { sweep, detail, yardstick: isYard ? null : yardstickFor(sweep.scenario, engine), isYard, bands: DPR_CALIBRATION.BANDS,
      day: { label: DPR_DAY.label(), fights: DPR_DAY.current().fights.length }, othersCaught: DPR_ASSUMPTIONS.encounter.otherCreatures,
      settings: `the party page's defaults${scText ? `; ${scText}` : ""}`, summaries: sweep.party.seats.map(id => (build(id) || {}).summary || "") };
  }
  return { play, deepReport, favourWeights, scenarioOf, onlyFor, cfgOf, rangeOf, resultsOf, engineSame, yardstickFor, YARDSTICK };
})();
