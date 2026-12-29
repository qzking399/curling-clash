// Curling Clash — game state, turns, hammer, scoring, mouse + keyboard input.
import { W, H, HOUSE, R_HOUSE, START, R_STONE, ENDS, PER_END, TEAM, dist } from "./config.js";
import { stepStones } from "./physics.js";
import { aiShot } from "./ai.js";
import { draw } from "./render.js";

const cv = document.getElementById("game");
const ctx = cv.getContext("2d");
const $ = id => document.getElementById(id);
const msgEl = $("msg"), sweepBtn = $("sweepBtn"), spinEl = $("spin");

const state = {
  stones: [], trail: [], turn: "ai", hammer: "you",
  thrown: { you: 0, ai: 0 }, score: { you: 0, ai: 0 },
  endNo: 1, phase: "aim", aim: null, spin: 0,
};
let drag = null, sweeping = false, aiTimer = 0, lastTs = 0;
// Keyboard aim: angle offset + power, delivered with Space.
let keyAim = { angle: 0, power: 330 };

const setMsg = t => { msgEl.textContent = t; };

function updateHud() {
  $("scoreYou").textContent = state.score.you;
  $("scoreAi").textContent = state.score.ai;
  $("endLab").textContent = `End ${state.endNo} / ${ENDS}`;
  $("hammerLab").textContent = `🔨 Hammer ${TEAM[state.hammer].emoji}`;
  const left = PER_END - state.thrown.you;
  $("stonesLab").textContent = "●".repeat(Math.max(0, left)) + "○".repeat(PER_END - Math.max(0, left));
  $("stonesLab").style.color = state.turn === "you" ? "#ff8f8f" : "#8fc6ff";
}

function newEnd() {
  state.stones = []; state.trail = [];
  state.thrown = { you: 0, ai: 0 };
  state.hammer = state.endNo % 2 === 1 ? "you" : "ai";   // hammer alternates
  state.turn = state.hammer === "you" ? "ai" : "you";    // hammer throws last
  state.phase = state.turn === "ai" ? "aiWait" : "aim";
  aiTimer = 0.9; drag = null; state.aim = null;
  setMsg(state.turn === "you"
    ? `End ${state.endNo} — you throw first. Drag down anywhere, release to deliver!`
    : `End ${state.endNo} — AI throws first, you hold the hammer 🔨`);
  updateHud();
}

function newMatch() {
  state.score = { you: 0, ai: 0 }; state.endNo = 1;
  $("overlay").style.display = "none";
  newEnd();
}

function deliver(vx, vy, spin) {
  state.stones.push({ x: START.x, y: START.y, vx, vy, spin, team: state.turn, moving: true });
  state.thrown[state.turn]++;
  state.phase = "rolling"; state.aim = null;
  sweepBtn.disabled = state.turn !== "you";
  setMsg(state.turn === "you" ? "Stone away! Hold SWEEP (or S) to carry it further 🧹" : "AI delivers…");
  updateHud();
}

function afterRoll() {
  sweepBtn.disabled = true; sweeping = false; sweepBtn.classList.remove("on");
  state.stones = state.stones.filter(s => s.x > -20 && s.x < W + 20 && s.y > 18 && s.y < H + 10);
  if (state.thrown.you >= PER_END && state.thrown.ai >= PER_END) return scoreEnd();
  state.turn = state.turn === "you" ? "ai" : "you";
  if (state.turn === "ai") { state.phase = "aiWait"; aiTimer = 0.9; setMsg("AI to play…"); }
  else { state.phase = "aim"; setMsg(`Your stone — ${PER_END - state.thrown.you} left this end.`); }
  updateHud();
}

