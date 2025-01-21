const ABILITIES = {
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

const createUnit = (name, cost, stats, abilities, level = 1, passiveAbilities = []) => ({
  name,
  cost,
  level,
  stats: {
    ...stats,
    possibleActions: abilities.map(ability => ({ ...ABILITIES[ability] }))
  },
  passiveAbilities: passiveAbilities.map(ability => ({ ...ability }))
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
    }, ["walk", "slash", "shieldBash"]),

    ranged: createUnit("Crossbowman", 120, {
      movementSpeed: 35,
      baseHealth: 100,
      health: 100,
      armor: 20,
      protection: 10,
      range: 250,
      size: "small"
    }, ["walk", "shoot"]),

    lancer: createUnit("Lancer", 150, {
      movementSpeed: 80,
      baseHealth: 140,
      health: 140,
      armor: 50,
      protection: 15,
      range: 100,
      size: "medium",
      chargeBonus: 0
    }, ["charge", "thrust"], 2)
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
    }, ["walk", "rageStrike", "bloodFrenzy"]),

    ranged: createUnit("Shaman", 130, {
      movementSpeed: 30,
      baseHealth: 90,
      health: 90,
      armor: 10,
      protection: 30,
      range: 200,
      size: "small"
    }, ["walk", "lightningBolt", "chainLightning"]),

    slayer: createUnit("Beast Slayer", 140, {
      movementSpeed: 40,
      baseHealth: 120,
      health: 120,
      armor: 35,
      protection: 15,
      range: 60,
      size: "small"
    }, ["walk", "hugeSword"], 2)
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
    }, ["walk", "swiftStrike", "naturesFury"], 1, [
      {
        name: "Flank",
        charges: 1,
        description: "When taking damage, teleport behind the farthest enemy. One use per battle."
      }
    ]),

    ranged: createUnit("Ranger", 110, {
      movementSpeed: 40,
      baseHealth: 100,
      health: 100,
      armor: 15,
      protection: 15,
      range: 300,
      size: "small"
    }, ["walk", "preciseShot", "poisonArrow"]),

    swampMonster: createUnit("Swamp Monster", 150, {
      movementSpeed: 35,
      baseHealth: 180,
      health: 180,
      armor: 30,
      protection: 25,
      range: 80,
      size: "medium"
    }, ["walk", "clawAttack", "tailSwipe"], 2)
  }
};