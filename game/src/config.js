// Blacktide — tuning constants and the palette. One place holds every number the
// rest of the game shares, so a balance change never means hunting through files.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const BEST_KEY = 'blacktide-best-gold';

// The world is a square of open sea, big enough to sail in every direction.
export const WORLD = { size: 5600, half: 2800 };

export const PALETTE = {
  seaDeep: '#0a2a4d',
  seaMid: '#0f3a63',
  seaLight: '#17608f',
  seaFoam: '#bfe6ef',
  parchment: '#f2e3c0',
  parchmentDark: '#d9c08f',
  ink: '#2b1d0e',
  gold: '#f5b942',
  goldDark: '#c78d1e',
  sun: '#ffd97a',
  hull: '#5a3a22',
  hullDark: '#3c2716',
  sail: '#f7efdc',
  sailShade: '#d8c49a',
  enemyHull: '#3a2b3f',
  enemySail: '#c94f43',
  danger: '#d94f3d',
  leaf: '#2e7d4f',
  sand: '#e8d29a',
};

export const PLAYER = {
  turnRate: 1.9, // radians per second at the helm
  maxSpeed: 150, // knots-ish, pixels per second with the wind behind
  accel: 90,
  hullMax: 100,
  crewStart: 12,
  crewMax: 30,
  cargoCap: 20,
  goldStart: 40,
  reloadBase: 2.6, // seconds between broadsides with a skeleton crew
  cannonRange: 520,
  ballSpeed: 460,
  radius: 26,
};

export const ENEMY = {
  maxSpeed: 118,
  turnRate: 1.4,
  hullMax: 3, // cannonball hits to sink a brig
  reload: 3.4,
  range: 430,
  aggro: 620,
  radius: 20,
  bounty: 60, // gold for sinking one
};

export const WIND = {
  speedMin: 0.25,
  speedMax: 1.0,
  changeEvery: 14, // seconds between gusts that shift the wind
};

// Sailing straight into the wind is slow; running with it is fast.
export function windFactor(heading, windDir, windSpeed) {
  const aligned = Math.cos(heading - windDir); // 1 = with the wind, -1 = against it
  const point = 0.45 + 0.55 * ((aligned + 1) / 2);
  return point * (0.6 + 0.4 * windSpeed);
}

export function compassPoint(angle) {
  const names = ['E', 'NE', 'N', 'NW', 'W', 'SW', 'S', 'SE'];
  const index = Math.round(((angle % (Math.PI * 2)) + Math.PI * 2) / (Math.PI / 4)) % 8;
  return names[index];
}
