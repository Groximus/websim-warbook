export const UNITS = {
  human: {
    melee: {
      ...UNITS.human.melee
    },
    ranged: {
      ...UNITS.human.ranged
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
    ...UNITS.orc
  },
  elf: {
    ...UNITS.elf
  }
};