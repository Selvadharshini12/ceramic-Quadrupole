// js/ions.js — Ion spawner, entity pool, glowing trails, and emitter/collector visuals.

export class IonSystem {
  constructor(maxIons = 28) {
    this.maxIons = maxIons;
    this.ions = [];
    this.spawnTimer = 0.6;
    this.nextId = 1;
    this.emitterPulse = 0;
    this.collectorPulse = 0;
  }

  reset(initialDelay = 0.7) {
    this.ions.length = 0;
    this.spawnTimer = initialDelay;
    this.emitterPulse = 0;
    this.collectorPulse = 0;
  }

  spawnIon(source, initialVel = { x: 115, y: 0 }, charge = 1) {
    if (this.ions.length >= this.maxIons) {
      return null;
    }
    const jitterY = (Math.random() - 0.5) * 18;
    const jitterX = (Math.random() - 0.5) * 8;
    const ion = {
      id: this.nextId++,
      x: source.x + jitterX,
      y: source.y + jitterY,
      vx: initialVel.x,
      vy: initialVel.y + (Math.random() - 0.5) * 14,
      radius: 9,
      charge, // +1 cyan cation
      energy: 1,
      age: 0,
      maxAge: 24,
      wallHits: 0,
      hitCooldown: 0,
      trail: [],
      progressIndex: 0
    };
    this.ions.push(ion);
    this.emitterPulse = 1;
    return ion;
  }

  triggerCollectorPulse() {
    this.collectorPulse = 1;
  }

  tickSpawner(dt, stageConfig, source, firstDir) {
    this.emitterPulse = Math.max(0, this.emitterPulse - dt * 2.5);
    this.collectorPulse = Math.max(0, this.collectorPulse - dt * 2.4);

    if (!stageConfig) return null;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.ions.length < (stageConfig.maxConcurrent ?? 6)) {
      this.spawnTimer = stageConfig.spawnInterval ?? 2.3;
      const speed = stageConfig.ionSpeed ?? 120;
      return this.spawnIon(source, {
        x: firstDir.x * speed,
        y: firstDir.y * speed
      }, 1);
    }
    return null;
  }

  recordTrail(ion) {
    ion.trail.push({ x: ion.x, y: ion.y });
    if (ion.trail.length > 16) {
      ion.trail.shift();
    }
  }

  renderEmitterAndCollector(ctx, source, collector, simTime) {
    // Ion Source nozzle
    ctx.save();
    ctx.translate(source.x, source.y);
    const ePulse = 0.65 + 0.35 * Math.sin(simTime * 4) + this.emitterPulse * 0.45;
    const eGlow = ctx.createRadialGradient(0, 0, 6, 0, 0, 48);
    eGlow.addColorStop(0, `rgba(63, 240, 255, ${0.42 * ePulse})`);
    eGlow.addColorStop(1, "rgba(63, 240, 255, 0)");
    ctx.fillStyle = eGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#4d2317";
    ctx.strokeStyle = "#d99166";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#3ff0ff";
    ctx.beginPath();
    ctx.arc(0, 0, 9 + this.emitterPulse * 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '700 10px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = "center";
    ctx.fillStyle = "#bcefff";
    ctx.fillText("ION SOURCE", 0, -34);
    ctx.restore();

    // Collection Chamber vessel
    ctx.save();
    ctx.translate(collector.x, collector.y);
    const r = collector.radius ?? 34;
    const cPulse = 0.7 + 0.3 * Math.sin(simTime * 3.2) + this.collectorPulse * 0.5;
    const cGlow = ctx.createRadialGradient(0, 0, 10, 0, 0, r + 30);
    cGlow.addColorStop(0, `rgba(63, 240, 255, ${0.38 * cPulse})`);
    cGlow.addColorStop(0.6, `rgba(255, 190, 96, ${0.18 * cPulse})`);
    cGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = cGlow;
    ctx.beginPath();
    ctx.arc(0, 0, r + 30, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#182c32";
    ctx.strokeStyle = this.collectorPulse > 0.1 ? "#ffffff" : "#ffcf7d";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rotating vortex rings
    ctx.strokeStyle = "rgba(63, 240, 255, 0.7)";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.lineDashOffset = simTime * 42;
    ctx.beginPath();
    ctx.arc(0, 0, r - 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#8af7ff";
    ctx.beginPath();
    ctx.arc(0, 0, 8 + this.collectorPulse * 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '700 10px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe0a8";
    ctx.fillText("COLLECTOR", 0, -r - 12);
    ctx.restore();
  }

  renderIons(ctx) {
    ctx.save();
    for (const ion of this.ions) {
      // Glowing cyan motion ribbon
      if (ion.trail.length > 1) {
        for (let i = 1; i < ion.trail.length; i++) {
          const t = i / ion.trail.length;
          ctx.strokeStyle = `rgba(63, 240, 255, ${t * 0.55})`;
          ctx.lineWidth = Math.max(1.2, t * 7);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(ion.trail[i - 1].x, ion.trail[i - 1].y);
          ctx.lineTo(ion.trail[i].x, ion.trail[i].y);
          ctx.stroke();
        }
      }

      // Outer halo
      const halo = ctx.createRadialGradient(ion.x, ion.y, 1, ion.x, ion.y, ion.radius + 14);
      halo.addColorStop(0, "rgba(182, 252, 255, 0.92)");
      halo.addColorStop(0.35, "rgba(63, 240, 255, 0.55)");
      halo.addColorStop(1, "rgba(63, 240, 255, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(ion.x, ion.y, ion.radius + 14, 0, Math.PI * 2);
      ctx.fill();

      // Core bead
      ctx.fillStyle = "#e6ffff";
      ctx.beginPath();
      ctx.arc(ion.x, ion.y, ion.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#3ff0ff";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Positive charge glyph
      ctx.fillStyle = "#08414e";
      ctx.font = '700 10px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("+", ion.x, ion.y + 0.5);
    }
    ctx.restore();
  }
}
