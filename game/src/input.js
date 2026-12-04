// Keyboard and mouse: thrust and steer, scan and survey, click a world to mark it.
// Keys are read as a held set each frame; clicks and wheel turns are queued as events.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_SURVEY = 8;
export const ACTION_DOCK = 16;
export const ACTION_SELL = 32;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyE: ACTION_SCAN,
  KeyC: ACTION_SURVEY,
  KeyR: ACTION_DOCK,
  KeyX: ACTION_SELL,
};

export function createInput(canvas) {
  const held = {
    thrust: false,
    left: false,
    right: false,
    brake: false,
    surveyHeld: false,
  };
  let actions = 0;
  let click = null; // { x, y } in canvas pixels, consumed by the game
  let wheel = 0;

  function keyHeld(code) {
    return code === 'KeyW' || code === 'ArrowUp' || code === 'KeyS' || code === 'ArrowDown'
      || code === 'KeyA' || code === 'ArrowLeft' || code === 'KeyD' || code === 'ArrowRight'
      || code === 'KeyC';
  }

  function down(event) {
    if (keyHeld(event.code)) event.preventDefault();
    switch (event.code) {
      case 'KeyW':
      case 'ArrowUp':
        held.thrust = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        held.brake = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        held.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        held.right = true;
        break;
      case 'KeyC':
        held.surveyHeld = true;
        break;
      default:
        break;
    }
    const action = KEY_ACTIONS[event.code];
    if (action !== undefined) {
      if (!event.repeat) actions |= action;
      event.preventDefault();
    }
  }

  function up(event) {
    switch (event.code) {
      case 'KeyW':
      case 'ArrowUp':
        held.thrust = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        held.brake = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        held.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        held.right = false;
        break;
      case 'KeyC':
        held.surveyHeld = false;
        break;
      default:
        break;
    }
  }

  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onWheel(event) {
    event.preventDefault();
    wheel += event.deltaY > 0 ? -1 : 1;
  }

  function blur() {
    held.thrust = false;
    held.left = false;
    held.right = false;
    held.brake = false;
    held.surveyHeld = false;
  }

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  canvas.addEventListener('pointerdown', onClick);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  return {
    held,
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    takeWheel() {
      const taken = wheel;
      wheel = 0;
      return taken;
    },
  };
}
