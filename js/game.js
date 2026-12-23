// js/game.js — Main rAF loop, resource simulation, stage progression, and state machine.

import { MenuController } from "./menu.js";
import { HudController, formatClock } from "./hud.js";
import { ParticleSystem, createKilnBackdrop } from "./particles.js";
import { Player } from "./player.js";
import { ControlsManager } from "./controls.js";
import { QuadrupoleAssembly } from "./quadrupole.js";
import { IonSystem } from "./ions.js";
import {
  computeQuadrupoleFieldForce,
  getFirstSegmentDirection,
  integrateIonMotion
} from "./physics.js";
import {
  circlesOverlap,
  renderCeramicTube,
  resolveIonTubeCollision
} from "./collision.js";
import { getLevelConfig } from "./levels.js";
import { TrailingShadow, ThermalCrackSystem } from "./hazards.js";
import { AudioEngine } from "./audio.js";

export const GAME_STATES = Object.freeze({
  MAIN_MENU: "MAIN_MENU",
  LEVEL_SELECT: "LEVEL_SELECT",
  CONTROLS: "CONTROLS",
  L1_INTRO: "L1_INTRO",
  L1_PLAY: "L1_PLAY",
  L1_VICTORY: "L1_VICTORY",
  L2_UNLOCK: "L2_UNLOCK",
  L2_INTRO: "L2_INTRO",
  L2_PLAY: "L2_PLAY",
  VICTORY: "VICTORY",
  GAME_OVER: "GAME_OVER",
  PAUSE: "PAUSE"
});

const VALID_TRANSITIONS = new Map([
  [GAME_STATES.MAIN_MENU, new Set([GAME_STATES.LEVEL_SELECT, GAME_STATES.CONTROLS, GAME_STATES.L1_INTRO, GAME_STATES.L2_INTRO])],
  [GAME_STATES.LEVEL_SELECT, new Set([GAME_STATES.MAIN_MENU, GAME_STATES.L1_INTRO, GAME_STATES.L2_INTRO])],
  [GAME_STATES.CONTROLS, new Set([GAME_STATES.MAIN_MENU, GAME_STATES.PAUSE])],
  [GAME_STATES.L1_INTRO, new Set([GAME_STATES.MAIN_MENU, GAME_STATES.LEVEL_SELECT, GAME_STATES.L1_PLAY])],
  [GAME_STATES.L1_PLAY, new Set([GAME_STATES.PAUSE, GAME_STATES.L1_VICTORY, GAME_STATES.L2_UNLOCK, GAME_STATES.GAME_OVER, GAME_STATES.MAIN_MENU, GAME_STATES.L1_PLAY])],
  [GAME_STATES.L1_VICTORY, new Set([GAME_STATES.MAIN_MENU, GAME_STATES.LEVEL_SELECT, GAME_STATES.L1_PLAY, GAME_STATES.L2_INTRO])],
  [GAME_STATES.L2_UNLOCK, new Set([GAME_STATES.MAIN_MENU, GAME_STATES.LEVEL_SELECT, GAME_STATES.L1_PLAY, GAME_STATES.L2_INTRO])],
  [GAME_STATES.L2_INTRO, new Set([GAME_STATES.MAIN_MENU, GAME_STATES.LEVEL_SELECT, GAME_STATES.L2_PLAY])],
  [GAME_STATES.L2_PLAY, new Set([GAME_STATES.PAUSE, GAME_STATES.VICTORY, GAME_STATES.GAME_OVER, GAME_STATES.MAIN_MENU, GAME_STATES.L2_PLAY])],
  [GAME_STATES.VICTORY, new Set([GAME_STATES.MAIN_MENU, GAME_STATES.LEVEL_SELECT, GAME_STATES.L1_INTRO, GAME_STATES.L2_INTRO, GAME_STATES.L2_PLAY])],
  [GAME_STATES.GAME_OVER, new Set([GAME_STATES.MAIN_MENU, GAME_STATES.LEVEL_SELECT, GAME_STATES.L1_PLAY, GAME_STATES.L2_PLAY])],
  [GAME_STATES.PAUSE, new Set([GAME_STATES.L1_PLAY, GAME_STATES.L2_PLAY, GAME_STATES.CONTROLS, GAME_STATES.LEVEL_SELECT, GAME_STATES.MAIN_MENU])]
]);

