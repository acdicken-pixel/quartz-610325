// Background workers for the party page's fights (6 Nov 2026): the heatmap's cells and the played day
// run several at once, one fight per worker, with the same engine code as the page, so the results
// are the same. Each worker loads the scripts below and a copy of the page's saved data (saved
// characters, the day); it sends back only what the heatmap and the day table show.
// If workers can't start (a browser that blocks them for local files), SIM_POOL.ok() is false and the
// page runs the fights itself, as before.
window.SIM_POOL = (() => {
  // The party page's scripts a fight needs, in page order (charts and the pool itself left out).
  // The two engines' own files come from the one list, sim/engine_files.js (FILES.plan, FILES.fight).
  const FILES = window.DPR_ENGINE_FILES;
  const SCRIPTS = ["data/assumptions.js", "data/spells_generated.js", "day.js", ...FILES.plan, "builds/reference.js", "builds/party.js",
    "data/spell_rows.js", "data/subclasses.js", "builds/classes.js", "builds/subclasses.js", "data/feats.js", "builds/feats.js", "builds/choices.js", "builds/sheets.js", "builds/imported_nat1gaming.js", "builds/imported_treantmonk.js", "builds/imported_d4deepdive.js",
    "builds/custom_library.js", "builds/party_sheets.js", "builds/saved_sheets.js", "sim/assumptions.js", "sim/encounter.js", "sim/enemies.js",
    "sim/spells.js", ...FILES.fight, "sim/scenarios.js"];
  // One core left for the page; at most 8. Timed 6 Nov on 12 logical cores (heatmap / day, seconds):
  // 4 workers 82 / 63, 6 60 / 61, 8 50 / 63, 10 61 / 78: past 8 they compete for the cores.
  // Memory (5 Dec 2026): each worker keeps what it has worked out for every level it has played, about 300-400 MB by the
  // end of a long sweep of a spell-heavy party (the real party, levels 3-20, 8 workers: 3.3 GB in the tab; fresh workers
  // after each saved sweep give it back). So on a PC with less than 8 GB (navigator.deviceMemory, Chromium browsers only,
  // and only on a secure page: a local file, localhost or https, not plain http from another PC; others aren't capped)
  // one worker per 2 GB: 2 workers with 4 GB, 1 with 2 GB.
  const MEM = navigator.deviceMemory;
  let SIZE = Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 1, MEM && MEM < 8 ? Math.floor(MEM / 2) : 8));

  // The engine's version (14 Nov 2026, for saved sweeps: results are only comparable when the same engine made them).
  // A fingerprint of the code and data that decide a fight's result: every script the workers load except the ones
  // that only hold characters (their own change is the party's, which a sweep records apart). It changes whenever
  // any of those files changes, comment or rule, so the same id means the same engine and a different id may not
  // mean different results. The same on the dev server and in the one-file bundle (line endings and the bundle's
  // first line are left out). { id: 8 hex digits, full: 16 }.
  const CHARACTERS = ["builds/party.js", "builds/sheets.js", "builds/imported_nat1gaming.js", "builds/imported_treantmonk.js", "builds/imported_d4deepdive.js", "builds/party_sheets.js", "builds/saved_sheets.js"];
  const fnv = (text, h) => { for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16).padStart(8, "0"); };
  const fingerprint = text => fnv(text, 2166136261) + fnv(text, 3339675911);
  let version = null;
  async function engineVersion() {
    if (!version) {
      const texts = await Promise.all(SCRIPTS.filter(s => !CHARACTERS.includes(s)).map(async src => {
        // The same text wherever it's read from: no carriage returns, the bundle's first line, last line break and escaped </script> undone.
        const t = (await codeOf(src)).split(String.fromCharCode(13)).join("").split("<" + String.fromCharCode(92) + "/script").join("</" + "script");
        const first = "/* " + src + " */" + String.fromCharCode(10);
        return (t.startsWith(first) ? t.slice(first.length) : t).trimEnd();   // the bundle adds a line break after each script
      }));
      const full = fingerprint(texts.join(String.fromCharCode(10, 30, 10)));
      version = { id: full.slice(0, 8), full };
    }
    return version;
  }

  // A script's text: inlined in the one-file bundle (its first line is /* src */), else fetched.
  async function codeOf(src) {
    const inline = [...document.scripts].find(s => !s.src && s.textContent.startsWith(`/* ${src} */`));
    if (inline) return inline.textContent;
    const r = await fetch(src);
    if (!r.ok) throw new Error(`${src}: ${r.status}`);
    return r.text();
  }
  // What a page reads from storage as it loads: the dpr.* keys (saved characters, the day). Not the saved sweeps or parties
  // (7 Dec 2026): no fight reads them, and with them in, a sweep saved by another tab of the one-file bundle (the party page keeps
  // each day it plays) counted as changed data and restarted the workers under a running sweep (Adam: "stuck at 0.0 min").
  const NOT_READ = ["dpr.savedSweeps", "dpr.savedParties"];
  function storage() {
    const out = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith("dpr.") && !NOT_READ.includes(k)) out[k] = localStorage.getItem(k); } } catch (e) { /* blocked: none */ }
    return out;
  }
  // The worker's own code, after the scripts: one task at a time, results cut down to what's shown.
  const MAIN = `
    // What each move did in a fight (package U, U7/U8; Adam, 8 Dec 2026: "what combos and what moves ... were the most impactful"):
    // [column, kind, id, name, seat (-1: not one character), value, count]. Columns: "D" damage (the plan's turns by the turn taken
    // that round, reactions, rescued attacks), "P" protection (HP healed, HP prevented, on the one protected), "C" control (spells
    // and effects landed, by creatures or allies reached), "V" the simulator's choices by its own value (gain). In the fight's window.
    // Protection is credited to whoever gave it (8 Dec 2026: the prevented rows' actor), healing to the healer.
    function movesOf(r) {
      const R = r.cfg.rounds, ids = r.chars.map(c => c.id), who = id => ids.indexOf(id), acc = new Map();
      // on: the one who benefited (package X: protection's and a helper's; -1: none or several), alt: a choice's runner-up [name, value].
      // alt [name, value, own value]: kept from the choice's best cast, so both figures come from the same decision.
      const add = (col, kind, id, name, ci, v, on, alt) => { if (!(Math.abs(v) > 1e-9) || !name) return; const o = on === undefined ? -1 : on, k = col + "|" + name + "|" + ci + "|" + o; const a = acc.get(k) || { col, kind, id, name, ci, v: 0, n: 0, on: o, alt: null }; a.v += v; a.n += 1; if (alt && (!a.alt || alt[2] > a.alt[2])) a.alt = alt; acc.set(k, a); };
      for (const x of r.rows || []) {
        if (x.round > R) continue;
        const m = x.metric, i = m.indexOf(":"), pre = i < 0 ? m : m.slice(0, i), nm = i < 0 ? "" : m.slice(i + 1);
        if (pre === "dealt") { const ci = who(x.actor); if (ci >= 0) add("D", "turn", null, (((r.chars[ci].turns || [])[0] || [])[x.round - 1]) || "Its turn", ci, x.value); }
        else if (pre === "reaction") add("D", "reaction", null, nm, who(x.actor), x.value);
        else if (pre === "rescueAtk") add("D", "rescue", null, nm, who(x.actor), x.value);
        else if (pre === "healed") add("P", "heal", null, nm, who(x.actor), x.value);
        else if (pre === "prevented" && x.value > 0) add("P", "rescue", null, nm, who(x.actor), x.value, who(x.target));   // the actor: who gave it (-1: the party, can't be told)
        else if (pre === "boost") add("B", "boost", null, nm, who(x.actor), x.value, who(x.target));   // package X: a member's effects or buffs making another's turn better
        else if (pre === "effect" || pre === "cast") add("C", pre === "effect" ? "effect" : "spell", null, nm, who(x.actor), x.value);
      }
      // A choice's runner-up: the best other move it weighed, not a version of itself (Infernal Challenge + Silvery Barbs).
      for (const d of r.decisions || []) { const base = String(d.name).split(" + ")[0].split(" (")[0]; const alt = (d.tried || []).filter(x => String(x.name).split(" + ")[0].split(" (")[0] !== base).sort((a, b) => b.gain - a.gain)[0]; add("V", d.kind || "choice", d.spell || null, d.name, r.chars.findIndex(c => c.name === d.caster), d.gain || 0, undefined, alt ? [alt.name, +alt.gain.toFixed(4), +(d.gain || 0).toFixed(4)] : null); }
      // Each member's opening (package X, X1): its first two rounds' planned turns and the damage it dealt in them.
      r.chars.forEach((c, ci) => { const st = ((c.starts || [])[0] || []).map(n => n + " (bonus action)"), t = ((c.turns || [])[0] || []).map((x, k) => (k === 0 && st.length ? st.concat(x).join(" + ") : x)), dealt = [1, 2].map(rd => (r.rows || []).filter(x => x.metric === "dealt" && x.actor === c.id && x.round === rd).reduce((s, x) => s + x.value, 0));
        if (t[0]) add("O", "opening", null, [t[0], t[1] || ""].join(" | "), ci, dealt[0] + dealt[1] || 1e-6); });   // an opening that deals nothing (Command) is still one
      return [...acc.values()].map(a => [a.col, a.kind, a.id, a.name, a.ci, +a.v.toFixed(3), +a.n.toFixed(3), a.on, a.alt]);
    }
    function slim(r) {
      // enemyHpByRound and enemyTurnsLost (the enemy turns the party's conditions took in the window): the Party page's chart (Adam, 5 Dec 2026).
      // strategy (package AG): the adaptive setting a played day's fight was kept at, and what decided it.
      return { removedPct: r.removedPct, clearTime: r.clearTime, totalHp: r.totalHp, enemyHpByRound: r.enemyHpByRound, strategy: r.strategy || null,
        enemyTurnsLost: (r.rows || []).filter(x => x.metric === "turnLost" && x.round <= r.cfg.rounds).reduce((s, x) => s + x.value, 0),
        enemyTurns: (r.rows || []).filter(x => x.metric === "enemyTurn" && x.round <= r.cfg.rounds).reduce((s, x) => s + x.value, 0), encounter: { label: r.encounter.label, roleLabel: r.encounter.roleLabel, flags: r.encounter.flags || [], dmg: r.encounter.dmg || null, spent: r.encounter.spent, budgets: r.encounter.budgets || null, notes: r.encounter.notes || [] },
        cfg: { rounds: r.cfg.rounds, difficulty: r.cfg.difficulty, template: r.cfg.template, dayPos: r.cfg.dayPos },
        // takenBy (package Y, Y5): with named monsters, the damage each member took from each kind of monster (what hits them).
        chars: r.chars.map(c => ({ id: c.id, name: c.name, downByRound: c.downByRound, taken: c.taken,
          takenBy: r.encounter.groups && r.encounter.groups.some(g => g.named) ? (r.rows || []).filter(x => x.metric === "taken" && x.target === c.id && x.round <= r.cfg.rounds).reduce((o, x) => { const g = r.encounter.groups.find(q => String(x.actor).indexOf(q.key + "#") === 0); const k = g ? g.named.n : "other"; o[k] = (o[k] || 0) + x.value; return o; }, {}) : null, hp: c.hp, dealt: c.dealt, dealtPriced: c.dealtPriced, hpLost: c.hpLost,
          healedIn: c.healedIn, healedOut: c.healedOut, turnsLost: c.turnsLostCond, slotsDay: c.slotsDay, slotsChosen: c.slotsChosen, features: c.features,
          turns: (c.turns || [])[0] || [], roles: c.roles || [],   // for the deep dive: the plan's turn each round, and what else it brought
          slotsPlan: Object.entries(c.spend || {}).reduce((s, [k, n]) => s + (/^(slot|pact|extra)\\d$/.test(k) ? n : 0), 0) })),   // for sweeps (compare.html)
        // The rescues used (the builder chart's baseline counts them, 7 Dec 2026): who, what, how many.
        rescues: (r.rescues || []).map(x => ({ holder: x.holder, name: x.name, uses: x.uses })),
        moves: movesOf(r),
        // Pets and summons the creatures went for (package Y, the forecast: a skirmisher takes the lowest AC, often a steed): damage aimed, the chance it's down.
        pets: (r.bodies || []).filter(b => b.aimed > 0.5).map(b => ({ name: b.name, owner: b.owner, aimed: b.aimed, down: Math.max(0, ...(b.downByRound || [0])) })),
        day: r.day ? { startShare: r.day.startShare, hitDice: r.day.hitDice, healSlots: (r.day.drain || []).map(d => Object.values(d.slots || {}).reduce((s, v) => s + v, 0)), healPools: (r.day.drain || []).map(d => d.pools || {}) } : null, initSwap: r.initSwap,
        // The choices made for the characters (the deep dive): who, what, its worth, and the best of what else was tried.
        decisions: (r.decisions || []).map(d => {
          const alt = (d.tried || []).filter(x => x.name !== d.name).sort((a, b) => b.gain - a.gain)[0];
          return Object.assign({ round: d.round, who: d.caster, name: d.name, kind: d.kind, gain: d.gain, on: d.ally || null, next: alt ? { name: alt.name, gain: alt.gain } : null },
            d.blend !== undefined ? { share: d.blend } : {}, d.blendWith ? { blendWith: d.blendWith } : {});   // package AN: a blended turn's share
        }) };
    }
    // A fight's whole result as plain data, for the selected fight's detail (12 Nov 2026): everything the page
    // draws from, without the builds (res.party) and with anything that can't be sent (functions) left out.
    function plain(x, seen) {
      if (typeof x === "function" || typeof x === "symbol") return undefined;
      if (x === null || typeof x !== "object") return x;
      if (seen.has(x)) return undefined;
      seen.add(x);
      let out;
      if (Array.isArray(x)) out = x.map(v => { const y = plain(v, seen); return y === undefined ? null : y; });
      else if (x instanceof Set) out = [...x].map(v => plain(v, seen));
      else { out = {}; for (const k of Object.keys(x)) { const y = plain(x[k], seen); if (y !== undefined) out[k] = y; } }
      seen.delete(x);
      return out;
    }
    const jobs = {};
    self.onmessage = e => {
      const { id, kind, cfg } = e.data;
      try {
        // A job (7 Dec 2026, the builder chart's baseline): cfg.code is a script whose value is a function, made once per
        // worker and kept by cfg.key; it's called with cfg.args and its plain result sent back.
        if (kind === "job") {
          if (!(cfg.key in jobs)) jobs[cfg.key] = (0, eval)(cfg.code);
          postMessage({ id, done: true, out: jobs[cfg.key](cfg.args) });
        } else if (kind === "cell") postMessage({ id, done: true, out: slim(SIM.run(cfg)) });
        else if (kind === "detail") postMessage({ id, done: true, out: plain(Object.assign({}, SIM.run(cfg), { party: null }), new Set()) });
        // The split day: a fight's first pass, and its second pass from that and the fights before it.
        else if (kind === "pass1") postMessage({ id, done: true, out: SIM.firstPassData(cfg) });
        else if (kind === "pass2") {
          const r = SIM.secondPassFrom(cfg.cfg, cfg.data, cfg.ends);
          postMessage({ id, done: true, out: { fight: slim(r.res), end: { hp: r.S.hp.map(h => h.p.slice()), bodyHp: r.S.bodyHp.map(b => (b ? b.p.slice() : null)) } } });
        } else {
          const st = SIM.dayStepper(cfg);
          let r;
          while ((r = st.next())) postMessage({ id, fight: slim(r) });
          postMessage({ id, done: true, out: { anyDown: st.anyDown() } });
        }
      } catch (err) { postMessage({ id, error: String((err && err.stack) || err) }); }
    };`;

  let code = null, failed = false, workers = [], snap = null, nextId = 0;
  const queue = [], tasks = new Map();
  // Loads the scripts once; false if workers can't be made here.
  async function prepare() {
    if (failed) return false;
    try {
      if (!code) code = (await Promise.all(SCRIPTS.map(codeOf))).join("\n;\n");
      return true;
    } catch (e) { failed = true; console.warn("Fights run on the page: worker scripts couldn't be read.", e); return false; }
  }
  function boot(store) {
    const head = `self.window = self;\nconst __store = ${JSON.stringify(store)};\n` +
      `self.localStorage = { getItem: k => (k in __store ? __store[k] : null), setItem: (k, v) => { __store[k] = String(v); }, removeItem: k => { delete __store[k]; }, key: i => Object.keys(__store)[i] || null, get length() { return Object.keys(__store).length; } };\n`;
    const url = URL.createObjectURL(new Blob([head, code, MAIN], { type: "text/javascript" }));
    const made = [];
    for (let i = 0; i < SIZE; i++) {
      const w = new Worker(url);
      w.busy = null;   // messages wait in the worker until its scripts have loaded
      w.onmessage = e => onMessage(w, e.data);
      w.onerror = e => { e.preventDefault(); fail(w, e.message || "worker error"); };
      made.push(w);
    }
    URL.revokeObjectURL(url);
    return made;
  }
  // Fresh workers when the saved data they loaded has changed (a saved character, an edited day).
  // The tasks in hand go to the fresh workers, first in the queue (7 Dec 2026): before, they were dropped and their promises
  // never settled, so a sweep running when a character was saved waited for ever. A day stepper ("day") can't be picked up
  // part way (its fights were already reported), so it fails with a message instead.
  // pin(snapshot) (7 Dec 2026, Adam: "Sweeps pin party"): a sweep plays the saved characters and the day as they were when it started;
  // while pinned, fresh workers load that copy and a save made meanwhile doesn't restart them. unpin() goes back to what's saved.
  let pinned = null;
  function ensure() {
    const s = pinned || storage(), key = JSON.stringify(s);
    if (workers.length && key === snap) return;
    const inHand = [...tasks.values()].filter(t => !queue.includes(t));
    for (const w of workers) w.terminate();
    for (const t of inHand.reverse()) {
      if (t.kind === "day") { tasks.delete(t.id); settled(); t.reject(new Error("the saved characters or the day changed while it played; run it again")); }
      else { t.on = null; queue.unshift(t); }
    }
    snap = key;
    workers = boot(s);
  }
  // Progress for the pages' progress panel (Adam, 5 Dec 2026, P3/C13): tasks planned and done since the pool was last idle.
  // A day's second passes are planned when the day starts, so the count doesn't jump back as they're queued.
  const prog = { planned: 0, done: 0 }, listeners = [];
  const tell = () => { for (const f of listeners) try { f({ planned: prog.planned, done: prog.done }); } catch (e) { /* a page's listener */ } };
  function settled() { prog.done++; if (prog.done >= prog.planned) { prog.planned = prog.done = 0; } tell(); }
  function onMessage(w, m) {
    const t = tasks.get(m.id);
    if (!t) return;
    if (m.error) { tasks.delete(m.id); w.busy = null; settled(); t.reject(new Error(m.error)); pump(); return; }
    if (m.fight && t.onFight) t.onFight(m.fight);
    if (m.done) { tasks.delete(m.id); w.busy = null; settled(); t.resolve(m.out); pump(); }
  }
  // A worker that fails to load means workers don't work here: the rest falls back to the page.
  function fail(w, msg) {
    console.warn("Fights run on the page: a worker failed.", msg);
    failed = true;
    for (const t of tasks.values()) t.reject(new Error(msg));
    tasks.clear(); queue.length = 0;
    stop();
  }
  function progress(f) { listeners.push(f); }
  // A free worker takes the first task kept for it (t.on: a day's second pass, which goes back to the worker that
  // played its first pass, 4 Dec 2026), else the first task kept for no worker. A task kept for a worker that's gone
  // (fresh workers since) is anyone's.
  function pump() {
    for (const w of workers) {
      if (w.busy !== null || !queue.length) continue;
      let i = queue.findIndex(t => t.on === w);
      if (i < 0) i = queue.findIndex(t => !t.on || !workers.includes(t.on));
      if (i < 0) continue;
      const t = queue.splice(i, 1)[0];
      w.busy = t.id; t.sent = Date.now(); t.w = workers.indexOf(w);
      if (t.ran) t.ran(w);
      w.postMessage({ id: t.id, kind: t.kind, cfg: t.cfg });
    }
  }
  // Runs a fight ("cell": SIM.run, cut down to what the heatmap shows; "detail": SIM.run, the whole result
  // as plain data) or the day ("day": SIM.dayStepper, onFight after each fight).
  // first: ahead of what's queued (the day's second passes, so the day isn't held up by the heatmap).
  // keep (for runDay): { on: the worker to run it on, ran(worker): told which worker took it }.
  function run(kind, cfg, onFight, first, keep = {}) {
    return new Promise((resolve, reject) => {
      ensure();   // before queueing: fresh workers drop what was in hand
      // A copy, so a later change to the page's settings doesn't reach a queued task.
      const copy = typeof structuredClone === "function" ? structuredClone(cfg) : JSON.parse(JSON.stringify(cfg));
      const t = { id: ++nextId, kind, cfg: copy, onFight, resolve, reject, on: keep.on || null, ran: keep.ran || null };
      if (!keep.planned) prog.planned++;
      tell();
      tasks.set(t.id, t);
      if (first) queue.unshift(t); else queue.push(t);
      pump();
    });
  }
  // The played day, split (6 Nov 2026): every fight's first pass at once, then the second passes in
  // order, each from what the one before it left; the same result as SIM.dayStepper in one worker.
  // Each second pass runs on the worker that played its first pass (4 Dec 2026): that worker has already priced
  // the fight's plans (the price cache is per worker), which is most of a fight's time; on another worker a
  // second pass took 16 s instead of 2 at level 8 and 58 instead of 3 at level 16. The results are the same.
  // onFight(fight) after each fight; resolves to { anyDown }. With interactions off a fight is one
  // pass, so the day runs whole in one worker.
  // day (optional): the day's fights with other enemies than the saved day's (a sweep against hordes only); its
  // fights and rests must be the saved day's, which the workers read for everything else.
  async function runDay(cfg, onFight, day) {
    if (cfg.interactions === false) return run("day", cfg, onFight);
    const theDay = day || window.DPR_DAY.current();
    // Package AG (AG9): with no fixed "Choices favour", each fight at each of the adaptive settings, the best kept (SIM.pickStrategy).
    const settings = SIM.adaptiveSettings(cfg) || [null], k = settings.length;
    const n = theDay.fights.length, cfgs = Array.from({ length: n }, (_, f) => settings.map(v => SIM.dayFightCfg(v === null ? cfg : Object.assign({}, cfg, { choiceWeights: SIM.favourWeights(v) }), f, theDay)));
    const by = cfgs.map(() => []);
    const first = cfgs.map((cs, f) => cs.map((c, j) => run("pass1", c, null, false, { ran: w => { by[f][j] = w; } })));
    prog.planned += n * k; tell();   // the second passes, counted now (after the first run, which may have started fresh workers)
    const ends = [], fights = [];
    for (let f = 0; f < n; f++) {
      const tries = await Promise.all(cfgs[f].map(async (c, j) => {
        const data = await first[f][j];
        return run("pass2", { cfg: c, data, ends: ends.slice() }, null, true, { on: by[f][j], planned: true });
      }));
      let r = tries[0];
      if (k > 1) {
        const pick = SIM.pickStrategy(tries.map((t, j) => ({ favour: settings[j], res: t.fight })));
        r = tries[pick.i];
        r.fight.strategy = { favour: pick.favour, key: pick.key, margin: pick.margin, runnerUp: pick.runnerUp, all: pick.all };
      }
      ends.push(r.end); fights.push(r.fight);
      if (onFight) onFight(r.fight);
    }
    return { anyDown: SIM.dayAnyDown(fights) };
  }
  // Drops all work in hand (a new Run, or settings changed): its promises never settle.
  function stop() {
    for (const w of workers) w.terminate();
    workers = []; snap = null; queue.length = 0; tasks.clear();
    prog.planned = prog.done = 0; tell();
  }
  // setSize(n): for timing; takes effect with the next fresh workers.
  // busy(): work queued or in hand (the one-file bundle doesn't reload a tab while its page is working, 7 Dec 2026).
  // inHand() (13 Dec 2026, the matrix's stalled pages): the tasks the workers have, oldest first, with how long each has had it;
  // taskCfg(id): a task's own settings, to play it again on its own.
  const inHand = () => [...tasks.values()].filter(t => t.sent && !queue.includes(t)).map(t => ({ id: t.id, kind: t.kind, w: t.w, ms: Date.now() - t.sent })).sort((x, y) => y.ms - x.ms);
  const taskCfg = id => (tasks.get(id) || {}).cfg;
  return { prepare, run, runDay, stop, progress, engineVersion, fingerprint, inHand, taskCfg, ok: () => !failed, busy: () => tasks.size > 0 || queue.length > 0,
    snapshot: storage, pin: s => { pinned = s; }, unpin: () => { pinned = null; }, get pinned() { return pinned; }, get size() { return SIZE; }, setSize: n => { SIZE = Math.max(1, n); stop(); } };
})();
