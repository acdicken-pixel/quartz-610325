// The party chart (Adam, 5 Dec 2026; rulings P1-P5 in OPEN_QUESTIONS.md): eight axes for a party, as the builder's combat chart is
// for a character, on the Party page beside the party, so a swapped member shows whether things improve. Page-only: it reads a
// played day's results and the sheets, and changes nothing the engines do.
//   Combat, from the day the Party page plays (Run fights):
//     Survival       the chance each character is down at some point in the day, averaged (less is better)
//     Kill speed     rounds to clear each fight, 10 when not cleared (less is better)
//     Turns denied   the share of the enemies' turns in the window that the party's conditions take (Stunned, Paralyzed, Hypnotic
//                    Pattern, Command and the like): a share of the turns they had while standing, not a count, so a party that
//                    kills fast isn't marked down for leaving fewer turns to take (Adam: "Turns denied sounds interesting if there's
//                    no control equivalent"; "Is it logged per turn too? Otherwise deadly parties come out bad again"). It replaced
//                    the share of enemy HP removed, which reads 100% for any party that clears its fights.
//     Toughness      the rounds the party's HP would last against the full encounter: the damage aimed at it a round, counted
//                    per round the enemies are still standing (their HP left that round), so a party that kills fast neither
//                    gains nor loses here (Adam: "ensure that parties who take out enemies quickly aren't penalised")
//     Staying power  the party's HP going into the day's last fight (the HP missing: less is better)
//   Outside combat, from the sheets (builds/skills.js): Social, Exploration, Knowledge.
// 50 is the yardstick party at the level, played with the same settings; each doubling of what's good (or halving of what's bad)
// + 25, as the character chart.
(function () {
  "use strict";
  const W = typeof window !== "undefined" ? window : {};
  // hint: what the axis means, one line, for hovering its name (Adam, 5 Dec 2026, C12: "some terms are vague like Staying power").
  const AXES = [
    { id: "survival", name: "Survival", group: "combat", hint: "How rarely anyone goes down during the day: the chance a character is down at some point." },
    { id: "kill", name: "Kill speed", group: "combat", hint: "How quickly the party brings every enemy down: rounds to clear a fight." },
    { id: "denied", name: "Turns denied", group: "combat", hint: "The share of the enemies' turns they lose to the party's control: stunned, paralysed, incapacitated and the like." },
    { id: "toughness", name: "Toughness", group: "combat", hint: "How many rounds the party's HP would last against the damage aimed at it while the enemies stand; fast kills don't lower it." },
    { id: "staying", name: "Staying power", group: "combat", hint: "How much HP the party still has going into the day's last fight: whether it lasts the whole day." },
    { id: "social", name: "Social", group: "outside", hint: "Persuasion, Insight, Deception, Intimidation and the like, plus spells that help, against the usual DCs at this level." },
    { id: "exploration", name: "Exploration", group: "outside", hint: "Perception, Stealth (the worst member counts), Survival and the like, plus senses, speed and travel spells." },
    { id: "knowledge", name: "Knowledge", group: "outside", hint: "Investigation, Arcana, History, Nature and Religion, plus divination and identifying spells." },
  ];
  const mean = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const clamp = v => Math.min(100, Math.max(0, Math.round(v)));
  // A fight's rounds with the enemies standing: round r counts the share of their HP left at its start (round 1 all of it).
  function presence(f) {
    const R = f.cfg ? f.cfg.rounds : (f.enemyHpByRound || []).length, hp = f.totalHp || 1, left = f.enemyHpByRound || [];
    let p = 0;
    for (let r = 0; r < R; r++) p += r === 0 ? 1 : Math.max(0, (left[r - 1] !== undefined ? left[r - 1] : 0) / hp);
    return p;
  }
  // The enemy turns a fight's conditions took in its window: the workers send it (sim/pool.js slim); a fight played on the page
  // has its rows.
  const inWindow = (f, metric) => (f.rows || []).filter(x => x.metric === metric && x.round <= f.cfg.rounds).reduce((s, x) => s + x.value, 0);
  const deniedOf = f => (f.enemyTurnsLost !== undefined ? f.enemyTurnsLost : inWindow(f, "turnLost"));
  const turnsOf = f => (f.enemyTurns !== undefined ? f.enemyTurns : inWindow(f, "enemyTurn"));
  // The combat measures of a played day: fights (SIM.runDay's), anyDown (each character's chance of being down at some point).
  function combat(fights, anyDown) {
    if (!fights || !fights.length) return null;
    const hp = fights[0].chars.reduce((s, c) => s + c.hp, 0);
    const aimed = fights.reduce((s, f) => s + f.chars.reduce((t, c) => t + (c.taken || 0), 0), 0), pres = fights.reduce((s, f) => s + presence(f), 0);
    const perRound = pres > 0 ? aimed / pres : 0, last = fights[fights.length - 1];
    const start = last.day && last.day.startShare ? mean(last.day.startShare.map(a => a[a.length - 1])) : 1;
    return {
      survival: mean(anyDown || fights[0].chars.map(() => 0)), kill: mean(fights.map(f => (Number.isFinite(f.clearTime) ? Math.min(10, f.clearTime) : 10))),
      // Over the day: turns taken ÷ turns the enemies had while standing.
      denied: (t => (t > 0 ? fights.reduce((s, f) => s + deniedOf(f), 0) / t : 0))(fights.reduce((s, f) => s + turnsOf(f), 0)),
      deniedCount: mean(fights.map(deniedOf)), toughness: perRound > 0 ? hp / perRound : 99, staying: start,
      parts: { hp, aimed, presence: pres, perRound, fights: fights.length },
    };
  }
  // The same measures from a saved sweep's level (builds/sweep_record.js: format 5 adds stand, denied and enemyTurns;
  // older sweeps leave Toughness and Turns denied null).
  function fromLevel(l) {
    if (!l || !l.fights || !l.fights.length) return null;
    const fs = l.fights, hp = fs[0].hp.reduce((s, x) => s + x, 0), all = key => fs.every(f => typeof f[key] === "number");
    const aimed = fs.reduce((s, f) => s + f.taken.reduce((t, x) => t + x, 0), 0), stand = all("stand") ? fs.reduce((s, f) => s + f.stand, 0) : null;
    const turns = all("enemyTurns") && all("denied") ? fs.reduce((s, f) => s + f.enemyTurns, 0) : null, last = fs[fs.length - 1];
    return {
      survival: mean(l.anyDown || []), kill: mean(fs.map(f => (f.clear === null ? 10 : Math.min(10, f.clear)))),
      denied: turns ? fs.reduce((s, f) => s + f.denied, 0) / turns : turns === 0 ? 0 : null, deniedCount: all("denied") ? mean(fs.map(f => f.denied)) : null,
      toughness: stand === null ? null : aimed > 0 ? hp / (aimed / stand) : 99, staying: Array.isArray(last.start) ? mean(last.start) : null,
      parts: { hp, aimed, presence: stand, perRound: stand ? aimed / stand : null, fights: fs.length },
    };
  }
  // The chart's scale, before it's held to 0-100 (the lab compares builds past the ends: 9 Dec 2026, a lone level 20 Fighter's
  // partners all read +50 Survival, 1.4% down or 23%).
  const goodRaw = (x, b) => (x > 0 && b > 0 ? 25 * Math.log2(x / b) : x > 0 ? 50 : -50);
  const badRaw = (x, b, floor) => 25 * Math.log2(Math.max(floor, b) / Math.max(floor, x));
  const good = (x, b) => clamp(50 + goodRaw(x, b));
  const bad = (x, b, floor) => clamp(50 + badRaw(x, b, floor));
  // Each combat measure's change from base to mine on the chart's scale, not held to ±50 (null where either is missing).
  function change(mine, base) {
    const ok = k => mine && base && mine[k] !== null && mine[k] !== undefined && base[k] !== null && base[k] !== undefined;
    // Floors for comparing two of a party's own days (10 Dec 2026, the level-up advisor's consensus test): a ratio from next to nothing reads
    // huge (a Barbarian's day with 0% of enemy turns denied against 3% read +40, and a 0.6% -> 0.4% chance of being down +7), so changes
    // under 1% down or 5% of turns denied read about 0. The chart's own scores (score()) keep their floors.
    return { survival: ok("survival") ? badRaw(mine.survival, base.survival, 0.01) : null, kill: ok("kill") ? badRaw(mine.kill, base.kill, 0.5) : null,
      denied: ok("denied") ? badRaw(base.denied, mine.denied, 0.05) : null, toughness: ok("toughness") ? goodRaw(mine.toughness, base.toughness) : null,
      staying: ok("staying") ? badRaw(1 - mine.staying, 1 - base.staying, 0.01) : null };
  }
  const pct = x => `${Math.round(100 * x)}%`, f1 = x => (Math.round(x * 10) / 10).toFixed(1);
  // The axes for a party: mine and base from combat() (base: the yardstick's day; either may be null), sk from
  // DPR_SKILL_SCORE.partyScore (its own 50 is the yardstick too).
  // skBase (the Compare page): the baseline party's DPR_SKILL_SCORE.party, so the outside axes are scored against it, not the
  // yardstick; baseName names it in the notes. yards { mine, base }: yardstick parties of each party's own size; when the two
  // parties differ in size, each is set against its own-size yardstick and the outside score is 50 + the difference of the two
  // (Adam, 5 Dec 2026: a bigger party covers more skills, so size alone shouldn't win the outside axes). Same sizes: the plain
  // comparison, which that formula also gives.
  function score(mine, base, sk, skBase, baseName = "yardstick", yards = null) {
    const vs = (k, txt) => (base ? ` (${baseName} ${txt(base[k])})` : "");
    const ok = k => mine && base && mine[k] !== null && mine[k] !== undefined && base[k] !== null && base[k] !== undefined;
    const out = {
      survival: ok("survival") ? { score: bad(mine.survival, base.survival, 0.005), metric: `${pct(mine.survival)} average chance of being down at some point in the day${vs("survival", pct)}` } : null,
      kill: ok("kill") ? { score: bad(mine.kill, base.kill, 0.5), metric: `${f1(mine.kill)} rounds to clear a fight${vs("kill", f1)}` } : null,
      denied: ok("denied") ? { score: bad(base.denied, mine.denied, 0.01), metric: `${pct(mine.denied)} of the enemies' turns lost to the party's conditions while they stand ${mine.deniedCount === null ? "" : ` (${f1(mine.deniedCount)} turns a fight)`}${vs("denied", pct)}` } : null,
      toughness: ok("toughness") ? { score: good(mine.toughness, base.toughness), metric: `${f1(mine.toughness)} rounds the party's HP lasts against the full encounter (${Math.round(mine.parts.perRound)} damage aimed a round while the enemies stand, ${Math.round(mine.parts.hp)} HP)${vs("toughness", f1)}` } : null,
      staying: ok("staying") ? { score: bad(1 - mine.staying, 1 - base.staying, 0.01), metric: `${pct(mine.staying)} HP going into the last fight${vs("staying", pct)}` } : null,
    };
    for (const a of ["social", "exploration", "knowledge"]) {
      const ar = sk && sk.areas[a];
      if (skBase) {
        const b = skBase.areas[a], ym = yards && yards.mine && yards.mine.areas[a], yb = yards && yards.base && yards.base.areas[a];
        const sized = sk && skBase.members && sk.members && sk.members.length !== skBase.members.length && ym && yb;
        const h = (x, y) => 25 * Math.log2(Math.max(0.005, 1 - y.value) / Math.max(0.005, 1 - x.value));
        out[a] = ar && b ? { score: sized ? clamp(50 + h(ar, ym) - h(b, yb)) : bad(1 - ar.value, 1 - b.value, 0.005),
          metric: `${pct(ar.skill)} of weighted checks passed; spells and senses ${pct(ar.utility)} (${baseName} ${pct(b.value)} overall, this ${pct(ar.value)}${sized ? `; each set against a yardstick of its own size, ${sk.members.length} and ${skBase.members.length}` : ""})` } : null;
        continue;
      }
      const x = sk && sk.scores.find(s => s.id === a);
      out[a] = x && x.score !== null ? { score: x.score, metric: `${pct(ar.skill)} of weighted checks passed; spells and senses ${pct(ar.utility)} (${sk.yardSize && sk.yardSize !== 5 ? `the ${sk.yardSize}-character yardstick` : "yardstick"} ${pct(x.base)} overall, this ${pct(x.value)})` } : null;
    }
    const why = a => (a.group !== "combat" ? "" : !mine ? "Press Run fights" : "Not recorded in this run (re-run it for this measure)");
    return AXES.map(a => Object.assign({}, a, out[a.id] || { score: null, metric: why(a) }));
  }
  W.DPR_PARTY_PROFILE = { AXES, presence, combat, fromLevel, score, change, deniedOf, turnsOf };
})();
