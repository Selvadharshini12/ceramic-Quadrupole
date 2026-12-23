// js/hazards.js — Level 2 hazards: 3-second Trailing Shadow and dynamic Thermal Cracks.

import { circlesOverlap, pointToSegmentDistance } from "./collision.js";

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
  constructor(config = {}) {
    this.enabled = false;
    this.anchors = [];
    this.cracks = [];
    this.spawnInterval = 8.5;
    this.maxActiveCracks = 3;
    this.spawnTimer = 3.5;
    this.anchorCursor = 0;
    this.nextId = 1;
    this.reset(config);
  }

  reset(config = {}) {
    this.enabled = Boolean(config.cracksEnabled);
    this.anchors = Array.isArray(config.crackAnchors) ? config.crackAnchors : [];
    this.spawnInterval = config.crackSpawnInterval ?? 8.5;
    this.maxActiveCracks = config.maxActiveCracks ?? 3;
    this.spawnTimer = 3.2;
    this.anchorCursor = 0;
    this.cracks.length = 0;
  }

  spawnNextCrack() {
    if (!this.enabled || this.anchors.length === 0) return null;
    const anchor = this.anchors[this.anchorCursor % this.anchors.length];
    this.anchorCursor += 1;

    // Build deterministic jagged fissure waypoints between (x1,y1) and (x2,y2).
    const segments = 6;
    const dx = anchor.x2 - anchor.x1;
    const dy = anchor.y2 - anchor.y1;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    const points = [];
    for (let i = 0; i <= segments; i++) {
      const f = i / segments;
      const jitter = i === 0 || i === segments ? 0 : Math.sin(i * 2.4 + this.nextId) * 14;
      points.push({
        x: anchor.x1 + dx * f + nx * jitter,
        y: anchor.y1 + dy * f + ny * jitter
      });
    }

    const crack = {
      id: this.nextId++,
      points,
      phase: "telegraph", // telegraph -> active -> fading
      timer: 0,
      telegraphDuration: 1.85,
      activeDuration: 7.0,
      fadeDuration: 1.4,
      spread: 0,
      width: 11,
      alpha: 1,
      playerHitCooldown: 0
    };
    this.cracks.push(crack);
    return crack;
  }

  update(dt, player, ions = [], stageIndex = 0) {
    if (!this.enabled) return { playerContact: false, ionHits: [], warning: false };

    const stageSpeed = 1 + stageIndex * 0.22;
    this.spawnTimer -= dt * stageSpeed;
    if (this.spawnTimer <= 0 && this.cracks.length < this.maxActiveCracks + (stageIndex >= 2 ? 1 : 0)) {
      this.spawnNextCrack();
      this.spawnTimer = this.spawnInterval / stageSpeed;
    }

    let playerContact = false;
    let telegraphWarning = false;
    const ionHits = [];

    for (let i = this.cracks.length - 1; i >= 0; i--) {
      const c = this.cracks[i];
      c.timer += dt;
      if (c.playerHitCooldown > 0) c.playerHitCooldown = Math.max(0, c.playerHitCooldown - dt);

      if (c.phase === "telegraph") {
        telegraphWarning = true;
        c.alpha = 0.4 + 0.5 * Math.abs(Math.sin(c.timer * 7));
        if (c.timer >= c.telegraphDuration) {
          c.phase = "active";
          c.timer = 0;
          c.alpha = 1;
        }
        continue;
      }

      if (c.phase === "active") {
        // Gradually spread the fissure from one end to the other.
        c.spread = Math.min(1, c.spread + dt * 0.42 * stageSpeed);
        if (c.timer >= c.activeDuration) {
          c.phase = "fading";
          c.timer = 0;
        }
      } else if (c.phase === "fading") {
        c.alpha = Math.max(0, 1 - c.timer / c.fadeDuration);
        if (c.timer >= c.fadeDuration) {
          this.cracks.splice(i, 1);
          continue;
        }
      }

      // Active collision checks against spread portion of fissure
      const maxSeg = Math.max(1, Math.floor((c.points.length - 1) * Math.max(0.15, c.spread)));
      if (c.phase === "active" && c.playerHitCooldown <= 0) {
        for (let s = 0; s < maxSeg; s++) {
          const d = pointToSegmentDistance(
            player.x,
            player.y,
            c.points[s].x,
            c.points[s].y,
            c.points[s + 1].x,
            c.points[s + 1].y
          );
          if (d.dist <= player.radius + c.width * 0.65) {
            playerContact = true;
            c.playerHitCooldown = 0.55;
            break;
          }
        }
      }

      if (c.phase === "active") {
        for (const ion of ions) {
          for (let s = 0; s < maxSeg; s++) {
            const d = pointToSegmentDistance(
              ion.x,
              ion.y,
              c.points[s].x,
              c.points[s].y,
              c.points[s + 1].x,
              c.points[s + 1].y
            );
            if (d.dist <= ion.radius + c.width * 0.7 && ion.hitCooldown <= 0) {
              ionHits.push({ ion, x: d.x, y: d.y });
              ion.hitCooldown = 0.35;
              break;
            }
          }
        }
      }
    }

    return { playerContact, ionHits, warning: telegraphWarning || this.cracks.some((c) => c.phase === "active") };
  }

  render(ctx, simTime = 0) {
    if (!this.enabled || this.cracks.length === 0) return;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (const c of this.cracks) {
      if (c.phase === "telegraph") {
        ctx.strokeStyle = `rgba(255, 118, 42, ${c.alpha * 0.72})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(c.points[0].x, c.points[0].y);
        for (let i = 1; i < c.points.length; i++) {
          ctx.lineTo(c.points[i].x, c.points[i].y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        continue;
      }

      const maxFloat = (c.points.length - 1) * c.spread;
      const whole = Math.floor(maxFloat);
      const frac = maxFloat - whole;
      const traceSpread = () => {
        ctx.beginPath();
        ctx.moveTo(c.points[0].x, c.points[0].y);
        for (let i = 1; i <= whole; i++) {
          ctx.lineTo(c.points[i].x, c.points[i].y);
        }
        if (whole < c.points.length - 1 && frac > 0) {
          const a = c.points[whole];
          const b = c.points[whole + 1];
          ctx.lineTo(a.x + (b.x - a.x) * frac, a.y + (b.y - a.y) * frac);
        }
      };

      const flicker = 0.85 + 0.15 * Math.sin(simTime * 16 + c.id);

      // Broad orange-red magma heat bloom
      traceSpread();
      ctx.strokeStyle = `rgba(255, 68, 22, ${0.28 * c.alpha * flicker})`;
      ctx.lineWidth = 28;
      ctx.stroke();

      // Dark fractured ceramic edge
      traceSpread();
      ctx.strokeStyle = `rgba(42, 10, 6, ${0.9 * c.alpha})`;
      ctx.lineWidth = c.width + 4;
      ctx.stroke();

      // Incandescent inner core
      traceSpread();
      ctx.strokeStyle = `rgba(255, 132, 36, ${0.95 * c.alpha})`;
      ctx.lineWidth = 5.5;
      ctx.stroke();

      traceSpread();
      ctx.strokeStyle = `rgba(255, 236, 178, ${0.85 * c.alpha * flicker})`;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    ctx.restore();
  }
}
