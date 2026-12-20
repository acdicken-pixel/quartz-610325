// The fight engine: rescues: what a reroll or bonus is worth on a miss or a failed save.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.SIM._fight.
(function () {
  "use strict";
  const E = window.SIM._fight = window.SIM._fight || { link: [] };

  // ---------- rescues (building block 3) ----------
  // Chance one use turns a missed attack into a hit, given it missed (hit: the attack's hit chance;
  // hasAdv: it already rolls with Advantage). A bonus or die is added after seeing the roll, with
  // the miss margin taken as evenly spread (exact for a single d20).
  function missToHit(r, hit, hasAdv) {
    if (hit <= 0 || hit >= 0.95) return 0;
    const room = 0.95 - hit, miss = 1 - hit;
    switch (r.kind) {
      case "autoHit": return room / miss;
      case "bonus": return Math.min(0.05 * r.amount, room) / miss;
      case "die": { let s = 0; for (let v = 1; v <= r.amount; v++) s += Math.min(0.05 * v, room); return s / r.amount / miss; }
      case "reroll": return hasAdv ? 1 - Math.sqrt(miss) : hit;   // one d20 again
      case "rerollAdv": { const m = hasAdv ? Math.sqrt(miss) : miss; return 1 - m * m; }   // two d20s again, the higher
      case "advantage": return hasAdv ? 0 : hit;                  // Advantage on a roll that has it adds nothing
      // floor10 (Adept of the Red Robes' Magical Balance, Import P 3c, E7b): a d20 of 9 or lower counts as 10. When a 10 hits (the attack
      // hits on 10 or more: hit >= 55%), every miss came from a roll of 9 or lower, so it turns every miss; otherwise a 10 still misses.
      case "floor10": return hit >= 0.55 - 1e-9 ? 1 : 0;
      default: return 0;
    }
  }
  // Chance one use turns a failed save into a success, given it failed (adv: the save has Advantage).
  function saveRescueChance(r, pf, adv) {
    if (pf <= 0) return 0;
    switch (r.kind) {
      case "bonus": return Math.min(0.05 * r.amount, pf) / pf;
      case "die": { let s = 0; for (let v = 1; v <= r.amount; v++) s += Math.min(0.05 * v, pf); return s / r.amount / pf; }
      // plus (Indomitable: + Fighter level): added to the new roll.
      case "reroll": { const one = adv ? Math.sqrt(pf) : pf, f = Math.max(0, one - 0.05 * (r.plus || 0)); return 1 - (adv ? f * f : f); }
      case "rerollAdv": { const f = adv ? Math.sqrt(pf) : pf; return 1 - f * f; }   // a reroll with Advantage (Reweave Fate)
      case "advantage": return adv ? 0 : 1 - pf;
      case "autoHit": return 1;   // the save succeeds instead (Noble Scion's Minor Wish)
      default: return 0;
    }
  }
  // Damage one use adds to character ci's attacks on group gk, net of what the resource would
  // otherwise add (a superiority die spent on Precision isn't a Maneuver's 1d8).
  function attackRescueGain(F, ci, gk, r) {
    const a = F.attackInfo(ci, gk);
    if (r.kind === "damage") return (r.amount + 1) / 2;   // a die added to a hit's damage (Combat Inspiration)
    const lost = r.opportunity ? r.opportunity * (1 - (1 - a.hit) ** a.n) : 0;
    // plusDie (Squire of Solamnia's Precise Strike, Import P 3c): + a die's average on the hit it makes.
    return Math.max(0, missToHit(r, a.hit, a.hasAdv) * (a.perHit + (r.plusDie ? (r.plusDie + 1) / 2 : 0)) - lost);
  }

  // This part's names, for the others.
  Object.assign(E, {
    missToHit, saveRescueChance, attackRescueGain
  });
})();
