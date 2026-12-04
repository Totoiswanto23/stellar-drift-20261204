// Stellar Drift — keyboard and mouse input. Buttons are registered by the
// renderer each frame (title START, end-screen RESTART); clicks are matched
// against them, otherwise they become a world click (autopilot target).
export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(), // edge-triggered keys, consumed each frame
    mouseX: 0,
    mouseY: 0,
    clicked: null, // {x, y} once per click, consumed each frame
    buttons: [], // {id, x, y, w, h} rebuilt every render
  };
}

export function attachInputListeners(input, canvas) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    input.keys.add(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clicked = {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  });
  window.addEventListener('blur', () => input.keys.clear());
}

export function keyDown(input, ...names) {
  return names.some((n) => input.keys.has(n));
}

export function keyPressed(input, ...names) {
  return names.some((n) => input.pressed.has(n));
}

// Thrust direction from WASD / arrows, normalised to length <= 1.
export function thrustVector(input) {
  let ax = 0;
  let ay = 0;
  if (keyDown(input, 'a', 'ArrowLeft')) ax -= 1;
  if (keyDown(input, 'd', 'ArrowRight')) ax += 1;
  if (keyDown(input, 'w', 'ArrowUp')) ay -= 1;
  if (keyDown(input, 's', 'ArrowDown')) ay += 1;
  const len = Math.hypot(ax, ay);
  if (len > 1) { ax /= len; ay /= len; }
  return { ax, ay };
}

export function takeClickedButton(input) {
  if (!input.clicked) return null;
  const { x, y } = input.clicked;
  for (const b of input.buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      input.clicked = null;
      return b.id;
    }
  }
  return null;
}

export function takeWorldClick(input) {
  const c = input.clicked;
  input.clicked = null;
  return c;
}

export function clearButtons(input) {
  input.buttons.length = 0;
}

export function endFrame(input) {
  input.pressed.clear();
}
