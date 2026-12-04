// The belt's worlds and rocks: built once from a seed, then flown through.
// A body is a place worth reaching: it has a name, a look, a yield, and a chart flag.
import { BELT, BODY_DEFS } from './config.js';

/** One world of the belt, copied from its definition and given live state. */
function makeBody(def) {
  return {
    id: def.id,
    name: def.name,
    kind: def.kind,
    x: def.x,
    y: def.y,
    radius: def.radius,
    color: def.color,
    ring: Boolean(def.ring),
    blurb: def.blurb,
    chart: def.chart,
    yield: { ...def.yield },
    surveysLeft: def.surveys,
    scanned: false,
    surveyed: false,
    // A slow spin so a planet reads as a place, not a sticker.
    spin: 0,
    spinSpeed: 0.05 + Math.random() * 0.05,
    craters: [],
  };
}

export function buildBodies(random) {
  const bodies = BODY_DEFS.map(makeBody);
  for (const body of bodies) {
    const craters = body.kind === 'gas' ? 0 : body.kind === 'station' ? 0 : 5;
    for (let i = 0; i < craters; i += 1) {
      body.craters.push({
        a: random.range(0, Math.PI * 2),
        d: random.range(0.15, 0.8) * body.radius,
        r: random.range(0.06, 0.16) * body.radius,
      });
    }
  }
  return bodies;
}

/** The drifting rocks of the belt: hazards that also hide a unit of metal each. */
export function buildAsteroids(random) {
  const rocks = [];
  for (let i = 0; i < BELT.count; i += 1) {
    rocks.push({
      x: random.range(BELT.x0, BELT.x1),
      y: random.range(BELT.y0, BELT.y1),
      radius: random.range(9, 26),
      angle: random.range(0, Math.PI * 2),
      spin: random.range(-0.3, 0.3),
      vx: random.range(-6, 6),
      vy: random.range(-4, 4),
      metal: 1,
      shade: random.range(0.55, 0.95),
      points: [0, 1, 2, 3, 4, 5, 6].map((k) => random.range(0.72, 1.08)),
    });
  }
  return rocks;
}

/** How far the ship is from a body's edge, in world units. */
export function distanceToBody(ship, body) {
  return Math.hypot(ship.x - body.x, ship.y - body.y) - body.radius;
}

/** The nearest body to the ship, and how far its edge is. */
export function nearestBody(ship, bodies) {
  let best = null;
  let bestDist = Infinity;
  for (const body of bodies) {
    const d = distanceToBody(ship, body);
    if (d < bestDist) {
      bestDist = d;
      best = body;
    }
  }
  return { body: best, distance: bestDist };
}

/** A short line for the HUD about what a body holds, once it has been scanned. */
export function yieldLine(body) {
  const parts = Object.entries(body.yield).map(([kind, n]) => `${n} ${kind.toUpperCase()}`);
  if (body.surveysLeft <= 0) return 'DEPLETED';
  return parts.length > 0 ? parts.join(' + ') : 'NO CARGO — DOCK HERE';
}

/** The chart sites the mission must survey, in belt order. */
export function chartTargets(bodies) {
  return bodies.filter((b) => b.chart);
}

/** The next un-surveyed chart site, for the objective line and the waypoint hint. */
export function nextTarget(bodies) {
  return chartTargets(bodies).find((b) => !b.surveyed) ?? null;
}
