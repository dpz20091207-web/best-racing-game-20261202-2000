// track.js — circuit shapes, centreline sampling, progress maths and track painting.
// Two original circuits: a harbour hairpin loop and a pinewood S-curve loop.
export const TRACKS = [
  {
    name: "Harbor Hairpin", place: "Portside Grand Prix", laps: 3, width: 176,
    grass: "#2e7d3b", grassDark: "#276b32", kerbA: "#e33f36", kerbB: "#f5f2ea",
    points: [[420,1240],[1050,1290],[1680,1210],[2030,980],[2060,700],[1820,520],[1460,620],[1180,430],[820,560],[520,360],[300,620],[320,980]],
  },
  {
    name: "Pinewood Esses", place: "Pinewood Cup", laps: 3, width: 168,
    grass: "#256b45", grassDark: "#1e5a3a", kerbA: "#f2a81d", kerbB: "#263238",
    points: [[460,1180],[980,1080],[1320,1240],[1780,1120],[1980,820],[1640,640],[1760,380],[1320,300],[940,470],[600,300],[300,520],[340,900]],
  },
];

export function buildTrack(def) {
  const pts = def.points, samples = [];
  const per = 26;
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[(i + pts.length - 1) % pts.length], p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length], p3 = pts[(i + 2) % pts.length];
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      samples.push({ x, y, ang: 0, curve: 0 });
    }
  }
  // rotate so sample 0 sits mid main-straight: the start line belongs on a straight
  const rotated = samples.slice(44).concat(samples.slice(0, 44));
  samples.length = 0; samples.push(...rotated);
  const n = samples.length;
  for (let i = 0; i < n; i++) {
    const a = samples[(i + n - 2) % n], b = samples[(i + 2) % n];
    samples[i].ang = Math.atan2(b.y - a.y, b.x - a.x);
  }
  for (let i = 0; i < n; i++) {
    let d = samples[(i + 14) % n].ang - samples[i].ang;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    samples[i].curve = Math.abs(d);
  }
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const s of samples) { minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x); minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y); }
  return { def, samples, n, bounds: { minX, minY, maxX, maxY } };
}

export function nearestIndex(track, x, y, hint) {
  const { samples, n } = track;
  let best = hint, bestD = Infinity;
  for (let k = -42; k <= 42; k++) {
    const i = ((hint + k) % n + n) % n;
    const dx = samples[i].x - x, dy = samples[i].y - y, d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { idx: best, dist: Math.sqrt(bestD) };
}

export function pointAt(track, idx, lateral) {
  const s = track.samples[((Math.round(idx) % track.n) + track.n) % track.n];
  const nx = Math.cos(s.ang + Math.PI / 2), ny = Math.sin(s.ang + Math.PI / 2);
  return { x: s.x + nx * lateral, y: s.y + ny * lateral, ang: s.ang };
}

function strokePath(ctx, track, width, style, dash) {
  ctx.beginPath();
  track.samples.forEach((s, i) => i === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y));
  ctx.closePath();
  ctx.lineWidth = width; ctx.strokeStyle = style;
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.setLineDash(dash || []);
  ctx.stroke(); ctx.setLineDash([]);
}

export function drawTrack(ctx, track, view) {
  const { def } = track;
  // grass with mow stripes
  ctx.fillStyle = def.grass;
  ctx.fillRect(view.x, view.y, view.w, view.h);
  ctx.fillStyle = def.grassDark;
  const stripe = 150;
  for (let x = Math.floor(view.x / stripe) * stripe; x < view.x + view.w; x += stripe * 2) ctx.fillRect(x, view.y, stripe, view.h);
  // gravel runoff, kerbs, asphalt, edge lines, centre dashes
  strokePath(ctx, track, def.width + 74, "#c9b18a");
  strokePath(ctx, track, def.width + 26, def.kerbB);
  strokePath(ctx, track, def.width + 26, def.kerbA, [34, 34]);
  strokePath(ctx, track, def.width, "#3c4148");
  strokePath(ctx, track, def.width - 14, "#454b54");
  ctx.save();
  ctx.globalAlpha = 0.5;
  strokePath(ctx, track, 5, "#f5f2ea", [46, 54]);
  ctx.restore();
  drawStartLine(ctx, track);
  drawScenery(ctx, track);
}

export function drawStartLine(ctx, track) {
  const s = track.samples[0], w = track.def.width;
  ctx.save();
  ctx.translate(s.x, s.y); ctx.rotate(s.ang);
  const rows = 3, cols = 10, cw = w / cols, ch = 13;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    ctx.fillStyle = (r + c) % 2 ? "#14181d" : "#f7f7f7";
    ctx.fillRect(-ch * rows / 2 + r * ch, -w / 2 + c * cw, ch, cw);
  }
  // start gantry posts + banner
  ctx.fillStyle = "#20262e";
  ctx.fillRect(-8, -w / 2 - 46, 16, 46); ctx.fillRect(-8, w / 2, 16, 46);
  ctx.fillRect(-10, -w / 2 - 52, 20, w + 104);
  ctx.fillStyle = "#ffd23f";
  ctx.font = "bold 25px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.save(); ctx.rotate(Math.PI / 2);
  ctx.fillText("APEX LOOP", 0, 1);
  ctx.restore(); ctx.restore();
}

// deterministic pseudo-random from an integer seed (scenery never moves)
function hash(i) { let x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

function drawScenery(ctx, track) {
  const { samples, n, def } = track;
  // trees and tyre stacks placed off the racing surface
  for (let i = 0; i < 130; i++) {
    const s = samples[Math.floor(hash(i + 7) * n)];
    const side = hash(i + 31) > 0.5 ? 1 : -1;
    const off = def.width / 2 + 90 + hash(i + 53) * 330;
    const x = s.x + Math.cos(s.ang + Math.PI / 2) * off * side;
    const y = s.y + Math.sin(s.ang + Math.PI / 2) * off * side;
    if (i % 5 === 4) { // tyre stack
      ctx.fillStyle = "#22262c"; ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.fill();
      ctx.fillStyle = i % 10 === 4 ? "#e33f36" : "#f5f2ea"; ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.fill();
      ctx.fillStyle = "#22262c"; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
    } else { // tree: trunk shadow + layered canopy
      ctx.fillStyle = "rgba(0,0,0,0.22)"; ctx.beginPath(); ctx.ellipse(x + 9, y + 11, 30, 13, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#1d5c2a"; ctx.beginPath(); ctx.arc(x, y, 30, 0, 7); ctx.fill();
      ctx.fillStyle = "#27753a"; ctx.beginPath(); ctx.arc(x - 9, y - 8, 21, 0, 7); ctx.fill();
      ctx.fillStyle = "#35924c"; ctx.beginPath(); ctx.arc(x - 15, y - 14, 12, 0, 7); ctx.fill();
    }
  }
  // grandstand beside the start straight
  const s = samples[6];
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.ang);
  const gy = -def.width / 2 - 150;
  ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(-152, gy + 8, 320, 86);
  ctx.fillStyle = "#e8e4da"; ctx.fillRect(-160, gy, 320, 84);
  ctx.fillStyle = "#c8433c"; ctx.fillRect(-160, gy, 320, 18);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 38; c++) {
    ctx.fillStyle = ["#ffd23f", "#4da3ff", "#f5f2ea", "#ff8a5c", "#7dd87d"][(r * 7 + c * 3) % 5];
    ctx.fillRect(-152 + c * 8.2, gy + 26 + r * 14, 5, 8);
  }
  ctx.restore();
}
