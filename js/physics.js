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

export function computeQuadrupoleFieldForce() {
  // Placeholder hook completed in Milestone 13 with full N/S/E/W Coulomb vectors.
  return { x: 0, y: 0, contributingPoles: 0 };
}
