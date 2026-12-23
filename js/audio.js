// js/audio.js — Procedural Web Audio API synthesizer for Ceramic Quadrupole.

const MUTE_STORAGE_KEY = "ceramic-quadrupole-muted";

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = this.#loadMuted();
    this.lastWallTick = 0;
  }

  #loadMuted() {
    try {
      return window.localStorage.getItem(MUTE_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  }

  #saveMuted() {
    try {
      window.localStorage.setItem(MUTE_STORAGE_KEY, this.muted ? "1" : "0");
    } catch {
      // Ignore storage restriction.
    }
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.28;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this.#saveMuted();
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.28, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }

  #tone({ freq, endFreq = null, type = "sine", duration = 0.14, gain = 0.25, delay = 0 }) {
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(env);
    env.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playPolaritySwitch(single = false) {
    this.unlock();
    if (single) {
      this.#tone({ freq: 340, endFreq: 520, type: "triangle", duration: 0.11, gain: 0.22 });
    } else {
      this.#tone({ freq: 220, endFreq: 420, type: "triangle", duration: 0.15, gain: 0.26 });
      this.#tone({ freq: 440, endFreq: 660, type: "sine", duration: 0.13, gain: 0.14, delay: 0.02 });
    }
  }

  playNodeSelect() {
    this.unlock();
    this.#tone({ freq: 510, endFreq: 640, type: "sine", duration: 0.09, gain: 0.18 });
  }

  playCapture(comboRatio = 0.5) {
    this.unlock();
    const base = 520 + comboRatio * 220;
    this.#tone({ freq: base, type: "sine", duration: 0.22, gain: 0.26 });
    this.#tone({ freq: base * 1.5, type: "triangle", duration: 0.28, gain: 0.18, delay: 0.05 });
  }

  playWallHit() {
    const now = performance.now();
    if (now - this.lastWallTick < 110) return;
    this.lastWallTick = now;
    this.unlock();
    this.#tone({ freq: 185, endFreq: 95, type: "square", duration: 0.08, gain: 0.12 });
  }

  playCrackSizzle() {
    this.unlock();
    this.#tone({ freq: 120, endFreq: 75, type: "sawtooth", duration: 0.22, gain: 0.16 });
  }

  playShadowHit() {
    this.unlock();
    this.#tone({ freq: 145, endFreq: 58, type: "sawtooth", duration: 0.34, gain: 0.28 });
    this.#tone({ freq: 92, endFreq: 48, type: "triangle", duration: 0.38, gain: 0.22, delay: 0.04 });
  }

  playStageAdvance() {
    this.unlock();
    this.#tone({ freq: 392, type: "triangle", duration: 0.16, gain: 0.2 });
    this.#tone({ freq: 523.25, type: "triangle", duration: 0.22, gain: 0.22, delay: 0.09 });
  }

  playVictory() {
    this.unlock();
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((f, idx) => {
      this.#tone({ freq: f, type: "triangle", duration: 0.38, gain: 0.24, delay: idx * 0.11 });
    });
  }

  playGameOver() {
    this.unlock();
    this.#tone({ freq: 240, endFreq: 110, type: "sawtooth", duration: 0.42, gain: 0.24 });
    this.#tone({ freq: 180, endFreq: 72, type: "triangle", duration: 0.52, gain: 0.2, delay: 0.14 });
  }
}
