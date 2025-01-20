export class Database {
  constructor() {
    // Initialize WebSocket connection
    this.room = new WebsimSocket();
    this.subscribers = new Set();
  }

  // Save army data for current user
  async saveArmy(army, gold) {
    const armyData = await this.room.collection('army').create({
      units: army.map(unit => ({
        name: unit.name,
        cost: unit.cost
      })),
      gold: gold,
      timestamp: new Date().toISOString()
    });
    return armyData;
  }

  // Get army for current user 
  async loadArmy() {
    const armies = await this.room.collection('army')
      .filter({ username: this.room.party.client.username })
      .getList();
    
    // Return most recent army if exists
    if (armies && armies.length > 0) {
      return armies[0];
    }
    return null;
  }

  // Subscribe to changes in army data
  subscribeToArmies(callback) {
    this.subscribers.add(callback);
    this.room.collection('army').subscribe(armies => {
      const armyData = armies.map(army => ({
        username: army.username,
        units: army.units,
        gold: army.gold,
        timestamp: army.timestamp
      }));
      callback(armyData);
    });
  }

  unsubscribeFromArmies(callback) {
    this.subscribers.delete(callback);
  }
}