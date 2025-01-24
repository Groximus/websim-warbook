import { GameState } from './gameState.js';
import { Battle } from './battle.js';
import { UNITS } from './units.js';

const gameState = new GameState();
let battle = null;

// Initialize WebsimSocket connection
const room = new WebsimSocket();

// Arrays to hold data from the database
const armies = [];
let allSocialData = []; // Store all social data
const socialDataMap = {};
let socialData = null;
let posts = [];

// Global volume handling
window.baseVolume = 1.0; // Initialize global volume
const volumeSlider = document.getElementById('volume-slider');
const volumeValue = document.getElementById('volume-value');

volumeSlider.addEventListener('input', (e) => {
  // Ensure volume is always a finite number 
  window.baseVolume = Math.min(2, Math.max(0, e.target.value / 100));
  volumeValue.textContent = `${e.target.value}%`;
  
  // Update battle sound volumes if battle exists
  if (battle) {
    battle.updateAllVolumes();
  }
});

let notificationHistory = [];
let lastFollowersCount = 0;
let lastFollowingCount = 0;
let lastFollowers = [];
let lastFollowing = [];
let notificationsEnabled = false;

// Add delay before enabling notifications
setTimeout(() => {
  notificationsEnabled = true;
  // Initialize tracking variables after delay
  if (socialData) {
    lastFollowersCount = socialData.followers.length;
    lastFollowers = [...socialData.followers];
    lastFollowingCount = socialData.following.length;
    lastFollowing = [...socialData.following]; 
  }
}, 30000);

function addNotification(message) {
  if (!notificationsEnabled) return; // Skip if notifications aren't enabled yet

  // Add to notification history
  notificationHistory.unshift({ 
    message,
    timestamp: new Date().toLocaleString()
  });
  
  // Keep only last 30 notifications
  if (notificationHistory.length > 30) {
    notificationHistory.pop();
  }

  // Update notification history panel if visible
  updateNotificationHistory();

  // Create notification element
  const notification = document.createElement('div');
  notification.className = 'notification';
  notification.textContent = message;

  // Add to container
  const container = document.querySelector('.notification-container');
  container.appendChild(notification);

  // Remove after animation completes (10 seconds)
  setTimeout(() => {
    notification.remove();
  }, 10000);
}

function updateNotificationHistory() {
  const historyPanel = document.querySelector('.notification-history');
  historyPanel.innerHTML = notificationHistory
    .map(n => `
      <div class="notification-history-entry">
        <div>${n.message}</div>
        <small>${n.timestamp}</small>
      </div>
    `)
    .join('');
}

function checkForSocialChanges() {
  if (!socialData) return;

  // Check for followers count change
  if (socialData.followers.length !== lastFollowersCount) {
    // Find new followers
    const newFollowers = socialData.followers.filter(f => !lastFollowers.includes(f));
    // Find lost followers
    const lostFollowers = lastFollowers.filter(f => !socialData.followers.includes(f));

    newFollowers.forEach(follower => {
      addNotification(`${follower} started following you!`);
    });

    lostFollowers.forEach(follower => {
      addNotification(`${follower} stopped following you.`);
    });

    lastFollowersCount = socialData.followers.length;
    lastFollowers = [...socialData.followers];
  }

  // Check for following count change
  if (socialData.following.length !== lastFollowingCount) {
    // Find new following
    const newFollowing = socialData.following.filter(f => !lastFollowing.includes(f));
    // Find unfollowed
    const unfollowed = lastFollowing.filter(f => !socialData.following.includes(f));

    newFollowing.forEach(following => {
      addNotification(`You started following ${following}!`);
    });

    unfollowed.forEach(following => {
      addNotification(`You unfollowed ${following}.`);
    });

    lastFollowingCount = socialData.following.length;
    lastFollowing = [...socialData.following];
  }
}

document.getElementById('notifications-button').addEventListener('click', () => {
  document.querySelector('.notification-history').classList.toggle('expanded');
});

// Phase elements
const mainMenu = document.getElementById('main-menu');
const recruitPhase = document.getElementById('recruit-phase');
const enemySelect = document.getElementById('enemy-select');
const battlePhase = document.getElementById('battle-phase');
const onlineBattleSelect = document.getElementById('online-battle-select');
const followersEnemySelect = document.getElementById('followers-enemy-select');

// Main menu buttons
document.getElementById('battle-button').addEventListener('click', () => {
  mainMenu.classList.add('hidden');
  enemySelect.classList.remove('hidden');
  document.querySelector('.main-title').classList.remove('hidden'); // Show title
  setupEnemySelection();
});

document.getElementById('army-builder-button').addEventListener('click', () => {
  const button = document.getElementById('army-builder-button');
  button.style.animation = 'none'; // Remove glow effect on click
  mainMenu.classList.add('hidden');
  recruitPhase.classList.remove('hidden');
  document.querySelector('.main-title').classList.remove('hidden'); // Show title
  setupRecruitmentPhase();
});

document.getElementById('online-battle-button').addEventListener('click', () => {
  mainMenu.classList.add('hidden');
  onlineBattleSelect.classList.remove('hidden');
  document.querySelector('.main-title').classList.remove('hidden'); // Show title
  setupOnlineBattleSelection();
});

