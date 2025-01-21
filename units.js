const ABILITIES = {
  walk: { name: "Walk", chance: 100 },
  charge: { 
    name: "Charge", 
    chance: 100, 
    description: "Movement increases next attack damage up to 200%" 
  },
  slash: { name: "Slash", chance: 70, damage: 25, type: "physical" },
  shieldBash: { name: "Shield Bash", chance: 30, damage: 15, type: "physical", effect: "stun" },
  shoot: { name: "Shoot", chance: 100, damage: 30, type: "physical" },
  rageStrike: { name: "Rage Strike", chance: 60, damage: 35, type: "physical" },
  bloodFrenzy: { name: "Blood Frenzy", chance: 40, damage: 45, type: "physical" },
  lightningBolt: { name: "Lightning Bolt", chance: 70, damage: 25, type: "magical" },
  chainLightning: { name: "Chain Lightning", chance: 30, damage: 20, type: "magical", chainDamage: true },
  swiftStrike: { name: "Swift Strike", chance: 60, damage: 20, type: "physical" },
  naturesFury: { name: "Nature's Fury", chance: 40, damage: 30, type: "magical" },
  preciseShot: { name: "Precise Shot", chance: 70, damage: 25, type: "physical" },
  poisonArrow: { name: "Poison Arrow", chance: 30, damage: 15, type: "physical", effect: "poison" },
  thrust: { name: "Thrust", chance: 100, damage: 30, type: "physical" },
  clawAttack: { name: "Claw Attack", chance: 60, damage: 35, type: "physical" },
  tailSwipe: { 
    name: "Tail Swipe", 
    chance: 40, 
    damage: 25, 
    type: "physical", 
    areaEffect: true,
    areaRange: 30  
  },
  hugeSword: { 
    name: "Huge Sword", 
    chance: 100, 
    damage: 40, 
    type: "physical",
    sizeMultiplier: {
      medium: 1.5,
      big: 2.0
    }
  }
};

const PASSIVES = {
  flank: {
    name: "Flank",
    description: "When taking damage, teleport to the farthest enemy (1 charge per unit)",
    trigger: "onDamage",
    effect: "teleportToFarthestEnemy",
    charges: 1
  }
  // More passives can be added here following the same structure
  // Example:
  // berserk: {
  //   name: "Berserk",
  //   description: "When health drops below 30%, gain 50% attack speed",
  //   trigger: "onHealthThreshold",
  //   threshold: 0.3,
  //   effect: "increaseAttackSpeed",
  //   magnitude: 0.5
  // }
};

const createUnit = (name, cost, stats, abilities, passives = [], level = 1) => ({
  name,
  cost,
  level,
  stats: {
    ...stats,
    possibleActions: abilities.map(ability => ({ ...ABILITIES[ability] }))
  },
  // Modify the passives initialization to create a new instance for each unit
  passives: passives.map(passive => ({ 
    ...PASSIVES[passive],
    currentCharges: PASSIVES[passive].charges,
    id: Math.random().toString(36).substr(2, 9) // Add unique ID for each passive instance
  }))
});

export const UNITS = {
  human: {
    melee: createUnit("Knight", 100, {
      movementSpeed: 40,
      baseHealth: 150,
      health: 150,
      armor: 40,
      protection: 20,
      range: 50,
      size: "small"
    }, ["walk", "slash", "shieldBash"], [], 1),

    ranged: createUnit("Crossbowman", 120, {
      movementSpeed: 35,
      baseHealth: 100,
      health: 100,
      armor: 20,
      protection: 10,
      range: 250,
      size: "small"
    }, ["walk", "shoot"], [], 1),

    lancer: createUnit("Lancer", 150, {
      movementSpeed: 80,
      baseHealth: 140,
      health: 140,
      armor: 50,
      protection: 15,
      range: 100,
      size: "medium",
      chargeBonus: 0
    }, ["charge", "thrust"], [], 2)
  },
  orc: {
    melee: createUnit("Berserker", 100, {
      movementSpeed: 45,
      baseHealth: 140,
      health: 140,
      armor: 30,
      protection: 10,
      range: 50,
      size: "small"
    }, ["walk", "rageStrike", "bloodFrenzy"], [], 1),

    ranged: createUnit("Shaman", 130, {
      movementSpeed: 30,
      baseHealth: 90,
      health: 90,
      armor: 10,
      protection: 30,
      range: 200,
      size: "small"
    }, ["walk", "lightningBolt", "chainLightning"], [], 1),

    slayer: createUnit("Beast Slayer", 140, {
      movementSpeed: 40,
      baseHealth: 120,
      health: 120,
      armor: 35,
      protection: 15,
      range: 60,
      size: "small"
    }, ["walk", "hugeSword"], [], 2)
  },
  elf: {
    melee: createUnit("Bladedancer", 120, {
      movementSpeed: 50,
      baseHealth: 110,
      health: 110,
      armor: 25,
      protection: 15,
      range: 50,
      size: "small"
    }, ["walk", "swiftStrike", "naturesFury"], ["flank"], 1),

    ranged: createUnit("Ranger", 110, {
      movementSpeed: 40,
      baseHealth: 100,
      health: 100,
      armor: 15,
      protection: 15,
      range: 300,
      size: "small"
    }, ["walk", "preciseShot", "poisonArrow"], [], 1),

    swampMonster: createUnit("Swamp Monster", 150, {
      movementSpeed: 35,
      baseHealth: 180,
      health: 180,
      armor: 30,
      protection: 25,
      range: 80,
      size: "medium"
    }, ["walk", "clawAttack", "tailSwipe"], [], 2)
  }
};