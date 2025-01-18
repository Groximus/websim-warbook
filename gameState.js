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
    const allFactions = ['human', 'orc', 'elf'];
    this.aiFaction = allFactions[Math.floor(Math.random() * allFactions.length)];
  }

  setAIArmy(army) {
    // Deep copy of AI units to ensure each unit has independent stats
    this.aiUnits = army.map(unit => this.deepCopyUnit(unit));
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
      // Create a proper deep copy of the unit
      const newUnit = this.deepCopyUnit(unitType);
      units.push(newUnit);
      return true;
    }
    return false;
  }

  deepCopyUnit(unit) {
    return {
      ...unit,
      stats: {
        ...unit.stats,
        health: unit.stats.health,  // Ensure health is copied
        baseHealth: unit.stats.baseHealth,  // Ensure baseHealth is copied
        movementSpeed: unit.stats.movementSpeed,
        armor: unit.stats.armor,
        protection: unit.stats.protection,
        range: unit.stats.range,
        possibleActions: unit.stats.possibleActions.map(action => ({...action}))
      }
    };
  }

  prepareSpawnQueues() {
    // Create deep copies for spawn queues to ensure each unit is independent
    this.spawnQueue.player = this.playerUnits.map(unit => this.deepCopyUnit(unit));
    this.spawnQueue.ai = this.aiUnits.map(unit => this.deepCopyUnit(unit));
  }
}