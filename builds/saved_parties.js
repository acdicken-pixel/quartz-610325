// Saved parties (BUILDER_SCOPE.md, stage 6): 2 to 6 seats (five before 7 Nov 2026; a party keeps its own size) and each seat's options, kept in this browser and passed around as files.
// A party points to characters by their permanent ids, so it stays small and follows edits to a saved character. A file carries
// copies of its saved characters too, so it works in a browser that doesn't have them.
// A party: { id, name, seats: [ids], names: [names when saved], support: { buildId: {...} }, spells: { buildId: {...} } }.
// A file: { format: "dpr-party", version: 1, party: { ... }, characters: [sheets] }.
(function () {
  const KEY = "dpr.savedParties", FORMAT = "dpr-party", VERSION = 1;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } };
  const write = all => { try { localStorage.setItem(KEY, JSON.stringify(all)); return true; } catch (e) { return false; } };
  const newId = name => `pty-${String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "party"}-${Date.now().toString(36)}`;
  const buildOf = id => window.DPR_BUILDS.find(b => b.id === id);
  const clone = x => JSON.parse(JSON.stringify(x));
  const only = (map, ids) => Object.fromEntries(Object.entries(map || {}).filter(([id]) => ids.includes(id)));
  const usable = p => !!p && typeof p.name === "string" && !!p.name.trim() && Array.isArray(p.seats) && p.seats.length > 0 && p.seats.every(id => typeof id === "string");

  const list = () => Object.values(read()).filter(usable);

  // Keeps a party. The same name updates that party, so saving twice doesn't make two.
  function save(name, seats, support, spells) {
    const clean = String(name || "").replace(/[<>]/g, "").trim();
    if (!clean) return { errors: ["Give the party a name first."] };
    const all = read(), had = Object.values(all).find(p => p.name === clean);
    const party = { id: had ? had.id : newId(clean), name: clean, seats: seats.slice(), names: seats.map(id => (buildOf(id) || { name: id }).name), support: clone(only(support, seats)), spells: clone(only(spells, seats)) };
    all[party.id] = party;
    return { party, updated: !!had, stored: write(all), errors: [] };
  }
  function remove(id) {
    const all = read();
    delete all[id];
    write(all);
  }

  // The party for these seats. A character that's gone, or can't sit in that seat here, leaves that seat on its default; missing says who.
  function resolve(party, seatList) {
    const missing = [];
    const seats = seatList.map((seat, i) => {
      const id = party.seats[i];
      if (id && seat.options.includes(id) && buildOf(id)) return id;
      if (id) missing.push((party.names || [])[i] || id);
      return seat.options[0];
    });
    return { seats, support: clone(only(party.support, seats)), spells: clone(only(party.spells, seats)), missing };
  }

  const fileText = party => JSON.stringify({ format: FORMAT, version: VERSION, party, characters: window.DPR_SAVED.list().filter(s => party.seats.includes(s.id)) }, null, 2);

  // A file's text as { party, characters, errors }: errors say why it can't be loaded.
  function parseFile(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { return { errors: ["This isn't a saved party file: it can't be read as JSON."] }; }
    if (!data || data.format !== FORMAT) return { errors: ["This isn't a saved party file."] };
    if (!(data.version <= VERSION)) return { errors: [`This file is version ${data.version}, and this copy reads up to version ${VERSION}. Update this copy first.`] };
    if (!usable(data.party)) return { errors: ["The file has no party in it."] };
    const characters = Array.isArray(data.characters) ? data.characters : [], errors = [];
    for (const c of characters) for (const why of window.DPR_SAVED.problems(c)) errors.push(`${(c && c.name) || "A character"}: ${why}`);
    return errors.length ? { errors } : { party: data.party, characters, errors: [] };
  }

  // Keeps a parsed file: its characters first, under their own ids so the party still points to them, then the party.
  function importFile(parsed) {
    const characters = parsed.characters.map(c => window.DPR_SAVED.save(c).sheet);
    const all = read(), had = Object.values(all).find(p => p.name === parsed.party.name), party = Object.assign(clone(parsed.party), { id: had ? had.id : parsed.party.id || newId(parsed.party.name) });
    all[party.id] = party;
    return { party, characters, updated: !!had, stored: write(all), errors: [] };
  }

  window.DPR_PARTIES = { list, save, remove, resolve, fileText, parseFile, importFile, VERSION };
})();
