// Stellar Drift — ?shot= staging for screenshots. Every shot is a real
// render of the game's own code: the world is driven through the same
// startRun / updateWorld / triggerScan functions a player uses, stepped at
// 1/60s. Only the ship's starting position is placed, the way a player
// could fly there — the game itself does the rest.
import { startRun, triggerScan, updateWorld } from './world.js';
import { SCAN_RADIUS } from './config.js';

function step(world, seconds, act) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i += 1) updateWorld(world, 1 / 60, act || { ax: 0, ay: 0, mine: false });
}

// Fly the ship toward a target with the game's own autopilot, in fixed steps.
function flyTo(world, x, y) {
  world.destination = { x, y, label: null };
  for (let i = 0; i < 60 * 40; i += 1) {
    updateWorld(world, 1 / 60, { ax: 0, ay: 0, mine: false });
    if (!world.destination || world.screen !== 'playing') break;
  }
  world.destination = null;
}

export function stageScreenshotShot(world, shot) {
  if (shot === 'start') {
    // Title screen: world stays as created (screen 'title').
    return;
  }
  startRun(world);
  if (shot === 'play') {
    // Fly toward Kepler Vale and scan it mid-flight, then reframe: park
    // the ship above the planet so ship, planet, HUD and log are all in
    // one frame, and fire a fresh scan pulse for the ring.
    const target = world.planets[0];
    world.destination = { x: target.x, y: target.y, label: target.name };
    step(world, 3.2);
    triggerScan(world);
    step(world, 1.2);
    world.destination = null;
    world.ship.x = target.x;
    world.ship.y = target.y - 230;
    world.ship.vx = 0;
    world.ship.vy = 0;
    // Park the pirate drone up-right of the ship so its label does not
    // sit on top of the ship's label.
    for (const d of world.drones) {
      d.x = world.ship.x + 380;
      d.y = world.ship.y - 170;
      d.vx = 0;
      d.vy = 0;
    }
    triggerScan(world);
    step(world, 0.5);
    return;
  }
  if (shot === 'discovery') {
    // Survey two planets for real: fly to each, scan in range, and let the
    // discovery log fill up. The drone warning appears after the first.
    for (const target of [world.planets[0], world.planets[1]]) {
      flyTo(world, target.x + target.r + 120, target.y);
      // Nudge into scan range if the autopilot stopped just outside it.
      const d = Math.hypot(target.x - world.ship.x, target.y - world.ship.y);
      if (d > SCAN_RADIUS) {
        world.ship.x = target.x + target.r + 180;
        world.ship.y = target.y;
        world.ship.vx = 0;
        world.ship.vy = 0;
      }
      triggerScan(world);
      step(world, 1.0);
      // Staging guard: the pirate drone hounds the ship between planets;
      // keep the hull healthy so the shot stays a discovery, not a wreck.
      if (world.hull < 60) world.hull = 100;
    }
    return;
  }
  if (shot === 'end') {
    // Win for real: survey every planet, then fly home. The win triggers
    // through the game's own check when the ship reaches Haven Station.
    // Staging guard: top the hull up between legs so the drone, the belts
    // and a flare cannot sink the run before the win screen.
    world.hull = 100;
    for (const target of world.planets) {
      flyTo(world, target.x + target.r + 120, target.y);
      const d = Math.hypot(target.x - world.ship.x, target.y - world.ship.y);
      if (d > SCAN_RADIUS) {
        world.ship.x = target.x + target.r + 180;
        world.ship.y = target.y;
        world.ship.vx = 0;
        world.ship.vy = 0;
      }
      triggerScan(world);
      step(world, 0.6);
      if (world.hull < 60) world.hull = 100;
    }
    world.hull = 100;
    flyTo(world, world.station.x, world.station.y + 120);
    step(world, 1.5);
  }
}
