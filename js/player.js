// js/player.js — Kiln operator avatar, smooth movement, chamber bounds, and 3s path buffer.

export class Player {
  constructor(x = 240, y = 520) {
    this.startX = x;
    this.startY = y;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.radius = 16;
    this.speed = 255;
    this.accel = 1650;
    this.drag = 9.5;
    this.facingAngle = 0;
    this.bobPhase = 0;
    this.hurtFlash = 0;
    this.interactFlash = 0;

    // Paused-aware simulation history used by the Level 2 trailing shadow.
    this.history = [];
    this.historySampleAccum = 0;
    this.sampleInterval = 0.035;
    this.maxHistorySeconds = 7.5;
  }

  reset(x = this.startX, y = this.startY) {
    this.startX = x;
    this.startY = y;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.facingAngle = 0;
    this.hurtFlash = 0;
    this.interactFlash = 0;
    this.history.length = 0;
    this.historySampleAccum = 0;
    this.history.push({ x: this.x, y: this.y, t: 0 });
  }

  triggerHurt() {
    this.hurtFlash = 0.45;
  }

  triggerInteract() {
    this.interactFlash = 0.3;
  }

  update(dt, inputVector, simTime, bounds) {
    let ix = inputVector.x || 0;
    let iy = inputVector.y || 0;
    const len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
    }

    if (len > 0.01) {
      this.vx += ix * this.accel * dt;
      this.vy += iy * this.accel * dt;
      const spd = Math.hypot(this.vx, this.vy);
      if (spd > this.speed) {
        this.vx = (this.vx / spd) * this.speed;
        this.vy = (this.vy / spd) * this.speed;
      }
      this.facingAngle = Math.atan2(iy, ix);
      this.bobPhase += dt * 11;
    } else {
      const damping = Math.exp(-this.drag * dt);
      this.vx *= damping;
      this.vy *= damping;
      if (Math.hypot(this.vx, this.vy) < 4) {
        this.vx = 0;
        this.vy = 0;
      }
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Clamp to playable kiln chamber area inside HUD margins.
    const pad = this.radius + 4;
    const minX = (bounds?.minX ?? 44) + pad;
    const maxX = (bounds?.maxX ?? 1236) - pad;
    const minY = (bounds?.minY ?? 82) + pad;
    const maxY = (bounds?.maxY ?? 626) - pad;

    if (this.x < minX) {
      this.x = minX;
      this.vx = Math.max(0, this.vx);
    } else if (this.x > maxX) {
      this.x = maxX;
      this.vx = Math.min(0, this.vx);
    }

    if (this.y < minY) {
      this.y = minY;
      this.vy = Math.max(0, this.vy);
    } else if (this.y > maxY) {
      this.y = maxY;
      this.vy = Math.min(0, this.vy);
    }

    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    if (this.interactFlash > 0) this.interactFlash = Math.max(0, this.interactFlash - dt);

    // Record timestamped path using simulation time (pause-safe).
    this.historySampleAccum += dt;
    if (this.historySampleAccum >= this.sampleInterval) {
      this.historySampleAccum = 0;
      this.history.push({ x: this.x, y: this.y, t: simTime });
      const cutoff = simTime - this.maxHistorySeconds;
      while (this.history.length > 2 && this.history[0].t < cutoff) {
        this.history.shift();
      }
    }
  }

  sampleHistoryAt(targetTime) {
    if (this.history.length === 0) return { x: this.x, y: this.y };
    if (targetTime <= this.history[0].t) {
      return { x: this.history[0].x, y: this.history[0].y };
    }
    const last = this.history[this.history.length - 1];
    if (targetTime >= last.t) {
      return { x: last.x, y: last.y };
    }

    for (let i = this.history.length - 1; i > 0; i--) {
      const a = this.history[i - 1];
      const b = this.history[i];
      if (targetTime >= a.t && targetTime <= b.t) {
        const span = Math.max(0.0001, b.t - a.t);
        const f = (targetTime - a.t) / span;
        return {
          x: a.x + (b.x - a.x) * f,
          y: a.y + (b.y - a.y) * f
        };
      }
    }
    return { x: this.x, y: this.y };
  }

  render(ctx) {
    const speedRatio = Math.min(1, Math.hypot(this.vx, this.vy) / this.speed);
    const bob = Math.sin(this.bobPhase) * 1.8 * speedRatio;

    ctx.save();
    ctx.translate(this.x, this.y + bob);

    // Subtle ground contact shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
    ctx.beginPath();
    ctx.ellipse(0, 12, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm operator lantern halo
    const auraRadius = this.interactFlash > 0 ? 48 : 38;
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, auraRadius);
    if (this.hurtFlash > 0) {
      aura.addColorStop(0, "rgba(255, 76, 56, 0.55)");
      aura.addColorStop(1, "rgba(255, 76, 56, 0)");
    } else if (this.interactFlash > 0) {
      aura.addColorStop(0, "rgba(63, 240, 255, 0.52)");
      aura.addColorStop(1, "rgba(63, 240, 255, 0)");
    } else {
      aura.addColorStop(0, "rgba(255, 186, 86, 0.3)");
      aura.addColorStop(1, "rgba(255, 140, 46, 0)");
    }
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
    ctx.fill();

    // Rotating directional collar
    ctx.save();
    ctx.rotate(this.facingAngle);
    ctx.fillStyle = "#3ff0ff";
    ctx.beginPath();
    ctx.moveTo(this.radius + 7, 0);
    ctx.lineTo(this.radius - 2, -5);
    ctx.lineTo(this.radius - 2, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Glazed ceramic mantle (body)
    const bodyGrad = ctx.createRadialGradient(-4, -5, 2, 0, 0, this.radius);
    if (this.hurtFlash > 0) {
      bodyGrad.addColorStop(0, "#ffd4c2");
      bodyGrad.addColorStop(0.55, "#ff5b36");
      bodyGrad.addColorStop(1, "#7a1d14");
    } else {
      bodyGrad.addColorStop(0, "#f5d7b0");
      bodyGrad.addColorStop(0.5, "#be6643");
      bodyGrad.addColorStop(1, "#5c2414");
    }
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = this.interactFlash > 0 ? "#8ef8ff" : "rgba(255, 214, 150, 0.78)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Operator visor / cyan core crest
    ctx.fillStyle = "#162a33";
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = this.hurtFlash > 0 ? "#ff6852" : "#3ff0ff";
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
