// render.js — camera, world painting, skid marks, smoke and speed lines.
import { drawTrack } from "./track.js";
import { drawCar, speedOf } from "./car.js";
import { drawHud, drawCountdown, drawTitle, drawResults } from "./hud.js";

export function drawScene(ctx, w, h, state) {
  const cam = state.cam;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  const view = { x: cam.x - w / cam.zoom / 2 - 60, y: cam.y - h / cam.zoom / 2 - 60, w: w / cam.zoom + 120, h: h / cam.zoom + 120 };
  drawTrack(ctx, state.track, view);
  // skid marks under the cars
  ctx.strokeStyle = "rgba(18,20,24,0.55)"; ctx.lineWidth = 6; ctx.lineCap = "round";
  ctx.beginPath();
  for (const s of state.skids) { ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); }
  ctx.stroke();
  const sorted = [...state.cars].sort((a, b) => a.y - b.y);
  for (const car of sorted) drawCar(ctx, car, state.time);
  // tyre smoke / dust / confetti particles
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(0.55, p.life));
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // speed lines at the frame edge when really moving
  const spd = speedOf(state.player);
  if (state.mode === "race" && spd > 380) {
    ctx.strokeStyle = "rgba(255,255,255," + Math.min(0.4, (spd - 380) / 500) + ")";
    ctx.lineWidth = 3; ctx.lineCap = "round";
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + state.time * 0.7;
      const r1 = Math.max(w, h) * 0.46, r2 = r1 + 46 + (i % 3) * 22;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(a) * r1, h / 2 + Math.sin(a) * r1 * 0.62);
      ctx.lineTo(w / 2 + Math.cos(a) * r2, h / 2 + Math.sin(a) * r2 * 0.62);
      ctx.stroke();
    }
  }
  // gentle vignette keeps eyes on the road
  const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.78);
  grad.addColorStop(0, "rgba(0,0,0,0)"); grad.addColorStop(1, "rgba(6,12,8,0.34)");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  if (state.mode === "title") { drawHud(ctx, w, h, state); drawTitle(ctx, w, h, state); }
  else if (state.mode === "countdown") { drawHud(ctx, w, h, state); drawCountdown(ctx, w, h, state); }
  else if (state.mode === "race") drawHud(ctx, w, h, state);
  else if (state.mode === "finish") { drawHud(ctx, w, h, state); drawResults(ctx, w, h, state); }
}
