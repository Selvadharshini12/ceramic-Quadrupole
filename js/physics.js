// js/physics.js — Ion velocity integration, tube drift flow, damping, and clamping.

const MAX_ION_SPEED = 240;
const MIN_DRIFT_SPEED = 52;

export function getClosestPointOnPolyline(px, py, points) {
  let bestDistSq = Infinity;
  let best = {
    x: points[0].x,
    y: points[0].y,
    tx: 1,
    ty: 0,
    nx: 0,
    ny: -1,
    dist: 0,
    segmentIndex: 0
  };

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const segLenSq = vx * vx + vy * vy;
    const t = segLenSq > 0.0001
      ? Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / segLenSq))
      : 0;
    const cx = a.x + vx * t;
    const cy = a.y + vy * t;
    const dx = px - cx;
    const dy = py - cy;
    const distSq = dx * dx + dy * dy;

    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      const segLen = Math.max(0.0001, Math.sqrt(segLenSq));
      const tx = vx / segLen;
      const ty = vy / segLen;
      best = {
        x: cx,
        y: cy,
        tx,
        ty,
        nx: -ty,
        ny: tx,
        dist: Math.sqrt(distSq),
        segmentIndex: i
      };
    }
  }
  return best;
}

export function getFirstSegmentDirection(points) {
  if (!points || points.length < 2) return { x: 1, y: 0 };
  const dx = points[1].x - points[0].x;
  const dy = points[1].y - points[0].y;
  const len = Math.max(0.0001, Math.hypot(dx, dy));
  return { x: dx / len, y: dy / len };
}

export function integrateIonMotion(ion, dt, centerline, extraForce = { x: 0, y: 0 }, flowSpeed = 115) {
  const nearest = getClosestPointOnPolyline(ion.x, ion.y, centerline);
  ion.progressIndex = Math.max(ion.progressIndex, nearest.segmentIndex);

  // Soft pneumatic kiln draft pushes ions gently down the conduit.
  const targetVx = nearest.tx * flowSpeed;
  const targetVy = nearest.ty * flowSpeed;
  const flowBlend = 1.65 * dt;

  ion.vx += (targetVx - ion.vx) * flowBlend + extraForce.x * dt;
  ion.vy += (targetVy - ion.vy) * flowBlend + extraForce.y * dt;

  // Viscous drag prevents runaway oscillation inside tight corners.
  const drag = Math.exp(-0.55 * dt);
  ion.vx *= drag;
  ion.vy *= drag;

  const speed = Math.hypot(ion.vx, ion.vy);
  if (speed > MAX_ION_SPEED) {
    ion.vx = (ion.vx / speed) * MAX_ION_SPEED;
    ion.vy = (ion.vy / speed) * MAX_ION_SPEED;
  } else if (speed < MIN_DRIFT_SPEED) {
    ion.vx = nearest.tx * MIN_DRIFT_SPEED;
    ion.vy = nearest.ty * MIN_DRIFT_SPEED;
  }

  ion.x += ion.vx * dt;
  ion.y += ion.vy * dt;
  ion.age += dt;
  if (ion.hitCooldown > 0) ion.hitCooldown = Math.max(0, ion.hitCooldown - dt);

  return nearest;
}

export function computeQuadrupoleFieldForce(ion, assemblies = [], energyRatio = 1) {
  let fx = 0;
  let fy = 0;
  let contributingPoles = 0;
  const activeLines = [];

  // Field potency smoothly drops if the operator depletes field energy.
  const powerScale = 0.25 + 0.75 * Math.max(0, Math.min(1, energyRatio));

  for (const assembly of assemblies) {
    const dxCenter = ion.x - assembly.x;
    const dyCenter = ion.y - assembly.y;
    const distCenter = Math.hypot(dxCenter, dyCenter);
    if (distCenter > assembly.fieldRange * 1.15) continue;

    const rangeFalloff = 1 - Math.min(1, distCenter / (assembly.fieldRange * 1.15));
    const polePositions = assembly.getPolePositions();
    const poleKeys = ["N", "E", "S", "W"];

    for (const key of poleKeys) {
      const polePos = polePositions[key];
      const poleSign = assembly.poles[key];
      const dx = ion.x - polePos.x;
      const dy = ion.y - polePos.y;
      const distSq = dx * dx + dy * dy + 900; // Softened core avoids infinity singularity
      const dist = Math.sqrt(distSq);

      // Like charges repel (+ * + => positive outward vector), opposite attract.
      const directionSign = ion.charge * poleSign;
      const strength = (assembly.fieldStrength * 1350 * powerScale * rangeFalloff) / distSq;
      const pfx = (dx / dist) * strength * directionSign;
      const pfy = (dy / dist) * strength * directionSign;

      fx += pfx;
      fy += pfy;
      contributingPoles += 1;

      if (dist < assembly.radius * 1.35 && Math.hypot(pfx, pfy) > 28) {
        activeLines.push({
          x1: polePos.x,
          y1: polePos.y,
          x2: ion.x,
          y2: ion.y,
          repulsive: directionSign > 0
        });
      }
    }

    // Gentle quadrupole balancing centering factor when N/S & E/W alternate properly.
    const balance = typeof assembly.getBalanceRatio === "function" ? assembly.getBalanceRatio() : 1;
    if (balance >= 0.99 && distCenter < assembly.radius) {
      fx -= dxCenter * 0.22 * powerScale;
      fy -= dyCenter * 0.22 * powerScale;
    }
  }

  // Clamp maximum instantaneous electrostatic acceleration for fair playability.
  const mag = Math.hypot(fx, fy);
  const maxForce = 290;
  if (mag > maxForce) {
    fx = (fx / mag) * maxForce;
    fy = (fy / mag) * maxForce;
  }

  return { x: fx, y: fy, contributingPoles, activeLines };
}
