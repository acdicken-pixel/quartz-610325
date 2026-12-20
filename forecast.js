// The encounter forecast (package Y; Adam, 9 Dec 2026: "Accept all"; imports/Y_ENCOUNTER_FORECAST_RULINGS.md).
// Named monsters from the library against a party at a level: the fight played in the background workers, as the Party page plays
// one, with the luck bands (Y7), surprise (Y8) and its place in the day (Y4). Saved forecasts live under dpr.savedForecasts (in backups).
"use strict";
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const M = window.DPR_MONSTERS.list, keyOf = m => `${m.n} (${m.s})`, byKey = new Map(M.map(m => [keyOf(m), m]));
  const crLabel = cr => SIM.encounter.crLabel(cr);
  const VIEW = "dpr.forecastView", SAVED = "dpr.savedForecasts";
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") || d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };
  const REAL = () => SIM.SEATS.slice(0, 5).map(s => s.options[0]);
  const day = window.DPR_DAY.current();
  let view = Object.assign({ monsters: [], party: "real", level: 9, place: "fresh", rounds: day.rounds, surprised: "", luck: true, inLair: false }, read(VIEW, {}));
  const keep = () => write(VIEW, view);
  // Y7 (a): the party's d20s 2 worse (monsters' AC and save DCs + 2) or 2 better.
  const BANDS = [["expected", {}], ["bad", { acShift: 2, dcShift: 2 }], ["good", { acShift: -2, dcShift: -2 }]];

  // ---------- controls ----------
  $("monsterNames").innerHTML = M.map(m => `<option value="${esc(keyOf(m))}">CR ${crLabel(m.cr)}</option>`).join("");
  $("level").innerHTML = Array.from({ length: 20 }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join("");
  $("place").innerHTML = `<option value="fresh">Fresh: full HP, everything to spend</option>` + day.fights.map((d, i) => `<option value="${i + 1}">As fight ${i + 1} of the saved day (in place of its ${esc(d)} fight)</option>`).join("");
  $("rounds").innerHTML = [3, 4, 5, 6, 7, 8].map(r => `<option value="${r}">${r}${r === day.rounds ? " (the day's)" : ""}</option>`).join("");
  function partyOptions() {
    const ps = DPR_PARTIES.list();
    $("party").innerHTML = `<option value="real">The real party (${REAL().map(id => esc((DPR_BUILDS.find(b => b.id === id) || { name: id }).name)).join(", ")})</option>` + ps.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("");
    if (![...$("party").options].some(o => o.value === view.party)) view.party = "real";
  }
  function savedOptions() {
    const all = read(SAVED, {});
    $("saved").innerHTML = `<option value="">—</option>` + Object.values(all).sort((a, b) => a.name.localeCompare(b.name)).map(f => `<option value="${esc(f.id)}">${esc(f.name)}</option>`).join("");
  }
  function sync() {
    $("party").value = view.party; $("level").value = String(view.level); $("place").value = String(view.place);
    $("rounds").value = String(view.rounds); $("surprised").value = view.surprised; $("luck").checked = view.luck; $("inLair").checked = !!view.inLair;
    $("mlist").innerHTML = view.monsters.length ? view.monsters.map((x, i) => {
      const m = byKey.get(x.key);
      return `<div class="mrow"><input type="number" min="1" max="30" value="${x.count}" data-i="${i}" aria-label="How many"> <span>× <b>${esc(m ? m.n : x.key)}</b> <span class="muted">${m ? `CR ${crLabel(m.cr)}, ${esc(m.s)}${m.leg ? ", legendary" : ""}` : "not in this copy's library"}</span></span> <button class="small" data-del="${i}">Remove</button></div>`;
    }).join("") : `<p class="muted">No monsters yet: type a name above and press Add.</p>`;
  }
  $("add").addEventListener("click", () => {
    const q = $("search").value.trim(), n = Math.max(1, Math.min(30, Number($("addCount").value) || 1));
    let m = byKey.get(q);
    if (!m) { const low = q.toLowerCase(), hits = M.filter(x => x.n.toLowerCase() === low); m = hits.find(x => x.s === "XMM") || hits[0]; }
    if (!m) { $("addMsg").textContent = q ? `No monster called "${q}": pick one from the list as you type.` : ""; return; }
    const had = view.monsters.find(x => x.key === keyOf(m));
    if (had) had.count = Math.min(30, had.count + n); else view.monsters.push({ key: keyOf(m), count: n });
    $("search").value = ""; $("addMsg").textContent = ""; keep(); sync();
  });
  $("search").addEventListener("keydown", e => { if (e.key === "Enter") $("add").click(); });
  $("mlist").addEventListener("input", e => { const i = e.target.dataset.i; if (i !== undefined) { view.monsters[i].count = Math.max(1, Math.min(30, Number(e.target.value) || 1)); keep(); } });
  $("mlist").addEventListener("click", e => { const i = e.target.dataset.del; if (i !== undefined) { view.monsters.splice(Number(i), 1); keep(); sync(); } });
  for (const [id, k, num] of [["party", "party"], ["level", "level", 1], ["place", "place"], ["rounds", "rounds", 1], ["surprised", "surprised"]])
    $(id).addEventListener("change", () => { view[k] = num ? Number($(id).value) : $(id).value; keep(); });
  $("luck").addEventListener("change", () => { view.luck = $("luck").checked; keep(); });
  $("inLair").addEventListener("change", () => { view.inLair = $("inLair").checked; keep(); });
  // Y11: saved forecasts.
  $("save").addEventListener("click", () => {
    const name = $("saveName").value.replace(/[<>]/g, "").trim();
    if (!name) { $("status").textContent = "Give the forecast a name first."; return; }
    const all = read(SAVED, {}), had = Object.values(all).find(f => f.name === name), id = had ? had.id : `fc-${Date.now().toString(36)}`;
    all[id] = Object.assign(JSON.parse(JSON.stringify(view)), { id, name });
    write(SAVED, all); savedOptions(); $("saved").value = id; $("status").textContent = `Saved "${name}".`;
  });
  $("open").addEventListener("click", () => {
    const f = read(SAVED, {})[$("saved").value];
    if (!f) return;
    view = Object.assign({}, view, f); delete view.id; delete view.name; $("saveName").value = f.name; keep(); partyOptions(); sync(); $("status").textContent = `Opened "${f.name}": press Forecast.`;
  });
  $("del").addEventListener("click", () => {
    const all = read(SAVED, {}), f = all[$("saved").value];
    if (!f || !confirm(`Delete the saved forecast "${f.name}"?`)) return;
    delete all[f.id]; write(SAVED, all); savedOptions();
  });

  // ---------- the forecast ----------
  function partyOf() {
    if (view.party === "real") return { seats: REAL(), support: {}, spells: {}, name: "the real party" };
    const p = DPR_PARTIES.list().find(x => x.id === view.party);
    const r = DPR_PARTIES.resolve(p, SIM.SEATS.slice(0, p.seats.length));
    return { seats: r.seats, support: r.support, spells: r.spells, name: p.name };
  }
  // The fight with these settings: Fresh as one fight with the day's resources (the Nova mode), or as fight N of the saved day.
  async function play(cfg, place) {
    if (place === "fresh") return SIM_POOL.run("cell", Object.assign({}, cfg, { mode: "nova", fullHp: true }));
    const fights = [];
    await SIM_POOL.runDay(Object.assign({}, cfg, { monstersAt: place - 1 }), f => fights.push(f));
    return fights[place - 1];
  }
  const R = f => f.cfg.rounds;
  // Drops: the highest chance of being down at the end of a round (at least the chance it drops at some point: one healed back up
  // counts too); at the end: the end of the fight.
  const downs = f => f.chars.map(c => Math.max(0, ...(c.downByRound || [0])));
  const ends = f => f.chars.map(c => c.downByRound[R(f) - 1] || 0);
  const meanDown = f => { const d = downs(f); return d.reduce((s, x) => s + x, 0) / d.length; };
  // Harder: more chance of being down; when both are next to none, less of the enemies' HP removed.
  const threat = f => (meanDown(f) >= 0.005 ? 1 + meanDown(f) : 1 - f.removedPct);
  const pct = x => `${(100 * x) < 10 ? (Math.round(1000 * x) / 10) : Math.round(100 * x)}%`;
  const short = n => esc(String(n).replace(/\s*\((?:L\d+ (?:pact |extra )?slot|free(?:, L\d+)?)\)/g, "").replace(/\s*\(an ally's turn\)/g, ""));

  let ticket = 0;
  $("run").addEventListener("click", async () => {
    const list = view.monsters.map(x => ({ m: byKey.get(x.key), count: x.count })).filter(x => x.m);
    if (!list.length) { $("status").textContent = "Add a monster first."; return; }
    if (!(await SIM_POOL.prepare())) { $("status").textContent = "Background workers can't start in this browser, so the forecast can't run here."; return; }
    const my = ++ticket, P = partyOf(), L = view.level, place = view.place === "fresh" ? "fresh" : Number(view.place), t0 = performance.now();
    const base = Object.assign(DPR_SWEEP_RECORD.sweepCfg(P.seats, L, P.support, P.spells), { rounds: view.rounds, surprised: view.surprised || null });
    const named = Object.assign({}, base, { monsters: list, inLair: !!view.inLair });
    const jobs = [["main", play(named, place)]];
    if (view.luck) for (const [k, sh] of BANDS.slice(1)) jobs.push([k, play(Object.assign({}, named, sh), place)]);
    // "Plays like": the same party's Low, Moderate and High fights of the usual mixed monsters, fresh (Y5).
    for (const d of ["low", "moderate", "high"]) jobs.push([d, play(Object.assign({}, base, { difficulty: d, template: "mixed" }), "fresh")]);
    if (place !== "fresh") jobs.push(["fresh", play(named, "fresh")]);
    $("run").disabled = true; $("status").textContent = `Playing ${jobs.length} fights…`;
    DPR_DOCK.set({ title: "Encounter forecast", value: 0, max: jobs.length, text: `${jobs.length} fights` });
    let done = 0;
    const out = {};
    try {
      await Promise.all(jobs.map(([k, p]) => p.then(f => { out[k] = f; done++; DPR_DOCK.set({ title: "Encounter forecast", value: done, max: jobs.length, text: `${done} of ${jobs.length} fights` }); })));
    } catch (e) { $("status").textContent = `The forecast failed: ${e.message || e}`; return; }
    finally { $("run").disabled = false; DPR_DOCK.set(null); }
    if (my !== ticket) return;
    $("status").textContent = `Done in ${((performance.now() - t0) / 1000).toFixed(0)} s.`;
    render(out, P, L, place, list);
  });

  function render(o, P, L, place, list) {
    const f = o.main, names = f.chars.map(c => c.name), d = downs(f), Rn = R(f);
    const top = d.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0])[0], expected = d.reduce((s, x) => s + x, 0);
    // Plays like: where its threat falls among the Low, Moderate and High fights (the fresh one when it's later in the day).
    const ref = place === "fresh" ? f : o.fresh, th = threat(ref), tl = threat(o.low), tm = threat(o.moderate), thh = threat(o.high);
    // The tag names the comparison, not a DMG difficulty (its risk is in the sentence beside it).
    const like = th <= tl ? "Low" : th <= tm ? "Moderate" : th <= thh ? "High" : "Deadly";
    const tagText = th <= tl ? "Easier than Low" : th <= tm ? "Low to Moderate" : th <= thh ? "Moderate to High" : "Harder than High";
    const likeText = th <= tl ? "easier than a Low fight" : th <= tm ? "between Low and Moderate" : th <= thh ? "between Moderate and High" : "harder than a High fight";
    const enc = f.encounter, hpLeft = (f.enemyHpByRound || []).map(h => h / Math.max(1e-9, f.totalHp));
    const cleared = f.clearTime !== null && f.clearTime !== undefined && f.clearTime <= Rn;
    const risk = top[0] < 0.005 ? `no one is likely to drop (each under 0.5%). `
      : `<b>${esc(names[top[1]])}</b> drops in at least <b>${pct(top[0])}</b> of these fights (the most at risk); <b>${expected.toFixed(1)}</b> members drop on average. `;
    const head = `<div class="head"><b class="tag ${like}">${tagText}</b> for ${esc(P.name)} at level ${L}: ${risk}${cleared ? `The monsters fall in about <b>${f.clearTime.toFixed(1)}</b> rounds.` : `<b>${pct(f.removedPct)}</b> of the monsters' HP is gone after ${Rn} rounds.`}</div>`;
    const dmgLine = `<p>The 2024 DMG rates it <b>${esc(enc.dmg || "?")}</b> (${Math.round(enc.spent || 0).toLocaleString()} XP; the budgets for ${f.chars.length} at level ${L}: ${(enc.budgets || []).map((b, i) => `${["Low", "Moderate", "High"][i]} ${b.toLocaleString()}`).join(", ")}). For this party it plays ${likeText}${place === "fresh" ? "" : " (taken fresh)"}.</p>`;
    const band = k => (o[k] ? { d: downs(o[k]), e: downs(o[k]).reduce((s, x) => s + x, 0), rem: o[k].removedPct } : null), bad = band("bad"), good = band("good");
    const luck = bad ? `<p>On a bad day (the party's attack rolls and saves 2 worse): <b>${bad.e.toFixed(1)}</b> members drop, ${esc(names[top[1]])} ${pct(bad.d[top[1]])}; on a good day (2 better): <b>${good.e.toFixed(1)}</b>, ${pct(good.d[top[1]])}. About a 1-in-6 swing each way: a feel for the range, not odds.</p>` : "";
    const pets = (f.pets || []).length ? `<p>The monsters also went for pets and summons: ${f.pets.map(b => `${esc(b.owner)}'s ${esc(b.name)} (${Math.round(b.aimed)} damage aimed at it; down ${pct(b.down)})`).join(", ")}. A skirmisher goes for the lowest AC in the party, often a steed.</p>` : "";
    const hpLine = hpLeft.length ? `<p class="muted">The monsters' HP left by round: ${hpLeft.map(x => pct(x)).join(" → ")}.</p>` : "";
    const opening = ci => { const os = (f.moves || []).filter(m => m[0] === "O" && m[4] === ci); return os.length ? os[0][3].split(" | ").map(short).join(", then ") : ""; };
    const hits = c => { const t = Object.entries(c.takenBy || {}).sort((a, b) => b[1] - a[1]), tot = t.reduce((s, [, v]) => s + v, 0); return tot > 0.5 ? t.slice(0, 2).map(([n, v]) => `${esc(n)} ${Math.round(100 * v / tot)}%`).join(", ") : "—"; };
    const roundOf = c => { const b = c.downByRound || [], inc = b.map((x, r) => x - (r ? b[r - 1] : 0)); const r = inc.indexOf(Math.max(...inc)); return Math.max(0, ...b) >= 0.02 ? `round ${r + 1}` : "—"; };
    const e = ends(f);
    const rows = f.chars.map((c, ci) => `<tr><td class="l">${esc(c.name)}</td><td class="num">${pct(d[ci])}</td><td class="num">${pct(e[ci])}</td>${bad ? `<td class="num">${pct(bad.d[ci])}</td><td class="num">${pct(good.d[ci])}</td>` : ""}<td>${roundOf(c)}</td><td class="num">${Math.round(c.dealt)}</td><td class="num">${Math.round(c.taken)}</td><td class="l w">${hits(c)}</td><td class="l w">${opening(ci)}</td></tr>`).join("");
    const table = `<div class="wrap"><table><tr><th class="l">Member</th><th title="The highest chance of being down at the end of a round: at least the chance it drops at some point">Drops</th><th>Still down at the end</th>${bad ? "<th>Drops on a bad day</th><th>On a good day</th>" : ""}<th>Most likely to drop</th><th>Damage dealt</th><th>Damage taken</th><th class="l">What hits them</th><th class="l">Opens with</th></tr>${rows}</table></div>`;
    const notes = (enc.notes || []).filter(x => x.notes.length), flags = enc.flags || [];
    const noteHtml = notes.length || flags.length ? `<h3>What the forecast can't see</h3><ul class="notes">${flags.map(x => `<li>${esc(x)}</li>`).join("")}${notes.map(x => `<li><b>${esc(x.name)}</b>: ${x.notes.map(esc).join("; ")}.</li>`).join("")}</ul>` : "";
    const setup = `<p class="muted">${list.map(x => `${x.count} × ${esc(x.m.n)}`).join(", ")}; ${place === "fresh" ? "fresh, with the whole day's resources" : `as fight ${place} of the saved day`}; ${Rn} rounds${view.inLair ? "; in its lair" : ""}${view.surprised ? `; ${view.surprised === "party" ? "the party" : "the monsters"} surprised` : ""}.</p>`;
    $("result").innerHTML = head + setup + dmgLine + luck + table + pets + hpLine + noteHtml;
    $("out").hidden = false;
  }

  partyOptions(); savedOptions(); sync();
  SIM_POOL.engineVersion().then(v => { $("engineId").textContent = v.id; });
})();
