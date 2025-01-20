export class GameState {
  constructor() {
    this.playerGold = 0;  
    this.aiGold = 1100;
    this.playerUnits = [];
    this.aiUnits = [];
    this.spawnQueue = {
      player: [],
      ai: []
    };
    this.activeUnits = {
      player: [],
      ai: []
    };

    // Initialize starting army with 10 knights (swordmen)
    const knight = {
      name: "Knight",
      cost: 100,
      level: 1,
      stats: {
        movementSpeed: 40,
        baseHealth: 150,
        health: 150,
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
    };

    // Add 10 knights to starting army
    for (let i = 0; i < 10; i++) {
      this.playerUnits.push({...knight});
    }
  }

  setAIArmy(army) {
    this.aiUnits = army;
  }

  recruitUnit(unitType, isAI = false) {
    const gold = isAI ? this.aiGold : this.playerGold;
    const units = isAI ? this.aiUnits : this.playerUnits;
    const cost = unitType.cost;

    if (gold >= cost) {
      if (isAI) {
        this.aiGold -= cost;
      } else {
        this.playerGold -= cost;
      }
      // Create a deep copy of the unit type and its stats to avoid sharing references
      const newUnit = {
        ...unitType,
        stats: {
          ...unitType.stats,
          // Create new array with copies of each action
          possibleActions: unitType.stats.possibleActions.map(action => ({...action}))
        }
      };
      units.push(newUnit);
      return true;
    }
    return false;
  }

  prepareSpawnQueues() {
    // Create deep copies of units when preparing spawn queues to avoid sharing references
    this.spawnQueue.player = this.playerUnits.map(unit => ({
      ...unit,
      stats: {
        ...unit.stats,
        possibleActions: unit.stats.possibleActions.map(action => ({...action}))
      }
    }));
    
    this.spawnQueue.ai = this.aiUnits.map(unit => ({
      ...unit,
      stats: {
        ...unit.stats,
        possibleActions: unit.stats.possibleActions.map(action => ({...action}))
      }
    }));
  }
}