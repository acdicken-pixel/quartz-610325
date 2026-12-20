// The fight engine: hit points: going down, temporary hit points, healing.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.SIM._fight.
(function () {
  "use strict";
  const E = window.SIM._fight = window.SIM._fight || { link: [] };
  // From the parts before this one.
  const {
    HP_STEPS, allyBuff, allyUp, bloodiedP, damageTurn, put
  } = E;

  // ---------- hit points: going down, temporary hit points, healing (block 7) ----------
  // Each character's hit points are a probability distribution over HP_STEPS equal steps of its
  // max HP (index 0 = down, at 0 HP). A damage chunk (one enemy group's turn on it) is taken as a
  // Gamma distribution with the chunk's mean and a variance from its hits: events arrive at random,
  // each the chunk's mean damage per event with a spread of HIT_CV (so variance = mean × per-event
  // damage × (1 + HIT_CV²)). Temporary hit points (an expected amount) soak damage first.
  function lnGamma(z) {   // Lanczos
    const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
      12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lnGamma(1 - z);
    z -= 1;
    let x = c[0];
    for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
    const t = z + g + 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }
  // Regularized lower incomplete gamma P(k, x): series below k + 1, continued fraction above.
  function gammaP(k, x) {
    if (x <= 0) return 0;
    const lnPre = -x + k * Math.log(x) - lnGamma(k);
    if (x < k + 1) {
      let sum = 1 / k, term = sum;
      for (let n = 1; n < 500; n++) { term *= x / (k + n); sum += term; if (term < sum * 1e-12) break; }
      return Math.min(1, sum * Math.exp(lnPre));
    }
    let b = x + 1 - k, c = 1 / 1e-300, d = 1 / b, h = d;
    for (let n = 1; n < 500; n++) {
      const an = -n * (n - k);
      b += 2;
      d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1) < 1e-12) break;
    }
    return Math.max(0, 1 - Math.exp(lnPre) * h);
  }
  // Damage with this mean and variance on a grid of `step`, out to n steps: pmf[j] = P(damage ≈ j steps).
  function damagePmf(mean, variance, step, n) {
    const pmf = new Array(n + 1).fill(0);
    if (!(mean > 1e-9)) { pmf[0] = 1; return pmf; }
    const k = mean * mean / Math.max(variance, 1e-9), theta = Math.max(variance, 1e-9) / mean;
    let prev = 0;
    for (let j = 0; j <= n; j++) {
      const cdf = j === n ? 1 : gammaP(k, (j + 0.5) * step / theta);
      pmf[j] = Math.max(0, cdf - prev);
      prev = cdf;
      if (cdf > 1 - 1e-12) break;   // the rest is (numerically) zero: one creature's damage spans few steps
    }
    return pmf;
  }
  // A fresh character: all mass at full HP.
  const freshHp = (maxHp, temp = 0) => { const p = new Array(HP_STEPS + 1).fill(0); p[HP_STEPS] = 1; return { max: maxHp, p, temp }; };
  const hpMean = h => h.p.reduce((s, x, k) => s + x * k, 0) * h.max / HP_STEPS;
  // Move probability mass x to a fractional step position s (split between the two nearest steps).
  function putAt(p, s, x) {
    s = Math.max(0, Math.min(HP_STEPS, s));
    const lo = Math.floor(s), w = s - lo;
    p[lo] += x * (1 - w);
    if (w > 0) p[Math.min(HP_STEPS, lo + 1)] += x * w;
  }
  // Take a damage chunk (mean, variance) on character state h. Temporary HP soak first (their
  // expected use, E[min(temp, D)]). Returns { lost: expected HP lost, soaked, dropped: chance it
  // went down here }. relentless: { save, hp } — a CON save to stay at that HP instead (Relentless Rage).
  function takeDamage(h, mean, variance, relentless) {
    const step = h.max / HP_STEPS, n = HP_STEPS;
    // Temp HP: the chunk reduced by temp (as a shift of the grid), temp reduced by what it soaked.
    // Arcane Ward (h.ward, import package B2): it takes the damage first, then temporary HP.
    const tSteps = ((h.ward || 0) + h.temp) / step;
    const full = damagePmf(mean, variance, step, n + Math.ceil(tSteps) + 1);
    let soakedSteps = 0;
    const pmf = new Array(n + 1).fill(0);
    full.forEach((x, j) => {
      soakedSteps += x * Math.min(j, tSteps);
      const rest = Math.max(0, j - tSteps);
      if (rest >= n) pmf[n] += x; else putAt(pmf, rest, x);
    });
    const soaked = soakedSteps * step;
    const fromWard = Math.min(h.ward || 0, soaked);
    if (fromWard > 0) h.ward -= fromWard;
    h.temp = Math.max(0, h.temp - (soaked - fromWard));
    const before = hpMean(h), down0 = h.p[0];
    const p = new Array(n + 1).fill(0);
    p[0] = h.p[0];
    // Only the steps where the damage has any chance (most of a chunk's pmf is zero).
    let last = n;
    while (last > 0 && !(pmf[last] > 0)) last--;
    for (let k = 1; k <= n; k++) {
      if (!(h.p[k] > 0)) continue;
      let tail = 0;
      for (let j = 0; j <= last; j++) {
        if (j >= k) { tail += pmf[j]; continue; }
        p[k - j] += h.p[k] * pmf[j];
      }
      p[0] += h.p[k] * tail;
    }
    let dropped = p[0] - down0;
    if (relentless && dropped > 1e-12) {
      const stay = dropped * relentless.save;
      p[0] -= stay;
      // At least the lowest standing step (Import P 3e fix, 6 Dec 2026): 1 HP is below one step, and split by putAt most of the
      // mass kept up went back to 0 HP (down) with the use spent.
      putAt(p, Math.max(1, relentless.hp / step), stay);
      dropped -= stay;
      relentless.used = stay;
    }
    h.p = p;
    return { lost: Math.max(0, before - hpMean(h)), soaked, dropped };
  }
  // Heal amount on character state h with chance a: down → amount HP; otherwise + amount up to max.
  // Returns the expected HP restored.
  function healHp(h, amount, a) {
    if (!(a > 0) || !(amount > 0)) return 0;
    const step = h.max / HP_STEPS, before = hpMean(h);
    const p = h.p.map(x => x * (1 - a));
    h.p.forEach((x, k) => putAt(p, Math.min(HP_STEPS, (k === 0 ? 0 : k) + amount / step), x * a));
    h.p = p;
    return hpMean(h) - before;
  }

  // Regeneration (engine piece 12): amount back with chance a on the standing part of h only (not
  // someone down); bloodied: only the part below half its HP (Protective Spirit).
  function regenHp(h, amount, a, bloodied) {
    if (!(a > 0) || !(amount > 0)) return 0;
    const step = h.max / HP_STEPS, before = hpMean(h), p = h.p.slice();
    h.p.forEach((x, k) => {
      if (k === 0 || !(x > 0) || (bloodied && k >= HP_STEPS / 2)) return;
      p[k] -= x * a;
      putAt(p, Math.min(HP_STEPS, k + amount / step), x * a);
    });
    h.p = p;
    return hpMean(h) - before;
  }
  // Who a heal goes to: someone down first (the likeliest), otherwise the one missing the largest
  // share of its HP. selfOnly: the healer itself (Second Wind).
  const missing = h => Math.max(0, h.max - hpMean(h));
  // types (Death Coil's healing, Import P 3f): only allies of those creature types (not itself).
  function healTarget(F, S, ci, selfOnly, types) {
    const pool = selfOnly ? [ci] : types ? F.party.map((_, k) => k).filter(k => k !== ci && types.includes(F.party[k].creatureType)) : F.party.map((_, k) => k);
    const need = k => S.hp[k].p[0] * 1000 + missing(S.hp[k]) / S.hp[k].max;
    return pool.slice().sort((x, y) => need(y) - need(x))[0];
  }
  // Anyone in the party who'd gain from a heal.
  // Package AJ (15 Dec 2026; Adam: "Healing mid fight seems strange unless it's critical"; imports/AJ_CRITICAL_HEALS_RULINGS.md): a heal
  // during a fight only for someone critical: the chance it is down now, or drops before its next turn (its HP and temporary HP at or under
  // a round of the damage it has taken this fight), 1 in 3 or more.
  // Package AN (AN4, 18 Dec 2026; imports/AN_SOFT_CHOICES_RULINGS.md): a ramp, not a line. The weight a heal may take of a turn: 0 below a
  // 1-in-4 chance, 1 at 5 in 12 or more, straight between (centred on AJ's 1 in 3). A chance sitting on AJ's line moved a whole heal turn
  // a round (the Warlock 4 day: Lay on Hands in round 1 or round 2 on one point of the Warlock's CHA). cfg.blendNearTies false: the line.
  const CRIT_LO = 1 / 4, CRIT_HI = 5 / 12;
  function critP(F, S, k) {
    const h = S.hp[k], rate = S.r > 1 && S.takenTotal ? S.takenTotal[k] / (S.r - 1) : S.rd ? S.rd.taken[k] : 0;
    const lim = (rate - (h.temp || 0)) * HP_STEPS / h.max;
    let p = h.p[0];
    for (let i = 1; i <= lim && i < h.p.length; i++) p += h.p[i];
    return p;
  }
  function critWeight(F, S, k) {
    const p = critP(F, S, k);
    if (F.cfg.blendNearTies === false || F.cfg.critRamp === false) return p >= 1 / 3 ? 1 : 0;   // cfg.critRamp false: AN1's blend alone
    return Math.max(0, Math.min(1, (p - CRIT_LO) / (CRIT_HI - CRIT_LO)));
  }
  const critical = (F, S, k) => critWeight(F, S, k) > 1e-9;
  // The largest weight among those a heal could go to (anyCritical: any above 0).
  const anyCritWeight = (F, S, ci, types, selfOnly) => (selfOnly ? critWeight(F, S, ci)
    : Math.max(0, ...F.party.map((_, k) => (!types || (k !== ci && types.includes(F.party[k].creatureType)) ? critWeight(F, S, k) : 0))));
  const anyCritical = (F, S, ci, types, selfOnly) => anyCritWeight(F, S, ci, types, selfOnly) > 1e-9;
  const anyHurt = (F, S, ci, types) => F.party.some((_, k) => missing(S.hp[k]) > 0.5 && (!types || (k !== ci && types.includes(F.party[k].creatureType))));
  // maxExtra: what the heal's dice would add at their maximum (healMaxExtra), given in the share of the target under an ally
  // effect with healMax (Beacon of Hope, import package B1).
  // die (Enveloping Mist's Life Cocoon, Import P 3f-3 fixes): the mean of one of the heal's dice (none: no cocoon, Lay on Hands).
  function giveHeal(F, S, from, t, amount, a, name, opts, maxExtra = 0, die = 0) {
    if (maxExtra > 0 && F.on) amount += maxExtra * allyBuff(S, t, "healMax");
    // allyEffect.healedBonus (Vampiric Blood, Import P 3f-5 fixes): more on each heal it receives while the spell is up on it.
    let hb = 0;
    if (F.on && S.allyFx) for (const x of S.allyFx) { const v = ((SIM.SPELLS[x.spell] || {}).allyEffect || {}).healedBonus; if (v && x.targets.includes(t)) hb += v * allyUp(S, x); }
    const got = healHp(S.hp[t], amount + (F.party[t].healedBonus || 0) + hb, a);
    S.healed[t] += got;
    put(S, opts, S.r, F.party[from].id, F.party[t].id, `healed:${name}`, got);
    // Enveloping Mist (Import P 3f-3): its heals wrap the target in a Life Cocoon, one of the heal's dice (taken as a d8) as temporary HP.
    if (F.on && F.party[from].envelopingMist && amount > 0 && die > 0) S.hp[t].temp += a * Math.max(0, die - S.hp[t].temp);
    // Beacon of Light (Oath of the Holy, Import P 3f-2): the beacon ally regains half as much, while the beacon is up on it.
    if (F.on && S.allyFx) for (const x of S.allyFx) if (x.ci === from && x.spell === "beaconOfLight") for (const b of x.targets) if (b !== t && b !== from) {
      const g2 = healHp(S.hp[b], (amount + (F.party[b].healedBonus || 0)) / 2, a * allyUp(S, x));
      S.healed[b] += g2;
      put(S, opts, S.r, F.party[from].id, F.party[b].id, "healed:Beacon of Light", g2);
    }
    return got;
  }
  // A heal's dice at their maximum less their mean ("2d8+3" → 7), the caster's vars filled in first.
  const healMaxExtra = (text, vars) => {
    const s = String(vars ? DPR.fill(text, vars) : text);
    return Math.max(0, DPR.parseDamage(s).dice.reduce((t, [n, sides]) => t + n * sides, 0) - DPR.damageMeans(s).dice);
  };
  // Arcane Ward's recharge (import package B2): an Abjuration spell cast with a slot of this level, with chance a: + 2 × level, up to its max.
  function wardRecharge(F, S, ci, id, level, a) {
    const c = F.party[ci];
    if (!c.arcaneWard || !(a > 0) || ((window.DPR_SPELLS || {})[id] || {}).school !== "A") return;
    S.hp[ci].ward = Math.min(c.arcaneWard, (S.hp[ci].ward || 0) + 2 * level * a);
  }
  // A temporary-HP amount: a number or dice (False Life: "2d4+4").
  // A template ("{2 * bardDie}") is filled with the caster's vars.
  const tempAmount = (v, vars) => (typeof v === "number" ? v : (m => m.dice + m.flat)(DPR.damageMeans(vars ? String(DPR.fill(v, vars)) : v)));
  // Temporary HP (they don't add up: with chance a the higher amount stays).
  // from: the party member giving it (8 Dec 2026, Adam: "Let's do ... 2"): kept on the HP record (by: { giver: temporary HP it put
  // there }), so what the temporary HP soak is credited to whoever gave it.
  function giveTemp(S, t, amount, a, from) {
    const add = a * Math.max(0, amount - S.hp[t].temp);
    S.hp[t].temp += add;
    if (from !== undefined && from !== null && add > 0) { const by = S.hp[t].by || (S.hp[t].by = {}); by[from] = (by[from] || 0) + add; }
  }

  // The mean of a heal's first die ("2d8+4": 4.5), for the Life Cocoon.
  const dieMean = s => { const m = /d(\d+)/.exec(String(s)); return m ? (Number(m[1]) + 1) / 2 : 0; };
  // A heal that isn't a spell (Lay on Hands, Second Wind): Lay on Hands spends only what the target
  // is missing, up to what's left of this fight's share of the pool.
  function healTurn(F, S, ci, id, opts) {
    const h = F.heals[ci].find(x => x.id === id), up = S.actorUp === undefined ? 1 : S.actorUp;
    const t = healTarget(F, S, ci, h.targets === "self", h.onlyTypes);
    let amount, a;
    if (h.pool) {
      amount = Math.min(S.healLeft[ci][id] || 0, Math.max(1, missing(S.hp[t])));
      a = up;
      S.healLeft[ci][id] = Math.max(0, (S.healLeft[ci][id] || 0) - amount * a);
    } else {
      amount = h.amount;
      a = Math.min(up, S.healLeft[ci][id] || 0);
      S.healLeft[ci][id] = Math.max(0, (S.healLeft[ci][id] || 0) - a);
    }
    const healed = giveHeal(F, S, ci, t, amount, a, h.name, opts, h.pool ? 0 : h.maxExtra || 0, h.dice ? dieMean(DPR.fill(h.dice, F.party[ci].vars)) : 0);
    // healExtra layOnHands (Lightbringer's Aura, Import P 3f-2 fixes): its die on Lay on Hands too, on a Bloodied target.
    const hx = F.party[ci].healExtra;
    if (hx && hx.layOnHands && h.id === "layOnHands") giveHeal(F, S, ci, t, hx.mean, a * (hx.bloodied ? bloodiedP(S, t) : 1), h.name, opts);
    S.healCost += healed * (h.laterWorth || 0);
    if (h.bonusAction) damageTurn(F, S, ci, opts, null, { limited: "bonus" });   // a heal that isn't a spell: the bonus action only (package AF)
    return { a, target: t, healed };
  }

  // This part's names, for the others.
  Object.assign(E, {
    lnGamma, gammaP, damagePmf, freshHp, hpMean, putAt, takeDamage, healHp, regenHp, missing, healTarget, anyHurt, critical, critWeight, anyCritical, anyCritWeight, giveHeal, healMaxExtra, tempAmount, giveTemp, wardRecharge,
    healTurn
  });
})();
