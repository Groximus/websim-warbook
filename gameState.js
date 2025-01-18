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
    // Allow AI to pick any faction including player's faction
    const allFactions = ['human', 'orc', 'elf'];
    this.aiFaction = allFactions[Math.floor(Math.random() * allFactions.length)];
  }

  recruitUnit(unitType, isAI = false) {
    const faction = isAI ? this.aiFaction : this.playerFaction;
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
          possibleActions: unitType.stats.possibleActions.map(action => ({...action}))
        }
      };
      units.push(newUnit);
      return true;
    }
    return false;
  }

  prepareSpawnQueues() {
    this.spawnQueue.player = [...this.playerUnits];
    this.spawnQueue.ai = [...this.aiUnits];
  }
}