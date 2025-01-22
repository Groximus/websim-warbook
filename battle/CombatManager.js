export class CombatManager {
  constructor(battleSystem) {
    this.battle = battleSystem;
  }

  resolveCombat(deltaTime) {
    for (const side of ['player', 'ai']) {
      for (const unit of this.battle.gameState.activeUnits[side]) {
        this.resolveCombatForUnit(unit, deltaTime);
      }
    }
  }

  resolveCombatForUnit(unit, deltaTime) {
    if (!unit.currentAction || !unit.currentTarget) return;
    if (unit.currentAction.name === "Walk" || unit.currentAction.name === "Charge") return;

    unit.currentAction.progress += deltaTime;
    
    const timeRemaining = unit.currentAction.duration - unit.currentAction.progress;
    if (timeRemaining <= 0.4 && !unit.currentAction.soundPlayed) {
      this.battle.audioManager.playActionSound(unit);
      unit.currentAction.soundPlayed = true;
    }

    if (unit.currentAction.progress >= unit.currentAction.duration) {
      this.executeAction(unit);
      unit.currentAction = null;
    }
  }

  executeAction(unit) {
    if (!unit.currentAction || !unit.currentTarget) return;

    this.battle.audioManager.playActionSound(unit);

    if (unit.currentAction.effect === 'teleport') {
      this.executeTeleportAction(unit);
      return;
    }

    if (unit.currentAction.damage) {
      if (unit.currentAction.areaEffect) {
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
    let maxDistance = this.calculateDistance(unit, enemies[0]);
    
    for (const enemy of enemies) {
      const distance = this.calculateDistance(unit, enemy);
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
      .filter(enemy => this.calculateDistance(unit, enemy) <= range);

    for (const target of targets) {
      const actionEffect = {
        damage: unit.currentAction.damage,
        type: unit.currentAction.type
      };
      const damage = this.calculateDamage(actionEffect, target);
      target.stats.health -= damage;
      
      // Play damage sound
      this.battle.audioManager.playDamageSound(target);
      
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
      this.battle.audioManager.playDamageSound(unit.currentTarget);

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
        .sort((a, b) => this.calculateDistance(currentTarget, a) - this.calculateDistance(currentTarget, b));

      if (enemies.length === 0) break;

      currentTarget = enemies[0];
      targets.push(currentTarget);
    }

    for (const target of targets) {
      const damage = this.calculateDamage(actionEffect, target);
      target.stats.health -= damage;
      
      // Play damage sound
      this.battle.audioManager.playDamageSound(target);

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

  calculateDistance(unit1, unit2) {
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

  calculateDamage(actionEffect, target) {
    let damage = actionEffect.damage;
    
    if (actionEffect.sizeMultiplier && target.stats.size) {
      const multiplier = actionEffect.sizeMultiplier[target.stats.size] || 1;
      damage *= multiplier;
    }

    let reduction = 0;
    if (actionEffect.type === 'physical') {
      reduction = target.stats.armor;
    } else if (actionEffect.type === 'magical') {
      reduction = target.stats.protection;
    }
    return damage * (1 - reduction / 100);
  }

  removeUnit(unit) {
    if (unit && this.battle.audioManager) {
      this.battle.audioManager.playDeathSound(unit);
    }
    const side = unit.side;
    const index = this.battle.gameState.activeUnits[side].indexOf(unit);
    if (index > -1) {
      this.battle.gameState.activeUnits[side].splice(index, 1);
    }
  }

  keepUnitInBounds(unit) {
    const radius = this.getUnitRadius(unit);
    unit.x = Math.max(radius, Math.min(this.battle.canvas.width - radius, unit.x));
    unit.y = Math.max(radius, Math.min(this.battle.canvas.height - radius, unit.y));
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
    let closestDistance = this.calculateDistance(unit, enemies[0]);
    
    for (const enemy of enemies) {
      const distance = this.calculateDistance(unit, enemy);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestEnemy = enemy;
      }
    }
    
    return closestEnemy;
  }
}