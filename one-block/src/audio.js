// 🔊 All sounds are made with WebAudio maths (no sound files): drones, static, knocks, screams, gunshots.
import { customSounds } from './customSounds.js';
const SAVE = 'one-block-audio';
let ctx = null, master, sfxBus, musicBus, noiseBuf, reverbIn, echoIn, listenerPos = { x: 0, y: 0, z: 0 };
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
    // 🛡️ limiter: scary but never ear-splitting
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -10; lim.knee.value = 0; lim.ratio.value = 14; lim.attack.value = 0.003; lim.release.value = 0.2;
    master.connect(lim); lim.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // room reverb (made-up impulse: decaying noise) + a distant echo
    const ir = ctx.createBuffer(2, ctx.sampleRate * 2.2, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const ch = ir.getChannelData(c); for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 3); }
    const conv = ctx.createConvolver(); conv.buffer = ir;
    reverbIn = ctx.createGain(); reverbIn.gain.value = 0.5; reverbIn.connect(conv); conv.connect(sfxBus);
    echoIn = ctx.createGain();
    const dly = ctx.createDelay(1.5); dly.delayTime.value = 0.42;
    const fb = ctx.createGain(); fb.gain.value = 0.45;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    echoIn.connect(dly); dly.connect(lp); lp.connect(fb); fb.connect(dly); lp.connect(sfxBus);
    applyVolumes();
    mood.cur = null;
    customSounds.decodeAll(ctx);
  },
  setVolume(v) { settings.volume = v; applyVolumes(); saveSettings(); },
  setMusic(v) { settings.music = v; applyVolumes(); saveSettings(); },
  setMute(m) { settings.mute = m; applyVolumes(); saveSettings(); },
  setListener(p, yaw) {
    listenerPos = { x: p.x, y: p.y + 1.6, z: p.z, yaw };
    if (!ctx) return;
    const L = ctx.listener, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (L.positionX) {
      L.positionX.value = listenerPos.x; L.positionY.value = listenerPos.y; L.positionZ.value = listenerPos.z;
      L.forwardX.value = fx; L.forwardY.value = 0; L.forwardZ.value = fz; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else { L.setPosition(listenerPos.x, listenerPos.y, listenerPos.z); L.setOrientation(fx, 0, fz, 0, 1, 0); }
  },
  // 👾 each monster's own voice: kind = 'idle' | 'chase' | 'attack' | 'reveal' | 'rage'
  voice(id, kind, pos, vol = 1) {
    if (!ctx || settings.mute) return;
    try {
      // 🎙️ the player's own sound file for this monster + slot (same 3D sound, volume and limiter)
      const buf = customSounds.buffer(id, kind) || (kind === 'sighting' ? null : null);
      if (buf) { const s = ctx.createBufferSource(); s.buffer = buf; s.connect(out({ pos, vol })); s.start(); return; }
      if (kind === 'sighting') { if (customSounds.buffer(id, 'idle')) return audio.voice(id, 'idle', pos, vol * 0.7); kind = 'idle'; vol *= 0.6; }
      const v = VOICES[id] || VOICES.default;
      (v[kind] || (kind === 'reveal' ? v.attack : null) || v.idle)({ pos, vol });
    } catch (e) { /* ignore */ }
  },
  previewCustom(id, kind) { if (!ctx) audio.init(); const buf = customSounds.buffer(id, kind); if (buf) { const s = ctx.createBufferSource(); s.buffer = buf; s.connect(sfxBus); s.start(); } },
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
  // 🎧 real 3D sound (HRTF): you can hear which way it is and how far
  const g = ctx.createGain();
  g.gain.value = opts.vol ?? 1;
  const p = ctx.createPanner();
  p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 3; p.maxDistance = 80; p.rolloffFactor = 1.1;
  if (p.positionX) { p.positionX.value = opts.pos.x; p.positionY.value = (opts.pos.y || 0) + 1; p.positionZ.value = opts.pos.z; } else p.setPosition(opts.pos.x, (opts.pos.y || 0) + 1, opts.pos.z);
  g.connect(p); p.connect(sfxBus);
  if (opts.reverb) { const r = ctx.createGain(); r.gain.value = opts.reverb; p.connect(r); r.connect(reverbIn); }
  if (opts.echo) { const e = ctx.createGain(); e.gain.value = opts.echo; p.connect(e); e.connect(echoIn); }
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

// ---------- 👾 monster voices (all synthesized — no recordings) ----------
// formant "voice": noise through vowel filters + a detuned growl with a slow pitch wobble
function garble(dst, t, dur, pitch, wobble, bright = 1, dist = false) {
  const out2 = dist ? (() => { const d = distortion(); d.connect(dst); return d; })() : dst;
  const o = ctx.createOscillator(), o2 = ctx.createOscillator();
  o.type = 'sawtooth'; o2.type = 'sawtooth';
  o.frequency.value = pitch; o2.frequency.value = pitch * 1.03;
  const lfo = ctx.createOscillator(), lg = ctx.createGain();
  lfo.frequency.value = 3 + Math.random() * 3; lg.gain.value = wobble;
  lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700 * bright;
  const g = ctx.createGain(); g.gain.value = 0.0001;
  o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out2);
  // syllables: the volume jumps up and down like broken words
  let tt = t;
  while (tt < t + dur) { const len = 0.07 + Math.random() * 0.13; g.gain.setTargetAtTime(0.05 + Math.random() * 0.14, tt, 0.015); g.gain.setTargetAtTime(0.008, tt + len * 0.7, 0.02); tt += len; }
  g.gain.setTargetAtTime(0.0001, t + dur, 0.05);
  for (const x of [o, o2, lfo]) { x.start(t); x.stop(t + dur + 0.3); }
  // vowel formants on noise
  for (const [f, q] of [[500 + Math.random() * 300, 6], [1100 + Math.random() * 700, 8]]) {
    const n = noise(out2, t, dur, 'bandpass', f * bright, q, 0.09, 0.05);
    n.f.frequency.setValueAtTime(f * bright, t); n.f.frequency.linearRampToValueAtTime(f * bright * (0.7 + Math.random() * 0.6), t + dur);
  }
}
function knockOnce(dst, t, heavy = 1) {
  noise(dst, t, 0.05, 'bandpass', 600 + Math.random() * 200, 2.5, 0.7 * heavy);
  tone(dst, t, 0.14, 'sine', 130, 55, 0.55 * heavy);
}
function knockPattern(o) {
  const t = now(); const dst = out({ ...o, reverb: 0.8 });
  [0, 0.6, 1.2].forEach((dt) => knockOnce(dst, t + dt, 1));           // knock... knock... knock...
  for (let i = 0; i < 5; i++) knockOnce(dst, t + 2.3 + i * 0.13, 0.8); // pause... knockknockknockknock
}
function shriek(dst, t, f0, f1, dur, rasp = 0.3) {
  const d = distortion(); d.connect(dst);
  for (const k of [1, 1.012, 0.497]) {
    const r = tone(d, t, dur, 'sawtooth', f0 * k, f1 * k, 0.09, 0.04);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 11; lg.gain.value = f0 * 0.03; lfo.connect(lg); lg.connect(r.o.frequency); lfo.start(t); lfo.stop(t + dur + 0.1);
  }
  noise(dst, t, dur, 'bandpass', 2800, 1.5, rasp * 0.4, 0.03);
}
function clicks(dst, t, n, gap = 0.06) { for (let i = 0; i < n; i++) noise(dst, t + i * gap * (0.8 + Math.random() * 0.4), 0.012, 'highpass', 3500, 1, 0.35); }
function huff(dst, t, n = 3) { for (let i = 0; i < n; i++) noise(dst, t + i * 0.32, 0.18, 'bandpass', 700, 0.9, 0.3, 0.04); }
function creak(dst, t, dur) { const o = tone(dst, t, dur, 'square', 90, 60, 0.05, 0.1); const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 18; lg.gain.value = 25; lfo.connect(lg); lg.connect(o.o.frequency); lfo.start(t); lfo.stop(t + dur + 0.2); }
const V = (fn, extra = {}) => (o) => { const t = now(); fn(out({ ...o, ...extra }), t, o); };
const VOICES = {
  // 🐄 The Mimic: garbled half-animal "voice", a reveal sting and a rising enraged shriek
  mimic: {
    idle: V((d, t) => { garble(d, t, 1.2, 105, 14, 0.8); tone(d, t + 0.1, 0.9, 'sawtooth', 140, 95, 0.05, 0.2); }),
    chase: V((d, t) => garble(d, t, 0.9, 80, 30, 1, true)),
    attack: V((d, t) => { garble(d, t, 0.4, 70, 40, 1.4, true); noise(d, t, 0.3, 'bandpass', 900, 1, 0.4); }),
    reveal: V((d, t) => { tone(d, t, 0.5, 'sawtooth', 160, 40, 0.25, 0.01); garble(d, t + 0.3, 1.0, 60, 25, 1.2, true); }, { reverb: 0.4 }),
    rage: V((d, t) => { shriek(d, t, 220, 1400, 1.8, 0.5); garble(d, t, 1.5, 55, 40, 1.5, true); }, { reverb: 0.5 }),
  },
  // 🚪 The Knocker: knock... knock... knock... pause... knockknockknock (with a room echo)
  knocker: {
    idle: (o) => knockPattern(o),
    chase: V((d, t) => { for (let i = 0; i < 6; i++) knockOnce(d, t + i * 0.11, 0.7); tone(d, t, 0.8, 'sawtooth', 65, 50, 0.08, 0.1); }, { reverb: 0.6 }),
    attack: V((d, t) => knockOnce(d, t, 1.6), { reverb: 0.5 }),
  },
  // 🦌 Antlerfiend: high raspy shrieks, clicking, huffing breaths, far-away calls with echo
  antlerfiend: {
    idle: V((d, t) => { shriek(d, t, 700, 1100, 1.1, 0.6); clicks(d, t + 1.3, 6); }, { echo: 0.7, vol: 0.6 }),
    chase: V((d, t) => { huff(d, t, 3); clicks(d, t + 0.2, 8, 0.05); }),
    attack: V((d, t) => shriek(d, t, 900, 1500, 0.6, 0.8)),
  },
  fogwalker: { idle: V((d, t) => { noise(d, t, 1.6, 'bandpass', 300, 1, 0.25, 0.6); tone(d, t, 1.6, 'sine', 70, 62, 0.12, 0.6); }, { reverb: 0.5 }), chase: V((d, t) => tone(d, t, 1.2, 'triangle', 180, 120, 0.12, 0.3)), attack: V((d, t) => noise(d, t, 0.4, 'bandpass', 1200, 0.7, 0.5, 0.1)) },
  paleCrawler: { idle: V((d, t) => clicks(d, t, 10, 0.04)), chase: V((d, t) => { clicks(d, t, 14, 0.035); noise(d, t, 0.6, 'highpass', 3000, 1, 0.2, 0.1); }), attack: V((d, t) => shriek(d, t, 1300, 1700, 0.35, 0.9)) },
  grinToon: { idle: V((d, t) => { for (let i = 0; i < 5; i++) tone(d, t + i * 0.11, 0.09, 'square', 640 - i * 30, 520, 0.08); }), chase: V((d, t) => { for (let i = 0; i < 9; i++) tone(d, t + i * 0.07, 0.06, 'square', 760 - (i % 2) * 180, 600, 0.08); }), attack: V((d, t) => tone(d, t, 0.25, 'square', 300, 900, 0.15)) },
  hollowDweller: { idle: V((d, t) => { for (let i = 0; i < 4; i++) noise(d, t + i * 0.25, 0.2, 'bandpass', 3000 + Math.random() * 2000, 4, 0.14, 0.05); }, { reverb: 0.4 }), chase: V((d, t) => { noise(d, t, 0.7, 'bandpass', 1400, 2, 0.3, 0.1); tone(d, t, 0.7, 'sawtooth', 200, 160, 0.05, 0.1); }), attack: V((d, t) => shriek(d, t, 600, 1000, 0.45, 0.7)) },
  watcher: { idle: V((d, t) => tone(d, t, 2, 'sine', 55, 54, 0.15, 0.8)), chase: V((d, t) => noise(d, t, 1.2, 'bandpass', 2400, 0.6, 0.25, 0.6)), attack: V((d, t) => tone(d, t, 0.3, 'sine', 1800, 300, 0.2)) },
  hornedHowler: { idle: V((d, t) => { const g = distortion(); g.connect(d); tone(g, t, 1, 'sawtooth', 70, 50, 0.2, 0.1); }), chase: V((d, t) => shriek(d, t, 380, 900, 1.2, 0.5), { reverb: 0.4 }), attack: V((d, t) => { const g = distortion(); g.connect(d); tone(g, t, 0.6, 'sawtooth', 110, 45, 0.35); }) },
  staticTower: { idle: V((d, t) => { noise(d, t, 0.9, 'bandpass', 2400, 0.6, 0.3); tone(d, t, 0.9, 'square', 440 + Math.random() * 300, 300, 0.03); }), chase: V((d, t) => noise(d, t, 1.4, 'bandpass', 1800, 0.4, 0.45, 0.2)), attack: V((d, t) => { noise(d, t, 0.3, 'highpass', 2000, 1, 0.6); tone(d, t, 0.3, 'sawtooth', 1200, 200, 0.12); }) },
  trailkeeper: { idle: V((d, t) => { noise(d, t, 0.04, 'highpass', 2500, 1, 0.6); noise(d, t + 0.05, 0.03, 'bandpass', 1800, 3, 0.4); }), chase: V((d, t) => { for (let i = 0; i < 4; i++) noise(d, t + i * 0.25, 0.2, 'bandpass', 3500, 4, 0.14, 0.05); }), attack: V((d, t) => { noise(d, t, 0.05, 'highpass', 2500, 1, 0.8); shriek(d, t + 0.05, 500, 800, 0.4, 0.5); }) },
  glitch: { idle: V((d, t) => { for (let i = 0; i < 5; i++) tone(d, t + i * 0.05, 0.03, 'square', 200 + Math.random() * 1600, 100 + Math.random() * 800, 0.06); }), chase: V((d, t) => { for (let i = 0; i < 10; i++) tone(d, t + i * 0.04, 0.025, 'square', 100 + Math.random() * 2400, 80, 0.06); }), attack: V((d, t) => { noise(d, t, 0.25, 'bandpass', 900, 0.5, 0.4); tone(d, t, 0.25, 'square', 60, 2000, 0.1); }) },
  listener: { idle: V((d, t) => clicks(d, t, 6, 0.09), { reverb: 0.6 }), chase: V((d, t) => { clicks(d, t, 12, 0.05); const g = distortion(); g.connect(d); tone(g, t, 0.6, 'sawtooth', 75, 55, 0.12); }), attack: V((d, t) => { const g = distortion(); g.connect(d); tone(g, t, 0.7, 'sawtooth', 90, 40, 0.35); }) },
  copycat: { idle: V((d, t) => garble(d, t, 0.8, 180, 10, 1.3)), chase: V((d, t) => garble(d, t, 0.8, 120, 35, 1.2, true)), attack: V((d, t) => shriek(d, t, 500, 1200, 0.5, 0.6)), reveal: V((d, t) => { garble(d, t, 0.5, 200, 5, 1.3); tone(d, t + 0.5, 0.6, 'sawtooth', 200, 50, 0.2); }) },
  unlit: { idle: V((d, t) => noise(d, t, 1, 'bandpass', 500, 2, 0.18, 0.4)), chase: V((d, t) => huff(d, t, 2)), attack: V((d, t) => noise(d, t, 0.5, 'highpass', 1800, 1, 0.5, 0.05)) },
  anomaly: { idle: V((d, t) => { for (const f of [220, 233, 311]) tone(d, t, 1.6, 'sine', f, f * 0.97, 0.05, 0.5); }, { reverb: 0.6 }), chase: V((d, t) => tone(d, t, 1.0, 'triangle', 120, 900, 0.1, 0.8)), attack: V((d, t) => { noise(d, t, 0.18, 'highpass', 3000, 1, 0.5); tone(d, t, 0.15, 'sawtooth', 1200, 300, 0.12); }) },
  bloodGiant: { idle: V((d, t) => { const g = distortion(); g.connect(d); tone(g, t, 1.4, 'sawtooth', 45, 38, 0.25, 0.2); }, { reverb: 0.5 }), chase: V((d, t) => { const g = distortion(); g.connect(d); tone(g, t, 1.2, 'sawtooth', 70, 40, 0.3, 0.1); }), attack: V((d, t) => { tone(d, t, 0.6, 'sine', 70, 30, 0.8); noise(d, t, 0.5, 'lowpass', 400, 1, 0.7); }) },
  hanger: { idle: V((d, t) => creak(d, t, 1.2)), chase: V((d, t) => creak(d, t, 0.6)), attack: V((d, t) => shriek(d, t, 800, 1300, 0.4, 0.6)) },
  default: { idle: V((d, t) => noise(d, t, 0.6, 'bandpass', 600, 1.5, 0.2, 0.2)) },
};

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
      pdw: [2100, 0.5, 130, 0.09], wildcat: [1100, 0.8, 70, 0.25], serviceHandgun: [1900, 0.5, 125, 0.11], heavy45: [1200, 0.75, 75, 0.2], tacShotgun: [850, 0.9, 60, 0.28], bullpupSniper: [1000, 1, 55, 0.42], handCannon: [900, 1, 60, 0.32],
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
  shootSup: () => { const t = now(); noise(sfxBus, t, 0.08, 'bandpass', 900, 1.2, 0.35); tone(sfxBus, t, 0.06, 'sine', 180, 90, 0.25); noise(sfxBus, t, 0.04, 'highpass', 4000, 1, 0.08); },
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
  } else if (m === 'stalk') {
    // 💓 something is close: slow heartbeat + a low swell
    drone([41.2, 43.6], 'sawtooth', 160, 0.08, 0.2);
    wind(0.05, 300);
    mood.timer = setInterval(() => { SFX.heartbeat(); }, 1300);
  } else if (m === 'chase') {
    // 🏃 chase music: fast pulses + a screaming high drone
    drone([55, 58.3, 110], 'sawtooth', 600, 0.09, 1.5);
    mood.timer = setInterval(() => { const t = now(); tone(musicBus, t, 0.12, 'square', 82, 60, 0.18); tone(musicBus, t + 0.18, 0.1, 'square', 98, 70, 0.12); if (Math.random() < 0.5) SFX.heartbeat(); }, 360);
  } else if (m === 'dawn') {
    drone([98, 146.8], 'sine', 500, 0.04);
    wind(0.03, 600);
  }
}
function randomAround() {
  const a = Math.random() * Math.PI * 2;
  return { x: listenerPos.x + Math.cos(a) * 12, y: listenerPos.y, z: listenerPos.z + Math.sin(a) * 12 };
}
