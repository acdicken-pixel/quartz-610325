// The fight engine: the enemies' turn.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.SIM._fight.
(function () {
  "use strict";
  const E = window.SIM._fight = window.SIM._fight || { link: [] };
  // From the parts before this one.
  const {
    addProne, COND, HIT_CV2, SIM, alive, allyBuff, allySave, allyUp, applyEffect, auraOn, blessP, bloodiedP, bodyPresent, bodyUp, condLand, condP, core, counterTheirSpell,
    aboundShare, dispelTurn, focusOf, fxOf, incoming, liveWeights, mirrorStep, protectionsOn, put, reactionStrike, recklessP, standingP
  } = E;
  // From the parts after this one: functions, bound once every part has loaded (the last file runs E.link).
  let endWildShape, formSaves, giveHeal, giveTemp, healHp, healTarget, reactionAttackValue, rebukeValue, takeDamage, takeSlots;
  E.link.push(() => { ({
    endWildShape, formSaves, giveHeal, giveTemp, healHp, healTarget, reactionAttackValue, rebukeValue, takeDamage, takeSlots
  } = E); });

  // Who gave a defence that prevented damage on party member ci from creature i: a party member's id, or "party" when it can't be
  // told. Its own (resistances, Rage, Advantage on saves, Mirror Image) are ci's; rescues and reactions their holder's (o.by); Aura of
  // Protection the aura's holder; an ally's spell on ci (Bless, Shield of Faith, Warding Bond, Stoneskin) its caster; a penalty on
  // the attacker (Bane, Slow, Restrained or Poisoned) whoever put it there.
  const OWN_DEFENCE = new Set(["Resistances", "Rage resistance", "Advantage on saves", "Flat reduction", "Reckless Attack (extra taken)", "Conditions on them (extra taken)", "Mirror Image"]);
  function giverOf(F, S, ci, i, name, o) {
    const id = k => (k >= 0 && F.party[k] ? F.party[k].id : "party");
    if (o.by && o.by[name] !== undefined) return id(o.by[name]);
    if (OWN_DEFENCE.has(name)) return F.party[ci].id;
    const c = F.party[ci], top = (list, p) => list.reduce((b, x) => (!b || p(x) > p(b) ? x : b), null);
    if (name === "Aura of Protection") { const h = top(F.party.filter(x => x !== c && x.aura), x => x.auraBonus * (x.aura.position === c.position ? 1 : x.auraOther)); return h ? h.id : "party"; }
    const spellName = x => (SIM.SPELLS[x.spell] || {}).name || x.spell;
    if (name === "Bless (saves)") { const x = top(S.allyFx.filter(x => x.targets.includes(ci) && ((SIM.SPELLS[x.spell] || {}).effect || {}).hitBonus), x => allyUp(S, x)); return x ? id(x.ci) : "party"; }
    const ally = top(S.allyFx.filter(x => x.targets.includes(ci) && spellName(x) === name), x => allyUp(S, x));
    if (ally) return id(ally.ci);
    const fx = (S.creatures[i] || { fx: [] }).fx, base = name.replace(/ \(enemy's attacks\)$/, "");
    const on = top(fx.filter(x => (x.name || spellName(x)) === base || (name === "Slow" && x.flags && x.flags.slowed) || (name === "Restrained / Poisoned attacker" && x.flags && x.flags.attackDis)), x => x.p || 0);
    return on && on.ci !== undefined ? id(on.ci) : "party";
  }
  function enemyTurn(F, S, gk, opts) {
    const gprof = F.profs[gk];
    // Block 7: the group's damage on each character this turn, as one chunk (mean, variance) taken
    // on its HP distribution once the whole group has acted.
    const chunk = F.party.map(() => ({ m: 0, v: 0 }));
    const bodyChunk = F.bodies.map(() => ({ m: 0, v: 0 }));
    S.creatures.forEach((e, i) => {
      if (F.creatures[i].gk !== gk) return;
      const d = F.creatures[i], prof = d.rp || gprof;   // its role's offence (package T, R3)
      const a = F.cfg.kill === "pooled" ? Math.max(0, S.pool) / F.totalHp : (e.alive ? 1 : 0);
      // A report row only (Adam, 5 Dec 2026: the party chart's Turns denied is a share of the enemies' turns, so a party that kills
      // fast isn't marked down): each enemy turn while it stands, taken or lost.
      if (opts.rows && a > 0) put(S, opts, S.r, d.id, d.id, "enemyTurn", a);
      const sapP = e.sap;
      e.sap = 0; e.prone = 0; e.proneBy = {};
      e.react = 0; e.shieldUp = 0;   // its reaction comes back and its Shield ends (creature spellcasting)
      // Package AP23 (Q13): concStorm (Sleet Storm): a creature concentrating in it makes a CON save against the caster's DC as its turn
      // starts, or its concentration ends (its spells' conditions on the party go: creature spellcasting).
      // Package AP23 (Q18): waves onTurn (Sickening Radiance): a creature in it saves as its turn starts, one more Exhaustion level on a failure.
      if (F.on && F.cfg.controlAP23 !== false && a > 0) for (const x of e.fx) {
        if (!x.waves || !x.waves.onTurn || !(x.fromRound < S.r)) continue;
        const q = x.waves.pf, lv = x.waves.lv, n = lv.length - 1;
        x.waves.lv = lv.map((v, k) => v * (k < n ? 1 - q : 1) + (k > 0 ? lv[k - 1] * q : 0));
        x.flags.attackMod = x.flags.saveMod = x.waves.per * x.waves.lv.reduce((s, v, k) => s + v * k, 0);
      }
      if (F.on && F.creatureSpells && F.cfg.controlAP23 !== false && a > 0 && F.cfg.kill !== "pooled") {
        const keep = e.fx.reduce((k, x) => (x.flags && x.flags.concStorm ? k * (1 - x.p * (x.conc ? S.conc[x.ci] : 1) * DPR.saveFail(F.party[x.ci].dc, prof.conSave, false)) : k), 1);
        if (keep < 1 - 1e-12) E.enemyConcBreak(F, S, i, 1 - keep, opts);
      }
      // build.auraTurn [{ name, dmg?, dmgType?, effects?, whileBuff?, onFail? }]: at the start of its turn,
      // with the holder standing: effects, only while it's under one of the holder's effects with those
      // ids (Aura of Conquest: Conquering Presence's fear); whileBuff, in the share of the day's fights
      // the holder's plan has that buff up (Avenging Angel); damage, and onFail an effect spec put on it.
      if (F.on && a > 1e-12) F.party.forEach((h, hi) => {
        for (const at of h.auraTurn) {
          let w = a * standingP(F, S, hi) * (at.whileBuff ? F.baseFirst(hi).buffShare[at.whileBuff] || 0 : 1);
          if (at.effects) w *= 1 - e.fx.filter(x => x.ci === hi && at.effects.includes(x.spell)).reduce((k, x) => k * (1 - x.p * (x.conc ? S.conc[x.ci] : 1)), 1);
          // near (Combustion's 5 feet, Import P 3f-5 fixes): a front-line creature next to it: one of the front line's members, if it's on it;
          // a back-line holder only when a creature has reached it (a tenth of them).
          if (at.near) w *= d.role === "artillery" ? 0 : h.position === "front" ? 1 / Math.max(1, F.party.filter(x => x.position === "front").length) : 0.1;
          if (!(w > 1e-9)) continue;
          if (at.mean > 0) reactionStrike(F, S, i, w * at.mean * prof.rows.reduce((s, row) => s + DPR.typeMult(at.dmgType, row), 0) / prof.rows.length, hi, at.name, opts);
          if (at.onFail) {
            const p = w * F.effectOdds(gk, at.onFail, hi).p;
            applyEffect(F, S, i, at.onFail, p, hi, gk);
            put(S, opts, S.r, h.id, F.creatures[i].id, `effect:${at.onFail.name || at.name}`, p);
          }
        }
      });
      // Enemies Abound (package 4a): its share of attacks on its own side, for the creatures standing now.
      for (const x of e.fx) if (x.flags && x.flags.abound) x.flags.loseTurn = x.flags.turncoat = aboundShare(F, S, i);
      const fx = fxOf(F, S, i);
      // Package AP (AP17, 19 Dec 2026): legendary actions (taken at the end of the others' turns) are about a fifth of a legendary creature's
      // damage (the benchmark: 7.5 + 7.5 CR against 6 + 6 CR); a lost turn takes the rest, only Incapacitated takes them (Fear and Stinking
      // Cloud's creatures keep them). Legendary: it has Legendary Resistance.
      const legShare = F.cfg.controlAP !== false && (prof.legendaryResistance || 0) > 0 ? 0.2 : 0;
      let act = a * ((1 - legShare) * (1 - fx.loseTurn) + legShare * (1 - fx.incap));
      // Package AO (AO4, 19 Dec 2026; Adam: "the enemy does what is best for them. Whether it is to fight or wake their ally"): a spell its
      // text lets someone shake off (shake: Hypnotic Pattern, Sleep) costs that someone's action. Waking the held ally worth the most is
      // worth its damage a round × the rounds left in the window × the chance it's held; fighting is worth its own round. The larger wins:
      // its acting share goes on the shake, and the ally's hold ends in that share.
      if (F.on && act > 1e-9 && F.cfg.enemyShake !== false && F.R - S.r >= 1) {
        let best = -1, bestV = 0;
        S.creatures.forEach((o, j) => {
          if (j === i || !alive(F, S, j)) return;
          const q = 1 - o.fx.reduce((k, x) => ((SIM.SPELLS[x.spell] || {}).shake && x.flags && x.flags.loseTurn ? k * (1 - x.p * (x.conc ? S.conc[x.ci] : 1)) : k), 1);
          const v = q * (F.creatures[j].rp || F.profs[F.creatures[j].gk]).dpr * (F.R - S.r);
          if (v > bestV) { bestV = v; best = j; }
        });
        if (best >= 0 && bestV > prof.dpr) {
          for (const x of S.creatures[best].fx) if ((SIM.SPELLS[x.spell] || {}).shake && x.flags && x.flags.loseTurn) x.p *= 1 - act;
          put(S, opts, S.r, d.id, F.creatures[best].id, "shake", act);
          act = 0;
        }
      }
      // Creature spellcasting: Dispel Magic instead of attacking, once a fight (not in Silence).
      act *= 1 - dispelTurn(F, S, i, act * (1 - fx.silenced), opts);
      let spite = e.spite || 0;
      if (act > 1e-12) {
        const w = liveWeights(F, S, d, i);   // nobody aims at a downed character (block 7), nor at its charmer (package AP)
        F.party.forEach((c, ci) => {
          if (!(w[ci] > 1e-12)) return;
          const aimed = prof.attacks * w[ci];
          const one = Math.min(1, 1 / Math.max(aimed, 1e-9));
          // In a form, its STR, DEX and CON saves (package V, D5).
          const fsv = formSaves(F, S, ci), cv = fsv === c.saves ? c : Object.assign({}, c, { saves: fsv });
          const aura = F.on ? auraOn(F, c) : 0;
          const bless = F.on ? 2.5 * blessP(F, S, ci) + allySave(S, ci) : 0;   // with ally buffs' save bonus (Warding Bond)
          const o = {
            reckless: F.on ? recklessP(F, S, ci) : false, buffShare: F.baseFirst(ci).buffShare, aura, bless, saveBonus: aura + bless,
            sapFrac: F.on ? sapP / prof.attacks : 0, shieldP: 0, slowFrac: fx.slowed,
            disFrac: fx.attackDis,   // Restrained or Poisoned: all its attacks at Disadvantage
            dmgMinus: fx.dmgMinus || 0,   // off each damage roll (Grave Ground)
            halfAtk: fx.halfDmg || 0,   // package AP (AP10): Enfeebling Arrow
            // Package 8: Invulnerability (immune to all damage), Circle of Power (spell saves), Alustriel's Mooncloak (+2 DEX saves).
            immuneP: F.on ? allyBuff(S, ci, "immuneAll") : 0, globeP: F.on ? allyBuff(S, ci, "globe") : 0,   // Globe of Invulnerability (package 9) spellAdv: F.on ? allyBuff(S, ci, "spellAdv") : 0, spellEvasion: F.on ? allyBuff(S, ci, "spellEvasion") : 0,
            wisAdv: F.on ? allyBuff(S, ci, "advWis") : 0,   // Beacon of Hope (import package B1)
            by: {},   // who gave each defence, by name (a party index): the prevented rows' actor (8 Dec 2026)
            dexBonus: F.on ? S.allyFx.filter(x => x.targets.includes(ci)).reduce((s, x) => s + allyUp(S, x) * (((SIM.SPELLS[x.spell] || {}).allyEffect || {}).dexSave || 0), 0) : 0,
          };
          // Rescues allocated to this character's defence this round, used against the first
          // creature that attacks it: Lucky's Disadvantage, Silvery Barbs on a hit, saved saves.
          if (F.on && !S.rd.defUsed[ci] && S.rd.resDef[ci].length + S.rd.resSave[ci].length > 0) {
            for (const e of S.rd.resDef[ci].concat(S.rd.resSave[ci])) o.by[e.r.name] = e.r.from !== undefined ? e.r.from : e.hi;   // who gave it (a Bard's die: the Bard)
            o.rescues = S.rd.resDef[ci].map(e => ({ name: e.r.name, kind: e.r.kind === "forceReroll" ? "reroll" : e.r.kind === "subtract" ? "subtract" : "dis", uses: e.uses, amount: e.r.amount, flat: !!e.r.flat }))
              .concat(S.rd.resSave[ci].map(e => ({ name: e.r.name, kind: "save", uses: e.uses, s: e.s })));
            S.rd.defUsed[ci] = true;
            // onUse { dmg, dmgType, creatures } (Deflecting Shroud): spending it also deals damage to this
            // creature and others nearby (up to creatures in all).
            for (const e of S.rd.resDef[ci]) if (e.r.onUse) {
              const ou = e.r.onUse, mean = (m => m.dice + m.flat)(DPR.damageMeans(String(DPR.fill(ou.dmg, F.party[e.hi].vars))));
              const typeK = prof.rows.reduce((s, row) => s + DPR.typeMult(ou.dmgType, row), 0) / prof.rows.length;
              const hit = [i].concat(S.creatures.map((_, k) => k).filter(k => k !== i && S.creatures[k].alive)).slice(0, ou.creatures || 1);
              for (const k of hit) reactionStrike(F, S, k, e.uses * mean * typeK, e.hi, e.r.name, opts);
            }
          }
          // Its reactions this round (block 6): Shield (+5 AC for the rest of the round) and Absorb
          // Elements (resistance to its types) against every creature; Uncanny Dodge on one hit
          // from the first creature that attacks it.
          const re = F.on ? S.rd.resReact[ci] : [];
          if (re.length) {
            // Held ready, Shield and Absorb Elements cover the round from the first trigger on.
            o.shieldP = Math.min(1, re.filter(x => x.r.kind === "shield").reduce((s, x) => s + x.ready, 0));
            for (const x of re) o.by[x.r.kind === "shield" ? "Shield" : x.r.name] = x.hi;
            // dodge (Reactive Dodge): Disadvantage on the attacks after the first (this group's later ones: 1 - 1/(attacks + 1)).
            const dodgeP = Math.min(1, re.filter(x => x.r.kind === "dodge").reduce((s, x) => s + x.ready, 0));
            o.immuneP = Math.min(1, re.filter(x => x.r.kind === "immune").reduce((s, x) => s + x.ready, 0));   // Divine Shield
            if (dodgeP > 0) o.disFrac = 1 - (1 - (o.disFrac || 0)) * (1 - dodgeP * (1 - 1 / ((prof.attacks || 1) + 1)));
            o.absorb = re.filter(x => x.r.kind === "absorb").map(x => ({ name: x.r.name, types: x.r.types, p: x.ready }));
            const halve = re.filter(x => x.r.kind === "halveHit" && !x.done);
            if (halve.length) {
              o.rescues = (o.rescues || []).concat(halve.map(x => ({ name: x.r.name, kind: "halve", uses: x.uses })));
              halve.forEach(x => { x.done = true; });
              // Elemental Rebuke (halveHit with rebuke): the attacker also saves against its damage.
              for (const x of halve) if (x.r.rebuke) reactionStrike(F, S, i, x.uses * rebukeValue(F, x.hi, gk, x.r.rebuke), x.hi, x.r.name, opts);
              // disperse (Dispersion, Import P 3f-2 fixes): its next turn lost, then half its Hit Dice spent (rounds.js).
              for (const x of halve) if (x.r.disperse) { S.dispersed = S.dispersed || F.party.map(() => 0); S.dispersed[x.hi] = Math.min(1, S.dispersed[x.hi] + x.uses); }
            }
            const red = re.filter(x => (x.r.kind === "reduce" || x.r.kind === "interception") && !x.done);
            if (red.length) {
              // ward (Projected Ward): at most the ward's HP left, which it spends.
              const amt = x => (x.r.ward ? Math.min(x.r.amountMean, S.hp[x.hi].ward || 0) : x.r.amountMean);
              // acDie (Warding Maneuver, Import P 3f-3): the die on AC first (a "{...}" on the reactor's vars), then the hit halved.
              const acDie = x => (x.r.acDie ? Number(DPR.fill(x.r.acDie, F.party[x.hi].vars)) || 0 : 0);
              o.rescues = (o.rescues || []).concat(red.map(x => ({ name: x.r.name, kind: "reduce", uses: x.uses, amount: amt(x), types: x.r.types, halve: !!x.r.halve, whole: !!x.r.transfer, acDie: acDie(x) })));
              for (const x of red) if (x.r.ward) S.hp[x.hi].ward = Math.max(0, (S.hp[x.hi].ward || 0) - x.uses * amt(x));
              red.forEach(x => { x.done = true; });
              // reflect (Vengeful Ancestors): the attacker takes what the reaction prevented.
              for (const x of red) if (x.r.reflect) reactionStrike(F, S, i, x.uses * x.r.amountMean, x.hi, x.r.reflect, opts);
              // selfCost (Runic Mastery: Blood, Import P 3f-2 fixes): the reactor loses the HP it saved.
              // delayed (Time Dilation): the target loses it again later, a die a round: what the fight's later rounds take back.
              for (const x of red) if (x.r.delayed && x.uses > 0) { const back = Math.min(x.r.amountMean, x.r.delayed * Math.max(0, F.R - S.r)); if (back > 0) { const res = takeDamage(S.hp[ci], x.uses * back, 0, null); S.lost[ci] += res.lost; } }
              for (const x of red) if (x.r.selfCost && x.uses > 0) { const res = takeDamage(S.hp[x.hi], x.uses * x.r.amountMean, 0, null); S.lost[x.hi] += res.lost; }
              // rebuke (Backlash, package 8): the attacker saves against its damage too.
              for (const x of red) if (x.r.rebuke) reactionStrike(F, S, i, x.uses * rebukeValue(F, x.hi, gk, x.r.rebuke), x.hi, x.r.name, opts);
            }
          }
          // Block 4: penalties on this creature, protections on c, and Mirror Image's duplicates
          // (the expected hits on c this turn wear them down).
          if (F.on) {
            o.attackMods = fx.attackMods;
            o.protections = protectionsOn(F, S, ci, gk);
            // Block 9: conditions on c already: attacked with Advantage, melee hits as crits.
            // Elusive (Rogue 18, import package B2): only the conditions that incapacitate give Advantage.
            o.advFrac = condP(S, ci, c.elusive ? COND.attacked.filter(k => COND.lose.includes(k)) : COND.attacked);
            o.autoCrit = condP(S, ci, COND.crit);
            // Fire Shield's resistance (block 7) works like Absorb Elements' for its type.
            for (const x of S.allyFx) if (x.targets.includes(ci) && x.resistType) o.absorb = (o.absorb || []).concat({ name: SIM.SPELLS[x.spell].name, types: [x.resistType], p: allyUp(S, x) });
            // Ally buffs: resistance from an ally's spell (Stoneskin: B/P/S; Warding Bond: everything).
            for (const x of S.allyFx) {
              const rs = ((SIM.SPELLS[x.spell] || {}).allyEffect || {}).resist;
              if (rs && x.targets.includes(ci)) o.absorb = (o.absorb || []).concat({ name: SIM.SPELLS[x.spell].name, types: rs === "all" ? DPR.DAMAGE_TYPES : rs, p: allyUp(S, x) });
            }
            // Spite (Fey Gift): this creature's next attack roll has Disadvantage (its first target).
            if (spite > 0) { o.rescues = (o.rescues || []).concat({ name: "Fey Gift: Spite", kind: "dis", uses: spite }); spite = 0; }
            // Aura resistance (class templates: Shielding Storm, Aura of Warding): from party members
            // with defence.auraResist, for allies in their band, and in the other band with otherShare.
            // choose: the listed type this group deals most of; self: the holder too.
            // selfOnly (Fiendish Resilience): a resistance of its own it picks each rest, not an aura.
            for (const h of F.party) if (h.auraResist && (h !== c || h.auraResist.self) && !(h.auraResist.selfOnly && h !== c)) {
              const p = h === c || h.position === c.position ? 1 : h.auraResist.otherShare;
              const ar = h.auraResist, types = ar.choose ? ar.choose.slice().sort((x, y) => (prof.typeMix[y] || 0) - (prof.typeMix[x] || 0)).slice(0, ar.count) : ar.types;
              if (p > 0) { o.absorb = (o.absorb || []).concat({ name: ar.name, types, p }); o.by[ar.name] = F.party.indexOf(h); }
            }
            // While Bloodied (Boon of Desperate Resilience): its chance of being below half HP now.
            if (c.bloodiedResist) o.absorb = (o.absorb || []).concat({ name: c.bloodiedResist.name, types: c.bloodiedResist.types, p: bloodiedP(S, ci) });
          }
          // Draw attacks (Ancestral Protectors, Lion, Panache): its attacks on anyone but the effect's
          // owner have Disadvantage (and deal half with othersHalf).
          let drawHalf = 0;
          if (F.on) {
            let keep = 1, keepHalf = 1;
            for (const x of e.fx) if (x.flags.othersDis && x.ci !== ci) {
              const p = x.p * (x.conc ? S.conc[x.ci] : 1);
              keep *= 1 - p;
              if (x.flags.othersHalf) keepHalf *= 1 - p;
            }
            // disVs (Darkness, package 9): its attacks on that one party member have Disadvantage (it can't see it in the darkness).
            for (const x of e.fx) if (x.flags.disVs !== undefined && x.flags.disVs === ci) keep *= 1 - x.p * (x.conc ? S.conc[x.ci] : 1);
            // taunt (the Voidwalker's Threatening Presence, Import P 3f-3): a party body on the front line gives the creatures next to
            // it (its front-line attackers) Disadvantage on attacks against anyone else, while it stands.
            if (d.role !== "artillery") F.bodies.forEach((b, k) => { if (b.def.taunt && b.position === "front") keep *= 1 - bodyUp(F, S, k); });
            // Package AD6: artillery shoots, so a party member or body within 5 feet of it gives it Disadvantage: taken as when it's the
            // party's focus (the front line fights it in melee), while one of the front line (or a front-line body) stands.
            if (d.role === "artillery" && F.cfg.kill !== "pooled" && focusOf(F, S) === i) {
              let none = 1;
              F.party.forEach((x, k) => { if (x.position === "front") none *= 1 - standingP(F, S, k); });
              F.bodies.forEach((b, k) => { if (b.position === "front") none *= 1 - bodyUp(F, S, k); });
              keep *= none;
            }
            o.disFrac = 1 - (1 - o.disFrac) * keep;
            drawHalf = 1 - keepHalf;
          }
          const D = act * w[ci] * prof.dpr * (1 - 0.5 * drawHalf) * (1 - (o.immuneP || 0));
          // Interpose Shield takes the reaction when a DEX save for half comes, if it's still free.
          if (F.on && c.interpose && S.rd && S.rd.busy) o.interpose = Math.max(0, 1 - S.rd.busy[ci]);
          if (F.on && S.mirror[ci] && S.mirror[ci].some((p, k) => k > 0 && p > 1e-9)) {
            const m = mirrorStep(S.mirror[ci], core(cv, prof, d.role, D, o).atkHits);
            o.mirrorLand = m.land; S.mirror[ci] = m.dist;
          }
          const inc = incoming(cv, prof, d.role, D, o, !!opts.rows);
          if (o.interpose > 0) {
            const dexSaves = act * w[ci] * prof.attacks * (1 - prof.attackShareFor(d.role)) * (prof.saveMix.dex || 0);
            S.rd.busy[ci] += o.interpose * (1 - Math.exp(-dexSaves));
          }
          S.rd.taken[ci] += inc.total;
          S.rd.hits[ci] += inc.hits;
          // A hit taken instead by the reaction's holder (Aura of the Guardian): on the holder's HP.
          for (const [name, v] of Object.entries(inc.moved || {})) {
            const x = re.find(y => y.r.name === name && y.r.transfer);
            if (!x || !(v > 1e-12)) continue;
            chunk[x.hi].m += v; chunk[x.hi].v += v * v / Math.max(1e-9, x.uses);
            S.rd.taken[x.hi] += v;
            put(S, opts, S.r, F.party[x.hi].id, c.id, `moved:${name}`, v);
          }
          // Block 9: the conditions this creature tries on c: each it has, at its measured rate a
          // round, aimed like its attacks; on a hit (with its attacks' hit chance on c), then the save.
          if (F.on && F.cfg.conditions) {
            const rolls = act * w[ci] * prof.attacks * prof.attackShareFor(d.role);
            const hitP = rolls > 1e-9 ? inc.atkHits / rolls : DPR.hitChances(prof.attackBonus, c.ac, 20, "normal").p;
            for (const [cond, cd] of Object.entries(prof.conditions || {})) {
              // Creature spellcasting: in the party's Silence, its spell-cast share of tries can't happen.
              const tries = act * w[ci] * cd.rate * (F.creatureSpells ? 1 - (cd.magic || 0) * fx.silenced : 1);
              if (!(tries > 1e-9)) continue;
              const l = condLand(F, S, ci, cv, cond, cd, prof, hitP);
              let p = Math.min(1, tries * l.p);
              // The party's Counterspell on its spell-cast share of tries.
              if (cd.magic > 0) p *= 1 - cd.magic * counterTheirSpell(F, S, i, Math.min(1, tries * cd.magic), opts);
              // Block 10: rescues allocated to c's condition saves this round turn some failed saves
              // (each use one failed save, with its chance s), on the first conditions that come.
              const failed = tries * l.pre * l.onSave * l.pf;
              if (failed > 1e-12) for (const x of ((S.rd.resCond || [])[ci] || [])) {
                const used = Math.min(x.left, failed);
                if (!(used > 1e-12)) continue;
                x.left -= used;
                const saved = Math.min(p, used * x.s);
                p -= saved;
                put(S, opts, S.r, F.party[x.hi].id, c.id, `rescueCond:${x.r.name}`, saved);
                // tempOnSuccess (Reweave Fate): temporary HP when the rerolled save succeeds.
                if (x.r.tempOnSuccess && saved > 1e-12) giveTemp(S, ci, x.r.tempOnSuccess, Math.min(1, saved), ci);
              }
              if (!(p > 1e-9)) continue;
              const cur = S.cond[ci][cond] || { p: 0, keep: 0 };
              const np = 1 - (1 - cur.p) * (1 - p);
              // src: the part from this creature's spells, held by its concentration (creature spellcasting).
              const src = Object.assign({}, cur.src || {});
              if (F.creatureSpells && cd.magic > 0) src[i] = (src[i] || 0) + p * cd.magic;
              S.cond[ci][cond] = { p: np, keep: (cur.p * cur.keep + p * l.keep) / np, src };
              if (COND.lose.includes(cond)) { S.conc[ci] *= 1 - p; endWildShape(S, ci, p); }   // incapacitated: concentration ends, and Wild Shape
              put(S, opts, S.r, d.id, c.id, `cond:${cond}`, p);
            }
          }
          chunk[ci].m += inc.total;
          if (inc.hits > 1e-12) chunk[ci].v += inc.total * (inc.total / inc.hits) * (1 + HIT_CV2);
          // Block 7: Fire Shield (its damage on every melee hit) and Armor of Agathys (cold on every
          // melee hit while its temporary HP last) strike back; artillery is taken to attack from range.
          if (F.on && inc.atkHits > 1e-9 && d.role !== "artillery") {
            const typeK = t => prof.rows.reduce((s, row) => s + DPR.typeMult(t, row), 0) / prof.rows.length;
            for (const x of S.allyFx) {
              const rt = ((SIM.SPELLS[x.spell] || {}).allyEffect || {}).retaliate;
              if (!rt || !x.targets.includes(ci)) continue;
              const mean = (m => m.dice + m.flat)(DPR.damageMeans(rt.dmg));
              reactionStrike(F, S, i, allyUp(S, x) * inc.atkHits * mean * typeK(x.dealType || rt.type), x.ci, SIM.SPELLS[x.spell].name, opts);
            }
            // meleeHitProne (Gust Barrier): a creature that hits it makes a CON save against the caster's DC or is knocked Prone.
            for (const x of S.allyFx) {
              const ae = (SIM.SPELLS[x.spell] || {}).allyEffect || {};
              if (!ae.meleeHitProne || !x.targets.includes(ci) || !e.alive) continue;
              const p = allyUp(S, x) * Math.min(1, inc.atkHits) * DPR.saveFail(F.party[x.ci].vars.dc, prof.conSave, false);
              if (p > 1e-9) { addProne(e, p, x.ci, SIM.SPELLS[x.spell].name); put(S, opts, S.r, F.party[x.ci].id, d.id, `prone:${SIM.SPELLS[x.spell].name}`, p); }
            }
            const ag = S.agathys[ci];
            if (ag && ag.temp > 1e-9) reactionStrike(F, S, i, Math.min(1, S.hp[ci].temp / ag.temp) * inc.atkHits * ag.dmg * typeK("cold"), ci, "Armor of Agathys", opts);
          }
          // defence.retaliate (Scornful Rebuke; Spiked Retribution with melee: true): its damage on each
          // creature that hits it, no reaction needed (melee: not from artillery, taken to attack from range).
          if (F.on && (inc.atkHits > 1e-9 || inc.total > 1e-9) && c.retaliate.length) {
            const typeK = t => prof.rows.reduce((s, row) => s + DPR.typeMult(t, row), 0) / prof.rows.length;
            // taken [types] (Thought Shield): the damage of those types it took from this creature, back at it.
            // whileBuff (Shadowmoor Hexer's Curse Magic, Import P 3e): only in the share of fights that buff of its plan is up.
            // markedOnly (Curse Magic, package AH, 14 Dec 2026): only the creature its mark is on, taken as the party's focus, and
            // once a turn: the chance it hits at least once, not its hits.
            for (const rt of c.retaliate) if ((!rt.melee || d.role !== "artillery") && (!rt.markedOnly || focusOf(F, S) === i)) reactionStrike(F, S, i, (rt.whileBuff ? F.baseFirst(ci).buffShare[rt.whileBuff] || 0 : 1) * (rt.taken ? rt.taken.reduce((s, ty) => s + (inc.byType[ty] || 0) * typeK(ty), 0) : (rt.markedOnly ? Math.min(1, inc.atkHits) : inc.atkHits) * rt.mean * typeK(rt.dmgType)), ci, rt.name, opts);
          }
          // Reactions that strike back (block 6), on the first creature that triggers them: Hellish
          // Rebuke and Retaliation when it damages their holder, Riposte when it attacks the holder
          // (and misses), Sentinel when it hits another front-line character next to the holder.
          if (F.on) {
            const rolls = act * w[ci] * prof.attacks * prof.attackShareFor(d.role);   // its attack rolls at c
            for (const x of re) {
              if (x.done || !(x.r.kind === "rebuke" || (x.r.kind === "attack" && x.r.trigger !== "allyHitNearby" && x.r.trigger !== "foeAttacks"))) continue;
              if (x.r.melee && d.role === "artillery") continue;   // melee only (Storm's Fury): not from artillery
              // on "hit" (Chilling Retribution, Raging Storm's Sea): only an attack roll that hits sets it off.
              const fired = x.r.trigger === "missed" ? rolls - inc.atkHits > 1e-9 : x.r.trigger === "hit" ? inc.atkHits > 1e-9
                : x.r.trigger === "saveForced" || x.r.trigger === "saved" ? act * w[ci] * (1 - prof.attackShareFor(d.role)) > 1e-9 : inc.total > 1e-9;
              if (!fired) continue;
              x.done = true;
              // dmg "hit" (Rebuke the Violent): the damage this creature dealt, per hit.
              const perHit = inc.atkHits > 1e-9 ? inc.total / inc.atkHits : 0;
              reactionStrike(F, S, i, x.uses * (x.r.kind === "rebuke" ? rebukeValue(F, x.hi, gk, x.r, perHit) : reactionAttackValue(F, x.hi, gk, x.r)), x.hi, x.r.name, opts);
              // Engine piece 7: an effect on the creature that set it off (onFail: its save, and what a failed one does).
              if (x.r.onFail) {
                const p = x.uses * F.effectOdds(gk, x.r.onFail, x.hi).p;
                applyEffect(F, S, i, x.r.onFail, p, x.hi, gk);
                put(S, opts, S.r, F.party[x.hi].id, F.creatures[i].id, `effect:${x.r.onFail.name || x.r.name}`, p);
              }
            }
            if (c.position === "front" && inc.atkHits > 1e-9) {
              // Sentinel: another front-line character's neighbour hit this one.
              F.party.forEach((h, hi) => {
                if (hi === ci || h.position !== "front") return;
                for (const x of S.rd.resReact[hi]) {
                  if (x.done || x.r.kind !== "attack" || x.r.trigger !== "allyHitNearby") continue;
                  x.done = true;
                  reactionStrike(F, S, i, x.uses * reactionAttackValue(F, hi, gk, x.r), hi, x.r.name, opts);
                }
              });
            }
          }
          if (opts.rows) {
            put(S, opts, S.r, d.id, c.id, "taken", inc.total);
            for (const [ty, x] of Object.entries(inc.byType)) put(S, opts, S.r, d.id, c.id, `takenType:${ty}`, x);
            // The row's actor: who gave the defence (8 Dec 2026, Adam: "Let's fix Prevented HP counts for the protected first"); its
            // target: the one protected. Before, the actor was the attacking creature.
            for (const [k, x] of Object.entries(inc.prevented)) put(S, opts, S.r, giverOf(F, S, ci, i, k, o), c.id, `prevented:${k}`, x);
          }
        });
        // trigger "foeAttacks" (Soul of Vengeance): a reaction attack when the creature it marked attacks
        // anyone, taken as the first creature to act each round (while the buff it needs is up: needsBuff).
        if (F.on && prof.attackShareFor(d.role) > 0) F.party.forEach((h, hi) => {
          for (const x of S.rd.resReact[hi]) {
            if (x.done || x.r.kind !== "attack" || x.r.trigger !== "foeAttacks") continue;
            x.done = true;
            reactionStrike(F, S, i, x.uses * act * reactionAttackValue(F, hi, gk, x.r), hi, x.r.name, opts);
          }
        });
        // Block 8: its share aimed at the party's bodies (pets, summons), through the same maths.
        F.bodies.forEach((b, k) => {
          const wb = w[F.party.length + k];
          if (!(wb > 1e-12)) return;
          // A drake that wasn't commanded this turn takes the Dodge action (attacks have Disadvantage).
          let dodge = 0;
          // Undead (package 10): on a round its owner doesn't command them (its bonus action used), they take the Dodge action.
          // A caster with two spells' groups commands one a turn: the other Dodges (S.undeadCmd, set on the caster's turn).
          if (b.def.undead) dodge = S.undeadCmd && S.undeadCmd[b.owner] && S.undeadCmd[b.owner] !== b.def.spell ? 1
            : ((F.P(b.owner, gk).bonusByRound || [])[Math.min(S.r, F.R) - 1] || 0);
          if (b.def.dodgeUnless) {
            const p = F.P(b.owner, gk), r = Math.min(S.r, F.R) - 1;
            dodge = 1 - p.turns.filter(f => (f[r] || "").includes(b.def.dodgeUnless)).length / Math.max(1, p.turns.length);
          }
          const o = { reckless: false, buffShare: {}, saveBonus: 0, aura: 0, bless: 0, sapFrac: 0, shieldP: 0, slowFrac: fx.slowed,
            disFrac: 1 - (1 - fx.attackDis) * (1 - dodge), attackMods: fx.attackMods, dmgMinus: fx.dmgMinus || 0, halfAtk: fx.halfDmg || 0 };
          const D = act * wb * prof.dpr, inc = core(b, prof, d.role, D, o);
          bodyChunk[k].m += inc.total;
          if (inc.hits > 1e-12) bodyChunk[k].v += inc.total * (inc.total / inc.hits) * (1 + HIT_CV2);
          put(S, opts, S.r, d.id, b.id, "bodyAimed", inc.total);
          // The construct's material, chosen when it first comes under attack: Metal (1d10 fire on
          // each creature that hits it in melee) or Clay (a reaction slam once a round when damaged).
          const mats = b.def.materials;
          if (mats && inc.atkHits > 1e-9 && d.role !== "artillery") {
            const typeK = t => prof.rows.reduce((s, row) => s + DPR.typeMult(t, row), 0) / prof.rows.length;
            const metal = inc.atkHits * 5.5 * typeK("fire");
            const slamHit = prof.rows.reduce((s, row) => s + DPR.hitChances(F.party[b.owner].dc - 8, row[0], 20, "normal").p, 0) / prof.rows.length;
            const clay = (1 - Math.exp(-inc.atkHits)) * slamHit * (m => m.dice + m.flat)(DPR.damageMeans(mats.clay.slam)) * typeK("bludgeoning");
            if (!S.material[k]) S.material[k] = clay > metal ? "clay" : "metal";
            if (S.material[k] === "metal") reactionStrike(F, S, i, metal, b.owner, `${b.name}: Heated Body`, opts);
            else if (!S.clayUsed[k]) { S.clayUsed[k] = true; reactionStrike(F, S, i, clay, b.owner, `${b.name}: Berserk Lashing`, opts); }
          }
        });
        if (opts.rows && fx.loseTurn > 0) put(S, opts, S.r, d.id, d.id, "turnLost", a * fx.loseTurn);
      }
      // A creature turned against its allies (Dominate, Crown of Madness: effect.turncoat): its turn,
      // with the chance it's held, goes on the creature with the most HP left; half its nominal
      // damage is taken to land (its attacks against a creature's AC and saves).
      if (F.on) for (const x of e.fx) {
        if (!x.flags || !x.flags.turncoat) continue;
        // A share (Enemies Abound): only that share of its turn goes on its allies.
        const held = a * x.p * (x.conc ? S.conc[x.ci] : 1) * (typeof x.flags.turncoat === "number" ? x.flags.turncoat : 1);
        const j = S.creatures.map((_, k) => k).filter(k => k !== i && alive(F, S, k)).sort((u, v) => S.creatures[v].hp - S.creatures[u].hp)[0];
        if (j !== undefined && held > 1e-9) reactionStrike(F, S, j, held * prof.dpr * 0.5, x.ci, `${x.name || (SIM.SPELLS[x.spell] || {}).name || x.spell} (turned)`, opts);
      }
      e.spite = 0;   // used on this turn's first attack (or lost)
      // End of its turn: repeat saves, Sleep's second save, one-turn effects run out. A turn lost to
      // Command's Grovel leaves it Prone until it stands at the start of its next turn.
      for (const x of e.fx) if (x.flags && x.flags.proneAfter && x.turns !== null && x.turns > 0) addProne(e, x.p, x.ci, x.name || (SIM.SPELLS[x.spell] || {}).name || x.spell);
      const back = [];
      for (const x of e.fx) {
        // repeatAfter (Dreadful Aspect, Import P 3e): the repeat saves start only after that many of its turns (it runs, then tries).
        const was = x.p;
        if (x.repeat !== null) { if (x.delay > 0) x.delay -= 1; else x.p *= x.repeat; }
        // Package AP (AP9): Flesh to Stone's tally. Each turn a save: a success counts towards three (then it's free), a failure towards
        // three (then Petrified for the duration, its own effect). x.p: the first failed save's chance times the tally still open.
        if (x.tally) {
          const pf = x.tallyPf, nt = {};
          let stone = 0;
          for (const [k, q] of Object.entries(x.tally)) {
            const [sv, fl] = k.split(",").map(Number);
            if (sv + 1 < 3) nt[`${sv + 1},${fl}`] = (nt[`${sv + 1},${fl}`] || 0) + q * (1 - pf);
            if (fl + 1 < 3) nt[`${sv},${fl + 1}`] = (nt[`${sv},${fl + 1}`] || 0) + q * pf; else stone += q * pf;
          }
          x.tally = nt; x.p = x.base * Object.values(nt).reduce((t, v) => t + v, 0);
          if (stone > 1e-12) {
            const pet = e.fx.find(y => y.petrifiedOf === x.spell && y.ci === x.ci) || back.find(y => y.petrifiedOf === x.spell && y.ci === x.ci);
            if (pet) pet.p += x.base * stone;
            else back.push({ spell: `${x.spell}:petrified`, petrifiedOf: x.spell, ci: x.ci, p: x.base * stone, conc: x.conc, flags: { loseTurn: true, advAll: true }, repeat: null, delay: 0,
              endsOnDamage: false, damageSave: null, turns: null, sleep: false, stage: 1, name: `${(SIM.SPELLS[x.spell] || {}).name || x.spell} (petrified)` });
          }
        }
        // proneHold (Hideous Laughter, AP9): it can't end its own Prone while held.
        if (x.flags && x.flags.proneHold && x.p > 1e-9) addProne(e, x.p * (x.conc ? S.conc[x.ci] : 1) * (typeof x.flags.proneHold === "number" ? x.flags.proneHold : 1), x.ci, x.name || (SIM.SPELLS[x.spell] || {}).name || x.spell);   // a save-each-turn area (Grease): that turn's fail chance
        // Package AO (F2, 19 Dec 2026): a creature that has fled (Fear) and saves spends its next turn coming back, if it fights in melee
        // (artillery shoots from where it is). Not Incapacitated: its reactions stay.
        if (F.on && x.flags && x.flags.fled && was - x.p > 1e-9 && d.role !== "artillery")
          back.push({ spell: x.spell, ci: x.ci, p: was - x.p, conc: false, flags: { loseTurn: true, notIncap: true }, repeat: null, delay: 0, endsOnDamage: false, damageSave: null, turns: 1, sleep: false, stage: 1, name: `${(SIM.SPELLS[x.spell] || {}).name || x.spell} (coming back)` });
        // Package AO (AO10): catchEachTurn (Web): one not caught saves again, as it starts its next turn there.
        if (x.catchPf) x.p += (1 - x.p) * x.catchPf;
        if (x.sleep && x.stage === 1) { x.p *= x.pfSleep; x.stage = 2; }
        if (x.turns !== null) x.turns -= 1;
      }
      e.fx = e.fx.filter(x => (x.turns === null || x.turns > 0) && x.p > 1e-6);
      if (back.length) e.fx.push(...back);
      // Its damage lands now, so the next creature sees who's still standing (and doesn't waste
      // attacks on someone already down).
      settle();
    });

    function settle() {
      // Block 8: damage on each body's HP. Its distribution is given that it's there, so the damage
      // aimed (already weighted by the chance it's there) is divided by that chance.
      F.bodies.forEach((b, k) => {
        const ch = bodyChunk[k], here = bodyPresent(F, S, k);
        if (ch.m > 1e-12 && here > 1e-9) {
          const res = takeDamage(S.bodyHp[k], ch.m / here, ch.v / here, null);
          put(S, opts, S.r, gk, b.id, "bodyLost", res.lost * here);
          // Expendable Minions (Import P 3f-3): its owner (or the ally who needs it most) regains Warlock level + CHA when it drops.
          const em = F.party[b.owner].expendableMinions;
          if (em && res.dropped > 1e-9) giveHeal(F, S, b.owner, healTarget(F, S, b.owner, false), em, res.dropped * here, "Expendable Minions", opts);
        }
        ch.m = 0; ch.v = 0;
      });
      // Damage on each character's HP (block 7): temporary HP first, then the chance it goes down.
      // Relentless Rage (while raging): a CON save to stay up, its DC 5 higher each time.
      if (F.on) F.party.forEach((c, ci) => {
        const ch = chunk[ci];
        if (!(ch.m > 1e-12)) return;
        const up = standingP(F, S, ci);
        // Undying Sentinel (relentless with uses): no save, this fight's share of its uses a day.
        const undying = c.relentless && c.relentless.uses !== undefined;
        const rage = c.relentless && !undying ? (F.baseFirst(ci).buffShare.rage || 0) : 0;
        const sv = c.relentless && c.relentless.save ? 1 - DPR.saveFail(c.relentless.save.dc, c.saves[c.relentless.save.ability], false) : 1;
        const own = undying ? (S.undying[ci] > 1e-9 ? { save: Math.min(1, S.undying[ci]) * sv, hp: c.relentless.hp } : null)
          : rage > 0 ? { save: rage * (1 - DPR.saveFail(S.relentlessDC[ci], c.saves.con, false)), hp: c.relentless.hp } : null;
        // Death Ward (package 2): what's left of this fight's share of its one use; at 0 HP the target drops to 1 instead, with no save.
        // It comes first; the character's own (Relentless Rage, Undying Sentinel) catches the rest.
        const dw = Math.min(1, S.wardLeft[ci] || 0);
        const rel = dw > 1e-9 ? (() => { const o = own ? own.save : 0, p = dw + (1 - dw) * o; return { save: p, hp: (dw * 1 + (1 - dw) * o * (own ? own.hp : 0)) / p, dw }; })() : own;
        const res = takeDamage(S.hp[ci], ch.m, ch.v, rel);
        const ownUsed = rel && rel.used ? (rel.dw ? rel.used * ((1 - rel.dw) * (own ? own.save : 0)) / rel.save : rel.used) : 0;
        if (rel && rel.used && rel.dw) { const w = rel.used * rel.dw / rel.save; S.wardLeft[ci] = Math.max(0, S.wardLeft[ci] - w); put(S, opts, S.r, c.id, c.id, "deathWard", w); }
        if (ownUsed && !undying) S.relentlessDC[ci] += 5 * ownUsed;
        if (ownUsed && undying) S.undying[ci] = Math.max(0, S.undying[ci] - ownUsed);
        // Boon of Misty Escape (Import P 3e, G8): kept at 1 HP in Gaseous Form, it floats clear (it can't attack or cast) and regains 10 HP at
        // the start of each of its turns; it ends the form after its next turn, back with what it regained.
        if (ownUsed && c.relentless && c.relentless.misty) { S.misty = S.misty || F.party.map(() => null); const m = S.misty[ci] || { share: 0, turns: 0 }; S.misty[ci] = { share: Math.min(1, m.share + ownUsed), turns: 1 }; }
        S.lost[ci] += res.lost;
        if (res.dropped > 1e-12 && up > 1e-12) { S.conc[ci] *= Math.max(0, 1 - res.dropped / up); endWildShape(S, ci, res.dropped / up); }   // down: concentration ends, and Wild Shape
        // Guided Prayer (Import P 3f-5): its reaction on being Bloodied: 8d4 + its modifier back (a 3rd-level slot, once a fight), and
        // Advantage on its next attack (S.gpAdv, read on its next turn).
        if (c.guidedPrayer && F.on) {
          S.gpUsed = S.gpUsed || F.party.map(() => 0); S.gpAdv = S.gpAdv || F.party.map(() => 0);
          const slots = Object.entries(S.budget[ci] || {}).filter(([L]) => Number(L) >= 3).reduce((s, [, v]) => s + v, 0);
          const u = Math.min(1 - S.gpUsed[ci], slots, bloodiedP(S, ci) * standingP(F, S, ci) * Math.max(0, 1 - ((S.rd && S.rd.busy) ? S.rd.busy[ci] : 0)));
          if (u > 1e-9) {
            S.gpUsed[ci] += u; takeSlots(F, S, ci, 3, u); if (S.rd && S.rd.busy) S.rd.busy[ci] += u;
            const got = healHp(S.hp[ci], 20 + (c.vars.smod || 0), u); S.healed[ci] += got; put(S, opts, S.r, c.id, c.id, "healed:Guided Prayer", got);
            S.gpAdv[ci] = Math.min(1, S.gpAdv[ci] + u);
          }
        }
        put(S, opts, S.r, gk, c.id, "hpLost", res.lost);
        // Credited to whoever gave the temporary HP, by each one's part of what it holds (8 Dec 2026); what can't be told: the party.
        if (res.soaked > 1e-9) {
          const by = S.hp[ci].by || {}, givers = Object.entries(by).filter(([, v]) => v > 1e-12), tot = givers.reduce((t, [, v]) => t + v, 0);
          if (!tot) put(S, opts, S.r, "party", c.id, "prevented:Temporary hit points", res.soaked);
          for (const [g, v] of givers) { const part = res.soaked * v / tot; put(S, opts, S.r, F.party[g] ? F.party[g].id : "party", c.id, "prevented:Temporary hit points", part); by[g] = Math.max(0, v - part); }
        }
        if (rel && rel.used) put(S, opts, S.r, c.id, c.id, "relentless", rel.used);
        ch.m = 0; ch.v = 0;
      });
    }
  }

  // This part's names, for the others.
  Object.assign(E, {
    enemyTurn
  });
})();
