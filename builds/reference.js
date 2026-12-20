// Reference builds: plain 2024 (XPHB) characters with no magic items, used to sanity-check
// the engine and as yardsticks for party builds.
//
// Build format
//   levels: { "<level>": step }. Steps apply cumulatively from level 1 upward.
//   step.vars      numbers used in "{...}" templates. Built in: level, pb, atk (= pb + mod), dc (= 8 + pb + mod).
//   step.caster    { type: "full" | "half" | "pact", level? } or a list of them (multiclass Bard +
//                  Warlock). Ordinary slots are slot1..slot9; pact slots are pactN (one level,
//                  back on a short rest); step.extraSlots [{ level, count }] adds once-a-day extraN.
//                  A spell option can use any of them at its level.
//   step.resources { key: { name?, max, refresh: "long" | "short" | <uses regained per short rest> } }
//                  name is the readable label shown on the party page.
//   step.options   turn options; the engine picks the best affordable one each round.
//   step.buffs     effects started at the beginning of a fight if their cost is affordable.
//                  cost { slot: 1 } = lowest slot available; lasts: "rest" keeps it up until the next
//                  short rest, "day" keeps it up all day (default: this fight only).
//                  start: "cast" means it only starts when an option with startsBuff: id casts it,
//                  at that option's slot level (minSlot + perSlotAbove scale it). concentration:
//                  true allows one at a time. Buff components (e.g. a save) hit every round.
//   option.slot.freeLevel  slot level of the free cast (default: the spell's lowest level).
//   resource refresh { short, times }: regain `short` on a short rest, `times` times a day.
//   option.slot    { min, free? } makes one variant per slot level; perSlotAbove scales a component.
//   step.addons    extras any option can add ({ name, cost, bonusAction?, components }); the engine
//                  tries every combination, one bonus action a turn. A buff with bonusAction: true
//                  (e.g. Rage) uses round 1's bonus action. option.addons: false opts out.
//                  exclusive: "group" — add-ons in the same group are never picked together
//                  (Jarrod's Maneuver and Trip Attack: one manoeuvre on the one first hit).
//   levelRange     [from, to] for builds that don't cover 1-20; level keys then start at "from".
//   attack.critExtra  flat damage added on a crit only, not doubled.
//   attack.onNat20    flat damage only on a natural 20 (not on 19-20 crits from Champion etc.).
//   build.group    heading for the page's build checkboxes; build.show: false starts it unticked.
//   build.color    fixed chart colour slot 1-8 (dash: true for a dashed line); build.short
//                  is a shorter name for table headers.
//   components     attack | save | auto | rider (firstHit, everyHit, anyCrit). "if" switches one off.
//   rider.save     { ability, onSave? }: the rider's damage needs the target to fail a save.
//   rider.vs       "undead", "fiend" or "fiend|undead": only against targets of that type.
//   rider.tag      an everyHit rider with a tag only applies to attacks with the same tag.
//   save.area      "all" or a number: also catches that many of the other creatures nearby.
//   attack.leap    { sides, max: "slot" | n, flat? }: on a repeated die, re-attack a new creature.
//                  Area and leap damage is reported as "other creatures", never as single-target DPR.
//   dmgType        on attack / save / auto / rider components: one of the 13 damage types, or a
//                  list (Chromatic Orb: the best against each target). A rider without one takes
//                  its attack's type. Only the party simulator uses it (monster resistances).
//
// Party simulator fields (dpr/party.html); the DPR page ignores them.
//   build.defence  { ac, hp, init, saves: { str, ... }, position: "front" | "back",
//                    resist: [types], immune: [types],
//                    buffResist: { buffId: [types] }   resistances only while that buff is up (Rage),
//                    reduce: { amount, types }          flat reduction per hit (Heavy Armor Master),
//                    grantsAdvantage: buffId | true     enemies attack it with advantage (Reckless Attack),
//                    advSaves: [abilities]              advantage on these saves (Danger Sense),
//                    aura: { saves, position }          + to allies' saves in that band (Aura of Protection),
//                    lucky: uses                        Lucky luck points a day (a rescue: see build.rescues),
//                    shield: { uses }                   Shield spells a day (reaction, +5 AC for the round),
//                    uncannyDodge: true                 halve one hit a round (a reaction: see build.reactions),
//                    concentrationBonus: n              + to CON saves to keep concentration only }
//   attack.roll "vex"  Vex mastery: Advantage when the previous attack on the creature hit.
//   attack.othersOnly  with attack.others: the attack goes only to other creatures (Dual Shot).
//   auto.others    n: damage to that many other creatures with no roll; afterHit: only if the
//                  turn's attacks hit (Wails from the Grave). Counted as "other creatures".
//                  Numbers can be "{...}" templates using the build's vars at each level.
//   build.mastery  "sap" | "topple": the main weapon's mastery. Sap: a creature hit has disadvantage
//                  on its next attack. Topple: a creature hit makes a CON save (DC 8 + mod + PB) or
//                  falls Prone, giving front-line allies advantage until it stands on its turn.
//   build.support  [{ id, name, default, ... }]: toggles per seat on the party page.
//                    bardic: Bardic Inspiration before each fight (die: sides; uses: per rest)
//                    precast: buffId: ticked, that fight-start buff is up from the start (Shillelagh
//                    precast); unticked, it's left out and only a turn that casts it starts it.
//   component.needsBuff / withoutBuff  buff id that must / mustn't be up for the component to count
//                  (Adam's Quarterstaff with and without Shillelagh).
//   build.guidedStrike { uses, shortRest }: War Cleric Channel Divinity uses a day (+ per short rest),
//                  spent turning missed attacks into hits (party simulator; becomes a rescue).
//   build.rescues  [{ id, name, kind, on, uses?, shortRest?, resource?, slot?, amount?, reaction?,
//                  opportunity?, minLevel? }] (party simulator, block 3): features that change one
//                  d20 roll. kind: autoHit | bonus (+amount) | die (+1d<amount>) | reroll | advantage |
//                  forceReroll. on: ownAttack, allyAttack, ownSave, allySave, attackOnSelf,
//                  attackOnAlly, enemySave. uses a day (+ shortRest per short rest), or resource: a
//                  build resource to spend instead; slot: also takes a spell slot of that level.
//                  reaction: true, or "ally" (only when used for someone else). opportunity: damage
//                  the resource would otherwise add (Precision Attack's Maneuver die).
//                  defence.lucky becomes a Lucky rescue (advantage on own attack/save, or
//                  Disadvantage on an attack against the holder).
//   build.reactions [{ id, name, kind, uses?, slot?, resource?, minLevel?, ... }] (party simulator,
//                  block 6), one a round, chosen with the rescues: kind shield (+5 AC from the first
//                  hit) | halveHit | absorb (types, rider) | rebuke (dmg, save, dmgType) | attack
//                  (trigger: allyHitNearby | damaged | missed; die; opportunity). defence.shield and
//                  defence.uncannyDodge become reactions.
//   build.helps    [{ id, name, uses, spite? }] (party simulator, block 4): the Help action as a
//                  bonus action (Fey Gift), uses a day: an ally's next attack has Advantage; spite:
//                  the creature it hits has Disadvantage on its next attack roll.
//   onHit / onFail effect also takes attackMod / saveMod (Synaptic Static: attackMod 3.5).
//   Block 7 (party simulator, survival):
//   build.heals    [{ id, name, pool | uses + shortRest + dice, bonusAction?, targets: "ally" | "self",
//                  minLevel? }]: heals that aren't spells. pool: HP a day spent only as needed
//                  (Lay on Hands); dice: per use (Second Wind).
//   build.tempHpRest { name, amount, targets }: (two sources merge, the larger at each level: window.DPR_MERGE_TEMP_HP_REST in builds/feats.js) temporary HP to that many creatures after every
//                  short and long rest (Inspiring Leader).
//   build.tempOnTurn { match, amount }: temporary HP when a plan turn whose label contains match
//                  hits (Hungry Jaws).
//   build.relentless { from, hp }: Relentless Rage from that level, staying up at hp.
//   build.spells   { id, arma: true }: free once a day, then with the character's slots.
//   support "aid"  { hp, targets, slot }: Aid cast each morning (a toggle).
//   helps[].pool / tempHp: a Help option sharing another's uses, giving temporary HP (Hospitality).
//   defence.resist entries can be { type, minLevel }: a resistance from that level on.
//   Block 8 (party simulator, pets and summons):
//   build.bodies   [{ id, name, tag, ac, hp, saves, position, resist?, immune?, precast?, whileBuff?,
//                  castMatch?, summon?: { slot, freePerDay? }, dodgeUnless?, lifeBond?, materials? }]:
//                  creatures on the party's side that enemies can attack. tag: the components that
//                  are its attacks (they count only while it's there). precast: the support toggle
//                  that has it out at the start of each fight (a pet). whileBuff + castMatch: a
//                  summon there while the owner's plan has that buff (cast by a turn whose label
//                  contains castMatch). summon: re-summoning it as the owner's action. dodgeUnless:
//                  it takes the Dodge action unless the owner's turn label contains that (the drake).
//                  lifeBond: heals when its owner is healed by a spell (Find Steed). materials:
//                  { metal: {}, clay: { slam } } (Summon Construct).
//   ctx.dropTags (DPR engine): leave out components and riders with these tags.
//   Block 9 (party simulator, conditions on the party):
//   defence.immuneConditions { always | buffId | "magic": [conditions] }: can't be given them
//                  (always; while that buff is up, e.g. rage; or only from magical sources).
//   defence.condAdvantage [conditions]: Advantage on saves against them (Fey Ancestry: charmed).
//   A round buff { disadvantage: true } gives the build's attacks Disadvantage (DPR engine).
//   ctx.limitRound (DPR engine): that round's turn has no bonus action and no spell slot.
//   Block 10 (party simulator, healing across the day):
//   defence.hitDice [{ die, count }]: Hit Dice by size (count a "{...}" template, e.g. Sorcerer
//                  levels), spent at short rests; none listed: none spent. defence.con: CON modifier.
//   build.restHeals [{ id, name, minLevel?, ... }]: spent just before a short rest because the rest
//                  gives it back, on the most injured. One of: slots: "pact" + spell: a healing spell
//                  from sim/spells.js cast with the pact slots the plan left (at their level); heal: a
//                  build.heals id (Second Wind) up to its shortRest uses; rescue: a rescue id whose
//                  uses fuel it (Channel Divinity → Divine Spark) up to its shortRest, healing dice.
//   spell heal.upDice  dice added per slot level above the spell's own (healing between fights).
//   Spells generated from the library (27 Oct 2026; tools/build_spells.py → data/spells_generated.js):
//   build.damageSpells [id | { id, free?, cost?, minLevel? }]  damage spells read from the library
//                  become turn options (DPR page and party simulator): the build's {dc} for saves, {dc - 8}
//                  for spell attacks, up-cast dice, areas, concentration (and damage each later round
//                  when the spell does), conditions for the party simulator. free: a resource for a free
//                  cast (Arma); cost alone: only that way (Seat). Only cleanly read spells count.
//                  Smites and arrow riders (Divine Smite, Hail of Thorns) and marks (Hunter's Mark, Hex,
//                  Divine Favor) are added to the build's at-will attack, or to the option named in with.
//                  Summons (Summon Beast, ...) attack every round while concentrated on, and in the party
//                  simulator are bodies enemies can attack. Buff components may use {slot} (the level cast at).
//                  Follow-ups (Call Lightning, Flame Blade, Vampiric Touch): extra options "<spell> again
//                  (Ln)", free, whose components need the spell up at that level (needsBuff "gen:<id>@<L>").
//   component.needsBuff also matches a cast buff's id at a slot level ("gen:callLightning@4").
//   build.spells   may also list condition spells generated from the library (Hold Monster, Banishment,
//                  Web, ...): sim/spells.js merges them in; its own entries win.
//   Missing content (27 Oct 2026):
//   buff component bonusAction: true  it needs the turn's bonus action (Spiritual Weapon's swing, Heat
//                  Metal's repeat): not on a turn that uses it, nor on the turn that casts the buff.
//   component.onlyTypes [types]  only works on these creature types (Heat Metal: Humanoids and Giants);
//                  target rows without a creature type (the DPR page's) don't count it.
//   save.dot {}    on a failed save the damage comes again on each of the caster's later turns this
//                  fight, counted on the turn it's cast (Phantasmal Force).
//   onHit / onFail effect.attackDis  its attacks have Disadvantage (Heat Metal); spec.onlyTypes limits
//                  which creatures it can land on.
//   defence.melee  true: fights in melee even when position is "back" (Prone / Paralyzed benefits).
//   build.spells   THE ONE SPELL LIST (27 Oct 2026). Each entry routes itself:
//                    a damage spell from the library (data/spells_generated.js) → a turn option, on the
//                    DPR page and in the party simulator (smites and marks ride the at-will attack, or
//                    the option named in with);
//                    a condition, support or healing spell (sim/spells.js, hand-written or generated) →
//                    a choice the party simulator may make on this character's turn;
//                    a reaction spell (Shield, Absorb Elements, Hellish Rebuke, Silvery Barbs,
//                    Counterspell) → a reaction; a summon → also a body in the party simulator.
//                  Entries: an id, or { id, seat: true } (once a day, never with slots: Seat and Seal),
//                  { id, arma: true } (free once a day, then with slots: Arma), { id, minLevel, with }.
//                  The once-a-day resource is made automatically. Spells it can't model are ignored.
//   build.damageSpells  older name for damage spells; still read, merged with build.spells.
//   rider.dot      { ability?, dc?, gate? }: damage at the start of each of the target's later turns
//                  this fight; ability: a save that ends it (Searing Smite); none: it runs while
//                  the effect holds (Ensnaring Strike); gate: a save it must fail first.
//   component.dice { min?, reroll?, best2?, gainOnly? } (building block 2, exact expected values):
//                  min n: dice below n count as n (Elemental Adept 2; gwf "2024" = min 3).
//                  reroll k: up to k below-average dice rerolled once, lowest first (Empowered Spell).
//                  best2: the roll is made twice, the better total kept (Savage Attacker).
//                  gainOnly: only the gain over a plain roll counts (a once-a-turn tweak written as
//                  a firstHit rider with the weapon's dice, e.g. Savage Attacker or Piercer).
//                  A crit applies the modifier to the doubled dice; leaps and other creatures'
//                  attacks are new rolls, so only min carries over to them.
//   component.spell true: this damage is a spell's (smites, Fireball, Conjure Minor Elementals'
//                  riders). step.spellDamage and add-on spellMod only touch these.
//   component.ignoreResist  true or [types]: damage ignores that Resistance (not Immunity).
//   step.spellDamage [{ types, ignoreResist?, minDie? }]: a feature changing this build's spell
//                  damage of those types (Elemental Adept: { types: ["fire"], ignoreResist: true, minDie: 2 }).
//   addon.spellMod { reroll?, types? }: Metamagic on ONE spell damage roll of the turn it's added to.
//                  reroll: Empowered Spell, on the spell part it helps most (an attack spell with
//                  several attacks: the first hit only). types: Transmuted Spell — damage of a listed
//                  type becomes the best listed type against each target. The add-on is never
//                  offered on a turn with no spell damage for it to change.
//   Class templates (27 Oct 2026; builds/classes.js expands a short sheet into this format):
//   rider.sneak    true: a firstHit rider that needs Advantage or an ally next to the target (Sneak
//                  Attack); ctx.allyNear (DPR engine, default 1) is the chance an ally is there.
//   spell ref addDmg  "{cha}": added to the spell's main damage roll (Agonizing Blast, Potent Spellcasting).
//   spell ref seat  may be a number or template: that many uses a day (Wild Shape's "{wsDay}").
//   defence.evasion { minLevel }: a DEX save for half takes none on a success, half on a failure.
//   defence.aura.otherShare  chance someone in the other band is within reach (template, 0–1).
//   reactions kind reduce { dice, types? }: dice taken off one hit of those types (Deflect Attacks);
//                  any rescue or reaction can have maxLevel.
//   transform.crVar / tempVar (sim/spells.js): CR limit and temporary HP from the character's vars.
//   attack.reckless true + rollWithout: a Reckless Attack roll; ctx.noReckless prices the turn without
//                  it (roll = rollWithout) and drops options with needsReckless (Brutal Strike).
//   build.recklessChoice  the party simulator chooses Reckless Attack each turn (defence.grantsAdvantage
//                  then applies only while it's in use).
//   step.quicken { cost }  Quickened Spell: library action spells also as "Quickened <spell> + <cantrip>".
//   addon.spellMod.heighten  Heightened Spell: the turn's first spell save at Disadvantage (main target).
//   build.metamagic { from, list }  Metamagic the party simulator adds to its spell choices.
//   reactions kind interception { dice }: dice off a hit on an ally in the holder's band.
//   buff.spellOnly  its advantage / dcBonus apply to spell components only (Innate Sorcery).
//   step.openers [{ name, buff, cost, whenOut? }]  a cast buff started with the bonus action on any
//                  spell turn ("Innate Sorcery + <turn>"); whenOut: only once that pool is spent.
//   step.metamagicRules { twoWith, freeWith }  add-ons with metamagic: true (anyMetamagic: stacks
//                  freely) and Quickened turns: one a spell, two while buff twoWith is up; freeWith:
//                  one a turn free while that buff is up (variant.needsBuffUp gates these turns).
//   spell ref atWill  Spell Mastery: an extra "<spell> (Spell Mastery)" turn at its level, no slot.
//   spell ref signature  Signature Spells: "<spell> (Signature Spell)" once per short rest, no slot.
//   Subclasses (Phase B, builds/subclasses.js):
//   component.needsReckless  dropped from a turn priced without Reckless Attack (Frenzy).
//   step.round1 { buffs: [{ buff, share }], extraTurn }  first round only: buffs (share < 1 mixed in by
//                  that share: Assassinate) and a second turn (Thief's Reflexes).
//   buff.sneakFree  Sneak Attack needs neither Advantage nor an ally (Insightful Fighting).
//   step.openers[].turns "any"  the opener also goes on non-spell turns; minLevel.
//   build.featureUses { id: { resource, amount? } }  a simulator feature paid from a build resource.
//   build.fightTemp { amount, minLevel }; build.allyTempEachTurn { amount, targets: n | "party", minLevel }.
//   build.healBonus { plus, self, max }: levels where the Life Domain healing bonuses start.
//   build.sneakAlone  Sneak Attack counts even with no one else on the front line (Rakish Audacity).
//   defence.auraResist { name, types, otherShare, minLevel }  allies in its band resist these.
//   reactions kind interception: range "party", self, halve (Spirit Shield, Sentinel at Death's Door);
//                  kind attack trigger "bloodied" (Bloodthirst).
//   effect othersDis / othersHalf / nextHit / saveDis (creature marks; see sim/fight/state.js extraFlags).
//   attack.forgoAdvantage  true: no buff or effect gives this roll Advantage (Brutal Strike).
//   attack.topple  { dc }: Topple inside the DPR engine — a hit that knocks the target Prone gives
//                  this turn's later attacks Advantage.
//   Phase B batch 2 (29 Oct 2026):
//   step.afterSpell [{ spell, name, cost, components, minLevel }]  right after casting that library spell
//                  (Elemental Smite after Divine Smite): a variant "<option> (<name>)" of each option
//                  casting it, with those components and that cost added.
//   step.spellWeapon { cantrip?: {}, battleMagic?: {} }  a cantrip in place of one attack ("<cantrip> +
//                  <weapon>", the weapon turn with {attacks - 1}); Battle Magic: after an action spell, a
//                  bonus-action weapon attack ("<turn> + <weapon> (Battle Magic)").
//   build.regen    [{ name, amount, bloodied?, whileBuff?, minLevel }]  HP back at the start of its turns,
//                  on its standing share (bloodied: only below half HP; whileBuff: that buff's share).
//   build.onTurn   [{ match, spell, hit?, targets?, minLevel }]  a plan turn whose label contains match puts
//                  that sim/spells.js entry's allyEffect on it and its band (Smite of Protection).
//   build.auraTurn [{ name, dmg?, dmgType?, effects?, whileBuff?, onFail?, minLevel }]  at the start of each
//                  creature's turn: damage (only while it's under the holder's effects with those ids)
//                  and an effect spec with its save (Aura of Conquest, Avenging Angel).
//   build.bardic   { damage?, ac?, mote?, keep?, extraUses?, minLevel }  how the bard's before-fight dice
//                  work for allies (Valor, Creation, Eloquence); a "bardic" pool in its step loses them.
//   build.counterFeature { name, resource, save, minLevel }  stops creatures' spells like Counterspell.
//   build.relentless.uses  no save, that many a day (Undying Sentinel).
//   defence.auraImmune { name, conditions, otherShare, minLevel }  it and its band can't be given them.
//   defence.retaliate [{ name, dmg, dmgType, melee?, minLevel }]  damage on each creature that hits it.
//   defence.auraResist.choose [types] (the one the creatures deal most of) / self (the holder too).
//   reactions: rebuke onFail (an effect spec on the attacker), trigger "hit"; rebuke range "party" with
//                  dmg "hit" (the ally's hit back); halveHit rebuke { dmg, save, dmgType }; interception
//                  transfer (the whole hit onto the holder); attack triggers "foeAttacks" (needsBuff) and
//                  "saveForced".
//   rescues kind subtract (a die, or flat: a fixed amount, off an attack roll that hit) and damage (a die
//                  on a hit's damage); kind autoHit also turns a failed save.
//   sim spell noAction (rides on the turn) and alsoSelf (allies plus the caster); effect saveMod may be a
//                  template or dice ("1d{bardDie}").
//   Phase B batch 4 (30 Oct 2026):
//   build.onTurn also: allyAttacks n (allies' reaction attacks), heal dice, temp (for itself); name.
//   build.voiceOfAuthority { minLevel }; build.healExtra { dice, whileBuff, minLevel } (more on a slotted heal).
//   allyEffect.healOnCast dice; transform acFloorVar / altType / bonusDmg (Circle Forms, Lunar Form).
//   defence.noCrit { minLevel }; defence.buffResistFrom { buffId: level }; reaction rebuke noHalf.
//   spell ref armaMax: that many free casts a day; step.openers[].components: what the opener does that turn.
//   The sweep (30 Oct 2026): reaction interception reflect (name; the attacker takes what it prevents), reaction free (no reaction
//   spent), rebuke trigger "saved" + share, effect spec onlyRound, buff.advTypes [creature types], weaponBuff once, defence.advSavesFrom
//   { ability: level }, defence.buffSave { buffId: amount }, build.summonHp { perSlot, match, minLevel }, build.summonRegen
//   { amount, match, minLevel }, step.spellWeapon.improved.
//   Phase C batch C4 (30 Oct 2026):
//   vars.elvenAccuracy + attack noElven; step.spellDamage onHit (an effect on a hit by attack spells of those types);
//   build.bloodiedAdv (level); build.inspireAllies.perDay; rescue onlyOnes (a natural 1 only); k.metaFeat (Metamagic Adept).
//   Phase C batch C3 (30 Oct 2026):
//   vars.halflingLuck  attack rolls gain "+luck" (DPR.hitChances: a 1 on a die rerolled). DPR_CLASSES.weaponParts is exported.
//   Species hooks are window.DPR_SPECIES_FEATURES in builds/feats.js, with choices { field: [allowed] }.
//   Phase C batch C2 (30 Oct 2026):
//   build.bloodiedDamage { amount, minLevel }  on a turn's hit, by the chance it's Bloodied (simulator only).
//   defence.bloodiedResist { name, types, minLevel }  resistance by that same chance.
//   build.dropAdvantage { name, minLevel }, build.dropHeal { amount, name, minLevel }  when it drops a creature.
//   build.healedBonus { amount, minLevel }; build.maxHitDice (level); rescue oncePerFight; reaction rebuke dc.
//   defence.auraResist.count (choose that many types); defence.immune entries { type, minLevel };
//   defence.lateConditions [{ conditions, minLevel }]; step.spellDamage dcBonus; transform.tempPlus.
//   Save package (27 Nov 2026): defence.auraImmune may be a list; rescue plus (+ to a reroll: Indomitable) and conditions (only saves
//                  against these: Countercharm); defence.endsOnOwnTurn [{ conditions, minLevel }] (Self-Restoration); lateConditions
//                  src (a buff id or "magic": immune only then, Mindless Rage); condAdvantage entries { conditions, minLevel };
//                  DPR.saveFail(dc, bonus, adv, luck) (Halfling Luck on saves).
//   Phase C batch C1 (30 Oct 2026):
//   effect spec onCrit: only on a Critical Hit (Crusher, Slasher); saveBest [abilities]: the creature's
//                  better save (a Grapple); effect advOwner: Advantage for the effect's owner only.
//   build.dropAttack { name, minLevel }  one attack on the next creature when it drops one (Hew), on a round its bonus action is free.
//   build.reactionReserve { perFight, name, minLevel }  reactions it spends each fight on its own (Unstable Backlash).
//   build.inspireAllies { name, count, minLevel }  allies hold a reroll from rest to rest (Musician).
//   build.hitDieBonus [{ amount, minLevel }]  HP more on each Hit Die the party spends at a short rest.
//   build.battleMedic [{ amount, minLevel }]  Healer's Battle Medic (package AG): Hit Dice spent between any two fights, each + this.
//   rescue saveAbilities [abilities]  only for those saves (Guarded Mind). reaction attack trigger "closing":
//                  round 1 only (Reactive Strike). healBonus.rerollOnes  healing dice showing 1 rolled again.
//   defence.interpose { minLevel } (Interpose Shield); defence.advConcentrationFrom; defence.reduce.amount may be a template.
//   Phase B batch 3 (29 Oct 2026):
//   step.spellDamage entries also: { types | school, flat } (+ once on one damage roll of a matching spell
//                  turn), { altTypes } (the spell's damage may take these types), { cantripHalf } (Potent Cantrip).
//   addon.spellMod.flat / max  + n on one spell damage roll (Power Surge) / one roll at maximum (Overchannel).
//   step.afterSpell { types, minSpellLevel, components }  added in place to every library spell of those types.
//   step.buffMods { buffId: fields }  changes a library spell's buff (Eldritch Hex: { "gen:hex": { saveDis } }).
//   buff.critOn (its attacks crit from that roll) / buff.saveDis (the main target's spell saves at Disadvantage).
//   step.quicken.components  added to every Quickened turn.
//   spell ref noConc / noConcFrom (a summon without concentration), armaFrom (free once a day from that
//                  level), halfHp (an illusory summon).
//   build.tempOnKill { amount, minLevel }; build.counterRefund { minLevel }; defence.buffAc / buffConc
//                  { buffId: amount }; defence.concDefence { name, ac, saves, minLevel }; defence.attackedDis
//                  { name, vsTypes, minLevel }; defence.spellResist { minLevel }; defence.auraResist.selfOnly;
//                  defence.retaliate taken [types]; build.relentless.save { ability, dc }; healBonus.reroll.
//   rescues / reactions whileBuff (only with that buff's share), onUse { dmg, dmgType, creatures }; rebuke melee.
//   k.extraHp (classes.js); data/subclasses.js expanded / expandedClasses (allowed by the build check).
//   onHit / onFail on a component (party simulator, building block 1): an effect on a creature hit
//                  (onHit) or failing the component's save (onFail):
//                    { id, name, save?, dc?, maxSize?, advFromSize?, magical?, concentration?,
//                      repeatSave?, selfPriced?, effect: { prone | advAll | restrained | poisoned } }
//                  save + dc: the creature saves or it lands (none: it always lands). maxSize: only
//                  creatures this size or smaller (0 Tiny … 5 Gargantuan). advFromSize: creatures this
//                  size or bigger save with Advantage (Ensnaring Strike). magical: Magic Resistance
//                  applies. concentration: ends with the attacker's concentration. repeatSave: the
//                  creature repeats the save at the end of each of its turns (Poison). selfPriced:
//                  the attacker's own pricing already counts the effect (Shining Smite's Advantage),
//                  so only allies gain from it. The party simulator plays out each turn that can use
//                  one (rollout) and takes it when it scores better.
// Chromatic Orb's damage type choices.
var CHROMATIC = ["acid", "cold", "fire", "lightning", "poison", "thunder"];

