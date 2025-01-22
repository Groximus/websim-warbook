import { eventSystem, EVENTS } from './events.js';
import { UNITS } from './units.js';

export class ArmyManager {
  constructor(room) {
    this.room = room;
    this.armies = [];
    this.setupSubscriptions();
  }

  setupSubscriptions() {
    this.room.collection('army').subscribe(this.handleArmyUpdate.bind(this));
  }

  handleArmyUpdate(updatedArmies) {
    this.armies = updatedArmies;
    eventSystem.emit(EVENTS.ARMY_UPDATED, { armies: this.armies });
  }

  getUnitDefinition(unitName) {
    for (const faction of Object.values(UNITS)) {
      for (const unit of Object.values(faction)) {
        if (unit.name === unitName) return unit;
      }
    }
    return null;
  }

  calculateTotalGold(army) {
    if (!army?.army) return 0;
    
    const unitCost = Object.entries(army.army).reduce((total, [unitName, count]) => {
      const unit = this.getUnitDefinition(unitName);
      return total + (unit?.cost || 0) * count;
    }, 0);

    return unitCost + (army.gold || 0);
  }

  async saveArmy(gameState, silent = false) {
    try {
      const armyComposition = this.composeArmy(gameState.playerUnits);
      const totalGold = gameState.playerGold + this.calculateUnitsCost(gameState.playerUnits);
      
      const ownArmy = this.armies.find(a => a.username === this.room.party.client.username);
      
      if (ownArmy) {
        await this.updateExistingArmy(ownArmy.id, gameState.playerGold, armyComposition, totalGold);
      } else {
        await this.createNewArmy(gameState.playerGold, armyComposition, totalGold);
      }

      if (!silent) alert('Army saved successfully!');
    } catch (error) {
      console.error('Error saving army:', error);
      if (!silent) alert('Failed to save army.');
    }
  }

  composeArmy(units) {
    return units.reduce((composition, unit) => {
      composition[unit.name] = (composition[unit.name] || 0) + 1;
      return composition;
    }, {});
  }

  calculateUnitsCost(units) {
    return units.reduce((total, unit) => total + (unit.cost || 0), 0);
  }

  async updateExistingArmy(id, gold, army, totalGold) {
    await this.room.collection('army').update(id, {
      gold,
      army,
      totalGold
    });
  }

  async createNewArmy(gold, army, totalGold) {
    await this.room.collection('army').create({
      username: this.room.party.client.username,
      gold,
      army,
      totalGold
    });
  }

  loadArmy(army, gameState) {
    gameState.playerUnits = [];
    
    Object.entries(army.army).forEach(([unitName, count]) => {
      const unitDefinition = this.getUnitDefinition(unitName);
      if (!unitDefinition) {
        console.error(`Unit definition not found: ${unitName}`);
        return;
      }

      for (let i = 0; i < count; i++) {
        gameState.playerUnits.push(this.createUnitInstance(unitDefinition));
      }
    });

    gameState.playerGold = army.gold;
    eventSystem.emit(EVENTS.ARMY_UPDATED, { type: 'army_loaded' });
  }

  createUnitInstance(unitDefinition) {
    return {
      ...unitDefinition,
      stats: {
        ...unitDefinition.stats,
        possibleActions: unitDefinition.stats.possibleActions.map(action => ({...action}))
      }
    };
  }
}