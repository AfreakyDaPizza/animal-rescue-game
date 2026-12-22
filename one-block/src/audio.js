// 🔊 All sounds are made with WebAudio maths (no sound files): drones, static, knocks, screams, gunshots.
const SAVE = 'one-block-audio';
let ctx = null, master, sfxBus, musicBus, noiseBuf, listenerPos = { x: 0, y: 0, z: 0 };
const settings = (() => { try { return { volume: 0.8, music: 0.6, mute: false, ...JSON.parse(localStorage.getItem(SAVE) || '{}') }; } catch { return { volume: 0.8, music: 0.6, mute: false }; } })();
const saveSettings = () => { try { localStorage.setItem(SAVE, JSON.stringify(settings)); } catch {} };

export const audio = {
  settings,
  init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyVolumes();
    mood.cur = null;
  },
  setVolume(v) { settings.volume = v; applyVolumes(); saveSettings(); },
  setMusic(v) { settings.music = v; applyVolumes(); saveSettings(); },
  setMute(m) { settings.mute = m; applyVolumes(); saveSettings(); },
  setListener(p, yaw) { listenerPos = { x: p.x, y: p.y, z: p.z, yaw }; },
  play(name, opts = {}) { if (!ctx || settings.mute) return; try { SFX[name]?.(opts); } catch (e) { /* ignore */ } },
  setMood(m) { if (ctx) setMood(m); },
  // continuous static, 0..1
  setStatic(v) { if (!ctx) return; ensureStatic(); staticGain.gain.setTargetAtTime(v * 0.35, ctx.currentTime, 0.2); },
};

function applyVolumes() {
  if (!ctx) return;
  master.gain.value = settings.mute ? 0 : 1;
  sfxBus.gain.value = settings.volume;
  musicBus.gain.value = settings.music * settings.volume;
}

// ---------- helpers ----------
const now = () => ctx.currentTime;
function out(opts) {
  // optional 3D position -> panner + distance fade
  if (!opts.pos) return sfxBus;
  const dx = opts.pos.x - listenerPos.x, dy = opts.pos.y - listenerPos.y, dz = opts.pos.z - listenerPos.z;
  const dist = Math.hypot(dx, dy, dz);
  const g = ctx.createGain();
  g.gain.value = Math.min(1, 6 / Math.max(6, dist)) * (opts.vol ?? 1);
  const yaw = listenerPos.yaw || 0;
  // listener looks along -z rotated by yaw
  const rx = Math.cos(yaw) * dx - Math.sin(yaw) * dz;
  const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (pan) { pan.pan.value = Math.max(-1, Math.min(1, rx / Math.max(3, dist))); g.connect(pan); pan.connect(sfxBus); }
  else g.connect(sfxBus);
  return g;
}
function env(g, t, a, peak, d, end = 0.0001) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(end, t + a + d);
}
function noise(dest, t, dur, type, freq, q, peak, a = 0.002) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  env(g, t, a, peak, dur);
  s.connect(f); f.connect(g); g.connect(dest);
  s.start(t, Math.random()); s.stop(t + a + dur + 0.05);
  return { f, g, s };
}
function tone(dest, t, dur, type, f0, f1, peak, a = 0.005) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + a + dur);
  const g = ctx.createGain();
  env(g, t, a, peak, dur);
  o.connect(g); g.connect(dest);
  o.start(t); o.stop(t + a + dur + 0.05);
  return { o, g };
}
let distCurve = null;
function distortion() {
  if (!distCurve) { distCurve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = (i / 512) - 1; distCurve[i] = Math.tanh(x * 6); } }
  const w = ctx.createWaveShaper(); w.curve = distCurve; return w;
}

const MAT = { stone: [900, 1.2], dirt: [420, 0.8], wood: [650, 2.5], sand: [2200, 0.5], glass: [3500, 6], leaf: [1800, 0.6], ice: [2800, 3] };

