// Curling Clash — match flow and input.
//
// You are red, the AI is blue. A match is 3 ends; in each end both sides
// throw 4 stones, alternating, with the team holding the hammer throwing
// last. The hammer swaps every end. Only the team with the stone closest to
// the button scores, one point per stone closer than the opponent's best.
//
// Controls: drag on the ice to aim (sideways movement is damped for fine
// aim, pulling down builds power on a long curve) and release to throw, or
// use the arrow keys and Space. Q/E or the slider set the curl, and holding
// S, the SWEEP button, or the ice itself while your stone slides sweeps in
// front of it to carry it further.

import { VIEW, SHEET, MATCH, launchSpeed, clamp } from './config.js';
import { makeStone, launch, stepWorld, scoreEnd } from './physics.js';
import { chooseShot } from './ai.js';
import { draw, UI } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const other = (team) => (team === 'red' ? 'blue' : 'red');
const teamName = (team) => (team === 'red' ? 'RED' : 'BLUE');

const state = {
  stones: [],
  scores: { red: 0, blue: 0 },
  end: 1,
  hammer: 'red',
  turn: 'blue',
  thrown: { red: 0, blue: 0 },
  stonesLeft: { red: MATCH.stonesPerEnd, blue: MATCH.stonesPerEnd },
  phase: 'aim', // aim | moving | aiWait | banner | over
  aim: 0,
  power: 0.54,
  spin: 0.4,
  sweeping: false,
  sweepMarks: [],
  message: '',
  hint: 'Drag to aim · release to throw · arrow keys aim/power · Q/E curl · hold S to sweep',
  banner: null,
  time: 0,
  preset: false,
};

let activeStone = null;
let aiTimer = 0;
let bannerTimer = 0;
let sweepHeld = false;
let markTimer = 0;
let aiWillSweep = false;

function syncCounts() {
  state.stonesLeft.red = MATCH.stonesPerEnd - state.thrown.red;
  state.stonesLeft.blue = MATCH.stonesPerEnd - state.thrown.blue;
}

function promptForTurn() {
  if (state.turn === 'red') {
    state.message = state.thrown.red === MATCH.stonesPerEnd - 1 && state.hammer === 'red'
      ? 'Last stone — the hammer is yours. Make it count!'
      : 'Your shot — drag to aim, release to throw';
  } else {
    state.message = 'Blue is reading the house…';
  }
}

function startEnd(end, hammer) {
  state.end = end;
  state.hammer = hammer;
  state.stones = [];
  state.thrown = { red: 0, blue: 0 };
  state.sweepMarks = [];
  state.banner = null;
  activeStone = null;
  syncCounts();
  // The team without the hammer throws first.
  state.turn = other(hammer);
  state.aim = 0;
  state.power = 0.54;
  if (state.turn === 'blue') {
    state.phase = 'aiWait';
    aiTimer = 1.2;
  } else {
    state.phase = 'aim';
  }
  promptForTurn();
}

function startMatch() {
  state.scores = { red: 0, blue: 0 };
  startEnd(1, 'red');
  state.message = 'End 1 — blue throws first, you hold the hammer 🔨';
}

function throwStone(team, aim, power, spin, call = '') {
  const stone = makeStone(team, SHEET.centreX, SHEET.hackY);
  launch(stone, aim, launchSpeed(power), spin);
  state.stones.push(stone);
  state.thrown[team]++;
  syncCounts();
  activeStone = stone;
  state.phase = 'moving';
  state.sweeping = false;
  aiWillSweep = team === 'blue' && call !== 'takeout' && Math.random() < 0.75;
  if (team === 'red') {
    state.message = 'Stone away! Hold S or the ice to sweep 🧹';
  } else {
    const calls = { takeout: 'Blue calls the takeout!', guard: 'Blue throws a guard…', draw: 'Blue draws towards the button…' };
    state.message = calls[call] || 'Blue stone away…';
  }
}

