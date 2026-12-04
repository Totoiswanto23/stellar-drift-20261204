// Stellar Drift — all sound is synthesised with WebAudio: no audio files.
// Everything is guarded: if the browser has no AudioContext (or the player
// has not interacted yet) every call is a silent no-op.
export function createAudio() {
  return { ctx: null, master: null, muted: false, padNodes: null, thrustGain: null };
}

export function ensureAudioContext(audio) {
  if (audio.ctx || audio.muted) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.ctx.destination);
  } catch {
    audio.ctx = null;
  }
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.master) audio.master.gain.value = muted ? 0 : 0.5;
}

function tone(audio, freq, dur, type, vol, slideTo) {
  if (!audio.ctx || audio.muted) return;
  try {
    const t = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch { /* sound is cosmetic; never break the game */ }
}

export function playScanPing(audio) {
  tone(audio, 880, 0.5, 'sine', 0.22, 1320);
  tone(audio, 440, 0.6, 'triangle', 0.12, 660);
}

export function playDiscoveryChime(audio) {
  tone(audio, 523, 0.35, 'sine', 0.22);
  setTimeout(() => tone(audio, 659, 0.35, 'sine', 0.22), 110);
  setTimeout(() => tone(audio, 784, 0.6, 'sine', 0.24), 220);
}

export function playHitThud(audio) {
  tone(audio, 140, 0.25, 'square', 0.2, 55);
  tone(audio, 70, 0.3, 'sawtooth', 0.14, 40);
}

export function playMineTick(audio) {
  tone(audio, 1200, 0.08, 'square', 0.07, 900);
}

export function playSellCoin(audio) {
  tone(audio, 988, 0.12, 'sine', 0.18);
  setTimeout(() => tone(audio, 1319, 0.2, 'sine', 0.18), 90);
}

export function playWinFanfare(audio) {
  const notes = [523, 659, 784, 1047];
  notes.forEach((n, i) => setTimeout(() => tone(audio, n, 0.5, 'triangle', 0.22), i * 140));
}

export function playLoseSting(audio) {
  tone(audio, 330, 0.8, 'sawtooth', 0.16, 82);
  tone(audio, 220, 1.0, 'triangle', 0.14, 55);
}

export function playClick(audio) {
  tone(audio, 700, 0.07, 'sine', 0.14, 500);
}

// Gentle ambient pad + a soft thrust rumble, started on the first gesture.
export function startAmbient(audio) {
  if (!audio.ctx || audio.muted || audio.padNodes) return;
  try {
    const ctx = audio.ctx;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.05;
    padGain.connect(audio.master);
    const freqs = [110, 164.8, 220];
    const oscs = freqs.map((f) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 8;
      o.connect(padGain);
      o.start();
      return o;
    });
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(padGain.gain);
    lfo.start();
    // Thrust rumble: looped noise through a low-pass, gain follows thrust.
    const len = ctx.sampleRate * 1;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const thrustGain = ctx.createGain();
    thrustGain.gain.value = 0;
    noise.connect(filter);
    filter.connect(thrustGain);
    thrustGain.connect(audio.master);
    noise.start();
    audio.padNodes = { oscs, lfo, noise };
    audio.thrustGain = thrustGain;
  } catch { /* ambient is cosmetic */ }
}

export function setThrustSound(audio, thrusting) {
  if (!audio.ctx || !audio.thrustGain) return;
  try {
    audio.thrustGain.gain.setTargetAtTime(thrusting ? 0.06 : 0, audio.ctx.currentTime, 0.08);
  } catch { /* ignore */ }
}
