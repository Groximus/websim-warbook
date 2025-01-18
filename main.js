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

function getUnitStats(unit) {
  const stats = unit.stats;
  return `${unit.name}
Cost: ${unit.cost} gold
Health: ${stats.baseHealth}
Movement Speed: ${stats.movementSpeed}
Armor: ${stats.armor}
Magic Protection: ${stats.protection}
Attack Range: ${stats.range}

Actions:
${stats.possibleActions.map(action => 
  action.name === "Walk" ? "" :
  `${action.name}:
   Chance: ${action.chance}%
   ${action.damage ? `Damage: ${action.damage}` : ""}
   ${action.type ? `Type: ${action.type}` : ""}
   ${action.effect ? `Effect: ${action.effect}` : ""}
   ${action.chainDamage ? "Can chain to multiple targets" : ""}`
).filter(text => text).join("\n\n")}`;
}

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
    img.className = 'unit-image';
    
    // Add mouseover event for tooltip
    img.addEventListener('mouseover', (e) => {
      const tooltipContent = getUnitStats(
        gameState.playerUnits.find(unit => unit.name === unitName)
      );
      showTooltip(e, tooltipContent);
    });
    
    img.addEventListener('mouseout', hideTooltip);
    
    const countSpan = document.createElement('span');
    countSpan.textContent = `x${count}`;
    
    unitDiv.appendChild(img);
    unitDiv.appendChild(countSpan);
    toolbar.appendChild(unitDiv);
  });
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
      
      const img = document.createElement('img');
      img.src = getUnitSprite(unit.name);
      img.className = 'unit-image';
      img.width = 64;
      img.height = 64;
      
      // Add mouseover event for tooltip
      img.addEventListener('mouseover', (e) => {
        showTooltip(e, getUnitStats(unit));
      });
      
      img.addEventListener('mouseout', hideTooltip);
      
      card.innerHTML = `<h3>${unit.name}</h3>`;
      card.appendChild(img);
      card.innerHTML += `<p>Cost: ${unit.cost} gold</p>`;
      
      const button = document.createElement('button');
      button.textContent = 'Recruit';
      button.disabled = gameState.playerGold < unit.cost;
      button.addEventListener('click', () => {
        if (gameState.recruitUnit(unit)) {
          updateDisplay();
          updatePlayerArmyToolbar('recruit');
        }
      });
      
      card.appendChild(button);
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
      
      const img = document.createElement('img');
      img.src = getUnitSprite(unitName);
      img.className = 'unit-image';
      
      // Add mouseover event for tooltip
      img.addEventListener('mouseover', (e) => {
        showTooltip(e, getUnitStats(army.find(unit => unit.name === unitName)));
      });
      
      img.addEventListener('mouseout', hideTooltip);
      
      unitCount.appendChild(img);
      unitCount.innerHTML += `<span>x${count}</span>`;
      armyDiv.appendChild(unitCount);
    });
    
    const battleButton = document.createElement('button');
    battleButton.textContent = 'Battle';
    battleButton.addEventListener('click', () => {
      gameState.setAIArmy(army, randomFaction);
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

// Add tooltip functions
let currentTooltip = null;

function showTooltip(event, content) {
  if (currentTooltip) {
    document.body.removeChild(currentTooltip);
  }
  
  const tooltip = document.createElement('div');
  tooltip.className = 'tooltip';
  tooltip.textContent = content;
  
  // Position tooltip near cursor
  tooltip.style.left = event.pageX + 10 + 'px';
  tooltip.style.top = event.pageY + 10 + 'px';
  
  // Adjust if tooltip would go off screen
  const rect = tooltip.getBoundingClientRect();
  if (event.pageX + rect.width + 20 > window.innerWidth) {
    tooltip.style.left = event.pageX - rect.width - 10 + 'px';
  }
  if (event.pageY + rect.height + 20 > window.innerHeight) {
    tooltip.style.top = event.pageY - rect.height - 10 + 'px';
  }
  
  document.body.appendChild(tooltip);
  currentTooltip = tooltip;
}

function hideTooltip() {
  if (currentTooltip) {
    document.body.removeChild(currentTooltip);
    currentTooltip = null;
  }
}