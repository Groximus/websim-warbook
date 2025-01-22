export class UnitManager {
  constructor(battleSystem) {
    this.battle = battleSystem;
    this.lastActionCheck = new Map();
    this.actionCheckInterval = 100;
  }

  scheduleSpawns() {
    const scheduleForSide = (side) => {
      const queue = this.battle.gameState.spawnQueue[side];
      if (queue.length > 0) {
        const unit = queue.shift();
        const delay = 300 + Math.random() * 500;
        
        setTimeout(() => {
          this.spawnUnit(unit, side);
          scheduleForSide(side);
        }, delay);
      }
    };

    scheduleForSide('player');
    scheduleForSide('ai');
  }

  spawnUnit(unit, side) {
    const y = 100 + Math.random() * 400;
    const spawnedUnit = {
      ...unit,
      stats: {
        ...unit.stats,
        possibleActions: unit.stats.possibleActions.map(action => ({ ...action }))
      },
      x: side === 'player' ? 50 : this.battle.canvas.width - 50,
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

    this.battle.gameState.activeUnits[side].push(spawnedUnit);
  }

  updateUnits(deltaTime) {
    ['player', 'ai'].forEach(side => {
      this.battle.gameState.activeUnits[side].forEach(unit => {
        this.updateUnit(unit, deltaTime);
      });
    });
  }

  updateUnit(unit, deltaTime) {
    if (!this.lastActionCheck.has(unit)) {
      this.lastActionCheck.set(unit, 0);
    }

    const lastCheck = this.lastActionCheck.get(unit);
    this.lastActionCheck.set(unit, lastCheck + deltaTime * 1000);

    this.updateEffects(unit, deltaTime);

    if (this.lastActionCheck.get(unit) >= this.actionCheckInterval) {
      unit.currentTarget = this.findTarget(unit);
      this.lastActionCheck.set(unit, 0);
    }

    this.handleUnitLogic(unit, deltaTime);
    this.resolveCollisions(unit);
  }

  handleUnitLogic(unit, deltaTime) {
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

    // Check if we need to play the action sound
    if (unit.currentAction && unit.currentTarget && unit.currentAction.name !== "Walk" && unit.currentAction.name !== "Charge") {
      const timeRemaining = unit.currentAction.duration - unit.currentAction.progress;
      // Play sound 400ms before action completes
      if (timeRemaining <= 0.4 && !unit.currentAction.soundPlayed) {
        try {
          this.battle.unitSounds[unit.name].action.currentTime = 0;
          this.battle.unitSounds[unit.name].action.play().catch(e => console.warn('Could not play action sound:', e));
          unit.currentAction.soundPlayed = true;
        } catch(e) {
          console.warn('Error playing action sound:', e);
        }
      }
    }
  }

  executeAction(unit) {
    // Play the action sound if the action has one
    if (unit && this.battle.unitSounds[unit.name] && unit.currentAction.name !== "Walk") {
      try {
        this.battle.unitSounds[unit.name].action.play().catch(e => console.warn('Could not play action sound:', e));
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
    const enemies = this.battle.gameState.activeUnits[enemySide];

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
    const targets = this.battle.gameState.activeUnits[enemySide]
      .filter(enemy => this.getDistance(unit, enemy) <= range);

    for (const target of targets) {
      const actionEffect = {
        damage: unit.currentAction.damage,
        type: unit.currentAction.type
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
      chainDamage: unit.currentAction.chainDamage
    };

    if (actionEffect.chainDamage) {
      this.executeChainAction(unit, actionEffect);
    } else {
      const damage = this.calculateDamage(actionEffect, unit.currentTarget);
      unit.currentTarget.stats.health -= damage;
      
      // Play damage sound
      this.playDamageSound(unit.currentTarget);

      if (unit.currentAction.effect) {
        this.addEffect(unit.currentTarget, unit.currentAction.effect);
      }

      if (unit.currentTarget.stats.health <= 0) {
        this.removeUnit(unit.currentTarget);
        unit.currentTarget = null;
      }
    }
  }

  executeChainAction(unit, actionEffect) {
    const maxChains = 3; // Maximum number of chain targets
    let targets = [unit.currentTarget];
    const enemySide = unit.side === 'player' ? 'ai' : 'player';
    let currentTarget = unit.currentTarget;

    for (let i = 0; i < maxChains; i++) {
      const enemies = this.battle.gameState.activeUnits[enemySide]
        .filter(enemy => !targets.includes(enemy))
        .sort((a, b) => this.getDistance(currentTarget, a) - this.getDistance(currentTarget, b));

      if (enemies.length === 0) break;

      currentTarget = enemies[0];
      targets.push(currentTarget);
    }

    for (const target of targets) {
      const damage = this.calculateDamage(actionEffect, target);
      target.stats.health -= damage;
      
      // Play damage sound
      this.playDamageSound(target);

      if (unit.currentAction.effect) {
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

  resolveCollisions(unit) {
    const UNIT_RADIUS = 20; // Collision radius for small units
    const MIN_SEPARATION = UNIT_RADIUS * 2;
    
    for (const side of ['player', 'ai']) {
      for (const otherUnit of this.battle.gameState.activeUnits[side]) {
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
    unit.x = Math.max(radius, Math.min(this.battle.canvas.width - radius, unit.x));
    unit.y = Math.max(radius, Math.min(this.battle.canvas.height - radius, unit.y));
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
          unit.currentAction.areaTargets = this.battle.gameState.activeUnits[enemySide]
            .filter(enemy => this.getDistance(unit, enemy) <= unit.stats.range);
        }
        return;
      }
    }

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
    if (!this.hasEffect(unit, effectName)) {
      unit.effects.push({
        name: effectName,
        duration: this.battle.effectDurations[effectName]
      });
    }
  }

  hasEffect(unit, effectName) {
    return unit.effects.some(effect => effect.name === effectName);
  }

  findTarget(unit) {
    const enemySide = unit.side === 'player' ? 'ai' : 'player';
    const enemies = this.battle.gameState.activeUnits[enemySide];
    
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
    if (unit && this.battle.unitSounds[unit.name]) {
      this.battle.unitSounds[unit.name].death.play().catch(e => console.warn('Could not play death sound:', e));
    }
    const side = unit.side;
    const index = this.battle.gameState.activeUnits[side].indexOf(unit);
    if (index > -1) {
      this.battle.gameState.activeUnits[side].splice(index, 1);
      this.lastActionCheck.delete(unit);
    }
  }

  getDistance(unit1, unit2) {
    const dx = unit2.x - unit1.x;
    const dy = unit2.y - unit1.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    const unit1Radius = this.getUnitRadius(unit1);
    const unit2Radius = this.getUnitRadius(unit2);
    
    return Math.max(0, distance - unit1Radius - unit2Radius);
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

  getDurationForAction(unit, actionName) {
    const action = unit.stats.possibleActions.find(a => a.name === actionName);
    return action.duration || 2.0;
  }

  playDamageSound(unit) {
    // Only play sound if not in main menu
    if (unit && this.battle.unitSounds[unit.name] && !document.getElementById('main-menu').classList.contains('hidden')) {
      this.battle.unitSounds[unit.name].damage.pause();
      this.battle.unitSounds[unit.name].damage.currentTime = 0;
      return;
    }
    
    if (unit && this.battle.unitSounds[unit.name]) {
      this.battle.unitSounds[unit.name].damage.play().catch(e => console.warn('Could not play damage sound:', e));
    }
  }
}