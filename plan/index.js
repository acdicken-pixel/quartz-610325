// The plan engine (DPR): the engine handed to the page: every part's names bound, then what the page calls.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.DPR_PARTS.
(function () {
  "use strict";
  const E = window.DPR_PARTS = window.DPR_PARTS || { link: [] };
  // From the parts before this one.
  const {
    DAMAGE_TYPES, attackRoll, buildAtLevel, clearScores, damageMeans, fill, hitChances, optionBreakdown, parseDamage, profBonus, runBuild, saveFail,
    simulateLevel, spellRefs, turnValue, typeMult
  } = E;
  for (const bind of E.link) bind();

  window.DPR = { clearScores, runBuild, simulateLevel, optionBreakdown, turnValue, buildAtLevel, parseDamage, damageMeans, hitChances, saveFail, profBonus, typeMult, DAMAGE_TYPES, fill, spellRefs, attackRoll };
})();
