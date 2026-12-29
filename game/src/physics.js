// Stone physics: friction, curl, sweeping and collisions.
//
// A stone is a plain object { team, x, y, vx, vy, spin, angle, moving, out }.
// spin is -1..1 (negative curls left, positive curls right). The simulation
// runs in small fixed sub-steps so collisions stay stable even at takeout
// weight, and the same integrator powers the aiming trajectory preview, so
// what the preview shows is what the stone will actually do (until it hits
// something).

import { SHEET, STONE, clamp, dist } from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: 0, moving: false, out: false };
}

export function launch(stone, aimAngle, speed, spin) {
  stone.vx = Math.sin(aimAngle) * speed;
  stone.vy = -Math.cos(aimAngle) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.out = false;
}

const speedOf = (s) => Math.hypot(s.vx, s.vy);

// Advance one stone by dt seconds. `swept` lowers the friction for this step
// (someone is sweeping in front of it). Returns true while it still moves.
function stepStone(s, dt, swept) {
  const speed = speedOf(s);
  if (speed <= 0) { s.moving = false; return false; }

  // Curl: sideways acceleration perpendicular to travel, growing as the
  // stone slows down. The factor is capped so a dying stone does not hook
  // absurdly in its last few units.
  const bite = clamp(150 / (speed + 60), 0.45, 1.9);
  const curl = s.spin * STONE.curlStrength * bite;
  const px = -s.vy / speed; // unit vector to the right of travel
  const py = s.vx / speed;
  // Positive spin bends the stone to the right of its travel (heading up
  // the sheet, that is towards +x), negative spin to the left.
  s.vx += px * curl * dt;
  s.vy += py * curl * dt;

  // Friction opposes travel and can stop the stone, never reverse it.
  const friction = STONE.friction * (swept ? STONE.sweptFrictionFactor : 1);
  const newSpeed = speedOf(s);
  const slowed = Math.max(0, newSpeed - friction * dt);
  if (slowed <= STONE.stopSpeed) {
    s.vx = 0; s.vy = 0; s.moving = false;
    return false;
  }
  s.vx *= slowed / newSpeed;
  s.vy *= slowed / newSpeed;

  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.angle += s.spin * dt * 1.6;
  return true;
}

// Equal-mass elastic collision with a touch of energy loss. The struck stone
// also picks up a little of the shooter's rotation, as on real ice.
function collide(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const minD = STONE.radius * 2;
  if (d === 0 || d >= minD) return false;
  const nx = dx / d;
  const ny = dy / d;
  // Separate the overlap first so stones never stick together.
  const push = (minD - d) / 2;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  // Exchange the velocity components along the line of centres.
  const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (rel <= 0) return true; // already separating
  const impulse = rel * STONE.restitution;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  b.spin = clamp(b.spin + a.spin * 0.35, -1, 1);
  a.spin *= 0.55;
  a.moving = speedOf(a) > STONE.stopSpeed;
  b.moving = speedOf(b) > STONE.stopSpeed;
  if (!a.moving) { a.vx = 0; a.vy = 0; }
  return true;
}

// A stone leaves play if it is knocked off the side of the sheet or through
// the back of the house. (The hog-line rule for the delivered stone is
// applied by the match logic once everything stops.)
function markOut(s) {
  if (s.out) return;
  if (s.x < SHEET.left - 6 || s.x > SHEET.right + 6 || s.y < SHEET.top - 34) {
    s.out = true;
    s.moving = false;
    s.vx = 0; s.vy = 0;
  }
}

// Simulate all stones for dt seconds. `sweepingTeam` is the team currently
// sweeping (only its own moving stones get the slick ice), or null.
// Returns true if anything is still moving.
export function stepWorld(stones, dt, sweepingTeam) {
  const subSteps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / subSteps;
  for (let i = 0; i < subSteps; i++) {
    for (const s of stones) {
      if (s.out || !s.moving) continue;
      stepStone(s, h, sweepingTeam === s.team);
      markOut(s);
    }
    for (let a = 0; a < stones.length; a++) {
      for (let b = a + 1; b < stones.length; b++) {
        if (stones[a].out || stones[b].out) continue;
        if (stones[a].moving || stones[b].moving) collide(stones[a], stones[b]);
      }
    }
  }
  return stones.some((s) => s.moving && !s.out);
}

// Where would a stone launched with these settings come to rest, ignoring
// collisions? Used for the dotted aiming preview and by the AI.
export function previewPath(aimAngle, speed, spin, swept = false) {
  const ghost = makeStone('red', SHEET.centreX, SHEET.hackY);
  launch(ghost, aimAngle, speed, spin);
  const points = [{ x: ghost.x, y: ghost.y }];
  let t = 0;
  while (ghost.moving && t < 14) {
    stepStone(ghost, 1 / 60, swept);
    t += 1 / 60;
    if (points.length === 0 || dist(ghost.x, ghost.y, points[points.length - 1].x, points[points.length - 1].y) > 26) {
      points.push({ x: ghost.x, y: ghost.y });
    }
    if (ghost.x < SHEET.left - 30 || ghost.x > SHEET.right + 30 || ghost.y < SHEET.top - 40) break;
  }
  return { points, rest: { x: ghost.x, y: ghost.y } };
}

// Curling scoring: only stones touching the house count. The team with the
// stone closest to the button scores one point for each of its stones that
// lies closer than the opponent's best stone.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter((s) => !s.out)
    .map((s) => ({ team: s.team, d: dist(s.x, s.y, SHEET.centreX, SHEET.houseY) }))
    .filter((s) => s.d <= SHEET.houseRadii[0] + STONE.radius)
    .sort((a, b) => a.d - b.d);
  if (inHouse.length === 0) return { team: null, points: 0, counting: [] };
  const winner = inHouse[0].team;
  const opponentBest = inHouse.find((s) => s.team !== winner);
  const limit = opponentBest ? opponentBest.d : Infinity;
  const counting = inHouse.filter((s) => s.team === winner && s.d < limit);
  return { team: winner, points: counting.length, counting };
}

// The stones of `team` that would count right now (for the HUD's live read).
export function shotStone(stones) {
  let best = null;
  for (const s of stones) {
    if (s.out) continue;
    const d = dist(s.x, s.y, SHEET.centreX, SHEET.houseY);
    if (d <= SHEET.houseRadii[0] + STONE.radius && (!best || d < best.d)) {
      best = { stone: s, d };
    }
  }
  return best;
}
