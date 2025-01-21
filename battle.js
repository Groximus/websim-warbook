export class Battle {
  constructor(canvas, gameState, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.gameState = gameState;
    this.lastTimestamp = 0;
    
    // Add the onBattleEnd callback function
    this.onBattleEnd = options.onBattleEnd || function() {};

    // Add the isOnlineBattle flag
    this.isOnlineBattle = options.isOnlineBattle || false;

    // Set canvas size
    this.canvas.width = 1200;
    this.canvas.height = 600;

    // Double all action durations
    this.actionDurations = {
      // Human
      "Slash": 2.0,
      "Shield Bash": 2.4,
      "Shoot": 1.6,
      // Orc
      "Rage Strike": 1.8,
      "Blood Frenzy": 3.0,
      "Lightning Bolt": 2.2,
      "Heal": 2.6,
      // Elf
      "Swift Strike": 1.4,
      "Nature's Fury": 2.8,
      "Precise Shot": 1.8,
      "Poison Arrow": 2.4,
      "Chain Lightning": 2.2,
      "Thrust": 2.0,
      "Claw Attack": 2.0,
      "Tail Swipe": 2.4,
      "Huge Sword": 2.0
    };

    // Add effect durations
    this.effectDurations = {
      "stun": 2.0,
      "poison": 3.0
    };

    // Add action check timer
    this.actionCheckInterval = 100; // 100ms
    this.lastActionCheck = {}; // Track last check time for each unit

    // Redesign sprite system with action mappings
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
          "Nature's Fury": { sprite: 'bladedancer-attack.webp', triggerTime: 0.4 }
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
      }
    };

    // Initialize sprite images
    this.sprites = {};
    for (const [unitType, spriteData] of Object.entries(this.unitSprites)) {
      this.sprites[unitType] = {
        idle: new Image()
      };
      this.sprites[unitType].idle.src = spriteData.idle;

      // Load action sprites
      this.sprites[unitType].actions = {};
      for (const [actionName, actionData] of Object.entries(spriteData.actions)) {
        this.sprites[unitType].actions[actionName] = new Image();
        this.sprites[unitType].actions[actionName].src = actionData.sprite;
      }
    }

    // Double sprite sizes
    this.spriteSize = {
      width: 64,   
      height: 64   
    };

    // Add HUD visibility state
    this.showHUD = true;

    // Setup HUD toggle
    this.setupHUDToggle();

    // Add timer and game state tracking
    this.timer = 0;
    this.gameOver = false;
    this.battleResult = null;
    this.checkResultInterval = null;

    // Create timer display
    this.timerDisplay = document.createElement('div');
    this.timerDisplay.style.cssText = `
      position: fixed;
      top: 80px;
      right: 20px;
      font-size: 24px;
      background: rgba(0, 0, 0, 0.8);
      padding: 10px 20px;
      border-radius: 8px;
      z-index: 1001;
    `;
    document.body.appendChild(this.timerDisplay);

    // Create result display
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
  }

  setupHUDToggle() {
    const hudToggle = document.getElementById('hud-toggle');
    hudToggle.addEventListener('click', () => {
      this.showHUD = !this.showHUD;
      hudToggle.textContent = `Show HUD: ${this.showHUD ? 'ON' : 'OFF'}`;
    });
  }

  start() {
    this.gameState.prepareSpawnQueues();
    this.scheduleSpawns();
    this.animate();
    
    // Start the game result check interval
    this.checkResultInterval = setInterval(() => this.checkGameResult(), 1000);
  }

  scheduleSpawns() {
    const scheduleNextSpawn = (side) => {
      const queue = this.gameState.spawnQueue[side];
      if (queue.length > 0) {
        const unit = queue.shift();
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
    // Create a deep copy of the unit's stats when spawning to ensure each unit has its own stats
    const spawnedUnit = {
      ...unit,
      stats: {
        ...unit.stats,
        possibleActions: unit.stats.possibleActions.map(action => ({...action}))
      },
      x: side === 'player' ? 50 : this.canvas.width - 50,
      y,
      currentTarget: null,
      currentAction: null,
      side,
      effects: [] 
    };
    
    this.gameState.activeUnits[side].push(spawnedUnit);
  }

  animate(timestamp) {
    if (!this.gameOver) {
      let deltaTime = 0;
      if (this.lastTimestamp) {
        deltaTime = (timestamp - this.lastTimestamp) / 1000;
      }
      this.lastTimestamp = timestamp;

      // Update timer
      this.timer += deltaTime;
      this.timerDisplay.textContent = `Time: ${Math.floor(this.timer)}s`;

      this.update(deltaTime);
      this.render();

      requestAnimationFrame((ts) => this.animate(ts));
    }
  }

  update(deltaTime) {
    for (const side of ['player', 'ai']) {
      for (const unit of this.gameState.activeUnits[side]) {
        this.updateUnit(unit, deltaTime);
      }
    }
  }

  updateUnit(unit, deltaTime) {
    // Initialize or update last action check time
    if (!this.lastActionCheck[unit]) {
      this.lastActionCheck[unit] = 0;
    }
    this.lastActionCheck[unit] += deltaTime * 1000;

    // Update effects
    this.updateEffects(unit, deltaTime);

    // Check for new target every 100ms
    if (this.lastActionCheck[unit] >= this.actionCheckInterval) {
      unit.currentTarget = this.findTarget(unit);
      this.lastActionCheck[unit] = 0;
    }

    // Handle Lancer's charge mechanic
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
            duration: this.actionDurations["Thrust"],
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

    // Handle collisions after movement
    this.resolveCollisions(unit);
  }

  executeAction(unit) {
    if (!unit.currentAction || !unit.currentTarget) return;

    if (unit.currentAction.damage) {
      if (unit.currentAction.areaEffect && unit.currentAction.areaTargets) {
        this.executeAreaAction(unit);
      } else {
        this.executeDirectAction(unit);
      }
    }
  }

  executeAreaAction(unit) {
    const range = unit.currentAction.name === "Tail Swipe" 
      ? unit.stats.range + 30  // Add 30 extra range for tail swipe
      : unit.stats.range;

    const enemySide = unit.side === 'player' ? 'ai' : 'player';
    const targets = this.gameState.activeUnits[enemySide]
      .filter(enemy => this.getDistance(unit, enemy) <= range);

    for (const target of targets) {
      const actionEffect = {
        damage: unit.currentAction.damage,
        type: unit.currentAction.type
      };
      const damage = this.calculateDamage(actionEffect, target);
      this.applyDamage(target, damage);
      
      if (target.stats.health <= 0) {
        this.removeUnit(target);
      }
    }
  }

  executeDirectAction(unit) {
    const actionEffect = {
      damage: unit.currentAction.damage,
      type: unit.currentAction.type,
      effect: unit.currentAction.effect,
      chainDamage: unit.currentAction.chainDamage
    };

    // Apply Lancer's charge bonus if applicable
    if (unit.name === "Lancer" && unit.stats.chargeBonus > 0) {
      actionEffect.damage *= (1 + unit.stats.chargeBonus / 100);
      unit.stats.chargeBonus = 0;  // Reset bonus after use
    }
    
    if (actionEffect.chainDamage) {
      this.executeChainAction(unit, actionEffect);
    } else {
      const damage = this.calculateDamage(actionEffect, unit.currentTarget);
      this.applyDamage(unit.currentTarget, damage);
      
      if (unit.currentAction.effect) {
        this.addEffect(unit.currentTarget, unit.currentAction.effect);
      }
    }
  }

  executeChainAction(unit, actionEffect) {
    const enemySide = unit.side === 'player' ? 'ai' : 'player';
    const enemies = this.gameState.activeUnits[enemySide];
    
    // First, damage the primary target
    const mainDamage = this.calculateDamage(actionEffect, unit.currentTarget);
    this.applyDamage(unit.currentTarget, mainDamage);

    // Find 2 closest enemies excluding the main target
    const otherTargets = enemies
      .filter(enemy => enemy !== unit.currentTarget)
      .sort((a, b) => 
        this.getDistance(unit.currentTarget, a) - 
        this.getDistance(unit.currentTarget, b)
      )
      .slice(0, 2);

    // Deal chain damage to additional targets
    for (const chainTarget of otherTargets) {
      const chainEffect = {
        ...actionEffect,
        damage: actionEffect.damage * 0.5  
      };
      const chainDamage = this.calculateDamage(chainEffect, chainTarget);
      this.applyDamage(chainTarget, chainDamage);
    }
  }

  applyDamage(unit, amount) {
    const previousHealth = unit.stats.health;
    unit.stats.health -= amount;
    
    // Trigger onDamage passives
    this.handlePassives(unit, "onDamage", { 
      damage: amount, 
      previousHealth: previousHealth 
    });
    
    if (unit.stats.health <= 0) {
      this.removeUnit(unit);
    }
  }

  handlePassives(unit, trigger, data = {}) {
    if (!unit.passives) return;
    
    unit.passives.forEach(passive => {
      if (passive.trigger === trigger && passive.currentCharges > 0) {
        switch (passive.effect) {
          case "teleportToFarthestEnemy":
            this.handleTeleportToFarthestEnemy(unit, passive);
            break;
          // Add more passive effect handlers here
        }
      }
    });
  }

  handleTeleportToFarthestEnemy(unit, passive) {
    const enemySide = unit.side === 'player' ? 'ai' : 'player';
    const enemies = this.gameState.activeUnits[enemySide];
    
    if (enemies.length === 0) return;
    
    // Find the farthest enemy
    let farthestEnemy = null;
    let maxDistance = -1;
    
    enemies.forEach(enemy => {
      const distance = this.getDistance(unit, enemy);
      if (distance > maxDistance) {
        maxDistance = distance;
        farthestEnemy = enemy;
      }
    });
    
    if (farthestEnemy && passive.currentCharges > 0) {
      // Teleport behind the farthest enemy
      const angle = Math.atan2(farthestEnemy.y - unit.y, farthestEnemy.x - unit.x);
      unit.x = farthestEnemy.x - Math.cos(angle) * 60;  // 60 pixels behind enemy
      unit.y = farthestEnemy.y - Math.sin(angle) * 60;
      
      // Keep unit in bounds
      this.keepUnitInBounds(unit);
      
      // Decrease charges
      passive.currentCharges--;
    }
  }

  resolveCollisions(unit) {
    const UNIT_RADIUS = 20; 
    const MIN_SEPARATION = UNIT_RADIUS * 2;
    
    // Check collisions with all other units
    for (const side of ['player', 'ai']) {
      for (const otherUnit of this.gameState.activeUnits[side]) {
        if (unit === otherUnit) continue; // Skip self

        const dx = unit.x - otherUnit.x;
        const dy = unit.y - otherUnit.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        // If units are overlapping
        if (distance < MIN_SEPARATION) {
          // Calculate the overlap amount
          const overlap = MIN_SEPARATION - distance;

          if (distance === 0) {
            // If units are exactly on top of each other, push in random direction
            const angle = Math.random() * Math.PI * 2;
            unit.x += Math.cos(angle) * (overlap / 2);
            unit.y += Math.sin(angle) * (overlap / 2);
          } else {
            // Push units apart based on the overlap
            const pushX = (dx / distance) * (overlap / 2);
            const pushY = (dy / distance) * (overlap / 2);

            // Move both units apart (the current unit and the collided unit)
            unit.x += pushX;
            unit.y += pushY;
            otherUnit.x -= pushX;
            otherUnit.y -= pushY;
          }

          // Keep units within canvas bounds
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

      // Update position
      unit.x = newX;
      unit.y = newY;

      // Keep unit in bounds
      this.keepUnitInBounds(unit);
    }
  }

  selectNewAction(unit) {
    const dist = this.getDistance(unit, unit.currentTarget);
    
    // Early return if out of range
    if (dist > unit.stats.range) {
      unit.currentAction = { 
        name: unit.name === "Lancer" ? "Charge" : "Walk" 
      };
      return;
    }

    // Handle Lancer's special case
    if (unit.name === "Lancer") {
      unit.currentAction = {
        name: "Thrust",
        duration: this.actionDurations["Thrust"],
        progress: 0,
        damage: unit.stats.possibleActions.find(a => a.name === "Thrust").damage * 
                (1 + unit.stats.chargeBonus / 100),
        type: "physical"
      };
      unit.stats.chargeBonus = 0;
      return;
    }

    // Select random action based on chances
    const roll = Math.random() * 100;
    let chanceSum = 0;

    const combatActions = unit.stats.possibleActions.filter(a => a.name !== "Walk");
    
    for (const action of combatActions) {
      chanceSum += action.chance;
      if (roll <= chanceSum) {
        unit.currentAction = {
          ...action,
          duration: this.actionDurations[action.name] || 2.0,
          progress: 0
        };

        // Handle area effects
        if (action.areaEffect) {
          const enemySide = unit.side === 'player' ? 'ai' : 'player';
          unit.currentAction.areaTargets = this.gameState.activeUnits[enemySide]
            .filter(enemy => this.getDistance(unit, enemy) <= unit.stats.range);
        }
        return;
      }
    }

    // Default to walk if no action selected
    unit.currentAction = { name: "Walk" };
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
    // Don't stack same effect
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

  findTarget(unit) {
    const enemySide = unit.side === 'player' ? 'ai' : 'player';
    const enemies = this.gameState.activeUnits[enemySide];
    
    if (enemies.length === 0) return null;
    
    // Find closest enemy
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

  calculateDamage(action, target) {
    let damage = action.damage;
    
    // Apply size multipliers for Huge Sword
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
    const side = unit.side;
    const index = this.gameState.activeUnits[side].indexOf(unit);
    if (index > -1) {
      this.gameState.activeUnits[side].splice(index, 1);
      // Clean up the action check timer for the removed unit
      delete this.lastActionCheck[unit];
    }
  }

  getDistance(unit1, unit2) {
    const dx = unit2.x - unit1.x;
    const dy = unit2.y - unit1.y;
    const centerDistance = Math.sqrt(dx * dx + dy * dy);
    
    // Get radius of each unit based on their size
    const unit1Radius = this.getUnitRadius(unit1);
    const unit2Radius = this.getUnitRadius(unit2);
    
    // Subtract both unit radii from center distance to get border-to-border distance
    return Math.max(0, centerDistance - unit1Radius - unit2Radius);
  }

  getUnitRadius(unit) {
    const baseRadius = 20; // Base radius for small units
    switch(unit.stats.size) {
      case "medium":
        return baseRadius * 1.5;
      case "big":
        return baseRadius * 2;
      default: // "small"
        return baseRadius;
    }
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

    // Collect all units into a single array and sort them by Y position
    let allUnits = [
      ...this.gameState.activeUnits.player,
      ...this.gameState.activeUnits.ai
    ].sort((a, b) => a.y - b.y);  

    // Draw action effects first (behind units)
    for (const unit of allUnits) {
      if (unit.currentAction && unit.currentTarget && unit.currentAction.name !== "Walk") {
        this.drawActionEffect(unit);
      }
    }

    // Draw units in Y-order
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
        // Fallback to circle drawing if no sprite is found
        this.ctx.fillStyle = color;
        this.ctx.beginPath();
        this.ctx.arc(unit.x, unit.y, 20 * sizeScale, 0, Math.PI * 2);  
        this.ctx.fill();
      }

      // Only draw HUD elements if showHUD is true
      if (this.showHUD) {
        // Adjust text and health bar positions based on unit size
        let textY = unit.y - (60 * sizeScale);
        
        // Action text
        const actionText = unit.currentAction ? unit.currentAction.name : "Idle";
        this.ctx.fillStyle = '#fff';
        this.ctx.font = '24px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(actionText, unit.x, textY);
        
        // Move text position down for effects
        textY += 30;
        
        // Draw effects if any exist
        if (unit.effects.length > 0) {
          const effectsText = unit.effects.map(e => e.name).join(', ');
          this.ctx.fillStyle = '#ff0';
          this.ctx.font = '24px Arial';
          this.ctx.textAlign = 'center';
          this.ctx.fillText(effectsText, unit.x, textY);
        }

        // Health bar
        const healthPercent = unit.stats.health / unit.stats.baseHealth;
        const healthBarWidth = 60 * sizeScale;
        const healthBarHeight = 8;
        const healthBarY = unit.y - (40 * sizeScale);

        // Health bar background
        this.ctx.fillStyle = '#500';
        this.ctx.fillRect(unit.x - healthBarWidth/2, healthBarY, healthBarWidth, healthBarHeight);
        
        // Health bar fill - green for player units, red for AI units
        const side = this.gameState.activeUnits.player.includes(unit) ? 'player' : 'ai';
        this.ctx.fillStyle = side === 'player' ? '#00f000' : '#f00';
        this.ctx.fillRect(
          unit.x - healthBarWidth/2, 
          healthBarY,
          healthBarWidth * healthPercent,
          healthBarHeight
        );

        // Action progress bar adjusted for unit size
        if (unit.currentAction && unit.currentAction.name !== "Walk") {
          const actionPercent = unit.currentAction.progress / unit.currentAction.duration;
          const actionBarY = unit.y - (30 * sizeScale);
          
          // Action bar background
          this.ctx.fillStyle = '#553300';
          this.ctx.fillRect(unit.x - healthBarWidth/2, actionBarY, healthBarWidth, healthBarHeight);
          
          // Action bar fill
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

    // Action effect mapping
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
      "Huge Sword": this.drawMeleeAttackEffect
    };

    const handler = effectHandlers[unit.currentAction.name];
    if (handler) {
      handler.call(this, unit, visualProgress);
    }
  }

  drawMeleeAttackEffect(unit, progress) {
    if (!unit.currentTarget) return;
    
    // Draw slash arc effect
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
    // Draw a circular sweep effect around the unit with increased range
    const radius = unit.stats.range + 30;  // Added 30 extra range for tail swipe
    this.ctx.strokeStyle = '#8B4513';  // Brown color for tail swipe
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
    
    // Draw arrow line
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

    // For Chain Lightning, draw additional bolts to nearby targets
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
    
    // Draw expanding green circle
    this.ctx.strokeStyle = '#00ff00';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    this.ctx.stroke();
    
    // Draw swirling leaves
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
    
    // Draw regular arrow effect
    this.drawArrowEffect(unit, progress);
    
    // Add poison trail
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
    // Determine gold reward
    const goldReward = this.battleResult === 'win' 
      ? (this.isOnlineBattle ? 20 : 10) 
      : (this.isOnlineBattle ? 10 : 5);

    // Add gold to player
    this.gameState.playerGold += goldReward;

    // Update result display
    this.resultDisplay.innerHTML = `
      <h2>${this.battleResult === 'win' ? 'Victory!' : 'Defeat!'}</h2>
      <p>You earned ${goldReward} gold!</p>
      <button id="back-to-menu-button">Back to Menu</button>
    `;
    this.resultDisplay.style.display = 'block';

    document.getElementById('back-to-menu-button').addEventListener('click', () => {
      // Hide result display
      this.resultDisplay.style.display = 'none';

      // Call the onBattleEnd callback to update the database and UI
      this.onBattleEnd(this.battleResult);

      // Clean up battle elements
      this.timerDisplay.remove();
      this.resultDisplay.remove();

      // Stop the game loop
      this.gameOver = true;
    });
  }
}