function scoreEnd() {
  const inHouse = state.stones
    .filter(s => dist(s, HOUSE) <= R_HOUSE[0] + R_STONE * 0.4)
    .sort((a, b) => dist(a, HOUSE) - dist(b, HOUSE));
  let text;
  if (!inHouse.length) {
    text = `End ${state.endNo}: blank end, no score.`;
  } else {
    const winner = inHouse[0].team;
    const bestOther = inHouse.find(s => s.team !== winner);
    const pts = inHouse.filter(s => s.team === winner &&
      (!bestOther || dist(s, HOUSE) < dist(bestOther, HOUSE))).length;
    state.score[winner] += pts;
    text = `End ${state.endNo}: ${TEAM[winner].emoji} ${TEAM[winner].name} scores ${pts}!`;
  }
  updateHud();
  if (state.endNo >= ENDS) {
    state.phase = "over";
    const win = state.score.you > state.score.ai, tie = state.score.you === state.score.ai;
    $("ovTitle").textContent = tie ? "🤝 Draw!" : win ? "🏆 You win!" : "😢 AI wins";
    $("ovSub").textContent = `${text} Final: You ${state.score.you} : ${state.score.ai} AI`;
    $("overlay").style.display = "flex";
    setMsg("Match over.");
  } else {
    state.endNo++; state.phase = "endDone"; aiTimer = 2.2;
    setMsg(text + " Next end coming up…");
  }
}

// Drag aiming: horizontal damped, long power curve, capped — fine control.
function aimVelocity() {
  let vx = (drag.ox - drag.x) * 1.25;
  let vy = (drag.oy - drag.y) * 2.0;
  const sp = Math.hypot(vx, vy), MAX = 560;
  if (sp > MAX) { vx *= MAX / sp; vy *= MAX / sp; }
  return { vx, vy };
}

function keyAimVelocity() {
  const ang = -Math.PI / 2 + keyAim.angle;
  return { vx: Math.cos(ang) * keyAim.power, vy: Math.sin(ang) * keyAim.power };
}

