export class GameState {
  constructor() {
    this.playerFaction = null;
    this.aiFaction = null;
    this.playerGold = 1000;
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
  }

  setPlayerFaction(faction) {
    this.playerFaction = faction;
  }

  setAIFaction(faction) {
    this.aiFaction = faction;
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