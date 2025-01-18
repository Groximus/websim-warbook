// First define abilities catalog for better reusability and maintenance
const ACTION_DURATIONS = {
  "Slash": 2.0,
  "Shield Bash": 2.4,
  "Shoot": 1.6,
  "Rage Strike": 1.8,
  "Blood Frenzy": 3.0,
  "Lightning Bolt": 2.2,
  "Chain Lightning": 2.2,
  "Swift Strike": 1.4,
  "Nature's Fury": 2.8,
  "Precise Shot": 1.8,
  "Poison Arrow": 2.4,
  "Thrust": 2.0,
  "Claw Attack": 2.0,
  "Tail Swipe": 2.4
};

const ABILITY_CATALOG = {
  walk: { name: "Walk", chance: 100 },
  charge: { name: "Charge", chance: 100 },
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
  tailSwipe: { name: "Tail Swipe", chance: 40, damage: 25, type: "physical", areaEffect: true }
};

// Unit factory function for cleaner unit creation
const createUnit = (name, cost, stats, abilities) => ({
  name,
  cost,
  stats: {
    ...stats,
    possibleActions: abilities.map(ability => ({ ...ABILITY_CATALOG[ability] }))
  }
});

// Base stats templates for reuse
const BASE_STATS = {
  MELEE: {
    movementSpeed: 40,
    baseHealth: 150,
    health: 150,
    armor: 40,
    protection: 20,
    range: 50,
    size: "small"
  },
  RANGED: {
    movementSpeed: 35,
    baseHealth: 100,
    health: 100,
    armor: 20,
    protection: 10,
    range: 250,
    size: "small"
  }
};

export const UNITS = {
  human: {
    melee: createUnit("Knight", 100, BASE_STATS.MELEE, ["walk", "slash", "shieldBash"]),
    ranged: createUnit("Crossbowman", 120, {
      ...BASE_STATS.RANGED,
      range: 250
    }, ["walk", "shoot"]),
    lancer: createUnit("Lancer", 150, {
      ...BASE_STATS.MELEE,
      movementSpeed: 80,
      armor: 50,
      range: 100,
      size: "medium",
      chargeBonus: 0
    }, ["charge", "thrust"])
  },
  orc: {
    melee: createUnit("Berserker", 100, {
      ...BASE_STATS.MELEE,
      movementSpeed: 45
    }, ["walk", "rageStrike", "bloodFrenzy"]),
    ranged: createUnit("Shaman", 130, {
      ...BASE_STATS.RANGED,
      protection: 30,
      range: 200
    }, ["walk", "lightningBolt", "chainLightning"])
  },
  elf: {
    melee: createUnit("Bladedancer", 120, {
      ...BASE_STATS.MELEE,
      movementSpeed: 50,
      health: 110,
      baseHealth: 110
    }, ["walk", "swiftStrike", "naturesFury"]),
    ranged: createUnit("Ranger", 110, {
      ...BASE_STATS.RANGED,
      range: 300
    }, ["walk", "preciseShot", "poisonArrow"]),
    swampMonster: createUnit("Swamp Monster", 150, {
      movementSpeed: 35,
      baseHealth: 180,
      health: 180,
      armor: 30,
      protection: 25,
      range: 80,
      size: "medium"
    }, ["walk", "clawAttack", "tailSwipe"])
  }
};

export { ACTION_DURATIONS };