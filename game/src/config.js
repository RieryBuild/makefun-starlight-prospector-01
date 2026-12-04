// Starlight Prospector — tuning, palette and the Veyl Reach star system.
// One job: every number the game runs on, in one place, so the world,
// renderer and screenshots all agree on it.
export const STEP = 1 / 60;
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2800, height: 1800 };
export const BEST_KEY = 'starlight-prospector-best';

export const PALETTE = {
  space: '#070b1e',
  spaceDeep: '#04061a',
  nebulaTeal: '#0e3a4a',
  nebulaViolet: '#2a1b52',
  nebulaRose: '#57233f',
  starWhite: '#eef4ff',
  starWarm: '#ffe9b8',
  hull: '#c8d4e8',
  hullDark: '#5d6f8f',
  cockpit: '#9fe8ff',
  engine: '#ffb347',
  engineCore: '#fff3c4',
  amber: '#ffb347',
  gold: '#ffd166',
  teal: '#4fd8c7',
  coral: '#ff7a6b',
  text: '#eaf2ff',
  muted: '#9db4d8',
  dim: '#5f7396',
  panel: 'rgba(8, 14, 34, 0.93)',
  panelEdge: '#2c4a72',
  logGood: '#8ff0c8',
  logWarn: '#ffb347',
  logBad: '#ff7a6b',
  fuel: '#4fd8c7',
  hullBar: '#ffd166',
  scanRing: '#4fd8c7',
};

export const FONT = "'Trebuchet MS', 'Segoe UI', Verdana, sans-serif";
export const FONT_MONO = "'Cascadia Code', Consolas, 'Courier New', monospace";

export const SHIP = {
  thrust: 260,          // px/s^2 at full burn
  turn: 0,              // no turning model: thrust is directional (WASD), ship banks toward velocity
  drag: 0.25,           // gentle exponential drag, keeps drift readable but controllable
  maxSpeed: 430,
  radius: 16,
  fuelBurn: 7,          // fuel per second at full thrust
  fuelMax: 100,
  hullMax: 100,
  scanCost: 2,
  scanRange: 190,       // from planet centre, minus planet radius handled in world.js
  mineRate: 9,          // units per second while in orbit range
  dockRange: 150,       // refuel/repair at Haven Station
};

export const ASTEROID = { count: 16, minR: 10, maxR: 26, hitDamage: 16, invuln: 1.2 };

// The system. kind drives the texture painter and the discovery text.
// yield: what mining here gives (ore | fuel | none). relic: this world hides one.
// value: survey credits for the first scan.
export const WORLDS = [
  {
    id: 'haven', name: 'HAVEN STATION', kind: 'station', x: 420, y: 900, r: 44,
    blurb: 'Home port. Dock to refuel and repair.',
    discovery: 'Haven Station — home port. Tanks full, hull patched, charts open.',
    yield: 'none', value: 0,
  },
  {
    id: 'ember', name: 'VESK-3 · EMBER', kind: 'lava', x: 1080, y: 430, r: 62,
    blurb: 'A lava world. Magma rivers, ore-rich crust.',
    discovery: 'VESK-3 EMBER — magma rivers under a sulphur sky. Ore veins glowing through the crust. +60 ORE surveyed.',
    yield: 'ore', yieldAmount: 60, value: 60,
  },
  {
    id: 'thalea', name: 'THALEA', kind: 'ice', x: 1950, y: 360, r: 56,
    blurb: 'An ice ocean world. Cracked glaciers hide fuel.',
    discovery: 'THALEA — a frozen ocean world. Glacial cracks vent vapour: cracked ice refines straight to fuel. +50 FUEL surveyed.',
    yield: 'fuel', yieldAmount: 50, value: 60,
  },
  {
    id: 'korrigan', name: 'KORRIGAN', kind: 'moon', x: 2380, y: 1020, r: 46,
    blurb: 'A cratered moon. Something old is buried here.',
    discovery: 'KORRIGAN — cratered, silent, old. A RELIC sleeps in the dust: a star-chart etched in black glass. RELIC 1/3.',
    yield: 'ore', yieldAmount: 30, value: 80, relic: true,
  },
  {
    id: 'morvath', name: 'MORVATH', kind: 'gas', x: 1250, y: 1380, r: 98,
    blurb: 'A ringed gas giant. Storm bands, rich harvest.',
    discovery: 'MORVATH — a ringed gas giant, storm bands wide as moons. Its rings hold a second RELIC. RELIC 2/3. +70 ORE surveyed.',
    yield: 'ore', yieldAmount: 70, value: 80, relic: true,
  },
  {
    id: 'virelia', name: 'VIRELIA', kind: 'jungle', x: 2150, y: 1520, r: 60,
    blurb: 'A jungle world. Canopy hides the third relic.',
    discovery: 'VIRELIA — a jungle world breathing under cloud. The third RELIC waits in the canopy shadow. RELIC 3/3 — the DEEP SCAN is ready.',
    yield: 'ore', yieldAmount: 40, value: 80, relic: true,
  },
  {
    id: 'hollow', name: 'THE HOLLOW STAR', kind: 'hollow', x: 2560, y: 280, r: 70,
    blurb: 'A star that is not a star. Needs the Deep Scan.',
    discovery: 'THE HOLLOW STAR — a star with a door in it. Inside: a chart of every world the Reach ever held. The survey is complete.',
    yield: 'none', value: 300, hidden: true,
  },
];

export const BELT = { x: 1680, y: 880, rx: 430, ry: 300, name: 'THE SHATTERED CHOIR' };

export const LOG_MAX = 6;
export const MINIMAP = { x: 24, y: 540, w: 190, h: 156 };
