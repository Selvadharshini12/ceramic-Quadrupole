// js/quadrupole.js — Four-pole ceramic electrode assembly (N/S/E/W) and control nodes.

const POLE_ORDER = ["N", "E", "S", "W"];

export class QuadrupoleAssembly {
  constructor(config) {
    this.id = config.id;
    this.label = config.label || `NODE ${config.id}`;
    this.x = config.x;
    this.y = config.y;
    this.radius = config.radius ?? 92;
    this.poleRadius = config.poleRadius ?? 22;
    this.fieldStrength = config.fieldStrength ?? 290;
    this.fieldRange = config.fieldRange ?? 165;
    this.active = Boolean(config.active);
    this.pulsePhase = Math.random() * Math.PI * 2;
    this.switchFlash = 0;
    this.switchCooldown = 0;
    this.hoveredPole = null;

    // Initial quadrupole polarity: alternating N/S (+) and E/W (-).
    this.initialPolarity = {
      N: config.polarity?.N ?? 1,
      E: config.polarity?.E ?? -1,
      S: config.polarity?.S ?? 1,
      W: config.polarity?.W ?? -1
    };
    this.poles = { ...this.initialPolarity };

    // Associated control nodes the player can interact with (E or click).
    this.controlNodes = (config.controlNodes || []).map((n) => ({
      ...n,
      radius: n.radius ?? 22,
      selected: false,
      inRange: false,
      pulse: 0
    }));
  }

  reset() {
    this.poles = { ...this.initialPolarity };
    this.switchFlash = 0;
    this.switchCooldown = 0;
    this.hoveredPole = null;
    for (const node of this.controlNodes) {
      node.pulse = 0;
      node.selected = false;
    }
  }

  alternateAll() {
    if (this.switchCooldown > 0) return false;
    for (const key of POLE_ORDER) {
      this.poles[key] *= -1;
    }
    this.switchFlash = 1;
    this.switchCooldown = 0.09;
    return true;
  }

  togglePole(poleKey) {
    if (!POLE_ORDER.includes(poleKey)) return false;
    this.poles[poleKey] *= -1;
    this.switchFlash = 0.85;
    return true;
  }

  getBalanceRatio() {
    // Returns 1 when dipole pairs alternate cleanly (+,-,+,-), lower when imbalanced.
    const sum = this.poles.N + this.poles.E + this.poles.S + this.poles.W;
    return 1 - Math.abs(sum) / 4;
  }

  getPoleSnapshot() {
    return { ...this.poles };
  }

  triggerNodePulse(node) {
    if (node) {
      node.pulse = 1;
      node.selected = true;
    }
  }

  getPolePositions() {
    return {
      N: { x: this.x, y: this.y - this.radius },
      E: { x: this.x + this.radius, y: this.y },
      S: { x: this.x, y: this.y + this.radius },
      W: { x: this.x - this.radius, y: this.y }
    };
  }

  getPoleHit(px, py) {
    const positions = this.getPolePositions();
    for (const key of POLE_ORDER) {
      const p = positions[key];
      if (Math.hypot(px - p.x, py - p.y) <= this.poleRadius + 10) {
        return key;
      }
    }
    return null;
  }

  getNodeHit(px, py) {
    for (const node of this.controlNodes) {
      if (Math.hypot(px - node.x, py - node.y) <= node.radius + 10) {
        return node;
      }
    }
    return null;
  }

  update(dt, playerPos = null) {
    this.pulsePhase += dt * (this.active ? 3.2 : 1.7);
    if (this.switchFlash > 0) this.switchFlash = Math.max(0, this.switchFlash - dt * 2.8);
    if (this.switchCooldown > 0) this.switchCooldown = Math.max(0, this.switchCooldown - dt);
    for (const node of this.controlNodes) {
      if (node.pulse > 0) node.pulse = Math.max(0, node.pulse - dt * 2.6);
      node.inRange = playerPos
        ? Math.hypot(playerPos.x - node.x, playerPos.y - node.y) <= 130
        : false;
    }
  }

