// The plan engine (DPR): dice, damage means, and the chances to hit and to fail a save.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.DPR_PARTS.
(function () {
  "use strict";
  const E = window.DPR_PARTS = window.DPR_PARTS || { link: [] };
  // From the parts before this one.
  const {
    fill, num, typeMult
  } = E;

  // ---------- dice ----------
  // "2d6+1d8+5-1" -> { dice: [[2,6],[1,8]], flat: 4 }
  const parseCache = new Map();
  function parseDamage(text) {
    const key = String(text);
    if (!parseCache.has(key)) parseCache.set(key, parseDamageText(key));
    return parseCache.get(key);
  }
  function parseDamageText(text) {
    const out = { dice: [], flat: 0 };
    const s = String(text).replace(/\s+/g, "");
    if (!s) return out;
    // A flat part may be a decimal (a filled "{wis / 2}", a spread-out heal: Import P 3f-2 fix; before, "2.5" read as 2 + 5).
    const re = /([+-]?)(\d*)d(\d+)|([+-]?)(\d+(?:\.\d+)?)/g;
    let m;
    while ((m = re.exec(s))) {
      if (m[3]) {
        const n = (m[2] === "" ? 1 : Number(m[2])) * (m[1] === "-" ? -1 : 1);
        if (n) out.dice.push([n, Number(m[3])]);
      } else if (m[5]) {
        out.flat += Number(m[5]) * (m[4] === "-" ? -1 : 1);
      }
    }
    return out;
  }

  function dieMean(sides, gwf) {
    let total = 0;
    for (let k = 1; k <= sides; k++) {
      if (gwf === "2024") total += Math.max(k, 3);           // treat 1s and 2s as 3
      else if (gwf === "2014") total += k <= 2 ? (sides + 1) / 2 : k;  // reroll 1s and 2s once
      else total += k;
    }
    return total / sides;
  }

  // Dice modifiers (building block 2): component.dice = { min, reroll, best2, gainOnly }.
  //   min n     a die showing less than n counts as n (Elemental Adept: 2; Great Weapon Fighting
  //             2024 is the same as min 3).
  //   reroll k  up to k dice showing less than their average are rerolled once, the lowest first,
  //             and the new roll stands (Empowered Spell). min applies to the new roll too.
  //   best2     the whole roll is made twice and the better total kept (Savage Attacker).
  //   ones      every die showing 1 is rerolled once and the new roll stands (Tavern Brawler, 29 Nov 2026). min applies to the
  //             new roll too.
  //   gainOnly  the component adds only what the modifier gains over a plain roll of its dice:
  //             a once-a-turn tweak to another component's dice, used as a firstHit rider.
  // All exact expected values, cached by dice and modifier.
  const diceCache = new Map();
  const faces = (sides, min) => Array.from({ length: sides }, (_, i) => Math.max(i + 1, min || 0));
  function diceSum(dice, mods) {   // dice: [[n, sides], ...] with n > 0
    const key = JSON.stringify([dice, mods.min || 0, mods.reroll || 0, !!mods.best2, !!mods.ones]);
    if (diceCache.has(key)) return diceCache.get(key);
    const plain = s => faces(s, mods.min).reduce((a, v) => a + v, 0) / s;
    // ones: a 1 (face 1, before min) becomes a fresh roll's mean.
    const mean = s => (mods.ones ? (plain(s) + faces(s, mods.min).slice(1).reduce((a, v) => a + v, 0)) / s : plain(s));
    let total = dice.reduce((a, [n, s]) => a + n * mean(s), 0);
    if (mods.best2) {
      // Distribution of one roll's total, then E[max of two] = Σ x (F(x)² − F(x−1)²).
      let dist = new Map([[0, 1]]);
      for (const [n, s] of dice) for (let i = 0; i < n; i++) {
        const next = new Map();
        for (const [x, p] of dist) for (const v of faces(s, mods.min)) next.set(x + v, (next.get(x + v) || 0) + p / s);
        dist = next;
      }
      let F = 0;
      total = 0;
      for (const x of [...dist.keys()].sort((a, b) => a - b)) {
        const F2 = F + dist.get(x);
        total += x * (F2 * F2 - F * F);
        F = F2;
      }
    } else if (mods.reroll > 0) {
      // Each die's gain from a reroll is max(0, average − shown). The expected sum of the k largest
      // gains is ∫ E[min(k, N(x))] dx over x > 0, where N(x) counts dice with gain above x;
      // N is piecewise constant between the distinct gain levels, and a sum of independent
      // yes/no dice (counted exactly by convolution).
      const k = mods.reroll;
      const gains = dice.map(([n, s]) => ({ n, g: faces(s, mods.min).map(v => Math.max(0, mean(s) - v)) }));
      const levels = [...new Set(gains.flatMap(x => x.g).filter(g => g > 1e-12))].sort((a, b) => a - b);
      let prev = 0;
      for (const L of levels) {
        let count = [1];   // count[j] = P(j dice have gain ≥ L)
        for (const { n, g } of gains) {
          const q = g.filter(x => x >= L - 1e-12).length / g.length;
          for (let i = 0; i < n; i++) {
            const next = new Array(count.length + 1).fill(0);
            count.forEach((p, j) => { next[j] += p * (1 - q); next[j + 1] += p * q; });
            count = next;
          }
        }
        total += (L - prev) * count.reduce((a, p, j) => a + p * Math.min(k, j), 0);
        prev = L;
      }
    }
    diceCache.set(key, total);
    return total;
  }

  // Mean damage split into dice and flat parts, plus the dice part on a crit (dice doubled, and
  // a modifier like Empowered Spell applied to the doubled pool). mods: a dice-modifier object,
  // or a gwf string for compatibility ("2024" | "2014").
  const meansCache = new Map();
  function damageMeans(text, mods) {
    const key = text + "|" + (mods && typeof mods === "object" ? `${mods.min || 0},${mods.reroll || 0},${!!mods.best2},${!!mods.gainOnly},${!!mods.ones}` : mods || "");
    if (!meansCache.has(key)) meansCache.set(key, damageMeansOf(text, mods));
    return meansCache.get(key);
  }
  function damageMeansOf(text, mods) {
    const d = parseDamage(text);
    if (!mods || typeof mods === "string") {
      const dice = d.dice.reduce((s, [n, x]) => s + n * dieMean(x, mods), 0);
      return { dice, flat: d.flat, critDice: 2 * dice };
    }
    const pos = d.dice.filter(([n]) => n > 0), neg = d.dice.filter(([n]) => n < 0);
    const negMean = neg.reduce((s, [n, x]) => s + n * (x + 1) / 2, 0);
    const plain = { min: mods.min };
    let dice = diceSum(pos, mods) + negMean;
    let critDice = diceSum(pos.map(([n, x]) => [2 * n, x]), mods) + 2 * negMean;
    if (mods.gainOnly) {
      dice -= diceSum(pos, plain) + negMean;
      critDice -= diceSum(pos.map(([n, x]) => [2 * n, x]), plain) + 2 * negMean;
      return { dice, flat: 0, critDice };
    }
    return { dice, flat: d.flat, critDice };
  }
  // A component's dice modifiers at this level: its dice field (templates filled) and its gwf.
  function diceMods(c, vars) {
    const gwf = c.gwf !== undefined ? fill(c.gwf, vars) : "";
    if (!c.dice) return gwf || undefined;
    const m = {};
    for (const [k, v] of Object.entries(c.dice)) m[k] = typeof v === "string" ? num(v, vars) : v;
    if (gwf === "2024") m.min = Math.max(m.min || 0, 3);
    return m;
  }
  // The modifiers for a separate damage roll (a leap, another creature's attack): a once-a-roll
  // modifier (reroll, best2) was spent on the first roll; min and ones (every roll) still apply.
  const perRoll = m => (m && typeof m === "object" ? { min: m.min, ones: m.ones } : m);
  // A damage type chosen once for several creatures (a leaping orb, an area spell's other
  // creatures): from a list, the one that does best on average against them.
  function oneType(type, avg, ignoreResist) {
    if (!Array.isArray(type)) return type;
    return type.reduce((best, ty) => (avg(t => typeMult(ty, t, ignoreResist)) > avg(t => typeMult(best, t, ignoreResist)) ? ty : best), type[0]);
  }

  function addDamage(text, extraText, times) {
    if (!extraText || !times) return text;
    const e = parseDamage(extraText);
    const parts = [text];
    for (const [n, x] of e.dice) parts.push(`${n * times}d${x}`);
    if (e.flat) parts.push(String(e.flat * times));
    return parts.join("+");
  }

  // ---------- probabilities ----------
  function hitChances(bonus, ac, critOn, roll) {
    // "<roll>+luck" (Halfling Luck): a 1 on a die is rerolled, so each die does 5% better. Exact.
    const luck = typeof roll === "string" && roll.endsWith("+luck");
    if (luck) roll = roll.slice(0, -5);
    const k = luck ? 1.05 : 1;
    const c1 = k * (21 - critOn) / 20;
    const p1 = k * Math.min(Math.max((21 - (ac - bonus)) / 20, (21 - critOn) / 20, 0.05), 0.95);
    // Vex (weapon mastery): Advantage when the previous attack on this creature hit, taken as
    // happening with the attack's own hit chance.
    if (roll === "vex") {
      const a = hitChances(bonus, ac, critOn, luck ? "adv+luck" : "adv");
      return { p: p1 * a.p + (1 - p1) * p1, c: p1 * a.c + (1 - p1) * c1 };
    }
    const dice = roll === "elven" ? 3 : roll === "adv" ? 2 : 1;
    if (roll === "dis") return { p: p1 * p1, c: c1 * c1 };
    return { p: 1 - (1 - p1) ** dice, c: 1 - (1 - c1) ** dice };
  }

  // advantage: true (Advantage), "dis" (Disadvantage: Heightened Spell) or false. luck (Halfling Luck, 27 Nov 2026): a natural 1 on
  // each d20 rerolled once (only when a 1 fails: success below 1).
  function saveFail(dc, bonus, advantage, luck) {
    let success = Math.min(Math.max((21 - (dc - bonus)) / 20, 0), 1);
    if (luck && success < 1 && (dc - bonus) > 1) success += 0.05 * success;
    if (advantage === "dis") success = success ** 2;
    else if (advantage) success = 1 - (1 - success) ** 2;
    return 1 - success;
  }

  // This part's names, for the others.
  Object.assign(E, {
    parseCache, parseDamage, parseDamageText, dieMean, diceCache, faces, diceSum, meansCache, damageMeans, damageMeansOf, diceMods, perRoll, oneType,
    addDamage, hitChances, saveFail
  });
})();
