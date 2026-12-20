// Everything this browser keeps for the simulator, as one file (Adam, 15 Nov 2026: "work on those software gaps").
// Saved characters, parties and sweeps, the adventuring day and the pages' own settings live only in the browser's
// storage, which a cleared profile or another browser doesn't have. A backup file carries all of it.
// A file: { format: "dpr-backup", version: 1, when (ISO), keys: { [storage key]: text } }.
// Restoring adds what this browser doesn't have (a saved character, party or sweep with an id that's already here is
// left as it is; a setting already here stays), or, when asked, replaces everything with the file.
(function () {
  const FORMAT = "dpr-backup", VERSION = 1;
  const PREFIXES = ["dpr.", "partySim."];
  // Stores that are a map of id -> record: merged record by record.
  const MAPS = ["dpr.savedCharacters", "dpr.savedParties", "dpr.savedSweeps"];
  const mine = k => PREFIXES.some(p => String(k).startsWith(p));
  function collect() {
    const keys = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (mine(k)) keys[k] = localStorage.getItem(k); } } catch (e) { /* storage blocked: nothing to back up */ }
    return { format: FORMAT, version: VERSION, when: new Date().toISOString(), keys };
  }
  const count = (keys, k) => { try { return Object.keys(JSON.parse(keys[k] || "{}") || {}).length; } catch (e) { return 0; } };
  // What a backup holds, in words.
  const describe = b => `${count(b.keys, MAPS[0])} characters, ${count(b.keys, MAPS[1])} parties, ${count(b.keys, MAPS[2])} sweeps${b.keys["dpr.day"] ? ", an edited day" : ""}`;
  const fileText = () => JSON.stringify(collect(), null, 1);
  function parseFile(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { return { errors: ["This isn't a backup file: it can't be read as JSON."] }; }
    if (!data || data.format !== FORMAT) return { errors: ["This isn't a backup file."] };
    if (!(data.version <= VERSION)) return { errors: [`This file is version ${data.version}, and this copy reads up to version ${VERSION}. Update this copy first.`] };
    if (!data.keys || typeof data.keys !== "object" || !Object.keys(data.keys).every(k => mine(k) && typeof data.keys[k] === "string")) return { errors: ["The file has nothing this copy can restore."] };
    return { backup: data, errors: [] };
  }
  // replace: true puts the file's data in place of what's here. Returns { added, kept, errors }.
  function restore(backup, replace) {
    let added = 0, kept = 0;
    try {
      if (replace) {
        const gone = [];
        for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (mine(k)) gone.push(k); }
        gone.forEach(k => localStorage.removeItem(k));
      }
      for (const [k, text] of Object.entries(backup.keys)) {
        const had = localStorage.getItem(k);
        if (had === null) { localStorage.setItem(k, text); added += MAPS.includes(k) ? count(backup.keys, k) : 1; continue; }
        if (!MAPS.includes(k)) { kept++; continue; }
        const here = JSON.parse(had || "{}") || {}, there = JSON.parse(text || "{}") || {};
        for (const [id, rec] of Object.entries(there)) { if (here[id]) kept++; else { here[id] = rec; added++; } }
        localStorage.setItem(k, JSON.stringify(here));
      }
    } catch (e) { return { added, kept, errors: ["This browser wouldn't store it (its storage may be full or blocked)."] }; }
    return { added, kept, errors: [] };
  }
  // How much of the browser's storage the simulator uses, in characters (browsers allow about 5 million for a site).
  const size = () => Object.entries(collect().keys).reduce((s, [k, v]) => s + k.length + v.length, 0);
  window.DPR_BACKUP = { collect, describe, fileText, parseFile, restore, size, FORMAT, VERSION };
})();
