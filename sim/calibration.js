// Calibration (package 8, Adam, 7 Nov 2026): the bands a fight's result is judged against, the parties measured,
// and the levels swept. Read by dpr/calibrate.html. Decisions are in OPEN_QUESTIONS.md, package 8.
//   Bands, from the 2024 DMG's wording, as % chance down at the end of the fight: average over the party / worst character.
//   Judged on Mixed only, on the played day's fights (both Moderate fights against the Moderate band); the standalone
//   heatmap cells are a second read. Tuned against the yardstick party; the real party and three templates are checks.
(function () {
  "use strict";
  const BANDS = {
    low: { avg: [0, 5], worst: [0, 10], text: "no casualties" },
    moderate: { avg: [5, 15], worst: [0, 30], text: "a slim chance" },
    high: { avg: [15, 35], worst: [30, 65], text: "could be lethal" },
  };
  const PARTIES = {
    yardstick: { name: "Yardstick", seats: ["yard-fighter", "yard-paladin", "yard-wizard", "yard-bard", "yard-warlock"], tuned: true },
    real: { name: "Real party", seats: ["party-jarrod", "party-adam", "party-dem", "party-blu", "party-alex"] },
    templates: { name: "Three templates", seats: ["tpl-fighter-feats", "tpl-cleric-feats", "tpl-wizard-feats"] },   // package T, F2: the feat twins
    yardstick2: { name: "Yardstick, 2", seats: ["yard-fighter", "yard-wizard"], size: true },
    yardstick6: { name: "Yardstick, 6", seats: ["yard-fighter", "yard-paladin", "yard-wizard", "yard-bard", "yard-warlock", "tpl-cleric-feats"], size: true },
    // The older benchmark (feat sheets, no subclasses), kept as a check (off by default, as the size checks).
    benchmark: { name: "Benchmark (feat sheets)", seats: ["tpl-barbarian-feats", "tpl-paladin-feats", "tpl-rogue-feats", "tpl-cleric-feats", "tpl-wizard-feats"], size: true },
  };
  const LEVELS = [3, 4, 6, 8, 10, 12, 14, 16, 18, 20];
  // A value against a [lo, hi] range: "in", "below" or "above".
  const side = (v, [lo, hi]) => (v < lo - 1e-9 ? "below" : v > hi + 1e-9 ? "above" : "in");
  // A fight's verdict: in its band, too safe (both below, or one below and none above) or too harsh (any above).
  function verdict(difficulty, avg, worst) {
    const b = BANDS[difficulty];
    if (!b) return null;
    const a = side(avg, b.avg), w = side(worst, b.worst);
    return { avg: a, worst: w, call: a === "above" || w === "above" ? "harsh" : a === "below" ? "safe" : "in" };
  }
  window.DPR_CALIBRATION = { BANDS, PARTIES, LEVELS, verdict };
})();
