// Scanning and surveying: how the belt answers back.
// A scan pings every world in range and writes what it finds into the log.
// A survey flies close, holds still, and takes cargo home — and charts the site.
import { DOCK_RANGE, PRICES, SCAN_COOLDOWN, SCAN_PULSE_TIME, SCAN_RANGE, SURVEY_RANGE, SURVEY_TIME } from './config.js';
import { LOG_KIND } from './log.js';
import { distanceToBody, yieldLine } from './planets.js';

export function createScan() {
  return {
    cooldown: 0,
    pulse: 0, // 0 = idle; otherwise 0..1 progress of the expanding ring
    pulseX: 0,
    pulseY: 0,
    survey: null, // { body, progress } while a survey channel runs
    surveyTarget: null,
  };
}

/** Fire a scan pulse if it is ready and the ship can pay the fuel. Returns true on fire. */
export function fireScan(state, scan) {
  if (scan.cooldown > 0 || scan.pulse > 0) return false;
  if (state.fuel < 2) return false;
  state.fuel -= 2;
  scan.cooldown = SCAN_COOLDOWN;
  scan.pulse = 0.0001;
  scan.pulseX = state.ship.x;
  scan.pulseY = state.ship.y;
  return true;
}

/**
 * Advance the pulse and, when it reaches a world, log what the scan finds there.
 * First scan of an anomaly pays a signal bounty and changes the next move.
 */
export function updateScan(state, scan, dt) {
  if (scan.cooldown > 0) scan.cooldown -= dt;
  if (scan.pulse <= 0) return;
  scan.pulse += dt / SCAN_PULSE_TIME;
  if (scan.pulse < 1) return;
  scan.pulse = 0;
  const found = [];
  for (const body of state.bodies) {
    const d = Math.hypot(body.x - scan.pulseX, body.y - scan.pulseY);
    if (d > SCAN_RANGE + body.radius) continue;
    const first = !body.scanned;
    body.scanned = true;
    if (first) {
      state.discoveries += 1;
      found.push(body);
      if (body.kind === 'anomaly') {
        state.credits += 40;
        state.log.add(`ANOMALY ${body.name}: ${body.blurb}  +40 CR signal bounty`, LOG_KIND.find, state.time);
        state.banner = { text: `ANOMALY DETECTED — ${body.name}`, sub: body.blurb, until: state.time + 3.5 };
        state.sound('discovery');
      } else if (body.kind === 'station') {
        state.log.add(`SCAN ${body.name}: ${yieldLine(body)} — dock in range ${DOCK_RANGE}u`, LOG_KIND.info, state.time);
      } else {
        state.log.add(`SCAN ${body.name}: holds ${yieldLine(body)} — ${Math.round(d)}u out`, LOG_KIND.find, state.time);
      }
    }
  }
  if (found.length > 0) state.sound('scan');
  else state.log.add('SCAN: nothing new in range — fly further out', LOG_KIND.info, state.time);
}

/** Begin a survey channel on a body in range. Returns true when it starts. */
export function startSurvey(state, scan, body) {
  if (!body || scan.survey) return false;
  if (body.surveysLeft <= 0) return false;
  if (distanceToBody(state.ship, body) > SURVEY_RANGE) return false;
  scan.survey = { body, progress: 0 };
  scan.surveyTarget = body;
  return true;
}

/** Advance a running survey; on completion the cargo lands and the site is charted. */
export function updateSurvey(state, scan, dt) {
  const survey = scan.survey;
  if (!survey) return;
  const body = survey.body;
  if (distanceToBody(state.ship, body) > SURVEY_RANGE + 30) {
    state.log.add(`SURVEY ${body.name} broken off — drifted out of range`, LOG_KIND.warn, state.time);
    scan.survey = null;
    return;
  }
  survey.progress += dt / SURVEY_TIME;
  if (survey.progress < 1) return;
  scan.survey = null;
  body.surveysLeft -= 1;
  const firstChart = body.chart && !body.surveyed;
  body.surveyed = true;
  if (firstChart) {
    state.charted += 1;
    state.score += 150;
  }
  const gained = [];
  for (const [kind, n] of Object.entries(body.yield)) {
    state.cargo[kind] = (state.cargo[kind] ?? 0) + n;
    gained.push(`${n} ${kind.toUpperCase()}`);
  }
  if (gained.length > 0) {
    state.log.add(`SURVEY ${body.name}: +${gained.join(' + ')}  (cargo ${cargoTotal(state.cargo)})`, LOG_KIND.good, state.time);
  }
  if (firstChart) {
    state.banner = { text: `CHARTED — ${body.name}  (${state.charted}/8)`, sub: body.blurb, until: state.time + 3.5 };
    state.log.add(`CHARTED ${body.name} — ${state.charted} of 8 sites surveyed`, LOG_KIND.good, state.time);
    state.sound('discovery');
  } else {
    state.sound('collect');
  }
  if (body.surveysLeft <= 0 && body.kind !== 'station') {
    state.log.add(`${body.name} depleted — nothing left to survey here`, LOG_KIND.warn, state.time);
  }
}

export function cargoTotal(cargo) {
  return Object.values(cargo).reduce((sum, n) => sum + n, 0);
}

/** Sell every unit of cargo at a station in dock range. Returns credits earned. */
export function sellCargo(state) {
  const total = cargoTotal(state.cargo);
  if (total <= 0) return 0;
  let earned = 0;
  for (const [kind, n] of Object.entries(state.cargo)) {
    earned += n * (PRICES[kind] ?? 0);
    state.cargo[kind] = 0;
  }
  state.credits += earned;
  state.score += earned;
  state.log.add(`SOLD ${total} cargo at ${state.dockBody?.name ?? 'station'}: +${earned} CR`, LOG_KIND.good, state.time);
  state.sound('sell');
  return earned;
}

/** Dock: spend credits to refuel and repair. Returns what was bought, or null. */
export function dock(state) {
  const body = state.dockBody;
  if (!body) return null;
  const fuelWant = Math.ceil(100 - state.fuel);
  const hullWant = Math.ceil(100 - state.hull);
  const fuelCost = Math.ceil(fuelWant / 5);
  const hullCost = Math.ceil(hullWant / 2);
  const cost = Math.min(state.credits, fuelCost + hullCost);
  if (cost <= 0 && fuelWant <= 0 && hullWant <= 0) return { fuel: 0, hull: 0, cost: 0 };
  if (cost <= 0) return null;
  // Fuel first, then hull, with whatever credits are on hand.
  const fuelBought = Math.min(fuelWant, cost * 5);
  const spentFuel = Math.ceil(fuelBought / 5);
  const hullBought = Math.min(hullWant, (cost - spentFuel) * 2);
  state.fuel = Math.min(100, state.fuel + fuelBought);
  state.hull = Math.min(100, state.hull + hullBought);
  state.credits -= spentFuel + Math.ceil(hullBought / 2);
  state.log.add(`DOCKED ${body.name}: +${Math.round(fuelBought)} fuel, +${Math.round(hullBought)} hull — ${state.credits} CR left`, LOG_KIND.good, state.time);
  state.sound('dock');
  return { fuel: fuelBought, hull: hullBought, cost: state.credits };
}
