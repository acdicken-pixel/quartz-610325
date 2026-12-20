// What the spell coverage report (tools/spell_coverage.py) works from. Not loaded by the pages.
// ratings: RPGBOT's 2024 spell guides, read 19 Nov 2026 (the pages' colour ratings; blue = "fantastic", green = "good"). RPGBOT has no 2024
//   Sorcerer spell guide, so "wizard" stands in for the Sorcerer list. Sources:
//   https://rpgbot.net/2024-dnd/classes/ranger/ranger-spells/ (and bard/bard-spells, wizard/wizard-spells, cleric/cleric-spells, paladin/paladin-spells)
// A second source, Dungeon Mister's 2024 guides (scores out of 5), is in data/ratings_dungeonmister.txt (Adam, 23 Nov 2026); the report reads both.
// Spells with no effect in a fight are marked in the library itself (tools/build_spells.py NO_COMBAT, package 1, 20 Nov 2026).
// needsPositions: their effect is movement or position, which the simulator doesn't have.
// packages: the plan of 19 Nov 2026 (dpr/PACKAGES.md). Update it as packages are done or replanned.
window.DPR_SPELL_PLAN = {
 "ratings": {
  "ranger": {
   "0": {
    "blue": [
     "Shillelagh"
    ],
    "green": [
     "Guidance",
     "Magic Stone",
     "Shape Water",
     "Thorn Whip",
     "Thunderclap"
    ]
   },
   "1": {
    "blue": [
     "Absorb Elements",
     "Entangle",
     "Hunter's Mark"
    ],
    "green": [
     "Ensnaring Strike",
     "Goodberry",
     "Jump"
    ]
   },
   "2": {
    "blue": [
     "Aid",
     "Darkvision",
     "Enhance Ability",
     "Magic Weapon",
     "Pass without Trace",
     "Silence",
     "Spike Growth",
     "Summon Beast"
    ],
    "green": [
     "Barkskin",
     "Lesser Restoration",
     "Protection From Poison"
    ]
   },
   "3": {
    "blue": [
     "Conjure Animals",
     "Dispel Magic",
     "Protection From Energy",
     "Revivify"
    ],
    "green": [
     "Conjure Barrage",
     "Nondetection",
     "Plant Growth"
    ]
   },
   "4": {
    "blue": [
     "Grasping Vine"
    ],
    "green": [
     "Conjure Woodland Beings",
     "Stoneskin",
     "Summon Elemental"
    ]
   },
   "5": {
    "blue": [
     "Swift Quiver"
    ],
    "green": [
     "Commune with Nature",
     "Steel Wind Strike"
    ]
   }
  },
  "bard": {
   "0": {
    "blue": [
     "Mage Hand",
     "Minor Illusion",
     "Prestidigitation",
     "True Strike",
     "Vicious Mockery"
    ],
    "green": [
     "Blade Ward",
     "Friends",
     "Light"
    ]
   },
   "1": {
    "blue": [
     "Comprehend Languages",
     "Dissonant Whispers",
     "Faerie Fire",
     "Feather Fall",
     "Healing Word",
     "Silent Image",
     "Silvery Barbs",
     "Sleep"
    ],
    "green": [
     "Charm Person",
     "Command",
     "Cure Wounds",
     "Detect Magic",
     "Heroism",
     "Tasha's Hideous Laughter"
    ]
   },
   "2": {
    "blue": [
     "Aid",
     "Cloud of Daggers",
     "Enhance Ability",
     "Invisibility",
     "Knock",
     "Phantasmal Force",
     "See Invisibility",
     "Silence",
     "Suggestion"
    ],
    "green": [
     "Blindness/Deafness",
     "Borrowed Knowledge",
     "Calm Emotions",
     "Enlarge/Reduce",
     "Heat Metal",
     "Kinetic Jaunt",
     "Lesser Restoration",
     "Mirror Image",
     "Shatter",
     "Uncertain Footing",
     "Warding Wind"
    ]
   },
   "3": {
    "blue": [
     "Astral Flood",
     "Bestow Curse",
     "Clairvoyance",
     "Dispel Magic",
     "Enemies Abound",
     "Hypnotic Pattern",
     "Inflict Doubt",
     "Leomund's Tiny Hut",
     "Major Image",
     "Motivational Speech",
     "Tongues"
    ],
    "green": [
     "Cacophonic Shield",
     "Fast Friends",
     "Fear",
     "Intellect Fortress",
     "Nondetection",
     "Plant Growth",
     "Sending",
     "Slow"
    ]
   },
   "4": {
    "blue": [
     "Greater Invisibility",
     "Phantasmal Killer",
     "Polymorph"
    ],
    "green": [
     "Backlash",
     "Charm Monster",
     "Dimension Door",
     "Distorted Distance",
     "Raulothim's Psychic Lance",
     "Zone of Amicability"
    ]
   },
   "5": {
    "blue": [
     "Greater Restoration",
     "Hold Monster",
     "Rary's Telepathic Bond",
     "Skill Empowerment",
     "Yolande's Regal Presence"
    ],
    "green": [
     "Alustriel's Mooncloak",
     "Animate Objects",
     "Modify Memory",
     "Scrying",
     "Synaptic Static"
    ]
   },
   "6": {
    "blue": [
     "Eyebite",
     "Leomund's Lamentable Belaborment",
     "Mass Suggestion",
     "True Seeing"
    ],
    "green": [
     "Dirge",
     "Otto's Irresistible Dance",
     "Programmed Illusion"
    ]
   },
   "7": {
    "blue": [
     "Etherealness",
     "Mirage Arcane",
     "Power Word Fortify",
     "Reweave Fate",
     "Teleport",
     "Transfix"
    ],
    "green": [
     "Forcecage",
     "Fractured Awareness",
     "Mordenkainen's Magnificent Mansion"
    ]
   },
   "8": {
    "blue": [
     "Befuddlement",
     "Entrancing Mirrors"
    ],
    "green": [
     "Antipathy/Sympathy",
     "Dominate Monster",
     "Glibness",
     "Power Word Stun"
    ]
   },
   "9": {
    "blue": [
     "Foresight"
    ],
    "green": [
     "Power Word Heal",
     "Prismatic Wall",
     "Psychic Scream",
     "True Polymorph"
    ]
   }
  },
  "wizard": {
   "0": {
    "blue": [
     "Mage Hand",
     "Mind Sliver",
     "Minor Illusion",
     "Prestidigitation",
     "Shape Water",
     "Sword Burst",
     "True Strike"
    ],
    "green": [
     "Blade Ward",
     "Create Bonfire",
     "Fire Bolt",
     "Friends",
     "Light",
     "Poison Spray",
     "Ray of Frost",
     "Toll the Dead"
    ]
   },
   "1": {
    "blue": [
     "Absorb Elements",
     "Alarm",
     "Comprehend Languages",
     "False Life",
     "Feather Fall",
     "Find Familiar",
     "Magic Missile",
     "Shield",
     "Silent Image",
     "Silvery Barbs",
     "Sleep",
     "Spellfire Flare"
    ],
    "green": [
     "Catapult",
     "Cause Fear",
     "Charm Person",
     "Chromatic Orb",
     "Detect Magic",
     "Jump",
     "Mage Armor",
     "Protection From Evil and Good",
     "Ray of Sickness",
     "Tasha's Caustic Brew",
     "Tasha's Hideous Laughter",
     "Witch Bolt"
    ]
   },
   "2": {
    "blue": [
     "Augury",
     "Battle Familiar",
     "Cloud of Daggers",
     "Continual Flame",
     "Darkvision",
     "Earthbind",
     "Enhance Ability",
     "Invisibility",
     "Jim's Glowing Coin",
     "Knock",
     "Maximilian's Earthen Grasp",
     "Misty Step",
     "Phantasmal Force",
     "See Invisibility",
     "Suggestion",
     "Vortex Warp",
     "Web"
    ],
    "green": [
     "Blindness/Deafness",
     "Blur",
     "Borrowed Knowledge",
     "Detect Thoughts",
     "Dragon's Breath",
     "Enlarge/Reduce",
     "Flaming Sphere",
     "Kinetic Jaunt",
     "Levitate",
     "Magic Weapon",
     "Mirror Image",
     "Scorching Ray",
     "Shatter",
     "Spider Climb",
     "Tasha's Mind Whip",
     "Uncertain Footing",
     "Warding Wind",
     "Wither and Bloom"
    ]
   },
   "3": {
    "blue": [
     "Astral Flood",
     "Bestow Curse",
     "Clairvoyance",
     "Counterspell",
     "Dispel Magic",
     "Enemies Abound",
     "Fireball",
     "Fly",
     "Hypnotic Pattern",
     "Inflict Doubt",
     "Leomund's Tiny Hut",
     "Major Image",
     "Protection From Energy",
     "Summon Undead",
     "Syluné's Viper",
     "Tiny Servant",
     "Tongues"
    ],
    "green": [
     "Ashardalon's Stride",
     "Conjure Constructs",
     "Fast Friends",
     "Fear",
     "Gaseous Form",
     "Haste",
     "Intellect Fortress",
     "Melf's Minute Meteors",
     "Nondetection",
     "Phantom Steed",
     "Sending",
     "Slow",
     "Summon Shadowspawn"
    ]
   },
   "4": {
    "blue": [
     "Arcane Eye",
     "Banishment",
     "Conjure Minor Elementals",
     "Greater Invisibility",
     "Otiluke's Resilient Sphere",
     "Phantasmal Killer",
     "Polymorph",
     "Sickening Radiance",
     "Stone Shape",
     "Summon Aberration",
     "Wall of Fire"
    ],
    "green": [
     "Backlash",
     "Charm Monster",
     "Distorted Distance",
     "Divination",
     "Elemental Bane",
     "Evard's Black Tentacles",
     "Raulothim's Psychic Lance",
     "Spellfire Storm",
     "Spirit of Death",
     "Stoneskin",
     "Summon Construct",
     "Summon Greater Demon",
     "Vitriolic Sphere"
    ]
   },
   "5": {
    "blue": [
     "Creation",
     "Hold Monster",
     "Rary's Telepathic Bond",
     "Skill Empowerment",
     "Telekinesis",
     "Wall of Force",
     "Wall of Stone",
     "Yolande's Regal Presence"
    ],
    "green": [
     "Alustriel's Mooncloak",
     "Animate Objects",
     "Bigby's Hand",
     "Contact Other Plane",
     "Grave Ground",
     "Jallarzi's Storm of Radiance",
     "Modify Memory",
     "Passwall",
     "Scrying",
     "Steel Wind Strike",
     "Summon Dragon",
     "Synaptic Static",
     "Transmute Rock"
    ]
   },
   "6": {
    "blue": [
     "Contingency",
     "Disintegrate",
     "Eyebite",
     "Globe of Invulnerability",
     "Leomund's Lamentable Belaborment",
     "Mass Suggestion",
     "Mental Prison",
     "Tasha's Bubbling Cauldron",
     "True Seeing"
    ],
    "green": [
     "Chain Lightning",
     "Circle of Death",
     "Create Homunculus",
     "Fizban's Platinum Shield",
     "Otto's Irresistible Dance",
     "Programmed Illusion",
     "Scatter",
     "Soul Cage",
     "Summon Fiend"
    ]
   },
   "7": {
    "blue": [
     "Draconic Transformation",
     "Etherealness",
     "Mirage Arcane",
     "Reverse Gravity",
     "Reweave Fate",
     "Simulacrum",
     "Teleport",
     "Transfix"
    ],
    "green": [
     "Crown of Stars",
     "Forcecage",
     "Fractured Awareness",
     "Mordenkainen's Magnificent Mansion",
     "Plane Shift"
    ]
   },
   "8": {
    "blue": [
     "Befuddlement",
     "Clone",
     "Entrancing Mirrors",
     "Illusory Dragon",
     "Lightning Ring",
     "Maze"
    ],
    "green": [
     "Antimagic Field",
     "Antipathy/Sympathy",
     "Dominate Monster",
     "Incendiary Cloud",
     "Iron Body",
     "Maddening Darkness",
     "Moment of Prescience",
     "Power Word Stun",
     "Sunburst"
    ]
   },
   "9": {
    "blue": [
     "Wish"
    ],
    "green": [
     "Blade of Disaster",
     "Foresight",
     "Meteor Swarm",
     "Prismatic Wall",
     "Psychic Scream",
     "Shapechange",
     "Time Stop",
     "True Polymorph"
    ]
   }
  },
  "paladin": {
   "1": {
    "blue": [
     "Compelled Duel",
     "Divine Favor",
     "Protection from Evil and Good",
     "Shield of Faith",
     "Thunderous Smite",
     "Wrathful Smite"
    ],
    "green": []
   },
   "2": {
    "blue": [
     "Find Steed",
     "Magic Weapon",
     "Shining Smite",
     "Warding Bond"
    ],
    "green": []
   },
   "3": {
    "blue": [
     "Blinding Smite",
     "Revivify",
     "Spirit Shroud"
    ],
    "green": []
   },
   "4": {
    "blue": [
     "Banishment",
     "Death Ward",
     "Staggering Smite"
    ],
    "green": []
   },
   "5": {
    "blue": [
     "Greater Restoration",
     "Holy Weapon",
     "Summon Celestial"
    ],
    "green": []
   }
  },
  "cleric": {
   "0": {
    "blue": [
     "Guidance",
     "Sacred Flame",
     "Toll the Dead"
    ],
    "green": [
     "Light",
     "Word of Radiance"
    ]
   },
   "1": {
    "blue": [
     "Bless",
     "Guiding Bolt",
     "Healing Word"
    ],
    "green": [
     "Command",
     "Create or Destroy Water",
     "Cure Wounds",
     "Detect Magic",
     "Protection from Evil and Good",
     "Sanctuary",
     "Shield of Faith"
    ]
   },
   "2": {
    "blue": [
     "Aid",
     "Augury",
     "Continual Flame",
     "Enhance Ability",
     "Silence"
    ],
    "green": [
     "Blindness/Deafness",
     "Borrowed Knowledge",
     "Calm Emotions",
     "Lesser Restoration",
     "Prayer of Healing",
     "Protection From Poison",
     "Searing Orb",
     "Spiritual Weapon"
    ]
   },
   "3": {
    "blue": [
     "Astral Flood",
     "Bestow Curse",
     "Clairvoyance",
     "Dispel Magic",
     "Motivational Speech",
     "Protection From Energy",
     "Revivify",
     "Spirit Guardians",
     "Tongues"
    ],
    "green": [
     "Aura of Vitality",
     "Fast Friends"
    ]
   },
   "4": {
    "blue": [
     "Banishment",
     "Death Ward",
     "Stone Shape"
    ],
    "green": [
     "Aura of Purity",
     "Divination"
    ]
   },
   "5": {
    "blue": [
     "Commune",
     "Greater Restoration",
     "Scrying",
     "Summon Celestial"
    ],
    "green": [
     "Grave Ground",
     "Holy Weapon"
    ]
   },
   "6": {
    "blue": [
     "Forbiddance",
     "Heal",
     "True Seeing",
     "Word of Recall"
    ],
    "green": [
     "Blade Barrier",
     "Dirge"
    ]
   },
   "7": {
    "blue": [
     "Conjure Celestial",
     "Etherealness",
     "Power Word Fortify",
     "Reweave Fate"
    ],
    "green": [
     "Divine Word",
     "Plane Shift",
     "Regenerate"
    ]
   },
   "8": {
    "blue": [
     "Holy Aura"
    ],
    "green": [
     "Antimagic Field",
     "Sunburst"
    ]
   },
   "9": {
    "blue": [
     "Mass Heal"
    ],
    "green": [
     "Power Word Heal"
    ]
   }
  }
 },
 "needsPositions": [
  "Misty Step",
  "Vortex Warp",
  "Fly",
  "Earthbind",
  "Prismatic Wall"
 ],
 "packages": {
  "1": {
   "name": "Library",
   "done": "20 Nov 2026: Arcana Unleashed and Acquisitions Incorporated read; spells with no combat effect marked",
   "items": []
  },
  "2": {
   "name": "Before the day",
   "done": "20 Nov 2026: Aid and Death Ward cast each morning",
   "items": []
  },
  "3": {
   "name": "Existing mechanics",
   "done": "20 Nov 2026; Find Greater Steed left out",
   "items": []
  },
  "4": {
   "name": "4a: new mechanics, party spells",
   "done": "23 Nov 2026: Grasping Vine, Spike Growth, Dispel Magic, Enemies Abound",
   "items": []
  },
  "5": {
   "name": "Before the fight",
   "done": "23 Nov 2026: Motivational Speech before each fight, Heroes' Feast each morning; Animate Dead and Create Undead on hold",
   "items": []
  },
  "6": {
   "name": "Arcana Unleashed, Bard blues",
   "done": "23 Nov 2026: Inflict Doubt, Transfix, Entrancing Mirrors, Reweave Fate",
   "items": []
  },
  "7": {
   "name": "Library review",
   "done": "23 Nov 2026: Blade of Disaster, Detonate, Wail of the Banshee, Divine Word, Illusory Dragon, Lightning Ring, Festering Blast, Grave Ground, Wither and Bloom, Death Armor",
   "items": []
  },
  "8": {
   "name": "Buffs, summons, protections",
   "done": "23 Nov 2026: Battle Familiar, Summon Dinosaur, Alustriel's Mooncloak, Circle of Power, Holy Star of Mystra, Invulnerability, Mage Armor, Jim's Glowing Coin, Backlash, Goodberry",
   "items": []
  },
  "9": {
   "name": "Control",
   "done": "23 Nov 2026: Compelled Duel, Globe of Invulnerability, Reverse Gravity, Wall of Stone, Darkness; Time Stop no combat effect",
   "items": []
  },
  "10": {
   "name": "Undead",
   "done": "23 Nov 2026: Animate Dead, Create Undead",
   "items": []
  },
  "4b": {
   "name": "4b: moved to package 9",
   "items": []
  }
 }
};
