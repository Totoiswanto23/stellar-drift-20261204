// Stellar Drift — bootstrap: canvas, game loop, and the wiring between
// input, world, rendering, sound and the ?shot= staging hook.
import { CANVAS_WIDTH, CANVAS_HEIGHT } from './config.js';
import { createWorld, startRun, updateWorld, triggerScan, sellOre, nearestPlanet } from './world.js';
import { createInput, attachInputListeners, takeClickedButton, takeWorldClick, clearButtons, thrustVector, keyDown, keyPressed, endFrame } from './input.js';
import { drawGame } from './render.js';
import {
  createAudio, ensureAudioContext, setMuted, playScanPing, playDiscoveryChime,
  playHitThud, playMineTick, playSellCoin, playWinFanfare, playLoseSting,
  playClick, startAmbient, setThrustSound,
} from './audio.js';
import { stageScreenshotShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') || '7', 10);
const shotParam = params.get('shot');

const world = createWorld(Number.isFinite(seedParam) ? seedParam : 7);
const input = createInput();
const audio = createAudio();
attachInputListeners(input, canvas);

let paused = false;
let lastFrameTime = performance.now();
let previousHull = world.hull;
let previousDiscoveries = world.discoveries;
let previousScreen = world.screen;
let previousOre = world.ore;
let staged = false;

function beginRun() {
  ensureAudioContext(audio);
  startAmbient(audio);
  playClick(audio);
  startRun(world);
  previousHull = world.hull;
  previousDiscoveries = world.discoveries;
  previousScreen = world.screen;
  previousOre = world.ore;
}

function handleMenuClicks() {
  const clicked = takeClickedButton(input);
  if (clicked === 'start' && world.screen === 'title') beginRun();
  else if (clicked === 'restart' && (world.screen === 'won' || world.screen === 'lost')) beginRun();
}

function handleWorldClick() {
  if (world.screen !== 'playing') return;
  const click = takeWorldClick(input);
  if (!click) return;
  // Convert the screen click back to world coordinates (camera follows ship).
  const camX = Math.max(CANVAS_WIDTH / 2, Math.min(4200 - CANVAS_WIDTH / 2, world.ship.x)) - CANVAS_WIDTH / 2;
  const camY = Math.max(CANVAS_HEIGHT / 2, Math.min(3000 - CANVAS_HEIGHT / 2, world.ship.y)) - CANVAS_HEIGHT / 2;
  const wx = click.x + camX;
  const wy = click.y + camY;
  const planet = nearestPlanet(world, wx, wy, 60);
  if (planet) {
    world.destination = { x: planet.x, y: planet.y, label: planet.name };
  } else {
    const ds = Math.hypot(world.station.x - wx, world.station.y - wy);
    if (ds <= world.station.r + 60) {
      world.destination = { x: world.station.x, y: world.station.y, label: 'Haven Station' };
    } else {
      world.destination = { x: wx, y: wy, label: null };
    }
  }
  ensureAudioContext(audio);
  playClick(audio);
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastFrameTime) / 1000));
  lastFrameTime = now;

  if (!staged && shotParam) {
    staged = true;
    stageScreenshotShot(world, shotParam);
    previousHull = world.hull;
    previousDiscoveries = world.discoveries;
    previousScreen = world.screen;
    previousOre = world.ore;
  }

  // Buttons are registered by the previous frame's draw, so handle clicks
  // BEFORE clearing them; drawGame at the end of this frame re-registers
  // them for the next one. (Clearing first meant no click ever matched.)
  handleMenuClicks();
  if (world.screen === 'playing' && !paused) handleWorldClick();

  if (keyPressed(input, 'Enter') && world.screen === 'title') beginRun();
  if (keyPressed(input, 'r') && (world.screen === 'won' || world.screen === 'lost')) beginRun();
  if (keyPressed(input, 'p') && world.screen === 'playing') paused = !paused;
  if (keyPressed(input, 'm')) setMuted(audio, !audio.muted);

  if (world.screen === 'playing' && !paused) {
    const thrust = thrustVector(input);
    updateWorld(world, dt, { ax: thrust.ax, ay: thrust.ay, mine: keyDown(input, 'e') });
    setThrustSound(audio, world.ship.thrusting);
    if (keyPressed(input, ' ')) {
      if (triggerScan(world)) playScanPing(audio);
    }
    if (keyPressed(input, 'c')) {
      if (sellOre(world)) playSellCoin(audio);
    }
    if (keyDown(input, 'e') && Math.floor(world.ore) > previousOre) playMineTick(audio);
    if (world.hull < previousHull) playHitThud(audio);
    if (world.discoveries > previousDiscoveries) playDiscoveryChime(audio);
    previousHull = world.hull;
    previousDiscoveries = world.discoveries;
    previousOre = Math.floor(world.ore);
  }

  if (world.screen !== previousScreen) {
    if (world.screen === 'won') playWinFanfare(audio);
    if (world.screen === 'lost') playLoseSting(audio);
    previousScreen = world.screen;
  }

  clearButtons(input);
  drawGame(ctx, world, input);
  if (paused && world.screen === 'playing') {
    ctx.fillStyle = 'rgba(3, 6, 16, 0.6)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
    ctx.textAlign = 'left';
  }
  endFrame(input);
  requestAnimationFrame(frame);
}

// Exposed for the play-test and screenshot tools.
window.__stellar = { world, input, ready: true };
requestAnimationFrame(frame);
