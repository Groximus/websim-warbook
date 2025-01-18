export class Battle {
  constructor(canvas, gameState) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.gameState = gameState;
    this.lastTimestamp = 0;
    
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
      "Thrust": 1.8
    };

    // Add effect durations
    this.effectDurations = {
      "stun": 2.0,
      "poison": 3.0
    };

    // Add action check timer
    this.actionCheckInterval = 100; // 100ms
    this.lastActionCheck = {}; // Track last check time for each unit

    // Add charge damage multiplier tracking
    this.chargeDamageMultipliers = new Map();

    // Update sprite loading section
    this.sprites = {
      knight: {
        idle: new Image(),
        attack: new Image(),
        shield: new Image()  
      },
      crossbowman: {
        idle: new Image(),
        attack: new Image()
      },
      ranger: {
        idle: new Image(),
        attack: new Image()
      },
      bladedancer: {
        idle: new Image(),
        attack: new Image()
      },
      orcwarrior: {
        idle: new Image(),
        attack: new Image(),
        attack2: new Image()
      },
      orcshaman: {
        idle: new Image(),
        attack: new Image()
      },
      lancer: {
        idle: new Image(),
        attack: new Image()
      }
    };
    
    // Load sprites with .webp extension
    this.sprites.knight.idle.src = 'swordman.webp';
    this.sprites.knight.attack.src = 'swordman-attack.webp';
    this.sprites.knight.shield.src = 'swordman-shield.webp';  
    this.sprites.crossbowman.idle.src = 'crossbowman.webp';
    this.sprites.crossbowman.attack.src = 'crossbowman-attack.webp';
    this.sprites.ranger.idle.src = 'elfarcher.webp';
    this.sprites.ranger.attack.src = 'elfarcher-attack.webp';
    this.sprites.bladedancer.idle.src = 'bladedancer.webp';
    this.sprites.bladedancer.attack.src = 'bladedancer-attack.webp';
    this.sprites.orcwarrior.idle.src = 'orcwarrior.webp';
    this.sprites.orcwarrior.attack.src = 'orcwarrior-attack.webp';
    this.sprites.orcwarrior.attack2.src = 'orcwarrior-attack2.webp';
    this.sprites.orcshaman.idle.src = 'orcshaman.webp';
    this.sprites.orcshaman.attack.src = 'orcshaman-attack.webp';
    this.sprites.lancer.idle.src = 'Lancer.webp';
    this.sprites.lancer.attack.src = 'Lancer-attack.webp';

    // Double sprite sizes
    this.spriteSize = {
      width: 64,   
      height: 64   
    };

    // Add HUD visibility state
    this.showHUD = true;

    // Setup HUD toggle
    this.setupHUDToggle();

    // Add a loading promise
    this.loadingPromise = this.loadSprites();
  }

  loadSprites() {
    return new Promise((resolve, reject) => {
      const totalSprites = Object.values(this.sprites).reduce(
        (count, variants) => count + Object.keys(variants).length, 
        0
      );
      let loadedSprites = 0;

      const checkAllLoaded = () => {
        loadedSprites++;
        if (loadedSprites === totalSprites) {
          resolve();
        }
      };

      // Load all sprites with error handling
      for (const unitType in this.sprites) {
        for (const state in this.sprites[unitType]) {
          const img = this.sprites[unitType][state];
          img.onload = checkAllLoaded;
          img.onerror = (e) => {
            console.error(`Failed to load sprite: ${unitType}-${state}`, e);
            checkAllLoaded(); // Count failed loads to avoid hanging
          };
        }
      }
    });
  }

  async start() {
    // Wait for all sprites to load before starting
    try {
      await this.loadingPromise;
      this.gameState.prepareSpawnQueues();
      this.scheduleSpawns();
      this.animate(0);
    } catch (error) {
      console.error('Failed to load sprites:', error);
    }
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
    const deltaTime = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;

    this.update(deltaTime);
    this.render();

    requestAnimationFrame((ts) => this.animate(ts));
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

      // Reset charge damage multiplier if target is in range
      if (unit.name === "Lancer" && unit.currentTarget) {
        const dist = this.getDistance(unit, unit.currentTarget);
        if (dist <= unit.stats.range) {
          this.chargeDamageMultipliers.set(unit, 1.0);
        }
      }
    }

    if (unit.currentTarget) {
      const dist = this.getDistance(unit, unit.currentTarget);
      
      if (dist > unit.stats.range) {
        if (unit.name === "Lancer") {
          this.moveTowardsTarget(unit, deltaTime);
          unit.currentAction = { name: "Charge" };
          
          // Only increase charge multiplier during Charge action
          let multiplier = this.chargeDamageMultipliers.get(unit) || 1.0;
          multiplier += 0.1; // 10% increase every 100ms
          this.chargeDamageMultipliers.set(unit, multiplier);
        } else {
          this.moveTowardsTarget(unit, deltaTime);
          unit.currentAction = { name: "Walk" };
        }
      } else {
        if (!unit.currentAction || unit.currentAction.name === "Walk" || unit.currentAction.name === "Charge") {
          this.selectNewAction(unit);
        }
        if (unit.currentAction && unit.currentAction.name !== "Walk" && unit.currentAction.name !== "Charge") {
          // Only progress action if unit is not stunned
          if (!this.hasEffect(unit, "stun")) {
            unit.currentAction.progress += deltaTime;
          }
          
          if (unit.currentAction.progress >= unit.currentAction.duration) {
            if (unit.currentAction.damage && unit.currentTarget) {
              const actionEffect = {
                damage: unit.currentAction.damage,
                type: unit.currentAction.type,
                effect: unit.currentAction.effect,
                chainDamage: unit.currentAction.chainDamage
              };

              // Apply charge multiplier for Lancer's Thrust
              if (unit.name === "Lancer" && unit.currentAction.name === "Thrust") {
                const chargeMultiplier = this.chargeDamageMultipliers.get(unit) || 1.0;
                actionEffect.damage *= chargeMultiplier;
                // Reset multiplier after attack
                this.chargeDamageMultipliers.set(unit, 1.0);
              }
              
              if (actionEffect.chainDamage) {
                // Handle Chain Lightning
                const enemySide = unit.side === 'player' ? 'ai' : 'player';
                const enemies = this.gameState.activeUnits[enemySide];
                
                // First, damage the primary target
                const mainDamage = this.calculateDamage(actionEffect, unit.currentTarget);
                unit.currentTarget.stats.health -= mainDamage;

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
                  chainTarget.stats.health -= chainDamage;
                }

                // Check for deaths
                for (const target of [unit.currentTarget, ...otherTargets]) {
                  if (target.stats.health <= 0) {
                    this.removeUnit(target);
                    if (target === unit.currentTarget) {
                      unit.currentTarget = null;
                    }
                  }
                }
              } else {
                // Handle normal damage
                const damage = this.calculateDamage(actionEffect, unit.currentTarget);
                unit.currentTarget.stats.health -= damage;
                
                // Apply effects
                if (unit.currentAction.effect) {
                  this.addEffect(unit.currentTarget, unit.currentAction.effect);
                }
                
                if (unit.currentTarget.stats.health <= 0) {
                  this.removeUnit(unit.currentTarget);
                  unit.currentTarget = null;
                }
              }
            }
            unit.currentAction = null;
            this.lastActionCheck[unit] = this.actionCheckInterval;
          }
        }
      }
    }

    // Handle collisions after movement
    this.resolveCollisions(unit);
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
    
    // Only consider non-walk actions and non-charge actions when in range
    if (dist <= unit.stats.range) {
      // Create a copy of possible actions to avoid reference sharing
      const actions = unit.stats.possibleActions
        .filter(a => a.name !== "Walk" && a.name !== "Charge")
        .map(action => ({...action})); // Create new object for each action
      
      let totalChance = 0;
      const roll = Math.random() * 100;

      for (const action of actions) {
        totalChance += action.chance;
        if (roll <= totalChance) {
          unit.currentAction = {
            ...action,
            duration: this.actionDurations[action.name],
            progress: 0
          };
          return;
        }
      }
    }
    
    // Default to walk or charge if no action selected or out of range
    if (unit.name === "Lancer") {
      unit.currentAction = { name: "Charge" };
    } else {
      unit.currentAction = { name: "Walk" };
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
    let reduction = 0;
    if (action.type === 'physical') {
      reduction = target.stats.armor;
    } else if (action.type === 'magical') {
      reduction = target.stats.protection;
    }
    return action.damage * (1 - reduction / 100);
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

  render() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Collect all units into a single array and sort them by Y position
    let allUnits = [
      ...this.gameState.activeUnits.player,
      ...this.gameState.activeUnits.ai
    ].sort((a, b) => a.y - b.y);  

    // Draw action effects first (behind units)
    for (const unit of allUnits) {
      if (unit.currentAction && unit.currentTarget && unit.currentAction.name !== "Walk" && unit.currentAction.name !== "Charge") {
        this.drawActionEffect(unit);
      }
    }

    // Draw units in Y-order
    for (const unit of allUnits) {
      const side = this.gameState.activeUnits.player.includes(unit) ? 'player' : 'ai';
      const color = side === 'player' ? '#90EE90' : '#8B0000';
      
      // Get size scaling factor based on unit size
      let sizeScale = 1;
      switch(unit.stats.size) {
        case "medium":
          sizeScale = 1.5;
          break;
        case "big":
          sizeScale = 2;
          break;
        default: // "small"
          sizeScale = 1;
      }

      // Check unit type
      const isKnight = unit.name === "Knight";
      const isCrossbowman = unit.name === "Crossbowman";
      const isRanger = unit.name === "Ranger";
      const isBladedancer = unit.name === "Bladedancer";
      const isBerserker = unit.name === "Berserker";
      const isShaman = unit.name === "Shaman";
      const isLancer = unit.name === "Lancer";
      
      if (isKnight || isCrossbowman || isRanger || isBladedancer || isBerserker || isShaman || isLancer) {
        let sprite;
        if (isKnight) {
          sprite = this.sprites.knight.idle;
          if (unit.currentAction) {
            const timeToComplete = unit.currentAction.duration - unit.currentAction.progress;
            if (timeToComplete <= 0.4) {
              if (unit.currentAction.name === "Slash") {
                sprite = this.sprites.knight.attack;
              } else if (unit.currentAction.name === "Shield Bash") {
                sprite = this.sprites.knight.shield;
              }
            }
          }
        } else if (isCrossbowman) {
          sprite = this.sprites.crossbowman.idle;
          if (unit.currentAction) {
            const timeToComplete = unit.currentAction.duration - unit.currentAction.progress;
            if (timeToComplete <= 0.4 && unit.currentAction.name === "Shoot") {
              sprite = this.sprites.crossbowman.attack;
            }
          }
        } else if (isRanger) {
          sprite = this.sprites.ranger.idle;
          if (unit.currentAction) {
            const timeToComplete = unit.currentAction.duration - unit.currentAction.progress;
            if (timeToComplete <= 0.4 && (unit.currentAction.name === "Precise Shot" || unit.currentAction.name === "Poison Arrow")) {
              sprite = this.sprites.ranger.attack;
            }
          }
        } else if (isBladedancer) {
          sprite = this.sprites.bladedancer.idle;
          if (unit.currentAction) {
            const timeToComplete = unit.currentAction.duration - unit.currentAction.progress;
            if (timeToComplete <= 0.4 && (unit.currentAction.name === "Swift Strike" || unit.currentAction.name === "Nature's Fury")) {
              sprite = this.sprites.bladedancer.attack;
            }
          }
        } else if (isBerserker) {
          sprite = this.sprites.orcwarrior.idle;
          if (unit.currentAction) {
            const timeToComplete = unit.currentAction.duration - unit.currentAction.progress;
            if (timeToComplete <= 0.4) {
              if (unit.currentAction.name === "Rage Strike") {
                sprite = this.sprites.orcwarrior.attack;
              } else if (unit.currentAction.name === "Blood Frenzy") {
                sprite = this.sprites.orcwarrior.attack2;
              }
            }
          }
        } else if (isShaman) {
          sprite = this.sprites.orcshaman.idle;
          if (unit.currentAction) {
            const timeToComplete = unit.currentAction.duration - unit.currentAction.progress;
            if (timeToComplete <= 0.4 && (unit.currentAction.name === "Lightning Bolt" || unit.currentAction.name === "Chain Lightning")) {
              sprite = this.sprites.orcshaman.attack;
            }
          }
        } else if (isLancer) {
          sprite = this.sprites.lancer.idle;
          if (unit.currentAction) {
            const timeToComplete = unit.currentAction.duration - unit.currentAction.progress;
            if (timeToComplete <= 0.4 && unit.currentAction.name === "Thrust") {
              sprite = this.sprites.lancer.attack;
            }
          }
        }
        
        // Draw sprite with size scaling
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
        // Draw circle for other units with size scaling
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

        // Health bar adjusted for unit size
        const healthPercent = unit.stats.health / unit.stats.baseHealth;
        const healthBarWidth = 60 * sizeScale;
        const healthBarHeight = 8;
        const healthBarY = unit.y - (40 * sizeScale);

        // Health bar background
        this.ctx.fillStyle = '#500';
        this.ctx.fillRect(unit.x - healthBarWidth/2, healthBarY, healthBarWidth, healthBarHeight);
        
        // Health bar fill
        this.ctx.fillStyle = '#f00';
        this.ctx.fillRect(
          unit.x - healthBarWidth/2, 
          healthBarY,
          healthBarWidth * healthPercent,
          healthBarHeight
        );

        // Action progress bar adjusted for unit size
        if (unit.currentAction && unit.currentAction.name !== "Walk" && unit.currentAction.name !== "Charge") {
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
    
    // ... rest of render method remains the same ...
  }

  drawActionEffect(unit) {
    const timeToComplete = unit.currentAction.duration - unit.currentAction.progress;
    // Only draw effects in the last 400ms
    if (timeToComplete > 0.4) return;
    
    // Convert the remaining time to a 0-1 progress for the visual effect
    const visualProgress = Math.max(0, Math.min(1, (0.4 - timeToComplete) / 0.4));
    const actionName = unit.currentAction.name;

    switch (actionName) {
      case "Slash":
      case "Shield Bash":
      case "Rage Strike":
      case "Blood Frenzy":
      case "Swift Strike":
        this.drawMeleeAttackEffect(unit, visualProgress);
        break;
      case "Shoot":
      case "Precise Shot":
        this.drawArrowEffect(unit, visualProgress);
        break;
      case "Lightning Bolt":
      case "Chain Lightning":
        this.drawLightningEffect(unit, visualProgress);
        break;
      case "Nature's Fury":
        this.drawNatureFuryEffect(unit, visualProgress);
        break;
      case "Poison Arrow":
        this.drawPoisonArrowEffect(unit, visualProgress);
        break;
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
        .sort((a, b) => 
          this.getDistance(unit.currentTarget, a) - 
          this.getDistance(unit.currentTarget, b)
        )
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

  setupHUDToggle() {
    const hudToggle = document.getElementById('hud-toggle');
    hudToggle.addEventListener('click', () => {
      this.showHUD = !this.showHUD;
      hudToggle.textContent = `Show HUD: ${this.showHUD ? 'ON' : 'OFF'}`;
    });
  }
}