// Curling Clash — rendering: ice sheet, house, stones, brush trail, aim guide.
import { W, H, HOUSE, R_HOUSE, START, R_STONE, TEAM } from "./config.js";
import { previewPath } from "./physics.js";

export function drawStone(ctx, s, ghost = false) {
  const t = TEAM[s.team];
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.ellipse(s.x + 3, s.y + 5, R_STONE, R_STONE * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(20,50,80,.28)"; ctx.fill();
  const g = ctx.createRadialGradient(s.x - 5, s.y - 6, 3, s.x, s.y, R_STONE + 2);
  g.addColorStop(0, "#ffffff"); g.addColorStop(0.45, "#d7e3ee"); g.addColorStop(1, "#93a9bd");
  ctx.beginPath(); ctx.arc(s.x, s.y, R_STONE, 0, Math.PI * 2);
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 1.4; ctx.strokeStyle = "rgba(60,90,120,.55)"; ctx.stroke();
  ctx.beginPath(); ctx.arc(s.x, s.y, R_STONE * 0.66, 0, Math.PI * 2);
  ctx.fillStyle = t.color; ctx.fill();
  ctx.beginPath(); ctx.arc(s.x, s.y, R_STONE * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = t.dark; ctx.fill();
  ctx.beginPath(); ctx.arc(s.x - 2.5, s.y - 3, R_STONE * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.fill();
  ctx.restore();
}

function drawSheet(ctx) {
  const ice = ctx.createLinearGradient(0, 0, 0, H);
  ice.addColorStop(0, "#eaf6ff"); ice.addColorStop(0.5, "#d8edfb"); ice.addColorStop(1, "#c6e4f7");
  ctx.fillStyle = ice; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(120,170,215,.20)"; ctx.lineWidth = 1;
  for (let x = 22; x < W; x += 26) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  ctx.strokeStyle = "rgba(70,130,190,.45)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
  // Hog lines
  ctx.strokeStyle = "rgba(226,59,59,.55)"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, HOUSE.y + R_HOUSE[0] + 52); ctx.lineTo(W, HOUSE.y + R_HOUSE[0] + 52); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, START.y - 118); ctx.lineTo(W, START.y - 118); ctx.stroke();
  // The house
  const ringCols = ["#2f7fe0", "#ffffff", "#e23b3b", "#ffffff"];
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, R_HOUSE[i], 0, Math.PI * 2);
    ctx.fillStyle = ringCols[i]; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(60,90,120,.35)"; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = "#123a5e"; ctx.fill();
  ctx.beginPath(); ctx.arc(START.x, START.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(70,130,190,.6)"; ctx.fill();
}

// Fading brush trail left by sweeping.
function drawTrail(ctx, trail) {
  for (const p of trail) {
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 20, 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,190,60,${0.35 * p.life})`;
    ctx.fill();
  }
}

function drawAim(ctx, vx, vy, spin) {
  const pts = previewPath(START.x, START.y, vx, vy, spin);
  ctx.save();
  ctx.setLineDash([2, 9]); ctx.lineWidth = 3.4; ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(226,59,59,.75)";
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.stroke(); ctx.restore();
  // Power meter
  const power = Math.min(1, Math.hypot(vx, vy) / 560);
  ctx.fillStyle = "rgba(18,58,94,.25)"; ctx.fillRect(W - 30, 120, 12, 300);
  const pg = ctx.createLinearGradient(0, 420, 0, 120);
  pg.addColorStop(0, "#37c978"); pg.addColorStop(0.6, "#ffc94d"); pg.addColorStop(1, "#e23b3b");
  ctx.fillStyle = pg; ctx.fillRect(W - 30, 420 - 300 * power, 12, 300 * power);
  ctx.fillStyle = "#123a5e"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
  ctx.fillText("POWER", W - 24, 108);
}

export function draw(ctx, state) {
  drawSheet(ctx);
  drawTrail(ctx, state.trail);
  for (const s of state.stones) if (!s.moving) drawStone(ctx, s);
  for (const s of state.stones) if (s.moving) drawStone(ctx, s);
  if (state.phase === "aim" && state.turn === "you") {
    if (state.aim) drawAim(ctx, state.aim.vx, state.aim.vy, state.spin);
    drawStone(ctx, { x: START.x, y: START.y, team: "you" }, true);
  }
  if (state.phase === "aiWait") drawStone(ctx, { x: START.x, y: START.y, team: "ai" }, true);
}
