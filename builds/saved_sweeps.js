// Saved sweeps (Adam, 14 Nov 2026): a party played through the adventuring day at each of a list of levels, kept in
// this browser so it needn't be run again, and passed around as a file. Read by compare.html.
// A sweep records what it was run with, so two sweeps are only compared as equals when those match:
//   engine   { id, full }: the engine's fingerprint when it ran (SIM_POOL.engineVersion)
//   daySig   the adventuring day's settings (DPR_DAY.sig()), and dayLabel, the same in words
//   party    { name, seats: [ids], names: [names when run], support, spells, print }: print is a fingerprint of
//            the characters themselves as they were, so a character edited since shows up
// A sweep: { id, name, when (ISO), minutes, engine, daySig, dayLabel, rounds, party, levels: { [level]: {
//   fights: [{ difficulty, template, label, removed (0-1), clear (rounds, null = not in 10), down: [per seat 0-1],
//              dealt: [per seat], taken: [per seat], hp: [per seat] }], anyDown: [per seat 0-1] } } }.
// A file: { format: "dpr-sweep", version: 1, sweep }.
(function () {
  const KEY = "dpr.savedSweeps", FORMAT = "dpr-sweep", VERSION = 1;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } };
  const write = all => { try { localStorage.setItem(KEY, JSON.stringify(all)); return true; } catch (e) { return false; } };
  const usable = s => !!s && typeof s.name === "string" && !!s.name.trim() && s.engine && typeof s.engine.id === "string" && s.party && Array.isArray(s.party.seats)
    && s.levels && typeof s.levels === "object" && Object.values(s.levels).every(l => l && Array.isArray(l.fights) && Array.isArray(l.anyDown));
  const newId = name => `swp-${String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "sweep"}-${Date.now().toString(36)}`;

  // Newest first.
  const list = () => Object.values(read()).filter(usable).sort((a, b) => String(b.when).localeCompare(String(a.when)));
  const get = id => read()[id] || null;

  // Keeps a sweep under a new id (a party can have several: one for each engine, day or set of levels).
  function save(sweep) {
    const clean = String(sweep.name || "").replace(/[<>]/g, "").trim();
    if (!clean) return { errors: ["Give the sweep a name first."] };
    const all = read();
    // Its own id if that's free, else a new one (never one in use: two saves in the same millisecond would share a time).
    let id = sweep.id && !all[sweep.id] ? sweep.id : newId(clean);
    for (let n = 2; all[id]; n++) id = `${newId(clean)}-${n}`;
    const kept = Object.assign({}, sweep, { id, name: clean });
    if (!usable(kept)) return { errors: ["This sweep has nothing in it."] };
    all[kept.id] = kept;
    return { sweep: kept, stored: write(all), errors: [] };
  }
  function rename(id, name) {
    const all = read(), clean = String(name || "").replace(/[<>]/g, "").trim();
    if (!all[id] || !clean) return false;
    all[id].name = clean;
    return write(all);
  }
  function remove(id) {
    const all = read();
    delete all[id];
    write(all);
  }

  const fileText = sweep => JSON.stringify({ format: FORMAT, version: VERSION, sweep }, null, 1);
  // A file's text as { sweep, errors }: errors say why it can't be loaded.
  function parseFile(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { return { errors: ["This isn't a saved sweep file: it can't be read as JSON."] }; }
    if (!data || data.format !== FORMAT) return { errors: ["This isn't a saved sweep file."] };
    if (!(data.version <= VERSION)) return { errors: [`This file is version ${data.version}, and this copy reads up to version ${VERSION}. Update this copy first.`] };
    if (!usable(data.sweep)) return { errors: ["The file has no sweep in it."] };
    return { sweep: data.sweep, errors: [] };
  }
  // Keeps a parsed file's sweep. The same sweep imported twice stays one (same id, same run time).
  function importFile(parsed) {
    const all = read(), had = all[parsed.sweep.id];
    if (had && had.when === parsed.sweep.when) return { sweep: had, already: true, stored: true, errors: [] };
    return save(Object.assign({}, parsed.sweep, { id: had ? null : parsed.sweep.id }));
  }

  window.DPR_SWEEPS = { list, get, save, rename, remove, fileText, parseFile, importFile, usable, VERSION, KEY };
})();
