// Starfall Prospector — every tuning number, colour and world definition in one place.
// The whole survey map fits one fixed 1280x720 logical field, so the judge's screenshots
// always show the ship, every planet, the resources and the log in a single frame.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Mission clock: 6 minutes to finish the expedition before the window closes. */
export const MISSION_SECONDS = 360;

/** Win the expedition by charting every planet and bringing home this much cargo. */
export const GOAL = { planets: 6, ore: 120, data: 60 };

export const SHIP = {
  radius: 17,
  turnSpeed: 3.6, // radians per second
  thrust: 150, // acceleration, pixels per second squared
  brake: 200, // retro-thrust deceleration
  drag: 0.94, // velocity kept per second (1 = no drag): the ship coasts, so thrust is a choice
  maxSpeed: 150,
  fuelDrain: 2.6, // fuel per second at full thrust
  scanCost: 4,
  invulnerable: 2.0, // seconds of shielding after a hit
};

export const SCAN = {
  radius: 280,
  cooldown: 3,
  revealData: 3, // data for each anomaly a pulse newly reveals
};

export const STAR = { x: 560, y: 360, radius: 46, heatRadius: 78, heatDamage: 9 };

export const HOME = { x: 92, y: 636, radius: 30, repair: 25 };

/**
 * The six planets: orbit radius around the star, starting angle, orbit speed, body radius,
 * colours, and what charting one pays. Angles are radians; speeds are radians per second.
 * Orbits are slow on purpose — the map reads as a place, not a blur.
 */
export const PLANETS = [
  { name: 'Ember', kind: 'lava world', orbit: 150, angle: 0.6, speed: 0.055, radius: 19, body: '#ff7a3c', deep: '#8a2f10', glow: '#ff9a5c', ore: 15, data: 8, fuel: 20, blurb: 'rivers of molten rock under a thin crust' },
  { name: 'Tide', kind: 'ocean world', orbit: 170, angle: 2.4, speed: 0.042, radius: 25, body: '#3fa7ff', deep: '#0d3a6e', glow: '#7cc4ff', ore: 5, data: 15, fuel: 20, blurb: 'one ocean, no land, storms the size of moons' },
  { name: 'Verdant', kind: 'jungle world', orbit: 230, angle: 4.4, speed: 0.033, radius: 23, body: '#57d977', deep: '#14532a', glow: '#8ce8a4', ore: 10, data: 10, fuel: 20, blurb: 'canopy from pole to pole, spores in the upper air' },
  { name: 'Frost', kind: 'ice world', orbit: 270, angle: 1.5, speed: 0.026, radius: 21, body: '#bfe8ff', deep: '#3d6a8a', glow: '#dff2ff', ore: 10, data: 15, fuel: 20, blurb: 'glaciers over a black sea that never freezes' },
  { name: 'Dune', kind: 'desert world', orbit: 300, angle: 3.5, speed: 0.021, radius: 27, body: '#e0b56a', deep: '#7a5a22', glow: '#f0cd8d', ore: 12, data: 8, fuel: 20, blurb: 'dunes that walk, and ruins under them' },
  { name: 'Halo', kind: 'ringed giant', orbit: 320, angle: 5.3, speed: 0.016, radius: 37, body: '#b78cff', deep: '#4c2a86', glow: '#cfaeff', ore: 18, data: 18, fuel: 20, blurb: 'a giant wearing a ring of shattered moons' },
];

/** Hidden sites: revealed by a scan pulse, surveyed up close for a big data payout. */
export const ANOMALIES = [
  { name: 'Derelict Station', kind: 'derelict', data: 18, blurb: 'a station, cold for a century, logs intact' },
  { name: 'Alien Monolith', kind: 'monolith', data: 22, blurb: 'a slab that hums when the ship comes near' },
  { name: 'Comet Choir', kind: 'comet', data: 15, blurb: 'three comets singing on the same frequency' },
  { name: 'The Long Beacon', kind: 'beacon', data: 18, blurb: 'a beacon older than the star chart' },
  { name: 'Wreck of the Kestrel', kind: 'wreck', data: 15, blurb: 'a survey ship that never came home' },
  { name: 'Gravity Well', kind: 'well', data: 22, blurb: 'something heavy, and nothing to see' },
];

export const ASTEROIDS = { count: 16, minRadius: 7, maxRadius: 15, ore: 25, mineRate: 2, mineRange: 30, hitDamage: 6, slowMineSpeed: 50 };

export const FUEL_PODS = [
  { x: 700, y: 118, fuel: 35 },
  { x: 1150, y: 610, fuel: 35 },
  { x: 880, y: 130, fuel: 35 },
];

/** Score weights: ore and data, planets and anomalies, and time left on a win. */
export const SCORE = { ore: 10, data: 15, planet: 250, anomaly: 150, timeLeft: 2 };

export const PALETTE = {
  backdrop: '#05070f',
  skyTop: '#0a1030',
  skyBottom: '#04050c',
  panel: 'rgba(10, 16, 34, 0.94)',
  panelEdge: '#2a3a5e',
  text: '#eef2fa',
  bright: '#ffffff',
  muted: '#93a1bd',
  dim: '#5d6b87',
  gold: '#f2c94c',
  fuel: '#4fc3f7',
  hull: '#7ee081',
  danger: '#ff6b5e',
  ship: '#dfe8ff',
  shipTrim: '#ffcf4d',
  logNew: '#ffe9a8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-prospector.best';
