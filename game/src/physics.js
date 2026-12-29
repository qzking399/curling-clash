// Curling Clash — stone physics: friction, curl from spin, collisions.
import { W, R_STONE, FRICTION, SWEEP_FRICTION, STOP_V } from "./config.js";

export function stepStones(stones, dt, sweeping, trail) {
  let anyMoving = false;
  for (const s of stones) {
    if (!s.moving) continue;
    anyMoving = true;
    const sp = Math.hypot(s.vx, s.vy);
    if (sp < STOP_V) { s.moving = false; s.vx = s.vy = 0; continue; }
    // Spin curls the stone sideways, stronger as it slows — the classic curl.
    const curl = s.spin * 26 * Math.min(1, 130 / Math.max(sp, 40));
    s.vx += (-s.vy / sp) * curl * dt;
    s.vy += (s.vx / sp) * curl * dt;
    // Sweeping polishes the ice ahead of the stone: less friction, straighter line.
    const fr = sweeping && s.team === "you" ? SWEEP_FRICTION : FRICTION;
    const ns = Math.max(0, sp - fr * dt);
    s.vx *= ns / sp; s.vy *= ns / sp;
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (sweeping && s.team === "you") trail.push({ x: s.x, y: s.y + R_STONE, life: 1 });
    // Side boards bounce weakly; the back line stops stones dead-ish.
    if (s.x < R_STONE) { s.x = R_STONE; s.vx = Math.abs(s.vx) * 0.45; }
    if (s.x > W - R_STONE) { s.x = W - R_STONE; s.vx = -Math.abs(s.vx) * 0.45; }
    if (s.y < R_STONE) { s.y = R_STONE; s.vy = Math.abs(s.vy) * 0.35; }
  }
  collide(stones);
  return anyMoving;
}

// Equal-mass elastic collisions with a little energy loss — takeouts work.
function collide(stones) {
  for (let i = 0; i < stones.length; i++) for (let j = i + 1; j < stones.length; j++) {
    const a = stones[i], b = stones[j];
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy), min = R_STONE * 2;
    if (d === 0 || d >= min) continue;
    const nx = dx / d, ny = dy / d, overlap = (min - d) / 2;
    a.x -= nx * overlap; a.y -= ny * overlap;
    b.x += nx * overlap; b.y += ny * overlap;
    const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (rel >= 0) continue;
    const imp = -rel * 0.92;
    a.vx -= imp * nx; a.vy -= imp * ny;
    b.vx += imp * nx; b.vy += imp * ny;
    a.moving = b.moving = true;
    b.spin *= 0.4;
  }
}

// Preview path for aiming: same friction/curl model, no collisions.
export function previewPath(x, y, vx, vy, spin) {
  const pts = [{ x, y }];
  for (let i = 0; i < 130; i++) {
    const sp = Math.hypot(vx, vy);
    if (sp < STOP_V) break;
    const curl = spin * 26 * Math.min(1, 130 / Math.max(sp, 40));
    vx += (-vy / sp) * curl * 0.045;
    vy += (vx / sp) * curl * 0.045;
    const ns = Math.max(0, sp - FRICTION * 0.045);
    vx *= ns / sp; vy *= ns / sp;
    x += vx * 0.045; y += vy * 0.045;
    pts.push({ x, y });
    if (y < 10) break;
  }
  return pts;
}
