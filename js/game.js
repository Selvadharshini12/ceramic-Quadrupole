// js/game.js — Main rAF loop, delta-time clamping, and validated state machine.

import { MenuController } from "./menu.js";
import { ParticleSystem, createKilnBackdrop } from "./particles.js";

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
  [GAME_STATES.L1_INTRO, new Set([GAME_STATES.MAIN_MENU, GAME_STATES.L1_PLAY])],
  [GAME_STATES.L1_PLAY, new Set([GAME_STATES.PAUSE, GAME_STATES.L1_VICTORY, GAME_STATES.L2_UNLOCK, GAME_STATES.GAME_OVER, GAME_STATES.MAIN_MENU, GAME_STATES.L1_PLAY])],
  [GAME_STATES.L1_VICTORY, new Set([GAME_STATES.MAIN_MENU, GAME_STATES.L1_PLAY, GAME_STATES.L2_INTRO])],
  [GAME_STATES.L2_UNLOCK, new Set([GAME_STATES.MAIN_MENU, GAME_STATES.L1_PLAY, GAME_STATES.L2_INTRO])],
  [GAME_STATES.L2_INTRO, new Set([GAME_STATES.MAIN_MENU, GAME_STATES.L2_PLAY])],
  [GAME_STATES.L2_PLAY, new Set([GAME_STATES.PAUSE, GAME_STATES.VICTORY, GAME_STATES.GAME_OVER, GAME_STATES.MAIN_MENU, GAME_STATES.L2_PLAY])],
  [GAME_STATES.VICTORY, new Set([GAME_STATES.MAIN_MENU, GAME_STATES.LEVEL_SELECT, GAME_STATES.L1_INTRO, GAME_STATES.L2_PLAY])],
  [GAME_STATES.GAME_OVER, new Set([GAME_STATES.MAIN_MENU, GAME_STATES.L1_PLAY, GAME_STATES.L2_PLAY])],
  [GAME_STATES.PAUSE, new Set([GAME_STATES.L1_PLAY, GAME_STATES.L2_PLAY, GAME_STATES.CONTROLS, GAME_STATES.MAIN_MENU])]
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
    this.level2Unlocked = this.#loadUnlockState();

    this.rafId = null;
    this.lastFrameTime = 0;
    this.ambientTime = 0;
    this.destroyed = false;

    this.particles = new ParticleSystem();
    this.backdrops = {
      kiln1: createKilnBackdrop(width, height, "kiln1"),
      kiln2: createKilnBackdrop(width, height, "kiln2")
    };

    this.menu = new MenuController({
      onAction: (action, level) => this.handleMenuAction(action, level)
    });
    this.menu.setLevel2Unlocked(this.level2Unlocked);
    this.menu.showState(this.state);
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
      // Storage unavailable; unlock persists for this session.
    }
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
    } else {
      this.menu.showState(nextState, payload);
    }
    return true;
  }

  handleMenuAction(action, level) {
    switch (action) {
      case "play-now":
        this.activeLevelId = 1;
        this.transitionTo(GAME_STATES.L1_INTRO, {
          levelConfig: this.#getPlaceholderIntro(1)
        });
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
          { levelConfig: this.#getPlaceholderIntro(this.activeLevelId) }
        );
        break;
      case "open-controls":
        this.transitionTo(GAME_STATES.CONTROLS);
        break;
      case "close-controls":
        this.transitionTo(this.previousState === GAME_STATES.PAUSE ? GAME_STATES.PAUSE : GAME_STATES.MAIN_MENU);
        break;
      case "back-menu":
        this.transitionTo(GAME_STATES.MAIN_MENU);
        break;
      case "begin-level":
        this.transitionTo(this.activeLevelId === 1 ? GAME_STATES.L1_PLAY : GAME_STATES.L2_PLAY);
        break;
      case "resume":
        this.transitionTo(this.activeLevelId === 1 ? GAME_STATES.L1_PLAY : GAME_STATES.L2_PLAY);
        break;
      case "restart":
        this.transitionTo(this.activeLevelId === 1 ? GAME_STATES.L1_PLAY : GAME_STATES.L2_PLAY);
        break;
      case "next-level":
        this.activeLevelId = 2;
        this.transitionTo(GAME_STATES.L2_INTRO, {
          levelConfig: this.#getPlaceholderIntro(2)
        });
        break;
      case "play-again":
        this.activeLevelId = 1;
        this.transitionTo(GAME_STATES.L1_INTRO, {
          levelConfig: this.#getPlaceholderIntro(1)
        });
        break;
      case "toggle-mute":
        break;
      default:
        break;
    }
  }

  #getPlaceholderIntro(levelId) {
    if (levelId === 1) {
      return {
        id: 1,
        kicker: "CHAMBER I",
        name: "The First Firing",
        intro: "Balance the ceramic quadrupole electrodes to steer charged cyan ions around the winding terracotta conduit.",
        tips: [
          { label: "SWITCH POLARITY", text: "Press Space to alternate N/S and E/W poles together." },
          { label: "FINE CONTROL", text: "Click any electrode on the canvas to toggle it individually." },
          { label: "MANAGE HEAT", text: "Every switch drains field energy and warms the kiln." }
        ]
      };
    }
    return {
      id: 2,
      kicker: "CHAMBER II",
      name: "The Shadow Kiln",
      intro: "Coordinate twin quadrupoles while outrunning your 3-second shadow echo and spreading thermal crack lines.",
      tips: [
        { label: "3-SECOND SHADOW", text: "An echo retraces your path 3 seconds behind you. Keep moving." },
        { label: "THERMAL CRACKS", text: "Fissures telegraph with orange glow before splitting open." },
        { label: "MULTI-NODES", text: "Press E or click a control node to focus its assembly." }
      ]
    };
  }

  update(dt) {
    this.ambientTime += dt;
    this.particles.update(dt, this.activeLevelId === 2 ? 0.48 : 0.22);
  }

  render() {
    const { ctx, width, height, ambientTime } = this;
    const backdrop = this.activeLevelId === 2 && this.state.startsWith("L2")
      ? this.backdrops.kiln2
      : this.backdrops.kiln1;
    ctx.drawImage(backdrop, 0, 0, width, height);

    // Subtle breathing thermal wash
    const breathe = 0.05 + 0.03 * Math.sin(ambientTime * 1.4);
    const glow = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      80,
      width * 0.5,
      height * 0.5,
      width * 0.56
    );
    glow.addColorStop(0, `rgba(255, 134, 48, ${breathe})`);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    this.particles.renderEmbers(ctx, 1);

    // Decorative rotating ceramic reticle in menu states
    if (this.state === GAME_STATES.MAIN_MENU || this.state === GAME_STATES.LEVEL_SELECT) {
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.rotate(ambientTime * 0.08);
      ctx.strokeStyle = "rgba(63, 240, 255, 0.14)";
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.arc(0, 0, 250, -0.45, 0.45);
        ctx.stroke();
        ctx.fillStyle = i % 2 === 0 ? "rgba(255, 128, 56, 0.42)" : "rgba(75, 168, 255, 0.42)";
        ctx.beginPath();
        ctx.arc(250, 0, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    this.particles.renderParticles(ctx);
  }

  destroy() {
    this.destroyed = true;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.menu.destroy();
  }
}
