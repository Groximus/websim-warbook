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

    // Add effects durations
    this.effectDurations = {
      stun: 2.0,
      poison: 3.0
    };

    // Add action check timer
    this.actionCheckInterval = 100; // 100ms
    this.lastActionCheck = {}; // Track last check time for each unit

    // Track active effects for all units
    this.activeEffects = new Map();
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
    // Initialize effects tracking for this unit if needed
    if (!this.activeEffects.has(unit)) {
      this.activeEffects.set(unit, []);
    }

    // Process active effects
    this.processEffects(unit, deltaTime);

    // Initialize or update last action check time
    if (!this.lastActionCheck[unit]) {
      this.lastActionCheck[unit] = 0;
    }
    this.lastActionCheck[unit] += deltaTime * 1000;

    // If stunned, don't allow any actions
    if (this.hasEffect(unit, 'stun')) {
      unit.currentAction = { name: "Stunned" };
      return;
    }

    // Regular update logic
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

  processEffects(unit, deltaTime) {
    const effects = this.activeEffects.get(unit);
    const remainingEffects = [];

    for (const effect of effects) {
      effect.duration -= deltaTime;

      if (effect.duration > 0) {
        // Process ongoing effect
        if (effect.type === 'poison') {
          unit.stats.health -= 5 * deltaTime; // 5 damage per second
        }
        remainingEffects.push(effect);
      }
    }

    this.activeEffects.set(unit, remainingEffects);

    // Check for death from effects
    if (unit.stats.health <= 0) {
      this.removeUnit(unit);
    }
  }

  hasEffect(unit, effectType) {
    const effects = this.activeEffects.get(unit) || [];
    return effects.some(effect => effect.type === effectType);
  }

  addEffect(unit, effectType) {
    const effects = this.activeEffects.get(unit) || [];
    
    // Don't stack same effect type
    if (!this.hasEffect(unit, effectType)) {
      effects.push({
        type: effectType,
        duration: this.effectDurations[effectType]
      });
      this.activeEffects.set(unit, effects);

      // If stun is applied, interrupt current action
      if (effectType === 'stun') {
        unit.currentAction = { name: "Stunned" };
      }
    }
  }

  performAction(unit, deltaTime) {
    if (unit.currentAction && unit.currentAction.name !== "Walk") {
      // Update action progress
      unit.currentAction.progress += deltaTime;
      
      // When action completes
      if (unit.currentAction.progress >= unit.currentAction.duration) {
        // Apply damage and effects
        if (unit.currentTarget) {
          if (unit.currentAction.damage) {
            const damage = this.calculateDamage(unit.currentAction, unit.currentTarget);
            unit.currentTarget.stats.health -= damage;
          }
          
          if (unit.currentAction.effect) {
            this.addEffect(unit.currentTarget, unit.currentAction.effect);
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
      // Clean up the effect and action tracking for the removed unit
      this.activeEffects.delete(unit);
      delete this.lastActionCheck[unit];
    }
  }

  getDistance(unit1, unit2) {
    const dx = unit2.x - unit1.x;
    const dy = unit2.y - unit1.y;
    return Math.sqrt(dx * dx + dy * dy);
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

        // Starting Y position for UI elements
        let currentY = unit.y - 25;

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
        const effects = this.activeEffects.get(unit) || [];
        if (effects.length > 0) {
          const effectsText = effects.map(e => e.type).join(', ');
          this.ctx.fillStyle = '#ff00ff';
          this.ctx.font = '10px Arial';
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