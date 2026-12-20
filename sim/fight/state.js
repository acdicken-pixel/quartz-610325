// The fight engine: the fight's state (copied for each option a caster considers), effects on creatures and on allies.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.SIM._fight.
(function () {
  "use strict";
  const E = window.SIM._fight = window.SIM._fight || { link: [] };
  // From the parts before this one.
  const {
    SIM, weights
  } = E;
  // From the parts after this one: functions, bound once every part has loaded (the last file runs E.link).
  let dmg, freshHp, transformOn;
  E.link.push(() => { ({
    dmg, freshHp, transformOn
  } = E); });

  // ---------- fight state (copied for each option a caster considers) ----------
  function initState(F) {
    return {
      r: 1, ti: 0, roundStarted: false, done: false, clearTime: Infinity,
      // Creature spellcasting: each creature's chance of still having Counterspell, Dispel Magic and
      // Shield this fight (the share of its kind that cast them, once a fight each), the share of its
      // reaction used this round, and the chance its Shield is up.
      creatures: F.creatures.map(e => {
        const sc = F.creatureSpells ? F.profs[e.gk].spellcasting || {} : {};
        return { hp: e.maxHp, alive: true, sap: 0, prone: 0, spite: 0, lr: e.lr, fx: [],
          counter: sc.counterspell || 0, dispel: sc.dispelMagic || 0, shield: sc.shield || 0, react: 0, shieldUp: 0 };
      }),
      pool: F.totalHp,
      conc: F.party.map(() => 1),
      reckless: F.party.map(c => (c.recklessChoice ? 1 : 0)),   // chance Reckless Attack is in use (templates)
      // The Ready action (import package B1): the chance it's in use this turn (never with no ally to trigger it), and the reaction its last
      // turn's readied attack holds (spent from an ally's turn to its next turn: taken off the next round's reaction).
      ready: F.party.map(c => (c.readyChoice && F.party.length > 1 ? 1 : 0)), readyHeld: F.party.map(() => 0),
      concOwner: F.party.map(() => null),   // spell id while concentrating on a cast spell
      absorbRider: F.party.map(() => 0),   // Absorb Elements' 1d6 waiting for the holder's next melee hit (block 6)
      budget: F.slotsPerFight.map(b => Object.assign({}, b)),
      res: F.resPerFight.map(b => Object.assign({}, b)),   // other resources (Arma casts, superiority dice)
      // Seat spells: one free cast a day, so this fight's share of it.
      seat: F.party.map(c => Object.fromEntries(c.seatSpells.map(id => [id, ((c.seatUses[id] || 1) + ((c.seatRest || {})[id] || 0) * (F.rests || 0)) / F.fights]))),
      // Rescue uses left this fight (block 3); resource-based ones use res instead.
      resc: F.rescues.map(list => Object.fromEntries(list.filter(r => r.perFight !== null).map(r => [r.id, r.perFight]))),
      rescueUsed: {},                        // "holder|name|on|use" -> uses in the window
      // Block 5: what the slots the simulator's choices took were worth to their owners' damage
      // plans (enemy HP), counted against those choices in score().
      // Spells cast each morning (Aid, Death Ward; package 2): this fight's share of their slots' worth.
      // Motivational Speech (package 5): its slot before this fight, in the share of fights it's cast (speechBy.share).
      slotCost: F.morning.reduce((s, m) => s + F.slotValue(m.ci, m.slot) / F.fights, 0) + speechCost(F, -1),
      slotCostBy: F.party.map((_, ci) => F.morning.filter(m => m.ci === ci).reduce((s, m) => s + F.slotValue(ci, m.slot) / F.fights, 0) + speechCost(F, ci)),
      wardLeft: F.party.map((_, ci) => (F.wards.includes(ci) ? 1 / F.fights : 0)),   // Death Ward: this fight's share of its one use
      healCost: 0,   // HP healed from pools that would heal between fights anyway (heals' laterWorth), charged in score()
      // Block 4: Mirror Image (chance of 0..3 duplicates left), Help uses left, and a Help waiting
      // on an ally's next attack ({ a, name, spite }).
      mirror: F.party.map(() => null),
      // Keyed by pool: Help options sharing one (Fey Gift's Spite and Hospitality) share its uses.
      helpLeft: F.helps.map(list => Object.fromEntries(list.filter(h => !h.pool).map(h => [h.id, h.perFight]))),
      helped: F.party.map(() => null),
      // Motivational Speech (package 5): an Advantaged attack waiting for after the hit that takes its temporary HP.
      speechAdv: F.party.map((_, k) => (F.speech ? F.speech[k] : 0) * (F.speechHitP || 0)),
      cast: F.party.map(() => []),          // spells and concentration effects used this fight
      allyFx: (F.preFightFx || []).map(x => Object.assign({}, x, { targets: x.targets.slice() })),   // { ci, spell, targets: [ci], p }; Death Armor's from before the fight
      // Block 7: each character's HP distribution (with its temporary HP), HP lost and healed so far,
      // Arma spells' free cast (this fight's share, then slots), heals left this fight, Relentless
      // Rage's save DC, and how much of the temporary HP is Armor of Agathys.
      hp: F.party.map((c, ci) => Object.assign(F.startHp && F.startHp[ci] ? { max: F.maxHp[ci], p: F.startHp[ci].slice(), temp: F.startTemp[ci] } : freshHp(F.maxHp[ci], F.startTemp[ci]), { ward: (F.startWard || [])[ci] || 0, by: Object.assign({}, (F.startTempBy || [])[ci] || {}) })),
      lost: F.party.map(() => 0), healed: F.party.map(() => 0),
      arma: F.party.map(c => Object.fromEntries(c.armaSpells.map(id => [id, (c.signatureSpells.includes(id) ? F.rests + 1 : c.armaUses[id] || 1) / F.fights]))),
      healLeft: F.heals.map(list => Object.fromEntries(list.map(h => [h.id, h.perFight]))),
      relentlessDC: F.party.map(() => 10),
      exhaust: F.party.map((_, ci) => (F.startExhaust || [])[ci] || 0),   // Will to Survive's Exhaustion from the day's earlier fights (Import P 3f-3)
      undying: F.party.map(c => (c.relentless && c.relentless.uses !== undefined ? c.relentless.uses / F.fights : 0)),   // Undying Sentinel
      dropHeal: F.party.map(c => (c.dropHeal ? (F.rests + 1) / F.fights : 0)),   // once per rest: Siphon Life
      agathys: F.party.map(() => null),     // { temp, dmg }: Armor of Agathys temp HP and its cold damage
      // Block 9: conditions on each character: { condition: { p, keep } } (keep: the chance it's still
      // on after the character's next turn).
      cond: F.party.map(() => ({})),
      // Block 8: each body's HP distribution (given it's out), the chance a pet is out (summoned
      // before the fight or during it), its free summons left this fight, and a construct's material.
      bodyHp: F.bodies.map((b, k) => (F.startBodyHp && F.startBodyHp[k] ? { max: b.hp, p: F.startBodyHp[k].slice(), temp: 0 } : freshHp(b.hp))),
      bodyIn: F.bodies.map(b => b.startIn),
      bodyFree: F.bodies.map(b => ((b.def.summon || {}).freePerDay ? (b.def.summon.freePerDay) / F.fights : 0)),
      material: F.bodies.map(() => null),
      clayUsed: F.bodies.map(() => false),
      takenTotal: F.party.map(() => 0),
      rd: null,
      enemyHpByRound: [],
      decisions: [],
    };
  }
  // Deep copy for playing out an option (the state holds only plain data).
  // Motivational Speech's slots before this fight (package 5), at their worth to the caster; ci -1: whoever cast it.
  // Spells cast before the fight (Motivational Speech, Death Armor; F.preFight): their slots at their worth to the caster; ci -1: every caster.
  const speechCost = (F, ci) => (F.preFight || []).filter(x => ci < 0 || x.ci === ci)
    .reduce((s, x) => s + x.parts.reduce((t, y) => t + y.share * F.slotValue(x.ci, y.slot), 0), 0);
  // Exactly what the JSON round trip it replaced gave (4 Dec 2026, speed only: it was a seventh of a fight's time): plain
  // objects and arrays copied; Infinity kept; NaN and -Infinity become null, -0 becomes 0; undefined and functions dropped
  // from objects and null in arrays; a Set or Map becomes {}; the text "__inf" becomes Infinity.
  function jsonCopy(v) {
    if (v === null) return null;
    switch (typeof v) {
      case "number": return v === Infinity ? Infinity : Number.isFinite(v) ? (v === 0 ? 0 : v) : null;
      case "string": return v === "__inf" ? Infinity : v;
      case "boolean": return v;
      case "object": {
        if (Array.isArray(v)) {
          const out = new Array(v.length);
          for (let i = 0; i < v.length; i++) { const x = v[i], t = typeof x; out[i] = x === undefined || t === "function" || t === "symbol" ? null : jsonCopy(x); }
          return out;
        }
        if (typeof v.toJSON === "function") return jsonCopy(v.toJSON());
        const out = {};
        for (const k of Object.keys(v)) { const x = v[k], t = typeof x; if (x === undefined || t === "function" || t === "symbol") continue; out[k] = jsonCopy(x); }
        return out;
      }
      default: return undefined;
    }
  }
  const clone = S => jsonCopy(S);

  const hpLeft = (F, S) => (F.cfg.kill === "pooled" ? Math.max(0, S.pool) : S.creatures.reduce((s, e) => s + (e.alive ? e.hp : 0), 0));
  const standing = (F, S) => (F.cfg.kill === "pooled" ? F.creatures.length * Math.max(0, S.pool) / F.totalHp : S.creatures.filter(e => e.alive).length);
  const alive = (F, S, i) => (F.cfg.kill === "pooled" ? S.pool > 1e-9 : S.creatures[i].alive);
  // Chance character ci is using Reckless Attack this round: always for a hand-written build that has
  // it (Jarrod), the turn's choice for a class template (S.reckless, reset to on at each of its turns).
  const recklessP = (F, S, ci) => (F.party[ci].recklessChoice ? S.reckless[ci] : 1);
  // Chance party member ci is still standing (block 7).
  const standingP = (F, S, ci) => (F.on ? 1 - S.hp[ci].p[0] : 1);
  // Chance a standing character is Bloodied (at or below half its HP), from its HP spread. Temporary HP don't count.
  const bloodiedP = (S, ci) => { const p = S.hp[ci].p, up = 1 - p[0]; return up > 1e-9 ? p.slice(1, Math.floor((p.length - 1) / 2) + 1).reduce((s, x) => s + x, 0) / up : 0; };
  // Block 8: a body's chance of being there to fight now. A pet: out (summoned) × not destroyed.
  // A summon: cast by now in the owner's plan × the owner's concentration × not destroyed.
  const bodyPresent = (F, S, k) => {
    const b = F.bodies[k];
    // A summon ends when its owner concentrates on a spell it chose instead (Hypnotic Pattern).
    // noConc (Create Thrall, Dragon Companion): not tied to its owner's concentration.
    if (b.def.whileBuff && b.def.noConc) return F.castBy(k, S.r);
    return b.def.whileBuff ? (S.concOwner[b.owner] ? 0 : F.castBy(k, S.r) * S.conc[b.owner]) : S.bodyIn[k];
  };
  const bodyUp = (F, S, k) => bodyPresent(F, S, k) * (1 - S.bodyHp[k].p[0]);
  // Targeting over the party and its bodies (indexes: party first, then bodies), with downed
  // characters and absent or destroyed bodies left out: their share goes to the rest, evenly.
  function liveWeights(F, S, d, i) {
    const all = F.party.concat(F.bodies);
    const w = weights(all, d.role, d.roleIndex, F.cfg.targeting, F.cfg);
    if (!F.on) return w;
    const up = all.map((_, k) => (k < F.party.length ? standingP(F, S, k) : bodyUp(F, S, k - F.party.length))), totalUp = up.reduce((s, x) => s + x, 0);
    const freed = w.reduce((s, x, k) => s + x * (1 - up[k]), 0);
    let out = w.map((x, k) => x * up[k] + (totalUp > 1e-9 ? freed * up[k] / totalUp : 0));
    // Package AP23 (Q26, 20 Dec 2026): flyOut (Investiture of Wind): a party member flying out of reach can't be attacked by a melee creature
    // (not artillery); that share of its attacks goes to the others, as they're aimed (the charmer rule's way).
    if (F.cfg.controlAP23 !== false && i !== undefined && F.creatures[i] && F.creatures[i].role !== "artillery" && S.allyFx.some(x => ((SIM.SPELLS[x.spell] || {}).allyEffect || {}).flyOut)) {
      const fly = out.map((_, k) => (k < F.party.length ? 1 - S.allyFx.reduce((q, x) => (x.targets.includes(k) && ((SIM.SPELLS[x.spell] || {}).allyEffect || {}).flyOut ? q * (1 - allyUp(S, x)) : q), 1) : 0));
      const mv = out.reduce((s, x, k) => s + x * fly[k], 0), rs = out.reduce((s, x, k) => s + x * (1 - fly[k]), 0);
      if (mv > 1e-12 && rs > 1e-9) out = out.map((x, k) => x * (1 - fly[k]) + mv * x * (1 - fly[k]) / rs);
    }
    // Package AP (AP25, 19 Dec 2026; Adam: "O1 built as O3"): a creature Charmed by a party member (effect flag charmer: Order's Demand)
    // can't attack it or target it with damaging effects; that share of its attacks goes to the others, as they're aimed.
    if (i === undefined || !S.creatures[i] || !S.creatures[i].fx.some(x => x.flags && x.flags.charmer)) return out;
    const charm = out.map((_, k) => (k < F.party.length ? 1 - S.creatures[i].fx.reduce((q, x) => (x.flags && x.flags.charmer && x.ci === k ? q * (1 - x.p * (x.conc ? S.conc[x.ci] : 1)) : q), 1) : 0));
    const moved = out.reduce((s, x, k) => s + x * charm[k], 0), rest = out.reduce((s, x, k) => s + x * (1 - charm[k]), 0);
    return out.map((x, k) => x * (1 - charm[k]) + (rest > 1e-9 ? moved * x * (1 - charm[k]) / rest : 0));
  }

  // Combined chance of each spell effect on a creature (independent effects). forCi: the character
  // attacking it; an effect whose Advantage that character's own pricing already counts
  // (selfPriced: the plan's Shining Smite) doesn't give it to them again.
  //   attackMod / saveMod (block 4): the expected penalty on its attack rolls / saves (Bane 1d4,
  //   Synaptic Static 1d6 on attacks): chance × size, different spells adding up.
  function fxOf(F, S, i, forCi) {
    const out = { loseTurn: 0, loseTurnEOD: 0, incap: 0, advAll: 0, critMelee: 0, slowed: 0, attackDis: 0, silenced: 0, restrained: 0, halfDmg: 0, failStrDex: 0, disDex: 0 };
    const keep = {};
    for (const k in out) keep[k] = 1;
    let attackMod = 0, saveMod = 0, dmgMinus = 0, acMod = 0;
    const attackMods = {};   // by spell name, for the defence table
    for (const x of S.creatures[i].fx) {
      const p = x.p * (x.conc ? S.conc[x.ci] : 1);
      // dance (Otto's, package AP, AP26): a dancer that can reach someone attacks at Disadvantage; one that can't loses its turn (on the save).
      // Artillery shoots from where it dances; a melee creature reaches someone half the time (no positions).
      // pin (Web, Entangle; AP15): Restrained, a melee creature away from the party spends its turn on the escape (half its turns; no positions).
      const away = F.creatures[i].role === "artillery" ? 0 : 0.5;
      const fl = x.flags && x.flags.dance ? Object.assign({}, x.flags, { loseTurn: away, attackDis: true })
        : x.flags && x.flags.pin && F.cfg.controlAP !== false ? Object.assign({}, x.flags, { loseTurn: away, notIncap: true })
        // oneOf (Abjure Foes, AP20): only one of its move, action or Bonus Action: away from the party it moves and can't attack; next to it, its
        // Bonus Action's share (the flag's own loseTurn).
        : x.flags && x.flags.oneOf && F.cfg.controlAP !== false ? Object.assign({}, x.flags, { loseTurn: away + (1 - away) * (Number(x.flags.loseTurn) || 0), notIncap: true }) : x.flags;
      // A flag may be a share (Confusion: loses its turn about 70% of the time).
      const set = (k, on) => { if (on) keep[k] *= 1 - p * (typeof on === "number" ? on : 1); };
      set("loseTurn", fl.loseTurn);
      // Only effects that end on this creature's own damage are worth aiming around (not Calm Emotions').
      set("loseTurnEOD", fl.loseTurn && x.endsOnDamage === true);
      // Package AO (AO9, 19 Dec 2026): Incapacitated, no reactions either. A lost turn that isn't (notIncap: Fear's Dash away, Stinking
      // Cloud's action and Bonus Action) leaves its reactions (Counterspell, Shield).
      set("incap", fl.loseTurn && !fl.notIncap);
      // advOwner: Advantage for the effect's owner only (Grappler).
      // advFor (Darkness, package 9): Advantage for one party member only, the one who sees in the darkness.
      set("advAll", (fl.advAll || (x.sleep && x.stage === 2) || (fl.advOwner && x.ci === forCi) || (fl.advFor !== undefined && fl.advFor === forCi)) && !(x.selfPriced && x.ci === forCi));
      set("critMelee", fl.critMelee || (x.sleep && x.stage === 2));
      set("slowed", fl.slowed);
      // Package AO (AO1, 19 Dec 2026; Adam: "AO1 is good"): one save, one effect. Its Disadvantage counts only where the creature still
      // acts: the lost turns lie within the Disadvantage ones, so on its acting share it's p (dis − lost) / (1 − p lost). Fear and Stinking
      // Cloud (both flags from the same failed save): none; Abjure Foes (1.2% of a turn lost): nearly all. Before, the creatures that saved
      // were attacking at Disadvantage too.
      if (fl.attackDis) { const sh = f => (f === true ? 1 : Number(f) || 0), lt = sh(fl.loseTurn), ad = sh(fl.attackDis); keep.attackDis *= 1 - (lt >= 1 ? 0 : p * Math.max(0, ad - lt) / Math.max(1e-9, 1 - p * lt)); }
      set("silenced", fl.silenced);   // in the party's Silence: no verbal spells
      set("restrained", fl.restrained);   // Restrained (Web, Entangle, Grappler...): Frostbite (Import P 3f-3)
      set("halfDmg", fl.halfDmg);   // package AP (AP10): its weapon attacks deal half (Enfeebling Arrow)
      // Package AP (AP16): Paralyzed, Stunned, Unconscious, Petrified fail STR and DEX saves; Restrained has Disadvantage on DEX saves.
      const cs = x.conds || [];
      set("failStrDex", cs.some(c => c === "paralyzed" || c === "stunned" || c === "unconscious" || c === "petrified") || (x.sleep && x.stage === 2));
      set("disDex", cs.includes("restrained") || fl.restrained);
      attackMod += p * (fl.attackMod || 0);
      saveMod += p * (fl.saveMod || 0);
      dmgMinus += p * (fl.dmgMinus || 0);   // off each of its damage rolls (Grave Ground, package 7)
      acMod += p * (fl.acMod || 0);   // − to its AC for the party's attacks (Shattering Star, Import P 3f-5 fixes)
      if (fl.attackMod) { const n = x.name || (SIM.SPELLS[x.spell] || {}).name || x.spell; attackMods[n] = (attackMods[n] || 0) + p * fl.attackMod; }
    }
    for (const k in out) out[k] = 1 - keep[k];
    out.attackMod = attackMod; out.saveMod = saveMod; out.dmgMinus = dmgMinus; out.acMod = acMod;
    out.attackMods = Object.entries(attackMods).map(([name, mod]) => ({ name, mod }));
    return out;
  }
  // Package AP (AP16): a save's odds on a held creature: a STR or DEX save fails outright while Paralyzed, Stunned, Unconscious or
  // Petrified; a DEX save at Disadvantage while Restrained (it fails unless both rolls succeed). Odds as spellOdds / effectOdds give them.
  function heldOdds(F, odds, save, fx) {
    if (F.cfg.controlAP === false || !fx || (save !== "str" && save !== "dex") || !(odds && typeof odds.pf === "number")) return odds;
    let pf = odds.pf;
    if (save === "dex" && fx.disDex > 0) pf = fx.disDex * (1 - (1 - pf) * (1 - pf)) + (1 - fx.disDex) * pf;
    if (fx.failStrDex > 0) pf = fx.failStrDex + (1 - fx.failStrDex) * pf;
    return pf === odds.pf ? odds : Object.assign({}, odds, { pf, p: odds.p !== undefined && odds.pf > 0 ? odds.p * pf / odds.pf : odds.p });
  }
  function fxAvg(F, S, forCi) {   // pooled model: averaged over the creatures
    const sum = { loseTurn: 0, loseTurnEOD: 0, incap: 0, halfDmg: 0, failStrDex: 0, disDex: 0, advAll: 0, critMelee: 0, slowed: 0, attackDis: 0, silenced: 0, restrained: 0, attackMod: 0, saveMod: 0, dmgMinus: 0 };
    F.creatures.forEach((_, i) => { const f = fxOf(F, S, i, forCi); for (const k in sum) sum[k] += f[k] / F.creatures.length; });
    sum.attackMods = [];
    return sum;
  }

  // Effect keys from the class templates (Phase B), with the caster's vars:
  //   saveDis     its saves have Disadvantage, taken as −4 (saveMod)
  //   othersDis   its attacks on anyone but the effect's owner have Disadvantage; othersHalf: and deal half
  //               (Ancestral Protectors, Lion, Panache)
  //   nextHit     damage (a "{...}" template or dice) added to the next hit anyone lands on it, then it ends
  //   concDis     Disadvantage on its CON saves to keep concentration (Buzzing Bee)
  //   noReact     it can't take reactions while the effect lasts (Holy Word: its Shield and Counterspell)
  //   ownerAc     + AC for the effect's owner while it holds on a living creature (Infernal Challenge)
  function extraFlags(ef, vars) {
    const out = {};
    // attackMod / saveMod may be "{...}" templates or dice on the caster's vars (Unsettling Words: its Bardic die).
    // dmgMinus too (Demoralizing Shout's die by Fighter level, Import P 3f-3).
    for (const k of ["attackMod", "saveMod", "dmgMinus"]) if (typeof ef[k] === "string") out[k] = (m => m.dice + m.flat)(DPR.damageMeans(String(DPR.fill(ef[k], vars))));
    if (ef.saveDis) out.saveMod = (out.saveMod !== undefined ? out.saveMod : ef.saveMod || 0) + 4;
    if (ef.othersDis) { out.othersDis = true; out.othersHalf = !!ef.othersHalf; }
    if (ef.advOwner) out.advOwner = true;
    if (ef.ownerAc) out.ownerAc = ef.ownerAc;
    if (ef.noReact) out.noReact = true;
    if (ef.concDis) out.concDis = true;
    if (ef.nextHit) out.nextHit = (m => m.dice + m.flat)(DPR.damageMeans(String(DPR.fill(ef.nextHit, vars))));
    return out;
  }
  // Put an on-hit / on-failed-save effect on creature i with chance p (from character ci).
  //   prone: until it stands at the start of its turn; advAll / restrained / poisoned: an effect
  //   entry, tied to the caster's concentration or ending on a repeat save as the spec says.
  // Prone with who knocked it down (package X, X2: e.proneBy { ci: { p, name } }, for crediting the party's Advantage on it).
  function addProne(e, p, ci, name) {
    if (!(p > 0)) return;
    e.prone = 1 - (1 - e.prone) * (1 - p);
    if (ci === undefined || ci === null) return;
    const by = e.proneBy || (e.proneBy = {}), had = by[ci];
    by[ci] = { p: 1 - (1 - (had ? had.p : 0)) * (1 - p), name: had && had.name !== name ? `${had.name}, ${name}` : name };
  }
  function applyEffect(F, S, i, spec, p, ci, gk, selfPriced) {
    if (p <= 1e-9) return;
    const e = S.creatures[i], a23 = F.cfg.controlAP23 !== false;
    let ef = spec.effect || {};
    // Package AP23 (Q18, 20 Dec 2026): waves (Sickening Radiance's Exhaustion): in the area with p / pf (p came as its fail chance); one level
    // now on a failed save, another on each failed save as it starts its turns there (turns_enemy.js), −per a level on its attack rolls and
    // saves. Legendary Resistance isn't spent on a level.
    if (a23 && spec.waves) {
      if (e.fx.some(x => x.spell === spec.id && x.ci === ci)) return;
      const pf = Math.max(1e-9, F.effectOdds(gk, spec, ci).pf), pin = Math.min(1, p / pf), w = spec.waves;
      const lv = [1 - pf, pf].concat(new Array(Math.max(0, (w.max || 4) - 1)).fill(0));
      e.fx.push({ spell: spec.id, name: spec.name, ci, p: pin, conc: !!spec.concentration, flags: { attackMod: (w.per || 2) * pf, saveMod: (w.per || 2) * pf }, conds: E.conditionsOf(spec) || [],
        waves: { lv, pf, per: w.per || 2, onTurn: !!w.onTurn }, repeat: null, endsOnDamage: false, turns: null, sleep: false, stage: 1, untilCaster: null, untilEnd: false, fromRound: S.r });
      return;
    }
    // Package AP (AP2): Legendary Resistance turns a failed save into a success while uses remain, as for spells, before any of it lands (Stunning Strike, Rend Mind,
    // Hurl Through Hell, Banishing Arrow ... on a boss).
    if (spec.save && e.lr > 0) { const used = Math.min(e.lr, p); e.lr -= used; p -= used; if (p <= 1e-9) return; }
    // Package AP (AP19, 19 Dec 2026): pushed (Repulsion Breath 20 ft, Marid's Surge and Mighty Swarm 15 ft): out of the party's melee reach
    // that round, so its Prone gives melee no Advantage; pushed 20 ft or more, a melee creature can't stand (half its 30 ft) and get back:
    // its next turn's attack is lost.
    const pushed = ef.pushed && F.cfg.controlAP !== false;
    if (ef.prone && !pushed) addProne(e, p, ci, spec.name || spec.id);
    // sap (Tactical Master, package R): as the Sap mastery: Disadvantage on its next attack roll.
    if (ef.sap) e.sap = 1 - (1 - (e.sap || 0)) * (1 - p);
    // attackDis: its attacks have Disadvantage (Heat Metal on a creature holding or wearing the metal).
    // loseTurn / critMelee: conditions from generated spells (Raulothim's Psychic Lance: incapacitated).
    // restrained (Import P 3f-3): kept as its own flag too (Frostbite reads it).
    // Package AP (AP1, 19 Dec 2026): a share stays a share (Distracting Strike's and Avenging Angel's Advantage on half the attacks, Love
    // Bites' Disadvantage 0.5); before, every flag became true. Restrained and Poisoned are whole. The other flags pass through as well
    // (slowed, fled, notIncap, turncoat, noReact...).
    const sh = v => (v === true ? true : typeof v === "number" ? v : !!v);
    if (pushed && ef.pushed >= 20 && F.creatures[i].role !== "artillery") ef = Object.assign({}, ef, { loseTurn: true, notIncap: true });
    const flags = Object.assign({}, ef, { advAll: ef.restrained ? true : sh(ef.advAll), attackDis: ef.restrained || ef.poisoned ? true : sh(ef.attackDis), attackMod: ef.attackMod || 0, saveMod: ef.saveMod || 0,
      loseTurn: sh(ef.loseTurn), critMelee: sh(ef.critMelee), dmgMinus: ef.dmgMinus || 0, restrained: !!ef.restrained, acMod: ef.acMod || 0 }, extraFlags(ef, F.party[ci].vars));
    if (!flags.advAll && !flags.attackDis && !flags.attackMod && !flags.saveMod && !flags.loseTurn && !flags.critMelee && !flags.othersDis && !flags.nextHit && !flags.ownerAc && !flags.noReact && !flags.concDis && !flags.dmgMinus && !flags.acMod && !flags.slowed && !flags.turncoat && !flags.halfDmg && !flags.charmer && !flags.silenced && !flags.nextAtk && !flags.oneOf) return;
    const same = e.fx.find(x => x.spell === spec.id && x.ci === ci);
    // Landing again renews a lasting one (an aura's fear each turn: Avenging Angel).
    if (same) { same.p = 1 - (1 - same.p) * (1 - p); if (spec.turns && same.turns !== null) same.turns = Math.max(same.turns, spec.turns); return; }
    e.fx.push({ spell: spec.id, name: spec.name, ci, p, conc: !!spec.concentration, flags, selfPriced: !!selfPriced, conds: E.conditionsOf(spec) || [],
      // turns: lasts that many of its turns (Staggering Smite's stun: until the end of the caster's next turn ≈ 1).
      // endsOnDamage (AP1, AP11): "until it takes damage" (Avenging Angel's fear); a renewal then adds only what a fresh save adds.
      // escape (Grappler, Dao's Crush; AP19): it lasts until the creature escapes: on that share of its turns it spends its action on the
      // check (STR or DEX against the DC), and stays held on a failure.
      repeat: spec.escape && F.cfg.controlAP !== false ? 1 - spec.escape.rate * (1 - F.effectOdds(gk, { id: `${spec.id}:escape`, save: "str", saveBest: ["str", "dex"], dc: spec.dc }, ci).p) : spec.repeatSave ? F.effectOdds(gk, spec, ci).pfRepeat : null, endsOnDamage: spec.endsOnDamage || false, turns: spec.untilCasterTurn ? null : spec.turns || null, sleep: false, stage: 1,
      // untilCasterTurn (Draconic Cry, package Q): it lasts until the start of the caster's next turn, not the creature's.
      untilCaster: spec.untilCasterTurn ? ci : null, untilEnd: spec.untilCasterTurn === "end", fromRound: S.r,
      // Package AP23 (Q9, 20 Dec 2026): threeOfAKind (Prismatic Spray's Indigo ray, as Flesh to Stone): its tallySave saves are tallied to
      // three successes (free) or three failures (Petrified); thenOnCaster (its Violet ray): at the start of the caster's next turn a save,
      // and on a failure that effect (banished) instead (rounds.js).
      ...(a23 && spec.threeOfAKind ? { tally: { "0,0": 1 }, base: p, tallyPf: F.effectOdds(gk, { id: `${spec.id}:tally`, save: spec.tallySave || spec.save, dc: spec.dc, magical: spec.magical }, ci).pf } : {}),
      ...(a23 && spec.thenOnCaster ? { then: Object.assign({}, spec.thenOnCaster, { pf: F.effectOdds(gk, { id: `${spec.id}:then`, save: spec.thenOnCaster.save, dc: spec.dc, magical: spec.magical }, ci).pf }) } : {}) });
  }

  // Chance an ally spell is up on character ci (its caster's concentration if it needs it).
  // petConc (Pet Specialization, Import P 3f): the beast's concentration: up while the caster's beast stands (S.petUp, each round).
  const allyUp = (S, x) => { const sp = SIM.SPELLS[x.spell] || {}; return x.p * (sp.petConc ? ((S.petUp || [])[x.ci] ?? 1) : sp.concentration === false ? 1 : S.conc[x.ci]); };
  // A new concentration spell ends the caster's earlier one: its effects on creatures and its ally effects go. Package AN (18 Dec 2026): in
  // a blended turn (S.blendTurn, rounds.js) the parts are alternatives, so a part's cast ends only its share of what was up before the turn
  // (each such effect's p times 1 - share) and leaves the other parts' new effects alone. Before, the second part's cast wiped the first's.
  function endConc(S, ci) {
    const b = S.blendTurn && S.blendTurn.ci === ci ? S.blendTurn : null;
    if (!b) {
      for (const e of S.creatures) e.fx = e.fx.filter(x => !(x.ci === ci && x.conc));
      S.allyFx = S.allyFx.filter(x => x.ci !== ci);
      return;
    }
    const keep = 1 - b.share, cut = x => { if (!b.old.has(x)) return true; x.p *= keep; return x.p > 1e-9; };
    for (const e of S.creatures) e.fx = e.fx.filter(x => !(x.ci === ci && x.conc) || cut(x));
    S.allyFx = S.allyFx.filter(x => x.ci !== ci || cut(x));
  }
  // These three run millions of times a fight: plain loops, the same products and sums in the same order as the
  // filter-and-reduce they replaced (4 Dec 2026, speed only).
  const blessP = (F, S, ci) => {
    let k = 1;
    for (const x of S.allyFx) if (x.targets.includes(ci) && ((SIM.SPELLS[x.spell] || {}).effect || {}).hitBonus) k = k * (1 - allyUp(S, x));
    return 1 - k;
  };
  // Ally buffs: the chance a spell whose allyEffect has `key` is up on character ci (Greater
  // Invisibility's advantage, Haste's extra attack, ...), different casters combined; and the
  // expected bonus to its saves from them (Warding Bond's +1).
  const allyBuff = (S, ci, key) => {
    let k = 1;
    for (const x of S.allyFx) if (x.targets.includes(ci) && ((SIM.SPELLS[x.spell] || {}).allyEffect || {})[key]) k = k * (1 - allyUp(S, x));
    return 1 - k;
  };
  // S.selfSave[ci]: its own save bonus this round (Durable Magic while it concentrates), set at the round's start.
  const allySave = (S, ci) => {
    let s = 0;
    for (const x of S.allyFx) if (x.targets.includes(ci)) s = s + allyUp(S, x) * (((SIM.SPELLS[x.spell] || {}).allyEffect || {}).saveBonus || 0);
    return s + ((S.selfSave || [])[ci] || 0);
  };
  // Chance character ci is concentrating now: on a spell it chose, or its plan's concentration (held).
  const concShare = (F, S, ci) => (S.concOwner[ci] ? 1 : F.usesConc[ci] || 0) * S.conc[ci];
  // Protections on character ci against group gk's creatures (block 4): [{ name, ac, dis, mod }] as
  // expected values; a type-limited one (Protection from Evil and Good) counts the share of the
  // group's priced monsters of those types.
  // The same spell from two casters doesn't stack (2024): its chance of being up is combined.
  function protectionsOn(F, S, ci, gk) {
    const up = {};
    for (const x of S.allyFx) {
      if (!x.targets.includes(ci) || !(SIM.SPELLS[x.spell] || {}).allyEffect) continue;
      up[x.spell] = 1 - (1 - (up[x.spell] || 0)) * (1 - allyUp(S, x));
    }
    const out = Object.entries(up).filter(([id]) => !SIM.SPELLS[id].allyEffect.transform).map(([id, p]) => {
      const sp = SIM.SPELLS[id], ae = sp.allyEffect;
      // vsRoles (Gust Barrier: ranged attacks, taken as the artillery's): the group's share of creatures in those roles.
      const inGroup = ae.vsRoles ? F.creatures.filter(d => d.gk === gk) : null;
      const share = (ae.vsTypes ? F.typeShare(gk, ae.vsTypes) : 1) * (inGroup ? inGroup.filter(d => ae.vsRoles.includes(d.role)).length / Math.max(1, inGroup.length) : 1);
      // acFloor (Barkskin): AC becomes that if lower.
      // acBonus may be a template on the caster's vars (Bait and Switch's die, import package B2).
      const acB = typeof ae.acBonus === "string" ? Number(DPR.fill(ae.acBonus, F.party[(S.allyFx.find(x => x.spell === id) || { ci }).ci].vars)) || 0 : ae.acBonus || 0;
      return { name: sp.name, ac: p * (acB + Math.max(0, (ae.acFloor || 0) - F.party[ci].ac)), dis: ae.attackedDis ? p * share : 0, mod: p * (ae.attackedMod || 0) };
    });
    // Its own AC features (Phase B batch 3): a buff's AC in the share of fights its plan has it up
    // (Bladesong), + AC while concentrating (Durable Magic), Disadvantage on some types' attacks (Among the Dead).
    const me = F.party[ci];
    for (const x of me.buffAc) {
      const p = F.baseFirst(ci).buffShare[x.id] || 0;
      if (p > 0) out.push({ name: x.id, ac: p * x.amount, dis: 0, mod: 0 });
    }
    // + AC while an effect it put on a living creature holds (Infernal Challenge), different creatures combined.
    const owned = {};
    for (const e of S.creatures) if (e.alive) for (const x of e.fx) if (x.ci === ci && x.flags.ownerAc) {
      const k = x.name || (SIM.SPELLS[x.spell] || {}).name || x.spell, o = owned[k] || (owned[k] = { keep: 1, ac: x.flags.ownerAc });
      o.keep *= 1 - x.p * (x.conc ? S.conc[ci] : 1);
    }
    for (const [name, o] of Object.entries(owned)) if (o.keep < 1 - 1e-9) out.push({ name, ac: (1 - o.keep) * o.ac, dis: 0, mod: 0 });
    if (me.concDefence && me.concDefence.ac) out.push({ name: me.concDefence.name || "concentrating", ac: concShare(F, S, ci) * me.concDefence.ac, dis: 0, mod: 0 });
    if (me.attackedDis) out.push({ name: me.attackedDis.name, ac: 0, dis: me.attackedDis.vsTypes ? F.typeShare(gk, me.attackedDis.vsTypes) : 1, mod: 0 });
    // Dread Lord (Oathbreaker 20, Import P 3e): while its aura is up, attacks against the party in its shadow have Disadvantage.
    F.party.forEach((x, xi) => { if (x.dreadLordShadow) { const p = F.baseFirst(xi).buffShare[x.dreadLordShadow] || 0; if (p > 0) out.push({ name: "Dread Lord", ac: 0, dis: p, mod: 0 }); } });
    // Transformed: the form's AC instead of its own (lower for a Giant Ape than a shield-bearer's).
    const tr = transformOn(F, S, ci);
    // acFloorVar (Circle Forms): its AC is at least that var (13 + WIS).
    if (tr.q > 1e-9) out.push({ name: `${tr.form.name} form`, ac: tr.q * (Math.max(tr.form.ac, tr.spec.acFloorVar ? F.party[ci].vars[tr.spec.acFloorVar] || 0 : 0) - F.party[ci].ac), dis: 0, mod: 0 });
    return out;
  }
  // Mirror Image (2024): each hit, a d6 per duplicate left; any 3+ means a duplicate is hit and
  // destroyed instead. dist[k] = chance k duplicates are left. hits may be fractional (expected).
  function mirrorStep(dist, hits) {
    let d = dist.slice(), landed = 0, left = hits;
    while (left > 1e-12) {
      const w = Math.min(1, left), next = d.map(() => 0);
      d.forEach((p, k) => {
        const q = k > 0 ? 1 - (1 / 3) ** k : 0;
        next[k] += p * (1 - w * q);
        if (k > 0) next[k - 1] += p * w * q;
        landed += p * w * (1 - q);
      });
      d = next; left -= w;
    }
    return { dist: d, land: hits > 0 ? landed / hits : 1 };
  }

  function roundValue(F, S, arr) {
    const R = F.R, r = S.r;
    return r <= R ? arr[r - 1] : (R > 1 ? arr.slice(1).reduce((s, v) => s + v, 0) / (R - 1) : arr[0]);
  }

  // Ally buffs: a weapon enchantment (allyEffect.weaponBuff: { toHit, dice, flat, dmgType }, each a
  // value or { slot level: value } tiers) as a DPR pricing variant of the ally's plan: a round buff
  // with that bonus to hit and those dice on every hit. Cached like every variant.
  const tier = (v, L) => (v && typeof v === "object" ? Object.entries(v).map(([k, x]) => [Number(k), x]).filter(([k]) => k <= L).sort((a, b) => b[0] - a[0]).map(([, x]) => x)[0] : v);
  function weaponVariant(spellId, L) {
    const wb = SIM.SPELLS[spellId].allyEffect.weaponBuff;
    const toHit = tier(wb.toHit, L) || 0, dice = tier(wb.dice, L), flat = tier(wb.flat, L) || 0;
    const dmg = [dice, flat ? String(flat) : null].filter(Boolean).join("+");
    const buff = { id: `wb-${spellId}`, name: SIM.SPELLS[spellId].name, toHit,
      // once: one hit a turn (Call the Hunt).
      riders: dmg ? [Object.assign({ on: wb.once ? "firstHit" : "everyHit", dmg }, wb.dmgType ? { dmgType: wb.dmgType } : {})] : [] };
    return { key: `wb:${spellId}@${toHit}|${dmg}`, roundBuffs: () => [buff] };
  }

  // This part's names, for the others.
  Object.assign(E, {
    addProne,
    initState, clone, hpLeft, standing, alive, heldOdds, recklessP, standingP, bloodiedP, bodyPresent, bodyUp, liveWeights, fxOf, fxAvg, extraFlags,
    applyEffect, allyUp, endConc, blessP, allyBuff, allySave, concShare, protectionsOn, mirrorStep, roundValue, tier, weaponVariant
  });
})();
