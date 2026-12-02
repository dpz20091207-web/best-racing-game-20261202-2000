// car.js — car physics (grip, drift, off-track drag) and car painting.
// Eight distinct machines: colour, silhouette, top speed and grip all differ.
export const ROSTER = [
  { name: "YOU",    driver: "You",   color: "#ffd23f", trim: "#20262e", shape: 0, top: 1.00, grip: 1.00 },
  { name: "VIPER",  driver: "Mara",  color: "#e33f36", trim: "#f5f2ea", shape: 1, top: 1.03, grip: 0.94 },
  { name: "COMET",  driver: "Jae",   color: "#2f7fe0", trim: "#ffd23f", shape: 2, top: 0.99, grip: 1.05 },
  { name: "ORCA",   driver: "Liv",   color: "#f2f2f2", trim: "#20262e", shape: 0, top: 1.01, grip: 0.98 },
  { name: "TANGO",  driver: "Rui",   color: "#ff7a1a", trim: "#20262e", shape: 1, top: 1.02, grip: 0.96 },
  { name: "JUNIPER",driver: "Sana",  color: "#22b573", trim: "#f5f2ea", shape: 2, top: 0.98, grip: 1.07 },
  { name: "ROYAL",  driver: "Theo",  color: "#7b4fd0", trim: "#ffd23f", shape: 0, top: 1.00, grip: 1.01 },
  { name: "ROSE",   driver: "Ines",  color: "#ef5da8", trim: "#20262e", shape: 1, top: 1.01, grip: 0.99 },
];
export const PLAYER_COLOURS = ["#ffd23f", "#2f7fe0", "#e33f36", "#22b573"];

export function makeCar(spec, isPlayer) {
  return {
    spec, isPlayer, x: 0, y: 0, ang: 0, vx: 0, vy: 0,
    idx: 0, prog: 0, lap: 1, lapStart: 0, bestLap: 0, lastLap: 0,
    finished: false, finishTime: 0, offTrack: false, drifting: false,
    steerVis: 0, skill: 0.92 + Math.random() * 0.1, lane: 0, wobble: Math.random() * 9,
  };
}

export function speedOf(car) { return Math.hypot(car.vx, car.vy); }
export function kmhOf(car) { return Math.round(speedOf(car) * 0.62); }

// input: {throttle -1..1, steer -1..1, handbrake bool}
export function stepCar(car, input, dt) {
  const fx = Math.cos(car.ang), fy = Math.sin(car.ang);
  const fwd = car.vx * fx + car.vy * fy;
  const latX = car.vx - fx * fwd, latY = car.vy - fy * fwd;
  const topSpeed = 560 * car.spec.top * (car.offTrack ? 0.42 : 1);
  // steering bites more at speed, handbrake lets the tail swing
  const steerPower = (input.handbrake ? 3.4 : 2.35) * Math.min(1, Math.abs(fwd) / 130 + 0.12);
  car.ang += input.steer * steerPower * dt * (fwd < -4 ? -1 : 1);
  car.steerVis += ((input.steer) - car.steerVis) * Math.min(1, dt * 10);
  const nfx = Math.cos(car.ang), nfy = Math.sin(car.ang);
  let nf = car.vx * nfx + car.vy * nfy;
  let nlx = car.vx - nfx * nf, nly = car.vy - nfy * nf;
  const grip = (input.handbrake ? 1.6 : 8.5) * car.spec.grip * (car.offTrack ? 0.55 : 1);
  const latKeep = Math.exp(-grip * dt);
  nlx *= latKeep; nly *= latKeep;
  car.drifting = Math.hypot(nlx, nly) > 95 && Math.abs(nf) > 140;
  if (input.throttle > 0) nf += 330 * input.throttle * dt * Math.max(0, 1 - nf / (topSpeed * 1.12));
  else if (input.throttle < 0) nf += (nf > 30 ? -520 : -190) * dt;
  nf -= nf * (car.offTrack ? 0.85 : 0.16) * dt;
  if (input.handbrake) nf -= nf * 0.55 * dt;
  if (nf > topSpeed) nf += (topSpeed - nf) * Math.min(1, dt * 1.6);
  car.vx = nfx * nf + nlx; car.vy = nfy * nf + nly;
  car.x += car.vx * dt; car.y += car.vy * dt;
}

