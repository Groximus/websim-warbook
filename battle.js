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
      "Chain Lightning": 2.2
    };

    // Add effect durations
    this.effectDurations = {
      "stun": 2.0,
      "poison": 3.0
    };

    // Add action check timer
    this.actionCheckInterval = 100; // 100ms
    this.lastActionCheck = {}; // Track last check time for each unit
  }

  start() {
    this.gameState.prepareSpawnQueues();
    this.scheduleSpawns();
    this.animate();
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
    const spawnedUnit = {
      ...unit,
      x: side === 'player' ? 50 : this.canvas.width - 50,
      y,
      currentTarget: null,
      currentAction: null,
      side,
      effects: [] // Add effects array to track active effects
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
    }

    if (unit.currentTarget) {
      const dist = this.getDistance(unit, unit.currentTarget);
      
      if (dist > unit.stats.range) {
        this.moveTowardsTarget(unit, deltaTime);
        unit.currentAction = { name: "Walk" };
      } else {
        if (!unit.currentAction || unit.currentAction.name === "Walk") {
          this.selectNewAction(unit);
        }
        if (unit.currentAction && unit.currentAction.name !== "Walk") {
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
                    damage: actionEffect.damage * 0.5  // 50% damage to chained targets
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
    const UNIT_RADIUS = 10; // Size of units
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
    const UNIT_RADIUS = 10;
    unit.x = Math.max(UNIT_RADIUS, Math.min(this.canvas.width - UNIT_RADIUS, unit.x));
    unit.y = Math.max(UNIT_RADIUS, Math.min(this.canvas.height - UNIT_RADIUS, unit.y));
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
    
    // Only consider non-walk actions when in range
    if (dist <= unit.stats.range) {
      // Create a copy of possible actions to avoid reference sharing
      const actions = unit.stats.possibleActions
        .filter(a => a.name !== "Walk")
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
    
    // Default to walk if no action selected or out of range
    unit.currentAction = { name: "Walk" };
  }

  updateEffects(unit, deltaTime) {
    for (let i = unit.effects.length - 1; i >= 0; i--) {
      const effect = unit.effects[i];
      effect.duration -= deltaTime;

      if (effect.name === "poison") {
        unit.stats.health -= 5 * deltaTime; // 5 damage per second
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
    return Math.sqrt(dx * dx + dy * dy);
  }

  render() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    for (const side of ['player', 'ai']) {
      const color = side === 'player' ? '#90EE90' : '#8B0000';
      
      for (const unit of this.gameState.activeUnits[side]) {
        // Draw unit
        this.ctx.fillStyle = color;
        this.ctx.beginPath();
        this.ctx.arc(unit.x, unit.y, 10, 0, Math.PI * 2);
        this.ctx.fill();

        let textY = unit.y - 30;
        
        // Draw effects
        if (unit.effects.length > 0) {
          const effectsText = unit.effects.map(e => e.name).join(', ');
          this.ctx.fillStyle = '#ff0';
          this.ctx.font = '12px Arial';
          this.ctx.textAlign = 'center';
          this.ctx.fillText(effectsText, unit.x, textY);
          textY += 15;
        }

        // Action text
        const actionText = unit.currentAction ? unit.currentAction.name : "Idle";
        this.ctx.fillStyle = '#fff';
        this.ctx.font = '12px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(actionText, unit.x, textY);

        // Health bar
        const healthPercent = unit.stats.health / unit.stats.baseHealth;
        const healthBarWidth = 30;
        const healthBarHeight = 4;
        const healthBarY = unit.y - 25;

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

        // Action progress bar
        if (unit.currentAction && unit.currentAction.name !== "Walk") {
          const actionPercent = unit.currentAction.progress / unit.currentAction.duration;
          const actionBarY = unit.y - 20;
          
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

    // Add visualization for Chain Lightning
    for (const side of ['player', 'ai']) {
      for (const unit of this.gameState.activeUnits[side]) {
        if (unit.currentAction && unit.currentAction.name === "Chain Lightning" && unit.currentTarget) {
          // Draw lightning effect
          this.ctx.strokeStyle = '#00ffff';
          this.ctx.lineWidth = 2;
          this.ctx.beginPath();
          this.ctx.moveTo(unit.x, unit.y);
          this.ctx.lineTo(unit.currentTarget.x, unit.currentTarget.y);
          
          // Find and draw to chain targets
          const enemySide = unit.side === 'player' ? 'ai' : 'player';
          const chainTargets = this.gameState.activeUnits[enemySide]
            .filter(enemy => enemy !== unit.currentTarget)
            .sort((a, b) => 
              this.getDistance(unit.currentTarget, a) - 
              this.getDistance(unit.currentTarget, b)
            )
            .slice(0, 2);

          for (const chainTarget of chainTargets) {
            this.ctx.moveTo(unit.currentTarget.x, unit.currentTarget.y);
            this.ctx.lineTo(chainTarget.x, chainTarget.y);
          }
          
          this.ctx.stroke();
        }
      }
    }
  }
}