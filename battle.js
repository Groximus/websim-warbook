export class Battle {
  constructor(canvas, gameState, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.gameState = gameState;
    this.lastTimestamp = 0;
    this.onBattleEnd = options.onBattleEnd || function() {};
    this.isOnlineBattle = options.isOnlineBattle || false;
    this.options = options; // Keep the options for later use
    this.canvas.width = 1200;
    this.canvas.height = 600;

    this.effectDurations = {
      "stun": 2.0,
      "poison": 3.0
    };

    this.actionCheckInterval = 100; // 100ms
    this.lastActionCheck = {};

    this.unitSprites = {
      Knight: {
        idle: 'swordman.webp',
        actions: {
          Slash: { sprite: 'swordman-attack.webp', triggerTime: 0.4 },
          "Shield Bash": { sprite: 'swordman-shield.webp', triggerTime: 0.4 }
        }
      },
      Crossbowman: {
        idle: 'crossbowman.webp',
        actions: {
          Shoot: { sprite: 'crossbowman-attack.webp', triggerTime: 0.4 }
        }
      },
      Ranger: {
        idle: 'elfarcher.webp',
        actions: {
          "Precise Shot": { sprite: 'elfarcher-attack.webp', triggerTime: 0.4 },
          "Poison Arrow": { sprite: 'elfarcher-attack.webp', triggerTime: 0.4 }
        }
      },
      Bladedancer: {
        idle: 'bladedancer.webp',
        actions: {
          "Swift Strike": { sprite: 'bladedancer-attack.webp', triggerTime: 0.4 },
          "Nature's Fury": { sprite: 'bladedancer-attack.webp', triggerTime: 0.4 },
          Flank: { sprite: 'bladedancer-attack.webp', triggerTime: 0.4 }
        }
      },
      Berserker: {
        idle: 'orcwarrior.webp',
        actions: {
          "Rage Strike": { sprite: 'orcwarrior-attack.webp', triggerTime: 0.4 },
          "Blood Frenzy": { sprite: 'orcwarrior-attack2.webp', triggerTime: 0.4 }
        }
      },
      Shaman: {
        idle: 'orcshaman.webp',
        actions: {
          "Lightning Bolt": { sprite: 'orcshaman-attack.webp', triggerTime: 0.4 },
          "Chain Lightning": { sprite: 'orcshaman-attack.webp', triggerTime: 0.4 }
        }
      },
      Lancer: {
        idle: 'Lancer.webp',
        actions: {
          Thrust: { sprite: 'Lancer-attack.webp', triggerTime: 0.4 }
        }
      },
      "Swamp Monster": {
        idle: 'swampmonster.webp',
        actions: {
          "Claw Attack": { sprite: 'swampmonster-attack.webp', triggerTime: 0.4 },
          "Tail Swipe": { sprite: 'swampmonster-attack.webp', triggerTime: 0.4 }
        }
      },
      "Beast Slayer": {
        idle: 'beastslayer.webp',
        actions: {
          "Huge Sword": { sprite: 'beastslayer-attack.webp', triggerTime: 0.4 }
        }
      },
      "Orc Ogre": {
        idle: 'beastslayer.webp',  
        actions: {
          "Smashing Tree": { sprite: 'beastslayer-attack.webp', triggerTime: 0.4 }
        }
      },
      "Demon Warrior": {
        idle: 'orcshaman.webp',
        actions: {
          "Flaming Sword": { sprite: 'orcshaman-attack.webp', triggerTime: 0.4 }
        }
      }
    };

    this.sprites = {};
    for (const [unitType, spriteData] of Object.entries(this.unitSprites)) {
      this.sprites[unitType] = {
        idle: new Image()
      };
      this.sprites[unitType].idle.src = spriteData.idle;

      this.sprites[unitType].actions = {};
      for (const [actionName, actionData] of Object.entries(spriteData.actions)) {
        this.sprites[unitType].actions[actionName] = new Image();
        this.sprites[unitType].actions[actionName].src = actionData.sprite;
      }
    }

    this.spriteSize = {
      width: 64,   
      height: 64   
    };

    this.showHUD = true;
    this.setupHUDToggle();

    this.timer = 0;
    this.gameOver = false;
    this.battleResult = null;
    this.checkResultInterval = null;

    this.timerDisplay = document.createElement('div');
    this.timerDisplay.style.cssText = `
      position: fixed;
      top: 105px;
      right: 20px;
      font-size: 24px;
      background: rgba(212, 163, 115, 0.8);
      padding: 10px 20px;
      border-radius: 8px;
      z-index: 1001;
      color: #3b2d1f;
    `;
    document.body.appendChild(this.timerDisplay);

    this.resultDisplay = document.createElement('div');
    this.resultDisplay.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: rgba(0, 0, 0, 0.9);
      padding: 20px;
      border-radius: 8px;
      text-align: center;
      display: none;
      z-index: 1002;
    `;
    document.body.appendChild(this.resultDisplay);

    // Initialize paused state
    this.isPaused = false;

    // Add sound effects handling
    this.unitSounds = {
      Knight: {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-dead.mp3')
      },
      Crossbowman: {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/archer-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-dead.mp3')
      },
      Ranger: {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/archer-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-dead.mp3')
      },
      Bladedancer: {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-dead.mp3')
      },
      Berserker: {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/sound-placeholder.mp3')
      },
      Shaman: {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/shaman-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/sound-placeholder.mp3')
      },
      Lancer: {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/lancer-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/lancer-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/lancer-dead.mp3')
      },
      "Swamp Monster": {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swamp%20monster-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swamp%20monster-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swamp%20monster-dead.mp3')
      },
      "Beast Slayer": {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/sound-placeholder.mp3')
      },
      "Orc Ogre": {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/sound-placeholder.mp3')
      },
      "Demon Warrior": {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/sound-placeholder.mp3')
      }
    };

    this.baseVolume = window.baseVolume ?? 1.0;

    // Setup initial volumes for all sounds
    Object.values(this.unitSounds).forEach(sounds => {
      Object.values(sounds).forEach(audio => {
        // Ensure volume is always a finite number between 0 and 1
        audio.volume = Math.min(1, Math.max(0, 0.3 * this.baseVolume));
      });
    });

    // Add volume getter/setter that uses the global baseVolume
    Object.defineProperty(this, 'baseVolume', {
      get: function() {
        return window.baseVolume;
      },
      set: function(value) {
        window.baseVolume = value;
        this.updateAllVolumes();
      }
    });

    // Add audio handling
    this.backgroundMusic = new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/battlesong3.mp3');
    this.backgroundMusic.loop = true;

    // Handle battle end cleanup for music
    const originalOnBattleEnd = options.onBattleEnd || function() {};
    options.onBattleEnd = (result) => {
      this.backgroundMusic.pause();
      this.backgroundMusic.currentTime = 0;
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      originalOnBattleEnd(result);
    };

    // Add visibility change handler
    this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  updateAllVolumes() {
    // Ensure volume is always a finite number between 0 and 1
    const safeVolume = Math.min(1, Math.max(0, 0.3 * this.baseVolume));
    
    // Update background music volume if it exists
    if (this.backgroundMusic) {
      this.backgroundMusic.volume = safeVolume;
    }

    // Update all unit sounds
    Object.values(this.unitSounds).forEach(sounds => {
      Object.values(sounds).forEach(audio => {
        audio.volume = safeVolume; 
      });
    });
  }

  handleVisibilityChange() {
    if (document.hidden) {
      // Page is hidden/minimized - set flag to pause game updates
      this.isPaused = true;
    } else {
      // Page is visible again - resume game updates
      this.isPaused = false;
      // Reset lastTimestamp to prevent big deltaTime
      this.lastTimestamp = null;
    }
  }

  setupHUDToggle() {
    const hudToggle = document.getElementById('hud-toggle');
    hudToggle.addEventListener('click', () => {
      this.showHUD = !this.showHUD;
      hudToggle.textContent = `Show HUD: ${this.showHUD ? 'ON' : 'OFF'}`;
    });
  }

  start() {
    // Ensure volume is a finite number between 0 and 1 
    const safeVolume = Math.min(1, Math.max(0, 0.3 * this.baseVolume));
    this.backgroundMusic.volume = safeVolume;
    
    this.backgroundMusic.play().catch(e => {
      console.warn('Could not autoplay battle music:', e);
    });
    
    // Initialize all unit sound volumes with safe values
    Object.values(this.unitSounds).forEach(sounds => {
      Object.values(sounds).forEach(audio => {
        audio.volume = safeVolume;
      });
    });
    
    this.gameState.prepareSpawnQueues();
    this.scheduleSpawns();
    this.animate();
    this.checkResultInterval = setInterval(() => this.checkGameResult(), 1000);
  }

  scheduleSpawns() {
    const scheduleNextSpawn = (side) => {
      const queue = this.gameState.spawnQueue[side];
      if (queue.length > 0) {
        // Pick a random index
        const randomIndex = Math.floor(Math.random() * queue.length);
        // Get random unit and remove it from queue
        const unit = queue.splice(randomIndex, 1)[0];
        const delay = 300 + Math.random() * 500;
        
        setTimeout(() => {
          this.spawnUnit(unit, side);
          scheduleNextSpawn(side);
        }, delay);
      }
    };

    scheduleNextSpawn('player');
    scheduleNextSpawn('ai');
  }

  spawnUnit(unit, side) {
    const y = 100 + Math.random() * 400;
    const spawnedUnit = {
      ...unit,
      stats: {
        ...unit.stats,
        possibleActions: unit.stats.possibleActions.map(action => ({ ...action }))
      },
      x: side === 'player' ? 50 : this.canvas.width - 50,
      y,
      currentTarget: null,
      currentAction: null,
      side,
      effects: []
    };

    spawnedUnit.actionCharges = {};
    for (const action of spawnedUnit.stats.possibleActions) {
      if (action.charges) {
        spawnedUnit.actionCharges[action.name] = action.charges;
      }
    }

    this.gameState.activeUnits[side].push(spawnedUnit);
  }

  animate(timestamp) {
    if (!this.gameOver) {
      if (!this.isPaused) {
        // Only update deltaTime if game is not paused
        let deltaTime = 0;
        if (this.lastTimestamp) {
          deltaTime = (timestamp - this.lastTimestamp) / 1000;
        }
        this.lastTimestamp = timestamp;

        this.timer += deltaTime;
        this.timerDisplay.textContent = `Time: ${Math.floor(this.timer)}s`;

        this.update(deltaTime);
        this.render();
      } else {
        // When game is paused, reset lastTimestamp to prevent big deltaTime
        this.lastTimestamp = null;
      }

      requestAnimationFrame((ts) => this.animate(ts));
    }
  }

  update(deltaTime) {
    for (const side of ['player', 'ai']) {
      for (const unit of this.gameState.activeUnits[side]) {
        this.updateUnit(unit, deltaTime);
        
        // Check if we need to play the action sound
        if (unit.currentAction && unit.currentTarget && unit.currentAction.name !== "Walk" && unit.currentAction.name !== "Charge") {
          const timeRemaining = unit.currentAction.duration - unit.currentAction.progress;
          // Play sound 400ms before action completes
          if (timeRemaining <= 0.4 && !unit.currentAction.soundPlayed) {
            try {
              this.unitSounds[unit.name].action.currentTime = 0;
              this.unitSounds[unit.name].action.play().catch(e => console.warn('Could not play action sound:', e));
              unit.currentAction.soundPlayed = true;
            } catch(e) {
              console.warn('Error playing action sound:', e);
            }
          }
        }
      }
    }
  }

  updateUnit(unit, deltaTime) {
    if (!this.lastActionCheck[unit]) {
      this.lastActionCheck[unit] = 0;
    }
    this.lastActionCheck[unit] += deltaTime * 1000;

    this.updateEffects(unit, deltaTime);

    if (this.lastActionCheck[unit] >= this.actionCheckInterval) {
      unit.currentTarget = this.findTarget(unit);
      this.lastActionCheck[unit] = 0;
    }

    if (unit.name === "Lancer" && unit.currentTarget) {
      const dist = this.getDistance(unit, unit.currentTarget);
      
      if (dist > unit.stats.range) {
        if (!unit.stats.chargeBonus) unit.stats.chargeBonus = 0;
        unit.stats.chargeBonus = Math.min(200, unit.stats.chargeBonus + 10);
        unit.currentAction = { name: "Charge" };
      } else {
        if (unit.currentAction?.name === "Charge") {
          unit.currentAction = {
            name: "Thrust",
            duration: this.getDurationForAction(unit, "Thrust"),
            progress: 0,
            damage: unit.stats.possibleActions.find(a => a.name === "Thrust").damage * 
                    (1 + unit.stats.chargeBonus / 100),
            type: "physical"
          };
          unit.stats.chargeBonus = 0;
        }
      }
    }

    if (unit.currentTarget) {
      const dist = this.getDistance(unit, unit.currentTarget);
      
      if (dist > unit.stats.range) {
        if (unit.name === "Lancer") {
          this.moveTowardsTarget(unit, deltaTime);
        } else {
          this.moveTowardsTarget(unit, deltaTime);
          unit.currentAction = { name: "Walk" };
        }
      } else {
        if (!unit.currentAction || unit.currentAction.name === "Walk" || unit.currentAction.name === "Charge") {
          this.selectNewAction(unit);
        }
        if (unit.currentAction && unit.currentAction.name !== "Walk") {
          if (!this.hasEffect(unit, "stun")) {
            unit.currentAction.progress += deltaTime;
          }
          
          if (unit.currentAction.progress >= unit.currentAction.duration) {
            this.executeAction(unit);
            unit.currentAction = null;
          }
        }
      }
    }

    this.resolveCollisions(unit);
  }

  getDurationForAction(unit, actionName) {
    const action = unit.stats.possibleActions.find(a => a.name === actionName);
    return action.duration || 2.0;
  }

  executeAction(unit) {
    // Play the action sound if the action has one
    if (unit && this.unitSounds[unit.name] && unit.currentAction.name !== "Walk") {
      try {
        this.unitSounds[unit.name].action.play().catch(e => console.warn('Could not play action sound:', e));
      } catch(e) {
        console.warn('Error playing action sound:', e);
      }
    }

    if (!unit.currentAction || !unit.currentTarget) return;

    if (unit.currentAction.effect === 'teleport') {
      this.executeTeleportAction(unit);
      return;
    }

    if (unit.currentAction.damage) {
      if (unit.currentAction.areaEffect && unit.currentAction.areaTargets) {
        this.executeAreaAction(unit);
      } else {
        this.executeDirectAction(unit);
      }
    }
  }

  executeTeleportAction(unit) {
    const enemySide = unit.side === 'player' ? 'ai' : 'player';
    const enemies = this.gameState.activeUnits[enemySide];

    if (enemies.length === 0) return;

    let farthestEnemy = enemies[0];
    let maxDistance = this.getDistance(unit, enemies[0]);
    for (const enemy of enemies) {
      const distance = this.getDistance(unit, enemy);
      if (distance > maxDistance) {
        maxDistance = distance;
        farthestEnemy = enemy;
      }
    }

    unit.x = farthestEnemy.x + (unit.side === 'player' ? -50 : 50);
    unit.y = farthestEnemy.y;

    this.keepUnitInBounds(unit);

    unit.currentTarget = farthestEnemy;
  }

  executeAreaAction(unit) {
    const range = unit.currentAction.name === "Tail Swipe" 
      ? unit.stats.range + 30
      : unit.stats.range;

    const enemySide = unit.side === 'player' ? 'ai' : 'player';
    const targets = this.gameState.activeUnits[enemySide]
      .filter(enemy => this.getDistance(unit, enemy) <= range);

    for (const target of targets) {
      const actionEffect = {
        damage: unit.currentAction.damage,
        type: unit.currentAction.type,
        sizeMultiplier: unit.currentAction.sizeMultiplier
      };
      const damage = this.calculateDamage(actionEffect, target);
      target.stats.health -= damage;
      
      // Play damage sound
      this.playDamageSound(target);
      
      if (target.stats.health <= 0) {
        this.removeUnit(target);
      }
    }
  }

  executeDirectAction(unit) {
    if (!unit.currentAction || !unit.currentTarget) return;

    const actionEffect = {
      damage: unit.currentAction.damage,
      type: unit.currentAction.type,
      effect: unit.currentAction.effect,
      chainDamage: unit.currentAction.chainDamage,
      sizeMultiplier: unit.currentAction.sizeMultiplier
    };

    if (actionEffect.chainDamage) {
      this.executeChainAction(unit, actionEffect);
    } else {
      const damage = this.calculateDamage(actionEffect, unit.currentTarget);
      unit.currentTarget.stats.health -= damage;
      
      // Play damage sound
      this.playDamageSound(unit.currentTarget);

      // Only apply stun effect if target is not a big unit
      if (unit.currentAction.effect === "stun" && unit.currentTarget.stats.size === "big") {
        // Don't apply stun effect to big units
      } else if (unit.currentAction.effect) {
        this.addEffect(unit.currentTarget, unit.currentAction.effect);
      }

      if (unit.currentTarget.stats.health <= 0) {
        this.removeUnit(unit.currentTarget);
        unit.currentTarget = null;
      }
    }
  }

  executeChainAction(unit, actionEffect) {
    const maxChains = actionEffect.maxChains || 3;
    let targets = [unit.currentTarget];
    const enemySide = unit.side === 'player' ? 'ai' : 'player';
    let currentTarget = unit.currentTarget;

    for (let i = 0; i < maxChains - 1; i++) {
      const enemies = this.gameState.activeUnits[enemySide]
        .filter(enemy => !targets.includes(enemy))
        .sort((a, b) => this.getDistance(currentTarget, a) - this.getDistance(currentTarget, b));

      if (enemies.length === 0) break;

      currentTarget = enemies[0];
      targets.push(currentTarget);
    }

    let first = true;
    for (const target of targets) {
      let damageToApply;
      if (first) {
        damageToApply = actionEffect.damage;
        first = false;
      } else {
        if (actionEffect.chainDamagePercentage !== undefined) {
          damageToApply = actionEffect.damage * actionEffect.chainDamagePercentage;
        } else {
          damageToApply = actionEffect.damage;
        }
      }
      const chainActionEffect = {
        ...actionEffect,
        damage: damageToApply
      };
      const damage = this.calculateDamage(chainActionEffect, target);
      target.stats.health -= damage;

      // Play damage sound
      this.playDamageSound(target);

      // Only apply stun effect if target is not a big unit
      if (unit.currentAction.effect === "stun" && target.stats.size === "big") {
        // Do not apply stun to big units
      } else if (unit.currentAction.effect) {
        this.addEffect(target, unit.currentAction.effect);
      }

      if (target.stats.health <= 0) {
        this.removeUnit(target);
        if (target === unit.currentTarget) {
          unit.currentTarget = null;
        }
      }
    }
  }

  calculateDamage(action, target) {
    let damage = action.damage;
    
    if (action.sizeMultiplier && target.stats.size) {
      const multiplier = action.sizeMultiplier[target.stats.size] || 1;
      damage *= multiplier;
    }

    let reduction = 0;
    if (action.type === 'physical') {
      reduction = target.stats.armor;
    } else if (action.type === 'magical') {
      reduction = target.stats.protection;
    }
    return damage * (1 - reduction / 100);
  }

  removeUnit(unit) {
    if (unit && this.unitSounds[unit.name]) {
      this.unitSounds[unit.name].death.play().catch(e => console.warn('Could not play death sound:', e));
    }
    const side = unit.side;
    const index = this.gameState.activeUnits[side].indexOf(unit);
    if (index > -1) {
      this.gameState.activeUnits[side].splice(index, 1);
      delete this.lastActionCheck[unit];
    }
  }

  getDistance(unit1, unit2) {
    const dx = unit2.x - unit1.x;
    const dy = unit2.y - unit1.y;
    const centerDistance = Math.sqrt(dx * dx + dy * dy);
    
    const unit1Radius = this.getUnitRadius(unit1);
    const unit2Radius = this.getUnitRadius(unit2);
    
    return Math.max(0, centerDistance - unit1Radius - unit2Radius);
  }

  getUnitRadius(unit) {
    const baseRadius = 20; // Base radius for small units
    switch(unit.stats.size) {
      case "medium":
        return baseRadius * 1.5;
      case "big":
        return baseRadius * 2;
      default:
        return baseRadius;
    }
  }

  findTarget(unit) {
    const enemySide = unit.side === 'player' ? 'ai' : 'player';
    const enemies = this.gameState.activeUnits[enemySide];
    
    if (enemies.length === 0) return null;
    
    let closestEnemy = enemies[0];
    let closestDistance = this.getDistance(unit, enemies[0]);
    
    for (const enemy of enemies) {
      const distance = this.getDistance(unit, enemy);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestEnemy = enemy;
      }
    }
    
    return closestEnemy;
  }

  getCurrentSprite(unit) {
    const unitType = unit.name;
    const sprites = this.sprites[unitType];
    
    if (!sprites) return null;

    if (unit.currentAction && unit.currentAction.name !== "Walk") {
      const actionData = this.unitSprites[unitType]?.actions[unit.currentAction.name];
      if (actionData) {
        const timeToComplete = unit.currentAction.duration - unit.currentAction.progress;
        if (timeToComplete <= actionData.triggerTime) {
          return sprites.actions[unit.currentAction.name];
        }
      }
    }
    
    return sprites.idle;
  }

  render() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    let allUnits = [
      ...this.gameState.activeUnits.player,
      ...this.gameState.activeUnits.ai
    ].sort((a, b) => a```javascript
export class Battle {
  constructor(canvas, gameState, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.gameState = gameState;
    this.lastTimestamp = 0;
    this.onBattleEnd = options.onBattleEnd || function() {};
    this.isOnlineBattle = options.isOnlineBattle || false;
    this.options = options; // Keep the options for later use
    this.canvas.width = 1200;
    this.canvas.height = 600;

    this.effectDurations = {
      "stun": 2.0,
      "poison": 3.0
    };

    this.actionCheckInterval = 100; // 100ms
    this.lastActionCheck = {};

    this.unitSprites = {
      Knight: {
        idle: 'swordman.webp',
        actions: {
          Slash: { sprite: 'swordman-attack.webp', triggerTime: 0.4 },
          "Shield Bash": { sprite: 'swordman-shield.webp', triggerTime: 0.4 }
        }
      },
      Crossbowman: {
        idle: 'crossbowman.webp',
        actions: {
          Shoot: { sprite: 'crossbowman-attack.webp', triggerTime: 0.4 }
        }
      },
      Ranger: {
        idle: 'elfarcher.webp',
        actions: {
          "Precise Shot": { sprite: 'elfarcher-attack.webp', triggerTime: 0.4 },
          "Poison Arrow": { sprite: 'elfarcher-attack.webp', triggerTime: 0.4 }
        }
      },
      Bladedancer: {
        idle: 'bladedancer.webp',
        actions: {
          "Swift Strike": { sprite: 'bladedancer-attack.webp', triggerTime: 0.4 },
          "Nature's Fury": { sprite: 'bladedancer-attack.webp', triggerTime: 0.4 },
          Flank: { sprite: 'bladedancer-attack.webp', triggerTime: 0.4 }
        }
      },
      Berserker: {
        idle: 'orcwarrior.webp',
        actions: {
          "Rage Strike": { sprite: 'orcwarrior-attack.webp', triggerTime: 0.4 },
          "Blood Frenzy": { sprite: 'orcwarrior-attack2.webp', triggerTime: 0.4 }
        }
      },
      Shaman: {
        idle: 'orcshaman.webp',
        actions: {
          "Lightning Bolt": { sprite: 'orcshaman-attack.webp', triggerTime: 0.4 },
          "Chain Lightning": { sprite: 'orcshaman-attack.webp', triggerTime: 0.4 }
        }
      },
      Lancer: {
        idle: 'Lancer.webp',
        actions: {
          Thrust: { sprite: 'Lancer-attack.webp', triggerTime: 0.4 }
        }
      },
      "Swamp Monster": {
        idle: 'swampmonster.webp',
        actions: {
          "Claw Attack": { sprite: 'swampmonster-attack.webp', triggerTime: 0.4 },
          "Tail Swipe": { sprite: 'swampmonster-attack.webp', triggerTime: 0.4 }
        }
      },
      "Beast Slayer": {
        idle: 'beastslayer.webp',
        actions: {
          "Huge Sword": { sprite: 'beastslayer-attack.webp', triggerTime: 0.4 }
        }
      },
      "Orc Ogre": {
        idle: 'beastslayer.webp',  
        actions: {
          "Smashing Tree": { sprite: 'beastslayer-attack.webp', triggerTime: 0.4 }
        }
      },
      "Demon Warrior": {
        idle: 'orcshaman.webp',
        actions: {
          "Flaming Sword": { sprite: 'orcshaman-attack.webp', triggerTime: 0.4 }
        }
      }
    };

    this.sprites = {};
    for (const [unitType, spriteData] of Object.entries(this.unitSprites)) {
      this.sprites[unitType] = {
        idle: new Image()
      };
      this.sprites[unitType].idle.src = spriteData.idle;

      this.sprites[unitType].actions = {};
      for (const [actionName, actionData] of Object.entries(spriteData.actions)) {
        this.sprites[unitType].actions[actionName] = new Image();
        this.sprites[unitType].actions[actionName].src = actionData.sprite;
      }
    }

    this.spriteSize = {
      width: 64,   
      height: 64   
    };

    this.showHUD = true;
    this.setupHUDToggle();

    this.timer = 0;
    this.gameOver = false;
    this.battleResult = null;
    this.checkResultInterval = null;

    this.timerDisplay = document.createElement('div');
    this.timerDisplay.style.cssText = `
      position: fixed;
      top: 105px;
      right: 20px;
      font-size: 24px;
      background: rgba(212, 163, 115, 0.8);
      padding: 10px 20px;
      border-radius: 8px;
      z-index: 1001;
      color: #3b2d1f;
    `;
    document.body.appendChild(this.timerDisplay);

    this.resultDisplay = document.createElement('div');
    this.resultDisplay.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: rgba(0, 0, 0, 0.9);
      padding: 20px;
      border-radius: 8px;
      text-align: center;
      display: none;
      z-index: 1002;
    `;
    document.body.appendChild(this.resultDisplay);

    // Initialize paused state
    this.isPaused = false;

    // Add sound effects handling
    this.unitSounds = {
      Knight: {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-dead.mp3')
      },
      Crossbowman: {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/archer-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-dead.mp3')
      },
      Ranger: {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/archer-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-dead.mp3')
      },
      Bladedancer: {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swordman-dead.mp3')
      },
      Berserker: {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/sound-placeholder.mp3')
      },
      Shaman: {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/shaman-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/sound-placeholder.mp3')
      },
      Lancer: {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/lancer-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/lancer-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/lancer-dead.mp3')
      },
      "Swamp Monster": {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swamp%20monster-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swamp%20monster-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/swamp%20monster-dead.mp3')
      },
      "Beast Slayer": {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/sound-placeholder.mp3')
      },
      "Orc Ogre": {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/sound-placeholder.mp3')
      },
      "Demon Warrior": {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/sound-placeholder.mp3')
      }
    };

    this.baseVolume = window.baseVolume ?? 1.0;

    // Setup initial volumes for all sounds
    Object.values(this.unitSounds).forEach(sounds => {
      Object.values(sounds).forEach(audio => {
        // Ensure volume is always a finite number between 0 and 1
        audio.volume = Math.min(1, Math.max(0, 0.3 * this.baseVolume));
      });
    });

    // Add volume getter/setter that uses the global baseVolume
    Object.defineProperty(this, 'baseVolume', {
      get: function() {
        return window.baseVolume;
      },
      set: function(value) {
        window.baseVolume = value;
        this.updateAllVolumes();
      }
    });

    // Add audio handling
    this.backgroundMusic = new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/battlesong3.mp3');
    this.backgroundMusic.loop = true;

    // Handle battle end cleanup for music
    const originalOnBattleEnd = options.onBattleEnd || function() {};
    options.onBattleEnd = (result) => {
      this.backgroundMusic.pause();
      this.backgroundMusic.currentTime = 0;
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      originalOnBattleEnd(result);
    };

    // Add visibility change handler
    this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  updateAllVolumes() {
    // Ensure volume is always a finite number between 0 and 1
    const safeVolume = Math.min(1, Math.max(0, 0.3 * this.baseVolume));
    
    // Update background music volume if it exists
    if (this.backgroundMusic) {
      this.backgroundMusic.volume = safeVolume;
    }

    // Update all unit sounds
    Object.values(this.unitSounds).forEach(sounds => {
      Object.values(sounds).forEach(audio => {
        audio.volume = safeVolume; 
      });
    });
  }

  handleVisibilityChange() {
    if (document.hidden) {
      // Page is hidden/minimized - set flag to pause game updates
      this.isPaused = true;
    } else {
      // Page is visible again - resume game updates
      this.isPaused = false;
      // Reset lastTimestamp to prevent big deltaTime
      this.lastTimestamp = null;
    }
  }

  setupHUDToggle() {
    const hudToggle = document.getElementById('hud-toggle');
    hudToggle.addEventListener('click', () => {
      this.showHUD = !this.showHUD;
      hudToggle.textContent = `Show HUD: ${this.showHUD ? 'ON' : 'OFF'}`;
    });
  }

  start() {
    // Ensure volume is a finite number between 0 and 1 
    const safeVolume = Math.min(1, Math.max(0, 0.3 * this.baseVolume));
    this.backgroundMusic.volume = safeVolume;
    
    this.backgroundMusic.play().catch(e => {
      console.warn('Could not autoplay battle music:', e);
    });
    
    // Initialize all unit sound volumes with safe values
    Object.values(this.unitSounds).forEach(sounds => {
      Object.values(sounds).forEach(audio => {
        audio.volume = safeVolume;
      });
    });
    
    this.gameState.prepareSpawnQueues();
    this.scheduleSpawns();
    this.animate();
    this.checkResultInterval = setInterval(() => this.checkGameResult(), 1000);
  }

  scheduleSpawns() {
    const scheduleNextSpawn = (side) => {
      const queue = this.gameState.spawnQueue[side];
      if (queue.length > 0) {
        // Pick a random index
        const randomIndex = Math.floor(Math.random() * queue.length);
        // Get random unit and remove it from queue
        const unit = queue.splice(randomIndex, 1)[0];
        const delay = 300 + Math.random() * 500;
        
        setTimeout(() => {
          this.spawnUnit(unit, side);
          scheduleNextSpawn(side);
        }, delay);
      }
    };

    scheduleNextSpawn('player');
    scheduleNextSpawn('ai');
  }

  spawnUnit(unit, side) {
    const y = 100 + Math.random() * 400;
    const spawnedUnit = {
      ...unit,
      stats: {
        ...unit.stats,
        possibleActions: unit.stats.possibleActions.map(action => ({ ...action }))
      },
      x: side === 'player' ? 50 : this.canvas.width - 50,
      y,
      currentTarget: null,
      currentAction: null,
      side,
      effects: []
    };

    spawnedUnit.actionCharges = {};
    for (const action of spawnedUnit.stats.possibleActions) {
      if (action.charges) {
        spawnedUnit.actionCharges[action.name] = action.charges;
      }
    }

    this.gameState.activeUnits[side].push(spawnedUnit);
  }

  animate() {
    if (!this.gameOver) {
      if (!this.isPaused) {
        // Only update deltaTime if game is not paused
        let deltaTime = 0;
        if (this.lastTimestamp) {
          deltaTime = (performance.now() - this.lastTimestamp) / 1000;
        }
        this.lastTimestamp = performance.now();

        this.timer += deltaTime;
        this.timerDisplay.textContent = `Time: ${Math.floor(this.timer)}s`;

        this.update(deltaTime);
        this.render();
      } else {
        // When game is paused, reset lastTimestamp to prevent big deltaTime
        this.lastTimestamp = null;
      }

      requestAnimationFrame(() => this.animate());
    }
  }

  update(deltaTime) {
    for (const side of ['player', 'ai']) {
      for (const unit of this.gameState.activeUnits[side]) {
        this.updateUnit(unit, deltaTime);
        
        // Check if we need to play the action sound
        if (unit.currentAction && unit.currentTarget && unit.currentAction.name !== "Walk" && unit.currentAction.name !== "Charge") {
          const timeRemaining = unit.currentAction.duration - unit.currentAction.progress;
          // Play sound 400ms before action completes
          if (timeRemaining <= 0.4 && !unit.currentAction.soundPlayed) {
            try {
              this.unitSounds[unit.name].action.currentTime = 0;
              this.unitSounds[unit.name].action.play().catch(e => console.warn('Could not play action sound:', e));
              unit.currentAction.soundPlayed = true;
            } catch(e) {
              console.warn('Error playing action sound:', e);
            }
          }
        }
      }
    }
  }

  updateUnit(unit, deltaTime) {
    if (!this.lastActionCheck[unit]) {
      this.lastActionCheck[unit] = 0;
    }
    this.lastActionCheck[unit] += deltaTime * 1000;

    this.updateEffects(unit, deltaTime);

    if (this.lastActionCheck[unit] >= this.actionCheckInterval) {
      unit.currentTarget = this.findTarget(unit);
      this.lastActionCheck[unit] = 0;
    }

    if (unit.name === "Lancer" && unit.currentTarget) {
      const dist = this.getDistance(unit, unit.currentTarget);
      
      if (dist > unit.stats.range) {
        if (!unit.stats.chargeBonus) unit.stats.chargeBonus = 0;
        unit.stats.chargeBonus = Math.min(200, unit.stats.chargeBonus + 10);
        unit.currentAction = { name: "Charge" };
      } else {
        if (unit.currentAction?.name === "Charge") {
          unit.currentAction = {
            name: "Thrust",
            duration: this.getDurationForAction(unit, "Thrust"),
            progress: 0,
            damage: unit.stats.possibleActions.find(a => a.name === "Thrust").damage * 
                    (1 + unit.stats.chargeBonus / 100),
            type: "physical"
          };
          unit.stats.chargeBonus = 0;
        }
      }
    }

    if (unit.currentTarget) {
      const dist = this.getDistance(unit, unit.currentTarget);
      
      if (dist > unit.stats.range) {
        if (unit.name === "Lancer") {
          this.moveTowardsTarget(unit, deltaTime);
        } else {
          this.moveTowardsTarget(unit, deltaTime);
          unit.currentAction = { name: "Walk" };
        }
      } else {
        if (!unit.currentAction || unit.currentAction.name === "Walk" || unit.currentAction.name === "Charge") {
          this.selectNewAction(unit);
        }
        if (unit.currentAction && unit.currentAction.name !== "Walk") {
          if (!this.hasEffect(unit, "stun")) {
            unit.currentAction.progress += deltaTime;
          }
          
          if (unit.currentAction.progress >= unit.currentAction.duration) {
            this.executeAction(unit);
            unit.currentAction = null;
          }
        }
      }
    }

    this.resolveCollisions(unit);
  }

  getDurationForAction(unit, actionName) {
    const action = unit.stats.possibleActions.find(a => a.name === actionName);
    return action.duration || 2.0;
  }

  executeAction(unit) {
    // Play the action sound if the action has one
    if (unit && this.unitSounds[unit.name] && unit.currentAction.name !== "Walk") {
      try {
        this.unitSounds[unit.name].action.play().catch(e => console.warn('Could not play action sound:', e));
      } catch(e) {
        console.warn('Error playing action sound:', e);
      }
    }

    if (!unit.currentAction || !unit.currentTarget) return;

    if (unit.currentAction.effect === 'teleport') {
      this.executeTeleportAction(unit);
      return;
    }

    if (unit.currentAction.damage) {
      if (unit.currentAction.areaEffect && unit.currentAction.areaTargets) {
        this.executeAreaAction(unit);
      } else {
        this.executeDirectAction(unit);
      }
    }
  }

  executeTeleportAction(unit) {
    const enemySide = unit.side === 'player' ? 'ai' : 'player';
    const enemies = this.gameState.activeUnits[enemySide];

    if (enemies.length === 0) return;

    let farthestEnemy = enemies[0];
    let maxDistance = this.getDistance(unit, enemies[0]);
    for (const enemy of enemies) {
      const distance = this.getDistance(unit, enemy);
      if (distance > maxDistance) {
        maxDistance = distance;
        farthestEnemy = enemy;
      }
    }

    unit.x = farthestEnemy.x + (unit.side === 'player' ? -50 : 50);
    unit.y = farthestEnemy.y;

    this.keepUnitInBounds(unit);

    unit.currentTarget = farthestEnemy;
  }

  executeAreaAction(unit) {
    const range = unit.currentAction.name === "Tail Swipe" 
      ? unit.stats.range + 30
      : unit.stats.range;

    const enemySide = unit.side === 'player' ? 'ai' : 'player';
    const targets = this.gameState.activeUnits[enemySide]
      .filter(enemy => this.getDistance(unit, enemy) <= range);

    for (const target of targets) {
      const actionEffect = {
        damage: unit.currentAction.damage,
        type: unit.currentAction.type,
        sizeMultiplier: unit.currentAction.sizeMultiplier
      };
      const damage = this.calculateDamage(actionEffect, target);
      target.stats.health -= damage;
      
      // Play damage sound
      this.playDamageSound(target);
      
      if (target.stats.health <= 0) {
        this.removeUnit(target);
      }
    }
  }

  executeDirectAction(unit) {
    if (!unit.currentAction || !unit.currentTarget) return;

    const actionEffect = {
      damage: unit.currentAction.damage,
      type: unit.currentAction.type,
      effect: unit.currentAction.effect,
      chainDamage: unit.currentAction.chainDamage,
      sizeMultiplier: unit.currentAction.sizeMultiplier
    };

    if (actionEffect.chainDamage) {
      this.executeChainAction(unit, actionEffect);
    } else {
      const damage = this.calculateDamage(actionEffect, unit.currentTarget);
      unit.currentTarget.stats.health -= damage;
      
      // Play damage sound
      this.playDamageSound(unit.currentTarget);

      // Only apply stun effect if target is not a big unit
      if (unit.currentAction.effect === "stun" && unit.currentTarget.stats.size === "big") {
        // Don't apply stun effect to big units
      } else if (unit.currentAction.effect) {
        this.addEffect(unit.currentTarget, unit.currentAction.effect);
      }

      if (unit.currentTarget.stats.health <= 0) {
        this.removeUnit(unit.currentTarget);
        unit.currentTarget = null;
      }
    }
  }

  executeChainAction(unit, actionEffect) {
    const maxChains = actionEffect.maxChains || 3;
    let targets = [unit.currentTarget];
    const enemySide = unit.side === 'player' ? 'ai' : 'player';
    let currentTarget = unit.currentTarget;

    for (let i = 0; i < maxChains - 1; i++) {
      const enemies = this.gameState.activeUnits[enemySide]
        .filter(enemy => !targets.includes(enemy))
        .sort((a, b) => this.getDistance(currentTarget, a) - this.getDistance(currentTarget, b));

      if (enemies.length === 0) break;

      currentTarget = enemies[0];
      targets.push(currentTarget);
    }

    let first = true;
    for (const target of targets) {
      let damageToApply;
      if (first) {
        damageToApply = actionEffect.damage;
        first = false;
      } else {
        if (actionEffect.chainDamagePercentage !== undefined) {
          damageToApply = actionEffect.damage * actionEffect.chainDamagePercentage;
        } else {
          damageToApply = actionEffect.damage;
        }
      }
      const chainActionEffect = {
        ...actionEffect,
        damage: damageToApply
      };
      const damage = this.calculateDamage(chainActionEffect, target);
      target.stats.health -= damage;

      // Play damage sound
      this.playDamageSound(target);

      // Only apply stun effect if target is not a big unit
      if (unit.currentAction.effect === "stun" && target.stats.size === "big") {
        // Do not apply stun to big units
      } else if (unit.currentAction.effect) {
        this.addEffect(target, unit.currentAction.effect);
      }

      if (target.stats.health <= 0) {
        this.removeUnit(target);
        if (target === unit.currentTarget) {
          unit.currentTarget = null;
        }
      }
    }
  }

  calculateDamage(action, target) {
    let damage = action.damage;
    
    if (action.sizeMultiplier && target.stats.size) {
      const multiplier = action.sizeMultiplier[target.stats.size] || 1;
      damage *= multiplier;
    }

    let reduction = 0;
    if (action.type === 'physical') {
      reduction = target.stats.armor;
    } else if (action.type === 'magical') {
      reduction = target.stats.protection;
    }
    return damage * (1 - reduction / 100);
  }

  removeUnit(unit) {
    if (unit && this.unitSounds[unit.name]) {
      this.unitSounds[unit.name].death.play().catch(e => console.warn('Could not play death sound:', e));
    }
    const side = unit.side;
    const index = this.gameState.activeUnits[side].indexOf(unit);
    if (index > -1) {
      this.gameState.activeUnits[side].splice(index, 1);
      delete this.lastActionCheck[unit];
    }
  }

  getDistance(unit1, unit2) {
    const dx = unit2.x - unit1.x;
    const dy = unit2.y - unit1.y;
    const centerDistance = Math.sqrt(dx * dx + dy * dy);
    
    const unit1Radius = this.getUnitRadius(unit1);
    const unit2Radius = this.getUnitRadius(unit2);
    
    return Math.max(0, centerDistance - unit1Radius - unit2Radius);
  }

  getUnitRadius(unit) {
    const baseRadius = 20; // Base radius for small units
    switch(unit.stats.size) {
      case "medium":
        return baseRadius * 1.5;
      case "big":
        return baseRadius * 2;
      default:
        return baseRadius;
    }
  }

  findTarget(unit) {
    const enemySide = unit.side === 'player' ? 'ai' : 'player';
    const enemies = this.gameState.activeUnits[enemySide];
    
    if (enemies.length === 0) return null;
    
    let closestEnemy = enemies[0];
    let closestDistance = this.getDistance(unit, enemies[0]);
    
    for (const enemy of enemies) {
      const distance = this.getDistance(unit, enemy);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestEnemy = enemy;
      }
    }
    
    return closestEnemy;
  }

  getCurrentSprite(unit) {
    const unitType = unit.name;
    const sprites = this.sprites[unitType];
    
    if (!sprites) return null;

    if (unit.currentAction && unit.currentAction.name !== "Walk") {
      const actionData = this.unitSprites[unitType]?.actions[unit.currentAction.name];
      if (actionData) {
        const timeToComplete = unit.currentAction.duration - unit.currentAction.progress;
        if (timeToComplete <= actionData.triggerTime) {
          return sprites.actions[unit.currentAction.name];
        }
      }
    }
    
    return sprites.idle;
  }

  render() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    let allUnits = [
      ...this.gameState.activeUnits.player,
      ...this.gameState.activeUnits.ai
    ].sort((a, b) => a.y - b.y);  

    for (const unit of allUnits) {
      if (unit.currentAction && unit.currentTarget && unit.currentAction.name !== "Walk") {
        this.drawActionEffect(unit);
      }
    }

    for (const unit of allUnits) {
      const side = this.gameState.activeUnits.player.includes(unit) ? 'player' : 'ai';
      const color = side === 'player' ? '#90EE90' : '#8B0000';
      
      let sizeScale = 1;
      switch(unit.stats.size) {
        case "medium": sizeScale = 1.5; break;
        case "big": sizeScale = 2; break;
      }

      const sprite = this.getCurrentSprite(unit);
      if (sprite) {
        const flipX = side === 'ai' ? -1 : 1;
        this.ctx.save();
        this.ctx.translate(unit.x, unit.y);
        this.ctx.scale(flipX * sizeScale, sizeScale);
        this.ctx.drawImage(
          sprite,
          -this.spriteSize.width/2,
          -this.spriteSize.height/2,
          this.spriteSize.width,
          this.spriteSize.height
        );
        this.ctx.restore();
      } else {
        this.ctx.fillStyle = color;
        this.ctx.beginPath();
        this.ctx.arc(unit.x, unit.y, 20 * sizeScale, 0, Math.PI * 2);  
        this.ctx.fill();
      }

      if (this.showHUD) {
        let textY = unit.y - (60 * sizeScale);

        const actionText = unit.currentAction ? unit.currentAction.name : "Idle";
        this.ctx.fillStyle = '#fff';
        this.ctx.font = '24px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(actionText, unit.x, textY);
        
        textY += 30;
        
        if (unit.effects.length > 0) {
          const effectsText = unit.effects.map(e => e.name).join(', ');
          this.ctx.fillStyle = '#ff0';
          this.ctx.font = '24px Arial';
          this.ctx.textAlign = 'center';
          this.ctx.fillText(effectsText, unit.x, textY);
        }

        const healthPercent = unit.stats.health / unit.stats.baseHealth;
        const healthBarWidth = 60 * sizeScale;
        const healthBarHeight = 8;
        const healthBarY = unit.y - (40 * sizeScale);

        this.ctx.fillStyle = '#500';
        this.ctx.fillRect(unit.x - healthBarWidth/2, healthBarY, healthBarWidth, healthBarHeight);
        
        const side = this.gameState.activeUnits.player.includes(unit) ? 'player' : 'ai';
        this.ctx.fillStyle = side === 'player' ? '#00f000' : '#f00';
        this.ctx.fillRect(
          unit.x - healthBarWidth/2, 
          healthBarY,
          healthBarWidth * healthPercent,
          healthBarHeight
        );

        if (unit.currentAction && unit.currentAction.name !== "Walk") {
          const actionPercent = unit.currentAction.progress / unit.currentAction.duration;
          const actionBarY = unit.y - (30 * sizeScale);
          
          this.ctx.fillStyle = '#553300';
          this.ctx.fillRect(unit.x - healthBarWidth/2, actionBarY, healthBarWidth, healthBarHeight);
          
          this.ctx.fillStyle = '#ffaa00';
          this.ctx.fillRect(
            unit.x - healthBarWidth/2,
            actionBarY,
            healthBarWidth * actionPercent,
            healthBarHeight
          );
        }
      }
    }
  }

  drawActionEffect(unit) {
    if (!unit.currentAction || !unit.currentTarget) return;

    const timeToComplete = unit.currentAction.duration - unit.currentAction.progress;
    if (timeToComplete > 0.4) return;
    
    const visualProgress = Math.max(0, Math.min(1, (0.4 - timeToComplete) / 0.4));

    const effectHandlers = {
      Slash: this.drawMeleeAttackEffect,
      "Shield Bash": this.drawMeleeAttackEffect,
      "Rage Strike": this.drawMeleeAttackEffect,
      "Blood Frenzy": this.drawMeleeAttackEffect,
      "Swift Strike": this.drawMeleeAttackEffect,
      "Claw Attack": this.drawMeleeAttackEffect,
      "Tail Swipe": this.drawTailSwipeEffect,
      Shoot: this.drawArrowEffect,
      "Precise Shot": this.drawArrowEffect,
      "Lightning Bolt": this.drawLightningEffect,
      "Chain Lightning": this.drawLightningEffect,
      "Nature's Fury": this.drawNatureFuryEffect,
      "Poison Arrow": this.drawPoisonArrowEffect,
      Thrust: this.drawMeleeAttackEffect,
      "Huge Sword": this.drawMeleeAttackEffect,
      Flank: this.drawTeleportEffect,
      "Flaming Sword": this.drawFlamingSwordEffect
    };

    const handler = effectHandlers[unit.currentAction.name];
    if (handler) {
      handler.call(this, unit, visualProgress);
    }
  }

  drawTeleportEffect(unit, progress) {
    const radius = 30 * (1 - progress);
    this.ctx.strokeStyle = '#ff00ff';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.arc(unit.x, unit.y, radius, 0, Math.PI * 2);
    this.ctx.stroke();
  }

  drawMeleeAttackEffect(unit, progress) {
    if (!unit.currentTarget) return;
    
    this.ctx.strokeStyle = '#fff';
    this.ctx.lineWidth = 2;
    
    const centerX = (unit.x + unit.currentTarget.x) / 2;
    const centerY = (unit.y + unit.currentTarget.y) / 2;
    const radius = 40;  
    
    this.ctx.beginPath();
    this.ctx.arc(
      centerX, 
      centerY, 
      radius, 
      progress * Math.PI * 2 - Math.PI, 
      (progress + 0.2) * Math.PI * 2 - Math.PI
    );
    this.ctx.stroke();
  }

  drawTailSwipeEffect(unit, progress) {
    const radius = unit.stats.range + 30;
    this.ctx.strokeStyle = '#8B4513';
    this.ctx.lineWidth = 4;
    
    this.ctx.beginPath();
    this.ctx.arc(
      unit.x,
      unit.y,
      radius,
      -Math.PI / 2,
      (-Math.PI / 2) + (Math.PI * 2 * progress)
    );
    this.ctx.stroke();
  }

  drawArrowEffect(unit, progress) {
    if (!unit.currentTarget) return;
    
    const startX = unit.x;
    const startY = unit.y;
    const endX = unit.currentTarget.x;
    const endY = unit.currentTarget.y;
    
    const currentX = startX + (endX - startX) * progress;
    const currentY = startY + (endY - startY) * progress;
    
    this.ctx.strokeStyle = '#fff';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.moveTo(startX, startY);
    this.ctx.lineTo(currentX, currentY);
    this.ctx.stroke();
  }

  drawLightningEffect(unit, progress) {
    if (!unit.currentTarget) return;
    
    const segments = 5;
    const startX = unit.x;
    const startY = unit.y;
    const endX = unit.currentTarget.x;
    const endY = unit.currentTarget.y;
    
    this.ctx.strokeStyle = '#00ffff';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.moveTo(startX, startY);
    
    for (let i = 1; i <= segments; i++) {
      const t = i / segments;
      const x = startX + (endX - startX) * t;
      const y = startY + (endY - startY) * t;
      const offset = Math.sin(t * Math.PI + progress * 10) * 20;  
      this.ctx.lineTo(x + offset, y + offset);
    }
    
    this.ctx.stroke();

    if (unit.currentAction.name === "Chain Lightning") {
      const enemySide = unit.side === 'player' ? 'ai' : 'player';
      const chainTargets = this.gameState.activeUnits[enemySide]
        .filter(enemy => enemy !== unit.currentTarget)
        .sort((a, b) => this.getDistance(unit.currentTarget, a) - this.getDistance(unit.currentTarget, b))
        .slice(0, 2);

      for (const chainTarget of chainTargets) {
        this.ctx.beginPath();
        this.ctx.moveTo(unit.currentTarget.x, unit.currentTarget.y);
        
        for (let i = 1; i <= segments; i++) {
          const t = i / segments;
          const x = unit.currentTarget.x + (chainTarget.x - unit.currentTarget.x) * t;
          const y = unit.currentTarget.y + (chainTarget.y - unit.currentTarget.y) * t;
          const offset = Math.sin(t * Math.PI + progress * 10) * 20;  
          this.ctx.lineTo(x + offset, y + offset);
        }
        
        this.ctx.stroke();
      }
    }
  }

  drawNatureFuryEffect(unit, progress) {
    if (!unit.currentTarget) return;
    
    const centerX = unit.currentTarget.x;
    const centerY = unit.currentTarget.y;
    const radius = 60 * progress;  
    
    this.ctx.strokeStyle = '#00ff00';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    this.ctx.stroke();
    
    for (let i = 0; i < 5; i++) {
      const angle = (progress * Math.PI * 2) + (i * Math.PI * 0.4);
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius;
      
      this.ctx.fillStyle = '#00ff00';
      this.ctx.beginPath();
      this.ctx.arc(x, y, 6, 0, Math.PI * 2);  
      this.ctx.fill();
    }
  }

  drawPoisonArrowEffect(unit, progress) {
    if (!unit.currentTarget) return;
    
    this.drawArrowEffect(unit, progress);
    
    const startX = unit.x;
    const startY = unit.y;
    const endX = unit.currentTarget.x;
    const endY = unit.currentTarget.y;
    
    for (let i = 0; i < 5; i++) {
      const t = (progress - i * 0.1) * 1.2;
      if (t > 0 && t < 1) {
        const x = startX + (endX - startX) * t;
        const y = startY + (endY - startY) * t;
        
        this.ctx.fillStyle = '#00ff00';
        this.ctx.globalAlpha = 0.3;
        this.ctx.beginPath();
        this.ctx.arc(x, y, 10, 0, Math.PI * 2);  
        this.ctx.fill();
        this.ctx.globalAlpha = 1;
      }
    }
  }

  drawFlamingSwordEffect(unit, progress) {
    if (!unit.currentTarget) return;

    // Draw melee attack effect
    this.drawMeleeAttackEffect(unit, progress);

    // Draw red lightning to chained targets
    const enemySide = unit.side === 'player' ? 'ai' : 'player';
    const chainedTargets = this.gameState.activeUnits[enemySide]
      .filter(enemy => enemy !== unit.currentTarget)
      .sort((a, b) => this.getDistance(unit.currentTarget, a) - this.getDistance(unit.currentTarget, b))
      .slice(0, unit.currentAction.maxChains - 1);

    for (const target of chainedTargets) {
      this.ctx.strokeStyle = '#ff0000'; // Red color for red lightning
      this.ctx.lineWidth = 2;

      this.ctx.beginPath();
      this.ctx.moveTo(unit.currentTarget.x, unit.currentTarget.y);
      this.ctx.lineTo(target.x, target.y);
      this.ctx.stroke();
    }
  }

  checkGameResult() {
    if (this.timer < 5 || this.gameOver) return;

    const playerUnits = this.gameState.activeUnits.player.length;
    const aiUnits = this.gameState.activeUnits.ai.length;

    if (playerUnits === 0 || aiUnits === 0) {
      this.gameOver = true;
      this.battleResult = playerUnits > 0 ? 'win' : 'lose';
      this.showResult();
      clearInterval(this.checkResultInterval);
    }
  }

  showResult() {
    let goldReward = this.battleResult === 'win' 
      ? (this.isOnlineBattle ? 20 : 10) 
      : (this.isOnlineBattle ? 10 : 5);

    // Calculate time bonus for followers battle if that option was passed
    let timeBonus = 0;
    if (this.options?.isFollowersBattle) {
      // Calculate bonus gold based on battle duration
      const bonusPerFiveSeconds = this.battleResult === 'win' ? 2 : 1;
      timeBonus = Math.floor(this.timer / 5) * bonusPerFiveSeconds;
    }

    // Add total rewards
    const totalReward = goldReward + timeBonus;
    this.gameState.playerGold += totalReward;

    this.resultDisplay.innerHTML = `
      <h2>${this.battleResult === 'win' ? 'Victory!' : 'Defeat!'}</h2>
      <p>Base reward: ${goldReward} gold</p>
      ${timeBonus > 0 ? `<p>Time bonus: ${timeBonus} gold</p>` : ''}
      <p>Total reward: ${totalReward} gold!</p>
      <button id="back-to-menu-button">Back to Menu</button>
    `;
    this.resultDisplay.style.display = 'block';

    document.getElementById('back-to-menu-button').addEventListener('click', () => {
      this.resultDisplay.style.display = 'none';
      this.onBattleEnd(this.battleResult);
      this.timerDisplay.remove();
      this.resultDisplay.remove();
      this.gameOver = true;
    });
  }

  playDamageSound(unit) {
    // Only play sound if not in main menu
    if (unit && this.unitSounds[unit.name] && !document.getElementById('main-menu').classList.contains('hidden')) {
      this.unitSounds[unit.name].damage.pause();
      this.unitSounds[unit.name].damage.currentTime = 0;
      return;
    }
    
    if (unit && this.unitSounds[unit.name]) {
      this.unitSounds[unit.name].damage.play().catch(e => console.warn('Could not play damage sound:', e));
    }
  }

  updateEffects(unit, deltaTime) {
    for (let i = unit.effects.length - 1; i >= 0; i--) {
      const effect = unit.effects[i];
      effect.duration -= deltaTime;

      if (effect.name === "poison") {
        unit.stats.health -= 5 * deltaTime; 
      }

      if (effect.duration <= 0) {
        unit.effects.splice(i, 1);
      }
    }
  }

  addEffect(unit, effectName) {
    if (!this.hasEffect(unit, effectName)) {
      unit.effects.push({
        name: effectName,
        duration: this.effectDurations[effectName]
      });
    }
  }

  hasEffect(unit, effectName) {
    return unit.effects.some(effect => effect.name === effectName);
  }

  resolveCollisions(unit) {
    const UNIT_RADIUS = 20; // Collision radius for small units
    const MIN_SEPARATION = UNIT_RADIUS * 2;
    
    for (const side of ['player', 'ai']) {
      for (const otherUnit of this.gameState.activeUnits[side]) {
        if (unit === otherUnit) continue;

        const dx = unit.x - otherUnit.x;
        const dy = unit.y - otherUnit.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < MIN_SEPARATION) {
          const overlap = MIN_SEPARATION - distance;

          if (distance === 0) {
            const angle = Math.random() * Math.PI * 2;
            unit.x += Math.cos(angle) * (overlap / 2);
            unit.y += Math.sin(angle) * (overlap / 2);
          } else {
            const pushX = (dx / distance) * (overlap / 2);
            const pushY = (dy / distance) * (overlap / 2);

            unit.x += pushX;
            unit.y += pushY;
            otherUnit.x -= pushX;
            otherUnit.y -= pushY;
          }

          this.keepUnitInBounds(unit);
          this.keepUnitInBounds(otherUnit);
        }
      }
    }
  }

  keepUnitInBounds(unit) {
    const radius = this.getUnitRadius(unit);
    unit.x = Math.max(radius, Math.min(this.canvas.width - radius, unit.x));
    unit.y = Math.max(radius, Math.min(this.canvas.height - radius, unit.y));
  }

  moveTowardsTarget(unit, deltaTime) {
    const dx = unit.currentTarget.x - unit.x;
    const dy = unit.currentTarget.y - unit.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    if (distance > 0) {
      const speed = unit.stats.movementSpeed * deltaTime;
      const newX = unit.x + (dx / distance) * speed;
      const newY = unit.y + (dy / distance) * speed;

      unit.x = newX;
      unit.y = newY;

      this.keepUnitInBounds(unit);
    }
  }

  selectNewAction(unit) {
    const dist = this.getDistance(unit, unit.currentTarget);
    
    if (dist > unit.stats.range) {
      unit.currentAction = { 
        name: unit.name === "Lancer" ? "Charge" : "Walk" 
      };
      return;
    }

    if (unit.name === "Lancer") {
      unit.currentAction = {
        name: "Thrust",
        duration: this.getDurationForAction(unit, "Thrust"),
        progress: 0,
        damage: unit.stats.possibleActions.find(a => a.name === "Thrust").damage * 
                (1 + unit.stats.chargeBonus / 100),
        type: "physical"
      };
      unit.stats.chargeBonus = 0;
      return;
    }

    if (unit.name === "Bladedancer" && unit.actionCharges && unit.actionCharges['Flank'] > 0) {
      unit.currentAction = {
        ...unit.stats.possibleActions.find(a => a.name === 'Flank'),
        duration: unit.stats.possibleActions.find(a => a.name === 'Flank').duration || 0.2,
        progress: 0,
        soundPlayed: false // Add this flag to track if sound has been played
      };
      unit.actionCharges['Flank'] -=1;
      return;
    }

    const combatActions = unit.stats.possibleActions.filter(a => 
      a.name !== "Walk" && 
      (!unit.actionCharges || unit.actionCharges[a.name] === undefined || unit.actionCharges[a.name] > 0)
    );

    let chanceSum = 0;
    const roll = Math.random() * 100;

    for (const action of combatActions) {
      chanceSum += action.chance;
      if (roll <= chanceSum) {
        unit.currentAction = {
          ...action,
          duration: action.duration || 2.0,
          progress: 0,
          soundPlayed: false
        };
        
        if (unit.actionCharges && unit.actionCharges[action.name] !== undefined) {
          unit.actionCharges[action.name] -= 1;
        }
        if (action.areaEffect) {
          const enemySide = unit.side === 'player' ? 'ai' : 'player';
          unit.currentAction.areaTargets = this.gameState.activeUnits[enemySide]
            .filter(enemy => this.getDistance(unit, enemy) <= unit.stats.range);
        }
        return;
      }
    }

    unit.currentAction = { name: "Walk" };
  }
}