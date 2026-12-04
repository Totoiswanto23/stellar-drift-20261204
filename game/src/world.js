// Stellar Drift — game state and rules: flight, fuel, mining, scanning,
// discovery log, hazards (asteroids, solar flares, pirate drone) and the
// win/lose conditions. No drawing here; render.js reads this state.
import {
  WORLD_WIDTH, WORLD_HEIGHT, SHIP_RADIUS, THRUST_ACCEL, MAX_SPEED, DRAG,
  AUTOPILOT_ARRIVE, FUEL_MAX, FUEL_DRAIN_PER_SEC, FUEL_REFUEL_STATION,
  FUEL_REFUEL_PLANET, HULL_MAX, ASTEROID_HIT_DAMAGE, DRONE_HIT_DAMAGE,
  FLARE_DAMAGE_PER_SEC, HIT_INVULNERABLE_SEC, SCAN_RADIUS,
  SCAN_DATA_PER_PLANET, DATA_GOAL, MINE_RATE_PER_SEC, MINE_RANGE,
  ORE_PRICE, SELL_RANGE, FLARE_FIRST_AT, FLARE_PERIOD, FLARE_WARN_SEC,
  FLARE_ACTIVE_SEC, FLARE_SHELTER_RANGE, DRONE_SPEED,
  DRONE_SPAWN_AFTER_DISCOVERIES, DRONE_RETREAT_RANGE, STRANDED_LIMIT_SEC,
  PLANETS, STATION, SHIP_START,
} from './config.js';
import { mulberry32, range } from './random.js';

export function createWorld(seed) {
  const rng = mulberry32(seed);
  // Starfield and nebulae: fixed per seed, drawn behind everything.
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({
      x: rng() * WORLD_WIDTH,
      y: rng() * WORLD_HEIGHT,
      r: range(rng, 0.6, 2.2),
      tw: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.25,
    });
  }
  const nebulae = [];
  const nebColors = ['rgba(80,40,160,0.20)', 'rgba(20,90,140,0.18)', 'rgba(160,50,90,0.16)', 'rgba(30,120,90,0.15)'];
  for (let i = 0; i < 9; i += 1) {
    nebulae.push({
      x: rng() * WORLD_WIDTH,
      y: rng() * WORLD_HEIGHT,
      r: range(rng, 260, 520),
      color: nebColors[i % nebColors.length],
    });
  }
  // Asteroid fields: two belts the player must cross or mine.
  const asteroids = [];
  const belts = [
    { cx: 1700, cy: 1500, n: 16, spread: 420 },
    { cx: 2900, cy: 1400, n: 14, spread: 380 },
  ];
  for (const belt of belts) {
    for (let i = 0; i < belt.n; i += 1) {
      const a = range(rng, 0, Math.PI * 2);
      const d = range(rng, 0, belt.spread);
      const verts = [];
      const nv = 7 + Math.floor(rng() * 4);
      for (let v = 0; v < nv; v += 1) verts.push(range(rng, 0.72, 1.18));
      asteroids.push({
        x: belt.cx + Math.cos(a) * d,
        y: belt.cy + Math.sin(a) * d,
        r: range(rng, 16, 34),
        vx: range(rng, -14, 14),
        vy: range(rng, -14, 14),
        ore: 18 + Math.floor(rng() * 14),
        rot: range(rng, 0, Math.PI * 2),
        rotSpeed: range(rng, -0.4, 0.4),
        verts,
      });
    }
  }

  return {
    seed,
    screen: 'title', // title | playing | won | lost
    loseReason: '',
    time: 0,
    fuel: FUEL_MAX,
    hull: HULL_MAX,
    ore: 0,
    data: 0,
    credits: 0,
    score: 0,
    ship: { x: SHIP_START.x, y: SHIP_START.y, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    planets: PLANETS.map((p) => ({ ...p, surveyed: false })),
    station: { ...STATION },
    asteroids,
    drones: [],
    droneSpawned: false,
    stars,
    nebulae,
    destination: null, // autopilot target {x, y, label} or null
    scanPulse: null, // {x, y, r} expanding ring
    scanCooldown: 0,
    flare: { state: 'none', t: 0, nextAt: FLARE_FIRST_AT },
    invulnerableUntil: 0,
    strandedTimer: 0,
    log: [],
    discoveries: 0,
    mined: 0,
    distance: 0,
    message: '',
    messageUntil: 0,
  };
}

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function addLog(world, text) {
  world.log.unshift({ t: formatClock(world.time), text });
  if (world.log.length > 7) world.log.length = 7;
}

