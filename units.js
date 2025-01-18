export const UNITS = {
  human: {
    melee: {
      name: "Knight",
      cost: 100,
      stats: {
        movementSpeed: 60, 
        health: 150,
        baseHealth: 150,
        armor: 60,
        protection: 20,
        range: 70,
        size: "small",
        possibleActions: [
          { name: "Walk", chance: 100 },
          { name: "Slash", chance: 70, damage: 25, type: "physical" },
          { name: "Shield Bash", chance: 30, damage: 15, type: "physical", effect: "stun" }
        ]
      }
    },
    ranged: {
      name: "Crossbowman",
      cost: 120,
      stats: {
        movementSpeed: 50, 
        health: 100,
        baseHealth: 100,
        armor: 30,
        protection: 10,
        range: 250,
        size: "small",
        possibleActions: [
          { name: "Walk", chance: 100 },
          { name: "Shoot", chance: 80, damage: 35, type: "physical" }
        ]
      }
    },
    lancer: {
      name: "Lancer",
      cost: 150,
      stats: {
        movementSpeed: 80,
        health: 140,
        baseHealth: 140,
        armor: 50,
        protection: 15,
        range: 90,
        size: "medium",
        possibleActions: [
          { name: "Charge", chance: 100 },
          { name: "Thrust", chance: 100, damage: 30, type: "physical" }
        ],
        chargeDamageBonus: 0
      }
    }
  },
  orc: {
    melee: {
      name: "Berserker",
      cost: 100,
      stats: {
        movementSpeed: 70, 
        health: 180,
        baseHealth: 180,
        armor: 40,
        protection: 10,
        range: 75,
        size: "small",
        possibleActions: [
          { name: "Walk", chance: 100 },
          { name: "Rage Strike", chance: 80, damage: 35, type: "physical" },
          { name: "Blood Frenzy", chance: 20, damage: 50, type: "physical" }
        ]
      }
    },
    ranged: {
      name: "Shaman",
      cost: 120,
      stats: {
        movementSpeed: 45, 
        health: 90,
        baseHealth: 90,
        armor: 20,
        protection: 40,
        range: 230,
        size: "small",
        possibleActions: [
          { name: "Walk", chance: 100 },
          { name: "Lightning Bolt", chance: 70, damage: 30, type: "magical" },
          { name: "Chain Lightning", chance: 30, damage: 40, type: "magical", chainDamage: true }
        ]
      }
    }
  },
  elf: {
    melee: {
      name: "Bladedancer",
      cost: 100,
      stats: {
        movementSpeed: 75, 
        health: 120,
        baseHealth: 120,
        armor: 30,
        protection: 30,
        range: 80,
        size: "small",
        possibleActions: [
          { name: "Walk", chance: 100 },
          { name: "Swift Strike", chance: 90, damage: 20, type: "physical" },
          { name: "Nature's Fury", chance: 10, damage: 40, type: "magical" }
        ]
      }
    },
    ranged: {
      name: "Ranger",
      cost: 120,
      stats: {
        movementSpeed: 55, 
        health: 95,
        baseHealth: 95,
        armor: 25,
        protection: 25,
        range: 270,
        size: "small",
        possibleActions: [
          { name: "Walk", chance: 100 },
          { name: "Precise Shot", chance: 75, damage: 40, type: "physical" },
          { name: "Poison Arrow", chance: 25, damage: 20, type: "magical", effect: "poison" }
        ]
      }
    }
  }
};