const SFX = {
  click: () => tone(sfxBus, now(), 0.04, 'square', 900, 600, 0.08),
  ui: () => tone(sfxBus, now(), 0.08, 'triangle', 660, 990, 0.12),
  coin: () => { tone(sfxBus, now(), 0.1, 'square', 988, 988, 0.08); tone(sfxBus, now() + 0.08, 0.25, 'square', 1319, 1319, 0.08); },
  dig: (o) => { const [f, q] = MAT[o.mat] || MAT.dirt; noise(out(o), now(), 0.07, 'bandpass', f * (0.8 + Math.random() * 0.4), q, 0.35); },
  break: (o) => { const [f, q] = MAT[o.mat] || MAT.dirt; const t = now(); noise(out(o), t, 0.22, 'bandpass', f, q, 0.6); noise(out(o), t + 0.03, 0.15, 'lowpass', f * 0.5, 1, 0.4); },
  place: (o) => { const [f, q] = MAT[o.mat] || MAT.dirt; noise(out(o), now(), 0.09, 'bandpass', f * 0.7, q, 0.45); tone(out(o), now(), 0.06, 'sine', 160, 90, 0.25); },
  step: (o) => { const [f] = MAT[o.mat] || MAT.dirt; noise(out(o), now(), 0.05, 'lowpass', f * 0.6, 1, 0.12 * (o.vol ?? 1)); },
  jump: () => noise(sfxBus, now(), 0.06, 'lowpass', 500, 1, 0.12),
  twig: (o) => { const t = now(); const dst = out(o); noise(dst, t, 0.04, 'highpass', 2500, 1, 0.6); noise(dst, t + 0.05, 0.03, 'bandpass', 1800, 3, 0.4); },
  listen: (o) => { const t = now(); const dst = out(o); for (let i = 0; i < 6; i++) tone(dst, t + i * 0.07, 0.02, 'square', 2600 - i * 120, 2200, 0.08); },
  glitch: (o) => { const t = now(); const dst = out(o); for (let i = 0; i < 5; i++) tone(dst, t + i * 0.05, 0.03, 'square', 200 + Math.random() * 1600, 100 + Math.random() * 800, 0.06); },
  pound: (o) => { const t = now(); const dst = out(o); tone(dst, t, 0.6, 'sine', 70, 30, 0.8); noise(dst, t, 0.5, 'lowpass', 400, 1, 0.7); },
  flare: () => { const t = now(); noise(sfxBus, t, 0.6, 'bandpass', 1200, 0.8, 0.3, 0.02); tone(sfxBus, t, 0.5, 'sawtooth', 300, 900, 0.06); },
  zap: (o) => { const t = now(); const dst = out(o); noise(dst, t, 0.18, 'highpass', 3000, 1, 0.5); tone(dst, t, 0.15, 'sawtooth', 1200, 300, 0.12); },
  alarm: () => { const t = now(); for (let i = 0; i < 3; i++) { tone(sfxBus, t + i * 0.3, 0.14, 'square', 880, 880, 0.08); tone(sfxBus, t + i * 0.3 + 0.15, 0.14, 'square', 660, 660, 0.08); } },
  beep: () => tone(sfxBus, now(), 0.06, 'sine', 1500, 1500, 0.06),
  pickup: () => { const t = now(); tone(sfxBus, t, 0.05, 'square', 880, 1320, 0.07); tone(sfxBus, t + 0.05, 0.07, 'triangle', 1320, 1760, 0.08); },
  pop: () => { tone(sfxBus, now(), 0.08, 'sine', 500, 1100, 0.2); },
  chest: () => { const t = now(); noise(sfxBus, t, 0.2, 'bandpass', 500, 3, 0.4); tone(sfxBus, t + 0.12, 0.3, 'triangle', 523, 523, 0.12); tone(sfxBus, t + 0.22, 0.4, 'triangle', 784, 784, 0.12); },
  eat: () => { const t = now(); for (let i = 0; i < 3; i++) noise(sfxBus, t + i * 0.12, 0.06, 'bandpass', 1400, 2, 0.25); },
  heal: () => { const t = now(); [523, 659, 784].forEach((f, i) => tone(sfxBus, t + i * 0.07, 0.25, 'sine', f, f, 0.15)); },
  hurt: () => { const t = now(); tone(sfxBus, t, 0.18, 'sawtooth', 220, 110, 0.25); noise(sfxBus, t, 0.12, 'lowpass', 800, 1, 0.3); },
  hit: (o) => { noise(out(o), now(), 0.08, 'bandpass', 1500, 1.5, 0.4); tone(out(o), now(), 0.05, 'square', 300, 180, 0.15); },
  swing: () => noise(sfxBus, now(), 0.1, 'bandpass', 1200, 0.8, 0.15, 0.03),
  // ---- guns ----
  shoot: (o) => {
    const t = now();
    const P = {
      pistol: [1800, 0.5, 120, 0.12], revolver: [1100, 0.8, 80, 0.22], smg: [2200, 0.45, 140, 0.09],
      rifle: [1500, 0.6, 95, 0.14], shotgun: [800, 0.9, 60, 0.3], sniper: [1000, 1, 55, 0.45],
      lmg: [1300, 0.7, 90, 0.15], burstRifle: [1600, 0.6, 100, 0.12], dmr: [1100, 0.9, 70, 0.3], doubleBarrel: [700, 1, 55, 0.35], machinePistol: [2400, 0.45, 150, 0.08], flareLauncher: [600, 0.5, 80, 0.35],
    }[o.gun] || [1500, 0.6, 100, 0.15];
    const d = distortion();
    const g = ctx.createGain(); g.gain.value = 0.9;
    d.connect(g); g.connect(sfxBus);
    noise(d, t, P[3], 'lowpass', P[0] * 3, 0.7, P[1]);
    noise(sfxBus, t, P[3] * 0.6, 'highpass', 3000, 0.7, P[1] * 0.4);
    tone(d, t, P[3] * 0.8, 'sine', P[2] * 2, P[2] * 0.5, P[1]);
    if (o.gun === 'sniper' || o.gun === 'shotgun' || o.gun === 'doubleBarrel' || o.gun === 'dmr') noise(sfxBus, t + 0.05, 0.9, 'lowpass', 350, 0.5, 0.25, 0.05); // echo tail
  },
  dry: () => tone(sfxBus, now(), 0.03, 'square', 1800, 1500, 0.1),
  magOut: () => { const t = now(); noise(sfxBus, t, 0.05, 'bandpass', 2500, 5, 0.3); tone(sfxBus, t, 0.04, 'square', 700, 500, 0.08); },
  magIn: () => { const t = now(); noise(sfxBus, t, 0.04, 'bandpass', 3200, 6, 0.4); tone(sfxBus, t + 0.01, 0.05, 'square', 1200, 800, 0.1); },
  rack: () => { const t = now(); noise(sfxBus, t, 0.05, 'bandpass', 2000, 4, 0.35); noise(sfxBus, t + 0.12, 0.06, 'bandpass', 2600, 4, 0.4); },
  magDrop: () => { const t = now() + 0.35; noise(sfxBus, t, 0.08, 'bandpass', 1600, 3, 0.2); noise(sfxBus, t + 0.12, 0.05, 'bandpass', 1900, 3, 0.1); },
  shellIn: () => { noise(sfxBus, now(), 0.05, 'bandpass', 1500, 3, 0.3); },
  casing: () => { const t = now() + 0.25 + Math.random() * 0.1; tone(sfxBus, t, 0.08, 'sine', 4200, 3800, 0.04); tone(sfxBus, t + 0.09, 0.06, 'sine', 4500, 4100, 0.025); },
  // ---- monsters ----
  knock: (o) => { const t = now(); const dst = out(o); for (let i = 0; i < 3; i++) { noise(dst, t + i * 0.22, 0.1, 'lowpass', 300, 2, 0.8); tone(dst, t + i * 0.22, 0.12, 'sine', 120, 70, 0.6); } },
  scream: (o) => {
    const t = now(); const dst = out({ ...o, vol: (o.vol ?? 1) * 0.8 });
    const d = distortion(); d.connect(dst);
    const a = tone(d, t, 1.4, 'sawtooth', 380, 900, 0.25, 0.15);
    const b = tone(d, t, 1.4, 'sawtooth', 395, 610, 0.2, 0.15);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 9; const lg = ctx.createGain(); lg.gain.value = 40; lfo.connect(lg); lg.connect(a.o.frequency); lg.connect(b.o.frequency); lfo.start(t); lfo.stop(t + 1.6);
    noise(dst, t, 1.2, 'bandpass', 2500, 2, 0.2, 0.1);
  },
  growl: (o) => { const t = now(); const dst = out(o); const d = distortion(); d.connect(dst); tone(d, t, 0.9, 'sawtooth', 70, 50, 0.3, 0.1); noise(dst, t, 0.8, 'lowpass', 300, 3, 0.3, 0.1); },
  howl: (o) => { const t = now(); const dst = out(o); tone(dst, t, 2.2, 'triangle', 260, 180, 0.2, 0.6); tone(dst, t, 2.2, 'triangle', 268, 175, 0.15, 0.6); },
  giggle: (o) => { const t = now(); const dst = out(o); for (let i = 0; i < 5; i++) tone(dst, t + i * 0.11, 0.09, 'square', 620 + (i % 2) * 140 - i * 30, 500, 0.09); },
  whisper: (o) => { const t = now(); const dst = out(o); for (let i = 0; i < 4; i++) noise(dst, t + i * 0.25 + Math.random() * 0.1, 0.18, 'bandpass', 3000 + Math.random() * 2000, 4, 0.12, 0.05); },
  skitter: (o) => { const t = now(); const dst = out(o); for (let i = 0; i < 8; i++) noise(dst, t + i * 0.045, 0.02, 'highpass', 4000, 1, 0.2); },
  breath: (o) => { const t = now(); const dst = out(o); noise(dst, t, 1.0, 'bandpass', 600, 1.5, 0.2, 0.5); },
  crumble: (o) => { const t = now(); const dst = out(o); noise(dst, t, 0.6, 'lowpass', 900, 0.7, 0.5); tone(dst, t, 0.5, 'sine', 90, 40, 0.3); },
  vanish: (o) => { const t = now(); tone(out(o), t, 0.4, 'sine', 900, 120, 0.12); },
  reveal: (o) => { const t = now(); const dst = out(o); const d = distortion(); d.connect(dst); tone(d, t, 0.7, 'sawtooth', 110, 55, 0.35); noise(dst, t, 0.4, 'bandpass', 700, 2, 0.4); },
  guardian: () => { const t = now(); tone(sfxBus, t, 1.5, 'sawtooth', 55, 52, 0.2, 0.3); tone(sfxBus, t, 1.5, 'sawtooth', 82, 78, 0.15, 0.3); },
  bell: () => { const t = now(); [0, 0.9, 1.8].forEach((dt) => { tone(sfxBus, t + dt, 2.2, 'sine', 196, 194, 0.25, 0.005); tone(sfxBus, t + dt, 1.6, 'sine', 466, 464, 0.08, 0.005); }); },
  heartbeat: () => { const t = now(); tone(musicBus, t, 0.15, 'sine', 60, 40, 0.6); tone(musicBus, t + 0.25, 0.15, 'sine', 55, 38, 0.45); },
  rooster: () => { const t = now(); tone(sfxBus, t, 0.5, 'sawtooth', 500, 900, 0.06, 0.05); },
  moo: (o) => { const t = now(); tone(out(o), t, 0.8, 'sawtooth', 140, 110, 0.12, 0.1); },
  cluck: (o) => { const t = now(); tone(out(o), t, 0.06, 'square', 700, 500, 0.07); tone(out(o), t + 0.1, 0.06, 'square', 750, 520, 0.07); },
  baa: (o) => { const t = now(); const r = tone(out(o), t, 0.5, 'sawtooth', 380, 330, 0.07, 0.05); },
  hmm: (o) => { const t = now(); tone(out(o), t, 0.25, 'triangle', 180, 150, 0.12, 0.03); tone(out(o), t + 0.28, 0.3, 'triangle', 200, 230, 0.1, 0.03); },
  crit: () => { const t = now(); tone(sfxBus, t, 0.08, 'square', 1600, 2400, 0.08); },
  mode: () => { tone(sfxBus, now(), 0.04, 'square', 1200, 1200, 0.08); tone(sfxBus, now() + 0.06, 0.04, 'square', 1500, 1500, 0.08); },
  climb: (o) => { const t = now(); const dst = out(o); for (let i = 0; i < 4; i++) noise(dst, t + i * 0.09, 0.03, 'bandpass', 2500, 2, 0.15); },
  lunge: (o) => { const t = now(); const dst = out(o); const d = distortion(); d.connect(dst); tone(d, t, 0.35, 'sawtooth', 160, 520, 0.2, 0.02); noise(dst, t, 0.3, 'bandpass', 1800, 1, 0.3); },
  oink: (o) => { const t = now(); tone(out(o), t, 0.15, 'sawtooth', 220, 160, 0.1); },
  levelUp: () => { const t = now(); [523, 659, 784, 1046].forEach((f, i) => tone(sfxBus, t + i * 0.09, 0.3, 'triangle', f, f, 0.15)); },
  death: () => { const t = now(); tone(sfxBus, t, 1.5, 'sawtooth', 300, 40, 0.25, 0.02); noise(sfxBus, t, 1.2, 'lowpass', 600, 1, 0.3); },
};

