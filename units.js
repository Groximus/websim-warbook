export const UNITS = {
  human: {
    melee: {
      ...UNITS.human.melee
    },
    ranged: {
      ...UNITS.human.ranged
    },
    cavalry: {
      name: "Lancer",
      cost: 150,
      stats: {
        movementSpeed: 90,
        health: 140,
        baseHealth: 140,
        armor: 50,
        protection: 15,
        range: 90,
        size: "medium",
        possibleActions: [
          { name: "Charge", chance: 100 },
          { name: "Thrust", chance: 100, damage: 30, type: "physical" }
        ]
      }
    }
  },
  ...UNITS.orc,
  ...UNITS.elf
};