function settle() {
  state.sweeping = false;
  // Hog-line rule: a delivered stone that stops short of the hog line
  // (and touches nothing on the way) is removed from play.
  let note = '';
  if (activeStone && !activeStone.out && activeStone.y > SHEET.hogY) {
    activeStone.out = true;
    note = activeStone.team === 'red' ? 'Hogged! Too light — stone removed.' : 'Blue hogged it — stone removed.';
  }
  activeStone = null;

  const endDone = state.thrown.red >= MATCH.stonesPerEnd && state.thrown.blue >= MATCH.stonesPerEnd;
  if (endDone) {
    finishEnd();
    return;
  }
  state.turn = other(state.turn);
  state.aim = 0;
  state.power = 0.54;
  if (state.turn === 'blue') {
    state.phase = 'aiWait';
    aiTimer = 1.15;
  } else {
    state.phase = 'aim';
  }
  promptForTurn();
  if (note) state.message = note;
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  if (result.team) state.scores[result.team] += result.points;
  const lead = state.scores.red === state.scores.blue
    ? `All square at ${state.scores.red}–${state.scores.blue}`
    : state.scores.red > state.scores.blue
      ? `You lead ${state.scores.red}–${state.scores.blue}`
      : `Blue leads ${state.scores.blue}–${state.scores.red}`;

  if (state.end >= MATCH.ends) {
    state.phase = 'over';
    const won = state.scores.red > state.scores.blue;
    const tied = state.scores.red === state.scores.blue;
    state.banner = {
      title: tied ? '🤝 MATCH TIED' : won ? '🏆 YOU WIN!' : 'BLUE WINS',
      sub: `Final score — RED ${state.scores.red} · BLUE ${state.scores.blue}`,
      action: 'CLICK OR PRESS SPACE TO PLAY AGAIN',
    };
    state.message = tied ? 'Honours even. One more match?' : won ? 'Champion of the sheet! 🥌' : 'Blue takes this one — run it back?';
    return;
  }
  state.phase = 'banner';
  bannerTimer = 5;
  state.banner = {
    title: result.team
      ? `END ${state.end} — ${teamName(result.team)} SCORES ${result.points}`
      : `END ${state.end} — BLANKED`,
    sub: result.team ? `Closest stones count · ${lead}` : `No stone in the house · ${lead}`,
    action: `CLICK FOR END ${state.end + 1} · HAMMER TO ${teamName(other(state.hammer))}`,
  };
  state.message = result.team === 'red' ? 'Points on the board! 🎉' : result.team === 'blue' ? 'Blue scores — answer back next end.' : 'Blank end — nobody scores.';
}

function advance() {
  if (state.phase === 'banner') startEnd(state.end + 1, other(state.hammer));
  else if (state.phase === 'over') startMatch();
}

function update(dt) {
  state.time += dt;
  if (state.preset) return; // screenshot scenes stay frozen in their pose

  for (const m of state.sweepMarks) m.life -= dt * 0.35;
  state.sweepMarks = state.sweepMarks.filter((m) => m.life > 0);

  if (state.phase === 'aiWait') {
    aiTimer -= dt;
    if (aiTimer <= 0) {
      const shot = chooseShot(state.stones, state.stonesLeft.blue);
      state.aim = shot.aim;
      state.power = shot.power;
      state.spin = shot.spin;
      throwStone('blue', shot.aim, shot.power, shot.spin, shot.call);
    }
    return;
  }
  if (state.phase === 'banner') {
    bannerTimer -= dt;
    if (bannerTimer <= 0) advance();
    return;
  }
  if (state.phase !== 'moving') return;

  const moving = state.stones.find((s) => s.moving && !s.out);
  if (moving && moving.team === 'red') state.sweeping = sweepHeld;
  else if (moving && moving.team === 'blue') {
    // Blue sweeps its draws once they slow down, like a real front end.
    state.sweeping = aiWillSweep && Math.hypot(moving.vx, moving.vy) < 120 && moving.y > SHEET.houseY + 40;
  } else state.sweeping = false;

  if (state.sweeping && moving) {
    markTimer -= dt;
    if (markTimer <= 0) {
      markTimer = 0.055;
      state.sweepMarks.push({ x: moving.x, y: moving.y - 34, life: 1 });
      if (state.sweepMarks.length > 90) state.sweepMarks.shift();
    }
  }
  const stillMoving = stepWorld(state.stones, dt, state.sweeping && moving ? moving.team : null);
  if (!stillMoving) settle();
}

// ---- Input ---------------------------------------------------------------

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * VIEW.width,
    y: (event.clientY - rect.top) / rect.height * VIEW.height,
  };
}
const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

let drag = null; // { kind: 'aim' | 'curl' | 'sweep', startX, startY, aim0, power0, moved }

canvas.addEventListener('pointerdown', (event) => {
  const p = toLogical(event);
  canvas.setPointerCapture(event.pointerId);
  if (state.phase === 'banner' || state.phase === 'over') { advance(); return; }
  if (inside(p, UI.sweepButton)) { sweepHeld = true; drag = { kind: 'sweep' }; return; }
  if (inside(p, UI.throwButton)) {
    if (state.phase === 'aim' && state.turn === 'red') throwStone('red', state.aim, state.power, state.spin);
    return;
  }
  const track = UI.curlTrack;
  if (p.x >= track.x - 24 && p.x <= track.x + track.w + 24 && Math.abs(p.y - (track.y + 5)) < 30) {
    drag = { kind: 'curl' };
    setSpinFromX(p.x);
    return;
  }
  if (state.phase === 'moving') { sweepHeld = true; drag = { kind: 'sweep' }; return; }
  if (state.phase === 'aim' && state.turn === 'red' && p.y < UI.panel.y) {
    drag = { kind: 'aim', startX: p.x, startY: p.y, aim0: state.aim, power0: state.power, moved: 0 };
  }
});

function setSpinFromX(x) {
  const track = UI.curlTrack;
  state.spin = clamp(((x - track.x) / track.w) * 2 - 1, -1, 1);
}

