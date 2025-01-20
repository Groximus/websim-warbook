import { GameState } from './gameState.js';
import { Battle } from './battle.js';
import { UNITS } from './units.js';

const gameState = new GameState();
let battle = null;

// Initialize WebsimSocket connection
const room = new WebsimSocket();

// Array to hold armies from the database
const armies = [];

// Subscribe to the 'army' collection to get updates and auto-load user's army
room.collection('army').subscribe((updatedArmies) => {
  armies.length = 0;
  armies.push(...updatedArmies);
  updateArmyList();
  
  // Check if this is the first load (armies array was empty before)
  if (armies.length > 0) {
    // Find the user's army
    const userArmy = armies.find(a => a.username === room.party.client.username);
    if (userArmy) {
      // Load the user's army
      loadArmy(userArmy);
    }
  }
});

let socialData = null;

// Subscribe to social data collection
room.collection('social').subscribe((updatedSocial) => {
  // Find user's social data
  socialData = updatedSocial.find(s => s.username === room.party.client.username);
  if (socialData) {
    updateSocialLists();
  } else {
    // Create initial social data if none exists
    room.collection('social').create({
      followers: [],
      following: []
    }).then(data => {
      socialData = data;
      updateSocialLists();
    });
  }
});

// Phase elements
const mainMenu = document.getElementById('main-menu');
const recruitPhase = document.getElementById('recruit-phase');
const enemySelect = document.getElementById('enemy-select');
const battlePhase = document.getElementById('battle-phase');
const onlineBattleSelect = document.getElementById('online-battle-select');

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

document.getElementById('online-battle-button').addEventListener('click', () => {
  mainMenu.classList.add('hidden');
  onlineBattleSelect.classList.remove('hidden');
  setupOnlineBattleSelection();
});

// Back button in recruitment phase
document.getElementById('back-to-menu').addEventListener('click', () => {
  recruitPhase.classList.add('hidden');
  mainMenu.classList.remove('hidden');
  updatePlayerArmyToolbar('main-menu');
});

// Save Army button in recruitment phase
document.getElementById('save-army-button').addEventListener('click', saveArmy);

function updatePlayerArmyToolbar(phase = 'recruit') {
  const toolbarId = {
    'recruit': 'player-army-toolbar',
    'enemy': 'player-army-toolbar-enemy-phase',
    'main-menu': 'player-army-toolbar-main-menu',
    'battle': 'player-army-toolbar-battle',
    'online': 'player-army-toolbar-online-phase'
  }[phase];
  
  const toolbar = document.getElementById(toolbarId);
  if (!toolbar) return; // Exit if toolbar is not found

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

function getUnitDefinition(unitName) {
  for (const faction of Object.values(UNITS)) {
    for (const unit of Object.values(faction)) {
      if (unit.name === unitName) {
        return unit;
      }
    }
  }
  return null; // Unit not found
}

function updateGoldDisplay() {
  const goldDisplay = document.getElementById('global-gold-display');
  if (goldDisplay) {
    goldDisplay.textContent = gameState.playerGold;
  }

  const totalGoldDisplay = document.getElementById('total-gold-display');
  if (totalGoldDisplay) {
    let unitCost = 0;
    gameState.playerUnits.forEach(unit => {
      unitCost += unit.cost;
    });
    const totalGold = gameState.playerGold + unitCost;
    totalGoldDisplay.textContent = totalGold;
  }
}

function updateRecruitmentDisplay() {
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
        updateRecruitmentDisplay();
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
        updateRecruitmentDisplay();
        updatePlayerArmyToolbar('recruit');
      }
    });

    recruitmentOptions.appendChild(card);
  });
}

