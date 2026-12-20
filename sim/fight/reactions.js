// The fight engine: reactions and the round's share of each rescue.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.SIM._fight.
(function () {
  "use strict";
  const E = window.SIM._fight = window.SIM._fight || { link: [] };
  // From the parts before this one.
  const {
    A, COND, ROW, allySave, attackRescueGain, auraOn, blessP, condLand, condP, condWorth, dmg, evalNum, fxOf, hpLeft, hpMean, liveWeights,
    protectionsOn, recklessP, saveRescueChance, slotCharge, standing, standingP, takeSlots, typeMult, wardRecharge
  } = E;
  // From the parts after this one: functions, bound once every part has loaded (the last file runs E.link).
  let focusGroup;
  E.link.push(() => { ({
    focusGroup
  } = E); });

  // ---------- reactions (block 6) ----------
  const REACTIONS = new Set(["shield", "dodge", "immune", "halveHit", "reduce", "absorb", "rebuke", "attack"]);
  // One reaction attack by character hi against group gk: no Advantage (Reckless Attack covers only
  // its own turn), its main attack's damage per hit, plus a superiority die (Riposte), net of what
  // that die would otherwise add (a Maneuver's 1d8).
  function reactionAttackValue(F, hi, gk, r) {
    const a = F.attackInfo(hi, gk);
    const p1 = a.hasAdv ? 1 - Math.sqrt(1 - a.hit) : a.hit;
    const lost = r.opportunity ? r.opportunity * (1 - (1 - a.hit) ** a.n) : 0;
    // build.ownTurnFlat (Great Weapon Master's + PB): flat damage only on its own turn's Attack action, not on a reaction's attack.
    const c = F.party[hi], own = c.build && c.build.ownTurnFlat ? Number(DPR.fill(c.build.ownTurnFlat, c.vars)) || 0 : 0;
    return Math.max(0, p1 * (Math.max(0, a.perHit - own) + (r.die ? (r.die + 1) / 2 : 0)) - lost);
  }
  // Hellish Rebuke's damage on one of group gk's creatures: its save (Magic Resistance: Advantage)
  // and damage type, over the group's priced monsters.
  // dmg "hit" (Rebuke the Violent): the hit's own damage (perHit), its type left as it was (radiant
  // taken as the creature's normal damage). No dmg: an effect only (Chilling Retribution).
  function rebukeValue(F, hi, gk, r, perHit) {
    if (!r.dmg) return 0;
    const rows = F.profs[gk].rows, dc = r.dc !== undefined ? evalNum(r.dc, F.party[hi].vars) : F.party[hi].dc, half = r.noHalf ? 0 : 0.5;   // noHalf: nothing on a passed save (Raging Storm, Halo of Spores)
    const mean = r.dmg === "hit" ? perHit || 0 : (m => m.dice + m.flat)(DPR.damageMeans(String(DPR.fill(r.dmg, F.party[hi].vars))));
    return rows.reduce((s, row) => {
      const pf = r.save ? DPR.saveFail(dc, row[ROW[r.save]], row[ROW.mr] === 1) : 1;
      return s + mean * (pf + half * (1 - pf)) * (r.dmgType ? DPR.typeMult(r.dmgType, row) : 1);
    }, 0) / rows.length;
  }
  // Engine piece 7: what an effect on the creature that set a reaction off is worth per use, in the
  // choice's units, with the chance it lands. A lost turn: its damage for that turn on the party.
  // Disadvantage on its attacks: a quarter of that. Prone or Advantage on it: what Advantage adds to
  // the party's attacks on it until it stands (melee attackers only for Prone).
  function attackerEffectWorth(F, S, hi, gk, spec) {
    const prof = F.profs[gk], ef = spec.effect || {}, odds = F.effectOdds(gk, spec, hi);
    const turns = spec.turns ? Math.max(1, spec.turns - 1) : 1;
    let v = 0;
    if (ef.loseTurn) v += prof.dpr * turns * F.wKeep;
    else if (ef.attackDis || ef.poisoned || ef.restrained) v += 0.25 * prof.dpr * turns * F.wKeep;
    if (ef.prone || ef.advAll || ef.restrained || ef.loseTurn) {
      const gain = F.party.reduce((s, c, k) => {
        const ai = F.attackInfo(k, gk);
        // Package AP (AP14): Prone alone costs a ranged attacker (Disadvantage: both rolls must hit; with its own Advantage, a normal roll).
        if (ef.prone && !ef.advAll && !c.melee) return F.cfg.controlAP === false ? s : s - (ai.hasAdv ? ai.hitAdv - ai.hit : ai.hit - ai.hit * ai.hit) * ai.perHit * ai.n;
        return s + (ai.hasAdv ? 0 : ai.hitAdv - ai.hit) * ai.perHit * ai.n;
      }, 0);
      v += gain * F.wDeal / Math.max(1, standing(F, S));
    }
    return odds.p * v;
  }
  // A reaction's worth this round for holder hi: { val, opp, extra } in the rescue allocator's terms
  // (val per use, in score units; opp the expected number of triggers).
  function reactionWorth(F, S, hi, r, gk, def) {
    const d = def[hi], c = F.party[hi];
    const perTrigger = (total, events) => { const p = 1 - Math.exp(-events); return p > 1e-9 ? total / p : 0; };
    switch (r.kind) {
      // Cast on the first hit: that hit and the rest of the round face AC + 5.
      case "shield": return { val: perTrigger(d.atkDmg - d.atkDmg5, d.hits) * F.wKeep, opp: d.hits };
      // dodge (Elusive Brawler's Reactive Dodge, Import P 3f-3 fixes): after the hit, the round's later attacks at Disadvantage (about + 4
      // AC: four fifths of Shield's), not the hit that triggered it (half the round's attacks come after it).
      // immune (Divine Shield, Import P 3f-5): the hit and the round's later damage on it prevented.
      case "immune": return { val: perTrigger(d.atkDmg, d.hits) * F.wKeep, opp: d.hits };
      case "dodge": return { val: perTrigger(0.5 * 0.8 * (d.atkDmg - d.atkDmg5), d.hits) * F.wKeep, opp: d.hits };
      // With rebuke (Elemental Rebuke): its damage back at the attacker too.
      case "halveHit": return { val: (d.hits > 0 ? 0.5 * d.atkDmg / d.hits * F.wKeep : 0) + (r.rebuke ? rebukeValue(F, hi, gk, r.rebuke) * F.wDeal : 0), opp: d.hits };
      // Deflect Attacks: amount off one hit (of its types; all of them from Monk 13), at most the hit.
      case "reduce": {
        const share = r.types ? d.ofTypes(r.types).events / Math.max(1e-9, d.ofTypes(DPR.DAMAGE_TYPES).events) : 1;
        const off = d.hits > 0 ? (r.halve ? 0.5 * d.atkDmg / d.hits : Math.min(r.amountMean, d.atkDmg / d.hits)) : 0;
        // rebuke (Backlash, package 8): its damage back at the attacker too.
        return { val: off * Math.min(1, share) * F.wKeep + (r.rebuke ? rebukeValue(F, hi, gk, r.rebuke) * F.wDeal : 0), opp: d.hits * Math.min(1, share) };
      }
      case "absorb": {
        const t = d.ofTypes(r.types), a = F.attackInfo(hi, gk);
        const rider = c.melee && r.rider ? (m => m.dice + m.flat)(DPR.damageMeans(r.rider)) * (1 - (1 - a.hit) ** a.n) : 0;
        return { val: perTrigger(0.5 * t.dmg, t.events) * F.wKeep + rider * F.wDeal, opp: t.events };
      }
      // onFail (engine piece 7): an effect on the attacker too; trigger "hit": attack rolls that hit only.
      case "rebuke": return { val: rebukeValue(F, hi, gk, r, d.hits > 0 ? d.atkDmg / d.hits : 0) * F.wDeal + (r.onFail ? attackerEffectWorth(F, S, hi, gk, r.onFail) : 0),
        // trigger "saved" (Vigilant Rebuke, Beguiling Twist): a save it passes, share: of the kind that counts.
        opp: r.trigger === "hit" ? d.hits : r.trigger === "saved" ? d.savePieces * (r.share === undefined ? 1 : r.share) : d.hits + d.savePieces };
      case "attack": {
        // Sentinel: a creature within 5 ft hits someone else, taken as the creatures fighting the
        // other front-line characters. Retaliation: damaged by a creature (taken as within 5 ft).
        // Riposte: a creature misses it with a melee attack.
        // anyHitNearby (Prowling Retribution; Import P 3a, 6 Dec 2026): as allyHitNearby, its own hits too.
        const opp0 = r.trigger === "allyHitNearby" || r.trigger === "anyHitNearby"
          ? (c.position === "front" ? F.party.reduce((s, x, k) => s + ((k !== hi || r.trigger === "anyHitNearby") && x.position === "front" ? def[k].hits : 0), 0) : 0)
          : r.trigger === "missed" ? Math.max(0, d.atkN - d.hits)
          // bloodied (Scion's Bloodthirst): a creature dropping below half HP this round, taken as one
          // creature in two each round while any stand.
          : r.trigger === "bloodied" ? (standing(F, S) > 0 ? 0.5 : 0)
          // foeAttacks (Soul of Vengeance): the marked creature attacks someone, once a round while the
          // buff it needs (the vow) is up.
          // saveForced (Slayer's Counter): a creature's effect that calls for a save from the holder.
          : r.trigger === "saveForced" ? d.savePieces
          // closing (Reactive Strike): only as the sides close, in round 1, with a creature standing.
          : r.trigger === "closing" ? (S.r === 1 && standing(F, S) > 0 ? 1 : 0)
          : r.trigger === "foeAttacks" ? (standing(F, S) > 0 ? 3 * (r.needsBuff ? F.baseFirst(hi).buffShare[r.needsBuff] || 0 : 1) : 0)
          : d.hits + d.savePieces;
        // needsBuff on any other trigger: only while that buff of its own is up (Prowling Retribution in Wrath of the Wild).
        const opp = r.needsBuff && r.trigger !== "foeAttacks" ? opp0 * (F.baseFirst(hi).buffShare[r.needsBuff] || 0) : opp0;
        return { val: reactionAttackValue(F, hi, gk, r) * F.wDeal, opp };
      }
      default: return { val: 0, opp: 0 };
    }
  }

  // What the creatures still acting will aim at character ci this round, and what one rescue of
  // each kind is worth there: an attack given Disadvantage (Lucky), a hit rerolled (Silvery Barbs),
  // a failed save saved.
  function defenceInfo(F, S, ci) {
    const c = F.party[ci], critK = A.critDiceShare.value, buffShare = F.baseFirst(ci).buffShare;
    const aura = auraOn(F, c);
    const saveBonus = aura + 2.5 * blessP(F, S, ci) + allySave(S, ci);
    let atkN = 0, disV = 0, hits = 0, rrV = 0, atkDmg = 0, atkDmg5 = 0, savePieces = 0, atkDmgAdv = 0, atkDmgCrit = 0;
    const condSrc = [];   // block 10: each creature's turns aimed at ci (share × chance it acts)
    const saves = [], parts = [];   // parts: each creature's expected damage on ci before types, and its type mix
    S.creatures.forEach((e, i) => {
      const d = F.creatures[i], prof = d.rp || F.profs[d.gk];
      const a = F.cfg.kill === "pooled" ? Math.max(0, S.pool) / F.totalHp : (e.alive ? 1 : 0);
      const n = a * (1 - fxOf(F, S, i).loseTurn) * liveWeights(F, S, d, i)[ci] * prof.attacks;
      if (!(n > 1e-12)) return;
      const f = prof.attackShareFor(d.role);
      let typeF = 0;
      for (const [t, sh] of Object.entries(prof.typeMix)) typeF += sh * typeMult(c, t, buffShare);
      const piece = (prof.dpr / prof.attacks) * typeF;
      // Reckless Attack: enemies attack with Advantage with the chance it's in use this round.
      const pR = c.grantsAdvantage ? recklessP(F, S, ci) : 0;
      // With the creature's penalties and c's protections (block 4).
      const prot = protectionsOn(F, S, ci, d.gk), fx = fxOf(F, S, i);
      const bonus = prof.attackBonus - fx.attackMod - prot.reduce((s, x) => s + x.mod, 0), ac = c.ac + prot.reduce((s, x) => s + x.ac, 0);
      const at = rl => { const h = DPR.hitChances(bonus, ac, 20, rl); return h.p + h.c * critK; };
      const mixR = f2 => pR * f2("adv") + (1 - pR) * f2("normal");
      const hit = mixR(at);
      // Disadvantage (Lucky) cancels Reckless Attack's Advantage, or makes a normal roll Disadvantage.
      atkN += n * f; disV += n * f * (hit - (pR * at("normal") + (1 - pR) * at("dis"))) * piece;
      atkDmg += n * f * hit * piece;
      // Block 10: the same attacks with Advantage, and with Advantage and every hit a crit (paralyzed).
      const hAdv = DPR.hitChances(bonus, ac, 20, "adv");
      atkDmgAdv += n * f * (hAdv.p + hAdv.c * critK) * piece;
      atkDmgCrit += n * f * hAdv.p * (1 + critK) * piece;
      condSrc.push({ i, n: n / prof.attacks, hit, prof, gk: d.gk });
      atkDmg5 += n * f * mixR(rl => { const h = DPR.hitChances(bonus, ac + 5, 20, rl); return h.p + h.c * critK; }) * piece;   // behind Shield
      hits += n * f * hit; rrV += n * f * hit * (1 - DPR.hitChances(bonus, ac, 20, "normal").p) * piece;
      savePieces += n * (1 - f);
      let svShare = 0;
      for (const [ab, sh] of Object.entries(prof.saveMix)) {
        const adv = c.advSaves.includes(ab), ash = adv ? 0 : ((c.advSavesShare || {})[ab] || 0);
        const pf = (1 - ash) * DPR.saveFail(prof.saveDC, c.saves[ab] + saveBonus, adv, c.halflingLuck) + ash * DPR.saveFail(prof.saveDC, c.saves[ab] + saveBonus, true, c.halflingLuck);
        saves.push({ w: n * (1 - f) * sh * pf, pf, adv, piece, ab });
        svShare += sh * (pf + 0.5 * (1 - pf));
      }
      parts.push({ raw: (n * f * hit + n * (1 - f) * svShare) * (prof.dpr / prof.attacks), events: n * f * hit + n * (1 - f), mix: prof.typeMix });
    });
    const fails = saves.reduce((s, x) => s + x.w, 0);
    const info = { atkDmg, atkDmgAdv, atkDmgCrit };
    let tries = null;   // cond(): each creature's condition tries on ci, with their odds (made on the first call)
    // Damage of these types on ci this round (after its own resistances), and how many damaging
    // hits or effects carry them (Absorb Elements).
    const ofTypes = types => parts.reduce((s, x) => {
      const sh = types.reduce((k, t) => k + (x.mix[t] || 0) * typeMult(c, t, buffShare), 0);
      return { dmg: s.dmg + x.raw * sh, events: s.events + x.events * types.reduce((k, t) => k + (x.mix[t] || 0), 0) };
    }, { dmg: 0, events: 0 });
    return {
      atkN, hits, fails, atkDmg, atkDmg5, savePieces, ofTypes,   // atkDmg: expected attack-roll damage on ci this round
      disPerUse: atkN > 0 ? disV / atkN : 0,
      rerollPerUse: hits > 0 ? rrV / hits : 0,
      save: r => {
        if (!(fails > 0)) return { s: 0, perUse: 0 };
        let s = 0, v = 0;
        // saveAbilities: a rescue only for those saves (Mage Slayer's Guarded Mind).
        for (const x of saves) { const k = r.saveAbilities && !r.saveAbilities.includes(x.ab) ? 0 : saveRescueChance(r, x.pf, x.adv); s += x.w * k; v += x.w * k * 0.5 * x.piece; }
        return { s: s / fails, perUse: v / fails };
      },
      // Block 10: failed saves against conditions this round (fails) and what one rescue does on one:
      // the chance it turns the save (s) and the worth of that, in the choice's units (perUse).
      // The tries and their odds don't depend on the rescue, only what it does on a failed save: worked out on the first call
      // and kept for the others (allocateRescues asks once per rescue; nothing it changes in between is read here). Speed only,
      // the same sums in the same order (4 Dec 2026).
      cond: r => {
        if (!F.cfg.conditions) return { fails: 0, s: 0, perUse: 0 };
        if (!tries) {
          tries = [];
          for (const x of condSrc) for (const [cond, cd] of Object.entries(x.prof.conditions || {})) {
            if (!cd.save) continue;
            const l = condLand(F, S, ci, c, cond, cd, x.prof, x.hit);
            tries.push({ cond, l, x, w: x.n * cd.rate * l.pre * l.onSave, worth: undefined });
          }
        }
        let fails = 0, s = 0, v = 0;
        for (const t of tries) {
          if (r.conditions && !r.conditions.includes(t.cond)) continue;   // conditions: only these (Countercharm)
          const l = t.l, w = t.w;
          if (!(w * l.pf > 1e-9)) continue;
          const k = l.saves.reduce((q, y) => q + y.sh * y.pf * saveRescueChance(r, y.pf, y.adv), 0) / l.pf;
          if (t.worth === undefined) t.worth = condWorth(F, S, ci, t.cond, t.x.gk, l.keep, info);
          fails += w * l.pf; s += w * l.pf * k; v += w * l.pf * k * t.worth;
        }
        return fails > 0 ? { fails, s: s / fails, perUse: v / fails } : { fails: 0, s: 0, perUse: 0 };
      },
    };
  }

  // Uses of a rescue character hi has left this fight (a slotted one also needs a slot).
  function rescueLeft(F, S, hi, r) {
    if (r.ward && !((S.hp[hi].ward || 0) >= 1)) return 0;   // Projected Ward: only with ward HP left
    if (r.resource) return S.res[hi][r.resource] || 0;
    let left = S.resc[hi][r.id] || 0;
    if (r.slot) left = Math.min(left, Object.entries(S.budget[hi]).filter(([L]) => Number(L) >= r.slot).reduce((s, [, v]) => s + v, 0));
    return left;
  }
  function rescueSpend(F, S, hi, r, uses) {
    if (r.resource) { S.res[hi][r.resource] = Math.max(0, (S.res[hi][r.resource] || 0) - uses); return; }
    S.resc[hi][r.id] = Math.max(0, (S.resc[hi][r.id] || 0) - uses);
    if (r.slot) { takeSlots(F, S, hi, r.slot, uses); wardRecharge(F, S, hi, r.id, r.slot, uses); }   // Shield, Absorb Elements (Arcane Ward)
  }
  // What a slotted rescue's slot is worth to its holder's plan, in the choice's units (block 5).
  function rescueSlotCost(F, S, hi, r) {
    if (!r.slot) return 0;
    const L = Object.keys(S.budget[hi]).map(Number).filter(x => x >= r.slot && S.budget[hi][x] > 1e-9).sort((a, b) => a - b)[0];
    return L ? slotCharge(F, S, hi, L, Math.min(1, S.budget[hi][L])) / Math.min(1, S.budget[hi][L]) * F.wDeal : 0;
  }

  // Start of each round: every character's rescues get this round's share of the fight's uses
  // (what's left spread evenly over the rounds left), each on the use worth most to the party
  // in the choice's own units (enemy HP removed or party HP saved, as shares). A use only happens
  // when there's a miss, hit or failed save to use it on. One reaction rescue per character a round.
  function allocateRescues(F, S) {
    const rd = S.rd, n = F.party.length;
    rd.resAtk = F.party.map(() => []); rd.resDef = F.party.map(() => []); rd.resSave = F.party.map(() => []);
    rd.resReact = F.party.map(() => []);   // reactions (block 6), by holder
    rd.resCond = F.party.map(() => []);    // saves against conditions (block 10)
    // build.reactionReserve { perFight } (Unstable Backlash): reactions it spends in each fight on its own,
    // taken off the round's reaction first, spread over the fight's rounds.
    rd.busy = F.party.map(c => (F.on && c.reactionReserve ? Math.min(1, c.reactionReserve.perFight / F.R) : 0));
    // A readied attack (import package B1) holds the reaction from an ally's turn to the holder's next.
    if (F.on && S.readyHeld) rd.busy = rd.busy.map((b, i) => Math.min(1, b + (S.readyHeld[i] || 0)));
    if (!F.on || hpLeft(F, S) <= 1e-9 || !F.rescues.some(l => l.length)) return;
    const gk = focusGroup(F, S);
    const def = F.party.map((_, ci) => defenceInfo(F, S, ci));
    F.party.forEach((h, hi) => {
      const choices = [];
      for (const r of F.rescues[hi]) {
        const left = rescueLeft(F, S, hi, r);
        if (left < 1e-6) continue;
        // What's left spread over the rounds left in the window, so uses that found nothing to
        // rescue carry over.
        // A downed holder can't use it (block 7), nor an incapacitated one (block 9: no reactions either).
        // whileBuff (Guardian Coil): only while that buff of its plan is up (its share of the fights).
        const u = Math.min(1, left / Math.max(1, F.R - S.r + 1)) * standingP(F, S, hi) * (1 - condP(S, hi, COND.lose)) * (r.whileBuff ? F.baseFirst(hi).buffShare[r.whileBuff] || 0 : 1);
        let best = null;
        const slotCost = rescueSlotCost(F, S, hi, r);   // a slotted rescue (Silvery Barbs) pays for its slot
        // opp: expected misses / hits / failed saves to use it on; the round's use happens when at
        // least one comes up (taken as random arrivals: 1 − e^−expected).
        const consider = (use, ci, val, opp, extra) => {
          opp = 1 - Math.exp(-opp);
          val -= slotCost;
          if (val > 0 && opp > 0 && (!best || val * opp > best.val * best.opp)) best = Object.assign({ use, ci, val, opp }, extra);
        };
        if (r.kind === "interception") {
          // Interception: dice off a hit on an ally next to the holder, taken as the others in its band.
          // range "party": any ally (Spirit Shield's 30 ft); self: the holder too; halve: half the hit
          // instead of dice (Sentinel at Death's Door). transfer (Aura of the Guardian): the whole hit,
          // taken by the holder instead: worth a third of it (no damage saved, but it lands on the one
          // more able to take it), and only for an ally with fewer HP left than the holder.
          F.party.forEach((x, k) => {
            if ((k === hi && !r.self) || (r.range !== "party" && x.position !== h.position)) return;
            if (r.transfer && !(hpMean(S.hp[k]) < hpMean(S.hp[hi]))) return;
            const w = reactionWorth(F, S, k, Object.assign({}, r, { kind: "reduce" }, r.transfer ? { halve: true } : {}), gk, def);
            consider("react", k, r.transfer ? w.val * 2 / 3 : w.val, w.opp);
          });
        } else if (r.kind === "rebuke" && r.range === "party") {
          // Rebuke the Violent: on a creature that damages an ally (the hit's damage back, WIS save for half).
          F.party.forEach((x, k) => {
            if (k === hi) return;
            const d = def[k];
            consider("react", k, rebukeValue(F, hi, gk, r, d.hits > 0 ? d.atkDmg / d.hits : 0) * F.wDeal, d.hits);
          });
        } else if (REACTIONS.has(r.kind)) {
          const w = reactionWorth(F, S, hi, r, gk, def);
          consider("react", hi, w.val, w.opp);
        }
        for (let ci = 0; ci < n; ci++) {
          const self = ci === hi, d = def[ci];
          if (r.on.includes(self ? "ownAttack" : "allyAttack")) {
            const a = F.attackInfo(ci, gk);
            // kind "damage" (Combat Inspiration): its die on a hit, so its chances are the hits.
            // onlyOnes: only on a natural 1 (Bountiful Luck).
            consider("atk", ci, attackRescueGain(F, ci, gk, r) * F.wDeal, a.n * (r.onlyOnes ? 0.05 : r.kind === "damage" ? a.hit : 1 - a.hit));
          }
          if (r.on.includes(self ? "attackOnSelf" : "attackOnAlly")) {
            if (r.kind === "advantage") consider("def", ci, d.disPerUse * F.wKeep, d.atkN);
            if (r.kind === "forceReroll") consider("def", ci, d.rerollPerUse * F.wKeep, d.hits);
            // kind "subtract" (engine piece 6): a die off an attack roll that hit (see core()).
            if (r.kind === "subtract" && d.hits > 0 && d.atkN > 0) {
              const p1 = d.hits / d.atkN, room = Math.max(0, p1 - 0.05);
              let conv = 0;
              if (r.flat) conv = Math.min(0.05 * r.amount, room) * r.amount;
              else for (let v = 1; v <= r.amount; v++) conv += Math.min(0.05 * v, room);
              consider("def", ci, conv / (r.amount * p1) * d.atkDmg / d.hits * F.wKeep, d.hits);
            }
          }
          if (r.on.includes(self ? "ownSave" : "allySave")) {
            // condOnly (Reweave Fate, package 6): only on saves against creatures' conditions.
            const s = d.save(r);
            // vsCasters (Spell Resistant, Import P 3b, D7): only on saves against creatures that cast spells, at their rate.
            const vc = r.vsCasters ? (((F.profs[gk] || {}).spellcasting || {}).any || 0) : 1;
            if (!r.condOnly) consider("save", ci, s.perUse * F.wKeep * vc, d.fails, { s: s.s });
            // Block 10: a failed save against a condition (Lucky, Bardic Inspiration, ...).
            const cs = d.cond(r);
            consider("cond", ci, cs.perUse, cs.fails, { s: cs.s });
          }
        }
        if (best) choices.push({ r, u, best });
      }
      // Best first. Reactions share one a round: each takes what's left of the round's reaction
      // (a Shield cast in some rounds leaves Uncanny Dodge the others).
      choices.sort((x, y) => y.u * y.best.val * y.best.opp - x.u * x.best.val * x.best.opp);
      for (const { r, u, best } of choices) {
        // free: doesn't use the round's reaction (Vigilant Defender).
        const reacts = !r.free && (r.reaction === true || (r.reaction === "ally" && best.ci !== hi));
        // ready: chance it's held for this round; uses: chance it's actually spent (a trigger came).
        const ready = u * (reacts ? Math.max(0, 1 - rd.busy[hi]) : 1), uses = ready * best.opp;
        if (uses < 1e-9) continue;
        if (reacts) rd.busy[hi] += uses;
        rescueSpend(F, S, hi, r, uses);
        if (S.r <= F.R) { const k = `${hi}|${r.name}|${best.ci}|${best.use}`; S.rescueUsed[k] = (S.rescueUsed[k] || 0) + uses; }
        const list = { atk: rd.resAtk, def: rd.resDef, save: rd.resSave, react: rd.resReact, cond: rd.resCond }[best.use];
        list[best.ci].push({ hi, r, uses, ready, s: best.s, left: uses });
        if (r.kind === "absorb" && r.rider && F.party[hi].melee) S.absorbRider[hi] += uses;   // its 1d6 on the next melee hit
      }
    });
  }

  // Silvery Barbs on a party spell: characters whose reaction can make one creature that saved
  // reroll. Not with a slot on the caster's own turn after a slotted spell (one slot a turn).
  function barbsHolders(F, S, ci, spellId) {
    const out = [];
    F.party.forEach((h, hi) => {
      for (const r of F.rescues[hi]) {
        if (!r.on.includes("enemySave")) continue;
        if (hi === ci && r.slot && !(spellId in S.seat[ci])) continue;
        // forceFail (Portent, import package B1): no reaction, so only its uses count.
        if (Math.min(rescueLeft(F, S, hi, r), r.kind === "forceFail" ? 1 : 1 - S.rd.busy[hi]) >= 0.05) { out.push({ hi, r }); break; }
      }
    });
    return out;
  }

  // This part's names, for the others.
  Object.assign(E, {
    REACTIONS, reactionAttackValue, rebukeValue, attackerEffectWorth, reactionWorth, defenceInfo, rescueLeft, rescueSpend, rescueSlotCost,
    allocateRescues, barbsHolders
  });
})();
