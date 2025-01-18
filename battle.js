export class Battle {
  constructor(canvas, gameState) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.gameState = gameState;
    this.lastTimestamp = 0;
    
    // Set canvas size
    this.canvas.width = 1200;
    this.canvas.height = 600;

    // Add default action durations
    this.actionDurations = {
      // Human
      "Slash": 1.0,
      "Shield Bash": 1.2,
      "Shoot": 0.8,
      // Orc
      "Rage Strike": 0.9,
      "Blood Frenzy": 1.5,
      "Lightning Bolt": 1.1,
      "Heal": 1.3,
      // Elf
      "Swift Strike": 0.7,
      "Nature's Fury": 1.4,
      "Precise Shot": 0.9,
      "Poison Arrow": 1.2
    };

    // Add action check timer
    this.actionCheckInterval = 100; // 100ms
    this.lastActionCheck = {}; // Track last check time for each unit

    // Add effects tracking
    this.effects = new Map(); // Map to store effects per unit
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
      side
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
        this.performAction(unit, deltaTime);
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
      const actions = unit.stats.possibleActions.filter(a => a.name !== "Walk");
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

  performAction(unit, deltaTime) {
    // Handle status effects
    this.updateEffects(unit, deltaTime);

    // If unit is stunned, don't progress action
    if (this.hasEffect(unit, 'stun')) {
      return;
    }

    if (unit.currentAction && unit.currentAction.name !== "Walk") {
      // Update action progress
      unit.currentAction.progress += deltaTime;
      
      // When action completes
      if (unit.currentAction.progress >= unit.currentAction.duration) {
        // Apply damage
        if (unit.currentAction.damage && unit.currentTarget) {
          const damage = this.calculateDamage(unit.currentAction, unit.currentTarget);
          unit.currentTarget.stats.health -= damage;

          // Apply effects
          if (unit.currentAction.effect) {
            this.applyEffect(unit.currentTarget, unit.currentAction.effect);
          }
          
          if (unit.currentTarget.stats.health <= 0) {
            this.removeUnit(unit.currentTarget);
            unit.currentTarget = null;
          }
        }
        // Clear the action
        unit.currentAction = null;
        // Reset action check timer to allow immediate new action selection
        this.lastActionCheck[unit] = this.actionCheckInterval;
      }
    }
  }

  applyEffect(unit, effectType) {
    if (!this.effects.has(unit)) {
      this.effects.set(unit, new Map());
    }
    
    const unitEffects = this.effects.get(unit);
    
    switch (effectType) {
      case 'stun':
        unitEffects.set('stun', {
          duration: 1,
          remaining: 1
        });
        break;
      case 'poison':
        unitEffects.set('poison', {
          duration: 3,
          remaining: 3,
          damagePerSecond: 5
        });
        break;
    }
  }

  updateEffects(unit, deltaTime) {
    if (!this.effects.has(unit)) return;
    
    const unitEffects = this.effects.get(unit);
    
    for (const [effect, data] of unitEffects.entries()) {
      data.remaining -= deltaTime;
      
      if (data.remaining <= 0) {
        unitEffects.delete(effect);
        continue;
      }
      
      // Handle ongoing effect impacts
      switch (effect) {
        case 'poison':
          unit.stats.health -= data.damagePerSecond * deltaTime;
          if (unit.stats.health <= 0) {
            this.removeUnit(unit);
            return;
          }
          break;
      }
    }
    
    if (unitEffects.size === 0) {
      this.effects.delete(unit);
    }
  }

  hasEffect(unit, effectType) {
    return this.effects.has(unit) && this.effects.get(unit).has(effectType);
  }

  getActiveEffects(unit) {
    if (!this.effects.has(unit)) return [];
    return Array.from(this.effects.get(unit).keys());
  }

  removeUnit(unit) {
    const side = unit.side;
    const index = this.gameState.activeUnits[side].indexOf(unit);
    if (index > -1) {
      this.gameState.activeUnits[side].splice(index, 1);
      // Clean up the action check timer and effects for the removed unit
      delete this.lastActionCheck[unit];
      this.effects.delete(unit);
    }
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

  getDistance(unit1, unit2) {
    const dx = unit2.x - unit1.x;
    const dy = unit2.y - unit1.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  render() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Render all units
    for (const side of ['player', 'ai']) {
      const color = side === 'player' ? '#90EE90' : '#8B0000';
      
      for (const unit of this.gameState.activeUnits[side]) {
        // Draw unit
        this.ctx.fillStyle = color;
        this.ctx.beginPath();
        this.ctx.arc(unit.x, unit.y, 10, 0, Math.PI * 2);
        this.ctx.fill();

        const baseY = unit.y - 25;
        let currentY = baseY;

        // Health bar
        const healthPercent = unit.stats.health / unit.stats.baseHealth;
        const barWidth = 30;
        const barHeight = 4;

        // Health bar background
        this.ctx.fillStyle = '#500';
        this.ctx.fillRect(unit.x - barWidth/2, currentY, barWidth, barHeight);
        
        // Health bar fill
        this.ctx.fillStyle = '#f00';
        this.ctx.fillRect(
          unit.x - barWidth/2, 
          currentY,
          barWidth * healthPercent,
          barHeight
        );

        currentY += 5;

        // Action progress bar
        if (unit.currentAction && unit.currentAction.name !== "Walk") {
          const actionPercent = unit.currentAction.progress / unit.currentAction.duration;
          
          // Action bar background
          this.ctx.fillStyle = '#553300';
          this.ctx.fillRect(unit.x - barWidth/2, currentY, barWidth, barHeight);
          
          // Action bar fill
          this.ctx.fillStyle = '#ffaa00';
          this.ctx.fillRect(
            unit.x - barWidth/2,
            currentY,
            barWidth * actionPercent,
            barHeight
          );
          
          currentY += 5;
        }

        // Effects text
        const effects = this.getActiveEffects(unit);
        if (effects.length > 0) {
          const effectsText = effects.join(', ');
          this.ctx.fillStyle = '#ff00ff';
          this.ctx.font = '12px Arial';
          this.ctx.textAlign = 'center';
          this.ctx.fillText(effectsText, unit.x, currentY);
          currentY += 15;
        }

        // Action text
        const actionText = unit.currentAction ? unit.currentAction.name : "Idle";
        this.ctx.fillStyle = '#fff';
        this.ctx.font = '12px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(actionText, unit.x, currentY);
      }
    }
  }
}