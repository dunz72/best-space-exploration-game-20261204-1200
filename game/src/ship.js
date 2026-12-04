// The survey ship: thrust, turn, brake and the drift gravity gives it.
// The ship never stops dead — that drift is the game: every burn is a decision.
import { GRAVITY_K, GRAVITY_MAX, GRAVITY_RANGE, SHIP, WORLD_H, WORLD_W } from './config.js';

export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    braking: false,
    invulnerable: 0,
  };
}

/** One physics step. `held` is the input state; `bodies` bend the flight path. */
export function stepShip(ship, held, dt, bodies) {
  ship.thrusting = false;
  ship.braking = false;
  if (held.left) ship.angle -= SHIP.turn * dt;
  if (held.right) ship.angle += SHIP.turn * dt;

  let fuelBurn = 0;
  if (held.thrust) {
    ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
    ship.thrusting = true;
    fuelBurn = SHIP.fuelThrustPerSec * dt;
  }
  if (held.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const cut = Math.min(speed, SHIP.brake * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
    }
    ship.braking = true;
    fuelBurn += SHIP.fuelBrakePerSec * dt;
  }

  // Gravity: every world pulls the ship a little when it flies close.
  for (const body of bodies) {
    const dx = body.x - ship.x;
    const dy = body.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const reach = body.radius * GRAVITY_RANGE;
    if (dist > body.radius + 4 && dist < reach) {
      const pull = Math.min(GRAVITY_MAX, (GRAVITY_K * body.radius) / (dist * dist));
      ship.vx += (dx / dist) * pull * dt;
      ship.vy += (dy / dist) * pull * dt;
    }
  }

  // Soft speed cap: space is frictionless, but the survey drive is not endless.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The belt has edges: bounce softly off them rather than leaving the chart.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD_W - 40) { ship.x = WORLD_W - 40; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD_H - 40) { ship.y = WORLD_H - 40; ship.vy = -Math.abs(ship.vy) * 0.4; }
  if (ship.invulnerable > 0) ship.invulnerable -= dt;
  return fuelBurn;
}

/** Speed in world units per second, for the HUD. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
