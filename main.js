import { GameState } from './gameState.js';
import { Battle } from './battle.js';
import { UNITS } from './units.js';

const gameState = new GameState();
let battle = null;

// Initialize WebsimSocket connection
const room = new WebsimSocket();

// Array to hold armies from the database
const armies = [];

// Map to store social data by username
const socialDataMap = {};

// Variable to hold current user's social data
let socialData = null;

// Variable to hold current user's username
let currentUsername = room.party.client.username;

// Map to store chat messages with each user
const chatMessages = {};

// Variable to track the current chat recipient
let currentChatRecipient = null;

// Variable to track unread messages
const unreadMessages = {};

// Subscribe to the 'army' collection to get updates and auto-load user's army
room.collection('army').subscribe((updatedArmies) => {
  armies.length = 0;
  armies.push(...updatedArmies);
  updateArmyList();

  // Check if this is the first load (armies array was empty before)
  if (armies.length > 0 && !gameState.playerUnits.length) {
    // Find the user's army
    const userArmy = armies.find(a => a.username === currentUsername);
    if (userArmy) {
      // Load the user's army
      loadArmy(userArmy);
    }
  }
});

// Subscribe to social data collection
room.collection('social').subscribe((updatedSocial) => {
  // Reset the social data map
  Object.keys(socialDataMap).forEach(key => delete socialDataMap[key]);
  // Populate the social data map
  updatedSocial.forEach((sd) => {
    socialDataMap[sd.username] = sd;
  });
  // Get the current user's social data
  socialData = socialDataMap[currentUsername];
  if (socialData) {
    updateSocialLists();
  } else {
    // Create initial social data if none exists
    room.collection('social').create({
      username: currentUsername,
      followers: [],
      following: []
    }).then(data => {
      socialDataMap[data.username] = data;
      socialData = data;
      updateSocialLists();
    }).catch(err => {
      console.error('Error creating social data:', err);
    });
  }
});

