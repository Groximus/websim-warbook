import { GameState } from './gameState.js';
import { Battle } from './battle.js';
import { UNITS } from './units.js';

let gameState = null;
let battle = null;
const room = new WebsimSocket();

// Initialize game state after connecting
async function initializeGameState() {
  gameState = new GameState();
  
  try {
    // Try to load saved army data
    const savedArmy = await room.collection('player_army').filter({ 
      username: room.party.client.username 
    }).getList();
    
    if (savedArmy && savedArmy.length > 0) {
      const armyData = savedArmy[0];
      gameState.playerGold = armyData.gold || 1000; // Default to 1000 if not found
      gameState.playerUnits = (armyData.units || []).map(unitData => {
        // Look up the unit template from UNITS
        const template = findUnitTemplate(unitData.name);
        if (template) {
          return { ...template }; // Create a fresh copy of the unit
        }
        return null;
      }).filter(unit => unit !== null); // Remove any null entries
    } else {
      // If no saved army found, create initial record
      await room.collection('player_army').create({
        username: room.party.client.username,
        gold: 1000,
        units: []
      });
    }
  } catch (error) {
    console.error('Error loading army data:', error);
    // Set default values if loading fails
    gameState.playerGold = 1000;
    gameState.playerUnits = [];
  }

  // Update displays
  updateGoldDisplay();
  updatePlayerArmyToolbar('main-menu');
}

// Helper function to find unit template
function findUnitTemplate(unitName) {
  for (const faction of Object.values(UNITS)) {
    for (const unit of Object.values(faction)) {
      if (unit.name === unitName) {
        return unit;
      }
    }
  }
  return null;
}

// Save army data to database
async function saveArmyData() {
  try {
    // Get existing army record
    const savedArmy = await room.collection('player_army').filter({ 
      username: room.party.client.username 
    }).getList();
    
    const armyData = {
      gold: gameState.playerGold,
      units: gameState.playerUnits.map(unit => ({
        name: unit.name
      }))
    };

    if (savedArmy && savedArmy.length > 0) {
      // Update existing record
      await room.collection('player_army').update(savedArmy[0].id, armyData);
    } else {
      // Create new record
      await room.collection('player_army').create({
        ...armyData,
        username: room.party.client.username
      });
    }
    
    return true;
  } catch (error) {
    console.error('Error saving army data:', error);
    return false;
  }
}

// Phase elements
const mainMenu = document.getElementById('main-menu');
const recruitPhase = document.getElementById('recruit-phase');
const enemySelect = document.getElementById('enemy-select');
const battlePhase = document.getElementById('battle-phase');

// Main menu buttons
document.getElementById('battle-button').addEventListener('click', () => {
  mainMenu.classList.add('hidden');
  enemySelect.classList.remove('hidden');
  setupEnemySelection();
});

document.getElementById('army-builder-button').addEventListener('click', () => {
  mainMenu.classList.add('hidden');
  recruitPhase.classList.remove('hidden');
  setupRecruitmentPhase();
});

// Back button in recruitment phase
document.getElementById('back-to-menu').addEventListener('click', () => {
  recruitPhase.classList.add('hidden');
  mainMenu.classList.remove('hidden');
  updatePlayerArmyToolbar('main-menu');
});

function updatePlayerArmyToolbar(phase = 'recruit') {
  const toolbarId = {
    'recruit': 'player-army-toolbar',
    'enemy': 'player-army-toolbar-enemy-phase',
    'main-menu': 'player-army-toolbar-main-menu'
  }[phase];
  
  const toolbar = document.getElementById(toolbarId);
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
    'Knight': 'swordman.webp',
    'Crossbowman': 'crossbowman.webp',
    'Ranger': 'elfarcher.webp',
    'Bladedancer': 'bladedancer.webp',
    'Berserker': 'orcwarrior.webp',
    'Shaman': 'orcshaman.webp',
    'Lancer': 'Lancer.webp',
    'Swamp Monster': 'swampmonster.webp',
    'Beast Slayer': 'beastslayer.webp'
  };
  return spriteMap[unitName];
}

function updateGoldDisplay() {
  const goldDisplay = document.getElementById('global-gold-display');
  if (goldDisplay) {
    goldDisplay.textContent = gameState.playerGold;
  }
}

