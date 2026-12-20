// The fight engine: transformations (Polymorph, True Polymorph, Shapechange, Animal Shapes) and damage bookkeeping.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.SIM._fight.
(function () {
  "use strict";
  const E = window.SIM._fight = window.SIM._fight || { link: [] };
  // From the parts before this one.
  const {
    COND, SIM, VARIANTS, allyBuff, allyUp, blessP, bloodiedP, bodyUp, condP, fxOf, noJolt, noRdy, noReck, roundValue, standing, weaponVariant
  } = E;
  // From the parts after this one: functions, bound once every part has loaded (the last file runs E.link).
  let score;
  E.link.push(() => { ({
    score
  } = E); });

  // ---------- transformations (Polymorph, True Polymorph, Shapechange, Animal Shapes) ----------
  // allyEffect.transform: { types (null: any), exclude, cr ("level" or a number), maxSize, endsWithTemp,
  // keepsCasting, notSelf }. The form is the creature from the 2024 Monster Manual (window.DPR_FORMS)
  // allowed by those limits that does best: three rounds of its expected damage against these
  // monsters plus half its HP (the temporary HP it brings). While transformed, the character's
  // turns are the form's attacks, its AC is the form's, and it can't cast spells (unless it keeps
  // its Spellcasting: Shapechange).
  // spec (a transformation's): altType, its attacks may deal that type instead, the better one (Lunar
  // Radiance); bonusDmg, dice of that type once a turn when the form hits at all (Lunar Form).
  // ci: the character transformed; in a Wild Shape form (spec.wildShape) its formStrikeD8 var adds that many d8 of the best of
  // cold, fire, lightning or thunder once a turn on a hit (Elemental Fury's Primal Strike: "a Beast form's attack in Wild Shape").
  const STRIKE_TYPES = ["cold", "fire", "lightning", "thunder"];
  // Pack Tactics (package V, D8): Advantage when an ally is next to the target: another party member on the front line, or a pet or
  // summon there. ci: the one transformed.
  const packAlly = (F, ci) => (ci !== undefined && (F.party.some((o, k) => k !== ci && (o.melee || o.position === "front")) || (F.bodies || []).some(b => b.position === "front")) ? 1 : 0);
  // A form's attack roll: "adv" with Pack Tactics and an ally next to the target, else "normal" (a mix by that chance).
  const formHit = (F, form, ci, toHit, ac) => {
    const n = DPR.hitChances(toHit, ac, 20, "normal"), pk = form.packTactics ? packAlly(F, ci) : 0;
    if (!pk) return n;
    const a = DPR.hitChances(toHit, ac, 20, "adv");
    return { p: pk * a.p + (1 - pk) * n.p, c: pk * a.c + (1 - pk) * n.c };
  };
  function formDpr(F, form, gk, spec, ci) {
    const alt = spec && spec.altType, bonus = spec && spec.bonusDmg;
    const strike = spec && spec.wildShape && ci !== undefined ? F.party[ci].vars.formStrikeD8 || 0 : 0;
    const key = `dpr|${form.name}|${gk}|${alt || ""}|${bonus || ""}|${strike}|${ci}`;
    if (F.formCache.has(key)) return F.formCache.get(key);
    const rows = F.profs[gk].rows;
    let v = 0, miss = 1;
    for (const a of form.attacks) {
      const m = DPR.damageMeans(a.dmg);   // a crit doubles the dice (critDice)
      const type = alt ? [a.dmgType, alt] : a.dmgType;
      v += a.count * rows.reduce((s, r) => { const h = formHit(F, form, ci, a.toHit, r[0]); return s + DPR.typeMult(type, r) * ((h.p - h.c) * (m.dice + m.flat) + h.c * (m.critDice + m.flat)); }, 0) / rows.length;
      // A charge's extra damage (moved straight at the target first): the first round only, so a round's share of the fight.
      if (a.chargeDmg) { const c = DPR.damageMeans(a.chargeDmg); v += rows.reduce((s, r) => s + DPR.typeMult(type, r) * formHit(F, form, ci, a.toHit, r[0]).p * (c.dice + c.flat), 0) / rows.length / Math.max(1, F.R); }
      miss *= (rows.reduce((s, r) => s + (1 - formHit(F, form, ci, a.toHit, r[0]).p), 0) / rows.length) ** a.count;
    }
    if (bonus) { const m = DPR.damageMeans(bonus); v += (1 - miss) * (m.dice + m.flat) * rows.reduce((s, r) => s + DPR.typeMult(alt || "radiant", r), 0) / rows.length; }
    if (strike) v += (1 - miss) * 4.5 * strike * rows.reduce((s, r) => s + DPR.typeMult(STRIKE_TYPES, r), 0) / rows.length;
    F.formCache.set(key, v);
    return v;
  }
  // A form's on-hit riders as effects (package V, D8): [{ spec, anyHit }]: its condition (Prone; Grappled: Disadvantage on its
  // attacks on anyone but the form; Restrained; Blinded; Poisoned; Frightened), size limit, save and DC, or a grapple's escape DC
  // (no save to land; escaped on a STR check each turn, taken as a STR save); a charge's only in the first round.
  const RIDER_FLAGS = { prone: { prone: true }, grappled: { othersDis: true }, restrained: { restrained: true }, blinded: { advAll: true, attackDis: true }, poisoned: { poisoned: true }, frightened: { attackDis: true } };
  const RIDER_WORTH = { prone: 0.1, grappled: 0.2, restrained: 0.3, blinded: 0.3, poisoned: 0.2, frightened: 0.2 };
  function formRiders(F, form, gk, ci) {
    const key = `riders|${form.name}|${gk}|${ci}`;
    if (F.formCache.has(key)) return F.formCache.get(key);
    const rows = F.profs[gk].rows, out = [];
    for (const a of form.attacks) {
      const r = a.riders;
      if (!r) continue;
      const anyHit = 1 - (rows.reduce((s, row) => s + (1 - formHit(F, form, ci, a.toHit, row[0]).p), 0) / rows.length) ** a.count;
      const effect = Object.assign({}, ...r.conds.map(c => RIDER_FLAGS[c] || {}));
      const spec = { id: `form:${form.name}:${a.name}`, name: `${form.name} (${a.name}: ${r.conds.join(", ")})`, kind: "hit", effect, maxSize: r.maxSize,
        conds: r.conds, onlyRound: r.charge ? 1 : undefined };
      if (r.escape) Object.assign(spec, { dc: r.escape, repeatSave: true, repeatWith: "str" });
      else if (r.save) Object.assign(spec, { save: r.save, dc: r.dc, repeatSave: r.conds.some(c => c !== "prone") });
      out.push({ spec, anyHit });
    }
    F.formCache.set(key, out);
    return out;
  }
  // On land (the default fights) a form needs a walking speed of 20 feet or more, or a fly speed (package V, D2: a Giant Octopus's
  // 10 feet or a Giant Shark's 5 can't keep up); Wild Shape forms with a fly speed only from Druid 8 (the Beast Shapes table).
  const LAND_WALK = 20;
  function formFits(F, spec, f, ci) {
    const sp = f.speed;
    if (sp && !(sp.walk >= LAND_WALK || sp.fly > 0)) return false;
    if (spec.wildShape && sp && sp.fly > 0 && !((ci !== undefined ? F.party[ci].vars.druid || 0 : 0) >= 8)) return false;
    return true;
  }
  // spec.crVar (Wild Shape): the CR limit is that var of the character transforming (ci).
  // The best form (package V, D1): its damage over three rounds, what its riders deny, and, for Wild Shape (temporary HP from the Druid
  // level, spec.tempVar), the hit points its AC keeps over three rounds against the Druid's own AC; for the others (Polymorph: its HP
  // become temporary HP) half its HP, as before.
  function bestForm(F, spec, gk, ci) {
    const limit = spec.crVar && ci !== undefined ? F.party[ci].vars[spec.crVar] || 0 : spec.cr === "level" ? F.cfg.level : spec.cr;
    const key = `best|${JSON.stringify(spec)}|${gk}|${limit}|${ci}`;
    if (F.formCache.has(key)) return F.formCache.get(key);
    const prof = F.profs[gk], aimed = prof.dpr * F.creatures.length / Math.max(1, F.party.length), own = ci !== undefined ? F.party[ci].ac : 10;
    const floor = spec.acFloorVar && ci !== undefined ? F.party[ci].vars[spec.acFloorVar] || 0 : 0;
    let best = null, bestV = -Infinity;
    for (const f of window.DPR_FORMS || []) {
      if (f.swarm || f.cr > limit || (spec.types && !spec.types.includes(f.type)) || (spec.exclude || []).includes(f.type) || (spec.maxSize !== undefined && f.size > spec.maxSize) || !formFits(F, spec, f, ci)) continue;
      const denied = ci === undefined ? 0 : formRiders(F, f, gk, ci).reduce((s, x) => s + x.anyHit * F.effectOdds(gk, x.spec, ci).p * Math.max(...x.spec.conds.map(c => RIDER_WORTH[c] || 0)) * prof.dpr * (x.spec.onlyRound ? 1 : 3), 0);
      const tank = spec.tempVar ? 3 * aimed * 0.05 * (Math.max(f.ac, floor) - own) : f.hp / 2;
      const v = 3 * formDpr(F, f, gk, spec, ci) + denied + tank;
      if (v > bestV) { best = f; bestV = v; }
    }
    F.formCache.set(key, best);
    return best;
  }
  // The chance character ci is transformed now, and into what: a spell that ends when its temporary
  // HP run out (Polymorph) counts while they last (the share of them left).
  // What transforming character x gains: three rounds of the form's damage over its own turns, plus
  // half the form's HP (the temporary HP it brings). Used only to choose the target.
  function transformGain(F, S, x, spec, gk) {
    const form = bestForm(F, spec, gk, x);
    if (!form) return 0;
    const own = F.P(x, gk).primary.reduce((s, v) => s + v, 0) / F.R;
    return 3 * (formDpr(F, form, gk, spec, x) - own) + formTemp(F, spec, form, x) / 2;
  }
  // Temporary HP a transformation gives: the form's HP, or spec.tempVar (Wild Shape 2024: the
  // character's Druid level) of the character transformed.
  const formTemp = (F, spec, form, t) => (spec.tempVar ? F.party[t].vars[spec.tempVar] || 0 : form.hp) + (spec.tempPlus || 0);
  function transformOn(F, S, ci) {
    let q = 0, form = null, spec = null;
    for (const x of S.allyFx) {
      const tr = ((SIM.SPELLS[x.spell] || {}).allyEffect || {}).transform;
      if (!tr || !x.targets.includes(ci) || !x.form) continue;
      const p = allyUp(S, x) * (tr.endsWithTemp ? Math.min(1, S.hp[ci].temp / Math.max(1e-9, x.tempGiven)) : 1);
      if (p > q) { q = p; form = x.form; spec = tr; }
    }
    return { q, form, spec };
  }

  // A character's damage this turn against group gk (field: "primary" or "other"), with effects.
  // A template character's turn mixes its pricing with and without Reckless Attack by the chance it's in use.
  // The same with and without the Ready action (import package B1) by the chance it's in use (S.ready), for a build with the choice.
  function dmg(F, S, ci, gk, field, fx, prone) {
    const c = F.party[ci];
    const pr = F.on && c.recklessChoice ? S.reckless[ci] : 1, py = F.on && c.readyChoice ? S.ready[ci] : 1;
    let out = 0;
    for (const [w1, nr] of [[pr, false], [1 - pr, true]]) for (const [w2, nd] of [[py, false], [1 - py, true]]) {
      if (w1 * w2 > 1e-12) out += w1 * w2 * dmgAs(F, S, ci, gk, field, fx, prone, nr, nd);
    }
    return out;
  }
  function dmgAs(F, S, ci, gk, field, fx, prone, nr, nd) {
    // S.joltSwap: this character's turn with Arcane Jolt's use healing instead (import package B2).
    const val = v => roundValue(F, S, F.P(ci, gk, (x => (S.joltSwap === ci ? noJolt(x) : x))((x => (nd ? noRdy(x) : x))(nr ? noReck(v) : v)))[field]);
    const base = val(VARIANTS.base);
    let d;
    if (S.concOwner[ci]) d = val(VARIANTS.noConc);                       // concentrating on a cast spell
    else if (F.on && F.usesConc[ci] > 0) d = val(VARIANTS.noConc) + S.conc[ci] * (base - val(VARIANTS.noConc));
    else d = base;
    // Package AP (AP18): a spell kept with the caster's action each turn (upkeep: Crown of Madness, Telekinesis) takes its turn while it
    // holds someone: its own damage goes with the chance it still holds.
    if (F.on && F.cfg.controlAP !== false && S.concOwner[ci] && (SIM.SPELLS[S.concOwner[ci]] || {}).upkeep === true) {   // upkeep "bonus" (Compulsion): turns_party.js damageTurn
      const held = Math.max(0, ...S.creatures.map(e => (e.alive ? e.fx.filter(x => x.spell === S.concOwner[ci] && x.ci === ci).reduce((m, x) => Math.max(m, x.p), 0) : 0)));
      d *= 1 - Math.min(1, held * S.conc[ci]);
    }
    const qb = F.on ? blessP(F, S, ci) : 0;
    if (qb > 0) d += qb * (val(VARIANTS.blessed) - base);
    // A lower AC on the target (Shattering Star's − 2): as Bless's + 2.5 to hit, scaled.
    if (F.on && fx && fx.acMod > 0) d += Math.min(1, fx.acMod / 2.5) * (val(VARIANTS.blessed) - base);
    // Ally buffs: weapon enchantments on ci (Elemental Weapon, Holy Weapon, Crusader's Mantle), each
    // with the chance it's up; they apply to all of ci's attack rolls (weapon and spell attacks aren't told apart).
    if (F.on && F.party[ci].weaponUser) for (const x of S.allyFx) {
      const ae = (SIM.SPELLS[x.spell] || {}).allyEffect;
      if (!ae || !ae.weaponBuff || !x.targets.includes(ci)) continue;
      const p = allyUp(S, x);
      if (p > 1e-9) d += p * (val(weaponVariant(x.spell, x.level || SIM.SPELLS[x.spell].level)) - base);
    }
    if (fx) {
      const front = F.party[ci].melee;
      // Advantage from the creature's state, or on ci from an ally's spell (Greater Invisibility).
      // Guided Prayer's Advantage on its next attack (one of its attacks this turn).
      const gp = F.on && S.gpAdvNow ? (S.gpAdvNow[ci] || 0) / Math.max(1, F.party[ci].vars.attacks || 1) : 0;
      const pAlly = F.on ? 1 - (1 - allyBuff(S, ci, "advantage")) * (1 - (F.party[ci].bloodiedAdv ? bloodiedP(S, ci) : 0)) * (1 - gp) : 0;
      // Package AP (AP14, 19 Dec 2026): Prone gives a melee attacker Advantage and a ranged one Disadvantage (2024: attacks from more than
      // 5 feet); a ranged attacker with Advantage from elsewhere and the Prone Disadvantage rolls normally.
      const pr = prone || 0, adv0 = 1 - (1 - fx.advAll) * (1 - pAlly), rangedProne = !front && F.cfg.controlAP !== false;
      const pAdv = front ? 1 - (1 - adv0) * (1 - pr) : rangedProne ? adv0 * (1 - pr) : adv0;
      const pDisProne = rangedProne ? pr * (1 - adv0) : 0;
      const pCrit = front ? fx.critMelee : 0;
      if (pAdv - pCrit > 0) d += (pAdv - pCrit) * (val(VARIANTS.adv) - base);
      if (pDisProne > 0) d += pDisProne * (val(VARIANTS.dis) - base);
      if (pCrit > 0) d += pCrit * (val(VARIANTS.crit) - base);
      if (fx.slowed > 0) d += fx.slowed * (val(VARIANTS.slowed) - base);
    }
    // Block 9: its own conditions. Poisoned, frightened, restrained or blinded: Disadvantage on its
    // attacks. Charmed: it can't attack the charmer, taken as one of the creatures still standing.
    if (F.on) {
      // Watchers' drawback (Import P 3e, G2): its own share of rounds at Disadvantage, with the conditions'.
      // Will to Survive's Exhaustion (Import P 3f-3 fixes): − 2 on its attacks, taken as Disadvantage's share (− 2 of its about − 4.5).
      const pDis = 1 - (1 - condP(S, ci, COND.dis)) * (1 - (F.party[ci].selfDis || 0)) * (1 - Math.min(1, 0.45 * ((S.exhaust || [])[ci] || 0)));
      if (pDis > 1e-12) d += pDis * (val(VARIANTS.dis) - base);
      const pCharm = condP(S, ci, ["charmed"]);
      if (pCharm > 1e-12) d *= 1 - pCharm / Math.max(1, standing(F, S));
    }
    // Block 8: the part of the turn that's its pet's or summon's attacks counts only while the body
    // is there. A pet: out and standing. A summon (concentration): the plan already counts it in the
    // fights it's cast and while concentration holds; here only whether it's been destroyed.
    if (F.on) for (const k of F.bodyIdx[ci]) {
      const b = F.bodies[k], part = base - val(F.noBody(b.def.tag));
      if (!(Math.abs(part) > 1e-12)) continue;
      if (b.def.whileBuff) { if (!S.concOwner[ci]) d -= S.bodyHp[k].p[0] * part * (F.usesConc[ci] > 0 ? S.conc[ci] : 1); }
      else d -= (1 - bodyUp(F, S, k)) * part;
    }
    // Transformed (Polymorph, ...): with that chance its turn is the form's attacks (on the target; no area). Package V, D4 (2024:
    // "shape-shifting doesn't break your Concentration or otherwise interfere with a spell you've already cast"): a concentration
    // spell its plan has up keeps its part of the turn (conc): one that works on its own (Moonbeam, Spike Growth, a conjured
    // creature, Heat Metal's bonus-action repeat) on top of the form's attacks; one whose later turns take the action (Call
    // Lightning's bolt) instead of them, whichever does more.
    if (F.on) {
      const tr = transformOn(F, S, ci);
      if (tr.q > 1e-9) {
        const form = field === "primary" ? formDpr(F, tr.form, gk, tr.spec, ci) : 0;
        let inForm;
        // A round whose planned turn is the spell's follow-up (Call Lightning again): the Druid takes it in form (the bolt, a Magic
        // action, isn't casting a spell), so the round is its planned turn. Any other round: the form's attacks, plus what a
        // hands-free concentration spell adds (its damage with concentration less without).
        if (!tr.spec.wildShape) inForm = form;   // D4 is Wild Shape's rule (its text); Polymorph and the others: the form's attacks only
        else if (concActionRound(F, ci, gk, S.r)) inForm = d;
        else inForm = form + (!S.concOwner[ci] && F.usesConc[ci] > 0 && !concNeedsAction(F, ci, gk) ? S.conc[ci] * Math.max(0, base - val(VARIANTS.noConc)) : 0);
        d = (1 - tr.q) * d + tr.q * inForm;
      }
    }
    return d;
  }

  // Whether the concentration spells in character ci's plan take the action on later turns (a follow-up: Call Lightning), so in a
  // form it's the bolt or the form's attacks; otherwise (an area that hurts on its own, a summon, a bonus-action repeat) both.
  function concNeedsAction(F, ci, gk) {
    const key = `concAct|${ci}|${gk}`;
    if (F.formCache.has(key)) return F.formCache.get(key);
    const names = new Set(Object.values(window.DPR_SPELLS || {}).filter(g => g.concentration && g.dpr && g.dpr.followUp).map(g => g.name));
    const labels = [].concat(...(F.P(ci, gk).turns || []).map(t => (Array.isArray(t) ? t : [t]))).map(String);   // each fight's turn labels by round
    const v = labels.some(l => [...names].some(n => l.startsWith(n)));
    F.formCache.set(key, v);
    return v;
  }
  // Whether the plan's turn at round r is a concentration spell's follow-up that takes the action (Call Lightning again).
  function concActionRound(F, ci, gk, r) {
    const t = (F.P(ci, gk).turns || [])[0], label = String((Array.isArray(t) ? t : [t])[Math.min(r, F.R) - 1] || "");
    const names = [...new Set(Object.values(window.DPR_SPELLS || {}).filter(g => g.concentration && g.dpr && g.dpr.followUp).map(g => g.name))];
    return names.some(n => label.includes(`${n} again`));
  }
  // Wild Shape ends when the Druid "has the Incapacitated condition, or dies" (2024; 8 Dec 2026, Adam: "Yes please do"): with the chance
  // it's incapacitated or dropped (share), each Wild Shape on ci ends. Polymorph has no such clause (it ends with its temporary HP).
  function endWildShape(S, ci, share) {
    if (!(share > 1e-12)) return;
    for (const x of S.allyFx) if (x.targets.includes(ci) && ((((SIM.SPELLS[x.spell] || {}).allyEffect || {}).transform || {}).wildShape)) x.p *= Math.max(0, 1 - share);
  }
  // Spells in a form (package V, D6): those that keep their Spellcasting (Shapechange), and a Druid from 18 (Beast Spells) in Wild Shape.
  const castsInForm = (F, tr, ci) => !!(tr.spec && (tr.spec.keepsCasting || (tr.spec.wildShape && (F.party[ci].vars.druid || 0) >= 18)));
  // Saves in a form (package V, D5): STR, DEX and CON the better of the form's and its own, with the chance it's in form; + WIS on CON
  // from Moon 6 (Increased Toughness, vars.moonConWis). Returns character c's saves for now.
  function formSaves(F, S, ci) {
    const c = F.party[ci];
    if (!F.on) return c.saves;
    const tr = transformOn(F, S, ci);
    if (!(tr.q > 1e-9)) return c.saves;
    const out = Object.assign({}, c.saves), fs = tr.form.saves || {};
    // Polymorph and the like (package W, W3): the game statistics are the form's, so its saves, all six. Wild Shape: STR, DEX and CON
    // the better of the form's and its own (its proficiencies kept), + WIS on CON from Moon 6.
    if (!tr.spec.wildShape) { for (const ab of Object.keys(out)) if (fs[ab] !== undefined) out[ab] = c.saves[ab] + tr.q * (fs[ab] - c.saves[ab]); return out; }
    for (const ab of ["str", "dex", "con"]) out[ab] = c.saves[ab] + tr.q * Math.max(0, (fs[ab] ?? c.saves[ab]) - c.saves[ab]);
    out.con += tr.q * (c.vars.moonConWis || 0);
    return out;
  }

  // Who the party attacks next (sequential model): the most dangerous per HP (or the biggest),
  // leaving creatures that would wake up from damage (Hypnotic Pattern, Sleep) for last, and after the ones still fighting those whose
  // turns another hold takes (package AO).
  function focusOf(F, S) {
    let best = -1, bestScore = -Infinity;
    S.creatures.forEach((e, i) => {
      if (!e.alive) return;
      const d = F.creatures[i], prof = d.rp || F.profs[d.gk];
      const fx = fxOf(F, S, i);
      // Package AO (AO8, F1; 19 Dec 2026): every lost turn lowers its threat, not only ones damage ends: a creature Fear has sent running,
      // or one Stinking Cloud or Confusion holds, goes after the ones still fighting. One the party gains from hitting (Paralyzed:
      // Advantage, melee crits) keeps its place: finishing it is cheap. Damage-ended holds (Hypnotic Pattern, Sleep) are left for last.
      const other = fx.loseTurnEOD < 1 - 1e-9 ? Math.max(0, 1 - (1 - fx.loseTurn) / (1 - fx.loseTurnEOD)) : 0;
      const gain = Math.max(fx.advAll, fx.critMelee);
      const awake = F.cfg.controlAO === false ? 1 : 1 - other * (1 - gain);
      const score = (F.cfg.focus === "leader" ? d.maxHp : prof.dpr / d.maxHp) * (1 - fx.loseTurnEOD + 1e-6) * (awake + 1e-6);
      if (score > bestScore + 1e-12) { best = i; bestScore = score; }
    });
    return best;
  }

  const put = (S, opts, round, actor, target, metric, value) => { if (opts.rows && round <= opts.R) opts.rows.push({ round, actor, target, metric, value }); };

  // Enemies Abound (package 4a, ruling 6): an effect with damageSave is saved against again when the creature takes damage (once a
  // damaging turn or strike), kept with the chance it fails.
  function resave(e) { for (const x of e.fx) if (x.damageSave !== null && x.damageSave !== undefined) x.p *= x.damageSave; }
  // Damage on creature i wakes it (Hypnotic Pattern, Sleep), and every creature whose effect ends
  // when it sees an ally hurt (Calm Emotions: endsOnDamage "any").
  function wake(S, i) {
    S.creatures[i].fx = S.creatures[i].fx.filter(x => !x.endsOnDamage);
    resave(S.creatures[i]);
    for (const e of S.creatures) if (e.fx.some(x => x.endsOnDamage === "any")) e.fx = e.fx.filter(x => x.endsOnDamage !== "any");
  }

  // Package AC (Adam, 10 Dec 2026: "Accept all"; imports/AC_ENDS_ON_DAMAGE_RULINGS.md): the party aims single-target damage at a
  // creature's awake share. A creature held by an effect that ends on damage (Hypnotic Pattern, Sleep, Suggestion, Polymorph ...) is
  // held in share heldShare and awake in the rest; the party would swing at someone else rather than wake it, so that share of the hit
  // goes to the other creatures in proportion to how awake they are. Only when they're too few (their awake shares add to less than
  // one whole creature) does the rest land on the held share and wake it. Calm Emotions ("any") still ends when any creature is hurt.
  // Package AP (AP11): a hold that costs its turn; a fear that ends on damage but makes it easier to hit (Avenging Angel) isn't aimed around.
  const heldShare = e => 1 - e.fx.reduce((a, x) => (x.endsOnDamage === true && x.flags && x.flags.loseTurn ? a * (1 - x.p) : a), 1);
  function aimed(S, i, dmg, F) {
    const e = S.creatures[i];
    // Package AO (AO13, 19 Dec 2026): only damage that lands re-saves (Enemies Abound) and ends "any" holds (Calm Emotions); before,
    // a turn with none ended them too.
    if (!(dmg > 0)) return { onI: 0, spread: [] };
    resave(e);
    for (const c of S.creatures) if (c.fx.some(x => x.endsOnDamage === "any")) c.fx = c.fx.filter(x => x.endsOnDamage !== "any");
    const q = heldShare(e);
    if (q < 1e-9) return { onI: dmg, spread: [] };
    const others = S.creatures.map((_, j) => j).filter(j => j !== i && S.creatures[j].alive && S.creatures[j].hp > 1e-9);
    const awake = others.map(j => 1 - heldShare(S.creatures[j]));
    // Package AO (AO12): the hit lands on the held share when no other creature is awake to take it: the chance every other one is
    // held (four held at 60% each: 13%), not one less their awake shares added (1.6 awake: none).
    const spill = F.cfg.controlAO === false ? Math.max(0, 1 - awake.reduce((t, v) => t + v, 0)) : awake.reduce((t, v) => t * (1 - v), 1);
    for (const x of e.fx) if (x.endsOnDamage === true) x.p *= 1 - spill;
    let moved = dmg * q * (1 - spill);
    // The moved part goes where the party would swing next (AC2): the focus's next pick (dangerous for its HP, awake), then the one
    // after when that one drops, so the party keeps focusing its damage (spreading it over every creature slowed the kills).
    const score = j => { const d = F.creatures[j], prof = d.rp || F.profs[d.gk]; return (F.cfg.focus === "leader" ? d.maxHp : prof.dpr / d.maxHp) * (awake[others.indexOf(j)] + 1e-6); };
    const order = others.slice().sort((x, y) => score(y) - score(x)), spread = [];
    for (const j of order) {
      if (moved <= 1e-12) break;
      const take = Math.min(moved, S.creatures[j].hp);
      spread.push([j, take]); moved -= take;
    }
    // Every awake creature down and some left over: it lands on this one after all.
    return { onI: dmg - dmg * q * (1 - spill) + moved, spread };
  }

  // This part's names, for the others.
  Object.assign(E, {
    formDpr, formRiders, bestForm, castsInForm, endWildShape, concActionRound, concNeedsAction, formSaves, transformGain, formTemp, transformOn, dmg, dmgAs, focusOf, put, resave, wake, heldShare, aimed
  });
})();
