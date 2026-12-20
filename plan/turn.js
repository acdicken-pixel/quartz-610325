// The plan engine (DPR): one turn against one target: its damage, the creatures an area catches, what it's worth.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.DPR_PARTS.
(function () {
  "use strict";
  const E = window.DPR_PARTS = window.DPR_PARTS || { link: [] };
  // From the parts before this one.
  const {
    ABIL_INDEX, LINGER_SHARE, MR_INDEX, addDamage, attackRoll, buffDC, buffToHit, buildAtLevel, damageMeans, diceMods, fill, hitChances, isEnabled,
    matchesVs, num, oneType, parseDamage, perRoll, plainAttackRoll, saveFail, scaleMeans, slotLevelOf, turnComponents, typeMult, typeOk, variants
  } = E;

  // ---------- evaluate one turn against one target ----------
  function scaled(component, slotLevel, minSlot, vars) {
    // perSlotAbove.every: a step for every that many slot levels above the spell's (Spirit Shroud: 2).
    const every = component.perSlotAbove && component.perSlotAbove.every, raw = Math.max(0, slotLevel - minSlot), above = every ? Math.floor(raw / every) : raw;
    let dmg = fill(component.dmg || "0", vars);
    let count = component.count !== undefined ? num(component.count, vars) : 1;
    if (component.perSlotAbove && above) {
      if (component.perSlotAbove.dmg) dmg = addDamage(dmg, fill(component.perSlotAbove.dmg, vars), above);
      if (component.perSlotAbove.count) count += component.perSlotAbove.count * above;
    }
    return { dmg, count };
  }

  // state.range and state.vars: the character's (makeTurn, spillover and the hit-odds helpers all use it, 11 Dec 2026).
  function rangedHitS(state, c, bonus, ac, crOn, roll) {
    const rng = state.range, vars = state.vars;
    if (!rng || !c.ranged || c.companion) return hitChances(bonus, ac, crOn, roll);
    const weapon = !c.spell, ss = weapon && vars.sharpshooter, sn = !weapon && vars.spellSniper;
    const half = ss || sn ? 0 : rng.half || 0, three = ss || sn ? 0 : rng.threeQuarters || 0;
    const long = weapon && !ss ? rng.long || 0 : 0;
    const near = ss || sn || (weapon && vars.crossbowExpert && c.crossbow) ? 0 : rng.near || 0;
    const dis = 1 - (1 - long) * (1 - near);
    const m = /^(adv|elven|vex|normal|dis)(.*)$/.exec(roll), base = m ? m[1] : roll, rest = m ? m[2] : "";
    const disRoll = (base === "dis" || base === "normal" ? "dis" : "normal") + rest;
    const at = d => {
      const h = hitChances(bonus, ac + d, crOn, roll);
      if (dis <= 0) return h;
      const x = hitChances(bonus, ac + d, crOn, disRoll);
      return { p: (1 - dis) * h.p + dis * x.p, c: (1 - dis) * h.c + dis * x.c };
    };
    const open = at(0);
    if (half + three <= 0) return open;
    const h2 = at(2), h5 = at(5), o = 1 - half - three;
    return { p: o * open.p + half * h2.p + three * h5.p, c: o * open.c + half * h2.c + three * h5.c };
  }
  // A rider's weapon need (r.weapon: a smite "melee", Hail of Thorns "ranged", Ensnaring Strike "any"): does attack component c fit it?
  // An untagged hand-written attack counts as a weapon attack; a spell's, a companion's or a summon's never does.
  function weaponFits(r, c) {
    if (!r.weapon) return true;
    if (!c || (c.tag && c.tag !== "weapon") || c.spell || c.companion) return false;
    return r.weapon === "ranged" ? !!c.ranged : r.weapon === "melee" ? !c.ranged : true;
  }
  // Whether an every-hit rider applies to an attack: a tagged rider only to that tag's attacks; an
  // untagged one (a mark) to the caster's own, not a companion's; meleeOnly (Fount of Moonlight: "your
  // melee attacks") only to the build's weapon attacks with a melee weapon.
  function riderFits(r, c) {
    if (r.onBuffComp && c.needsBuff !== r.onBuffComp) return false;   // onBuffComp (Shadow Blade's up-cast dice): only that buff's own attack
    if (r.meleeOnly) return c.tag === "weapon" && !c.ranged && !c.companion;
    return r.tag ? r.tag === c.tag : !c.companion;
  }

  // One turn's damage, worked out in two steps (4 Dec 2026): makeTurn does what's the same for every target (the turn's
  // components, the buffs' riders, attack bonuses, damage dice: about three quarters of the work), and the function it
  // returns does the rest for one target (hit and save chances, resistances, creature types). The sums are the ones
  // turnDamage always made, in the same order, so the results are the same to the last digit; meanTurn calls the
  // second step once for each of the level's monsters instead of doing all of it each time.
  function makeTurn(variant, activeBuffs, state, mrOn) {
    const o = variant.option, vars = state.vars, minSlot = o.slot ? (o.slot.min || 1) : 0;
    // A component with an "if" expression only applies when it's truthy at this level.
    const enabled = c => isEnabled(c, vars, activeBuffs);
    // Buff components (e.g. Spirit Guardians' save) deal their damage every round they're up.
    const comps = turnComponents(variant, activeBuffs, state).filter(enabled);
    const riders = comps.filter(c => c.type === "rider").concat(...activeBuffs.map(b => (b.riders || []).filter(enabled)));
    // Damage type of the build's main attack: riders without their own dmgType (Rage, Frenzy,
    // Hex is necrotic so it sets one) take it, since they add to the weapon's damage.
    const mainAttack = comps.find(c => c.type === "attack" && !c.condition && !c.othersOnly);
    const mainType = mainAttack && mainAttack.dmgType;
    const luck = vars.halflingLuck ? "+luck" : "";
    // buff.advTypes (Mortal Bulwark): its Advantage only against these creature types, so the roll is the target's.
    const advTypes = activeBuffs.some(b => b.advTypes);
    const riderMeans = r => damageMeans(fill(r.dmg, vars), diceMods(r, vars));

    // Package AD (10 Dec 2026; imports/AD_COVER_RANGE_RULINGS.md): a ranged attack's hit chance (a ranged weapon, or a spell attack
    // the library marks ranged) mixed over cover and Disadvantage. state.range (set by the party simulator's pricing; absent on the
    // DPR page, an open field) holds half and threeQuarters: the shares of ranged attacks facing +2 and +5 AC; long: the share of
    // ranged weapon attacks at long range; near: the chance an enemy is within 5 feet of the attacker. Disadvantage from long range
    // or an enemy within 5 feet: Advantage and it cancel to a plain roll. Sharpshooter (vars.sharpshooter) ignores all three for
    // ranged weapons; Spell Sniper (vars.spellSniper) the cover and within 5 feet for spells; Crossbow Expert (vars.crossbowExpert)
    // within 5 feet for crossbows. A companion's or summon's attacks aren't the character's own: left as they were.
    const rangedHit = (c, bonus, ac, crOn, roll) => rangedHitS(state, c, bonus, ac, crOn, roll);
    // An attack component's parts that don't depend on the target (dmg: its damage at this slot level).
    function attackPrep(c, dmg) {
      const bonus = num(c.toHit !== undefined ? c.toHit : "{atk}", vars) + buffToHit(activeBuffs, c, vars);
      const crOn = c.critOn ? num(c.critOn, vars) : 20;
      const roll = advTypes ? null : plainAttackRoll(c, activeBuffs, vars);
      const autoCrit = activeBuffs.some(b => b.autoCrit && (!b.tag || b.tag === c.tag));
      const means = damageMeans(dmg, diceMods(c, vars));
      const onMiss = c.onMiss !== undefined ? fill(c.onMiss, vars) : 0;
      // every-hit riders that apply to this attack (an untagged rider, a mark, is the caster's: a companion's attack doesn't get it)
      const hitRiders = riders.filter(r => r.on === "everyHit" && riderFits(r, c)).map(r => ({ r, means: riderMeans(r) }));
      const critExtra = c.critExtra ? num(c.critExtra, vars) : 0;
      let p20 = 0, nat20v = 0;
      if (c.onNat20) {
        const r = plainAttackRoll(c, activeBuffs, vars);
        p20 = r === "dis" ? 0.05 * 0.05 : 1 - 0.95 ** (r === "elven" ? 3 : r === "adv" ? 2 : 1);
        nat20v = num(c.onNat20, vars);
      }
      return { c, bonus, crOn, roll, autoCrit, means, onMiss, hitRiders, critExtra, p20, nat20v };
    }
    // advChance: chance this attack has Advantage from an earlier attack this turn (Topple: the
    // target was knocked Prone), mixed with its own roll.
    function attackValue(a, target, advChance = 0) {
      const c = a.c, bonus = a.bonus, crOn = a.crOn;
      const roll = a.roll !== null ? a.roll
        : plainAttackRoll(c, activeBuffs.map(b => (b.advTypes ? Object.assign({}, b, { advantage: !!typeOk({ onlyTypes: b.advTypes }, target) }) : b)), vars);
      // Package AD: a ranged attack's hit chance with cover, long range and an enemy within 5 feet mixed in (rangedHit).
      const hitChances = (bn, ac, cr, rl) => rangedHit(c, bn, ac, cr, rl);
      let hc = hitChances(bonus, target[0], crOn, roll + luck);
      // studied (Studied Attacks, Fighter 13; import package B2): Advantage after a miss, taken as the attack's own miss chance (a turn's
      // last miss carries to the next turn's first attack). With Vex (Advantage after a hit) every attack has it.
      if (c.studied && roll !== "adv" && roll !== "elven") {
        if (roll === "vex") hc = hitChances(bonus, target[0], crOn, "adv" + luck);
        else advChance = 1 - (1 - advChance) * hc.p;   // the miss chance (1 − p); with Disadvantage, the Advantage cancels it (mixed below)
      }
      // seek (Seeking Spell): after a miss, one d20 rolled again (taken as a plain roll).
      if (c.seek) { const one = hitChances(bonus, target[0], crOn, "normal" + luck); hc = { p: hc.p + (1 - hc.p) * one.p, c: hc.c + (1 - hc.p) * one.c }; }
      if (advChance > 0 && roll !== "adv" && roll !== "elven" && !c.forgoAdvantage) {
        const x = hitChances(bonus, target[0], crOn, (roll === "dis" ? "normal" : "adv") + luck);
        hc = { p: (1 - advChance) * hc.p + advChance * x.p, c: (1 - advChance) * hc.c + advChance * x.c };
      }
      // A buff with autoCrit (the party simulator's Paralyzed / Unconscious target) makes every hit a crit.
      const p = hc.p, crit = a.autoCrit ? hc.p : hc.c;
      const k = typeMult(c.dmgType, target, c.ignoreResist);
      const m = scaleMeans(a.means, k);
      const onMiss = a.onMiss;
      const miss = onMiss === "half" ? (m.dice + m.flat) / 2 : (Number(onMiss) || 0) * k;
      let rDice = 0, rFlat = 0, rCrit = 0;
      for (const { r, means } of a.hitRiders) if (matchesVs(r, target)) {
        const rm = scaleMeans(means, typeMult(r.dmgType || c.dmgType, target, r.ignoreResist));
        rDice += rm.dice; rFlat += rm.flat; rCrit += rm.critDice;
      }
      const hitDmg = m.dice + m.flat + rDice + rFlat;
      // critExtra: flat damage on any crit, not doubled.
      const critDmg = m.critDice + rCrit + m.flat + rFlat + (c.critExtra ? a.critExtra * k : 0);
      // onNat20: flat damage only on a natural 20 (e.g. a sword of sharpness's +14), so an
      // expanded crit range doesn't trigger it.
      const nat20 = c.onNat20 ? a.p20 * a.nat20v * k : 0;
      return { p, c: crit, adv: roll === "adv" || roll === "elven" || advChance >= 1, value: (p - crit) * hitDmg + crit * critDmg + (1 - p) * miss + nat20 };
    }

    // Each component's target-free parts, in order.
    const parts = comps.map(c => {
      if (c.type === "attack" && !c.condition && !c.othersOnly) {   // othersOnly: goes to another creature
        const { dmg, count } = scaled(c, variant.slotLevel, minSlot, vars);
        return { kind: "attack", c, count, a: attackPrep(c, dmg), toppleDc: c.topple ? num(c.topple.dc, vars) : 0 };
      }
      if (c.type === "save" && !c.othersOnly) {   // othersOnly: only the other creatures (Detonate's blast)
        const { dmg, count } = scaled(c, variant.slotLevel, minSlot, vars);
        return { kind: "save", c, count, means: damageMeans(dmg, diceMods(c, vars)), dc: num(c.dc !== undefined ? c.dc : "{dc}", vars) + buffDC(activeBuffs, c, vars) };
      }
      if (c.type === "auto" && !c.others) {   // auto damage to others is spillover, not this target
        const { dmg, count } = scaled(c, variant.slotLevel, minSlot, vars);
        return { kind: "auto", c, count, means: damageMeans(dmg, diceMods(c, vars)) };
      }
      return null;
    }).filter(Boolean);
    const dcOf = s => num(s.dc !== undefined ? s.dc : "{dc}", vars);
    const later = riders.filter(r => r.on !== "everyHit").map(r => ({
      r, means: damageMeans(scaled(r, variant.slotLevel, minSlot, vars).dmg, diceMods(r, vars)),
      dotDc: r.dot && r.dot.ability ? dcOf(r.dot) : 0, gateDc: r.dot && r.dot.gate ? dcOf(r.dot.gate) : 0, saveDc: r.save ? dcOf(r.save) : 0,
    }));
    const near = activeBuffs.some(b => b.sneakFree) ? 1 : state.allyNear !== undefined ? state.allyNear : 1;
    const conditional = comps.filter(c => c.type === "attack" && c.condition === "anyCrit").map(c => attackPrep(c, scaled(c, variant.slotLevel, minSlot, vars).dmg));

    return target => {
      // Attack sequence: unconditional attacks first, in order.
      const seq = [];
      let total = 0, advCarry = 0;   // advAfterFail (War Stomp, Import P 3f-4 fixes): Advantage on the later attacks with the save's fail chance
      for (const x of parts) {
        const c = x.c;
        if (x.kind === "attack") {
          // Topple (c.topple: { dc }): a hit knocks the target Prone on a failed CON save, so this
          // component's later attacks this turn have Advantage with the chance it's Prone by then.
          const pfTopple = c.topple ? saveFail(x.toppleDc, target[ABIL_INDEX.con], false) : 0;
          let prone = advCarry;
          for (let i = 0; i < x.count; i++) {
            const a = attackValue(x.a, target, prone);
            if (c.offTurn) a.offTurn = true;   // a readied attack (import package B1): on another creature's turn
            a.comp = c;   // a rider with a weapon need (a smite, Hail of Thorns) counts only the attacks that fit it
            seq.push(a); total += a.value;
            prone = 1 - (1 - prone) * (1 - a.p * pfTopple);
          }
        } else if (x.kind === "save") {
          const m = x.means;
          const mean = (m.dice + m.flat) * typeMult(c.dmgType, target, c.ignoreResist);
          // Heightened Spell: the target saves with Disadvantage (cancelling Magic Resistance's Advantage).
          const mr = mrOn && c.magical !== false && target[MR_INDEX] === 1;
          const adv = c.heightened ? (mr ? false : "dis") : mr;
          const pf = saveFail(x.dc, target[ABIL_INDEX[c.ability]], adv);
          const onSave = c.onSave === "half" ? mean / 2 : 0;
          // save.dot: on a failed save it deals the damage again on each of the caster's later turns in
          // the fight (Phantasmal Force), counted on the turn it's cast like a rider's damage over time.
          // dot.repeatSave (Phantasmal Killer, package AP23 Q6): a save at the end of each of its turns, a failure the damage again, a success
          // ends it: the k-th later tick with chance pf^k.
          let ticks = c.dot ? 1 + (state.roundsLeft || 0) : 1;
          if (c.dot && c.dot.repeatSave) { ticks = 0; let k = 1; for (let n = 0; n <= (state.roundsLeft || 0); n++) { ticks += k; k *= pf; } }
          // escalate (Curse of Agony): damage on every save, its die stepping up on each failure, until one succeeds or the fight ends:
          // the k-th save (k = 0 when cast) comes with chance pf^k, at the k-th die (the last one from then on).
          if (c.escalate) { let s = 0, keep = 1; for (let k = 0; k <= (state.roundsLeft || 0); k++) { s += keep * c.escalate[Math.min(k, c.escalate.length - 1)]; keep *= pf; }
            total += x.count * s * typeMult(c.dmgType, target, c.ignoreResist); } else
          total += x.count * (pf * mean * ticks + (1 - pf) * onSave);
          if (c.advAfterFail) advCarry = 1 - (1 - advCarry) * (1 - pf);
        } else {
          const m = x.means;
          total += x.count * (m.dice + m.flat) * typeMult(c.dmgType, target, c.ignoreResist) * typeOk(c, target);
        }
      }

      // P(no crit) and P(first hit is / isn't a crit) across the sequence; the same for the first hit
      // made with Advantage (Sneak Attack without an ally next to the target).
      // A readied attack (offTurn) is on another turn: once-a-turn riders count over the turn's own attacks; Sneak Attack also once over
      // the readied ones (offSneak).
      let noHitYet = 1, firstHitPlain = 0, firstHitCrit = 0, noCrit = 1, advPlain = 0, advCrit = 0;
      for (const a of seq) {
        if (a.offTurn) continue;
        firstHitPlain += noHitYet * (a.p - a.c);
        firstHitCrit += noHitYet * a.c;
        if (a.adv) { advPlain += noHitYet * (a.p - a.c); advCrit += noHitYet * a.c; }
        noHitYet *= 1 - a.p;
        noCrit *= 1 - a.c;
      }
      const off = { none: 1, plain: 0, crit: 0, advPlain: 0, advCrit: 0 };
      for (const a of seq) {
        if (!a.offTurn) continue;
        off.plain += off.none * (a.p - a.c); off.crit += off.none * a.c;
        if (a.adv) { off.advPlain += off.none * (a.p - a.c); off.advCrit += off.none * a.c; }
        off.none *= 1 - a.p;
      }
      const anyCrit = 1 - noCrit;
      // A rider's weapon need (r.weapon, from the spell's casting time: "melee" for the 2024 smites, "Melee weapon or an Unarmed
      // Strike"; "ranged" for Hail of Thorns and Lightning Arrow; "any" for Ensnaring Strike, "a weapon"): the same first-hit
      // chances over only the attacks that fit it (the character's own weapon attacks of that kind; 11 Dec 2026).
      const all = { noHitYet, firstHitPlain, firstHitCrit, advPlain, advCrit, anyCrit, off };
      const statsOf = r => {
        const fits = a => weaponFits(r, a.comp);
        const s = { noHitYet: 1, firstHitPlain: 0, firstHitCrit: 0, advPlain: 0, advCrit: 0, off: { none: 1, plain: 0, crit: 0, advPlain: 0, advCrit: 0 } };
        let nc = 1;
        for (const a of seq) {
          if (!fits(a)) continue;
          if (a.offTurn) {
            const o = s.off; o.plain += o.none * (a.p - a.c); o.crit += o.none * a.c;
            if (a.adv) { o.advPlain += o.none * (a.p - a.c); o.advCrit += o.none * a.c; }
            o.none *= 1 - a.p; continue;
          }
          s.firstHitPlain += s.noHitYet * (a.p - a.c); s.firstHitCrit += s.noHitYet * a.c;
          if (a.adv) { s.advPlain += s.noHitYet * (a.p - a.c); s.advCrit += s.noHitYet * a.c; }
          s.noHitYet *= 1 - a.p; nc *= 1 - a.c;
        }
        s.anyCrit = 1 - nc;
        return s;
      };

      for (const x of later) {
        const r = x.r;
        const { noHitYet, firstHitPlain, firstHitCrit, advPlain, advCrit, anyCrit, off } = r.weapon ? statsOf(r) : all;
        if (!matchesVs(r, target)) continue;
        const m = scaleMeans(x.means, typeMult(r.dmgType || mainType, target, r.ignoreResist));
        if (r.dot) {
          // Damage over time after a hit (Searing Smite): at the start of each of the target's later
          // turns in this fight it takes the damage, then saves; a success ends it. Tick k happens
          // with chance pf^(k-1). Not doubled on a crit.
          // No dot.ability: no save ends it (Ensnaring Strike, while Restrained). dot.gate: it only
          // starts if the target fails that save first (Ensnaring Strike's STR save).
          const saveFor = (dc, s) => saveFail(dc, target[ABIL_INDEX[s.ability]], mrOn && target[MR_INDEX] === 1);
          const pf = r.dot.ability ? saveFor(x.dotDc, r.dot) : 1;
          const gate = r.dot.gate ? saveFor(x.gateDc, r.dot.gate) : 1;
          let ticks = 0, k = 1;
          for (let i = 0; i < (state.roundsLeft || 0); i++) { ticks += k; k *= pf; }
          total += (1 - noHitYet) * gate * (m.dice + m.flat) * ticks;
          continue;
        }
        if (r.save) {
          // A hit that forces a save (e.g. Hurl Through Hell): the damage isn't attack damage, so no crit doubling.
          const s = r.save;
          const pf = saveFail(x.saveDc, target[ABIL_INDEX[s.ability]], mrOn && s.magical !== false && target[MR_INDEX] === 1);
          const mean = m.dice + m.flat;
          const anyHit = r.on === "anyCrit" ? anyCrit : 1 - noHitYet;
          total += anyHit * (pf * mean + (1 - pf) * (s.onSave === "half" ? mean / 2 : 0));
        } else if (r.on === "firstHit" && r.sneak) {
          // Sneak Attack (rider.sneak): needs Advantage or an ally next to the target. state.allyNear is
          // the chance an ally is there (1 on the DPR page; the party simulator sets 0 when no one else
          // in the party fights on the front line); otherwise only an attack with Advantage qualifies.
          // A buff with sneakFree (Insightful Fighting) needs neither.
          total += (near * firstHitPlain + (1 - near) * advPlain) * (m.dice + m.flat) + (near * firstHitCrit + (1 - near) * advCrit) * (m.critDice + m.flat);
          total += (near * off.plain + (1 - near) * off.advPlain) * (m.dice + m.flat) + (near * off.crit + (1 - near) * off.advCrit) * (m.critDice + m.flat);
        } else if (r.on === "firstHit" && r.offTurn) total += off.plain * (m.dice + m.flat) + off.crit * (m.critDice + m.flat);   // a readied attack's own rider
        else if (r.on === "firstHit") total += firstHitPlain * (m.dice + m.flat) + firstHitCrit * (m.critDice + m.flat);
        else if (r.on === "anyCrit") total += anyCrit * (m.critDice + m.flat);
        // bestHit (a smite held to the turn's best hit, package S): its dice doubled if any attack crits, else on a hit.
        else if (r.on === "bestHit") total += anyCrit * (m.critDice + m.flat) + Math.max(0, 1 - noHitYet - anyCrit) * (m.dice + m.flat);
      }

      // Conditional attacks, e.g. Great Weapon Master's Hew after a crit.
      for (const a of conditional) total += anyCrit * attackValue(a, target).value;
      return total;
    };
  }
  // One turn against one target.
  const turnDamage = (variant, activeBuffs, target, state, mrOn) => makeTurn(variant, activeBuffs, state, mrOn)(target);

  function meanTurn(variant, activeBuffs, state, targets, mrOn) {
    const one = makeTurn(variant, activeBuffs, state, mrOn);
    let s = 0;
    for (const t of targets) s += one(t);
    return s / targets.length;
  }

  // Chance that n dice with this many sides show at least one repeated number.
  function dupChance(n, sides) {
    if (n > sides) return 1;
    let unique = 1;
    for (let i = 0; i < n; i++) unique *= (sides - i) / sides;
    return 1 - unique;
  }

  // Damage to creatures other than the primary target, which never counts toward
  // single-target DPR: area saves that catch others (save.area), and attacks that leap
  // to a new creature each time (attack.leap, e.g. Chromatic Orb). The other creatures
  // are drawn from the same benchmark pool, and there are ctx.others of them.
  // Other creatures an area save catches. A spell with the 2024 DMG's count (areaTargets, the target included; Adam,
  // 8 Nov 2026) catches that count less one, less ctx.aoeSpread when the fight's creatures keep apart (the DMG's "spread
  // out": 1d3 fewer, 2 on average), never more than the other creatures there (ctx.othersAll, else ctx.others). Any other
  // area: the template's cap (ctx.others) or its own number. A lingering zone then catches only ctx.lingerShare of that.
  function areaCaught(c, ctx, vars) {
    const others = ctx.others || 0;
    const share = c.lingering ? (ctx.lingerShare !== undefined ? ctx.lingerShare : LINGER_SHARE) : 1;
    if (!others) return 0;
    if (c.area === "all" && c.areaTargets) {
      const there = ctx.othersAll !== undefined && ctx.othersAll !== null ? ctx.othersAll : others;
      return Math.max(0, Math.min(there, c.areaTargets - 1 - (ctx.aoeSpread || 0))) * share;
    }
    return (c.area === "all" ? others : Math.min(others, num(c.area, vars))) * share;
  }
  function spillover(variant, state, targets, ctx, activeBuffs = []) {
    const others = ctx.others || 0;
    if (!others) return 0;
    const o = variant.option, vars = state.vars, minSlot = o.slot ? (o.slot.min || 1) : 0;
    const comps = turnComponents(variant, activeBuffs, state).filter(c => isEnabled(c, vars, activeBuffs));
    const avg = f => targets.reduce((s, t) => s + f(t), 0) / targets.length;
    let total = 0;
    for (const c of comps) {
      const { dmg, count } = scaled(c, variant.slotLevel, minSlot, vars);
      if (c.type === "save" && c.area) {
        // A lingering zone (Wall of Fire, Insect Plague, Spirit Guardians, Cloudkill: a buff's area damage on the turns after
        // it's cast) catches only ctx.lingerShare of the others it could (default LINGER_SHARE, Adam 8 Nov 2026), as
        // creatures leave or avoid it; the round it's cast it catches them all.
        const caught = areaCaught(c, ctx, vars);
        // One damage roll for every creature caught, so a dice modifier (Empowered Spell) helps them all.
        const m = damageMeans(dmg, diceMods(c, vars)), mean = m.dice + m.flat;
        const dc = num(c.dc !== undefined ? c.dc : "{dc}", vars) + buffDC(activeBuffs, c, vars);
        const type = oneType(c.dmgType, avg, c.ignoreResist);
        const each = avg(t => {
          const pf = saveFail(dc, t[ABIL_INDEX[c.ability]], ctx.mr && c.magical !== false && t[MR_INDEX] === 1);
          return typeMult(type, t, c.ignoreResist) * (pf * mean + (1 - pf) * (c.onSave === "half" ? mean / 2 : 0));
        });
        total += caught * count * each;
      } else if (c.type === "auto" && c.others) {
        // Damage that goes to other creatures without a roll (e.g. Wails from the Grave's 2nd target).
        const n = Math.min(others, num(c.others, vars));
        const m = damageMeans(dmg, perRoll(diceMods(c, vars)));
        // afterHit: only when this turn's attacks hit at least once (Sneak Attack landed).
        const anyHit = t => {
          if (!c.afterHit) return 1;
          let miss = 1;
          for (const a of comps) if (a.type === "attack" && !a.condition && !a.others && !a.leap) {
            const { count: k } = scaled(a, variant.slotLevel, minSlot, vars);
            const bonus = num(a.toHit !== undefined ? a.toHit : "{atk}", vars) + buffToHit(activeBuffs, a, vars);
            miss *= (1 - rangedHitS(state, a, bonus, t[0], a.critOn ? num(a.critOn, vars) : 20, attackRoll(a, activeBuffs, vars)).p) ** k;
          }
          return 1 - miss;
        };
        total += n * count * avg(t => anyHit(t) * typeMult(c.dmgType, t, c.ignoreResist) * (m.dice + m.flat));
      } else if (c.type === "attack" && c.others) {
        // The same attack made against up to c.others other creatures (e.g. Steel Wind Strike).
        const n = Math.min(others, num(c.others, vars));
        const m = damageMeans(dmg, perRoll(diceMods(c, vars)));
        const bonus = num(c.toHit !== undefined ? c.toHit : "{atk}", vars) + buffToHit(activeBuffs, c, vars);
        const crit = c.critOn ? num(c.critOn, vars) : 20;
        const roll = attackRoll(c, activeBuffs, vars);
        total += n * count * avg(t => { const h = rangedHitS(state, c, bonus, t[0], crit, roll); return typeMult(c.dmgType, t, c.ignoreResist) * ((h.p - h.c) * (m.dice + m.flat) + h.c * (m.critDice + m.flat)); });
      } else if (c.type === "attack" && c.leap) {
        const leaps = Math.min(others, c.leap.max === "slot" ? variant.slotLevel : num(c.leap.max, vars));
        const sides = c.leap.sides || 8;
        const parsed = parseDamage(dmg);
        const n = parsed.dice.filter(([, x]) => x === sides).reduce((s, [k]) => s + k, 0);
        const m = damageMeans(dmg, perRoll(diceMods(c, vars)));   // each leap is a new damage roll
        const flat = c.leap.flat === false ? 0 : m.flat;
        const bonus = num(c.toHit !== undefined ? c.toHit : "{atk}", vars) + buffToHit(activeBuffs, c, vars);
        const crit = c.critOn ? num(c.critOn, vars) : 20;
        const roll = attackRoll(c, activeBuffs, vars);
        // The orb's damage type is chosen once per casting, so the leaps can't each pick their own.
        const leapType = oneType(c.dmgType, avg, c.ignoreResist);
        // q: this attack hits and rolls a repeat, so the orb moves on. Crits roll twice the dice.
        const q = avg(t => { const h = rangedHitS(state, c, bonus, t[0], crit, roll); return (h.p - h.c) * dupChance(n, sides) + h.c * dupChance(2 * n, sides); });
        const each = avg(t => { const h = rangedHitS(state, c, bonus, t[0], crit, roll); return typeMult(leapType, t, c.ignoreResist) * ((h.p - h.c) * (m.dice + flat) + h.c * (m.critDice + flat)); });
        let reach = 1, chain = 0;
        for (let k = 1; k <= leaps; k++) { reach *= q; chain += reach; }
        total += count * each * chain;
      }
    }
    return total;
  }

  // Effects a turn puts on the target for the party simulator: onHit on an attack or rider (after
  // the turn's first hit, e.g. Shining Smite, Cunning Strike), onFail on a save (Tidal Wave's Prone).
  // The engine prices only the damage; the simulator applies the effect.
  function effectsOf(variant) {
    return variant.components.filter(c => c.onHit || c.onFail).map(c => (c.onHit
      ? Object.assign({ kind: "hit" }, c.onHit)
      : Object.assign({ kind: "fail", save: c.ability, dc: c.dc, area: c.area }, c.onFail)));
  }

  // One turn's value for the party simulator: the best turn this build can take that carries the
  // effect `effectId` (e.g. "trip", "shiningSmite"), cheapest slot first, with the buffs `buffIds`
  // up. Returns damage to the target and to others, the chance the turn hits at least once, its
  // cost and the effect specs.
  function turnValue(build, level, ctx, effectId, buffIds, roundsLeft = 0) {
    const state = buildAtLevel(build, level);
    if (ctx.dropFightBuffs) state.buffs = state.buffs.filter(b => !ctx.dropFightBuffs.includes(b.id));
    if (ctx.range) state.range = ctx.range;   // package AD
    const targets = ctx.targets;
    const buffs = state.buffs.filter(b => buffIds.includes(b.id));
    state.roundsLeft = roundsLeft;
    let best = null;
    for (const v of variants(state)) {
      const specs = effectsOf(v);
      if (!specs.some(s => s.id === effectId)) continue;
      const bs = v.newBuff ? buffs.filter(b => !(v.newBuff.concentration && b.concentration)).concat(v.newBuff) : buffs;
      const primary = meanTurn(v, bs, state, targets, ctx.mr);
      const other = spillover(v, state, targets, ctx, bs);
      const lvl = v.slotLevel || 0;
      const score = primary + (ctx.countOthers ? other : 0);
      // The cheapest turn that carries the effect (8 Dec 2026, Adam's item 5): the least of anything but slots (Action Surge, Focus Points,
      // superiority dice), then the best score. Before, the best score won, so choosing Tactical Master's Sap also spent Action Surge each
      // time, even in fights where the day's plan was keeping it for later.
      const extra = Object.entries(v.cost || {}).reduce((s, [k, n]) => s + (slotLevelOf(k) ? 0 : n), 0);
      if (!best || lvl < best.slotLevel || (lvl === best.slotLevel && (extra < best.extra || (extra === best.extra && score > best.score)))) {
        // Chance at least one of the turn's attacks hits (the effect needs a hit).
        const comps = v.components.filter(c => isEnabled(c, state.vars, bs));
        const anyHit = targets.reduce((s, t) => {
          let miss = 1;
          for (const c of comps) if (c.type === "attack" && !c.condition && !c.othersOnly) {
            const { count } = scaled(c, v.slotLevel, v.option.slot ? (v.option.slot.min || 1) : 0, state.vars);
            const bonus = num(c.toHit !== undefined ? c.toHit : "{atk}", state.vars) + buffToHit(bs, c, state.vars);
            miss *= (1 - rangedHitS(state, c, bonus, t[0], c.critOn ? num(c.critOn, state.vars) : 20, attackRoll(c, bs, state.vars)).p) ** count;
          }
          return s + 1 - miss;
        }, 0) / targets.length;
        best = { primary, other, score, anyHit, extra, cost: v.cost, slotLevel: lvl, label: v.label, specs, bonusAction: v.bonusAction,
          concentration: !!(v.newBuff && v.newBuff.concentration), newBuff: v.newBuff ? v.newBuff.baseId : null };
      }
    }
    return best;
  }

  // Hit chance of the build's at-will attack. With buffs (e.g. Sacred Weapon), their to-hit and
  // Advantage count too.
  // The to-hit of a turn's first attack, with its buffs (null when the turn makes no attack roll).
  function mainToHit(state, turn, buffs = []) {
    const atk = turn && (turn.components || []).find(c => c.type === "attack" && isEnabled(c, state.vars, buffs));
    return atk ? num(atk.toHit !== undefined ? atk.toHit : "{atk}", state.vars) + buffToHit(buffs, atk, state.vars) : null;
  }

  // The attack rolls the character itself makes on a turn: Extra Attack, beams, a bonus-action
  // attack. Not a pet's or companion's, not a Cleave's extra creature, not one that needs a condition.
  function mainAttacks(state, turn, buffs = []) {
    return ((turn && turn.components) || []).filter(c => c.type === "attack" && isEnabled(c, state.vars, buffs) && !c.companion && !c.othersOnly && !c.condition && !c.leap)
      .reduce((s, c) => s + num(c.count !== undefined ? c.count : 1, state.vars), 0);
  }

  // turn: the at-will turn the build actually takes (a variant from runBuild); without it, the
  // first option with no cost.
  function mainHitChance(state, targets, buffs = [], turn) {
    const atWill = turn || state.options.find(o => !o.cost && !o.slot);
    const atk = atWill && (atWill.components || []).find(c => c.type === "attack" && isEnabled(c, state.vars, buffs));
    if (!atk) return null;
    const bonus = num(atk.toHit !== undefined ? atk.toHit : "{atk}", state.vars) + buffToHit(buffs, atk, state.vars);
    const crit = atk.critOn ? num(atk.critOn, state.vars) : 20;
    return targets.reduce((s, t) => s + rangedHitS(state, atk, bonus, t[0], crit, attackRoll(atk, buffs, state.vars)).p, 0) / targets.length;
  }

  // Damage one more hit of the main at-will attack adds (for the party simulator's rescues, which
  // turn a miss into a hit): its damage and every-hit riders, and the once-a-turn first-hit riders
  // (Sneak Attack, Frenzy) only when none of the turn's other attacks hit.
  function mainHitValue(state, targets, buffs = [], turn) {
    const vars = state.vars;
    const atWill = turn || state.options.find(o => !o.cost && !o.slot);
    if (!atWill) return null;
    const comps = (atWill.components || []).filter(c => isEnabled(c, vars, buffs));
    const atks = comps.filter(c => c.type === "attack" && !c.condition && !c.othersOnly && !c.leap);
    const atk = atks[0];
    if (!atk) return null;
    const riders = comps.filter(c => c.type === "rider").concat(...buffs.map(b => (b.riders || []).filter(c => isEnabled(c, vars, buffs))));
    const n = atks.reduce((s, c) => s + num(c.count !== undefined ? c.count : 1, vars), 0);
    const bonus = num(atk.toHit !== undefined ? atk.toHit : "{atk}", vars) + buffToHit(buffs, atk, vars);
    const critOn = atk.critOn ? num(atk.critOn, vars) : 20, roll = attackRoll(atk, buffs, vars);
    return targets.reduce((s, t) => {
      const h = rangedHitS(state, atk, bonus, t[0], critOn, roll);
      const m = scaleMeans(damageMeans(fill(atk.dmg, vars), diceMods(atk, vars)), typeMult(atk.dmgType, t, atk.ignoreResist));
      let every = 0, first = 0;
      for (const r of riders) {
        if (r.dot || r.save || !matchesVs(r, t)) continue;
        const rm = scaleMeans(damageMeans(fill(r.dmg, vars), diceMods(r, vars)), typeMult(r.dmgType || atk.dmgType, t, r.ignoreResist));
        if (r.on === "everyHit" && riderFits(r, atk)) every += rm.dice + rm.flat;
        else if (r.on === "firstHit" && weaponFits(r, atk)) first += rm.dice + rm.flat;
      }
      const critShare = h.p > 0 ? h.c / h.p : 0;
      return s + m.dice + m.flat + every + critShare * (m.critDice - m.dice) + first * (1 - h.p) ** Math.max(0, n - 1);
    }, 0) / targets.length;
  }

  // A turn's chance of at least one hit and of at least one crit with its own attack rolls (the creatures' ACs averaged; buffs not
  // counted unless given: buffs, 8 Dec 2026): what a cost paid only after a hit (a smite, a manoeuvre) is spent at (package S, Adam 7 Dec 2026).
  function hitOdds(v, state, targets, buffs = []) {
    const vars = state.vars, atks = (v.components || []).filter(a => a.type === "attack" && !a.condition && !a.others && !a.othersOnly && !a.leap && !a.offTurn);
    if (!atks.length || !targets.length) return { hit: 1, crit: 0.05 };
    let hit = 0, crit = 0;
    for (const t of targets) {
      let miss = 1, noCrit = 1;
      for (const a of atks) {
        const k = scaled(a, v.slotLevel || 0, 0, vars).count;
        const h = rangedHitS(state, a, num(a.toHit !== undefined ? a.toHit : "{atk}", vars) + buffToHit(buffs, a, vars), t[0], a.critOn ? num(a.critOn, vars) : 20, attackRoll(a, buffs, vars));
        miss *= (1 - h.p) ** k; noCrit *= (1 - h.c) ** k;
      }
      hit += 1 - miss; crit += 1 - noCrit;
    }
    return { hit: hit / targets.length, crit: crit / targets.length };
  }

  // This part's names, for the others.
  Object.assign(E, {
    hitOdds, scaled, makeTurn, turnDamage, meanTurn, dupChance, areaCaught, spillover, effectsOf, turnValue, mainToHit, mainAttacks, mainHitChance, mainHitValue
  });
})();
