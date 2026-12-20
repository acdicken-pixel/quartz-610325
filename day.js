// The adventuring day, one setting for the DPR page, the party page and the builder (Adam, 5 Nov 2026):
// four fights of four rounds, a short rest after the second, and each fight a share of the day's
// long-rest resources by its XP budget. The engines read it through DPR_DAY; nothing else should
// hard-code a number of fights, rounds or rests. The party page's day editor saves the user's own
// day in the browser (dpr.day); every page then reads that one.
window.DPR_DAY = (() => {
  // fights: each fight's difficulty, in order. enemies: each fight's enemy recipe (the party page's
  // played day). restsAfter: the fights a short rest follows (1-based).
  const DEFAULT = { fights: ["low", "moderate", "moderate", "high"], enemies: ["mixed", "mixed", "mixed", "mixed"], restsAfter: [2], rounds: 4 };
  const DIFFS = ["low", "moderate", "high"], ENEMIES = ["mixed", "matched", "leader", "solo", "horde"];
  const LIMITS = { fights: [1, 12], rounds: [1, 10] };
  const KEY = "dpr.day";
  // 2024 DMG, XP Budget per Character (Low, Moderate, High). Also SIM.A.xpBudget.
  const XP = {
    1: [50, 75, 100], 2: [100, 150, 200], 3: [150, 225, 400], 4: [250, 375, 500],
    5: [500, 750, 1100], 6: [600, 1000, 1400], 7: [750, 1300, 1700], 8: [1000, 1700, 2100],
    9: [1300, 2000, 2600], 10: [1600, 2300, 3100], 11: [1900, 2900, 4100], 12: [2200, 3700, 4700],
    13: [2600, 4200, 5400], 14: [2900, 4900, 6200], 15: [3300, 5400, 7800], 16: [3800, 6100, 9800],
    17: [4500, 7200, 11700], 18: [5000, 8700, 14200], 19: [5500, 10700, 17200], 20: [6400, 13200, 22000],
  };
  const copy = d => JSON.parse(JSON.stringify(d));
  // A day made safe to use: known difficulties and enemies, 1-12 fights, rests only between fights,
  // 1-10 rounds. null when there's nothing usable.
  function clean(d) {
    if (!d || !Array.isArray(d.fights)) return null;
    const fights = d.fights.filter(x => DIFFS.includes(x)).slice(0, LIMITS.fights[1]);
    if (fights.length < LIMITS.fights[0]) return null;
    const enemies = fights.map((_, f) => (ENEMIES.includes((d.enemies || [])[f]) ? d.enemies[f] : "mixed"));
    const restsAfter = [...new Set((d.restsAfter || []).map(Number).filter(r => Number.isInteger(r) && r >= 1 && r < fights.length))].sort((a, b) => a - b);
    const rounds = Math.max(LIMITS.rounds[0], Math.min(LIMITS.rounds[1], Math.round(Number(d.rounds)) || DEFAULT.rounds));
    return { fights, enemies, restsAfter, rounds };
  }
  // The day in use: the saved one, else the default. Read again only when the saved text changes.
  let lastRaw, lastDay = copy(DEFAULT);
  function current() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { /* storage blocked: the default */ }
    if (raw !== lastRaw) {
      lastRaw = raw;
      let d = null;
      try { d = raw ? clean(JSON.parse(raw)) : null; } catch (e) { d = null; }
      lastDay = d || copy(DEFAULT);
    }
    return lastDay;
  }
  // Saves a day (cleaned first); returns what was saved, or null if it wasn't usable.
  function set(d) {
    const c = clean(d);
    if (!c) return null;
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { /* storage blocked: kept for this visit only */ lastRaw = JSON.stringify(c); lastDay = c; }
    return copy(current());
  }
  function reset() { try { localStorage.removeItem(KEY); } catch (e) { lastRaw = null; lastDay = copy(DEFAULT); } }
  const isDefault = (d = current()) => JSON.stringify(clean(d)) === JSON.stringify(clean(DEFAULT));
  // For cache keys: the day as text.
  const sig = () => JSON.stringify(current());
  const xpOf = (level, diff) => XP[Math.max(1, Math.min(20, level))][DIFFS.indexOf(diff)];
  // Each fight's XP per character at this level, in order: what its share of long-rest resources is by.
  const weights = (level, day = current()) => day.fights.map(d => xpOf(level, d));
  // The most fights between two short rests (a long rest ends the day).
  function restFights(day = current()) {
    let most = 0, from = 0;
    for (const r of day.restsAfter.concat(day.fights.length)) { most = Math.max(most, r - from); from = r; }
    return most;
  }
  // "Low, Moderate, short rest, Moderate, High" (names: { low: "Low", ... }).
  const label = (day = current(), names = { low: "Low", moderate: "Moderate", high: "High" }) =>
    day.fights.map((d, f) => names[d] + (day.restsAfter.includes(f + 1) ? ", short rest" : "")).join(", ");
  // The engines' ctx fields for this day: fights, rounds, short rests (count and where), and the
  // XP shares by level.
  const ctx = (day = current()) => ({ fights: day.fights.length, rounds: day.rounds, shortRests: day.restsAfter.length,
    restAfter: day.restsAfter.slice(), fightWeights: level => weights(level, day) });
  return { DEFAULT, DIFFS, ENEMIES, LIMITS, KEY, XP, clean, current, set, reset, isDefault, sig, xpOf, weights, restFights, label, ctx };
})();