canvas.addEventListener('pointermove', (event) => {
  if (!drag) return;
  const p = toLogical(event);
  if (drag.kind === 'curl') { setSpinFromX(p.x); return; }
  if (drag.kind !== 'aim') return;
  const dx = p.x - drag.startX;
  const dy = p.y - drag.startY;
  drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
  // Sideways drag is heavily damped so aim can be feathered; pulling down
  // builds power along a long, forgiving curve.
  state.aim = clamp(drag.aim0 + dx * 0.00042, -0.3, 0.3);
  state.power = clamp(drag.power0 + dy * 0.0015, 0.05, 1);
});

function endDrag() {
  if (!drag) return;
  const wasAim = drag.kind === 'aim' && drag.moved > 26;
  if (drag.kind === 'sweep') sweepHeld = false;
  drag = null;
  if (wasAim && state.phase === 'aim' && state.turn === 'red') {
    throwStone('red', state.aim, state.power, state.spin);
  }
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) event.preventDefault();
  if (key === 's') { sweepHeld = true; return; }
  if (state.phase === 'banner' || state.phase === 'over') {
    if (key === ' ' || key === 'enter') advance();
    return;
  }
  if (key === 'r') { startMatch(); return; }
  if (state.phase !== 'aim' || state.turn !== 'red') return;
  const fine = event.shiftKey ? 0.35 : 1;
  if (key === 'arrowleft') state.aim = clamp(state.aim - 0.005 * fine, -0.3, 0.3);
  else if (key === 'arrowright') state.aim = clamp(state.aim + 0.005 * fine, -0.3, 0.3);
  else if (key === 'arrowup') state.power = clamp(state.power + 0.02 * fine, 0.05, 1);
  else if (key === 'arrowdown') state.power = clamp(state.power - 0.02 * fine, 0.05, 1);
  else if (key === 'q') state.spin = clamp(state.spin - 0.1, -1, 1);
  else if (key === 'e') state.spin = clamp(state.spin + 0.1, -1, 1);
  else if (key === ' ') throwStone('red', state.aim, state.power, state.spin);
});
window.addEventListener('keyup', (event) => {
  if (event.key.toLowerCase() === 's') sweepHeld = false;
});

// ---- Screenshot presets (?shot=1..3) --------------------------------------
// Frozen, representative scenes so screenshots show real gameplay: aiming
// with the trajectory preview, a stone being swept down the sheet, and an
// end being scored.

function place(team, x, y, angle = 0) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  state.stones.push(s);
  return s;
}

function loadShot(n) {
  state.preset = true;
  state.stones = [];
  state.banner = null;
  if (n === 1) {
    state.end = 1; state.hammer = 'red'; state.turn = 'red'; state.phase = 'aim';
    state.scores = { red: 0, blue: 0 };
    state.thrown = { red: 2, blue: 2 };
    place('blue', 332, 238, 0.6);
    place('red', 428, 318, -0.4);
    place('red', 302, 472, 0.9);
    place('blue', 458, 202, 0.2);
    state.aim = -0.075; state.power = 0.54; state.spin = 0.55;
    state.message = 'Your shot — drag to aim, release to throw';
  } else if (n === 2) {
    state.end = 2; state.hammer = 'blue'; state.turn = 'red'; state.phase = 'moving';
    state.scores = { red: 2, blue: 1 };
    state.thrown = { red: 3, blue: 2 };
    place('blue', 348, 252, 0.4);
    place('red', 424, 300, -0.7);
    place('blue', 300, 330, 1.1);
    place('red', 392, 452, 0.3);
    const sliding = place('red', 398, 548, 0.8);
    sliding.vx = 14; sliding.vy = -196; sliding.spin = 0.6; sliding.moving = true;
    state.sweeping = true;
    state.sweepMarks = [];
    for (let i = 0; i < 16; i++) {
      state.sweepMarks.push({ x: 386 + Math.sin(i * 1.7) * 14, y: 592 + i * 13, life: 1 - i * 0.045 });
    }
    state.aim = 0.02; state.power = 0.58; state.spin = 0.6;
    state.message = 'Sweep! Sweep! — hold S to carry it home 🧹';
  } else {
    state.end = 2; state.hammer = 'red'; state.turn = 'blue'; state.phase = 'banner';
    state.scores = { red: 4, blue: 2 };
    state.thrown = { red: 4, blue: 4 };
    place('red', 366, 268, 0.5);
    place('red', 408, 306, -0.3);
    place('blue', 318, 214, 0.9);
    place('blue', 452, 262, 0.1);
    place('red', 292, 356, 1.2);
    place('blue', 292, 612, -0.8);
    place('red', 478, 368, 0.4);
    place('blue', 238, 392, 0.7);
    state.aim = -0.03; state.power = 0.62; state.spin = -0.4;
    state.banner = {
      title: 'END 2 — RED SCORES 2',
      sub: 'Closest stones count · You lead 4–2',
      action: 'CLICK FOR END 3 · HAMMER TO BLUE',
    };
    state.message = 'Points on the board! 🎉';
  }
  syncCounts();
}

const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam === '1' || shotParam === '2' || shotParam === '3') loadShot(Number(shotParam));
else startMatch();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  update(dt);
  draw(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
