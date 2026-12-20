// Skills, exploration and social (Adam, 5 Dec 2026; OPEN_QUESTIONS.md, the skills package: rulings R1-R8 and their revisions).
// Not simulated: a weighted score of what a character (or a party) can do outside a fight, in three areas that a party chart can
// later take as axes. Page-only: nothing here reaches the engines or their results.
//
// Sheet fields (optional; a sheet without skills gets auto-picks, marked as such):
//   skills       [ids] (level 1) or { <character level>: [ids] }: skill proficiencies, from every source.
//   expertise    [ids] or { <character level>: [ids] }: skills with expertise. With skills given and no expertise, none.
//   tools        [names], e.g. ["thieves' tools"]: tool proficiencies beyond the class's and background's.
//   languages    [names]: languages known (shown; not scored yet).
//   darkvision   N feet: the sheet's darkvision when the species data doesn't give it (a GM grant, homebrew).
//   speed        { walk, climb, swim, fly }: the sheet's speeds, over the species' (a GM grant).
//   skillBonus   { id: N }: a flat bonus to a skill from the sheet (an item or GM grant the data doesn't have).
//   intendedRole a role id (ROLES below): what the player means the character to be (T3).
//
// DPR_SKILL_SCORE.character(sheet, L) → { skills: { id: { bonus, prof, exp, adv, reliable, chance } }, auto, tools, senses, speed,
//   spells, areas: { social|exploration|knowledge: { value, skill, utility, groups } } }
// DPR_SKILL_SCORE.score(sheet, L) → the three areas 0-100 (50: the subclass templates' median at the level).
// DPR_SKILL_SCORE.party(sheets, L) → the party's coverage by skill and area (best member, backup, Stealth's worst member).
(function () {
  "use strict";
  const W = typeof window !== "undefined" ? window : {};
  const D = () => W.DPR_SKILLS || { skills: {}, classes: {}, backgrounds: {}, species: {}, feats: {}, rituals: [], socialDC: [] };
  const C = () => W.DPR_CLASSES;

  // R1, R2 (revised 5 Dec): the areas and each skill's area and weight (how often it comes up). The 2024 Influence action's skills and
  // Insight are Social; the Search action's (Perception, Survival, Medicine) with the physical ones are Exploration; the Study action's
  // are Knowledge.
  const AREAS = [{ id: "social", name: "Social" }, { id: "exploration", name: "Exploration" }, { id: "knowledge", name: "Knowledge" }];
  const SKILL = {
    persuasion: ["social", 3], insight: ["social", 3], deception: ["social", 2], intimidation: ["social", 2], performance: ["social", 1], animalHandling: ["social", 1],
    perception: ["exploration", 3], stealth: ["exploration", 3], survival: ["exploration", 2], athletics: ["exploration", 1], acrobatics: ["exploration", 1],
    sleightOfHand: ["exploration", 1], medicine: ["exploration", 1],
    investigation: ["knowledge", 3], arcana: ["knowledge", 2], history: ["knowledge", 1], nature: ["knowledge", 1], religion: ["knowledge", 1],
  };
  const SKILL_IDS = Object.keys(SKILL);
  const ABILITY = id => (D().skills[id] || {}).ability;
  // R6: spells and features that cover a need outside a fight, by area and group. A ritual (or a cantrip or feature) counts in full,
  // a spell needing a slot 0.6 (R6: "counts less").
  const UTILITY = {
    social: {
      "Charm and persuasion": ["friends", "charmPerson", "suggestion", "enthrall", "calmEmotions", "massSuggestion", "modifyMemory", "geas", "command", "dominatePerson"],
      "Truth and minds": ["zoneOfTruth", "detectThoughts", "seeming", "disguiseSelf"],
      "Languages": ["comprehendLanguages", "tongues"],
    },
    exploration: {
      "Senses": [],   // darkvision and the like (below), and the spell Darkvision
      "Movement": ["fly", "spiderClimb", "waterBreathing", "waterWalk", "mistyStep", "featherFall", "longstrider", "jump", "dimensionDoor", "passwall", "darkvision"],
      "Travel": ["findSteed", "phantomSteed", "teleportationCircle", "teleport", "planeShift", "windWalk", "transportViaPlants", "treeStride"],
      "Infiltration": ["passWithoutTrace", "invisibility", "greaterInvisibility", "knock", "silence", "minorIllusion", "nondetection"],
      "Supply and shelter": ["goodberry", "createFoodAndWater", "purifyFoodAndDrink", "leomundsTinyHut", "ropeTrick", "mordenkainensMagnificentMansion", "tensersFloatingDisk", "heroesFeast", "unseenServant"],
    },
    knowledge: {
      "Detection": ["detectMagic", "identify", "findTraps", "detectEvilAndGood", "detectPoisonAndDisease", "locateObject", "locateCreature", "clairvoyance", "arcaneEye", "findFamiliar", "seeInvisibility", "trueSeeing"],
      "Information": ["speakWithDead", "speakWithAnimals", "speakWithPlants", "augury", "divination", "commune", "communeWithNature", "contactOtherPlane", "legendLore", "scrying", "stoneShape"],
    },
  };
  // R4 (revised): a tool and a skill that both apply give Advantage (2024).
  // Armour that gives Disadvantage on Stealth (2024 Player's Handbook armour table).
  const STEALTH_DIS = new Set(["padded", "scaleMail", "halfPlate", "ringMail", "chainMail", "splint", "plate"]);
  const TOOL_SKILL = { "thieves' tools": ["sleightOfHand"], "herbalism kit": ["medicine", "nature"], "disguise kit": ["deception", "performance"] };
  const camel = s => String(s || "").replace(/[^A-Za-z0-9 ]+/g, " ").trim().split(/\s+/).map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join("");

  // ---------- the character ----------
  const byLevel = (v, L) => (Array.isArray(v) ? v.slice() : Object.entries(v || {}).filter(([l]) => Number(l) <= L).flatMap(([, ids]) => ids));
  // A pick's order for auto-picks (R7): the skill's weight plus its ability modifier at level 1 (the sheet's best abilities first).
  const keyOf = (id, m) => SKILL[id][1] + (m[ABILITY(id)] || 0);
  const best = (from, have, m, n) => from.filter(id => SKILL[id] && !have.has(id)).sort((a, b) => keyOf(b, m) - keyOf(a, m) || a.localeCompare(b)).slice(0, n);
  const ALL = () => SKILL_IDS.slice();
  // A choice from data/skills.js: [ids] | { fixed, choose: { count, from } }.
  function takeFrom(src, have, m) {
    if (!src) return [];
    if (Array.isArray(src)) return src.filter(id => SKILL[id]);
    const fixed = (src.fixed || []).filter(id => SKILL[id]), c = src.choose;
    return fixed.concat(c ? best(c.from, new Set([...have, ...fixed]), m, c.count || 1) : []);
  }
  const speciesOf = sheet => {
    const hook = ((typeof window !== "undefined" && window.DPR_SPECIES_FEATURES) || {})[(sheet.species || {}).name] || {};
    const s = sheet.species || {}, id = hook.dataId || camel(String(s.name || "").replace(/\.$/, ""));   // dataId: Elf (WoW) -> elfWoW (Import P 3f-4)
    return { id, row: D().species[id] || null, lineage: s.lineage || s.choice || null };
  };
  // Auto-picks for a sheet with no skills (R7): species, the first class's choice, a background's two (its own when the sheet names
  // one, else the best two of all), the feats' (Skilled: three), a multiclass's one, Primal Knowledge's one. Expertise likewise.
  function autoPicks(sheet, L) {
    const C_ = C(), k1 = C_.levelState(sheet, 1), m = k1.m, have = new Set(), add = ids => ids.forEach(id => have.add(id));
    const sp = speciesOf(sheet);
    if (sp.row) add(takeFrom(sp.row.skills, have, m));
    const taken = C_.takenAt(sheet), first = (taken[1] || {}).cls, cls = D().classes[first];
    if (cls && cls.choose) add(best(cls.choose.from, have, m, cls.choose.count));
    const bg = sheet.background && D().backgrounds[sheet.background.id];
    if (bg) add(takeFrom(bg.skills, have, m)); else add(best(ALL(), have, m, 2));
    const seen = new Set([first]);
    for (let l = 2; l <= L; l++) {
      const t = taken[l];
      if (t && !seen.has(t.cls)) { seen.add(t.cls); const mc = (D().classes[t.cls] || {}).multiclass; if (mc) add(best(mc.from, have, m, mc.count)); }
    }
    for (const f of C_.levelState(sheet, L).feats) {
      const row = D().feats[f.id];
      if (!row) continue;
      if (row.skills) add(takeFrom(row.skills, have, m));
      if (f.id === "skilled") add(best(ALL(), have, m, 3));
    }
    const kL = C_.levelState(sheet, L);
    if (kL.n.barbarian >= 3 && !sheet.totems) add(best(D().classes.barbarian.choose.from, have, m, 1));   // a Shaman's Totems replace Primal Knowledge (3f B9)
    return [...have];
  }
  // Expertise from class features and feats (auto, or on top of nothing when the sheet gives its skills but no expertise: none).
  const EXPERT = [
    ["rogue", 1, 2], ["rogue", 6, 2], ["bard", 2, 2], ["bard", 9, 2], ["ranger", 2, 1], ["ranger", 9, 2],
  ];
  const SCHOLAR = ["arcana", "history", "investigation", "medicine", "nature", "religion"];
  function autoExpertise(sheet, L, prof, m) {
    const k = C().levelState(sheet, L), out = new Set(), pick = (from, n) => best(from.filter(id => prof.has(id)), out, m, n).forEach(id => out.add(id));
    for (const [c, lvl, n] of EXPERT) if (k.n[c] >= lvl) pick([...prof], n);
    if (k.n.wizard >= 2) pick(SCHOLAR, 1);
    for (const f of k.feats) if (f.id === "skillExpert" || f.id === "boonOfSkill") pick([...prof], 1);
    return out;
  }
  // Utility spells a character could prepare (Adam, 5 Dec 2026): a class that changes its prepared spells each day gets half credit
  // for any castable spell on its lists; a Wizard's rituals count in full (2024 Ritual Adept: cast from the spellbook unprepared).
  const PREP_DAILY = new Set(["cleric", "druid", "paladin", "wizard", "artificer"]);
  const UTILITY_IDS = () => [...new Set(Object.values(UTILITY).flatMap(g => Object.values(g).flat()))];
  function accessAt(sheet, L, listed) {
    const C_ = C(), acc = C_.spellAccess(sheet, L), rit = RITUALS(), out = new Map();
    for (const id of UTILITY_IDS()) {
      if (listed.has(id)) continue;
      const rows = C_.spellFits(acc, id).filter(r => PREP_DAILY.has(r.cls));
      if (rows.length) out.set(id, rows.some(r => r.cls === "wizard") && rit.has(id) ? 1 : 0.5);
    }
    return out;
  }
  function spellsAt(sheet, k) {
    const lib = W.DPR_SPELLS || {}, top = C().maxSlotOf(k), ids = new Set();
    for (const s of [].concat(sheet.spells || [])) {
      const id = typeof s === "string" ? s : s && s.id;
      if (!id) continue;
      const row = lib[id], lvl = row ? row.level : 0;
      if ((s && s.maxLevel && s.maxLevel < k.L) || (s && s.level && s.level > k.L)) continue;
      if (lvl === 0 || lvl <= top || (s && (s.arcanum || s.seat || s.source))) ids.add(id);
    }
    return ids;
  }
  function character(sheet, L) {
    const C_ = C();
    sheet = C_.resolved(sheet);
    const k = C_.levelState(sheet, L), m = k.m, pb = k.pb, auto = sheet.skills === undefined;
    const prof = new Set(auto ? autoPicks(sheet, L) : byLevel(sheet.skills, L));
    const m1 = C_.levelState(sheet, 1).m;
    const exp = auto ? autoExpertise(sheet, L, prof, m1) : new Set(byLevel(sheet.expertise, L));
    // Tools: the first class's, the background's, the sheet's.
    const taken = C_.takenAt(sheet), first = (taken[1] || {}).cls;
    const tools = new Set([].concat(((D().classes[first] || {}).tools || []).filter(t => typeof t === "string"),
      ((sheet.background && D().backgrounds[sheet.background.id]) || {}).tools || [], sheet.tools || []).filter(t => typeof t === "string").map(t => t.toLowerCase()));
    const jack = k.n.bard >= 2, reliable = k.n.rogue >= 7;
    const adv = new Set();
    for (const [t, ids] of Object.entries(TOOL_SKILL)) if (tools.has(t)) ids.forEach(id => prof.has(id) && adv.add(id));
    if (k.n.fighter >= 3 && k.sub.fighter === "champion") adv.add("athletics");   // Remarkable Athlete
    const flat = Object.assign({}, sheet.skillBonus || {});
    if (k.n.cleric >= 1 && sheet.divineOrder === "thaumaturge") for (const id of ["arcana", "religion"]) flat[id] = (flat[id] || 0) + Math.max(1, m.wis);
    if (k.n.druid >= 1 && sheet.primalOrder === "magician") for (const id of ["arcana", "nature"]) flat[id] = (flat[id] || 0) + Math.max(1, m.wis);
    // Feats that add a die to some checks (Import P 3b, D9): + 2.5 for a d4, + 3.5 where the Greater Mark makes it a d6.
    const FEAT_CHECKS = { arcaneEloquence: ["deception", "intimidation", "persuasion"], markOfDetection: ["investigation", "insight"], markOfFinding: ["perception", "survival"],
      markOfHandling: ["nature", "animalHandling"], markOfHealing: ["medicine"], markOfHospitality: ["persuasion"], markOfMaking: ["arcana"], markOfPassage: ["athletics", "acrobatics"],
      markOfScribing: ["history"], markOfSentinel: ["insight", "perception"], markOfShadow: ["stealth", "performance"], markOfStorm: ["acrobatics"], markOfWarding: ["investigation"] };
    const featIds = new Set((k.feats || []).map(f => f.id));
    for (const f of featIds) for (const id of FEAT_CHECKS[f] || []) flat[id] = (flat[id] || 0) + (featIds.has("greater" + f[0].toUpperCase() + f.slice(1)) ? 3.5 : 2.5);
    const spells = spellsAt(sheet, k), access = accessAt(sheet, L, spells);
    const skills = {};
    for (const id of SKILL_IDS) {
      const p = prof.has(id), e = p && exp.has(id);
      skills[id] = { bonus: m[ABILITY(id)] + (e ? 2 * pb : p ? pb : jack ? Math.floor(pb / 2) : 0) + (flat[id] || 0), prof: p, exp: e, adv: adv.has(id), reliable: reliable && p };
    }
    if (STEALTH_DIS.has(C_.gearAt(sheet, L).armor)) skills.stealth.dis = true;
    // Senses and speed.
    const sp = speciesOf(sheet);
    let dv = sp.row ? sp.row.darkvision : 0;
    if (sp.id === "elf" && sp.lineage === "drow") dv = Math.max(dv, 120);
    if ([].concat(sheet.invocations || []).includes("devilsSight")) dv = Math.max(dv, 120);
    if (k.n.ranger >= 3 && k.sub.ranger === "gloomStalker") dv = dv ? dv + 60 : 60;
    if (k.n.cleric >= 1 && k.sub.cleric === "twilight") dv = Math.max(dv, 300);
    if (sheet.darkvision) dv = Math.max(dv, sheet.darkvision);
    const speed = Object.assign({ walk: 30 }, sp.row ? sp.row.speed : {}, sheet.speed || {});
    const monk = k.n.monk >= 18 ? 30 : k.n.monk >= 14 ? 25 : k.n.monk >= 10 ? 20 : k.n.monk >= 6 ? 15 : k.n.monk >= 2 ? 10 : 0;
    speed.walk += monk + (k.n.barbarian >= 5 ? 10 : 0);
    return { L, auto, skills, tools: [...tools], senses: { darkvision: dv }, speed, spells: [...spells], access, prof: [...prof], exp: [...exp], jack, reliable, k };
  }

  // ---------- chances and areas ----------
  // R5: the DC of a check at level L: Social the 2024 Influence DC (data/skills.js socialDC); the rest Moderate (15) in tiers 1-2,
  // Hard (20) in tiers 3-4.
  const dcOf = (id, L) => (SKILL[id][0] === "social" ? D().socialDC[L - 1] || 15 : L <= 10 ? 15 : 20);
  // The chance to beat dc with bonus b on a d20 (no automatic success or failure on checks); Reliable Talent makes a roll under 10 a
  // 10; Advantage rolls twice (worked out, not R4's flat +4: the same idea, exact), Disadvantage too; the two cancel.
  function chance(b, dc, adv, reliable, dis) {
    const need = dc - b;
    let p = Math.min(1, Math.max(0, (21 - need) / 20));
    if (reliable && 10 + b >= dc) p = 1;
    if (adv && dis) return p;
    return adv ? 1 - (1 - p) * (1 - p) : dis ? p * p : p;
  }
  const RITUALS = () => new Set(D().rituals || []);
  // Utility coverage of one area from a set of spell ids (and the senses and speeds for Exploration): each group 0-1, the area the mean.
  // access: Map id → credit for spells it could prepare (accessAt).
  function utility(area, spells, extra, access) {
    const rit = RITUALS(), lib = W.DPR_SPELLS || {}, groups = {};
    for (const [g, ids] of Object.entries(UTILITY[area])) {
      let v = 0, by = [];
      for (const id of ids) {
        const w = spells.has(id) ? (rit.has(id) || (lib[id] && lib[id].level === 0) ? 1 : 0.6) : access && access.has(id) ? access.get(id) : 0;
        if (!w) continue;
        if (w > v) v = w; by.push(id);
      }
      groups[g] = { value: v, by };
    }
    if (area === "exploration") {
      const s = groups.Senses;
      s.value = Math.max(s.value, extra.darkvision || 0);
      if (extra.darkvisionBy) s.by = s.by.concat(extra.darkvisionBy);
      const mv = groups.Movement;
      if (extra.fly) { mv.value = 1; mv.by = mv.by.concat("a flying speed"); }
      else if (extra.climbSwim) { mv.value = Math.max(mv.value, 0.5); mv.by = mv.by.concat("a climbing or swimming speed"); }
      if (extra.thieves) { groups.Infiltration.value = Math.max(groups.Infiltration.value, 0.6); groups.Infiltration.by = groups.Infiltration.by.concat("thieves' tools"); }
    }
    const vals = Object.values(groups).map(g => g.value);
    return { value: vals.reduce((a, b) => a + b, 0) / vals.length, groups };
  }
  // How much each part counts in an area: the skills three quarters, the spells and senses a quarter.
  const SKILL_SHARE = 0.75;
  function areasOf(chances, spellSet, extra, access) {
    const out = {};
    for (const a of AREAS) {
      const ids = SKILL_IDS.filter(id => SKILL[id][0] === a.id), wsum = ids.reduce((s, id) => s + SKILL[id][1], 0);
      const skill = ids.reduce((s, id) => s + SKILL[id][1] * chances[id], 0) / wsum, u = utility(a.id, spellSet, extra, access);
      out[a.id] = { value: SKILL_SHARE * skill + (1 - SKILL_SHARE) * u.value, skill, utility: u.value, groups: u.groups };
    }
    return out;
  }
  // Party-wide helps: Guidance (+2.5, any check but Stealth: it touches one creature, a group sneaks together) and Pass without Trace
  // (+10 Stealth), from whoever has them.
  const GUIDE = 2.5, PWT = 10;
  function evaluate(sheet, L) {
    const c = character(sheet, L), spells = new Set(c.spells), guide = spells.has("guidance"), pwt = spells.has("passWithoutTrace");
    const chances = {};
    for (const id of SKILL_IDS) {
      const s = c.skills[id], b = s.bonus + (guide && id !== "stealth" ? GUIDE : 0) + (pwt && id === "stealth" ? PWT : 0);
      chances[id] = s.chance = chance(b, dcOf(id, L), s.adv, s.reliable, s.dis);
    }
    c.areas = areasOf(chances, spells, { darkvision: c.senses.darkvision >= 60 ? 1 : 0, fly: !!c.speed.fly, climbSwim: !!(c.speed.climb || c.speed.swim), thieves: c.tools.includes("thieves' tools") }, c.access);
    c.chances = chances;
    return c;
  }

  // ---------- 0-100 against the subclass templates ----------
  // R5: 50 is the median subclass template at the level; each halving of the checks failed +25 (as the combat profile's Saves and AC).
  const baseCache = {};
  const median = xs => { const s = xs.slice().sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
  function templates() {
    return (W.DPR_BUILDS || []).filter(b => b.template && b.sheet && /:/.test(Object.values(b.sheet.classes || {}).join(" ")));
  }
  function baseline(L) {
    if (baseCache[L]) return baseCache[L];
    const rows = templates().filter(b => (b.levelRange ? b.levelRange[0] <= L && L <= b.levelRange[1] : Object.keys(b.sheet.classes).length >= L)).map(b => evaluate(b.sheet, L));
    const out = { n: rows.length };
    for (const a of AREAS) out[a.id] = median(rows.map(r => r.areas[a.id].value));
    out.scout = median(rows.map(r => scoutValue(r.chances)));
    out.utility = median(rows.map(r => utilityValue(r.areas)));
    return (baseCache[L] = out);
  }
  const halving = (mine, base) => { const f = Math.max(0.005, 1 - mine), fb = Math.max(0.005, 1 - base); return Math.min(100, Math.max(0, Math.round(50 + 25 * Math.log2(fb / f)))); };
  // Two parts the role tags read (T2): Scout (Stealth and Perception) and Utility Caster (the spells and senses alone).
  const scoutValue = ch => (ch.stealth + ch.perception) / 2;
  const utilityValue = areas => AREAS.reduce((s, a) => s + areas[a.id].utility, 0) / AREAS.length;
  // Utility Caster (Adam, 5 Dec 2026): 10 points for each of the ten groups covered (a slotted spell 0.6, one it could prepare 0.5).
  const utilityGroups = areas => AREAS.reduce((s, a) => s + Object.values(areas[a.id].groups).reduce((t, g) => t + g.value, 0), 0);
  function score(sheet, L) {
    const c = evaluate(sheet, L), base = baseline(L);
    const out = AREAS.map(a => ({ id: a.id, name: a.name, value: c.areas[a.id].value, base: base[a.id], score: halving(c.areas[a.id].value, base[a.id]) }));
    return { character: c, areas: out, scout: halving(scoutValue(c.chances), base.scout), utility: Math.min(100, Math.round(10 * utilityGroups(c.areas))), base };
  }

  // ---------- the party ----------
  // R3 (revised): a skill's party chance is 3/4 the best member's and 1/4 the second best's (a backup); the best gets Advantage from
  // Help when another member is proficient. Stealth is the worst member's (2024 DMG: sneaking past guards isn't a group check).
  function party(sheets, L) {
    const members = sheets.map(s => evaluate(s, L));
    const spells = new Set(members.flatMap(c => c.spells)), guide = spells.has("guidance"), pwt = spells.has("passWithoutTrace"), access = new Map();
    for (const c of members) for (const [id, w] of c.access) if (!(access.get(id) >= w)) access.set(id, w);
    const bySkill = {}, chances = {};
    for (const id of SKILL_IDS) {
      const dc = dcOf(id, L);
      const rows = members.map((c, i) => {
        const s = c.skills[id], b = s.bonus + (guide && id !== "stealth" ? GUIDE : 0) + (pwt && id === "stealth" ? PWT : 0);
        return { i, bonus: b, prof: s.prof, exp: s.exp, adv: s.adv, dis: s.dis, reliable: s.reliable, chance: chance(b, dc, s.adv, s.reliable, s.dis) };
      }).sort((a, b) => b.chance - a.chance);
      let v;
      if (id === "stealth") v = rows.length ? rows[rows.length - 1].chance : 0;
      else {
        const helped = rows.length > 1 && rows.slice(1).some(r => r.prof);
        const top = rows[0] ? chance(rows[0].bonus, dc, true, rows[0].reliable, rows[0].dis) : 0, first = helped ? Math.max(top, rows[0].chance) : rows[0] ? rows[0].chance : 0;
        v = rows.length > 1 ? 0.75 * first + 0.25 * rows[1].chance : first;
      }
      chances[id] = v;
      bySkill[id] = { dc, chance: v, members: rows, covered: rows.some(r => r.prof) };
    }
    const n = members.length || 1, dvBy = members.filter(c => c.senses.darkvision >= 60);
    const areas = areasOf(chances, spells, { darkvision: dvBy.length / n, darkvisionBy: [`darkvision: ${dvBy.length} of ${n}`],
      fly: members.some(c => c.speed.fly), climbSwim: members.some(c => c.speed.climb || c.speed.swim), thieves: members.some(c => c.tools.includes("thieves' tools")) }, access);
    return { L, members, bySkill, areas, guide, pwt, slowest: Math.min(...members.map(c => c.speed.walk)) };
  }

  // A party's three areas against the yardstick party at the level (sim/calibration.js), each halving of the checks failed +25 (R5).
  // The yardstick party of n characters (Adam, 5 Dec 2026: "Match the Yardstick to the party's size"): a bigger party covers more
  // skills and spells, so the outside axes set a party against a yardstick of its own size. Seats in this order, so 2 is the
  // calibration's two-character yardstick (Fighter, Wizard), 5 the yardstick itself and 6 its six-character one.
  const YARD_ORDER = ["yard-fighter", "yard-wizard", "yard-bard", "yard-paladin", "yard-warlock", "tpl-cleric-feats"];
  const yardSeats = n => YARD_ORDER.slice(0, Math.max(2, Math.min(YARD_ORDER.length, n)));
  const yardCache = {};
  function yardParty(n, L) {
    const key = `${yardSeats(n).length}|${L}`;
    if (!(key in yardCache)) {
      const ys = yardSeats(n).map(id => (W.DPR_BUILDS || []).find(b => b.id === id)).filter(Boolean).map(b => b.sheet);
      yardCache[key] = ys.length ? party(ys, L) : null;
    }
    return yardCache[key];
  }
  function partyScore(sheets, L) {
    const p = party(sheets, L), base = yardParty(sheets.length, L);
    return Object.assign(p, { yardSize: yardSeats(sheets.length).length, scores: AREAS.map(a => ({ id: a.id, name: a.name, value: p.areas[a.id].value, base: base ? base.areas[a.id].value : null,
      score: base ? halving(p.areas[a.id].value, base.areas[a.id].value) : null })) });
  }

  // ---------- roles (T1, T2) ----------
  const ROLES = [
    { id: "striker", name: "Striker", group: "combat" }, { id: "blaster", name: "Blaster", group: "combat" }, { id: "controller", name: "Controller", group: "combat" },
    { id: "defender", name: "Defender", group: "combat" }, { id: "support", name: "Support", group: "combat" }, { id: "healer", name: "Healer", group: "combat" },
    { id: "face", name: "Face", group: "outside" }, { id: "scout", name: "Scout", group: "outside" }, { id: "scholar", name: "Scholar", group: "outside" },
    { id: "utility", name: "Utility Caster", group: "outside" },
  ];
  const STRONG = 60;
  // The role scores from the combat profile's axes (DPR_PROFILE.score: [{ id, score }]), its Healer and Controller scores
  // (DPR_PROFILE.roleScores: what it could heal or hold enemies with in a day) and this file's: each 0-100; a role is the
  // character's above STRONG. Measures settled with Adam 5 Dec 2026: Defender the mean of AC, HP and Saves, a front-liner's only;
  // Utility Caster 10 a group of utility covered.
  function roles(profileAxes, sk, rs) {
    const ax = Object.fromEntries((profileAxes || []).map(a => [a.id, a.score]));
    const has = id => typeof ax[id] === "number";
    const r = {
      striker: has("burst") ? Math.max(ax.burst, ax.sustained) : null, blaster: has("aoe") ? ax.aoe : null, support: has("support") ? ax.support : null,
      defender: has("ac") ? Math.round((ax.ac + ax.hp + ax.saves) / 3) : null, controller: rs ? rs.controller : null, healer: rs ? rs.healer : null,
      face: sk ? sk.areas.find(a => a.id === "social").score : null, scout: sk ? sk.scout : null,
      scholar: sk ? sk.areas.find(a => a.id === "knowledge").score : null, utility: sk ? sk.utility : null,
    };
    const back = rs && rs.front === false;
    return ROLES.map(x => ({ ...x, score: r[x.id], on: r[x.id] !== null && r[x.id] > STRONG && !(x.id === "defender" && back), back: x.id === "defender" && back }));
  }

  // ---------- Package AA (Adam, 9 Dec 2026; imports/AA_PARTY_LAB_RULINGS.md, M2): what the party is missing outside a fight ----------
  // Emergency answers: spells a party is glad to have when things go wrong. Not scored into the three areas (the party chart is unchanged):
  // a list of "covered" (two members or more), "thin" (one) or "missing", for the Party lab. A member has an answer when its sheet lists the
  // spell at this level, or can prepare it that day (a Cleric, Druid, Paladin, Wizard or Artificer of high enough level).
  const ANSWERS = [
    ["Bring back the dead", ["revivify", "raiseDead", "resurrection", "trueResurrection"]],
    ["Curses and lasting conditions", ["removeCurse", "lesserRestoration", "greaterRestoration", "freedomOfMovement"]],
    ["Stop a spell or end magic", ["counterspell", "dispelMagic"]],
    ["Send a creature away", ["banishment", "dispelEvilAndGood"]],
    ["A big heal", ["heal", "massHealingWord", "massCureWounds"]],
    ["Get out fast", ["teleport", "wordOfRecall", "planeShift", "dimensionDoor"]],
  ];
  function answers(sheets, L) {
    const C_ = C(), lib = W.DPR_SPELLS || {};
    const has = sheets.map(sheet0 => {
      const sh = C_.resolved(sheet0), k = C_.levelState(sh, L), listed = spellsAt(sh, k), acc = C_.spellAccess(sh, L);
      return id => (listed.has(id) ? "known" : C_.spellFits(acc, id).some(r => PREP_DAILY.has(r.cls)) ? "prepare" : null);
    });
    return ANSWERS.map(([name, ids]) => {
      const by = has.map(h => ids.map(id => [id, h(id)]).filter(x => x[1]).map(([id, how]) => ({ id, name: (lib[id] || {}).name || id, how })));
      const who = by.map((x, i) => (x.length ? i : -1)).filter(i => i >= 0);
      // Not yet (lab test, 9 Dec 2026): no full caster casts the lowest of these spells at this level, so it isn't a gap yet.
      const lowest = Math.min(...ids.map(id => (lib[id] || {}).level || 9)), notYet = !who.length && lowest > Math.min(9, Math.ceil(L / 2));
      return { name, ids, by, who, status: who.length >= 2 ? "covered" : who.length === 1 ? "thin" : notYet ? "notYet" : "missing" };
    });
  }
  // Skills nobody is proficient in (missing) or only one member is (thin), Stealth's slowest member, darkvision, flying, thieves' tools.
  function gaps(sheets, L) {
    const P = party(sheets, L), skills = SKILL_IDS.map(id => {
      const pro = P.bySkill[id].members.filter(r => r.prof);
      return { id, name: (D().skills[id] || {}).name || id, area: SKILL[id][0], weight: SKILL[id][1], who: pro.map(r => r.i), status: pro.length >= 2 ? "covered" : pro.length === 1 ? "thin" : "missing" };
    });
    const dark = P.members.map((c, i) => (c.senses.darkvision >= 60 ? -1 : i)).filter(i => i >= 0);
    return { skills, stealth: P.bySkill.stealth.chance, noDarkvision: dark, fly: P.members.some(c => c.speed.fly), thieves: P.members.some(c => c.tools.includes("thieves' tools")),
      answers: answers(sheets, L) };
  }

  W.DPR_SKILL_SCORE = { AREAS, SKILL, SKILL_IDS, UTILITY, ROLES, STRONG, ANSWERS, character, evaluate, score, baseline, party, partyScore, yardParty, yardSeats, roles, chance, dcOf, templates, answers, gaps };
})();
