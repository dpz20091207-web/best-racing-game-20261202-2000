// main.js — Apex Loop game state, race loop, lap/position logic, boot.
// Top-down grand prix: 8 cars, 3 laps, two circuits, drift physics, close field.
import { TRACKS, buildTrack, nearestIndex, pointAt } from "./track.js";
import { ROSTER, PLAYER_COLOURS, makeCar, stepCar, collideCars, speedOf, kmhOf } from "./car.js";
import { aiInput } from "./ai.js";
import { initInput, playerInput, mouse } from "./input.js";
import { initAudio, engineSound, beep, jingle, toggleMute } from "./audio.js";
import { drawScene } from "./render.js";
import { titleButtons, standings } from "./hud.js";
import { applyShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const status = document.getElementById("status");
let W = 1280, H = 720;

const state = {
  mode: "title", trackIdx: 0, track: buildTrack(TRACKS[0]),
  cars: [], player: null, time: 0, countT: 0, banner: "", bannerT: 0,
  particles: [], skids: [], cam: { x: 1200, y: 800, zoom: 0.7 },
  colourIdx: 0, paused: false, finishWait: 0, lastCountBeep: 9,
};

function resetRace() {
  state.track = buildTrack(TRACKS[state.trackIdx]);
  const order = [1, 2, 3, 4, 5, 0, 6, 7]; // player starts 6th: overtaking to do
  state.cars = order.map((rosterIdx, gridPos) => {
    const spec = { ...ROSTER[rosterIdx] };
    if (rosterIdx === 0) spec.color = PLAYER_COLOURS[state.colourIdx];
    const car = makeCar(spec, rosterIdx === 0);
    const row = Math.floor(gridPos / 2), lane = gridPos % 2 === 0 ? -40 : 40;
    const back = 10 + row * 8;
    const p = pointAt(state.track, -back, lane);
    car.x = p.x; car.y = p.y; car.ang = p.ang;
    car.idx = ((state.track.n - back) % state.track.n);
    car.prog = -back; car.lane = lane * 0.7;
    car.skill = 0.93 + ((rosterIdx * 37) % 10) * 0.011;
    return car;
  });
  state.player = state.cars.find((c) => c.isPlayer);
  state.time = 0; state.particles = []; state.skids = [];
  state.banner = ""; state.bannerT = 0; state.finishWait = 0;
  snapCamera(0.8);
}

function snapCamera(zoom) {
  state.cam.x = state.player.x; state.cam.y = state.player.y;
  if (zoom) state.cam.zoom = zoom;
}

// put the whole field around a centreline index on a given lap (screenshot scenes)
function placePack(centreIdx, lap) {
  const n = state.track.n;
  state.cars.forEach((car, i) => {
    const back = i * 6 + (car.isPlayer ? 4 : 0);
    const lane = [-42, 38, -14, 52, -56, 10, -30, 30][i];
    const idx = centreIdx - back;
    const p = pointAt(state.track, idx, lane);
    car.x = p.x; car.y = p.y; car.ang = p.ang;
    car.idx = ((idx % n) + n) % n;
    car.prog = (lap - 1) * n + idx;
    car.lap = lap; car.lane = lane * 0.7;
    car.vx = Math.cos(p.ang) * 430; car.vy = Math.sin(p.ang) * 430;
  });
}

function updateProgress(car) {
  const { idx, dist } = nearestIndex(state.track, car.x, car.y, car.idx);
  let delta = idx - car.idx;
  const n = state.track.n;
  if (delta > n / 2) delta -= n;
  if (delta < -n / 2) delta += n;
  car.prog += delta; car.idx = idx;
  car.offTrack = dist > state.track.def.width / 2 - 6;
  const lap = Math.floor(car.prog / n) + 1;
  if (lap > car.lap && state.mode === "race") {
    const lapTime = state.time - car.lapStart;
    if (car.lap >= 1 && lapTime > 12) {
      car.lastLap = lapTime;
      if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
    }
    car.lapStart = state.time;
    if (car.isPlayer && lap === state.track.def.laps) { state.banner = "FINAL LAP!"; state.bannerT = 2.2; beep(880, 0.22, "triangle", 0.1); }
    if (lap > state.track.def.laps && !car.finished) {
      car.finished = true; car.finishTime = state.time;
      if (car.isPlayer) {
        const pos = standings(state).indexOf(car) + 1;
        state.banner = pos === 1 ? "YOU WIN!" : "FINISH!";
        state.bannerT = 3; jingle(pos === 1); confetti(car);
      }
    }
  }
  car.lap = Math.max(1, lap);
}

function confetti(car) {
  const colours = ["#ffd23f", "#e33f36", "#2f7fe0", "#35d461", "#ef5da8"];
  for (let i = 0; i < 90; i++) {
    state.particles.push({
      x: car.x, y: car.y, vx: (Math.random() - 0.5) * 420, vy: (Math.random() - 0.7) * 420,
      life: 1.4 + Math.random(), size: 4 + Math.random() * 5, colour: colours[i % colours.length],
    });
  }
}

function emitFx(car, dt) {
  const spd = speedOf(car);
  if ((car.drifting || (car.offTrack && spd > 160)) && Math.random() < 0.85) {
    const bx = car.x - Math.cos(car.ang) * 22, by = car.y - Math.sin(car.ang) * 22;
    state.particles.push({
      x: bx + (Math.random() - 0.5) * 22, y: by + (Math.random() - 0.5) * 22,
      vx: -car.vx * 0.12, vy: -car.vy * 0.12, life: 0.7 + Math.random() * 0.5,
      size: 7 + Math.random() * 9, colour: car.offTrack && !car.drifting ? "#b7a37e" : "#e8edf2",
    });
  }
  if (car.drifting && spd > 170) {
    for (const side of [-13, 13]) {
      const wx = car.x + Math.cos(car.ang + Math.PI / 2) * side - Math.cos(car.ang) * 16;
      const wy = car.y + Math.sin(car.ang + Math.PI / 2) * side - Math.sin(car.ang) * 16;
      state.skids.push({ x1: wx, y1: wy, x2: wx - car.vx * dt, y2: wy - car.vy * dt });
    }
    if (state.skids.length > 1400) state.skids.splice(0, state.skids.length - 1400);
  }
}

function stepRace(dt, autopilotPlayer) {
  state.time += dt;
  for (const car of state.cars) {
    let input;
    if (car.isPlayer && !autopilotPlayer) input = playerInput();
    else input = aiInput(car, state.track, state.player.prog, state.time, state.cars);
    if (autopilotPlayer && car.isPlayer) input = { ...input, handbrake: true, steer: input.steer * 1.25 };
    stepCar(car, input, dt);
    if (car.bumped > 0) car.bumped -= dt;
    updateProgress(car);
    emitFx(car, dt);
  }
  collideCars(state.cars);
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; p.size += dt * 9; }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.bannerT > 0) state.bannerT -= dt;
  if (state.player.finished && state.mode === "race") {
    state.finishWait += dt;
    if (state.finishWait > 1.6) state.mode = "finish";
  }
}