export function showMessage(world, text, seconds = 3) {
  world.message = text;
  world.messageUntil = world.time + seconds;
}

export function startRun(world) {
  const fresh = createWorld(world.seed);
  // Keep the same seeded sky so screenshots stay comparable.
  Object.assign(world, fresh, { screen: 'playing' });
  addLog(world, 'Launch from Haven Station — survey all 7 worlds.');
  showMessage(world, 'Survey all 7 planets, then return home', 4);
}

export function nearestPlanet(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const p of world.planets) {
    const d = Math.hypot(p.x - x, p.y - y) - p.r;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function distToStation(world) {
  return Math.hypot(world.station.x - world.ship.x, world.station.y - world.ship.y);
}

function surveyPlanet(world, planet) {
  if (planet.surveyed) return;
  planet.surveyed = true;
  world.data += SCAN_DATA_PER_PLANET;
  world.discoveries += 1;
  addLog(world, `Discovered: ${planet.name} — ${planet.desc} (+${SCAN_DATA_PER_PLANET} Data)`);
  showMessage(world, `Discovered ${planet.name}!`, 3);
  if (!world.droneSpawned && world.discoveries >= DRONE_SPAWN_AFTER_DISCOVERIES) {
    world.droneSpawned = true;
    const a = Math.random() * Math.PI * 2;
    world.drones.push({
      x: world.ship.x + Math.cos(a) * 700,
      y: world.ship.y + Math.sin(a) * 700,
      vx: 0, vy: 0, r: 16,
    });
    addLog(world, 'Warning: pirate drone detected on scanners.');
  }
}

export function triggerScan(world) {
  if (world.screen !== 'playing' || world.scanCooldown > 0) return false;
  world.scanCooldown = 1.6;
  world.scanPulse = { x: world.ship.x, y: world.ship.y, r: 30 };
  let found = 0;
  for (const p of world.planets) {
    if (!p.surveyed && Math.hypot(p.x - world.ship.x, p.y - world.ship.y) <= SCAN_RADIUS + p.r) {
      surveyPlanet(world, p);
      found += 1;
    }
  }
  if (found === 0) addLog(world, 'Scan pulse: no new worlds in range.');
  return true;
}

export function sellOre(world) {
  if (world.screen !== 'playing') return false;
  if (distToStation(world) > SELL_RANGE) {
    showMessage(world, 'Too far from Haven Station to sell ore', 2.5);
    return false;
  }
  if (world.ore < 1) {
    showMessage(world, 'No ore in the hold to sell', 2.5);
    return false;
  }
  const amount = Math.floor(world.ore);
  const earned = amount * ORE_PRICE;
  world.ore -= amount;
  world.credits += earned;
  addLog(world, `Sold ${amount} ore at Haven Station (+${earned} Credits)`);
  return true;
}

function damageHull(world, amount, cause) {
  if (world.time < world.invulnerableUntil) return;
  world.hull -= amount;
  world.invulnerableUntil = world.time + HIT_INVULNERABLE_SEC;
  addLog(world, `Hull hit (${cause}) — ${Math.max(0, Math.round(world.hull))} hull left`);
  if (world.hull <= 0) {
    world.hull = 0;
    world.screen = 'lost';
    world.loseReason = cause === 'solar flare' ? 'Ship lost to a solar flare' : 'Hull destroyed';
  }
}

function updateFlare(world, dt) {
  const f = world.flare;
  if (f.state === 'none' && world.time >= f.nextAt) {
    f.state = 'warning';
    f.t = FLARE_WARN_SEC;
    addLog(world, 'SOLAR FLARE WARNING — take shelter near a planet or station!');
  } else if (f.state === 'warning') {
    f.t -= dt;
    if (f.t <= 0) { f.state = 'active'; f.t = FLARE_ACTIVE_SEC; }
  } else if (f.state === 'active') {
    f.t -= dt;
    const sheltered = nearestPlanet(world, world.ship.x, world.ship.y, FLARE_SHELTER_RANGE) !== null
      || distToStation(world) <= FLARE_SHELTER_RANGE;
    if (!sheltered) {
      world.hull -= FLARE_DAMAGE_PER_SEC * dt;
      if (world.hull <= 0) {
        world.hull = 0;
        world.screen = 'lost';
        world.loseReason = 'Ship lost to a solar flare';
      }
    }
    if (f.t <= 0) {
      f.state = 'none';
      f.nextAt = world.time + FLARE_PERIOD;
      addLog(world, 'Solar flare passed.');
    }
  }
}

function updateDrone(world, dt) {
  for (const d of world.drones) {
    const dx = world.ship.x - d.x;
    const dy = world.ship.y - d.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nearStation = Math.hypot(d.x - world.station.x, d.y - world.station.y) < DRONE_RETREAT_RANGE;
    if (nearStation) {
      // Drone backs off when the ship hides near home.
      d.vx += (-dx / dist) * 120 * dt;
      d.vy += (-dy / dist) * 120 * dt;
    } else {
      d.vx += (dx / dist) * 240 * dt;
      d.vy += (dy / dist) * 240 * dt;
    }
    const sp = Math.hypot(d.vx, d.vy);
    if (sp > DRONE_SPEED) { d.vx = (d.vx / sp) * DRONE_SPEED; d.vy = (d.vy / sp) * DRONE_SPEED; }
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.x = Math.max(0, Math.min(WORLD_WIDTH, d.x));
    d.y = Math.max(0, Math.min(WORLD_HEIGHT, d.y));
    if (dist < SHIP_RADIUS + d.r + 2) {
      damageHull(world, DRONE_HIT_DAMAGE, 'pirate drone');
      // Knock the drone back so it does not grind the hull every frame.
      d.vx = (-dx / dist) * 260;
      d.vy = (-dy / dist) * 260;
      d.x += d.vx * dt * 2;
      d.y += d.vy * dt * 2;
    }
  }
}

// act: { ax, ay } thrust direction (-1..1 each), plus edge flags handled by
// the caller (scan, mine held, sell). Autopilot is stored on the world.
export function updateWorld(world, dt, act) {
  if (world.screen !== 'playing') return;
  world.time += dt;
  if (world.scanCooldown > 0) world.scanCooldown -= dt;
  const ship = world.ship;

  // --- steering: manual thrust, or autopilot toward the destination ---
  let ax = act.ax || 0;
  let ay = act.ay || 0;
  if (world.destination) {
    const dx = world.destination.x - ship.x;
    const dy = world.destination.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < AUTOPILOT_ARRIVE) {
      world.destination = null;
      // Kill most of the drift so the ship actually stops at its target
      // instead of sailing straight past it.
      ship.vx *= 0.1;
      ship.vy *= 0.1;
      showMessage(world, 'Arrived — hold position', 2);
    } else {
      ax = dx / dist;
      ay = dy / dist;
      // Ease off as we close in so the ship does not overshoot forever.
      const want = Math.min(MAX_SPEED, dist * 1.4);
      const sp = Math.hypot(ship.vx, ship.vy);
      if (sp > want) { ax = 0; ay = 0; }
    }
  }
  const thrustMag = Math.min(1, Math.hypot(ax, ay));
  const hasFuel = world.fuel > 0;
  if (thrustMag > 0.05 && hasFuel) {
    ship.vx += (ax / Math.max(thrustMag, 0.001)) * THRUST_ACCEL * thrustMag * dt;
    ship.vy += (ay / Math.max(thrustMag, 0.001)) * THRUST_ACCEL * thrustMag * dt;
    world.fuel = Math.max(0, world.fuel - FUEL_DRAIN_PER_SEC * thrustMag * dt);
    ship.thrusting = true;
  } else {
    ship.thrusting = false;
  }
  const drag = Math.exp(-DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) { ship.vx = (ship.vx / speed) * MAX_SPEED; ship.vy = (ship.vy / speed) * MAX_SPEED; }
  const prevX = ship.x;
  const prevY = ship.y;
  ship.x = Math.max(SHIP_RADIUS, Math.min(WORLD_WIDTH - SHIP_RADIUS, ship.x + ship.vx * dt));
  ship.y = Math.max(SHIP_RADIUS, Math.min(WORLD_HEIGHT - SHIP_RADIUS, ship.y + ship.vy * dt));
  world.distance += Math.hypot(ship.x - prevX, ship.y - prevY);
  if (speed > 8) ship.angle = Math.atan2(ship.vy, ship.vx);

  // --- refuel near station or planets ---
  const nearStation = distToStation(world) <= SELL_RANGE;
  const nearPlanet = nearestPlanet(world, ship.x, ship.y, 240);
  if (nearStation) world.fuel = Math.min(FUEL_MAX, world.fuel + FUEL_REFUEL_STATION * dt);
  else if (nearPlanet) world.fuel = Math.min(FUEL_MAX, world.fuel + FUEL_REFUEL_PLANET * dt);

  // --- stranded: out of fuel, drifting, nothing to refuel from ---
  if (world.fuel <= 0 && !nearStation && !nearPlanet) {
    world.strandedTimer += dt;
    if (world.strandedTimer >= STRANDED_LIMIT_SEC) {
      world.screen = 'lost';
      world.loseReason = 'Out of fuel, adrift in deep space';
    }
  } else {
    world.strandedTimer = 0;
  }

  // --- mining: hold E near a rock ---
  if (act.mine) {
    let best = null;
    let bestD = MINE_RANGE;
    for (const a of world.asteroids) {
      if (a.ore <= 0) continue;
      const d = Math.hypot(a.x - ship.x, a.y - ship.y) - a.r;
      if (d < bestD) { bestD = d; best = a; }
    }
    if (best) {
      const got = Math.min(MINE_RATE_PER_SEC * dt, best.ore);
      best.ore -= got;
      world.ore += got;
      world.mined += got;
      if (best.ore <= 0) addLog(world, 'Asteroid depleted — hold empty.');
    }
  }

  // --- scan pulse expands and fades ---
  if (world.scanPulse) {
    world.scanPulse.r += 900 * dt;
    if (world.scanPulse.r > SCAN_RADIUS + 60) world.scanPulse = null;
  }

  // --- asteroids drift and collide ---
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.rotSpeed * dt;
    if (a.x < a.r || a.x > WORLD_WIDTH - a.r) a.vx *= -1;
    if (a.y < a.r || a.y > WORLD_HEIGHT - a.r) a.vy *= -1;
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < a.r + SHIP_RADIUS - 2) {
      damageHull(world, ASTEROID_HIT_DAMAGE, 'asteroid impact');
      // Bounce the ship away from the rock.
      const nx = (ship.x - a.x) / (d || 1);
      const ny = (ship.y - a.y) / (d || 1);
      ship.vx = nx * 220;
      ship.vy = ny * 220;
      ship.x = a.x + nx * (a.r + SHIP_RADIUS + 2);
      ship.y = a.y + ny * (a.r + SHIP_RADIUS + 2);
    }
  }

  updateFlare(world, dt);
  updateDrone(world, dt);

  // --- win: everything surveyed, data goal met, back home ---
  const allSurveyed = world.planets.every((p) => p.surveyed);
  if (allSurveyed && world.data >= DATA_GOAL && nearStation) {
    world.screen = 'won';
    addLog(world, 'Mission complete — all worlds surveyed, home safe.');
  }

  world.score = Math.round(world.credits + world.data * 10 + world.ore * 2 + world.discoveries * 25);
}
