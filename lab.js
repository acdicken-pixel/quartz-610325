// The Party lab (package AA; Adam, 9 Dec 2026: "We should start on the party build lab"; imports/AA_PARTY_LAB_RULINGS.md).
// Variants (L1-L5): the party with one change, played at chosen levels against the party as it is, kept as sweeps.
// What's missing (M1-M7): the party's weak spots in a fight (the party chart against the yardstick) and outside one (skills, senses,
// emergency answers), then each guide build tried as one more member (or in place of each member of a party of six), and three picks.
"use strict";
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const P = window.DPR_PARTY_PROFILE, K = window.DPR_SKILL_SCORE, REC = window.DPR_SWEEP_RECORD;
  const build = id => DPR_BUILDS.find(b => b.id === id), nameOf = id => (build(id) || { name: id }).name;
  // A party sheet's own name ("Jarrod: Champion dip"): its short name only tells it apart within the seat ("Plan", "Bard path").
  const shortOf = id => { const b = build(id); return !b ? id : /^party-/.test(id) ? b.name : b.short || b.name.replace(/\s*\((Nat 1 Gaming|sheet)\)/, ""); };
  // A member by seat: its seat number too when the party has that build twice (9 Dec 2026: three of one Fighter).
  const memberOf = (seats, s, name = shortOf) => name(seats[s]) + (seats.filter(x => x === seats[s]).length > 1 ? ` (seat ${s + 1})` : "");
  const REAL = () => SIM.SEATS.slice(0, 5).map(s => s.options[0]);
  const LC = window.DPR_LAB_CORE, VIEW = "dpr.labView", MAX = SIM.SEATS.length;
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") || d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };
  let view = LC.tidy(read(VIEW, {}), MAX);
  let busy = false;   // one run at a time: both tools share the workers and the progress dock
  const keep = () => write(VIEW, view);
  const COMBAT = P.AXES.filter(a => a.group === "combat"), ALLAX = P.AXES;
  const sign = v => (v > 0 ? `+${v}` : `${v}`);
  const pct = x => `${(100 * x) < 10 ? Math.round(1000 * x) / 10 : Math.round(100 * x)}%`;
  // Rounds to clear, base → this; a fight not won in the day's rounds counts 10 (the party chart), so those are named.
  const notWon = x => x.fights.filter(f => !Number.isFinite(f.clearTime)).length;
  const clearTxt = (b, d) => `rounds to clear ${b.combat.kill.toFixed(1)} → ${d.combat.kill.toFixed(1)}`
    + (notWon(b) || notWon(d) ? `, fights not won within ${(d.fights[0].cfg || {}).rounds || "the"} rounds ${notWon(b)} of ${b.fights.length} → ${notWon(d)} of ${d.fights.length}` : "");

  // ---------- the party ----------
  function partyOf() {
    if (view.party === "real") return { name: "The real party", seats: REAL(), support: {}, spells: {} };
    const p = DPR_PARTIES.list().find(x => x.id === view.party);
    if (!p) { view.party = "real"; return partyOf(); }
    const r = DPR_PARTIES.resolve(p, SIM.SEATS.slice(0, p.seats.length));
    return { name: p.name, seats: r.seats, support: r.support, spells: r.spells };
  }
  // Builds offered for a variant: the party's sheets, saved characters, the guide builds, the yardstick, the feat templates.
  const GROUPS = [["Party sheets", /^party-/], ["Saved characters", /^saved-/], ["Guide builds (Nat 1 Gaming)", /^n1g-/], ["Yardstick", /^yard-/], ["Templates", /^tpl-/]];
  const buildOptions = sel => GROUPS.map(([g, re]) => {
    const bs = DPR_BUILDS.filter(b => re.test(b.id) && !b.hidden);
    return bs.length ? `<optgroup label="${esc(g)}">${bs.map(b => `<option value="${esc(b.id)}"${b.id === sel ? " selected" : ""}>${esc(b.name)}</option>`).join("")}</optgroup>` : "";
  }).join("");
  // A variant's member is a seat of this party (a saved party can shrink, or go, while the lab remembers a seat).
  const fit = pt => view.variants.forEach(v => { if (v.seat >= pt.seats.length) v.seat = 0; });
  function renderParty() {
    const ps = DPR_PARTIES.list(), pt = partyOf();
    fit(pt);
    $("party").innerHTML = `<option value="real">The real party</option>` + ps.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("");
    $("party").value = view.party;
    $("members").textContent = pt.seats.map(nameOf).join(" · ");
    $("mLevel").innerHTML = Array.from({ length: 20 }, (_, i) => `<option value="${i + 1}"${i + 1 === view.mLevel ? " selected" : ""}>${i + 1}</option>`).join("");
    $("mSaved").checked = !!view.mSaved; $("vLevels").value = view.vLevels;
    renderVariants();
    if (typeof renderAdvisor === "function") renderAdvisor();
  }
  function renderVariants() {
    const pt = partyOf();
    $("variants").innerHTML = view.variants.map((v, i) => {
      const seatSel = `<select data-i="${i}" data-k="seat">${pt.seats.map((id, s) => `<option value="${s}"${s === v.seat ? " selected" : ""}>${esc(memberOf(pt.seats, s, nameOf))}</option>`).join("")}</select>`;
      const withSel = `<select data-i="${i}" data-k="with"><option value="">— pick a build —</option>${buildOptions(v.with)}</select>`;
      return `<div class="vrow"><select data-i="${i}" data-k="kind">${[["swap", "Swap"], ["add", "Add"], ["remove", "Take out"]].map(([k, n]) => `<option value="${k}"${k === v.kind ? " selected" : ""}>${n}</option>`).join("")}</select>
        ${v.kind !== "add" ? seatSel : ""}${v.kind === "swap" ? " for " : ""}${v.kind !== "remove" ? withSel : ""}<button class="small" data-del="${i}">Remove</button></div>`;
    }).join("") || `<p class="muted">No variants: press "Add a variant".</p>`;
  }
  $("party").addEventListener("change", () => { view.party = $("party").value; view.variants.forEach(v => { v.seat = 0; }); keep(); renderParty(); });
  $("addVariant").addEventListener("click", () => { view.variants.push({ kind: "swap", seat: 0, with: "" }); keep(); renderVariants(); });
  $("variants").addEventListener("change", e => { const i = e.target.dataset.i, k = e.target.dataset.k; if (i === undefined) return; view.variants[i][k] = k === "seat" ? Number(e.target.value) : e.target.value; keep(); renderVariants(); });
  $("variants").addEventListener("click", e => { const i = e.target.dataset.del; if (i !== undefined) { view.variants.splice(Number(i), 1); keep(); renderVariants(); } });
  $("vLevels").addEventListener("change", () => { view.vLevels = $("vLevels").value; keep(); });
  $("mLevel").addEventListener("change", () => { view.mLevel = Number($("mLevel").value); keep(); });
  $("mSaved").addEventListener("change", () => { view.mSaved = $("mSaved").checked; keep(); });

  // ---------- playing days (M7: kept for this visit) ----------
  const days = new Map();
  // sheets (the level-up advisor): trial sheets in the party, built for this run only (cfg.sheets); their ids carry their fingerprint.
  function playDay(seats, support, spells, L, sheets) {
    const cfg = Object.assign(REC.sweepCfg(seats, L, support || {}, spells || {}), sheets && sheets.length ? { sheets } : {});
    const key = JSON.stringify([Object.assign({}, cfg, { sheets: (sheets || []).map(x => x.id) }), DPR_DAY.sig()]);
    if (!days.has(key)) {
      const fights = [];
      days.set(key, SIM_POOL.runDay(cfg, f => fights.push(f)).then(out => ({ seats, support, spells, L, fights, anyDown: out.anyDown, combat: P.combat(fights, out.anyDown) }))
        .catch(e => { days.delete(key); throw e; }));
    }
    return days.get(key);
  }
  const sheetsOf = seats => seats.map(id => build(id).sheet);
  // A variant applied: the seats, and the support and spell choices of the members still there.
  function applied(pt, v) {
    const seats = pt.seats.slice();
    if (v.kind === "swap") seats[v.seat] = v.with; else if (v.kind === "add") seats.push(v.with); else seats.splice(v.seat, 1);
    const only = m => Object.fromEntries(Object.entries(m || {}).filter(([id]) => seats.includes(id)));
    return { seats, support: only(pt.support), spells: only(pt.spells) };
  }
  const labelOf = (pt, v) => (v.kind === "swap" ? `${memberOf(pt.seats, v.seat)} → ${shortOf(v.with)}` : v.kind === "add" ? `+ ${shortOf(v.with)}` : `without ${memberOf(pt.seats, v.seat)}`);
  const why = (pt, v) => LC.why(pt.seats, v, { min: SIM.MIN_SEATS, max: MAX, has: id => !!build(id) });
  function lock(on) { busy = on; ["runVariants", "runMissing", "runAdvisor", "runAdvisorAll"].forEach(id => { $(id).disabled = on; }); }
  async function withProgress(title, jobs, status) {
    let done = 0;
    const t0 = performance.now();
    // Time left, from the pace so far (a party of six tries 6 × 30 days, many minutes).
    const left = () => { if (!done || done >= jobs.length) return ""; const m = (performance.now() - t0) / done * (jobs.length - done) / 60000; return m < 1 ? ", under a minute left" : `, about ${Math.round(m)} min left`; };
    const tick = () => { DPR_DOCK.set({ title, value: done, max: jobs.length, text: `${done} of ${jobs.length} days` }); $(status).textContent = `${done} of ${jobs.length} days played${left()}…`; };
    tick();
    try { return await Promise.all(jobs.map(p => p.then(x => { done++; tick(); return x; }))); } finally { DPR_DOCK.set(null); }
  }

  // ---------- variants (L1-L5) ----------
  $("runVariants").addEventListener("click", async () => {
    if (busy) { $("vStatus").textContent = "Another run is going: wait for it to finish."; return; }
    const pt = partyOf(), { Ls, bad } = LC.levelsOf(view.vLevels);
    fit(pt);
    // Each variant once; the ones that can't be played are named, with why.
    const vs = [], skipped = [], seen = new Set();
    view.variants.forEach((v, i) => {
      const w = why(pt, v), key = `${v.kind}|${v.kind === "add" ? "" : v.seat}|${v.kind === "remove" ? "" : v.with}`;
      if (w) skipped.push(`variant ${i + 1}: ${w}`); else if (seen.has(key)) skipped.push(`variant ${i + 1}: the same as an earlier one`); else { seen.add(key); vs.push(v); }
    });
    const notes = [bad.length ? `levels ignored (whole numbers 1 to 20): ${bad.join(", ")}` : "", ...skipped].filter(Boolean);
    const noteText = notes.length ? ` Not played: ${notes.join("; ")}.` : "";
    if (!vs.length || !Ls.length) { $("vStatus").textContent = (!Ls.length ? "Give at least one level (1 to 20)." : !view.variants.length ? "Add a variant first." : "No variant can be played.") + noteText; return; }
    lock(true);
    $("vOut").innerHTML = "";
    if (!(await SIM_POOL.prepare())) { lock(false); $("vStatus").textContent = "Background workers can't start in this browser."; return; }
    const t0 = performance.now(), engine = await SIM_POOL.engineVersion();
    try {
      const jobs = [];
      for (const L of Ls) { jobs.push(playDay(pt.seats, pt.support, pt.spells, L)); for (const v of vs) { const a = applied(pt, v); jobs.push(playDay(a.seats, a.support, a.spells, L)); } }
      const res = await withProgress("Party lab: variants", jobs, "vStatus");
      const at = (L, k) => res[Ls.indexOf(L) * (vs.length + 1) + k];
      let html = "", saved = 0;
      for (const L of Ls) {
        const base = at(L, 0), skB = K.party(sheetsOf(pt.seats), L);
        const rows = vs.map((v, j) => {
          const d = at(L, j + 1), sk = K.party(sheetsOf(d.seats), L), axes = P.score(d.combat, base.combat, sk, skB, "the party as it is");
          const kept = REC.saveFromLab({ name: `${pt.name}: ${labelOf(pt, v)}`, seats: d.seats, support: d.support, spells: d.spells, level: L, fights: d.fights, anyDown: d.anyDown, engine });
          if (kept && !(kept.errors || []).length) saved++;
          // Combat measures past the chart's ends too (P.change); the areas outside a fight as the chart has them.
          const raw = P.change(d.combat, base.combat), ch = axes.map(a => (a.group === "combat" && raw[a.id] !== null ? Math.round(raw[a.id]) : a.score === null ? null : a.score - 50)), best = axes.map((a, k) => [ch[k], a]).filter(x => x[0] !== null).sort((x, y) => y[0] - x[0]);
          const up = best.filter(x => x[0] >= 5).slice(0, 2), down = best.filter(x => x[0] <= -5).slice(-2).reverse();
          const words = `${esc(labelOf(pt, v))}: ${up.length ? `better ${up.map(x => `${x[1].name} ${sign(x[0])}`).join(", ")}` : "no clear gain"}${down.length ? `; worse ${down.map(x => `${x[1].name} ${sign(x[0])}`).join(", ")}` : ""}`
            + ` (down at some point ${pct(base.combat.survival)} → ${pct(d.combat.survival)}; ${clearTxt(base, d)}).`;
          return { v, ch, words };
        });
        html += `<h3>Level ${L}</h3><ul>${rows.map(r => `<li>${r.words}</li>`).join("")}</ul><div class="wrap"><table><tr><th class="l">Variant</th>${ALLAX.map(a => `<th title="${esc(a.hint)}">${esc(a.name)}</th>`).join("")}</tr>`
          + rows.map(r => `<tr><td class="l">${esc(labelOf(pt, r.v))}</td>${r.ch.map(c => `<td class="num ${c > 0 ? "pos" : c < 0 ? "neg" : ""}">${c === null ? "—" : sign(c)}</td>`).join("")}</tr>`).join("") + `</table></div>`;
      }
      const sized = vs.some(v => v.kind !== "swap") ? " A member added or taken out changes the day too: its enemies are built for the party's size, so a smaller party meets fewer, and fewer members can be down." : "";
      $("vOut").innerHTML = `<p class="muted">Each figure is the change from the party as it is, on the party chart's scale (each doubling of what's good, or halving of what's bad, +25; combat measures aren't held to ±50 here).${sized}</p>` + html;
      $("vStatus").textContent = `Done in ${((performance.now() - t0) / 60000).toFixed(1)} min; ${saved} kept as ${saved === 1 ? "a sweep" : "sweeps"} for the Compare page.${noteText}`;
    } catch (e) { $("vStatus").textContent = `Failed: ${e.message || e}`; } finally { lock(false); }
  });

  // ---------- what's missing (M1-M7) ----------
  const STATUS = LC.STATUS, closes = LC.closes;
  const chip = st => `<span class="st ${st}">${STATUS[st]}</span>`;
  const said = x => `${esc(x.what)} (${esc(x.from)} → ${esc(x.to)})`;
  $("runMissing").addEventListener("click", async () => {
    if (busy) { $("mStatus").textContent = "Another run is going: wait for it to finish."; return; }
    const pt = partyOf(), L = view.mLevel, six = pt.seats.length >= MAX;
    const cands = DPR_BUILDS.filter(b => !b.hidden && (/^n1g-/.test(b.id) || (view.mSaved && /^saved-/.test(b.id))) && !pt.seats.includes(b.id)).map(b => b.id);
    const yard = (DPR_CALIBRATION.PARTIES.yardstick || {}).seats || [];
    if (!cands.length) { $("mStatus").textContent = "No build to try: every candidate is in the party already."; return; }
    // M1, M5: each candidate added (or, for a party of six, in place of each member).
    const tries = six ? cands.flatMap(c => pt.seats.map((_, s) => ({ c, seat: s }))) : cands.map(c => ({ c, seat: -1 }));
    const seatsOf = t => { const s = pt.seats.slice(); if (t.seat >= 0) s[t.seat] = t.c; else s.push(t.c); return s; };
    lock(true);
    $("mOut").innerHTML = "";
    if (!(await SIM_POOL.prepare())) { lock(false); $("mStatus").textContent = "Background workers can't start in this browser."; return; }
    const t0 = performance.now();
    try {
      const jobs = [playDay(pt.seats, pt.support, pt.spells, L), playDay(yard, {}, {}, L)].concat(tries.map(t => { const s = seatsOf(t); return playDay(s, pt.support, pt.spells, L); }));
      const [base, yd, ...got] = await withProgress("Party lab: what's missing", jobs, "mStatus");
      const sheets = sheetsOf(pt.seats), skB = K.party(sheets, L), g0 = K.gaps(sheets, L);
      const baseAxes = P.score(base.combat, yd.combat, K.partyScore(sheets, L));
      const weak = baseAxes.filter(a => a.group === "combat" && a.score !== null).sort((a, b) => a.score - b.score);
      // Each try against the party (50 = no change), then against the average try (M1).
      const rows = tries.map((t, k) => {
        const d = got[k], seats = seatsOf(t), axes = P.score(d.combat, base.combat, K.party(sheetsOf(seats), L), skB, "the party");
        const raw = P.change(d.combat, base.combat);   // past the chart's ends: a weak party's partners don't all read +50
        return { t, seats, axes: Object.fromEntries(axes.map(a => [a.id, a.group === "combat" && raw[a.id] !== null ? raw[a.id] : a.score === null ? 0 : a.score - 50])), closes: closes(g0, K.gaps(sheetsOf(seats), L)), d };
      });
      const avg = Object.fromEntries(COMBAT.map(a => [a.id, rows.reduce((s, r) => s + r.axes[a.id], 0) / Math.max(1, rows.length)]));
      rows.forEach(r => {
        r.rel = Object.fromEntries(COMBAT.map(a => [a.id, r.axes[a.id] - avg[a.id]]));
        r.combat = COMBAT.reduce((s, a) => s + r.rel[a.id], 0) / COMBAT.length;
        r.outside = r.closes.reduce((s, x) => s + x.w, 0);
      });
      // Per candidate, its best seat (a party of six).
      const byC = new Map();
      for (const r of rows) { const had = byC.get(r.t.c); if (!had || r.combat + r.outside / 4 > had.combat + had.outside / 4) byC.set(r.t.c, r); }
      const list = [...byC.values()];
      const sd = xs => { const m = xs.reduce((s, x) => s + x, 0) / xs.length; return Math.sqrt(xs.reduce((s, x) => s + (x - m) * (x - m), 0) / xs.length) || 1; };
      const sdC = sd(list.map(r => r.combat)), sdO = sd(list.map(r => r.outside));
      list.forEach(r => { r.all = r.combat / sdC + r.outside / sdO; });
      // M3: three different builds, each for a different kind of gap.
      // Each pick a class the picks before it aren't (9 Dec 2026: a melee party at 20 got three Clerics), when one is left.
      const weakAx = weak[0], picks = [], taken = new Set(), classes = new Set(), clsOf = id => LC.mainClass((build(id) || {}).sheet, L);
      const pick = (key, why) => {
        const left = list.filter(x => !taken.has(x.t.c)), fresh = left.filter(x => !classes.has(clsOf(x.t.c)));
        const r = (fresh.length ? fresh : left).sort((a, b) => key(b) - key(a))[0];
        if (r) { taken.add(r.t.c); classes.add(clsOf(r.t.c)); picks.push({ r, why }); }
      };
      // The first pick: the most on the party's lowest combat measure; when no build moves it much (3 points over the average), the most in a fight overall.
      const lowName = weakAx && (weakAx.score < 50 ? `the party's weakest spot in a fight, ${weakAx.name}` : `the party's lowest measure in a fight, ${weakAx.name} (still at or above the yardstick)`);
      if (weakAx && Math.max(...list.map(r => r.rel[weakAx.id])) >= 3) pick(r => r.rel[weakAx.id], lowName);
      else pick(r => r.combat, weakAx ? `the most help in a fight (no build moves ${weakAx.name}, the party's lowest measure, by much)` : "the most help in a fight");
      if (picks[0] && weakAx && picks[0].why === lowName) picks[0].focus = weakAx;
      pick(r => r.outside + r.combat / 100, list.some(r => !taken.has(r.t.c) && r.outside > 0) ? "the most gaps closed outside a fight" : "outside a fight, though no build left closes a gap there");
      pick(r => r.all, "the best all-round");
      const reasons = (r, focus) => {
        // The measure it was picked for comes first, then its other best.
        const top = COMBAT.map(a => [r.rel[a.id], a]).sort((x, y) => (focus && y[1] === focus) - (focus && x[1] === focus) || y[0] - x[0]).filter(x => x[0] >= 3).slice(0, 2);
        const cl = r.closes.filter(x => x.w > 0).sort((a, b) => b.w - a.w).slice(0, 5), lost = r.closes.filter(x => x.w < 0).sort((a, b) => a.w - b.w);
        return [top.length ? `in a fight: ${top.map(x => `${x[1].name} ${sign(Math.round(x[0]))} over the average build tried`).join(", ")}` : "in a fight: about the average build tried",
          (cl.length ? `outside one: ${cl.map(said).join(", ")}` : "outside one: no gap closed") + (lost.length ? `; but loses ${lost.map(said).join(", ")}` : ""),
          `down at some point ${pct(base.combat.survival)} → ${pct(r.d.combat.survival)}, ${clearTxt(base, r.d)}`];
      };
      // The gaps.
      const combatGaps = weak.filter(a => a.score < 50);
      const skillsOut = g0.skills.filter(s => s.status !== "covered");
      const sizeNote = pt.seats.length !== yard.length ? `<p class="muted">The yardstick is a party of ${yard.length}; this one has ${pt.seats.length}. Each meets a day built for its size, but the same budget per member isn't the same danger at every size (${pt.seats.length < yard.length ? "a small party meets a few big monsters and has no one to cover for it" : "a big party has more members who can be down"}), so part of each gap below is the size alone. The three builds are set against each other, so they aren't.</p>` : "";
      let html = `<h3>In a fight (against the yardstick party at level ${L})</h3>` + sizeNote + (combatGaps.length ? `<ul>${combatGaps.map(a => `<li><b>${esc(a.name)}</b> ${a.score}: ${esc(a.metric)}</li>`).join("")}</ul>` : `<p>At or above the yardstick on every combat measure.</p>`);
      html += `<h3>Outside a fight</h3><ul>`
        + (skillsOut.length ? `<li>Skills: ${skillsOut.map(s => `${esc(s.name)}${chip(s.status)}`).join(" · ")}</li>` : `<li>Every skill has two proficient members or more.</li>`)
        + `<li>Emergency answers: ${g0.answers.filter(a => a.status !== "notYet").map(a => `${esc(a.name)}${chip(a.status)}`).join(" · ") || "none yet at this level"}`
        + `${g0.answers.some(a => a.status === "notYet") ? ` <span class="muted">(not yet at level ${L}, for anyone: ${g0.answers.filter(a => a.status === "notYet").map(a => esc(a.name)).join(", ")})</span>` : ""}</li>`
        + `<li>Stealth (the worst member counts): ${pct(g0.stealth)} against the usual DC${g0.noDarkvision.length ? `; no darkvision: ${g0.noDarkvision.map(i => esc(memberOf(pt.seats, i))).join(", ")}` : "; everyone has darkvision"}${g0.fly ? "" : "; nobody flies"}${g0.thieves ? "" : "; no thieves' tools"}.</li></ul>`;
      html += `<h3>Three builds to round out the party${six ? " (in place of a member: the party has six)" : " (as one more member)"}</h3><p class="muted">Each a different class where one is left, so the three are real choices.</p>`
        + picks.map(({ r, why, focus }, k) => `<div class="rec"><h4>${k + 1}. ${esc(nameOf(r.t.c))}${r.t.seat >= 0 ? `, in place of ${esc(memberOf(pt.seats, r.t.seat))}` : ""}</h4><div class="muted">For ${esc(why)}.</div><ul>${reasons(r, focus).map(x => `<li>${x}</li>`).join("")}</ul></div>`).join("");
      const top = list.slice().sort((a, b) => b.all - a.all).slice(0, 15);
      html += `<details><summary class="sub">Every build tried (the best 15 all-round)</summary><div class="wrap"><table><tr><th class="l">Build</th>${COMBAT.map(a => `<th title="${esc(a.hint)}">${esc(a.name)}</th>`).join("")}<th class="l">Closes outside a fight</th></tr>`
        + top.map(r => `<tr><td class="l">${esc(shortOf(r.t.c))}${r.t.seat >= 0 ? ` <span class="muted">for ${esc(memberOf(pt.seats, r.t.seat))}</span>` : ""}</td>${COMBAT.map(a => { const v = Math.round(r.rel[a.id]); return `<td class="num ${v > 0 ? "pos" : v < 0 ? "neg" : ""}">${sign(v)}</td>`; }).join("")}<td class="l w">${[r.closes.filter(x => x.w > 0).map(x => esc(x.what)).join(", "), r.closes.some(x => x.w < 0) ? `<span class="muted">loses ${r.closes.filter(x => x.w < 0).map(x => esc(x.what)).join(", ")}</span>` : ""].filter(Boolean).join("; ") || "—"}</td></tr>`).join("")
        + `</table></div><p class="muted">Combat figures: against the average build tried, on the party chart's scale (not held to ±50).</p></details>`;
      $("mOut").innerHTML = html;
      $("mStatus").textContent = `Done in ${((performance.now() - t0) / 60000).toFixed(1)} min: ${tries.length} parties tried at level ${L}.`;
    } catch (e) { $("mStatus").textContent = `Failed: ${e.message || e}`; } finally { lock(false); }
  });

  // ---------- the level-up advisor (package AB; imports/AB_LEVEL_UP_ADVISOR_RULINGS.md) ----------
  // The party score adds the outcomes only (Adam, 10 Dec 2026: "A", after the measures were broken down): Survival, Kill speed and Staying
  // power. Turns denied and Toughness are how a party gets there, shown but not added: across 944 options in the consensus test, adding
  // them turned 32 verdicts, nearly all where Turns denied rose because a weaker member made fights longer (Poisoner on a Barbarian).
  // Package AG (AG7, 12 Dec 2026; Adam: "skew towards damage unless it results in party members getting downed"): Staying power (HP going
  // into the last fight) is shown but no longer added: it counted HP with no downs behind them, and read huge swings off small HP changes.
  // Package AH (14 Dec 2026; Adam: "we're weighting individual party member damage too low"): the party score is S + K + D. S counts
  // the change in the chance anyone is down, in percentage points, only past a dead zone (AH.dz points), at AH.sp a point; K is kill
  // speed as before; D is the member's own damage change against the party's average per member, in percent, at AH.od a percent.
  const AH = { dz: 2, sp: 5, od: 1 };
  const ahParts = raw => {
    // Package AK (AK1, 16 Dec 2026): own damage before the cap at a target's HP left (each turn's priced damage), against the party's own
    // uncapped damage per member: going first among the party or finishing wounded enemies no longer moves it.
    const own = raw.priced || raw.dealt, party = raw.partyPriced || raw.party;
    const db = 100 * (raw.surv[0] - raw.surv[1]), avg = party[0] / raw.n;
    return { S: Math.sign(db) * Math.max(0, Math.abs(db) - AH.dz) * AH.sp, D: avg > 0 ? AH.od * 100 * (own[1] - own[0]) / avg : 0 };
  };
  const LU = window.DPR_LEVELUP, KINDS_U = [["class", "The class taken"], ["subclass", "Subclass"], ["asi", "Ability scores and feats"], ["choice", "Features chosen"], ["spell", "New spells"], ["weapon", "Weapons"]];
  // Seconds a trial day takes, roughly, with 8 workers in a hidden tab (measured 9 Dec 2026: about 6.5 s at 10 for five members; a trial
  // is a new build, so the workers price all its moves afresh).
  const daySecs = (L, n) => (1 + 0.55 * L) * Math.max(1, n) / 5;
  const sheetOf = id => (build(id) || {}).sheet || null;
  function advisorOptions(pt, s, L, X) {
    const sh = sheetOf(pt.seats[s]);
    return sh ? LU.options(sh, L, { dips: view.uDips, weapons: view.uWeapons, guides: view.uGuides, noItems: view.uNoItems, upTo: Math.min(20, L + X) }) : null;
  }
  function renderAdvisor() {
    const pt = partyOf();
    // A member with no sheet (a hand-written build) can't be levelled: the first that can is picked instead.
    if (view.uMember >= pt.seats.length || !sheetOf(pt.seats[view.uMember])) { const k = pt.seats.findIndex(id => sheetOf(id)); view.uMember = k < 0 ? 0 : k; }
    $("uMember").innerHTML = pt.seats.map((id, s) => `<option value="${s}"${s === view.uMember ? " selected" : ""}${sheetOf(id) ? "" : " disabled"}>${esc(memberOf(pt.seats, s, nameOf))}${sheetOf(id) ? "" : " (no sheet)"}</option>`).join("");
    $("uLevel").innerHTML = Array.from({ length: 19 }, (_, i) => i + 2).map(L => `<option value="${L}"${L === view.uLevel ? " selected" : ""}>${L}</option>`).join("");
    const most = 20 - view.uLevel;
    if (view.uOn > most) view.uOn = most;
    $("uOn").innerHTML = Array.from({ length: most + 1 }, (_, x) => `<option value="${x}"${x === view.uOn ? " selected" : ""}>${x ? `${x} level${x > 1 ? "s" : ""} on (level ${view.uLevel + x})` : "the new level only"}</option>`).join("");
    $("uDips").checked = view.uDips; $("uWeapons").checked = view.uWeapons; $("uGuides").checked = view.uGuides; $("uNoItems").checked = view.uNoItems;
    estimate();
  }
  // What a run would take, before it starts (Adam: "a warning if it goes too far").
  function estimate(all) {
    const pt = partyOf(), L = view.uLevel, X = view.uOn, who = all ? pt.seats.map((_, s) => s) : [view.uMember];
    let days = 0, secs = 0;
    for (const s of who) {
      const r = advisorOptions(pt, s, L, X);
      if (!r) continue;
      const n = r.options.length + 1;
      days += n * (X ? 2 : 1); secs += n * (daySecs(L, pt.seats.length) + (X ? daySecs(L + X, pt.seats.length) : 0));
    }
    const min = secs / 60, txt = `${days} days to play${all ? " for the whole party" : ""}: about ${min < 1.5 ? "a minute" : `${Math.round(min)} minutes`} (more in a hidden tab).`;
    if (!days) { $("uEstimate").textContent = "Nobody here has a sheet to level up (hand-written builds only)."; return { days, min }; }
    $("uEstimate").innerHTML = min > 10 ? `<span class="warn">${esc(txt)} That's long: guide picks first, fewer levels on, or dips and weapons off cut it.</span>` : esc(txt);
    return { days, min };
  }
  ["uMember", "uLevel", "uOn"].forEach(id => $(id).addEventListener("change", () => { view[id] = Number($(id).value); keep(); renderAdvisor(); }));
  ["uDips", "uWeapons", "uGuides", "uNoItems"].forEach(id => $(id).addEventListener("change", () => { view[id] = $(id).checked; keep(); estimate(); }));

  // One member: the plan and each option played (at L, and at L + X), each set against the plan.
  async function adviseOne(pt, s, L, X, tick) {
    const r = advisorOptions(pt, s, L, X), me = pt.seats[s];
    if (!r) return { s, html: `<p>${esc(memberOf(pt.seats, s, nameOf))} has no sheet to level up (a hand-written build).</p>` };
    // The member's support and spell choices carry over to its trial builds.
    const forTrial = (m, tid) => (m && m[me] ? Object.assign({}, m, { [tid]: m[me] }) : m);
    const play = (opt, lvl) => { const seats = pt.seats.slice(); seats[s] = opt.sheet.id; return tick(playDay(seats, forTrial(pt.support, opt.sheet.id), forTrial(pt.spells, opt.sheet.id), lvl, [opt.sheet])); };
    const all = [r.plan].concat(r.options), levels = X ? [L, L + X] : [L];
    const got = await Promise.all(all.map(opt => Promise.all(levels.map(lvl => play(opt, lvl)))));
    const sheetsFor = opt => pt.seats.map((id, k) => (k === s ? opt.sheet : sheetOf(id) || { abilities: {} }));
    const skPlan = levels.map(lvl => K.party(sheetsFor(r.plan), lvl));
    const dealt = d => d.fights.reduce((t, f) => t + (f.chars[s] ? f.chars[s].dealt || 0 : 0), 0);
    const partyDealt = d => d.fights.reduce((t, f) => t + f.chars.reduce((u, c) => u + (c.dealt || 0), 0), 0);   // package AH: the whole party's damage over the day
    // Package AK (AK3, sample): the same before the cap at a target's HP left (each turn's priced damage).
    const priced = d => d.fights.reduce((t, f) => t + (f.chars[s] ? f.chars[s].dealtPriced || 0 : 0), 0);
    const partyPriced = d => d.fights.reduce((t, f) => t + f.chars.reduce((u, c) => u + (c.dealtPriced || 0), 0), 0);
    const rows = all.map((opt, i) => {
      const at = levels.map((lvl, j) => {
        const d = got[i][j], base = got[0][j], raw = P.change(d.combat, base.combat);
        const axes = P.score(d.combat, base.combat, K.party(sheetsFor(opt), lvl), skPlan[j], "the plan");
        const out = Object.fromEntries(axes.filter(a => a.group !== "combat").map(a => [a.id, a.score === null ? 0 : a.score - 50]));
        COMBAT.forEach(a => { out[a.id] = raw[a.id] === null ? 0 : raw[a.id]; });
        out.own = dealt(d) - dealt(base);
        out.downs = d.anyDown.map((x, k) => [k, 100 * (x - base.anyDown[k])]).filter(x => Math.abs(x[1]) >= 1);
        out.surv = [base.combat.survival, d.combat.survival];
        // Package AH (AH8): the raw measures, the plan's then this option's, for scoring a sample offline: down chance, rounds to clear, own damage a day.
        out.raw = { surv: [base.combat.survival, d.combat.survival], kill: [base.combat.kill, d.combat.kill], dealt: [dealt(base), dealt(d)], party: [partyDealt(base), partyDealt(d)], priced: [priced(base), priced(d)], partyPriced: [partyPriced(base), partyPriced(d)], n: pt.seats.length };
        const ah = ahParts(out.raw);
        out.sPts = ah.S; out.dPts = ah.D; out.party = ah.S + out.kill + ah.D;
        return out;
      });
      return { opt, at, score: at.reduce((t, x) => t + x.party, 0), same: at.every(x => [x.sPts, x.kill, x.dPts].every(v => Math.abs(v) < 3)), guide: !!opt.guide };
    });
    return { s, r, rows, levels };
  }
  // The advice's order (adviceHtml, and the headless runs below): the party score in bands of 3, then the member's own damage a day.
  const adviceOrder = (a, b) => Math.round(b.score / 3) - Math.round(a.score / 3) || b.at[0].own - a.at[0].own || (a.opt.kind === "plan" ? -1 : b.opt.kind === "plan" ? 1 : 0);
  // In words: the party's change, the member's damage, who's down more or less often.
  function wordsOf(pt, s, x) {
    const top = [[x.sPts, { name: "Survival" }], [x.kill, { name: "Kill speed" }], [x.dPts, { name: "Own damage" }]].filter(y => Math.abs(y[0]) >= 3).sort((p, q) => Math.abs(q[0]) - Math.abs(p[0])).slice(0, 2);
    const downs = x.downs.slice().sort((p, q) => p[1] - q[1]).slice(0, 2).map(([k, v]) => `${esc(memberOf(pt.seats, k))} down ${Math.abs(v).toFixed(0)} points ${v < 0 ? "less" : "more"} often`);
    // The chance of being down in plain numbers too: near nothing, a small change reads large on the chart's scale.
    const pc = v => `${(100 * v).toFixed(100 * v < 10 ? 1 : 0)}%`;
    return [`party ${sign(Math.round(x.party))}${top.length ? ` (${top.map(y => `${y[1].name} ${sign(Math.round(y[0]))}`).join(", ")})` : ""}`,
      `down at some point ${pc(x.surv[0])} → ${pc(x.surv[1])}`,
      Math.abs(x.own) < 0.5 ? `${esc(memberOf(pt.seats, s))} deals the same a day` : `${esc(memberOf(pt.seats, s))} deals ${Math.abs(Math.round(x.own))} ${x.own < 0 ? "less" : "more"} a day`, ...downs].join("; ");
  }
  function adviceHtml(pt, res) {
    if (!res.rows) return res.html;
    const { s, r, rows, levels } = res, name = memberOf(pt.seats, s), L = r.level;
    const num = v => `<td class="num ${v >= 0.5 ? "pos" : v <= -0.5 ? "neg" : ""}">${sign(Math.round(v))}</td>`;
    const head = `<tr><th class="l">Option</th>${levels.map(l => `<th title="Added: Survival (the chance anyone is down, ${AH.sp} a point past a ${AH.dz}-point dead zone), Kill speed (rounds to clear, the party chart's scale) and Own damage (the member's damage a day against the party's average per member, ${AH.od} a percent). Staying power, Turns denied and Toughness are shown, not added.">Party at ${l}</th>`).join("")}${COMBAT.map(a => `<th title="${esc(a.hint)}">${esc(a.name)}</th>`).join("")}<th>Social</th><th>Exploration</th><th>Knowledge</th><th title="The member's damage over the day, against the plan">Own damage</th><th></th></tr>`;
    const line = x => `<tr class="${x.opt.kind === "plan" ? "plan" : x.same ? "same" : ""}"><td class="l">${esc(x.opt.kind === "plan" ? `The sheet's plan: ${LU.planWords(sheetOf(pt.seats[s]), L)} (the 0 line)` : x.opt.label)}${x.guide ? `<span class="gp" title="An imported guide build of this class takes it">guide pick</span>` : ""}</td>`
      + x.at.map(a => num(a.party)).join("") + COMBAT.map(a => num(x.at[0][a.id])).join("") + ["social", "exploration", "knowledge"].map(k => num(x.at[0][k] || 0)).join("") + num(x.at[0].own)
      + `<td>${x.opt.kind === "plan" ? "" : `<button class="small" data-save="${esc(x.opt.key)}" data-s="${s}">Save as a copy</button>`}</td></tr>`;
    // The best option first, the sheet's plan ranked among the others (Adam, 10 Dec 2026: "This is about presenting the best option, not
    // the current preference"). The plan stays the 0 line the numbers are measured from, nothing more.
    // Damage as the tie-break (Adam, 10 Dec 2026: "Yes to all three"): options within about 3 of each other on the party score (one band)
    // go by the member's own damage a day, more first; Kill speed alone moves too little to tell them apart.
    const ranked = rows.slice(1).sort(adviceOrder), all = rows.slice().sort(adviceOrder);
    const best = all.slice(0, 10), planRank = all.indexOf(rows[0]) + 1, top = all[0];
    let html = `<h3>${esc(name)} going to level ${L}${r.noItems ? ` <span class="muted">(built without items)</span>` : ""}</h3>`;
    if (!ranked.length) html += `<p>Nothing to choose at this level: it brings only fixed features${view.uDips ? "" : " (tick \"Try new classes\" for dips)"}.</p>`;
    else {
      html += `<p>${top.opt.kind === "plan" ? `<b>Best for the party: the sheet's plan</b> (${esc(LU.planWords(sheetOf(pt.seats[s]), L))}), ahead of all ${ranked.length} other options tried.`
        : `<b>Best for the party: ${esc(top.opt.label)}</b>, party ${sign(Math.round(top.score))} against the sheet's plan. The plan (${esc(LU.planWords(sheetOf(pt.seats[s]), L))}) ranks ${planRank} of ${all.length}.`}</p>`;
      html += `<ul>${ranked.slice(0, 3).map(x => `<li><b>${esc(x.opt.label)}</b>: ${wordsOf(pt, s, x.at[0])}${levels.length > 1 ? `; at ${levels[1]}: party ${sign(Math.round(x.at[1].party))}` : ""}.</li>`).join("")}</ul>`;
      const worst = ranked[ranked.length - 1];
      if (ranked.length > 3 && worst.score < -3) html += `<p class="muted">Worst for the party: ${esc(worst.opt.label)} (${wordsOf(pt, s, worst.at[0])}).</p>`;
      html += `<div class="wrap"><table>${head}${best.map(line).join("")}${planRank > best.length ? line(rows[0]) : ""}</table></div>`;
      html += `<details><summary class="sub">Every option played over the day (${ranked.length}), by kind</summary>${KINDS_U.map(([k, title]) => { const xs = ranked.filter(x => x.opt.kind === k); return xs.length ? `<h4>${esc(title)}</h4><div class="wrap"><table>${head}${xs.map(line).join("")}</table></div>` : ""; }).join("")}</details>`;
    }
    if (r.notes.length) html += `<p class="muted" style="font-size:13px">${r.notes.map(esc).join(" ")}</p>`;
    return html;
  }
  let lastAdvice = [];
  async function runAdvisor(all) {
    if (busy) { $("uStatus").textContent = "Another run is going: wait for it to finish."; return; }
    const pt = partyOf(), L = view.uLevel, X = view.uOn, who = all ? pt.seats.map((_, s) => s).filter(s => sheetOf(pt.seats[s])) : [view.uMember];
    lock(true);
    $("uOut").innerHTML = "";
    if (!(await SIM_POOL.prepare())) { lock(false); $("uStatus").textContent = "Background workers can't start in this browser."; return; }
    const t0 = performance.now(), total = estimate(all).days;
    let done = 0;
    $("uStatus").textContent = `0 of ${total} played…`;
    const tick = p => p.then(x => { done++; const el = (performance.now() - t0) / done * (total - done) / 60000; DPR_DOCK.set({ title: "Party lab: level-up advisor", value: done, max: total, text: `${done} of ${total}` });
      $("uStatus").textContent = `${done} of ${total} played${done < total ? (el < 1 ? ", under a minute left" : `, about ${Math.round(el)} min left`) : ""}…`; return x; });
    try {
      lastAdvice = [];
      // Every member's days queued at once (the workers stay busy), shown in seat order as each member's are in.
      const runs = who.map(s => adviseOne(pt, s, L, X, tick));
      for (const run of runs) {
        const res = await run;
        lastAdvice.push({ pt, res });
        $("uOut").insertAdjacentHTML("beforeend", adviceHtml(pt, res));
      }
      $("uStatus").textContent = `Done in ${((performance.now() - t0) / 60000).toFixed(1)} min.`;
    } catch (e) { $("uStatus").textContent = `Failed: ${e.message || e}`; } finally { DPR_DOCK.set(null); lock(false); }
  }
  $("runAdvisor").addEventListener("click", () => runAdvisor(false));
  $("runAdvisorAll").addEventListener("click", () => runAdvisor(true));
  // Save as a copy (A7): the whole sheet with that level changed, as a saved character.
  $("uOut").addEventListener("click", e => {
    const key = e.target.dataset.save;
    if (key === undefined) return;
    const s = Number(e.target.dataset.s), hit = lastAdvice.find(x => x.res.s === s && x.res.r);
    if (!hit) return;
    const full = LU.options(sheetOf(hit.pt.seats[s]), hit.res.r.level, { dips: true, upTo: 20 }), opt = full.options.find(o => o.key === key);
    if (!opt) { e.target.textContent = "Can't save: not legal to 20"; return; }
    const sheet = Object.assign(JSON.parse(JSON.stringify(opt.sheet)), { id: undefined, hidden: undefined, group: undefined, name: `${sheetOf(hit.pt.seats[s]).name} (${opt.label} at ${hit.res.r.level})` });
    const got = DPR_SAVED.save(sheet);
    e.target.textContent = got.errors && got.errors.length ? `Not saved: ${got.errors[0]}` : "Saved";
    e.target.disabled = true;
  });

  // Headless advice for the consensus matrix (tools/consensus_run.py; imports/AB_LEVEL_UP_TEST_PLAN.md 8b): the same options, days and
  // ranking as the page. seats: build ids; s: the member; L: the level it goes to; flags: { dips, weapons, guides, noItems } (the
  // page's ticks, default off but weapons as given); sheets: trial sheets for members that aren't shipped builds. Returns every
  // option, best first, with its party score, own damage a day and the outcome measures.
  window.DPR_LAB_RUN = {
    async advise(seats, s, L, flags = {}, sheets = []) {
      await SIM_POOL.prepare();   // the workers' scripts, as the page's buttons load them first
      // A matrix variant (a template with another weapon or ability score) as a build here; the workers get it with each day's sheets.
      for (const sh of sheets) { const b = DPR_CLASSES.expand(sh), i = DPR_BUILDS.findIndex(x => x.id === sh.id); if (i >= 0) DPR_BUILDS[i] = b; else DPR_BUILDS.push(b); }
      const keep = { uDips: view.uDips, uWeapons: view.uWeapons, uGuides: view.uGuides, uNoItems: view.uNoItems };
      Object.assign(view, { uDips: !!flags.dips, uWeapons: !!flags.weapons, uGuides: !!flags.guides, uNoItems: !!flags.noItems });
      try {
        // flags.on: also played that many levels on (the dips benchmark X12: a dip's cost shows later), the score summed over both levels as the page's.
        const res = await adviseOne({ name: "matrix", seats, support: {}, spells: {} }, s, L, Math.max(0, Math.min(20 - L, Number(flags.on) || 0)), x => x);
        if (!res.rows) return { error: "no sheet" };
        const all = res.rows.slice().sort(adviceOrder), own = sheetOf(seats[s]) || {};
        // An option that changes the weapon (a feat brought with its weapon, a "Try other weapons" swap): the consensus matrix judges a
        // weapon style's claims without these, and reports the best of them apart.
        const swapped = o => o.kind === "weapon" || ((o.sheet && o.sheet.gear) || []).some(g => g.from >= L && (g.weapon !== own.weapon || !!g.shield !== !!own.shield || (g.offhand || null) !== (own.offhand || null)));
        return { level: L, levels: res.levels, plan: LU.planWords(sheetOf(seats[s]), L), n: all.length, notes: res.r.notes,
          options: all.map((x, i) => ({ rank: i + 1, key: x.opt.kind === "plan" ? "plan" : x.opt.key, kind: x.opt.kind, label: x.opt.label || "the sheet's plan", guide: !!x.opt.guide, swap: x.opt.kind !== "plan" && swapped(x.opt),
            score: Math.round(x.score * 10) / 10, byLevel: x.at.map(a => Math.round(a.party * 10) / 10), own: Math.round(x.at[0].own), survival: Math.round(x.at[0].survival || 0), kill: Math.round(x.at[0].kill || 0), staying: Math.round(x.at[0].staying || 0), raw: x.at.map(a => a.raw) })) };
      } finally { Object.assign(view, keep); }
    },
  };

  renderParty();
  SIM_POOL.engineVersion().then(v => { $("engineId").textContent = v.id; });
})();
