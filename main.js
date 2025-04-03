import { GameState } from './gameState.js';
import { Battle } from './battle.js';
import { UNITS } from './units.js';
import { preloadAssets } from './preloader.js';

// Start preloading assets before initializing the game
preloadAssets().then(() => {
  initializeGame();
});

function initializeGame() {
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
  let heroData = null; // Add hero data variable
  let talentData = null; // Add talent data variable
  let allTalentData = [];

  // Add event listener for talents button directly
  document.getElementById('talents-button').addEventListener('click', showTalentsModal);

  // Experience required per level
  const experiencePerLevel = {
    1: 0,       // Default
    2: 50,
    3: 150,
    4: 350,
    5: 700,
    6: 1200,
    7: 1800,
    8: 2600,
    9: 3600,
    10: 5000,
    11: 6800,
    12: 9000,
    13: 11500,
    14: 14500,
    15: 18000
  };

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
      document.querySelector('.main-title').classList.remove('hidden'); // Show title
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
      'Orc Ogre': 'ogre.webp', 
      'Demon Warrior': 'demonwarrior.webp',
      'Siege Ballista': 'siegeballista.webp'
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
          text += `\n  Bonus damage:\n    +100% vs medium units\n    +50% vs big units`;
        }

        if (action.name === "Smashing Tree") {
          text += `\n  Bonus damage:\n    +50% vs medium units\n    +100% vs small units`;
        }

        if (unit.name === 'Lancer' && action.name === 'Charge') {
          text += `\n  Movement increases next attack damage up to 200%`;
        }

        if (unit.name === 'Bladedancer' && action.name === 'Flank') {
          text += `\n  Teleports to the farthest enemy`;
          text += `\n  Charges: ${unit.actionCharges ? unit.actionCharges['Flank'] || 0 : 0}`;
        }

        if (unit.name === 'Siege Ballista') {
          text += `\n  Always targets the farthest enemy`;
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
    document.querySelector('.social-lists').classList.add('hidden'); // Hide social lists during battle
    const isOnlineBattle = opponentUsername !== null;
    
    // Get opponent's talent data if this is an online battle
    let opponentTalents = null;
    if (isOnlineBattle) {
      const opponentTalentRecord = allTalentData.find(t => t.username === opponentUsername);
      if (opponentTalentRecord) {
        opponentTalents = opponentTalentRecord;
      }
    }
    
    battle = new Battle(canvas, gameState, {
      opponentUsername,
      isOnlineBattle,
      isFollowersBattle: options.isFollowersBattle || false,
      talentData: talentData,
      opponentTalents: opponentTalents,
      onBattleEnd: options.onBattleEnd || function(battleResult) {
        // Gold rewards are now handled in Battle.showResult()
        
        // Calculate gold earned for XP purposes
        let goldReward = 0;
        
        if (battleResult === 'win') {
          if (isOnlineBattle) {
            // Calculate 2% of opponent's army cost
            const enemyArmyCost = battle.calculateEnemyArmyCost();
            goldReward = Math.round(enemyArmyCost * 0.02);
          } else if (options.isFollowersBattle) {
            // Keep the existing reward for followers battles
            goldReward = 10;
          } else {
            // Calculate 1% of opponent's army cost for practice battles
            const enemyArmyCost = battle.calculateEnemyArmyCost();
            goldReward = Math.round(enemyArmyCost * 0.01);
          }
        } else {
          // Keep existing rewards for losses
          goldReward = isOnlineBattle ? 10 : 5;
          if (options.isFollowersBattle) {
            goldReward = 5;
          }
        }

        let timeBonus = 0;
        if (options.isFollowersBattle) {
          const bonusPerFiveSeconds = battleResult === 'win' ? 2 : 1;
          timeBonus = Math.floor(battle.timer / 5) * bonusPerFiveSeconds;
        }

        // Calculate total reward
        let totalReward = goldReward + timeBonus;
        if (battleResult === 'win' && talentData && talentData.pillage > 0) {
          const pillageBonus = Math.floor(totalReward * (talentData.pillage * 0.1));
          totalReward += pillageBonus;
        }
        
        // Add experience equal to gold earned
        addExperience(totalReward);
        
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
        document.querySelector('.social-lists').classList.remove('hidden'); // Show social lists again

        updateGoldDisplay();
        updatePlayerArmyToolbar('main-menu');
      }
    });
    
    // Create talents display for battle
    displayBattleTalents(talentData, opponentTalents);
    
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
          text += `\n  Bonus damage:\n    +100% vs medium units\n    +50% vs big units`;
        }

        if (action.name === "Smashing Tree") {
          text += `\n  Bonus damage:\n    +50% vs medium units\n    +100% vs small units`;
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
          text += `\n  Bonus damage:\n    +100% vs medium units\n    +50% vs big units`;
        }

        if (action.name === "Smashing Tree") {
          text += `\n  Bonus damage:\n    +50% vs medium units\n    +100% vs small units`;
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
            
            // Calculate time bonus for followers battle
            const bonusPerFiveSeconds = battleResult === 'win' ? 2 : 1;
            const timeBonus = Math.floor(battle.timer / 5) * bonusPerFiveSeconds;

            // Calculate gold reward
            let goldReward = battleResult === 'win' ? 10 : 5;

            // Add total rewards
            const totalReward = goldReward + timeBonus;
            gameState.playerGold += totalReward;
            
            // Add experience equal to gold earned
            addExperience(totalReward);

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
      armyUnitsDiv.textContent = 'No units saved';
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
      socialDataMap[sd.username] = sd;
    });

    allSocialData = updatedSocial.slice(); // Store all social data

    // Get the current user's social data
    socialData = socialDataMap[room.party.client.username];
    if (socialData) {
      updateSocialLists();
      updateSocialFeed(); // Update social feed when social data is available
    } else {
      // Create initial social data if none exists
      room.collection('social').create({
        username: room.party.client.username,
        followers: [],
        following: []
      }).then(data => {
        socialDataMap[data.username] = data;
        socialData = data;
        updateSocialLists();
        updateSocialFeed();
      }).catch(err => {
        console.error('Error creating social data:', err);
      });
    }

    checkForSocialChanges();
    updateFollowersBattleButton();
  });

  // Subscribe to 'post' collection
  room.collection('post').subscribe((updatedPosts) => {
    // Update the posts array
    posts = updatedPosts;
    updateSocialFeed();
  });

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
            const followersIndex = targetSocialData.followers.indexOf(room.party.client.username);
            if (followersIndex > -1) {
              targetSocialData.followers.splice(followersIndex, 1);
            }

            // Add player to target user's following list
            if (!targetSocialData.following.includes(room.party.client.username)) {
              targetSocialData.following.push(room.party.client.username);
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
              following: [room.party.client.username]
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
        document.querySelector('.social-lists').classList.remove('hidden'); // Show social lists again
        updateGoldDisplay();
        updatePlayerArmyToolbar('main-menu');
      }
    });
  }

  function handleSocialUpdate(result, opponentUsername) {
    if (!socialData || !opponentUsername) return;

    let opponentSocialData = socialDataMap[opponentUsername];
    if (!opponentSocialData) {
      room.collection('social').create({
        username: opponentUsername,
        followers: [],
        following: []
      }).then(data => {
        socialDataMap[data.username] = data;
        updateSocialData(result, opponentUsername, opponentSocialData);
        
        // Add notification for battle result only if the relationship changed
        if (result === 'win') {
          if (!socialData.followers.includes(opponentUsername)) {
            addNotification(`${opponentUsername} became your follower after losing the battle!`);
          }
        } else {
          addNotification(`You became a follower of ${opponentUsername} after losing the battle.`);
        }
      }).catch(err => {
        console.error('Error creating opponent social data:', err);
      });
    } else {
      updateSocialData(result, opponentUsername, opponentSocialData);
      
      // Add notification for battle result only if the relationship changed
      if (result === 'win') {
        if (!socialData.followers.includes(opponentUsername)) {
          addNotification(`${opponentUsername} became your follower after losing the battle!`);
        }
      } else {
        addNotification(`You became a follower of ${opponentUsername} after losing the battle.`);
      }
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
      if (!opponentSocialData.following.includes(room.party.client.username)) {
        opponentSocialData.following.push(room.party.client.username);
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
      if (!opponentSocialData.followers.includes(room.party.client.username)) {
        opponentSocialData.followers.push(room.party.client.username);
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

  function findClosestArmies(prioritizeNonFollowers = true) {
    if (!armies || !socialData) return [];

    // Get current user's army total gold
    const userArmy = armies.find(a => a.username === room.party.client.username);
    if (!userArmy) return [];
    
    const userTotalGold = userArmy.totalGold || calculateTotalGold(userArmy);

    // Filter out user's own army
    const otherArmies = armies.filter(a => a.username !== room.party.client.username);
    
    // Calculate closest armies by gold difference
    otherArmies.forEach(army => {
      const totalGold = army.totalGold || calculateTotalGold(army);
      army.goldDifference = Math.abs(totalGold - userTotalGold);
      army.isFollower = socialData.followers.includes(army.username);
    });

    // First, filter out followers if prioritizeNonFollowers is true
    let filteredArmies = otherArmies;
    if (prioritizeNonFollowers) {
      const nonFollowers = otherArmies.filter(army => !army.isFollower);
      // Only use non-followers if we have some, otherwise use all armies
      if (nonFollowers.length > 0) {
        filteredArmies = nonFollowers;
      }
    }

    // Sort by gold difference
    filteredArmies.sort((a, b) => a.goldDifference - b.goldDifference);

    // Return top 3 armies
    return filteredArmies.slice(0, 3);
  }

  function updateSocialFeed() {
    const socialFeed = document.getElementById('social-feed');
    if (!socialFeed || !socialData) return;

    // Collect our own posts' ids
    const ourPostIds = posts
      .filter(post => post.author === room.party.client.username)
      .map(post => post.id);

    // Filter posts to include:
    // - Posts authored by ourselves or people we follow
    // - Replies to our posts, regardless of the author
    const relevantUsernames = [room.party.client.username, ...socialData.following];
    const filteredPosts = posts.filter(post =>
      relevantUsernames.includes(post.author) ||
      (post.parent_id && ourPostIds.includes(post.parent_id))
    );

    // Build a mapping from post id to post
    const postsById = {};
    filteredPosts.forEach(post => {
      postsById[post.id] = post;
    });

    // Group replies by parent_id
    const repliesByParentId = {};
    filteredPosts.forEach(post => {
      if (post.parent_id) {
        if (!repliesByParentId[post.parent_id]) {
          repliesByParentId[post.parent_id] = [];
        }
        repliesByParentId[post.parent_id].push(post);
      }
    });

    // Get top-level posts (parent_id == null)
    const topLevelPosts = filteredPosts.filter(post => !post.parent_id);

    // Sort top-level posts by created_at descending
    topLevelPosts.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    // Clear existing feed
    socialFeed.innerHTML = '';

    // Display posts and their replies
    topLevelPosts.forEach(post => {
      const postEntry = createPostEntry(post);

      // Append replies, if any
      const replies = repliesByParentId[post.id];
      if (replies) {
        replies.sort((a, b) => new Date(a.created_at) - new Date(b.created_at)); // Sort replies ascending
        const repliesContainer = document.createElement('div');
        repliesContainer.className = 'post-replies';
        replies.forEach(reply => {
          const replyEntry = createPostEntry(reply, true);
          repliesContainer.appendChild(replyEntry);
        });
        postEntry.appendChild(repliesContainer);
      }

      socialFeed.appendChild(postEntry);
    });
  }

  // New helper function to create post entries
  function createPostEntry(post, isReply = false) {
    const postEntry = document.createElement('div');
    postEntry.className = isReply ? 'post-entry reply-entry' : 'post-entry';

    const postAuthor = document.createElement('div');
    postAuthor.className = 'post-author';
    postAuthor.textContent = post.author;

    const postContent = document.createElement('div');
    postContent.className = 'post-content';
    postContent.textContent = post.content;

    const postTimestamp = document.createElement('div');
    postTimestamp.className = 'post-timestamp';
    postTimestamp.textContent = new Date(post.created_at).toLocaleString();

    postEntry.appendChild(postAuthor);
    postEntry.appendChild(postContent);
    postEntry.appendChild(postTimestamp);

    // If the post is not by the current user and is not a reply, add a Reply button
    if (!isReply && post.author !== room.party.client.username) {
      const replyButton = document.createElement('button');
      replyButton.className = 'reply-button';
      replyButton.textContent = 'Reply';
      replyButton.addEventListener('click', () => {
        showReplyModal(post.id, post.author);
      });
      postEntry.appendChild(replyButton);
    }

    return postEntry;
  }

  // Function to show reply modal
  function showReplyModal(parentId, parentAuthor) {
    // Create modal element
    const modal = document.createElement('div');
    modal.className = 'modal';
    
    modal.innerHTML = `
      <div class="modal-content">
        <p>Replying to ${parentAuthor}</p>
        <textarea id="reply-textarea" placeholder="Enter your reply..." rows="5" cols="30"></textarea>
        <br>
        <button id="submit-reply-button">Reply</button>
        <button id="cancel-reply-button">Cancel</button>
      </div>
    `;
    document.body.appendChild(modal);

    // Event listeners for buttons
    modal.querySelector('#submit-reply-button').addEventListener('click', () => {
      const content = modal.querySelector('#reply-textarea').value.trim();
      if (content.length === 0) {
        alert("Reply cannot be empty.");
        return;
      }
      createPost(content, parentId);
      document.body.removeChild(modal);
    });

    modal.querySelector('#cancel-reply-button').addEventListener('click', () => {
      document.body.removeChild(modal);
    });
  }

  function createPost(content, parentId = null) {
    room.collection('post').create({
      content: content,
      author: room.party.client.username,
      created_at: new Date().toISOString(),
      parent_id: parentId,
    }).then(() => {
      // Post created successfully
    }).catch((error) => {
      console.error('Error creating post:', error);
      alert('Failed to create post.');
    });
  }

  // Event handler for post button
  document.getElementById('post-button').addEventListener('click', () => {
    showPostModal();
  });

  function showPostModal() {
    // Create modal element
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
      <div class="modal-content">
        <textarea id="post-textarea" placeholder="Enter your message..." rows="5" cols="30"></textarea>
        <br>
        <button id="submit-post-button">Post</button>
        <button id="cancel-post-button">Cancel</button>
      </div>
    `;
    document.body.appendChild(modal);

    // Event listeners for buttons
    modal.querySelector('#submit-post-button').addEventListener('click', () => {
      const content = modal.querySelector('#post-textarea').value.trim();
      if (content.length === 0) {
        alert("Post cannot be empty.");
        return;
      }
      createPost(content);
      document.body.removeChild(modal);
    });

    modal.querySelector('#cancel-post-button').addEventListener('click', () => {
      document.body.removeChild(modal);
    });
  }

  function showLeaderboards() {
    // Prepare the leaderboard data
    const leaderboardData = allSocialData.map(user => {
      const armyData = armies.find(a => a.username === user.username);
      return {
        username: user.username,
        followersCount: user.followers ? user.followers.length : 0,
        army: armyData
      };
    });

    // Sort by followers count descending
    leaderboardData.sort((a, b) => b.followersCount - a.followersCount);

    // Take top 100
    const top100 = leaderboardData.slice(0, 100);

    // Create modal div
    const modal = document.createElement('div');
    modal.className = 'modal';
    
    modal.innerHTML = `
      <div class="modal-content">
        <h2>Leaderboard</h2>
        <div id="leaderboard-list">
          <!-- Leaderboard entries will go here -->
        </div>
        <button id="close-leaderboard-button">Close</button>
      </div>
    `;
    document.body.appendChild(modal);

    // Fill the leaderboard list
    const leaderboardList = modal.querySelector('#leaderboard-list');
    leaderboardList.innerHTML = '';

    top100.forEach((user, index) => {
      // Create a div for each entry
      const entry = document.createElement('div');
      entry.className = 'leaderboard-entry';

      let armyHTML = '';
      if (user.army && user.army.army) {
        const armyUnitsDiv = document.createElement('div');
        armyUnitsDiv.className = 'army-units';

        Object.entries(user.army.army).forEach(([unitName, count]) => {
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

        armyHTML = armyUnitsDiv.outerHTML;
      } else {
        armyHTML = '<p>No saved army</p>';
      }

      entry.innerHTML = `
        <div class="leaderboard-rank">${index + 1}</div>
        <div class="leaderboard-info">
          <div class="leaderboard-username">${user.username}</div>
          <div class="leaderboard-followers">Followers: ${user.followersCount}</div>
        </div>
        ${armyHTML}
      `;

      leaderboardList.appendChild(entry);
    });

    // Close button event listener
    modal.querySelector('#close-leaderboard-button').addEventListener('click', () => {
      document.body.removeChild(modal);
    });

    // Add click handler to close when clicking outside modal content
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        document.body.removeChild(modal);
      }
    });
  }

  setupSocialLists();

  // Add observer to monitor main menu visibility
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.target.id === 'main-menu' && !mutation.target.classList.contains('hidden')) {
        // Stop background music if playing
        if (battle && battle.backgroundMusic) {
          battle.backgroundMusic.pause();
          battle.backgroundMusic.currentTime = 0;
        }

        // Stop all unit sounds
        if (battle) {
          Object.values(battle.unitSounds).forEach(sounds => {
            Object.values(sounds).forEach(audio => {
              audio.pause();
              audio.currentTime = 0;
            });
          });
        }
      }
    });
  });

  // Start observing main menu for visibility changes 
  const mainMenuElement = document.getElementById('main-menu');
  observer.observe(mainMenuElement, { 
    attributes: true, 
    attributeFilter: ['class']
  });

  // Initialize gold display when the game starts
  updateGoldDisplay();

  let heroDataCheckInterval = null;

  function checkAndReloadHeroData() {
    if (gameState.playerGold > 1000 && (!heroData || heroData.experience === 0)) {
      room.collection('hero')
        .filter({ username: room.party.client.username })
        .getList()
        .then(existingData => {
          if (existingData.length > 0) {
            heroData = existingData[0];
            updateHeroStats();
          }
        });

      // Also check talents
      room.collection('talents')
        .filter({ username: room.party.client.username })
        .getList()
        .then(existingTalents => {
          if (existingTalents.length > 0) {
            talentData = existingTalents[0];
          }
        });
    }
  }

  // Start the check after initialization
  setTimeout(() => {
    heroDataCheckInterval = setInterval(checkAndReloadHeroData, 2000);
  }, 2000);

  setTimeout(() => {
    room.collection('hero')
      .filter({ username: room.party.client.username })
      .subscribe((existingData) => {
        if (existingData.length > 0) {
          const savedHero = existingData[0];
          // Check if the hero has non-default values
          if (savedHero.experience > 0 || savedHero.talent_points > 0 || savedHero.level > 1) {
            console.log('Loading saved hero data with non-default values:', savedHero);
            heroData = savedHero;
            updateHeroStats();
          }
        }
      });

    // Load talent data
    room.collection('talents')
      .filter({ username: room.party.client.username })
      .subscribe((existingTalents) => {
        if (existingTalents.length > 0) {
          talentData = existingTalents[0];
          console.log('Loaded talent data:', talentData);
        } else {
          // Initialize default talent data
          talentData = {
            username: room.party.client.username,
            magical_resistances: 0,
            tougher_fighters: 0,
            marksmanship: 0,
            pillage: 0,
            improve_armours: 0,
            medium_units_tactics: 0,
            small_units_frenzy: 0,
            ogre_protection: 0,
            knights_training: 0,
            rush_tactics: 0
          };
        }
      });
  }, 1000);

  function updateHeroStats() {
    if (!heroData) return;
    
    const usernameElement = document.getElementById('hero-username');
    const levelElement = document.getElementById('hero-level');
    const talentPointsElement = document.getElementById('hero-talent-points');
    const expFillElement = document.getElementById('hero-exp-fill');
    const expCurrentElement = document.getElementById('hero-exp-current');
    const expNextElement = document.getElementById('hero-exp-next');
    
    // Update displayed values
    usernameElement.textContent = room.party.client.username;
    levelElement.textContent = heroData.level;
    
    // Calculate available talent points as level minus 1 minus spent points
    const spentPoints = (talentData?.magical_resistances || 0) + 
                        (talentData?.tougher_fighters || 0) + 
                        (talentData?.marksmanship || 0) +
                        (talentData?.pillage || 0) +
                        (talentData?.improve_armours || 0) +
                        (talentData?.medium_units_tactics || 0) +
                        (talentData?.small_units_frenzy || 0) +
                        (talentData?.ogre_protection || 0) +
                        (talentData?.knights_training || 0) +
                        (talentData?.rush_tactics || 0);
    const availableTalentPoints = Math.max(0, (heroData.level - 1) - spentPoints);
    talentPointsElement.textContent = availableTalentPoints;
    
    // Calculate experience progress
    const currentExp = heroData.experience;
    const nextLevelExp = experiencePerLevel[heroData.level + 1] || 999999;
    const prevLevelExp = experiencePerLevel[heroData.level] || 0;
    const expNeeded = nextLevelExp - prevLevelExp;
    const expProgress = currentExp - prevLevelExp;
    const expPercentage = Math.min(100, (expProgress / expNeeded) * 100);
    
    // Update experience bar and text
    expFillElement.style.width = `${expPercentage}%`;
    expCurrentElement.textContent = expProgress;
    expNextElement.textContent = expNeeded;

  }

  function addExperience(amount) {
    if (!heroData) return;
    
    // Add experience
    heroData.experience += amount;
    
    // Check for level up
    const nextLevel = heroData.level + 1;
    if (nextLevel <= 10 && heroData.experience >= experiencePerLevel[nextLevel]) {
      heroData.level = nextLevel;
      addNotification(`Level Up! You are now level ${nextLevel} and gained a talent point!`);
    }
    
    // Save to database
    saveHeroData();
    
    // Update UI
    updateHeroStats();
  }

  function saveHeroData() {
    if (!heroData) return;
    
    // Skip saving if all values are default
    if (heroData.level === 1 && heroData.experience === 0) {
      return;
    }
    
    if (heroData.id) {
      // Update existing hero data
      room.collection('hero').update(heroData.id, {
        username: room.party.client.username,
        level: heroData.level,
        experience: heroData.experience
      }).catch(err => {
        console.error('Error updating hero data:', err);
      });
    } else {
      // Create new hero data - check if one already exists using subscribe instead of getList().then
      room.collection('hero')
        .filter({ username: room.party.client.username })
        .subscribe(existingData => {
          if (existingData.length > 0) {
            // Update existing entry instead of creating a new one
            heroData = existingData[0];
            room.collection('hero').update(heroData.id, {
              level: heroData.level,
              experience: heroData.experience
            });
          } else {
            // Only create if no entry exists AND values aren't default
            room.collection('hero').create({
              username: room.party.client.username,
              level: heroData.level,
              experience: heroData.experience
            }).then(data => {
              heroData = data;
              updateHeroStats();
            });
          }
        });
    }
  }

  // Subscribe to the 'hero' collection
  room.collection('hero').filter({ username: room.party.client.username }).subscribe((updatedHeroes) => {
    if (updatedHeroes.length > 0) {
      // Use the first matching hero data
      heroData = updatedHeroes[0];
      
      // If there are multiple entries, keep only the first one
      if (updatedHeroes.length > 1) {
        // Delete additional entries
        for (let i = 1; i < updatedHeroes.length; i++) {
          room.collection('hero').delete(updatedHeroes[i].id)
            .catch(err => console.error('Error deleting duplicate hero data:', err));
        }
      }
    } else {
      // Create initial hero data object but don't save it to the database
      heroData = {
        username: room.party.client.username,
        level: 1,
        experience: 0
      };
    }
    
    updateHeroStats();
  });

  function showTalentsModal() {
    if (!heroData) return;
    
    // Create modal element
    const modal = document.createElement('div');
    modal.className = 'modal';
    
    // Calculate available talent points as level minus 1 minus spent points
    const spentPoints = (talentData?.magical_resistances || 0) + 
                        (talentData?.tougher_fighters || 0) + 
                        (talentData?.marksmanship || 0) +
                        (talentData?.pillage || 0) +
                        (talentData?.improve_armours || 0) +
                        (talentData?.medium_units_tactics || 0) +
                        (talentData?.small_units_frenzy || 0) +
                        (talentData?.ogre_protection || 0) +
                        (talentData?.knights_training || 0) +
                        (talentData?.rush_tactics || 0);
    const availablePoints = Math.max(0, (heroData.level - 1) - spentPoints);
    
    modal.innerHTML = `
      <div class="modal-content talents-modal">
        <h2>Talent Points</h2>
        <p>Available Points: <span id="available-talent-points">${availablePoints}</span></p>
        
        <div class="talent-row">
          <span class="talent-name">Magical Resistances:</span>
          <span class="talent-description">Each point increases magic resistance by +7</span>
          <div class="talent-controls">
            <button class="talent-minus" data-talent="magical_resistances">-</button>
            <span class="talent-value" id="magical_resistances-value">${talentData?.magical_resistances || 0}</span>
            <button class="talent-plus" data-talent="magical_resistances">+</button>
          </div>
        </div>
        
        <div class="talent-row">
          <span class="talent-name">Tougher Fighters:</span>
          <span class="talent-description">Each point increases health of melee units by 10%</span>
          <div class="talent-controls">
            <button class="talent-minus" data-talent="tougher_fighters">-</button>
            <span class="talent-value" id="tougher_fighters-value">${talentData?.tougher_fighters || 0}</span>
            <button class="talent-plus" data-talent="tougher_fighters">+</button>
          </div>
        </div>
        
        <div class="talent-row">
          <span class="talent-name">Marksmanship:</span>
          <span class="talent-description">Each point increases range of ranged units by 5%</span>
          <div class="talent-controls">
            <button class="talent-minus" data-talent="marksmanship">-</button>
            <span class="talent-value" id="marksmanship-value">${talentData?.marksmanship || 0}</span>
            <button class="talent-plus" data-talent="marksmanship">+</button>
          </div>
        </div>
        
        <div class="talent-row">
          <span class="talent-name">Pillage:</span>
          <span class="talent-description">Each point increases gold from victories by 10%</span>
          <div class="talent-controls">
            <button class="talent-minus" data-talent="pillage">-</button>
            <span class="talent-value" id="pillage-value">${talentData?.pillage || 0}</span>
            <button class="talent-plus" data-talent="pillage">+</button>
          </div>
        </div>
        
        <div class="talent-row">
          <span class="talent-name">Improve Armours:</span>
          <span class="talent-description">Each point increases armor of all units by +7</span>
          <div class="talent-controls">
            <button class="talent-minus" data-talent="improve_armours">-</button>
            <span class="talent-value" id="improve_armours-value">${talentData?.improve_armours || 0}</span>
            <button class="talent-plus" data-talent="improve_armours">+</button>
          </div>
        </div>
        
        <div class="talent-row">
          <span class="talent-name">Medium Units Tactics:</span>
          <span class="talent-description">Each point increases health and damage of medium units by 5%</span>
          <div class="talent-controls">
            <button class="talent-minus" data-talent="medium_units_tactics">-</button>
            <span class="talent-value" id="medium_units_tactics-value">${talentData?.medium_units_tactics || 0}</span>
            <button class="talent-plus" data-talent="medium_units_tactics">+</button>
          </div>
        </div>
        
        <div class="talent-row">
          <span class="talent-name">Small Units Frenzy:</span>
          <span class="talent-description">Each point increases damage of small units by 8% but decreases health by 8%</span>
          <div class="talent-controls">
            <button class="talent-minus" data-talent="small_units_frenzy">-</button>
            <span class="talent-value" id="small_units_frenzy-value">${talentData?.small_units_frenzy || 0}</span>
            <button class="talent-plus" data-talent="small_units_frenzy">+</button>
          </div>
        </div>
        
        <div class="talent-row">
          <span class="talent-name">Ogre Protection:</span>
          <span class="talent-description">Each point increases Orc Ogre's armor and magic resistance by +10</span>
          <div class="talent-controls">
            <button class="talent-minus" data-talent="ogre_protection">-</button>
            <span class="talent-value" id="ogre_protection-value">${talentData?.ogre_protection || 0}</span>
            <button class="talent-plus" data-talent="ogre_protection">+</button>
          </div>
        </div>
        
        <div class="talent-row">
          <span class="talent-name">Knight's Training:</span>
          <span class="talent-description">Each point decreases Knight's action duration by 10%</span>
          <div class="talent-controls">
            <button class="talent-minus" data-talent="knights_training">-</button>
            <span class="talent-value" id="knights_training-value">${talentData?.knights_training || 0}</span>
            <button class="talent-plus" data-talent="knights_training">+</button>
          </div>
        </div>
        
        <div class="talent-row">
          <span class="talent-name">Rush Tactics:</span>
          <span class="talent-description">Each point increases all units' movement speed by +20</span>
          <div class="talent-controls">
            <button class="talent-minus" data-talent="rush_tactics">-</button>
            <span class="talent-value" id="rush_tactics-value">${talentData?.rush_tactics || 0}</span>
            <button class="talent-plus" data-talent="rush_tactics">+</button>
          </div>
        </div>
        
        <div class="talent-buttons">
          <button id="save-talents-button">Save</button>
          <button id="cancel-talents-button">Cancel</button>
        </div>
      </div>
    `;
    
    document.body.appendChild(modal);
    
    // Store the initial state for comparison later
    const initialTalentState = {
      magical_resistances: talentData?.magical_resistances || 0,
      tougher_fighters: talentData?.tougher_fighters || 0,
      marksmanship: talentData?.marksmanship || 0,
      pillage: talentData?.pillage || 0,
      improve_armours: talentData?.improve_armours || 0,
      medium_units_tactics: talentData?.medium_units_tactics || 0,
      small_units_frenzy: talentData?.small_units_frenzy || 0,
      ogre_protection: talentData?.ogre_protection || 0,
      knights_training: talentData?.knights_training || 0,
      rush_tactics: talentData?.rush_tactics || 0
    };
    
    // Current state during editing
    const currentState = { ...initialTalentState };
    
    // Function to update UI based on current state
    function updateTalentUI() {
      // Update talent values
      for (const talent in currentState) {
        const valueElement = document.getElementById(`${talent}-value`);
        if (valueElement) {
          valueElement.textContent = currentState[talent];
        }
      }
      
      // Calculate and update available points based on level minus 1 minus spent points
      const spentPoints = Object.values(currentState).reduce((a, b) => a + b, 0);
      const availableElement = document.getElementById('available-talent-points');
      if (availableElement) {
        availableElement.textContent = Math.max(0, (heroData.level - 1) - spentPoints);
      }
      
      // Enable/disable buttons based on constraints
      const availablePointsRemaining = Math.max(0, (heroData.level - 1) - spentPoints);
      
      // Handle plus buttons
      const plusButtons = modal.querySelectorAll('.talent-plus');
      plusButtons.forEach(button => {
        const talent = button.getAttribute('data-talent');
        // Disable if at max points (3) or no points left
        button.disabled = currentState[talent] >= 3 || availablePointsRemaining <= 0;
      });
      
      // Handle minus buttons
      const minusButtons = modal.querySelectorAll('.talent-minus');
      minusButtons.forEach(button => {
        const talent = button.getAttribute('data-talent');
        // Disable if at 0 points
        button.disabled = currentState[talent] <= 0;
      });
    }
    
    // Initialize UI state
    updateTalentUI();
    
    // Add event listeners for talent buttons
    modal.querySelectorAll('.talent-plus').forEach(button => {
      button.addEventListener('click', () => {
        const talent = button.getAttribute('data-talent');
        if (currentState[talent] < 3) {
          currentState[talent]++;
          updateTalentUI();
        }
      });
    });
    
    modal.querySelectorAll('.talent-minus').forEach(button => {
      button.addEventListener('click', () => {
        const talent = button.getAttribute('data-talent');
        if (currentState[talent] > 0) {
          currentState[talent]--;
          updateTalentUI();
        }
      });
    });
    
    // Save button
    modal.querySelector('#save-talents-button').addEventListener('click', () => {
      // Calculate total points allocated
      const totalAllocated = Object.values(currentState).reduce((a, b) => a + b, 0);
      
      // Check if we have enough points
      if (totalAllocated <= heroData.level - 1) {
        // Save to database
        saveTalents(currentState);
        document.body.removeChild(modal);
      } else {
        alert('You have allocated more points than available!');
      }
    });
    
    // Cancel button
    modal.querySelector('#cancel-talents-button').addEventListener('click', () => {
      document.body.removeChild(modal);
    });
    
    // Add click handler to close when clicking outside modal content
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        document.body.removeChild(modal);
      }
    });
  }

  function saveTalents(talents) {
    if (!talentData || !talentData.id) {
      // Create new talent data
      room.collection('talents').create({
        username: room.party.client.username,
        magical_resistances: talents.magical_resistances,
        tougher_fighters: talents.tougher_fighters,
        marksmanship: talents.marksmanship,
        pillage: talents.pillage,
        improve_armours: talents.improve_armours,
        medium_units_tactics: talents.medium_units_tactics,
        small_units_frenzy: talents.small_units_frenzy,
        ogre_protection: talents.ogre_protection,
        knights_training: talents.knights_training,
        rush_tactics: talents.rush_tactics
      }).then(data => {
        talentData = data;
        console.log('Created new talent data:', talentData);
        updateHeroStats(); // Update hero stats after saving
      }).catch(err => {
        console.error('Error creating talent data:', err);
      });
    } else {
      // Update existing talent data
      room.collection('talents').update(talentData.id, {
        magical_resistances: talents.magical_resistances,
        tougher_fighters: talents.tougher_fighters,
        marksmanship: talents.marksmanship,
        pillage: talents.pillage,
        improve_armours: talents.improve_armours,
        medium_units_tactics: talents.medium_units_tactics,
        small_units_frenzy: talents.small_units_frenzy,
        ogre_protection: talents.ogre_protection,
        knights_training: talents.knights_training,
        rush_tactics: talents.rush_tactics
      }).then(() => {
        talentData.magical_resistances = talents.magical_resistances;
        talentData.tougher_fighters = talents.tougher_fighters;
        talentData.marksmanship = talents.marksmanship;
        talentData.pillage = talents.pillage;
        talentData.improve_armours = talents.improve_armours;
        talentData.medium_units_tactics = talents.medium_units_tactics;
        talentData.small_units_frenzy = talents.small_units_frenzy;
        talentData.ogre_protection = talents.ogre_protection;
        talentData.knights_training = talents.knights_training;
        talentData.rush_tactics = talents.rush_tactics;
        console.log('Updated talent data:', talentData);
        updateHeroStats(); // Update hero stats after saving
      }).catch(err => {
        console.error('Error updating talent data:', err);
      });
    }
  }

  function applyTalents(unit, talents) {
    // Apply Magical Resistances talent
    if (talents.magical_resistances > 0) {
      unit.stats.protection += talents.magical_resistances * 7;
    }
    
    // Apply Tougher Fighters talent (for units with range < 125)
    if (talents.tougher_fighters > 0 && unit.stats.range < 125) {
      const healthBonus = 1 + (talents.tougher_fighters * 0.1);
      unit.stats.baseHealth = Math.floor(unit.stats.baseHealth * healthBonus);
      unit.stats.health = unit.stats.baseHealth;
    }
    
    // Apply Marksmanship talent (for units with range >= 125)
    if (talents.marksmanship > 0 && unit.stats.range >= 125) {
      const rangeBonus = 1 + (talents.marksmanship * 0.05);
      unit.stats.range = Math.floor(unit.stats.range * rangeBonus);
    }
    
    // Apply Improve Armours talent (for all units)
    if (talents.improve_armours > 0) {
      unit.stats.armor += talents.improve_armours * 7;
    }
    
    // Apply Medium Units Tactics talent (for medium-sized units)
    if (talents.medium_units_tactics > 0 && unit.stats.size === "medium") {
      const mediumBonus = 1 + (talents.medium_units_tactics * 0.05);
      // Apply to health
      unit.stats.baseHealth = Math.floor(unit.stats.baseHealth * mediumBonus);
      unit.stats.health = unit.stats.baseHealth;
      
      // Apply to damage for all actions
      unit.stats.possibleActions.forEach(action => {
        if (action.damage) {
          action.damage = Math.floor(action.damage * mediumBonus);
        }
      });
    }
    
    // Apply Small Units Frenzy talent (for small-sized units)
    if (talents.small_units_frenzy > 0 && unit.stats.size === "small") {
      const damageFrenzyBonus = 1 + (talents.small_units_frenzy * 0.08);
      const healthPenalty = 1 - (talents.small_units_frenzy * 0.08);
      
      // Apply damage bonus
      unit.stats.possibleActions.forEach(action => {
        if (action.damage) {
          action.damage = Math.floor(action.damage * damageFrenzyBonus);
        }
      });
      
      // Apply health penalty
      unit.stats.baseHealth = Math.floor(unit.stats.baseHealth * healthPenalty);
      unit.stats.health = unit.stats.baseHealth;
    }
    
    // Apply Ogre Protection talent (for Orc Ogre units)
    if (talents.ogre_protection > 0 && unit.name === "Orc Ogre") {
      unit.stats.armor += talents.ogre_protection * 10;
      unit.stats.protection += talents.ogre_protection * 10;
    }
    
    // Apply Knight's Training talent (for Knight units)
    if (talents.knights_training > 0 && unit.name === "Knight") {
      const durationReduction = 1 - (talents.knights_training * 0.1);
      unit.stats.possibleActions.forEach(action => {
        if (action.duration) {
          action.duration *= durationReduction;
        }
      });
    }
    
    // Apply Rush Tactics talent (for all units)
    if (talents.rush_tactics > 0) {
      unit.stats.movementSpeed += talents.rush_tactics * 20;
    }
  }

  function formatTalentText(talents, prefix) {
    if (!talents) return '';
    
    const talentItems = [];
    
    if (talents.magical_resistances > 0) {
      talentItems.push(`Magic Resist +${talents.magical_resistances * 7}`);
    }
    
    if (talents.tougher_fighters > 0) {
      talentItems.push(`Melee HP +${talents.tougher_fighters * 10}%`);
    }
    
    if (talents.marksmanship > 0) {
      talentItems.push(`Range +${talents.marksmanship * 5}%`);
    }
    
    if (talents.pillage > 0) {
      talentItems.push(`Gold +${talents.pillage * 10}%`);
    }
    
    if (talents.improve_armours > 0) {
      talentItems.push(`Armor +${talents.improve_armours * 7}`);
    }
    
    if (talents.medium_units_tactics > 0) {
      talentItems.push(`Medium Units +${talents.medium_units_tactics * 5}%`);
    }
    
    if (talents.small_units_frenzy > 0) {
      talentItems.push(`Small DMG +${talents.small_units_frenzy * 8}%`);
    }
    
    if (talents.ogre_protection > 0) {
      talentItems.push(`Ogre DEF +${talents.ogre_protection * 10}`);
    }
    
    if (talents.knights_training > 0) {
      talentItems.push(`Knight SPD +${talents.knights_training * 10}%`);
    }
    
    if (talents.rush_tactics > 0) {
      talentItems.push(`Move Speed +${talents.rush_tactics * 20}`);
    }
    
    if (talentItems.length === 0) {
      return `<div class="talent-header">${prefix} Talents: None</div>`;
    }
    
    return `
      <div class="talent-header">${prefix} Talents:</div>
      <div class="talent-list">
        ${talentItems.map(item => `<div class="talent-item">${item}</div>`).join('')}
      </div>
    `;
  }

  // Subscribe to the talents collection
  room.collection('talents').subscribe((updatedTalents) => {
    allTalentData = updatedTalents;
    
    // Find current user's talents
    const userTalents = updatedTalents.find(t => t.username === room.party.client.username);
    if (userTalents) {
      talentData = userTalents;
    }
  });

  function displayBattleTalents(playerTalents, opponentTalents) {
    // Remove any existing talents display
    const existingDisplay = document.getElementById('battle-talents-display');
    if (existingDisplay) {
      existingDisplay.remove();
    }
    
    // Create the talents display element
    const talentsDisplay = document.createElement('div');
    talentsDisplay.id = 'battle-talents-display';
    talentsDisplay.className = 'battle-talents-display';
    
    // Format player talents
    const playerTalentText = formatTalentText(playerTalents, "Your");
    
    // Format opponent talents if available
    let opponentTalentText = '';
    if (opponentTalents) {
      opponentTalentText = formatTalentText(opponentTalents, "Opponent's");
    }
    
    talentsDisplay.innerHTML = `
      <div class="battle-talents-container">
        <div class="player-talents">
          ${playerTalentText}
        </div>
        ${opponentTalentText ? `
          <div class="opponent-talents">
            ${opponentTalentText}
          </div>
        ` : ''}
      </div>
    `;
    
    // Append to the battle phase
    document.getElementById('battle-phase').appendChild(talentsDisplay);
  }
}