const UNLOCK_STORAGE_KEY = "ceramic-quadrupole-l2-unlocked";

export class CeramicQuadrupoleGame {
  constructor({ canvas, ctx, width, height, onResize }) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.width = width;
    this.height = height;
    this.onResize = onResize;

    this.state = GAME_STATES.MAIN_MENU;
    this.previousState = null;
    this.activeLevelId = 1;
    this.levelConfig = getLevelConfig(1);
    this.level2Unlocked = this.#loadUnlockState();

    this.rafId = null;
    this.lastFrameTime = 0;
    this.ambientTime = 0;
    this.simTime = 0;
    this.destroyed = false;

    // Gameplay simulation entities
    this.player = new Player();
    this.ions = new IonSystem(32);
    this.assemblies = [];
    this.activeAssemblyIndex = 0;
    this.activeForceLines = [];
    this.shadow = new TrailingShadow();
    this.cracks = new ThermalCrackSystem();
    this.shadowVignette = 0;
    this.shadowHits = 0;

    // Resource & telemetry counters
    this.stability = 100;
    this.energy = 100;
    this.temperature = 410;
    this.timeRemaining = 120;
    this.captures = 0;
    this.wallCollisions = 0;
    this.polaritySwitches = 0;
    this.stageIndex = 0;
    this.stageBannerText = "";
    this.stageBannerTimer = 0;
    this.completionAnimTimer = 0;
    this.shakeTimer = 0;
    this.shakeStrength = 0;
    this.warningMessage = "";

    this.particles = new ParticleSystem();
    this.audio = new AudioEngine();
    this.backdrops = {
      kiln1: createKilnBackdrop(width, height, "kiln1"),
      kiln2: createKilnBackdrop(width, height, "kiln2")
    };

    this.menu = new MenuController({
      onAction: (action, level) => this.handleMenuAction(action, level)
    });
    this.hud = new HudController({
      onMute: () => this.toggleMute(),
      onRestart: () => this.restartCurrentLevel(),
      onPause: () => this.togglePause()
    });
    this.controls = new ControlsManager({
      canvas,
      logicalWidth: width,
      logicalHeight: height,
      handlers: {
        onAlternate: () => this.handleAlternatePolarity(),
        onInteract: () => this.handleInteractNode(),
        onPauseToggle: () => this.togglePause(),
        onEscape: () => this.handleEscape(),
        onRestart: () => {
          if (this.#isPlaying() || this.state === GAME_STATES.PAUSE || this.state === GAME_STATES.GAME_OVER) {
            this.restartCurrentLevel();
          }
        },
        onPointerMove: (pt) => this.handlePointerMove(pt),
        onCanvasClick: (pt) => this.handleCanvasClick(pt)
      }
    });

