// The world: everything the game is, and one step of it.
// Owns the ship, the belt, the cargo, the clock and the win/lose state.
import { DOCK_RANGE, SHIP, STEP, SURVEY_RANGE } from './config.js';
import { createRandom } from './random.js';
import { createLog, LOG_KIND } from './log.js';
import { buildAsteroids, buildBodies, nearestBody } from './planets.js';
import { createShip, stepShip } from './ship.js';
import { cargoTotal, createScan, dock, fireScan, sellCargo, startSurvey, updateScan, updateSurvey } from './scan.js';

export const EVENT_NONE = 0;
export const EVENT_OVER = 1;
export const EVENT_WIN = 2;

export function createWorld(random) {
  const bodies = buildBodies(random);
  const asteroids = buildAsteroids(random);
  const state = {
    bodies,
    asteroids,
    ship: createShip(560, 1680),
    log: createLog(),
    scan: createScan(),
    cargo: { ice: 0, metal: 0, bio: 0, relic: 0 },
    credits: 20,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    time: 0,
    charted: 0,
    discoveries: 0,
    score: 0,
    status: 'playing', // playing | complete | adrift | destroyed
    banner: null,
    waypoint: null, // a body the player marked by clicking it
    dockBody: null,
    surveyBody: null,
    fuelEmptyTime: 0,
    particles: [],
    stars: [],
    nebulae: [],
    sound: () => {},
  };
  // A fixed starfield and a few nebulae, drawn with parallax behind the belt.
  for (let i = 0; i < 1500; i += 1) {
    state.stars.push({
      x: random.range(0, 5200),
      y: random.range(0, 3600),
      r: random.range(0.5, 1.9),
      depth: random.range(0.15, 0.6),
      twinkle: random.range(0, Math.PI * 2),
    });
  }
  const nebulaColors = ['#173a5e', '#3a1d5e', '#0e4a3a', '#5e2a1d', '#1d2a5e'];
  for (let i = 0; i < 12; i += 1) {
    state.nebulae.push({
      x: random.range(300, 4900),
      y: random.range(300, 3300),
      r: random.range(320, 640),
      color: nebulaColors[i % nebulaColors.length],
    });
  }
  return state;
}

/** Fresh state for a new run, keeping the same belt layout. */
export function resetWorld(state, random) {
  const fresh = createWorld(random);
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
}

function spawnTrail(state, dt) {
  const ship = state.ship;
  if (!ship.thrusting) return;
  const back = ship.angle + Math.PI;
  state.particles.push({
    x: ship.x + Math.cos(back) * 16,
    y: ship.y + Math.sin(back) * 16,
    vx: Math.cos(back) * 60 + (Math.random() - 0.5) * 30,
    vy: Math.sin(back) * 60 + (Math.random() - 0.5) * 30,
    life: 0.5,
    maxLife: 0.5,
    size: 3,
    color: '#ffb454',
  });
  if (state.particles.length > 320) state.particles.splice(0, state.particles.length - 320);
}

function updateParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
}

/** Worlds are solid: the ship skims off a surface instead of flying through a planet. */
function checkBodyCollisions(state) {
  const ship = state.ship;
  for (const body of state.bodies) {
    const dx = ship.x - body.x;
    const dy = ship.y - body.y;
    const dist = Math.hypot(dx, dy);
    const min = body.radius + SHIP.radius;
    if (dist >= min || dist === 0) continue;
    const nx = dx / dist;
    const ny = dy / dist;
    const into = ship.vx * nx + ship.vy * ny;
    if (into < 0) {
      ship.vx -= 1.6 * into * nx;
      ship.vy -= 1.6 * into * ny;
    }
    ship.x = body.x + nx * (min + 1);
    ship.y = body.y + ny * (min + 1);
    // A gentle skim costs nothing; a hard impact costs hull.
    const impact = Math.abs(into);
    if (impact > 140 && ship.invulnerable <= 0) {
      const damage = 3 + Math.round((impact - 140) / 25);
      state.hull = Math.max(0, state.hull - damage);
      ship.invulnerable = 1;
      state.log.add(`HULL SCRAPE on ${body.name} — -${damage} hull (${Math.round(state.hull)} left)`, LOG_KIND.warn, state.time);
      state.sound('hit');
    }
    if (state.hull <= 0) state.status = 'destroyed';
    return;
  }
}

