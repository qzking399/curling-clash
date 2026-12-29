// All drawing for Curling Clash: the arena, the sheet, the house, the
// stones, the sweep marks, the HUD and the control panel. Pure canvas, no
// images — the ice pebble, granite speckle and arena lights are all painted
// procedurally so the game ships as a handful of small text files.

import { VIEW, SHEET, STONE, COLOURS, launchSpeed, clamp } from './config.js';
import { previewPath, shotStone } from './physics.js';

// Control-panel geometry, shared with the input handling in main.js.
export const UI = {
  panel: { x: 28, y: 896, w: 704, h: 168 },
  powerBar: { x: 96, y: 952, w: 568, h: 18 },
  curlTrack: { x: 242, y: 1016, w: 276, h: 10 },
  sweepButton: { x: 56, y: 988, w: 118, h: 56 },
  throwButton: { x: 586, y: 988, w: 118, h: 56 },
};

// Deterministic pseudo-random for ice pebble and granite speckle, so the
// sheet looks identical every frame instead of shimmering.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, { size = 16, weight = 600, colour = '#fff', align = 'center', spacing = 0 } = {}) {
  ctx.save();
  ctx.font = `${weight} ${size}px system-ui, "Segoe UI", Arial, sans-serif`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  try { ctx.letterSpacing = `${spacing}px`; } catch { /* older engines */ }
  ctx.fillText(str, x, y);
  ctx.restore();
}

