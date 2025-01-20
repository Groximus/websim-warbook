export class Database {
  constructor() {
    // Initialize WebSocket connection
    this.room = new WebsimSocket();
    this.subscribers = new Set();
  }

  // Save army data for current user - will overwrite existing save
  async saveArmy(army, gold) {
    // Get existing army first 
    const armies = await this.room.collection('army')
      .filter({ username: this.room.party.client.username })
      .getList();

    if (armies && armies.length > 0) {
      // Update existing army
      const existing = armies[0];
      await this.room.collection('army').update(existing.id, {
        units: army.map(unit => ({
          name: unit.name,
          cost: unit.cost
        })),
        gold: gold,
        timestamp: new Date().toISOString()
      });
      return existing;
    } else {
      // Create new army if none exists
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
  }

  // Get army for current user - returns most recent (should only be one)
  async loadArmy() {
    const armies = await this.room.collection('army')
      .filter({ username: this.room.party.client.username })
      .getList();
    
    // Return army if exists
    if (armies && armies.length > 0) {
      return armies[0];
    }
    return null;
  }

  // Load specific army data
  async loadSpecificArmy(username) {
    const armies = await this.room.collection('army')
      .filter({ username })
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
      // Process armies, grouping by username and keeping only most recent per user
      const latestArmies = new Map();
      
      armies.forEach(army => {
        if (!army || !army.units || !Array.isArray(army.units)) return;
        
        const username = army.username || 'Unknown User';
        const currentArmy = latestArmies.get(username);
        
        // If no army stored yet for this user, or if this army is more recent
        if (!currentArmy || (army.timestamp > currentArmy.timestamp)) {
          latestArmies.set(username, {
            username,
            units: army.units.map(unit => ({
              name: unit.name || 'Unknown Unit',
              cost: unit.cost || 0
            })),
            gold: army.gold || 0,
            timestamp: army.timestamp || new Date().toISOString()
          });
        }
      });

      // Convert Map to Array and invoke callback
      callback(Array.from(latestArmies.values()));
    });
  }

  unsubscribeFromArmies(callback) {
    this.subscribers.delete(callback);
  }
}