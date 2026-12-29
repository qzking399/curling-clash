// The blue AI skip. It reads the house the way a curler does:
//
//   - If red holds shot stone in the house, try to take it out: aim at the
//     stone with firm weight, allowing for the curl it puts on the shot.
//   - If blue already holds shot, draw another stone in behind cover, or
//     guard the front of the house with its last stones.
//   - Otherwise draw to the button, offsetting the aim so the curl brings
//     the stone back onto the target.
//
// Every shot gets a human-sized error, bigger on takeouts than on draws, so
// the AI is beatable but punishes loose red stones in the open.

import { SHEET, STONE, launchSpeed, powerForSpeed, clamp, dist } from './config.js';
import { previewPath, shotStone } from './physics.js';

// Small gaussian-ish error in [-1, 1].
const wobble = () => (Math.random() + Math.random() + Math.random()) / 1.5 - 1;

// Find the aim angle and power whose previewed rest point lands nearest to
// (tx, ty) for a chosen spin and weight class. A short search over the same
// preview the player sees keeps the AI honest: it plans with the real ice.
function planDraw(tx, ty, spin) {
  let best = null;
  for (let power = 0.18; power <= 0.72; power += 0.02) {
    for (let aim = -0.16; aim <= 0.16; aim += 0.01) {
      const { rest } = previewPath(aim, launchSpeed(power), spin);
      const err = dist(rest.x, rest.y, tx, ty);
      if (!best || err < best.err) best = { aim, power, err };
    }
  }
  return best;
}

// A takeout: aim straight at the target stone (compensating for curl drift)
// with enough weight that both stones leave the house area.
function planTakeout(target, spin) {
  const dx = target.x - SHEET.centreX;
  const dy = SHEET.hackY - target.y;
  // Curl will pull the stone sideways on the way; aim off by roughly the
  // drift a draw of this spin would show over the same distance.
  const drift = spin * 34;
  const aim = Math.atan2(dx - drift, dy);
  const travel = Math.hypot(dx, dy);
  const arriveSpeed = 150; // still moving briskly at contact
  const speed = Math.sqrt(arriveSpeed ** 2 + 2 * STONE.friction * travel);
  return { aim, power: powerForSpeed(speed) };
}

// Decide the next shot for `team` (blue, the AI, in the real game; the
// parameter exists so simulations can field the same skip on both sides).
// `stones` are the stones in play, `stonesLeft` counts the team's stones
// still to throw including this one.
export function chooseShot(stones, stonesLeft, team = 'blue') {
  const opponent = team === 'blue' ? 'red' : 'blue';
  const spin = Math.random() < 0.5 ? -0.65 : 0.65;
  const shot = shotStone(stones);
  const opponentInHouse = stones.filter(
    (s) => s.team === opponent && !s.out &&
      dist(s.x, s.y, SHEET.centreX, SHEET.houseY) <= SHEET.houseRadii[0] + STONE.radius,
  );

  let plan;
  let call;
  if (shot && shot.stone.team === opponent && opponentInHouse.length > 0) {
    // The opponent is counting: remove the shot stone.
    plan = planTakeout(shot.stone, spin);
    call = 'takeout';
  } else if (shot && shot.stone.team === team && stonesLeft > 1) {
    // Already counting: tuck another stone in beside it.
    const side = shot.stone.x <= SHEET.centreX ? 58 : -58;
    plan = planDraw(shot.stone.x + side, shot.stone.y + 26, spin);
    call = 'draw';
  } else if (shot && shot.stone.team === team) {
    // Last stone with shot already held: guard the front door.
    plan = planDraw(SHEET.centreX + (Math.random() < 0.5 ? -46 : 46), SHEET.houseY + 196, spin);
    call = 'guard';
  } else {
    // Empty house or nobody counting: draw to the button, a touch to the
    // side the curl will bring it back from.
    plan = planDraw(SHEET.centreX - spin * 18, SHEET.houseY + 6, spin);
    call = 'draw';
  }

  // Human error: takeouts are thrown harder and missed wider.
  const aimError = wobble() * (call === 'takeout' ? 0.011 : 0.0075);
  const powerError = wobble() * (call === 'takeout' ? 0.035 : 0.022);
  return {
    aim: clamp(plan.aim + aimError, -0.3, 0.3),
    power: clamp(plan.power + powerError, 0.08, 1),
    spin,
    call,
  };
}
