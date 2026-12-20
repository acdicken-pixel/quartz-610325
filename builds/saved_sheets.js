// Saved characters (BUILDER_SCOPE.md): sheets kept in this browser and passed around as files. A saved character is the plain
// sheet format of builds/classes.js with a permanent id ("saved-..."), so it goes through expand() and check() like any other,
// and a saved party can point to it. Build check warnings never stop a save; only a file that can't be read as a character does.
// A file: { format: "dpr-character", version: 1, character: { ...sheet } }.
(function () {
  const KEY = "dpr.savedCharacters", FORMAT = "dpr-character", VERSION = 1, ABILS = ["str", "dex", "con", "int", "wis", "cha"];
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } };
  const write = all => { try { localStorage.setItem(KEY, JSON.stringify(all)); return true; } catch (e) { return false; } };
  const newId = name => `saved-${String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "character"}-${Date.now().toString(36)}`;

  // What's wrong with a sheet, as messages a person can act on. Empty means it can be used.
  function problems(sheet) {
    if (!sheet || typeof sheet !== "object" || Array.isArray(sheet)) return ["The file has no character in it."];
    const out = [];
    if (typeof sheet.name !== "string" || !sheet.name.trim()) out.push("The character has no name.");
    const classes = sheet.classes && typeof sheet.classes === "object" ? Object.keys(sheet.classes) : [];
    if (!classes.length) out.push("The character has no class levels.");
    for (const ab of ABILS) if (typeof (sheet.abilities || {})[ab] !== "number") out.push(`The ability score ${ab.toUpperCase()} is missing.`);
    const library = window.DPR_CUSTOM_ITEMS || {};
    for (const id of sheet.items || []) if (!library[id]) out.push(`"${id}" isn't in this copy's custom library. The file may be from a newer version.`);
    if (out.length) return out;
    try { window.DPR_CLASSES.expand(sheet); } catch (e) { out.push(`The character can't be built: ${e.message}.`); }
    return out;
  }

  // A file's text as { sheet, errors }: errors say why it can't be loaded.
  function parseFile(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { return { errors: ["This isn't a saved character file: it can't be read as JSON."] }; }
    if (!data || data.format !== FORMAT) return { errors: ["This isn't a saved character file."] };
    if (!(data.version <= VERSION)) return { errors: [`This file is version ${data.version}, and this copy reads up to version ${VERSION}. Update this copy first.`] };
    const errors = problems(data.character);
    return errors.length ? { errors } : { sheet: data.character, errors: [] };
  }
  const fileText = sheet => JSON.stringify({ format: FORMAT, version: VERSION, character: sheet }, null, 2);

  // Into the page's builds, replacing an earlier version with the same id.
  function publish(sheet) {
    const builds = window.DPR_BUILDS, i = builds.findIndex(b => b.id === sheet.id), build = window.DPR_CLASSES.expand(sheet);
    if (i >= 0) builds[i] = build; else builds.push(build);
    return build;
  }

  // Saves a sheet: a new id unless it already has a saved one, so saving again updates the same character.
  function save(sheet) {
    const errors = problems(sheet);
    if (errors.length) return { errors };
    const clean = JSON.parse(JSON.stringify(sheet));
    clean.name = clean.name.replace(/[<>]/g, "").trim();
    if (!/^saved-/.test(clean.id || "")) clean.id = newId(clean.name);
    Object.assign(clean, { group: "Saved characters", show: true });
    const all = read();
    all[clean.id] = clean;
    const stored = write(all);
    return { sheet: clean, build: publish(clean), stored, errors: [] };
  }
  function remove(id) {
    const all = read();
    delete all[id];
    write(all);
    const i = window.DPR_BUILDS.findIndex(b => b.id === id);
    if (i >= 0) window.DPR_BUILDS.splice(i, 1);
  }
  // Any sheet-based build as a new saved character.
  function saveCopy(buildId) {
    const b = window.DPR_BUILDS.find(x => x.id === buildId);
    if (!b || !b.sheet) return { errors: ["Only characters built from a sheet can be saved. The hand-written builds can't."] };
    return save(Object.assign(JSON.parse(JSON.stringify(b.sheet)), { id: undefined, name: `${b.name} (copy)` }));
  }

  // Load what's stored. One bad character doesn't stop the others: it's listed in bad.
  const bad = [], all = read();
  for (const [id, sheet] of Object.entries(all)) {
    const errors = problems(sheet);
    if (errors.length) { bad.push({ id, name: (sheet && sheet.name) || id, errors }); continue; }
    publish(sheet);
  }
  // reload() (7 Dec 2026, for sweeps): the page's builds brought up to what's saved now (another tab's saves), so a sweep records and plays the same characters.
  function reload() { for (const sheet of Object.values(read())) if (!problems(sheet).length) publish(sheet); }
  window.DPR_SAVED = { list: () => Object.values(read()).filter(s => !bad.some(b => b.id === s.id)), bad, problems, parseFile, fileText, save, saveCopy, remove, reload, VERSION };
})();
