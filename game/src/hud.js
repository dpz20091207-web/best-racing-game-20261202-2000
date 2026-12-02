// hud.js — race HUD (lap, position, speed, minimap), title screen, results table.
import { kmhOf, PLAYER_COLOURS } from "./car.js";
import { muted } from "./audio.js";

export function fmtTime(sec) {
  if (!sec || sec < 0) return "--:--.-";
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
}
export function ordinal(n) { return n + (["th", "st", "nd", "rd"][n % 10 > 3 || (n % 100 >= 11 && n % 100 <= 13) ? 0 : n % 10]); }

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = "rgba(16,22,28," + (alpha || 0.78) + ")";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.22)"; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color; ctx.textAlign = align || "left"; ctx.textBaseline = "middle";
  ctx.font = (weight || "bold") + " " + size + "px system-ui, sans-serif";
  ctx.fillText(str, x, y);
}

export function standings(state) {
  return [...state.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.prog - a.prog;
  });
}

export function drawMinimap(ctx, state, x, y, w, h) {
  const { track } = state, b = track.bounds;
  panel(ctx, x, y, w, h, 0.72);
  const sx = (w - 26) / (b.maxX - b.minX), sy = (h - 26) / (b.maxY - b.minY);
  const s = Math.min(sx, sy);
  const ox = x + w / 2 - (b.minX + b.maxX) / 2 * s, oy = y + h / 2 - (b.minY + b.maxY) / 2 * s;
  ctx.beginPath();
  track.samples.forEach((p, i) => i === 0 ? ctx.moveTo(ox + p.x * s, oy + p.y * s) : ctx.lineTo(ox + p.x * s, oy + p.y * s));
  ctx.closePath();
  ctx.lineWidth = 9; ctx.strokeStyle = "#e8e4da"; ctx.lineJoin = "round"; ctx.stroke();
  ctx.lineWidth = 6; ctx.strokeStyle = "#3c4148"; ctx.stroke();
  const start = track.samples[0];
  ctx.fillStyle = "#ffd23f";
  ctx.fillRect(ox + start.x * s - 5, oy + start.y * s - 5, 10, 10);
  for (const car of state.cars) {
    ctx.fillStyle = car.spec.color;
    ctx.strokeStyle = car.isPlayer ? "#fff" : "#20262e"; ctx.lineWidth = car.isPlayer ? 2.5 : 1.2;
    ctx.beginPath(); ctx.arc(ox + car.x * s, oy + car.y * s, car.isPlayer ? 6 : 4.5, 0, 7); ctx.fill(); ctx.stroke();
  }
}

export function drawHud(ctx, w, h, state) {
  const player = state.player, pos = standings(state).indexOf(player) + 1;
  const laps = state.track.def.laps;
  // top-left: lap + position + times
  panel(ctx, 16, 16, 300, 104);
  text(ctx, "LAP " + Math.min(player.lap, laps) + "/" + laps, 34, 44, 34, "#ffffff");
  text(ctx, ordinal(pos) + " / 8", 298, 44, 30, "#ffd23f", "right");
  text(ctx, "TIME  " + fmtTime(state.time), 34, 82, 19, "#cfe3f5");
  text(ctx, "BEST  " + fmtTime(player.bestLap), 298, 82, 19, "#9fe8b1", "right");
  text(ctx, state.track.def.name.toUpperCase(), 34, 106, 14, "#8fb7d9");
  // live tower, left under the panel
  const order = standings(state);
  panel(ctx, 16, 132, 168, 8 * 24 + 14, 0.62);
  order.forEach((car, i) => {
    const y = 132 + 19 + i * 24;
    ctx.fillStyle = car.spec.color; ctx.fillRect(28, y - 7, 14, 14);
    text(ctx, (i + 1) + "  " + car.spec.driver, 50, y, 16, car.isPlayer ? "#ffd23f" : "#eef4fa");
    if (car.finished) text(ctx, "FIN", 172, y, 13, "#9fe8b1", "right");
  });
  // minimap top-right
  drawMinimap(ctx, state, w - 236, 16, 220, 158);
  // speedometer bottom-right
  const kmh = kmhOf(player);
  panel(ctx, w - 236, h - 132, 220, 116);
  text(ctx, String(kmh), w - 120, h - 88, 58, kmh > 260 ? "#ff8a5c" : "#ffffff", "right");
  text(ctx, "km/h", w - 34, h - 74, 20, "#8fb7d9", "right");
  ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(w - 216, h - 44, 180, 12);
  ctx.fillStyle = player.drifting ? "#ff8a5c" : "#ffd23f";
  ctx.fillRect(w - 216, h - 44, 180 * Math.min(1, kmh / 340), 12);
  if (player.drifting) text(ctx, "DRIFT!", w - 126, h - 118, 20, "#ff8a5c", "center");
  else if (player.offTrack) text(ctx, "OFF TRACK", w - 126, h - 118, 19, "#ff6b5e", "center");
  // controls hint bottom-left
  panel(ctx, 16, h - 58, 430, 42, 0.55);
  text(ctx, "WASD / arrows drive · SPACE drift · R restart · M " + (muted ? "unmute" : "mute"), 30, h - 37, 16, "#d7e6f2");
  if (state.banner && state.bannerT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.bannerT);
    text(ctx, state.banner, w / 2, 92, 46, "#ffd23f", "center");
    ctx.restore();
  }
}

