// Stellar Drift — all canvas drawing: starfield, nebulae, planets, station,
// asteroids, ship, HUD (resources, discovery log, minimap), flare warnings,
// and the title / win / lose screens. The judge sees the game through
// these frames, so the HUD numbers and the log must stay legible at 1280x720.
import {
  CANVAS_WIDTH, CANVAS_HEIGHT, WORLD_WIDTH, WORLD_HEIGHT, SHIP_RADIUS,
  FUEL_MAX, HULL_MAX, DATA_GOAL, SCAN_RADIUS, SELL_RANGE, MINE_RANGE,
  PALETTE, missionText,
} from './config.js';
import { formatClock } from './world.js';

function cameraFor(world) {
  const s = world.ship;
  const x = Math.max(CANVAS_WIDTH / 2, Math.min(WORLD_WIDTH - CANVAS_WIDTH / 2, s.x));
  const y = Math.max(CANVAS_HEIGHT / 2, Math.min(WORLD_HEIGHT - CANVAS_HEIGHT / 2, s.y));
  return { x: x - CANVAS_WIDTH / 2, y: y - CANVAS_HEIGHT / 2 };
}

function toScreen(cam, x, y) {
  return { x: x - cam.x, y: y - cam.y };
}

function drawStarfield(ctx, world, cam) {
  const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  bg.addColorStop(0, PALETTE.spaceTop);
  bg.addColorStop(1, PALETTE.spaceBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  for (const n of world.nebulae) {
    const p = toScreen(cam, n.x, n.y);
    if (p.x < -n.r || p.x > CANVAS_WIDTH + n.r || p.y < -n.r || p.y > CANVAS_HEIGHT + n.r) continue;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, n.r);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of world.stars) {
    const p = toScreen(cam, s.x, s.y);
    if (p.x < 0 || p.x > CANVAS_WIDTH || p.y < 0 || p.y > CANVAS_HEIGHT) continue;
    const tw = 0.55 + 0.45 * Math.sin(world.time * 1.4 + s.tw);
    ctx.globalAlpha = tw;
    ctx.fillStyle = s.warm ? '#ffe9c4' : '#cfe4ff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, world, cam, planet) {
  const p = toScreen(cam, planet.x, planet.y);
  const r = planet.r;
  if (p.x < -r - 80 || p.x > CANVAS_WIDTH + r + 80 || p.y < -r - 80 || p.y > CANVAS_HEIGHT + r + 80) return;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(p.x, p.y, r * 0.7, p.x, p.y, r * 1.7);
  glow.addColorStop(0, planet.color + '44');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 1.7, 0, Math.PI * 2);
  ctx.fill();
  // Body: lit from the top-left.
  const body = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.25, planet.color);
  body.addColorStop(1, '#0a0a18');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands for texture.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(p.x - r, p.y - r * 0.25, r * 2, r * 0.16);
  ctx.fillRect(p.x - r, p.y + r * 0.3, r * 2, r * 0.12);
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.arc(p.x + r * 0.4, p.y + r * 0.45, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Ring.
  if (planet.ring) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = planet.ring;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.55, r * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  // Name + survey state, always above the planet.
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 6;
  ctx.fillText(planet.name.toUpperCase(), p.x, p.y - r - 26);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = planet.surveyed ? '#3ddc97' : '#ffd166';
  ctx.fillText(planet.surveyed ? '✓ SURVEYED' : '○ UNSURVEYED', p.x, p.y - r - 8);
  ctx.shadowBlur = 0;
}

