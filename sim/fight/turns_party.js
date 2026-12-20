// The fight engine: a character's turn: its damage, spell slots, casting a spell, allies' strikes.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.SIM._fight.
(function () {
  "use strict";
  const E = window.SIM._fight = window.SIM._fight || { link: [] };
  // From the parts before this one.
  const {
    addProne, A, COND, ROW, SIM, VARIANTS, alive, allyBuff, allyUp, endConc, applyEffect, bestForm, bloodiedP, bodyUp, condP, counterTry, dmg, enemyConcHit, extraFlags, focusOf,
    castsInForm, formRiders, formTemp, fxAvg, fxOf, hpLeft, limitedVariant, put, resave, roundValue, shieldOn, standing, standingP, tier, transformGain, transformOn, wake, aimed
  } = E;
  // From the parts after this one: functions, bound once every part has loaded (the last file runs E.link).
  let anyCritical, anyHurt, attackRescueGain, barbsHolders, defenceInfo, focusGroup, giveHeal, giveTemp, healHp, healMaxExtra, healSpellAmount, healSpellMaxExtra, healTarget, missing,
    reactionAttackValue, regenHp, rescueLeft, rescueSpend, takeDamage, tempAmount, wardRecharge;
  E.link.push(() => { ({
    anyCritical, anyHurt, attackRescueGain, barbsHolders, defenceInfo, focusGroup, giveHeal, giveTemp, healHp, healMaxExtra, healSpellAmount, healSpellMaxExtra, healTarget, missing,
    reactionAttackValue, regenHp, rescueLeft, rescueSpend, takeDamage, tempAmount, wardRecharge
  } = E); });

  // ---------- turns ----------
  // turn (optional): an effect turn the choice picked, { tv, a }: the DPR engine's priced turn using
  // the effect, taken with chance a (the share of its resources this fight has left); otherwise the
  // plan's turn, whose own effects (from the plan) are applied with the share of fights using them.
  // mods.limited: this turn has no bonus action and no spell slot (they went on a bonus-action
  // spell or Help): the change from the usual turn is priced by the DPR engine for this round.
  // The members who made character ci's turn on creature fi better, and by how much (package X, X2): [{ k, name, gain }].
  function helpersOf(F, S, ci, fi, gk, prim) {
    const e = S.creatures[fi], out = [];
    const ks = new Set(e.fx.map(x => x.ci).concat(Object.keys(e.proneBy || {}).map(Number), S.allyFx.filter(x => x.targets.includes(ci)).map(x => x.ci)));
    for (const k of ks) {
      if (k === ci || k === undefined || k === null || !F.party[k]) continue;
      const names = [...new Set(e.fx.filter(x => x.ci === k).map(x => x.name || (SIM.SPELLS[x.spell] || {}).name || x.spell)
        .concat((e.proneBy || {})[k] ? [`Prone (${e.proneBy[k].name})`] : [], S.allyFx.filter(x => x.ci === k && x.targets.includes(ci)).map(x => (SIM.SPELLS[x.spell] || {}).name || x.spell)))];
      const fx0 = e.fx, prone0 = e.prone, ally0 = S.allyFx, pk = (e.proneBy || {})[k];
      e.fx = fx0.filter(x => x.ci !== k);
      if (pk) e.prone = pk.p >= 1 - 1e-9 ? 0 : Math.max(0, 1 - (1 - prone0) / (1 - pk.p));
      S.allyFx = ally0.filter(x => !(x.ci === k && x.targets.includes(ci)));
      let without;
      try { without = dmg(F, S, ci, gk, "primary", fxOf(F, S, fi, ci), e.prone); } finally { e.fx = fx0; e.prone = prone0; S.allyFx = ally0; }
      if (prim - without > 1e-6) out.push({ k, name: names.join(" + "), gain: prim - without });
    }
    return out;
  }
  function damageTurn(F, S, ci, opts, turn = null, mods = {}) {
    // S.skipDamage (package S): a turn's second, bonus-action choice is carried out without the attack turn, already played.
    if (S.skipDamage) return;
    const c = F.party[ci];
    const before = hpLeft(F, S);
    const pooled = F.cfg.kill === "pooled";
    const fi = pooled ? -1 : focusOf(F, S);
    // No creature left standing (a bonus-action spell took the last one, then the turn's attack came): nothing to hit.
    // Found by the 29 Nov 2026 baseline (the Order Cleric at 17, after its spell list gained Fey Touched's and Magic Initiate's spells).
    if (!pooled && fi < 0) return;
    let prim = 0, oth = 0, boosts = null;
    if (!pooled) {
      const e = S.creatures[fi], gk = F.creatures[fi].gk, fx = fxOf(F, S, fi, ci);
      prim = dmg(F, S, ci, gk, "primary", fx, e.prone);
      oth = dmg(F, S, ci, gk, "other", fx, 0);
      // Who made this turn better (package X, X2; Adam, 9 Dec 2026: "Jarrod deals X more melee damage if Adam has attacked them previous
      // because of topple"): in the fight's recorded play only, the turn worked out again without each other party member's effects on
      // this creature (Prone, Restrained, Faerie Fire, Bane, Slow) and its buffs on this character (Bless, Haste, a weapon buff); the
      // difference is that member's, recorded below once the turn's scaling is known.
      if (opts.rows && F.on && S.r <= F.R) boosts = helpersOf(F, S, ci, fi, gk, prim);
    } else {
      const fx = fxAvg(F, S, ci);
      for (const g of F.enc.groups) {
        const sh = F.groupHpShare[g.key];
        prim += sh * dmg(F, S, ci, g.key, "primary", fx, 0); oth += sh * dmg(F, S, ci, g.key, "other", fx, 0);
      }
    }
    const gkF = pooled ? F.enc.groups[0].key : F.creatures[fi].gk;
    // Package AP23 (Q26): actionDamage (Investiture of Wind): while the caster concentrates on it, its turn is the spell's action (a cube,
    // its save, half on a success) on the creature focused and the area's others (the library's count after the spread), not its plan.
    const ad = F.on && !pooled && F.cfg.controlAP23 !== false && S.concOwner[ci] ? (SIM.SPELLS[S.concOwner[ci]] || {}).actionDamage : null;
    const iw = ad ? S.conc[ci] : 0;
    if (iw > 1e-9) {
      const sid = S.concOwner[ci], sp0 = SIM.SPELLS[sid], mean = (m => m.dice + m.flat)(DPR.damageMeans(ad.dmg)), pf = F.spellOdds(gkF, sid, ci).pf;
      const per = mean * (pf + (1 - pf) * (ad.half ? 0.5 : 0)), st = standing(F, S);
      const n = Math.min(st, Math.max(1, Math.round((sp0.areaTargets || 1) - (F.cfg._aoeSpread || 0))));
      const othCube = F.cap > 0 && st > 1 ? per * (n - 1) * F.cap / Math.min(F.cap, st - 1) : 0;
      prim = (1 - iw) * prim + iw * per; oth = (1 - iw) * oth + iw * othCube;
    }
    // Effects this turn puts on creatures: [{ spec, weight, anyHit, selfPriced }].
    let effects = [];
    if (turn) {
      prim = turn.a * turn.tv.primary + (1 - turn.a) * prim;
      oth = turn.a * turn.tv.other + (1 - turn.a) * oth;
      effects = turn.tv.specs.map(spec => ({ spec, weight: turn.a, anyHit: turn.tv.anyHit, selfPriced: false }));
    } else if (F.on && S.r <= F.R) {
      const p = F.P(ci, gkF), anyHit = 1 - (1 - p.hitPct) ** p.attacks;
      effects = (p.effects[S.r - 1] || []).map(x => ({ spec: x.spec, weight: x.share * (1 - iw), anyHit, selfPriced: !!x.spec.selfPriced }));
    }
    // In a form (package V, D8): with that chance the turn's hits are the form's, so its riders (Prone, Grappled, Restrained ...)
    // land instead of the plan's own on-hit effects.
    if (F.on && !turn) {
      const tr = transformOn(F, S, ci);
      if (tr.q > 1e-9) effects = effects.map(x => Object.assign({}, x, { weight: x.weight * (1 - tr.q) }))
        .concat(formRiders(F, tr.form, gkF, ci).map(r => ({ spec: r.spec, weight: tr.q, anyHit: r.anyHit, selfPriced: false })));
    }
    // Power from Pain (build.bloodiedDamage): once a turn on a hit, while Bloodied.
    if (c.bloodiedDamage && F.on) { const a = F.attackInfo(ci, gkF); prim += bloodiedP(S, ci) * c.bloodiedDamage * (1 - (1 - a.hit) ** a.n); }
    // Rescues on this character's missed attacks this round (Guided Strike, Lucky, Bardic
    // Inspiration, ...): the uses allocated at the start of the round × what one is worth here.
    for (const e of S.rd.resAtk[ci]) {
      const add = e.uses * attackRescueGain(F, ci, gkF, e.r);
      prim += add;
      put(S, opts, S.r, F.party[e.r.from !== undefined ? e.r.from : e.hi].id, c.id, `rescueAtk:${e.r.name}`, add);   // its giver (a Bard's die: the Bard)
      // Mote of Potential (College of Creation): the die's roll as thunder on the target, CON save against the bard's DC.
      if (e.r.mote) {
        const rows = F.profs[gkF].rows;
        const m = e.uses * e.r.mote.dmg * rows.reduce((s, row) => s + DPR.saveFail(e.r.mote.dc, row[ROW.con], row[ROW.mr] === 1) * DPR.typeMult("thunder", row), 0) / rows.length;
        prim += m;
        put(S, opts, S.r, F.party[e.r.from].id, c.id, "rescueAtk:Mote of Potential", m);
      }
    }
    // No bonus action or slot this turn (block 4): the DPR engine's turn for this round without them.
    if (mods.limited) {
      const lv = limitedVariant(Math.min(S.r, F.R), mods.limited === "bonus");
      for (const g of pooled ? F.enc.groups.map(x => x.key) : [gkF]) {
        const sh = pooled ? F.groupHpShare[g] : 1;
        const delta = field => roundValue(F, S, F.P(ci, g, lv)[field]) - roundValue(F, S, F.P(ci, g)[field]);
        prim += sh * delta("primary"); oth += sh * delta("other");
      }
      prim = Math.max(0, prim); oth = Math.max(0, oth);
      effects = [];   // the plan's smite or other bonus-action effect isn't part of this turn
    }
    // Package AP23 (Q1): upkeep "bonus" (Compulsion): a concentration spell kept with the caster's Bonus Action each turn while it holds
    // someone: the turn without its bonus action in that share (the DPR engine's turn for this round without one).
    const ku = F.on && F.cfg.controlAP23 !== false && !mods.limited && S.concOwner[ci] && (SIM.SPELLS[S.concOwner[ci]] || {}).upkeep === "bonus"
      ? Math.min(1, S.conc[ci] * Math.max(0, ...S.creatures.map(e => (e.alive ? e.fx.filter(x => x.spell === S.concOwner[ci] && x.ci === ci).reduce((m, x) => Math.max(m, x.p), 0) : 0)))) : 0;
    if (ku > 1e-9) {
      const lv = limitedVariant(Math.min(S.r, F.R), true);
      for (const g of pooled ? F.enc.groups.map(x => x.key) : [gkF]) {
        const sh = pooled ? F.groupHpShare[g] : 1;
        const delta = field => Math.min(0, roundValue(F, S, F.P(ci, g, lv)[field]) - roundValue(F, S, F.P(ci, g)[field]));
        prim += ku * sh * delta("primary"); oth += ku * sh * delta("other");
      }
      prim = Math.max(0, prim); oth = Math.max(0, oth);
    }
    // Package AH (AH11, 14 Dec 2026; Adam: "Also they need to use their turn to reapply it"): a mark that moves (Hex, Hunter's
    // Mark) takes a bonus action to move once its creature drops. On this character's first turn after its focus creature changed,
    // the turn loses whichever costs less: the mark's dice this turn (hit chance x attacks x dice, x the chance it's up) or its
    // bonus action (the DPR engine's turn without one). A turn whose bonus action is idle (Eldritch Blast) loses nothing.
    if (!pooled && !turn && !mods.limited && F.markMoves && F.markMoves[ci].length) {
      const seen = S.markFocus || (S.markFocus = {}), last = seen[ci];
      seen[ci] = fi;
      if (last !== undefined && last !== fi) {
        const base = F.P(ci, gkF), a = F.attackInfo(ci, gkF);
        const markV = F.markMoves[ci].reduce((s, m) => s + Math.min(1, base.buffShare[m.id] || 0) * (m.conc ? S.conc[ci] : 1) * a.hit * a.n * m.mean, 0);
        if (markV > 1e-9) {
          const baV = Math.max(0, roundValue(F, S, base.primary) - roundValue(F, S, F.P(ci, gkF, limitedVariant(Math.min(S.r, F.R), true)).primary));
          const cost = Math.min(markV, baV, prim);
          prim -= cost;
        }
      }
    }
    // Creature spellcasting: Counterspell on the plan's spell this round (a countered turn goes as if
    // it had no slot: the DPR engine's turn without it, as for a limited turn), then Shield on the
    // creature attacked (the share of the turn's damage its attack rolls lose to +5 AC).
    if (F.creatureSpells && !turn && !mods.limited && S.r <= F.R) {
      const q = counterTry(F, S, ci, (F.P(ci, gkF).spellRound[S.r - 1] || 0) * (S.actorUp === undefined ? 1 : S.actorUp), "their spell", opts);
      if (q > 0) {
        const lv = limitedVariant(S.r);
        for (const g of pooled ? F.enc.groups.map(x => x.key) : [gkF]) {
          const sh = pooled ? F.groupHpShare[g] : 1;
          const drop = field => Math.max(0, roundValue(F, S, F.P(ci, g)[field]) - roundValue(F, S, F.P(ci, g, lv)[field]));
          prim -= sh * q * drop("primary"); oth -= sh * q * drop("other");
        }
        prim = Math.max(0, prim); oth = Math.max(0, oth);
        effects = effects.map(x => Object.assign({}, x, { weight: x.weight * (1 - q) }));
      }
    }
    if (F.creatureSpells && !pooled) {
      const u = shieldOn(F, S, ci, fi, opts);
      if (u > 1e-9) {
        const base = roundValue(F, S, F.P(ci, gkF).primary), sh = roundValue(F, S, F.P(ci, gkF, VARIANTS.shielded).primary);
        const lost = base > 1e-9 ? u * Math.max(0, 1 - sh / base) * prim : 0;
        prim -= lost;
        put(S, opts, S.r, F.creatures[fi].id, c.id, "shieldPrevented", lost);
      }
    }
    // nextHit (Path to the Grave, Order's Wrath): an effect on the creature attacked that adds damage to
    // the first hit anyone lands on it, then ends: added with the chance this turn hits at all.
    if (F.on && !pooled && prim > 0) {
      const cur = S.creatures[fi].fx.filter(x => x.flags.nextHit);
      if (cur.length) {
        const ai = F.attackInfo(ci, gkF), any = 1 - (1 - ai.hit) ** Math.max(1, ai.n);
        for (const x of cur) {
          const used = x.p * any;
          prim += used * x.flags.nextHit;
          put(S, opts, S.r, F.party[x.ci].id, c.id, `nextHit:${x.name || x.spell}`, used * x.flags.nextHit);
          x.p -= used;
        }
        S.creatures[fi].fx = S.creatures[fi].fx.filter(x => !(x.flags.nextHit && x.p < 1e-6));
      }
    }
    // Package AP23 (Q11): nextAtk (Sundering Blow): the next attack roll another party member makes against it gets + that much, then it
    // ends: one attack's hit chance up (5% a point, no more than its misses) times that attack's damage on a hit; used by this turn's first.
    if (F.on && !pooled && prim > 0 && F.cfg.controlAP23 !== false) {
      const cur = S.creatures[fi].fx.filter(x => x.flags.nextAtk && x.ci !== ci);
      if (cur.length) {
        const ai = F.attackInfo(ci, gkF);
        for (const x of cur) {
          const add = x.p * Math.min(0.05 * x.flags.nextAtk, Math.max(0, 1 - ai.hit)) * ai.perHit;
          prim += add;
          put(S, opts, S.r, F.party[x.ci].id, c.id, `nextAtk:${x.name || x.spell}`, add);
          x.p = 0;
        }
        S.creatures[fi].fx = S.creatures[fi].fx.filter(x => !(x.flags.nextAtk && x.p < 1e-6));
      }
    }
    // Package AP23 (Q25): baneOwner (Elemental Bane): 2d6 more on the first damage of its type each turn, counted on its caster's own turns
    // against it (the party's damage isn't split by type), with the chance the turn hits or lands at all.
    if (F.on && !pooled && prim > 0 && F.cfg.controlAP23 !== false) {
      const bs = S.creatures[fi].fx.filter(x => x.flags.baneOwner && x.ci === ci);
      if (bs.length) {
        const ai = F.attackInfo(ci, gkF), any = 1 - (1 - ai.hit) ** Math.max(1, ai.n);
        const q = 1 - bs.reduce((k, x) => k * (1 - x.p * (x.conc ? S.conc[x.ci] : 1)), 1), add = q * any * bs[0].flags.baneOwner;
        prim += add;
        put(S, opts, S.r, c.id, c.id, `bane:${bs[0].name || bs[0].spell}`, add);
      }
    }
    // Absorb Elements' rider (block 6): its extra die on this turn's first melee hit.
    if (S.absorbRider[ci] > 0 && F.on) {
      const r = F.rescues[ci].find(x => x.kind === "absorb"), ai = F.attackInfo(ci, gkF);
      const add = S.absorbRider[ci] * (m => m.dice + m.flat)(DPR.damageMeans(r.rider)) * (1 - (1 - ai.hit) ** ai.n);
      prim += add;
      put(S, opts, S.r, c.id, c.id, `rescueAtk:${r.name}`, add);
      S.absorbRider[ci] = 0;
    }
    // Help waiting on this character's next attack (Fey Gift): Advantage on one attack, and Spite
    // on the creature it hits (its next attack roll has Disadvantage).
    const helped = S.helped[ci];
    if (helped && F.on) {
      const ai = F.attackInfo(ci, gkF);
      const add = helped.a * (ai.hasAdv ? 0 : ai.hitAdv - ai.hit) * ai.perHit;
      prim += add;
      put(S, opts, S.r, F.party[helped.from].id, c.id, `rescueAtk:${helped.name}`, add);
      if (helped.spite) {
        const pHit = helped.a * (1 - (1 - ai.hitAdv) * (1 - ai.hit) ** Math.max(0, ai.n - 1));
        if (pooled) S.creatures.forEach(x => { x.spite += pHit / S.creatures.length; });
        else S.creatures[fi].spite += pHit;
      }
      S.helped[ci] = null;
    }
    // Motivational Speech (package 5): Advantage on the first attack from round 2, after the hit in round 1 that took its temporary HP.
    if (F.on && S.r >= 2 && S.speechAdv && S.speechAdv[ci] > 1e-9) {
      const ai = F.attackInfo(ci, gkF);
      const add = S.speechAdv[ci] * (ai.hasAdv ? 0 : ai.hitAdv - ai.hit) * ai.perHit;
      prim += add;
      put(S, opts, S.r, F.party[F.speechBy.ci].id, c.id, "rescueAtk:Motivational Speech", add);
      S.speechAdv[ci] = 0;
    }
    // Ally buffs: Haste's extra action, taken as one more attack (2024: the Attack action, one attack).
    if (F.on) {
      const ph = allyBuff(S, ci, "extraAttack");
      if (ph > 1e-9) {
        const ai = F.attackInfo(ci, gkF), add = ph * ai.hit * ai.perHit;
        prim += add;
        put(S, opts, S.r, c.id, c.id, "hasteAttack", add);
      }
    }
    // Package 10: the caster's undead attack when it commands them with its bonus action (free this round in the plan, and not used by
    // this turn); each one standing (bodyUp) makes its own attacks at its own bonus against the turn's target.
    // One bonus action commands one spell's group (Adam, 23 Nov): the group doing the most damage this round (S.undeadCmd: the others Dodge).
    // Their damage (undeadDmg) goes on the turn's target first and then, once it drops, on to the next creatures (applied below).
    let undeadDmg = 0;
    if (F.on && !mods.limited && (F.undeadOf || [])[ci] && F.undeadOf[ci].length && !(turn && turn.tv && turn.tv.bonusAction)) {
      const r = Math.min(S.r, F.R) - 1, cmd = 1 - ((F.P(ci, gkF).bonusByRound || [])[r] || 0), rows = F.profs[gkF].rows;
      const groups = {};
      if (cmd > 1e-9) for (const k of F.undeadOf[ci]) {
        const up = bodyUp(F, S, k);
        if (!(up > 1e-9)) continue;
        const a = F.bodies[k].def.attack, m = DPR.damageMeans(a.dmg);
        const each = rows.reduce((s, row) => { const h = DPR.hitChances(a.toHit, row[0], 20, "normal"); return s + (h.p * (m.dice + m.flat) + h.c * m.dice) * DPR.typeMult(a.dmgType, row); }, 0) / rows.length;
        const g = (groups[F.bodies[k].def.spell] = groups[F.bodies[k].def.spell] || { total: 0, name: F.bodies[k].def.name });
        g.total += up * cmd * a.count * each;
      }
      const pickG = Object.entries(groups).sort((x, y) => y[1].total - x[1].total)[0];
      S.undeadCmd = S.undeadCmd || F.party.map(() => null);
      S.undeadCmd[ci] = pickG ? pickG[0] : null;
      if (pickG) { undeadDmg = pickG[1].total; put(S, opts, S.r, c.id, c.id, `undead:${pickG[1].name}`, undeadDmg); }
    }
    // healAlly (Wither and Bloom, package 7): when the plan's own turn this round casts the spell (its share of the day's fights), the most
    // hurt ally heals one of its Hit Dice + the caster's spellcasting modifier (its own Hit Dice aren't counted down).
    if (F.on && !turn && !mods.limited && (c.turnHeals || []).length) {
      const p = F.P(ci, gkF), r = Math.min(S.r, F.R) - 1, up0 = S.actorUp === undefined ? 1 : S.actorUp;
      for (const h of c.turnHeals) {
        const share = p.turns.filter(f => (f[r] || "").includes(h.name)).length / Math.max(1, p.turns.length);
        if (!(share > 1e-9)) continue;
        const t = healTarget(F, S, ci, false), hd = (F.party[t].hitDice || [])[0];
        giveHeal(F, S, ci, t, h.hitDice * ((hd ? hd.die : 8) + 1) / 2 + (h.mod ? c.vars.smod : 0), share * up0, h.name, opts);
      }
    }
    // Block 10: slots spent healing between fights are slots its damage plan doesn't have.
    if (F.drainRound[ci] > 0) prim = Math.max(0, prim - F.drainRound[ci]);
    // Block 7: the turn happens only if the character is still standing.
    const up = S.actorUp === undefined ? 1 : S.actorUp;
    prim *= up; oth *= up;
    // mods.scale (Commander's Strike, import package B2): the share of the turn's attacks it keeps.
    if (mods.scale !== undefined) { prim *= mods.scale; oth *= mods.scale; }
    if (boosts) { const k0 = up * (mods.scale !== undefined ? mods.scale : 1) * (turn ? 1 - turn.a : 1); for (const b of boosts) put(S, opts, S.r, F.party[b.k].id, c.id, `boost:${b.name}`, b.gain * k0); }
    undeadDmg *= up;   // a downed caster commands nothing
    if (pooled) prim += undeadDmg;   // the pooled model has no single target to overkill
    // Temporary HP from a plan turn (Hungry Jaws: PB when it hits), in the share of the day's fights
    // whose turn this round uses it. Temporary HP don't add up: the higher amount stays.
    if (F.on && c.tempOnTurn && !turn && !mods.limited) {
      const p = F.P(ci, gkF), r = Math.min(S.r, F.R) - 1;
      const share = p.turns.filter(f => (f[r] || "").includes(c.tempOnTurn.match)).length / Math.max(1, p.turns.length);
      const gain = up * share * p.hitPct * Math.max(0, c.tempOnTurn.amount - S.hp[ci].temp);
      S.hp[ci].temp += gain;
    }
    // Apotheosis (Import P 3f-5): while it's up, its plan's radiant slot spells two slot levels higher: their extra dice twice, on its target
    // (the plan itself isn't re-made, so it doesn't pick differently; an area spell's other creatures not counted).
    if (F.on && !turn && !mods.limited && (c.radiantUp || []).length) {
      const apo = Math.min(1, S.allyFx.filter(x => x.ci === ci && x.spell === "apotheosis").reduce((s, x) => s + allyUp(S, x), 0));
      if (apo > 1e-9) {
        const p = F.P(ci, gkF), r = Math.min(S.r, F.R) - 1, i = focusOf(F, S);
        const extra = p.turns.reduce((s, f) => { const lab = f[r] || "", hit = c.radiantUp.find(x => lab.includes(x.name) && /\(L\d/.test(lab)); return s + (hit ? 2 * hit.up : 0); }, 0) / Math.max(1, p.turns.length);
        if (extra > 1e-9 && i >= 0) reactionStrike(F, S, i, up * apo * extra, ci, "Apotheosis", opts, "feature");
      }
    }
    // Frostbite (Fingers of Frost, Import P 3f-3): on a turn its plan deals cold, PB d4 more on its target in the share it's Restrained.
    if (F.on && c.frostbite > 0 && !turn && !mods.limited && c.coldTurns.length) {
      const p = F.P(ci, gkF), r = Math.min(S.r, F.R) - 1, i = focusOf(F, S);
      const share = p.turns.filter(f => c.coldTurns.some(n => (f[r] || "").includes(n))).length / Math.max(1, p.turns.length);
      const rs = i >= 0 && S.creatures[i] ? fxOf(F, S, i, ci).restrained : 0;
      if (share * rs > 1e-9) reactionStrike(F, S, i, up * share * rs * c.frostbite, ci, "Frostbite", opts, "feature");
    }
    // Atonement (Import P 3f-2 fixes): on a turn its plan casts a slot spell, each creature blessed since its last turn regains the slot level.
    if (F.on && c.atonement && !turn && !mods.limited && S.blessed && S.blessed[ci].length) {
      const p = F.P(ci, gkF), r = Math.min(S.r, F.R) - 1, bl = S.blessed[ci].filter(b => b.r >= S.r - 1);
      const lv = p.turns.reduce((s, f) => s + Number(((f[r] || "").match(/\(L(\d) slot\)/) || [0, 0])[1]), 0) / Math.max(1, p.turns.length);
      if (lv > 0) for (const b of bl) giveHeal(F, S, ci, b.t, lv, up * b.a, "Atonement", opts);
    }
    // selfHeals (Import P 3e fixes): HP back on the turn it triggers, only while hurt; a day's uses over the day's fights.
    if (F.on && (c.selfHeals || []).length && !turn && !mods.limited) {
      const p = F.P(ci, gkF), r = Math.min(S.r, F.R) - 1, anyHit = 1 - (1 - p.hitPct) ** p.attacks, h = S.hp[ci];
      const hurt = (1 - h.p[h.p.length - 1] - h.p[0]) / Math.max(1e-9, 1 - h.p[0]);
      S.selfHealLeft = S.selfHealLeft || F.party.map(x => (x.selfHeals || []).map(sh => (sh.uses === null ? Infinity : sh.uses / Math.max(1, F.fights))));
      c.selfHeals.forEach((sh, hi) => {
        const ms = [].concat(sh.match || []), hits = ms.length ? p.turns.filter(f => ms.some(m => (f[r] || "").includes(m))) : [];
        const share = ms.length ? hits.length / Math.max(1, p.turns.length) : (p.attacks > 0 ? 1 : 0);
        // plusSlot (Life Manipulation): + the slot level of the turn's cast (its label's "(Ln slot)").
        const plus = sh.plusSlot && hits.length ? hits.reduce((s, f) => s + Number(((f[r] || "").match(/\(L(\d) slot\)/) || [0, 0])[1]), 0) / hits.length : 0;
        // body (Ferocity): only while that body of its is Bloodied (its share), and the body heals the same.
        const bk = sh.body ? F.bodies.findIndex(b => b.owner === ci && b.def.id === sh.body) : -1, bh = bk >= 0 ? S.bodyHp[bk] : null;
        const bodyBl = bh ? (u => (u > 1e-9 ? bh.p.slice(1, Math.floor((bh.p.length - 1) / 2) + 1).reduce((s, x) => s + x, 0) / u : 0))(1 - bh.p[0]) * bodyUp(F, S, bk) : 1;
        if (sh.body && bk < 0) return;
        // bodyOnly (the Voidwalker's Consuming Shadows): the body heals on its hits, not the owner (while it stands).
        if (sh.bodyOnly) {
          const ms2 = [].concat(sh.match || []), sh2 = ms2.length ? p.turns.filter(f => ms2.some(m => (f[r] || "").includes(m))).length / Math.max(1, p.turns.length) : 0;
          const a2 = up * sh2 * anyHit * bodyUp(F, S, bk);
          if (a2 > 1e-9) regenHp(bh, sh.mean, a2, false);
          return;
        }
        // resource (Runic Power: Blood): paid from that pool (its Channel Divinity), while some is left.
        const resLeft = sh.resource ? Math.max(0, (S.res[ci] || {})[sh.resource] || 0) : Infinity;
        // bloodiedOnly (Mechagnome's Emergency Fail-Safe): only while it's Bloodied.
        const a = Math.min(S.selfHealLeft[ci][hi], resLeft, up * share * (sh.hit ? anyHit : 1) * (sh.share === undefined ? 1 : sh.share) * (sh.body ? bodyBl : hurt) * (sh.bloodiedOnly ? bloodiedP(S, ci) : 1));
        if (sh.resource && a > 0) S.res[ci][sh.resource] -= a;
        if (bh && a > 1e-9) regenHp(bh, sh.mean, a, false);
        if (!(a > 1e-9)) return;
        S.selfHealLeft[ci][hi] -= a;
        const got = regenHp(h, sh.mean + plus, a, false);
        S.healed[ci] += got;
        put(S, opts, S.r, c.id, c.id, `healed:${sh.name}`, got);
      });
    }
    // build.onTurn [{ match, spell, hit?, targets? }] (Smite of Protection): a plan turn whose label
    // contains match puts that sim/spells.js entry's ally effect on itself and the allies in its band
    // (targets "party": everyone), in the share of the day's fights whose turn this round uses it
    // (hit: times the chance the turn hits at all). untilNextTurn effects end at its next turn.
    if (F.on && c.onTurn.length && !turn && !mods.limited) {
      const p = F.P(ci, gkF), r = Math.min(S.r, F.R) - 1, anyHit = 1 - (1 - p.hitPct) ** p.attacks;
      for (const ot of c.onTurn) {
        const share = p.turns.filter(f => (f[r] || "").includes(ot.match)).length / Math.max(1, p.turns.length);
        const a = up * share * (ot.hit ? anyHit : 1) * (ot.share === undefined ? 1 : ot.share);   // share (Atonement, Import P 3f-2)
        if (!(a > 1e-9)) continue;
        // Batch 4: allyAttacks n: that many allies use their reaction to attack (engine piece 5: Rallying
        // Surge); heal dice on the most hurt (Land's Aid); temp: temporary HP for itself (Symbiotic Entity).
        if (ot.allyAttacks) allyStrikes(F, S, ci, Number(DPR.fill(ot.allyAttacks, c.vars)), ot.name, a, opts);
        // healBand (Azerite Surge, Import P 3f-4 fixes): each party member on its line (the cone's allies, itself among them).
        if (ot.heal && ot.healBand) for (const t of F.party.map((_, x) => x).filter(x => F.party[x].position === c.position)) giveHeal(F, S, ci, t, (m => m.dice + m.flat)(DPR.damageMeans(String(DPR.fill(ot.heal, c.vars)))), a, ot.name, opts);
        else if (ot.heal) giveHeal(F, S, ci, healTarget(F, S, ci, false), (m => m.dice + m.flat)(DPR.damageMeans(String(DPR.fill(ot.heal, c.vars)))), a, ot.name, opts, healMaxExtra(ot.heal, c.vars));
        if (ot.temp) giveTemp(S, ci, Number(DPR.fill(ot.temp, c.vars)), a, ci);
        // allyTemp (Potent Spellcasting, Cleric 14): temporary HP to the one who gains most (the damage aimed at it × what it adds over its own).
        if (ot.allyTemp) {
          const amt = Number(DPR.fill(ot.allyTemp, c.vars)), gainOf = k => standingP(F, S, k) * defenceInfo(F, S, k).atkDmg * Math.max(0, amt - S.hp[k].temp);
          const t = F.party.map((_, k) => k).sort((x, y) => gainOf(y) - gainOf(x))[0];
          if (gainOf(t) > 0) { giveTemp(S, t, amt, a, ci); put(S, opts, S.r, c.id, F.party[t].id, `onTurn:${ot.name}`, a); }
        }
        if (!SIM.SPELLS[ot.spell]) continue;
        const targets = F.party.map((_, k) => k).filter(k => k === ci || (!ot.self && (ot.targets === "party" || F.party[k].position === c.position)));
        S.allyFx.push({ ci, spell: ot.spell, targets, p: a });
        put(S, opts, S.r, c.id, c.id, `onTurn:${SIM.SPELLS[ot.spell].name}`, a);
      }
    }
    const caught = F.cap > 0 ? Math.min(F.cap, Math.max(0, standing(F, S) - 1)) / F.cap : 0;
    const area = oth * caught;

    // Weapon mastery on the creature this character attacks.
    if (F.on && c.mastery) {
      const gk = pooled ? F.enc.groups[0].key : F.creatures[fi].gk;
      // Only on a weapon attack: not on the rounds a caster's main attack is its cantrip.
      const pm = F.P(ci, gk);
      let p = up * pm.weaponShare * (1 - (1 - pm.hitPct) ** pm.attacks);
      if (c.mastery === "topple") p *= DPR.saveFail(8 + (c.vars.mod || 0) + c.vars.pb, F.profs[gk].conSave);
      // Package AP (AP13): Topple doesn't knock down the creatures immune to Prone (9% of the 2024 Monster Manual).
      if (c.mastery === "topple" && F.cfg.condImmunity !== false) { const rows = F.profs[gk].rows; p *= rows.filter(r => !E.condImmune(r, ["prone"])).length / Math.max(1, rows.length); }
      const key = c.mastery === "sap" ? "sap" : "prone";
      if (!pooled && key === "prone") addProne(S.creatures[fi], p, ci, "Topple");
      else if (!pooled) S.creatures[fi][key] = 1 - (1 - S.creatures[fi][key]) * (1 - p);
      else for (const e of S.creatures) e[key] = 1 - (1 - e[key]) * (1 - p / S.creatures.length);
    }

    // On-hit effects land on the creature attacked; on-failed-save effects of an area also on the
    // others it catches (its area count, spread over the creatures still standing).
    for (const x of effects) {
      // onlyRound (Ambush Master): only on that round's turn.
      if (x.spec.onlyRound && x.spec.onlyRound !== S.r) continue;
      // A save penalty on the creature attacked (Bane) helps; area effects' other creatures use the same odds.
      const fxF = pooled ? null : fxOf(F, S, fi), odds = E.heldOdds(F, F.effectOdds(gkF, x.spec, ci, pooled ? 0 : fxF.saveMod), x.spec.save, fxF);   // AP16
      // onCrit (Crusher, Slasher): only on a Critical Hit, 1 in 20 an attack (or Advantage's 2 dice); crit ranges aren't read.
      const critAny = () => { const a = F.attackInfo(ci, gkF); return 1 - (a.hasAdv ? 0.9025 : 0.95) ** a.n; };
      // Package AP23 (Q5, Q9): maxHpLeft (Banishing Smite): only when the hit leaves it at that many HP or fewer (its expected HP after this
      // turn's damage); chance (Prismatic Spray's rays): the share of targets that ray strikes.
      if (x.spec.maxHpLeft !== undefined && F.cfg.controlAP23 !== false && !pooled && S.creatures[fi].hp - prim > x.spec.maxHpLeft) continue;
      const base = up * x.weight * odds.p * (x.spec.kind === "hit" ? (x.spec.onCrit ? critAny() : x.anyHit) : 1) * (F.cfg.controlAP23 !== false && x.spec.chance !== undefined ? x.spec.chance : 1);
      if (pooled) { S.creatures.forEach((_, i) => applyEffect(F, S, i, x.spec, base / S.creatures.length, ci, gkF, x.selfPriced)); continue; }
      applyEffect(F, S, fi, x.spec, base, ci, gkF, x.selfPriced);
      if (x.spec.kind === "fail" && x.spec.area) {
        const others = S.creatures.map((_, i) => i).filter(i => S.creatures[i].alive && i !== fi);
        const n = Math.min(others.length, x.spec.area === "all" ? F.cap : Math.min(F.cap, Number(x.spec.area)));
        for (const i of others) applyEffect(F, S, i, x.spec, base * n / others.length, ci, F.creatures[i].gk, x.selfPriced);
      }
      if (opts.rows) put(S, opts, S.r, c.id, pooled ? "pool" : F.creatures[fi].id, `effect:${x.spec.name || x.spec.id}`, base);
    }

    let applied = 0;
    if (pooled) {
      applied = Math.min(S.pool, prim + area);
      S.pool -= applied;
      if (prim + area > 0) S.creatures.forEach((_, i) => wake(S, i));   // spread damage reaches everyone
    } else {
      const e = S.creatures[fi];
      // Package AC: the hit goes to its awake share; what would land on its held share goes to the others while they're awake.
      const aim = aimed(S, fi, prim, F);
      applied += Math.min(e.hp, aim.onI);
      e.hp -= aim.onI;
      for (const [j, amt] of aim.spread) {
        const x = S.creatures[j];
        applied += Math.min(x.hp, amt); x.hp -= amt; resave(x);
        if (x.hp <= 1e-9) { x.alive = false; x.hp = 0; }
        enemyConcHit(F, S, j, amt, opts, ci);
      }
      if (e.hp <= 1e-9) {
        // Dark One's Blessing (build.tempOnKill, engine piece 8): temporary HP when it drops the creature.
        if (e.alive && c.tempOnKill && F.on) giveTemp(S, ci, c.tempOnKill, up, ci);
        const dropped = e.alive;
        e.alive = false; e.hp = 0;
        // build.dropAttack (engine piece C4, Hew): one more attack, on the next creature, when it drops one:
        // a bonus action, so in the share of turns that leave it free (not a limited turn, nor the plan's own).
        if (dropped && c.dropAttack && F.on) {
          const next = S.creatures.findIndex((x, i) => x.alive && i !== fi), a = F.attackInfo(ci, gkF);
          const free = mods.limited ? 0 : 1 - ((F.P(ci, gkF).bonusByRound || [])[Math.min(S.r, F.R) - 1] || 0);
          if (next >= 0 && free > 1e-9) reactionStrike(F, S, next, free * up * (a.hasAdv ? 1 - Math.sqrt(1 - a.hit) : a.hit) * a.perHit, ci, c.dropAttack.name, opts);
        }
        // Killer's Fortune: taken as one attack given Advantage, on the next creature.
        if (dropped && c.dropAdvantage && F.on) {
          const next = S.creatures.findIndex((x, i) => x.alive && i !== fi);
          if (next >= 0) reactionStrike(F, S, next, up * attackRescueGain(F, ci, gkF, { kind: "advantage" }), ci, c.dropAdvantage.name, opts);
        }
        // Siphon Life: HP back, this fight's share of its uses.
        // It takes a reaction: only what's left of the round's.
        if (dropped && c.dropHeal && F.on && S.dropHeal[ci] > 1e-9) {
          const a = up * Math.min(1, S.dropHeal[ci]) * (S.rd && S.rd.busy ? Math.max(0, 1 - S.rd.busy[ci]) : 1);
          if (S.rd && S.rd.busy) S.rd.busy[ci] += a;
          S.dropHeal[ci] -= a;
          giveHeal(F, S, ci, ci, c.dropHeal.amount, a, c.dropHeal.name, opts);
        }
      }
      enemyConcHit(F, S, fi, aim.onI, opts, ci);
      // The undead's damage: on the turn's target while it stands, then on to the most dangerous creatures left (Adam, 23 Nov: no overkill).
      if (undeadDmg > 1e-9) {
        let left = undeadDmg;
        const order = [fi].concat(S.creatures.map((x, i) => i).filter(i => i !== fi && S.creatures[i].alive)
          .sort((x, y) => (F.creatures[y].rp || F.profs[F.creatures[y].gk]).dpr - (F.creatures[x].rp || F.profs[F.creatures[x].gk]).dpr));
        for (const i of order) {
          if (!(left > 1e-9)) break;
          const x = S.creatures[i];
          if (!x.alive || !(x.hp > 1e-9)) continue;
          const d = Math.min(left, x.hp);
          reactionStrike(F, S, i, d, ci, "Undead", opts);
          left -= d;
        }
      }
      // Area damage lands on awake creatures first: the party aims around ones that would wake
      // (Hypnotic Pattern, Sleep), spilling onto them only when too few awake ones are in reach.
      const others = S.creatures.map((x, i) => i).filter(i => S.creatures[i].alive && i !== fi);
      if (others.length && area > 0) {
        const awake = others.map(i => 1 - fxOf(F, S, i).loseTurnEOD);
        const reach = Math.min(F.cap, others.length), awakeSum = awake.reduce((s, v) => s + v, 0);
        const spill = reach > 0 ? Math.max(0, 1 - awakeSum / reach) : 0;
        const weight = others.map((_, k) => (1 - spill) * awake[k] / Math.max(awakeSum, 1e-9) + spill / others.length);
        others.forEach((i, k) => {
          const x = S.creatures[i], each = area * weight[k];
          applied += Math.min(x.hp, each);
          x.hp -= each;
          // Spilled damage wakes a sleeping or charmed creature with the spill's share.
          if (spill > 0) for (const fxe of x.fx) if (fxe.endsOnDamage) fxe.p *= 1 - spill;
          if (each > 1e-9) resave(x);   // Enemies Abound: a save again when it takes damage
          if (x.hp <= 1e-9) { x.alive = false; x.hp = 0; }
          enemyConcHit(F, S, i, each, opts, ci);
        });
      }
    }
    if (S.clearTime === Infinity && hpLeft(F, S) <= 1e-9) S.clearTime = S.r - 1 + (S.ti + Math.min(1, before / Math.max(prim + area, 1e-9))) / F.turns.length;
    put(S, opts, S.r, c.id, pooled ? "pool" : F.creatures[fi].id, "dealtPriced", prim);
    put(S, opts, S.r, c.id, "others", "dealtPricedOther", area);
    put(S, opts, S.r, c.id, "enemies", "dealt", applied);
  }

  // A feature paid from a build resource (Channel Divinity): uses left of this fight's share, in casts.
  // Each use is charged at what it's worth to the character's own damage plan (resourceValue), like a
  // spell slot, so the choice only wins when it does more for the party.
  function featureLeft(F, S, ci, id) {
    const fc = F.party[ci].featureCost[id];
    return Math.max(0, S.res[ci][fc.resource] || 0) / (fc.amount || 1);
  }
  // Spike Growth's terrain (package 4a): [creature, share caught] for each standing creature of its roles. The area catches the
  // 2024 DMG table's count (less the "spread out" share, A.aoeSpread) of the creatures standing, spread evenly over them.
  function terrainCaught(F, S, sp) {
    const t = sp.terrain, live = S.creatures.map((_, i) => i).filter(i => alive(F, S, i));
    if (!live.length) return [];
    const share = Math.min(1, Math.max(1, t.areaTargets - (F.cfg._aoeSpread || 0)) / live.length);
    return live.filter(i => t.roles.includes(F.creatures[i].role)).map(i => [i, share]);
  }
  // Enemies Abound (package 4a, ruling 6): the share of creature i's attacks that go on its own side, its allies' share of the
  // creatures around it (those standing, against the party standing and its bodies there), lower once it's engaged in melee
  // with the party (any role but artillery: A.enemiesAbound.meleeFactor).
  function aboundShare(F, S, i) {
    const allies = S.creatures.reduce((s, _, k) => s + (k !== i && alive(F, S, k) ? 1 : 0), 0);
    const foes = F.party.reduce((s, _, k) => s + standingP(F, S, k), 0) + F.bodies.reduce((s, _, k) => s + bodyUp(F, S, k), 0);
    const share = allies + foes > 1e-9 ? allies / (allies + foes) : 0;
    return F.creatures[i].role === "artillery" ? share : share * A.enemiesAbound.value.meleeFactor;
  }
  // How much of character k's conditions came from creatures' spells (the src parts, Dispel Magic's reach): their sum.
  const spellCondP = (S, k) => Object.values(S.cond[k] || {}).reduce((s, cd) => s + Object.values(cd.src || {}).reduce((t, v) => t + Math.max(0, v), 0), 0);
  // Spells this character could cast right now, with the share of a slot available.
  function castable(F, S, ci) {
    const out = [];   // reaction spells never reach here (character() leaves them out of spells)
    // Transformed (more likely than not) into a form that can't cast spells: none.
    const tr = F.on ? transformOn(F, S, ci) : { q: 0 };
    // castList (Moon Druid, import package B2): in form, only those spells (its circle spells).
    if (tr.q > 0.5 && !castsInForm(F, tr, ci) && !tr.spec.castList) return out;
    for (const id of F.allowed[ci]) {
      const sp = SIM.SPELLS[id];
      if (S.cast[ci].includes(id)) continue;   // once a fight each
      if (tr.q > 0.5 && !castsInForm(F, tr, ci) && !tr.spec.castList.includes(id)) continue;
      if (S.r > 1 && F.party[ci].round1Spells.includes(id)) continue;   // before Rage only
      if (sp.beforeFight) continue;   // Death Armor (package 7): cast before the fight, never a turn
      if (sp.outOfFight) continue;   // Words of Terror (package AP, AP22): needs a minute's conversation
      if (sp.darkAlly && darkAllyOf(F, ci) < 0) continue;   // Darkness (package 9): only with someone who sees in magical darkness
      // followOf (package 6): only while the caster concentrates on that spell; no slot.
      if (sp.followOf && !(S.concOwner[ci] === sp.followOf && S.conc[ci] > 0.05)) continue;
      const avail = sp.noSlot ? 1 : F.party[ci].featureCost[id] ? featureLeft(F, S, ci, id)
        : sp.level === 0 || F.party[ci].atWillSpells.includes(id) ? 1
        : id in S.seat[ci] ? S.seat[ci][id] + (F.party[ci].wildResurgence && ((sp.allyEffect || {}).transform || {}).wildShape ? Object.values(S.budget[ci]).reduce((s, n) => s + n, 0) : 0)
        : Object.entries(S.budget[ci]).filter(([L]) => Number(L) >= sp.level).reduce((s, [, n]) => s + n, 0) + ((S.arma[ci] || {})[id] || 0);
      if (avail < 0.05) continue;
      if (sp.heal && !anyCritical(F, S, ci)) continue;   // nobody to heal (block 7); package AJ: nobody critical
      if (sp.betweenFights) continue;            // a 10-minute cast (Prayer of Healing): between fights only
      if (sp.cure && !F.party.some((_, k) => condP(S, k, sp.cure) > 0.05)) continue;   // nothing to cure (block 9)
      if (sp.vsCasters && !F.enemyCasters) continue;   // Silence: only against creatures that cast spells
      if (sp.cureSpells && !F.party.some((_, k) => spellCondP(S, k) > 0.05)) continue;   // Dispel Magic: nothing a creature's spell did (package 4a)
      if (sp.firstRound && S.r > 1) continue;          // Spike Growth: before the creatures close (package 4a)
      if (sp.terrain && !terrainCaught(F, S, sp).length) continue;
      if (sp.targets === "party") { out.push(id); continue; }
      if (sp.targets === "allies" || sp.targets === "ally") { if (F.party.length > 1 || sp.targets === "ally") out.push(id); continue; }
      if (sp.targets === "self") { out.push(id); continue; }
      const any = S.creatures.some((e, i) => alive(F, S, i) && F.spellOdds(F.creatures[i].gk, id, ci).typeFrac > 0);
      if (any) out.push(id);
    }
    return out;
  }

  // Take spell slots of level minLevel or higher, lowest first, up to `amount` (this fight's share
  // may hold less than one). Each slot taken is charged at what it's worth to the character's own
  // damage plan (block 5), counted against the choice in score().
  function takeSlots(F, S, ci, minLevel, amount) {
    let need = amount, got = 0;
    for (const L of Object.keys(S.budget[ci]).map(Number).sort((a, b) => a - b)) {
      if (L < minLevel || need <= 1e-12) continue;
      const take = Math.min(need, S.budget[ci][L]);
      if (take <= 0) continue;
      const cost = slotCharge(F, S, ci, L, take);
      S.budget[ci][L] -= take; need -= take; got += take;
      S.slotCost += cost;
      S.slotCostBy[ci] += cost;
    }
    return got;
  }

  // What taking `amount` of a level-L slot costs the party (Adam, 27 Oct 2026: value what support does
  // for the party, not the individual): its worth to the caster's damage plan, plus, for the part that
  // eats into the slots the caster's own support choices used after this round in the first pass
  // (F.slotParty: { perSlot, after[r] }), what those were worth to the party per slot above that.
  function slotCharge(F, S, ci, L, amount) {
    const plan = F.slotValue(ci, L), sp = F.slotParty && F.slotParty[ci];
    if (!sp || !(sp.perSlot > plan)) return amount * plan;
    const later = sp.after[Math.min(S.r, sp.after.length - 1)] || 0;
    const left = Object.values(S.budget[ci]).reduce((s, v) => s + v, 0);
    const short = Math.max(0, later - (left - amount)) - Math.max(0, later - left);
    return amount * plan + short * (sp.perSlot - plan);
  }

  // barbs: index of the party member whose Silvery Barbs makes one creature that saved reroll.
  // level: the slot level asked for (up-casting, block 5); default the spell's own.
  // mm: Metamagic on this cast (class templates): { quickened, twinned, heightened }, paid in Sorcery
  // Points (2, 1, 2) as the caster is standing to cast it.
  const MM_COST = { quickened: 2, twinned: 1, heightened: 2 };
  const mmCost = mm => Object.entries(mm || {}).reduce((s, [k, v]) => s + (v ? MM_COST[k] || 0 : 0), 0);
  // Sorcery Points left for the simulator's Metamagic: this fight's share, less what the DPR plan spends.
  const spLeft = (F, S, ci) => Math.max(0, (S.res[ci].sp || 0) - ((F.baseFirst(ci).spend || {}).sp || 0));
  function castSpell(F, S, ci, id, opts, barbs, level, mm) {
    const sp = SIM.SPELLS[id], c = F.party[ci];
    if (mmCost(mm)) S.res[ci].sp = Math.max(0, (S.res[ci].sp || 0) - mmCost(mm) * (S.actorUp === undefined ? 1 : S.actorUp));
    const castLevel = Math.max(sp.level, level || sp.level), cost0 = S.slotCostBy[ci];
    // Take the slot: the lowest level that fits, as much of one as this fight's share allows.
    // A Seat spell uses its own once-a-day cast instead, at its own level.
    // Block 7: only as likely as the caster is still standing; an Arma spell's free cast first, then slots.
    let up = S.actorUp === undefined ? 1 : S.actorUp;
    // Creature spellcasting: Counterspell on a spell of 2nd level or higher. Countered, it has no
    // effect and its slot (or free cast) isn't spent, so the cast goes ahead with the chance it isn't.
    if (sp.level >= 2 && !sp.followOf) up *= 1 - counterTry(F, S, ci, up, sp.name, opts);   // a follow-up is no new spell
    let got = 0;
    const fc = c.featureCost[id];
    if (fc) {   // a feature paid from a build resource (Channel Divinity)
      got = Math.min(up, featureLeft(F, S, ci, id));
      S.res[ci][fc.resource] = Math.max(0, (S.res[ci][fc.resource] || 0) - got * (fc.amount || 1));
      const charge = got * (fc.amount || 1) * F.resourceValue(ci, fc.resource);
      S.slotCost += charge; S.slotCostBy[ci] += charge;
    } else if (sp.level === 0 || sp.noSlot || (c.atWillSpells.includes(id) && castLevel === sp.level)) got = up;   // a cantrip (Blade Ward), Spell Mastery, or a follow-up with no slot
    else if (id in S.seat[ci]) {
      got = Math.min(up, S.seat[ci][id]); S.seat[ci][id] -= got;
      // Wild Resurgence: the rest from its lowest slot, charged at its worth (so the choice only takes it when the form is worth more).
      if (got < up && c.wildResurgence && ((sp.allyEffect || {}).transform || {}).wildShape) got += takeSlots(F, S, ci, 1, up - got);
    }
    else {
      if (S.arma[ci] && id in S.arma[ci]) { got = Math.min(up, S.arma[ci][id]); S.arma[ci][id] -= got; }
      if (got < up) { const slotted = takeSlots(F, S, ci, castLevel, up - got); got += slotted; wardRecharge(F, S, ci, id, castLevel, slotted); }
    }
    const a = Math.min(1, got);
    // Up-casting: extra targets for each level above the spell's own (Bless, Bane, Command, Hold Person).
    // Twinned Spell: the spell's level counts one higher for its targets.
    const extra = (sp.upcast && !(id in S.seat[ci]) ? (castLevel - sp.level) * (sp.upcast.targets || 0) : 0)
      + (mm && mm.twinned && sp.upcast ? sp.upcast.targets || 0 : 0);
    S.cast[ci].push(id);
    if (sp.concentration) {
      // A new concentration spell ends this caster's earlier one (and its own plan's Hex / CME); in a blend, its share (state.js endConc).
      endConc(S, ci);
      S.concOwner[ci] = id;
      S.conc[ci] = 1;
    }
    let affected = 0, nTargets = 0;
    if (sp.targets === "allies") {
      // The biggest damage dealers other than the caster; the caster too once an up-cast reaches past them.
      // A transformation on several (Animal Shapes): every ally, not the caster, who gains from it.
      const trs = (sp.allyEffect || {}).transform, gk0 = focusGroup(F, S);
      // band (Globe of Invulnerability, package 9): the caster and the allies on its line (front or back).
      // meleeAllies (Battle Shout, Import P 3f-3): the allies on the front line (its melee hits).
      const targets = sp.meleeAllies ? F.party.map((_, x) => x).filter(x => x !== ci && F.party[x].position === "front")
        : sp.band ? F.party.map((_, x) => x).filter(x => F.party[x].position === c.position)
        : trs ? F.party.map((_, x) => x).filter(x => x !== ci && transformGain(F, S, x, trs, gk0) > 0)
        : F.byDamage.filter(x => x !== ci).concat(ci).slice(0, (sp.allies || 3) + extra).concat(sp.alsoSelf && F.party.length > (sp.allies || 3) ? [ci] : []);   // alsoSelf: the caster too (Eventide's Splendor)
      const entry = { ci, spell: id, targets, p: a, level: castLevel };   // level: a weapon buff's tier (Crusader's Mantle)
      if (trs) {
        entry.form = bestForm(F, trs, gk0);
        if (entry.form) { entry.tempGiven = entry.form.hp; for (const t of targets) giveTemp(S, t, entry.form.hp, a, ci); }
      }
      S.allyFx.push(entry);
      // Temporary HP for each target when cast (Power Word Fortify).
      if ((sp.allyEffect || {}).tempOnCast) for (const t of targets) giveTemp(S, t, tempAmount(sp.allyEffect.tempOnCast, c.vars), a, ci);
      // healOnCast: HP back for each target when cast (Group Recovery).
      if ((sp.allyEffect || {}).healOnCast) for (const t of targets) giveHeal(F, S, ci, t, tempAmount(sp.allyEffect.healOnCast, c.vars), a, sp.name, opts);
      affected = a * targets.length; nTargets = targets.length;
    } else if (sp.heal) {
      // A healing spell (block 7): Cure Wounds / Healing Word on whoever needs it most, Mass Cure
      // Wounds on everyone. The spell's dice + the caster's spellcasting modifier.
      // Up-cast: heal.upDice per slot level above its own. A party heal goes to the most hurt first.
      // Apotheosis (Import P 3f-5): while it's up, its slot heals as if two slot levels higher (the simulator's choices aren't re-planned).
      const apo = sp.level > 0 ? Math.min(1, S.allyFx.filter(x => x.ci === ci && x.spell === "apotheosis").reduce((s, x) => s + allyUp(S, x), 0)) : 0;
      const amount = (1 - apo) * healSpellAmount(F, ci, sp, castLevel) + apo * healSpellAmount(F, ci, sp, Math.min(9, castLevel + 2)), maxExtra = healSpellMaxExtra(F, ci, sp, castLevel);
      const need = k => S.hp[k].p[0] * 1000 + missing(S.hp[k]) / S.hp[k].max;
      const targets = sp.targets === "party" ? F.party.map((_, k) => k).sort((x, y) => need(y) - need(x)).slice(0, sp.maxTargets || 6) : [healTarget(F, S, ci, false)];
      // healExtra (Chalice, Unicorn, Enhanced Bond): on a slotted heal, more for the first target, in the share its buff is up.
      // bloodied (Lightbringer's Aura, Import P 3f-2 fixes): only on a Bloodied target.
      const hx = c.healExtra && !sp.feature && sp.level > 0 ? c.healExtra.mean * (c.healExtra.whileBuff ? F.baseFirst(ci).buffShare[c.healExtra.whileBuff] || 0 : 1) * (c.healExtra.bloodied ? bloodiedP(S, targets[0]) : 1) : 0;
      if (hx > 0) giveHeal(F, S, ci, targets[0], hx, a, sp.name, opts);
      // Tree of Life's Source of Life (Import P 3f-5 fixes): + 1d8 on each creature its slot heals reach, while it's in the form.
      const tol = sp.level > 0 ? Math.min(1, S.allyFx.filter(x => x.ci === ci && x.spell === "treeOfLife").reduce((s, x) => s + allyUp(S, x), 0)) : 0;
      for (const t of targets) {
        if (tol > 1e-9) giveHeal(F, S, ci, t, 4.5, a * tol, "Tree of Life (Source of Life)", opts);
        affected += giveHeal(F, S, ci, t, amount, a, sp.name, opts, maxExtra, (m => (m ? (Number(m[1]) + 1) / 2 : 0))(/d(\d+)/.exec(String((sp.heal || {}).dice || ""))));
        // Atonement (Discipline, Import P 3f-2 fixes): a level 1+ spell's heal blesses its target until the end of the Cleric's next turn.
        if (c.atonement && sp.level > 0) { S.blessed = S.blessed || F.party.map(() => []); S.blessed[ci] = S.blessed[ci].filter(b => b.r >= S.r && b.t !== t).concat({ t, r: S.r, a }); }
        // Life Bond (Find Steed, block 8): the steed regains the same when its owner is healed by a spell.
        for (const k of F.bodyIdx[t]) if (F.bodies[k].def.lifeBond) healHp(S.bodyHp[k], amount, a);
        // Heal and Power Word Heal also end conditions (block 9).
        for (const k of sp.cure || []) if (S.cond[t][k]) S.cond[t][k].p *= 1 - a;
      }
      // heal.selfCost (Life Transference, package Q-2): the caster takes these dice (+ selfCostUp a slot level above), which can't be reduced.
      if (sp.heal.selfCost) {
        const mean = d => (m => m.dice + m.flat)(DPR.damageMeans(String(d)));
        const cost = mean(sp.heal.selfCost) + (sp.heal.selfCostUp ? Math.max(0, castLevel - sp.level) * mean(sp.heal.selfCostUp) : 0);
        const res = takeDamage(S.hp[ci], cost * a, 0, null);
        if (S.lost) S.lost[ci] += res.lost;
      }
      // Blessed Healer (Life Domain): a slotted heal on someone else heals the caster 2 + the slot level.
      if (c.healBonus.self && !sp.feature && sp.level > 0 && targets.some(t => t !== ci)) giveHeal(F, S, ci, ci, 2 + castLevel, a, "Blessed Healer", opts);
      nTargets = targets.length;
    } else if (sp.cureSpells) {
      // Dispel Magic (package 4a, rulings 4-5): on the ally worst affected, every condition part a creature's spell put there ends, always.
      const t = F.party.map((_, k) => k).sort((x, y) => spellCondP(S, y) - spellCondP(S, x))[0];
      for (const cd of Object.values(S.cond[t])) for (const s of Object.keys(cd.src || {})) {
        const x = Math.min(cd.p, cd.src[s] * a);
        cd.p -= x; cd.src[s] -= x; affected += x;
      }
      nTargets = 1;
      put(S, opts, S.r, c.id, F.party[t].id, `cast:${sp.name}`, a);
    } else if (sp.cure) {
      // Ends those conditions (block 9) on the ally most affected by them, with chance a.
      const t = F.party.map((_, k) => k).sort((x, y) => condP(S, y, sp.cure) - condP(S, x, sp.cure))[0];
      for (const k of sp.cure) if (S.cond[t][k]) { S.cond[t][k].p *= 1 - a; affected += a; }
      nTargets = 1;
      put(S, opts, S.r, c.id, F.party[t].id, `cast:${sp.name}`, a);
    } else if (sp.tempHp) {
      // Temporary HP on the caster (Armor of Agathys: 5 a slot level, and 5 cold a slot level on each
      // creature that hits it in melee while they last).
      const amount = sp.tempHp * castLevel;
      giveTemp(S, ci, amount, a, ci);
      if (sp.tempDmg) S.agathys[ci] = { temp: amount, dmg: a * sp.tempDmg * castLevel };
      affected = a * amount; nTargets = 1;
    } else if (sp.allyAttack) {
      // Commander's Strike (import package B2): the ally's reaction attack, + the die on a hit; the turn loses one attack (rounds.js).
      allyStrikes(F, S, ci, 1, sp.name, a, opts, Number(DPR.fill(sp.allyAttack.die, c.vars)));
      affected = a; nTargets = 1;
    } else if (sp.targets === "self" || sp.targets === "ally") {
      // A protection (block 4): on the caster, or on the ally expected to take the most attack
      // damage this round (for a type-limited one, from creatures of those types).
      let t = ci;
      if (sp.targets === "ally") {
        const gk = focusGroup(F, S), ae = sp.allyEffect || {};
        // An ally already under this spell (from anyone) gains only what isn't up yet.
        const has = x => 1 - S.allyFx.filter(y => y.spell === id && y.targets.includes(x)).reduce((k, y) => k * (1 - allyUp(S, y)), 1);
        // Ally buffs: a boost (Greater Invisibility's Advantage, Haste's extra attack) is also worth the
        // damage it adds to that ally's attacks; a protection, the attack damage it faces.
        // A weapon enchantment: its to-hit bonus (5% a point of the damage per hit) and dice on each hit.
        const wb = ae.weaponBuff, wbHit = wb ? tier(wb.toHit, castLevel) || 0 : 0;
        const wbDice = wb ? (m => m.dice + m.flat)(DPR.damageMeans([tier(wb.dice, castLevel), tier(wb.flat, castLevel)].filter(Boolean).join("+") || "0")) : 0;
        const boost = x => {
          if (!ae.advantage && !ae.extraAttack && !wb) return 0;
          const ai = F.attackInfo(x, gk);
          return (ae.advantage ? (ai.hasAdv ? 0 : ai.hitAdv - ai.hit) * ai.perHit * ai.n : 0) + (ae.extraAttack ? ai.hit * ai.perHit : 0)
            + (wb ? ai.n * (0.05 * wbHit * ai.perHit + ai.hit * wbDice) : 0);
        };
        const worth = x => (defenceInfo(F, S, x).atkDmg * (ae.vsTypes ? F.typeShare(gk, ae.vsTypes) : 1) + boost(x)) * (1 - has(x));
        // rangedOnly (Flame Arrows): only an ally who fights from range.
        const pool = F.party.map((_, x) => x).filter(x => (!ae.rangedOnly || !F.party[x].melee) && (!wb || F.party[x].weaponUser) && (!(ae.notSelf || (ae.transform || {}).notSelf) || x !== ci));
        // A transformation (Polymorph): on whoever gains most, three rounds of the form's damage over
        // its own, plus half the form's HP (its temporary HP).
        const value = ae.transform ? x => transformGain(F, S, x, ae.transform, gk) * (1 - has(x)) : worth;
        t = (pool.length ? pool : [ci]).sort((x, y) => value(y) - value(x))[0];
      }
      if ((sp.allyEffect || {}).duplicates) {
        // Mirror Image: a share a of the casts has all its duplicates; the rest keep what they had.
        const n = sp.allyEffect.duplicates, old = S.mirror[t] || [1].concat(new Array(n).fill(0));
        S.mirror[t] = old.map((p, k) => (1 - a) * p + (k === n ? a : 0));
      } else {
        // Fire Shield (block 7): resistance to whichever of fire / cold the creatures deal more of,
        // and damage of the other type back at melee attackers.
        const choice = (sp.allyEffect || {}).resistChoice;
        let resistType, dealType;
        if (choice) {
          const mix = F.profs[focusGroup(F, S)].typeMix;
          resistType = choice.slice().sort((x, y) => (mix[y] || 0) - (mix[x] || 0))[0];
          dealType = choice.find(x => x !== resistType);
        }
        const entry = { ci, spell: id, targets: [t], p: a, resistType, dealType, level: castLevel };
        // A transformation: the form, and its HP as temporary HP.
        const trs = (sp.allyEffect || {}).transform;
        if (trs) {
          entry.form = bestForm(F, trs, focusGroup(F, S), t);
          if (entry.form) { entry.tempGiven = formTemp(F, trs, entry.form, t); giveTemp(S, t, entry.tempGiven, a, ci); }
          put(S, opts, S.r, c.id, F.party[t].id, "transform", a);
        }
        S.allyFx.push(entry);
        // Temporary HP when it's cast (Tenser's Transformation: 50).
        if ((sp.allyEffect || {}).tempOnCast) giveTemp(S, t, tempAmount(sp.allyEffect.tempOnCast, c.vars), a, ci);
      }
      affected = a; nTargets = 1;
      put(S, opts, S.r, c.id, F.party[t].id, `cast:${sp.name}`, a);
    } else if (sp.terrain) {
      // Spike Growth (package 4a): the terrain's damage, no save, once, on each creature of its roles the area catches.
      const each = (m => m.dice + m.flat)(DPR.damageMeans(sp.terrain.dmg));
      for (const [i, w] of terrainCaught(F, S, sp)) { reactionStrike(F, S, i, a * w * each, ci, sp.name, opts, "spell"); affected += a * w; nTargets++; }
    } else if (sp.kill && sp.kill.save) {
      // Wail of the Banshee (package 7): up to sp.targets creatures, the most dangerous first. One with kill.maxHp HP or fewer dies; the
      // others take kill.dmg, a kill.save save for half (Legendary Resistance turns failures into successes while it lasts).
      const mean = (m => m.dice + m.flat)(DPR.damageMeans(sp.kill.dmg));
      const pick = S.creatures.map((e, k) => k).filter(k => alive(F, S, k)).sort((x, y) => (F.creatures[y].rp || F.profs[F.creatures[y].gk]).dpr - (F.creatures[x].rp || F.profs[F.creatures[x].gk]).dpr)
        .slice(0, sp.targets === "all" ? 999 : sp.targets);
      for (const i of pick) {
        const e = S.creatures[i], odds = F.spellOdds(F.creatures[i].gk, id, ci, fxOf(F, S, i).saveMod);
        let pf = odds.pf;
        if (e.hp > sp.kill.maxHp && e.lr > 0) { const used = Math.min(e.lr, a * pf); e.lr -= used; pf = Math.max(0, pf - used / Math.max(a, 1e-9)); }
        const dealt = e.hp <= sp.kill.maxHp ? e.hp : mean * (pf + (1 - pf) * (sp.kill.half ? 0.5 : 0));
        reactionStrike(F, S, i, a * odds.typeFrac * dealt, ci, sp.name, opts);
        affected += a * odds.typeFrac; nTargets++;
      }
    } else if (sp.hpBands) {
      // Divine Word (package 7): every creature in range saves; on a failure, by its HP left, the first band it's at or under: dies, or
      // that band's effect for the fight. A failed creature of banishTypes is banished (out of the fight) whatever its HP.
      for (const i of S.creatures.map((e, k) => k).filter(k => alive(F, S, k))) {
        const e = S.creatures[i], gk = F.creatures[i].gk, odds = F.spellOdds(gk, id, ci, fxOf(F, S, i).saveMod);
        let pf = odds.pf;
        if (e.lr > 0) { const used = Math.min(e.lr, a * pf); e.lr -= used; pf = Math.max(0, pf - used / Math.max(a, 1e-9)); }
        const p = a * odds.typeFrac * pf, ban = sp.banishTypes ? F.typeShare(gk, sp.banishTypes) : 0;
        const band = sp.hpBands.find(b => e.hp <= b.maxHp);
        const fx = (q, flags, what) => {
          if (!(q > 1e-9)) return;
          e.fx.push({ spell: id, ci, p: q, conc: false, flags, repeat: null, endsOnDamage: false, damageSave: null, turns: null, sleep: false, stage: 1, pfSleep: 0 });
          put(S, opts, S.r, c.id, F.creatures[i].id, `cast:${sp.name}${what ? ` (${what})` : ""}`, q);
        };
        fx(p * ban, { loseTurn: true }, "banished");
        const rest = p * (1 - ban);
        if (band && band.kill) reactionStrike(F, S, i, rest * e.hp, ci, sp.name, opts);
        else if (band && band.effect) fx(rest, Object.assign({}, band.effect), band.name);
        affected += p; nTargets++;
      }
    } else if (sp.kill) {
      // Power Word Kill: the most dangerous creature dies if it has kill.maxHp HP or fewer, otherwise
      // it takes kill.otherwise damage (no save).
      const i = S.creatures.map((e, k) => k).filter(k => alive(F, S, k)).sort((x, y) => (F.creatures[y].rp || F.profs[F.creatures[y].gk]).dpr - (F.creatures[x].rp || F.profs[F.creatures[x].gk]).dpr)[0];
      if (i !== undefined) {
        const e = S.creatures[i], mean = (m => m.dice + m.flat)(DPR.damageMeans(sp.kill.otherwise));
        reactionStrike(F, S, i, a * (e.hp <= sp.kill.maxHp ? e.hp : mean), ci, sp.name, opts);
        affected = a; nTargets = 1;
      }
    } else {
      // maxHp (Power Word Stun): only creatures with that many HP or fewer.
      const live = S.creatures.map((e, i) => i).filter(i => alive(F, S, i) && (!sp.maxHp || S.creatures[i].hp <= sp.maxHp));
      // Package AO (AO2, 19 Dec 2026): an area catches the 2024 DMG's count for its shape (less the spread, A.aoeSpread, as damage areas),
      // never more than 1 + the template's cap; an area with no size given (a class feature) keeps the cap.
      const shaped = sp.areaTargets ? Math.max(1, Math.round(sp.areaTargets - (F.cfg._aoeSpread || 0))) : 99;
      const n = sp.targets === "area" ? Math.min(live.length, 1 + F.cap, sp.maxTargets || 99, shaped)
        : sp.targets === "small" ? Math.min(live.length, F.cfg.template === "horde" ? 2 : 1)
        : Math.min(live.length, (sp.targetsFrom ? Math.max(1, Number(DPR.fill(sp.targetsFrom, c.vars)) || 1) : sp.targets) + extra);
      // The most dangerous creatures not already under this spell.
      // notFocus (Compelled Duel, package 9): not the creature the party is focusing, while there's another.
      // notRoles (Reverse Gravity): creatures of these roles aren't affected (artillery shoots from where it hovers).
      const foc = sp.notFocus && F.cfg.kill !== "pooled" && live.length > 1 ? focusOf(F, S) : -1;
      // focusFirst (Draconic Cry, package Q): an effect that helps the party's attacks goes on the creature it's focusing first.
      const ff = sp.focusFirst ? focusOf(F, S) : -1;
      const pick = live.filter(i => !S.creatures[i].fx.some(x => x.spell === id) && i !== foc && !(sp.notRoles || []).includes(F.creatures[i].role))
        .sort((x, y) => (y === ff) - (x === ff) || (F.creatures[y].rp || F.profs[F.creatures[y].gk]).dpr * (1 - fxOf(F, S, y).loseTurn) - (F.creatures[x].rp || F.profs[F.creatures[x].gk]).dpr * (1 - fxOf(F, S, x).loseTurn))
        .slice(0, n);
      // Silvery Barbs goes on the most dangerous one without Legendary Resistance (it would just
      // spend one), using what's left of the holder's uses and reaction this round.
      let sb = null;
      if (barbs !== undefined && barbs !== null) {
        const i = pick.find(x => !(S.creatures[x].lr > 0));
        const b = barbsHolders(F, S, ci, id).find(x => x.hi === barbs);
        if (i !== undefined && b) {
          const fail = b.r.kind === "forceFail";   // Portent (import package B1): it fails, no reroll, no reaction
          const share = Math.min(1, rescueLeft(F, S, barbs, b.r), fail ? 1 : 1 - S.rd.busy[barbs]);
          rescueSpend(F, S, barbs, b.r, share);
          if (!fail) S.rd.busy[barbs] += share;
          if (S.r <= F.R) { const k = `${barbs}|${b.r.name}|enemy|enemySave`; S.rescueUsed[k] = (S.rescueUsed[k] || 0) + share; }
          sb = { i, share, name: b.r.name, fail };
        }
      }
      for (const i of pick) {
        // Heightened Spell: the first (most dangerous) target saves with Disadvantage.
        const innate = c.innateDc ? F.baseFirst(ci).buffShare.innate || 0 : 0;
        const fxi = fxOf(F, S, i), e = S.creatures[i], odds = E.heldOdds(F, F.spellOdds(F.creatures[i].gk, id, ci, fxi.saveMod + innate, !!(mm && mm.heightened && i === pick[0])), sp.save, fxi);   // AP16
        // noInitialSave (Power Word Stun): it lands with no save; its save is only the repeat one.
        // saveEachTurn (Stinking Cloud, Bestow Curse's Dodge curse; Adam, 26 Nov 2026): a fresh save on each of its turns for the
        // spell's duration, the effect only on the turns it fails: it lands on every creature it can affect, and each flag below
        // counts for the share of turns it fails.
        // firstSave (Bestow Curse, package AP): a save to be cursed, then saveEachTurn's per-turn one.
        // waves (Waves of Exhaustion, package AP23 Q2): it lands on every creature caught; its Exhaustion levels (x.waves) come from the saves.
        const waves = !!(sp.waves && F.cfg.controlAP23 !== false);
        let p = a * odds.typeFrac * (sp.noInitialSave || (sp.saveEachTurn && !sp.firstSave) || waves ? 1 : odds.pf);
        // A creature that saved rerolls and keeps the lower: fails the second time with pf.
        if (sb && sb.i === i) {
          const extra = sb.share * a * odds.typeFrac * (1 - odds.pf) * (sb.fail ? 1 : odds.pf);
          p += extra;
          put(S, opts, S.r, F.party[barbs].id, F.creatures[i].id, `rescueSave:${sb.name}`, extra);
        }
        // Legendary Resistance turns a failed save into a success while uses remain (not spent on a per-turn save: its uses go
        // on what matters more).
        if (e.lr > 0 && sp.save && (!sp.saveEachTurn || sp.firstSave) && !waves) { const used = Math.min(e.lr, p); e.lr -= used; p -= used; }   // waves: a level at a time isn't worth a use
        if (sp.prone) addProne(e, sp.saveEachTurn ? p * odds.pf : p, ci, sp.name);   // generated spells: knocked Prone on a failed save (one save's worth on a save-each-turn area, AP22)
        const flags = Object.assign({}, sp.effect, extraFlags(sp.effect || {}, c.vars));
        if (sp.saveEachTurn) for (const k of Object.keys(flags)) if (flags[k] === true || typeof flags[k] === "number") flags[k] = (flags[k] === true ? 1 : flags[k]) * odds.pf;
        // darkAlly (Darkness, package 9): the ally who sees in magical darkness attacks these creatures with Advantage (advFor) and
        // their attacks on it have Disadvantage (disVs).
        if (sp.darkAlly) { flags.advFor = darkAllyOf(F, ci); flags.disVs = flags.advFor; }
        // fallDmg (Reverse Gravity): its fall when the spell ends, counted once, at the cast.
        if (sp.fallDmg && p > 1e-9) reactionStrike(F, S, i, p * (m => m.dice + m.flat)(DPR.damageMeans(sp.fallDmg)), ci, sp.name, opts);
        // abound (Enemies Abound): a share of its turn goes on its own side (renewed at the start of each of its turns).
        if (flags.abound) flags.loseTurn = flags.turncoat = aboundShare(F, S, i);
        // Package AO (F4, 19 Dec 2026): under a party member's Aura of Conquest (its auraTurn names the spell) a Frightened creature's speed
        // is 0: it has nowhere to run, so it stays and fights at Disadvantage (its psychic damage comes from the aura itself).
        if (flags.fled && F.party.some(m => (m.auraTurn || []).some(at => (at.effects || []).includes(id)))) { flags.loseTurn = false; flags.fled = false; }
        // repeatRate (Fear, F6): the repeat save on only that share of its turns (out of the caster's sight).
        // catchEachTurn (Web, AO10): a creature not caught saves again at the start of each of its turns while the webs last.
        // escapeSave (Web, AP15): the repeat is its escape check on that ability (a STR check against the DC), not the spell's save.
        const pfEsc = sp.escapeSave ? (rows => rows.reduce((t, r) => t + DPR.saveFail(c.spellDc[id] !== undefined ? c.spellDc[id] : c.dc, r[ROW[sp.escapeSave]], false), 0) / Math.max(1, rows.length))(F.profs[F.creatures[i].gk].rows) : odds.pf;
        // repeatAdv (Fast Friends, package AP23 Q17): the repeat save at Advantage (it fails only if both rolls fail).
        const pfR = sp.repeatAdv && F.cfg.controlAP23 !== false ? pfEsc * pfEsc : pfEsc;
        const keepOn = sp.repeatSave ? 1 - (sp.repeatRate === undefined ? 1 : sp.repeatRate) * (1 - pfR) : null;
        // repeatOnDamage (Enemies Abound): a save again each time it takes damage, keeping the effect with the chance it fails.
        e.fx.push({ spell: id, ci, p, conc: !!(sp.concentration || sp.holdsConc), flags, conds: E.conditionsOf(sp) || [], repeat: keepOn, catchPf: sp.catchEachTurn ? a * odds.typeFrac * odds.pf : 0, delay: sp.repeatAfter || 0,
          // damageSaveAdv (Hideous Laughter, AP9): the save on damage with Advantage (it fails only if both rolls fail).
          // threeOfAKind (Flesh to Stone, AP9): its saves are tallied (tally: successes,failures → chance), base its first fail.
          tally: sp.threeOfAKind ? { "0,0": 1 } : null, base: p, tallyPf: odds.pf,
          endsOnDamage: sp.endsOnDamage || false, damageSave: sp.repeatOnDamage ? (sp.damageSaveAdv ? odds.pf * odds.pf : odds.pf) : null, turns: sp.untilCasterTurn ? null : sp.turns || null, sleep: !!sp.sleep, stage: 1, pfSleep: odds.pf,
          untilCaster: sp.untilCasterTurn ? ci : null, untilEnd: sp.untilCasterTurn === "end", fromRound: S.r });   // untilCasterTurn (Color Spray, AO13): to the caster's next turn
        // Waves of Exhaustion: one level on a failed save, at most sp.waves.max; −2 a level on its attack rolls and saves (2024 Exhaustion).
        if (waves) { const x = e.fx[e.fx.length - 1], lv = [1 - odds.pf, odds.pf].concat(new Array(Math.max(0, (sp.waves.max || 4) - 1)).fill(0)); x.waves = { lv, pf: odds.pf, per: sp.waves.per || 2 }; x.flags.attackMod = x.flags.saveMod = x.waves.per * odds.pf; }
        affected += p; nTargets++;
        put(S, opts, S.r, c.id, F.creatures[i].id, `cast:${sp.name}`, p);
      }
    }
    // Voice of Authority (build.voiceOfAuthority): a slotted spell on an ally lets that ally make a reaction attack.
    if (c.voiceOfAuthority && sp.level > 0 && !sp.feature && ["ally", "allies", "party"].includes(sp.targets) && F.party.length > 1) allyStrikes(F, S, ci, 1, "Voice of Authority", a, opts);
    put(S, opts, S.r, c.id, "enemies", "dealt", 0);
    put(S, opts, S.r, c.id, "pool", "dealtPriced", 0);
    return { affected, nTargets, slot: a, level: castLevel, slotCost: S.slotCostBy[ci] - cost0 };
  }

  // Damage from a reaction (Hellish Rebuke, Sentinel, Retaliation, Riposte) on creature i.
  // Engine piece 5: up to n allies of ci (the biggest damage dealers with a reaction free) make one
  // attack each with their reaction, with chance a (Rallying Surge, Voice of Authority).
  // plus: damage added on the ally's hit (Commander's Strike's die).
  function allyStrikes(F, S, ci, n, name, a, opts, plus = 0) {
    if (!S.rd || !S.rd.busy || hpLeft(F, S) <= 1e-9) return;
    const pooled = F.cfg.kill === "pooled", i = pooled ? 0 : focusOf(F, S), gk = F.creatures[i].gk;
    for (const k of F.byDamage.filter(x => x !== ci).slice(0, n)) {
      const u = a * standingP(F, S, k) * (1 - condP(S, k, COND.lose)) * Math.max(0, 1 - S.rd.busy[k]);
      if (!(u > 1e-9)) continue;
      S.rd.busy[k] += u;
      reactionStrike(F, S, i, u * (reactionAttackValue(F, k, gk, {}) + (plus ? plus * F.attackInfo(k, gk).hit : 0)), k, name, opts);
    }
  }
  // label: the row's kind ("reaction", or "spell" for a spell's own damage with no roll: Spike Growth).
  function reactionStrike(F, S, i, amount, hi, name, opts, label = "reaction") {
    if (!(amount > 1e-12)) return;
    let applied;
    if (F.cfg.kill === "pooled") { applied = Math.min(Math.max(0, S.pool), amount); S.pool -= amount; }
    else {
      const e = S.creatures[i];
      if (!e.alive) return;
      // Package AC (AC4): a reaction strike aims at the awake share too.
      const aim = aimed(S, i, amount, F);
      applied = Math.min(e.hp, aim.onI); e.hp -= aim.onI;
      if (e.hp <= 1e-9) { e.alive = false; e.hp = 0; }
      enemyConcHit(F, S, i, aim.onI, opts, hi);
      for (const [j, amt] of aim.spread) {
        const x = S.creatures[j];
        applied += Math.min(x.hp, amt); x.hp -= amt; resave(x);
        if (x.hp <= 1e-9) { x.alive = false; x.hp = 0; }
        enemyConcHit(F, S, j, amt, opts, hi);
      }
    }
    if (S.clearTime === Infinity && hpLeft(F, S) <= 1e-9) S.clearTime = S.r - 1 + (S.ti + 1) / F.turns.length;
    const c = F.party[hi];
    put(S, opts, S.r, c.id, F.cfg.kill === "pooled" ? "pool" : F.creatures[i].id, "dealtPriced", amount);
    put(S, opts, S.r, c.id, F.cfg.kill === "pooled" ? "pool" : F.creatures[i].id, `${label}:${name}`, amount);
    put(S, opts, S.r, c.id, "enemies", "dealt", applied);
  }

  // Darkness (package 9): the party member it's cast around, one who sees in magical darkness (Devil's Sight, blindsight,
  // truesight: c.seesDark), the front line first, then the most damage; -1 if nobody does.
  function darkAllyOf(F, ci) {
    const k = F.byDamage.filter(x => F.party[x].seesDark).sort((x, y) => (F.party[x].position === "back") - (F.party[y].position === "back"))[0];
    return k === undefined ? -1 : k;
  }
  // This part's names, for the others.
  Object.assign(E, {
    damageTurn, featureLeft, terrainCaught, aboundShare, spellCondP, castable, takeSlots, slotCharge, MM_COST, mmCost, spLeft, castSpell, allyStrikes, reactionStrike
  });
})();
