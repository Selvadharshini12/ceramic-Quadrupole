// js/particles.js — Pooled particles for kiln embers, wall sparks, captures, and thermal bursts.

export class ParticleSystem {
  constructor(maxParticles = 320) {
    this.maxParticles = maxParticles;
    this.particles = [];
    this.embers = [];
    this.width = 1280;
    this.height = 720;
    this.seedEmbers(38);
  }

  seedEmbers(count) {
    this.embers.length = 0;
    for (let i = 0; i < count; i++) {
      this.embers.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vx: (Math.random() - 0.5) * 18,
        vy: -12 - Math.random() * 24,
        radius: 1 + Math.random() * 2.2,
        life: Math.random(),
        speed: 0.14 + Math.random() * 0.22,
        hue: Math.random() < 0.72 ? "amber" : "cyan"
      });
    }
  }

  clearTransient() {
    this.particles.length = 0;
  }

  spawnBurst(x, y, options = {}) {
    const {
      count = 12,
      color = "#3ff0ff",
      speedMin = 40,
      speedMax = 160,
      lifeMin = 0.25,
      lifeMax = 0.65,
      sizeMin = 1.6,
      sizeMax = 4.2,
      spread = Math.PI * 2,
      angle = 0,
      gravity = 0
    } = options;

    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) {
        this.particles.shift();
      }
      const dir = angle + (Math.random() - 0.5) * spread;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const maxLife = lifeMin + Math.random() * (lifeMax - lifeMin);
      this.particles.push({
        x,
        y,
        vx: Math.cos(dir) * spd,
        vy: Math.sin(dir) * spd,
        radius: sizeMin + Math.random() * (sizeMax - sizeMin),
        life: maxLife,
        maxLife,
        color,
        gravity
      });
    }
  }

  spawnRing(x, y, color = "#3ff0ff", radius = 14) {
    if (this.particles.length >= this.maxParticles) {
      this.particles.shift();
    }
    this.particles.push({
      type: "ring",
      x,
      y,
      radius,
      growth: 130,
      life: 0.45,
      maxLife: 0.45,
      color
    });
  }

  update(dt, heatRatio = 0.25) {
    const emberBoost = 1 + heatRatio * 1.4;
    for (const e of this.embers) {
      e.x += (e.vx + Math.sin(e.life * 6) * 8) * dt * emberBoost;
      e.y += e.vy * dt * emberBoost;
      e.life += e.speed * dt;
      if (e.y < -10 || e.x < -12 || e.x > this.width + 12) {
        e.x = Math.random() * this.width;
        e.y = this.height + 8;
        e.life = Math.random() * 0.4;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.type === "ring") {
        p.radius += p.growth * dt;
      } else {
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
      }
    }
  }

  renderEmbers(ctx, intensity = 1) {
    ctx.save();
    for (const e of this.embers) {
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(e.life * 4.5));
      const alpha = Math.min(0.72, twinkle * 0.48 * intensity);
      ctx.fillStyle =
        e.hue === "amber"
          ? `rgba(255, 162, 62, ${alpha})`
          : `rgba(82, 238, 255, ${alpha * 0.7})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  renderParticles(ctx) {
    ctx.save();
    for (const p of this.particles) {
      const t = Math.max(0, p.life / p.maxLife);
      if (p.type === "ring") {
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = t * 0.75;
        ctx.lineWidth = 2.2 * t + 0.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = t;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * (0.45 + 0.55 * t), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}

export function createKilnBackdrop(width, height, theme = "kiln1") {
  const off = document.createElement("canvas");
  off.width = width;
  off.height = height;
  const ctx = off.getContext("2d");

  const isShadow = theme === "kiln2";
  // Base chamber gradient
  const baseGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    70,
    width * 0.5,
    height * 0.5,
    width * 0.68
  );
  if (isShadow) {
    baseGrad.addColorStop(0, "#2f1b15");
    baseGrad.addColorStop(0.55, "#19100e");
    baseGrad.addColorStop(1, "#0a0707");
  } else {
    baseGrad.addColorStop(0, "#332219");
    baseGrad.addColorStop(0.58, "#1b1410");
    baseGrad.addColorStop(1, "#0c0907");
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle kiln brickwork rings
  const rows = 16;
  const brickH = height / rows;
  ctx.strokeStyle = "rgba(0, 0, 0, 0.34)";
  ctx.lineWidth = 1.5;
  for (let r = 0; r < rows; r++) {
    const y = r * brickH;
    const offset = r % 2 === 0 ? 0 : 48;
    ctx.fillStyle = r % 2 === 0 ? "rgba(130, 56, 30, 0.05)" : "rgba(40, 24, 18, 0.06)";
    ctx.fillRect(0, y, width, brickH - 2);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();

    for (let x = offset; x < width + 96; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + brickH);
      ctx.stroke();
    }
  }

  // Fine terracotta grain speckles
  for (let i = 0; i < 1600; i++) {
    const x = (i * 197 + (i % 7) * 53) % width;
    const y = (i * 131 + (i % 11) * 41) % height;
    const alpha = 0.025 + ((i * 17) % 10) * 0.004;
    ctx.fillStyle = i % 3 === 0 ? `rgba(219, 134, 86, ${alpha})` : `rgba(0, 0, 0, ${alpha + 0.02})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Outer carved terracotta arch frame
  ctx.save();
  ctx.strokeStyle = isShadow ? "rgba(196, 86, 48, 0.34)" : "rgba(210, 128, 78, 0.28)";
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, width - 48, height - 48);
  ctx.strokeStyle = "rgba(63, 240, 255, 0.09)";
  ctx.lineWidth = 1;
  ctx.strokeRect(36, 36, width - 72, height - 72);

  // Ancient pottery concentric motif behind center chamber
  ctx.translate(width / 2, height / 2);
  const radii = [165, 225, 290, 360];
  radii.forEach((rad, idx) => {
    ctx.strokeStyle =
      idx % 2 === 0
        ? `rgba(182, 92, 52, ${isShadow ? 0.16 : 0.13})`
        : "rgba(63, 240, 255, 0.065)";
    ctx.lineWidth = idx === 1 ? 2.5 : 1.25;
    ctx.setLineDash(idx % 2 === 0 ? [] : [10, 14]);
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Circuit-like kiln filigree lines radiating toward corners
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    ctx.strokeStyle = i % 2 === 0 ? "rgba(217, 145, 102, 0.11)" : "rgba(63, 240, 255, 0.07)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 290, Math.sin(angle) * 290);
    ctx.lineTo(Math.cos(angle) * 520, Math.sin(angle) * 520);
    ctx.stroke();

    // Small glazed junction node
    ctx.fillStyle = isShadow ? "rgba(255, 104, 52, 0.25)" : "rgba(63, 240, 255, 0.18)";
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * 360, Math.sin(angle) * 360, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Corner thermal sconce glows
  const sconces = [
    [90, 90],
    [width - 90, 90],
    [90, height - 90],
    [width - 90, height - 90]
  ];
  for (const [sx, sy] of sconces) {
    const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, 210);
    g.addColorStop(0, isShadow ? "rgba(255, 90, 32, 0.22)" : "rgba(255, 152, 52, 0.16)");
    g.addColorStop(1, "rgba(255, 90, 32, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(sx - 210, sy - 210, 420, 420);
  }

  return off;
}
