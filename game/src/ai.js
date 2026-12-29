// Curling Clash — AI opponent: draws to the house, takes out your best stone.
import { HOUSE, START, FRICTION, dist } from "./config.js";

export function aiShot(stones) {
  let tx = HOUSE.x + (Math.random() * 56 - 28);
  let ty = HOUSE.y + (Math.random() * 56 - 28);
  const yourBest = stones.filter(s => s.team === "you")
    .sort((a, b) => dist(a, HOUSE) - dist(b, HOUSE))[0];
  const takeout = yourBest && dist(yourBest, HOUSE) < 46 && Math.random() < 0.55;
  if (takeout) { tx = yourBest.x; ty = yourBest.y; }
  const dx = tx - START.x, dy = ty - START.y;
  const d = Math.hypot(dx, dy);
  // Invert friction to pick the delivery weight, then add human-ish error.
  let v = Math.sqrt(2 * FRICTION * d);
  v *= takeout ? 1.12 + Math.random() * 0.12 : 0.96 + Math.random() * 0.09;
  const ang = Math.atan2(dy, dx) + (Math.random() * 0.035 - 0.0175);
  return { vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, spin: (Math.random() * 2 - 1) * 0.5 };
}
