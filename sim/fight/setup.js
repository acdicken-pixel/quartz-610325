// The fight engine: fight setup (everything that doesn't change during the fight) and conditions on the party.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.SIM._fight.
(function () {
  "use strict";
  const E = window.SIM._fight = window.SIM._fight || { link: [] };
  // From the parts before this one.
  const {
    A, DEFAULTS, ROW, SIM, cache, character, condImmune, conditionsOf, dayShapeOf, evalNum, price, weights
  } = E;
  // From the parts after this one: functions, bound once every part has loaded (the last file runs E.link).
  let allyBuff, allyUp, allySave, auraOn, blessP, dmg, score, standing, standingP;
  E.link.push(() => { ({
    allyBuff, allyUp, allySave, auraOn, blessP, dmg, score, standing, standingP
  } = E); });

  // ---------- fight setup (everything that doesn't change during the fight) ----------
  const BLESS = { id: "bless", name: "Bless", toHit: 2.5 };
  // A character's turn in round r with no bonus action and no spell slot (it went on a bonus-action spell cast with a slot that round),
  // or (bonusOnly) with no bonus action only: a bonus action that isn't a slotted spell (Wild Shape, Second Wind, Lay on Hands, Help, a
  // cantrip). Package AF (12 Dec 2026): the 2024 rule ("a creature that casts a spell with a spell slot as a bonus action can't cast
  // another spell using a spell slot on the same turn") binds only the slotted spell; before, every bonus action took the turn's slot
  // too, so a Druid's Wild Shape in the round its plan cast Conjure Animals dropped the cast.
  const limitedVariant = (r, bonusOnly) => (bonusOnly ? { key: `limitB${r}`, limitBonusRound: r } : { key: `limit${r}`, limitRound: r });
  const VARIANTS = {
    base: { key: "base" },
    noConc: { key: "noConc", noConcentration: true },
    blessed: { key: "blessed", roundBuffs: () => [BLESS] },
    adv: { key: "adv", roundBuffs: () => [{ id: "adv", name: "Advantage", advantage: true }] },
    crit: { key: "crit", roundBuffs: () => [{ id: "crit", name: "Paralyzed target", advantage: true, autoCrit: true }] },
    slowed: { key: "slowed", profShift: { ac: -2, dex: -2 } },
    // Block 9: Disadvantage on its attacks (it's poisoned, frightened, restrained or blinded).
    dis: { key: "dis", roundBuffs: () => [{ id: "dis", name: "Disadvantage", disadvantage: true }] },
    // Creature spellcasting: the creature has cast Shield (+5 AC).
    shielded: { key: "shielded", profShift: { ac: 5 } },
  };
  // The same pricing without Reckless Attack (class templates): any variant, keyed apart.
  const noReck = v => Object.assign({}, v, { key: `${v.key}|noReck`, noReckless: true });
  // The same pricing without the Ready action (import package B1).
  const noRdy = v => Object.assign({}, v, { key: `${v.key}|noReady`, noReady: true });
  // Without Arcane Jolt (import package B2): its use heals instead.
  const noJolt = v => Object.assign({}, v, { key: `${v.key}|noJolt`, dropAddons: ["Arcane Jolt"] });

  // ---------- conditions on the party (building block 9) ----------
  // Which conditions do what to a character (2024 rules glossary):
  //   lose     no turn (and no reactions; concentration ends)
  //   attacked enemies attack it with Advantage (melee taken as the usual case: Prone included)
  //   crit     melee hits on it are crits (paralyzed, unconscious)
  //   dis      its own attacks have Disadvantage
  //   charmed  it can't attack the charmer: one of the creatures standing
  const COND = {
    lose: ["incapacitated", "paralyzed", "petrified", "stunned", "unconscious"],
    attacked: ["blinded", "paralyzed", "petrified", "prone", "restrained", "stunned", "unconscious"],
    crit: ["paralyzed", "unconscious"],
    dis: ["blinded", "frightened", "poisoned", "restrained"],
  };
  // Combined chance of any of these conditions on character ci.
  const condP = (S, ci, list) => {   // a loop, the same product as the reduce it replaced (speed only, 4 Dec 2026)
    const m = S.cond[ci] || {};
    let k = 1;
    for (const c of list) { const x = m[c]; k = k * (1 - (x ? x.p : 0)); }
    return 1 - k;
  };
  // Chance a condition lands on character c from one try: on a hit (hitP, when it needs one), then
  // its save (the share that call for one) with c's save bonuses; immunities and Advantage from its
  // features. Returns { p, keep }: keep = the chance it's still on after c's next turn (a repeat save
  // it fails; otherwise it ends then).
  function condLand(F, S, ci, c, cond, d, prof, hitP) {
    const imm = c.immuneConditions || {};
    let immune = 0;
    for (const [src, list] of Object.entries(imm)) {
      if (!list.includes(cond)) continue;
      const share = src === "always" ? 1 : src === "magic" ? d.magic : (F.baseFirst(ci).buffShare[src] || 0);
      immune = 1 - (1 - immune) * (1 - share);
    }
    // globe (Globe of Invulnerability, package 9): creatures' spells don't touch it, so the spell-cast share of tries can't land.
    if (S && S.allyFx && d.magic > 0) immune = 1 - (1 - immune) * (1 - d.magic * allyBuff(S, ci, "globe"));
    // defence.auraImmune (Aura of Devotion): a party member's aura makes it and the allies in its band
    // (otherShare: in the other band) immune to these conditions while that member is standing.
    for (const [k, h] of F.party.entries()) for (const ai of h.auraImmune || []) {
      if (!ai.conditions.includes(cond)) continue;
      if (ai.fromRound && (!S || S.r < ai.fromRound)) continue;   // fromRound (Tremor Totem): planted after round 1's Rage
      const share = (h === c || h.position === c.position ? 1 : ai.otherShare) * standingP(F, S, k);
      immune = 1 - (1 - immune) * (1 - share);
    }
    // allyEffect.immuneConds (Freedom of Movement from a Cunning beast, Import P 3f): immune while the effect is on it.
    if (S && S.allyFx) for (const x of S.allyFx) if (x.targets.includes(ci) && (((SIM.SPELLS[x.spell] || {}).allyEffect || {}).immuneConds || []).includes(cond)) immune = 1 - (1 - immune) * (1 - allyUp(S, x));
    if (immune >= 1) return { p: 0, keep: 0 };
    const aura = auraOn(F, c);
    const bonus = aura + 2.5 * blessP(F, S, ci) + allySave(S, ci);
    const saves = Object.entries(d.saves || {}).map(([ab, sh]) => {
      const adv = c.advSaves.includes(ab) || c.condAdvantage.includes(cond);
      // spellResist (Spell Resistance): Advantage on the share of tries that come from its spells.
      // advSavesShare (Motivational Speech): Advantage on that save in a share of the tries, as spellResist's.
      // spellAdv (Circle of Power, package 8): an ally spell giving Advantage on the spell-cast share, as Spell Resistance.
      const sr = Math.max(c.spellResist && (!c.spellResistAbs || c.spellResistAbs.includes(ab)) ? 1 : 0, S && S.allyFx ? allyBuff(S, ci, "spellAdv") : 0);
      // advWis (Beacon of Hope, import package B1): an ally spell giving Advantage on WIS saves.
      const wis = ab === "wis" && S && S.allyFx ? allyBuff(S, ci, "advWis") : 0;
      const m = adv ? 0 : 1 - (1 - sr * (d.magic || 0)) * (1 - ((c.advSavesShare || {})[ab] || 0)) * (1 - wis);
      return { sh, adv, ab, pf: (1 - m) * DPR.saveFail(prof.saveDC, c.saves[ab] + bonus, adv, c.halflingLuck) + m * DPR.saveFail(prof.saveDC, c.saves[ab] + bonus, true, c.halflingLuck) };
    });
    const pf = saves.length ? saves.reduce((s, x) => s + x.sh * x.pf, 0) : 1;
    // d.hit / d.save: the shares of tries that need a hit / call for a save (taken as independent).
    const onHit = d.hit || 0, onSave = saves.length ? d.save || 0 : 0;
    const pre = (1 - immune) * (onHit * hitP + (1 - onHit));
    // pre, onSave, pf, saves: the parts, for rescues spent on the save (block 10).
    // Self-Restoration (endsOnOwnTurn): the condition ends at the end of its next turn, so it never carries into a second.
    const ends = (c.endsOnOwnTurn || []).includes(cond);
    return { p: pre * (onSave * pf + (1 - onSave)), keep: ends ? 0 : (d.repeat || 0) * pf, pre, onSave, pf, saves };
  }
  // Block 10: what stopping condition `cond` on character ci for a round is worth, in the choice's
  // units: its turn's damage if it would lose the turn, the extra damage attacks with Advantage (and
  // crits) on it add, the damage Disadvantage on its attacks costs, a charmer it can't attack. Over
  // the rounds it would last (a failed repeat save keeps it), up to the rounds left in the window.
  function condWorth(F, S, ci, cond, gk, keep, info) {
    const avgR = arr => arr.reduce((s, x) => s + x, 0) / arr.length;
    const own = avgR(F.P(ci, gk).primary);
    let v = 0;
    if (COND.lose.includes(cond)) v += own * F.wDeal;
    if (COND.crit.includes(cond)) v += Math.max(0, info.atkDmgCrit - info.atkDmg) * F.wKeep;
    else if (COND.attacked.includes(cond)) v += Math.max(0, info.atkDmgAdv - info.atkDmg) * F.wKeep;
    if (COND.dis.includes(cond) && !COND.lose.includes(cond)) v += Math.max(0, own - avgR(F.P(ci, gk, VARIANTS.dis).primary)) * F.wDeal;
    if (cond === "charmed") v += own / Math.max(1, standing(F, S)) * F.wDeal;
    return v * Math.min(1 / Math.max(1e-9, 1 - keep), Math.max(1, F.R - S.r + 1));
  }

  // Trial sheets (package AB, the level-up advisor; 9 Dec 2026): cfg.sheets, plain sheets that sit in cfg.party for this run only (a
  // member with one level changed), built here so the page and the workers alike have them. An id names one sheet: its id carries a
  // fingerprint of the sheet, so a changed sheet comes with a new id (prices are kept by build id).
  const trialSeen = new Map();
  function useSheets(sheets) {
    for (const sh of sheets || []) {
      if (!sh || !sh.id || trialSeen.has(sh.id)) continue;
      const build = window.DPR_CLASSES.expand(sh), i = window.DPR_BUILDS.findIndex(b => b.id === sh.id);
      if (i >= 0) window.DPR_BUILDS[i] = build; else window.DPR_BUILDS.push(build);
      trialSeen.set(sh.id, true);
    }
  }

  function setup(userCfg) {
    useSheets(userCfg && userCfg.sheets);
    const cfg = Object.assign({}, DEFAULTS, userCfg);
    const on = cfg.interactions;
    const builds = cfg.party.map(id => window.DPR_BUILDS.find(b => b.id === id)).filter(Boolean);
    // cfg.off { [character id]: [ids or names] } (package U, U9: the Compare page's combos): moves switched off for a what-if: its
    // simulator spells, heals, effect turns, rescues and reactions by id or name. Support has its own switches (cfg.support).
    const party = builds.map(b => character(b, cfg.level)).map((c, ci) => {
      const off = (cfg.off || {})[builds[ci].id];
      if (!off || !off.length) return c;
      // A name matches its variants too (Shield matches "Shield (free)", a seat's free cast).
      const has = x => !!x && (off.includes(x) || off.includes(String(x).replace(/ \(.*\)$/, ""))), keep = x => !has(x.id) && !has(x.name);
      return Object.assign({}, c, { rescues: (c.rescues || []).filter(keep), retaliate: (c.retaliate || []).filter(keep), heals: (c.heals || []).filter(keep),
        spells: (c.spells || []).filter(id => !has(id) && !has((SIM.SPELLS[id] || {}).name)), effectIds: (c.effectIds || []).filter(id => !has(id)) });
    });
    // The same build in two seats (the Party lab's test, 9 Dec 2026: three of one Fighter read 103% down, all alike): the fight's rows are
    // kept by character id, so a second copy gets its own (`<id>#2`). cfg's settings for a character (support, spells, off) stay keyed
    // by its build's id (c.build.id), so every copy has them.
    const copies = {};
    party.forEach((c, ci) => { const n = copies[c.id] = (copies[c.id] || 0) + 1; if (n > 1) party[ci] = Object.assign({}, c, { id: `${c.id}#${n}` }); });
    // Package Y: cfg.monsters ([{ m, count }], named monsters) in place of the template's encounter.
    const enc = cfg.monsters && cfg.monsters.length ? SIM.encounter.named(cfg.monsters, cfg.level, cfg.budgetChars || party.length)
      : SIM.encounter.build(cfg.level, cfg.budgetChars || party.length, cfg.difficulty, cfg.template, cfg.spendBudget, { density: cfg.recipeDensity, recipes: cfg.recipes });
    const capBase = cfg.areaCap !== null && cfg.areaCap !== undefined ? cfg.areaCap : A.areaCap.value[cfg.template];
    // fights is a divisor for this fight's share of each pool: on a weighted day, 1 ÷ its share (not a whole number).
    const shape = dayShapeOf(cfg), planFights = shape ? shape.fights : cfg.mode === "nova" ? 1 : A.sustained.value.fights;
    const fights = shape ? 1 / shape.share : planFights;
    const rests = shape ? shape.rests : cfg.mode === "nova" ? 0 : A.sustained.value.shortRests;
    const R = cfg.rounds;

    const profs = {};
    const creatures = [];
    const roleCount = {};
    for (const g of enc.groups) {
      // Package T (R2, R3): the group's rows mix its creatures' roles; each creature its role's HP and offence (rp, its own profile).
      const prof = g.named ? SIM.enemies.namedProfile(g.named, cfg)
        : SIM.enemies.profile(g.cr, g.legendary, Object.assign({}, cfg, { groupRoles: Array.from({ length: g.count }, (_, i) => g.roles[i % g.roles.length]) }));
      prof.conSave = prof.rows.reduce((s, r) => s + r[ROW.con], 0) / prof.rows.length;
      profs[g.key] = prof;
      for (let i = 0; i < g.count; i++) {
        const role = g.roles[i % g.roles.length], own = (prof.byRole || {})[role];
        const hp = (own && role !== "solo" && own.hp ? own.hp : prof.hp) * cfg.hpScale;
        const roleIndex = roleCount[role] = (roleCount[role] ?? -1) + 1;
        creatures.push({ id: `${g.key}#${i + 1}`, gk: g.key, role, roleIndex, maxHp: hp, lr: prof.legendaryResistance || 0, rp: SIM.enemies.roleProfile(prof, role) });
      }
    }
    const totalHp = creatures.reduce((s, e) => s + e.maxHp, 0);
    const cap = Math.min(capBase, Math.max(0, creatures.length - 1));
    // Areas with the 2024 DMG's counts (plan/turn.js areaCaught): every other creature there, less the "spread out" 1d3 (2)
    // for templates whose creatures keep apart (A.aoeSpread). Read by price() through cfg (it keys its cache on them).
    cfg._othersAll = Math.max(0, creatures.length - 1);
    cfg._aoeSpread = (A.aoeSpread.value || {})[cfg.template] || 0;
    const groupHpShare = Object.fromEntries(enc.groups.map(g => [g.key, g.count * profs[g.key].hp * cfg.hpScale / totalHp]));

    // Toggles that change a character's own turns: an unticked "precast" support item (e.g.
    // Shillelagh precast before fight) isn't up at the start of fights, so every pricing of that
    // character leaves that fight-start buff out (casting it stays one of its turn choices).
    const pick = (c, s) => { const p = ((cfg.support || {})[c.build.id] || {})[s.id]; return p === undefined ? !!s.default : p; };
    const dropBuffs = party.map(c => c.support.filter(s => s.precast && !pick(c, s)).map(s => s.precast));
    // Sneak Attack without Advantage needs an ally next to the target: taken as there while anyone else
    // in the party fights on the front line, never when no one does (class templates ruling, 27 Oct).
    const alone = party.map((c, ci) => c.sneak && !c.sneakAlone && on && !party.some((o, k) => k !== ci && o.position === "front"));
    // Package AD4: the chance an enemy is within 5 feet of each character (its ranged attacks at Disadvantage then, unless a feat
    // says otherwise), read from who the fight's melee creatures aim at: every creature but artillery stands beside its target,
    // its share of attacks on that character (the targeting's weights) taken as its chance of being next to it. Soldiers here spread
    // over the front line (they lock onto the biggest damage dealer, which isn't priced yet: that needs this chance).
    const near = party.map((c, ci) => Math.round(100 * (1 - creatures.filter(d => d.role !== "artillery")
      .reduce((k, d) => k * (1 - (E.weights(party, d.role, d.roleIndex, cfg.targeting, { soldierEven: true })[ci] || 0)), 1))) / 100);
    // The same cover and range as price() gives character ci (its slot and resource worth, a turn's value: package AD).
    const rangeOf = ci => ({ half: A.cover.value.half, threeQuarters: A.cover.value.threeQuarters, long: A.longRange.value, near: near[ci] || 0 });
    const withOwn = (ci, v) => {
      let out = v;
      if (near[ci] > 0) out = Object.assign({}, out, { key: `${out.key}|near:${near[ci]}`, enemyNear: near[ci] });
      if (dropBuffs[ci].length) out = Object.assign({}, out, { key: `${out.key}|no:${dropBuffs[ci].join(",")}`, dropFightBuffs: dropBuffs[ci] });
      if (alone[ci]) out = Object.assign({}, out, { key: `${out.key}|alone`, allyNear: 0 });
      return out;
    };
    // price() keys its cache on the build, level, monsters, the fight's settings, cap, the day and the variant's key; in one fight
    // only the character, the monster group and the variant change, so the same three give the same answer. Kept here too, so
    // the play-outs' millions of lookups don't rebuild the key (the day as JSON among it) each time (4 Dec 2026: about half a fight).
    const priced = new Map();
    const P = (ci, gk, v = VARIANTS.base) => {
      const k = `${ci}|${gk}|${v.key}`;
      let r = priced.get(k);
      if (r === undefined) { r = price(party[ci].build, cfg.level, profs[gk], cfg, cap, withOwn(ci, v)); priced.set(k, r); }
      return r;
    };
    const baseFirst = ci => P(ci, enc.groups[0].key);
    const totalBase = ci => baseFirst(ci).primary.reduce((s, v) => s + v, 0);
    party.forEach((c, ci) => { c.threat = totalBase(ci); });   // soldiers lock onto the front line's biggest damage dealers (pricing.js weights)
    const byDamage = party.map((c, ci) => ci).sort((a, b) => totalBase(b) - totalBase(a));

    // Support: Bardic Inspiration before each fight.
    const supportOn = (c, id) => {
      if (!on) return null;
      const s = c.support.find(x => x.id === id);
      if (!s) return null;
      const pick = ((cfg.support || {})[c.build.id] || {})[id];
      return (pick === undefined ? s.default : pick) ? s : null;
    };
    const bardIdx = party.findIndex(c => supportOn(c, "bardic"));
    const inspired = new Set();
    // Rescues each character can use this fight (building block 3), with this fight's share of
    // each pool. An inspired ally holds one Bardic Inspiration die a fight, used after a miss or a
    // failed save.
    const rescues = party.map(c => (on ? c.rescues : []).map(r => Object.assign({}, r, {
      // oncePerFight: back at each Initiative roll (Boon of Fate).
      perFight: r.resource ? null : r.oncePerFight ? 1 : cfg.mode === "nova" ? r.uses : (r.uses + rests * r.shortRest) / fights,
    })).map(r => (r.needsPartyInspiration && !party.some(x => x !== c && x.inspireAllies) ? Object.assign(r, { perFight: 0 }) : r)));   // Tireless Reveler (Import P 3b, D6)
    let bardicGiven = 0;
    if (bardIdx >= 0) {
      const s = supportOn(party[bardIdx], "bardic"), bx = party[bardIdx].bardic || {};
      const perSegment = cfg.mode === "nova" ? 1 : fights / (rests + 1);
      // bardic.extraUses: free dice a day on top (Infectious Inspiration); bardic.keep: each die lasts
      // that many uses (Unfailing Inspiration: one that didn't help isn't lost).
      const n = Math.min(party.length - 1, Math.floor((s.uses + (bx.extraUses || 0) / Math.max(1, rests + 1)) / perSegment));
      const keep = bx.keep || 1;
      for (const ci of byDamage.filter(ci => ci !== bardIdx).slice(0, n)) {
        inspired.add(ci);
        // Phase B batch 2 (engine piece 16), all sharing the one die (id "bardic"): College of Valor's
        // Combat Inspiration adds it to a weapon hit's damage (bardic.damage) or to AC against an attack
        // that hits (bardic.ac); College of Creation's Mote of Potential (bardic.mote) also deals the
        // roll as thunder to the target of the attack it helps (a CON save against the bard's DC).
        rescues[ci].push({ id: "bardic", name: "Bardic Inspiration", kind: "die", amount: s.die, on: ["ownAttack", "ownSave"], perFight: keep, from: bardIdx,
          mote: bx.mote ? { dmg: (s.die + 1) / 2, dc: party[bardIdx].dc } : null });
        if (bx.damage && party[ci].weaponUser) rescues[ci].push({ id: "bardic", name: "Combat Inspiration (damage)", kind: "damage", amount: s.die, on: ["ownAttack"], perFight: keep, from: bardIdx });
        if (bx.ac) rescues[ci].push({ id: "bardic", name: "Combat Inspiration (AC)", kind: "subtract", amount: s.die, on: ["attackOnSelf"], reaction: true, perFight: keep, from: bardIdx });
      }
      bardicGiven = Math.min(n, Math.floor(s.uses / perSegment));   // the free ones (Infectious Inspiration) aren't from its pool
    }
    // Heroic Inspiration handed out (build.inspireAllies): the best damage dealers hold a reroll for each
    // stretch between rests, so a share of one a fight.
    if (on) party.forEach((c, gi) => {
      if (!c.inspireAllies) return;
      // perDay: once a day (Rallying Cry), not after each rest.
      const perFight = cfg.mode === "nova" ? 1 : (c.inspireAllies.perDay ? 1 : rests + 1) / fights;
      // Heroic Inspiration can't be held twice: a second giver goes to allies without one.
      for (const ci of byDamage.filter(ci => ci !== gi && !rescues[ci].some(r => r.inspiration)).slice(0, c.inspireAllies.count))
        rescues[ci].push({ id: `inspire:${gi}`, name: c.inspireAllies.name, kind: "reroll", on: ["ownAttack", "ownSave"], perFight, from: gi, inspiration: true });
    });

    // Spells each character may cast, and their slots per fight by level.
    const allowed = party.map(c => (on && cfg.autoSpells ? c.spells.filter(id => ((cfg.spells || {})[c.build.id] || {})[id] !== false) : []));
    const slotsPerFight = party.map(c => {
      const b = {};
      for (const [name, pool] of Object.entries(c.pools)) {
        const m = /^(slot|pact|extra)(\d)$/.exec(name);
        if (!m) continue;
        const perDay = pool.refresh === "short" ? pool.max * (Math.round(rests * (1 - (c.restFail || 0))) + 1) : pool.max;   // restFail: Mist Walker
        b[m[2]] = (b[m[2]] || 0) + perDay / fights;
      }
      return b;
    });

    // Chance a group's creature fails a spell's save, and the share of them it can affect at all.
    const typeNames = window.DPR_ASSUMPTIONS.sim.creatureTypes;
    const saveCache = new Map();
    // shift: the creature's expected save penalty (Bane), as if the DC were that much higher.
    // dis: the creature saves with Disadvantage (Heightened Spell; cancels Magic Resistance's Advantage).
    function spellOdds(gk, spellId, ci, shift = 0, dis = false) {
      const key = `${gk}|${spellId}|${ci}|${shift.toFixed(3)}|${dis ? 1 : 0}`;
      if (saveCache.has(key)) return saveCache.get(key);
      const sp = SIM.SPELLS[spellId], rows = profs[gk].rows;
      const ok = r => {
        const t = typeNames[r[ROW.type]];
        // savesIfImmune "frightened" (Enemies Abound): a creature immune to Frightened succeeds automatically (counted as not affected).
        // maxSize (Wall of Stone's box, package 9): only creatures of this size or smaller (3: Large).
        // conditions (package AO, AO7): a creature immune to the condition the spell makes isn't affected (Stinking Cloud on a poison-immune one).
        return (!sp.onlyTypes || sp.onlyTypes.includes(t)) && (!sp.notTypes || !sp.notTypes.includes(t)) && !(sp.savesIfImmune === "frightened" && r[ROW.frightImmune] === 1)
          && !(cfg.condImmunity !== false && condImmune(r, conditionsOf(sp)))
          && (sp.maxSize === undefined || (r[16] ?? 2) <= sp.maxSize)
          // grounded (Levitate, package AP23 Q3): a creature with a fly speed is free to move: not affected.
          && !(sp.grounded && cfg.controlAP23 !== false && r[ROW.fly] === 1);
      };
      const eligible = rows.filter(ok);
      // No save (Silence): it lands on every creature it can affect.
      const pf = !sp.save ? (eligible.length ? 1 : 0)
        // sp.dc: a feature's own DC ("{8 + pb + str}": Intimidating Presence), else the spell DC.
        : eligible.length ? eligible.reduce((s, r) => s + DPR.saveFail((party[ci].spellDc[spellId] !== undefined ? party[ci].spellDc[spellId] : sp.dc ? Number(DPR.fill(sp.dc, party[ci].vars)) : party[ci].dc) + shift, r[ROW[sp.save]], dis ? (r[ROW.mr] === 1 || sp.saveAdv ? false : "dis") : r[ROW.mr] === 1 || !!sp.saveAdv), 0) / eligible.length : 0;   // saveAdv (package AP, AP6: Dominate while fighting it)
      const out = { typeFrac: eligible.length / rows.length, pf };
      saveCache.set(key, out);
      return out;
    }

    // Share of a group's priced monsters of these creature types (Protection from Evil and Good).
    const typeCache = new Map();
    function typeShare(gk, types) {
      const key = `${gk}|${types.join(",")}`;
      if (!typeCache.has(key)) {
        const rows = profs[gk].rows;
        typeCache.set(key, rows.filter(r => types.includes(typeNames[r[ROW.type]])).length / rows.length);
      }
      return typeCache.get(key);
    }
    // What one spell slot of level L is worth to character ci's own damage plan (block 5): the
    // day's damage (target and other creatures) minus the same day with one slot of that level
    // fewer, priced against the first group's monsters. A pact slot comes back on each short rest,
    // so one fewer removes (rests + 1) uses: the value is per use.
    // Kept in the fight too, by character and level (the rest of the key is the fight's own): the enemies' Counterspell checks
    // ask hundreds of thousands of times a fight, and the key holds the day as JSON (speed only, 4 Dec 2026).
    const slotValues = new Map();
    function slotValue(ci, L) {
      const mine = `${ci}|${L}`;
      if (slotValues.has(mine)) return slotValues.get(mine);
      const v = slotValueOf(ci, L);
      slotValues.set(mine, v);
      return v;
    }
    function slotValueOf(ci, L) {
      const c = party[ci], gk = enc.groups[0].key, prof = profs[gk];
      // Cached across fights, like price(): the same build, level, monsters and day.
      const key = ["slot", c.id, cfg.level, prof.cr, prof.legendary, prof.key, cfg.theme, cfg.acShift, cfg.saveShift, cap, cfg._othersAll, cfg._aoeSpread, R, cfg.mode, shape ? `day${shape.pos}` : "flat", window.DPR_DAY.sig(), dropBuffs[ci].join(","), on, L, JSON.stringify(rangeOf(ci))].join("|");
      if (cache.has(key)) return cache.get(key);
      const kind = ["slot", "extra", "pact"].find(k => c.pools[`${k}${L}`]);
      let v = 0;
      if (kind && on) {
        const ctx = { assumptions: window.DPR_ASSUMPTIONS, pool: "monsterBooks", mr: true, rounds: R, fights: planFights, shortRests: rests, fightWeights: shape ? shape.weights : undefined, restAfter: shape ? shape.restAfter : undefined,
          range: rangeOf(ci), others: cap, countOthers: cap > 0, othersAll: cfg._othersAll, aoeSpread: cfg._aoeSpread, targets: profs[gk].rows, targetCR: profs[gk].cr, dropFightBuffs: dropBuffs[ci].length ? dropBuffs[ci] : undefined };
        const less = DPR.simulateLevel(c.build, cfg.level, Object.assign({}, ctx, { poolDelta: { [`${kind}${L}`]: -1 } }));
        // The full day is the character's usual pricing (per-round averages over the day's fights).
        const p = P(ci, gk), full = shape ? p.dayRate * planFights * R : planFights * p.primary.reduce((s, x, r) => s + x + (cap > 0 ? p.other[r] : 0), 0);
        v = Math.max(0, full - (less.day + (cap > 0 ? less.dayOther : 0)) * planFights * R) / (kind === "pact" ? rests + 1 : 1);
      }
      cache.set(key, v);
      return v;
    }
    // What one use of a build resource (Channel Divinity) is worth to character ci's own damage plan,
    // the same way: the day minus the day with one use fewer (per use: a pool that refills on every
    // short rest loses rests + 1 uses).
    function resourceValue(ci, res) {
      const c = party[ci], gk = enc.groups[0].key, prof = profs[gk], pool = c.pools[res];
      const key = ["res", c.id, cfg.level, prof.cr, prof.legendary, prof.key, cfg.theme, cfg.acShift, cfg.saveShift, cap, cfg._othersAll, cfg._aoeSpread, R, cfg.mode, shape ? `day${shape.pos}` : "flat", window.DPR_DAY.sig(), dropBuffs[ci].join(","), on, res, JSON.stringify(rangeOf(ci))].join("|");
      if (cache.has(key)) return cache.get(key);
      let v = 0;
      if (pool && on) {
        const ctx = { assumptions: window.DPR_ASSUMPTIONS, pool: "monsterBooks", mr: true, rounds: R, fights: planFights, shortRests: rests, fightWeights: shape ? shape.weights : undefined, restAfter: shape ? shape.restAfter : undefined,
          range: rangeOf(ci), others: cap, countOthers: cap > 0, othersAll: cfg._othersAll, aoeSpread: cfg._aoeSpread, targets: profs[gk].rows, targetCR: profs[gk].cr, dropFightBuffs: dropBuffs[ci].length ? dropBuffs[ci] : undefined,
          allyNear: alone[ci] ? 0 : undefined };
        const less = DPR.simulateLevel(c.build, cfg.level, Object.assign({}, ctx, { poolDelta: { [res]: -1 } }));
        const p = P(ci, gk), full = shape ? p.dayRate * planFights * R : planFights * p.primary.reduce((s, x, r) => s + x + (cap > 0 ? p.other[r] : 0), 0);
        v = Math.max(0, full - (less.day + (cap > 0 ? less.dayOther : 0)) * planFights * R) / (pool.refresh === "short" ? rests + 1 : 1);
      }
      cache.set(key, v);
      return v;
    }

    // Help as a bonus action (Fey Gift): this fight's share of the day's uses.
    const helps = party.map(c => (on && cfg.autoSpells ? c.helps : []).map(h => Object.assign({}, h, { perFight: cfg.mode === "nova" ? h.uses : h.uses / fights })));

    // Block 7: max HP (Aid cast each morning, a toggle: +5 to the three with the least HP, its 2nd-level
    // slot a day charged at its worth to the caster's plan), and the temporary HP each fight starts
    // with (Inspiring Leader after every rest: (rests + 1) grants spread over the day's fights).
    // Package 2 (20 Nov 2026): spells cast each morning, each from its caster's lowest slot of the spell's level or above, a slot a day
    // charged like Aid's. morning: [{ ci, slot, spell }]. Aid: each caster in party order on the three with the least max HP not Aided yet
    // (two Aids don't stack). Death Ward: on the character most likely to go down (cfg.start.wardOrder, from the first pass; before it,
    // the least max HP), each caster on the next one not warded yet. wards: [ci] (this fight's share of one use, wardLeft in the state).
    const maxHp = party.map(c => c.hp), morning = [], aided = new Set(), wards = [];
    const morningSlot = (ci, min) => Object.keys(slotsPerFight[ci]).map(Number).filter(L => L >= min && slotsPerFight[ci][L] * fights >= 1 - 1e-9).sort((a, b) => a - b)[0];
    const castMorning = (ci, spell, L) => { morning.push({ ci, slot: L, spell }); slotsPerFight[ci][L] = Math.max(0, slotsPerFight[ci][L] - 1 / fights); };
    party.forEach((c, ci) => {
      const s = supportOn(c, "aid"), L = s && morningSlot(ci, s.slot || 2);
      if (!s || !L) return;
      const to = party.map((_, x) => x).filter(x => !aided.has(x)).sort((x, y) => party[x].hp - party[y].hp).slice(0, s.targets || 3);
      if (!to.length) return;
      for (const k of to) { maxHp[k] += s.hp || 5; aided.add(k); }
      castMorning(ci, "aid", L);
    });
    // Heroes' Feast (package 5, Adam, 23 Nov 2026): a 6th-level slot each morning, the first caster's only (a second Feast adds nothing):
    // the whole party gains +2d10 (11) max HP and HP, Poison resistance, and immunity to Frightened and Poisoned.
    const feasted = party.findIndex(c => supportOn(c, "heroesFeast") && morningSlot(party.indexOf(c), supportOn(c, "heroesFeast").slot || 6));
    if (feasted >= 0) {
      const s = supportOn(party[feasted], "heroesFeast");
      castMorning(feasted, "heroesFeast", morningSlot(feasted, s.slot || 6));
      party.forEach((c, k) => {
        maxHp[k] += s.hp || 11;
        if (!c.resist.includes("poison")) c.resist = c.resist.concat("poison");
        const imm = c.immuneConditions || {};
        c.immuneConditions = Object.assign({}, imm, { always: (imm.always || []).concat(["frightened", "poisoned"]) });
      });
    }
    const wardOrder = (cfg.start && cfg.start.wardOrder) || party.map((_, x) => x).sort((x, y) => maxHp[x] - maxHp[y]);
    party.forEach((c, ci) => {
      const s = supportOn(c, "deathWard"), L = s && morningSlot(ci, s.slot || 4);
      const to = s && L && wardOrder.find(x => !wards.includes(x));
      if (to === undefined || !s || !L) return;
      wards.push(to);
      castMorning(ci, "deathWard", L);
    });
    // Tasha's Bubbling Cauldron (package 3): a 6th-level slot each morning for its potions (the heal with morning: "cauldron"); without the
    // cast, no potions.
    const brewed = new Set();
    party.forEach((c, ci) => {
      const s = supportOn(c, "cauldron"), L = s && morningSlot(ci, s.slot || 6);
      if (!s || !L) return;
      brewed.add(`${ci}|cauldron`);
      castMorning(ci, "tashasBubblingCauldron", L);
    });
    // Package 8 (Adam, 23 Nov 2026): Goodberry each morning (a 1st-level slot: its heal with morning "goodberry"), and Mage Armor on a
    // caster wearing no armour (a 1st-level slot; AC 13 + DEX, shield and bonuses, when that's higher).
    party.forEach((c, ci) => {
      const g = supportOn(c, "goodberry"), Lg = g && morningSlot(ci, g.slot || 1);
      if (g && Lg) { brewed.add(`${ci}|goodberry`); castMorning(ci, "goodberry", Lg); }
      const s = supportOn(c, "mageArmor"), ac = s ? evalNum(s.ac, c.vars) : 0, L = s && ac > c.ac && morningSlot(ci, s.slot || 1);
      if (s && L) { c.ac = ac; castMorning(ci, "mageArmor", L); }
    });
    // Package 10 (Adam, 23 Nov 2026: "Simulator decides"): Animate Dead and Create Undead each morning. The caster's whole slots of 3rd
    // level and above, the ones worth least to its own plan first (slotValue), go to undead while the creatures a slot keeps are worth
    // more over the day than the slot: their expected damage a round against this fight's creatures, times the rounds and fights of the
    // day, times assumption undead.upShare (the share of those rounds they're up and commanded). At 6th level and above, Create Undead's
    // Ghouls when they're worth more than Animate Dead's Skeletons. Each creature is its own body (below); at most undead.maxBodies a caster.
    const undeadKept = party.map(() => []);   // [{ spell, def, n }]
    // undeadPlan[ci] (churn, day.js): the kept kind, creatures a slot raises, one creature's damage a round, each slot level's worth.
    const undeadPlan = party.map(() => null);
    {
      // Priced against the level's standard targets (the DPR page's monster pool), not this fight's creatures, so the count is the
      // same in every fight of a day (the day carries each undead's HP from fight to fight by its place in the list).
      const rows = window.DPR_ASSUMPTIONS.pools.monsterBooks.byLevel[cfg.level - 1].targets, U = A.undead.value;
      // A slot's worth to the caster's own plan over the day, against those targets (one creature, the day's shape without its position).
      const refSlotValue = (ci, L) => {
        const c = party[ci], kind = ["slot", "extra"].find(k => c.pools[`${k}${L}`]);
        const key = ["undeadSlot", c.id, cfg.level, R, cfg.mode, shape ? `${shape.fights}|${(shape.weights || []).join(",")}|${(shape.restAfter || []).join(",")}` : `flat${planFights}`,
          window.DPR_DAY.sig(), on, L].join("|");
        if (cache.has(key)) return cache.get(key);
        let v = 0;
        if (kind) {
          const ctx = { assumptions: window.DPR_ASSUMPTIONS, pool: "monsterBooks", mr: true, rounds: R, fights: planFights, shortRests: rests,
            fightWeights: shape ? shape.weights : undefined, restAfter: shape ? shape.restAfter : undefined };
          const full = DPR.simulateLevel(c.build, cfg.level, ctx), less = DPR.simulateLevel(c.build, cfg.level, Object.assign({}, ctx, { poolDelta: { [`${kind}${L}`]: -1 } }));
          v = Math.max(0, (full.day - less.day) * planFights * R);
        }
        cache.set(key, v);
        return v;
      };
      const perRound = def => {
        const m = DPR.damageMeans(def.attack.dmg);
        return def.attack.count * rows.reduce((s, row) => { const h = DPR.hitChances(def.attack.toHit, row[0], 20, "normal"); return s + h.p * (m.dice + m.flat) + h.c * m.dice; }, 0) / rows.length;
      };
      party.forEach((c, ci) => {
        if (!supportOn(c, "undead")) return;
        const kinds = ["animateDead", "createUndead"].filter(id => c.spells.includes(id)).map(id => ({ id, u: SIM.SPELLS[id].undead }));
        if (!kinds.length) return;
        const slots = [];
        for (const L of Object.keys(slotsPerFight[ci]).map(Number).filter(x => x >= 3)) {
          for (let k = 0; k < Math.floor(slotsPerFight[ci][L] * fights + 1e-9); k++) slots.push(L);
        }
        slots.sort((x, y) => refSlotValue(ci, x) - refSlotValue(ci, y) || x - y);
        let count = 0;
        // Undead Thralls (Import P 3a): Animate Dead once a day without a slot, and every cast one level higher.
        // Undead that don't carry over from day to day (the default, U.carryOver false; Dungeon Mister rates Animate Dead 2/5: they "probably
        // won't survive the whole 24hrs") are only those a cast raises fresh (Animate Dead: one at 3rd level), not the four it reasserts.
        const ub = c.undeadBoost, perSlot = (u, L) => ((U.carryOver || !u.animate) ? u.perSlot : u.animate)[Math.min(9, L + (ub ? ub.up : 0))] || 0;
        if (ub && ub.free && kinds.some(k => k.id === "animateDead")) {
          const u = kinds.find(k => k.id === "animateDead").u, n = Math.min(perSlot(u, u.minSlot), U.maxBodies);
          undeadKept[ci].push({ spell: "animateDead", def: u, n });
          undeadPlan[ci] = { spell: "animateDead", perSlot: u.animate || u.perSlot, minSlot: u.minSlot, perRound: perRound(u), free: n, refValue: Object.fromEntries([3, 4, 5, 6, 7, 8, 9].map(x => [x, refSlotValue(ci, x)])) };
          count += n;
        }
        for (const L of slots) {
          // One bonus action commands one spell's group (Adam, 23 Nov): once a kind is kept, only that kind.
          const kept0 = undeadKept[ci][0];
          const best = kinds.filter(k => L >= k.u.minSlot && (!kept0 || kept0.spell === k.id)).map(k => {
            const n = Math.min(perSlot(k.u, L), U.maxBodies - count);
            return { k, n, worth: n * perRound(k.u) * R * fights * U.upShare };
          }).sort((a, b) => b.worth - a.worth)[0];
          if (!best || best.n <= 0 || !(best.worth > refSlotValue(ci, L))) continue;
          castMorning(ci, best.k.id, L);
          count += best.n;
          // (Undead raised between fights to replace the fallen are always fresh: animate, not the reassert count.)
          undeadPlan[ci] = { spell: best.k.id, perSlot: best.k.u.animate || best.k.u.perSlot, minSlot: best.k.u.minSlot, perRound: perRound(best.k.u),
            refValue: Object.fromEntries([3, 4, 5, 6, 7, 8, 9].map(x => [x, refSlotValue(ci, x)])) };
          const kept = undeadKept[ci].find(x => x.spell === best.k.id);
          if (kept) kept.n += best.n; else undeadKept[ci].push({ spell: best.k.id, def: best.k.u, n: best.n });
        }
      });
    }
    const aid = morning.find(m => m.spell === "aid") || null;   // older readers
    // Block 10: healing between fights (the day model) used slots and Lay on Hands from the day's
    // supply: each fight's share is that much smaller, and the slots' worth to the caster's damage
    // plan comes off its damage, spread over the day's rounds (drainRound).
    const drain = (cfg.start && cfg.start.drain) || party.map(() => null);
    const drainRound = party.map((c, ci) => ((drain[ci] || {}).cost || 0) / (fights * R));
    party.forEach((c, ci) => {
      for (const [L, n] of Object.entries((drain[ci] || {}).slots || {})) {
        if (slotsPerFight[ci][L] !== undefined) slotsPerFight[ci][L] = Math.max(0, slotsPerFight[ci][L] - n / fights);
      }
    });
    const startTemp = party.map(() => 0), startTempBy = party.map(() => ({}));   // startTempBy[k]: { giver: its part } (8 Dec 2026)
    const tempTo = (k, v, ci) => { if (v > startTemp[k] + 1e-12) { startTemp[k] = v; startTempBy[k] = { [ci]: v }; } };
    // Arcane Ward (import package B2): full in the first pass (made in the morning); the day model's typical start in the second.
    const startWard = party.map((c, ci) => (on && c.arcaneWard ? (cfg.start && cfg.start.ward ? cfg.start.ward[ci] : c.arcaneWard) : 0));
    // tempSrc: each character's other sources of temporary HP at the fight's start, { amount, share } (the share of fights it's there).
    const tempSrc = party.map(() => []);
    if (on) for (const c of party) {
      if (!c.tempHpRest || ((cfg.support || {})[c.build.id] || {}).tempHpRest === false) continue;
      const share = cfg.mode === "nova" ? 1 : Math.min(1, (rests + 1) / fights);
      party.slice(0, c.tempHpRest.targets || 6).forEach((_, k) => { tempTo(k, c.tempHpRest.amount * share, party.indexOf(c)); tempSrc[k].push({ amount: c.tempHpRest.amount, share, ci: party.indexOf(c) }); });
    }
    // Temporary HP to the party once a long rest (Greater Mark of Hospitality): the day's first fight, so a share of 1 / fights.
    if (on) for (const c of party) {
      if (!c.tempHpDay) continue;
      const share = cfg.mode === "nova" ? 1 : 1 / Math.max(1, fights);
      party.slice(0, c.tempHpDay.targets || 6).forEach((_, k) => { tempTo(k, c.tempHpDay.amount * share, party.indexOf(c)); tempSrc[k].push({ amount: c.tempHpDay.amount, share, ci: party.indexOf(c) }); });
    }
    // Temporary HP of its own at the start of every fight (World Tree's Vitality Surge on raging).
    if (on) party.forEach((c, k) => {
      if (!c.fightTemp) return;
      const share = c.fightTempShare * (c.fightTempRound1 ? 1 - ((baseFirst(k).bonusByRound || [])[0] || 0) : 1);
      tempTo(k, c.fightTemp * share, k);
      tempSrc[k].push({ amount: c.fightTemp, share, ci: k });
    });
    // Motivational Speech (package 5, Adam, 23 Nov 2026): cast before the fight (a minute's warning) by the first caster with it, from its
    // lowest slot of 3rd level or above, on five allies: 5 temporary HP (+5 a slot level above 3rd), Advantage on WIS saves while they last,
    // and Advantage on the attack after the hit that takes them (assumption motivationalSpeech). Temporary HP don't add up: where a larger
    // source is up (Inspiring Leader), that one is kept and the Speech ends. So it's cast in the share of fights where at least one target
    // gains (castShare, its slot charged in that share), and each target has it in the fights no larger source covers (speech[k]).
    // When its 3rd-level slots run out over the day, the next slot up (lowest first, as the morning casts): parts [{ slot, share }].
    const speech = party.map(() => 0), speechBy = { ci: -1, parts: [], share: 0, temp: 0 };
    {
      const ci = party.findIndex(c => supportOn(c, "motivationalSpeech"));
      const s = ci >= 0 ? supportOn(party[ci], "motivationalSpeech") : null;
      if (s) {
        const base = s.temp || 5, min = s.slot || 3;
        const free = party.map((_, k) => 1 - Math.min(1, tempSrc[k].filter(x => x.amount >= base).reduce((m, x) => Math.max(m, x.share), 0)));
        const to = party.map((_, k) => k).sort((x, y) => free[y] - free[x] || maxHp[x] - maxHp[y]).slice(0, s.targets || 5);
        let need = Math.max(0, ...to.map(k => free[k])), castShare = 0, tempSum = 0;
        for (const L of Object.keys(slotsPerFight[ci]).map(Number).filter(x => x >= min).sort((a, b) => a - b)) {
          const take = Math.min(need, slotsPerFight[ci][L]);
          if (take <= 1e-9) continue;
          slotsPerFight[ci][L] -= take; need -= take; castShare += take; tempSum += take * base * (1 + L - min);
          speechBy.parts.push({ slot: L, share: take });
        }
        const temp = castShare > 0 ? tempSum / castShare : 0;
        if (castShare > 1e-9) {
          for (const k of to) {
            speech[k] = Math.min(free[k], castShare);
            // Its temporary HP in the fights it's up, a larger source's in the fights that one covers (the expectation startTemp holds).
            const largest = tempSrc[k].filter(x => x.amount >= temp).reduce((m, x) => (!m || x.amount * x.share > m.amount * m.share ? x : m), null), larger = largest ? largest.amount * largest.share : 0;
            if (speech[k] * temp + larger > startTemp[k] + 1e-12) { startTemp[k] = speech[k] * temp + larger; startTempBy[k] = { [ci]: speech[k] * temp }; if (largest) startTempBy[k][largest.ci] = (startTempBy[k][largest.ci] || 0) + larger; }
            // Advantage on WIS saves while its temporary HP last: the share of the fight's rounds they're taken to last.
            const rounds = A.motivationalSpeech.value.rounds;
            party[k].advSavesShare = Object.assign({}, party[k].advSavesShare, { wis: speech[k] * Math.min(1, rounds / R) });
          }
          Object.assign(speechBy, { ci, share: castShare, temp });
        }
      }
    }
    // Spells cast before each fight, their slots charged in the share of fights they're cast: preFight [{ ci, spell, parts [{ slot, share }] }]
    // (state.js charges them, day.js takes them from the day's slots). preFightFx: ally effects they leave on (S.allyFx at the fight's start).
    const preFight = speechBy.ci >= 0 ? [{ ci: speechBy.ci, spell: "motivationalSpeech", parts: speechBy.parts }] : [], preFightFx = [];
    // Take up to `need` of a fight's casts from caster ci's slots of level min or above, lowest first.
    const takePre = (ci, min, need) => {
      const parts = [];
      for (const L of Object.keys(slotsPerFight[ci]).map(Number).filter(x => x >= min).sort((a, b) => a - b)) {
        const take = Math.min(need, slotsPerFight[ci][L]);
        if (take <= 1e-9) continue;
        slotsPerFight[ci][L] -= take; need -= take; parts.push({ slot: L, share: take });
      }
      return parts;
    };
    // Death Armor (package 7, Adam, 23 Nov 2026): before each fight (an hour: one fight), from the lowest slot of 2nd level or above, on the
    // front-line ally most hit in melee, taken as the lowest AC on the front line (then the most HP); a second caster on the next one.
    party.forEach((c, ci) => {
      const s = supportOn(c, "deathArmor");
      if (!s) return;
      const k = party.map((_, x) => x).filter(x => party[x].position !== "back" && !preFightFx.some(f => f.targets.includes(x)))
        .sort((x, y) => party[x].ac - party[y].ac || maxHp[y] - maxHp[x])[0];
      if (k === undefined) return;
      const parts = takePre(ci, s.slot || 2, 1), share = parts.reduce((t, x) => t + x.share, 0);
      if (!(share > 1e-9)) return;
      preFight.push({ ci, spell: "deathArmor", parts });
      preFightFx.push({ ci, spell: "deathArmor", targets: [k], p: share });
    });
    // Jim's Glowing Coin (package 8): before each fight from the lowest slot of 2nd level or above (one caster): each group's creatures
    // that fail a WIS save roll initiative with Disadvantage, taken as coinInit (−3.3) on their place in the fixed order.
    const coinInit = {};
    {
      const ci = party.findIndex(c => supportOn(c, "jimsGlowingCoin"));
      const s = ci >= 0 ? supportOn(party[ci], "jimsGlowingCoin") : null;
      const parts = s ? takePre(ci, s.slot || 2, 1) : [], share = parts.reduce((t, x) => t + x.share, 0);
      if (share > 1e-9) {
        preFight.push({ ci, spell: "jimsGlowingCoin", parts });
        for (const g of enc.groups) { const o = spellOdds(g.key, "jimsGlowingCoin", ci); coinInit[g.key] = share * o.typeFrac * o.pf * A.jimsGlowingCoin.value.initDis; }
      }
    }
    // Heals that aren't spells: this fight's share of the pool (Lay on Hands) or uses (Second Wind).
    const heals = party.map((c, ci) => (on && cfg.autoSpells ? c.heals : []).filter(h => !h.morning || brewed.has(`${ci}|${h.morning}`)).map(h => Object.assign({}, h, {
      perFight: h.pool ? (cfg.mode === "nova" ? h.pool : Math.max(0, h.pool - (((drain[ci] || {}).pools || {})[h.id] || 0)) / fights)
        : (cfg.mode === "nova" ? h.uses : (h.uses + rests * h.shortRest) / fights),
      // What an HP of it healed in this fight costs the choice (Adam, 7 Nov 2026): 1 when what the fight leaves of
      // it heals between fights anyway (a pool's leftover, dayModel's poolLeft; uses the build heals with at a rest,
      // restHeals), so healing HP early is only worth what it does beyond that. 0 in the day's last fight, in Nova,
      // and for uses nothing heals with later (this fight's share is lost if unused).
      laterWorth: cfg.healCharge === false || cfg.mode === "nova" || (shape && shape.pos >= shape.fights - 1) ? 0
        : h.pool || (c.restHeals || []).some(r => r.heal === h.id) ? 1 : 0,
    })));

    // Block 8: pets and summons as bodies. Each can be targeted like a character (the same role
    // rules), has its own HP distribution, and its owner's damage from it (components with its tag)
    // counts only while it's out and standing. precast: the support toggle that has it out at the
    // start of each fight (a pet: the drake, the steed); whileBuff: it exists while the owner's
    // plan has that buff up (a summon: the construct).
    const bodies = on ? party.flatMap((c, ci) => c.bodies.map(b => {
      const s = b.precast ? c.support.find(x => x.id === b.precast) : null;
      return {
        owner: ci, id: `${c.id}:${b.id}`, name: b.name, def: b, ac: b.ac, hp: b.hp, position: b.position || "front", saves: b.saves,
        resist: b.resist || [], immune: b.immune || [], vuln: [], buffResist: {}, reduce: null, grantsAdvantage: false, advSaves: [], melee: true,
        startIn: b.whileBuff ? 0 : s ? (pick(c, s) ? 1 : 0) : 1,
      };
    })) : [];
    // Package 10: each kept undead creature its own body, there from the fight's start (def.undead: its attack, commanded by the bonus action).
    // Undead Thralls (Import P 3a): + HP (Undead Fortitude) and + necrotic on each hit (Withering Strike).
    // Aura of Hate (Oathbreaker 7, Import P 3e): the party's strongest one (a creature benefits from one paladin only), + its CHA to the
    // melee attacks of every fiend and undead on the party's side: the undead here, the priced summons and steeds by their tags below.
    const hate = Math.max(0, ...party.map(c => (c.auraOfHate ? c.auraOfHate.amount : 0)));
    const boosted0 = (c, d) => (c.undeadBoost ? Object.assign({}, d, { hp: d.hp + c.undeadBoost.hp, attack: Object.assign({}, d.attack, { dmg: `${d.attack.dmg}+${c.undeadBoost.dmg}` }) }) : d);
    // An archer with a melee weapon as good (Skeletons: Shortbow and Shortsword alike) closes in to melee under the aura: front, with the bonus.
    const closeIn = x => (hate > 0 && x.position === "back" && x.melee ? Object.assign({}, x, { position: "front", attack: x.melee }) : x);
    const boosted = (c, d) => { const x = boosted0(c, closeIn(d)); return hate > 0 && x.position !== "back" ? Object.assign({}, x, { attack: Object.assign({}, x.attack, { dmg: `${x.attack.dmg}+${hate}` }) }) : x; };
    if (on && hate > 0) {
      cfg._tagPlus = {};
      party.forEach(c => (c.bodies || []).forEach(b => {
        if (b.position === "back") return;   // melee weapon attacks only
        if (b.ctype === "fiend" || b.ctype === "undead") (cfg._tagPlus[c.build.id] = cfg._tagPlus[c.build.id] || {})[b.tag] = hate;
      }));
    }
    party.forEach((c, ci) => undeadKept[ci].forEach(u0 => { const u = Object.assign({}, u0, { def: boosted(c, u0.def) }); for (let k = 0; k < u.n; k++) bodies.push({
      owner: ci, id: `${c.id}:${u.spell}${k}`, name: `${u.def.name} ${k + 1}`, def: Object.assign({ undead: true, spell: u.spell }, u.def), ac: u.def.ac, hp: u.def.hp,
      position: u.def.position, saves: u.def.saves, resist: u.def.resist || [], immune: u.def.immune || [], vuln: u.def.vuln || [], buffResist: {}, reduce: null,
      grantsAdvantage: false, advSaves: [], melee: u.def.position !== "back", startIn: 1,
    }); }));
    const undeadOf = party.map((_, ci) => bodies.map((b, k) => k).filter(k => bodies[k].owner === ci && bodies[k].def.undead));
    const bodyIdx = party.map((_, ci) => bodies.map((b, k) => k).filter(k => bodies[k].owner === ci));
    // The owner's turn priced without the body's attacks.
    const noBody = tag => ({ key: `nobody:${tag}`, dropTags: [tag] });
    // A summon's chance of having been cast by round r: the share of the day's fights whose plan
    // has cast it by then (its turn label contains castMatch).
    const castBy = (k, r) => {
      const b = bodies[k], p = P(b.owner, enc.groups[0].key), rr = Math.min(r, R);
      return p.turns.filter(f => f.slice(0, rr).some(t => (t || "").includes(b.def.castMatch))).length / Math.max(1, p.turns.length);
    };

    // ---------- on-hit / on-failed-save effects (building block 1) ----------
    // Chance an effect lands on a group's creature, given it was hit (or caught): the share of priced
    // monsters it can affect (size) × their chance to fail the save (none: always). Large or bigger
    // creatures save with Advantage when advFromSize says so; Magic Resistance for spells.
    const sizeIdx = 16;
    const effectCache = new Map();
    function effectOdds(gk, spec, ci, shift = 0) {   // shift: the creature's save penalty (Bane)
      const key = `${gk}|${spec.id}|${ci}|${shift.toFixed(3)}`;
      if (effectCache.has(key)) return effectCache.get(key);
      const c = party[ci], rows = profs[gk].rows;
      const eligible = rows.filter(r => (spec.maxSize === undefined || (r[sizeIdx] ?? 2) <= spec.maxSize)
        && (!spec.onlyTypes || spec.onlyTypes.includes(typeNames[r[ROW.type]]))
        && !(spec.savesIfImmune === "frightened" && r[ROW.frightImmune] === 1)   // Illusory Dragon's fear (package 7)
        && !(cfg.condImmunity !== false && condImmune(r, conditionsOf(spec)))   // package AO (AO7), AP13: a feature's effect, its conditions named or read off
        && !(spec.grounded && cfg.controlAP23 !== false && r[ROW.fly] === 1));   // package AP23 (Q3)
      const dc = (spec.dc !== undefined ? evalNum(spec.dc, c.vars) : c.dc) + shift;
      // saveBest [abilities]: the creature's choice of save, the better one (a Grapple: STR or DEX).
      const pf = !spec.save ? 1 : eligible.length ? eligible.reduce((s, r) => s + Math.min(...(spec.saveBest || [spec.save]).map(ab => DPR.saveFail(dc, r[ROW[ab]],
        (spec.magical && r[ROW.mr] === 1) || (spec.advFromSize !== undefined && (r[sizeIdx] ?? 2) >= spec.advFromSize)))), 0) / eligible.length : 0;
      // repeatWith (Grasping Vine's grapple): no save to land; the repeat save is of this ability.
      const pfRepeat = !spec.repeatWith ? pf : eligible.length ? eligible.reduce((s, r) => s + DPR.saveFail(dc, r[ROW[spec.repeatWith]],
        (spec.magical && r[ROW.mr] === 1) || (spec.advFromSize !== undefined && (r[sizeIdx] ?? 2) >= spec.advFromSize)), 0) / eligible.length : 0;
      const out = { share: eligible.length / rows.length, pf, p: (eligible.length / rows.length) * pf, pfRepeat };
      effectCache.set(key, out);
      return out;
    }
    // The best turn a character can take that uses effect `id` this round, priced by the DPR engine
    // with the buffs it usually has up (those up in at least half the day's fights).
    const tvCache = new Map();
    function turnValueFor(ci, gk, id, r, concOwner) {
      const key = `${ci}|${gk}|${id}|${r}|${concOwner ? 1 : 0}`;
      if (tvCache.has(key)) return tvCache.get(key);
      const base = P(ci, gk);
      const concIds = new Set(Object.values(party[ci].build.levels).flatMap(s => (s.buffs || []).filter(x => x.concentration).map(x => x.id)));
      const buffIds = Object.entries(base.buffShare).filter(([b, s]) => s >= 0.5 && !(concOwner && concIds.has(b))).map(([b]) => b);
      const tv = DPR.turnValue(party[ci].build, cfg.level, {
        targets: profs[gk].rows, mr: true, range: rangeOf(ci), others: cap, countOthers: cap > 0, othersAll: cfg._othersAll, aoeSpread: cfg._aoeSpread, dropFightBuffs: dropBuffs[ci].length ? dropBuffs[ci] : null,
      }, id, buffIds, Math.max(0, R - r));
      tvCache.set(key, tv);
      return tv;
    }

    // A character's attacks against group gk: hit chance, damage per hit, whether they already
    // have Advantage (so Lucky's Advantage adds nothing), attacks a turn.
    const atkCache = new Map();
    const attackInfo = (ci, gk) => {
      const key = `${ci}|${gk}`;
      if (atkCache.has(key)) return atkCache.get(key);
      const p = P(ci, gk), hit = p.hitPct, n = p.attacks;
      // perHit: what turning one miss into a hit adds (the engine's main-attack hit value), or the
      // round's damage per expected hit when the build has no plain at-will attack.
      const out = { hit, n, perHit: p.hitValue !== null && p.hitValue !== undefined ? p.hitValue : hit ? p.primary.reduce((s, v) => s + v, 0) / R / (n * hit) : 0,
        hasAdv: !!p.hasAdv, hitAdv: p.hitAdv !== null && p.hitAdv !== undefined ? p.hitAdv : hit };
      atkCache.set(key, out);
      return out;
    };

    // Alert's Initiative Swap (2024 PHB; Adam, 7 Nov 2026): right after initiative, a holder may swap its
    // score with one willing ally. setup() only applies the swaps in cfg.initSwapForced ([[holder, ally], …],
    // in order); fight() picks them by playing each one that matters. c.init stays as rolled;
    // only the turn order's scores change (F.initSwap records each swap for the page).
    const partyInit = Math.max(0, ...party.map(c => c.partyInit || 0));   // Adventurer's Atlas (Cartographer): the best one counts
    // Ambush (Battle Master, import package B2): + the die's mean to initiative when this fight's dice exceed the plan's own use by one.
    const ambushOn = party.map((c, i) => {
      if (!on || !c.ambush || !c.pools.superiority) return false;
      const perFight = c.pools.superiority.max * (rests + 1) / fights;
      return perFight - ((baseFirst(i).spend || {}).superiority || 0) >= 1;
    });
    // Package Y (Y8): cfg.surprised "party" or "monsters": that side rolls initiative with Disadvantage (2024), its mean 3.325 lower.
    const surP = cfg.surprised === "party" ? A.surpriseInit.value : 0, surM = cfg.surprised === "monsters" ? A.surpriseInit.value : 0;
    const scores = party.map((c, i) => 10 + c.init + partyInit + 0.1 - surP + (ambushOn[i] ? ((c.vars.sd || 8) + 1) / 2 : 0));
    const enemyScores = enc.groups.map(g => 10 + profs[g.key].init - surM - (coinInit[g.key] || 0));   // Jim's Glowing Coin (package 8)
    const initSwap = [];
    for (const [h, a] of (cfg.initSwap !== false && cfg.initSwapForced) || []) {
      initSwap.push({ holder: h, ally: a, holderName: party[h].build.name, allyName: party[a].build.name, from: scores[h] - 0.1, to: scores[a] - 0.1 });
      [scores[h], scores[a]] = [scores[a], scores[h]];
    }
    // The swaps a holder could still make from this order: only those that change how many enemy groups
    // act before one of the two (any other swap changes nothing in a fixed order).
    const ahead = s => enemyScores.filter(e => e > s).length;
    const swapOptions = h => (cfg.initSwap === false || !party[h].initSwap ? []
      : party.map((_, a) => a).filter(a => a !== h && ahead(scores[a]) !== ahead(scores[h])));
    const weights = Object.assign({}, A.choiceWeights.value, cfg.choiceWeights || {});
    // Party members tied on initiative (11 Dec 2026, Adam: "Initiative ties on party side is fine as proposed"; the 2024 rule: the players
    // choose the order among tied characters). Seat order decided it before, so reordering the seats moved results. Now: the higher DEX
    // score first; then the party's own choice, taken as casters (a full caster's or pact class first) before the rest of the back line
    // before the front line; then the higher maximum HP; the build id only as a last resort (two copies of one build).
    const CASTERS = ["wizard", "sorcerer", "cleric", "druid", "bard", "warlock"];
    const tieKey = party.map(c => {
      const sh = c.build.sheet, sc = sh && window.DPR_CLASSES && DPR_CLASSES.scoresAt ? DPR_CLASSES.scoresAt(sh, cfg.level) : null;
      // The sheet's classes are by level ({ 1: "wizard", 2: "wizard", ... }): its main class is the one with most levels so far.
      const n = {};
      if (sh && sh.classes) for (let l = 1; l <= cfg.level; l++) { const k = sh.classes[l]; if (k) n[k] = (n[k] || 0) + 1; }
      const top = Object.keys(n).sort((x, y) => n[y] - n[x])[0];
      const caster = top ? CASTERS.includes(top) : Object.keys(c.pools || {}).filter(k => /^(slot|pact)/.test(k)).length >= 2;
      return { dex: sc && sc.dex !== undefined ? sc.dex : 10 + 2 * ((c.vars && c.vars.dex) || 0), tier: caster ? 0 : c.position === "back" ? 1 : 2, hp: c.maxHp || c.hp || 0, id: c.build.id };
    });
    const pcTie = (i, j) => { const x = tieKey[i], y = tieKey[j]; return y.dex - x.dex || x.tier - y.tier || y.hp - x.hp || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0); };
    const turns = [
      ...party.map((c, i) => ({ kind: "pc", i, score: scores[i] })),
      ...enc.groups.map((g, k) => ({ kind: "enemy", key: g.key, score: enemyScores[k] })),
    ].sort((a, b) => b.score - a.score || (a.kind === "pc" && b.kind === "pc" ? pcTie(a.i, b.i) : 0));

    // Package AH (AH11, 14 Dec 2026): each character's marks that move with a bonus action when their creature drops (Hex,
    // Hunter's Mark): id, concentration, and the mean of their dice on a hit (unscaled by slot).
    // The spell's buff is the plan engine's "gen:<spell id>" (plan/spells.js).
    const markMoves = party.map(c => {
      const lib = window.DPR_SPELLS || {}, seen = new Map();
      for (const s of DPR.spellRefs(c.build)) {
        const g = lib[s.id], id = `gen:${s.id}`;
        if (!g || !g.dpr || !g.dpr.moves || seen.has(id)) continue;
        const m = DPR.damageMeans(String(g.dpr.dmg));
        seen.set(id, { id, conc: !!g.concentration, mean: m.dice + m.flat });
      }
      return [...seen.values()];
    });

    return {
      cfg, on, party, enc, profs, creatures, totalHp, cap, fights, shape, R, P, baseFirst, byDamage, inspired, bardIdx, near, markMoves,
      allowed, slotsPerFight, spellOdds, turns, initSwap, swapOptions, groupHpShare, rescues, attackInfo, effectOdds, turnValueFor, rests, typeShare, helps, slotValue, resourceValue,
      maxHp, startTemp, startTempBy, startWard, aid, morning, wards, speech, speechBy, preFight, preFightFx, undeadKept, undeadOf, undeadPlan, speechHitP: A.motivationalSpeech.value.hitP, heals, bodies, bodyIdx, noBody, castBy, drain, drainRound,
      // Block 10: each character's (and pet's) HP distribution at the start of the fight, from the day model.
      startHp: cfg.start ? cfg.start.hp : null, startBodyHp: cfg.start ? cfg.start.bodyHp : null, startExhaust: cfg.start ? cfg.start.exhaust || null : null,
      slotParty: cfg.start ? cfg.start.slotParty : null,   // slots' worth to the party (slotCharge)
      // This fight's share of each character's other resources (uses a day, short rests included).
      // A bard's own "bardic" pool (dice it spends in the simulator: Cutting Words, Unsettling Words)
      // loses the dice given before the fight.
      resPerFight: party.map((c, ci) => Object.fromEntries(Object.entries(c.pools).filter(([k]) => !/^(slot|pact|extra)\d$/.test(k)).map(([k, p]) => {
        const r = p.refresh;
        const perDay = r === "short" ? p.max * (rests + 1) : typeof r === "number" ? p.max + r * rests
          : typeof r === "object" ? p.max + (r.short || 0) * Math.min(r.times || 1, rests) : p.max;
        // precastCost (package W, W5): a body summoned before each fight that spends this pool (the Wildfire Spirit: a Wild Shape use).
        const pre = (c.build.bodies || []).filter(bd => bd.precastCost && bd.precastCost[k] && (bd.minLevel || 1) <= cfg.level && ((cfg.support || {})[c.build.id] || {})[bd.precast] !== false)
          .reduce((s, bd) => s + bd.precastCost[k], 0);
        return [k, Math.max(0, perDay / fights - (k === "bardic" && ci === bardIdx ? bardicGiven : 0) - (k === "superiority" && ambushOn[ci] ? 1 : 0) - pre)];
      }))),
      effectChoice: on && cfg.autoSpells,
      formCache: new Map(),   // transformations: each form's damage against each group, and the best form
      creatureSpells: on && cfg.creatureSpells,
      // Whether any of these creatures casts spells at all (Silence is only offered then).
      enemyCasters: on && cfg.creatureSpells && enc.groups.some(g => ((profs[g.key].spellcasting || {}).any || 0) > 0),
      partyHp: maxHp.reduce((s, x) => s + x, 0),
      // What the choices maximise (choiceWeights; cfg.choiceWeights from the party page's "Choices favour"), and one HP
      // of each side in the choices' score units: wDeal for enemy HP (and slot worth), wKeep for party HP.
      weights, wDeal: weights.removed / totalHp, wKeep: weights.taken / maxHp.reduce((s, x) => s + x, 0),
      // usesConc: the share of fights its plan concentrates, on a buff (concShare) or (8 Dec 2026, Adam: "Yes, build it") on a
      // concentration damage spell: Call Lightning, Moonbeam, Spirit Guardians, Conjure Animals are cast buffs, which concShare's buffs
      // don't count, so before a failed concentration save never cut their damage (Spirit Guardians at 8: 15.7 a round, 7.4 without).
      // Counted when its damage without concentration is lower. Investigated first (OPEN_QUESTIONS, package V): the swings it seemed
      // to cause came from the test harness's look-ahead without heal replay, not from this.
      usesConc: party.map((c, ci) => {
        const share = baseFirst(ci).concShare;
        if (share > 0 || !on) return share;
        const st = DPR.buildAtLevel(c.build, cfg.level);
        if (!(st.castBuffs || []).some(b => b.concentration)) return 0;
        const gk = enc.groups[0].key, sum = v => P(ci, gk, v).primary.reduce((s, x) => s + x, 0);
        return sum(VARIANTS.base) > sum(VARIANTS.noConc) + 1e-6 ? 1 : 0;
      }),
    };
  }

  // This part's names, for the others.
  Object.assign(E, {
    BLESS, limitedVariant, VARIANTS, noReck, noRdy, noJolt, COND, condP, condLand, condWorth, setup
  });
})();
