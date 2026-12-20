// The fight engine: the day: HP and resources carried from fight to fight, and what a fight reports as spent.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.SIM._fight.
(function () {
  "use strict";
  const E = window.SIM._fight = window.SIM._fight || { link: [] };
  // From the parts before this one.
  const {
    A, HP_STEPS, SIM, freshHp, healHp, hpMean, missing, putAt, takeDamage
  } = E;

  // ---------- the day: HP carried from fight to fight (building block 10) ----------
  // Pass 1 plays the fight from full HP; each character's HP at its end, read from the top, is the
  // HP it loses in one fight (healing during it included). The day model applies that loss fight by
  // fight with healing between fights, giving each character's HP at the start of each of the day's
  // fights; pass 2 plays the fight again from the average of those (Adam, 27 Oct 2026: option a).
  const lossOf = end => end.slice().reverse();   // lossP[j] = chance of losing j steps (all of them: down)
  function applyLoss(h, loss) {
    const N = HP_STEPS, p = new Array(N + 1).fill(0);
    p[0] = h.p[0];
    for (let k = 1; k <= N; k++) {
      if (!(h.p[k] > 0)) continue;
      for (let j = 0; j <= N; j++) {
        if (!(loss[j] > 0)) continue;
        if (j >= k) p[0] += h.p[k] * loss[j]; else p[k - j] += h.p[k] * loss[j];
      }
    }
    h.p = p;
  }
  // A short rest's Hit Dice (dice: [{ die, left }], largest first): one at a time, each its average
  // + CON (at least 1), while the character is missing at least that much. Worked out at each HP
  // the character may be at; the dice left are an expected count. Returns { healed, dice }.
  function spendHitDice(h, dice, con, maxRoll) {
    const step = h.max / HP_STEPS, p = new Array(HP_STEPS + 1).fill(0), used = dice.map(() => 0), before = hpMean(h);
    h.p.forEach((x, k) => {
      if (!(x > 0)) return;
      let hp = k * step;
      dice.forEach((d, i) => {
        const avg = Math.max(1, (maxRoll ? d.die : (d.die + 1) / 2) + con);
        const n = Math.min(d.left, Math.floor((h.max - hp) / avg + 1e-9));
        if (n > 0) { hp += n * avg; used[i] += x * n; }
      });
      putAt(p, hp / step, x);
    });
    h.p = p;
    dice.forEach((d, i) => { d.left = Math.max(0, d.left - used[i]); });
    return { healed: hpMean(h) - before, dice: used.reduce((s, v) => s + v, 0) };
  }
  // The dice part of a damage text at its maximum ("2d8+3" → 16).
  const maxDice = text => DPR.parseDamage(text).dice.reduce((s, [n, sides]) => s + n * sides, 0);
  // A healing spell's average at slot level L (block 7's dice + modifier, + upDice per level above).
  // The HP a heal costs its caster at slot level L (heal.selfCost + selfCostUp a level above: Life Transference), 0 for most.
  function selfCostOf(sp, L) {
    const h = sp.heal || {};
    if (!h.selfCost) return 0;
    const m = d => (x => x.dice + x.flat)(DPR.damageMeans(String(d)));
    return m(h.selfCost) + (h.selfCostUp ? Math.max(0, L - sp.level) * m(h.selfCostUp) : 0);
  }
  function healSpellAmount(F, ci, sp, L) {
    // Dice may be "{...}" templates on the caster's vars (feature heals: Balm of Peace). Healing bonuses
    // (class templates): Supreme Healing takes each die at its maximum; Disciple of Life adds 2 + the
    // slot level to spells with a slot.
    // reroll (Empowered Healing): below-average healing dice rerolled once (its Sorcery Point isn't charged).
    const c = F.party[ci], hb = c.healBonus || {}, m = x => (y => (hb.max ? y.max : y.dice) + y.flat)(Object.assign({}, DPR.damageMeans(String(DPR.fill(x, c.vars)), hb.reroll ? { reroll: 99 } : undefined), { max: maxDice(String(DPR.fill(x, c.vars))) }))
      // rerollOnes (Healer): each die showing 1 rolled again.
      + (hb.rerollOnes ? [...String(DPR.fill(x, c.vars)).matchAll(/(\d+)d(\d+)/g)].reduce((s, g) => s + g[1] * ((Number(g[2]) + 1) / 2 - 1) / g[2], 0) : 0);
    return m(sp.heal.dice) + (sp.heal.upDice ? (L - sp.level) * m(sp.heal.upDice) : 0) + (sp.heal.mod ? c.vars.smod : 0)
      + (hb.plus && !sp.feature && sp.level > 0 ? 2 + L : 0);
  }

  // What a healing spell's dice add at their maximum (Beacon of Hope, import package B1): nothing when Supreme Healing already maximises them.
  function healSpellMaxExtra(F, ci, sp, L) {
    const c = F.party[ci], hb = c.healBonus || {};
    if (hb.max) return 0;
    const x = d => { const s = String(DPR.fill(d, c.vars)); return Math.max(0, maxDice(s) - DPR.damageMeans(s, hb.reroll ? { reroll: 99 } : undefined).dice); };
    return x(sp.heal.dice) + (sp.heal.upDice ? (L - sp.level) * x(sp.heal.upDice) : 0);
  }

  // What one of each caster's slots does for the whole party in a fight (enemy HP), from a played
  // fight's choices: its slotted spell choices (Bless, Bane, Command, Hold Person, ...: the rollout's
  // gain plus the slot charge it already paid), per slot, averaged; heals and Seat casts left out.
  // after[r]: the slots those choices took after round r (what a slot spent in round r can deny).
  function supportWorth(F, res) {
    return F.party.map((c, ci) => {
      const ds = res.decisions.filter(d => d.ci === ci && d.kind === "spell" && d.slot > 1e-6 && !c.seatSpells.includes(d.spell)
        && SIM.SPELLS[d.spell] && SIM.SPELLS[d.spell].level > 0 && !SIM.SPELLS[d.spell].heal);
      const slots = ds.reduce((s, d) => s + d.slot, 0);
      return {
        perSlot: slots > 1e-6 ? Math.max(0, ds.reduce((s, d) => s + d.gain / F.wDeal + (d.slotCost || 0), 0) / slots) : 0,
        after: Array.from({ length: F.R + 1 }, (_, r) => ds.filter(d => d.round > r).reduce((s, d) => s + d.slot, 0)),
      };
    });
  }

  // A loss spread scaled by k (the weighted day: an earlier fight's loss, by its XP against this fight's).
  function scaleLoss(loss, k) {
    const out = new Array(loss.length).fill(0);
    loss.forEach((p, j) => { if (p > 0) out[Math.min(loss.length - 1, Math.round(j * k))] += p; });
    return out;
  }
  // ends[f] (the played day): what fight f really left, { hp: [distribution], bodyHp: [distribution | null] },
  // used for the fights before this one in place of this fight's loss scaled by XP.
  function dayModel(F, S, res, ends) {
    const fights = F.shape ? F.shape.fights : F.fights, n = F.party.length, D = A.dayHealing.value;
    // The fights (0-based) a short rest follows: the day's own (DPR_DAY), or spaced evenly (six identical fights).
    const restAfter = new Set(F.shape ? F.shape.restAfter.map(r => r - 1) : Array.from({ length: F.rests }, (_, k) => Math.round(fights * (k + 1) / (F.rests + 1)) - 1));
    // The fights since the last short rest, up to fight f (0-based): what a rest after f gives back for.
    const segStart = f => Math.max(-1, ...[...restAfter].filter(x => x < f)) + 1;
    const perRest = f => f - segStart(f) + 1;
    const loss = S.hp.map(h => lossOf(h.p));
    const hp = F.party.map((_, ci) => freshHp(F.maxHp[ci]));
    const dice = F.party.map(c => c.hitDice.map(d => ({ die: d.die, left: d.count })));
    // Pets carry their HP too; one destroyed is summoned again before the next fight, at full HP.
    // Summons (the construct) are cast fresh each fight.
    const pets = F.bodies.map((b, k) => (b.def.whileBuff ? null : { loss: lossOf(S.bodyHp[k].p), h: freshHp(b.hp) }));
    // Heal anyone below the higher of D.share of max HP and a typical round of the enemy damage aimed
    // at them in this fight (the window's damage ÷ its rounds), so a small HP pool is healed sooner.
    const perRound = F.party.map(c => res.rows.filter(x => x.metric === "taken" && x.target === c.id).reduce((s, x) => s + x.value, 0) / F.R);
    const threshold = F.party.map((_, ci) => Math.min(F.maxHp[ci], Math.max(D.share * F.maxHp[ci], perRound[ci])));
    // Long-rest healing left for between fights: what each fight's share of a pool (Lay on Hands)
    // didn't use, over the day; and the day's spell slots (not pact slots), each charged at its worth.
    const poolLeft = F.heals.map((list, ci) => Object.fromEntries(list.filter(h => h.pool).map(h => [h.id, fights * (S.healLeft[ci][h.id] || 0)])));
    const slotLeft = F.party.map(c => {
      const b = {};
      for (const [name, pool] of Object.entries(c.pools)) {
        const m = /^(slot|extra)(\d)$/.exec(name);
        if (m && pool.refresh !== "short") b[m[2]] = (b[m[2]] || 0) + pool.max;
      }
      return b;
    });
    for (const m of F.morning) if (slotLeft[m.ci][m.slot] !== undefined) slotLeft[m.ci][m.slot] = Math.max(0, slotLeft[m.ci][m.slot] - 1);
    // Motivational Speech (package 5): cast before a share of the day's fights.
    // Spells cast before each fight (Motivational Speech, Death Armor): their share of the day's fights.
    for (const pf of F.preFight || []) for (const x of pf.parts) if (slotLeft[pf.ci][x.slot] !== undefined) slotLeft[pf.ci][x.slot] = Math.max(0, slotLeft[pf.ci][x.slot] - x.share * fights);
    // Healing spells cast with slots (Seat casts stay for the fights), party heals included.
    const healSpells = F.party.map((c, ci) => F.allowed[ci].filter(id => SIM.SPELLS[id].heal && !c.seatSpells.includes(id)));
    // A slot's worth between fights is the larger of its worth to the caster's damage plan and what
    // its support choices did for the party per slot (supportWorth).
    const support = supportWorth(F, res), supportPerSlot = support.map(x => x.perSlot);
    // Only the slots that support needs are held at that worth (Adam, 13 Nov 2026: "Yes, build it"), as in a fight
    // (slotCharge): the slots it used in this fight, scaled to the day by the fight's share of it (F.fights). The
    // caster's other slots are charged at their worth to its damage plan. Before, two support casts held back all
    // of a caster's slots. Heals take the lowest slots first, so the higher ones stay for the support.
    const supportReserve = support.map(x => (x.after[0] || 0) * F.fights);
    // HP healed in the choice's own units (party HP as a share of the party's, enemy HP as a share of theirs, each weighted).
    const hpWorth = F.wKeep / F.wDeal;
    const drain = F.party.map(() => ({ slots: {}, pools: {}, cost: 0 }));

    const out = {
      startHp: F.party.map(() => []), startShare: F.party.map(() => []), downAfter: F.party.map(() => []),
      hitDice: F.party.map(() => 0), hitDiceHealed: F.party.map(() => 0), healedIn: F.party.map(() => 0),
      bySource: {}, threshold, perRound, supportPerSlot, supportReserve, hpWorth, slotHeals: [], heldBack: false,
    };
    const startDist = F.party.map(() => []), petStart = F.bodies.map(() => []);
    // Arcane Ward (import package B2): made in the morning; each fight takes what pass 1's fight took from it (net of its recharges);
    // between fights the lowest slot tops it up (+ 2 × the level) when it's below half and the HP are worth the slot.
    const wardMax = F.party.map(c => c.arcaneWard || 0), ward = wardMax.slice(), wardStart = F.party.map(() => []);
    const wardLoss = F.party.map((c, ci) => Math.max(0, (F.startWard[ci] || 0) - (S.hp[ci].ward || 0)));
    const record = (name, from, t, got) => {
      if (!(got > 1e-9)) return;
      const key = from === null ? name : `${name} (${F.party[from].build.name})`;
      out.bySource[key] = (out.bySource[key] || 0) + got;
      out.healedIn[t] += got;
    };
    const diceLeft = k => dice[k].reduce((s, d) => s + d.left, 0);
    // Ties go by initiative order, never seat order (15 Dec 2026; Adam: "Characters play based on their initiative"): the same party in
    // another seat order played a different day.
    const rank = [];
    F.turns.filter(t => t.kind === "pc").forEach((t, r) => { rank[t.i] = r; });
    const byInit = (a, b) => rank[a] - rank[b];
    // Most injured as a share of max HP; within D.close of each other, the one with fewer Hit Dice left.
    // A plain loop, not a sort (7 Dec 2026): the old comparator wasn't transitive (the D.close band), so the sort's pick
    // depended on its internals, and after a long run in one page it picked differently from a fresh page for the same HP.
    const pick = list => {
      const share = list.map(k => missing(hp[k]) / hp[k].max), top = Math.max(...share);
      let best = -1;
      list.forEach((k, i) => { if (top - share[i] <= D.close && (best < 0 || diceLeft(k) < diceLeft(list[best]) || (diceLeft(k) === diceLeft(list[best]) && rank[k] < rank[list[best]]))) best = i; });
      return list[best];
    };
    const all = F.party.map((_, k) => k);
    // uses (may be fractional) of a heal of `amount`, each on the most injured (or the healer itself).
    const give = (from, name, amount, uses, selfOnly) => {
      while (uses > 1e-9 && amount > 0) {
        const t = selfOnly ? from : pick(all);
        if (missing(hp[t]) < 1) break;
        const a = Math.min(1, uses);
        record(name, from, t, healHp(hp[t], amount, a));
        uses -= a;
      }
    };

    // Package AG (Adam, 12 Dec 2026: "skew towards damage unless it results in party members getting downed";
    // imports/AG_BETWEEN_FIGHT_HEALING_RULINGS.md). k's chance of being down by the end of the fight after fight f, from its HP now
    // (+ extra HP), with that fight's loss as the day model plays it (AG1).
    const riskOf = (k, f, extra = 0) => {
      const next = f + 1, lk = F.shape ? F.shape.xp[next] / F.shape.xp[F.shape.pos] : 1, h = { max: hp[k].max, p: hp[k].p.slice(), temp: 0 };
      if (extra > 0) healHp(h, extra, 1);
      applyLoss(h, lk === 1 ? loss[k] : scaleLoss(loss[k], lk));
      return h.p[0];
    };
    // AG14: heals made in the morning (Goodberries, the Bubbling Cauldron's potions) would go unused at the day's end: first, and up to
    // full HP, the most injured first.
    const morningHeals = () => {
      for (let guard = 0; guard < 200; guard++) {
        const low = all.filter(k => missing(hp[k]) >= 1);
        if (!low.length) return;
        const t = pick(low);
        const pool = F.heals.flatMap((list, ci) => list.filter(h => h.pool && h.morning && (h.targets !== "self" || ci === t) && poolLeft[ci][h.id] >= 0.5).map(h => ({ ci, h }))).sort((x, y) => byInit(x.ci, y.ci))[0];
        if (!pool) return;
        const amount = Math.min(poolLeft[pool.ci][pool.h.id], Math.max(1, missing(hp[t])));
        poolLeft[pool.ci][pool.h.id] -= amount;
        drain[pool.ci].pools[pool.h.id] = (drain[pool.ci].pools[pool.h.id] || 0) + amount;
        record(pool.h.name, pool.ci, t, healHp(hp[t], amount, 1));
      }
    };
    // AG15: Healer's Battle Medic between any two fights: a member below its threshold spends Hit Dice (its largest first), each healing
    // the roll (1s rerolled) + the Healer's PB, a Healer's Kit use each (10 a day a Healer).
    const medics = F.party.filter(c => c.battleMedic > 0), medicPb = medics.length ? Math.max(...medics.map(c => c.battleMedic)) : 0;
    let kitUses = 10 * medics.length;
    const rerollAvg = d => ((d + 1) / 2 + d * (d + 1) / 2 - 1) / d;
    const battleMedic = () => {
      for (let guard = 0; guard < 200 && kitUses >= 1; guard++) {
        const low = all.filter(k => hpMean(hp[k]) < threshold[k] - 0.5 && dice[k].some(d => d.left >= 1));
        if (!low.length) return;
        const t = pick(low), d = dice[t].filter(x => x.left >= 1).sort((a, b) => b.die - a.die)[0];
        d.left -= 1; kitUses -= 1;
        out.battleMedic = (out.battleMedic || 0) + 1;
        record("Battle Medic (Healer)", null, t, healHp(hp[t], rerollAvg(d.die) + medicPb, 1));
      }
    };
    for (let f = 0; f < fights; f++) {
      F.party.forEach((_, ci) => { out.startHp[ci].push(hpMean(hp[ci])); out.startShare[ci].push(hpMean(hp[ci]) / hp[ci].max); });
      pets.forEach((p, k) => { if (p) petStart[k].push(p.h.p.slice()); });
      F.party.forEach((_, ci) => startDist[ci].push(hp[ci].p.slice()));
      F.party.forEach((_, ci) => { if (wardMax[ci]) wardStart[ci].push(ward[ci]); });
      // A weighted day stops at this fight: its start is what the fights before it left. Those lose in proportion to their XP.
      if (F.shape && f === F.shape.pos) break;
      const lossK = F.shape ? F.shape.xp[f] / F.shape.xp[F.shape.pos] : 1, end = ends && ends[f];
      if (end) F.party.forEach((_, ci) => { hp[ci].p = end.hp[ci].slice(); });
      else F.party.forEach((_, ci) => applyLoss(hp[ci], lossK === 1 ? loss[ci] : scaleLoss(loss[ci], lossK)));
      pets.forEach((p, k) => {
        if (!p) return;
        if (end && end.bodyHp[k]) p.h.p = end.bodyHp[k].slice(); else applyLoss(p.h, lossK === 1 ? p.loss : scaleLoss(p.loss, lossK));
        if (F.bodies[k].def.undead) return;   // undead destroyed stay destroyed unless re-raised (churn, below)
        const gone = p.h.p[0]; p.h.p[0] = 0; p.h.p[HP_STEPS] += gone;
      });
      // Churn (package 10, Adam, 23 Nov: "Build churn"): between fights, the caster re-raises its destroyed undead (a minute's cast,
      // corpses taken as there) from its slots left, lowest level first, while the creatures a slot brings back are worth more over
      // the rest of the day than the slot (the morning rule: their damage a round × rounds × fights left × undead.upShare). The slots
      // are charged like the slots spent healing between fights (drain). Damaged ones aren't healed.
      if (f < fights - 1) F.party.forEach((c, ci) => {
        const plan = (F.undeadPlan || [])[ci];
        if (!plan) return;
        const mine = pets.map((p, k) => (p && F.bodies[k].def.undead && F.bodies[k].owner === ci ? k : -1)).filter(k => k >= 0);
        let gone = mine.reduce((s, k) => s + pets[k].h.p[0], 0);
        const fightsLeft = fights - f - 1;
        for (const L of Object.keys(slotLeft[ci]).map(Number).filter(x => x >= plan.minSlot).sort((a, b) => a - b)) {
          while (gone > 0.05 && slotLeft[ci][L] >= 1 - 1e-9) {
            const back = Math.min(plan.perSlot[L] || 0, gone), worth = back * plan.perRound * F.R * fightsLeft * A.undead.value.upShare;
            if (!(back > 1e-9) || !(worth > (plan.refValue[L] || 0))) break;
            slotLeft[ci][L] -= 1;
            drain[ci].slots[L] = (drain[ci].slots[L] || 0) + 1;
            drain[ci].cost += plan.refValue[L] || 0;
            const q = back / gone;
            for (const k of mine) { const m = pets[k].h.p[0] * q; pets[k].h.p[0] -= m; pets[k].h.p[HP_STEPS] += m; }
            out.undeadRaised = (out.undeadRaised || 0) + back;
            gone -= back;
          }
        }
      });
      F.party.forEach((_, ci) => {
        if (!wardMax[ci]) return;
        ward[ci] = Math.max(0, ward[ci] - wardLoss[ci] * lossK);
        if (f >= fights - 1 || ward[ci] >= wardMax[ci] / 2) return;
        const L = Object.keys(slotLeft[ci]).map(Number).filter(x => slotLeft[ci][x] >= 1 - 1e-9).sort((a, b) => a - b)[0];
        if (!L) return;
        const useful = Math.min(2 * L, wardMax[ci] - ward[ci]), cost = F.slotValue(ci, L);
        // AG5: by the same down risk as a slot heal (the ward counts as HP), not the slot's worth to the damage plan.
        const r0 = riskOf(ci, f, ward[ci]);
        if (!(r0 > D.riskLimit) || r0 - riskOf(ci, f, ward[ci] + useful) < D.minCut) return;
        slotLeft[ci][L] -= 1; drain[ci].slots[L] = (drain[ci].slots[L] || 0) + 1; drain[ci].cost += cost;
        ward[ci] += useful; out.wardTopUps = (out.wardTopUps || 0) + 1;
      });
      if (f === fights - 1) break;   // a long rest follows the last fight
      // A character down at the end of a fight is stabilised and comes round at 1 HP.
      F.party.forEach((_, ci) => {
        const h = hp[ci], down = h.p[0];
        out.downAfter[ci].push(down);
        if (down > 0) { h.p[0] = 0; putAt(h.p, 1 / (h.max / HP_STEPS), down); }
      });
      if (restAfter.has(f)) {
        // Before the short rest: spend what it gives back (leftover pact slots, Second Wind, Channel
        // Divinity), on the most injured. Leftover = what the fights since the last rest didn't use.
        const seg = Array.from({ length: perRest(f) }, (_, i) => f - i).filter(x => x >= 0);
        F.party.forEach((c, ci) => {
          for (const rh of c.restHeals) {
            if (rh.slots) {
              const sp = SIM.SPELLS[rh.spell], plan = F.baseFirst(ci).spendByFight;
              if (!sp || !F.allowed[ci].includes(rh.spell)) continue;
              for (const [key, pool] of Object.entries(c.pools)) {
                const m = new RegExp(`^${rh.slots}(\\d)$`).exec(key);
                if (!m || Number(m[1]) < sp.level) continue;
                const left = Math.max(0, pool.max - seg.reduce((s, x) => s + ((plan[x] || {})[key] || 0), 0));
                give(ci, rh.name, healSpellAmount(F, ci, sp, Number(m[1])), left, false);
              }
            } else if (rh.heal) {
              const h = F.heals[ci].find(x => x.id === rh.heal);
              if (h) give(ci, rh.name, h.amount, Math.min(h.shortRest, perRest(f) * (S.healLeft[ci][h.id] || 0)), h.targets === "self");
            } else if (rh.rescue) {
              const r = F.rescues[ci].find(x => x.id === rh.rescue);
              // A resource's rescue (Channel Divinity): one use comes back on the rest, so one left over goes here.
              if (r) give(ci, rh.name, rh.amount, r.resource ? Math.min(1, perRest(f) * (S.res[ci][r.resource] || 0)) : Math.min(r.shortRest, perRest(f) * (S.resc[ci][r.id] || 0)), false);
            }
          }
        });
        morningHeals();   // AG14: before the Hit Dice
        // The short rest: Hit Dice.
        F.party.forEach((c, ci) => {
          const r = spendHitDice(hp[ci], dice[ci], c.con + F.party.reduce((s, x) => s + x.hitDieBonus, 0) + (c.ownHitDieBonus || 0), c.maxHitDice);
          out.hitDice[ci] += r.dice; out.hitDiceHealed[ci] += r.healed;
          record("Hit Dice", null, ci, r.healed);
        });
      }
      // AG14: without a rest, the morning-made heals first (on a rest they came before the Hit Dice); then Battle Medic (AG15).
      if (!restAfter.has(f)) morningHeals();
      battleMedic();
      // The spare pools (Lay on Hands left from the fights' shares, Iron Stomach, Decanting) for anyone below the threshold, only
      // what brings them up to it.
      for (let guard = 0; guard < 200; guard++) {
        const low = all.filter(k => hpMean(hp[k]) < threshold[k] - 0.5);
        if (!low.length) break;
        const t = pick(low), need = threshold[t] - hpMean(hp[t]);
        const pool = F.heals.flatMap((list, ci) => list.filter(h => h.pool && !h.morning && (h.targets !== "self" || ci === t) && poolLeft[ci][h.id] >= 0.5).map(h => ({ ci, h }))).sort((x, y) => byInit(x.ci, y.ci))[0];
        if (!pool) break;
        const amount = Math.min(poolLeft[pool.ci][pool.h.id], Math.max(1, need));
        poolLeft[pool.ci][pool.h.id] -= amount;
        drain[pool.ci].pools[pool.h.id] = (drain[pool.ci].pools[pool.h.id] || 0) + amount;
        record(pool.h.name, pool.ci, t, healHp(hp[t], amount, 1));
      }
      // AG1-AG3: slots heal by down risk. Anyone whose chance of being down by the end of the next fight is above D.riskLimit is
      // healed, the most at risk first, one slot at a time, while a heal cuts the chances by at least D.minCut (a party heal: its
      // cuts added; Life Transference: less the rise in its caster's). Of the heals that do, the one whose slot is worth least to
      // its caster per point cut (the slots a caster's support needs at their support worth). Below the limit the slots stay for
      // damage. Before (dayHealing to 12 Dec 2026): a slot healed only when the HP were worth more than the slot to the caster's
      // damage plan, a knife edge that one DEX point flipped for the whole day.
      for (let guard = 0; guard < 200; guard++) {
        const risk = all.map(k => riskOf(k, f));
        const atRisk = all.filter(k => risk[k] > D.riskLimit).sort((a, b) => risk[b] - risk[a] || byInit(a, b));
        if (!atRisk.length) break;
        let best = null;
        for (const t of atRisk) {
          all.slice().sort(byInit).forEach(ci => { const ids = healSpells[ci];
            for (const id of ids) {
              const sp = SIM.SPELLS[id];
              const L = Object.keys(slotLeft[ci]).map(Number).filter(x => x >= sp.level && slotLeft[ci][x] >= 1 - 1e-9).sort((a, b) => a - b)[0];
              if (!L) continue;
              const amount = healSpellAmount(F, ci, sp, L), cost = F.slotValue(ci, L);
              // heal.selfCost (Life Transference; package AF): never on the caster itself, not when it can't spare the HP, and its own
              // risk's rise counts against the cut.
              const self = selfCostOf(sp, L);
              if (self && (t === ci || hpMean(hp[ci]) <= self + 1)) continue;
              const slotsLeft = Object.values(slotLeft[ci]).reduce((s2, v) => s2 + v, 0);
              const worth = F.cfg.healReserve === false || slotsLeft - 1 < supportReserve[ci] - 1e-9 ? Math.max(cost, supportPerSlot[ci]) : cost;
              const reach = sp.targets === "party" ? [t].concat(atRisk.filter(k => k !== t)).slice(0, sp.maxTargets || 6) : [t];
              let cut = reach.reduce((s2, k) => s2 + Math.max(0, risk[k] - riskOf(k, f, amount)), 0);
              if (self) { const h = { max: hp[ci].max, p: hp[ci].p.slice(), temp: 0 }; takeDamage(h, self, 0, null); const keep = hp[ci]; hp[ci] = h; cut -= Math.max(0, riskOf(ci, f) - risk[ci]); hp[ci] = keep; }
              if (cut < D.minCut) continue;
              if (!best || worth / cut < best.worth / best.cut) best = { ci, sp, L, amount, cost, worth, reach, cut, self };
            }
          });
          if (best) break;   // the most at risk that a heal helps enough
        }
        // None cuts a risk enough: note whether slots were there but kept for the fights.
        if (!best) { out.heldBack = out.heldBack || healSpells.some((ids, ci) => ids.length && Object.values(slotLeft[ci]).some(v => v >= 1 - 1e-9)); break; }
        slotLeft[best.ci][best.L] -= 1;
        drain[best.ci].slots[best.L] = (drain[best.ci].slots[best.L] || 0) + 1;
        drain[best.ci].cost += best.cost;   // its damage-plan part comes off the caster's damage in pass 2
        if (best.self) takeDamage(hp[best.ci], best.self, 0, null);
        const cast = out.slotHeals.length ? out.slotHeals[out.slotHeals.length - 1].cast + 1 : 0;   // one cast (a party heal: one entry a target)
        for (const k of best.reach) {
          const got = healHp(hp[k], best.amount, 1);
          out.slotHeals.push({ cast, ci: best.ci, t: k, L: best.L, amount: best.amount, healed: got, worth: best.worth, cut: best.cut });
          record(best.sp.name, best.ci, k, got);
        }
      }
    }
    // Pass 2 starts from the average of the day's six starting HPs (and pets' likewise).
    const avg = list => list[0].map((_, j) => list.reduce((s, p) => s + p[j], 0) / list.length);
    const startOf = list => (F.shape ? list[list.length - 1] : avg(list));
    const wardOf = list => (!list.length ? 0 : F.shape ? list[list.length - 1] : list.reduce((s, x) => s + x, 0) / list.length);
    // Exhaustion (Will to Survive, Import P 3f-3): the played day's last fight's; otherwise this fight's levels times the fights before it
    // (the average start: half the day's earlier fights; the day's own shape: all of them), at most the day's two uses.
    const exPer = S.exhaust || F.party.map(() => 0), endEx = ends && ends.length ? ends[ends.length - 1].exhaust : null;
    const exhaust = F.party.map((c, ci) => Math.min(c.willToSurvive || 0, endEx ? endEx[ci] || 0 : (exPer[ci] || 0) * (F.shape ? Math.max(0, F.shape.pos) : (fights - 1) / 2)));
    out.start = { hp: startDist.map(startOf), bodyHp: pets.map((p, k) => (p ? startOf(petStart[k]) : null)), drain, ward: wardStart.map(wardOf), exhaust };
    out.petStartShare = petStart.map((list, k) => list.map(p => p.reduce((s, x, j) => s + x * j, 0) / HP_STEPS));
    out.drain = drain;
    out.slotCost = drain.reduce((s, d) => s + d.cost, 0);
    return out;
  }

  // A character's limited features other than spell slots and free casts: [{ id, name, day, used }] for this fight.
  // day: uses for the whole day; used: spent in this fight (the plan's, plus what the fight's choices took from its share).
  function featuresUsed(F, S, ci, p) {
    const out = [], seen = new Set(), n = F.fights;
    const add = (id, name, day, used) => { if (day > 1e-9 && !seen.has(id)) { seen.add(id); out.push({ id, name, day, used: Math.max(0, used) }); } };
    for (const [k, pool] of Object.entries(p.pools || {})) {
      // Not slots, and not free casts of a spell: free:<spell>, or a pool that says so (Paladin's Smite, Favored Enemy).
      if (/^(slot|pact|extra)\d$/.test(k) || k.startsWith("free:") || /\(free /.test(pool.label || "")) continue;
      const share = F.resPerFight[ci][k] || 0, r = pool.refresh;
      const day = F.cfg.mode === "nova" ? share : r === "short" ? pool.max * (F.rests + 1) : typeof r === "number" ? pool.max + r * F.rests
        : r && typeof r === "object" ? pool.max + (r.short || 0) * Math.min(r.times || 1, F.rests) : pool.max;
      // given: the fight's share handed out before it starts (Bardic Inspiration dice the allies hold).
      const given = Math.max(0, day / n - share);
      add(k, pool.label || k, day, ((p.spend || {})[k] || 0) + (share - (S.res[ci][k] || 0)) + given);
    }
    for (const h of F.heals[ci]) add(h.id, h.name, h.perFight * n, h.perFight - (S.healLeft[ci][h.id] || 0));
    // Rescues with uses of their own: not those with no limit (999: Sentinel, Uncanny Dodge), spells (paid in slots, or a
    // free Seat / Arma cast), a once-a-fight one (Boon of Fate), or a die an ally gave (counted on the Bard).
    const spell = r => r.slot || SIM.SPELLS[r.id] || SIM.SPELLS[String(r.id).replace(/Free$/, "")];
    for (const r of F.rescues[ci]) if (r.perFight !== null && !r.oncePerFight && r.from === undefined && !(r.uses >= 999) && !spell(r)) add(r.id, r.name, r.perFight * n, r.perFight - (S.resc[ci][r.id] || 0));
    for (const [k, left] of Object.entries(S.helpLeft[ci] || {})) { const h = F.helps[ci].find(x => x.id === k); if (h) add(k, h.name, h.perFight * n, h.perFight - left); }
    return out;
  }

  // This part's names, for the others.
  Object.assign(E, {
    lossOf, applyLoss, spendHitDice, maxDice, healSpellAmount, healSpellMaxExtra, supportWorth, scaleLoss, dayModel, featuresUsed
  });
})();
