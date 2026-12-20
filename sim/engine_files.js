// The engines' files, in load order: the one list (Adam, 15 Nov 2026: splitting the two engines into smaller files).
//   plan   the DPR plan engine (what a build does with its day): window.DPR
//   fight  the fight engine (the party simulator): window.SIM.run and the rest
// Everything that loads an engine reads this list:
//   * the pages, between <!-- scripts:plan --> and <!-- scripts:fight --> markers that tools/sync_scripts.py writes
//     (run it after changing this list; tools/run_tests.py refuses to run when a page is out of step);
//   * the background workers (sim/pool.js);
//   * the bundle and its engine id (tools/bundle.py).
// The files of a group are one engine: they share its namespace and only work loaded together, in this order.
// One file path per line, so the tools can read it.
window.DPR_ENGINE_FILES = {
  plan: [
    "plan/core.js",
    "plan/dice.js",
    "plan/spells.js",
    "plan/build.js",
    "plan/turn.js",
    "plan/day.js",
    "plan/index.js",
  ],
  fight: [
    "sim/fight/core.js",
    "sim/fight/pricing.js",
    "sim/fight/setup.js",
    "sim/fight/state.js",
    "sim/fight/transform.js",
    "sim/fight/creature_spells.js",
    "sim/fight/turns_party.js",
    "sim/fight/turns_enemy.js",
    "sim/fight/rounds.js",
    "sim/fight/rescues.js",
    "sim/fight/hp.js",
    "sim/fight/reactions.js",
    "sim/fight/choices.js",
    "sim/fight/day.js",
    "sim/fight/run.js",
    "sim/fight/index.js",
  ],
};