document.getElementById('followers-battle-button').addEventListener('click', () => {
  // Only proceed if not disabled
  if (!document.getElementById('followers-battle-button').disabled) {
    mainMenu.classList.add('hidden');
    followersEnemySelect.classList.remove('hidden');
    document.querySelector('.main-title').classList.remove('hidden');
    setupFollowersBattleSelection();
  }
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

// Clear Army button in recruitment phase
document.getElementById('clear-army-button').addEventListener('click', clearArmy);

// Add event listener for the leaderboards button
document.getElementById('leaderboards-button').addEventListener('click', showLeaderboards);

function updatePlayerArmyToolbar(phase = 'recruit') {
  const toolbarId = {
    'recruit': 'player-army-toolbar',
    'enemy': 'player-army-toolbar-enemy-phase',
    'main-menu': 'player-army-toolbar-main-menu',
    'battle': 'player-army-toolbar-battle',
    'online': 'player-army-toolbar-online-phase',
    'followers': 'player-army-toolbar-followers-phase',
  }[phase];
  
  const toolbar = document.getElementById(toolbarId);
  if (!toolbar) return;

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
    'Orc Ogre': 'beastslayer.webp', // Add this line to use beastslayer.webp for Orc Ogre
    'Demon Warrior': 'beastslayer.webp',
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
    const currentGold = goldDisplay.textContent;
    const newGold = gameState.playerGold.toString();
    
    if (currentGold !== newGold) {
      goldDisplay.textContent = newGold;
      // Remove animation class if it exists
      goldDisplay.classList.remove('gold-value-changed');
      // Trigger reflow
      void goldDisplay.offsetWidth;
      // Add animation class
      goldDisplay.classList.add('gold-value-changed');
    }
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
        <button class="minus-button ${unit.name === 'Knight' && currentCount === 10 ? 'glowing' : ''}" ${currentCount === 0 ? 'disabled' : ''}>-</button>
        <span class="unit-count">${currentCount}</span>
        <button class="plus-button" ${gameState.playerGold < unit.cost ? 'disabled' : ''}>+</button>
      </div>
    `;

    const unitImage = card.querySelector('img');
    unitImage.addEventListener('mousemove', (e) => showTooltip(e, unit));
    unitImage.addEventListener('mouseleave', hideTooltip);

    const minusButton = card.querySelector('.minus-button');
    minusButton.addEventListener('click', () => {
      const unitIndex = gameState.playerUnits.findIndex(u => u.name === unit.name);
      if (unitIndex !== -1) {
        gameState.playerUnits.splice(unitIndex, 1);
        gameState.playerGold += unit.cost;
        updateRecruitmentDisplay();
        updatePlayerArmyToolbar('recruit');

        // Remove glowing class after click if this is a Knight
        if (unit.name === 'Knight') {
          minusButton.classList.remove('glowing');
        }
      }
    });

    card.querySelector('.plus-button').addEventListener('click', () => {
      if (gameState.recruitUnit(unit)) {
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

function clearArmy() {
  // Calculate total gold to refund
  let refundGold = 0;
  gameState.playerUnits.forEach(unit => {
    refundGold += unit.cost;
  });
  
  // Add gold back to player
  gameState.playerGold += refundGold;
  
  // Clear all units
  gameState.playerUnits = [];
  
  // Update displays
  updateRecruitmentDisplay();
  updatePlayerArmyToolbar('recruit');
  updateGoldDisplay();
}

function generateAIArmy() {
  const army = [];
  // Calculate player's total gold (current gold + value of units)
  let playerTotalGold = gameState.playerGold;
  gameState.playerUnits.forEach(unit => {
    playerTotalGold += unit.cost;
  });
  
  // Give AI total gold equal to player's total + 100
  let gold = playerTotalGold + 100;
  
  const allUnits = Object.values(UNITS).flatMap(faction => Object.values(faction));
  
  // Keep trying to add units until we can't afford any more
  while (gold >= 100) {  // 100 is the minimum unit cost
    // Filter units that we can still afford
    const affordableUnits = allUnits.filter(unit => unit.cost <= gold);
    if (affordableUnits.length === 0) break;
    
    // Pick a random affordable unit
    const randomUnit = affordableUnits[Math.floor(Math.random() * affordableUnits.length)];
    army.push(randomUnit);
    gold -= randomUnit.cost;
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
  document.querySelector('.main-title').classList.add('hidden'); // Hide title during battle
  const isOnlineBattle = opponentUsername !== null;
  battle = new Battle(canvas, gameState, {
    opponentUsername,
    isOnlineBattle,
    isFollowersBattle: options.isFollowersBattle || false,
    onBattleEnd: options.onBattleEnd || function(battleResult) {
      // Gold rewards are now handled in Battle.showResult()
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
      document.querySelector('.main-title').classList.remove('hidden'); // Show title again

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

  // Check if back button already exists before creating a new one
  const existingBackButton = enemySelect.querySelector('.back-button.centered');
  if (!existingBackButton) {
    const backButton = document.createElement('button');
    backButton.className = 'back-button centered';
    backButton.textContent = 'Back to Menu';
    backButton.addEventListener('click', () => {
      enemySelect.classList.add('hidden');
      mainMenu.classList.remove('hidden');
    });
    enemyArmies.insertAdjacentElement('afterend', backButton);
  }
}

function findClosestArmies(prioritizeNonFollowers = true) {
  const playerArmy = armies.find(a => a.username === room.party.client.username);
  if (!playerArmy || !socialData) return [];

  const playerTotalGold = playerArmy.totalGold;
  
  // First, split armies into followers and non-followers
  const nonFollowerArmies = armies.filter(a => 
    a.username !== room.party.client.username && 
    !socialData.followers.includes(a.username)
  );

  const followerArmies = armies.filter(a => 
    a.username !== room.party.client.username && 
    socialData.followers.includes(a.username)
  );

  // Sort each group by gold difference
  const sortByGoldDiff = (a, b) => {
    const diffA = Math.abs(a.totalGold - playerTotalGold);
    const diffB = Math.abs(b.totalGold - playerTotalGold);
    return diffA - diffB;
  };

  const sortedNonFollowers = nonFollowerArmies.sort(sortByGoldDiff);
  const sortedFollowers = followerArmies.sort(sortByGoldDiff);

  if (!prioritizeNonFollowers) {
    // Combine and sort all armies by gold difference if not prioritizing
    return [...sortedNonFollowers, ...sortedFollowers].sort(sortByGoldDiff).slice(0, 3);
  }

  // Prioritize non-followers, then fill remaining slots with followers if needed
  const result = [...sortedNonFollowers];
  if (result.length < 3) {
    result.push(...sortedFollowers.slice(0, 3 - result.length));
  } else {
    result.length = 3;
  }

  return result;
}

function setupOnlineBattleSelection() {
  const enemyArmies = document.querySelector('#online-battle-select .enemy-armies');
  enemyArmies.innerHTML = '';
  updatePlayerArmyToolbar('online');
  let tooltip = null;

  // Check if toggle already exists
  if (!document.getElementById('prioritize-toggle-checkbox')) {
    // Add toggle for prioritizing non-followers
    const toggleDiv = document.createElement('div');
    toggleDiv.style.cssText = `
      text-align: center;
      margin: 10px 0;
    `;
    
    const toggleLabel = document.createElement('label');
    toggleLabel.style.cssText = `
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 10px;
      background: rgba(212, 163, 115, 0.8);
      border-radius: 8px;
      cursor: pointer;
    `;
    
    const toggleCheckbox = document.createElement('input');
    toggleCheckbox.type = 'checkbox';
    toggleCheckbox.checked = true;
    toggleCheckbox.id = 'prioritize-toggle-checkbox';
    
    const toggleText = document.createElement('span');
    toggleText.textContent = 'Prioritize Non-Followers';
    toggleText.style.color = '#3b2d1f';
    
    toggleLabel.appendChild(toggleCheckbox);
    toggleLabel.appendChild(toggleText);
    toggleDiv.appendChild(toggleLabel);
    enemyArmies.parentElement.insertBefore(toggleDiv, enemyArmies);

    // Add event listener to update the list when toggle changes
    toggleCheckbox.addEventListener('change', () => {
      enemyArmies.innerHTML = ''; // Clear current list
      const closestArmies = findClosestArmies(toggleCheckbox.checked);
      displayArmies(closestArmies);
    });
  }

  // Initial display of armies
  const closestArmies = findClosestArmies(true);
  displayArmies(closestArmies);

  // Rest of the existing tooltip functions...
  // [Keep all the existing tooltip-related code here]

  function displayArmies(armyList) {
    armyList.forEach(armyRecord => {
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

    // Check if back button already exists before creating a new one
    const existingBackButton = onlineBattleSelect.querySelector('.back-button.centered');
    if (!existingBackButton) {
      const backButton = document.createElement('button');
      backButton.className = 'back-button centered';
      backButton.textContent = 'Back to Menu';
      backButton.addEventListener('click', () => {
        onlineBattleSelect.classList.add('hidden');
        mainMenu.classList.remove('hidden');
      });
      enemyArmies.insertAdjacentElement('afterend', backButton);
    }
  }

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
}

function setupFollowersBattleSelection() {
  const enemyArmies = followersEnemySelect.querySelector('.enemy-armies');
  enemyArmies.innerHTML = '';
  updatePlayerArmyToolbar('followers');

  const closestUsers = findClosestUsersByFollowers(3);

  closestUsers.forEach(userRecord => {
    const armyDiv = document.createElement('div');
    armyDiv.className = 'enemy-army';

    const usernameDiv = document.createElement('div');
    usernameDiv.className = 'army-username';
    usernameDiv.textContent = userRecord.username;
    armyDiv.appendChild(usernameDiv);

    const totalFollowersDiv = document.createElement('div');
    totalFollowersDiv.className = 'total-followers';
    totalFollowersDiv.textContent = `Followers: ${userRecord.followers.length}`;
    armyDiv.appendChild(totalFollowersDiv);

    const armyUnitsDiv = document.createElement('div');
    armyUnitsDiv.className = 'army-units';

    // Combine armies of user's followers
    const combinedArmy = combineFollowersArmies(userRecord.followers);

    if (combinedArmy && Object.keys(combinedArmy).length > 0) {
      Object.entries(combinedArmy).forEach(([unitName, count]) => {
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
      armyUnitsDiv.textContent = 'No units in army';
    }

    armyDiv.appendChild(armyUnitsDiv);

    const battleButton = document.createElement('button');
    battleButton.textContent = 'Battle';

    battleButton.addEventListener('click', () => {
      // Save original player army and gold
      const originalPlayerUnits = [...gameState.playerUnits];
      const originalPlayerGold = gameState.playerGold;

      // Set the player's army to combined army of their own followers
      const playerCombinedArmy = combineFollowersArmies(socialData.followers);
      gameState.playerUnits = armyToUnitList(playerCombinedArmy);

      // Set the enemy's army to the combined army of the target user's followers
      const enemyCombinedArmy = combineFollowersArmies(userRecord.followers);
      const enemyUnits = armyToUnitList(enemyCombinedArmy);
      gameState.setAIArmy(enemyUnits);

      // Hide the selection phase and start the battle
      followersEnemySelect.classList.add('hidden');
      battlePhase.classList.remove('hidden');
      updatePlayerArmyToolbar('battle');

      const canvas = document.getElementById('battlefield');

      startBattle(canvas, null, {
        isFollowersBattle: true,
        onBattleEnd: (battleResult) => {
          // Calculate rewards like in Battle.showResult()
          let goldReward = battleResult === 'win' ? 10 : 5;

          // Calculate time bonus for followers battle
          const bonusPerFiveSeconds = battleResult === 'win' ? 2 : 1;
```javascript
import { GameState } from './gameState.js';
import { Battle } from './battle.js';
import { UNITS } from './units.js';

const gameState = new GameState();
let battle = null;

// Initialize WebsimSocket connection
const room = new WebsimSocket();

// Arrays to hold data from the database
const armies = [];
let allSocialData = []; // Store all social data
const socialDataMap = {};
let socialData = null;
let posts = [];

// Global volume handling
window.baseVolume = 1.0; // Initialize global volume
const volumeSlider = document.getElementById('volume-slider');
const volumeValue = document.getElementById('volume-value');

volumeSlider.addEventListener('input', (e) => {
  // Ensure volume is always a finite number 
  window.baseVolume = Math.min(2, Math.max(0, e.target.value / 100));
  volumeValue.textContent = `${e.target.value}%`;
  
  // Update battle sound volumes if battle exists
  if (battle) {
    battle.updateAllVolumes();
  }
});

let notificationHistory = [];
let lastFollowersCount = 0;
let lastFollowingCount = 0;
let lastFollowers = [];
let lastFollowing = [];
let notificationsEnabled = false;

// Add delay before enabling notifications
setTimeout(() => {
  notificationsEnabled = true;
  // Initialize tracking variables after delay
  if (socialData) {
    lastFollowersCount = socialData.followers.length;
    lastFollowers = [...socialData.followers];
    lastFollowingCount = socialData.following.length;
    lastFollowing = [...socialData.following]; 
  }
}, 30000);

function addNotification(message) {
  if (!notificationsEnabled) return; // Skip if notifications aren't enabled yet

  // Add to notification history
  notificationHistory.unshift({ 
    message,
    timestamp: new Date().toLocaleString()
  });
  
  // Keep only last 30 notifications
  if (notificationHistory.length > 30) {
    notificationHistory.pop();
  }

  // Update notification history panel if visible
  updateNotificationHistory();

  // Create notification element
  const notification = document.createElement('div');
  notification.className = 'notification';
  notification.textContent = message;

  // Add to container
  const container = document.querySelector('.notification-container');
  container.appendChild(notification);

  // Remove after animation completes (10 seconds)
  setTimeout(() => {
    notification.remove();
  }, 10000);
}

function updateNotificationHistory() {
  const historyPanel = document.querySelector('.notification-history');
  historyPanel.innerHTML = notificationHistory
    .map(n => `
      <div class="notification-history-entry">
        <div>${n.message}</div>
        <small>${n.timestamp}</small>
      </div>
    `)
    .join('');
}

function checkForSocialChanges() {
  if (!socialData) return;

  // Check for followers count change
  if (socialData.followers.length !== lastFollowersCount) {
    // Find new followers
    const newFollowers = socialData.followers.filter(f => !lastFollowers.includes(f));
    // Find lost followers
    const lostFollowers = lastFollowers.filter(f => !socialData.followers.includes(f));

    newFollowers.forEach(follower => {
      addNotification(`${follower} started following you!`);
    });

    lostFollowers.forEach(follower => {
      addNotification(`${follower} stopped following you.`);
    });

    lastFollowersCount = socialData.followers.length;
    lastFollowers = [...socialData.followers];
  }

  // Check for following count change
  if (socialData.following.length !== lastFollowingCount) {
    // Find new following
    const newFollowing = socialData.following.filter(f => !lastFollowing.includes(f));
    // Find unfollowed
    const unfollowed = lastFollowing.filter(f => !socialData.following.includes(f));

    newFollowing.forEach(following => {
      addNotification(`You started following ${following}!`);
    });

    unfollowed.forEach(following => {
      addNotification(`You unfollowed ${following}.`);
    });

    lastFollowingCount = socialData.following.length;
    lastFollowing = [...socialData.following];
  }
}

document.getElementById('notifications-button').addEventListener('click', () => {
  document.querySelector('.notification-history').classList.toggle('expanded');
});

// Phase elements
const mainMenu = document.getElementById('main-menu');
const recruitPhase = document.getElementById('recruit-phase');
const enemySelect = document.getElementById('enemy-select');
const battlePhase = document.getElementById('battle-phase');
const onlineBattleSelect = document.getElementById('online-battle-select');
const followersEnemySelect = document.getElementById('followers-enemy-select');

// Main menu buttons
document.getElementById('battle-button').addEventListener('click', () => {
  mainMenu.classList.add('hidden');
  enemySelect.classList.remove('hidden');
  document.querySelector('.main-title').classList.remove('hidden'); // Show title
  setupEnemySelection();
});

document.getElementById('army-builder-button').addEventListener('click', () => {
  const button = document.getElementById('army-builder-button');
  button.style.animation = 'none'; // Remove glow effect on click
  mainMenu.classList.add('hidden');
  recruitPhase.classList.remove('hidden');
  document.querySelector('.main-title').classList.remove('hidden'); // Show title
  setupRecruitmentPhase();
});

document.getElementById('online-battle-button').addEventListener('click', () => {
  mainMenu.classList.add('hidden');
  onlineBattleSelect.classList.remove('hidden');
  document.querySelector('.main-title').classList.remove('hidden'); // Show title
  setupOnlineBattleSelection();
});

document.getElementById('followers-battle-button').addEventListener('click', () => {
  // Only proceed if not disabled
  if (!document.getElementById('followers-battle-button').disabled) {
    mainMenu.classList.add('hidden');
    followersEnemySelect.classList.remove('hidden');
    document.querySelector('.main-title').classList.remove('hidden');
    setupFollowersBattleSelection();
  }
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

// Clear Army button in recruitment phase
document.getElementById('clear-army-button').addEventListener('click', clearArmy);

// Add event listener for the leaderboards button
document.getElementById('leaderboards-button').addEventListener('click', showLeaderboards);

function updatePlayerArmyToolbar(phase = 'recruit') {
  const toolbarId = {
    'recruit': 'player-army-toolbar',
    'enemy': 'player-army-toolbar-enemy-phase',
    'main-menu': 'player-army-toolbar-main-menu',
    'battle': 'player-army-toolbar-battle',
    'online': 'player-army-toolbar-online-phase',
    'followers': 'player-army-toolbar-followers-phase',
  }[phase];
  
  const toolbar = document.getElementById(toolbarId);
  if (!toolbar) return;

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
    'Orc Ogre': 'beastslayer.webp', // Add this line to use beastslayer.webp for Orc Ogre
    'Demon Warrior': 'beastslayer.webp',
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
    const currentGold = goldDisplay.textContent;
    const newGold = gameState.playerGold.toString();
    
    if (currentGold !== newGold) {
      goldDisplay.textContent = newGold;
      // Remove animation class if it exists
      goldDisplay.classList.remove('gold-value-changed');
      // Trigger reflow
      void goldDisplay.offsetWidth;
      // Add animation class
      goldDisplay.classList.add('gold-value-changed');
    }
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
        <button class="minus-button ${unit.name === 'Knight' && currentCount === 10 ? 'glowing' : ''}" ${currentCount === 0 ? 'disabled' : ''}>-</button>
        <span class="unit-count">${currentCount}</span>
        <button class="plus-button" ${gameState.playerGold < unit.cost ? 'disabled' : ''}>+</button>
      </div>
    `;

    const unitImage = card.querySelector('img');
    unitImage.addEventListener('mousemove', (e) => showTooltip(e, unit));
    unitImage.addEventListener('mouseleave', hideTooltip);

    const minusButton = card.querySelector('.minus-button');
    minusButton.addEventListener('click', () => {
      const unitIndex = gameState.playerUnits.findIndex(u => u.name === unit.name);
      if (unitIndex !== -1) {
        gameState.playerUnits.splice(unitIndex, 1);
        gameState.playerGold += unit.cost;
        updateRecruitmentDisplay();
        updatePlayerArmyToolbar('recruit');

        // Remove glowing class after click if this is a Knight
        if (unit.name === 'Knight') {
          minusButton.classList.remove('glowing');
        }
      }
    });

    card.querySelector('.plus-button').addEventListener('click', () => {
      if (gameState.recruitUnit(unit)) {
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

function clearArmy() {
  // Calculate total gold to refund
  let refundGold = 0;
  gameState.playerUnits.forEach(unit => {
    refundGold += unit.cost;
  });
  
  // Add gold back to player
  gameState.playerGold += refundGold;
  
  // Clear all units
  gameState.playerUnits = [];
  
  // Update displays
  updateRecruitmentDisplay();
  updatePlayerArmyToolbar('recruit');
  updateGoldDisplay();
}

function generateAIArmy() {
  const army = [];
  // Calculate player's total gold (current gold + value of units)
  let playerTotalGold = gameState.playerGold;
  gameState.playerUnits.forEach(unit => {
    playerTotalGold += unit.cost;
  });
  
  // Give AI total gold equal to player's total + 100
  let gold = playerTotalGold + 100;
  
  const allUnits = Object.values(UNITS).flatMap(faction => Object.values(faction));
  
  // Keep trying to add units until we can't afford any more
  while (gold >= 100) {  // 100 is the minimum unit cost
    // Filter units that we can still afford
    const affordableUnits = allUnits.filter(unit => unit.cost <= gold);
    if (affordableUnits.length === 0) break;
    
    // Pick a random affordable unit
    const randomUnit = affordableUnits[Math.floor(Math.random() * affordableUnits.length)];
    army.push(randomUnit);
    gold -= randomUnit.cost;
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
  document.querySelector('.main-title').classList.add('hidden'); // Hide title during battle
  const isOnlineBattle = opponentUsername !== null;
  battle = new Battle(canvas, gameState, {
    opponentUsername,
    isOnlineBattle,
    isFollowersBattle: options.isFollowersBattle || false,
    onBattleEnd: options.onBattleEnd || function(battleResult) {
      // Gold rewards are now handled in Battle.showResult()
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
      document.querySelector('.main-title').classList.remove('hidden'); // Show title again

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

  // Check if back button already exists before creating a new one
  const existingBackButton = enemySelect.querySelector('.back-button.centered');
  if (!existingBackButton) {
    const backButton = document.createElement('button');
    backButton.className = 'back-button centered';
    backButton.textContent = 'Back to Menu';
    backButton.addEventListener('click', () => {
      enemySelect.classList.add('hidden');
      mainMenu.classList.remove('hidden');
    });
    enemyArmies.insertAdjacentElement('afterend', backButton);
  }
}

function findClosestArmies(prioritizeNonFollowers = true) {
  const playerArmy = armies.find(a => a.username === room.party.client.username);
  if (!playerArmy || !socialData) return [];

  const playerTotalGold = playerArmy.totalGold;
  
  // First, split armies into followers and non-followers
  const nonFollowerArmies = armies.filter(a => 
    a.username !== room.party.client.username && 
    !socialData.followers.includes(a.username)
  );

  const followerArmies = armies.filter(a => 
    a.username !== room.party.client.username && 
    socialData.followers.includes(a.username)
  );

  // Sort each group by gold difference
  const sortByGoldDiff = (a, b) => {
    const diffA = Math.abs(a.totalGold - playerTotalGold);
    const diffB = Math.abs(b.totalGold - playerTotalGold);
    return diffA - diffB;
  };

  const sortedNonFollowers = nonFollowerArmies.sort(sortByGoldDiff);
  const sortedFollowers = followerArmies.sort(sortByGoldDiff);

  if (!prioritizeNonFollowers) {
    // Combine and sort all armies by gold difference if not prioritizing
    return [...sortedNonFollowers, ...sortedFollowers].sort(sortByGoldDiff).slice(0, 3);
  }

  // Prioritize non-followers, then fill remaining slots with followers if needed
  const result = [...sortedNonFollowers];
  if (result.length < 3) {
    result.push(...sortedFollowers.slice(0, 3 - result.length));
  } else {
    result.length = 3;
  }

  return result;
}

function setupOnlineBattleSelection() {
  const enemyArmies = document.querySelector('#online-battle-select .enemy-armies');
  enemyArmies.innerHTML = '';
  updatePlayerArmyToolbar('online');
  let tooltip = null;

  // Check if toggle already exists
  if (!document.getElementById('prioritize-toggle-checkbox')) {
    // Add toggle for prioritizing non-followers
    const toggleDiv = document.createElement('div');
    toggleDiv.style.cssText = `
      text-align: center;
      margin: 10px 0;
    `;
    
    const toggleLabel = document.createElement('label');
    toggleLabel.style.cssText = `
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 10px;
      background: rgba(212, 163, 115, 0.8);
      border-radius: 8px;
      cursor: pointer;
    `;
    
    const toggleCheckbox = document.createElement('input');
    toggleCheckbox.type = 'checkbox';
    toggleCheckbox.checked = true;
    toggleCheckbox.id = 'prioritize-toggle-checkbox';
    
    const toggleText = document.createElement('span');
    toggleText.textContent = 'Prioritize Non-Followers';
    toggleText.style.color = '#3b2d1f';
    
    toggleLabel.appendChild(toggleCheckbox);
    toggleLabel.appendChild(toggleText);
    toggleDiv.appendChild(toggleLabel);
    enemyArmies.parentElement.insertBefore(toggleDiv, enemyArmies);

    // Add event listener to update the list when toggle changes
    toggleCheckbox.addEventListener('change', () => {
      enemyArmies.innerHTML = ''; // Clear current list
      const closestArmies = findClosestArmies(toggleCheckbox.checked);
      displayArmies(closestArmies);
    });
  }

  // Initial display of armies
  const closestArmies = findClosestArmies(true);
  displayArmies(closestArmies);

  // Rest of the existing tooltip functions...
  // [Keep all the existing tooltip-related code here]

  function displayArmies(armyList) {
    armyList.forEach(armyRecord => {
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

    // Check if back button already exists before creating a new one
    const existingBackButton = onlineBattleSelect.querySelector('.back-button.centered');
    if (!existingBackButton) {
      const backButton = document.createElement('button');
      backButton.className = 'back-button centered';
      backButton.textContent = 'Back to Menu';
      backButton.addEventListener('click', () => {
        onlineBattleSelect.classList.add('hidden');
        mainMenu.classList.remove('hidden');
      });
      enemyArmies.insertAdjacentElement('afterend', backButton);
    }
  }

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
}

function setupFollowersBattleSelection() {
  const enemyArmies = followersEnemySelect.querySelector('.enemy-armies');
  enemyArmies.innerHTML = '';
  updatePlayerArmyToolbar('followers');

  const closestUsers = findClosestUsersByFollowers(3);

  closestUsers.forEach(userRecord => {
    const armyDiv = document.createElement('div');
    armyDiv.className = 'enemy-army';

    const usernameDiv = document.createElement('div');
    usernameDiv.className = 'army-username';
    usernameDiv.textContent = userRecord.username;
    armyDiv.appendChild(usernameDiv);

    const totalFollowersDiv = document.createElement('div');
    totalFollowersDiv.className = 'total-followers';
    totalFollowersDiv.textContent = `Followers: ${userRecord.followers.length}`;
    armyDiv.appendChild(totalFollowersDiv);

    const armyUnitsDiv = document.createElement('div');
    armyUnitsDiv.className = 'army-units';

    // Combine armies of user's followers
    const combinedArmy = combineFollowersArmies(userRecord.followers);

    if (combinedArmy && Object.keys(combinedArmy).length > 0) {
      Object.entries(combinedArmy).forEach(([unitName, count]) => {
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
      armyUnitsDiv.textContent = 'No units in army';
    }

    armyDiv.appendChild(armyUnitsDiv);

    const battleButton = document.createElement('button');
    battleButton.textContent = 'Battle';

    battleButton.addEventListener('click', () => {
      // Save original player army and gold
      const originalPlayerUnits = [...gameState.playerUnits];
      const originalPlayerGold = gameState.playerGold;

      // Set the player's army to combined army of their own followers
      const playerCombinedArmy = combineFollowersArmies(socialData.followers);
      gameState.playerUnits = armyToUnitList(playerCombinedArmy);

      // Set the enemy's army to the combined army of the target user's followers
      const enemyCombinedArmy = combineFollowersArmies(userRecord.followers);
      const enemyUnits = armyToUnitList(enemyCombinedArmy);
      gameState.setAIArmy(enemyUnits);

      // Hide the selection phase and start the battle
      followersEnemySelect.classList.add('hidden');
      battlePhase.classList.remove('hidden');
      updatePlayerArmyToolbar('battle');

      const canvas = document.getElementById('battlefield');

      startBattle(canvas, null, {
        isFollowersBattle: true,
        onBattleEnd: (battleResult) => {
          // Calculate rewards like in Battle.showResult()
          let goldReward = battleResult === 'win' ? 10 : 5;

          // Calculate time bonus for followers battle
          const bonusPerFiveSeconds = battleResult === 'win' ? 2 : 1;
          const timeBonus = Math.floor(battle.timer / 5) * bonusPerFiveSeconds;

          // Add total rewards
          const totalReward = goldReward + timeBonus;
          gameState.playerGold += totalReward;

          // Handle social relationship updates
          if (battleResult === 'win') {
            // If player wins, target user follows the player
            if (!socialData.followers.includes(userRecord.username)) {
              socialData.followers.push(userRecord.username);
              
              // Update player's social data
              room.collection('social').update(socialData.id, {
                followers: socialData.followers,
              }).catch(err => {
                console.error('Error updating user\'s social data:', err);
              });

              // Update target's social data
              const targetSocialData = socialDataMap[userRecord.username];
              if (targetSocialData) {
                if (!targetSocialData.following.includes(room.party.client.username)) {
                  targetSocialData.following.push(room.party.client.username);
                  room.collection('social').update(targetSocialData.id, {
                    following: targetSocialData.following,
                  }).catch(err => {
                    console.error('Error updating target\'s social data:', err);
                  });
                }
              }

              // Add notification
              addNotification(`${userRecord.username} became your follower after losing the followers battle!`);
            }
          } else {
            // If player loses, player follows the target user
            if (!socialData.following.includes(userRecord.username)) {
              socialData.following.push(userRecord.username);
              
              // Update player's social data
              room.collection('social').update(socialData.id, {
                following: socialData.following,
              }).catch(err => {
                console.error('Error updating user\'s social data:', err);
              });

              // Update target's social data
              const targetSocialData = socialDataMap[userRecord.username];
              if (targetSocialData) {
                if (!targetSocialData.followers.includes(room.party.client.username)) {
                  targetSocialData.followers.push(room.party.client.username);
                  room.collection('social').update(targetSocialData.id, {
                    followers: targetSocialData.followers,
                  }).catch(err => {
                    console.error('Error updating target\'s social data:', err);
                  });
                }
              }

              // Add notification
              addNotification(`You became a follower of ${userRecord.username} after losing the followers battle.`);
            }
          }

          gameState.activeUnits.player = [];
          gameState.activeUnits.ai = [];

          // Reset the player's army to original
          gameState.playerUnits = originalPlayerUnits;
          gameState.playerGold = originalPlayerGold + totalReward; // Add the reward to original gold

          // Clear units remaining to spawn
          gameState.prepareSpawnQueues();

          battlePhase.classList.add('hidden');
          mainMenu.classList.remove('hidden');
          document.querySelector('.main-title').classList.remove('hidden');
          updateGoldDisplay();
          updatePlayerArmyToolbar('main-menu');
          updateSocialLists();
        }
      });
    });

    armyDiv.appendChild(battleButton);
    enemyArmies.appendChild(armyDiv);
  });

  // Check if back button already exists before creating a new one
  const existingBackButton = followersEnemySelect.querySelector('.back-button.centered');
  if (!existingBackButton) {
    const backButton = document.createElement('button');
    backButton.className = 'back-button centered';
    backButton.textContent = 'Back to Menu';
    backButton.addEventListener('click', () => {
      followersEnemySelect.classList.add('hidden');
      mainMenu.classList.remove('hidden');
    });
    enemyArmies.insertAdjacentElement('afterend', backButton);
  }
}

function findClosestUsersByFollowers(N) {
  if (!socialData || !allSocialData) return [];

  const playerFollowersCount = socialData.followers.length;

  // Exclude the current user
  const otherUsers = allSocialData.filter(u => u.username !== room.party.client.username);

  // Compute the absolute difference in follower counts
  otherUsers.forEach(u => {
    u.followerCountDiff = Math.abs(u.followers.length - playerFollowersCount);
  });

  // Sort by follower count difference
  otherUsers.sort((a, b) => a.followerCountDiff - b.followerCountDiff);

  // Return top N users
  return otherUsers.slice(0, N);
}

function combineFollowersArmies(followersUsernames) {
  const combinedArmy = {};

  followersUsernames.forEach(username => {
    const followerArmyRecord = armies.find(a => a.username === username);
    if (followerArmyRecord && followerArmyRecord.army) {
      Object.entries(followerArmyRecord.army).forEach(([unitName, count]) => {
        combinedArmy[unitName] = (combinedArmy[unitName] || 0) + count;
      });
    }
  });

  return combinedArmy;
}

function armyToUnitList(army) {
  const unitList = [];

  Object.entries(army).forEach(([unitName, count]) => {
    const unitDefinition = getUnitDefinition(unitName);
    if (unitDefinition) {
      for (let i = 0; i < count; i++) {
        unitList.push({
          ...unitDefinition,
          stats: {
            ...unitDefinition.stats,
            possibleActions: unitDefinition.stats.possibleActions.map(action => ({...action}))
          }
        });
      }
    }
  });

  return unitList;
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

  const ownArmy = armies.find(a => a.username === room.party.client.username);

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
      username: room.party.client.username,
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

  const ownArmy = armies.find(a => a.username === room.party.client.username);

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
    .map(username => `<div class="social-entry">${username}</div>`)
    .join('');
  followersCount.textContent = socialData.followers.length;

  // Update following
  const followingContent = document.getElementById('following-content');
  const followingCount = document.getElementById('following-count');
  
  followingContent.innerHTML = socialData.following
    .map(username => `
      <div class="social-entry">
        <span>${username}</span>
        <button class="unfollow-button" data-username="${username}">Unfollow</button>
      </div>
    `)
    .join('');
  followingCount.textContent = socialData.following.length;

  // Update following count badge color
  if (socialData.following.length > 0) {
    followingCount.style.backgroundColor = 'red';  // Red background
  } else {
    followingCount.style.backgroundColor = '#8c6b4f';  // Default background
  }

  // Add event listeners to unfollow buttons
  const unfollowButtons = followingContent.querySelectorAll('.unfollow-button');
  unfollowButtons.forEach(button => {
    button.addEventListener('click', (event) => {
      const targetUsername = event.target.getAttribute('data-username');
      showUnfollowPrompt(targetUsername);
    });
  });

  updateFollowersBattleButton();
}

function updateFollowersBattleButton() {
  const button = document.getElementById('followers-battle-button');
  if (!socialData || socialData.followers.length < 3) {
    button.disabled = true;
    button.title = "You need at least 3 followers to use this feature";
  } else {
    button.disabled = false;
    button.title = "";
  }
}

function updateOnlineBattleButton() {
  const button = document.getElementById('online-battle-button');
  const hasArmy = armies.some(a => a.username === room.party.client.username);
  if (!hasArmy) {
    button.disabled = true;
    button.title = "Save an army first to battle online";
  } else {
    button.disabled = false;
    button.title = "";
  }
}

// Subscribe to the 'army' collection
room.collection('army').subscribe((updatedArmies) => {
  armies.length = 0;
  armies.push(...updatedArmies);
  updateArmyList();
  updateOnlineBattleButton(); // Add this line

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

// Subscribe to social data collection
room.collection('social').subscribe((updatedSocial) => {
  // Reset the social data map
  Object.keys(socialDataMap).forEach(key => delete socialDataMap[key]);
  // Populate the social data map
  updatedSocial.forEach((sd) => {
    social