// Stellar Drift — tuning constants, palette and the star map layout.
// Top-down space exploration: one ship, seven planets to survey, a home
// station, asteroid fields to mine, hazards to dodge, and a mission to finish.
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export const WORLD_WIDTH = 4200;
export const WORLD_HEIGHT = 3000;

export const SHIP_RADIUS = 14;
export const THRUST_ACCEL = 300; // world units / s^2
export const MAX_SPEED = 360;
export const DRAG = 0.32; // exponential velocity damping per second
export const AUTOPILOT_ARRIVE = 46;

export const FUEL_MAX = 100;
export const FUEL_DRAIN_PER_SEC = 2.4; // while thrusting
export const FUEL_REFUEL_STATION = 9; // per second, near home station
export const FUEL_REFUEL_PLANET = 2.5; // per second, near any planet
export const FUEL_LOW_WARN = 25;

export const HULL_MAX = 100;
export const ASTEROID_HIT_DAMAGE = 12;
export const DRONE_HIT_DAMAGE = 10;
export const FLARE_DAMAGE_PER_SEC = 3;
export const HIT_INVULNERABLE_SEC = 1.2;

export const SCAN_RADIUS = 460;
export const SCAN_DATA_PER_PLANET = 6;
export const DATA_GOAL = 42; // 7 planets x 6 data
export const MINE_RATE_PER_SEC = 2; // ore per second while holding E near a rock
export const MINE_RANGE = 130;
export const ORE_PRICE = 5; // credits per ore sold at Haven Station
export const SELL_RANGE = 230;

export const FLARE_FIRST_AT = 50; // seconds into a run
export const FLARE_PERIOD = 55;
export const FLARE_WARN_SEC = 6;
export const FLARE_ACTIVE_SEC = 5;
export const FLARE_SHELTER_RANGE = 300; // near a planet or the station

export const DRONE_SPEED = 185;
export const DRONE_SPAWN_AFTER_DISCOVERIES = 1;
export const DRONE_RETREAT_RANGE = 320; // near home station the drone backs off

export const STRANDED_LIMIT_SEC = 20; // out of fuel with no refuel nearby

export const PALETTE = {
  spaceTop: '#050914',
  spaceBottom: '#0b1030',
  hudBg: 'rgba(6, 12, 28, 0.82)',
  hudBorder: 'rgba(120, 180, 255, 0.35)',
  text: '#e8f1ff',
  dimText: '#9db4d8',
  accent: '#ffd166',
  fuel: '#3ddc97',
  hull: '#ff6b6b',
  ore: '#e0a458',
  data: '#7dd3fc',
  credits: '#ffd166',
  logBg: 'rgba(6, 12, 28, 0.72)',
  station: '#8ecae6',
};

// The seven survey targets. Original names, fixed layout so the map reads
// the same every run; starfield and asteroids are seeded instead.
export const PLANETS = [
  { name: 'Kepler Vale', x: 1150, y: 700, r: 74, color: '#4cc9f0', ring: '#9be7ff', desc: 'Ocean world with glassy tides' },
  { name: 'Threnody', x: 2350, y: 520, r: 58, color: '#b5179e', ring: null, desc: 'Silent violet desert world' },
  { name: 'Vireo Prime', x: 3300, y: 950, r: 88, color: '#80b918', ring: '#c9f29b', desc: 'Jungle world, thick green canopy' },
  { name: 'Halcyon Reef', x: 3050, y: 2050, r: 66, color: '#ff9e00', ring: null, desc: 'Shallow seas over coral shelves' },
  { name: 'Emberwick', x: 1750, y: 2350, r: 62, color: '#ef476f', ring: '#ffb3c1', desc: 'Volcanic world, rivers of ember' },
  { name: 'Nadir Gate', x: 850, y: 2150, r: 52, color: '#7b2cbf', ring: '#c77dff', desc: 'Ringed gas giant, storm bands' },
  { name: 'Solace', x: 3750, y: 1850, r: 70, color: '#e9ecef', ring: null, desc: 'Ice world, quiet white plains' },
];

export const STATION = { name: 'Haven Station', x: 620, y: 1500, r: 46 };
export const SHIP_START = { x: 620, y: 1620 };

// Mission text shown in the HUD, updated as the run progresses.
export function missionText(world) {
  const surveyed = world.planets.filter((p) => p.surveyed).length;
  if (world.screen === 'won') return 'MISSION COMPLETE — all worlds surveyed';
  if (surveyed < world.planets.length) {
    return `Survey planets: ${surveyed}/${world.planets.length}  ·  Data ${Math.floor(world.data)}/${DATA_GOAL}`;
  }
  return 'All planets surveyed — return to Haven Station';
}
