import { GameState } from './gameState.js';
import { Battle } from './battle.js';
import { UNITS } from './units.js';

const gameState = new GameState();
let battle = null;

// Faction selection
const factionSelect = document.getElementById('faction-select');
const recruitPhase = document.getElementById('recruit-phase');
const enemySelect = document.getElementById('enemy-select');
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

function updatePlayerArmyToolbar(phase = 'recruit') {
  const toolbar = document.getElementById(
    phase === 'recruit' ? 'player-army-toolbar' : 'player-army-toolbar-enemy-phase'
  );
  toolbar.innerHTML = '';

  const unitCounts = {};
  gameState.playerUnits.forEach(unit => {
    unitCounts[unit.name] = (unitCounts[unit.name] || 0) + 1;
  });

  Object.entries(unitCounts).forEach(([unitName, count]) => {
    const unitDiv = document.createElement('div');
    unitDiv.className = 'army-unit';
    
    const img = document.createElement('img');
    img.src = getUnitSprite(unitName);
    
    const countSpan = document.createElement('span');
    countSpan.textContent = `x${count}`;
    
    unitDiv.appendChild(img);
    unitDiv.appendChild(countSpan);
    toolbar.appendChild(unitDiv);
  });
}

function getUnitSprite(unitName) {
  const spriteMap = {
    'Knight': 'swordman.png',
    'Crossbowman': 'crossbowman.png',
    'Ranger': 'elfarcher.png',
    'Bladedancer': 'bladedancer.png',
    'Berserker': 'orcwarrior.png',
    'Shaman': 'orcshaman.png'
  };
  return spriteMap[unitName];
}

function setupRecruitmentPhase() {
  const goldDisplay = document.getElementById('gold');
  const recruitmentOptions = document.getElementById('recruitment-options');
  
  function updateDisplay() {
    goldDisplay.textContent = gameState.playerGold;
    recruitmentOptions.innerHTML = '';
    
    const availableUnits = gameState.playerFaction === 'all' 
      ? Object.values(UNITS).flatMap(faction => Object.values(faction))
      : Object.values(UNITS[gameState.playerFaction]);
    
    availableUnits.forEach(unit => {
      const card = document.createElement('div');
      card.className = 'recruitment-card';
      card.innerHTML = `
        <h3>${unit.name}</h3>
        <img src="${getUnitSprite(unit.name)}" width="64" height="64">
        <p>Cost: ${unit.cost} gold</p>
        <button ${gameState.playerGold < unit.cost ? 'disabled' : ''}>
          Recruit
        </button>
      `;
      
      card.querySelector('button').addEventListener('click', () => {
        if (gameState.recruitUnit(unit)) {
          updateDisplay();
          updatePlayerArmyToolbar('recruit');
        }
      });
      
      recruitmentOptions.appendChild(card);
    });
  }
  
  updateDisplay();
  
  document.getElementById('start-battle').addEventListener('click', () => {
    recruitPhase.classList.add('hidden');
    enemySelect.classList.remove('hidden');
    setupEnemySelection();
  });
}

function setupEnemySelection() {
  const enemyArmies = document.querySelector('.enemy-armies');
  enemyArmies.innerHTML = '';
  updatePlayerArmyToolbar('enemy');

  // Generate 3 different AI armies with random factions
  const armies = [];
  const possibleFactions = ['human', 'orc', 'elf'];
  
  for (let i = 0; i < 3; i++) {
    // Randomly select a faction for each army
    const randomFaction = possibleFactions[Math.floor(Math.random() * possibleFactions.length)];
    const army = generateAIArmy(randomFaction);
    armies.push({ faction: randomFaction, units: army });
    
    const armyDiv = document.createElement('div');
    armyDiv.className = 'enemy-army';
    armyDiv.innerHTML = `<h3>${randomFaction.charAt(0).toUpperCase() + randomFaction.slice(1)} Army</h3>`;
    
    // Count units by type
    const unitCounts = {};
    army.forEach(unit => {
      unitCounts[unit.name] = (unitCounts[unit.name] || 0) + 1;
    });
    
    // Display unit counts with sprites
    Object.entries(unitCounts).forEach(([unitName, count]) => {
      const unitCount = document.createElement('div');
      unitCount.className = 'unit-count';
      unitCount.innerHTML = `
        <img src="${getUnitSprite(unitName)}">
        <span>x${count}</span>
      `;
      armyDiv.appendChild(unitCount);
    });
    
    const battleButton = document.createElement('button');
    battleButton.textContent = 'Battle';
    battleButton.addEventListener('click', () => {
      gameState.setAIArmy(army, randomFaction); // Pass the faction to setAIArmy
      enemySelect.classList.add('hidden');
      battlePhase.classList.remove('hidden');
      
      const canvas = document.getElementById('battlefield');
      battle = new Battle(canvas, gameState);
      battle.start();
    });
    
    armyDiv.appendChild(battleButton);
    enemyArmies.appendChild(armyDiv);
  }
}

function generateAIArmy(faction) {
  const army = [];
  let gold = 1100;
  const availableUnits = faction === 'all' 
    ? Object.values(UNITS).flatMap(faction => Object.values(faction))
    : Object.values(UNITS[faction]);
  
  while (gold >= 100) {
    const randomUnit = availableUnits[Math.floor(Math.random() * availableUnits.length)];
    if (gold >= randomUnit.cost) {
      army.push(randomUnit);
      gold -= randomUnit.cost;
    } else {
      break;
    }
  }
  
  return army;
}