function loop(ts) {
  const dt = Math.min(0.033, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  for (const p of state.trail) p.life -= dt * 0.55;
  state.trail = state.trail.filter(p => p.life > 0);
  if (state.phase === "rolling") {
    const moving = stepStones(state.stones, dt, sweeping, state.trail);
    if (!moving && state.stones.every(s => !s.moving)) afterRoll();
  }
  if (state.phase === "aiWait" || state.phase === "endDone") {
    aiTimer -= dt;
    if (aiTimer <= 0) {
      if (state.phase === "aiWait") { const s = aiShot(state.stones); deliver(s.vx, s.vy, s.spin); }
      else newEnd();
    }
  }
  draw(ctx, state);
  requestAnimationFrame(loop);
}

// ---- Mouse / touch ----
function pos(e) {
  const r = cv.getBoundingClientRect();
  const cx = e.touches ? e.touches[0].clientX : e.clientX;
  const cy = e.touches ? e.touches[0].clientY : e.clientY;
  return { x: (cx - r.left) * W / r.width, y: (cy - r.top) * H / r.height };
}
cv.addEventListener("mousedown", e => {
  if (state.phase !== "aim" || state.turn !== "you") return;
  const p = pos(e); drag = { ox: p.x, oy: p.y, x: p.x, y: p.y }; e.preventDefault();
});
window.addEventListener("mousemove", e => {
  if (!drag) return;
  const p = pos(e); drag.x = p.x; drag.y = p.y;
  state.spin = spinEl.value / 100;
  state.aim = aimVelocity();
});
window.addEventListener("mouseup", () => {
  if (!drag) return;
  const { vx, vy } = aimVelocity(); drag = null; state.aim = null;
  if (Math.hypot(vx, vy) < 60) { setMsg("Too soft — pull further!"); return; }
  deliver(vx, vy, spinEl.value / 100);
});
cv.addEventListener("touchstart", e => {
  if (state.phase !== "aim" || state.turn !== "you") return;
  const p = pos(e); drag = { ox: p.x, oy: p.y, x: p.x, y: p.y }; e.preventDefault();
}, { passive: false });
cv.addEventListener("touchmove", e => {
  if (!drag) return;
  const p = pos(e); drag.x = p.x; drag.y = p.y;
  state.spin = spinEl.value / 100; state.aim = aimVelocity(); e.preventDefault();
}, { passive: false });
cv.addEventListener("touchend", () => window.dispatchEvent(new Event("mouseup")));

// ---- Keyboard: ←→ aim, ↑↓ weight, Q/E spin, Space deliver, S sweep ----
window.addEventListener("keydown", e => {
  if (e.code === "KeyS" && !sweepBtn.disabled) { sweeping = true; sweepBtn.classList.add("on"); }
  if (state.phase !== "aim" || state.turn !== "you") return;
  const step = e.shiftKey ? 0.004 : 0.016;
  if (e.code === "ArrowLeft") keyAim.angle -= step;
  else if (e.code === "ArrowRight") keyAim.angle += step;
  else if (e.code === "ArrowUp") keyAim.power = Math.min(560, keyAim.power + 14);
  else if (e.code === "ArrowDown") keyAim.power = Math.max(80, keyAim.power - 14);
  else if (e.code === "KeyQ") spinEl.value = Math.max(-100, +spinEl.value - 12);
  else if (e.code === "KeyE") spinEl.value = Math.min(100, +spinEl.value + 12);
  else if (e.code === "Space") {
    const { vx, vy } = keyAimVelocity();
    state.aim = null;
    deliver(vx, vy, spinEl.value / 100);
    e.preventDefault();
    return;
  } else return;
  state.spin = spinEl.value / 100;
  state.aim = keyAimVelocity();
  e.preventDefault();
});
window.addEventListener("keyup", e => {
  if (e.code === "KeyS") { sweeping = false; sweepBtn.classList.remove("on"); }
});

// ---- Sweep button ----
const sweepOn = e => { if (!sweepBtn.disabled) { sweeping = true; sweepBtn.classList.add("on"); e.preventDefault(); } };
const sweepOff = () => { sweeping = false; sweepBtn.classList.remove("on"); };
sweepBtn.addEventListener("mousedown", sweepOn);
sweepBtn.addEventListener("touchstart", sweepOn, { passive: false });
window.addEventListener("mouseup", sweepOff);
window.addEventListener("touchend", sweepOff);

$("resetBtn").addEventListener("click", newMatch);
$("againBtn").addEventListener("click", newMatch);

// ---- Screenshot scenes (?shot=1..3): real game states for the dossier ----
function shotScene(n) {
  state.score = { you: 3, ai: 2 }; state.endNo = 2; state.hammer = "ai";
  state.turn = "you"; state.phase = "aim";
  state.thrown = { you: 2, ai: 3 };
  const S = (x, y, team) => ({ x, y, vx: 0, vy: 0, spin: 0, team, moving: false });
  if (n === 1) {
    state.stones = [S(212, 148, "you"), S(238, 172, "ai"), S(186, 128, "ai"), S(222, 112, "you"), S(168, 196, "you")];
    state.aim = { vx: -14, vy: -332 }; state.spin = 0.35;
    setMsg("End 2 — draw around the guard, or take out the blue stone?");
  } else if (n === 2) {
    state.stones = [S(215, 150, "you"), S(252, 138, "ai"), S(196, 104, "you"), S(240, 196, "ai")];
    state.stones.push({ x: 224, y: 330, vx: 0, vy: -180, spin: 0.4, team: "you", moving: false });
    for (let i = 0; i < 26; i++) state.trail.push({ x: 224 - i * 0.7, y: 352 + i * 7, life: 1 - i / 30 });
    state.phase = "rolling"; sweepBtn.disabled = false;
    setMsg("Sweep! 🧹 Holding the line into the house…");
  } else {
    state.score = { you: 5, ai: 4 }; state.endNo = 3; state.hammer = "you";
    state.stones = [S(214, 146, "you"), S(232, 158, "you"), S(196, 132, "ai"), S(246, 120, "ai"), S(178, 172, "you"), S(258, 184, "ai")];
    state.aim = { vx: 10, vy: -356 }; state.spin = -0.3;
    setMsg("Final end, hammer in hand 🔨 — last stone for the win!");
  }
  updateHud();
}

const shot = new URLSearchParams(location.search).get("shot");
if (shot) shotScene(+shot); else newMatch();
requestAnimationFrame(loop);
