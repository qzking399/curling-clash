// Curling Clash — shared constants for the sheet, the stones and the match.
//
// The whole game is drawn on one portrait canvas (760 x 1080 logical units)
// and scaled by CSS to fit the window, so every module can work in the same
// coordinate space: x grows to the right, y grows down the sheet, and a stone
// is always delivered from the hack at the bottom towards the house at the
// top. Distances are in canvas units, speeds in units per second.

export const VIEW = { width: 760, height: 1080 };

// The ice sheet. The house (the target rings) is centred near the top, the
// hack (where stones are delivered from) near the bottom.
export const SHEET = {
  left: 96,
  right: 664,
  top: 104,
  bottom: 884,
  centreX: 380,
  houseY: 282,
  houseRadii: [148, 98, 52, 20], // 12-foot, 8-foot, 4-foot, button
  teeY: 282,
  backY: 128,
  hogY: 640, // a delivered stone that stops short of this line is removed
  hackY: 806,
};

export const STONE = {
  radius: 25,
  // Ice friction as a constant deceleration. With the hack-to-button distance
  // of about 524 units, a draw to the button needs roughly
  // sqrt(2 * friction * distance) of launch speed, which the power curve
  // below is tuned around.
  friction: 58,
  sweptFrictionFactor: 0.78, // sweeping in front of the stone slicks the ice
  restitution: 0.94, // stone-on-stone collisions are nearly elastic
  stopSpeed: 4, // below this a stone is considered at rest
  // Sideways acceleration from rotation ("curl"). It bites harder as the
  // stone slows, which is what makes a real stone bend late in its run.
  curlStrength: 26,
};

// Launch speed for power 0..1. The curve is deliberately long at the draw
// end: most of the drag range maps to gentle draws around the house, and
// only the last stretch reaches takeout weight.
export function launchSpeed(power) {
  const p = Math.min(1, Math.max(0, power));
  return 118 + 330 * Math.pow(p, 1.55);
}

// Inverse of launchSpeed, used by the AI to ask for a speed and get a power.
export function powerForSpeed(speed) {
  const t = (speed - 118) / 330;
  return Math.min(1, Math.max(0, Math.pow(Math.max(0, t), 1 / 1.55)));
}

export const MATCH = {
  ends: 3,
  stonesPerEnd: 4, // per team, per end
  teams: ['red', 'blue'], // red is the player, blue is the AI
};

export const COLOURS = {
  red: { main: '#d7263d', dark: '#8f1425', light: '#ff7a8a', name: 'RED' },
  blue: { main: '#1d6fd1', dark: '#0f4384', light: '#7db8f5', name: 'BLUE' },
  ice: '#eaf4fb',
  iceEdge: '#c9e2f2',
  board: '#123a5c',
  ink: '#10263c',
  paper: '#f7fbff',
  gold: '#f2b234',
};

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
