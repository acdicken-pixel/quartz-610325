// The level-up advisor's options (package AB, imports/AB_LEVEL_UP_ADVISOR_RULINGS.md; Adam, 9 Dec 2026: "Start building").
// For a sheet and the level it's going to, every pick that level calls for, each as a copy of the sheet with only that level
// changed (the rest as the plan has it): the class the level goes to (each class it has; new classes with dips on), a subclass
// where the level picks one, an ASI (+2, +1/+1, each feat the simulator plays), the sub-choices the level grants (invocations,
// maneuvers, Metamagic, fighting styles ...) and new spells. The sheet's own pick is "the plan".
"use strict";
(function () {
  const ABILS = ["str", "dex", "con", "int", "wis", "cha"], SUB_LEVEL = 3;
  const C = () => window.DPR_CLASSES, clone = x => JSON.parse(JSON.stringify(x));
  const parse = v => { const [cls, sub] = String(v || "").split(":"); return { cls, sub: sub || null }; };
  const ab = x => x.toUpperCase();
  // A short fingerprint of a sheet, so a trial build's id changes whenever its sheet does (the workers price by id).
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

  // The class levels the sheet has after level L: { cls: n }.
  function counts(sheet, L) {
    const n = {};
    for (let l = 1; l <= L; l++) { const c = parse((sheet.classes || {})[l]).cls; if (c) n[c] = (n[c] || 0) + 1; }
    return n;
  }
  // The ability a class leans on: a full caster's (and a Warlock's) spellcasting ability; for the others, STR or DEX (the higher).
  function mainAbility(sheet, cls, sc) {
    const d = C().CLASSES[cls] || {};
    if (d.spell && (d.caster === "full" || d.caster === "pact" || cls === "warlock")) return d.spell;
    return (sc.dex || 0) > (sc.str || 0) ? "dex" : "str";
  }
  // Meets a class's multiclassing prerequisite (2024: 13 in its main abilities; any one of a list's alternatives).
  const meets = (cls, sc) => ((C().CLASSES[cls] || {}).prereq || []).every(([abs, min]) => abs.some(a => (sc[a] || 0) >= min));

  // ---------- weapons (Adam, 9 Dec 2026: "I am open to characters changing what weapons they use in the name of optimisation") ----------
  // What a pick needs in hand, and the weapons that fit, best first (the simulator's weapon table: builds/classes.js WEAPONS).
  const NEEDS = { archery: "ranged", sharpshooter: "ranged", dueling: "oneHand", greatWeaponFighting: "twoHand", greatWeaponMaster: "twoHand",
    polearmMaster: "polearm", crossbowExpert: "handCrossbow", twoWeaponFighting: "dual", dualWielder: "dual" };
  const KIND_WORDS = { ranged: "a ranged weapon", oneHand: "a one-handed weapon and a shield", twoHand: "a two-handed weapon", polearm: "a polearm", handCrossbow: "a hand crossbow", dual: "two light weapons", finesse: "a finesse weapon" };
  const CHOICES = {
    ranged: [["longbow"], ["heavyCrossbow"], ["shortbow"], ["lightCrossbow"]],
    twoHand: [["greatsword"], ["maul"], ["greataxe"], ["glaive"], ["greatclub"]],
    oneHand: [["longsword", true], ["warhammer", true], ["rapier", true], ["morningstar", true], ["mace", true]],
    polearm: [["glaive"], ["halberd"], ["quarterstaff", true], ["spear", true]],
    handCrossbow: [["handCrossbow", true]],
    dual: [["scimitar", false, "shortsword"], ["shortsword", false, "scimitar"], ["handaxe", false, "handaxe"], ["dagger", false, "dagger"]],
    finesse: [["rapier", true], ["shortsword", true], ["dagger", true]],
  };
  // Martial weapons: a class trained in them (its own, or by multiclassing into it).
  function martial(sheet, L) {
    const CL = C(), n = counts(sheet, L), first = parse((sheet.classes || {})[1]).cls;
    return Object.keys(n).some(c => (c === first ? CL.CLASSES[c].weapons : (CL.CLASSES[c].multi || {}).weapons) === "martial");
  }
  // The gear for a need: the first weapon of its list the character is trained in (a DEX character takes finesse and ranged ones
  // before STR ones); { weapon, offhand, shield }, or null.
  function gearFor(sheet, L, need, sc) {
    const W = C().WEAPONS, ok = id => W[id] && (W[id].cat !== "martial" || martial(sheet, L));
    const dexy = (sc.dex || 0) > (sc.str || 0), list = (CHOICES[need] || []).filter(([id]) => ok(id));
    if (dexy && need === "oneHand") list.sort((a, b) => (W[b[0]].props.includes("finesse") ? 1 : 0) - (W[a[0]].props.includes("finesse") ? 1 : 0));
    const pick = list[0];
    return pick ? { weapon: pick[0], offhand: pick[2] || null, shield: !!pick[1] } : null;
  }
  // Does the sheet's weapon at L already meet the need?
  function fits(sheet, L, need) {
    const k = C().levelState(sheet, L), w = k.w || {}, p = w.props || [], id = k.sheet.weapon;
    return need === "ranged" ? p.includes("ranged") : need === "twoHand" ? p.includes("twoHanded") && !p.includes("ranged") && (p.includes("heavy") || id === "greatclub")
      : need === "oneHand" ? !p.includes("twoHanded") && !p.includes("ranged") && !k.off : need === "polearm" ? ["glaive", "halberd", "quarterstaff", "spear", "pike"].includes(id)
        : need === "handCrossbow" ? id === "handCrossbow" : need === "dual" ? !!k.off : need === "finesse" ? p.includes("finesse") : true;
  }
  // The gear from level L on: a gear row at L (later rows of the plan, within the levels played, go: the trial keeps its weapon).
  // A weapon fighting style that no longer fits the new weapon moves to the one that does (the 2024 styles retrain with the class's
  // levels; Adam: "open to characters changing what weapons they use"). Returns the words for the label ("" when nothing moved).
  const WEAPON_STYLES = ["archery", "dueling", "greatWeaponFighting", "twoWeaponFighting"];
  function withGear(sh, L, g, keep) {
    sh.gear = [].concat(sh.gear || []).filter(r => r.from < L).concat([{ from: L, weapon: g.weapon, offhand: g.offhand, shield: g.shield }]);
    if (sh.fightingStyle === undefined) return "";
    const fit = C().stylesFit(sh, L), styles = [].concat(sh.fightingStyle), moved = [];
    const next = styles.map(st => {
      if (!WEAPON_STYLES.includes(st) || fit[st] || st === keep) return st;
      const to = WEAPON_STYLES.find(x => fit[x] && !styles.includes(x));
      if (to) moved.push([st, to]);
      return to || st;
    });
    sh.fightingStyle = typeof sh.fightingStyle === "string" ? next[0] : next;
    // A style is the whole sheet's, so its printed numbers from earlier levels no longer hold.
    if (moved.length) { delete sh.expect; delete sh.levelFrom; }
    const nm = id => ((window.DPR_CHOICES || []).find(r => r.field === "fightingStyle").options.find(x => x.id === id) || { name: id }).name;
    return moved.map(([a, b]) => `Fighting Style ${nm(b)} instead of ${nm(a)}`).join(", ");
  }
  const weaponName = id => (C().WEAPONS[id] || { name: id }).name;
  const pairWords = g => (g.offhand && g.offhand === g.weapon ? `two ${weaponName(g.weapon)}s` : `${weaponName(g.weapon)}${g.offhand ? ` and ${weaponName(g.offhand)}` : ""}`);
  const gearWords = (g, before) => `with ${/^[aeiou]/i.test(weaponName(g.weapon)) ? "an" : "a"} ${weaponName(g.weapon)}${g.offhand ? ` and ${/^[aeiou]/i.test(weaponName(g.offhand)) ? "an" : "a"} ${weaponName(g.offhand)}` : ""}${g.shield ? " and a shield" : ""} instead of ${before}`;
  const gearNow = (sheet, L) => { const k = C().levelState(sheet, L), w = k.sheet.weapon; return `${/^[aeiou]/i.test(weaponName(w)) ? "an" : "a"} ${weaponName(w)}${k.sheet.offhand ? ` and ${weaponName(k.sheet.offhand)}` : ""}${k.sheet.shield ? " and a shield" : ""}`; };

  // What the imported guide builds of a class take (Nat 1 Gaming, Treantmonk, d4 Deep Dive): option keys ("feat:...", "spell:...",
  // "sub:cls:sub", "<field>:<id>"), for "a guide pick" and for "Guide picks first" (Adam, 9 Dec 2026).
  const guideCache = new Map();
  function guidePicks(cls) {
    if (guideCache.has(cls)) return guideCache.get(cls);
    const out = new Set();
    for (const b of (window.DPR_BUILDS || []).filter(b => /^(n1g|tm|d4)-/.test(b.id) && b.sheet)) {
      const s = b.sheet;
      if (!counts(C().resolved(s), 20)[cls]) continue;
      for (const a of Object.values(s.asi || {})) { const f = typeof a === "string" ? a : a && a.feat; if (f) out.add(`feat:${f}`); }
      for (const x of [].concat(s.spells || [])) out.add(`spell:${typeof x === "string" ? x : x && x.id}`);
      for (const v of Object.values(s.classes || {})) { const [c, sub] = String(v).split(":"); out.add(sub ? `sub:${c}:${sub}` : `class:${c}`); }
      for (const row of window.DPR_CHOICES || []) for (const v of [].concat(s[row.field] === undefined ? [] : s[row.field])) out.add(`${row.field}:${v}`);
    }
    guideCache.set(cls, out);
    return out;
  }

  // Build without items (Adam, 10 Dec 2026: "maybe he wants to swap out the gloves in future or they get lost"; "Change it to 'build without
  // items' that removes magic items from the character"): the catalogue items (itemProgression), the custom library's items (item: true:
  // rings, Tearulai ...), the magic weapon, armour, to-hit and save bonuses, a gear row's weapon bonus, and spells cast from an item
  // (source "item"). Class features, species traits, GM rulings and the Seats and Armas (features, Adam: "Arma Is a feature not an
  // item"; "The seats are also features") stay.
  function withoutItems(sh) {
    const lib = window.DPR_CUSTOM_ITEMS || {};
    delete sh.itemProgression; delete sh.weaponBonus; delete sh.weaponToHit; delete sh.acBonus; delete sh.saveBonus;
    if (sh.items) sh.items = [].concat(sh.items).filter(id => !(lib[id] || {}).item);
    if (sh.gear) sh.gear = sh.gear.map(r => { const x = Object.assign({}, r); delete x.weaponBonus; return x; });
    // (Seats and Armas are features, not items, Adam, 10 Dec 2026: their free casts stay.)
    if (sh.spells) sh.spells = [].concat(sh.spells).filter(x => !(x && typeof x === "object" && x.source === "item" && !x.arma && !x.seat));
    // Its printed numbers had the items in them.
    delete sh.expect; delete sh.levelFrom;
    return sh;
  }

  // The options for sheet0 (a raw or resolved sheet) going to level L. o: { dips, weapons, guides, upTo }: guides, only the feats and
  // spells a guide build of the class takes (the plain increases, classes, subclasses, features and weapons all stay).
  // Returns { level, cls (the plan's), plan, options: [{ kind, key, label, sheet }], notes }.
  function options(sheet0, L, o = {}) {
    const CL = C(), base = clone(CL.resolved(sheet0)), upTo = Math.max(L, Math.min(20, o.upTo || L));
    if (o.noItems) withoutItems(base);
    base.classes = base.classes || {};
    // A trial is played to upTo at most: its later levels go (their checks don't apply).
    // A change at or below the sheet's own printed level (levelFrom) makes its printed numbers wrong: they go, and levelFrom with them.
    if (base.levelFrom && L <= base.levelFrom) { delete base.expect; delete base.levelFrom; }
    else if (base.expect) for (const l of Object.keys(base.expect)) if (Number(l) > upTo) delete base.expect[l];
    for (const l of Object.keys(base.classes)) if (Number(l) > upTo) delete base.classes[l];
    if (base.asi) for (const l of Object.keys(base.asi)) if (Number(l) > upTo) delete base.asi[l];
    // A sheet planned only to L - 1: the plan carries on in the class of its last level.
    // (Its later levels carry on the same way, to L: a guide sheet can stop at 10.)
    for (let l = 2; l <= L; l++) if (!base.classes[l]) base.classes[l] = base.classes[l - 1];
    const plan = parse(base.classes[L]), before = counts(base, L - 1), sc = CL.scoresAt(base, L - 1), out = [], notes = [];
    // A raise counts only where it lifts the score in play: an item that sets a score (Adam's Gauntlets of Ogre Power: STR 19 on a natural
    // 15) makes raising it below that worthless.
    const eff = CL.levelState(base, L - 1).sc || sc, gain = (a, inc) => Math.min(20, (sc[a] || 10) + inc) > (eff[a] || sc[a] || 10);
    const add = (kind, key, label, sheet) => out.push({ kind, key, label, sheet });
    // A pick that needs other gear brings it (the last option added, by key): "Archery, with a Longbow instead of a Greatsword".
    const needGear = (key, id) => {
      const op = out.length && out[out.length - 1];
      if (!op || op.key !== key || !NEEDS[id] || fits(op.sheet, L, NEEDS[id])) return;
      const g = gearFor(op.sheet, L, NEEDS[id], sc);
      if (!g) return;
      const words = gearWords(g, gearNow(op.sheet, L)), moved = withGear(op.sheet, L, g, id);
      op.label += `, ${words}${moved ? ` (${moved})` : ""}`;
    };
    const D = window.DPR_FEATS || {}, FX = window.DPR_FEAT_FEATURES || {}, SUBS = window.DPR_SUBCLASSES || {};
    const bookOk = src => !src || CL.bookOn(base, src);
    const classLevel = (sheet, cls) => counts(sheet, L)[cls] || 0;
    const asiLevel = (sheet, cls) => (CL.CLASSES[cls].asi || []).includes(classLevel(sheet, cls));

    // An ASI entry for a sheet whose level L is an ASI level the plan didn't have: +2 to the class's main ability (to 20).
    const defaultAsi = (sheet, cls) => { const m = mainAbility(sheet, cls, sc), v = sc[m] || 10; return v <= 18 ? { [m]: 2 } : v === 19 ? { [m]: 1, con: 1 } : { con: 2 }; };
    // (a) The class taken. A new class level of 3 picks a subclass: the one the sheet takes later in that class, else the first in the library.
    const owned = Object.keys(before).filter(c => c !== plan.cls);
    const dips = o.dips ? CL.CLASS_IDS.filter(c => !before[c] && c !== plan.cls && meets(c, sc) && Object.keys(before).every(h => meets(h, sc)) && bookOk((CL.CLASSES[c] || {}).source)) : [];
    for (const c of owned.concat(dips)) {
      const sh = clone(base), n = (before[c] || 0) + 1;
      let sub = "";
      if (n === SUB_LEVEL) {
        const later = Object.values(base.classes).map(parse).find(x => x.cls === c && x.sub);
        sub = later ? later.sub : (Object.keys(SUBS).find(k => k.startsWith(`${c}:`) && bookOk(SUBS[k].source)) || "").split(":")[1] || "";
      }
      sh.classes[L] = sub ? `${c}:${sub}` : c;
      // Later levels that named the subclass the plan picks at L keep it (one class level later).
      if (plan.sub) { const nx = Object.keys(sh.classes).map(Number).filter(l => l > L && parse(sh.classes[l]).cls === plan.cls).sort((a, b) => a - b)[0]; if (nx) sh.classes[nx] = `${plan.cls}:${plan.sub}`; }
      sh.asi = Object.assign({}, sh.asi);
      if (asiLevel(sh, c)) { if (!sh.asi[L]) sh.asi[L] = defaultAsi(sh, c); } else delete sh.asi[L];
      realign(sh, base, L);
      const name = CL.CLASSES[c].name;
      add("class", `class:${c}`, `${name} ${n}${sub ? ` (${(SUBS[`${c}:${sub}`] || {}).name || sub})` : ""} instead of ${CL.CLASSES[plan.cls].name} ${(before[plan.cls] || 0) + 1}${before[c] ? "" : " (a new class)"}`
        + (asiLevel(sh, c) && !(base.asi || {})[L] ? `, with ${Object.entries(sh.asi[L]).map(([a, v]) => `+${v} ${ab(a)}`).join(" ")}` : !asiLevel(sh, c) && (base.asi || {})[L] ? ", no ASI" : ""), sh);
    }
    if (o.dips && !dips.length) notes.push("No new class whose ability scores the character meets (13 in its main ability, and in each class it has).");

    // (c) A subclass, where the level picks one.
    const n = (before[plan.cls] || 0) + 1;
    // A sheet that names no subclass (a plain class template) gets each one offered too.
    if (n === SUB_LEVEL) {
      for (const k of Object.keys(SUBS).filter(k => k.startsWith(`${plan.cls}:`) && k !== `${plan.cls}:${plan.sub}` && bookOk(SUBS[k].source))) {
        const sh = clone(base); sh.classes[L] = k;
        add("subclass", `sub:${k}`, `${SUBS[k].name || k}${plan.sub ? ` instead of ${(SUBS[`${plan.cls}:${plan.sub}`] || {}).name || plan.sub}` : ""}`, sh);
      }
    }

    // (b) An ASI level: +2, +1/+1, each feat the simulator plays that the character can take.
    const planAsi = (base.asi || {})[L];
    if (planAsi || asiLevel(base, plan.cls)) {
      // Feats the plan takes at any level (a feat it takes later can't come now as well, unless repeatable).
      const m = mainAbility(base, plan.cls, sc), taken = Object.values(base.asi || {}).map(x => (typeof x === "string" ? x : x && x.feat)).filter(Boolean).concat([].concat(base.originFeat || []));
      const withAsi = (entry, key, label) => { const sh = clone(base); sh.asi = Object.assign({}, sh.asi, { [L]: entry }); if (JSON.stringify(entry) !== JSON.stringify(planAsi)) add("asi", key, label, sh); };
      // Plain increases among the class's main ability, CON and DEX (scores cap at 20): +2 to one, or +1 to two.
      const wk = CL.levelState(base, L), wp = (wk.w || {}).props || [], weaponAb = !wk.sheet.weapon || wk.sheet.weapon === "unarmed" ? null : wp.includes("ranged") ? "dex" : wp.includes("finesse") ? ((sc.dex || 0) > (sc.str || 0) ? "dex" : "str") : "str";
      // ... and the class's spellcasting ability (a Paladin's CHA, a Ranger's WIS) and a Monk's WIS (its AC and DCs).
      const pool = [...new Set([m, CL.CLASSES[plan.cls].spell, plan.cls === "monk" ? "wis" : null, "con", "dex"].filter(Boolean))];
      // An increase an item holds down (Adam's gloves) is still offered, named as such: items come and go ("Build without items" plays
      // the character without them).
      const held = (x, inc) => (gain(x, inc) ? "" : ` (${sc[x] || 10} → ${Math.min(20, (sc[x] || 10) + inc)}; no gain while an item sets ${ab(x)})`);
      if (weaponAb && !pool.includes(weaponAb)) pool.splice(1, 0, weaponAb);
      for (const x of pool) if ((sc[x] || 10) <= 18) withAsi({ [x]: 2 }, `asi:${x}2`, `+2 ${ab(x)}${held(x, 2)}`);
      pool.forEach((x, i) => pool.slice(i + 1).forEach(y => { if ((sc[x] || 10) <= 19 && (sc[y] || 10) <= 19) withAsi({ [x]: 1, [y]: 1 }, `asi:${x}1${y}1`, `+1 ${ab(x)} +1 ${ab(y)}${held(x, 1) || held(y, 1) ? " (no gain from one of them while an item sets it)" : ""}`); }));
      // Epic Boons: a feat with "Level 19+", character level (Adam, 10 Dec 2026: "gated by character level and not class level"), so any ASI at
      // 19 or 20 may take one, and a multiclass character with ASIs at both can take two (different boons, unless one is repeatable).
      const epic = L >= 19, styled = hasStyleFeature(base, L), styleRow = (window.DPR_CHOICES || []).find(r => r.field === "fightingStyle");
      for (const id of Object.keys(D)) {
        const d = D[id], fx = FX[id];
        // A Fighting Style feat is played through fightingStyle (its effect is the style's): one the simulator plays, not one held already;
        // the Paladin's and Ranger's own styles (FS:P, FS:R) come only with their class feature.
        const style = d.category === "FS" && styleRow && (styleRow.options.find(x => x.id === id) || {}).modelled !== false && styleRow.options.some(x => x.id === id);
        if (d.category === "FS" ? !style || [].concat(base.fightingStyle || []).includes(id) : !fx || fx.skip) continue;
        if (!bookOk(d.source)) continue;
        // Origin feats too (11 Dec 2026, Adam: "Are you sure we don't model alert or lucky?"): the 2024 ASI is "the Ability Score
        // Improvement feat or another feat of your choice for which you qualify", and an Origin feat has no prerequisite. One already held
        // (the sheet's origin feat, an earlier pick) only if repeatable (Magic Initiate, Skilled).
        if (!(d.category === "G" || d.category === "O" || (epic && d.category === "EB") || (d.category === "FS" && styled))) continue;
        if (taken.includes(id) && !d.repeatable) continue;
        const entry0 = {}, minLevel = Math.max(0, ...(d.prereq || []).map(p => p.level || 0));
        if ((d.prereq || []).length && !d.prereq.some(p => CL.featMeets(base, id, L, Object.assign({}, p, minLevel ? { level: minLevel } : {})))) continue;
        // A half-feat's +1, in the order the main ability, the class's spellcasting ability, CON, DEX, then the rest: the first where it
        // rounds an odd score up, else the first.
        // The order: the main ability, the one the character's weapon attacks with (a Sorcadin's STR quarterstaff), the spellcasting
        // ability, CON, DEX; the odd-score rule only among those (Resilient on a CHA 20 Sorcadin: CON, not an odd INT).
        const core0 = [m, weaponAb, CL.CLASSES[plan.cls].spell, "con", "dex"].filter((x, i, a) => x && a.indexOf(x) === i);
        const ok = a => (d.ability || []).includes(a) && (sc[a] || 10) < 20 && gain(a, 1), core = core0.filter(ok), rest = ABILS.filter(a => !core0.includes(a) && ok(a));
        // With nowhere useful for the +1 (every choice capped or set by an item), the first allowed one, named as it is.
        let pick = core.find(a => (sc[a] || 10) % 2 === 1) || core[0] || rest[0] || (d.ability || []).find(a => (sc[a] || 10) < 20);
        // Resilient's +1 is also its saving throw, which matters more: the first of CON, WIS, DEX the character isn't proficient in (its
        // first class's saves), as the guides take it (CON for a caster, WIS for a class that has CON saves).
        if (id === "resilient") {
          const first = parse(base.classes[1]).cls, has = new Set((CL.CLASSES[first] || {}).saves || []);
          pick = ["con", "wis", "dex"].find(a => !has.has(a) && (sc[a] || 10) < 20) || pick;
          if (pick) entry0.resilientSave = pick;
        }
        const entry = Object.assign({ feat: id }, pick ? { [pick]: 1 } : {});
        withAsi(entry, `feat:${id}`, `${d.name}${pick ? ` (+1 ${ab(pick)}${gain(pick, 1) ? "" : ", no gain: an item or 20 holds it"})` : ""}`);
        // Resilient's save is the ability it raises.
        if (entry0.resilientSave && out.length && out[out.length - 1].key === `feat:${id}`) out[out.length - 1].sheet.resilientSave = entry0.resilientSave;
        // A Fighting Style feat taken this way is a style too (2024): it joins fightingStyle.
        if (/^FS/.test(d.category) && out.length && out[out.length - 1].key === `feat:${id}`) { const sh = out[out.length - 1].sheet; sh.fightingStyle = [].concat(sh.fightingStyle || []).concat(id); }
        needGear(`feat:${id}`, id);
      }
    }

    // (d) The sub-choices the level grants: rows that newly apply, or give more picks. One option at a time.
    const rowsBefore = CL.choicesAt(base, L - 1), rowsNow = CL.choicesAt(base, L);
    for (const row of rowsNow) {
      if (row.spells || !row.options) continue;
      const had = rowsBefore.find(r => r.field === row.field);
      if (had && had.picks >= row.picks) continue;
      const cur = [].concat(base[row.field] === undefined ? [] : base[row.field]);
      for (const opt of row.options.filter(x => x.modelled !== false && !cur.includes(x.id) && (!window.DPR_WOW_CHOICES || !window.DPR_WOW_CHOICES.has(x.id) || CL.bookOn(base, "WoW")))) {
        const sh = clone(base), list = cur.slice();
        // Room for one more: add it; else it takes the place of the last one listed (the plan's pick at this level).
        const was = list.length >= row.picks ? list.pop() : null;
        list.push(opt.id);
        sh[row.field] = row.picks === 1 && typeof base[row.field] === "string" ? opt.id : list;
        add("choice", `${row.field}:${opt.id}`, `${row.name}: ${opt.name}${was ? ` instead of ${(row.options.find(x => x.id === was) || { name: was }).name}` : ""}`, sh);
        if (row.field === "fightingStyle" || row.field === "initiateStyle") needGear(`${row.field}:${opt.id}`, opt.id);
      }
    }

    // (e) New spells: when the level opens a spell level for one of its classes, each spell of that level it could take; when it
    // only adds a spell known or a cantrip, each of its highest level (or each cantrip). The plan's own spell at this level
    // (minLevel L) gives way; with none, the spell is one more.
    const accB = CL.spellAccess(base, L - 1), accN = CL.spellAccess(base, L), lib = window.DPR_SPELLS || {};
    const topOf = acc => Math.max(0, ...acc.rows.map(r => Math.max(r.cap, r.arcanum)));
    const tB = topOf(accB), tN = topOf(accN);
    const more = (k, f) => accN.rows.some(r => { const b = accB.rows.find(x => x.cls === r.cls); return r[k] > (b ? b[k] : 0); }) && f;
    const want = new Set();
    if (tN > tB) want.add(tN); else if (more("preparedLimit", tN > 0)) want.add(tN);
    if (more("cantripLimit", true)) want.add(0);
    const listed = new Set([].concat(base.spells || []).map(x => (typeof x === "string" ? x : x && x.id)));
    const mine = [].concat(base.spells || []).filter(x => x && typeof x === "object" && x.minLevel === L && !x.source);
    for (const lvl of want) {
      const planned = mine.find(x => ((lib[x.id] || {}).level === 0) === (lvl === 0));
      for (const id of Object.keys(lib)) {
        const g = lib[id];
        if (g.level !== lvl || listed.has(id) || !CL.spellModelled(id) || !bookOk(g.source) || !CL.spellFits(accN, id).length) continue;
        const sh = clone(base), sp = [].concat(sh.spells || []);
        if (planned) sp.splice(sp.findIndex(x => x && x.id === planned.id && x.minLevel === L), 1, { id, minLevel: L });
        else sp.push({ id, minLevel: L });
        sh.spells = sp;
        add("spell", `spell:${id}`, `${g.name}${planned ? ` instead of ${(lib[planned.id] || {}).name || planned.id}` : ""} (${lvl ? `level ${lvl}` : "cantrip"})`, sh);
      }
    }

    // Other weapons (a tick box): the best of each kind the character isn't using, from this level on.
    if (o.weapons) {
      const seen = new Set([CL.levelState(base, L).sheet.weapon]);
      for (const need of ["ranged", "twoHand", "oneHand", "polearm", "finesse", "dual"]) {
        if (fits(base, L, need)) continue;
        const g = gearFor(base, L, need, sc);
        if (!g || seen.has(g.weapon)) continue;
        seen.add(g.weapon);
        const sh = clone(base), moved = withGear(sh, L, g);
        add("weapon", `weapon:${g.weapon}`, `${pairWords(g)}${g.shield ? " and a shield" : ""} instead of ${gearNow(base, L)}${moved ? `, and ${moved}` : ""}`, sh);
      }
    }

    // Each option a build of its own for the run (ids say whose, which level and what, plus the sheet's fingerprint).
    const who = String(base.id || "sheet").replace(/[^a-z0-9-]/gi, "");
    const name = (sheet, label) => `${base.name} (${label} at ${L})`;
    // A class change's planned sub-choices beyond what its levels allow (a Sorcerer's two Metamagic after a dip leaves Sorcerer 1) are
    // trimmed to the count at upTo, the first listed kept, so the option isn't left out for picks it hasn't reached yet.
    const trim = x => {
      const rows = CL.choicesAt(x, upTo);
      for (const row of window.DPR_CHOICES || []) {
        if (row.spells || !Array.isArray(x[row.field])) continue;
        const r = rows.find(y => y.field === row.field), n = r ? r.picks : 0;
        if (x[row.field].length > n) { if (n) x[row.field] = x[row.field].slice(0, n); else delete x[row.field]; }
      }
    };
    const finish = (x, label) => {
      x.id = `trial-${who}-${L}-${hash(JSON.stringify(x))}`; x.name = name(x, label); x.hidden = true; x.group = "Level-up trials"; return x; };
    // A guide pick is marked; with o.guides, feats and spells no guide of the class takes are left out (counted in a note).
    const gp = guidePicks(plan.cls);
    out.forEach(op => { op.guide = gp.has(op.key) || (op.kind === "subclass" && gp.has(op.key)); });
    if (o.guides) {
      const off = out.filter(op => /^(feat|spell):/.test(op.key) && !op.guide);
      if (off.length) notes.push(`Guide picks first: ${off.length} feats and spells no guide build of the class takes weren't tried (untick it to try them).`);
      for (const op of off) out.splice(out.indexOf(op), 1);
    }
    const planSheet = finish(clone(base), "the plan");
    // Only a class change takes picks away (the plan plays as the member does, every pick it lists).
    for (const op of out) { if (op.kind === "class") trim(op.sheet); finish(op.sheet, op.label); }
    // The same sheet reached two ways (a style that brings its weapon, a weapon that brings its style) is one option: the first.
    const seenIds = new Set();
    for (let i = 0; i < out.length; i++) { if (seenIds.has(out[i].sheet.id)) out.splice(i--, 1); else seenIds.add(out[i].sheet.id); }
    // An option the build check finds wrong where the plan isn't (a fighting style for a weapon the sheet doesn't carry) is left out, named.
    const errs = sh => CL.check(sh).filter(m => m.level === "error").map(m => m.text), planErrs = new Set(errs(planSheet)), kept = [], dropped = [];
    for (const op of out) { const e = errs(op.sheet).filter(t => !planErrs.has(t)); if (e.length) dropped.push(`${op.label}: ${e[0]}`); else kept.push(op); }
    if (dropped.length) notes.push(`Left out, as the build check finds them wrong for this sheet: ${dropped.join("; ")}.`);
    return { level: L, upTo, noItems: !!o.noItems, cls: plan.cls, classLevel: n, plan: { kind: "plan", key: "plan", label: "the plan", sheet: planSheet }, options: kept, notes };
  }
  // After a class change at L, the later levels' classes stay as planned, so each class reaches its ASI levels one character level
  // sooner or later: the plan's later ASIs move with their class, in order, to that class's ASI levels after L (one with no
  // entry left gets +2 to the class's main ability; one left over is dropped).
  function realign(sh, base, L) {
    const CL = C(), top = Math.max(...Object.keys(sh.classes).map(Number)), byCls = {};
    for (let l = L + 1; l <= top; l++) { const a = (base.asi || {})[l], c = parse(base.classes[l]).cls; if (a) (byCls[c] = byCls[c] || []).push(a); }
    for (let l = L + 1; l <= top; l++) delete sh.asi[l];
    for (let l = L + 1; l <= top; l++) {
      const c = parse(sh.classes[l]).cls;
      if (!(CL.CLASSES[c].asi || []).includes(counts(sh, l)[c] || 0)) continue;
      const next = (byCls[c] || []).shift();
      if (next) sh.asi[l] = next; else { const sc = CL.scoresAt(sh, l - 1), m = mainAbility(sh, c, sc); sh.asi[l] = (sc[m] || 10) <= 18 ? { [m]: 2 } : { con: 2 }; }
    }
  }
  const hasStyleFeature = (sheet, L) => { const k = C().levelState(sheet, L); return (k.n.fighter || 0) >= 1 || (k.n.paladin || 0) >= 2 || (k.n.ranger || 0) >= 2; };

  // The member's planned pick at level L in words ("Sorcerer 4: War Caster (+1 INT)").
  function planWords(sheet0, L) {
    const CL = C(), s = clone(CL.resolved(sheet0));
    for (let l = 2; l <= L; l++) if (!s.classes[l]) s.classes[l] = s.classes[l - 1];
    const p = parse(s.classes[L]), n = counts(s, L)[p.cls];
    const a = (s.asi || {})[L], D = window.DPR_FEATS || {};
    const asi = a ? (typeof a === "string" ? (D[a] || {}).name || a : [a.feat ? (D[a.feat] || {}).name || a.feat : "", ...ABILS.filter(x => a[x]).map(x => `+${a[x]} ${ab(x)}`)].filter(Boolean).join(" ")) : "";
    return `${(CL.CLASSES[p.cls] || { name: p.cls }).name} ${n}${p.sub ? ` (${((window.DPR_SUBCLASSES || {})[`${p.cls}:${p.sub}`] || {}).name || p.sub})` : ""}${asi ? `: ${asi}` : ""}`;
  }

  window.DPR_LEVELUP = { options, planWords, guidePicks, counts, mainAbility, meets, hash };
})();
