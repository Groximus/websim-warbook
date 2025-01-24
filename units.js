const ABILITIES = {
  walk: { name: "Walk", chance: 100 },
  charge: { name: "Charge", chance: 100 },
  slash: { 
    name: "Slash", 
    chance: 60, 
    damage: 35, 
    type: "physical", 
    duration: 2.0,
    sizeMultiplier: {
      medium: 1.3,
      big: 1.6
    }
  },
  shieldBash: { 
    name: "Shield Bash", 
    chance: 40, 
    damage: 15, 
    type: "physical", 
    effect: "stun", 
    duration: 1.4,
    sizeMultiplier: {
      medium: 1.2,
      big: 1.4
    }
  },
  shoot: { 
    name: "Shoot", 
    chance: 100, 
    damage: 30, 
    type: "physical", 
    duration: 2.1,
    sizeMultiplier: {
      medium: 1.2,
      big: 1.4
    }
  },
  rageStrike: { 
    name: "Rage Strike", 
    chance: 60, 
    damage: 50, 
    type: "physical", 
    duration: 2.0,
    sizeMultiplier: {
      medium: 1.4,
      big: 1.8
    }
  },
  bloodFrenzy: { 
    name: "Blood Frenzy", 
    chance: 40, 
    damage: 65, 
    type: "physical", 
    duration: 2.0,
    sizeMultiplier: {
      medium: 1.5,
      big: 2.0
    }
  },
  lightningBolt: { 
    name: "Lightning Bolt", 
    chance: 65, 
    damage: 35, 
    type: "magical", 
    duration: 2.2,
    sizeMultiplier: {
      medium: 1.3,
      big: 1.5
    }
  },
  chainLightning: { 
    name: "Chain Lightning", 
    chance: 35, 
    damage: 25, 
    type: "magical", 
    chainDamage: true, 
    duration: 2.2,
    sizeMultiplier: {
      medium: 1.2,
      big: 1.4
    }
  },
  swiftStrike: { 
    name: "Swift Strike", 
    chance: 60, 
    damage: 35, 
    type: "physical", 
    duration: 1.2,
    sizeMultiplier: {
      medium: 1.3,
      big: 1.6
    }
  },
  naturesFury: { 
    name: "Nature's Fury", 
    chance: 40, 
    damage: 50, 
    type: "magical", 
    duration: 1.5,
    sizeMultiplier: {
      medium: 1.4,
      big: 1.7
    }
  },
  preciseShot: { 
    name: "Precise Shot", 
    chance: 70, 
    damage: 25, 
    type: "physical", 
    duration: 2.0,
    sizeMultiplier: {
      medium: 1.5,
      big: 2.0
    }
  },
  poisonArrow: { 
    name: "Poison Arrow", 
    chance: 30, 
    damage: 15, 
    type: "physical", 
    effect: "poison", 
    duration: 1.1,
    sizeMultiplier: {
      medium: 1.3,
      big: 1.5
    }
  },
  thrust: { 
    name: "Thrust", 
    chance: 100, 
    damage: 35, 
    type: "physical", 
    duration: 1.9,
    sizeMultiplier: {
      medium: 1.4,
      big: 1.7
    }
  },
  clawAttack: { 
    name: "Claw Attack", 
    chance: 60, 
    damage: 35, 
    type: "physical", 
    duration: 1.6,
    sizeMultiplier: {
      medium: 1.3,
      big: 1.6
    }
  },
  tailSwipe: { 
    name: "Tail Swipe", 
    chance: 40, 
    damage: 30, 
    type: "physical", 
    areaEffect: true,
    areaRange: 30,
    duration: 2.2,
    sizeMultiplier: {
      medium: 1.2,
      big: 1.4
    }
  },
  hugeSword: { 
    name: "Huge Sword", 
    chance: 100, 
    damage: 80, 
    type: "physical",
    sizeMultiplier: {
      medium: 1.5,
      big: 2.0
    },
    duration: 2.0
  },
  flank: { 
    name: "Flank", 
    chance: 100, 
    duration: 0.2, 
    type: "physical", 
    effect: "teleport", 
    charges: 1 
  }
};

const createUnit = (name, cost, stats, abilities, level = 1) => ({
  name,
  cost,
  level,
  stats: {
    ...stats,
    possibleActions: abilities.map(ability => ({ ...ABILITIES[ability] }))
  }
});

const UNITS = {
  human: {
    melee: createUnit("Knight", 100, {
      movementSpeed: 55,
      baseHealth: 140,
      health: 140,
      armor: 50,
      protection: 20,
      range: 50,
      size: "small"
    }, ["walk", "slash", "shieldBash"]),

    ranged: createUnit("Crossbowman", 100, {
      movementSpeed: 50,
      baseHealth: 90,
      health: 90,
      armor: 20,
      protection: 0,
      range: 250,
      size: "small"
    }, ["walk", "shoot"]),

    lancer: createUnit("Lancer", 150, {
      movementSpeed: 70,
      baseHealth: 160,
      health: 160,
      armor: 50,
      protection: 15,
      range: 100,
      size: "medium",
      chargeBonus: 0
    }, ["charge", "thrust"], 2)
  },
  orc: {
    melee: createUnit("Berserker", 100, {
      movementSpeed: 60,
      baseHealth: 160,
      health: 160,
      armor: 30,
      protection: 20,
      range: 50,
      size: "small"
    }, ["walk", "rageStrike", "bloodFrenzy"]),

    ranged: createUnit("Shaman", 130, {
      movementSpeed: 45,
      baseHealth: 90,
      health: 90,
      armor: 10,
      protection: 45,
      range: 225,
      size: "small"
    }, ["walk", "lightningBolt", "chainLightning"]),

    slayer: createUnit("Beast Slayer", 140, {
      movementSpeed: 60,
      baseHealth: 185,
      health: 185,
      armor: 10,
      protection: 45,
      range: 95,
      size: "small"
    }, ["walk", "hugeSword"], 2)
  },
  elf: {
    melee: createUnit("Bladedancer", 100, {
      movementSpeed: 60,
      baseHealth: 115,
      health: 115,
      armor: 10,
      protection: 45,
      range: 60,
      size: "small"
    }, ["walk", "flank", "swiftStrike", "naturesFury"]),

    ranged: createUnit("Ranger", 110, {
      movementSpeed: 55,
      baseHealth: 80,
      health: 80,
      armor: 0,
      protection: 25,
      range: 325,
      size: "small"
    }, ["walk", "preciseShot", "poisonArrow"]),

    swampMonster: createUnit("Swamp Monster", 150, {
      movementSpeed: 55,
      baseHealth: 200,
      health: 200,
      armor: 30,
      protection: 45,
      range: 80,
      size: "medium"
    }, ["walk", "clawAttack", "tailSwipe"], 2)
  }
};

export { UNITS };