// The fight engine: a round's start and end, the score the choices maximise, and playing the fight forward.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.SIM._fight.
(function () {
  "use strict";
  const E = window.SIM._fight = window.SIM._fight || { link: [] };
  // From the parts before this one.
  const {
    COND, SIM, allyUp, bodyPresent, bodyUp, castSpell, castable, clone, concShare, condP, damageTurn, enemyTurn, hpLeft, put, standing, standingP
  } = E;
  // From the parts after this one: functions, bound once every part has loaded (the last file runs E.link).
  let allocateRescues, anyCritWeight, anyHurt, decide, defenceInfo, effectTurn, formSaves, giveHeal, giveTemp, healHp, healMaxExtra, healTarget, healTurn, helpTurn, hpMean, joltShare, missing, playPair, regenHp, replayedHeal, slotted, summonTurn;
  E.link.push(() => { ({
    allocateRescues, anyCritWeight, anyHurt, decide, defenceInfo, effectTurn, formSaves, giveHeal, giveTemp, healHp, healMaxExtra, healTarget, healTurn, helpTurn, hpMean, joltShare, missing, playPair, regenHp, replayedHeal, slotted, summonTurn
  } = E); });

  function startRound(F, S) {
    S.rd = { taken: F.party.map(() => 0), hits: F.party.map(() => 0), defUsed: F.party.map(() => false) };
    S.clayUsed = F.bodies.map(() => false);   // a Clay construct's reaction, once a round (block 8)
    S.selfSave = F.party.map((c, ci) => (c.concDefence && c.concDefence.saves ? concShare(F, S, ci) * c.concDefence.saves : 0)
      + c.buffSave.reduce((s, x) => s + (F.baseFirst(ci).buffShare[x.id] || 0) * x.amount, 0) - 2 * ((S.exhaust || [])[ci] || 0));   // Will to Survive's Exhaustion
    allocateRescues(F, S);
    // The beast standing (Pet Specialization's spells, held by the beast's concentration: Import P 3f).
    if (F.on) S.petUp = F.party.map((c, ci) => { const k = F.bodies.findIndex(b => b.owner === ci && b.def.id === "beast"); return k < 0 ? 1 : bodyUp(F, S, k); });
    S.roundStarted = true;
  }

  function endRound(F, S, opts) {
    F.party.forEach((c, ci) => {
      S.takenTotal[ci] += S.rd.taken[ci];
      if (!(F.usesConc[ci] > 0 || S.concOwner[ci])) return;
      if (F.on && S.rd.hits[ci] > 0) {
        const perHit = S.rd.taken[ci] / S.rd.hits[ci];
        const dc = Math.min(30, Math.max(10, Math.floor(perHit / 2)));
        // Hits arrive at random (Poisson, mean = expected hits): P(no failed check) = e^(−hits × P(fail)).
        // buffConc (Bladesong's Focus): + to concentration saves in the share of fights the buff is up.
        const bc = c.buffConc.reduce((s, x) => s + (F.baseFirst(ci).buffShare[x.id] || 0) * x.amount, 0);
        let fails = S.rd.hits[ci] * DPR.saveFail(dc, formSaves(F, S, ci).con + c.concentrationBonus + bc + ((S.selfSave || [])[ci] || 0), c.advConcentration, c.halflingLuck);
        // concNever (Child of the Sun, Import P 3e fixes): damage can't break that buff's concentration: in the share of fights it's
        // up (freeOnly: the free cast only, once a day: at most one fight's worth).
        for (const x of c.concNever || []) { const sh = F.baseFirst(ci).buffShare[x.id] || 0; fails *= 1 - (x.freeOnly ? Math.min(sh, 1 / Math.max(1, F.fights)) : sh); }
        // concRescue (Mind Sharpener, import C3): this fight's uses left turn expected failed saves into successes.
        if (c.concRescue > 0) { S.concRescue = S.concRescue || F.party.map(x => x.concRescue || 0); const used = Math.min(S.concRescue[ci], fails); S.concRescue[ci] -= used; fails -= used; }
        S.conc[ci] *= Math.exp(-fails);
      }
      put(S, opts, S.r, c.id, c.id, "concentrationHeld", S.conc[ci]);
    });
    // Ally buffs: Haste ending (its caster's concentration lost this round) leaves the target unable
    // to act until the end of its next turn (Incapacitated, for the share that ended).
    if (F.on) for (const x of S.allyFx) {
      if (!((SIM.SPELLS[x.spell] || {}).allyEffect || {}).lethargy) continue;
      const now = allyUp(S, x), drop = Math.max(0, (x.lastUp === undefined ? x.p : x.lastUp) - now);
      x.lastUp = now;
      if (drop > 1e-9) for (const t of x.targets) {
        const cur = S.cond[t].incapacitated || { p: 0, keep: 0 };
        S.cond[t].incapacitated = { p: 1 - (1 - cur.p) * (1 - drop), keep: 0, src: cur.src };
        put(S, opts, S.r, F.party[x.ci].id, F.party[t].id, "lethargy", drop);
      }
    }
    // Block 7: each character's chance of being down, and expected HP, at the end of the round.
    if (F.on) F.party.forEach((c, ci) => {
      put(S, opts, S.r, c.id, c.id, "down", S.hp[ci].p[0]);
      put(S, opts, S.r, c.id, c.id, "hpLeft", hpMean(S.hp[ci]));
    });
    // Block 8: each body's chance of being there, and of being destroyed given it came out.
    F.bodies.forEach((b, k) => {
      put(S, opts, S.r, b.id, b.id, "bodyHere", bodyPresent(F, S, k));
      const rg = F.party[b.owner].summonRegen;
      if (rg && rg.spells.includes(b.id.replace(/^gen-/, "")) && F.on) healHp(S.bodyHp[k], rg.amount, bodyUp(F, S, k));
      put(S, opts, S.r, b.id, b.id, "bodyDown", S.bodyHp[k].p[0]);
    });
    const left = hpLeft(F, S);
    if (S.r <= F.R) {
      S.enemyHpByRound.push(left);
      put(S, opts, S.r, "enemies", "enemies", "enemyHpLeft", left);
      put(S, opts, S.r, "enemies", "enemies", "enemiesStanding", standing(F, S));
      if (S.r === F.R || left <= 1e-9) S.windowScore = score(F, S);
    }
    S.roundStarted = false;
  }

  // How well a (played-out) fight went: enemy HP removed minus party damage taken, each as a
  // share of the side's total HP, weighted by choiceWeights. Slots the choices took count as the
  // enemy HP their owners' damage plans would have removed with them (block 5).
  // Block 7: the party's side is HP actually lost (after temporary HP, minus healing) plus, for each
  // character, its max HP × the chance it's down (Adam, 26 Oct 2026: keep the party standing).
  function score(F, S) {
    const w = F.weights;
    const removed = 1 - hpLeft(F, S) / F.totalHp - S.slotCost / F.totalHp;
    const taken = (F.on
      ? F.party.reduce((s, c, ci) => s + S.lost[ci] - S.healed[ci] + S.hp[ci].p[0] * S.hp[ci].max, 0) + (S.healCost || 0)
      : S.takenTotal.reduce((s, x) => s + x, 0)) / F.partyHp;
    return w.removed * removed - w.taken * taken;
  }

  // The spell slot level the character's planned turn this round spends ("Lightning Bolt (L3 slot)"), or 0 (package AC, AC8).
  function plannedSlot(F, S, ci) {
    const p = F.P(ci, F.enc.groups[0].key), tx = (((p.turns || [])[0]) || [])[Math.min(S.r, F.R) - 1] || "";
    const m = /\(L(\d)[^)]*slot\)/.exec(tx);
    return m ? Number(m[1]) : 0;
  }

  // Package AN (AN4): a heal's part of a turn. healWeight: the largest critical weight (hp.js, the ramp) among those it could go to.
  const isHeal = a => !!(a && (a.heal || (a.spell && SIM.SPELLS[a.spell] && SIM.SPELLS[a.spell].heal)));
  function healWeight(F, S, ci, a) {
    if (a.heal) { const h = F.heals[ci].find(x => x.id === a.heal) || {}; return anyCritWeight(F, S, ci, h.onlyTypes, h.targets === "self"); }
    return anyCritWeight(F, S, ci);
  }
  // A choice's main action, to tell two finalists apart (the planned turn's is "plan").
  const coreOf = a => !a ? "plan" : a.spell ? "spell:" + a.spell : a.effect ? "effect:" + a.effect : a.heal ? "heal:" + a.heal : a.help ? "help:" + a.help
    : a.summon !== undefined ? "summon:" + a.summon : a.joltHeal ? "jolt" : a.ready === false ? "noReady" : a.reckless === false ? "noReckless" : "other";
  const actName = (a, b) => [a, b].filter(Boolean).map(x => (x.log && x.log.name) || x.spell || x.heal || x.help || x.effect || "a choice").join(" + ") || "the planned turn";
  // The parts of a decided turn, { act, pend, share }, shares summing to 1. AN1: the near tie's runner-up takes 1 - p. AN4: a part with a heal
  // keeps its heal weight w of its share; the rest goes to the pair's other half if it isn't a heal, else to the best choice without a heal
  // (or the planned turn, if that scored higher).
  function blendParts(F, S, ci, action, pending, blend, ranked, base) {
    const out = [{ act: action, pend: pending, share: blend ? blend.p : 1 }];
    if (blend) out.push({ act: blend.act, pend: blend.pend, share: 1 - blend.p });
    const fallback = () => {
      const best = (ranked || []).find(x => x.action && !isHeal(x.action) && !x.action.pair);
      return best && (base === undefined || best.s > base) ? best.action : null;
    };
    const res = [];
    for (const q of out) {
      // A heal in the pair's bonus-action half only: the main action whole, the heal scaled by its weight (pendScale).
      if (!isHeal(q.act) && isHeal(q.pend)) { const w = Math.min(1, healWeight(F, S, ci, q.pend)); res.push(w >= 1 - 1e-9 ? q : Object.assign({}, q, { pendScale: w })); continue; }
      const w = isHeal(q.act) ? Math.min(1, healWeight(F, S, ci, q.act)) : 1;
      if (w >= 1 - 1e-9) { res.push(q); continue; }
      res.push(Object.assign({}, q, { share: q.share * w }));
      res.push({ act: fallback(), pend: null, share: q.share * (1 - w) });
    }
    return res;
  }

  // Play the fight forward from S until the end of round `until` (or the enemies are down).
  // first: { ci, action } forces the action of the character whose turn it is now.
  // Package AE (AE1): options within this of the best (the fight score's units) count as a near tie.
  const NEAR_TIE = 0.02;
  // Package AN (18 Dec 2026): the band in the score's own scale. The score is HP times the "Choices favour" weights, so doubling both
  // doubles every gap; the band follows their mean (1 at the default 1 : 1, so 0.02 there), and only their ratio steers a choice.
  const nearBand = F => NEAR_TIE * (F.weights ? ((F.weights.removed || 1) + (F.weights.taken || 1)) / 2 : 1);
  function advance(F, S, until, opts, first) {
    while (S.r <= until && !S.done) {
      if (!S.roundStarted) startRound(F, S);
      const t = F.turns[S.ti];
      if (hpLeft(F, S) > 1e-9) {
        // Block 7: a character down at its turn does nothing; otherwise its turn counts with the
        // chance it's still standing (S.actorUp, used by the turn functions).
        S.actorUp = t.kind === "pc" ? standingP(F, S, t.i) : 1;
        if (t.kind === "pc" && F.on) {
          put(S, opts, S.r, F.party[t.i].id, F.party[t.i].id, "up", S.actorUp);
          // Block 9: a stunned, paralyzed, incapacitated, unconscious or petrified character loses its turn.
          // A Dark Gift's drawback (Import P 3b, D4): its own chance of losing the turn, with the conditions'.
          // Misty Escape (G8; Import P 3e fixes): Gaseous Form gives 10 HP at the start of its turn; it then ends the form (concentration
          // ends at will) and takes its turn as usual. Spent: a later use starts its own share.
          const mist = S.misty && S.misty[t.i] && S.misty[t.i].turns > 0 ? S.misty[t.i] : null;
          if (mist) { const got = regenHp(S.hp[t.i], 10, mist.share, false); S.healed[t.i] += got; put(S, opts, S.r, F.party[t.i].id, F.party[t.i].id, "healed:Misty Escape", got); S.misty[t.i] = null; }
          // Dispersion (Import P 3f-2 fixes): its turn lost to the shadowy form, then half its Hit Dice spent.
          const disp = S.dispersed && S.dispersed[t.i] > 0 ? S.dispersed[t.i] : 0;
          // Guided Prayer's Advantage: on this turn's first attack (transform.js reads S.gpAdvNow).
          S.gpAdvNow = S.gpAdvNow || F.party.map(() => 0); S.gpAdvNow[t.i] = (S.gpAdv || [])[t.i] || 0; if (S.gpAdv) S.gpAdv[t.i] = 0;
          if (disp) {
            S.dispersed[t.i] = 0;
            const pc = F.party[t.i], hd = (pc.hitDice || [])[0], n = Math.floor((pc.vars.level || 1) / 2);
            if (hd) { const got = regenHp(S.hp[t.i], n * ((hd.die + 1) / 2 + (pc.vars.con || 0)), disp, false); S.healed[t.i] += got; put(S, opts, S.r, pc.id, pc.id, "healed:Dispersion", got); }
          }
          // Will to Survive (Import P 3f-3): an Incapacitated turn that isn't Unconscious taken anyway, twice a day (each an Exhaustion level).
          let condLose = condP(S, t.i, COND.lose);
          const wts = F.party[t.i].willToSurvive;
          if (wts && condLose > 1e-9) {
            S.wtsLeft = S.wtsLeft || F.party.map(x => (x.willToSurvive ? x.willToSurvive / Math.max(1, F.fights) : 0));
            const unc = condP(S, t.i, ["unconscious"]), use = Math.min(S.wtsLeft[t.i], Math.max(0, condLose - unc));
            if (use > 1e-9) {
              S.wtsLeft[t.i] -= use; condLose -= use; put(S, opts, S.r, F.party[t.i].id, F.party[t.i].id, "willToSurvive", use);
              // Its Exhaustion level: − 2 on its d20 tests from now (saves: S.exhaust in selfSave; attacks: transform.js).
              S.exhaust[t.i] += use;
            }
          }
          const lose = 1 - (1 - condLose) * (1 - (F.party[t.i].selfLose || 0)) * (1 - disp);
          if (lose > 1e-12) put(S, opts, S.r, F.party[t.i].id, F.party[t.i].id, "turnLostCond", S.actorUp * lose);
          S.actorUp *= 1 - lose;
        }
        // Ally buffs: temporary HP at the start of the character's turn (Heroism: the caster's
        // spellcasting modifier), while the spell is up and the character is standing.
        // An ally effect lasting until its caster's next turn (untilNextTurn: Zealous Presence) ends now.
        if (t.kind === "pc" && F.on) S.allyFx = S.allyFx.filter(x => !(x.ci === t.i && ((SIM.SPELLS[x.spell] || {}).allyEffect || {}).untilNextTurn));
        // build.regen (engine piece 12: Elder Champion, Protective Spirit): HP back at the start of its
        // turns; whileBuff: in the share of the day's fights its plan has that buff up.
        // auraRegen (Holy Deliverance, Import P 3f-2): a party member's aura heals an ally starting its turn Bloodied (its band; all from 18).
        if (t.kind === "pc" && F.on) F.party.forEach((h, hi) => {
          const ar = h.auraRegen;
          if (!ar || !(ar.share > 0)) return;
          const near = hi === t.i || h.position === F.party[t.i].position ? 1 : ar.otherShare;
          const got = regenHp(S.hp[t.i], ar.amount, ar.share * near * standingP(F, S, hi), true);
          S.healed[t.i] += got;
          put(S, opts, S.r, h.id, F.party[t.i].id, `healed:${ar.name}`, got);
        });
        if (t.kind === "pc" && F.on) for (const g of F.party[t.i].regen) {
          const a = g.whileBuff ? F.baseFirst(t.i).buffShare[g.whileBuff] || 0 : 1;
          const got = regenHp(S.hp[t.i], g.amount, a, !!g.bloodied);
          S.healed[t.i] += got;
          put(S, opts, S.r, F.party[t.i].id, F.party[t.i].id, `healed:${g.name}`, got);
        }
        if (t.kind === "pc" && F.on) for (const x of S.allyFx) {
          const te = x.targets.includes(t.i) && ((SIM.SPELLS[x.spell] || {}).allyEffect || {}).tempEachTurn;
          if (!te) continue;
          // true: the caster's spellcasting modifier (Heroism); a "{...}" template or dice on the caster's
          // vars otherwise (Twilight Sanctuary: 1d6 + Cleric level).
          const cc = F.party[x.ci], before = S.hp[t.i].temp;
          const amount = te === true ? cc.vars.smod : (m => m.dice + m.flat)(DPR.damageMeans(String(DPR.fill(te, cc.vars))));
          giveTemp(S, t.i, amount, allyUp(S, x) * standingP(F, S, t.i), x.ci);
          put(S, opts, S.r, cc.id, F.party[t.i].id, "tempEachTurn", S.hp[t.i].temp - before);
        }
        // Class templates: temporary HP from this character to allies at the start of its turn
        // (Life-Giving Force: the ally taking most attack damage; Storm Herald Tundra: the party).
        if (t.kind === "pc" && F.on && F.party[t.i].allyTempEachTurn) {
          const at = F.party[t.i].allyTempEachTurn, up = standingP(F, S, t.i) * (1 - condP(S, t.i, COND.lose));
          const order = F.party.map((_, k) => k).filter(k => k !== t.i).sort((x, y) => defenceInfo(F, S, y).atkDmg - defenceInfo(F, S, x).atkDmg);
          for (const k of at.targets === "party" ? order : order.slice(0, at.targets)) {
            const before = S.hp[k].temp;
            giveTemp(S, k, at.amount, up, t.i);
            put(S, opts, S.r, F.party[t.i].id, F.party[k].id, "tempEachTurn", S.hp[k].temp - before);
          }
        }
        // Healing each turn (Aura of Vitality, Healing Spirit: allyEffect.healEachTurn dice) on the
        // caster's turn while its spell is up: to whoever needs it most (its bonus action isn't charged).
        if (t.kind === "pc" && F.on) for (const x of S.allyFx) {
          const ae = (SIM.SPELLS[x.spell] || {}).allyEffect || {}, he = x.ci === t.i && ae.healEachTurn;
          if (!he || !anyHurt(F, S)) continue;
          // Import P 3f-5: healTargets (Dream Flight: two allies), healAll (Tranquility: each ally), healCap + healCapUp a slot level (Emerald
          // Blossom: its total), the dice filled on the caster's vars.
          const amt = (m => m.dice + m.flat)(DPR.damageMeans(String(DPR.fill(he, F.party[t.i].vars))));
          const need = k => S.hp[k].p[0] * 1000 + missing(S.hp[k]) / S.hp[k].max;
          // healTargets "line" (Dream Flight: the creatures it moves past, its line), "front" (Emerald Blossom: a bulb by the front line).
          const tg = ae.healAll ? F.party.map((_, k) => k) : ae.healTargets === "line" ? F.party.map((_, k) => k).filter(k => F.party[k].position === F.party[t.i].position)
            : ae.healTargets === "front" ? F.party.map((_, k) => k).filter(k => F.party[k].position === "front")
            : F.party.map((_, k) => k).sort((p, q) => need(q) - need(p)).slice(0, ae.healTargets || 1);
          if (ae.healCap && x.healLeft === undefined) x.healLeft = ae.healCap + (ae.healCapUp || 0) * Math.max(0, (x.level || SIM.SPELLS[x.spell].level) - SIM.SPELLS[x.spell].level);
          for (const k of tg) {
            if (ae.healCap && !(x.healLeft > 1e-9)) break;
            const got = giveHeal(F, S, t.i, k, ae.healCap ? Math.min(amt, x.healLeft) : amt, allyUp(S, x) * S.actorUp, SIM.SPELLS[x.spell].name, opts, ae.healCap ? 0 : healMaxExtra(he));
            if (ae.healCap) x.healLeft -= got;
          }
        }
        if (t.kind === "pc" && S.actorUp < 1e-6) {
          first = first && first.ci === t.i ? null : first;
          S.helped = S.helped.map(h => (h && h.from === t.i ? null : h));
        } else if (t.kind === "pc") {
          // Reckless Attack (templates): on unless this turn's choice turns it off, until its next turn.
          if (F.party[t.i].recklessChoice) S.reckless[t.i] = 1;
          if (F.party[t.i].readyChoice) S.ready[t.i] = F.party.length > 1 ? 1 : 0;   // the Ready action (import package B1)
          let action = first && first.ci === t.i ? first.action : null;
          first = null;
          // Choices are made here when the pass decides (the fight itself), or, in package AE's deeper look, only in that look's round.
          const deciding = opts.decide && (!opts.decideRound || S.r === opts.decideRound);
          // Effects on creatures that last until the start of this character's next turn run out now (untilCasterTurn: Draconic Cry, package Q).
          // untilEnd (package AP, AP3): "until the end of your next turn" (Color Spray, Pyrotechnics) runs out after this turn instead (below).
          // Package AP23 (Q9): thenOnCaster (Prismatic Spray's Violet ray): as it runs out, a save; a failure puts its effect on (banished).
          if (F.cfg.controlAP23 !== false) for (const e of S.creatures) for (const x of e.fx.slice()) {
            if (!(x.then && x.untilCaster === t.i && x.fromRound < S.r && !x.untilEnd && x.p * x.then.pf > 1e-9)) continue;
            e.fx.push({ spell: `${x.spell}:then`, name: x.then.name || `${x.name || x.spell} (after)`, ci: x.ci, p: x.p * x.then.pf, conc: false, flags: Object.assign({}, x.then.effect), conds: [],
              repeat: null, delay: 0, endsOnDamage: false, damageSave: null, turns: null, sleep: false, stage: 1, untilCaster: null, untilEnd: false, fromRound: S.r });
          }
          for (const e of S.creatures) if (e.fx.some(x => x.untilCaster === t.i && x.fromRound < S.r && !x.untilEnd)) e.fx = e.fx.filter(x => !(x.untilCaster === t.i && x.fromRound < S.r && !x.untilEnd));
          // Package AP23 (Q2): Waves of Exhaustion's next wave, the caster's Magic action while it concentrates on it (its turn: upkeep): each
          // creature it caught saves again, one more level on a failure, at most the spell's maximum; as likely as the caster is standing.
          if (F.cfg.controlAP23 !== false && S.concOwner[t.i]) for (const e of S.creatures) for (const x of e.fx) {
            if (!x.waves || x.ci !== t.i || x.spell !== S.concOwner[t.i] || !(x.fromRound < S.r) || !e.alive) continue;
            const q = standingP(F, S, t.i) * x.waves.pf, lv = x.waves.lv, n = lv.length - 1;
            const nl = lv.map((v, k) => v * (k < n ? 1 - q : 1) + (k > 0 ? lv[k - 1] * q : 0));
            x.waves.lv = nl;
            x.flags.attackMod = x.flags.saveMod = x.waves.per * nl.reduce((s, v, k) => s + v * k, 0);
          }
          // cfg.forceCast: [{ id: buildId, round, spell }] makes a cast happen (for tests and what-ifs).
          const forced = !action && deciding && (F.cfg.forceCast || []).find(f => f.round === S.r && f.id === F.party[t.i].id && castable(F, S, t.i).includes(f.spell));
          if (forced) action = { spell: forced.spell, log: { round: S.r, ci: t.i, caster: F.party[t.i].name, spell: forced.spell, name: SIM.SPELLS[forced.spell].name, gain: NaN, tried: [], forced: true } };
          // Package AN: what the choice weighed (its ranking, the planned turn's score), and any blend (AN1).
          let ranked0 = null, base0, blend = null, decided = false;
          if (!action && deciding && S.r <= F.R) { action = decide(F, S, t.i, opts); decided = !!action; if (action) { ranked0 = action.ranked || null; base0 = action.base; } }
          // Package S (T1-T4; pairs 8 Dec 2026): a turn may take two choices, one that keeps the turn (an attack variant such as Tactical Master's
          // Sap or Goad, Reckless or Ready left off, an action spell) and one for the bonus action (a heal, Healing Word, Help, a bonus-action
          // feature), one spell slot at most between them. The top two of each kind from this turn's own weighing are played out as pairs (at
          // most four more play-outs); the best pair is taken when it beats the best single choice. A play-out's forced pair: action.pair.
          let pending = null;
          if (action && action.pair) { pending = action.pair[1]; action = action.pair[0]; }
          else if (action && action.ranked && action.ranked.length && deciding && F.on && S.r <= F.R && hpLeft(F, S) > 1e-6) {
            const log0 = action.log;   // the single choices' weighing (ranked0, base0: package AE reads it after the pairs)
            const usesBA = a => (a.heal && (F.heals[t.i].find(h => h.id === a.heal) || {}).bonusAction) || a.help || (a.spell && (SIM.SPELLS[a.spell].bonusAction || (a.mm && a.mm.quickened)));
            const keeps = a => !usesBA(a) && (a.effect || a.reckless === false || a.ready === false || (a.spell && !SIM.SPELLS[a.spell].noAction));
            const slotOf = a => !!(a.spell && slotted(F, S, t.i, { spell: a.spell, level: a.level }));
            const As = action.ranked.filter(x => keeps(x.action)).slice(0, 2), Bs = action.ranked.filter(x => usesBA(x.action)).slice(0, 2);
            let best = null, bestS = action.ranked[0].s + 1e-9;
            for (const a of As) for (const b of Bs) {
              if (slotOf(a.action) && slotOf(b.action)) continue;   // one spell slot a turn
              const s = playPair(F, S, t.i, a.action, b.action);
              if (s > bestS) { bestS = s; best = [a.action, b.action]; }
            }
            if (best) { action = best[0]; pending = best[1]; }
            // Package AE (11 Dec 2026, Adam: "Build AE as proposed"; imports/AE_NEAR_TIE_CHOICES_RULINGS.md): when the best options nearly
            // tie (AE1: within NEAR_TIE of the best; doing nothing and the best pair among them; the top 3), each is played out again with the
            // members still to act this round making their own choices (AE2), and the best of those deeper scores is the pick (AE4). The
            // plain play-out has the others on their plan turns, so between near-equal options it can't see which one the next member's
            // choice builds on (Hypnotic Pattern before Adam's Command, against Command twice).
            // Parties of up to 8 (the app's have 6 at most): every later member's choice inside the look grows with the party.
            if (!opts.noDeep && F.cfg.nearTieDeep !== false && F.party.length <= 8) {
              const cands = (F.cfg.blendNearTies === false ? ranked0.slice(0, 3) : ranked0).map(x => ({ act: x.action, s: x.s }));   // AN10: all, then one of each
              if (best) cands.push({ act: { pair: best }, s: bestS, pair: true });
              if (base0 !== undefined) cands.push({ act: null, s: base0 });
              // Package AN (AN10, 18 Dec 2026; Adam: "Try the recommendation"): the best of each main action only, so the finalists are real
              // alternatives (one Bless, not Bless at levels 1, 2 and 3 crowding out the planned Spirit Guardians); the planned turn is one.
              const coreC = c => (!c.act ? "plan" : coreOf(c.pair ? c.act.pair[0] : c.act));
              const seen = new Set(), byCore = cands.slice().sort((x, y) => y.s - x.s).filter(c => (F.cfg.blendNearTies === false || !seen.has(coreC(c))) && seen.add(coreC(c)));
              const top = Math.max(...cands.map(c => c.s)), near = byCore.filter(c => c.s >= top - nearBand(F)).slice(0, 3);
              if (near.length >= 2) {
                const deep = c => score(F, advance(F, clone(S), F.R, { decide: true, decideRound: S.r, noDeep: true, R: F.R, replay: (F.cfg.start || {}).replay },
                  { ci: t.i, action: c.act || { spell: null } }));
                const scored = near.map(c => Object.assign({}, c, { d: deep(c) })), win = scored.reduce((x, y) => (y.d > x.d + 1e-9 ? y : x));
                const log = log0 || null;
                if (!win.act) { action = null; pending = null; }
                else if (win.pair) { action = win.act.pair[0]; pending = win.act.pair[1]; }
                else { action = win.act; pending = null; }
                const name = c => (!c.act ? "nothing" : c.pair ? c.act.pair.map(a => (a.log && a.log.name) || a.spell || a.heal || a.help || a.effect).join(" + ") : (c.act.log && c.act.log.name) || c.act.spell || c.act.heal || c.act.help || c.act.effect);
                const deepLog = scored.map(c => ({ name: name(c), shallow: c.s, deep: c.d }));
                // Package AN (AN1, AN2): the runner-up within NEAR_TIE of the winner's deeper score shares the turn: the winner plays
                // 0.5 + gap / (2 NEAR_TIE) of it, the runner-up the rest. A small change in the scores moves a share, never a whole turn.
                if (F.cfg.blendNearTies !== false) {
                  const ru = scored.filter(c => c !== win).reduce((x, y) => (!x || y.d > x.d ? y : x), null);
                  const acts = c => (!c.act ? [null, null] : c.pair ? [c.act.pair[0], c.act.pair[1]] : [c.act, null]);
                  // Not when both play the same main action (Hypnotic Pattern with or without Beguiling Magic, Command with or without a bonus
                  // action): the same spell cast twice at shares holds fewer creatures than one cast (its two parts combine as independent).
                  if (ru && win.d - ru.d < nearBand(F) && coreOf(acts(win)[0]) !== coreOf(acts(ru)[0])) {
                    const [a2, p2] = acts(ru);
                    blend = { p: 0.5 + (win.d - ru.d) / (2 * nearBand(F)), act: a2, pend: p2, name: name(ru), winName: name(win) };
                  }
                }
                if (action && action.log) action.log.deep = deepLog;
                if (action && action.log && blend) action.log.blendWith = { name: blend.name, share: 1 - blend.p };
                else if (log) S.deepNote = (S.deepNote || []).concat({ round: S.r, ci: t.i, deep: deepLog, chose: "nothing" });
              }
            }
          }
          // In a choice's play-out: the heal this character chose at this round in the first pass, if it can
          // still be cast and someone is hurt (no log: it isn't a choice of this pass).
          if (!action && !deciding && opts.replay && S.r <= F.R) action = replayedHeal(F, S, t.i, opts.replay);
          // A Help this character gave last round runs out at the start of its turn.
          S.helped = S.helped.map(h => (h && h.from === t.i ? null : h));
          // The chosen turn played (package AN: once, or each part of a blend at its share of the turn).
          const playOne = (action, pending, pendScale = 1) => {
            if (action && action.spell) {
              const pool0 = Object.assign({}, S.budget[t.i]);
              const res = castSpell(F, S, t.i, action.spell, opts, action.barbs, action.level, action.mm);
              const pool1 = Object.assign({}, S.budget[t.i]);
              // then: a rider right after the spell (Beguiling Magic), paying its own use.
              if (action.then) castSpell(F, S, t.i, action.then, opts);
              // Package AC (AC8; Adam, 10 Dec 2026: "we need to make sure the slots are fixed"): a spell that takes the place of the planned
              // turn frees that turn's slot (Lightning Bolt's, when Hypnotic Pattern is cast instead), so its worth comes back: before, the
              // choice paid for its own slot on top of losing the planned cast, as if both were spent. At most what this cast was charged
              // (no gain from a cheaper spell); none for a bonus-action, Quickened or riding spell, which leaves the planned turn as it is.
              const sp0 = SIM.SPELLS[action.spell];
              if (!sp0.bonusAction && !(action.mm && action.mm.quickened) && !sp0.noAction && res.slotCost > 1e-12) {
                const L0 = plannedSlot(F, S, t.i);
                if (L0) {
                  const credit = Math.min(res.slotCost, F.slotValue(t.i, L0) * (S.actorUp === undefined ? 1 : S.actorUp));
                  S.slotCost -= credit; S.slotCostBy[t.i] -= credit;
                  if (action.log) action.log.slotCredit = credit;
                  // Package AF (found 12 Dec 2026, Spirit Guardians last of 12 in the matrix): the cast uses the planned turn's freed slot, not
                  // the fight's shared pool (S.budget, which the planned turns never draw on). Before, the pool was emptied as well as the charge
                  // refunded: the replacement came free and starved the heals and reactions after it, whose charges then read as a saving.
                  // At most the planned slot's one cast (as likely as the caster is standing), and only a slot it could fill (level up to L0).
                  if (res.level <= L0) {
                    let back = S.actorUp === undefined ? 1 : S.actorUp;
                    for (const L of Object.keys(pool0).map(Number).sort((a, b) => a - b)) {
                      const took = Math.max(0, pool0[L] - (pool1[L] || 0)), r = Math.min(took, back);
                      if (r > 1e-12) { S.budget[t.i][L] += r; back -= r; }
                    }
                  }
                }
              }
              if (action.log) S.decisions.push(Object.assign({}, action.log, { targets: res.nTargets, affected: res.affected, slot: res.slot, level: res.level, slotCost: res.slotCost }));
              // A bonus-action spell (Shield of Faith, or one Quickened) keeps the turn's attack, without
              // its bonus action and spell slot.
              // Package AF: only a spell cast with a slot also takes the turn's slot; a feature (Wild Shape) or a cantrip the bonus action only.
              if (SIM.SPELLS[action.spell].bonusAction || (action.mm && action.mm.quickened)) damageTurn(F, S, t.i, opts, null, { limited: slotted(F, S, t.i, action) ? true : "bonus" });
              // noAction (a feature riding on the turn: Inspiring Smite after a smite): the turn goes on as planned.
              else if (SIM.SPELLS[action.spell].noAction) {
                // attackCost (Commander's Strike): the turn gives up that many of its attacks.
                const ac = SIM.SPELLS[action.spell].attackCost, n = ac ? F.attackInfo(t.i, F.enc.groups[0].key).n : 1;
                damageTurn(F, S, t.i, opts, null, ac ? { scale: Math.max(0, 1 - ac / Math.max(1, n)) } : {});
              }
            } else if (action && action.effect) {
              const res = effectTurn(F, S, t.i, action.effect, opts);
              if (action.log) S.decisions.push(Object.assign({}, action.log, { targets: 1, affected: res.affected, slot: res.a }));
            } else if (action && action.help) {
              const res = helpTurn(F, S, t.i, action.help, opts);
              if (action.log) S.decisions.push(Object.assign({}, action.log, { targets: 1, affected: res.a, slot: res.a, ally: F.party[res.ally].build.name }));
            } else if (action && action.summon !== undefined) {
              const res = summonTurn(F, S, t.i, action.summon, opts);
              if (action.log) S.decisions.push(Object.assign({}, action.log, { targets: 1, affected: res.a, slot: res.a }));
            } else if (action && action.heal) {
              const res = healTurn(F, S, t.i, action.heal, opts);
              if (action.log) S.decisions.push(Object.assign({}, action.log, { targets: 1, affected: res.healed, slot: res.a, ally: F.party[res.target].build.name }));
            } else if (action && action.joltHeal) {
              // Arcane Jolt's use heals instead of its force (import package B2): the turn without the jolt, then the healing.
              const share = joltShare(F, S, t.i);
              S.joltSwap = t.i; damageTurn(F, S, t.i, opts); S.joltSwap = null;
              const target = healTarget(F, S, t.i, false), healed = giveHeal(F, S, t.i, target, F.party[t.i].joltHeal, share * S.actorUp, "Arcane Jolt (Restorative Energy)", opts);
              if (action.log) S.decisions.push(Object.assign({}, action.log, { targets: 1, affected: healed, slot: 0, ally: F.party[target].build.name }));
            } else if (action && action.ready === false) {
              // Attacking without the Ready action (import package B1): its reaction stays free.
              S.ready[t.i] = 0;
              damageTurn(F, S, t.i, opts);
              if (action.log) S.decisions.push(Object.assign({}, action.log, { targets: 1, affected: S.actorUp, slot: 0 }));
            } else if (action && action.reckless === false) {
              // Attacking without Reckless Attack: no Advantage on its attacks, none for the enemies on it.
              S.reckless[t.i] = 0;
              damageTurn(F, S, t.i, opts);
              if (action.log) S.decisions.push(Object.assign({}, action.log, { targets: 1, affected: S.actorUp, slot: 0 }));
            } else damageTurn(F, S, t.i, opts);
            // The pair's second choice: carried out without a second attack turn, in the share of the plan's turns leaving the bonus action free.
            if (pending) {
              const p = F.P(t.i, F.enc.groups[0].key), r = Math.min(S.r, F.R) - 1, free = (1 - Math.min(1, ((p.bonusByRound || [])[r]) || 0)) * pendScale;
              if (free > 0.05) {
                const up = S.actorUp; S.actorUp = (up === undefined ? 1 : up) * free; S.skipDamage = true;
                try {
                  if (pending.spell) castSpell(F, S, t.i, pending.spell, opts, pending.barbs, pending.level, pending.mm);
                  else if (pending.heal) healTurn(F, S, t.i, pending.heal, opts);
                  else if (pending.help) helpTurn(F, S, t.i, pending.help, opts);
                } finally { S.skipDamage = false; S.actorUp = up; }
                if (pending.log) S.decisions.push(Object.assign({}, pending.log, { second: true, share: free }));
              }
            }
          };
          // Package AN (AN1-AN4, 18 Dec 2026; Adam: "Choice flips first"; imports/AN_SOFT_CHOICES_RULINGS.md): a near tie, or a heal for
          // someone on the critical ramp, is played as a blend: each part with S.actorUp times its share, on the same state. Every turn kind
          // scales by S.actorUp (damage, slots, uses, heals), so a part pays its share of a slot. Only choices this pass decided.
          const parts = decided && F.on && F.cfg.blendNearTies !== false ? blendParts(F, S, t.i, action, pending, blend, ranked0, base0) : null;
          if (!parts || (parts.length < 2 && parts[0].share >= 1 - 1e-9 && !parts[0].pendScale)) playOne(action, pending);
          else if (parts.length < 2) playOne(parts[0].act, parts[0].pend, parts[0].pendScale || 1);
          else {
            const up0 = S.actorUp === undefined ? 1 : S.actorUp;
            // What this caster had up before the turn: each part's concentration cast ends only its share of these (state.js endConc).
            const old = new Set(S.creatures.flatMap(e => e.fx.filter(x => x.ci === t.i)).concat(S.allyFx.filter(x => x.ci === t.i)));
            // Found 20 Dec 2026 (the full suite's "automatic choice never makes a fight worse" guard, L8 moderate leader): the parts are
            // alternatives, so each has its share of the caster's pools as they were before the turn (slots, resources, Seat and Arma casts,
            // Help uses). Before, the first part took up to its share of a whole slot from a pool holding less than one (Command at 0.53
            // took all of the fight's 0.5 of a 3rd-level slot) and the second found none (Hypnotic Pattern at 0.47 cast with no slot,
            // holding nothing, yet still spending the turn): the blend scored below both its parts and below casting nothing.
            const pools = [S.budget[t.i], S.res[t.i], S.seat[t.i], S.arma && S.arma[t.i], S.helpLeft && S.helpLeft[t.i]].filter(o => o && typeof o === "object");
            const snap = pools.map(o => Object.assign({}, o)), used = pools.map(() => ({}));
            for (const q of parts) {
              if (q.share < 1e-9) continue;
              // Found in the 18 Dec matrix (3 cells crashed in focusGroup): an earlier part can clear the fight, and a later part
              // then has no creature to aim at. Like a whole turn (advance's hpLeft check), a part plays only while HP is left.
              if (hpLeft(F, S) <= 1e-9) break;
              const n0 = S.decisions.length;
              pools.forEach((o, j) => { for (const k of Object.keys(snap[j])) if (typeof snap[j][k] === "number") o[k] = snap[j][k] * q.share; });
              S.actorUp = up0 * q.share; S.blendTurn = { ci: t.i, share: q.share, old };
              try { playOne(q.act, q.pend, q.pendScale || 1); } finally { S.actorUp = up0; S.blendTurn = null; }
              pools.forEach((o, j) => { for (const k of Object.keys(snap[j])) if (typeof snap[j][k] === "number") used[j][k] = (used[j][k] || 0) + snap[j][k] * q.share - (o[k] || 0); });
              for (let k = n0; k < S.decisions.length; k++) S.decisions[k].blend = q.share;
            }
            pools.forEach((o, j) => { for (const k of Object.keys(snap[j])) if (typeof snap[j][k] === "number") o[k] = Math.max(0, snap[j][k] - (used[j][k] || 0)); });
            if (opts.decide) S.blends = (S.blends || []).concat({ round: S.r, ci: t.i, parts: parts.map(q => ({ name: actName(q.act, q.pend), share: q.share })) });
          }
          // Package AP (AP3): effects lasting to the end of this character's next turn run out now.
          for (const e of S.creatures) if (e.fx.some(x => x.untilEnd && x.untilCaster === t.i && x.fromRound < S.r)) e.fx = e.fx.filter(x => !(x.untilEnd && x.untilCaster === t.i && x.fromRound < S.r));
        } else enemyTurn(F, S, t.key, opts);
        // The Ready action (import package B1): the share of this round's planned turns that ready an attack, in use (S.ready), standing: the
        // reaction it holds until its next turn.
        if (t.kind === "pc" && F.on && F.party[t.i].readyChoice) {
          const p = F.P(t.i, F.enc.groups[0].key), r = Math.min(S.r, F.R) - 1;   // the first group's plan (the focus may be gone)
          const share = p.turns.filter(f => /(^|\+ )Ready /.test(f[r] || "")).length / Math.max(1, p.turns.length);
          S.readyHeld[t.i] = S.ready[t.i] * share * (S.actorUp === undefined ? 1 : S.actorUp);
        }
        // Block 9: at the end of a character's turn its conditions end, unless a repeat save failed (keep).
        if (t.kind === "pc" && F.on) {
          const cs = S.cond[t.i];
          for (const k of Object.keys(cs)) {
            cs[k].p *= cs[k].keep;
            for (const s of Object.keys(cs[k].src || {})) cs[k].src[s] = Math.min(cs[k].p, cs[k].src[s] * cs[k].keep);
            if (cs[k].p < 1e-6) delete cs[k];
          }
        }
        S.actorUp = 1;
      }
      S.ti++;
      const cleared = hpLeft(F, S) <= 1e-9;
      if (S.ti >= F.turns.length || cleared) {
        endRound(F, S, opts);
        S.ti = 0; S.r++;
        if (cleared) S.done = true;
      }
    }
    return S;
  }

  // This part's names, for the others.
  Object.assign(E, {
    startRound, endRound, score, advance
  });
})();