function setupRecruitmentPhase() {
  const recruitmentOptions = document.getElementById('recruitment-options');
  
  if (!recruitmentOptions) {
    console.error('Required elements not found');
    return;
  }

  updateRecruitmentDisplay();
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

function calculateTotalGold(army) {
  let unitCost = 0;
  if (army.army) {
    for (const [unitName, count] of Object.entries(army.army)) {
      const unitDefinition = getUnitDefinition(unitName);
      if (unitDefinition) {
        unitCost += unitDefinition.cost * count;
      }
    }
  }
  return unitCost + army.gold;
}

function startBattle(canvas, opponentUsername = null) {
  battle = new Battle(canvas, gameState, {
    opponentUsername,
    onBattleEnd: (battleResult) => {
      // Clear units
      gameState.activeUnits.player = [];
      gameState.activeUnits.ai = [];

      // Handle social updates for online battles
      if (opponentUsername) {
        handleSocialUpdate(battleResult, opponentUsername);
      }

      // Hide battle phase and show main menu
      battlePhase.classList.add('hidden');
      mainMenu.classList.remove('hidden');

      // Update gold displays and army toolbars
      updateGoldDisplay();
      updatePlayerArmyToolbar('main-menu');

      // Find and update user's army in database
      const userArmy = armies.find(a => a.username === room.party.client.username);
      if (userArmy) {
        // Create army composition
        const armyComposition = {};
        gameState.playerUnits.forEach(unit => {
          armyComposition[unit.name] = (armyComposition[unit.name] || 0) + 1;
        });

        // Calculate new total gold
        const totalGold = calculateTotalGold({
          gold: gameState.playerGold,
          army: armyComposition
        });

        // Update the database
        room.collection('army').update(userArmy.id, {
          gold: gameState.playerGold,
          army: armyComposition,
          totalGold: totalGold
        }).catch(error => {
          console.error('Error updating army:', error);
        });
      }
    }
  });
  battle.start();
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

      // Update the battle phase toolbar
      updatePlayerArmyToolbar('battle');

      const canvas = document.getElementById('battlefield');
      startBattle(canvas);
    });
    
    armyDiv.appendChild(battleButton);
    enemyArmies.appendChild(armyDiv);
  }
}

function findClosestArmies() {
  const playerArmy = armies.find(a => a.username === room.party.client.username);
  if (!playerArmy) return [];

  const playerTotalGold = playerArmy.totalGold;
  
  return armies
    .filter(a => a.username !== room.party.client.username) // Exclude player's own army
    .sort((a, b) => {
      const diffA = Math.abs(a.totalGold - playerTotalGold);
      const diffB = Math.abs(b.totalGold - playerTotalGold);
      return diffA - diffB;
    })
    .slice(0, 3); // Get top 3 closest armies
}

