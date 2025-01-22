import { eventSystem, EVENTS } from '../events.js';

export class GoldDisplay {
  constructor() {
    this.display = document.getElementById('global-gold-display');
    this.totalDisplay = document.getElementById('total-gold-display');
    
    this.setupListeners();
  }

  setupListeners() {
    eventSystem.on(EVENTS.GOLD_CHANGED, this.updateDisplay.bind(this));
  }

  updateDisplay({ gold, totalGold }) {
    const currentGold = this.display.textContent;
    const newGold = gold.toString();
    
    if (currentGold !== newGold) {
      this.display.textContent = newGold;
      this.display.classList.remove('gold-value-changed');
      void this.display.offsetWidth;
      this.display.classList.add('gold-value-changed');
    }

    if (this.totalDisplay) {
      this.totalDisplay.textContent = totalGold;
    }
  }
}