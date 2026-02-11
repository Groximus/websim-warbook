export class Battle {
  constructor(canvas, gameState, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.gameState = gameState;
    this.lastTimestamp = 0;
    this.onBattleEnd = options.onBattleEnd || function() {};

    // Zoom & pan handling
    this.zoomLevel = 1;
    this.handleWheel = this.handleWheel.bind(this);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });

    // Pan state
    this.panX = 0;
    this.panY = 0;
    this.isDragging = false;
    this.dragButton = null; // 0 = left, 1 = middle
    this.lastMouseX = 0;
    this.lastMouseY = 0;

    // Mouse handlers for panning
    this.handleMouseDown = this.handleMouseDown.bind(this);
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleMouseUp = this.handleMouseUp.bind(this);

    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
    this.isOnlineBattle = options.isOnlineBattle || false;
    this.isFollowersBattle = options.isFollowersBattle || false;
    this.sizeScale = this.isFollowersBattle ? 0.25 : 1;
    this.options = options; // Keep the options for later use
    this.canvas.width = 1200;
    this.canvas.height = 600;

    // Store talent data
    this.playerTalents = options.talentData || null;
    this.opponentTalents = options.opponentTalents || null;

    this.effectDurations = {
      "stun": 2.0,
      "poison": 3.0
    };

    this.actionCheckInterval = 200; // 200ms
    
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
        idle: 'ogre.webp',
        actions: {
          "Smashing Tree": { sprite: 'ogre-attack.webp', triggerTime: 0.4 }
        }
      },
      "Demon Warrior": {
        idle: 'demonwarrior.webp',
        actions: {
          "Flaming Sword": { sprite: 'demonwarrior-attack.webp', triggerTime: 0.4 }
        }
      },
      "Siege Ballista": {
        idle: 'siegeballista.webp',
        actions: {
          "Huge Arrow": { sprite: 'siegeballista-attack.webp', triggerTime: 0.4 }
        }
      }
    };

    this.sprites = {};
    for (const [unitType, spriteData] of Object.entries(this.unitSprites)) {
      this.sprites[unitType] = {
        idle: null,
        actions: {},
        idleOutlines: { player: null, enemy: null },
        actionOutlines: {}
      };

      // Idle sprite with outlines
      const idleImg = new Image();
      idleImg.src = spriteData.idle;
      this.sprites[unitType].idle = idleImg;

      const idleOnLoad = () => {
        this.sprites[unitType].idleOutlines.player = this.createOutlineCanvas(
          idleImg,
          { r: 0, g: 240, b: 0, a: 255 } // same green as player health bar
        );
        this.sprites[unitType].idleOutlines.enemy = this.createOutlineCanvas(
          idleImg,
          { r: 255, g: 0, b: 0, a: 255 } // same red as enemy health bar
        );
      };
      if (idleImg.complete) {
        idleOnLoad();
      } else {
        idleImg.onload = idleOnLoad;
      }

      // Action sprites with outlines
      for (const [actionName, actionData] of Object.entries(spriteData.actions)) {
        const actionImg = new Image();
        actionImg.src = actionData.sprite;
        if (!this.sprites[unitType].actionOutlines[actionName]) {
          this.sprites[unitType].actionOutlines[actionName] = {
            player: null,
            enemy: null
          };
        }
        this.sprites[unitType].actions[actionName] = actionImg;

        const actionOnLoad = () => {
          this.sprites[unitType].actionOutlines[actionName].player =
            this.createOutlineCanvas(
              actionImg,
              { r: 0, g: 240, b: 0, a: 255 }
            );
          this.sprites[unitType].actionOutlines[actionName].enemy =
            this.createOutlineCanvas(
              actionImg,
              { r: 255, g: 0, b: 0, a: 255 }
            );
        };
        if (actionImg.complete) {
          actionOnLoad();
        } else {
          actionImg.onload = actionOnLoad;
        }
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
      top: 305px;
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
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-dead.mp3')
      },
      Shaman: {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/shaman-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-dead.mp3')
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
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/orc-dead.mp3')
      },
      "Orc Ogre": {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/ogre-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/ogre-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/ogre-dead.mp3')
      },
      "Demon Warrior": {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/demon-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/demon-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/demon-dead.mp3')
      },
      "Siege Ballista": {
        action: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/ballista-atk.mp3'),
        damage: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/ballista-hurt.mp3'),
        death: new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/ballista-dead.mp3')
      }
    };

    this.baseVolume = window.baseVolume ?? 1.0;

    // Setup initial volumes for all sounds
    Object.values(this.unitSounds).forEach(sounds => {
      Object.values(sounds).forEach(audio => {
        audio.volume = Math.min(1, Math.max(0, 0.3 * this.baseVolume));
      });
    });

    // Add volume getter/setter that uses the global baseVolume
    Object.defineProperty(this, 'baseVolume', {
      get: () => window.baseVolume,
      set: (value) => {
        window.baseVolume = value;
        this.updateAllVolumes();
      }
    });

    // Add audio handling
    this.backgroundMusic = new Audio('https://file.garden/ZvNeJ8o8RW_wobQz/Warbook/battlesong3.mp3');
    this.backgroundMusic.loop = true;

    // Handle battle end cleanup
    const originalOnBattleEnd = options.onBattleEnd || function() {};
    this.onBattleEnd = (result) => {
      this.backgroundMusic.pause();
      this.backgroundMusic.currentTime = 0;
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      this.canvas.removeEventListener('wheel', this.handleWheel);
      this.canvas.removeEventListener('mousedown', this.handleMouseDown);
      this.canvas.removeEventListener('mousemove', this.handleMouseMove);
      window.removeEventListener('mouseup', this.handleMouseUp);
      originalOnBattleEnd(result);
    };

    // Add visibility change handler
    this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  createOutlineCanvas(image, color) {
    if (!image || !image.width || !image.height) return null;

    const w = image.width;
    const h = image.height;

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = w;
    srcCanvas.height = h;
    const sctx = srcCanvas.getContext('2d');
    sctx.clearRect(0, 0, w, h);
    sctx.drawImage(image, 0, 0, w, h);
    const srcData = sctx.getImageData(0, 0, w, h);
    const src = srcData.data;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = w;
    outCanvas.height = h;
    const octx = outCanvas.getContext('2d');
    const outData = octx.createImageData(w, h);
    const out = outData.data;

    const { r, g, b, a } = color;

    const getAlpha = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return 0;
      const idx = (y * w + x) * 4 + 3;
      return src[idx];
    };

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const alpha = src[idx + 3];
        if (alpha === 0) continue;

        // Check 4-neighborhood for transparent edge
        if (
          getAlpha(x - 1, y) === 0 ||
          getAlpha(x + 1, y) === 0 ||
          getAlpha(x, y - 1) === 0 ||
          getAlpha(x, y + 1) === 0
        ) {
          // Reduced outline radius from 10 to 3 pixels for faster processing
          // This maintains visible outlines while significantly reducing the number
          // of pixels to process (from ~314 to ~28 per edge pixel)
          const outlineRadius = 3;
          for (let oy = -outlineRadius; oy <= outlineRadius; oy++) {
            for (let ox = -outlineRadius; ox <= outlineRadius; ox++) {
              const distSq = ox * ox + oy * oy;
              if (distSq > outlineRadius * outlineRadius) continue;

              const nx = x + ox;
              const ny = y + oy;
              if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;

              const oIdx = (ny * w + nx) * 4;
              out[oIdx] = r;
              out[oIdx + 1] = g;
              out[oIdx + 2] = b;
              out[oIdx + 3] = a;
            }
          }
        }
      }
    }

    octx.putImageData(outData, 0, 0);
    return outCanvas;
  }

  handleWheel(event) {
    event.preventDefault();

    // Calculate zoom factor
    const zoomFactor = event.deltaY > 0 ? 0.9 : 1.1;
    const oldZoom = this.zoomLevel;
    const newZoom = Math.max(0.01, oldZoom * zoomFactor);

    // Mouse position in canvas coordinates
    const rect = this.canvas.getBoundingClientRect();
    const sx = event.clientX - rect.left;
    const sy = event.clientY - rect.top;

    // Current transform is:
    // translate(centerX + panX, centerY + panY)
    // scale(zoomLevel)
    // translate(-centerX, -centerY)
    const centerX = this.canvas.width / 2;
    const centerY = this.canvas.height / 2;

    // Compute world coordinates under the cursor before zoom
    const wx = (sx - centerX - this.panX) / oldZoom + centerX;
    const wy = (sy - centerY - this.panY) / oldZoom + centerY;

    // Apply new zoom
    this.zoomLevel = newZoom;

    // Adjust pan so that (wx, wy) stays under the same screen position (sx, sy)
    this.panX = sx - centerX - this.zoomLevel * (wx - centerX);
    this.panY = sy - centerY - this.zoomLevel * (wy - centerY);
  }

  handleMouseDown(event) {
    // Left button (0) and middle button (1) start panning
    if (event.button === 0 || event.button === 1) {
      this.isDragging = true;
      this.dragButton = event.button;
      this.lastMouseX = event.clientX;
      this.lastMouseY = event.clientY;
    }
  }

  handleMouseMove(event) {
    if (!this.isDragging) return;

    const dx = event.clientX - this.lastMouseX;
    const dy = event.clientY - this.lastMouseY;

    this.lastMouseX = event.clientX;
    this.lastMouseY = event.clientY;

    // Pan in screen space so it feels natural regardless of zoom
    this.panX += dx;
    this.panY += dy;
  }

  handleMouseUp(event) {
    if (this.isDragging && event.button === this.dragButton) {
      this.isDragging = false;
      this.dragButton = null;
    }
  }

  updateAllVolumes() {
    const safeVolume = Math.min(1, Math.max(0, 0.3 * this.baseVolume));

    if (this.backgroundMusic) {
      this.backgroundMusic.volume = safeVolume;
    }

    Object.values(this.unitSounds).forEach(sounds => {
      Object.values(sounds).forEach(audio => {
        audio.volume = safeVolume;
      });
    });
  }

  handleVisibilityChange() {
    if (document.hidden) {
      this.isPaused = true;
    } else {
      this.isPaused = false;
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
    const safeVolume = Math.min(1, Math.max(0, 0.3 * this.baseVolume));
    this.backgroundMusic.volume = safeVolume;

    this.backgroundMusic.play().catch(e => {
      console.warn('Could not autoplay battle music:', e);
    });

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
        const randomIndex = Math.floor(Math.random() * queue.length);
        const unit = queue.splice(randomIndex, 1)[0];
        
        // Check if this is a followers battle from options
        const baseDelay = this.options?.isFollowersBattle ? 3 : 125; 
        const randomDelay = this.options?.isFollowersBattle ? 5 : 200; 
        const delay = baseDelay + Math.random() * randomDelay;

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
        possibleActions: unit.stats.possibleActions.map(action => ({ ...action })),
        // Scale down unit range in followers battle
        range: this.isFollowersBattle ? unit.stats.range * 0.25 : unit.stats.range
      },
      x: side === 'player' ? 50 : this.canvas.width - 50,
      y,
      currentTarget: null,
      currentAction: null,
      side,
      effects: [],
      lastActionCheck: 0 // Track action check time for each unit individually
    };

    // Apply talents based on side
    if (side === 'player' && this.playerTalents) {
      this.applyTalents(spawnedUnit, this.playerTalents);
    } else if (side === 'ai' && this.opponentTalents) {
      this.applyTalents(spawnedUnit, this.opponentTalents);
    }

    spawnedUnit.actionCharges = {};
    for (const action of spawnedUnit.stats.possibleActions) {
      if (action.charges) {
        spawnedUnit.actionCharges[action.name] = action.charges;
      }
    }

    this.gameState.activeUnits[side].push(spawnedUnit);
  }

  applyTalents(unit, talents) {
    // Apply Magical Resistances talent
    if (talents.magical_resistances > 0) {
      unit.stats.protection += talents.magical_resistances * 7;
    }
    
    // Apply Rush Tactics talent (for all units)
    if (talents.rush_tactics > 0) {
      unit.stats.movementSpeed += talents.rush_tactics * 20;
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
  }

  animate(timestamp) {
    if (!this.gameOver) {
      if (!this.isPaused) {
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
        this.lastTimestamp = null;
      }

      requestAnimationFrame((ts) => this.animate(ts));
    }
  }

  update(deltaTime) {
    for (const side of ['player', 'ai']) {
      for (const unit of this.gameState.activeUnits[side]) {
        this.updateUnit(unit, deltaTime);

        if (unit.currentAction && unit.currentTarget && unit.currentAction.name !== "Walk" && unit.currentAction.name !== "Charge") {
          const timeRemaining = unit.currentAction.duration - unit.currentAction.progress;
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
    // Use unit's own lastActionCheck tracker instead of a shared object
    unit.lastActionCheck += deltaTime * 1000;

    this.updateEffects(unit, deltaTime);

    if (unit.lastActionCheck >= this.actionCheckInterval) {
      unit.currentTarget = this.findTarget(unit);
      unit.lastActionCheck = 0;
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

      // Special handling for Siege Ballista - attack as soon as any enemy is in range
      if (unit.name === "Siege Ballista") {
        if (dist <= unit.stats.range) {
          if (!unit.currentAction || unit.currentAction.name === "Walk") {
            this.selectNewAction(unit);
          }
          if (unit.currentAction && unit.currentAction.name !== "Walk") {
            if (!this.hasEffect(unit, "stun")) {
              unit.currentAction.progress += deltaTime;
            }

            if (unit.currentAction.progress >= unit.currentAction.duration) {
              this.executeAction(unit);
              unit.currentAction = null;
              // Find the farthest target again for next attack
              unit.currentTarget = this.findTarget(unit);
            }
          }
        } else {
          this.moveTowardsTarget(unit, deltaTime);
          unit.currentAction = { name: "Walk" };
        }
      } else {
        // Normal unit behavior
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
    }

    this.resolveCollisions(unit);
  }

  getDurationForAction(unit, actionName) {
    const action = unit.stats.possibleActions.find(a => a.name === actionName);
    return action.duration || 2.0;
  }

  executeAction(unit) {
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
      sizeMultiplier: unit.currentAction.sizeMultiplier,
      maxChains: unit.currentAction.maxChains
    };

    if (actionEffect.chainDamage) {
      this.executeChainAction(unit, actionEffect);
    } else {
      const damage = this.calculateDamage(actionEffect, unit.currentTarget);
      unit.currentTarget.stats.health -= damage;

      this.playDamageSound(unit.currentTarget);

      if (unit.currentAction.effect === "stun" && unit.currentTarget.stats.size === "big") {
        // Do not apply stun effect to big units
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

      this.playDamageSound(target);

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
      // No need to delete from lastActionCheck object anymore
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
    const sizeMultiplier = this.isFollowersBattle ? 0.25 : 1;
    
    switch(unit.stats.size) {
      case "medium":
        return baseRadius * 1.5 * sizeMultiplier;
      case "big":
        return baseRadius * 2 * sizeMultiplier;
      default:
        return baseRadius * sizeMultiplier;
    }
  }

  findTarget(unit) {
    const enemySide = unit.side === 'player' ? 'ai' : 'player';
    const enemies = this.gameState.activeUnits[enemySide];

    if (enemies.length === 0) return null;

    // Special targeting for Siege Ballista - always target the farthest enemy within range
    if (unit.name === "Siege Ballista") {
      let farthestEnemyInRange = null;
      let farthestDistance = -1;

      for (const enemy of enemies) {
        // Calculate horizontal distance only for ballista targeting
        const horizontalDistance = Math.abs(enemy.x - unit.x);
        
        // Still check if enemy is within the unit's actual range circle
        const actualDistance = this.getDistance(unit, enemy);
        
        if (actualDistance <= unit.stats.range && horizontalDistance > farthestDistance) {
          farthestDistance = horizontalDistance;
          farthestEnemyInRange = enemy;
        }
      }
      
      // If no enemy in range, target the closest one to move towards
      if (!farthestEnemyInRange) {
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
      
      return farthestEnemyInRange;
    }
    
    // Default targeting logic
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

  getOutlineSprite(unit, side) {
    const unitType = unit.name;
    const sprites = this.sprites[unitType];
    if (!sprites) return null;

    const isPlayer = side === 'player';

    if (unit.currentAction && unit.currentAction.name !== "Walk") {
      const outlinesForAction =
        sprites.actionOutlines && sprites.actionOutlines[unit.currentAction.name];
      if (outlinesForAction) {
        return isPlayer ? outlinesForAction.player : outlinesForAction.enemy;
      }
    }

    return isPlayer ? sprites.idleOutlines.player : sprites.idleOutlines.enemy;
  }

  render() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Apply zoom & pan transform around canvas center
    this.ctx.save();
    const centerX = this.canvas.width / 2;
    const centerY = this.canvas.height / 2;

    // Pan in screen space, then zoom around center
    this.ctx.translate(centerX + this.panX, centerY + this.panY);
    this.ctx.scale(this.zoomLevel, this.zoomLevel);
    this.ctx.translate(-centerX, -centerY);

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
        case "medium":
          sizeScale = 1.5; break;
        case "big":
          sizeScale = 2; break;
      }

      // Apply followers battle size scaling
      sizeScale *= this.sizeScale;

      const sprite = this.getCurrentSprite(unit);
      const outlineSprite = this.getOutlineSprite(unit, side);

      if (sprite) {
        const flipX = side === 'ai' ? -1 : 1;
        this.ctx.save();
        this.ctx.translate(unit.x, unit.y);
        this.ctx.scale(flipX * sizeScale, sizeScale);

        // Draw per-pixel outline first
        if (outlineSprite) {
          this.ctx.drawImage(
            outlineSprite,
            -this.spriteSize.width / 2,
            -this.spriteSize.height / 2,
            this.spriteSize.width,
            this.spriteSize.height
          );
        }

        // Draw actual sprite on top
        this.ctx.drawImage(
          sprite,
          -this.spriteSize.width / 2,
          -this.spriteSize.height / 2,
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

      // Scale HUD elements
      if (this.showHUD) {
        let textY = unit.y - (60 * sizeScale);

        const actionText = unit.currentAction ? unit.currentAction.name : "Idle";
        this.ctx.fillStyle = '#fff';
        this.ctx.font = `${24 * this.sizeScale}px Arial`;
        this.ctx.textAlign = 'center';
        this.ctx.fillText(actionText, unit.x, textY);

        textY += 30 * sizeScale;

        if (unit.effects.length > 0) {
          const effectsText = unit.effects.map(e => e.name).join(', ');
          this.ctx.fillStyle = '#ff0';
          this.ctx.font = `${24 * this.sizeScale}px Arial`;
          this.ctx.textAlign = 'center';
          this.ctx.fillText(effectsText, unit.x, textY);
        }

        const healthPercent = unit.stats.health / unit.stats.baseHealth;
        const healthBarWidth = 60 * sizeScale;
        const healthBarHeight = 8 * this.sizeScale;
        const healthBarY = unit.y - (40 * sizeScale);

        this.ctx.fillStyle = '#500';
        this.ctx.fillRect(unit.x - healthBarWidth / 2, healthBarY, healthBarWidth, healthBarHeight);

        const healthColor = side === 'player' ? '#00f000' : '#f00';
        this.ctx.fillStyle = healthColor;
        this.ctx.fillRect(
          unit.x - healthBarWidth / 2,
          healthBarY,
          healthBarWidth * healthPercent,
          healthBarHeight
        );

        if (unit.currentAction && unit.currentAction.name !== "Walk") {
          const actionPercent = unit.currentAction.progress / unit.currentAction.duration;
          const actionBarY = unit.y - (30 * sizeScale);

          this.ctx.fillStyle = '#553300';
          this.ctx.fillRect(unit.x - healthBarWidth / 2, actionBarY, healthBarWidth, healthBarHeight);

          this.ctx.fillStyle = '#ffaa00';
          this.ctx.fillRect(
            unit.x - healthBarWidth / 2,
            actionBarY,
            healthBarWidth * actionPercent,
            healthBarHeight
          );
        }
      }
    }

    // Restore transform
    this.ctx.restore();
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
      "Huge Arrow": this.drawHugeArrowEffect,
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
    // Scale down the radius for followers battle
    const baseRadius = unit.stats.range + 30;
    const radius = this.isFollowersBattle ? baseRadius * 0.25 : baseRadius;
    
    this.ctx.strokeStyle = '#8B4513';
    this.ctx.lineWidth = this.isFollowersBattle ? 1 : 4;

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
        this.ctx.lineTo(chainTarget.x, chainTarget.y);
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

    this.drawMeleeAttackEffect(unit, progress);

    const enemySide = unit.side === 'player' ? 'ai' : 'player';
    const chainedTargets = this.gameState.activeUnits[enemySide]
      .filter(enemy => enemy !== unit.currentTarget)
      .sort((a, b) => this.getDistance(unit.currentTarget, a) - this.getDistance(unit.currentTarget, b))
      .slice(0, unit.currentAction.maxChains - 1);

    for (const target of chainedTargets) {
      this.ctx.strokeStyle = '#ff0000'; 
      this.ctx.lineWidth = 2;

      this.ctx.beginPath();
      this.ctx.moveTo(unit.currentTarget.x, unit.currentTarget.y);
      this.ctx.lineTo(target.x, target.y);
      this.ctx.stroke();
    }
  }

  drawHugeArrowEffect(unit, progress) {
    if (!unit.currentTarget) return;

    const startX = unit.x;
    const startY = unit.y;
    const endX = unit.currentTarget.x;
    const endY = unit.currentTarget.y;

    const currentX = startX + (endX - startX) * progress;
    const currentY = startY + (endY - startY) * progress;

    // Draw arrow shaft
    this.ctx.strokeStyle = '#8B4513';
    this.ctx.lineWidth = 5;
    this.ctx.beginPath();
    this.ctx.moveTo(startX, startY);
    this.ctx.lineTo(currentX, currentY);
    this.ctx.stroke();

    // Draw arrow head
    if (progress > 0.7) {
      const headSize = 15;
      const angle = Math.atan2(endY - startY, endX - startX);
      
      this.ctx.fillStyle = '#8B4513';
      this.ctx.beginPath();
      this.ctx.moveTo(currentX, currentY);
      this.ctx.lineTo(
        currentX - headSize * Math.cos(angle - Math.PI/6),
        currentY - headSize * Math.sin(angle - Math.PI/6)
      );
      this.ctx.lineTo(
        currentX - headSize * Math.cos(angle + Math.PI/6),
        currentY - headSize * Math.sin(angle + Math.PI/6)
      );
      this.ctx.closePath();
      this.ctx.fill();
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
    let goldReward = 0;
    
    if (this.battleResult === 'win') {
      if (this.isOnlineBattle) {
        // Calculate 2% of opponent's army cost
        const enemyArmyCost = this.calculateEnemyArmyCost();
        goldReward = Math.round(enemyArmyCost * 0.02);
      } else if (this.options?.isFollowersBattle) {
        // Keep the existing reward for followers battles
        goldReward = 10;
      } else {
        // Calculate 1% of opponent's army cost for practice battles
        const enemyArmyCost = this.calculateEnemyArmyCost();
        goldReward = Math.round(enemyArmyCost * 0.01);
      }
    } else {
      // Keep existing rewards for losses
      goldReward = this.isOnlineBattle ? 10 : 5;
      if (this.options?.isFollowersBattle) {
        goldReward = 5;
      }
    }

    let timeBonus = 0;
    if (this.options?.isFollowersBattle) {
      const bonusPerFiveSeconds = this.battleResult === 'win' ? 2 : 1;
      timeBonus = Math.floor(this.timer / 5) * bonusPerFiveSeconds;
    }

    let totalReward = goldReward + timeBonus;
    
    // Apply Pillage talent bonus if player won
    let pillageBonus = 0;
    if (this.battleResult === 'win' && this.playerTalents && this.playerTalents.pillage > 0) {
      pillageBonus = Math.floor(totalReward * (this.playerTalents.pillage * 0.1));
      totalReward += pillageBonus;
    }
    
    this.gameState.playerGold += totalReward;

    this.resultDisplay.innerHTML = `
      <h2>${this.battleResult === 'win' ? 'Victory!' : 'Defeat!'}</h2>
      <p>Base reward: ${goldReward} gold</p>
      ${timeBonus > 0 ? `<p>Time bonus: ${timeBonus} gold</p>` : ''}
      ${pillageBonus > 0 ? `<p>Pillage bonus: ${pillageBonus} gold</p>` : ''}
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

  calculateEnemyArmyCost() {
    let totalCost = 0;
    for (const unit of this.gameState.aiUnits) {
      totalCost += unit.cost || 0;
    }
    return totalCost;
  }

  playDamageSound(unit) {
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
    const UNIT_RADIUS = 20 * (this.isFollowersBattle ? 0.25 : 1); // Scale down for followers battle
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
        name: "Walk" 
      };
      return;
    }

    // Disable flank during followers battles
    if (unit.name === "Bladedancer" && unit.actionCharges && unit.actionCharges['Flank'] > 0 && !this.isFollowersBattle) {
      unit.currentAction = {
        ...unit.stats.possibleActions.find(a => a.name === 'Flank'),
        duration: unit.stats.possibleActions.find(a => a.name === 'Flank').duration || 0.2,
        progress: 0,
        soundPlayed: false 
      };
      unit.actionCharges['Flank'] -=1;
      return;
    }

    const combatActions = unit.stats.possibleActions.filter(a => {
      // Filter out Walk and Flank (during followers battle)
      if (a.name === "Walk") return false;
      if (this.isFollowersBattle && a.name === "Flank") return false;
      
      return !unit.actionCharges || unit.actionCharges[a.name] === undefined || unit.actionCharges[a.name] > 0;
    });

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