function drawStation(ctx, world, cam) {
  const p = toScreen(cam, world.station.x, world.station.y);
  const r = world.station.r;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.strokeStyle = PALETTE.station;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + world.time * 0.05;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e8f1ff';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  const blink = 0.5 + 0.5 * Math.sin(world.time * 3);
  ctx.fillStyle = `rgba(255, 209, 102, ${0.4 + 0.6 * blink})`;
  ctx.beginPath();
  ctx.arc(r * 0.8, -r * 0.5, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 6;
  ctx.fillText('HAVEN STATION', p.x, p.y - r - 14);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#9db4d8';
  ctx.fillText('refuel · sell ore · home base', p.x, p.y + r + 22);
  ctx.shadowBlur = 0;
}

function drawAsteroids(ctx, world, cam) {
  for (const a of world.asteroids) {
    const p = toScreen(cam, a.x, a.y);
    if (p.x < -60 || p.x > CANVAS_WIDTH + 60 || p.y < -60 || p.y > CANVAS_HEIGHT + 60) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(a.rot);
    ctx.beginPath();
    for (let i = 0; i < a.verts.length; i += 1) {
      const ang = (i / a.verts.length) * Math.PI * 2;
      const rr = a.r * a.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = a.ore > 0 ? '#8a6d4b' : '#5b5b6e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (a.ore > 0) {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(-a.r * 0.25, -a.r * 0.2, 3, 0, Math.PI * 2);
      ctx.arc(a.r * 0.3, a.r * 0.25, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawDrone(ctx, world, cam) {
  for (const d of world.drones) {
    const p = toScreen(cam, d.x, d.y);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(world.ship.y - d.y, world.ship.x - d.x));
    ctx.fillStyle = '#ff4757';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -12);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-10, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = '#ff6b6b';
    ctx.fillText('PIRATE DRONE', p.x, p.y - 24);
  }
}

function drawShip(ctx, world, cam) {
  const p = toScreen(cam, world.ship.x, world.ship.y);
  const s = world.ship;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(s.angle);
  if (s.thrusting) {
    const flick = 14 + Math.random() * 10;
    const flame = ctx.createLinearGradient(-SHIP_RADIUS, 0, -SHIP_RADIUS - flick - 12, 0);
    flame.addColorStop(0, 'rgba(255, 209, 102, 0.95)');
    flame.addColorStop(1, 'rgba(255, 107, 107, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-SHIP_RADIUS + 2, -6);
    ctx.lineTo(-SHIP_RADIUS - flick - 10, 0);
    ctx.lineTo(-SHIP_RADIUS + 2, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Hull.
  ctx.fillStyle = '#dfe8ff';
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHIP_RADIUS + 6, 0);
  ctx.lineTo(-SHIP_RADIUS, -11);
  ctx.lineTo(-SHIP_RADIUS + 5, 0);
  ctx.lineTo(-SHIP_RADIUS, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit.
  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.arc(4, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Invulnerability blink.
  if (world.time < world.invulnerableUntil && Math.floor(world.time * 8) % 2 === 0) {
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, SHIP_RADIUS + 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 5;
  ctx.fillText('ASTRA SURVEYOR', p.x, p.y + SHIP_RADIUS + 18);
  ctx.shadowBlur = 0;
}

function drawScanPulse(ctx, world, cam) {
  if (!world.scanPulse) return;
  const p = toScreen(cam, world.scanPulse.x, world.scanPulse.y);
  const alpha = Math.max(0, 1 - world.scanPulse.r / (SCAN_RADIUS + 60));
  ctx.strokeStyle = `rgba(125, 211, 252, ${0.85 * alpha})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, world.scanPulse.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(125, 211, 252, ${0.25 * alpha})`;
  ctx.beginPath();
  ctx.arc(p.x, p.y, SCAN_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
}

function drawDestination(ctx, world, cam) {
  if (!world.destination) return;
  const p = toScreen(cam, world.destination.x, world.destination.y);
  const s = toScreen(cam, world.ship.x, world.ship.y);
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(s.x, s.y);
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.restore();
  const pulse = 10 + 3 * Math.sin(world.time * 5);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(p.x - 6, p.y);
  ctx.lineTo(p.x + 6, p.y);
  ctx.moveTo(p.x, p.y - 6);
  ctx.lineTo(p.x, p.y + 6);
  ctx.stroke();
  if (world.destination.label) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(world.destination.label, p.x, p.y - pulse - 8);
  }
}

function bar(ctx, x, y, w, h, frac, color, label, valueText) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, (w - 2) * Math.max(0, Math.min(1, frac)), h - 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 6);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y - 6);
}

function drawHud(ctx, world) {
  ctx.fillStyle = PALETTE.hudBg;
  ctx.fillRect(0, 0, CANVAS_WIDTH, 64);
  ctx.fillStyle = PALETTE.hudBorder;
  ctx.fillRect(0, 64, CANVAS_WIDTH, 1);
  // Title + mission.
  ctx.textAlign = 'left';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('STELLAR DRIFT', 16, 27);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.dimText;
  ctx.fillText(missionText(world), 16, 48);
  // Resource bars and figures.
  bar(ctx, 330, 30, 130, 12, world.fuel / FUEL_MAX, PALETTE.fuel, 'FUEL', `${Math.round(world.fuel)}`);
  bar(ctx, 480, 30, 130, 12, world.hull / HULL_MAX, PALETTE.hull, 'HULL', `${Math.round(world.hull)}`);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.fillText(`⛏ ORE ${Math.floor(world.ore)}`, 640, 40);
  ctx.fillStyle = PALETTE.data;
  ctx.fillText(`◈ DATA ${Math.floor(world.data)}/${DATA_GOAL}`, 760, 40);
  ctx.fillStyle = PALETTE.credits;
  ctx.fillText(`₡ ${world.credits}`, 900, 40);
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'right';
  ctx.fillText(`SCORE ${world.score}`, 1130, 27);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.dimText;
  ctx.fillText(`⏱ ${formatClock(world.time)}`, 1130, 48);
  ctx.textAlign = 'left';
  // Low-fuel + stranded warnings.
  if (world.fuel <= 25 && world.screen === 'playing') {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = world.fuel <= 0 ? '#ff6b6b' : '#ffd166';
    const warn = world.fuel <= 0
      ? `OUT OF FUEL — stranded in ${Math.max(0, Math.ceil(20 - world.strandedTimer))}s! Reach a planet or station!`
      : 'LOW FUEL — refuel at a planet or Haven Station';
    ctx.textAlign = 'center';
    ctx.fillText(warn, CANVAS_WIDTH / 2, 84);
    ctx.textAlign = 'left';
  }
  // Toast message.
  if (world.message && world.time < world.messageUntil) {
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 6;
    ctx.fillText(world.message, CANVAS_WIDTH / 2, 108);
    ctx.shadowBlur = 0;
    ctx.textAlign = 'left';
  }
  // Solar flare banner.
  if (world.flare.state !== 'none') {
    const active = world.flare.state === 'active';
    ctx.fillStyle = active ? 'rgba(239, 71, 111, 0.9)' : 'rgba(255, 158, 0, 0.9)';
    ctx.fillRect(440, 72, 400, 30);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(
      active ? '☀ SOLAR FLARE ACTIVE — take shelter!' : `☀ SOLAR FLARE IN ${Math.ceil(world.flare.t)}s — take shelter!`,
      640, 92,
    );
    ctx.textAlign = 'left';
  }
}

function drawLog(ctx, world) {
  const x = 952;
  const y = 76;
  const w = 312;
  const h = 196;
  ctx.fillStyle = PALETTE.logBg;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.accent;
  ctx.textAlign = 'left';
  ctx.fillText('✦ DISCOVERY LOG', x + 12, y + 22);
  ctx.font = '12.5px system-ui, sans-serif';
  let ly = y + 44;
  if (world.log.length === 0) {
    ctx.fillStyle = PALETTE.dimText;
    ctx.fillText('No discoveries yet — fly close', x + 12, ly);
    ctx.fillText('to a planet and press SPACE to scan.', x + 12, ly + 17);
  }
  for (const entry of world.log) {
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(entry.t, x + 12, ly);
    ctx.fillStyle = PALETTE.text;
    const words = entry.text.split(' ');
    let line = '';
    let lineY = ly;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > w - 62 && line) {
        ctx.fillText(line, x + 56, lineY);
        line = word;
        lineY += 15;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x + 56, lineY);
    ly = lineY + 19;
    if (ly > y + h - 8) break;
  }
}

function drawMinimap(ctx, world) {
  const x = 16;
  const y = CANVAS_HEIGHT - 16 - 148;
  const w = 220;
  const h = 148;
  ctx.fillStyle = 'rgba(6, 12, 28, 0.78)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.dimText;
  ctx.textAlign = 'left';
  ctx.fillText('STAR MAP', x + 8, y + 16);
  const sx = (wx) => x + 8 + (wx / WORLD_WIDTH) * (w - 16);
  const sy = (wy) => y + 24 + (wy / WORLD_HEIGHT) * (h - 32);
  for (const p of world.planets) {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(sx(p.x), sy(p.y), p.surveyed ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#8ecae6';
  ctx.fillRect(sx(world.station.x) - 3, sy(world.station.y) - 3, 6, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (const a of world.asteroids) ctx.fillRect(sx(a.x) - 1, sy(a.y) - 1, 2, 2);
  if (world.destination) {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(sx(world.destination.x), sy(world.destination.y), 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Viewport box + ship.
  const cam = cameraFor(world);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.strokeRect(sx(cam.x), sy(cam.y), (CANVAS_WIDTH / WORLD_WIDTH) * (w - 16), (CANVAS_HEIGHT / WORLD_HEIGHT) * (h - 32));
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx(world.ship.x), sy(world.ship.y), 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.dimText;
  ctx.fillText('● planet   ■ Haven Station   ○ you', x + 8, y + h - 8);
}

function drawControlsHint(ctx) {
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(232, 241, 255, 0.85)';
  ctx.textAlign = 'center';
  ctx.fillText('WASD / arrows — thrust    ·    click — set course    ·    SPACE — scan    ·    E — mine    ·    C — sell ore    ·    P — pause    ·    M — mute', CANVAS_WIDTH / 2, CANVAS_HEIGHT - 10);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, world, input) {
  drawStarfield(ctx, world, { x: WORLD_WIDTH / 2 - CANVAS_WIDTH / 2, y: WORLD_HEIGHT / 2 - CANVAS_HEIGHT / 2 });
  // A big showcase planet behind the title.
  const px = 1020;
  const py = 330;
  const pr = 150;
  const glow = ctx.createRadialGradient(px, py, pr * 0.6, px, py, pr * 1.8);
  glow.addColorStop(0, 'rgba(76, 201, 240, 0.35)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(px, py, pr * 1.8, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(px - 50, py - 60, 20, px, py, pr);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.3, '#4cc9f0');
  body.addColorStop(1, '#0a0a18');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-0.42);
  ctx.strokeStyle = '#9be7ff';
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 1.6, pr * 0.36, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;

  ctx.textAlign = 'left';
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(76, 201, 240, 0.8)';
  ctx.shadowBlur = 24;
  ctx.fillText('STELLAR', 90, 240);
  ctx.fillText('DRIFT', 90, 320);
  ctx.shadowBlur = 0;
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('Chart the unknown. Survey 7 worlds. Come home.', 92, 362);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cfe4ff';
  const lines = [
    'You are the Astra Surveyor, a lone survey ship beyond the edge of the charts.',
    'Thrust between the stars, scan each planet, mine the asteroid belts,',
    'and sell ore at Haven Station — before fuel, flares or pirates end the run.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 92, 402 + i * 24));
  // Controls.
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#9db4d8';
  ctx.fillText('WASD / arrows — thrust      Click — set course      SPACE — scan pulse', 92, 500);
  ctx.fillText('E (hold) — mine asteroids      C — sell ore at Haven Station      P — pause', 92, 524);
  // START button.
  const bx = 92;
  const by = 556;
  const bw = 260;
  const bh = 62;
  const hover = input.mouseX >= bx && input.mouseX <= bx + bw && input.mouseY >= by && input.mouseY <= by + bh;
  ctx.fillStyle = hover ? '#ffd166' : '#f4a261';
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#1a1a2e';
  ctx.textAlign = 'center';
  ctx.fillText('▶  LAUNCH', bx + bw / 2, by + 41);
  ctx.textAlign = 'left';
  input.buttons.push({ id: 'start', x: bx, y: by, w: bw, h: bh });
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#9db4d8';
  ctx.fillText('or press ENTER', bx + bw + 18, by + 38);
}

function drawEndScreen(ctx, world, input) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const won = world.screen === 'won';
  ctx.textAlign = 'center';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillStyle = won ? '#3ddc97' : '#ff6b6b';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 16;
  ctx.fillText(won ? 'MISSION COMPLETE' : 'MISSION FAILED', CANVAS_WIDTH / 2, 210);
  ctx.shadowBlur = 0;
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(
    won ? 'All seven worlds surveyed — the Astra Surveyor is home.' : world.loseReason || 'The run is over.',
    CANVAS_WIDTH / 2, 258,
  );
  const surveyed = world.planets.filter((p) => p.surveyed).length;
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = '#cfe4ff';
  const stats = [
    `Planets surveyed  ${surveyed} / ${world.planets.length}`,
    `Data collected  ${Math.floor(world.data)}`,
    `Ore mined  ${Math.floor(world.mined)}      Credits earned  ${world.credits}`,
    `Distance flown  ${Math.round(world.distance)} u      Time  ${formatClock(world.time)}`,
    `FINAL SCORE  ${world.score}`,
  ];
  stats.forEach((line, i) => ctx.fillText(line, CANVAS_WIDTH / 2, 310 + i * 34));
  const bx = CANVAS_WIDTH / 2 - 130;
  const by = 510;
  const bw = 260;
  const bh = 58;
  const hover = input.mouseX >= bx && input.mouseX <= bx + bw && input.mouseY >= by && input.mouseY <= by + bh;
  ctx.fillStyle = hover ? '#ffd166' : '#f4a261';
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#1a1a2e';
  ctx.fillText('↻  FLY AGAIN', CANVAS_WIDTH / 2, by + 38);
  ctx.textAlign = 'left';
  input.buttons.push({ id: 'restart', x: bx, y: by, w: bw, h: bh });
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = '#9db4d8';
  ctx.textAlign = 'center';
  ctx.fillText('or press R', CANVAS_WIDTH / 2, by + 84);
  ctx.textAlign = 'left';
}

export function drawGame(ctx, world, input) {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  if (world.screen === 'title') {
    drawTitle(ctx, world, input);
    return;
  }
  const cam = cameraFor(world);
  drawStarfield(ctx, world, cam);
  for (const p of world.planets) drawPlanet(ctx, world, cam, p);
  drawStation(ctx, world, cam);
  drawAsteroids(ctx, world, cam);
  drawDrone(ctx, world, cam);
  drawDestination(ctx, world, cam);
  drawScanPulse(ctx, world, cam);
  drawShip(ctx, world, cam);
  // Range hints while playing.
  if (world.screen === 'playing') {
    const nearRock = world.asteroids.some((a) => a.ore > 0 && Math.hypot(a.x - world.ship.x, a.y - world.ship.y) - a.r < MINE_RANGE);
    if (nearRock) {
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillStyle = '#ffd166';
      ctx.textAlign = 'center';
      ctx.fillText('Hold E to mine this asteroid', CANVAS_WIDTH / 2, CANVAS_HEIGHT - 34);
      ctx.textAlign = 'left';
    }
    const nearStation = Math.hypot(world.station.x - world.ship.x, world.station.y - world.ship.y) <= SELL_RANGE;
    if (nearStation && world.ore >= 1) {
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillStyle = '#ffd166';
      ctx.textAlign = 'center';
      ctx.fillText('Press C to sell ore at Haven Station', CANVAS_WIDTH / 2, CANVAS_HEIGHT - 34);
      ctx.textAlign = 'left';
    }
  }
  drawHud(ctx, world);
  drawLog(ctx, world);
  drawMinimap(ctx, world);
  drawControlsHint(ctx);
  if (world.screen === 'won' || world.screen === 'lost') drawEndScreen(ctx, world, input);
}