function drawArena(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#0a2138');
  g.addColorStop(0.55, '#0e2f4f');
  g.addColorStop(1, '#081a2e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Floodlight glows in the top corners.
  for (const x of [70, VIEW.width - 70]) {
    const glow = ctx.createRadialGradient(x, 30, 4, x, 30, 260);
    glow.addColorStop(0, 'rgba(255,244,200,0.35)');
    glow.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, VIEW.width, 340);
  }
  // Faint falling snow / arena dust.
  const rnd = seeded(20261230);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 90; i++) {
    const x = rnd() * VIEW.width;
    const y = (rnd() * VIEW.height + time * (6 + rnd() * 10)) % VIEW.height;
    ctx.globalAlpha = 0.12 + rnd() * 0.3;
    ctx.beginPath();
    ctx.arc(x, y, 1 + rnd() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSheet(ctx) {
  const { left, right, top, bottom, centreX, houseY, houseRadii } = SHEET;
  // Boards around the ice.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, left - 26, top - 14, right - left + 52, bottom - top + 28, 26);
  ctx.fillStyle = COLOURS.board;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, left - 26, top - 14, right - left + 52, bottom - top + 28, 26);
  ctx.strokeStyle = COLOURS.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Sponsor-style stripes on the boards.
  ctx.save();
  roundRect(ctx, left - 26, top - 14, right - left + 52, bottom - top + 28, 26);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  for (let x = left - 60; x < right + 60; x += 56) {
    ctx.save();
    ctx.translate(x, top);
    ctx.rotate(0.5);
    ctx.fillRect(0, -40, 20, bottom - top + 120);
    ctx.restore();
  }
  ctx.restore();

  // The ice itself.
  const ice = ctx.createLinearGradient(0, top, 0, bottom);
  ice.addColorStop(0, '#f4faff');
  ice.addColorStop(0.5, COLOURS.ice);
  ice.addColorStop(1, '#dceef9');
  roundRect(ctx, left, top, right - left, bottom - top, 14);
  ctx.fillStyle = ice;
  ctx.fill();
  ctx.save();
  roundRect(ctx, left, top, right - left, bottom - top, 14);
  ctx.clip();
  // Pebble texture.
  const rnd = seeded(777);
  for (let i = 0; i < 700; i++) {
    const x = left + rnd() * (right - left);
    const y = top + rnd() * (bottom - top);
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(160,195,225,0.35)' : 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + rnd() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Skate-polished sheen down the middle.
  const sheen = ctx.createLinearGradient(left, 0, right, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(left, top, right - left, bottom - top);

  // House rings: blue, white, red, white button.
  const ringColours = ['#2f7fc4', '#ffffff', '#d7263d', '#ffffff'];
  for (let i = 0; i < houseRadii.length; i++) {
    ctx.beginPath();
    ctx.arc(centreX, houseY, houseRadii[i], 0, Math.PI * 2);
    ctx.fillStyle = ringColours[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(16,38,60,0.18)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // Lines: centre, tee, back and hog.
  ctx.strokeStyle = 'rgba(29,111,209,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath(); ctx.moveTo(centreX, top + 6); ctx.lineTo(centreX, bottom - 6); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(16,38,60,0.4)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(left + 8, SHEET.teeY); ctx.lineTo(right - 8, SHEET.teeY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(left + 8, SHEET.backY); ctx.lineTo(right - 8, SHEET.backY); ctx.stroke();
  ctx.strokeStyle = 'rgba(215,38,61,0.8)';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(left + 6, SHEET.hogY); ctx.lineTo(right - 6, SHEET.hogY); ctx.stroke();
  text(ctx, 'HOG LINE', left + 58, SHEET.hogY - 16, { size: 12, weight: 700, colour: 'rgba(160,30,50,0.75)', spacing: 2 });
  // The button.
  ctx.beginPath();
  ctx.arc(centreX, houseY, 5, 0, Math.PI * 2);
  ctx.fillStyle = COLOURS.gold;
  ctx.fill();

  // The hack: two footholds the thrower pushes from.
  for (const dx of [-30, 30]) {
    roundRect(ctx, centreX + dx - 13, SHEET.hackY + 34, 26, 40, 6);
    ctx.fillStyle = '#274b6b';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawSweepMarks(ctx, marks) {
  for (const m of marks) {
    ctx.save();
    ctx.globalAlpha = clamp(m.life, 0, 1) * 0.8;
    ctx.strokeStyle = '#bfe0f5';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(m.x - 20, m.y + 10);
    ctx.quadraticCurveTo(m.x, m.y - 14, m.x + 20, m.y + 8);
    ctx.stroke();
    ctx.restore();
  }
}

function drawStone(ctx, s, isShot, time) {
  const c = COLOURS[s.team];
  ctx.save();
  // Shadow.
  ctx.beginPath();
  ctx.ellipse(s.x + 4, s.y + 7, STONE.radius * 0.98, STONE.radius * 0.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(16,38,60,0.28)';
  ctx.fill();
  // Granite body.
  const body = ctx.createRadialGradient(s.x - 8, s.y - 10, 4, s.x, s.y, STONE.radius);
  body.addColorStop(0, '#fdfdfd');
  body.addColorStop(0.55, '#cfd6dd');
  body.addColorStop(1, '#8d99a5');
  ctx.beginPath();
  ctx.arc(s.x, s.y, STONE.radius, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,38,60,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Speckle.
  const rnd = seeded(s.team === 'red' ? 41 : 97);
  ctx.fillStyle = 'rgba(70,85,100,0.5)';
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2;
    const r = rnd() * (STONE.radius - 4);
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  // Coloured handle band and grip, rotating with the stone's spin.
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  ctx.beginPath();
  ctx.arc(0, 0, STONE.radius * 0.66, 0, Math.PI * 2);
  ctx.fillStyle = c.main;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, STONE.radius * 0.66, 0, Math.PI * 2);
  ctx.strokeStyle = c.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  roundRect(ctx, -13, -5.5, 26, 11, 5.5);
  const grip = ctx.createLinearGradient(0, -6, 0, 6);
  grip.addColorStop(0, c.light);
  grip.addColorStop(0.5, c.main);
  grip.addColorStop(1, c.dark);
  ctx.fillStyle = grip;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = '#f7fbff';
  ctx.fill();
  ctx.restore();
  // The stone currently counting gets a pulsing gold halo.
  if (isShot) {
    ctx.save();
    ctx.globalAlpha = 0.65 + 0.3 * Math.sin(time * 4);
    ctx.beginPath();
    ctx.arc(s.x, s.y, STONE.radius + 6, 0, Math.PI * 2);
    ctx.strokeStyle = COLOURS.gold;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.restore();
  }
}

function drawBroom(ctx, stone, time) {
  // A sweeper's broom scrubbing just in front of the moving stone.
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const fx = stone.vx / speed;
  const fy = stone.vy / speed;
  const scrub = Math.sin(time * 26) * 16;
  const hx = stone.x + fx * (STONE.radius + 20) - fy * scrub;
  const hy = stone.y + fy * (STONE.radius + 20) + fx * scrub;
  ctx.save();
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx - fy * 74 + fx * 26, hy + fx * 74 + fy * 26);
  ctx.stroke();
  ctx.translate(hx, hy);
  ctx.rotate(Math.atan2(fy, fx) + Math.PI / 2);
  roundRect(ctx, -26, -8, 52, 16, 6);
  ctx.fillStyle = COLOURS[stone.team].main;
  ctx.fill();
  ctx.strokeStyle = COLOURS[stone.team].dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = -20; i <= 20; i += 8) ctx.fillRect(i, 6, 4, 7);
  ctx.restore();
}

function drawPreview(ctx, state) {
  const { points, rest } = previewPath(state.aim, launchSpeed(state.power), state.spin);
  ctx.save();
  for (let i = 1; i < points.length; i++) {
    const t = i / points.length;
    ctx.globalAlpha = 0.25 + 0.65 * t;
    ctx.beginPath();
    ctx.arc(points[i].x, points[i].y, 3 + 3.5 * t, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 ? '#f2b234' : '#ffffff';
    ctx.fill();
  }
  // Rest-point ring: where this weight and curl would stop, untouched.
  ctx.globalAlpha = 0.95;
  ctx.beginPath();
  ctx.arc(rest.x, rest.y, STONE.radius, 0, Math.PI * 2);
  ctx.strokeStyle = COLOURS.gold;
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(rest.x, rest.y, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = COLOURS.gold;
  ctx.fill();
  ctx.restore();
}

function drawScorePill(ctx, x, team, score, stonesLeft, active) {
  const c = COLOURS[team];
  roundRect(ctx, x, 56, 196, 38, 19);
  const g = ctx.createLinearGradient(x, 56, x, 94);
  g.addColorStop(0, c.light);
  g.addColorStop(0.45, c.main);
  g.addColorStop(1, c.dark);
  ctx.fillStyle = g;
  ctx.fill();
  if (active) {
    ctx.strokeStyle = COLOURS.gold;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  text(ctx, team === 'red' ? 'YOU · RED' : 'AI · BLUE', x + 62, 76, { size: 15, weight: 800, spacing: 1 });
  text(ctx, String(score), x + 138, 76, { size: 26, weight: 900 });
  // Stones still to throw this end.
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(x + 158 + i * 11, 76, 4, 0, Math.PI * 2);
    ctx.fillStyle = i < stonesLeft ? '#ffffff' : 'rgba(255,255,255,0.3)';
    ctx.fill();
  }
}

function drawHud(ctx, state) {
  text(ctx, 'CURLING CLASH', VIEW.width / 2, 30, { size: 30, weight: 900, colour: '#ffffff', spacing: 6 });
  text(ctx, '🥌', 168, 30, { size: 24 });
  text(ctx, '🥌', VIEW.width - 168, 30, { size: 24 });
  drawScorePill(ctx, 44, 'red', state.scores.red, state.stonesLeft.red, state.turn === 'red' && state.phase !== 'over');
  drawScorePill(ctx, VIEW.width - 240, 'blue', state.scores.blue, state.stonesLeft.blue, state.turn === 'blue' && state.phase !== 'over');
  text(ctx, `END ${Math.min(state.end, 3)} / 3`, VIEW.width / 2, 62, { size: 17, weight: 800, colour: COLOURS.gold, spacing: 2 });
  text(ctx, `🔨 ${state.hammer === 'red' ? 'YOUR HAMMER' : 'AI HAMMER'}`, VIEW.width / 2, 81, { size: 12, weight: 700, colour: 'rgba(255,255,255,0.85)', spacing: 1 });
}

function drawPanel(ctx, state) {
  const p = UI.panel;
  roundRect(ctx, p.x, p.y, p.w, p.h, 20);
  const g = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
  g.addColorStop(0, 'rgba(18,52,84,0.96)');
  g.addColorStop(1, 'rgba(10,32,54,0.96)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,178,52,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  text(ctx, state.message, VIEW.width / 2, p.y + 26, { size: 23, weight: 800, colour: '#ffffff' });

  // Power bar with a draw-weight sweet spot marked on it.
  const bar = UI.powerBar;
  text(ctx, 'POWER', bar.x - 6, bar.y + bar.h / 2, { size: 12, weight: 800, colour: 'rgba(255,255,255,0.75)', align: 'right', spacing: 1 });
  roundRect(ctx, bar.x, bar.y, bar.w, bar.h, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  const fill = ctx.createLinearGradient(bar.x, 0, bar.x + bar.w, 0);
  fill.addColorStop(0, '#37c978');
  fill.addColorStop(0.55, '#f2b234');
  fill.addColorStop(1, '#d7263d');
  roundRect(ctx, bar.x, bar.y, Math.max(18, bar.w * state.power), bar.h, 9);
  ctx.fillStyle = fill;
  ctx.fill();
  // Sweet-spot ticks: gentle draw / firm draw / takeout.
  for (const [t, label] of [[0.54, 'DRAW'], [0.68, 'FIRM'], [0.88, 'TAKEOUT']]) {
    const x = bar.x + bar.w * t;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(x - 1, bar.y - 4, 2, bar.h + 8);
    text(ctx, label, x, bar.y + bar.h + 12, { size: 10, weight: 700, colour: 'rgba(255,255,255,0.65)', spacing: 1 });
  }

  // Sweep and throw buttons.
  const sweep = UI.sweepButton;
  roundRect(ctx, sweep.x, sweep.y, sweep.w, sweep.h, 14);
  ctx.fillStyle = state.sweeping ? COLOURS.gold : 'rgba(255,255,255,0.14)';
  ctx.fill();
  text(ctx, '🧹 SWEEP', sweep.x + sweep.w / 2, sweep.y + sweep.h / 2, {
    size: 16, weight: 800, colour: state.sweeping ? COLOURS.ink : '#ffffff',
  });
  const thr = UI.throwButton;
  const canThrow = state.phase === 'aim' && state.turn === 'red';
  roundRect(ctx, thr.x, thr.y, thr.w, thr.h, 14);
  ctx.fillStyle = canThrow ? COLOURS.red.main : 'rgba(255,255,255,0.14)';
  ctx.fill();
  text(ctx, 'THROW ▶', thr.x + thr.w / 2, thr.y + thr.h / 2, {
    size: 16, weight: 800, colour: canThrow ? '#ffffff' : 'rgba(255,255,255,0.55)',
  });

  // Curl slider: left of centre bends the stone left, right bends it right.
  const track = UI.curlTrack;
  text(ctx, '◀ CURL', track.x - 10, track.y + 5, { size: 12, weight: 800, colour: 'rgba(255,255,255,0.75)', align: 'right' });
  text(ctx, 'CURL ▶', track.x + track.w + 10, track.y + 5, { size: 12, weight: 800, colour: 'rgba(255,255,255,0.75)', align: 'left' });
  roundRect(ctx, track.x, track.y, track.w, track.h, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fill();
  const midX = track.x + track.w / 2;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(midX - 1, track.y - 4, 2, track.h + 8);
  const knobX = midX + state.spin * (track.w / 2 - 12);
  ctx.beginPath();
  ctx.arc(knobX, track.y + track.h / 2, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = COLOURS.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, state.spin < -0.08 ? '↩' : state.spin > 0.08 ? '↪' : '•', knobX, track.y + track.h / 2 + 1, { size: 15, weight: 900, colour: COLOURS.ink });

  text(ctx, state.hint, VIEW.width / 2, p.y + p.h - 14, { size: 13, weight: 600, colour: 'rgba(255,255,255,0.62)' });
}

function drawBanner(ctx, banner) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,26,46,0.45)';
  ctx.fillRect(SHEET.left - 26, SHEET.top - 14, SHEET.right - SHEET.left + 52, SHEET.bottom - SHEET.top + 28);
  const w = 520;
  const h = 150;
  const x = (VIEW.width - w) / 2;
  const y = 430;
  roundRect(ctx, x, y, w, h, 22);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#16406b');
  g.addColorStop(1, '#0c2a49');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = COLOURS.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, banner.title, VIEW.width / 2, y + 52, { size: 34, weight: 900, colour: '#ffffff', spacing: 2 });
  text(ctx, banner.sub, VIEW.width / 2, y + 96, { size: 18, weight: 600, colour: 'rgba(255,255,255,0.88)' });
  if (banner.action) {
    text(ctx, banner.action, VIEW.width / 2, y + 128, { size: 14, weight: 800, colour: COLOURS.gold, spacing: 2 });
  }
  ctx.restore();
}

// Draw one frame of the whole game from the match state.
export function draw(ctx, state) {
  drawArena(ctx, state.time);
  drawSheet(ctx);
  drawSweepMarks(ctx, state.sweepMarks);
  if (state.phase === 'aim' && state.turn === 'red') drawPreview(ctx, state);
  const shot = shotStone(state.stones);
  // Resting stones first, moving ones on top.
  const ordered = [...state.stones].filter((s) => !s.out).sort((a, b) => Number(a.moving) - Number(b.moving));
  for (const s of ordered) drawStone(ctx, s, shot && shot.stone === s, state.time);
  const moving = state.stones.find((s) => s.moving && !s.out);
  if (moving && state.sweeping) drawBroom(ctx, moving, state.time);
  if (state.banner) drawBanner(ctx, state.banner);
  drawHud(ctx, state); // after the sheet, so the score pills sit on its boards
  drawPanel(ctx, state);
}
