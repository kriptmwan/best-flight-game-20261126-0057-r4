// input.js — keyboard + mouse state. No DOM reads outside the listeners.
export function createInput(canvas) {
  const keys = Object.create(null);
  const mouse = { x: 0.5, y: 0.5, active: false, wheel: 0 };
  const pressed = Object.create(null); // edge-triggered, consumed by the game

  function key(e) {
    return e.code || e.key;
  }
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!keys[key(e)]) pressed[key(e)] = true;
    keys[key(e)] = true;
  });
  window.addEventListener('keyup', (e) => { keys[key(e)] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width;
    mouse.y = (e.clientY - r.top) / r.height;
    mouse.active = true;
  });
  canvas.addEventListener('mouseleave', () => { mouse.active = false; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    mouse.wheel += e.deltaY < 0 ? 1 : -1;
  }, { passive: false });
  canvas.addEventListener('mousedown', () => { mouse.active = true; });

  return {
    keys, mouse,
    down(code) { return !!keys[code]; },
    // True once per physical press; the game calls it every frame.
    hit(code) { const v = !!pressed[code]; pressed[code] = false; return v; },
    takeWheel() { const w = mouse.wheel; mouse.wheel = 0; return w; },
    // -1..1 pitch (up positive) and bank (right positive) from keys, mouse blended in.
    axes() {
      let pitch = 0, bank = 0;
      // Arrow keys steer; W/S are throttle, not pitch.
      if (keys.ArrowUp) pitch += 1;
      if (keys.ArrowDown) pitch -= 1;
      if (keys.ArrowLeft) bank -= 1;
      if (keys.ArrowRight) bank += 1;
      if (mouse.active) {
        bank += (mouse.x - 0.5) * 2 * 0.7;
        pitch += (0.5 - mouse.y) * 2 * 0.5;
      }
      return {
        pitch: Math.max(-1, Math.min(1, pitch)),
        bank: Math.max(-1, Math.min(1, bank)),
      };
    },
    throttleDelta() {
      let d = 0;
      if (keys.KeyW) d += 1;
      if (keys.KeyS) d -= 1;
      return d;
    },
  };
}