    this.menu.setLevel2Unlocked(this.level2Unlocked);
    this.menu.setMuteLabel(this.audio.muted);
    this.hud.setMuteState(this.audio.muted);
    this.menu.showState(this.state);
    this.hud.hide();
  }

  #loadUnlockState() {
    try {
      return window.localStorage.getItem(UNLOCK_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  }

  #saveUnlockState() {
    try {
      window.localStorage.setItem(UNLOCK_STORAGE_KEY, "1");
    } catch {
      // Session-only unlock if storage is restricted.
    }
  }

  #isPlaying() {
    return this.state === GAME_STATES.L1_PLAY || this.state === GAME_STATES.L2_PLAY;
  }

  start() {
    if (this.rafId !== null || this.destroyed) return;
    this.lastFrameTime = performance.now();
    const tick = (now) => {
      if (this.destroyed) return;
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      this.update(dt);
      this.render();
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  handleResize() {
    this.onResize?.();
  }

  toggleMute() {
    const muted = this.audio.toggleMute();
    this.menu.setMuteLabel(muted);
    this.hud.setMuteState(muted);
  }

  transitionTo(nextState, payload = {}) {
    if (!GAME_STATES[nextState]) {
      console.warn(`Ignoring invalid state transition target: ${nextState}`);
      return false;
    }

    const allowed = VALID_TRANSITIONS.get(this.state);
    if (allowed && !allowed.has(nextState)) {
      console.warn(`Blocked transition: ${this.state} -> ${nextState}`);
      return false;
    }

    if (nextState === GAME_STATES.CONTROLS || nextState === GAME_STATES.PAUSE) {
      this.previousState = this.state;
    }

    this.state = nextState;

    if (nextState === GAME_STATES.L1_PLAY || nextState === GAME_STATES.L2_PLAY) {
      this.menu.hideAll();
      this.hud.show();
    } else if (nextState === GAME_STATES.PAUSE || nextState === GAME_STATES.CONTROLS) {
      this.controls.clearKeys();
      this.menu.showState(nextState, payload);
    } else {
      this.controls.clearKeys();
      this.hud.hide();
      this.menu.showState(nextState, payload);
    }
    return true;
  }

  loadLevel(levelId) {
    this.activeLevelId = levelId;
    this.levelConfig = getLevelConfig(levelId);
    const cfg = this.levelConfig;
    const res = cfg.resources;

    this.simTime = 0;
    this.completionAnimTimer = 0;
    this.captures = 0;
    this.wallCollisions = 0;
    this.polaritySwitches = 0;
    this.stageIndex = 0;
    this.stability = res.initialStability;
    this.energy = res.initialEnergy;
    this.temperature = res.initialTemp;
    this.timeRemaining = cfg.timeLimit;
    this.warningMessage = "";
    this.shakeTimer = 0;
    this.activeForceLines.length = 0;

    this.player.reset(cfg.playerStart.x, cfg.playerStart.y);
    this.ions.reset(0.55);
    this.particles.clearTransient();
    this.shadow.reset(cfg.hazards);
    this.cracks.reset(cfg.hazards);
    this.shadowVignette = 0;
    this.shadowHits = 0;

    this.assemblies = cfg.quadrupoles.map((q) => new QuadrupoleAssembly(q));
    this.activeAssemblyIndex = 0;
    this.assemblies.forEach((a, idx) => {
      a.active = idx === 0;
    });

    const firstStage = cfg.stages[0];
    this.showBanner(firstStage?.message || `Stage 1: ${cfg.name}`, 3.6);
    this.#syncHud();
  }

  restartCurrentLevel() {
    this.loadLevel(this.activeLevelId);
    this.transitionTo(this.activeLevelId === 1 ? GAME_STATES.L1_PLAY : GAME_STATES.L2_PLAY);
  }

  togglePause() {
    if (this.#isPlaying()) {
      this.transitionTo(GAME_STATES.PAUSE);
    } else if (this.state === GAME_STATES.PAUSE) {
      this.transitionTo(this.activeLevelId === 1 ? GAME_STATES.L1_PLAY : GAME_STATES.L2_PLAY);
    }
  }

  handleEscape() {
    if (this.state === GAME_STATES.CONTROLS) {
      this.handleMenuAction("close-controls");
    } else if (this.state === GAME_STATES.LEVEL_SELECT || this.state === GAME_STATES.L1_INTRO || this.state === GAME_STATES.L2_INTRO) {
      this.transitionTo(GAME_STATES.MAIN_MENU);
    } else if (this.#isPlaying() || this.state === GAME_STATES.PAUSE) {
      this.togglePause();
    }
  }

  handleMenuAction(action, level) {
    switch (action) {
      case "play-now":
        this.activeLevelId = 1;
        this.transitionTo(GAME_STATES.L1_INTRO, { levelConfig: getLevelConfig(1) });
        break;
      case "open-levels":
        this.menu.setLevel2Unlocked(this.level2Unlocked);
        this.transitionTo(GAME_STATES.LEVEL_SELECT);
        break;
      case "select-level":
        if (level === 2 && !this.level2Unlocked) return;
        this.activeLevelId = level === 2 ? 2 : 1;
        this.transitionTo(
          this.activeLevelId === 1 ? GAME_STATES.L1_INTRO : GAME_STATES.L2_INTRO,
          { levelConfig: getLevelConfig(this.activeLevelId) }
        );
        break;
      case "open-controls":
        this.transitionTo(GAME_STATES.CONTROLS);
        break;
      case "close-controls":
        this.transitionTo(this.previousState === GAME_STATES.PAUSE ? GAME_STATES.PAUSE : GAME_STATES.MAIN_MENU);
        break;
      case "back-menu":
        this.completionAnimTimer = 0;
        this.warningMessage = "";
        this.controls.clearKeys();
        this.transitionTo(GAME_STATES.MAIN_MENU);
        break;
      case "begin-level":
        this.loadLevel(this.activeLevelId);
        this.transitionTo(this.activeLevelId === 1 ? GAME_STATES.L1_PLAY : GAME_STATES.L2_PLAY);
        break;
      case "resume":
        this.transitionTo(this.activeLevelId === 1 ? GAME_STATES.L1_PLAY : GAME_STATES.L2_PLAY);
        break;
      case "restart":
        this.restartCurrentLevel();
        break;
      case "next-level":
        if (!this.level2Unlocked) return;
        this.activeLevelId = 2;
        this.transitionTo(GAME_STATES.L2_INTRO, { levelConfig: getLevelConfig(2) });
        break;
      case "play-again":
        this.activeLevelId = 1;
        this.transitionTo(GAME_STATES.L1_INTRO, { levelConfig: getLevelConfig(1) });
        break;
      case "toggle-mute":
        this.toggleMute();
        break;
      default:
        break;
    }
  }

  getActiveAssembly() {
    return this.assemblies[this.activeAssemblyIndex] || this.assemblies[0] || null;
  }

  handleAlternatePolarity() {
    if (!this.#isPlaying() || this.completionAnimTimer > 0) return;
    const assembly = this.getActiveAssembly();
    if (!assembly) return;

    const res = this.levelConfig.resources;
    if (this.energy < res.switchEnergyCost) {
      this.showBanner("LOW FIELD ENERGY — Allow capacitors to recharge!", 1.4);
      return;
    }

    if (assembly.alternateAll()) {
      this.audio.playPolaritySwitch(false);
      this.energy = Math.max(0, this.energy - res.switchEnergyCost);
      this.temperature = Math.min(res.tempMax, this.temperature + res.switchHeat);
      this.polaritySwitches += 1;
      this.particles.spawnRing(assembly.x, assembly.y, "#3ff0ff", assembly.radius - 10);
      this.#syncHud();
    }
  }

  handleInteractNode() {
    if (!this.#isPlaying() || this.completionAnimTimer > 0) return;
    let closest = null;
    let closestDist = 130;

    this.assemblies.forEach((assembly, aIdx) => {
      for (const node of assembly.controlNodes) {
        const d = Math.hypot(this.player.x - node.x, this.player.y - node.y);
        if (d < closestDist) {
          closestDist = d;
          closest = { assembly, aIdx, node };
        }
      }
    });

    if (closest) {
      this.#selectAssembly(closest.aIdx, closest.node);
      this.handleAlternatePolarity();
      this.player.triggerInteract();
    } else if (this.assemblies.length > 1) {
      // Convenience fallback: cycle active assembly when far from a node.
      this.#selectAssembly((this.activeAssemblyIndex + 1) % this.assemblies.length);
      this.player.triggerInteract();
    } else {
      this.showBanner("Move closer to a control node (or click it) to interact.", 1.5);
    }
  }

  #selectAssembly(index, node = null) {
    this.activeAssemblyIndex = index;
    this.assemblies.forEach((a, i) => {
      a.active = i === index;
      for (const n of a.controlNodes) {
        n.selected = node ? n.id === node.id : false;
      }
    });
    const target = this.assemblies[index];
    if (target && node) {
      this.audio.playNodeSelect();
      target.triggerNodePulse(node);
      this.particles.spawnRing(node.x, node.y, "#ffcf7d", 14);
    }
    this.#syncHud();
  }

  handlePointerMove(pt) {
    if (!this.#isPlaying()) return;
    for (const assembly of this.assemblies) {
      assembly.hoveredPole = assembly.getPoleHit(pt.x, pt.y);
    }
  }

  handleCanvasClick(pt) {
    if (!this.#isPlaying() || this.completionAnimTimer > 0) return;
    const res = this.levelConfig.resources;

    for (let i = 0; i < this.assemblies.length; i++) {
      const assembly = this.assemblies[i];
      const pole = assembly.getPoleHit(pt.x, pt.y);
      if (pole) {
        if (this.energy < res.poleToggleEnergyCost) {
          this.showBanner("LOW FIELD ENERGY — Recharging...", 1.2);
          return;
        }
        this.#selectAssembly(i);
        if (assembly.togglePole(pole)) {
          this.audio.playPolaritySwitch(true);
          this.energy = Math.max(0, this.energy - res.poleToggleEnergyCost);
          this.temperature = Math.min(res.tempMax, this.temperature + res.poleToggleHeat);
          this.polaritySwitches += 1;
          const pos = assembly.getPolePositions()[pole];
          this.particles.spawnBurst(pos.x, pos.y, {
            count: 10,
            color: assembly.poles[pole] > 0 ? "#ff9b4f" : "#6ec4ff",
            speedMin: 40,
            speedMax: 130
          });
          this.#syncHud();
        }
        return;
      }

      const node = assembly.getNodeHit(pt.x, pt.y);
      if (node) {
        this.#selectAssembly(i, node);
        this.player.triggerInteract();
        this.handleAlternatePolarity();
        return;
      }
    }
  }

  showBanner(text, duration = 2.6) {
    this.stageBannerText = text;
    this.stageBannerTimer = duration;
  }

  triggerShake(strength = 4, duration = 0.22) {
    this.shakeStrength = Math.max(this.shakeStrength, strength);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  #buildStats() {
    return [
      { label: "CAPTURES", value: `${this.captures}/${this.levelConfig.targetCaptures}` },
      { label: "STABILITY", value: `${Math.round(this.stability)}%` },
      { label: "TIME LEFT", value: formatClock(this.timeRemaining) },
      { label: "SWITCHES", value: `${this.polaritySwitches}` }
    ];
  }

  #triggerGameOver(reason) {
    this.audio.playGameOver();
    this.triggerShake(8, 0.4);
    this.transitionTo(GAME_STATES.GAME_OVER, {
      reason,
      stats: this.#buildStats()
    });
  }

  #triggerLevelComplete() {
    this.audio.playVictory();
    const stats = this.#buildStats();
    if (this.activeLevelId === 1) {
      const newlyUnlocked = !this.level2Unlocked;
      this.level2Unlocked = true;
      this.#saveUnlockState();
      this.menu.setLevel2Unlocked(true);
      this.transitionTo(newlyUnlocked ? GAME_STATES.L2_UNLOCK : GAME_STATES.L1_VICTORY, {
        stats
      });
    } else {
      this.transitionTo(GAME_STATES.VICTORY, { stats });
    }
  }

  update(dt) {
    this.ambientTime += dt;
    const cfg = this.levelConfig;
    const heatRatio = Math.max(
      0,
      Math.min(1, (this.temperature - cfg.resources.tempMin) / (cfg.resources.tempMax - cfg.resources.tempMin))
    );
    this.particles.update(dt, this.#isPlaying() ? heatRatio : 0.24);

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer === 0) this.shakeStrength = 0;
    }

    if (!this.#isPlaying()) return;

    this.simTime += dt;
    if (this.stageBannerTimer > 0) {
      this.stageBannerTimer = Math.max(0, this.stageBannerTimer - dt);
    }

    for (const assembly of this.assemblies) {
      assembly.update(dt, this.player);
    }

    // Play a short celebratory resonance animation before transitioning to Victory.
    if (this.completionAnimTimer > 0) {
      this.completionAnimTimer -= dt;
      if (this.completionAnimTimer <= 0) {
        this.#triggerLevelComplete();
      }
      return;
    }

    // 1. Update player avatar
    const moveVec = this.controls.getMovementVector();
    this.player.update(dt, moveVec, this.simTime, cfg.bounds);

    // 2. Resource regeneration, cooling, and countdown
    const res = cfg.resources;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    this.energy = Math.min(100, this.energy + res.energyRegen * dt);
    const coolTarget = res.ambientTemp + this.stageIndex * 22;
    if (this.temperature > coolTarget) {
      this.temperature = Math.max(coolTarget, this.temperature - res.coolingRate * dt);
    }

    const warnings = [];
    if (this.temperature >= res.overheatThreshold) {
      this.stability -= res.overheatStabilityDrain * dt;
      warnings.push(`KILN OVERHEATING (${Math.round(this.temperature)}°C)`);
    }
    if (this.stability <= 30) {
      warnings.push("CRITICAL ION STABILITY");
    }
    if (this.energy <= 20) {
      warnings.push("FIELD ENERGY DEPLETED");
    }

    // 3. Stage ion spawning
    const currentStage = cfg.stages[this.stageIndex];
    const firstDir = getFirstSegmentDirection(cfg.tube);
    const spawned = this.ions.tickSpawner(dt, currentStage, cfg.source, firstDir);
    if (spawned) {
      this.particles.spawnBurst(cfg.source.x, cfg.source.y, {
        count: 6,
        color: "#6ff7ff",
        speedMin: 25,
        speedMax: 75,
        lifeMax: 0.35
      });
    }

    // 4. Integrate ion motion, quadrupole fields, tube collision, and collection
    this.activeForceLines.length = 0;
    const energyRatio = this.energy / 100;
    const flowSpeed = currentStage?.ionSpeed ?? 115;

    for (let i = this.ions.ions.length - 1; i >= 0; i--) {
      const ion = this.ions.ions[i];
      const field = computeQuadrupoleFieldForce(ion, this.assemblies, energyRatio);
      if (field.activeLines.length > 0) {
        this.activeForceLines.push(...field.activeLines);
      }

      integrateIonMotion(ion, dt, cfg.tube, field, flowSpeed);
      this.ions.recordTrail(ion);

      const hit = resolveIonTubeCollision(ion, cfg.tube, cfg.tubeHalfWidth, 0.62);
      if (hit.collided && ion.hitCooldown <= 0 && hit.impactSpeed > 26) {
        this.audio.playWallHit();
        ion.hitCooldown = 0.28;
        ion.wallHits += 1;
        this.wallCollisions += 1;
        this.stability = Math.max(0, this.stability - res.wallHitStabilityLoss);
        this.particles.spawnBurst(hit.contactX, hit.contactY, {
          count: 7,
          color: "#ff9b48",
          speedMin: 40,
          speedMax: 120,
          lifeMax: 0.4
        });
        this.triggerShake(2.2, 0.1);
      }

      if (circlesOverlap(ion, cfg.collector, 6)) {
        this.ions.ions.splice(i, 1);
        this.ions.triggerCollectorPulse();
        this.captures += 1;
        this.audio.playCapture(this.captures / Math.max(1, cfg.targetCaptures));
        this.stability = Math.min(100, this.stability + 2.2);
        this.particles.spawnBurst(cfg.collector.x, cfg.collector.y, {
          count: 16,
          color: "#4bf5ff",
          speedMin: 55,
          speedMax: 195
        });
        this.particles.spawnRing(cfg.collector.x, cfg.collector.y, "#ffcf7d", 24);
        this.#checkStageAdvance();
        continue;
      }

      if (ion.age > ion.maxAge || ion.wallHits >= 9) {
        this.ions.ions.splice(i, 1);
        this.stability = Math.max(0, this.stability - 6);
        this.particles.spawnBurst(ion.x, ion.y, {
          count: 10,
          color: "#ff5a36",
          speedMin: 40,
          speedMax: 130
        });
      }
    }

    // 4b. Update Level 2 hazards (3-second trailing shadow & thermal cracks)
    let lethalReason = "";
    if (cfg.hazards?.shadowEnabled) {
      const sRes = this.shadow.update(dt, this.simTime, this.player);
      this.shadowVignette = sRes.warning ? (sRes.warningLevel || 0.35) : Math.max(0, this.shadowVignette - dt * 2.5);
      if (sRes.hit) {
        this.audio.playShadowHit();
        this.shadowHits += 1;
        this.player.triggerHurt();
        this.triggerShake(8.5, 0.34);
        this.stability = Math.max(0, this.stability - 28);
        this.temperature = Math.min(res.tempMax, this.temperature + 55);
        this.particles.spawnBurst(this.player.x, this.player.y, {
          count: 20,
          color: "#ff4e3b",
          speedMin: 60,
          speedMax: 210
        });
        this.showBanner("SHADOW CONTACT! Keep moving away from your 3s trail!", 1.9);
        if (this.stability <= 0 || this.shadowHits >= 3) {
          lethalReason = "Overwhelmed by your 3-second trailing shadow echo.";
        }
      } else if (sRes.warning) {
        warnings.unshift("SHADOW ECHO CLOSING IN");
      }
    } else {
      this.shadowVignette = 0;
    }

    if (cfg.hazards?.cracksEnabled) {
      const cRes = this.cracks.update(dt, this.player, this.ions.ions, this.stageIndex);
      if (cRes.playerContact) {
        this.audio.playCrackSizzle();
        this.player.triggerHurt();
        this.triggerShake(5.5, 0.2);
        this.stability = Math.max(0, this.stability - 12);
        this.temperature = Math.min(res.tempMax, this.temperature + 28);
        this.particles.spawnBurst(this.player.x, this.player.y, {
          count: 14,
          color: "#ff8c2c",
          speedMin: 45,
          speedMax: 160
        });
        warnings.unshift("THERMAL CRACK BURN — REPOSITION!");
        if (this.stability <= 0) {
          lethalReason = "Thermal fissures shattered the kiln chamber containment.";
        }
      }
      for (const hit of cRes.ionHits) {
        this.stability = Math.max(0, this.stability - 5.5);
        this.particles.spawnBurst(hit.x, hit.y, {
          count: 8,
          color: "#ffaa42",
          speedMin: 35,
          speedMax: 120
        });
      }
      if (cRes.warning && warnings.length === 0) {
        warnings.push("THERMAL CRACKS ACTIVE");
      }
    }

    this.warningMessage = warnings[0] || "";
    this.#syncHud();

    // 5. Check failure conditions
    if (lethalReason) {
      this.#triggerGameOver(lethalReason);
    } else if (this.stability <= 0) {
      this.#triggerGameOver("Ion stability collapsed to zero inside the chamber.");
    } else if (this.temperature >= res.tempMax) {
      this.#triggerGameOver("Critical kiln overheat cracked the ceramic containment vessel.");
    } else if (this.timeRemaining <= 0) {
      this.#triggerGameOver("Time expired before all required ions were collected.");
    }
  }

  #checkStageAdvance() {
    const cfg = this.levelConfig;
    if (this.captures >= cfg.targetCaptures) {
      this.completionAnimTimer = 1.25;
      this.ions.ions.length = 0;
      this.particles.spawnRing(cfg.collector.x, cfg.collector.y, "#3ff0ff", 18);
      this.particles.spawnRing(cfg.collector.x, cfg.collector.y, "#ffcf7d", 42);
      this.particles.spawnBurst(cfg.collector.x, cfg.collector.y, {
        count: 36,
        color: "#76fbff",
        speedMin: 80,
        speedMax: 290,
        lifeMax: 1.0
      });
      this.showBanner("CHAMBER STABILIZED — Firing Complete!", 1.4);
      return;
    }

    const stage = cfg.stages[this.stageIndex];
    if (stage && this.captures >= stage.capturesRequired && this.stageIndex < cfg.stages.length - 1) {
      this.stageIndex += 1;
      this.audio.playStageAdvance();
      const next = cfg.stages[this.stageIndex];
      this.showBanner(next.message || `Stage ${this.stageIndex + 1}: ${next.name}`, 3.2);
      this.particles.spawnRing(cfg.source.x, cfg.source.y, "#ffcf7d", 22);
    }
  }

  #syncHud() {
    const cfg = this.levelConfig;
    const active = this.getActiveAssembly();
    this.hud.update({
      levelId: cfg.id,
      levelName: cfg.name,
      stageIndex: Math.min(this.stageIndex + 1, cfg.stages.length),
      totalStages: cfg.stages.length,
      captures: this.captures,
      targetCaptures: cfg.targetCaptures,
      timeRemaining: this.timeRemaining,
      stability: this.stability,
      energy: this.energy,
      temperature: this.temperature,
      tempMin: cfg.resources.tempMin,
      tempMax: cfg.resources.tempMax,
      activeNodeLabel: active?.label || "NODE A",
      poles: active?.getPoleSnapshot(),
      warning: this.warningMessage
    });
  }

  render() {
    const { ctx, width, height, ambientTime } = this;
    const inGameScene =
      this.#isPlaying() ||
      this.state === GAME_STATES.PAUSE ||
      this.state === GAME_STATES.GAME_OVER ||
      this.state === GAME_STATES.L1_VICTORY ||
      this.state === GAME_STATES.L2_UNLOCK ||
      this.state === GAME_STATES.VICTORY ||
      (this.state === GAME_STATES.CONTROLS && this.previousState === GAME_STATES.PAUSE);

    ctx.save();
    if (this.shakeTimer > 0 && this.shakeStrength > 0) {
      const ox = (Math.random() - 0.5) * this.shakeStrength * 2;
      const oy = (Math.random() - 0.5) * this.shakeStrength * 2;
      ctx.translate(ox, oy);
    }

    const backdrop = this.levelConfig.theme === "kiln2" && inGameScene
      ? this.backdrops.kiln2
      : this.backdrops.kiln1;
    ctx.drawImage(backdrop, 0, 0, width, height);

    // Subtle breathing thermal glaze wash
    const breathe = 0.05 + 0.03 * Math.sin(ambientTime * 1.4);
    const glow = ctx.createRadialGradient(width * 0.5, height * 0.5, 80, width * 0.5, height * 0.5, width * 0.56);
    glow.addColorStop(0, `rgba(255, 134, 48, ${breathe})`);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    this.particles.renderEmbers(ctx, 1);

    if (inGameScene) {
      const cfg = this.levelConfig;
      this.cracks.render(ctx, this.simTime);
      renderCeramicTube(ctx, cfg.tube, cfg.tubeHalfWidth, cfg.theme);
      this.ions.renderEmitterAndCollector(ctx, cfg.source, cfg.collector, this.simTime);

      // Active Coulomb field interaction lines
      if (this.activeForceLines.length > 0) {
        ctx.save();
        for (const line of this.activeForceLines) {
          ctx.strokeStyle = line.repulsive
            ? "rgba(255, 146, 68, 0.36)"
            : "rgba(75, 188, 255, 0.42)";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 5]);
          ctx.beginPath();
          ctx.moveTo(line.x1, line.y1);
          ctx.lineTo(line.x2, line.y2);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
      }

      for (const assembly of this.assemblies) {
        assembly.render(ctx, this.simTime);
      }

      this.ions.renderIons(ctx);
      this.shadow.render(ctx, this.player);
      this.player.render(ctx);

      // Subtle thermal overheat edge shimmer when kiln approaches danger threshold
      const heatPct = (this.temperature - cfg.resources.tempMin) / Math.max(1, cfg.resources.tempMax - cfg.resources.tempMin);
      if (heatPct > 0.62) {
        const edge = Math.min(0.28, (heatPct - 0.62) * 0.72);
        const heatRim = ctx.createRadialGradient(width / 2, height / 2, width * 0.28, width / 2, height / 2, width * 0.64);
        heatRim.addColorStop(0, "rgba(255, 92, 26, 0)");
        heatRim.addColorStop(1, `rgba(255, 84, 24, ${edge})`);
        ctx.fillStyle = heatRim;
        ctx.fillRect(0, 0, width, height);
      }

      // Subtle red proximity vignette when shadow echo closes in
      if (this.shadowVignette > 0.04) {
        const vig = ctx.createRadialGradient(width / 2, height / 2, width * 0.25, width / 2, height / 2, width * 0.65);
        vig.addColorStop(0, "rgba(255, 42, 32, 0)");
        vig.addColorStop(1, `rgba(255, 42, 32, ${this.shadowVignette * 0.32})`);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, width, height);
      }

      if (this.stageBannerTimer > 0 && this.#isPlaying()) {
        this.#renderStageBanner(ctx, this.stageBannerText, Math.min(1, this.stageBannerTimer * 1.8));
      }
    } else {
      this.#renderMenuReticle(ctx, width, height, ambientTime);
    }

    this.particles.renderParticles(ctx);
    ctx.restore();
  }

  #renderMenuReticle(ctx, width, height, t) {
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(t * 0.08);
    ctx.strokeStyle = "rgba(63, 240, 255, 0.14)";
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.arc(0, 0, 248, -0.45, 0.45);
      ctx.stroke();
      ctx.fillStyle = i % 2 === 0 ? "rgba(255, 128, 56, 0.46)" : "rgba(75, 168, 255, 0.46)";
      ctx.beginPath();
      ctx.arc(248, 0, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  #renderStageBanner(ctx, text, alpha) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
    const textW = ctx.measureText(text).width;
    const boxW = Math.min(this.width - 80, textW + 44);
    const x = (this.width - boxW) / 2;
    const y = 96;

    ctx.fillStyle = "rgba(20, 14, 11, 0.86)";
    ctx.strokeStyle = "rgba(255, 186, 94, 0.6)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, boxW, 34, 17);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffe5be";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, this.width / 2, y + 17);
    ctx.restore();
  }

  destroy() {
    this.destroyed = true;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.controls.destroy();
    this.hud.destroy();
    this.menu.destroy();
  }
}
