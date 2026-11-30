// Keyboard and mouse, read once per frame. Actions are edge-triggered bits the
// main loop takes and clears; steering is a held -1/0/+1 value.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_INTERACT = 4;
export const ACTION_UNDOCK = 8;
export const ACTION_RESTART = 16;
const SHOP_KEYS = {
  Digit1: 'sell', Digit2: 'repair', Digit3: 'crew', Digit4: 'guns', Digit5: 'hold',
};

const TURN_KEYS = new Set(['ArrowLeft', 'KeyA']);
const TURN_RIGHT = new Set(['ArrowRight', 'KeyD']);

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let sailDelta = 0;
  let shopAction = null;
  let mouse = { x: 0, y: 0, clicked: false };

  function press(code) {
    if (code === 'Space' || code === 'Enter') actions |= ACTION_CONFIRM;
    if (code === 'Escape' || code === 'KeyP') actions |= ACTION_PAUSE;
    if (code === 'KeyE') actions |= ACTION_INTERACT;
    if (code === 'KeyQ') actions |= ACTION_UNDOCK;
    if (code === 'KeyR') actions |= ACTION_RESTART;
    if (code === 'ArrowUp' || code === 'KeyW') sailDelta += 1;
    if (code === 'ArrowDown' || code === 'KeyS') sailDelta -= 1;
    if (SHOP_KEYS[code]) shopAction = SHOP_KEYS[code];
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    held.add(event.code);
    press(event.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top, clicked: true };
    actions |= ACTION_CONFIRM;
  });

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  function takeMouse() {
    const taken = mouse;
    mouse = { x: taken.x, y: taken.y, clicked: false };
    return taken;
  }

  /** -1 port turn, +1 starboard turn, from the keys held this frame. */
  function turn() {
    let value = 0;
    for (const code of held) {
      if (TURN_KEYS.has(code)) value -= 1;
      if (TURN_RIGHT.has(code)) value += 1;
    }
    return value;
  }

  /** +1 raise sail, -1 lower sail, from the keys pressed since the last take. */
  function sailChange() {
    const value = sailDelta;
    sailDelta = 0;
    return value;
  }

  /** Whether a key is held down right now (steering, firing, digging). */
  function isHeld(code) {
    return held.has(code);
  }

  /** One shop trade (1-5) pressed since the last take, or null. */
  function takeShopAction() {
    const taken = shopAction;
    shopAction = null;
    return taken;
  }

  return { takeActions, takeMouse, turn, sailChange, isHeld, takeShopAction };
}
