export const UNITS = {
  human: {
    melee: {
      name: "Knight",
      cost: 100,
      stats: {
        movementSpeed: 40,
        health: 150,
        baseHealth: 150,
        armor: 40,
        protection: 20,
        range: 50,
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
        movementSpeed: 35,
        health: 100,
        baseHealth: 100,
        armor: 20,
        protection: 10,
        range: 250,
        size: "small",
        possibleActions: [
          { name: "Walk", chance: 100 },
          { name: "Shoot", chance: 100, damage: 30, type: "physical" }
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
        range: 100,
        size: "medium",
        chargeBonus: 0,
        possibleActions: [
          { name: "Charge", chance: 100 },
          { name: "Thrust", chance: 100, damage: 30, type: "physical" }
        ]
      }
    }
  },
  orc: {
    melee: {
      name: "Berserker",
      cost: 100,
      stats: {
        movementSpeed: 45,
        health: 140,
        baseHealth: 140,
        armor: 30,
        protection: 10,
        range: 50,
        size: "small",
        possibleActions: [
          { name: "Walk", chance: 100 },
          { name: "Rage Strike", chance: 60, damage: 35, type: "physical" },
          { name: "Blood Frenzy", chance: 40, damage: 45, type: "physical" }
        ]
      }
    },
    ranged: {
      name: "Shaman",
      cost: 130,
      stats: {
        movementSpeed: 30,
        health: 90,
        baseHealth: 90,
        armor: 10,
        protection: 30,
        range: 200,
        size: "small",
        possibleActions: [
          { name: "Walk", chance: 100 },
          { name: "Lightning Bolt", chance: 70, damage: 25, type: "magical" },
          { name: "Chain Lightning", chance: 30, damage: 20, type: "magical", chainDamage: true }
        ]
      }
    }
  },
  elf: {
    melee: {
      name: "Bladedancer",
      cost: 120,
      stats: {
        movementSpeed: 50,
        health: 110,
        baseHealth: 110,
        armor: 25,
        protection: 15,
        range: 50,
        size: "small",
        possibleActions: [
          { name: "Walk", chance: 100 },
          { name: "Swift Strike", chance: 60, damage: 20, type: "physical" },
          { name: "Nature's Fury", chance: 40, damage: 30, type: "magical" }
        ]
      }
    },
    ranged: {
      name: "Ranger",
      cost: 110,
      stats: {
        movementSpeed: 40,
        health: 100,
        baseHealth: 100,
        armor: 15,
        protection: 15,
        range: 300,
        size: "small",
        possibleActions: [
          { name: "Walk", chance: 100 },
          { name: "Precise Shot", chance: 70, damage: 25, type: "physical" },
          { name: "Poison Arrow", chance: 30, damage: 15, type: "physical", effect: "poison" }
        ]
      }
    },
    swampMonster: {
      name: "Swamp Monster",
      cost: 150,
      stats: {
        movementSpeed: 35,
        health: 180,
        baseHealth: 180,
        armor: 30,
        protection: 25,
        range: 80,
        size: "medium",
        possibleActions: [
          { name: "Walk", chance: 100 },
          { name: "Claw Attack", chance: 60, damage: 35, type: "physical" },
          { name: "Tail Swipe", chance: 40, damage: 25, type: "physical", areaEffect: true }
        ]
      }
    }
  }
};