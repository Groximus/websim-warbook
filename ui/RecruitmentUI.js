import { eventSystem, EVENTS } from '../events.js';
import { UNITS } from '../units.js';

export class RecruitmentUI {
  constructor(gameState) {
    this.gameState = gameState;
    this.recruitmentOptions = document.getElementById('recruitment-options');
    this.tooltip = null;
    
    this.setupEventListeners();
  }

  setupEventListeners() {
    eventSystem.on(EVENTS.GOLD_CHANGED, () => this.updateDisplay());
    eventSystem.on(EVENTS.ARMY_UPDATED, () => this.updateDisplay());
  }

  updateDisplay() {
    if (!this.recruitmentOptions) return;

    this.recruitmentOptions.innerHTML = '';
    const availableUnits = Object.values(UNITS)
      .flatMap(faction => Object.values(faction));

    availableUnits.forEach(unit => {
      const currentCount = this.gameState.playerUnits
        .filter(u => u.name === unit.name).length;

      const card = this.createUnitCard(unit, currentCount);
      this.recruitmentOptions.appendChild(card);
    });
  }

  createUnitCard(unit, currentCount) {
    const card = document.createElement('div');
    card.className = 'recruitment-card';
    
    card.innerHTML = `
      <h3>${unit.name}</h3>
      <img src="${this.getUnitSprite(unit.name)}" width="64" height="64">
      <p>Cost: ${unit.cost} gold</p>
      <div class="recruitment-buttons">
        <button class="minus-button ${this.shouldGlow(unit.name, currentCount)}" 
                ${currentCount === 0 ? 'disabled' : ''}>-</button>
        <span class="unit-count">${currentCount}</span>
        <button class="plus-button" 
                ${this.gameState.playerGold < unit.cost ? 'disabled' : ''}>+</button>
      </div>
    `;

    this.setupCardListeners(card, unit, currentCount);
    return card;
  }

  shouldGlow(unitName, count) {
    return unitName === 'Knight' && count === 10 ? 'glowing' : '';
  }

  setupCardListeners(card, unit, currentCount) {
    const unitImage = card.querySelector('img');
    unitImage.addEventListener('mousemove', (e) => this.showTooltip(e, unit));
    unitImage.addEventListener('mouseleave', () => this.hideTooltip());

    const minusButton = card.querySelector('.minus-button');
    minusButton.addEventListener('click', () => {
      if (unit.name === 'Knight' && currentCount === 10) {
        minusButton.classList.remove('glowing');
      }
      this.removeUnit(unit);
    });

    card.querySelector('.plus-button').addEventListener('click', () => {
      this.addUnit(unit);
    });
  }

  addUnit(unit) {
    if (this.gameState.recruitUnit(unit)) {
      eventSystem.emit(EVENTS.ARMY_UPDATED, { type: 'unit_added', unit });
    }
  }

  removeUnit(unit) {
    const unitIndex = this.gameState.playerUnits.findIndex(u => u.name === unit.name);
    if (unitIndex !== -1) {
      this.gameState.playerUnits.splice(unitIndex, 1);
      this.gameState.playerGold += unit.cost;
      eventSystem.emit(EVENTS.ARMY_UPDATED, { type: 'unit_removed', unit });
    }
  }

  getUnitSprite(unitName) {
    const spriteMap = {
      'Knight': 'swordman.webp',
      'Crossbowman': 'crossbowman.webp',
      'Ranger': 'elfarcher.webp',
      'Bladedancer': 'bladedancer.webp',
      'Berserker': 'orcwarrior.webp',
      'Shaman': 'orcshaman.webp',
      'Lancer': 'Lancer.webp',
      'Swamp Monster': 'swampmonster.webp',
      'Beast Slayer': 'beastslayer.webp',
    };
    return spriteMap[unitName];
  }

  showTooltip(event, unit) {
    if (!this.tooltip) {
      this.tooltip = document.createElement('div');
      this.tooltip.className = 'unit-tooltip';
      document.body.appendChild(this.tooltip);
    }
    this.tooltip.textContent = this.getUnitStatsText(unit);

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const tooltipRect = this.tooltip.getBoundingClientRect();

    let left = event.pageX + 10;
    let top = event.pageY + 10;

    if (left + tooltipRect.width > viewportWidth) {
      left = event.pageX - tooltipRect.width - 10;
    }
    if (top + tooltipRect.height > viewportHeight) {
      top = event.pageY - tooltipRect.height - 10;
    }

    left = Math.max(10, left);
    top = Math.max(10, top);

    this.tooltip.style.left = `${left}px`;
    this.tooltip.style.top = `${top}px`;
    this.tooltip.style.display = 'block';
  }

  hideTooltip() {
    if (this.tooltip) {
      this.tooltip.style.display = 'none';
    }
  }

  getUnitStatsText(unit) {
    const stats = unit.stats;

    let statsText = `${unit.name}
Level: ${unit.level}
Size: ${stats.size}
Movement Speed: ${stats.movementSpeed}
Health: ${stats.baseHealth}
Armor: ${stats.armor}
Magic Protection: ${stats.protection}
Attack Range: ${stats.range}

Actions:`;

    statsText += stats.possibleActions.map(action => {
      if (action.name === 'Walk') return '';

      let text = `\n\n${action.name} (${action.chance}% chance)`;
      if (action.duration) text += `\n  Duration: ${action.duration}s`;
      if (action.damage) text += `\n  Damage: ${action.damage}`;
      if (action.type) text += `\n  Type: ${action.type}`;
      if (action.effect) text += `\n  Effect: ${action.effect}`;
      if (action.chainDamage) text += `\n  Chains to nearby targets`;
      if (action.areaEffect) text += `\n  AOE attack: Hits all enemies in range`;

      if (action.name === "Huge Sword") {
        text += `\n  Bonus damage:\n    +50% vs medium units\n    +100% vs big units`;
      }

      if (unit.name === 'Lancer' && action.name === 'Charge') {
        text += `\n  Movement increases next attack damage up to 200%`;
      }

      if (unit.name === 'Bladedancer' && action.name === 'Flank') {
        text += `\n  Teleports to the farthest enemy`;
        text += `\n  Charges: ${unit.actionCharges ? unit.actionCharges['Flank'] || 0 : 0}`;
      }

      return text;
    }).filter(text => text).join('');

    return statsText;
  }
}