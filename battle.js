export class Battle {
  constructor(canvas, gameState) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.gameState = gameState;
    this.lastTimestamp = 0;
    
    // Set canvas size
    this.canvas.width = 1200;
    this.canvas.height = 600;

    // Add timer for target updates
    this.lastTargetUpdate = 0;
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
    // Check for closest target every second
    const currentTime = performance.now();
    if (currentTime - this.lastTargetUpdate > 1000) {  // 1 second passed
      this.lastTargetUpdate = currentTime;
      unit.currentTarget = this.findClosestTarget(unit);
    }

    if (unit.currentTarget) {
      const dist = this.getDistance(unit, unit.currentTarget);
      
      // Update walk action chance based on range
      const walkAction = unit.stats.possibleActions.find(a => a.name === "Walk");
      if (walkAction) {
        walkAction.chance = dist <= unit.stats.range ? 0 : 100;
      }
      
      if (dist > unit.stats.range) {
        this.moveTowardsTarget(unit, deltaTime);
      } else {
        this.performAction(unit);
      }
    }
  }

  findClosestTarget(unit) {
    const enemySide = unit.side === 'player' ? 'ai' : 'player';
    const enemies = this.gameState.activeUnits[enemySide];
    
    if (enemies.length === 0) return null;
    
    let closestEnemy = enemies[0];
    let closestDistance = this.getDistance(unit, enemies[0]);
    
    for (let i = 1; i < enemies.length; i++) {
      const distance = this.getDistance(unit, enemies[i]);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestEnemy = enemies[i];
      }
    }
    
    return closestEnemy;
  }

  moveTowardsTarget(unit, deltaTime) {
    const dx = unit.currentTarget.x - unit.x;
    const dy = unit.currentTarget.y - unit.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    if (distance > 0) {
      const speed = unit.stats.movementSpeed * deltaTime;
      unit.x += (dx / distance) * speed;
      unit.y += (dy / distance) * speed;
    }
  }

  performAction(unit) {
    if (!unit.currentAction) {
      const actions = unit.stats.possibleActions.filter(a => a.name !== "Walk");
      let totalChance = 0;
      const roll = Math.random() * 100;

      for (const action of actions) {
        totalChance += action.chance;
        if (roll <= totalChance) {
          unit.currentAction = {...action};
          // Apply damage
          if (action.damage) {
            const damage = this.calculateDamage(action, unit.currentTarget);
            unit.currentTarget.stats.health -= damage;
            
            if (unit.currentTarget.stats.health <= 0) {
              this.removeUnit(unit.currentTarget);
              unit.currentTarget = null;
            }
          }
          break;
        }
      }
    }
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
    }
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
        this.ctx.fillStyle = color;
        this.ctx.beginPath();
        this.ctx.arc(unit.x, unit.y, 10, 0, Math.PI * 2);
        this.ctx.fill();

        // Health bar
        const healthPercent = unit.stats.health / unit.stats.baseHealth;
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(unit.x - 15, unit.y - 20, 30, 5);
        this.ctx.fillStyle = '#0f0';
        this.ctx.fillRect(unit.x - 15, unit.y - 20, 30 * healthPercent, 5);
      }
    }
  }
}