  render(ctx, simTime = 0) {
    const positions = this.getPolePositions();
    ctx.save();

    // Soft field-influence disc
    const fieldGlow = ctx.createRadialGradient(this.x, this.y, 12, this.x, this.y, this.fieldRange);
    const baseAlpha = this.active ? 0.14 : 0.06;
    fieldGlow.addColorStop(0, `rgba(75, 168, 255, ${baseAlpha + this.switchFlash * 0.14})`);
    fieldGlow.addColorStop(0.65, `rgba(63, 240, 255, ${baseAlpha * 0.35})`);
    fieldGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = fieldGlow;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.fieldRange, 0, Math.PI * 2);
    ctx.fill();

    // Outer ceramic mounting ring
    ctx.strokeStyle = this.active ? "rgba(255, 190, 108, 0.58)" : "rgba(182, 104, 66, 0.34)";
    ctx.lineWidth = this.active ? 4 : 2.5;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Inner dashed electric-blue induction ring
    ctx.strokeStyle = this.active ? "rgba(75, 168, 255, 0.55)" : "rgba(75, 168, 255, 0.22)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 9]);
    ctx.lineDashOffset = -simTime * (this.active ? 26 : 10);
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius - 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw curving quadrupole field arcs between adjacent poles
    const pairs = [
      ["N", "E"],
      ["E", "S"],
      ["S", "W"],
      ["W", "N"]
    ];
    for (const [aKey, bKey] of pairs) {
      const a = positions[aKey];
      const b = positions[bKey];
      const same = this.poles[aKey] === this.poles[bKey];
      const midX = this.x + (a.x - this.x + b.x - this.x) * 0.22;
      const midY = this.y + (a.y - this.y + b.y - this.y) * 0.22;

      ctx.strokeStyle = same
        ? "rgba(255, 134, 64, 0.28)"
        : this.active
          ? "rgba(75, 186, 255, 0.52)"
          : "rgba(75, 168, 255, 0.25)";
      ctx.lineWidth = this.active ? 2 : 1.3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(midX, midY, b.x, b.y);
      ctx.stroke();
    }

    // Conduit tethers connecting control nodes to the assembly
    for (const node of this.controlNodes) {
      ctx.strokeStyle = this.active ? "rgba(255, 170, 59, 0.42)" : "rgba(182, 110, 74, 0.24)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(node.x, node.y);
      ctx.lineTo(this.x, this.y);
      ctx.stroke();
      ctx.setLineDash([]);
      this.#renderControlNode(ctx, node);
    }

    // Draw the four ceramic electrodes (N/E/S/W) and inward/outward field arrows
    for (const key of POLE_ORDER) {
      this.#renderForceChevron(ctx, key, positions[key], this.poles[key]);
      this.#renderPole(ctx, key, positions[key], this.poles[key]);
    }

    // Brief switching shock ring
    if (this.switchFlash > 0.05) {
      const expand = (1 - this.switchFlash) * 44;
      ctx.strokeStyle = `rgba(63, 240, 255, ${this.switchFlash * 0.65})`;
      ctx.lineWidth = 2.6 * this.switchFlash;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + expand, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Assembly label tag with active badge
    ctx.font = '700 11px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = "center";
    ctx.fillStyle = this.active ? "#ffcf7d" : "rgba(220, 198, 174, 0.65)";
    ctx.fillText(this.active ? `▸ ${this.label} [ACTIVE]` : this.label, this.x, this.y + this.radius + 36);

    ctx.restore();
  }

