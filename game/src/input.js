// input.js — keyboard (WASD/arrows/Space), mouse buttons and touch pedals.
export const keys = new Set();
export const touch = { left: false, right: false, gas: false, brake: false, drift: false };
export let mouse = { x: 0, y: 0, clicked: false };

export function initInput(canvas, onKey) {
  addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
    if (!e.repeat) onKey(e.code);
    keys.add(e.code);
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  canvas.addEventListener("pointermove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
  canvas.addEventListener("pointerdown", (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.clicked = true;
    setTouch(e, canvas, true);
  });
  canvas.addEventListener("pointerup", (e) => setTouch(e, canvas, false));
  canvas.addEventListener("pointercancel", () => { for (const k in touch) touch[k] = false; });
}

function setTouch(e, canvas, down) {
  if (e.pointerType === "mouse") return;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const x = e.clientX / w, y = e.clientY / h;
  if (y < 0.55) return;
  if (x < 0.16) touch.left = down;
  else if (x < 0.32) touch.right = down;
  else if (x > 0.86) touch.gas = down;
  else if (x > 0.72) touch.brake = down;
  else if (x > 0.58) touch.drift = down;
}

export function playerInput() {
  const left = keys.has("KeyA") || keys.has("ArrowLeft") || touch.left;
  const right = keys.has("KeyD") || keys.has("ArrowRight") || touch.right;
  const gas = keys.has("KeyW") || keys.has("ArrowUp") || touch.gas;
  const brake = keys.has("KeyS") || keys.has("ArrowDown") || touch.brake;
  return {
    throttle: gas ? 1 : brake ? -1 : 0,
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    handbrake: keys.has("Space") || keys.has("ShiftLeft") || keys.has("ShiftRight") || touch.drift,
  };
}
