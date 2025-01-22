import { eventSystem, EVENTS } from '../events.js';
import { UnitManager } from './UnitManager.js';
import { CombatManager } from './CombatManager.js';
import { RenderManager } from './RenderManager.js';
import { AudioManager } from './AudioManager.js';

export class BattleSystem {
  constructor(canvas, gameState, options = {}) {
    this.canvas = canvas;
    this.gameState = gameState;
    this.options = this.normalizeOptions(options);
    
    this.ctx = canvas.getContext('2d');
    this.lastTimestamp = 0;
    this.timer = 0;
    this.isPaused = false;
    this.gameOver = false;
    this.battleResult = null;

    // Initialize subsystems
    this.unitManager = new UnitManager(this);
    this.combatManager = new CombatManager(this);
    this.renderManager = new RenderManager(this);
    this.audioManager = new AudioManager();

    this.setupCanvas();
    this.setupUI();
    this.setupEventListeners();
  }

  normalizeOptions(options) {
    return {
      onBattleEnd: options.onBattleEnd || (() => {}),
      isOnlineBattle: options.isOnlineBattle || false,
      opponentUsername: options.opponentUsername || null
    };
  }

  setupCanvas() {
    this.canvas.width = 1200;
    this.canvas.height = 600;
  }

  setupUI() {
    this.timerDisplay = this.createTimerDisplay();
    this.resultDisplay = this.createResultDisplay();
    this.setupHUDToggle();
  }

  setupEventListeners() {
    document.addEventListener('visibilitychange', this.handleVisibilityChange.bind(this));
  }

  start() {
    this.audioManager.playBackgroundMusic();
    this.gameState.prepareSpawnQueues();
    this.unitManager.scheduleSpawns();
    this.animate();
    this.startGameOverCheck();
  }

  animate(timestamp) {
    if (this.gameOver) return;

    if (!this.isPaused) {
      const deltaTime = this.calculateDeltaTime(timestamp);
      this.update(deltaTime);
      this.render();
    }

    requestAnimationFrame(this.animate.bind(this));
  }

  calculateDeltaTime(timestamp) {
    if (this.isPaused || !this.lastTimestamp) {
      this.lastTimestamp = timestamp;
      return 0;
    }

    const deltaTime = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    this.timer += deltaTime;
    this.updateTimerDisplay();
    return deltaTime;
  }

  update(deltaTime) {
    this.unitManager.updateUnits(deltaTime);
    this.combatManager.resolveCombat(deltaTime);
  }

  render() {
    this.renderManager.render();
  }

  handleVisibilityChange() {
    this.isPaused = document.hidden;
    if (document.hidden) {
      this.audioManager.pauseAll();
    } else {
      this.audioManager.resumeBackgroundMusic();
      this.lastTimestamp = null;
    }
  }

  checkGameResult() {
    if (this.timer < 5 || this.gameOver) return;

    const playerUnits = this.gameState.activeUnits.player.length;
    const aiUnits = this.gameState.activeUnits.ai.length;

    if (playerUnits === 0 || aiUnits === 0) {
      this.endBattle(playerUnits > 0 ? 'win' : 'lose');
    }
  }

  endBattle(result) {
    this.gameOver = true;
    this.battleResult = result;
    this.handleBattleRewards();
    this.showResult();
    this.cleanup();
  }

  handleBattleRewards() {
    const goldReward = this.calculateGoldReward();
    this.gameState.playerGold += goldReward;
    eventSystem.emit(EVENTS.GOLD_CHANGED, { 
      gold: this.gameState.playerGold,
      delta: goldReward 
    });
  }

  calculateGoldReward() {
    return this.battleResult === 'win' 
      ? (this.options.isOnlineBattle ? 20 : 10)
      : (this.options.isOnlineBattle ? 10 : 5);
  }

  cleanup() {
    this.audioManager.stopAll();
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.timerDisplay.remove();
    this.resultDisplay.remove();
  }

  createTimerDisplay() {
    const timerDisplay = document.createElement('div');
    timerDisplay.style.cssText = `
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
    document.body.appendChild(timerDisplay);
    return timerDisplay;
  }

  createResultDisplay() {
    const resultDisplay = document.createElement('div');
    resultDisplay.style.cssText = `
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
    document.body.appendChild(resultDisplay);
    return resultDisplay;
  }

  setupHUDToggle() {
    const hudToggle = document.getElementById('hud-toggle');
    hudToggle.addEventListener('click', () => {
      this.renderManager.showHUD = !this.renderManager.showHUD;
      hudToggle.textContent = `Show HUD: ${this.renderManager.showHUD ? 'ON' : 'OFF'}`;
    });
  }

  startGameOverCheck() {
    this.checkResultInterval = setInterval(() => this.checkGameResult(), 1000);
  }

  updateTimerDisplay() {
    this.timerDisplay.textContent = `Time: ${Math.floor(this.timer)}s`;
  }

  showResult() {
    const goldReward = this.calculateGoldReward();

    this.resultDisplay.innerHTML = `
      <h2>${this.battleResult === 'win' ? 'Victory!' : 'Defeat!'}</h2>
      <p>You earned ${goldReward} gold!</p>
      <button id="back-to-menu-button">Back to Menu</button>
    `;
    this.resultDisplay.style.display = 'block';

    document.getElementById('back-to-menu-button').addEventListener('click', () => {
      this.resultDisplay.style.display = 'none';
      this.options.onBattleEnd(this.battleResult);
      this.timerDisplay.remove();
      this.resultDisplay.remove();
      this.gameOver = true;
    });
  }
}