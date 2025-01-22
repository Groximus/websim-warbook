// Central event system for game-wide events
export class EventSystem {
  constructor() {
    this.listeners = {};
  }

  on(event, callback) {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event].push(callback);
  }

  emit(event, data) {
    if (this.listeners[event]) {
      this.listeners[event].forEach(callback => callback(data));
    }
  }

  off(event, callback) {
    if (this.listeners[event]) {
      this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
    }
  }
}

export const eventSystem = new EventSystem();

// Define game events
export const EVENTS = {
  GOLD_CHANGED: 'goldChanged',
  ARMY_UPDATED: 'armyUpdated',
  BATTLE_ENDED: 'battleEnded',
  SOCIAL_UPDATED: 'socialUpdated',
  NOTIFICATION_ADDED: 'notificationAdded'
};