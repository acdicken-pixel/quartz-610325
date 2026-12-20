// The fight engine: the engine handed to the page: every part's names bound, then what the page calls.
// One of the engine's files (sim/engine_files.js lists them in order); they share names through window.SIM._fight.
(function () {
  "use strict";
  const E = window.SIM._fight = window.SIM._fight || { link: [] };
  // From the parts before this one.
  const {
    COND, DEFAULTS, HP_STEPS, SIM, aboundShare, advance, allocateRescues, allyBuff, allyStrikes, applyEffect, applyLoss, attackRescueGain, attackerEffectWorth,
    bestForm, bloodiedP, bodyPresent, bodyUp, cache, castSpell, castable, condLand, condP, core, counterTheirSpell, counterTry, damagePmf,
    damageTurn, dayAnyDown, dayFightCfg, dayModel, dayStepper, defenceInfo, dispelTurn, dmg, endRound, enemyConcHit, enemyTurn, fight, firstPassData,
    formDpr, freshHp, fxOf, gammaP, healHp, healSpellAmount, healTurn, healsChosen, helpTurn, hpMean, initState, limitedVariant, liveWeights, lossOf,
    mirrorStep, missToHit, protectionsOn, putAt, reactionAttackValue, rebukeValue, regenHp, replayedHeal, rescueLeft, rescueSpend, run, runDay, saveRescueChance,
    score, secondPassFrom, setup, shieldOn, slotCharge, spendHitDice, startRound, summonTurn, supportWorth, takeDamage, takeSlots, tier,
    transformGain, transformOn, upcastOptions, wake, weaponVariant, spellCondP, terrainCaught
  } = E;
  for (const bind of E.link) bind();

  SIM.run = run;
  SIM.playDay = runDay;   // tests.html uses SIM.runDay for its own wrapper
  SIM.dayStepper = dayStepper;
  Object.assign(SIM, { dayFightCfg, dayAnyDown, firstPassData, secondPassFrom, adaptiveSettings: E.adaptiveSettings, favourWeights: E.favourWeights, pickStrategy: E.pickStrategy });
  SIM.DEFAULTS = DEFAULTS;
  SIM.clearCache = () => { cache.clear(); if (window.DPR.clearScores) window.DPR.clearScores(); };   // and the plan engine's shared turn values
  SIM._test = { setup, initState, bloodiedP, applyEffect, fxOf, missToHit, saveRescueChance, attackRescueGain, startRound, castSpell, rescueLeft, rescueSpend, regenHp, attackerEffectWorth, allocateRescues, allyStrikes, rebukeValue,
    core, mirrorStep, protectionsOn, defenceInfo, helpTurn, damageTurn, limitedVariant, upcastOptions, castable, score,
    reactionAttackValue, rebukeValue,
    gammaP, damagePmf, freshHp, hpMean, takeDamage, healHp, healTurn, liveWeights, HP_STEPS,
    dmg, bodyPresent, bodyUp, summonTurn, enemyTurn, condLand, condP, COND, advance,
    applyLoss, lossOf, spendHitDice, healSpellAmount, dayModel, fight, putAt, slotCharge, supportWorth, takeSlots, wake,
    counterTry, dispelTurn, shieldOn, enemyConcHit, aboundShare, terrainCaught, spellCondP, endRound, allyBuff, tier, weaponVariant,
    formDpr, bestForm, transformOn, transformGain, counterTheirSpell, healsChosen, replayedHeal };   // for tests.html only
})();
