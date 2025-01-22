import { eventSystem, EVENTS } from './events.js';

export class NotificationManager {
  constructor() {
    this.history = [];
    this.enabled = false;
    this.container = document.querySelector('.notification-container');
    this.historyPanel = document.querySelector('.notification-history');
    
    setTimeout(() => {
      this.enabled = true;
    }, 30000);

    this.setupListeners();
  }

  setupListeners() {
    document.getElementById('notifications-button').addEventListener('click', () => {
      this.historyPanel.classList.toggle('expanded');
    });
  }

  addNotification(message) {
    if (!this.enabled) return;

    // Add to history
    this.history.unshift({
      message,
      timestamp: new Date().toLocaleString()
    });
    
    if (this.history.length > 30) {
      this.history.pop();
    }

    this.updateHistory();
    this.showNotification(message);

    eventSystem.emit(EVENTS.NOTIFICATION_ADDED, { message });
  }

  showNotification(message) {
    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.textContent = message;

    this.container.appendChild(notification);

    setTimeout(() => notification.remove(), 10000);
  }

  updateHistory() {
    this.historyPanel.innerHTML = this.history
      .map(n => `
        <div class="notification-history-entry">
          <div>${n.message}</div>
          <small>${n.timestamp}</small>
        </div>
      `)
      .join('');
  }
}