// Subscribe to 'message' collection for chat functionality
room.collection('message').subscribe((messages) => {
  messages.forEach((msg) => {
    const otherUsername = msg.sender === currentUsername ? msg.recipient : msg.sender;

    if (!chatMessages[otherUsername]) {
      chatMessages[otherUsername] = [];
    }

    // Avoid duplicate messages
    if (!chatMessages[otherUsername].find(m => m.id === msg.id)) {
      chatMessages[otherUsername].push(msg);

      // If the chat with this user is open, update the chat display
      if (currentChatRecipient === otherUsername) {
        updateChatMessages();
      } else {
        // Increment unread messages count
        if (!unreadMessages[otherUsername]) {
          unreadMessages[otherUsername] = 0;
        }
        unreadMessages[otherUsername]++;

        // Show notification badge
        document.getElementById('chat-notification').classList.remove('hidden');
      }
    }
  });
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
document.getElementById('save-army-button').addEventListener('click', () => {
  saveArmy();
});

function updatePlayerArmyToolbar(phase = 'recruit') {
  const toolbarId = {
    'recruit': 'player-army-toolbar',
    'enemy': 'player-army-toolbar-enemy-phase',
    'main-menu': 'player-army-toolbar-main-menu',
    'battle': 'player-army-toolbar-battle',
    'online': 'player-army-toolbar-online-phase',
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
    'Beast Slayer': 'beastslayer.webp',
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
      "Thrust": 2.0,
      "Claw Attack": 2.0,
      "Tail Swipe": 2.4,
      "Huge Sword": 2.0,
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

    statsText += stats.possibleActions.map(action => {
      if (action.name === 'Walk') return '';

      let text = `\n\n${action.name} (${action.chance}% chance)`;
      if (actionDurations[action.name]) text += `\n  Duration: ${actionDurations[action.name]}s`;
      if (action.damage) text += `\n  Damage: ${action.damage}`;
      if (action.type) text += `\n  Type: ${action.type}`;
      if (action.effect) text += `\n  Effect: ${action.effect}`;
      if (action.chainDamage) text += `\n  Chains to nearby targets`;
      if (action.areaEffect) text += `\n  AOE attack: Hits all enemies in range`;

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

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const tooltipRect = tooltip.getBoundingClientRect();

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

  const availableUnits = Object.values(UNITS)
    .flatMap(faction => Object.values(faction));

  availableUnits.forEach(unit => {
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

    card.querySelector('.plus-button').addEventListener('click', () => {
      if (gameState.recruitUnit(unit)) {
        updateRecruitmentDisplay();
        updatePlayerArmyToolbar('recruit');
      }
    });

    card.querySelector('.minus-button').addEventListener('click', () => {
      const unitIndex = gameState.playerUnits.findIndex(u => u.name === unit.name);
      if (unitIndex !== -1) {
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
  updateRecruitmentDisplay();
}

function generateAIArmy() {
  const army = [];
  let gold = 1100;
  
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

function startBattle(canvas, opponentUsername = null, options = {}) {
  const isOnlineBattle = opponentUsername !== null;
  battle = new Battle(canvas, gameState, {
    opponentUsername,
    isOnlineBattle,
    onBattleEnd: options.onBattleEnd || function(battleResult) {
      // Add gold based on battle result and type
      const isOnlineBattle = !!opponentUsername;
      let goldReward;
      if (battleResult === 'win') {
        goldReward = isOnlineBattle ? 20 : 10;
      } else {
        goldReward = isOnlineBattle ? 10 : 5;
      }
      gameState.playerGold += goldReward;

      gameState.activeUnits.player = [];
      gameState.activeUnits.ai = [];

      // Handle social updates for online battles
      if (opponentUsername) {
        handleSocialUpdate(battleResult, opponentUsername);
      }

      // Update player's army in the database
      saveArmy(false);

      battlePhase.classList.add('hidden');
      mainMenu.classList.remove('hidden');

      updateGoldDisplay();
      updatePlayerArmyToolbar('main-menu');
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
      "Thrust": 2.0,
      "Claw Attack": 2.0,
      "Tail Swipe": 2.4,
      "Huge Sword": 2.0,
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

    statsText += stats.possibleActions.map(action => {
      if (action.name === 'Walk') return '';

      let text = `\n\n${action.name} (${action.chance}% chance)`;
      if (actionDurations[action.name]) text += `\n  Duration: ${actionDurations[action.name]}s`;
      if (action.damage) text += `\n  Damage: ${action.damage}`;
      if (action.type) text += `\n  Type: ${action.type}`;
      if (action.effect) text += `\n  Effect: ${action.effect}`;
      if (action.chainDamage) text += `\n  Chains to nearby targets`;
      if (action.areaEffect) text += `\n  AOE attack: Hits all enemies in range`;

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

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const tooltipRect = tooltip.getBoundingClientRect();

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

    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
    tooltip.style.display = 'block';
  }

  function hideTooltip() {
    if (tooltip) {
      tooltip.style.display = 'none';
    }
  }

  const armies = [];
  for (let i = 0; i < 3; i++) {
    const army = generateAIArmy();
    armies.push({ units: army });
    
    const armyDiv = document.createElement('div');
    armyDiv.className = 'enemy-army';
    
    const unitCounts = {};
    army.forEach(unit => {
      unitCounts[unit.name] = (unitCounts[unit.name] || 0) + 1;
    });
    
    Object.entries(unitCounts).forEach(([unitName, count]) => {
      const unitCount = document.createElement('div');
      unitCount.className = 'unit-count';
      const unitData = army.find(u => u.name === unitName);
      
      unitCount.innerHTML = `
        <img src="${getUnitSprite(unitName)}">
        <span>x${count}</span>
      `;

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

      updatePlayerArmyToolbar('battle');

      const canvas = document.getElementById('battlefield');
      startBattle(canvas);
    });
    
    armyDiv.appendChild(battleButton);
    enemyArmies.appendChild(armyDiv);
  }
}

function findClosestArmies() {
  const playerArmy = armies.find(a => a.username === currentUsername);
  if (!playerArmy) return [];

  const playerTotalGold = playerArmy.totalGold;
  
  return armies
    .filter(a => a.username !== currentUsername) // Exclude player's own army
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
      "Thrust": 2.0,
      "Claw Attack": 2.0,
      "Tail Swipe": 2.4,
      "Huge Sword": 2.0,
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

    statsText += stats.possibleActions.map(action => {
      if (action.name === 'Walk') return '';

      let text = `\n\n${action.name} (${action.chance}% chance)`;
      if (actionDurations[action.name]) text += `\n  Duration: ${actionDurations[action.name]}s`;
      if (action.damage) text += `\n  Damage: ${action.damage}`;
      if (action.type) text += `\n  Type: ${action.type}`;
      if (action.effect) text += `\n  Effect: ${action.effect}`;
      if (action.chainDamage) text += `\n  Chains to nearby targets`;
      if (action.areaEffect) text += `\n  AOE attack: Hits all enemies in range`;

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

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const tooltipRect = tooltip.getBoundingClientRect();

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

    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
    tooltip.style.display = 'block';
  }

  function hideTooltip() {
    if (tooltip) {
      tooltip.style.display = 'none';
    }
  }

  const closestArmies = findClosestArmies();
  
  closestArmies.forEach(armyRecord => {
    const armyDiv = document.createElement('div');
    armyDiv.className = 'enemy-army';
    
    const usernameDiv = document.createElement('div');
    usernameDiv.className = 'army-username';
    usernameDiv.textContent = armyRecord.username;
    armyDiv.appendChild(usernameDiv);

    const totalGoldDiv = document.createElement('div');
    totalGoldDiv.className = 'total-gold';
    totalGoldDiv.textContent = `Total Gold: ${armyRecord.totalGold}`;
    armyDiv.appendChild(totalGoldDiv);
    
    if (armyRecord.army) {
      Object.entries(armyRecord.army).forEach(([unitName, count]) => {
        const unitCount = document.createElement('div');
        unitCount.className = 'unit-count';
        const unitData = getUnitDefinition(unitName);
        
        unitCount.innerHTML = `
          <img src="${getUnitSprite(unitName)}">
          <span>x${count}</span>
        `;

        const unitImage = unitCount.querySelector('img');
        unitImage.addEventListener('mousemove', (e) => showTooltip(e, unitData));
        unitImage.addEventListener('mouseleave', hideTooltip);
        
        armyDiv.appendChild(unitCount);
      });
    }
    
    const battleButton = document.createElement('button');
    battleButton.textContent = 'Battle';
    battleButton.addEventListener('click', () => {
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
      
      updatePlayerArmyToolbar('battle');
      
      const canvas = document.getElementById('battlefield');
      startBattle(canvas, armyRecord.username);
    });
    
    armyDiv.appendChild(battleButton);
    enemyArmies.appendChild(armyDiv);
  });
}

function saveArmy(showAlert = true) {
  const armyComposition = {};
  gameState.playerUnits.forEach(unit => {
    armyComposition[unit.name] = (armyComposition[unit.name] || 0) + 1;
  });

  let unitCost = 0;
  for (const [unitName, count] of Object.entries(armyComposition)) {
    const unitDefinition = getUnitDefinition(unitName);
    if (unitDefinition) {
      unitCost += unitDefinition.cost * count;
    }
  }
  const totalGold = gameState.playerGold + unitCost;

  const ownArmy = armies.find(a => a.username === currentUsername);

  if (ownArmy) {
    room.collection('army').update(ownArmy.id, {
      gold: gameState.playerGold,
      army: armyComposition,
      totalGold: totalGold,
    }).then(() => {
      if (showAlert) alert('Army updated successfully!');
    }).catch((error) => {
      console.error('Error updating army:', error);
      if (showAlert) alert('Failed to update army.');
    });
  } else {
    room.collection('army').create({
      username: currentUsername,
      gold: gameState.playerGold,
      army: armyComposition,
      totalGold: totalGold,
    }).then(() => {
      if (showAlert) alert('Army saved successfully!');
    }).catch((error) => {
      console.error('Error saving army:', error);
      if (showAlert) alert('Failed to save army.');
    });
  }
}

function updateArmyList() {
  const armyListDiv = document.getElementById('army-list');
  if (!armyListDiv) return;

  armyListDiv.innerHTML = '<h3>Saved Army</h3>';

  const ownArmy = armies.find(a => a.username === currentUsername);

  if (!ownArmy) {
    // Display a message if no army is saved
    armyListDiv.innerHTML += '<p>No saved army found.</p>';
    return;
  }

  const army = ownArmy;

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

  const loadButton = document.createElement('button');
  loadButton.textContent = 'Load';
  loadButton.addEventListener('click', () => {
    loadArmy(army);
  });

  armyDiv.appendChild(loadButton);

  armyListDiv.appendChild(armyDiv);
}

function loadArmy(army) {
  gameState.playerUnits = [];

  for (const [unitName, count] of Object.entries(army.army)) {
    const unitDefinition = getUnitDefinition(unitName);
    if (!unitDefinition) {
      console.error(`Unit definition not found for unit name: ${unitName}`);
      continue;
    }
    for (let i = 0; i < count; i++) {
      gameState.playerUnits.push({
        ...unitDefinition,
        stats: {
          ...unitDefinition.stats,
          possibleActions: unitDefinition.stats.possibleActions.map(action => ({...action}))
        }
      });
    }
  }

  gameState.playerGold = army.gold;

  updateGoldDisplay();
  updatePlayerArmyToolbar('main-menu');
  updatePlayerArmyToolbar('recruit');
  updatePlayerArmyToolbar('enemy');
  updatePlayerArmyToolbar('online');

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
    .map(username => `
      <div class="social-entry">
        <span>${username}</span>
        <button class="chat-button" data-username="${username}">Chat</button>
      </div>
    `)
    .join('');
  followersCount.textContent = socialData.followers.length;

  // Update following
  const followingContent = document.getElementById('following-content');
  const followingCount = document.getElementById('following-count');

  followingContent.innerHTML = socialData.following
    .map(username => `
      <div class="social-entry">
        <span>${username}</span>
        <button class="chat-button" data-username="${username}">Chat</button>
        <button class="unfollow-button" data-username="${username}">Unfollow</button>
      </div>
    `)
    .join('');
  followingCount.textContent = socialData.following.length;

  // Add event listeners to unfollow buttons
  const unfollowButtons = followingContent.querySelectorAll('.unfollow-button');
  unfollowButtons.forEach(button => {
    button.addEventListener('click', (event) => {
      const targetUsername = event.target.getAttribute('data-username');
      showUnfollowPrompt(targetUsername);
    });
  });

  // Add event listeners to chat buttons
  const chatButtons = document.querySelectorAll('.chat-button');
  chatButtons.forEach(button => {
    button.addEventListener('click', (event) => {
      const targetUsername = event.target.getAttribute('data-username');
      openChat(targetUsername);
    });
  });

  // Update notification badge visibility
  updateChatNotification();
}

function showUnfollowPrompt(targetUsername) {
  // Create modal div
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-content">
      <p>Demand unfollow by combat</p>
      <button id="yes-button">Yes</button>
      <button id="no-button">No</button>
    </div>
  `;
  document.body.appendChild(modal);

  // Add event listeners
  modal.querySelector('#yes-button').addEventListener('click', () => {
    // Start battle
    startBattleWithUnfollow(targetUsername);
    document.body.removeChild(modal);
  });
  modal.querySelector('#no-button').addEventListener('click', () => {
    document.body.removeChild(modal);
  });
}

function startBattleWithUnfollow(targetUsername) {
  const enemyArmy = armies.find(a => a.username === targetUsername);
  if (!enemyArmy) {
    alert('Could not find the army of the target user.');
    return;
  }

  const enemyUnits = [];
  Object.entries(enemyArmy.army).forEach(([unitName, count]) => {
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

  // Hide all phases
  const phases = document.querySelectorAll('.phase');
  phases.forEach(phase => phase.classList.add('hidden'));
  // Show battle phase
  battlePhase.classList.remove('hidden');

  updatePlayerArmyToolbar('battle');

  const canvas = document.getElementById('battlefield');
  startBattle(canvas, targetUsername, {
    onBattleEnd: (battleResult) => {
      gameState.activeUnits.player = [];
      gameState.activeUnits.ai = [];

      const targetSocialData = socialDataMap[targetUsername];

      if (battleResult === 'win') {
        // Remove targetUsername from player's following list
        const followingIndex = socialData.following.indexOf(targetUsername);
        if (followingIndex > -1) {
          socialData.following.splice(followingIndex, 1);
        }

        // Add targetUsername to player's followers list
        if (!socialData.followers.includes(targetUsername)) {
          socialData.followers.push(targetUsername);
        }

        // Update player's social data
        room.collection('social').update(socialData.id, {
          following: socialData.following,
          followers: socialData.followers,
        }).catch(err => {
          console.error('Error updating user\'s social data:', err);
        });

        // Update target user's social data
        if (targetSocialData) {
          // Remove player from target user's followers list
          const followersIndex = targetSocialData.followers.indexOf(currentUsername);
          if (followersIndex > -1) {
            targetSocialData.followers.splice(followersIndex, 1);
          }

          // Add player to target user's following list
          if (!targetSocialData.following.includes(currentUsername)) {
            targetSocialData.following.push(currentUsername);
          }

          room.collection('social').update(targetSocialData.id, {
            followers: targetSocialData.followers,
            following: targetSocialData.following,
          }).catch(err => {
            console.error('Error updating target user\'s social data:', err);
          });
        } else {
          // If target user's social data doesn't exist, create it
          room.collection('social').create({
            username: targetUsername,
            followers: [],
            following: [currentUsername]
          }).then(data => {
            socialDataMap[data.username] = data;
          }).catch(err => {
            console.error('Error creating target user\'s social data:', err);
          });
        }
      }

      // Update social lists
      updateSocialLists();

      // Return to main menu
      battlePhase.classList.add('hidden');
      mainMenu.classList.remove('hidden');
      updateGoldDisplay();
      updatePlayerArmyToolbar('main-menu');
    },
  });
}

function handleSocialUpdate(result, opponentUsername) {
  if (!socialData || !opponentUsername) return;

  let opponentSocialData = socialDataMap[opponentUsername];
  if (!opponentSocialData) {
    // If opponent's social data doesn't exist, create it
    room.collection('social').create({
      username: opponentUsername,
      followers: [],
      following: []
    }).then(data => {
      socialDataMap[data.username] = data;
      updateSocialData(result, opponentUsername, opponentSocialData);
    }).catch(err => {
      console.error('Error creating opponent social data:', err);
    });
  } else {
    updateSocialData(result, opponentUsername, opponentSocialData);
  }
}

function updateSocialData(result, opponentUsername, opponentSocialData) {
  if (!socialData || !opponentSocialData) return;

  if (result === 'win') {
    // User won, opponent becomes follower of user
    if (!socialData.followers.includes(opponentUsername)) {
      // Update user's followers list
      socialData.followers.push(opponentUsername);
    }

    // Update opponent's following list
    if (!opponentSocialData.following.includes(currentUsername)) {
      opponentSocialData.following.push(currentUsername);
    }

    // Update player's social data
    room.collection('social').update(socialData.id, {
      followers: socialData.followers,
    }).catch(err => {
      console.error('Error updating user\'s social data:', err);
    });

    // Update opponent's social data
    room.collection('social').update(opponentSocialData.id, {
      following: opponentSocialData.following,
    }).catch(err => {
      console.error('Error updating opponent\'s social data:', err);
    });
  } else {
    // User lost, user becomes follower of opponent
    if (!socialData.following.includes(opponentUsername)) {
      // Update user's following list
      socialData.following.push(opponentUsername);
    }

    // Update opponent's followers list
    if (!opponentSocialData.followers.includes(currentUsername)) {
      opponentSocialData.followers.push(currentUsername);
    }

    // Update player's social data
    room.collection('social').update(socialData.id, {
      following: socialData.following,
    }).catch(err => {
      console.error('Error updating user\'s social data:', err);
    });

    // Update opponent's social data
    room.collection('social').update(opponentSocialData.id, {
      followers: opponentSocialData.followers,
    }).catch(err => {
      console.error('Error updating opponent\'s social data:', err);
    });
  }

  // Update UI
  updateSocialLists();
}

setupSocialLists();

// Initialize gold display when the game starts
updateGoldDisplay();

/* Chat Functionality */

// Elements for chat
const chatContainer = document.getElementById('chat-container');
const chatHeader = document.getElementById('chat-header');
const chatWith = document.getElementById('chat-with');
const chatMessagesDiv = document.getElementById('chat-messages');
const chatInput = document.getElementById('chat-input');
const chatSendButton = document.getElementById('chat-send-button');
const chatCloseButton = document.getElementById('chat-close-button');
const chatNotification = document.getElementById('chat-notification');

// Open chat with a user
function openChat(username) {
  currentChatRecipient = username;
  chatWith.textContent = `Chat with ${username}`;
  chatContainer.classList.remove('hidden');
  unreadMessages[username] = 0; // Reset unread messages count
  updateChatMessages();
  updateChatNotification();
}

// Close chat
chatCloseButton.addEventListener('click', () => {
  chatContainer.classList.add('hidden');
  currentChatRecipient = null;
});

// Send message
chatSendButton.addEventListener('click', sendMessage);
chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    sendMessage();
  }
});

function sendMessage() {
  const messageText = chatInput.value.trim();
  if (messageText && currentChatRecipient) {
    // Create message record
    room.collection('message').create({
      sender: currentUsername,
      recipient: currentChatRecipient,
      content: messageText,
    }).catch((err) => {
      console.error('Error sending message:', err);
    });

    chatInput.value = '';
  }
}

// Update chat messages display
function updateChatMessages() {
  if (!currentChatRecipient) return;
  chatMessagesDiv.innerHTML = '';

  const messages = chatMessages[currentChatRecipient] || [];
  messages.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

  messages.forEach((msg) => {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'chat-message';

    const senderDiv = document.createElement('div');
    senderDiv.className = 'sender';
    senderDiv.textContent = msg.sender;

    const textDiv = document.createElement('div');
    textDiv.className = 'text';
    textDiv.textContent = msg.content;

    messageDiv.appendChild(senderDiv);
    messageDiv.appendChild(textDiv);
    chatMessagesDiv.appendChild(messageDiv);
  });

  // Scroll to bottom
  chatMessagesDiv.scrollTop = chatMessagesDiv.scrollHeight;
}

// Update chat notification badge
function updateChatNotification() {
  const totalUnread = Object.values(unreadMessages).reduce((sum, count) => sum + count, 0);

  if (totalUnread > 0) {
    chatNotification.textContent = `New Message (${totalUnread})`;
    chatNotification.classList.remove('hidden');
  } else {
    chatNotification.classList.add('hidden');
  }
}

// Click notification badge to open chat interface
chatNotification.addEventListener('click', () => {
  // Open chat with the user who sent the last unread message
  const usernamesWithUnread = Object.keys(unreadMessages).filter(username => unreadMessages[username] > 0);
  if (usernamesWithUnread.length > 0) {
    openChat(usernamesWithUnread[0]);
  }
});