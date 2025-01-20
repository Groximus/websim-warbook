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
      // Ensure all required fields are present and valid
      const armyData = armies
        .filter(army => army && army.units && Array.isArray(army.units))
        .map(army => ({
          username: army.username || 'Unknown User',
          units: army.units.map(unit => ({
            name: unit.name || 'Unknown Unit',
            cost: unit.cost || 0
          })),
          gold: army.gold || 0,
          timestamp: army.timestamp || new Date().toISOString()
        }));
      callback(armyData);
    });
  }

  unsubscribeFromArmies(callback) {
    this.subscribers.delete(callback);
  }
}