/** Rock hits: the ship bounces off, takes hull damage, and the log says so. */
function checkAsteroidHits(state) {
  const ship = state.ship;
  if (ship.invulnerable > 0) return;
  for (const rock of state.asteroids) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const dist = Math.hypot(dx, dy);
    const min = rock.radius + SHIP.radius;
    if (dist >= min || dist === 0) continue;
    const nx = dx / dist;
    const ny = dy / dist;
    const into = ship.vx * nx + ship.vy * ny;
    if (into < 0) {
      ship.vx -= 1.8 * into * nx;
      ship.vy -= 1.8 * into * ny;
    }
    ship.x = rock.x + nx * (min + 1);
    ship.y = rock.y + ny * (min + 1);
    ship.invulnerable = 1;
    const damage = 8 + Math.round(Math.min(10, Math.abs(into) / 25));
    state.hull = Math.max(0, state.hull - damage);
    state.log.add(`HULL HIT — rock in the belt, -${damage} hull (${Math.round(state.hull)} left)`, LOG_KIND.warn, state.time);
    state.sound('hit');
    for (let i = 0; i < 10; i += 1) {
      state.particles.push({
        x: ship.x, y: ship.y,
        vx: (Math.random() - 0.5) * 220, vy: (Math.random() - 0.5) * 220,
        life: 0.5, maxLife: 0.5, size: 2.5, color: '#ff8a5e',
      });
    }
    if (state.hull <= 0) state.status = 'destroyed';
    return;
  }
}

/**
 * One fixed step of the game. `held` is the input state; `actions` are this frame's
 * pressed keys. Returns EVENT_OVER when the run ends, EVENT_WIN when it is charted.
 */
export function stepWorld(state, held, actions, dt = STEP) {
  if (state.status !== 'playing') return EVENT_NONE;
  state.time += dt;

  const fuelBurn = stepShip(state.ship, held, dt, state.bodies);
  state.fuel = Math.max(0, state.fuel - fuelBurn);
  spawnTrail(state, dt);
  updateParticles(state, dt);

  for (const body of state.bodies) body.spin += body.spinSpeed * dt;
  for (const rock of state.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
    if (rock.x < 1700) rock.x = 1700;
    if (rock.x > 3500) rock.x = 3500;
    if (rock.y < 1640) rock.y = 1640;
    if (rock.y > 2120) rock.y = 2120;
  }

  // Docking: the nearest station in range is the one the ship can use.
  const near = nearestBody(state.ship, state.bodies);
  state.dockBody = near.body && near.body.kind === 'station' && near.distance < DOCK_RANGE ? near.body : null;
  state.surveyBody = near.body && near.body.kind !== 'station' && near.distance < SURVEY_RANGE ? near.body : null;

  if (actions & 4) fireScan(state, state.scan); // ACTION_SCAN
  updateScan(state, state.scan, dt);
  if ((actions & 8) && state.surveyBody) startSurvey(state, state.scan, state.surveyBody); // ACTION_SURVEY
  if (held.surveyHeld && !state.scan.survey && state.surveyBody) startSurvey(state, state.scan, state.surveyBody);
  updateSurvey(state, state.scan, dt);
  if ((actions & 16) && state.dockBody) dock(state); // ACTION_DOCK
  if ((actions & 32) && state.dockBody) sellCargo(state); // ACTION_SELL

  checkAsteroidHits(state);
  checkBodyCollisions(state);
  if (state.hull <= 0) {
    state.status = 'destroyed';
    return EVENT_OVER;
  }

  // Out of fuel far from help: the ship drifts, then the mission ends.
  if (state.fuel <= 0 && !state.dockBody) {
    state.fuelEmptyTime += dt;
    if (state.fuelEmptyTime > 4) {
      state.status = 'adrift';
      state.log.add('ADRIFT — fuel exhausted, no station in reach', LOG_KIND.warn, state.time);
      return EVENT_OVER;
    }
    if (state.fuelEmptyTime > 0 && Math.floor(state.fuelEmptyTime * 2) !== Math.floor((state.fuelEmptyTime - dt) * 2)) {
      state.sound('alarm');
    }
  } else {
    state.fuelEmptyTime = 0;
  }

  if (state.banner && state.time > state.banner.until) state.banner = null;
  if (state.charted >= 8) {
    state.status = 'complete';
    state.score += Math.round(state.credits) + cargoTotal(state.cargo) * 10 + state.discoveries * 25;
    state.log.add(`MISSION COMPLETE — the dead belt is charted. Score ${state.score}`, LOG_KIND.good, state.time);
    state.sound('discovery');
    return EVENT_WIN;
  }
  return EVENT_NONE;
}