export function drawCountdown(ctx, w, h, state) {
  const t = state.countT;
  const label = t > 2.2 ? "3" : t > 1.2 ? "2" : t > 0.2 ? "1" : "GO!";
  // start lights
  const lit = t > 2.2 ? 1 : t > 1.2 ? 2 : t > 0.2 ? 3 : 0;
  panel(ctx, w / 2 - 96, 26, 192, 64, 0.85);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = t <= 0.2 ? "#35d461" : i < lit ? "#e33f36" : "#3a424c";
    ctx.beginPath(); ctx.arc(w / 2 - 56 + i * 56, 58, 21, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 18;
  text(ctx, label, w / 2, h * 0.36, label === "GO!" ? 120 : 150, label === "GO!" ? "#35d461" : "#ffffff", "center");
  ctx.restore();
  text(ctx, state.track.def.place + " · " + state.track.def.laps + " laps · 8 cars", w / 2, h * 0.36 + 104, 24, "#ffffff", "center");
}

export function titleButtons(w, h) {
  return {
    start: { x: w / 2 - 150, y: h * 0.66, w: 300, h: 64 },
    track: { x: w / 2 - 150, y: h * 0.66 + 78, w: 300, h: 48 },
    colours: PLAYER_COLOURS.map((c, i) => ({ x: w / 2 - 132 + i * 70, y: h * 0.66 - 74, w: 56, h: 44, colour: c })),
  };
}

export function drawTitle(ctx, w, h, state) {
  ctx.fillStyle = "rgba(10,18,14,0.42)"; ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 22;
  text(ctx, "APEX LOOP", w / 2, h * 0.20, 96, "#ffd23f", "center");
  text(ctx, "8 cars · 3 laps · one hairpin that bites", w / 2, h * 0.20 + 66, 27, "#ffffff", "center");
  ctx.restore();
  const b = titleButtons(w, h);
  text(ctx, "YOUR CAR", w / 2, b.colours[0].y - 26, 17, "#cfe3f5", "center");
  b.colours.forEach((r, i) => {
    ctx.fillStyle = r.colour;
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 10); ctx.fill();
    if (i === state.colourIdx) { ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4; ctx.stroke(); }
    ctx.fillStyle = "rgba(20,24,29,0.85)"; ctx.fillRect(r.x + 8, r.y + 18, r.w - 16, 8);
  });
  ctx.fillStyle = "#35d461";
  ctx.beginPath(); ctx.roundRect(b.start.x, b.start.y, b.start.w, b.start.h, 16); ctx.fill();
  text(ctx, "START RACE", w / 2, b.start.y + 33, 32, "#10241a", "center");
  panel(ctx, b.track.x, b.track.y, b.track.w, b.track.h, 0.8);
  text(ctx, "TRACK: " + state.track.def.name + "  (T)", w / 2, b.track.y + 25, 21, "#ffffff", "center");
  text(ctx, "WASD / arrows to drive · SPACE handbrake drift · brake early for the hairpin", w / 2, h - 42, 19, "#e6f0f8", "center");
}

export function drawResults(ctx, w, h, state) {
  ctx.fillStyle = "rgba(10,16,22,0.55)"; ctx.fillRect(0, 0, w, h);
  const order = standings(state);
  const pos = order.indexOf(state.player) + 1;
  panel(ctx, w / 2 - 300, h * 0.13, 600, 470, 0.92);
  text(ctx, pos === 1 ? "VICTORY!" : "FINISHED " + ordinal(pos).toUpperCase(), w / 2, h * 0.13 + 48, 48, pos === 1 ? "#ffd23f" : "#ffffff", "center");
  text(ctx, state.track.def.place + " · your best lap " + fmtTime(state.player.bestLap), w / 2, h * 0.13 + 92, 20, "#cfe3f5", "center");
  order.forEach((car, i) => {
    const y = h * 0.13 + 138 + i * 40;
    if (car.isPlayer) { ctx.fillStyle = "rgba(255,210,63,0.18)"; ctx.fillRect(w / 2 - 272, y - 18, 544, 36); }
    ctx.fillStyle = car.spec.color; ctx.fillRect(w / 2 - 258, y - 10, 26, 20);
    text(ctx, ordinal(i + 1), w / 2 - 216, y, 22, "#ffffff");
    text(ctx, car.spec.driver + "  ·  " + car.spec.name, w / 2 - 150, y, 22, car.isPlayer ? "#ffd23f" : "#eef4fa");
    text(ctx, car.finished ? fmtTime(car.finishTime) : "+" + Math.max(1, Math.round((order[0].prog - car.prog) / 14)) + "s", w / 2 + 258, y, 21, "#9fe8b1", "right");
  });
  text(ctx, "Press R or click to race again", w / 2, h * 0.13 + 138 + 8 * 40 + 8, 20, "#8fb7d9", "center");
}
