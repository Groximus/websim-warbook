export class Database {
  constructor() {
    // Initialize WebSocket connection
    this.room = new WebsimSocket();
    this.subscribers = new Set();
  }

  // Save army data for current user
  async saveArmy(army, gold) {
    // First delete any existing armies for this user
    const existingArmies = await this.room.collection('army')
      .filter({ username: this.room.party.client.username })
      .getList();
    
    for (const existingArmy of existingArmies) {
      await this.room.collection('army').delete(existingArmy.id);
    }

    // Then create new army entry
    const armyData = await this.room.collection('army').create({
      username: this.room.party.client.username,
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

  // Load specific army
  async loadSpecificArmy(username) {
    const armies = await this.room.collection('army')
      .filter({ username: username })
      .getList();
    
    if (armies && armies.length > 0) {
      return armies[0];
    }
    return null;
  }

  // Subscribe to changes in army data
  subscribeToArmies(callback) {
    this.subscribers.add(callback);
    this.room.collection('army').subscribe(armies => {
      // Group armies by username and get only the most recent for each
      const latestArmies = Object.values(armies.reduce((acc, army) => {
        if (!acc[army.username] || new Date(army.timestamp) > new Date(acc[army.username].timestamp)) {
          acc[army.username] = army;
        }
        return acc;
      }, {}));

      const armyData = latestArmies.map(army => ({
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