function setupRecruitmentPhase() {
  const recruitmentOptions = document.getElementById('recruitment-options');
  
  // Add save button
  const saveButton = document.createElement('button');
  saveButton.textContent = 'Save Army';
  saveButton.className = 'save-button';
  saveButton.addEventListener('click', async () => {
    await saveArmyData();
    // Visual feedback
    saveButton.textContent = 'Army Saved!';
    setTimeout(() => {
      saveButton.textContent = 'Save Army';
    }, 2000);
  });
  recruitmentOptions.parentElement.insertBefore(saveButton, recruitmentOptions);

  if (!recruitmentOptions) {
    console.error('Required elements not found');
    return;
  }

  let tooltip = null;
  
  function createTooltip() {
    if (!tooltip) {
      tooltip = document.createElement('div');
      tooltip.className = 'unit-tooltip';
      document.body.appendChild(tooltip);
    }
    return tooltip;
  }

  function getUnitStatsText(unit) {
    const stats = unit.stats;
    // Get action durations from Battle class
    const actionDurations = {
      "Slash": 2.0,
      "Shield Bash": 2.4,
      "Shoot": 1.6,
      "Rage Strike": 1.8,
      "Blood Frenzy": 3.0,
      "Lightning Bolt": 2.2,
      "Chain Lightning": 2.2,
      "Swift Strike": 1.4,
      "Nature's Fury": 2.8,
      "Precise Shot": 1.8,
      "Poison Arrow": 2.4,
      "Huge Sword": 2.0
    };

    // Initial stats text remains the same
    let statsText = `${unit.name}
Level: ${unit.level}
Size: ${stats.size}
Movement Speed: ${stats.movementSpeed}
Health: ${stats.baseHealth}
Armor: ${stats.armor}
Magic Protection: ${stats.protection}
Attack Range: ${stats.range}

Actions:`;

    // Add actions info with special handling for Huge Sword
    statsText += stats.possibleActions.map(action => {
      if (action.name === 'Walk') return '';
      
      let text = `\n\n${action.name} (${action.chance}% chance)`;
      if (actionDurations[action.name]) text += `\n  Duration: ${actionDurations[action.name]}s`;
      if (action.damage) text += `\n  Damage: ${action.damage}`;
      if (action.type) text += `\n  Type: ${action.type}`;
      if (action.effect) text += `\n  Effect: ${action.effect}`;
      if (action.chainDamage) text += `\n  Chains to nearby targets`;
      if (action.areaEffect) text += `\n  AOE attack: Hits all enemies in range`;
      
      // Add special description for Huge Sword
      if (action.name === "Huge Sword") {
        text += `\n  Bonus damage:\n    +50% vs medium units\n    +100% vs big units`;
      }
      
      return text;
    }).filter(text => text).join('');

    return statsText;
  }

  function showTooltip(event, unit) {
    const tooltip = createTooltip();
    tooltip.textContent = getUnitStatsText(unit);

    // Get viewport and tooltip dimensions
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const tooltipRect = tooltip.getBoundingClientRect();

    // Calculate initial position
    let left = event.pageX + 10;
    let top = event.pageY + 10;

    // Adjust position if tooltip would overflow viewport
    if (left + tooltipRect.width > viewportWidth) {
      left = event.pageX - tooltipRect.width - 10;
    }
    if (top + tooltipRect.height > viewportHeight) {
      top = event.pageY - tooltipRect.height - 10;
    }

    // Ensure tooltip doesn't go off the left or top of the viewport
    left = Math.max(10, left);
    top = Math.max(10, top);

    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
    tooltip.style.display = 'block';
  }

  function hideTooltip() {
    if (tooltip) {
      tooltip.style.display = 'none';
    }
  }
  
  function updateDisplay() {
    if (!recruitmentOptions) return;
    
    updateGoldDisplay();
    recruitmentOptions.innerHTML = '';
    
    // Get all units from all factions
    const availableUnits = Object.values(UNITS)
      .flatMap(faction => Object.values(faction));
    
    availableUnits.forEach(unit => {
      // Count how many of this unit type the player has
      const currentCount = gameState.playerUnits.filter(u => u.name === unit.name).length;
      
      const card = document.createElement('div');
      card.className = 'recruitment-card';
      card.innerHTML = `
        <h3>${unit.name}</h3>
        <img src="${getUnitSprite(unit.name)}" width="64" height="64">
        <p>Cost: ${unit.cost} gold</p>
        <div class="recruitment-buttons">
          <button class="minus-button" ${currentCount === 0 ? 'disabled' : ''}>-</button>
          <span class="unit-count">${currentCount}</span>
          <button class="plus-button" ${gameState.playerGold < unit.cost ? 'disabled' : ''}>+</button>
        </div>
      `;
      
      const unitImage = card.querySelector('img');
      unitImage.addEventListener('mousemove', (e) => showTooltip(e, unit));
      unitImage.addEventListener('mouseleave', hideTooltip);
      
      // Add unit button handler
      card.querySelector('.plus-button').addEventListener('click', async () => {
        if (gameState.recruitUnit(unit)) {
          updateDisplay();
          updatePlayerArmyToolbar('recruit');
          await saveArmyData(); // Save after recruiting
        }
      });
      
      // Remove unit button handler
      card.querySelector('.minus-button').addEventListener('click', async () => {
        // Find the index of the first matching unit
        const unitIndex = gameState.playerUnits.findIndex(u => u.name === unit.name);
        if (unitIndex !== -1) {
          // Remove the unit and refund its cost
          gameState.playerUnits.splice(unitIndex, 1);
          gameState.playerGold += unit.cost;
          updateDisplay();
          updatePlayerArmyToolbar('recruit');
          await saveArmyData(); // Save after removing unit
        }
      });
      
      recruitmentOptions.appendChild(card);
    });
  }
  
  updateDisplay();
}

