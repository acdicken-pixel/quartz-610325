// The Party lab's rules that need no page (lab.js; package AA, imports/AA_PARTY_LAB_RULINGS.md), here so the tests can reach them
// (lab test, 9 Dec 2026). Pure functions: what the lab remembers, the levels typed, why a variant can't be played, what a
// candidate changes outside a fight.
"use strict";
(function () {
  const KINDS = ["swap", "add", "remove"];
  const STATUS = { missing: "missing", thin: "only one", covered: "covered", notYet: "not yet at this level" };

  // What's kept, checked field by field (an old or damaged entry falls back to the defaults). max: the most seats a party has.
  function tidy(v0, max) {
    const v = v0 && typeof v0 === "object" && !Array.isArray(v0) ? v0 : {}, int = (x, lo, hi, d) => (Number.isInteger(x) && x >= lo && x <= hi ? x : d);
    const vs = Array.isArray(v.variants) ? v.variants.filter(x => x && typeof x === "object")
      .map(x => ({ kind: KINDS.includes(x.kind) ? x.kind : "swap", seat: int(x.seat, 0, max - 1, 0), with: typeof x.with === "string" ? x.with : "" })) : null;
    return { party: typeof v.party === "string" && v.party ? v.party : "real", variants: vs || [{ kind: "swap", seat: 0, with: "" }],
      vLevels: typeof v.vLevels === "string" ? v.vLevels : "8, 12, 16", mLevel: int(v.mLevel, 1, 20, 12), mSaved: v.mSaved === true,
      uMember: int(v.uMember, 0, max - 1, 0), uLevel: int(v.uLevel, 2, 20, 10), uDips: v.uDips === true, uOn: int(v.uOn, 0, 18, 0), uWeapons: v.uWeapons === true, uGuides: v.uGuides !== false, uNoItems: v.uNoItems === true };
  }

  // The levels typed: whole numbers 1 to 20, apart by spaces, commas or semicolons; the rest come back as bad, to be named as ignored.
  function levelsOf(text) {
    const ok = w => /^\d+$/.test(w) && Number(w) >= 1 && Number(w) <= 20, words = String(text).split(/[\s,;/]+/).filter(Boolean);
    return { Ls: [...new Set(words.filter(ok).map(Number))].sort((a, b) => a - b), bad: words.filter(w => !ok(w)) };
  }

  // Why a variant can't be played, in words (null when it can). seats: the party's; o: { min, max, has: id => the build exists }.
  function why(seats, v, o) {
    if (v.kind !== "remove" && !(v.with && o.has(v.with))) return "no build picked";
    if (v.kind !== "add" && !(v.seat >= 0 && v.seat < seats.length)) return "that member isn't in this party";
    if (v.kind === "remove" && seats.length <= o.min) return `a party of ${seats.length} can't lose a member`;
    if (v.kind === "add" && seats.length >= o.max) return `the party already has ${o.max}: swap instead`;
    if (v.kind === "swap" && seats[v.seat] === v.with) return "swapped for the same build";
    return null;
  }

  // What a candidate changes outside a fight (gaps from DPR_SKILL_SCORE.gaps, before and after), as gaps closed (w > 0) and,
  // when it takes a member's place, gaps opened (w < 0). A gap's cost: a skill nobody has 3 × its weight, one member only 1 ×;
  // an emergency answer nobody has 8, one member only 2 (so missing → only one is worth 2 × a skill's weight, 6 for an answer,
  // as in the first lab); darkvision lacking 1, no flying 2, no thieves' tools 2. (Lab test, 9 Dec 2026: a swap that lost a
  // skill was counted as closing it.)
  const COST = { skill: { missing: 3, thin: 1, covered: 0 }, answer: { missing: 8, thin: 2, covered: 0, notYet: 0 } };
  function closes(g0, g1) {
    const out = [], one = (what, from, to, w) => { if (w) out.push({ what, from, to, w }); };
    g0.skills.forEach((s, k) => { const t = g1.skills[k]; one(s.name, STATUS[s.status], STATUS[t.status], (COST.skill[s.status] - COST.skill[t.status]) * s.weight); });
    g0.answers.forEach((a, k) => { const t = g1.answers[k]; one(a.name, STATUS[a.status], STATUS[t.status], COST.answer[a.status] - COST.answer[t.status]); });
    const dv = g => (g.noDarkvision.length ? "not everyone" : "everyone"), has = x => (x ? "someone" : "nobody");
    one("darkvision", dv(g0), dv(g1), (g0.noDarkvision.length ? 1 : 0) - (g1.noDarkvision.length ? 1 : 0));
    one("flying", has(g0.fly), has(g1.fly), (g1.fly ? 2 : 0) - (g0.fly ? 2 : 0));
    one("thieves' tools", has(g0.thieves), has(g1.thieves), (g1.thieves ? 2 : 0) - (g0.thieves ? 2 : 0));
    return out;
  }

  // A sheet's main class at level L: the class with the most of its first L levels (the earlier one on a tie); null without classes.
  function mainClass(sheet, L) {
    const n = {};
    for (let k = 1; k <= L; k++) { const c = String(((sheet || {}).classes || {})[k] || "").split(":")[0]; if (c) n[c] = (n[c] || 0) + 1; }
    return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || null;
  }

  window.DPR_LAB_CORE = { KINDS, STATUS, COST, tidy, levelsOf, why, closes, mainClass };
})();
