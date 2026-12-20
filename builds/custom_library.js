// The custom content library (CHARACTER_BUILD_GUIDE.md, BUILDER_SCOPE.md): everything outside the 2024 core rules that a
// sheet can pick by id, in sheet.items. A saved character holds only the ids, so sheets stay plain data.
//
// An item:
//   name, entries [{ name, kind, from, status, note }]   its labels (the sheet format's custom list; see builds/classes.js)
//   core: true            2024 core content the templates don't have yet, or an assumption: no label needed
// Plain data, merged in by builds/classes.js:
//   spells [refs]         added to the sheet's spell list (labelled with the item's name)
//   defence {}            merged into build.defence (lists add up)
//   support, rescues, reactions, heals, helps, bodies [..]; tempOnTurn   added to the build
//   resources {}, buffs, addons, options, extraSlots [..]                added to each level's step
// Code, only where data can't say it:
//   weapon(k, comps, opts), step(k, step), build(k, build)
(function () {
  const entry = (name, from, status, note, kind = "gm") => ({ name, kind, from, status, note: note || "" });
  const SEAT_EARTH = "Seat and Seal of Earth", ARMA_EARTH = "Arma of Earth", SEAT_FIRE = "Seat and Seal of Fire", ARMA_FIRE = "Arma of Fire";
  const SEAT_AIR = "Seat and Seal of Air", ARMA_AIR = "Arma of Air", SEAT_ETHER = "Seat and Seal of Ether", ARMA_ETHER = "Arma of Ether";
  const SEAT_WATER = "Seat and Seal of Water", ARMA_WATER = "Arma of Water";

  window.DPR_CUSTOM_ITEMS = {
    // ---------------- Seats and Armas ----------------
    seatOfEarth: {
      name: SEAT_EARTH, defence: { resist: ["force"] },
      spells: [{ id: "silence", seat: true, round1Only: true, source: "item" }],
      entries: [entry("Force resistance and extra training", SEAT_EARTH, "full"), entry("Silence", SEAT_EARTH, "full", "Once a day, before Rage"),
        entry("Devil's Sight, Beast Speech, Eyes of the Rune Keeper", SEAT_EARTH, "noEffect"), entry("Seat cantrips and utility spells", SEAT_EARTH, "noEffect")],
    },
    armaOfEarth: {
      name: ARMA_EARTH,
      spells: [{ id: "earthTremor", seat: true, round1Only: true, source: "item" }, { id: "eruptingEarth", seat: true, round1Only: true, source: "item" }],
      entries: [entry("Earth Tremor, Erupting Earth", ARMA_EARTH, "full", "Once a day each, before Rage, DC 8 + PB + CON"),
        entry("Earthbind", ARMA_EARTH, "none", "It only grounds flying creatures, which the model can't see"), entry("Stone Shape, Transmute Rock", ARMA_EARTH, "noEffect")],
    },
    seatOfFire: {
      name: SEAT_FIRE, defence: { advConcentration: true },
      spells: [{ id: "fireBolt", source: "item", noOpener: true }, ...["faerieFire", "spellfireFlare", "fireball"].map(id => ({ id, seat: true, source: "item", noOpener: true })),
        { id: "infernalChallenge", seat: true, source: "item" }],
      entries: [entry("Fire Bolt", SEAT_FIRE, "full"), entry("Faerie Fire, Spellfire Flare, Fireball", SEAT_FIRE, "full", "Once a day each, never with slots"),
        entry("Infernal Challenge", "Seat of Fire; The Illrigger Revised, p. 33", "part", "Disadvantage on attacks against others and his + 2 AC are modelled; the speed effect isn't (no positions)", "thirdParty"),
        entry("Eldritch Mind", SEAT_FIRE, "full"), entry("Devil's Sight", SEAT_FIRE, "noEffect")],
    },
    armaOfFire: {
      name: ARMA_FIRE,
      spells: [{ id: "conjureMinorElementals", arma: true, freeLevel: 5, dmgType: "fire", source: "item", noOpener: true }, { id: "heatMetal", arma: true, source: "item", noOpener: true },
        { id: "hellishRebuke", arma: true, source: "item" }, { id: "fireShield", arma: true, source: "item" }],
      entries: [entry("Conjure Minor Elementals, Heat Metal", ARMA_FIRE, "full", "Free once a day, then his slots"), entry("Hellish Rebuke, Fire Shield", ARMA_FIRE, "full", "Free once a day, then his slots"),
        entry("Ashardalon's Stride", ARMA_FIRE, "none", "Mostly movement")],
    },
    seatOfAir: {
      name: SEAT_AIR, defence: { resist: ["lightning"], advConcentration: true },
      spells: [{ id: "slow", seat: true, dc: 11, source: "item" }, { id: "silence", seat: true, source: "item" }],
      entries: [entry("Lightning resistance", SEAT_AIR, "full"), entry("Eldritch Mind", SEAT_AIR, "full"), entry("Slow, Silence", SEAT_AIR, "full", "Once a day each. Slow at the sheet's DC 11 (Adam)"),
        entry("Other Seat of Air spells", SEAT_AIR, "noEffect", "Message, Gust, Disguise Self, Mask of Many Faces")],
    },
    armaOfAir: {
      name: ARMA_AIR, spells: [{ id: "stormSphere", arma: true, source: "item" }, { id: "steelWindStrike", arma: true, source: "item" }],
      entries: [entry("Storm Sphere, Steel Wind Strike", ARMA_AIR, "full", "Free once a day, then his slots"), entry("Feather Fall, Levitate, Fly, Wind Walk", ARMA_AIR, "noEffect")],
    },
    seatOfEther: {
      name: SEAT_ETHER,
      spells: [{ id: "starryWisp", source: "item" }, { id: "divineFavor", seat: true, source: "item" }, { id: "moonbeam", seat: true, source: "item" }],
      entries: [entry("Divine Favor, Moonbeam, Starry Wisp", SEAT_ETHER, "full", "Once a day each (Starry Wisp a cantrip)"), entry("Detect Thoughts", SEAT_ETHER, "noEffect")],
    },
    armaOfEther: {
      name: ARMA_ETHER, spells: [{ id: "massCureWounds", seat: true, source: "item" }, { id: "silence", arma: true, source: "item" }],
      entries: [entry("Mass Cure Wounds, Silence", ARMA_ETHER, "full", "Silence free once a day, then her slots"),],
    },
    seatOfWater: {
      name: SEAT_WATER, defence: { resist: ["cold"] },
      spells: [{ id: "snillocsSnowballSwarm", seat: true, source: "item" }, { id: "blur", seat: true, source: "item" }],
      entries: [entry("Snilloc's Snowball Swarm, Blur", SEAT_WATER, "full", "Once a day each"), entry("Cold resistance", SEAT_WATER, "full"),
        entry("Fog Cloud", SEAT_WATER, "none", "It blinds both sides and needs positions"), entry("Other Seat of Water spells", SEAT_WATER, "noEffect", "Shape Water, Disguise Self, Water Breathing, Speak with Animals")],
    },
    armaOfWater: {
      name: ARMA_WATER, spells: ["armorOfAgathys", "rimesBindingIce", "tidalWave"].map(id => ({ id, arma: true, source: "item" })),
      entries: [entry("Armor of Agathys, Rime's Binding Ice, Tidal Wave", ARMA_WATER, "full", "Free once a day, then his slots"), entry("Control Water", ARMA_WATER, "none", "Terrain, not in the model")],
    },

    // ---------------- Weapons and attacks ----------------
    shillelaghXL: {
      name: "Shillelagh XL", entries: [entry("Shillelagh XL", "Unbound XL", "full", "CHA to hit and damage, force, d10 (d12 at 11, 2d6 at 17)")],
      support: [{ id: "shillelaghPrecast", name: "Shillelagh precast before fight", default: true, precast: "shillelagh" }],
      // It replaces the first attack while it's up (Topple's DC follows CHA); without it, the plain weapon.
      weapon(k, comps) {
        const a = comps[0];
        if (a.type !== "attack" || a.tag !== "weapon") return;
        comps.splice(1, 0, Object.assign({}, a, { withoutBuff: "shillelagh" }));
        Object.assign(a, { toHit: "{pb + cha}", dmg: "{die}+{cha}+2", dmgType: "force", needsBuff: "shillelagh", topple: { dc: "{8 + pb + cha}" } });
      },
      step(k, s) {
        s.vars.die = k.L >= 17 ? "2d6" : k.L >= 11 ? "1d12" : "1d10";
        s.vars.atk = k.pb + k.m.cha;
        // Up from the start of the fight (the party page's tick box), or cast with a bonus action.
        s.buffs.push({ id: "shillelagh", name: "Shillelagh" }, { id: "shillelagh", name: "Shillelagh", start: "cast" });
        s.options.push({ name: "Shillelagh + Attack", bonusAction: true, startsBuff: "shillelagh", components: s.options[0].components });
      },
    },
    tearulai: { item: true,
      name: "Tearulai", entries: [entry("Tearulai's undead damage", "GM grant on Tearulai", "full"),
        entry("Tearulai's charge spells", "Tearulai", "none", "Fly, Polymorph, Transport via Plants: Rage stops casting and concentration", "otherBook")],
      // + 14 slashing on a natural 20; 2d8 psychic against undead (a GM grant).
      weapon(k, comps) {
        for (const c of comps) if (c.type === "attack" && c.tag === "weapon") c.onNat20 = 14;
        comps.push({ type: "rider", on: "everyHit", dmg: "2d8", vs: "undead", tag: "weapon", dmgType: "psychic" });
      },
    },
    bracersOfArchery: { item: true,
      name: "Bracers of Archery", entries: [entry("Bracers of Archery", "Item", "full", "+ 2 damage with bows, included in the sheet's 1d8 + 6", "otherBook")],
      weapon(k, comps) { for (const c of comps) if (c.type === "attack" && c.tag === "weapon") c.dmg = `${c.dmg}+2`; },
    },
    dualShot: {
      name: "Dual Shot", entries: [entry("Dual Shot", "Grim Hollow Player's Guide", "full", "One more attack on a creature within 10 ft of the target; both at Disadvantage", "thirdParty")],
      step(k, s) {
        const shot = s.options[0].components[0];
        s.options.push({ name: `${k.w.name} (Dual Shot)`, components: [Object.assign({}, shot, { count: "{attacks - 1}" }), Object.assign({}, shot, { count: 1, roll: "dis" }),
          Object.assign({}, shot, { count: 1, roll: "dis", others: 1, othersOnly: true })] });
      },
    },
    holyWord: {
      name: "Holy Word", entries: [entry("Holy Word", "Cantrip; Grim Hollow Player's Guide, p. 194", "part", "Damage, and a Fey, Fiend or Undead hit can't take reactions (its Shield, Counterspell) until the end of its next turn; the 10 ft of Speed isn't modelled", "thirdParty")],
      step(k, s) {
        const dice = k.L >= 17 ? 4 : k.L >= 11 ? 3 : k.L >= 5 ? 2 : 1;
        s.options.push({ name: "Holy Word", addons: false, components: [{ type: "attack", toHit: "{dc - 8}", dmg: `${dice}d8`, dmgType: "radiant", spell: true,
          onHit: { id: "holyWord", name: "Holy Word", turns: 1, onlyTypes: ["fey", "fiend", "undead"], effect: { noReact: true } } }] });
      },
    },

    gustBarrier: {
      name: "Gust Barrier", spells: [{ id: "gustBarrier", source: "item" }],
      entries: [entry("Gust Barrier", "Bard cantrip; Humblewood Campaign Setting, p. 50", "part", "An action: artillery attacks on him at Disadvantage and melee hitters knocked Prone on a failed CON save, until his next turn; the 10-ft push isn't modelled", "thirdParty")],
    },

    // ---------------- Species traits ----------------
    hungryJaws: {
      name: "Hungry Jaws", entries: [entry("Hungry Jaws", "Lizardfolk.", "full", "Slashing, as on the sheet"),
        entry("Lizardfolk. traits", "Lizardfolk.", "noEffect", "Large Form, Bloodline Step (not in a Rage), Natural Armor, Powerful Build, speed")],
      resources: { jaws: { name: "Hungry Jaws", max: 3, refresh: "long" } }, tempOnTurn: { match: "Hungry Jaws", amount: "{pb}" },
      addons: [{ name: "Hungry Jaws", cost: { jaws: 1 }, bonusAction: true, components: [{ type: "attack", roll: "adv", reckless: true, toHit: "{pb + mod}", dmg: "1d6+{mod}", tag: "weapon", dmgType: "slashing" }] }],
    },
    plasmoid: {
      name: "Plasmoid.", defence: { resist: ["acid", "poison"], condAdvantage: ["poisoned"] },
      entries: [entry("Plasmoid. resistances", "Plasmoid.", "full", "Acid, poison, Advantage against Poisoned", "otherBook"), entry("Plasmoid. traits", "Plasmoid.", "noEffect", "Amorphous, Shape Self, Hold Breath", "otherBook")],
    },
    hobgoblin: {
      name: "Hobgoblin", defence: { condAdvantage: ["charmed"] }, entries: [entry("Fey Gift, Fortune from the Many", "Hobgoblin", "full", "", "otherBook")],
      helps: [{ id: "feyGift", name: "Fey Gift (Help + Spite)", uses: "{pb}", spite: true }, { id: "feyGiftHospitality", name: "Fey Gift (Help + Hospitality)", pool: "feyGift", tempHp: "1d6+{pb}" }],
      rescues: [{ id: "fortune", name: "Fortune from the Many", uses: "{pb}", kind: "bonus", amount: 3, on: ["ownAttack", "ownSave"] }],
    },
    dexSaveAdvantage: { name: "Advantage on DEX saves", defence: { advSaves: ["dex"] }, entries: [entry("Advantage on DEX saves", "Sheet", "full", "On the sheet, source not shown")] },
    tabaxi: { name: "Tabaxi.", entries: [entry("Tabaxi. traits", "Tabaxi.", "noEffect", "Cat's Claws, Feline Agility", "otherBook")] },

    // ---------------- Other items ----------------
    azoriusGuildSignet: { item: true,
      name: "Azorius Guild Signet", spells: [{ id: "ensnaringStrike", seat: 3, dc: 13, source: "item", noOpener: true }],
      entries: [entry("Azorius Guild Signet", "Item", "full", "Ensnaring Strike, 3 charges a day, DC 13", "otherBook")],
    },
    lyreOfBuilding: { item: true,
      name: "Lyre of Building", spells: [{ id: "summonConstruct", seat: true, source: "item" }],
      entries: [entry("Lyre of Building", "Item", "part", "Summon Construct modelled; Fabricate, Passwall and Move Earth have no fight effect", "otherBook")],
    },
    spellRefuelingRing: { item: true,
      name: "Spell-Refueling Ring", extraSlots: [{ level: 3, count: 1 }], entries: [entry("Spell-Refueling Ring", "Item", "full", "One slot back a day, level 3 or lower", "otherBook")],
    },
    circletOfBlasting: { item: true,
      name: "Circlet of Blasting", spells: [{ id: "scorchingRay", seat: true, source: "item" }],
      entries: [entry("Circlet of Blasting", "Item", "full", "Scorching Ray once a day at his spell attack, + 6 on the saved sheet", "otherBook")],
    },
    undyingMawsRing: { item: true,
      name: "Undying Maws Ring", defence: { immuneConditions: { magic: ["paralyzed", "restrained"] } },
      entries: [entry("Undying Maws Ring", "Item", "full", "Monster spells only (Adam)", "notInLibrary")],
    },
    orbOfSkoraeus: { item: true,
      name: "Orb of Skoraeus", defence: { concentrationBonus: 2 }, entries: [entry("Breastplate of Balance, Orb of Skoraeus", "Items", "full", "AC + 1; + 2 to keep concentration", "otherBook")],
    },
    invokeTheAmaranthine: {
      name: "Invoke the Amaranthine", entries: [entry("Invoke the Amaranthine", "Arma of Ether; Humblewood Campaign Setting, p. 51", "part", "Modelled as Portent: one high die and one low die a day. Its use on creatures' saves isn't", "thirdParty")],
      rescues: [{ id: "amaranthineHigh", name: "Invoke the Amaranthine (high die)", kind: "autoHit", on: ["ownAttack", "allyAttack", "ownSave", "allySave"], uses: 1, reaction: "ally" },
        { id: "amaranthineLow", name: "Invoke the Amaranthine (low die)", kind: "subtract", flat: true, amount: 20, on: ["attackOnSelf", "attackOnAlly"], uses: 1, reaction: true }],
    },
    phantomTasha: {
      name: "Phantom (Tasha's version)", entries: [entry("Phantom (Tasha's version)", "Sheet wins over the newer printing", "full", "Wails from the Grave PB times a day. Tokens of the Departed stays the template's", "otherBook")],
      step(k, s) { if (s.resources.wails) s.resources.wails.max = "{pb}"; },
    },

    // ---------------- Core content and assumptions ----------------
    faithfulSteed: {
      name: "Faithful Steed", core: true,
      support: [{ id: "steedPrecast", name: "Find Steed cast before combat", default: true }, { id: "steedFights", name: "Steed fights on its own (unticked: the character rides it)", default: true, precast: "steed" }],
      bodies: [{ id: "steed", name: "Steed", tag: "steed", precast: "steedPrecast", position: "front", ac: 12, hp: 25, saves: { str: 4, dex: 1, con: 2, int: -2, wis: 1, cha: -1 }, summon: { slot: 2 }, lifeBond: true }],
      // The steed's Otherworldly Slam when it fights on its own: the character's spell attack.
      buffs: [{ id: "steed", name: "Otherworldly Steed", components: [{ type: "attack", count: 1, toHit: "{pb + cha}", dmg: "1d8+2", tag: "steed", dmgType: "psychic", companion: true }] }],
    },
    aidEachMorning: { name: "Aid cast each morning", core: true, support: [{ id: "aid", name: "Aid cast each morning", default: false, hp: 5, targets: 3, slot: 2 }] },
    // Silvery Barbs from slots, assumed at most once a day (Adam, 26 Oct).
    silveryBarbsDaily: {
      name: "Silvery Barbs once a day", core: true,
      rescues: [{ id: "silveryBarbs", name: "Silvery Barbs", uses: 1, slot: 1, kind: "forceReroll", on: ["attackOnSelf", "attackOnAlly", "enemySave"], reaction: true }],
    },
  };
})();
