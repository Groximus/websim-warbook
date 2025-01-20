export class Database {
  constructor() {
    // Initialize WebSocket connection
    this.room = new WebsimSocket();
  }

  // Save army data for current user
  async saveArmy(army, gold) {
    // First, delete any existing army for this user
    const existingArmies = await this.room.collection('army')
      .filter({ username: this.room.party.client.username })
      .getList();
      
    for (const existingArmy of existingArmies) {
      await this.room.collection('army').delete(existingArmy.id);
    }
    
    // Then save the new army
    const armyData = await this.room.collection('army').create({
      units: army,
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
    
    if (armies && armies.length > 0) {
      return armies[0];
    }
    return null;
  }

  // Subscribe to changes in army data
  subscribeToArmies(callback) {
    this.room.collection('army').subscribe(armies => {
      // Group armies by username and only keep most recent for each user
      const latestArmies = Object.values(
        armies.reduce((acc, army) => {
          if (!acc[army.username] || acc[army.username].timestamp < army.timestamp) {
            acc[army.username] = army;
          }
          return acc;
        }, {})
      );
      
      callback(latestArmies);
    });
  }
}