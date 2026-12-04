// ASTRAL DRIFT — chart the dead belt. Tunables and the fixed layout of the belt.
// One screen is 1280 x 720; the belt itself is a much larger chart the ship flies across.
export const STEP = 1 / 60;
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 5200;
export const WORLD_H = 3600;
export const BEST_KEY = 'astral-drift-best-charted';

// Ship handling: thrust you can feel, drift you have to plan around.
export const SHIP = {
  accel: 300,
  turn: 3.4,
  brake: 200,
  maxSpeed: 430,
  radius: 13,
  fuelMax: 100,
  fuelThrustPerSec: 3,
  fuelBrakePerSec: 1,
  fuelScanCost: 2,
  hullMax: 100,
};

// Gravity bends a route near a world: accel = GRAVITY_K * radius / dist^2, capped.
export const GRAVITY_K = 42000;
export const GRAVITY_MAX = 150;
export const GRAVITY_RANGE = 3.4;

// Scanning and surveying.
export const SCAN_RANGE = 760;
export const SCAN_COOLDOWN = 2.5;
export const SCAN_PULSE_TIME = 1.4;
export const SURVEY_RANGE = 175;
export const SURVEY_TIME = 1.6;
export const DOCK_RANGE = 210;

// What a unit of cargo sells for at a station, in credits.
export const PRICES = { ice: 6, metal: 8, bio: 12, relic: 25 };
// Docking refuels and repairs: 1 credit buys this much fuel / hull.
export const DOCK_FUEL_PER_CREDIT = 5;
export const DOCK_HULL_PER_CREDIT = 2;

// The belt's worlds. `yield` is what one survey takes home; `surveys` is how many
// surveys a world holds. `chart` marks the eight sites the mission must survey.
export const BODY_DEFS = [
  { id: 'haven', name: 'HAVEN GATE', kind: 'station', x: 560, y: 1800, radius: 46, color: '#7fd4ff', chart: false, surveys: 0, yield: {}, blurb: 'Home station. Dock (R) to refuel and repair, sell cargo (X).' },
  { id: 'veskar', name: 'VESKAR', kind: 'rock', x: 1500, y: 900, radius: 95, color: '#c96a3b', chart: true, surveys: 4, yield: { metal: 3 }, blurb: 'Rust-red rock world. Old strip mines glint in the canyons.' },
  { id: 'thalea', name: 'THALEA', kind: 'ice', x: 2450, y: 620, radius: 80, color: '#9fd8ff', chart: true, surveys: 4, yield: { ice: 4 }, blurb: 'Ice world. Frozen seas hide fresh water under the crust.' },
  { id: 'morrow', name: 'MORROW', kind: 'desert', x: 3300, y: 1150, radius: 110, color: '#e0a44f', chart: true, surveys: 4, yield: { metal: 2, relic: 1 }, blurb: 'Dune world. Something old sleeps under the sand.' },
  { id: 'kestrel', name: 'KESTREL POST', kind: 'station', x: 3950, y: 2150, radius: 40, color: '#8fe388', chart: true, surveys: 0, yield: {}, blurb: 'Lonely outpost. A friendly dock this far out.' },
  { id: 'ilya', name: 'ILYA', kind: 'gas', x: 4300, y: 900, radius: 150, color: '#5ec8b8', ring: true, chart: true, surveys: 4, yield: { bio: 3 }, blurb: 'Banded gas giant. Its upper clouds bloom with life.' },
  { id: 'nix', name: 'NIX', kind: 'ice', x: 4600, y: 2650, radius: 85, color: '#cfe6ff', chart: true, surveys: 4, yield: { ice: 3, bio: 1 }, blurb: 'Pale frozen world. Spores drift in its thin air.' },
  { id: 'choir', name: 'THE CHOIR', kind: 'anomaly', x: 2900, y: 2950, radius: 58, color: '#b78cff', chart: true, surveys: 3, yield: { relic: 2 }, blurb: 'A signal that sings in prime numbers. No one built this.' },
  { id: 'relic', name: 'DRIFT RELIC', kind: 'anomaly', x: 1200, y: 2950, radius: 55, color: '#ffd76a', chart: true, surveys: 3, yield: { relic: 2 }, blurb: 'A derelict ark, cold for a thousand years. Its vaults are open.' },
];

// The asteroid belt: a band of drifting rocks between the inner worlds and the far ones.
export const BELT = { x0: 1750, x1: 3450, y0: 1680, y1: 2080, count: 64 };

// Colours the whole interface is drawn from.
export const COLORS = {
  space: '#04060e',
  panel: 'rgba(7, 14, 26, 0.78)',
  panelEdge: '#2b6f6a',
  accent: '#35e0c8',
  amber: '#ffb454',
  text: '#dfe9f2',
  dim: '#8fa3b8',
  danger: '#ff6a5e',
  fuel: '#3fd2ff',
  hull: '#7be495',
};
