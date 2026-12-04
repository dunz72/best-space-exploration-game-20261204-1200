// ASTRAL DRIFT — chart the dead belt. Boot and the one loop: input is read every
// frame, the world advances in fixed 1/60 s steps, and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the belt. ?shot=cover|scan|discovery|map (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, resetWorld, stepWorld, EVENT_OVER, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer } from './render.js';
import { drawHud, drawScreen } from './hud.js';
import { stageShot } from './shots.js';
import { createSound } from './sound.js';
import { nearestBody } from './planets.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
world.sound = createSound();
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best chart then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, seed);
  if (scene.mapView) {
    renderer.centreOnMap(scene.zoom);
    // The log panel covers the right of the frame: shift the belt left so the
    // far worlds (Ilya, Nix) stay visible in the map shot.
    renderer.view.x += 450;
  } else renderer.centreOnShip(world, scene.zoom);
  let painted = 0;
  function paint() {
    renderer.draw(world);
    drawHud(canvas.getContext('2d'), world, scene.screen);
    drawScreen(canvas.getContext('2d'), world, scene.screen, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = 'title';
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let zoom = 1;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetWorld(world, createRandom(Math.floor(Math.random() * 4294967296)));
    world.sound = createSound();
    zoom = 1;
    accumulator = 0;
    screen = 'play';
    announce('Playing. Chart 8 sites. Watch your fuel.');
  }

  function endGame() {
    screen = 'over';
    if (world.charted > best) {
      best = world.charted;
      saveBest(best);
    }
    announce(`Game over. Charted ${world.charted} of 8. Score ${world.score}. Best ${best}.`);
  }

  function winGame() {
    screen = 'complete';
    if (world.charted > best) {
      best = world.charted;
      saveBest(best);
    }
    announce(`Mission complete. All 8 sites charted. Score ${world.score}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === 'title' || screen === 'over' || screen === 'complete')) startGame();
    else if (actions & ACTION_PAUSE && screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === 'paused') {
      screen = 'play';
      announce('Playing.');
    }
    return actions;
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    if (screen !== 'play') return;
    // A click on a world marks it as the waypoint; anywhere else clears it.
    const view = renderer.view;
    const wx = click.x / view.zoom + view.x;
    const wy = click.y / view.zoom + view.y;
    let marked = null;
    for (const body of world.bodies) {
      if (Math.hypot(body.x - wx, body.y - wy) < body.radius + 40) {
        marked = body;
        break;
      }
    }
    world.waypoint = marked;
    if (marked) announce(`Waypoint set: ${marked.name}.`);
  }

  function handleWheel() {
    const steps = input.takeWheel();
    if (steps === 0) return;
    zoom = Math.max(0.5, Math.min(1.3, zoom + steps * 0.1));
  }

  function step(actions) {
    if (screen === 'title') {
      // The belt drifts behind the title screen.
      world.time += STEP;
      for (const body of world.bodies) body.spin += body.spinSpeed * STEP;
      return;
    }
    const events = stepWorld(world, input.held, actions, STEP);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_WIN) winGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    handleClick();
    handleWheel();
    if (screen === 'title' || screen === 'play') {
      while (accumulator >= STEP && (screen === 'title' || screen === 'play')) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.centreOnShip(world, zoom);
    const ctx = canvas.getContext('2d');
    renderer.draw(world);
    drawHud(ctx, world, screen);
    drawScreen(ctx, world, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting it fly unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    }
  });

  announce('Astral Drift. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
