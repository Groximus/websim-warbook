import { GameState } from './gameState.js';
import { Battle } from './battle.js';
import { UNITS } from './units.js';

const gameState = new GameState();
let battle = null;

// Faction selection
const factionSelect = document.getElementById('faction-select');
const recruitPhase = document.getElementById('recruit-phase');
const battlePhase = document.getElementById('battle-phase');

factionSelect.querySelectorAll('button').forEach(button => {
  button.addEventListener('click', () => {
    const faction = button.dataset.faction;
    gameState.setPlayerFaction(faction);
    factionSelect.classList.add('hidden');
    recruitPhase.classList.remove('hidden');
    setupRecruitmentPhase();
  });
});

function setupRecruitmentPhase() {
  const goldDisplay = document.getElementById('gold');
  const recruitmentOptions = document.getElementById('recruitment-options');
  
  function updateDisplay() {
    goldDisplay.textContent = gameState.playerGold;
    recruitmentOptions.innerHTML = '';
    
    const faction = UNITS[gameState.playerFaction];
    Object.entries(faction).forEach(([type, unit]) => {
      const card = document.createElement('div');
      card.className = 'recruitment-card';
      card.innerHTML = `
        <h3>${unit.name}</h3>
        <p>Cost: ${unit.cost} gold</p>
        <button ${gameState.playerGold < unit.cost ? 'disabled' : ''}>
          Recruit
        </button>
      `;
      
      card.querySelector('button').addEventListener('click', () => {
        if (gameState.recruitUnit(unit)) {
          updateDisplay();
        }
      });
      
      recruitmentOptions.appendChild(card);
    });
  }
  
  updateDisplay();
  
  // AI recruitment
  document.getElementById('start-battle').addEventListener('click', () => {
    // AI recruits units
    const aiFaction = UNITS[gameState.aiFaction];
    while (gameState.aiGold >= 100) {
      const unitTypes = Object.values(aiFaction);
      const randomUnit = unitTypes[Math.floor(Math.random() * unitTypes.length)];
      gameState.recruitUnit(randomUnit, true);
    }
    
    recruitPhase.classList.add('hidden');
    battlePhase.classList.remove('hidden');
    
    const canvas = document.getElementById('battlefield');
    battle = new Battle(canvas, gameState);
    battle.start();
  });
}