(window.DPR_BUILDS = window.DPR_BUILDS || []).push(
  {
    id: "ref-fighter", group: "Reference", show: false, color: 4,
    name: "Champion Fighter",
    summary: "Greatsword, Great Weapon Fighting, Great Weapon Master at 4",
    // Party-sim stand-in: chain mail then plate (AC 16 → 18 at 5), CON 14, d10 hit dice at the average.
    defence: {
      ac: "{level >= 5 ? 18 : 16}", hp: "{12 + 8 * (level - 1)}", init: 1, position: "front",
      saves: { str: "{mod + pb}", dex: 1, con: "{2 + pb}", int: 0, wis: 1, cha: 0 },
    },
    notes: [
      "STR 17 at 1, 18 at 4 (GWM +1), 20 at 6. Greatsword mastery Graze: STR mod damage on a miss.",
      "GWM adds PB on every Attack-action hit; Hew's bonus-action attack after a crit doesn't get it.",
      "Not modelled: Heroic Warrior (L10) and Studied Attacks (L13) rerolls, Savage Attacker.",
    ],
    levels: {
      1: {
        vars: { mod: 3, attacks: 1, critOn: 20, gwm: 0, surges: 0 },
        resources: { actionSurge: { name: "Action Surge", max: "{surges}", refresh: "short" } },
        options: [
          {
            name: "Attack",
            components: [
              { type: "attack", count: "{attacks}", dmg: "2d6+{mod}+{gwm*pb}", critOn: "{critOn}", gwf: "2024", onMiss: "{mod}" },
              { type: "attack", if: "{gwm}", condition: "anyCrit", dmg: "2d6+{mod}", critOn: "{critOn}", gwf: "2024", onMiss: "{mod}" },
            ],
          },
          {
            name: "Action Surge",
            cost: { actionSurge: 1 },
            components: [
              { type: "attack", count: "{attacks*2}", dmg: "2d6+{mod}+{gwm*pb}", critOn: "{critOn}", gwf: "2024", onMiss: "{mod}" },
              { type: "attack", if: "{gwm}", condition: "anyCrit", dmg: "2d6+{mod}", critOn: "{critOn}", gwf: "2024", onMiss: "{mod}" },
            ],
          },
        ],
      },
      2: { vars: { surges: 1 } },
      3: { vars: { critOn: 19 } },
      4: { vars: { mod: 4, gwm: 1 } },
      5: { vars: { attacks: 2 } },
      6: { vars: { mod: 5 } },
      11: { vars: { attacks: 3 } },
      15: { vars: { critOn: 18 } },
      17: { vars: { surges: 2 } },
      20: { vars: { attacks: 4 } },
    },
  },
  {
    id: "ref-paladin", group: "Reference", show: false, color: 8,
    name: "Devotion Paladin",
    summary: "Longsword and shield, Dueling, smites with spell slots",
    // Party-sim stand-in: chain mail + shield then plate (AC 18 → 20 at 5), CON 14, d10 hit dice.
    // Aura of Protection from 6: + CHA mod (min 1) to own and nearby allies' saves.
    defence: {
      ac: "{level >= 5 ? 20 : 18}", hp: "{12 + 8 * (level - 1)}", init: 0, position: "front",
      saves: {
        str: "{mod + (level >= 6 ? Math.max(1, cha) : 0)}", dex: "{level >= 6 ? Math.max(1, cha) : 0}",
        con: "{2 + (level >= 6 ? Math.max(1, cha) : 0)}", int: "{level >= 6 ? Math.max(1, cha) : 0}",
        wis: "{pb + (level >= 6 ? Math.max(1, cha) : 0)}", cha: "{cha + pb + (level >= 6 ? Math.max(1, cha) : 0)}",
      },
      aura: { saves: "{level >= 6 ? Math.max(1, cha) : 0}", position: "front" },
    },
    mastery: "sap",  // longsword
    spells: ["bless", "command"],
    notes: [
      "STR 17/18/20 at 1/4/8; CHA 15 at 1, 16 at 4, 18 at 12, 20 at 16.",
      "Divine Smite on the first hit each turn (bonus action, so once per turn); free cast from Paladin's Smite at 2+.",
      "Sacred Weapon (Channel Divinity) adds CHA to hit for the fight when a use is available.",
      "Radiant Strikes +1d8 on every hit from 11. Bonus damage vs fiends and undead ignored.",
    ],
    levels: {
      1: {
        vars: { mod: 3, cha: 2, attacks: 1, rs: 0, cdUses: 0 },
        caster: { type: "half" },
        resources: {
          cd: { name: "Channel Divinity", max: "{cdUses}", refresh: 1 },
          freeSmite: { name: "Divine Smite (free cast)", max: "{level >= 2 ? 1 : 0}", refresh: "long" },
        },
        options: [
          {
            name: "Attack",
            components: [{ type: "attack", count: "{attacks}", dmg: "1d8+{mod}+2+{rs ? '1d8' : 0}" }],
          },
          {
            name: "Attack + Divine Smite",
            slot: { min: 1, free: "freeSmite" },
            components: [
              { type: "attack", count: "{attacks}", dmg: "1d8+{mod}+2+{rs ? '1d8' : 0}" },
              { type: "rider", on: "firstHit", dmg: "2d8", perSlotAbove: { dmg: "1d8" } },
            ],
          },
        ],
        buffs: [{ id: "sacred", name: "Sacred Weapon", minLevel: 3, cost: { cd: 1 }, toHit: "{Math.max(1, cha)}" }],
      },
      3: { vars: { cdUses: 2 } },
      4: { vars: { mod: 4, cha: 3 } },
      5: { vars: { attacks: 2 } },
      8: { vars: { mod: 5 } },
      11: { vars: { rs: 1, cdUses: 3 } },
      12: { vars: { cha: 4 } },
      16: { vars: { cha: 5 } },
    },
  },
  {
    id: "ref-wizard", group: "Reference", show: false, color: 5,
    name: "Evoker Wizard",
    summary: "Fire Bolt plus the best single-target spell per slot",
    // Party-sim stand-in: DEX 14, CON 14, Mage Armor, d6 hit dice at the average.
    // Shield: 2 first-level slots a day assumed kept for it (not taken off his damage spells).
    defence: {
      ac: 15, hp: "{8 + 6 * (level - 1)}", init: 2, position: "back",
      saves: { str: 0, dex: 2, con: 2, int: "{mod + pb}", wis: "{1 + pb}", cha: 0 },
      shield: { uses: 2 },
    },
    notes: [
      "INT 17/18/20 at 1/4/8. Area spells and Chromatic Orb leaps also hit the other creatures nearby (reported separately).",
      "Arcane Recovery on the first short rest. Potent Cantrip (3) and Empowered Evocation (10) included.",
      "Not modelled: Overchannel, concentration spells, Shield and other non-damage turns.",
    ],
    levels: {
      1: {
        vars: { mod: 3, cantrip: 1, potent: 0, emp: 0 },
        caster: { type: "full" },
        arcaneRecovery: true,
        options: [
          { name: "Fire Bolt", components: [{ type: "attack", dmg: "{cantrip}d10+{emp ? mod : 0}", onMiss: "{potent ? 'half' : 0}", dmgType: "fire" }] },
          {
            name: "Chromatic Orb", slot: { min: 1 },
            // Leaps on any repeated d8, up to slot-level times, never to the same creature twice.
            // Empowered Evocation adds INT to one damage roll, so not to the leaps.
            components: [{ type: "attack", dmg: "3d8+{emp ? mod : 0}", perSlotAbove: { dmg: "1d8" }, leap: { sides: 8, max: "slot", flat: false }, dmgType: CHROMATIC }],
          },
          {
            name: "Magic Missile", slot: { min: 1 },
            components: [
              { type: "auto", count: 3, dmg: "1d4+1", perSlotAbove: { count: 1 }, dmgType: "force" },
              { type: "auto", dmg: "{emp ? mod : 0}", dmgType: "force" },
            ],
          },
          {
            name: "Scorching Ray", slot: { min: 2 },
            components: [
              { type: "attack", count: 3, dmg: "2d6", perSlotAbove: { count: 1 }, dmgType: "fire" },
              { type: "rider", on: "firstHit", dmg: "{emp ? mod : 0}" },
            ],
          },
          { name: "Fireball", slot: { min: 3 }, components: [{ type: "save", area: "all", ability: "dex", onSave: "half", dmg: "8d6+{emp ? mod : 0}", perSlotAbove: { dmg: "1d6" }, dmgType: "fire" }] },
          { name: "Blight", slot: { min: 4 }, components: [{ type: "save", ability: "con", onSave: "half", dmg: "8d8", perSlotAbove: { dmg: "1d8" }, dmgType: "necrotic" }] },
          { name: "Cone of Cold", slot: { min: 5 }, components: [{ type: "save", area: "all", ability: "con", onSave: "half", dmg: "8d8+{emp ? mod : 0}", perSlotAbove: { dmg: "1d8" }, dmgType: "cold" }] },
          { name: "Disintegrate", slot: { min: 6 }, components: [{ type: "save", ability: "dex", dmg: "10d6+40", perSlotAbove: { dmg: "3d6" }, dmgType: "force" }] },
          { name: "Finger of Death", slot: { min: 7 }, components: [{ type: "save", ability: "con", onSave: "half", dmg: "7d8+30", dmgType: "necrotic" }] },
          { name: "Sunburst", slot: { min: 8 }, components: [{ type: "save", area: "all", ability: "con", onSave: "half", dmg: "12d6+{emp ? mod : 0}", dmgType: "radiant" }] },
          // Meteor Swarm is half fire, half bludgeoning: split into two components.
          {
            name: "Meteor Swarm", slot: { min: 9 }, components: [
              { type: "save", area: "all", ability: "dex", onSave: "half", dmg: "20d6+{emp ? mod : 0}", dmgType: "fire" },
              { type: "save", area: "all", ability: "dex", onSave: "half", dmg: "20d6", dmgType: "bludgeoning" },
            ],
          },
        ],
      },
      3: { vars: { potent: 1 } },
      4: { vars: { mod: 4 } },
      5: { vars: { cantrip: 2 } },
      8: { vars: { mod: 5 } },
      10: { vars: { emp: 1 } },
      11: { vars: { cantrip: 3 } },
      17: { vars: { cantrip: 4 } },
    },
  },
  {
    id: "ref-warlock", group: "Reference", show: false, color: 3, dash: true,
    name: "Fiend Warlock",
    summary: "Eldritch Blast with Agonizing Blast and Hex, Fiend spells on pact slots",
    // Party-sim stand-in: DEX 14, CON 14, studded leather, d8 hit dice at the average.
    defence: {
      ac: 14, hp: "{10 + 7 * (level - 1)}", init: 2, position: "back",
      saves: { str: 0, dex: 2, con: 2, int: 0, wis: "{1 + pb}", cha: "{mod + pb}" },
    },
    notes: [
      "CHA 17/18/20 at 1/4/8. Agonizing Blast from 2 (it needs Warlock level 2 in 2024).",
      "Hex is cast at the first fight with a pact slot and lasts as the 2024 text says for that slot: 1 hour at levels 1–2 (recast after each short rest), 4 hours at 3–4 (through one short rest), the rest of the day from 5 (8+ hours). Concentration is kept through short rests. Moving it after a kill is free here.",
      "Other pact slots go on Scorching Ray (3+) or Fireball (5+), whichever does more. Hurl Through Hell (14+) on the first hit, free once a day, then by spending a pact slot; its Incapacitated turn isn't counted.",
      "Mystic Arcanum: Circle of Death (11) and Finger of Death (13). The 8th and 9th arcana have no good single-target damage spell.",
    ],
    levels: {
      1: {
        vars: { mod: 3, beams: 1, ag: 0 },
        caster: { type: "pact" },
        resources: {
          arcanum6: { name: "Mystic Arcanum (6th)", max: "{level >= 11 ? 1 : 0}", refresh: "long" },
          arcanum7: { name: "Mystic Arcanum (7th)", max: "{level >= 13 ? 1 : 0}", refresh: "long" },
          hurl: { name: "Hurl Through Hell (free)", max: "{level >= 14 ? 1 : 0}", refresh: "long" },
        },
        // Concentration is kept through short rests. Duration by the pact slot it takes (2024): 1st 1 hour, 2nd 4 hours (through one short
        // rest), 3rd+ 8 hours or more (the rest of the day).
        // Cast in round 1 of the fight it starts: its bonus action and that turn's one spell slot.
        buffs: [{ id: "hex", name: "Hex", cost: { slot: 1 }, bonusAction: true, lasts: "{slot >= 3 ? 'day' : slot === 2 ? 1 : 'rest'}", concentration: true, riders: [{ on: "everyHit", dmg: "1d6", dmgType: "necrotic" }] }],
        options: [
          { name: "Eldritch Blast", components: [{ type: "attack", count: "{beams}", dmg: "1d10+{ag ? mod : 0}", dmgType: "force" }] },
          {
            name: "Scorching Ray", minLevel: 3, slot: { min: 2 },
            components: [{ type: "attack", count: 3, dmg: "2d6", perSlotAbove: { count: 1 }, dmgType: "fire" }],
          },
          {
            name: "Fireball", minLevel: 5, slot: { min: 3 },
            components: [{ type: "save", area: "all", ability: "dex", onSave: "half", dmg: "8d6", perSlotAbove: { dmg: "1d6" }, dmgType: "fire" }],
          },
          {
            name: "Eldritch Blast + Hurl Through Hell", minLevel: 14, slot: { min: 1, free: "hurl" },
            components: [
              { type: "attack", count: "{beams}", dmg: "1d10+{ag ? mod : 0}", dmgType: "force" },
              { type: "rider", on: "firstHit", dmg: "8d10", save: { ability: "cha" }, dmgType: "psychic" },
            ],
          },
          {
            name: "Circle of Death (arcanum)", minLevel: 11, cost: { arcanum6: 1 },
            components: [{ type: "save", area: "all", ability: "con", onSave: "half", dmg: "8d8", dmgType: "necrotic" }],
          },
          {
            name: "Finger of Death (arcanum)", minLevel: 13, cost: { arcanum7: 1 },
            components: [{ type: "save", ability: "con", onSave: "half", dmg: "7d8+30", dmgType: "necrotic" }],
          },
        ],
      },
      2: { vars: { ag: 1 } },
      4: { vars: { mod: 4 } },
      5: { vars: { beams: 2 } },
      8: { vars: { mod: 5 } },
      11: { vars: { beams: 3 } },
      17: { vars: { beams: 4 } },
    },
  }
);
