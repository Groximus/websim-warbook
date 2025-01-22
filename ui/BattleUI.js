import { eventSystem, EVENTS } from '../events.js';

export class BattleUI {
  constructor() {
    this.phases = {
      main: document.getElementById('main-menu'),
      recruit: document.getElementById('recruit-phase'),
      enemySelect: document.getElementById('enemy-select'),
      battle: document.getElementById('battle-phase'),
      onlineBattle: document.getElementById('online-battle-select')
    };
    
    this.title = document.querySelector('.main-title');
    this.setupEventListeners();
  }

  setupEventListeners() {
    // Phase transitions
    document.getElementById('battle-button').addEventListener('click', 
      () => this.transitionTo('enemySelect'));
      
    document.getElementById('army-builder-button').addEventListener('click', 
      () => {
        this.transitionTo('recruit');
        // Remove glow effect
        document.getElementById('army-builder-button').style.animation = 'none';
      });
      
    document.getElementById('online-battle-button').addEventListener('click', 
      () => this.transitionTo('onlineBattle'));

    // Back buttons
    document.getElementById('back-to-menu').addEventListener('click', 
      () => this.transitionTo('main'));

    // Battle end handler
    eventSystem.on(EVENTS.BATTLE_ENDED, () => this.transitionTo('main'));
  }

  transitionTo(phase) {
    // Hide all phases
    Object.values(this.phases).forEach(element => 
      element.classList.add('hidden'));

    // Show target phase
    this.phases[phase].classList.remove('hidden');

    // Handle title visibility
    this.title.classList.toggle('hidden', phase === 'battle');

    // Emit phase change event
    eventSystem.emit('phaseChanged', { phase });
  }

  updateToolbars(gameState) {
    const toolbars = document.querySelectorAll('.army-toolbar');
    toolbars.forEach(toolbar => this.updateToolbar(toolbar, gameState));
  }

  updateToolbar(toolbar, gameState) {
    toolbar.innerHTML = '';

    const unitCounts = gameState.playerUnits.reduce((counts, unit) => {
      counts[unit.name] = (counts[unit.name] || 0) + 1;
      return counts;
    }, {});

    Object.entries(unitCounts).forEach(([unitName, count]) => {
      const unitDiv = document.createElement('div');
      unitDiv.className = 'army-unit';
      
      const img = document.createElement('img');
      img.src = this.getUnitSprite(unitName);
      
      const countSpan = document.createElement('span');
      countSpan.textContent = `x${count}`;
      
      unitDiv.appendChild(img);
      unitDiv.appendChild(countSpan);
      toolbar.appendChild(unitDiv);
    });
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
}