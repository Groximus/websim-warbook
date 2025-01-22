import { eventSystem, EVENTS } from '../events.js';

export class GameState {
  constructor() {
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

  setAIArmy(army) {
    this.aiUnits = army.map(unit => this.cloneUnit(unit));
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
        eventSystem.emit(EVENTS.GOLD_CHANGED, { 
          gold: this.playerGold,
          delta: -cost
        });
      }

      units.push(this.cloneUnit(unitType));
      return true;
    }
    return false;
  }

  cloneUnit(unit) {
    return {
      ...unit,
      stats: {
        ...unit.stats,
        possibleActions: unit.stats.possibleActions.map(action => ({...action}))
      }
    };
  }

  prepareSpawnQueues() {
    this.spawnQueue.player = this.playerUnits.map(unit => this.cloneUnit(unit));
    this.spawnQueue.ai = this.aiUnits.map(unit => this.cloneUnit(unit));
  }
}