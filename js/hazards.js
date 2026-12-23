// js/hazards.js — Level 2 hazards: 3-second Trailing Shadow and dynamic Thermal Cracks.

import { circlesOverlap } from "./collision.js";

export class TrailingShadow {
  constructor(config = {}) {
    this.enabled = Boolean(config.shadowEnabled);
    this.delay = config.shadowDelay ?? 3.0; // Strict 3.0s simulation-time delay
    this.radius = config.shadowRadius ?? 15;
    this.warningDistance = config.shadowWarningDistance ?? 125;

    this.x = -200;
    this.y = -200;
    this.active = false;
    this.warningLevel = 0;
    this.trail = [];
    this.hitCooldown = 0;
    this.pulsePhase = 0;
    this.spawnCountdown = this.delay;
  }

  reset(config = {}) {
    this.enabled = Boolean(config.shadowEnabled);
    this.delay = config.shadowDelay ?? 3.0;
    this.radius = config.shadowRadius ?? 15;
    this.warningDistance = config.shadowWarningDistance ?? 125;
    this.x = -200;
    this.y = -200;
    this.active = false;
    this.warningLevel = 0;
    this.trail.length = 0;
    this.hitCooldown = 0;
    this.spawnCountdown = this.delay;
  }

  update(dt, simTime, player) {
    if (!this.enabled) return { hit: false, warning: false, distance: Infinity };

    this.pulsePhase += dt * 4.5;
    if (this.hitCooldown > 0) this.hitCooldown = Math.max(0, this.hitCooldown - dt);

    // Wait strictly until 3.0s of paused-aware gameplay time has elapsed.
    if (simTime < this.delay) {
      this.active = false;
      this.spawnCountdown = Math.max(0, this.delay - simTime);
      this.warningLevel = 0;
      return { hit: false, warning: false, distance: Infinity, awakeningIn: this.spawnCountdown };
    }

    this.spawnCountdown = 0;
    this.active = true;
    const delayedPos = player.sampleHistoryAt(simTime - this.delay);
    this.x = delayedPos.x;
    this.y = delayedPos.y;

    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 22) {
      this.trail.shift();
    }

    const distance = Math.hypot(player.x - this.x, player.y - this.y);
    const danger = distance <= this.warningDistance;
    this.warningLevel = danger
      ? Math.max(0, Math.min(1, 1 - distance / this.warningDistance))
      : 0;

    const hit = this.hitCooldown <= 0 && circlesOverlap(
      { x: this.x, y: this.y, radius: this.radius },
      player,
      -2
    );
    if (hit) {
      this.hitCooldown = 1.1;
    }

    return {
      hit,
      warning: danger,
      distance,
      warningLevel: this.warningLevel
    };
  }

  render(ctx, player) {
    if (!this.enabled) return;

    // During the first 3.0 seconds show a clear diegetic countdown ring at origin
    if (!this.active && player.history.length > 0) {
      const origin = player.history[0];
      const frac = 1 - this.spawnCountdown / Math.max(0.01, this.delay);
      ctx.save();
      ctx.strokeStyle = "rgba(255, 86, 52, 0.55)";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, 18 + (1 - frac) * 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(255, 168, 120, 0.9)";
      ctx.font = '700 10px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = "center";
      ctx.fillText(`ECHO ${this.spawnCountdown.toFixed(1)}s`, origin.x, origin.y - 28);
      ctx.restore();
      return;
    }

    if (!this.active) return;

    ctx.save();

    // Smoke-like dark crimson delayed path trail
    if (this.trail.length > 1) {
      for (let i = 1; i < this.trail.length; i++) {
        const t = i / this.trail.length;
        ctx.strokeStyle = `rgba(180, 32, 32, ${t * 0.42})`;
        ctx.lineWidth = Math.max(1.5, t * 14);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(this.trail[i - 1].x, this.trail[i - 1].y);
        ctx.lineTo(this.trail[i].x, this.trail[i].y);
        ctx.stroke();
      }
    }

    // Proximity warning tether line between shadow and operator
    if (this.warningLevel > 0.05) {
      ctx.strokeStyle = `rgba(255, 62, 51, ${0.25 + this.warningLevel * 0.65})`;
      ctx.lineWidth = 2 + this.warningLevel * 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(player.x, player.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Shadow silhouette core
    const pulse = 0.75 + 0.25 * Math.sin(this.pulsePhase);
    const halo = ctx.createRadialGradient(this.x, this.y, 4, this.x, this.y, this.radius + 26);
    halo.addColorStop(0, `rgba(255, 68, 42, ${0.42 + this.warningLevel * 0.35})`);
    halo.addColorStop(0.5, "rgba(70, 8, 12, 0.55)");
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius + 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#120708";
    ctx.strokeStyle = this.warningLevel > 0.1 ? "#ff4e3b" : `rgba(255, 96, 56, ${0.65 * pulse})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing twin ember eyes inside echo
    ctx.fillStyle = "#ff5b36";
    ctx.beginPath();
    ctx.arc(this.x - 4.5, this.y - 2, 2.2, 0, Math.PI * 2);
    ctx.arc(this.x + 4.5, this.y - 2, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '700 9px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = "center";
    ctx.fillStyle = this.warningLevel > 0.1 ? "#ff9282" : "rgba(255, 130, 102, 0.78)";
    ctx.fillText("SHADOW -3s", this.x, this.y - this.radius - 10);

    ctx.restore();
  }
}

export class ThermalCrackSystem {
  constructor() {
    this.enabled = false;
    this.cracks = [];
  }

  reset() {
    this.cracks.length = 0;
  }

  update() {
    // Completed in Milestone 20.
    return { playerContact: false, ionHits: [] };
  }

  render() {
    // Completed in Milestone 20.
  }
}
