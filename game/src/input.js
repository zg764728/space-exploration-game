// Keyboard and mouse input. Held keys steer and thrust; one-shot presses (scan, dock,
// start, pause) are queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice. Holding the left mouse button steers the
// ship toward the cursor; a quick click on a nearby planet or site docks with it.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_DOCK = 8;

const TURN_LEFT = new Set(['ArrowLeft', 'KeyA']);
const TURN_RIGHT = new Set(['ArrowRight', 'KeyD']);
const THRUST = new Set(['ArrowUp', 'KeyW']);
const BRAKE = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Enter']);
const SCAN = new Set(['Space']);
const DOCK = new Set(['KeyE']);
const PAUSE = new Set(['KeyP', 'Escape']);

/** `toField` turns a pointer event's client pixels into field pixels (the renderer owns the scale). */
export function createInput(canvas, toField) {
  let left = false;
  let right = false;
  let thrust = false;
  let brake = false;
  let actions = 0;
  let pointer = { x: 0, y: 0, down: false, downAt: 0, downX: 0, downY: 0 };
  let clicked = null;

  window.addEventListener('keydown', (event) => {
    if (TURN_LEFT.has(event.code)) left = true;
    else if (TURN_RIGHT.has(event.code)) right = true;
    else if (THRUST.has(event.code)) thrust = true;
    else if (BRAKE.has(event.code)) brake = true;
    else if (SCAN.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SCAN;
    } else if (DOCK.has(event.code)) {
      if (!event.repeat) actions |= ACTION_DOCK;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (TURN_LEFT.has(event.code)) left = false;
    else if (TURN_RIGHT.has(event.code)) right = false;
    else if (THRUST.has(event.code)) thrust = false;
    else if (BRAKE.has(event.code)) brake = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    thrust = false;
    brake = false;
    pointer.down = false;
  });

  function atField(event) {
    return toField(event.clientX, event.clientY);
  }

  canvas.addEventListener('pointermove', (event) => {
    const at = atField(event);
    pointer.x = at.x;
    pointer.y = at.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const at = atField(event);
    pointer.x = at.x;
    pointer.y = at.y;
    pointer.down = true;
    pointer.downAt = performance.now();
    pointer.downX = event.clientX;
    pointer.downY = event.clientY;
    if (event.button === 2) actions |= ACTION_SCAN;
  });
  window.addEventListener('pointerup', (event) => {
    pointer.down = false;
    // A quick press without much movement is a click: dock with what is under it.
    const quick = performance.now() - pointer.downAt < 260;
    const still = Math.hypot(event.clientX - pointer.downX, event.clientY - pointer.downY) < 10;
    if (quick && still && event.button === 0) clicked = atField(event);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** -1 to turn left, 1 to turn right, 0 for neither or both. */
    turn() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    thrusting() {
      return thrust;
    },
    braking() {
      return brake;
    },
    /** Mouse steering while the button is held: the point to fly toward, in field pixels. */
    steer() {
      if (!pointer.down) return null;
      return { x: pointer.x, y: pointer.y };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last click point since the last call, or null. */
    takeClick() {
      const at = clicked;
      clicked = null;
      return at;
    },
  };
}
