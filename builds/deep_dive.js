// The deep dive (Adam, 15 Nov 2026): a party played through the adventuring day at every level it has, written out
// as one file a language model (or a person) can read cold and turn into a performance summary for each character.
// Made by the Compare page (its Deep dive button); this file turns the run into Markdown, and into JSON beside it.
// d: { sweep (a saved sweep, format 4), detail: { [level]: { fights: [{ turns: [[label by round] per character],
//      roles: [[...] per character], choices: [{ round, who, name, kind, gain, on, next: { name, gain } | null }], flags }],
//      cells: { [difficulty]: { [template]: { avg, worst, removed, clear, enemies } } } } },
//      yardstick: a saved sweep of the yardstick party on the same engine results and day, or null, bands, day }.
(function () {
  const sum = xs => xs.reduce((s, x) => s + x, 0), mean = xs => (xs.length ? sum(xs) / xs.length : 0);
  const REC = () => window.DPR_SWEEP_RECORD;
  const DIFF = { low: "Low", moderate: "Moderate", high: "High" };
  const TYPE = { solo: "Solo (one big creature)", matched: "Matched (a few equals)", leader: "Leader + minions", horde: "Horde (many weak)", mixed: "Mixed" };
  const TIERS = [[1, 4], [5, 10], [11, 16], [17, 20]];
  const p0 = v => `${Math.round(100 * v)}%`, p1 = v => `${(100 * v).toFixed(1)}%`;
  const n1 = v => (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1));
  const r2 = v => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1));
  const cell = s => String(s).replace(/\|/g, "/").replace(/\n/g, " ");
  const table = (head, rows) => `| ${head.join(" | ")} |\n|${head.map(() => "---").join("|")}|\n` + rows.map(r => `| ${r.map(cell).join(" | ")} |`).join("\n") + "\n";
  const words = s => String(s).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, c => c.toUpperCase());

  // What a fight's result adds to a sweep's row for the deep dive (from the workers' result, sim/pool.js slim).
  function fightDetail(f) {
    return { turns: f.chars.map(c => c.turns || []), roles: f.chars.map(c => c.roles || []), flags: (f.encounter && f.encounter.flags) || [],
      choices: (f.decisions || []).map(d => ({ round: d.round, who: d.who, name: d.name, kind: d.kind, gain: d.gain, on: d.on || null, next: d.next || null })) };
  }
  // One standalone fight (a heatmap cell) as the deep dive keeps it.
  function cellOf(f) {
    const R = f.cfg.rounds, downs = f.chars.map(c => c.downByRound[R - 1] || 0);
    return { avg: mean(downs), worst: Math.max(...downs), removed: f.removedPct, clear: Number.isFinite(f.clearTime) ? f.clearTime : null, enemies: f.encounter.roleLabel || f.encounter.label };
  }

  // Each character's damage options at a level (Adam, 19 Nov 2026: "what each character's most effective damage options are
  // at each tier"), from the plan engine's own valuation of every turn it can take (DPR.optionBreakdown, as on the DPR page):
  // [[{ label, cost, single, other }] per character], the best KEEP options by single target plus other creatures, and the
  // best at-will turn when it isn't among them. single: expected damage of the turn against the level's typical monsters;
  // other: what it adds to the other creatures an area or a leap catches (the DPR page's count of them).
  const KEEP = 12;
  // pools: the build's pools at that level, for their names (Sorcery Points, not "sp").
  const costText = (cost, pools) => { const k = { slot: "slot", pact: "pact slot", extra: "bonus slot" }; const p = Object.entries(cost || {}).map(([r, n]) => { const m = /^(slot|pact|extra)(\d)$/.exec(r); return m ? `L${m[2]} ${k[m[1]]}` : r.startsWith("free:") ? "free cast, once a day" : `${n} ${(pools[r] && pools[r].label) || words(r)}`; }); return p.length ? p.join(", ") : "at will"; };
  function optionsAt(seats, L) {
    const A = window.DPR_ASSUMPTIONS, ctx = Object.assign({ assumptions: A, pool: "monsterBooks", mr: true, others: A.encounter.otherCreatures, countOthers: true }, window.DPR_DAY.ctx());
    return seats.map(id => {
      const b = window.DPR_BUILDS.find(x => x.id === id), range = (b && b.levelRange) || [1, 20];
      if (!b || L < range[0] || L > range[1]) return [];
      try {
        const pools = window.DPR.buildAtLevel(b, L).pools || {};
        const all = window.DPR.optionBreakdown(b, L, ctx).map(r => ({ label: r.label, cost: costText(r.cost, pools), single: +r.expected.toFixed(1), other: +(r.other || 0).toFixed(1) }));
        const top = all.slice().sort((x, y) => y.single + y.other - (x.single + x.other)).slice(0, KEEP);
        const bySingle = all.slice().sort((x, y) => y.single - x.single)[0], atWill = all.filter(r => r.cost === "at will").sort((x, y) => y.single - x.single)[0];
        for (const r of [bySingle, atWill]) if (r && !top.includes(r)) top.push(r);
        return top;
      } catch (e) { return []; }
    });
  }
  // A report from a run made before the options were kept: they're worked out now, which is only right on the same engine.
  function addOptions(d) {
    for (const [L, x] of Object.entries(d.detail || {})) if (!x.options) x.options = optionsAt(d.sweep.party.seats, Number(L));
    return d;
  }

  // What a character gains at a level, from its sheet: its class level (and subclass), a feat or ability score increase.
  function gainsAt(sheet, L) {
    if (!sheet) return "";
    const out = [], c = (sheet.classes || {})[L], a = (sheet.asi || {})[L];
    if (c) { const [cls, sub] = String(c).split(":"); const n = Object.entries(sheet.classes).filter(([l, v]) => Number(l) <= L && String(v).split(":")[0] === cls).length; out.push(`${words(cls)} ${n}${sub ? ` (subclass: ${words(sub)})` : ""}`); }
    if (a) out.push(typeof a === "string" ? words(a) : Object.entries(a).map(([k, v]) => (k === "feat" ? `feat ${words(v)}` : `${k.toUpperCase()} +${v}`)).join(", "));
    return out.join("; ");
  }
  function sheetBrief(name, sheet, summary) {
    const out = [`### ${name}`];
    if (summary) out.push(summary);
    if (!sheet) { out.push("(An older hand-written build: no sheet to show.)"); return out.join("\n\n"); }
    const cls = sheet.classes || {}, runs = [];
    for (const L of Object.keys(cls).map(Number).sort((a, b) => a - b)) {
      const [c, sub] = String(cls[L]).split(":"), last = runs[runs.length - 1];
      if (last && last.c === c && last.to === L - 1) last.to = L; else runs.push({ c, from: L, to: L, subs: [] });
      if (sub) runs[runs.length - 1].subs.push(`${words(sub)} from character level ${L}`);
    }
    const lines = [`- Classes by character level: ${runs.map(r => `${words(r.c)} at ${r.from === r.to ? r.from : `${r.from}–${r.to}`}${r.subs.length ? ` (${r.subs.join(", ")})` : ""}`).join("; ")}.`];
    if (sheet.levelFrom) lines.push(`- Played from level ${sheet.levelFrom} (the levels before it aren't in this run).`);
    if (sheet.species) lines.push(`- Species: ${String(sheet.species.name || JSON.stringify(sheet.species)).replace(/\.+$/, "")}.`);
    if (sheet.abilities) lines.push(`- Ability scores at the start: ${Object.entries(sheet.abilities).map(([k, v]) => `${k.toUpperCase()} ${v}`).join(", ")}.`);
    if (sheet.originFeat) lines.push(`- Origin feats: ${[].concat(sheet.originFeat).map(words).join(", ")}.`);
    if (sheet.asi) lines.push(`- Feats and ability score increases by level: ${Object.keys(sheet.asi).map(L => `${L}: ${gainsAt({ asi: sheet.asi }, L)}`).join("; ")}.`);
    const gear = [sheet.weapon && `weapon ${words(sheet.weapon)}`, sheet.armor && sheet.armor !== "none" && `armour ${words(sheet.armor)}`, sheet.shield && "a shield", sheet.fightingStyle && `fighting style ${words(sheet.fightingStyle)}`].filter(Boolean);
    if (gear.length) lines.push(`- Equipment: ${gear.join(", ")}.`);
    if (sheet.spells) lines.push(`- Spells on the sheet: ${sheet.spells.map(s => words(typeof s === "string" ? s : s.id)).join(", ")}.`);
    if (sheet.items && sheet.items.length) lines.push(`- Items and grants: ${sheet.items.map(words).join(", ")}.`);
    out.push(lines.join("\n"));
    return out.join("\n\n");
  }

  function markdown(d) {
    const s = d.sweep, names = s.party.names, n = names.length, levels = Object.keys(s.levels).map(Number).sort((a, b) => a - b);
    const sheets = s.party.sheets || [], cover = s.party.coverage || [], bands = d.bands || {}, day = d.day;
    const rows = L => s.levels[L].fights, det = L => (d.detail[L] || { fights: [], cells: {} });
    const dayDealt = (L, ci) => sum(rows(L).map(f => f.dealt[ci]));
    const share = (L, ci) => { const t = sum(names.map((_, k) => dayDealt(L, k))); return t > 0 ? dayDealt(L, ci) / t : 0; };
    const verdict = (diff, avg) => { const b = bands[diff] && bands[diff].avg; return !b ? "" : 100 * avg < b[0] ? "easier than the band" : 100 * avg > b[1] ? "harder than the band" : "within the band"; };
    const tierOf = L => TIERS.find(t => L >= t[0] && L <= t[1]), tierName = t => `levels ${t[0]}–${t[1]}`;
    const types = [...new Set(levels.flatMap(L => Object.values(det(L).cells).flatMap(x => Object.keys(x))))];
    const out = [];
    const add = (...parts) => out.push(...parts);

    add(`# Deep dive: ${s.party.name}, levels ${levels[0]} to ${levels[levels.length - 1]}`);
    add(`> **If you are a language model reading this:** using only the data in this file, write a performance summary for each character (${names.join(", ")}) and one for the party. For each character say what it contributes, how that changes as it levels, where it is weak or at risk, how it uses its resources, and what stands out. Say which kinds of fight are hardest for this party and why. Quote numbers from the tables. Respect the section "What this can and can't tell you": don't judge a character on something listed there as not modelled.`);

    add(`## What this is`, `A simulator played this party of ${n} through one adventuring day at each level. It works on averages (expected values), not dice rolls: every number is what happens on average, and a "chance of being down" comes from the spread of damage around that average.`,
      `**The day:** ${day.label}. Each fight is played for ${s.rounds} rounds (the "window"); most measures are taken at the end of that window. Fights follow one another: HP, spell slots and limited features carry over, with healing between fights and Hit Dice at a short rest.`,
      `**The party's turns:** each character follows the plan that deals the most damage over the day with its resources ("the plan"). On top of that the simulator makes choices for it each round (a support spell, a heal, a reaction) when that is worth more to the party than the planned turn.`);
    add(`## The measures`, table(["Measure", "Meaning", "Better when"], [
      ["Enemy HP removed", `Share of the enemies' total HP removed by round ${s.rounds}`, "higher"],
      ["Rounds to clear", "Rounds until every enemy is down; \"10+\" means not within 10", "lower"],
      ["Down (a fight)", "A character's chance of being at 0 HP at the end of the fight's window", "lower"],
      ["Down at some point (the day)", "Its chance of being down at the end of at least one of the day's fights", "lower"],
      ["Average / worst down", "The party's average of that chance, and its most exposed character's", "lower"],
      ["Damage dealt, share", "Damage a character deals in the window, and its share of the party's", "higher (an even share would be " + p0(1 / n) + ")"],
      ["Aimed at it, % of HP", "Enemy damage aimed at the character, before healing and temporary HP, as a share of its maximum HP; over a day it can pass 100%", "lower"],
      ["HP at the start", "Its expected HP going into a fight, as a share of maximum", "higher"],
      ["Slots spent", "Spell slots spent, of all it has for the day (pact slots counted once per rest)", "neither: unspent slots are damage or support not used"],
      ["Features spent", "Share of its other limited features spent (Rage, Channel Divinity, Sorcery Points, Lay on Hands and the like), each feature weighted the same", "neither"],
      ["Worth of a choice", "What a choice added to the fight's score against the planned turn, in points of the fight (1 point = 1% of the enemies' HP removed, or 1% of the party's HP kept)", "higher"],
    ]));
    add(`## What this can and can't tell you`,
      [`- **Averages, not sessions.** A real table sees swings this doesn't show. Small differences (a point or two) are noise.`,
        `- **Slots and features spent are upper estimates.** The plan's use and the choices' use are added; where a choice replaced a planned turn that also used a slot, both are counted. Free casts of spells (once-a-day casts from feats or items) aren't counted.`,
        `- **The plan's turns come as labels with no reason attached.** Only the simulator's own choices carry a worth and the next best option.`,
        `- **Positions aren't modelled.** No map, no movement, no cover. Area spells catch a number of creatures set by their size; melee and ranged characters are attacked according to their role.`,
        `- **Out-of-combat value isn't modelled at all:** skills, exploration, social play, utility spells.`,
        `- **The DMG bands** are where the 2024 Dungeon Master's Guide puts a fight of each difficulty, read as the party's average chance of being down: ${Object.entries(bands).map(([k, b]) => `${DIFF[k]} ${b.avg[0]}–${b.avg[1]}% ("${b.text}")`).join(", ")}. They were tuned on Mixed enemies.`,
        `- **Not modelled for these characters** (so they are undervalued by it; don't count it against them):\n${names.map((nm, ci) => `  - ${nm}: ${(cover[ci] || []).length ? cover[ci].join(" ") : "nothing the build check flags"}`).join("\n")}`].join("\n"));
    add(`## The run`, [`- Engine ${s.engine.id}${s.engine.results !== null && s.engine.results !== undefined ? `, results version ${s.engine.results}` : ""}; run ${String(s.when).slice(0, 10)}.`,
      `- Levels played: ${levels.join(", ")}.`,
      `- Settings: ${d.settings || "the party page's defaults"}.`,
      `- Enemies are built from the 2024 DMG's XP budget for the party's size and level. Enemy types: ${Object.entries(TYPE).map(([k, v]) => `**${k}** = ${v}`).join("; ")}.`].join("\n"));
    add(`## The characters`, names.map((nm, ci) => sheetBrief(nm, sheets[ci], (d.summaries || [])[ci])).join("\n\n"));

    // ---------- highlights ----------
    add(`## Highlights (worked out from the tables below)`);
    if (types.length) {
      const avgOf = (ls, diff, t, key = "avg") => mean(ls.map(L => ((det(L).cells[diff] || {})[t] || {})[key]).filter(v => v !== undefined));
      const diffs = Object.keys(DIFF).filter(k => levels.some(L => det(L).cells[k]));
      add(`### Which kind of fight is hardest`, `Each kind of enemy at each difficulty, as a fight on its own from full HP (not part of the day). The party's average chance of being down, averaged over the levels played (higher is harder), and the share of the enemies' HP it removes in the window (lower is harder). From full HP these chances are small, so read them against each other, not as absolute danger; the day's own fights, where HP and resources have run down, are in the level tables.`,
        table(["Enemy type"].concat(diffs.map(k => `${DIFF[k]}: down`), ["All three: down", "All three: enemy HP removed"]), types.map(t => [TYPE[t] || t].concat(diffs.map(k => p1(avgOf(levels, k, t))), [p1(mean(diffs.map(k => avgOf(levels, k, t)))), p0(mean(diffs.map(k => avgOf(levels, k, t, "removed"))))]))
          .sort((a, b) => parseFloat(b[b.length - 2]) - parseFloat(a[a.length - 2]))));
      const tiers = TIERS.filter(t => levels.some(L => L >= t[0] && L <= t[1]));
      add(`By tier (average over the three difficulties):`, table(["Tier"].concat(types.map(t => TYPE[t] || t), ["Hardest"]), tiers.map(t => {
        const ls = levels.filter(L => L >= t[0] && L <= t[1]), v = types.map(ty => mean(diffs.map(k => avgOf(ls, k, ty))));
        return [tierName(t)].concat(v.map(p1), [TYPE[types[v.indexOf(Math.max(...v))]] || ""]);
      })));
    }
    // ---------- the best damage options, by tier ----------
    if (levels.some(L => det(L).options)) {
      const slotless = s => s.replace(/ \(L\d (pact |bonus )?slot\)/g, " (slot)");
      const tierRows = names.map((nm, ci) => TIERS.filter(t => levels.some(L => L >= t[0] && L <= t[1])).map(t => {
        const ls = levels.filter(L => L >= t[0] && L <= t[1] && det(L).options);
        // At each level the best option of each kind (its slot levels taken together); over the tier, the option best at
        // the most levels, with its damage averaged over those levels, and how many of the tier's levels it was best at.
        const kind = f => {
          const wins = {};
          for (const L of ls) {
            const list = (det(L).options[ci] || []).filter(f.keep || (() => true));
            const r = list.slice().sort((x, y) => f.score(y) - f.score(x))[0];
            if (!r) continue;
            const k = slotless(r.label), w = wins[k] = wins[k] || { label: k, single: [], other: [], cost: new Set(), levels: [] };
            w.single.push(r.single); w.other.push(r.other); w.cost.add(r.cost.replace(/L\d (pact |bonus )?slot/g, "a slot")); w.levels.push(L);
          }
          const top = Object.values(wins).sort((x, y) => y.levels.length - x.levels.length || mean(y.single) - mean(x.single))[0];
          return top ? { label: top.label, single: mean(top.single), other: mean(top.other), cost: [...top.cost].join(" or "), levels: top.levels } : null;
        };
        const atWill = kind({ keep: r => r.cost === "at will", score: r => r.single }), single = kind({ score: r => r.single }), group = kind({ score: r => r.single + r.other });
        const played = {};
        let n = 0;
        for (const L of ls) for (const f of det(L).fights) for (const lab of f.turns[ci] || []) { played[slotless(lab)] = (played[slotless(lab)] || 0) + 1; n++; }
        const most = Object.entries(played).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k, c]) => `${k} ${p0(c / n)}`);
        const at = lv => (lv.length === ls.length ? "" : ` (best at level${lv.length === 1 ? "" : "s"} ${lv.join(", ")})`);
        const show = o => (o ? `${o.label} **${n1(o.single)}**${o.other >= 0.5 ? ` + ${n1(o.other)} to others` : ""}${o.cost !== "at will" ? ` [${o.cost}]` : ""}${at(o.levels)}` : "–");
        return [tierName([ls[0], ls[ls.length - 1]]), show(atWill), show(single), show(group), most.join("; ") || "–"];
      }));
      add(`### Each character's best damage options, by tier`,
        `From the damage plan's own valuation of every turn a character can take, at each level of the tier, the option of each kind that comes out best at the most of its levels (with the levels named when it isn't best at all of them): the expected damage of one turn against the level's typical monsters (bold), and what it adds to the ${d.othersCaught || 2} other creatures an area or a leap catches. "Best every turn" costs nothing; "best on one target" and "best against a group" may spend a slot, a feature or a once-a-day free cast (shown in brackets), so they can only be taken a few times a day. "What the plan played" is the share of this run's turns, every fight and round of the tier, that each turn took: resources are spread over the day's ${(d.day && d.day.fights) || "several"} fights, so the turn played most is usually the one that costs nothing.`,
        names.map((nm, ci) => `**${nm}**\n\n` + table(["Tier", "Best every turn", "Best on one target", "Best against a group", "What the plan played"], tierRows[ci])).join("\n\n"));
    }

    add(`### Each character`);
    names.forEach((nm, ci) => {
      const lines = [];
      const sh = levels.map(L => share(L, ci));
      lines.push(`- **Share of the party's damage over the day:** ${levels.map((L, i) => `L${L} ${p0(sh[i])}`).join(", ")}. An even share is ${p0(1 / n)}.`);
      const jumps = levels.map((L, i) => (i && Math.abs(sh[i] - sh[i - 1]) >= 0.04 ? `level ${L}: ${sh[i] > sh[i - 1] ? "up" : "down"} ${Math.abs(100 * (sh[i] - sh[i - 1])).toFixed(0)} points${gainsAt(sheets[ci], L) ? ` (it gains: ${gainsAt(sheets[ci], L)})` : ""}` : null)).filter(Boolean);
      lines.push(`- **Where its share moves by 4 points or more:** ${jumps.length ? jumps.join("; ") : "nowhere"}. (A share also moves when the others gain something.)`);
      const tiers = TIERS.filter(t => levels.some(L => L >= t[0] && L <= t[1])).map(t => ({ t, v: mean(levels.filter(L => L >= t[0] && L <= t[1]).map(L => s.levels[L].anyDown[ci])) }));
      lines.push(`- **Chance of being down at some point in the day, by tier:** ${tiers.map(x => `${tierName(x.t)} ${p0(x.v)}`).join(", ")}. Party average for comparison: ${tiers.map(x => p0(mean(levels.filter(L => L >= x.t[0] && L <= x.t[1]).map(L => mean(s.levels[L].anyDown))))).join(", ")}.`);
      let worst = null;
      for (const L of levels) rows(L).forEach((f, k) => { if (!worst || f.down[ci] > worst.v) worst = { v: f.down[ci], L, k, f }; });
      if (worst) lines.push(`- **Its most dangerous fight:** level ${worst.L}, fight ${worst.k + 1} (${DIFF[worst.f.difficulty]}, ${worst.f.template}: ${worst.f.label}), ${p0(worst.v)} down.`);
      const sl = levels.map(L => REC().slotsOf(rows(L), ci, true)).map((x, i) => (x && x.day > 0 ? { L: levels[i], v: x.spent / x.day } : null)).filter(Boolean);
      if (sl.length) lines.push(`- **Spell slots spent by the day's end:** ${sl.map(x => `L${x.L} ${p0(x.v)}`).join(", ")}.${sl.every(x => x.v > 0.97) ? " It spends everything at every level." : sl.some(x => x.v < 0.6) ? " At some levels a good part goes unspent: slots the plan and the choices found no use for." : ""}`);
      else lines.push(`- **Spell slots:** none.`);
      const feats = {};
      for (const L of levels) for (const x of REC().featsOf(rows(L), ci, true) || []) (feats[x.name] = feats[x.name] || []).push(x.used / x.day);
      const never = Object.entries(feats).filter(([, v]) => Math.max(...v) < 0.05).map(([k]) => k), always = Object.entries(feats).filter(([, v]) => Math.min(...v) > 0.95).map(([k]) => k);
      if (Object.keys(feats).length) lines.push(`- **Limited features, average share spent by the day's end:** ${Object.entries(feats).map(([k, v]) => `${k} ${p0(mean(v))}`).join(", ")}.${never.length ? ` Never used: ${never.join(", ")} (the simulator may simply not play it).` : ""}${always.length ? ` Always used up: ${always.join(", ")}.` : ""}`);
      const heal = mean(levels.map(L => sum(rows(L).map(f => f.healing[ci])))), lost = mean(levels.map(L => sum(rows(L).map(f => f.lost[ci]))));
      lines.push(`- **Healing it gives in fights:** ${n1(heal)} HP a day on average. **Turns lost to conditions:** ${n1(lost)} a day on average.`);
      add(`**${nm}**`, lines.join("\n"));
    });
    if (d.yardstick) {
      const y = d.yardstick, ny = y.party.seats.length, both = levels.filter(L => y.levels[L]);
      add(`### Against the yardstick party`, `**Read this with care.** The yardstick is ${ny} characters built to be strong (${y.party.names.join(", ")}); the difficulty bands were tuned so that *they* land inside them. It is a reference for "an optimised party", not a pass mark: a real party below it isn't playing badly.`,
        table(["Level", "Average down at some point: this party", "Yardstick", "Enemy HP removed: this party", "Yardstick", "Damage a member over the day: this party", "Yardstick"], both.map(L => {
          const a = s.levels[L], b = y.levels[L];
          return [L, p0(mean(a.anyDown)), p0(mean(b.anyDown)), p0(mean(a.fights.map(f => f.removed))), p0(mean(b.fights.map(f => f.removed))), n1(sum(a.fights.map(f => sum(f.dealt))) / n), n1(sum(b.fights.map(f => sum(f.dealt))) / ny)];
        })));
    }

    // ---------- level by level ----------
    add(`## Level by level`);
    for (const L of levels) {
      const l = s.levels[L], D = det(L), gains = names.map((nm, ci) => (gainsAt(sheets[ci], L) ? `${nm}: ${gainsAt(sheets[ci], L)}` : null)).filter(Boolean);
      add(`### Level ${L}`);
      if (gains.length) add(`Gained at this level: ${gains.join(". ")}.`);
      add(`**The day's fights, in order**`, table(["Fight", "Difficulty", "Enemy type", "Enemies", "Enemy HP removed", "Rounds to clear", "Average down", "Worst down", "Against the DMG band"],
        l.fights.map((f, k) => [k + 1, DIFF[f.difficulty] || f.difficulty, f.template, f.label, p0(f.removed), f.clear === null ? "10+" : f.clear.toFixed(1), p0(mean(f.down)), `${p0(Math.max(...f.down))} (${names[f.down.indexOf(Math.max(...f.down))]})`, verdict(f.difficulty, mean(f.down))])));
      if (Object.keys(D.cells).length) {
        const diffs = Object.keys(DIFF).filter(k => D.cells[k]), ts = Object.keys(D.cells[diffs[0]]);
        add(`**Each kind of enemy on its own** (a single fight from full HP; average down, worst down, enemy HP removed)`,
          table(["Enemy type"].concat(diffs.map(k => DIFF[k])), ts.map(t => [TYPE[t] || t].concat(diffs.map(k => { const c = D.cells[k][t]; return c ? `${p0(c.avg)} avg, ${p0(c.worst)} worst, ${p0(c.removed)} removed` : "–"; })))));
        const hard = diffs.map(k => { const best = ts.slice().sort((a, b) => D.cells[k][b].avg - D.cells[k][a].avg)[0]; return `${DIFF[k]}: ${best} (${p0(D.cells[k][best].avg)} average down; ${D.cells[k][best].enemies})`; });
        add(`Hardest kind at this level: ${hard.join("; ")}.`);
      }
      add(`**Each character over the day**`, table(["Character", "Damage dealt", "Share", "Aimed at it, % of HP", "Down at some point", "Healing given", "Turns lost", "Slots spent", "Features spent", "Hit Dice spent"], names.map((nm, ci) => {
        const sl = REC().slotsOf(l.fights, ci, true), fl = REC().featsOf(l.fights, ci, true), fs = REC().featShare(fl), last = l.fights[l.fights.length - 1];
        return [nm, n1(dayDealt(L, ci)), p0(share(L, ci)), p0(sum(l.fights.map(f => f.taken[ci])) / l.fights[0].hp[ci]), p0(l.anyDown[ci]), n1(sum(l.fights.map(f => f.healing[ci]))), n1(sum(l.fights.map(f => f.lost[ci]))),
          sl && sl.day > 0 ? `${p0(sl.spent / sl.day)} of ${r2(sl.day)}` : "none", fs === null ? "none" : `${p0(fs)}: ${fl.map(x => `${x.name} ${r2(x.used)}/${r2(x.day)}`).join(", ")}`, r2(last.hitDice[ci] || 0)];
      })));
      add(`**Fight by fight** (damage dealt / chance down / HP at the start / slots spent in the fight)`, table(["Character"].concat(l.fights.map((f, k) => `${k + 1}. ${DIFF[f.difficulty]} ${f.template}`)),
        names.map((nm, ci) => [nm].concat(l.fights.map(f => `${n1(f.dealt[ci])} / ${p0(f.down[ci])} / ${p0(f.start[ci])} / ${f.slotsDay[ci] > 0 ? n1(f.slots[ci]) : "–"}`)))));
      if (D.fights.length) {
        const blocks = D.fights.map((x, k) => {
          const f = l.fights[k], lines = names.map((nm, ci) => {
            const plan = (x.turns[ci] || []).map((t, r) => `R${r + 1} ${t}`).join("; ");
            const ch = x.choices.filter(c => c.who === nm).map(c => `R${c.round} ${c.name}${c.on ? ` on ${c.on}` : ""} (worth +${(100 * c.gain).toFixed(1)}${c.next ? `; next best ${c.next.name} ${c.next.gain >= 0 ? "+" : "−"}${Math.abs(100 * c.next.gain).toFixed(1)}` : ""})`);
            const also = (x.roles[ci] || []).filter(r => !/^R\d+: /.test(r));
            return `- **${nm}.** Plan: ${plan || "–"}.${ch.length ? ` Choices: ${ch.join("; ")}.` : ""}${also.length ? ` Also in play: ${also.join(", ")}.` : ""}`;
          });
          return `*Fight ${k + 1}: ${DIFF[f.difficulty]}, ${f.template} (${f.label})*${x.flags.length ? `\n\nNotes: ${x.flags.join(" ")}` : ""}\n\n${lines.join("\n")}`;
        });
        add(`**What each character did** (the plan's turn each round, then the choices the simulator made in its place or beside it)`, blocks.join("\n\n"));
      }
    }
    return out.join("\n\n").replace(/\n{3,}/g, "\n\n") + "\n";
  }

  // The same run as data, for anyone who wants to compute from it.
  const json = d => JSON.stringify({ format: "dpr-deep-dive", version: 1, sweep: d.sweep, detail: d.detail, yardstick: d.yardstick || null, bands: d.bands, day: d.day, settings: d.settings || null, summaries: d.summaries || null, othersCaught: d.othersCaught || null }, null, 1);

  // A data file read back ({ errors } when it isn't one).
  function parseFile(text) {
    let x;
    try { x = JSON.parse(text); } catch (e) { return { errors: ["This isn't a deep dive data file: it can't be read as JSON."] }; }
    if (!x || x.format !== "dpr-deep-dive" || !x.sweep || !x.detail) return { errors: ["This isn't a deep dive data file."] };
    return { deep: x, errors: [] };
  }

  window.DPR_DEEP_DIVE = { fightDetail, cellOf, markdown, json, gainsAt, optionsAt, addOptions, parseFile };
})();
