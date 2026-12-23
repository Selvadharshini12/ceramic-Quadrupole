// js/collision.js — Winding ceramic tube boundary collision, segment distance, and circle checks.

import { getClosestPointOnPolyline } from "./physics.js";

export function pointToSegmentDistance(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq > 0.0001
    ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq))
    : 0;
  const cx = ax + vx * t;
  const cy = ay + vy * t;
  return {
    dist: Math.hypot(px - cx, py - cy),
    x: cx,
    y: cy,
    t
  };
}

export function circlesOverlap(a, b, extraPadding = 0) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const rSum = (a.radius || 0) + (b.radius || 0) + extraPadding;
  return dx * dx + dy * dy <= rSum * rSum;
}

export function resolveIonTubeCollision(ion, tubePoints, halfWidth, restitution = 0.62) {
  const nearest = getClosestPointOnPolyline(ion.x, ion.y, tubePoints);
  const maxDist = Math.max(8, halfWidth - ion.radius);

  if (nearest.dist <= maxDist) {
    return { collided: false, nearest };
  }

  // Push ion back inside the winding ceramic conduit along the radial normal.
  const dx = ion.x - nearest.x;
  const dy = ion.y - nearest.y;
  const dist = Math.max(0.0001, Math.hypot(dx, dy));
  const nx = dx / dist;
  const ny = dy / dist;

  ion.x = nearest.x + nx * maxDist;
  ion.y = nearest.y + ny * maxDist;

  // Reflect outward velocity component with ceramic damping.
  const vn = ion.vx * nx + ion.vy * ny;
  if (vn > 0) {
    ion.vx -= (1 + restitution) * vn * nx;
    ion.vy -= (1 + restitution) * vn * ny;
  }

  const impactSpeed = Math.abs(vn);
  const contactX = nearest.x + nx * halfWidth;
  const contactY = nearest.y + ny * halfWidth;

  return {
    collided: true,
    impactSpeed,
    contactX,
    contactY,
    normalX: -nx,
    normalY: -ny,
    nearest
  };
}

export function renderCeramicTube(ctx, points, halfWidth, theme = "kiln1") {
  if (!points || points.length < 2) return;
  const isShadow = theme === "kiln2";
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
  };

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Deep drop shadow under conduit
  trace();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.56)";
  ctx.lineWidth = halfWidth * 2 + 26;
  ctx.stroke();

  // Outer terracotta casing
  trace();
  ctx.strokeStyle = isShadow ? "#5e2216" : "#74301d";
  ctx.lineWidth = halfWidth * 2 + 16;
  ctx.stroke();

  // Glazed rim highlight
  trace();
  ctx.strokeStyle = isShadow ? "#a4472c" : "#bf6942";
  ctx.lineWidth = halfWidth * 2 + 7;
  ctx.stroke();

  // Dark inner ceramic bore
  trace();
  ctx.strokeStyle = isShadow ? "#161010" : "#181312";
  ctx.lineWidth = halfWidth * 2;
  ctx.stroke();

  // Faint cyan interior glaze reflection along centerline
  trace();
  ctx.strokeStyle = "rgba(63, 240, 255, 0.14)";
  ctx.lineWidth = 2.4;
  ctx.setLineDash([12, 16]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle decorative copper/ceramic flange collars along joints
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    ctx.fillStyle = "rgba(217, 145, 102, 0.16)";
    ctx.beginPath();
    ctx.arc(p.x, p.y, halfWidth + 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
