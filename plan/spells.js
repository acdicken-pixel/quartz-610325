// The plan engine (DPR): spell damage features and the spells generated from the library.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.DPR_PARTS.
(function () {
  "use strict";
  const E = window.DPR_PARTS = window.DPR_PARTS || { link: [] };
  // From the parts before this one.
  const {
    addDamage, damageMeans, diceMods, fill, num
  } = E;

  // ---------- spell damage features (building block 2) ----------
  // step.spellDamage: [{ types, ignoreResist?, minDie? }] changes this build's spell damage
  // (components and riders marked spell: true) of those types: Elemental Adept is
  // { types: ["fire"], ignoreResist: true, minDie: 2 }. With a list of types (Chromatic Orb) only
  // the Resistance part applies, to the matching types.
  // Phase B batch 3, on turn options (library spells by their generated id):
  //   flat "{cha}"  added once to one damage roll of each turn whose spell damage matches types (or
  //                 school: the library spell's school letter, "V" evocation): its first such component;
  //                 one attack of a multi-attack spell (Elemental Affinity, Radiant Soul, Empowered Evocation)
  //   altTypes      the spell's damage may be any of these instead, the best one (Psychic Spells, Awakened Spellbook)
  //   cantripHalf   damage cantrips deal half on a miss or a successful save (Potent Cantrip)
  //   cost {res: n} with flat: the flat is paid for (Spellfire Adept's Hit Point Dice, package AH, 14 Dec 2026): the option stays
  //                 as it is and a variant "<option> (<name>)" with the flat and that cost added joins it
  function withSpellDamage(list, features) {
    if (!features || !features.length) return list;
    const lib = (typeof window !== "undefined" && window.DPR_SPELLS) || {};
    const dmgComp = c => c.spell && c.dmg && ["attack", "save", "auto", "rider"].includes(c.type) && !c.othersOnly;
    const optionLevel = list => list.flatMap(o => {
      const g = o.generated ? lib[o.generated] : null;
      let comps = o.components;
      const paid = [];
      if (!comps) return [o];
      for (const f of features) {
        if (f.altTypes) comps = comps.map(c => (c.spell && c.dmg && c.dmgType ? Object.assign({}, c, { dmgType: [...new Set([].concat(c.dmgType, f.altTypes))] }) : c));
        if (f.cantripHalf && g && g.level === 0) comps = comps.map(c => (!c.spell ? c : c.type === "attack" && c.onMiss === undefined ? Object.assign({}, c, { onMiss: "half" })
          : c.type === "save" && c.onSave !== "half" ? Object.assign({}, c, { onSave: "half" }) : c));
        if (f.flat && o.id === undefined) {   // turn options only: a buff's later rounds aren't the cast's roll
          if (f.slotOnly && !o.slot) continue;   // slotOnly (Power from Beyond): only a spell cast with a slot
          const ok = c => dmgComp(c) && (f.school ? g && g.school === f.school : [].concat(c.dmgType || []).some(t => f.types.includes(t)));
          const i = comps.findIndex(ok);
          if (i < 0) continue;
          const c = comps[i], add = Object.assign({}, c, { dmg: `${c.dmg}+${f.flat}`, flatAdded: true });
          const out = comps.slice();
          if (c.type !== "rider" && ((c.count !== undefined && c.count !== 1) || (c.perSlotAbove && c.perSlotAbove.count))) {   // darts, rays, meteors: one of them
            const n = typeof c.count === "string" && /^\{.*\}$/.test(c.count) ? c.count.slice(1, -1) : String(c.count === undefined ? 1 : c.count);
            out.splice(i, 1, Object.assign(add, { count: 1, perSlotAbove: undefined }), Object.assign({}, c, { count: `{(${n}) - 1}` }));
          } else out[i] = add;
          if (f.cost) paid.push(Object.assign({}, o, { name: `${o.name} (${f.name || "paid"})`, cost: Object.assign({}, o.cost, f.cost), components: out }));
          else comps = out;
        }
      }
      return [comps === o.components ? o : Object.assign({}, o, { components: comps })].concat(paid);
    });
    list = optionLevel(list);
    // perAttack (Clearcasting, Import P 3f-3): a little on each spell attack's hit, whatever its type.
    const perAtk = features.filter(f => f.perAttack);
    if (perAtk.length) list = list.map(o => (o.components ? Object.assign({}, o, { components: o.components.map(c => (c.spell && c.type === "attack" && c.dmg ? Object.assign({}, c, { dmg: `${c.dmg}+${perAtk.map(f => f.perAttack).join("+")}` }) : c)) }) : o));
    features = features.filter(f => f.types && !f.flat);
    if (!features.length) return list;
    const tweak = (c, gen) => {
      if (!c.spell || !c.dmgType) return c;
      let out = c;
      for (const f of features) {
        if (f.spells && !f.spells.includes(gen)) continue;   // spells: only these spells (Touch of Death's Chill Touch, Import P 3e)
        const types = [].concat(c.dmgType).filter(t => f.types.includes(t));
        if (!types.length) continue;
        out = Object.assign({}, out);
        if (f.ignoreResist) out.ignoreResist = Array.isArray(c.dmgType) ? [].concat(Array.isArray(out.ignoreResist) ? out.ignoreResist : [], types) : true;
        if (f.minDie && !Array.isArray(c.dmgType)) out.dice = Object.assign({}, out.dice, { min: Math.max((out.dice || {}).min || 0, f.minDie) });
        // addEach (Hot Streak's burning, Import P 3f-3): more dice on each creature that piece damages.
        if (f.addEach && c.type !== "rider") out.dmg = `${out.dmg}+${f.addEach}`;
        // dcBonus: + to the spell's DC, Disadvantage on the save taken as + 4 (Boon of the Furious Storm).
        if (f.dcBonus && c.type === "save" && (c.dc === undefined || c.dc === "{dc}")) out.dc = `{dc + ${f.dcBonus}}`;
        // onHit: an effect when an attack spell of these types hits (Cold Caster's Frostbite).
        if (f.onHit && c.type === "attack" && !c.onHit) out.onHit = f.onHit;
      }
      return out;
    };
    return list.map(o => Object.assign({}, o, o.components ? { components: o.components.map(c => tweak(c, o.generated)) } : {}, o.riders ? { riders: o.riders.map(c => tweak(c, o.generated)) } : {}));
  }

  // add-on spellMod: { reroll?, types? } changes ONE spell damage roll in the turn it's added to
  // (Metamagic): reroll k — Empowered Spell, on the spell component it helps most; types — the
  // spell's damage of a listed type may become any listed type (Transmuted Spell), the best one
  // against each target. An attack spell with several attacks (Scorching Ray) gets the reroll on
  // its first hit only. Returns null when there's nothing in the turn for it to change.
  // "3d8+4" → "24+4": every die at its maximum (Overchannel).
  const maxDice = text => String(text).replace(/(\d+)d(\d+)/g, (m, n, s) => String(Number(n) * Number(s)));
  function withSpellMods(components, mods, vars) {
    let out = components.slice();
    const eligible = c => c.spell && c.dmg && !c.dot && !(c.dice && c.dice.gainOnly) && ["attack", "save", "rider", "auto"].includes(c.type);
    for (const a of mods) {
      const sm = a.spellMod;
      if (sm.reroll !== undefined) {
        const k = num(sm.reroll, vars);
        let best = -1, bestGain = 1e-9;
        out.forEach((c, i) => {
          if (!eligible(c)) return;
          const base = diceMods(c, vars), dmg = fill(c.dmg, vars);
          const plain = base && typeof base === "object" ? base : { min: base === "2024" ? 3 : 0 };
          const gain = damageMeans(dmg, Object.assign({}, plain, { reroll: k })).dice - damageMeans(dmg, plain).dice;
          if (gain > bestGain) { best = i; bestGain = gain; }
        });
        if (best < 0) return null;
        const c = out[best];
        const many = c.type === "attack" && !c.leap && (num(c.count !== undefined ? c.count : 1, vars) > 1 || (c.perSlotAbove && c.perSlotAbove.count));
        if (many) {
          out.push({ type: "rider", on: "firstHit", spell: true, dmg: c.dmg, dmgType: c.dmgType, ignoreResist: c.ignoreResist, tag: c.tag,
            perSlotAbove: c.perSlotAbove && c.perSlotAbove.dmg ? { dmg: c.perSlotAbove.dmg } : undefined,
            dice: Object.assign({}, c.dice, { reroll: sm.reroll, gainOnly: true }) });
        } else {
          out[best] = Object.assign({}, c, { dice: Object.assign({}, c.dice, { reroll: sm.reroll }) });
        }
      }
      // flat: "+ n" on one spell damage roll of the turn (War Magic's Power Surge); max: one spell damage
      // roll's dice at their maximum (Overchannel; dice added by up-casting aren't).
      if (sm.flat !== undefined) {
        // types (Shadowform's Void Empowerment, Import P 3f-2): only a component dealing one of these types.
        const i = out.findIndex(c => eligible(c) && c.type !== "rider" && (!sm.types || [].concat(c.dmgType || []).some(t => sm.types.includes(t))));
        if (i < 0) return null;
        const c = out[i];
        // Once, not on each of several attacks or darts (27 Nov 2026: Magic Missile's darts each took Power Surge's + n).
        const several = num(c.count !== undefined ? c.count : 1, vars) > 1 || !!(c.perSlotAbove && c.perSlotAbove.count);
        if (c.type === "attack" && several) out.push({ type: "rider", on: "firstHit", spell: true, dmg: String(sm.flat), dmgType: c.dmgType, tag: c.tag });
        else if (c.type === "auto" && several) out.push({ type: "auto", spell: true, dmg: String(sm.flat), dmgType: c.dmgType, tag: c.tag });
        else out[i] = Object.assign({}, c, { dmg: `${c.dmg}+${sm.flat}` });
      }
      // prone (Boon of Erupting Spellpower, Import P 3e): every creature the spell damages is knocked Prone.
      if (sm.prone) {
        let any = false;
        out = out.map(c => {
          if (!eligible(c)) return c;
          any = true;
          return c.type === "save" ? Object.assign({}, c, { onFail: c.onFail || { id: "spellOverload", name: "Spell Overload (prone)", effect: { prone: true } }, onSaveFx: { id: "spellOverload", name: "Spell Overload (prone)", effect: { prone: true } } })
            : c.type === "attack" ? Object.assign({}, c, { onHit: c.onHit || { id: "spellOverload", name: "Spell Overload (prone)", effect: { prone: true } } }) : c;
        });
        if (!any) return null;
      }
      // failExtra (Life Channel, Import P 3c): extra damage only on the creature that fails the spell's save: a save component of
      // its own, no damage on a success, the main target only.
      if (sm.failExtra) {
        const sv = out.find(c => c.spell && c.type === "save" && c.dmg);
        if (!sv) return null;
        out.push({ type: "save", ability: sv.ability, dc: sv.dc, dmg: String(sm.failExtra), dmgType: sv.dmgType, tag: sv.tag });
      }
      if (sm.max) {
        let best = -1, bestGain = 1e-9;
        // maxTypes: only damage of these types (Destructive Wrath: lightning or thunder; Import P 3a, 6 Dec 2026).
        const typed = c => !sm.maxTypes || [].concat(c.dmgType || []).some(t => sm.maxTypes.includes(t));
        out.forEach((c, i) => {
          if (!eligible(c) || !typed(c)) return;
          const m = damageMeans(fill(c.dmg, vars)), max = damageMeans(maxDice(fill(c.dmg, vars)));
          const g = (max.dice + max.flat - m.dice - m.flat) * (c.type === "attack" || c.type === "save" ? num(c.count !== undefined ? c.count : 1, vars) : 1);
          if (g > bestGain) { best = i; bestGain = g; }
        });
        if (best < 0) return null;
        out[best] = Object.assign({}, out[best], { dmg: maxDice(fill(out[best].dmg, vars)), dice: undefined });
      }
      // heighten: Heightened Spell, the spell's save (its first save component) at Disadvantage for the
      // main target; the other creatures in an area save as usual.
      if (sm.heighten) {
        const i = out.findIndex(c => c.type === "save" && c.spell && !c.heightened);
        if (i < 0) return null;
        out[i] = Object.assign({}, out[i], { heightened: true });
      }
      if (sm.types) {
        let changed = false;
        // affinity { type, flat } (Elemental Affinity, import package B1): its + n on the first changed roll when its type is in the list
        // and no roll of the spell has it yet (taken as the type chosen; a target resisting it still gets the + n, a small overcount).
        let flat = sm.affinity && sm.types.includes(sm.affinity.type) && !out.some(c => c.flatAdded) ? sm.affinity.flat : null;
        out = out.map(c => {
          if (!eligible(c) || Array.isArray(c.dmgType) || !sm.types.includes(c.dmgType)) return c;
          changed = true;
          const add = flat && c.type !== "rider" && !((c.count !== undefined && c.count !== 1) || (c.perSlotAbove && c.perSlotAbove.count)) ? { dmg: `${c.dmg}+${flat}`, flatAdded: true } : {};
          if (add.dmg) flat = null;
          return Object.assign({}, c, { dmgType: sm.types }, add);
        });
        if (!changed) return null;
      }
      // seek: Seeking Spell (import package B1), a missed spell attack's d20 rolled again: one attack of the cast (the first ray).
      if (sm.seek) {
        const i = out.findIndex(c => c.type === "attack" && c.spell && !c.companion && !c.seek && c.dmg);
        if (i < 0) return null;
        const c = out[i], several = num(c.count !== undefined ? c.count : 1, vars) > 1 || !!(c.perSlotAbove && c.perSlotAbove.count);
        if (several) {
          const n = typeof c.count === "string" && /^\{.*\}$/.test(c.count) ? c.count.slice(1, -1) : String(c.count === undefined ? 1 : c.count);
          out = out.slice();
          out.splice(i, 1, Object.assign({}, c, { count: 1, perSlotAbove: undefined, seek: true }), Object.assign({}, c, { count: `{(${n}) - 1}` }));
        } else out[i] = Object.assign({}, c, { seek: true });
      }
    }
    return out;
  }

  // ---------- spells generated from the library ----------
  // dpr/data/spells_generated.js (window.DPR_SPELLS, from tools/build_spells.py). A build's
  // damageSpells: [id | { id, free?, cost?, minLevel? }] become turn options like hand-written ones:
  // a save (DC "{dc}") or a spell attack ("{dc - 8}" = PB + ability), its dice up-cast per slot,
  // an area catching the other creatures, concentration held by a cast buff (dealing the damage
  // again each later round when the spell does), and a condition on a failed save or a hit for the
  // party simulator. free: a resource for a free cast at its own level (Arma); cost without free:
  // cast only that way, never with slots (Seat). Only spells read cleanly (status "auto") are used.
  // One damage part as an engine component: kind attack (spell attack, count, others), save
  // (area: true = all others, or a number), auto (no roll: Magic Missile), or rider (on the turn's
  // first weapon hit: a smite). perSlotCount: one more ray or dart per slot level above.
  function genComp0(d) {
    const per = Object.assign({}, d.upDice ? { dmg: d.upDice } : {}, d.perSlotCount ? { count: d.perSlotCount } : {});
    const base = d.kind === "attack" ? { type: "attack", count: d.count || 1, toHit: "{dc - 8}" }
      : d.kind === "auto" ? { type: "auto", count: d.count || 1 }
      : d.kind === "rider" ? { type: "rider", on: "firstHit" }
      : { type: "save", ability: d.ability, onSave: d.half ? "half" : "none", count: d.count || 1 };   // count: Melf's meteors
    return Object.assign(base, { dmg: d.dmg, spell: true },
      d.dmgType ? { dmgType: d.dmgType } : {},
      d.kind === "attack" && d.ranged ? { ranged: true } : {},
      d.kind === "rider" && d.weapon ? { weapon: d.weapon } : {},   // a rider's weapon need (a smite: melee; Hail of Thorns: ranged)   // a ranged spell attack (package AD: cover, an enemy within 5 feet)
      d.kind === "save" && d.area ? { area: d.area === true ? "all" : d.area } : {},
      d.kind === "save" && d.area === true && d.areaTargets ? { areaTargets: d.areaTargets } : {},   // the 2024 DMG table's count (areaCaught)
      d.others ? { others: d.others } : {},
      // Chromatic Orb: leaps to another creature on a repeated die. A library spell's leaps carry no flat damage: anything flat on
      // its roll is a feature's "one damage roll" (Elemental Affinity, Empowered Evocation, Power Surge), the main target's only (30 Nov 2026, gap A6).
      d.kind === "attack" && d.leap ? { leap: Object.assign({ flat: false }, d.leap) } : {},
      Object.keys(per).length ? { perSlotAbove: per } : {},
      d.vs ? { vs: d.vs } : {}, d.dot ? { dot: d.dot } : {}, d.save ? { save: d.save } : {}, d.onlyTypes ? { onlyTypes: d.onlyTypes } : {},
      d.bonusAction && d.kind !== "rider" ? { bonusAction: true } : {}, d.roll ? { roll: d.roll } : {}, d.castTurn ? { castTurn: true } : {},
      // Package 7: critOn (Blade of Disaster: 18–20), othersOnly (Detonate's blast: the other creatures, not the target), if (Lightning Ring: "{front}").
      d.critOn ? { critOn: d.critOn } : {}, d.othersOnly ? { othersOnly: true } : {}, d.if !== undefined ? { if: d.if } : {});
  }
  // escalate (Curse of Agony, Import P 3f-5): the damage die's mean on each later save, the component carrying it.
  function genComp(d, ...rest) { const c = genComp0(d, ...rest); return d && d.escalate && c ? Object.assign(c, { escalate: d.escalate }) : c; }
  // A build's at-will turn (no cost, no slot, casts nothing), or the option named `name`: what a
  // smite or mark from the library is added to.
  const baseOption = (options, name) => options.find(o => (name ? o.name === name : !o.cost && !o.slot && !o.startsBuff && !o.bonusAction));

  function genSpell(ref, options = []) {
    const r = typeof ref === "string" ? { id: ref } : ref;
    const lib = (typeof window !== "undefined" && window.DPR_SPELLS) || {};
    const g0 = lib[r.id];
    if (!g0 || g0.status !== "auto" || !g0.dpr) return null;
    // A Spell Mastery or Signature Spell entry gets its own name (the spell's ordinary entry stays).
    // via (a charged item, 24 Nov 2026): the item's own entry beside the spell's ordinary one, named for it and its level.
    const tagged = r.atWill ? " (Spell Mastery)" : r.signature ? " (Signature Spell)" : r.via ? ` (${r.via}${r.castLevel && r.castLevel > g0.level ? `, L${r.castLevel}` : ""})` : "";
    const g = tagged ? Object.assign({}, g0, { name: g0.name + tagged }) : g0;
    const d = g.dpr, id = `gen:${r.id}`;
    // atWill (Spell Mastery): at its own level with no slot, any number of times.
    // freeLevel: the slot level a free cast counts as (an Arma's Conjure Minor Elementals at 5th).
    // castLevel with a cost (a charged item's spell): cast from the item's charges at that level, never with slots (slot.fixed).
    const slot = r.castLevel && r.cost && !r.free ? { min: g.level, fixed: r.castLevel } : g.level > 0 && !(r.cost && !r.free) && !r.atWill ? Object.assign({ min: g.level, free: r.free }, r.freeLevel ? { freeLevel: r.freeLevel } : {}) : undefined;
    const cost = r.cost && !r.free ? r.cost : undefined;
    // weaponAttacks (Swift Quiver, 19 Nov 2026): cast with the bonus action alongside the turn's attack, its attacks being the
    // build's own weapon attack (d.count of them; d.ammunition: only with a weapon that fires Ammunition) that turn, and as the
    // bonus action on later turns while it's up, the bonus action being free (a Drake's bite or the like is weighed against it).
    if (d.kind === "weaponAttacks") {
      const base = baseOption(options, r.with);
      const wpn = base && base.components.find(c => c.type === "attack" && c.tag === "weapon" && !c.othersOnly && (!d.ammunition || c.ammunition));
      if (!wpn) return null;
      const extra = Object.assign({}, wpn, { count: d.count || 1 });
      const buff = { id, name: g.name, start: "cast", concentration: !!g.concentration, minSlot: g.level,
        components: [Object.assign({}, extra, { bonusAction: true, laterTurns: true })] };
      const option = { name: `${g.name} + ${base.name}`, minLevel: r.minLevel, components: base.components.concat(extra), bonusAction: true, slot, cost, startsBuff: id, generated: r.id };
      return { option, buff, follow: [] };
    }
    // A mark (Hunter's Mark, Hex, Divine Favor): cast with the bonus action alongside the turn's
    // attack, then its dice on every hit while it lasts. castAction (Conjure Minor Elementals): cast
    // with the action, no attack that turn. A ref's dmgType narrows the damage type.
    if (d.kind === "mark") {
      const buff = { id, name: g.name, start: "cast", concentration: !!g.concentration, minSlot: g.level,
        riders: [Object.assign({ on: "everyHit", dmg: d.dmg, spell: true }, r.dmgType || d.dmgType ? { dmgType: r.dmgType || d.dmgType } : {}, d.upDice ? { perSlotAbove: Object.assign({ dmg: d.upDice }, d.upEvery ? { every: d.upEvery } : {}) } : {},
          d.meleeOnly ? { meleeOnly: true } : {})] };
      if (d.lasts) buff.lasts = d.lasts;
      if (d.moves) buff.moves = true;   // moved with a bonus action when its creature drops (Hex, Hunter's Mark; package AH, AH11)
      if (d.castAction) return { option: { name: g.name, minLevel: r.minLevel, components: [], slot, cost, startsBuff: id, generated: r.id }, buff };
      const base = baseOption(options, r.with);
      if (!base) return null;
      return { option: { name: `${g.name} + ${base.name}`, minLevel: r.minLevel, components: base.components, bonusAction: true, slot, cost, startsBuff: id, generated: r.id }, buff };
    }
    // A summon (Summon Beast, Summon Fey, ...): cast with the action, then its attacks every round
    // while the caster concentrates, at the caster's spell attack ({dc - 8}), counted as the caster's
    // damage. {slot} is the level it was cast at (half of it in attacks; + it in damage). The party
    // simulator also fields the creature as a body enemies can attack (sim/fight/).
    if (d.kind === "summon") {
      const cr = d.creature;
      // Animate Objects: commanded with the bonus action (that turn too); its Slam up-cast per slot.
      const atk = Object.assign({ type: "attack", count: cr.count, toHit: "{dc - 8}", dmg: cr.attack.dmg, dmgType: cr.attack.dmgType, tag: `summon:${r.id}`, companion: true },
        cr.attack.upDice ? { perSlotAbove: { dmg: cr.attack.upDice } } : {});
      // ref.noConc (Create Thrall, Dragon Companion, Beasts of Ill Omen): cast without concentration.
      // A summon with no concentration in its text (Battle Familiar, package 8), or ref.noConc.
      const buff = { id, name: g.name, start: "cast", concentration: !r.noConc && g.concentration !== false, minSlot: g.level,
        components: [Object.assign({}, atk, cr.bonusAction ? { bonusAction: true } : {})] };
      return { option: { name: g.name, minLevel: r.minLevel, components: cr.bonusAction ? [atk] : [], bonusAction: !!cr.bonusAction, slot, cost, startsBuff: id, generated: r.id }, buff };
    }
    const comp = genComp(d);
    // Package AP23 (Q9): an extra part's own effect (Prismatic Spray's Violet ray beside its Indigo one), id'd apart.
    const specOf = (x, sid, name) => {
      const spec = { id: sid, name, effect: x.effect, magical: true, concentration: !!g.concentration, repeatSave: !!x.effectRepeat };
      if (x.effectSave) spec.save = x.effectSave;
      if (x.effectTurns) spec.turns = x.effectTurns;
      if (x.effectSpec) Object.assign(spec, x.effectSpec);
      return spec;
    };
    if (d.effect) {
      const spec = { id, name: g.name, effect: d.effect, magical: true, concentration: !!g.concentration, repeatSave: !!d.effectRepeat };
      if (d.effectSave) spec.save = d.effectSave;
      // effectRepeatSave (Grasping Vine's grapple, package 4a): lands with no save, then a save of that ability each turn ends it.
      if (d.effectRepeatSave) spec.repeatWith = d.effectRepeatSave;
      if (d.maxSize !== undefined) spec.maxSize = d.maxSize;   // only creatures of this size or smaller (4: Huge)
      if (d.advFromSize) spec.advFromSize = d.advFromSize;
      if (d.effectTurns) spec.turns = d.effectTurns;
      if (d.effectOnCrit) spec.onCrit = true;   // only on a Critical Hit (Flurry's Restrained, Import P 3f-5 fixes)
      if (d.onlyTypes) spec.onlyTypes = d.onlyTypes;   // Heat Metal: only creatures holding or wearing metal
      if (d.savesIfImmune) spec.savesIfImmune = d.savesIfImmune;   // Illusory Dragon: creatures immune to Frightened aren't affected
      // Package AP23: effectSpec, the rest of an effect's spec as the party simulator reads it (conditions, endsOnDamage, maxHpLeft, chance,
      // threeOfAKind, thenOnCaster, untilCasterTurn...).
      if (d.effectSpec) Object.assign(spec, d.effectSpec);
      comp[d.kind === "attack" || d.kind === "rider" ? "onHit" : "onFail"] = spec;
    }
    // ref.addDmg: damage the caster's features add to the spell's main roll ("{cha}": Agonizing Blast
    // on each beam; "{wis}": Potent Spellcasting on a cantrip).
    if (r.addDmg) comp.dmg = `${comp.dmg}+${r.addDmg}`;
    // ref.dc: the spell's own DC (an item's: an Azorius Guild Signet's Ensnaring Strike).
    if (r.dc !== undefined) { comp.dc = r.dc; if (comp.onHit) comp.onHit.dc = r.dc; if (comp.onFail) comp.onFail.dc = r.dc; }
    const comps = [comp].concat((d.extra || []).map((x, k) => { const c = genComp(x); if (x.effect) c[x.kind === "attack" || x.kind === "rider" ? "onHit" : "onFail"] = specOf(x, `${id}:${k + 1}`, x.effectName || g.name); return c; }),
      (d.extraRiders || []).map(x => genComp(Object.assign({ kind: "rider" }, x))));
    // A smite: the build's attack (at-will, or the named option) with the spell's dice on the first hit.
    // singleAttack (Booming Blade): the Magic action makes one weapon attack, not the bonus action.
    let name = g.name, bonusAction = !!d.bonusAction;
    if (d.kind === "rider") {
      const base = baseOption(options, r.with);
      if (!base) return null;
      // Package S: the spell's own parts (a smite's dice) marked, for the turn that holds it for a crit (on: "anyCrit").
      for (const c of comps) c.smitePart = true;
      // The weapon's riders come along (Sneak Attack, Radiant Strikes, Divine Strike, an item's dice): 30 Nov 2026, found building import
      // package B1: a single attack had dropped them.
      let weapon = d.singleAttack ? [Object.assign({}, base.components.find(x => x.type === "attack"), { count: 1 })].filter(x => x.type).concat(base.components.filter(x => x.type === "rider")) : base.components;
      // spellAbility (True Strike): the attack at the spell attack ({dc - 8}), and its {mod} damage as
      // the spellcasting modifier ({smod}).
      if (d.spellAbility) weapon = weapon.map(x => (x.type !== "attack" ? x : Object.assign({}, x, { toHit: "{dc - 8}", dmg: String(x.dmg).replace(/\{mod\}/g, "{smod}") })));
      // oneAdv (Zephyr Strike): Advantage on one of the turn's attacks.
      if (d.oneAdv) weapon = weapon.flatMap(x => {
        if (x.type !== "attack" || x.othersOnly) return [x];
        const rest = typeof x.count === "number" ? x.count - 1 : String(x.count).replace(/\}$/, " - 1}");
        return [Object.assign({}, x, { count: 1, roll: "adv" }), Object.assign({}, x, { count: rest })];
      });
      comps.unshift(...weapon);
      name = `${base.name} + ${g.name}`;
      bonusAction = !d.singleAttack;
    } else if (d.withAttack) {
      // Cast with the bonus action alongside the turn's own attack (Spiritual Weapon).
      const base = baseOption(options, r.with);
      if (base) { comps.unshift(...base.components); name = `${g.name} + ${base.name}`; }
    }
    // An explicit repeat is the spell's later-turns damage (not on the casting turn); without one, the
    // spell's own damage again each round, the casting turn included (Moonbeam, Spirit Guardians).
    const repeatComp = d.repeat ? Object.assign(genComp(d.repeat), { laterTurns: true }) : Object.assign({}, comp, { onHit: undefined, onFail: undefined, bonusAction: undefined });
    // Damage again on later turns needs a buff (with concentration, or without: Crown of Stars).
    const buff = g.concentration || d.ongoing
      ? Object.assign({ id, name: g.name, start: "cast", concentration: !!g.concentration, minSlot: g.level, components: d.ongoing ? [repeatComp].concat((d.alsoOngoing || []).map(genComp)) : [] },   // alsoOngoing: Storm Sphere's lightning bolts
        d.buffExtra || {})   // buffExtra (Rain of Fire, Combustion; Import P 3f-5): the buff's own fields (Advantage on its spell attacks, riders)
      : null;
    // castNoDamage: nothing when it appears (Guardian of Faith; Spirit Guardians and the other lingering spells whose damage
    // comes on the creatures' turns): the buff's damage, from the casting round on, is all of it. A condition on a failed
    // save (Dirge's Prone) stays on the cast, with no damage of its own.
    const castComps = !d.castNoDamage ? comps : comp.onHit || comp.onFail ? [Object.assign({}, comp, { dmg: "0", perSlotAbove: undefined })] : [];
    const option = { name, minLevel: r.minLevel, components: castComps, bonusAction, slot, cost, startsBuff: buff ? buff.id : undefined, generated: r.id };
    // Package S (Adam, 7 Dec 2026): a spell cast immediately after a hit (a smite, Ensnaring Strike, Hail of Thorns) is paid only on a turn that
    // hits; a smite can also be held for a crit.
    if (d.kind === "rider" && !d.singleAttack && !d.spellAbility) { option.payOnHit = true; if (/Smite$/.test(r.id) || r.id === "runeStrike") option.critSmite = true; }
    // followUp (Call Lightning, Flame Blade, Vampiric Touch): on later turns the caster can use its
    // action to do it again, with no slot, only while the spell is up. One option per slot level the
    // spell can be cast at, each needing the spell up at that level (its dice up-cast to match).
    const follow = [];
    if (d.followUp && buff && !tagged) {
      for (let L = Math.max(1, g.level); L <= 9; L++) {
        const fc = genComp(Object.assign({}, d.followUp, { upDice: undefined }));
        if (d.followUp.upDice && L > g.level) fc.dmg = addDamage(fc.dmg, d.followUp.upDice, L - g.level);
        fc.needsBuff = `${id}@${L}`;
        follow.push({ name: `${g.name} again${L > g.level ? ` (L${L})` : ""}`, minLevel: r.minLevel, components: [fc], generated: r.id, followUp: true });
      }
    }
    return { option, buff, follow };
  }

  // A build's spell entries as { id, ... } (strings become { id }), from build.spells and the older
  // build.damageSpells, each id once (fresh objects, so the caller can add to them).
  function spellRefs(build) {
    // A Spell Mastery (atWill) or Signature Spell entry is kept beside the spell's ordinary one.
    // So is a charged item's (via: one entry for each item and cast level).
    // So is a free once-a-day cast (arma, seat) beside the class's own entry (Import P 3f-4 check, 7 Dec 2026: before, a Spell-Storing Item's,
    // a species' or a feat's free cast of a spell the class also lists was merged away).
    const seen = new Set(), key = r => `${r.id}|${r.atWill ? "w" : ""}${r.signature ? "s" : ""}${r.arma ? "a" : ""}${r.seat ? "t" : ""}${r.via ? `v:${r.via}:${r.castLevel || ""}` : ""}`;
    return [].concat(build.damageSpells || [], build.spells || []).map(r => Object.assign({}, typeof r === "string" ? { id: r } : r))
      .filter(r => r.id && !seen.has(key(r)) && seen.add(key(r)));
  }

  // This part's names, for the others.
  Object.assign(E, {
    withSpellDamage, maxDice, withSpellMods, genComp, baseOption, genSpell, spellRefs
  });
})();