function simulate(seconds, driftPlayer) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) stepRace(dt, driftPlayer);
  snapCamera(state.cam.zoom);
}

function startCountdown() {
  resetRace();
  state.mode = "countdown"; state.countT = 3.2; state.lastCountBeep = 9;
}

function onKey(code) {
  initAudio();
  if (code === "KeyM") { toggleMute(); return; }
  if (state.mode === "title") {
    if (code === "Enter" || code === "Space") startCountdown();
    if (code === "KeyT") { state.trackIdx = (state.trackIdx + 1) % TRACKS.length; resetRace(); }
    if (code.startsWith("Digit")) {
      const i = Number(code.slice(5)) - 1;
      if (PLAYER_COLOURS[i]) { state.colourIdx = i; resetRace(); }
    }
  } else if (code === "KeyR") startCountdown();
  else if (code === "KeyP" && state.mode === "race") state.paused = !state.paused;
}

function handleClick() {
  if (!mouse.clicked) return;
  mouse.clicked = false;
  initAudio();
  if (state.mode === "finish") { startCountdown(); return; }
  if (state.mode !== "title") return;
  const b = titleButtons(W, H);
  const hit = (r) => mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h;
  if (hit(b.start)) startCountdown();
  else if (hit(b.track)) { state.trackIdx = (state.trackIdx + 1) % TRACKS.length; resetRace(); }
  else b.colours.forEach((r, i) => { if (hit(r)) { state.colourIdx = i; resetRace(); } });
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener("resize", resize);

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  handleClick();
  if (shotMode) { drawScene(ctx, W, H, state); return; }
  if (state.mode === "countdown") {
    state.countT -= dt;
    const whole = Math.ceil(state.countT - 0.2);
    if (whole !== state.lastCountBeep && whole >= 0 && whole <= 3) {
      state.lastCountBeep = whole;
      beep(whole === 0 ? 1047 : 440, whole === 0 ? 0.4 : 0.18, "square", 0.09);
    }
    if (state.countT <= 0.2 && state.mode === "countdown") {
      state.mode = "race"; state.time = 0;
      for (const car of state.cars) car.lapStart = 0;
      state.banner = "GO!"; state.bannerT = 0.9;
    }
  } else if ((state.mode === "race" || state.mode === "finish") && !state.paused) {
    stepRace(dt, false);
  }
  // camera chases the player, easing out as speed climbs
  const p = state.player;
  const lookX = p.x + p.vx * 0.34, lookY = p.y + p.vy * 0.34;
  const k = 1 - Math.exp(-dt * 4.2);
  state.cam.x += (lookX - state.cam.x) * k;
  state.cam.y += (lookY - state.cam.y) * k;
  if (!shotMode) {
    const targetZoom = Math.min(W / 1500, H / 950) * (1.06 - Math.min(0.24, speedOf(p) / 2400)) + 0.34;
    state.cam.zoom += (targetZoom - state.cam.zoom) * Math.min(1, dt * 2);
  }
  if (p.offTrack && speedOf(p) > 150) { // gravel rumble
    state.cam.x += (Math.random() - 0.5) * 5; state.cam.y += (Math.random() - 0.5) * 5;
  }
  drawScene(ctx, W, H, state);
  engineSound(kmhOf(p), state.mode === "race");
  status.textContent = "Apex Loop, lap " + p.lap + ", " + kmhOf(p) + " km/h";
}

// boot, honouring deterministic screenshot scenes
const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");
resize();
initInput(canvas, onKey);
resetRace();
if (shotMode) {
  applyShot(state, shotMode, { resetRace, placePack, simulate, snapCamera });
  drawScene(ctx, W, H, state);
  document.title = "Apex Loop shot " + shotMode + " ready";
} else {
  state.mode = "title";
}
requestAnimationFrame(frame);