  #renderForceChevron(ctx, key, pos, sign) {
    // Positive (+) pushes (+) ions away from electrode (toward center); negative (-) pulls toward electrode.
    const dx = this.x - pos.x;
    const dy = this.y - pos.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / len;
    const uy = dy / len;
    const dist = this.poleRadius + 18 + Math.sin(this.pulsePhase * 2) * 3;
    const cx = pos.x + ux * dist;
    const cy = pos.y + uy * dist;
    const angle = Math.atan2(uy * sign, ux * sign);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = sign > 0 ? "rgba(255, 146, 72, 0.8)" : "rgba(92, 186, 255, 0.85)";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(-5, -5);
    ctx.lineTo(3, 0);
    ctx.lineTo(-5, 5);
    ctx.stroke();
    ctx.restore();
  }

  #renderPole(ctx, key, pos, sign) {
    const isPos = sign > 0;
    const isHovered = this.hoveredPole === key;
    const r = this.poleRadius + (isHovered ? 3 : 0);

    // Glow halo
    const glow = ctx.createRadialGradient(pos.x, pos.y, 4, pos.x, pos.y, r + 16);
    if (isPos) {
      glow.addColorStop(0, "rgba(255, 128, 52, 0.55)");
      glow.addColorStop(1, "rgba(255, 128, 52, 0)");
    } else {
      glow.addColorStop(0, "rgba(66, 168, 255, 0.58)");
      glow.addColorStop(1, "rgba(66, 168, 255, 0)");
    }
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r + 16, 0, Math.PI * 2);
    ctx.fill();

    // Ceramic coil cap
    const grad = ctx.createRadialGradient(pos.x - 5, pos.y - 6, 3, pos.x, pos.y, r);
    if (isPos) {
      grad.addColorStop(0, "#ffd2a8");
      grad.addColorStop(0.55, "#c95b2b");
      grad.addColorStop(1, "#5c1f0f");
    } else {
      grad.addColorStop(0, "#c8edff");
      grad.addColorStop(0.55, "#2b78cc");
      grad.addColorStop(1, "#122b54");
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = isHovered ? 3 : this.active ? 2.4 : 1.7;
    ctx.strokeStyle = isHovered
      ? "#ffffff"
      : isPos
        ? "#ffba75"
        : "#8ad4ff";
    ctx.stroke();

    // Engraved pole glyph (N/S/E/W + sign)
    ctx.fillStyle = "#fff8ee";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '700 11px "Cascadia Code", Consolas, monospace';
    ctx.fillText(key, pos.x, pos.y - 6);
    ctx.font = '700 15px "Cascadia Code", Consolas, monospace';
    ctx.fillText(isPos ? "+" : "−", pos.x, pos.y + 8);
  }

  #renderControlNode(ctx, node) {
    const pulse = 0.5 + 0.5 * Math.sin(this.pulsePhase * 1.4);
    ctx.save();
    ctx.translate(node.x, node.y);

    // Outer interact ring
    ctx.strokeStyle = node.inRange
      ? `rgba(255, 207, 125, ${0.72 + pulse * 0.28})`
      : this.active
        ? `rgba(63, 240, 255, ${0.42 + pulse * 0.35})`
        : "rgba(217, 145, 102, 0.35)";
    ctx.lineWidth = node.inRange ? 3 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, node.radius + 5 + node.pulse * 8, 0, Math.PI * 2);
    ctx.stroke();

    // Hexagonal ceramic console pad
    ctx.fillStyle = this.active ? "#1f353d" : "#2c1e17";
    ctx.strokeStyle = this.active ? "#3ff0ff" : "#b8744a";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const px = Math.cos(a) * node.radius;
      const py = Math.sin(a) * node.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = this.active ? "#aef8ff" : "#e3cbb0";
    ctx.font = '700 10px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(node.label || "CTRL", 0, 1);

    if (node.inRange) {
      ctx.fillStyle = "rgba(18, 12, 9, 0.9)";
      ctx.strokeStyle = "#ffcf7d";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-24, -node.radius - 26, 48, 18, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffcf7d";
      ctx.font = '700 10px "Cascadia Code", Consolas, monospace';
      ctx.fillText("PRESS E", 0, -node.radius - 17);
    }

    ctx.restore();
  }
}

export { POLE_ORDER };
