// Curling Clash — rink geometry and physics constants.
export const W = 430;
export const H = 640;
export const HOUSE = { x: W / 2, y: 150 };       // centre of the house
export const R_HOUSE = [86, 58, 30, 13];          // ring radii, outer to inner
export const START = { x: W / 2, y: H - 150 };    // delivery point
export const R_STONE = 15;
export const FRICTION = 62;                       // px/s^2 deceleration on ice
export const SWEEP_FRICTION = 30;                 // deceleration while sweeping
export const STOP_V = 4;
export const ENDS = 3;
export const PER_END = 4;                         // stones per team per end
export const TEAM = {
  you: { name: "You", color: "#e23b3b", dark: "#a31f1f", emoji: "🔴" },
  ai: { name: "AI", color: "#2f7fe0", dark: "#1a56a3", emoji: "🔵" },
};
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