function generateAIArmy() {
  const army = [];
  let gold = 1100;
  
  // Get all available units from all factions
  const allUnits = Object.values(UNITS).flatMap(faction => Object.values(faction));
  
  while (gold >= 100) {
    const randomUnit = allUnits[Math.floor(Math.random() * allUnits.length)];
    if (gold >= randomUnit.cost) {
      army.push(randomUnit);
      gold -= randomUnit.cost;
    } else {
      break;
    }
  }
  
  return army;
}

function setupEnemySelection() {
    const enemyArmies = document.querySelector('.enemy-armies');
    enemyArmies.innerHTML = '';
    updatePlayerArmyToolbar('enemy');
    let tooltip = null;

    function createTooltip() {
      if (!tooltip) {
        tooltip = document.createElement('div');
        tooltip.className = 'unit-tooltip';
        document.body.appendChild(tooltip);
      }
      return tooltip;
    }

    function getUnitStatsText(unit) {
        const stats = unit.stats;
        // Get action durations from Battle class
        const actionDurations = {
            "Slash": 2.0,
            "Shield Bash": 2.4,
            "Shoot": 1.6,
            "Rage Strike": 1.8,
            "Blood Frenzy": 3.0,
            "Lightning Bolt": 2.2,
            "Chain Lightning": 2.2,
            "Swift Strike": 1.4,
            "Nature's Fury": 2.8,
            "Precise Shot": 1.8,
            "Poison Arrow": 2.4,
            "Huge Sword": 2.0
        };

        // Initial stats text remains the same
        let statsText = `${unit.name}
Level: ${unit.level}
Size: ${stats.size}
Movement Speed: ${stats.movementSpeed}
Health: ${stats.baseHealth}
Armor: ${stats.armor}
Magic Protection: ${stats.protection}
Attack Range: ${stats.range}

Actions:`;

        // Add actions info with special handling for Huge Sword
        statsText += stats.possibleActions.map(action => {
            if (action.name === 'Walk') return '';
            
            let text = `\n\n${action.name} (${action.chance}% chance)`;
            if (actionDurations[action.name]) text += `\n  Duration: ${actionDurations[action.name]}s`;
            if (action.damage) text += `\n  Damage: ${action.damage}`;
            if (action.type) text += `\n  Type: ${action.type}`;
            if (action.effect) text += `\n  Effect: ${action.effect}`;
            if (action.chainDamage) text += `\n  Chains to nearby targets`;
            if (action.areaEffect) text += `\n  AOE attack: Hits all enemies in range`;
            
            // Add special description for Huge Sword
            if (action.name === "Huge Sword") {
              text += `\n  Bonus damage:\n    +50% vs medium units\n    +100% vs big units`;
            }
            
            return text;
        }).filter(text => text).join('');

        return statsText;
    }

    function showTooltip(event, unit) {
        const tooltip = createTooltip();
        tooltip.textContent = getUnitStatsText(unit);

        // Get viewport and tooltip dimensions
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        const tooltipRect = tooltip.getBoundingClientRect();

        // Calculate initial position
        let left = event.pageX + 10;
        let top = event.pageY + 10;

        // Adjust position if tooltip would overflow viewport
        if (left + tooltipRect.width > viewportWidth) {
            left = event.pageX - tooltipRect.width - 10;
        }
        if (top + tooltipRect.height > viewportHeight) {
            top = event.pageY - tooltipRect.height - 10;
        }

        // Ensure tooltip doesn't go off the left or top of the viewport
        left = Math.max(10, left);
        top = Math.max(10, top);

        tooltip.style.left = `${left}px`;
        tooltip.style.top = `${top}px`;
        tooltip.style.display = 'block';
    }

    function hideTooltip() {
        if (tooltip) {
            tooltip.style.display = 'none';
        }
    }

    // Generate 3 different AI armies
    const armies = [];
    for (let i = 0; i < 3; i++) {
        // Generate mixed faction army
        const army = generateAIArmy();
        armies.push({ units: army });
        
        const armyDiv = document.createElement('div');
        armyDiv.className = 'enemy-army';
        
        // Count units by type
        const unitCounts = {};
        army.forEach(unit => {
            unitCounts[unit.name] = (unitCounts[unit.name] || 0) + 1;
        });
        
        // Display unit counts with sprites
        Object.entries(unitCounts).forEach(([unitName, count]) => {
            const unitCount = document.createElement('div');
            unitCount.className = 'unit-count';
            const unitData = army.find(u => u.name === unitName);
            
            unitCount.innerHTML = `
                <img src="${getUnitSprite(unitName)}">
                <span>x${count}</span>
            `;

            // Add tooltip functionality
            const unitImage = unitCount.querySelector('img');
            unitImage.addEventListener('mousemove', (e) => showTooltip(e, unitData));
            unitImage.addEventListener('mouseleave', hideTooltip);
            
            armyDiv.appendChild(unitCount);
        });
        
        const battleButton = document.createElement('button');
        battleButton.textContent = 'Battle';
        battleButton.addEventListener('click', () => {
            gameState.setAIArmy(army);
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

// Initialize game when page loads
initializeGameState();