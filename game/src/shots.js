// Screenshot scenes behind ?shot=cover|scan|discovery|map.
// Each one plays the real rules forward from a fresh belt for a fixed number of
// steps, steered by a simple autopilot (turn toward the next uncharted site, burn
// in short coasting bursts, scan when a world is in range, hold still to survey),
// so the frame is what a real game looks like and the same seed gives the same frame.
import { STEP } from './config.js';
import { resetWorld, stepWorld } from './world.js';
import { createRandom } from './random.js';
import { nearestBody, nextTarget } from './planets.js';
import { fireScan } from './scan.js';
import { shipSpeed } from './ship.js';

const SAMPLE = STEP;

/** Steer toward `target`: turn to face it, burn while aligned and slow, brake close in. */
function pilotHeld(state, target) {
  const ship = state.ship;
  const held = { thrust: false, left: false, right: false, brake: false, surveyHeld: false };
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.atan2(dy, dx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (diff > 0.12) held.right = true;
  else if (diff < -0.12) held.left = true;
  const speed = shipSpeed(ship);
  if (dist < 320 && speed > 70) held.brake = true;
  else if (Math.abs(diff) < 0.5 && speed < 220) held.thrust = true;
  if (state.surveyBody) held.surveyHeld = true;
  return held;
}

/** One autopilot step: scan when something new is in range, fly, survey when close. */
function pilotStep(state, target, autoScan = true) {
  const near = nearestBody(state.ship, state.bodies);
  if (autoScan && near.body && !near.body.scanned && near.distance < 700) fireScan(state, state.scan);
  const held = pilotHeld(state, target);
  stepWorld(state, held, 0, SAMPLE);
}

/** Fly the autopilot at `target` until the ship is close, or the step budget runs out. */
function flyTo(state, target, maxSeconds, autoScan = true) {
  const steps = Math.floor(maxSeconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (state.status !== 'playing') break;
    const dist = Math.hypot(target.x - state.ship.x, target.y - state.ship.y);
    if (dist < target.radius + 190 && shipSpeed(state.ship) < 60) break;
    pilotStep(state, target, autoScan);
  }
}

/**
 * Stage the named scene in `state` (fresh belt from `seed`) and return the screen
 * to draw over it. The renderer then paints it twice and sets window.__shotReady.
 */
export function stageShot(name, state, seed) {
  resetWorld(state, createRandom(seed));
  state.sound = () => {};
  const bodies = state.bodies;
  const byId = (id) => bodies.find((b) => b.id === id);

  if (name === 'scan') {
    const veskar = byId('veskar');
    state.waypoint = veskar;
    // Fly in without auto-scanning, so the scripted scan below is the one
    // that finds Veskar and writes it into the log.
    flyTo(state, veskar, 40, false);
    const holdStill = { thrust: false, left: false, right: false, brake: true, surveyHeld: false };
    // One scan finishes (its finds land in the log), the cooldown runs out,
    // then a second pulse is frozen mid-expansion so the ring is visible.
    fireScan(state, state.scan);
    for (let i = 0; i < 3 / SAMPLE && state.scan.pulse > 0; i += 1) stepWorld(state, holdStill, 0, SAMPLE);
    for (let i = 0; i < 3 / SAMPLE && state.scan.cooldown > 0; i += 1) stepWorld(state, holdStill, 0, SAMPLE);
    fireScan(state, state.scan);
    for (let i = 0; i < 0.8 / SAMPLE && state.scan.pulse > 0 && state.scan.pulse < 0.6; i += 1) {
      stepWorld(state, holdStill, 0, SAMPLE);
    }
    return { screen: 'play', zoom: 1 };
  }

  if (name === 'discovery') {
    const choir = byId('choir');
    state.waypoint = choir;
    flyTo(state, choir, 120);
    // Scan the anomaly (the bounty and banner land), then survey it once.
    fireScan(state, state.scan);
    for (let i = 0; i < 2 / SAMPLE && state.scan.pulse > 0; i += 1) stepWorld(state, pilotHeld(state, choir), 0, SAMPLE);
    const surveyHeld = { thrust: false, left: false, right: false, brake: true, surveyHeld: true };
    for (let i = 0; i < 6 / SAMPLE; i += 1) {
      stepWorld(state, surveyHeld, 0, SAMPLE);
      if (choir.surveyed) break;
    }
    return { screen: 'play', zoom: 1 };
  }

  if (name === 'map') {
    const morrow = byId('morrow');
    state.waypoint = morrow;
    flyTo(state, morrow, 45);
    return { screen: 'play', zoom: 0.22, mapView: true };
  }

  // cover: fly the belt — chart Veskar, then head for Thalea — so the frame holds
  // a ship mid-flight, a world, cargo numbers and a log full of finds.
  let target = nextTarget(bodies);
  flyTo(state, target, 45);
  const surveyHeld = { thrust: false, left: false, right: false, brake: true, surveyHeld: true };
  for (let i = 0; i < 5 / SAMPLE; i += 1) {
    stepWorld(state, surveyHeld, 0, SAMPLE);
    if (target.surveyed) break;
  }
  target = nextTarget(bodies);
  if (target) {
    state.waypoint = target;
    flyTo(state, target, 25);
  }
  return { screen: 'play', zoom: 1 };
}
