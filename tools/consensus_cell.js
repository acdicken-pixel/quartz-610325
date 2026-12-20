// One cell of the broader consensus matrix (imports/AB_LEVEL_UP_TEST_PLAN.md 8b), run headless on lab.html by tools/consensus_run.py.
// The runner puts the cell in front of this file as `const CELL = {...};`. A cell: { id, base: a shipped build id, variant: { id,
// abilities: { str: -1, con: +1 }, weapon, offhand, shield, fightingStyle }, partners: [build ids], level, day: "standard" | "nova" |
// "long", enemies: "mixed" | "horde" | "solo" | "leader" | "matched", flags: { guides, dips, weapons, noItems } }.
// Returns the advisor's whole ranking for the member (seat 0), or { error }.
const DAYS = {
  standard: { fights: ["low", "moderate", "moderate", "high"], restsAfter: [2] },
  nova: { fights: ["high"], restsAfter: [] },
  long: { fights: ["low", "moderate", "moderate", "high", "moderate", "low"], restsAfter: [2, 4] },
};
const d = DAYS[CELL.day || "standard"];
DPR_DAY.set({ fights: d.fights, enemies: d.fights.map(() => CELL.enemies || "mixed"), restsAfter: d.restsAfter, rounds: 4 });
const base = DPR_BUILDS.find(b => b.id === CELL.base);
if (!base || !base.sheet) return { id: CELL.id, error: `no sheet for ${CELL.base}` };
let member = CELL.base, sheets = [];
if (CELL.variant) {
  const v = CELL.variant, sh = JSON.parse(JSON.stringify(base.sheet));
  sh.id = v.id; sh.name = `${base.sheet.name} (${v.label || v.id})`; delete sh.featSheet; sh.hidden = true;
  if (v.swap) { const [a, b] = v.swap, x = sh.abilities[a]; sh.abilities[a] = sh.abilities[b]; sh.abilities[b] = x;
    // the sheet's planned ASIs follow the swap (a +1 STR at 4 becomes +1 DEX)
    for (const e of Object.values(sh.asi || {})) if (e && typeof e === "object") { const ea = e[a], eb = e[b]; delete e[a]; delete e[b]; if (ea) e[b] = ea; if (eb) e[a] = eb; } }
  for (const [k, n] of Object.entries(v.abilities || {})) sh.abilities[k] += n;
  // classes { level: class } (package AI, AI5: the Sorlock's Warlock levels): the sheet's class at those levels; the level after goes
  // back to the class the sheet had there (a sheet's later levels follow its last named class).
  if (v.classes) {
    const was = Object.assign({}, sh.classes || {}), at = l => { for (let k = l; k >= 1; k--) if (was[k]) return was[k]; return null; };
    sh.classes = Object.assign({}, was);
    for (const [l, c] of Object.entries(v.classes)) { const nx = Number(l) + 1; if (!was[nx] && !v.classes[nx]) sh.classes[nx] = at(nx); sh.classes[l] = c; }
    // The levels given to the other class put the plan's own class levels later: its Ability Score Improvements (and a subclass named
    // at a level) move up as many character levels, past 20 dropped.
    const moved = Object.keys(v.classes).map(Number).filter(l => String(v.classes[l]).split(":")[0] !== String(at(l) || "").split(":")[0]);
    const shift = l => l + moved.filter(m => m <= l).length;
    if (moved.length && sh.asi) sh.asi = Object.fromEntries(Object.entries(sh.asi).map(([l, e]) => [shift(Number(l)), e]).filter(([l]) => l <= 20));
    if (moved.length) for (const l of Object.keys(was).map(Number).sort((x, y) => y - x)) {
      if (v.classes[l] || !String(was[l]).includes(":")) continue;
      const to = shift(l); if (to !== l && to <= 20 && !v.classes[to]) { sh.classes[to] = was[l]; if (!v.classes[l]) sh.classes[l] = String(was[l]).split(":")[0]; }
    }
  }
  // A planned feat the swapped build no longer qualifies for (a longbow Fighter on STR 8 can't take Great Weapon Master) becomes
  // +2 to the main ability; the advisor still makes its own pick at the cell's level (12 Dec 2026: three X1 longbow cells failed).
  if (v.swap) for (let pass = 0; pass < 4; pass++) {
    const bad = (DPR_CLASSES.check(sh) || []).map(x => /Level (\d+): .*prerequisite not met/.exec(x.text || x.message || "")).filter(Boolean);
    if (!bad.length) break;
    for (const m of bad) sh.asi[m[1]] = { [v.main || v.swap[1]]: 2 };
  }
  if (v.weapon) {
    sh.weapon = v.weapon; sh.shield = !!v.shield;
    if (v.offhand) sh.offhand = v.offhand; else delete sh.offhand;
    delete sh.gear;
  }
  if ("fightingStyle" in v) { if (v.fightingStyle) sh.fightingStyle = v.fightingStyle; else delete sh.fightingStyle; }
  const errs = (DPR_CLASSES.check(sh) || []).filter(x => x.level === "error" || x.kind === "error");
  if (errs.length) return { id: CELL.id, error: "variant fails the build check: " + errs.map(x => x.text || x.message || JSON.stringify(x)).join("; ").slice(0, 400) };
  member = sh.id; sheets = [sh];
}
const t0 = performance.now();
const r = await DPR_LAB_RUN.advise([member].concat(CELL.partners), 0, CELL.level, CELL.flags || {}, sheets);
const engine = (await SIM_POOL.engineVersion()).id;
return Object.assign({ id: CELL.id, engine, secs: Math.round((performance.now() - t0) / 1000), day: DPR_DAY.current() }, r);