export function collideCars(cars) {
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j];
    const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
    if (d2 > 46 * 46 || d2 === 0) continue;
    const d = Math.sqrt(d2), push = (46 - d) / 2, ux = dx / d, uy = dy / d;
    a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
    const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
    if (rel < 0) {
      const imp = -rel * 0.62;
      a.vx -= ux * imp; a.vy -= uy * imp; b.vx += ux * imp; b.vy += uy * imp;
      a.bumped = b.bumped = 0.25;
    }
  }
}

export function drawCar(ctx, car, t) {
  const { color, trim, shape } = car.spec;
  ctx.save();
  ctx.translate(car.x, car.y);
  // soft shadow
  ctx.fillStyle = "rgba(0,0,0,0.30)";
  ctx.beginPath(); ctx.ellipse(4, 6, 30, 15, car.ang, 0, 7); ctx.fill();
  ctx.rotate(car.ang);
  if (car.bumped > 0) ctx.translate((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3);
  // wheels (front pair turns with steering)
  ctx.fillStyle = "#15181d";
  const wheel = (x, y, turn) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(turn || 0);
    ctx.fillRect(-8, -4.5, 16, 9); ctx.restore();
  };
  wheel(17, -14, car.steerVis * 0.45); wheel(17, 14, car.steerVis * 0.45);
  wheel(-17, -14); wheel(-17, 14);
  // body by silhouette: 0 grand-tourer, 1 wedge, 2 rounded hatch
  ctx.fillStyle = color;
  ctx.beginPath();
  if (shape === 1) { ctx.moveTo(30, 0); ctx.lineTo(12, -13); ctx.lineTo(-24, -15); ctx.lineTo(-28, 0); ctx.lineTo(-24, 15); ctx.lineTo(12, 13); }
  else if (shape === 2) { ctx.moveTo(26, -8); ctx.quadraticCurveTo(31, 0, 26, 8); ctx.lineTo(-16, 15); ctx.quadraticCurveTo(-29, 12, -29, 0); ctx.quadraticCurveTo(-29, -12, -16, -15); }
  else { ctx.moveTo(29, -6); ctx.quadraticCurveTo(31, 0, 29, 6); ctx.lineTo(6, 14); ctx.lineTo(-26, 13); ctx.quadraticCurveTo(-30, 0, -26, -13); ctx.lineTo(6, -14); }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 2; ctx.stroke();
  // racing stripe + nose
  ctx.fillStyle = trim; ctx.fillRect(-26, -3.5, 52, 7);
  // cockpit glass
  ctx.fillStyle = "#18222e";
  ctx.beginPath(); ctx.ellipse(-2, 0, 13, 8.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(160,210,255,0.75)";
  ctx.beginPath(); ctx.ellipse(3, -3, 6, 3.4, -0.4, 0, 7); ctx.fill();
  // rear wing
  ctx.fillStyle = trim; ctx.fillRect(-31, -16, 6, 32);
  ctx.fillStyle = color; ctx.fillRect(-31, -16, 6, 5); ctx.fillRect(-31, 11, 6, 5);
  // headlights
  ctx.fillStyle = "#fff6c9";
  ctx.beginPath(); ctx.arc(27, -8, 3, 0, 7); ctx.arc(27, 8, 3, 0, 7); ctx.fill();
  ctx.restore();
  if (car.isPlayer) { // bouncing marker so you never lose your car
    const bob = Math.sin(t * 5) * 4;
    ctx.fillStyle = "#ffd23f"; ctx.strokeStyle = "#20262e"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(car.x, car.y - 34 + bob); ctx.lineTo(car.x - 10, car.y - 50 + bob); ctx.lineTo(car.x + 10, car.y - 50 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}