// ---------- 🎵 mood music / ambience ----------
const mood = { cur: null, nodes: [], timer: 0 };
let staticGain = null;
function ensureStatic() {
  if (staticGain) return;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.6;
  staticGain = ctx.createGain(); staticGain.gain.value = 0;
  s.connect(f); f.connect(staticGain); staticGain.connect(sfxBus); s.start();
}
function stopMood() {
  const t = now();
  for (const n of mood.nodes) { try { n.g.gain.setTargetAtTime(0.0001, t, 0.8); n.srcs.forEach((s) => s.stop(t + 4)); } catch {} }
  mood.nodes = [];
  clearInterval(mood.timer);
}
function drone(freqs, type, cutoff, vol, lfoRate = 0.08) {
  const t = now();
  const g = ctx.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(vol, t, 1.5);
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = 2;
  const lfo = ctx.createOscillator(); lfo.frequency.value = lfoRate; const lg = ctx.createGain(); lg.gain.value = cutoff * 0.5; lfo.connect(lg); lg.connect(f.frequency);
  f.connect(g); g.connect(musicBus);
  const srcs = [lfo];
  for (const fr of freqs) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = fr; o.detune.value = (Math.random() - 0.5) * 14; o.connect(f); o.start(t); srcs.push(o); }
  lfo.start(t);
  mood.nodes.push({ g, srcs });
}
function wind(vol, freq) {
  const t = now();
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13; const lg = ctx.createGain(); lg.gain.value = freq * 0.4; lfo.connect(lg); lg.connect(f.frequency);
  const g = ctx.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(vol, t, 2);
  s.connect(f); f.connect(g); g.connect(musicBus); s.start(t); lfo.start(t);
  mood.nodes.push({ g, srcs: [s, lfo] });
}
const PENTA = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];
const MINOR = [220, 246.9, 261.6, 293.7, 329.6, 349.2, 415.3, 440];
function pluck(scale, vol, octave = 1) {
  const f = scale[Math.floor(Math.random() * scale.length)] * octave;
  const t = now();
  tone(musicBus, t, 1.6, 'triangle', f, f, vol, 0.005);
  tone(musicBus, t, 1.2, 'sine', f * 2, f * 2, vol * 0.3, 0.005);
}
function setMood(m) {
  if (mood.cur === m) return;
  mood.cur = m;
  stopMood();
  if (m === 'hub') {
    drone([110, 164.8], 'sine', 600, 0.05);
    wind(0.03, 500);
    mood.timer = setInterval(() => Math.random() < 0.7 && pluck(MINOR, 0.05, 1), 700);
  } else if (m === 'day') {
    drone([130.8, 196], 'sine', 500, 0.035);
    wind(0.025, 700);
    mood.timer = setInterval(() => Math.random() < 0.5 && pluck(PENTA, 0.045), 900);
  } else if (m === 'night') {
    drone([55, 82.4, 58.3], 'sawtooth', 220, 0.05, 0.05);
    wind(0.05, 400);
    mood.timer = setInterval(() => { if (Math.random() < 0.25) pluck(MINOR, 0.035, 0.5); if (Math.random() < 0.08) SFX.whisper({ pos: randomAround(), vol: 0.5 }); }, 1500);
  } else if (m === 'midnight') {
    drone([41.2, 58.3, 61.7], 'sawtooth', 180, 0.07, 0.04);
    wind(0.07, 300);
    mood.timer = setInterval(() => { if (Math.random() < 0.15) SFX.whisper({ pos: randomAround(), vol: 0.7 }); if (Math.random() < 0.06) SFX.knock({ pos: randomAround(), vol: 0.35 }); }, 1500);
  } else if (m === 'blood') {
    drone([36.7, 55, 51.9], 'sawtooth', 260, 0.09, 0.12);
    wind(0.08, 350);
    mood.timer = setInterval(() => { SFX.heartbeat(); if (Math.random() < 0.15) SFX.whisper({ pos: randomAround(), vol: 0.8 }); }, 1100);
  } else if (m === 'dawn') {
    drone([98, 146.8], 'sine', 500, 0.04);
    wind(0.03, 600);
  }
}
function randomAround() {
  const a = Math.random() * Math.PI * 2;
  return { x: listenerPos.x + Math.cos(a) * 12, y: listenerPos.y, z: listenerPos.z + Math.sin(a) * 12 };
}
