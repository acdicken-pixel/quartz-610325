// The fight engine: creature spellcasting (Counterspell, Dispel Magic, Shield, concentration).
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.SIM._fight.
(function () {
  "use strict";
  const E = window.SIM._fight = window.SIM._fight || { link: [] };
  // From the parts before this one.
  const {
    COND, ROW, VARIANTS, alive, allySave, blessP, condP, fxOf, put, standingP
  } = E;
  // From the parts after this one: functions, bound once every part has loaded (the last file runs E.link).
  let takeSlots, wardRecharge;
  E.link.push(() => { ({
    takeSlots, wardRecharge
  } = E); });

  // ---------- creature spellcasting ----------
  // Each creature carries its chance of still having Counterspell, Dispel Magic and Shield this
  // fight (e.counter, e.dispel, e.shield), the share of its reaction used this round (e.react), and
  // the chance its Shield is up (e.shieldUp, until its next turn). A creature that has lost its turn
  // (incapacitated) or stands in the party's Silence can't cast them.
  // Aura of Protection on c's saves: allies in the aura's band always; aura.otherShare (class templates:
  // 0.5) is the chance someone in the other band is within reach, taken as that share of the bonus
  // (exact for a save's fail chance except at the d20's ends).
  // Fixed for a fight (the party's auras and places): kept per fight and character (speed only, 4 Dec 2026).
  const auraKept = new WeakMap();
  const auraOn = (F, c) => {
    let m = auraKept.get(F);
    if (!m) auraKept.set(F, m = new Map());
    if (m.has(c)) return m.get(c);
    const v = Math.max(0, ...F.party.filter(o => o !== c && o.aura).map(o => o.auraBonus * (o.aura.position === c.position ? 1 : o.auraOther)));
    m.set(c, v);
    return v;
  };
  // Package AO (AO9, AO11): on its turn it needs its turn; a reaction (Counterspell, Shield) only that it isn't Incapacitated. Slowed:
  // a spell with a Somatic component fails a quarter of the time (2024 Slow), taken as every spell.
  const castAble = (F, S, i) => { const fx = fxOf(F, S, i); return alive(F, S, i) ? (1 - fx.loseTurn) * (1 - fx.silenced) * (1 - 0.25 * fx.slowed) : 0; };
  const reactCast = (F, S, i) => { const fx = fxOf(F, S, i); return alive(F, S, i) ? (1 - fx.incap) * (1 - fx.silenced) * (1 - 0.25 * fx.slowed) : 0; };

  // Counterspell on a party spell of 2nd level or higher that is cast with chance `share` (1 for a
  // spell the simulator chose; the share of the day's fights for a plan turn). The creatures that
  // still have it and a free reaction use it (pooled: at most one counters each cast); the caster
  // makes a CON save against the creature's DC (2024: on a failure the spell has no effect, the
  // action is wasted, and a spell slot isn't spent). Returns the chance this cast is countered.
  function counterTry(F, S, ci, share, name, opts) {
    if (!F.creatureSpells || !(share > 1e-9)) return 0;
    const c = F.party[ci], bonus = auraOn(F, c) + 2.5 * blessP(F, S, ci) + allySave(S, ci);
    let pool = 0;
    const caps = S.creatures.map((e, i) => {
      if (!(e.counter > 1e-9)) return 0;
      const cap = e.counter * reactCast(F, S, i) * Math.max(0, 1 - e.react - e.shieldUp) * (1 - reactBlocked(e, S));   // reaction not on Counterspell or Shield yet
      pool += cap;
      return cap;
    });
    if (!(pool > 1e-9)) return 0;
    const use = share * Math.min(1, pool);
    let q = 0;
    caps.forEach((cap, i) => {
      if (!(cap > 0)) return;
      const k = use * cap / pool, e = S.creatures[i];
      e.counter = Math.max(0, e.counter - k);
      e.react = Math.min(1, e.react + k);
      q += k * DPR.saveFail((F.creatures[i].rp || F.profs[F.creatures[i].gk]).saveDC, c.saves.con + bonus, false);
    });
    put(S, opts, S.r, "enemies", c.id, `countered:${name}`, q);
    return q / share;
  }

  // The party's Counterspell on a creature's spell that happens with chance `event` (its Dispel Magic,
  // a spell-cast condition try): each party member who knows it, still has a 3rd-level slot or higher
  // (this fight's share spread over the rounds left) and a free reaction, uses it; the creature makes a
  // CON save against that member's DC (Magic Resistance: Advantage). Spends the reaction and the slot
  // (charged at its worth). Returns the chance the spell is countered, given it's cast.
  const mrShare = new WeakMap();   // a monster group's share with Magic Resistance (fixed): kept (speed only, 4 Dec 2026)
  function counterTheirSpell(F, S, i, event, opts) {
    if (!F.on || !(event > 1e-9) || !F.party.some(c => c.counterspell)) return 0;
    const prof = F.creatures[i].rp || F.profs[F.creatures[i].gk];
    let mr = mrShare.get(prof);
    if (mr === undefined) mrShare.set(prof, mr = prof.rows.filter(r => r[ROW.mr] === 1).length / prof.rows.length);
    let keep = 1;
    F.party.forEach((c, h) => {
      if (!c.counterspell || !S.rd || !S.rd.busy) return;
      // counterFeature { resource, save } (Magic-User's Nemesis): its uses instead of 3rd-level slots,
      // and the creature's save of that ability (WIS) instead of CON.
      const cf = c.counterFeature && (S.res[h][c.counterFeature.resource] || 0) >= (c.counterFeature.cost || 1) - 1e-9 ? c.counterFeature : null;
      let slots = 0;
      if (cf) slots = S.res[h][cf.resource] / (cf.cost || 1);   // cost (Disrupt, Import P 3f-2 fixes): two soul fragments a use
      else if (c.counterSpellKnown) { const b = S.budget[h]; for (const L of Object.keys(b)) if (Number(L) >= 3) slots = slots + b[L]; }
      const u = Math.min(1, slots / Math.max(1, F.R - S.r + 1)) * standingP(F, S, h) * (1 - condP(S, h, COND.lose)) * Math.max(0, 1 - S.rd.busy[h]);
      if (!(u > 1e-9)) return;
      const sv = cf ? prof.rows.reduce((s, r) => s + r[ROW[cf.save || "wis"]], 0) / prof.rows.length : prof.conSave;
      const pf = (1 - mr) * DPR.saveFail(c.dc, sv, false) + mr * DPR.saveFail(c.dc, sv, true);
      S.rd.busy[h] += u * event;
      if (cf) S.res[h][cf.resource] = Math.max(0, S.res[h][cf.resource] - u * event * (cf.cost || 1));
      // counterRefund (Spell Breaker): the slot is kept when the spell isn't stopped.
      else { takeSlots(F, S, h, 3, u * event * (c.counterRefund ? pf : 1)); wardRecharge(F, S, h, "counterspell", 3, u * event); }
      keep *= 1 - u * pf;
      put(S, opts, S.r, c.id, F.creatures[i].id, "counterspell", u * event * pf);
    });
    return 1 - keep;
  }

  // Dispel Magic, a creature's action once a fight: it ends the concentration spell doing the party
  // most good per round, and the creature makes no attacks that turn. Worth, as damage a round: the
  // character's own damage it adds (a concentration buff in its plan, e.g. Conjure Minor Elementals),
  // plus the enemy damage its spells on creatures stop (a lost turn: all of that creature's damage;
  // other effects: 30% of it) and 20% of one creature's damage for each ally it protects. Taken to
  // succeed whatever the spell's level. Returns the share of this creature's turn it used.
  function dispelTurn(F, S, i, able, opts) {
    const e = S.creatures[i];
    if (!F.creatureSpells || !(e.dispel > 1e-9) || !(able > 1e-9)) return 0;
    const gk = F.creatures[i].gk, dpr = (F.creatures[i].rp || F.profs[gk]).dpr;
    const avgR = arr => arr.reduce((s, x) => s + x, 0) / arr.length;
    const worth = ci => {
      if (!(S.conc[ci] > 0.05) || !(F.usesConc[ci] > 0 || S.concOwner[ci])) return 0;
      let v = 0;
      if (!S.concOwner[ci]) v += Math.max(0, avgR(F.P(ci, gk).primary) - avgR(F.P(ci, gk, VARIANTS.noConc).primary));
      S.creatures.forEach((x, k) => {
        for (const f of x.fx) if (f.ci === ci && f.conc) v += f.p * (F.creatures[k].rp || F.profs[F.creatures[k].gk]).dpr * (f.flags.loseTurn ? 1 : 0.3);
      });
      for (const a of S.allyFx) if (a.ci === ci) v += a.p * 0.2 * dpr * a.targets.length;
      return S.conc[ci] * v;
    };
    const best = F.party.map((_, ci) => ({ ci, v: worth(ci) })).sort((x, y) => y.v - x.v)[0];
    // Only when ending it is worth more, over the rounds it would still last, than its own turn's damage.
    if (!best || !(best.v * Math.max(1, F.R - S.r + 1) > dpr)) return 0;
    const u = e.dispel * able;
    e.dispel -= u;
    // The party's Counterspell can stop it (the creature's action is wasted either way).
    S.conc[best.ci] *= 1 - u * (1 - counterTheirSpell(F, S, i, u, opts));
    put(S, opts, S.r, F.creatures[i].id, F.party[best.ci].id, "dispelled", u);
    return u;
  }

  // Chance creature e can't take reactions at all now (noReact effects: Holy Word).
  // Package AP (AP7): a concentration effect's block lasts only while the caster concentrates (Slow, Confusion).
  const reactBlocked = (e, S) => 1 - e.fx.reduce((k, x) => k * (x.flags && x.flags.noReact ? 1 - x.p * (x.conc && S ? S.conc[x.ci] : 1) : 1), 1);

  // Shield on the creature character ci attacks: up already this round, or cast (its reaction) on
  // the turn's first hit, taken as halfway through the turn. Returns the chance this turn's attacks
  // face it, and marks the new casts.
  function shieldOn(F, S, ci, i, opts) {
    const e = S.creatures[i];
    if (!F.creatureSpells || !(e.shield > 1e-9 || e.shieldUp > 1e-9)) return 0;
    const ai = F.attackInfo(ci, F.creatures[i].gk), anyHit = 1 - (1 - ai.hit) ** ai.n;
    // e.shield is already the chance it still has it (so hasn't cast it); e.react here is only what
    // Counterspell took, and a cast Shield shows in e.shieldUp.
    const fresh = e.shield * reactCast(F, S, i) * Math.max(0, 1 - e.react) * (1 - reactBlocked(e, S)) * anyHit * (S.actorUp === undefined ? 1 : S.actorUp);
    const u = e.shieldUp + 0.5 * fresh;
    e.shield = Math.max(0, e.shield - fresh); e.shieldUp = Math.min(1, e.shieldUp + fresh);
    if (fresh > 1e-9) put(S, opts, S.r, F.creatures[i].id, F.creatures[i].id, "shieldCast", fresh);
    return u;
  }

  // A creature's concentration: the conditions its spells put on the party (S.cond[..][..].src[i])
  // end when it is brought down, or with the chance it fails the CON save (DC 10 or half the
  // damage, one save for a character's whole turn on it) when it takes damage.
  // from: the character whose damage it is; Concentration Breaker (Mage Slayer) gives the save Disadvantage.
  function enemyConcHit(F, S, i, amount, opts, from) {
    if (!F.creatureSpells || F.cfg.kill === "pooled" || !(amount > 1e-9)) return;
    const e = S.creatures[i], prof = F.creatures[i].rp || F.profs[F.creatures[i].gk];
    // concDis (Buzzing Bee): Disadvantage on the save, with the chance the party's effect holds.
    const dc = Math.max(10, Math.floor(amount / 2));
    const breaker = from !== undefined && F.party[from] && F.party[from].concBreaker ? 1 : 0;
    const dis = 1 - (1 - breaker) * e.fx.reduce((k, x) => k * (x.flags && x.flags.concDis ? 1 - x.p * (x.conc ? S.conc[x.ci] : 1) : 1), 1);
    const b = e.alive ? (1 - dis) * DPR.saveFail(dc, prof.conSave, false) + dis * DPR.saveFail(dc, prof.conSave, "dis") : 1;
    enemyConcBreak(F, S, i, b, opts);
  }
  // Creature i's concentration ends with chance b: the conditions its spells hold on the party end in that share.
  function enemyConcBreak(F, S, i, b, opts) {
    if (!(b > 1e-12)) return;
    F.party.forEach((c, ci) => {
      for (const cd of Object.values(S.cond[ci])) {
        const part = (cd.src || {})[i];
        if (!(part > 1e-9)) continue;
        const x = Math.min(cd.p, part * b);
        cd.p -= x; cd.src[i] -= x;
        put(S, opts, S.r, F.creatures[i].id, c.id, "concBroken", x);
      }
    });
  }

  // This part's names, for the others.
  Object.assign(E, {
    auraOn, castAble, counterTry, counterTheirSpell, dispelTurn, reactBlocked, shieldOn, enemyConcHit, enemyConcBreak
  });
})();