function setupOnlineBattleSelection() {
  const enemyArmies = document.querySelector('#online-battle-select .enemy-armies');
  enemyArmies.innerHTML = '';
  updatePlayerArmyToolbar('online');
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

  // Get closest armies
  const closestArmies = findClosestArmies();
  
  closestArmies.forEach(armyRecord => {
    const armyDiv = document.createElement('div');
    armyDiv.className = 'enemy-army';
    
    // Add username
    const usernameDiv = document.createElement('div');
    usernameDiv.className = 'army-username';
    usernameDiv.textContent = armyRecord.username;
    armyDiv.appendChild(usernameDiv);

    // Add total gold
    const totalGoldDiv = document.createElement('div');
    totalGoldDiv.className = 'total-gold';
    totalGoldDiv.textContent = `Total Gold: ${armyRecord.totalGold}`;
    armyDiv.appendChild(totalGoldDiv);
    
    // Display unit counts with sprites
    if (armyRecord.army) {
      Object.entries(armyRecord.army).forEach(([unitName, count]) => {
        const unitCount = document.createElement('div');
        unitCount.className = 'unit-count';
        const unitData = getUnitDefinition(unitName);
        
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
    }
    
    const battleButton = document.createElement('button');
    battleButton.textContent = 'Battle';
    battleButton.addEventListener('click', () => {
      // Convert army record format to actual units array
      const enemyUnits = [];
      Object.entries(armyRecord.army).forEach(([unitName, count]) => {
        const unitDefinition = getUnitDefinition(unitName);
        if (unitDefinition) {
          for (let i = 0; i < count; i++) {
            enemyUnits.push({
              ...unitDefinition,
              stats: {
                ...unitDefinition.stats,
                possibleActions: unitDefinition.stats.possibleActions.map(action => ({...action}))
              }
            });
          }
        }
      });
      
      gameState.setAIArmy(enemyUnits);
      onlineBattleSelect.classList.add('hidden');
      battlePhase.classList.remove('hidden');
      
      // Update the battle phase toolbar
      updatePlayerArmyToolbar('battle');
      
      const canvas = document.getElementById('battlefield');
      startBattle(canvas, armyRecord.username);
    });
    
    armyDiv.appendChild(battleButton);
    enemyArmies.appendChild(armyDiv);
  });
}

function saveArmy() {
  const armyComposition = {};
  gameState.playerUnits.forEach(unit => {
    armyComposition[unit.name] = (armyComposition[unit.name] || 0) + 1;
  });

  // Calculate total gold
  let unitCost = 0;
  for (const [unitName, count] of Object.entries(armyComposition)) {
    const unitDefinition = getUnitDefinition(unitName);
    if (unitDefinition) {
      unitCost += unitDefinition.cost * count;
    }
  }
  const totalGold = gameState.playerGold + unitCost;

  // Find existing army record
  const ownArmy = armies.find(a => a.username === room.party.client.username);

  if (ownArmy) {
    // Update existing army record
    room.collection('army').update(ownArmy.id, {
      gold: gameState.playerGold,
      army: armyComposition,
      totalGold: totalGold
    }).then(() => {
      alert('Army updated successfully!');
    }).catch((error) => {
      console.error('Error updating army:', error);
      alert('Failed to update army.');
    });
  } else {
    // Create new army record
    room.collection('army').create({
      gold: gameState.playerGold,
      army: armyComposition,
      totalGold: totalGold
    }).then(() => {
      alert('Army saved successfully!');
    }).catch((error) => {
      console.error('Error saving army:', error);
      alert('Failed to save army.');
    });
  }
}

function updateArmyList() {
  const armyListDiv = document.getElementById('army-list');
  if (!armyListDiv) return;

  armyListDiv.innerHTML = '<h3>Saved Armies</h3>';

  armies.forEach(army => {
    const armyDiv = document.createElement('div');
    armyDiv.className = 'army-entry';

    const usernameDiv = document.createElement('div');
    usernameDiv.className = 'army-username';
    usernameDiv.textContent = army.username;

    const goldDiv = document.createElement('div');
    goldDiv.className = 'army-gold';
    goldDiv.textContent = `Gold: ${army.gold}`;

    const totalGoldDiv = document.createElement('div');
    totalGoldDiv.className = 'total-gold';
    // Use stored total gold if available, otherwise calculate it
    const totalGold = army.totalGold || calculateTotalGold(army);
    totalGoldDiv.textContent = `Total Gold: ${totalGold}`;

    const armyUnitsDiv = document.createElement('div');
    armyUnitsDiv.className = 'army-units';

    if (army.army && Object.keys(army.army).length > 0) {
      Object.entries(army.army).forEach(([unitName, count]) => {
        const unitDiv = document.createElement('div');
        unitDiv.className = 'army-unit';

        const img = document.createElement('img');
        img.src = getUnitSprite(unitName);

        const countSpan = document.createElement('span');
        countSpan.textContent = `x${count}`;

        unitDiv.appendChild(img);
        unitDiv.appendChild(countSpan);
        armyUnitsDiv.appendChild(unitDiv);
      });
    } else {
      const noUnitsDiv = document.createElement('div');
      noUnitsDiv.className = 'no-units';
      noUnitsDiv.textContent = 'No units saved';
      armyUnitsDiv.appendChild(noUnitsDiv);
    }

    armyDiv.appendChild(usernameDiv);
    armyDiv.appendChild(goldDiv);
    armyDiv.appendChild(totalGoldDiv);
    armyDiv.appendChild(armyUnitsDiv);

    if (army.username === room.party.client.username) {
      const loadButton = document.createElement('button');
      loadButton.textContent = 'Load';
      loadButton.addEventListener('click', () => {
        loadArmy(army);
      });

      armyDiv.appendChild(loadButton);
    }

    armyListDiv.appendChild(armyDiv);
  });
}

function loadArmy(army) {
  // Clear player's units
  gameState.playerUnits = [];

  // Load units from the selected army
  for (const [unitName, count] of Object.entries(army.army)) {
    // Find the unit definition
    let unitDefinition = null;
    for (const faction of Object.values(UNITS)) {
      for (const unit of Object.values(faction)) {
        if (unit.name === unitName) {
          unitDefinition = unit;
          break;
        }
      }
      if (unitDefinition) break;
    }
    if (!unitDefinition) {
      console.error(`Unit definition not found for unit name: ${unitName}`);
      continue;
    }
    for (let i = 0; i < count; i++) {
      // Add unit to player's army
      gameState.playerUnits.push({
        ...unitDefinition,
        stats: {
          ...unitDefinition.stats,
          possibleActions: unitDefinition.stats.possibleActions.map(action => ({...action}))
        }
      });
    }
  }

  // Set player's gold to the army's gold
  gameState.playerGold = army.gold;

  // Update gold display and army toolbars
  updateGoldDisplay();
  updatePlayerArmyToolbar('main-menu');
  updatePlayerArmyToolbar('recruit');
  updatePlayerArmyToolbar('enemy');
  updatePlayerArmyToolbar('online');

  // If in recruitment phase, update recruitment display
  if (!recruitPhase.classList.contains('hidden')) {
    updateRecruitmentDisplay();
  }
}

function setupSocialLists() {
  // Setup toggle functionality
  document.getElementById('followers-header').addEventListener('click', () => {
    document.getElementById('followers-content').classList.toggle('expanded');
  });

  document.getElementById('following-header').addEventListener('click', () => {
    document.getElementById('following-content').classList.toggle('expanded');
  });
}

function updateSocialLists() {
  if (!socialData) return;

  // Update followers
  const followersContent = document.getElementById('followers-content');
  const followersCount = document.getElementById('followers-count');
  
  followersContent.innerHTML = socialData.followers
    .map(username => `<div class="social-entry">${username}</div>`)
    .join('');
  followersCount.textContent = socialData.followers.length;

  // Update following
  const followingContent = document.getElementById('following-content');
  const followingCount = document.getElementById('following-count');
  
  followingContent.innerHTML = socialData.following
    .map(username => `<div class="social-entry">${username}</div>`)
    .join('');
  followingCount.textContent = socialData.following.length;
}

function handleSocialUpdate(result, opponentUsername) {
  if (!socialData || !opponentUsername) return;

  const opponentSocialData = armies.find(a => a.username === opponentUsername)?.socialData;
  if (!opponentSocialData) return;

  if (result === 'win') {
    // Add opponent as follower if not already following
    if (!socialData.followers.includes(opponentUsername)) {
      socialData.followers.push(opponentUsername);
      
      // Update opponent's following list
      if (!opponentSocialData.following.includes(room.party.client.username)) {
        opponentSocialData.following.push(room.party.client.username);
      }
    }
  } else {
    // Add opponent to following if not already following
    if (!socialData.following.includes(opponentUsername)) {
      socialData.following.push(opponentUsername);
      
      // Update opponent's followers list
      if (!opponentSocialData.followers.includes(room.party.client.username)) {
        opponentSocialData.followers.push(room.party.client.username);
      }
    }
  }

  // Update database
  room.collection('social').update(socialData.id, {
    followers: socialData.followers,
    following: socialData.following
  });

  // Update opponent's social data
  room.collection('social').update(opponentSocialData.id, {
    followers: opponentSocialData.followers,
    following: opponentSocialData.following
  });

  // Update UI
  updateSocialLists();
}

setupSocialLists();

// Initialize gold display when the game starts
updateGoldDisplay();