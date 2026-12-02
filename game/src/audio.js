// audio.js — all sound is WebAudio oscillators: engine hum, countdown, jingles.
let ctx = null, engine = null, engineGain = null;
export let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engine = ctx.createOscillator(); engine.type = "sawtooth"; engine.frequency.value = 55;
    const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 620;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter); filter.connect(engineGain); engineGain.connect(ctx.destination);
    engine.start();
  } catch (e) { ctx = null; }
}

export function engineSound(kmh, racing) {
  if (!ctx || !engine) return;
  const t = ctx.currentTime;
  engine.frequency.setTargetAtTime(52 + kmh * 0.85, t, 0.06);
  engineGain.gain.setTargetAtTime(muted || !racing ? 0 : 0.035 + kmh * 0.00012, t, 0.09);
}

export function beep(freq, dur, type, vol) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type || "square"; o.frequency.value = freq;
  g.gain.setValueAtTime(vol || 0.08, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g); g.connect(ctx.destination);
  o.start(); o.stop(ctx.currentTime + dur);
}

export function jingle(win) {
  const notes = win ? [523, 659, 784, 1047] : [392, 330, 262];
  notes.forEach((f, i) => setTimeout(() => beep(f, 0.34, "triangle", 0.11), i * 150));
}

export function toggleMute() { muted = !muted; return muted; }
