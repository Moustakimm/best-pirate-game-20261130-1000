// Keyboard and mouse, read once a frame. Arrow keys / WASD steer and trim the
// sails, Space fires a broadside at the mouse, click fires at the click point,
// E docks at a port, 1-4 trade while docked, P pauses, R restarts.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_FIRE = 4;
export const ACTION_DOCK = 8;

const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const FIRE_KEYS = new Set(['Space']);
const DOCK_KEYS = new Set(['KeyE']);

export function createInput(canvas) {
  const keys = new Set();
  const actions = { bits: 0, trade: 0 };
  let mouseX = 0;
  let mouseY = 0;
  let mouseDown = false;

  function onKeyDown(event) {
    if (event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (CONFIRM_KEYS.has(event.code)) actions.bits |= ACTION_CONFIRM;
    if (PAUSE_KEYS.has(event.code)) actions.bits |= ACTION_PAUSE;
    if (FIRE_KEYS.has(event.code)) actions.bits |= ACTION_FIRE;
    if (DOCK_KEYS.has(event.code)) actions.bits |= ACTION_DOCK;
    if (event.code === 'Digit1') actions.trade = 1;
    if (event.code === 'Digit2') actions.trade = 2;
    if (event.code === 'Digit3') actions.trade = 3;
    if (event.code === 'Digit4') actions.trade = 4;
    if (event.code === 'KeyR') actions.bits |= ACTION_CONFIRM;
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    mouseDown = true;
    actions.bits |= ACTION_FIRE;
  }
  function onMouseUp() {
    mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    // -1 port, 0 steady, +1 starboard.
    helm() {
      const left = keys.has('ArrowLeft') || keys.has('KeyA');
      const right = keys.has('ArrowRight') || keys.has('KeyD');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    // Sail trim: +1 more sail, -1 less sail.
    trim() {
      const more = keys.has('ArrowUp') || keys.has('KeyW');
      const less = keys.has('ArrowDown') || keys.has('KeyS');
      return (more ? 1 : 0) - (less ? 1 : 0);
    },
    aim() {
      return { x: mouseX, y: mouseY, down: mouseDown };
    },
    takeActions() {
      const taken = { bits: actions.bits, trade: actions.trade };
      actions.bits = 0;
      actions.trade = 0;
      return taken;
    },
  };
}
