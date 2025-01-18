import { GameState } from './gameState.js';
import { Battle } from './battle.js';
import { UNITS } from './units.js';

// Sprite mapping configuration
const SPRITE_CONFIG = {
  unitSprites: {
    Knight: { idle: 'swordman.webp', attack: 'swordman-attack.webp', shield: 'swordman-shield.webp' },
    Crossbowman: { idle: 'crossbowman.webp', attack: 'crossbowman-attack.webp' },
    Ranger: { idle: 'elfarcher.webp', attack: 'elfarcher-attack.webp' },
    Bladedancer: { idle: 'bladedancer.webp', attack: 'bladedancer-attack.webp' },
    Berserker: { idle: 'orcwarrior.webp', attack: 'orcwarrior-attack.webp' },
    Shaman: { idle: 'orcshaman.webp', attack: 'orcshaman-attack.webp' },
    Lancer: { idle: 'Lancer.webp', attack: 'Lancer-attack.webp' },
    'Swamp Monster': { idle: 'swampmonster.webp', attack: 'swampmonster-attack.webp' }
  }
};

class GameUI {
  constructor() {
    this.gameState = new GameState();
    this.battle = null;
    this.setupEventListeners();
  }

  setupEventListeners() {
    // Faction selection
    document.querySelectorAll('#faction-select button').forEach(button => {
      button.addEventListener('click', () => this.handleFactionSelect(button.dataset.faction));
    });

    // Start battle button
    document.getElementById('start-battle').addEventListener('click', () => this.startBattle());
  }

  handleFactionSelect(faction) {
    this.gameState.setPlayerFaction(faction);
    this.showPhase('recruit');
    this.setupRecruitmentPhase();
  }

  showPhase(phase) {
    const phases = ['faction-select', 'recruit-phase', 'enemy-select', 'battle-phase'];
    phases.forEach(p => document.getElementById(p).classList.toggle('hidden', p !== `${phase}${phase === 'faction' ? '-select' : '-phase'}`));
  }

  updateArmyDisplay(phase = 'recruit') {
    const toolbar = document.getElementById(`player-army-toolbar${phase === 'recruit' ? '' : '-enemy-phase'}`);
    const unitCounts = this.gameState.playerUnits.reduce((acc, unit) => {
      acc[unit.name] = (acc[unit.name] || 0) + 1;
      return acc;
    }, {});

    toolbar.innerHTML = Object.entries(unitCounts)
      .map(([name, count]) => `
        <div class="army-unit">
          <img src="${SPRITE_CONFIG.unitSprites[name].idle}">
          <span>x${count}</span>
        </div>
      `).join('');
  }

  setupRecruitmentPhase() {
    const goldDisplay = document.getElementById('gold');
    const recruitmentOptions = document.getElementById('recruitment-options');
    
    const updateDisplay = () => {
      goldDisplay.textContent = this.gameState.playerGold;
      
      const availableUnits = this.gameState.playerFaction === 'all' 
        ? Object.values(UNITS).flatMap(faction => Object.values(faction))
        : Object.values(UNITS[this.gameState.playerFaction]);

      recruitmentOptions.innerHTML = availableUnits
        .map(unit => `
          <div class="recruitment-card">
            <h3>${unit.name}</h3>
            <img src="${SPRITE_CONFIG.unitSprites[unit.name].idle}" width="64" height="64" 
                 data-unit='${JSON.stringify(unit)}'>
            <p>Cost: ${unit.cost} gold</p>
            <button ${this.gameState.playerGold < unit.cost ? 'disabled' : ''}>
              Recruit
            </button>
          </div>
        `).join('');

      this.updateArmyDisplay('recruit');
    };

    // Event delegation for recruitment cards
    recruitmentOptions.addEventListener('click', e => {
      const button = e.target.closest('button');
      const img = e.target.closest('img');
      
      if (button) {
        const unit = JSON.parse(button.closest('.recruitment-card').querySelector('img').dataset.unit);
        if (this.gameState.recruitUnit(unit)) {
          updateDisplay();
        }
      }
    });

    updateDisplay();
  }

  startBattle() {
    this.showPhase('enemy');
    this.setupEnemySelection();
  }

  setupEnemySelection() {
    const enemyArmies = document.querySelector('.enemy-armies');
    this.updateArmyDisplay('enemy');

    // Generate 3 random armies
    const allFactions = ['human', 'orc', 'elf'];
    const armies = Array(3).fill().map(() => {
      const faction = allFactions[Math.floor(Math.random() * allFactions.length)];
      return { faction, units: this.generateAIArmy(faction) };
    });

    enemyArmies.innerHTML = armies.map(({ faction, units }) => {
      const unitCounts = units.reduce((acc, unit) => {
        acc[unit.name] = (acc[unit.name] || 0) + 1;
        return acc;
      }, {});

      return `
        <div class="enemy-army">
          ${Object.entries(unitCounts).map(([name, count]) => `
            <div class="unit-count">
              <img src="${SPRITE_CONFIG.unitSprites[name].idle}" data-unit='${JSON.stringify(units.find(u => u.name === name))}'>
              <span>x${count}</span>
            </div>
          `).join('')}
          <button data-faction="${faction}" data-units='${JSON.stringify(units)}'>Battle</button>
        </div>
      `;
    }).join('');

    // Event delegation for battle selection
    enemyArmies.addEventListener('click', e => {
      const button = e.target.closest('button');
      if (button) {
        const { faction, units } = button.dataset;
        this.gameState.setAIFaction(faction);
        this.gameState.setAIArmy(JSON.parse(units));
        this.showPhase('battle');
        
        const canvas = document.getElementById('battlefield');
        this.battle = new Battle(canvas, this.gameState);
        this.battle.start();
      }
    });
  }

  generateAIArmy(faction) {
    const army = [];
    let gold = 1100;
    const factionUnits = Object.values(UNITS[faction]);
    
    while (gold >= 100) {
      const unit = factionUnits[Math.floor(Math.random() * factionUnits.length)];
      if (gold >= unit.cost) {
        army.push(unit);
        gold -= unit.cost;
      } else break;
    }
    
    return army;
  }
}

// Initialize game
new GameUI();