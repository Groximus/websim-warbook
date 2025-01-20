import { GameState } from './gameState.js';
import { Battle } from './battle.js';
import { UNITS } from './units.js';

const room = new WebsimSocket();

const gameState = new GameState();
let battle = null;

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

// Initialize main menu army toolbar
updatePlayerArmyToolbar('main-menu');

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

async function saveArmy() {
  const unitCounts = {};
  gameState.playerUnits.forEach(unit => {
    unitCounts[unit.name] = (unitCounts[unit.name] || 0) + 1;
  });

  const armyData = {
    gold: gameState.playerGold,
    units: unitCounts,
    userId: room.party.client.id  // Include userId for filtering
  };

  // Get existing armies created by this user
  const existingArmies = await room.collection('armies').filter({ userId: room.party.client.id }).getList();

  // Delete existing armies
  for (const army of existingArmies) {
    await room.collection('armies').delete(army.id);
  }

  // Save new army
  await room.collection('armies').create(armyData);
}

function renderUsersList(container) {
  room.collection('armies').subscribe(armies => {
    container.innerHTML = '<h3>Saved Armies</h3>';
    
    armies.forEach(army => {
      const userDiv = document.createElement('div');
      userDiv.className = 'user-army';
      
      let unitsHtml = '';
      Object.entries(army.units).forEach(([unitName, count]) => {
        unitsHtml += `
          <div class="army-unit">
            <img src="${getUnitSprite(unitName)}" width="32" height="32">
            <span>x${count}</span>
          </div>
        `;
      });

      userDiv.innerHTML = `
        <div class="user-header">
          <img src="https://images.websim.ai/avatar/${army.username}" class="user-avatar">
          <span class="username">${army.username}</span>
          <span class="gold">Gold: ${army.gold}</span>
        </div>
        <div class="user-units">
          ${unitsHtml}
        </div>
      `;
      
      container.appendChild(userDiv);
    });
  });
}

function setupRecruitmentPhase() {
  const recruitmentOptions = document.getElementById('recruitment-options');
  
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
      card.querySelector('.plus-button').addEventListener('click', () => {
        if (gameState.recruitUnit(unit)) {
          updateDisplay();
          updatePlayerArmyToolbar('recruit');
        }
      });
      
      // Remove unit button handler
      card.querySelector('.minus-button').addEventListener('click', () => {
        // Find the index of the first matching unit
        const unitIndex = gameState.playerUnits.findIndex(u => u.name === unit.name);
        if (unitIndex !== -1) {
          // Remove the unit and refund its cost
          gameState.playerUnits.splice(unitIndex, 1);
          gameState.playerGold += unit.cost;
          updateDisplay();
          updatePlayerArmyToolbar('recruit');
        }
      });
      
      recruitmentOptions.appendChild(card);
    });
  }
  
  const saveButton = document.createElement('button');
  saveButton.textContent = 'Save Army';
  saveButton.className = 'save-button';
  saveButton.addEventListener('click', saveArmy);
  document.getElementById('recruit-phase').querySelector('.menu-buttons').prepend(saveButton);

  updateDisplay();
}

// Initialize gold display when the game starts
updateGoldDisplay();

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

function initializeUsersLists() {
  const phases = ['main-menu', 'recruit-phase', 'enemy-select', 'battle-phase'];
  
  phases.forEach(phaseId => {
    const usersListContainer = document.createElement('div');
    usersListContainer.className = 'users-list';
    document.getElementById(phaseId).appendChild(usersListContainer);
    renderUsersList(usersListContainer);
  });
}

// Call initialization after DOM is loaded
document.addEventListener('DOMContentLoaded', initializeUsersLists);