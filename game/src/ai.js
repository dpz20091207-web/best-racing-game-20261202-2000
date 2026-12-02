// ai.js — rival drivers: follow the racing line, brake for corners, stay close.
// Rubber-banding keeps the field together: leaders ease off, trailers push.
import { pointAt } from "./track.js";
import { speedOf } from "./car.js";

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function aiInput(car, track, playerProg, time, cars) {
  const speed = speedOf(car);
  const look = 9 + speed * 0.055;
  // lane drifts slowly so rivals do not run on rails; avoid a car just ahead
  let lane = car.lane + Math.sin(time * 0.35 + car.wobble) * 16;
  for (const other of cars) {
    if (other === car) continue;
    const ahead = other.prog - car.prog;
    if (ahead > 0 && ahead < 9) {
      const dx = other.x - car.x, dy = other.y - car.y;
      if (dx * dx + dy * dy < 130 * 130) lane += (car.lane >= other.lane ? 34 : -34);
    }
  }
  lane = Math.max(-track.def.width / 2 + 26, Math.min(track.def.width / 2 - 26, lane));
  const target = pointAt(track, car.idx + look, lane);
  const desired = Math.atan2(target.y - car.y, target.x - car.x);
  const err = wrapAngle(desired - car.ang);
  const steer = Math.max(-1, Math.min(1, err * 2.6));
  // corner speed from the sharpest bend just ahead — braking early wins corners
  let curve = 0;
  for (let k = 4; k < 34; k += 5) curve = Math.max(curve, track.samples[(car.idx + k) % track.n].curve);
  let targetSpeed = 560 * car.spec.top * car.skill * (1 - Math.min(0.62, curve * 0.85));
  const gap = playerProg - car.prog; // samples behind the player
  targetSpeed *= 1 + Math.max(-0.07, Math.min(0.11, gap * 0.0016));
  if (car.offTrack) targetSpeed = Math.min(targetSpeed, 240);
  const throttle = speed < targetSpeed ? 1 : (speed > targetSpeed + 55 ? -1 : 0.25);
  return { throttle, steer, handbrake: Math.abs(err) > 1.15 && speed > 300 };
}
