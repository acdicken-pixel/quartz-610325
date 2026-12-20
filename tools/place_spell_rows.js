// Places the shipped sheets' spells on level rows (package T, U1-U4): run through tools/probe.py with --page=builder.html; it returns
// placedJson ({ sheet id: { spell: level | "drop" } }), which becomes data/spell_rows.js (party-* sheets left out, U4). With
// data/spell_rows.js already loaded the shipped sheets come placed, so a re-run reports only new or changed ones.
const ctx = Object.assign({ assumptions: DPR_ASSUMPTIONS, pool: "monsterBooks", mr: true, others: 0, countOthers: false }, DPR_DAY.ctx(DPR_DAY.DEFAULT));
const lv = sp => (sp || []).map(r => typeof r === "string" ? { id: r } : r);
const out = { sheets: 0, unplaced: 0, changed: [], placed: {}, left: {}, srcs: {} };
const builds = DPR_BUILDS.filter(b => b.sheet && !/^wow-/.test(b.id));
for (const b of builds) {
  const sh = b.sheet; out.sheets++;
  const sp = lv(sh.spells); const todo = sp.filter(r => !r.minLevel && !r.arcanum && !r.replaces);
  if (!todo.length) continue;
  S = JSON.parse(JSON.stringify(sh)); let res; try { res = placeOnRows(); } catch (e) { out.left[b.id] = "ERR " + e.message; continue; }
  const after = lv(S.spells);
  const ids = new Set(after.map(r => r.id)), map = {}; after.forEach(r => { const o = sp.find(x => x.id === r.id); if (r.minLevel && !(o && o.minLevel)) map[r.id] = r.minLevel; }); sp.forEach(r => { if (!ids.has(r.id)) map[r.id] = 'drop'; });
  if (!Object.keys(map).length) continue;
  out.unplaced++; out.placed[b.id] = map; if (res[1]) out.left[b.id] = res[1];
  const mk = spells => { const s = Object.assign({}, sh, { spells }); return Object.assign({}, b, DPR_CLASSES.expand(s), { id: b.id + "~", sheet: s }); };
  const b0 = mk(sh.spells), b1 = mk(S.spells), diff = [];
  for (const L of [1, 3, 5, 8, 11, 14, 17, 20]) { if (L > (b.maxLevel || 20)) continue; try { const x = DPR.simulateLevel(b0, L, ctx).day, y = DPR.simulateLevel(b1, L, ctx).day; if (Math.abs(x - y) > 1e-6) diff.push(`${L}: ${x.toFixed(2)}→${y.toFixed(2)}`); } catch (e) { diff.push(L + " ERR " + e.message); } }
  if (diff.length) out.changed.push(b.id + " " + diff.join(", "));
}
const fs = {}; for (const id of Object.keys(out.placed)) { const k = id.split("-")[0]; fs[k] = (fs[k] || 0) + 1; } out.byPrefix = fs;
return Object.assign(out, { placedCount: Object.keys(out.placed).length, placed: undefined, placedJson: JSON.stringify(out.placed) });
