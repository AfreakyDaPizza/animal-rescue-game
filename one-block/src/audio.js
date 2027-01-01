// 🔊 All sounds are made with WebAudio maths (no sound files): drones, static, knocks, screams, gunshots.
import { customSounds } from './customSounds.js';
const SAVE = 'one-block-audio';
let ctx = null, master, sfxBus, musicBus, monsterBus, noiseBuf, reverbIn, echoIn, listenerPos = { x: 0, y: 0, z: 0 };
const settings = (() => { try { return { volume: 0.8, music: 0.6, mute: false, monster: 1.6, ...JSON.parse(localStorage.getItem(SAVE) || '{}') }; } catch { return { volume: 0.8, music: 0.6, mute: false }; } })();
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
    monsterBus = ctx.createGain(); monsterBus.connect(master); // 👹 monsters get their own (louder) volume — the limiter still stops clipping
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
  setMonster(v) { settings.monster = v; applyVolumes(); saveSettings(); },
  setMute(m) { settings.mute = m; applyVolumes(); saveSettings(); },
  setScary(v) { settings.scary = v; saveSettings(); }, // v21: 'extra' (default) or 'normal'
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
      const far = kind === 'warn'; // v18: warnings must be heard from far away (they come 3–8 s before the monster)
      if (buf) { const s = ctx.createBufferSource(); s.buffer = buf; s.connect(out({ pos, vol, monster: true, far })); s.start(); return; }
      if (kind === 'sighting') { if (customSounds.buffer(id, 'idle')) return audio.voice(id, 'idle', pos, vol * 0.7); kind = 'idle'; vol *= 0.6; }
      const v = VOICES[id] || VOICES.default;
      audio.lastVoice = { id, kind, t: ctx.currentTime }; (audio.voiceLog ||= []).push([id, kind, performance.now()]); if (audio.voiceLog.length > 200) audio.voiceLog.shift();
      (v[kind] || (kind === 'reveal' ? v.attack : null) || v.idle)({ pos, vol, far });
      if (settings.scary !== 'normal') creepy(id, kind, { pos, vol, far }); // 😱 v21 the extra-creepy layer
    } catch (e) { /* ignore */ }
  },
  // 🎶 v49B The Listener's old record: our OWN slow 1950s-style ballad (I–vi–iv–V7 "doo-wop" chords in 12/8 + a wobbly
  // musical-saw melody we wrote), played like a worn-out record: tuned flat, warbling (wow + flutter), one piano key out of
  // tune, crackle + hiss, thin old-radio sound — and at the end it winds down like a record player losing power. 3D: it comes
  // from the monster and follows it (follow = { pos, alive }), fades with distance, goes through the monster volume slider.
  // Returns { playing(), stop() } (or null with no sound). A custom 'sighting' sound for the Listener replaces it.
  playRecord(follow, vol = 1) {
    if (!ctx || settings.mute || !follow?.pos) return null;
    if (customSounds.buffer('listener', 'sighting')) { audio.voice('listener', 'sighting', follow.pos, vol); return null; }
    try { return oldRecord(follow, vol); } catch (e) { return null; }
  },
  previewCustom(id, kind) { if (!ctx) audio.init(); const buf = customSounds.buffer(id, kind); if (buf) { const s = ctx.createBufferSource(); s.buffer = buf; s.connect(sfxBus); s.start(); } },
  play(name, opts = {}) { if (!ctx || settings.mute) return; try { SFX[name]?.(MONSTER_SFX.has(name) ? { ...opts, monster: true } : opts); } catch (e) { /* ignore */ } },
  // 🧪 render one monster voice into a buffer (OfflineAudioContext) — used by the "all voices are different" test
  async renderVoice(id, kind = 'idle', seconds = 4) {
    const sr = 22050;
    const off = new OfflineAudioContext(1, sr * seconds, sr);
    const saved = { ctx, sfxBus, monsterBus, musicBus, noiseBuf, reverbIn, echoIn };
    try {
      ctx = off;
      const bus = off.createGain(); bus.connect(off.destination);
      sfxBus = monsterBus = musicBus = reverbIn = echoIn = bus;
      noiseBuf = off.createBuffer(1, sr * 2, sr);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const v = VOICES[id] || VOICES.default;
      (v[kind] || v.idle)({ vol: 1 });
      if (settings.scary !== 'normal') creepy(id, kind, { vol: 1 });
    } finally { ({ ctx, sfxBus, monsterBus, musicBus, noiseBuf, reverbIn, echoIn } = saved); }
    return off.startRendering();
  },
  // 🧪 v49B render the Listener's record offline: game.dev.audio.renderRecord() → { seconds, peak, rms }
  async renderRecord(seconds = 18) {
    const sr = 22050, off = new OfflineAudioContext(2, sr * seconds, sr);
    const saved = { ctx, sfxBus, monsterBus, musicBus, noiseBuf, reverbIn, echoIn }, savedNow = recordNow;
    try {
      ctx = off; recordNow = null;
      const bus = off.createGain(); bus.connect(off.destination);
      sfxBus = monsterBus = musicBus = bus; reverbIn = echoIn = null;
      noiseBuf = off.createBuffer(1, sr * 2, sr);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      oldRecord({ pos: { x: 0, y: -1, z: -4 }, alive: true }, 1);
    } finally { ({ ctx, sfxBus, monsterBus, musicBus, noiseBuf, reverbIn, echoIn } = saved); recordNow = savedNow; }
    const buf = await off.startRendering(), x = buf.getChannelData(0);
    let peak = 0, sum = 0, last = 0; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); peak = Math.max(peak, a); sum += a * a; if (a > 0.01) last = i; }
    return { seconds: +(last / sr).toFixed(2), peak: +peak.toFixed(3), rms: +Math.sqrt(sum / x.length).toFixed(4), buf };
  },
  voiceIds: () => Object.keys(VOICES).filter((k) => k !== 'default'),
  // 🧪 test: every monster voice must sound clearly different. Renders each idle voice offline and measures
  // its spectral centroid (how high/bright it is) and its length. Console: game.dev.audio.voiceReport()
  async voiceReport(kind = 'idle') {
    const fft = (re, im) => {
      const n = re.length;
      for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
      for (let len = 2; len <= n; len <<= 1) {
        const ang = -2 * Math.PI / len;
        for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
          const wr = Math.cos(ang * k), wi = Math.sin(ang * k), h = len / 2;
          const vr = re[i + k + h] * wr - im[i + k + h] * wi, vi = re[i + k + h] * wi + im[i + k + h] * wr;
          re[i + k + h] = re[i + k] - vr; im[i + k + h] = im[i + k] - vi; re[i + k] += vr; im[i + k] += vi;
        }
      }
    };
    const rows = [];
    for (const id of audio.voiceIds()) {
      if (kind !== 'idle' && !VOICES[id][kind]) continue;
      const buf = await audio.renderVoice(id, kind, 5);
      const x = buf.getChannelData(0), sr = buf.sampleRate, N = 2048, win = Math.floor(sr * 0.02);
      let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
      let first = -1, last = -1;
      for (let i = 0; i + win < x.length; i += win) { let q = 0; for (let k = 0; k < win; k++) q += x[i + k] * x[i + k]; if (Math.sqrt(q / win) > peak * 0.02) { if (first < 0) first = i; last = i + win; } }
      let num = 0, den = 0;
      for (let i = 0; i + N < x.length; i += N) {
        const re = new Float64Array(N), im = new Float64Array(N);
        for (let k = 0; k < N; k++) re[k] = x[i + k] * (0.5 - 0.5 * Math.cos(2 * Math.PI * k / N));
        fft(re, im);
        for (let k = 1; k < N / 2; k++) { const m = Math.hypot(re[k], im[k]); num += m * k * sr / N; den += m; }
      }
      rows.push({ id, centroid: Math.round(num / Math.max(1e-9, den)), length: +((last - first) / sr).toFixed(2) });
    }
    const tooSimilar = [];
    for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i], b = rows[j];
      if (a.id === 'parroted' || b.id === 'parroted') continue; // it copies OTHER sounds on purpose (random each time)
      const dc = Math.abs(a.centroid - b.centroid) / Math.max(a.centroid, b.centroid), dl = Math.abs(a.length - b.length) / Math.max(a.length, b.length, 0.01);
      if (dc < 0.12 && dl < 0.2) tooSimilar.push(a.id + ' ~ ' + b.id);
    }
    rows.sort((a, b) => a.centroid - b.centroid);
    console.table(rows);
    return { rows, tooSimilar };
  },
  setMood(m) { if (ctx) setMood(m); },
  setAmbience(key, night) { try { setAmbience(key, night); } catch (e) { /* ignore */ } },
  // continuous static, 0..1
  setStatic(v) { if (!ctx) return; ensureStatic(); staticGain.gain.setTargetAtTime(v * 0.35, ctx.currentTime, 0.2); },
};

function applyVolumes() {
  if (!ctx) return;
  master.gain.value = settings.mute ? 0 : 1;
  sfxBus.gain.value = settings.volume;
  musicBus.gain.value = settings.music * settings.volume;
  monsterBus.gain.value = (settings.monster ?? 1.6) * settings.volume;
}

// ---------- helpers ----------
const now = () => ctx.currentTime;
function out(opts) {
  // optional 3D position -> panner + distance fade
  const bus = opts.monster ? monsterBus : sfxBus;
  if (!opts.pos) return bus;
  // 🎧 real 3D sound (HRTF): you can hear which way it is and how far
  const g = ctx.createGain();
  g.gain.value = opts.vol ?? 1;
  const p = ctx.createPanner();
  p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = opts.far ? 22 : 3; p.maxDistance = 80; p.rolloffFactor = opts.far ? 0.45 : 1.1;
  if (p.positionX) { p.positionX.value = opts.pos.x; p.positionY.value = (opts.pos.y || 0) + 1; p.positionZ.value = opts.pos.z; } else p.setPosition(opts.pos.x, (opts.pos.y || 0) + 1, opts.pos.z);
  g.connect(p); p.connect(bus);
  if (opts.reverb) { const r = ctx.createGain(); r.gain.value = opts.reverb; p.connect(r); r.connect(reverbIn); }
  if (opts.echo) { const e = ctx.createGain(); e.gain.value = opts.echo; p.connect(e); e.connect(echoIn); }
  return g;
}
function env(g, t, a, peak, d, end = 0.0001) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(end, t + a + d);
}
// ═══════ 😱 v21 EXTRA CREEPY layer (kid: "the monsters needs to be more creepier … make some worser ones") ═══════
// Played on top of every monster's own voice. Each monster gets its own pitch / speed from its name, so they stay different.
// No flashing anything — sound only, and everything goes through the monster bus + limiter as before.
const hashId = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };
function distort(dest, k = 40) { // a waveshaper that makes screams rough
  const w = ctx.createWaveShaper(), n = 1024, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / n) * 2 - 1; curve[i] = ((3 + k) * x * 20 * Math.PI / 180) / (Math.PI + k * Math.abs(x)); }
  w.curve = curve; w.oversample = '2x'; const g = ctx.createGain(); g.gain.value = 0.22; w.connect(g); g.connect(dest); return w; // tamed: rough, but not louder than the monster's own voice
}
function scream(d, t, f, dur, vol) { // layered, distorted, bending pitch
  const ds = distort(d, 60);
  for (const [m, type, v] of [[1, 'sawtooth', 0.22], [1.5, 'square', 0.1], [2.02, 'sawtooth', 0.12], [0.5, 'triangle', 0.18]]) {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f * m * 0.7, t); o.frequency.exponentialRampToValueAtTime(f * m * 1.6, t + dur * 0.35); o.frequency.exponentialRampToValueAtTime(f * m * 0.45, t + dur);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 7 + Math.random() * 5; lg.gain.value = f * m * 0.06; lfo.connect(lg); lg.connect(o.frequency);
    const g = ctx.createGain(); env(g, t, 0.03, v * vol, dur);
    o.connect(g); g.connect(ds); o.start(t); o.stop(t + dur + 0.1); lfo.start(t); lfo.stop(t + dur + 0.1);
  }
  noise(d, t, dur * 0.8, 'bandpass', f * 3, 2, 0.12 * vol, 0.02); // the air in it
}
function growl(d, t, f, dur, vol) { // a deep gurgly growl (amplitude wobble ~20 Hz)
  const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 0.8, t + dur);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = f * 5; lp.Q.value = 6;
  const am = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 18 + Math.random() * 10; lg.gain.value = 0.5; am.gain.value = 0.5; lfo.connect(lg); lg.connect(am.gain);
  const g = ctx.createGain(); env(g, t, 0.1, 0.5 * vol, dur);
  o.connect(lp); lp.connect(am); am.connect(g); g.connect(distort(d, 20)); o.start(t); o.stop(t + dur + 0.2); lfo.start(t); lfo.stop(t + dur + 0.2);
}
function reversedWhisper(d, t, dur, vol, f = 2600) { // swells up out of nothing and stops dead (like a whisper played backwards)
  const n = noise(d, t, dur, 'bandpass', f, 3, 0.0001, 0.001);
  n.g.gain.cancelScheduledValues(t); n.g.gain.setValueAtTime(0.0001, t); n.g.gain.exponentialRampToValueAtTime(0.35 * vol, t + dur); n.g.gain.setValueAtTime(0, t + dur + 0.01);
  n.f.frequency.setValueAtTime(f * 0.6, t); n.f.frequency.linearRampToValueAtTime(f * 1.4, t + dur);
}
function subDrone(d, t, dur, vol, f = 38) { tone(d, t, dur, 'sine', f, f * 0.9, 0.55 * vol, dur * 0.4); tone(d, t, dur, 'sine', f * 1.08, f * 0.97, 0.45 * vol, dur * 0.4); } // two close notes beat against each other
function circling(t, dur, vol) { // whispers that go round and round your head
  if (!ctx.createPanner) return;
  const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1;
  const g = ctx.createGain(); g.gain.value = vol; g.connect(p); p.connect(monsterBus);
  const L = listenerPos, steps = 24;
  for (let i = 0; i <= steps; i++) { const a = (i / steps) * Math.PI * 4, tt = t + (i / steps) * dur; if (p.positionX) { p.positionX.setValueAtTime(L.x + Math.cos(a) * 1.5, tt); p.positionY.setValueAtTime(L.y, tt); p.positionZ.setValueAtTime(L.z + Math.sin(a) * 1.5, tt); } }
  for (let i = 0; i < 6; i++) noise(g, t + i * (dur / 6), dur / 7, 'bandpass', 2200 + Math.random() * 1800, 4, 0.3, 0.03);
}
function earBreath(t, vol) { // breathing right next to your ear
  if (!ctx.createPanner) return;
  const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.refDistance = 0.3;
  const L = listenerPos; if (p.positionX) { p.positionX.value = L.x + Math.cos(L.yaw || 0) * 0.35; p.positionY.value = L.y; p.positionZ.value = L.z - Math.sin(L.yaw || 0) * 0.35; }
  const g = ctx.createGain(); g.gain.value = vol; g.connect(p); p.connect(monsterBus);
  noise(g, t, 0.7, 'bandpass', 500, 1.4, 0.35, 0.3); noise(g, t + 0.8, 0.6, 'bandpass', 380, 1, 0.42, 0.06);
}
function silenceThenSting(d, t, f, vol, L = 1, gap = 0.45) { // everything goes quiet for a moment… then a sharp sting
  if (musicBus !== monsterBus) for (const bus of [musicBus, sfxBus]) { const gv = bus.gain.value; bus.gain.setValueAtTime(gv, t); bus.gain.linearRampToValueAtTime(gv * 0.05, t + 0.05); bus.gain.setValueAtTime(gv * 0.05, t + gap); bus.gain.linearRampToValueAtTime(gv, t + gap + 0.15); }
  const ds = distort(d, 80);
  for (const m of [1, 1.414, 1.89, 2.83]) tone(ds, t + gap, 0.1 + L * 1.1, 'sawtooth', f * m, f * m * 0.94, 0.12 * vol, 0.003);
  noise(d, t + gap, 0.1 + L * 0.25, 'highpass', f * 12, 1, 0.45 * vol, 0.002);
}
function musicBoxWrong(d, t, vol) { // 🤡 a tinkly children's tune that winds down and goes off-key
  const notes = [1046, 1318, 1568, 1318, 1046, 988, 880, 830, 784];
  notes.forEach((f, i) => { const tt = t + i * (0.22 + i * 0.03), detune = 1 - i * 0.012; tone(d, tt, 0.5, 'triangle', f * detune, f * detune * 0.985, 0.12 * vol, 0.002); tone(d, tt, 0.4, 'sine', f * 2.01 * detune, f * 2 * detune, 0.04 * vol, 0.002); });
}
function radioVoices(d, t, dur, vol) { // 📻 a broken radio: chopped voices and hiss
  noise(d, t, dur, 'bandpass', 1800, 0.6, 0.12 * vol, 0.05);
  for (let i = 0; i < 9; i++) { const tt = t + Math.random() * dur, f = 180 + Math.random() * 120; const n = noise(d, tt, 0.12 + Math.random() * 0.2, 'bandpass', f * (4 + Math.random() * 4), 8, 0.3 * vol, 0.01); tone(d, tt, 0.15, 'square', f, f * 0.9, 0.05 * vol); void n; }
}
function creepy(id, kind, o) {
  // every monster gets its own pitch, length and mix of layers from its name — so they never blur into one sound
  const d = out({ ...o, monster: true }), t = now(), h = hashId(id), h2 = hashId(id + '#'), f = 140 + h * 620, L = 0.55 + h2 * 1.6, vol = (o.vol ?? 1) * 0.55;
  if (id === 'toonHound' && (kind === 'warn' || kind === 'idle' || kind === 'reveal')) musicBoxWrong(d, t, vol * 1.4);
  if (id === 'staticTower') radioVoices(d, t, kind === 'chase' ? 2.5 : 1.5, vol * 1.4);
  if (kind === 'warn') { subDrone(d, t, 0.3 + L * 1.8, vol * 0.7, f / 5); reversedWhisper(d, t + 0.3, 0.4 + L * 0.5, vol * 0.6, f * 6); if (h2 > 0.4) circling(t + 0.2, 1 + L, 0.5 * vol); }
  else if (kind === 'idle' || kind === 'sighting') { if (h2 > 0.55) growl(d, t + 0.1, 45 + h * 90, 0.4 + L * 0.5, vol * 0.6); else if (h2 < 0.2) earBreath(t, 0.5 * vol); }
  else if (kind === 'chase') { if (h2 > 0.45) scream(d, t, f, 0.4 + L * 0.6, vol * 0.45); else growl(d, t, 40 + h * 110, 0.5 + L * 0.7, vol * 0.7); if (h > 0.5) crackClicks(d, t + 0.2, 3 + Math.floor(h2 * 6)); if (h2 > 0.5) growl(d, t, 50 + h * 80, 0.5 + L * 0.6, vol * 0.5); }
  else if (kind === 'attack' || kind === 'rage') { silenceThenSting(d, t, f, vol * 0.6, L, 0.15 + h2 * 0.7); if (h2 > 0.5) scream(d, t + 0.45 + h * 0.3, f * (1 + h2 * 0.6), 0.3 + L * 0.4, vol * 0.4); }
  else if (kind === 'reveal') { subDrone(d, t, 0.6 + L * 0.5, vol); silenceThenSting(d, t + 0.6, f, vol, L); scream(d, t + 1.05, f, 0.6 + L * 0.8, vol); crackClicks(d, t + 1, 3 + Math.floor(h * 6)); }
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
const V = (fn, extra = {}) => (o) => { const t = now(); fn(out({ ...o, ...extra, monster: true }), t, o); };
// 🦜 The Parroted copies sounds... but slightly WRONG (wobbly pitch, a stutter, a glitch at the end)
function vib(o, t, dur, rate, depth) { const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = rate; lg.gain.value = depth; lfo.connect(lg); lg.connect(o.o.frequency); lfo.start(t); lfo.stop(t + dur + 0.2); }
const PARROT = [
  (d, t) => { const a = tone(d, t, 0.9, 'sawtooth', 140, 104, 0.12, 0.1); vib(a, t, 0.9, 6.5, 14); tone(d, t + 0.75, 0.25, 'sawtooth', 104, 260, 0.08); }, // moo... that goes up at the end
  (d, t) => { [0, 0.11, 0.19, 0.5, 0.56].forEach((k, i) => tone(d, t + k, 0.06, 'square', i === 3 ? 1150 : 720, 500, 0.07)); }, // cluck cluck... CLUCK
  (d, t) => { const a = tone(d, t, 0.8, 'triangle', 620, 880, 0.1, 0.05); vib(a, t, 0.8, 11, 60); tone(d, t + 0.4, 0.5, 'triangle', 640, 420, 0.08, 0.05); }, // a distressed animal cry
  (d, t) => { [0, 0.42, 0.84, 0.9, 1.3].forEach((k) => noise(d, t + k, 0.06, 'lowpass', 520, 1, 0.3)); }, // your footsteps (one step too many)
  (d, t) => { const g = distortion(); g.connect(d); noise(g, t, 0.18, 'lowpass', 3000, 0.7, 0.7); tone(g, t, 0.15, 'sine', 180, 60, 0.6); noise(d, t + 0.35, 0.18, 'lowpass', 2400, 0.7, 0.25, 0.15); }, // a gunshot... with a wrong echo
  (d, t) => { creak(d, t, 0.7); noise(d, t + 0.75, 0.1, 'lowpass', 300, 2, 0.7); noise(d, t + 0.86, 0.1, 'lowpass', 280, 2, 0.5); }, // a door creaks and shuts
  (d, t) => { const a = tone(d, t, 0.25, 'triangle', 165, 140, 0.12, 0.03); vib(a, t, 0.25, 9, 18); tone(d, t + 0.28, 0.3, 'triangle', 190, 240, 0.1, 0.03); garble(d, t + 0.6, 0.35, 150, 20, 1); }, // "hmm?" (a villager?) that turns into garble
];
function parrotOnce(d, t) {
  PARROT[Math.floor(Math.random() * PARROT.length)](d, t);
  for (let i = 0; i < 3; i++) tone(d, t + 1.15 + i * 0.04, 0.03, 'square', 300 + Math.random() * 1800, 120, 0.04); // the glitch at the end
}
function breathing(d, t, n = 3, close = 1) {
  for (let i = 0; i < n; i++) {
    noise(d, t + i * 1.1, 0.55, 'bandpass', 420, 1.2, 0.32 * close, 0.25); // in
    noise(d, t + i * 1.1 + 0.55, 0.45, 'bandpass', 300, 1, 0.38 * close, 0.08); // out (heavier)
    tone(d, t + i * 1.1 + 0.55, 0.4, 'sine', 90, 70, 0.08 * close, 0.08);
  }
}
function crackClicks(d, t, n = 6) { for (let i = 0; i < n; i++) { const k = t + i * (0.04 + Math.random() * 0.06); noise(d, k, 0.015, 'highpass', 2400 + Math.random() * 2000, 2, 0.5); tone(d, k, 0.02, 'square', 160 + Math.random() * 80, 90, 0.06); } }
function scrape(d, t, dur = 0.9) { noise(d, t, dur, 'bandpass', 700, 0.8, 0.35, 0.05); noise(d, t, dur, 'bandpass', 2200, 3, 0.12, 0.05); tone(d, t, dur, 'sawtooth', 70, 55, 0.04, 0.05); }
function rustle(d, t, dur = 1.2) { for (let i = 0; i < 10; i++) noise(d, t + Math.random() * dur, 0.12, 'highpass', 3000 + Math.random() * 1500, 0.8, 0.12, 0.03); }
function thud(d, t, heavy = 1) { tone(d, t, 0.45, 'sine', 62 * heavy, 30, 0.9); noise(d, t, 0.3, 'lowpass', 260, 1, 0.6); }

const VOICES = {
  // ---- v11 monsters ----
  windowWatcher: {
    idle: V((d, t) => { crackClicks(d, t, 7); creak(d, t + 0.2, 0.25); }, { reverb: 0.4 }),
    chase: V((d, t) => { crackClicks(d, t, 8); noise(d, t, 0.6, 'bandpass', 1500, 2, 0.2, 0.05); }),
    attack: V((d, t) => { crackClicks(d, t, 5); shriek(d, t + 0.1, 700, 1300, 0.4, 0.7); }),
    reveal: V((d, t) => { crackClicks(d, t, 10); shriek(d, t + 0.35, 500, 1400, 0.9, 0.6); }, { reverb: 0.4 }),
  },
  breathBehind: {
    idle: V((d, t) => breathing(d, t, 2, 1.2)),
    chase: V((d, t) => { breathing(d, t, 1, 1.4); huff(d, t + 1.2, 3); }),
    attack: V((d, t) => { noise(d, t, 0.4, 'bandpass', 500, 1, 0.6, 0.02); tone(d, t, 0.4, 'sawtooth', 120, 60, 0.15); }),
    reveal: V((d, t) => { noise(d, t, 0.25, 'bandpass', 400, 1, 0.6, 0.15); shriek(d, t + 0.25, 300, 900, 0.8, 0.8); }),
  },
  echoSkin: {
    idle: V((d, t) => { for (let i = 0; i < 5; i++) noise(d, t + i * 0.09, 0.05, 'bandpass', 1400 + i * 120, 5, 0.25); garble(d, t + 0.5, 1.4, 170, 18, 1.8); }, { reverb: 0.3 }), // leather stitches creak + a muffled animal-ish mumble
    chase: V((d, t) => { garble(d, t, 0.7, 95, 30, 1, true); }),
    attack: V((d, t) => { noise(d, t, 0.2, 'bandpass', 1400, 1, 0.4); garble(d, t, 0.35, 80, 40, 1.3, true); }),
    reveal: V((d, t) => { garble(d, t, 0.4, 160, 10, 1.2); shriek(d, t + 0.4, 400, 1000, 0.7, 0.6); }),
  },
  parroted: {
    idle: V((d, t) => parrotOnce(d, t)),
    chase: V((d, t) => { parrotOnce(d, t); parrotOnce(d, t + 0.15); }),
    attack: V((d, t) => { garble(d, t, 0.3, 300, 50, 1.5, true); shriek(d, t + 0.1, 1100, 1700, 0.3, 0.8); }),
    reveal: V((d, t) => { parrotOnce(d, t); shriek(d, t + 0.9, 800, 1600, 0.7, 0.7); }),
  },
  timberStalker: {
    idle: V((d, t) => { for (let i = 0; i < 14; i++) noise(d, t + Math.random() * 2.4, 0.16, 'bandpass', 1400 + Math.random() * 1200, 1.2, 0.14, 0.04); const c = tone(d, t + 0.5, 1.6, 'sawtooth', 70, 52, 0.12, 0.3); vib(c, t + 0.5, 1.6, 9, 12); }, { reverb: 0.3 }), // leafy rustling + a deep wooden groan
    chase: V((d, t) => { rustle(d, t, 0.8); creak(d, t, 0.8); }),
    attack: V((d, t) => { creak(d, t, 0.3); noise(d, t + 0.25, 0.3, 'lowpass', 500, 1, 0.6); }),
    reveal: V((d, t) => { creak(d, t, 1.0); const g = distortion(); g.connect(d); tone(g, t + 0.3, 0.9, 'sawtooth', 75, 45, 0.3, 0.1); rustle(d, t, 1.2); }, { reverb: 0.5 }),
  },
  stoneLurker: {
    idle: V((d, t) => thud(d, t, 1)), // one THUD (monsters.js times them faster and faster)
    chase: V((d, t) => { thud(d, t, 1); thud(d, t + 0.4, 0.9); const g = distortion(); g.connect(d); tone(g, t, 0.8, 'sawtooth', 50, 38, 0.2); }),
    attack: V((d, t) => { thud(d, t, 1.3); noise(d, t, 0.4, 'lowpass', 700, 1, 0.5); }),
    reveal: V((d, t) => { noise(d, t, 0.9, 'lowpass', 900, 0.7, 0.8); const g = distortion(); g.connect(d); tone(g, t, 1.2, 'sawtooth', 60, 35, 0.4, 0.05); }, { reverb: 0.5 }),
  },
  sweepingAngel: {
    idle: V((d, t) => scrape(d, t, 0.8)), // stone scraping (you look back and it has moved)
    chase: V((d, t) => scrape(d, t, 0.5)),
    attack: V((d, t) => { scrape(d, t, 0.25); noise(d, t + 0.2, 0.2, 'lowpass', 600, 1, 0.6); }),
    reveal: V((d, t) => { scrape(d, t, 1.2); tone(d, t, 1.2, 'sine', 900, 880, 0.05, 0.4); }, { reverb: 0.6 }),
  },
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

// ---- synthesis toolbox (each monster uses a DIFFERENT one, so they never sound the same) ----
function fm(d, t, dur, c0, c1, ratio, index, peak, a = 0.05) { // FM growl / roar
  const c = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
  c.type = 'sine'; m.type = 'sine';
  c.frequency.setValueAtTime(c0, t); c.frequency.exponentialRampToValueAtTime(Math.max(1, c1), t + dur);
  m.frequency.setValueAtTime(c0 * ratio, t); m.frequency.exponentialRampToValueAtTime(Math.max(1, c1 * ratio), t + dur);
  mg.gain.value = c0 * index;
  m.connect(mg); mg.connect(c.frequency); c.connect(g); g.connect(d);
  env(g, t, a, peak, dur);
  for (const o of [c, m]) { o.start(t); o.stop(t + a + dur + 0.1); }
  return { c, m, g };
}
function formant(d, t, dur, f0, f1, forms, peak, a = 0.08, type = 'sawtooth') { // a "vowel" voice
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  const g = ctx.createGain(); env(g, t, a, peak, dur); g.connect(d);
  for (const [f, q, k, f2] of forms) {
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q;
    bp.frequency.setValueAtTime(f, t); if (f2) bp.frequency.linearRampToValueAtTime(f2, t + dur);
    const kg = ctx.createGain(); kg.gain.value = k;
    o.connect(bp); bp.connect(kg); kg.connect(g);
  }
  o.start(t); o.stop(t + a + dur + 0.1);
  return o;
}
function ringmod(d, t, dur, f, modF, peak, gate = 0) { // robotic
  const o = ctx.createOscillator(), m = ctx.createOscillator(), rm = ctx.createGain(), g = ctx.createGain();
  o.type = 'sine'; m.type = 'square'; o.frequency.value = f; m.frequency.value = modF;
  rm.gain.value = 0; m.connect(rm.gain); o.connect(rm); rm.connect(g); g.connect(d);
  if (gate) { g.gain.setValueAtTime(0, t); for (let k = t; k < t + dur; k += gate) { g.gain.setValueAtTime(Math.random() < 0.7 ? peak : 0, k); } g.gain.setValueAtTime(0, t + dur); }
  else env(g, t, 0.01, peak, dur);
  for (const x of [o, m]) { x.start(t); x.stop(t + dur + 0.1); }
}
function reversed(d, t, dur, type, freq, q, peak) { // a sound that swells up... and stops dead (like a recording played backwards)
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + dur); g.gain.setValueAtTime(0.0001, t + dur + 0.01);
  s.connect(f); f.connect(g); g.connect(d); s.start(t); s.stop(t + dur + 0.05);
}
function grains(d, t, dur, n, fLo, fHi, gd = 0.02, type = 'sine', peak = 0.12) { // a cloud of tiny bits of sound
  for (let i = 0; i < n; i++) { const f = fLo * Math.pow(fHi / fLo, Math.random()); tone(d, t + Math.random() * dur, gd, type, f, f * (0.9 + Math.random() * 0.2), peak, 0.002); }
}
function tremolo(g, t, dur, rate, depth) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = rate; lg.gain.value = depth; l.connect(lg); lg.connect(g.gain); l.start(t); l.stop(t + dur + 0.1); }

Object.assign(VOICES, {
  // 🌍 Wild World mobs
  rotwalker: { // a low, wet-free moaning groan
    idle: V((d, t) => { formant(d, t, 1.6, 95, 70, [[420, 6, 1.4, 380], [900, 8, 0.5]], 0.32, 0.25); }),
    chase: V((d, t) => formant(d, t, 0.9, 120, 85, [[500, 5, 1.4], [1100, 8, 0.5]], 0.35, 0.05)),
    attack: V((d, t) => formant(d, t, 0.4, 140, 80, [[650, 4, 1.4], [1300, 6, 0.6]], 0.4, 0.01)),
  },
  bonebow: { // rattling bones (wooden clacks)
    idle: V((d, t) => { for (let i = 0; i < 9; i++) noise(d, t + i * 0.06 + Math.random() * 0.03, 0.02, 'bandpass', 1800 + Math.random() * 900, 5, 0.45); }),
    chase: V((d, t) => { for (let i = 0; i < 14; i++) noise(d, t + i * 0.05, 0.02, 'bandpass', 2000, 5, 0.45); }),
    attack: V((d, t) => { noise(d, t, 0.05, 'bandpass', 2400, 4, 0.6); tone(d, t, 0.15, 'triangle', 300, 900, 0.1); }),
  },
  treeper: { // silent... then a long HISS
    idle: V((d, t) => { for (let i = 0; i < 4; i++) noise(d, t + Math.random() * 0.8, 0.12, 'highpass', 3500, 0.8, 0.06, 0.03); }),
    chase: V((d, t) => noise(d, t, 0.3, 'highpass', 4000, 0.8, 0.05, 0.1)),
    attack: V((d, t) => { const n = noise(d, t, 1.5, 'highpass', 2600, 0.6, 0.5, 0.2); n.f.frequency.linearRampToValueAtTime(5200, t + 1.5); }),
  },
  thicketSpider: { // chittering with a purr
    idle: V((d, t) => { for (let i = 0; i < 12; i++) tone(d, t + i * 0.05, 0.03, 'sawtooth', 900 + (i % 3) * 200, 700, 0.06); }),
    chase: V((d, t) => { for (let i = 0; i < 20; i++) tone(d, t + i * 0.035, 0.025, 'sawtooth', 1100 + (i % 4) * 150, 800, 0.06); }),
    attack: V((d, t) => shriek(d, t, 1400, 2200, 0.3, 0.6)),
  },
  // 🔥 v14b Cinderdeep mobs
  cinderWraith: { // crackling fire + a breathy metal ring
    idle: V((d, t) => { for (let i = 0; i < 14; i++) noise(d, t + Math.random() * 1.2, 0.04, 'bandpass', 2400, 2, 0.12); tone(d, t, 1.2, 'triangle', 620, 640, 0.04, 0.4); }),
    chase: V((d, t) => { for (let i = 0; i < 20; i++) noise(d, t + i * 0.04, 0.03, 'bandpass', 3000, 2, 0.14); tone(d, t, 0.6, 'triangle', 700, 900, 0.05, 0.2); }),
    attack: V((d, t) => { noise(d, t, 0.5, 'lowpass', 1200, 0.8, 0.4, 0.1); tone(d, t, 0.4, 'sawtooth', 300, 120, 0.1); }),
  },
  ashBrute: { // deep grinding grunts
    idle: V((d, t) => { tone(d, t, 0.9, 'sawtooth', 60, 48, 0.16, 0.2); noise(d, t, 0.8, 'lowpass', 400, 0.8, 0.15, 0.3); }),
    chase: V((d, t) => { tone(d, t, 0.5, 'sawtooth', 75, 55, 0.18, 0.1); tone(d, t + 0.6, 0.5, 'sawtooth', 70, 50, 0.18, 0.1); }),
    attack: V((d, t) => { noise(d, t, 0.4, 'lowpass', 300, 0.7, 0.6); tone(d, t, 0.4, 'sine', 70, 35, 0.4); }),
  },
  magmaHopper: { // wet bubbling plops
    idle: V((d, t) => { for (let i = 0; i < 4; i++) tone(d, t + i * 0.25, 0.1, 'sine', 180 + Math.random() * 60, 90, 0.18); }),
    chase: V((d, t) => { for (let i = 0; i < 6; i++) tone(d, t + i * 0.15, 0.08, 'sine', 220, 100, 0.2); }),
    attack: V((d, t) => { tone(d, t, 0.2, 'square', 140, 60, 0.15); noise(d, t, 0.2, 'lowpass', 800, 1, 0.2); }),
  },
  weeper: { // a long, sad, echoing wail
    idle: V((d, t) => formant(d, t, 2.4, 330, 260, [[700, 6, 1.2, 500], [1200, 8, 0.5]], 0.2, 0.4), { reverb: 0.7 }),
    chase: V((d, t) => formant(d, t, 1.4, 380, 300, [[800, 6, 1.2, 600], [1400, 8, 0.5]], 0.22, 0.2), { reverb: 0.6 }),
    attack: V((d, t) => { formant(d, t, 0.8, 480, 200, [[900, 5, 1.2, 500]], 0.25, 0.05); noise(d, t + 0.4, 0.5, 'lowpass', 1500, 0.8, 0.4); }, { reverb: 0.5 }),
  },
  charhog: { // snorts and a rumbling squeal
    idle: V((d, t) => { noise(d, t, 0.2, 'bandpass', 500, 2, 0.3); noise(d, t + 0.35, 0.2, 'bandpass', 480, 2, 0.3); }),
    chase: V((d, t) => { tone(d, t, 0.6, 'sawtooth', 240, 420, 0.12, 0.1); noise(d, t, 0.3, 'bandpass', 600, 2, 0.3); }),
    attack: V((d, t) => { tone(d, t, 0.3, 'sawtooth', 300, 160, 0.16); }),
  },
  hollowBat: { // 🦇 v14: high clicking + a thin screech, lots of wings
    idle: V((d, t) => { for (let i = 0; i < 8; i++) tone(d, t + i * 0.07, 0.03, 'sine', 4200 - i * 120, 3000, 0.05); }),
    chase: V((d, t) => { for (let i = 0; i < 14; i++) noise(d, t + i * 0.045, 0.03, 'bandpass', 1800, 2, 0.12); tone(d, t, 0.5, 'sawtooth', 2600, 3400, 0.05, 0.1); }),
    attack: V((d, t) => shriek(d, t, 2800, 3600, 0.25, 0.5)),
  },
  // 🌫️ Fogwalker: a deep, hollow "ooooOOOooo" vowel moan, very long
  fogwalker: {
    idle: V((d, t) => { formant(d, t, 3.0, 88, 76, [[320, 7, 1.4, 290], [780, 9, 0.6]], 0.35, 0.35); noise(d, t, 2.8, 'lowpass', 300, 1, 0.08, 0.5); }, { reverb: 0.6 }),
    chase: V((d, t) => formant(d, t, 1.3, 120, 150, [[400, 6, 1.4, 650], [1000, 8, 0.7]], 0.35, 0.1), { reverb: 0.4 }),
    attack: V((d, t) => formant(d, t, 0.5, 160, 90, [[700, 5, 1.5], [1200, 7, 0.8]], 0.45, 0.02)),
  },
  // 🦴 Pale Crawler: a cloud of tiny, very high clicks (insect-like)
  paleCrawler: {
    idle: V((d, t) => { grains(d, t, 0.9, 70, 6500, 9500, 0.006, 'square', 0.1); }),
    chase: V((d, t) => { grains(d, t, 1.1, 90, 3500, 9000, 0.007, 'square', 0.1); noise(d, t, 1.0, 'highpass', 6000, 1, 0.05, 0.05); }),
    attack: V((d, t) => { const a = tone(d, t, 0.25, 'square', 2600, 3400, 0.12, 0.005); vib(a, t, 0.25, 40, 300); }),
  },
  // 🤡 Grin Toon: cartoon "hee-hee-hee!" squeaks that bounce up and down
  grinToon: {
    idle: V((d, t) => { [0, 0.13, 0.26, 0.39, 0.6].forEach((k, i) => tone(d, t + k, 0.1, 'square', 900 + (i % 2) * 300, 1250 + (i % 2) * 200, 0.08, 0.005)); tone(d, t + 0.8, 0.35, 'triangle', 300, 1400, 0.1); }),
    chase: V((d, t) => { for (let i = 0; i < 10; i++) tone(d, t + i * 0.08, 0.06, 'square', 1000 + Math.sin(i) * 300, 1300, 0.08); }),
    attack: V((d, t) => tone(d, t, 0.3, 'square', 400, 1800, 0.14)),
  },
  // 🕳️ Hollow Dweller: a breathy whisper that moves through vowels "hhhhaaaa"
  hollowDweller: {
    idle: V((d, t) => { const n = noise(d, t, 1.6, 'bandpass', 1800, 7, 0.32, 0.6); n.f.frequency.linearRampToValueAtTime(3800, t + 1.6); noise(d, t + 0.3, 1.0, 'bandpass', 900, 9, 0.12, 0.4); }, { reverb: 0.5 }),
    chase: V((d, t) => { for (let i = 0; i < 4; i++) { const n = noise(d, t + i * 0.28, 0.24, 'bandpass', 2400, 8, 0.3, 0.05); n.f.frequency.linearRampToValueAtTime(4200, t + i * 0.28 + 0.24); } }),
    attack: V((d, t) => { noise(d, t, 0.35, 'bandpass', 3000, 3, 0.5, 0.01); }),
  },
  // 👁️ The Watcher: a ringing in your ears + a sub rumble you feel more than hear
  watcher: {
    idle: V((d, t) => { const a = tone(d, t, 2.8, 'sine', 3400, 3450, 0.14, 0.6); tremolo(a.g, t, 2.8, 4, 0.05); tone(d, t, 2.8, 'sine', 38, 36, 0.22, 1.0); }),
    chase: V((d, t) => { tone(d, t, 1.4, 'sine', 3300, 3500, 0.07, 0.2); tone(d, t, 1.4, 'sine', 45, 40, 0.5, 0.2); }),
    attack: V((d, t) => tone(d, t, 0.4, 'sine', 4000, 200, 0.2)),
  },
  // 🐐 Horned Howler: a huge FM roar
  hornedHowler: {
    idle: V((d, t) => { const g = distortion(); g.connect(d); fm(g, t, 1.6, 72, 55, 1.41, 5, 0.25, 0.15); }, { reverb: 0.3 }),
    chase: V((d, t) => { const g = distortion(); g.connect(d); fm(g, t, 1.4, 110, 70, 1.5, 7, 0.3, 0.05); }, { reverb: 0.4 }),
    attack: V((d, t) => { const g = distortion(); g.connect(d); fm(g, t, 0.6, 140, 60, 2, 9, 0.35, 0.01); }),
  },
  // 📻 Static Tower: chopped radio static + a tuning whistle
  staticTower: {
    idle: V((d, t) => { const n = noise(d, t, 1.4, 'bandpass', 2400, 0.5, 0.35); tremolo(n.g, t, 1.4, 13, 0.3); const w = tone(d, t + 0.2, 1.1, 'sine', 700, 2600, 0.06, 0.05); vib(w, t, 1.2, 6, 40); }),
    chase: V((d, t) => { const n = noise(d, t, 1.6, 'bandpass', 1800, 0.4, 0.45, 0.1); tremolo(n.g, t, 1.6, 21, 0.4); }),
    attack: V((d, t) => { noise(d, t, 0.3, 'highpass', 2000, 1, 0.6); tone(d, t, 0.3, 'square', 1500, 300, 0.1); }),
  },
  // 🌲 Trailkeeper: sharp twig snaps, uneven, close by
  trailkeeper: {
    idle: V((d, t) => { [0, 0.31, 0.8].forEach((k) => { noise(d, t + k, 0.03, 'bandpass', 1100, 3, 0.9); noise(d, t + k + 0.03, 0.06, 'bandpass', 700, 4, 0.6); }); }), // twig snaps (woody, close)
    chase: V((d, t) => { for (let i = 0; i < 6; i++) noise(d, t + i * 0.17 + Math.random() * 0.05, 0.03, 'highpass', 2800, 1, 0.7); }),
    attack: V((d, t) => { noise(d, t, 0.05, 'highpass', 2500, 1, 0.9); formant(d, t + 0.05, 0.35, 220, 160, [[600, 5, 1.2], [1500, 7, 0.5]], 0.35, 0.01); }),
  },
  // 👾 Null Shade: robotic ring-modulated bleeps that stutter
  glitch: {
    idle: V((d, t) => ringmod(d, t, 0.8, 620, 37, 0.25, 0.04)),
    chase: V((d, t) => { ringmod(d, t, 1.0, 880, 53, 0.25, 0.03); ringmod(d, t + 0.3, 0.6, 310, 29, 0.2, 0.05); }),
    attack: V((d, t) => ringmod(d, t, 0.3, 1400, 90, 0.35)),
  },
  // 👂 The Listener: slow, deep echolocation clicks
  listener: {
    idle: V((d, t) => { for (let i = 0; i < 8; i++) { noise(d, t + i * 0.16, 0.02, 'bandpass', 850, 6, 0.6); } tone(d, t, 1.4, 'sine', 55, 50, 0.2, 0.3); }, { reverb: 0.7 }),
    chase: V((d, t) => { for (let i = 0; i < 16; i++) noise(d, t + i * 0.07, 0.015, 'bandpass', 1100, 6, 0.6); }),
    attack: V((d, t) => { const g = distortion(); g.connect(d); fm(g, t, 0.7, 90, 40, 0.5, 6, 0.35, 0.01); }),
  },
  // 🧍 The Copycat: a human-ish "hel-lo?" (two vowel syllables, going up like a question)
  copycat: {
    idle: V((d, t) => { formant(d, t, 0.32, 190, 200, [[550, 8, 1.3, 450], [1800, 10, 0.5]], 0.3, 0.03); formant(d, t + 0.38, 0.45, 200, 290, [[420, 8, 1.3], [800, 10, 0.6]], 0.3, 0.03); }),
    chase: V((d, t) => { formant(d, t, 0.6, 210, 140, [[600, 6, 1.3, 300], [1500, 8, 0.6, 900]], 0.32, 0.02); garble(d, t + 0.6, 0.5, 140, 30, 1.2, true); }),
    attack: V((d, t) => formant(d, t, 0.4, 300, 600, [[900, 4, 1.4], [2400, 6, 0.6]], 0.4, 0.01)),
    reveal: V((d, t) => { formant(d, t, 0.4, 200, 200, [[500, 8, 1.3], [1500, 10, 0.5]], 0.3, 0.03); formant(d, t + 0.45, 0.8, 200, 60, [[500, 5, 1.4, 300], [1100, 6, 0.6, 600]], 0.4, 0.01); }),
  },
  // 🌑 The Unlit: dark noise that swells up and stops dead (like it's played backwards)
  unlit: {
    idle: V((d, t) => { reversed(d, t, 2.4, 'lowpass', 180, 1, 0.7); tone(d, t, 2.4, 'sine', 48, 44, 0.15, 1.6); }), // a deep dark swell that stops dead
    chase: V((d, t) => { reversed(d, t, 0.7, 'lowpass', 450, 1, 0.5); reversed(d, t + 0.8, 0.5, 'lowpass', 500, 1, 0.5); }),
    attack: V((d, t) => noise(d, t, 0.4, 'lowpass', 600, 1, 0.6, 0.01)),
  },
  // 🌀 The Unwound: a shimmering, beating chord that slides upward
  anomaly: {
    idle: V((d, t) => { for (const f of [330, 335, 496]) { const a = tone(d, t, 2.2, 'sine', f, f * 1.6, 0.06, 1.2); tremolo(a.g, t, 2.2, 5, 0.03); } }, { reverb: 0.7 }),
    chase: V((d, t) => { for (const f of [500, 507, 750]) tone(d, t, 1.0, 'sine', f, f * 0.5, 0.07, 0.3); }),
    attack: V((d, t) => { reversed(d, t, 0.4, 'bandpass', 1500, 2, 0.5); }),
  },
  // 👹 Crimson Colossus: an enormous sub-bass FM roar
  bloodGiant: {
    idle: V((d, t) => { const g = distortion(); g.connect(d); fm(g, t, 2.0, 42, 34, 0.5, 8, 0.3, 0.2); noise(d, t, 1.8, 'lowpass', 180, 1, 0.3, 0.3); }, { reverb: 0.5 }),
    chase: V((d, t) => { const g = distortion(); g.connect(d); fm(g, t, 1.5, 60, 38, 0.5, 9, 0.35, 0.05); }),
    attack: V((d, t) => { tone(d, t, 0.6, 'sine', 70, 28, 0.8); noise(d, t, 0.5, 'lowpass', 400, 1, 0.7); }),
  },
  // 🦇 Rafter Hanger: a slow rope creak... and a drip
  hanger: {
    idle: V((d, t) => { creak(d, t, 1.4); creak(d, t + 1.5, 1.2); tone(d, t + 2.8, 0.08, 'sine', 1800, 900, 0.15, 0.002); }),
    chase: V((d, t) => { creak(d, t, 0.5); creak(d, t + 0.6, 0.5); }),
    attack: V((d, t) => shriek(d, t, 800, 1300, 0.4, 0.6)),
  },
  // 🐄 The Mimic: a wrong, wobbly FM "moo" (before), a wet-free growl (after)
  mimic: {
    ...VOICES.mimic,
    idle: V((d, t) => { const a = fm(d, t, 1.4, 118, 92, 0.5, 1.5, 0.3, 0.12); vib(a.c ? { o: a.c } : a, t, 1.4, 5, 8); formant(d, t + 0.2, 1.0, 118, 95, [[600, 6, 0.8], [1200, 8, 0.3]], 0.12, 0.2); }),
    chase: V((d, t) => { const g = distortion(); g.connect(d); fm(g, t, 0.9, 85, 60, 0.75, 4, 0.28, 0.05); }),
  },
  // 🚪 The Knocker keeps its wooden knock-knock pattern (low, rhythmic)
  // 🦌 Antlerfiend: a long, pitched screech with vibrato and an echo + clicks
  antlerfiend: {
    idle: V((d, t) => { const a = tone(d, t, 1.4, 'sawtooth', 1500, 1900, 0.06, 0.15); vib(a, t, 1.4, 7, 90); const b = tone(d, t, 1.4, 'sawtooth', 1515, 1880, 0.05, 0.15); vib(b, t, 1.4, 7.4, 90); clicks(d, t + 1.6, 6); }, { echo: 0.7, vol: 0.7 }),
    chase: V((d, t) => { huff(d, t, 3); clicks(d, t + 0.2, 8, 0.05); }),
    attack: V((d, t) => shriek(d, t, 900, 1500, 0.6, 0.8)),
  },
});


// ---------- 😱 v13: every monster has its own WARNING sound (plays before it comes) ----------
function bellTone(d, t, f, peak = 0.12) { for (const [m, k, dur] of [[1, 1, 2.2], [2.76, 0.5, 1.4], [5.4, 0.25, 0.8]]) tone(d, t, dur, 'sine', f * m, f * m * 0.998, peak * k, 0.004); }
function howlYelp(d, t, f) { const a = tone(d, t, 1.8, 'triangle', f, f * 1.5, 0.12, 0.4); vib(a, t, 1.8, 5, 12); tone(d, t + 1.6, 0.6, 'triangle', f * 1.5, f * 0.9, 0.1, 0.1); tone(d, t + 2.4, 0.12, 'triangle', f * 2.2, f * 2.6, 0.1, 0.005); }
function goatWarp(d, t, f) { for (let i = 0; i < 3; i++) { const a = tone(d, t + i * 0.7, 0.5, 'sawtooth', f * (1 - i * 0.18), f * (0.8 - i * 0.2), 0.07, 0.03); vib(a, t + i * 0.7, 0.5, 18, f * 0.08); } }
function whisperTalk(d, t, f, n = 6) { for (let i = 0; i < n; i++) { const k = t + i * 0.32 + Math.random() * 0.08; reversed(d, k, 0.22 + Math.random() * 0.1, 'bandpass', (i % 2 ? f : f * 1.6) * (0.8 + Math.random() * 0.4), 6, 0.18); } }
function crunch(d, t, n = 10, gap = 0.18) { for (let i = 0; i < n; i++) { const k = t + i * gap * (0.7 + Math.random() * 0.6); noise(d, k, 0.05, 'bandpass', 700 + Math.random() * 900, 2, 0.35); noise(d, k + 0.02, 0.04, 'lowpass', 300, 1, 0.25); } }
function musicBox(d, t, notes, f0 = 1046) { notes.forEach((n, i) => { const f = f0 * Math.pow(2, n / 12) * (0.985 + Math.random() * 0.03); tone(d, t + i * 0.32, 0.6, 'sine', f, f, 0.07, 0.003); tone(d, t + i * 0.32, 0.4, 'sine', f * 3, f * 3, 0.02, 0.003); }); }
function radioTalk(d, t) { for (let i = 0; i < 8; i++) { const k = t + i * 0.17; noise(d, k, 0.12, 'bandpass', 1400 + Math.random() * 600, 3, 0.22); tone(d, k, 0.1, 'square', 180 + Math.random() * 120, 160, 0.03); } noise(d, t + 1.5, 0.4, 'bandpass', 2400, 0.6, 0.2); }
function runSteps(d, t) { for (let i = 0; i < 10; i++) noise(d, t + i * 0.16, 0.05, 'lowpass', 500, 1, 0.3); }
function chimes(d, t) { for (let i = 0; i < 6; i++) { const f = [1568, 1760, 2093, 2349, 2637][Math.floor(Math.random() * 5)]; tone(d, t + i * 0.25 + Math.random() * 0.1, 1.2, 'sine', f, f, 0.05, 0.003); } }
function clockTicks(d, t, n = 8, gap = 0.5) { for (let i = 0; i < n; i++) noise(d, t + i * gap, 0.015, 'highpass', 2500, 2, i % 2 ? 0.25 : 0.4); }
function glassTaps(d, t) { for (const k of [0, 0.25, 0.5, 1.4, 1.6, 1.8]) { noise(d, t + k, 0.02, 'bandpass', 3200, 8, 0.5); tone(d, t + k, 0.15, 'sine', 2600, 2500, 0.05, 0.002); } }
function sweep(d, t) { for (let i = 0; i < 5; i++) { const n = noise(d, t + i * 0.55, 0.4, 'bandpass', 1500, 1.2, 0.22, 0.15); n.f.frequency.linearRampToValueAtTime(3500, t + i * 0.55 + 0.4); } }
function warDrums(d, t) { [0, 0.5, 1, 1.25, 1.5, 2.25, 2.5].forEach((k) => { tone(d, t + k, 0.4, 'sine', 70, 38, 0.6); noise(d, t + k, 0.15, 'lowpass', 300, 1, 0.3); }); }
function moanChorus(d, t) { for (const [f, k] of [[92, 0], [110, 0.4], [82, 0.9]]) formant(d, t + k, 1.4, f, f * 0.8, [[420, 6, 1.3], [880, 8, 0.5]], 0.18, 0.4); }
function boneRattle(d, t) { for (let i = 0; i < 12; i++) noise(d, t + i * 0.05 + Math.random() * 0.03, 0.02, 'bandpass', 1900 + Math.random() * 800, 5, 0.4); const s = tone(d, t + 0.9, 0.5, 'triangle', 220, 200, 0.12, 0.002); vib(s, t + 0.9, 0.5, 30, 6); }
function treeCrack(d, t) { for (let i = 0; i < 5; i++) noise(d, t + i * 0.09, 0.05, 'bandpass', 600 + i * 200, 3, 0.5); noise(d, t + 0.5, 0.8, 'lowpass', 400, 0.7, 0.4, 0.05); rustle(d, t + 0.4, 1.2); }
function stutterBleeps(d, t) { for (let i = 0; i < 12; i++) tone(d, t + i * 0.06, 0.04, 'square', 2400 - i * 160, 2000 - i * 150, 0.05); }
function reverseChime(d, t) { for (const f of [523, 659, 784, 1046]) reversed(d, t, 1.6, 'bandpass', f, 30, 0.25); }
function candleOut(d, t) { reversed(d, t, 1.2, 'lowpass', 400, 1, 0.4); noise(d, t + 1.2, 0.25, 'bandpass', 900, 1, 0.3, 0.01); }
function leatherCreak(d, t) { for (let i = 0; i < 3; i++) creak(d, t + i * 0.5, 0.35); formant(d, t + 1.7, 0.6, 140, 110, [[600, 5, 1.2], [1200, 7, 0.5]], 0.15, 0.05); }
function slowHeart(d, t) { for (let i = 0; i < 4; i++) { tone(d, t + i * 0.9, 0.15, 'sine', 55, 40, 0.6); tone(d, t + i * 0.9 + 0.25, 0.15, 'sine', 50, 38, 0.45); } clicks(d, t + 3.6, 5, 0.09); }
function lullabyHum(d, t) { [0, 2, 4, 2, 0, -3].forEach((n, i) => formant(d, t + i * 0.45, 0.42, 220 * Math.pow(2, n / 12), 220 * Math.pow(2, n / 12), [[500, 8, 1.2], [1000, 10, 0.4]], 0.12, 0.05)); }
function farThuds(d, t) { for (let i = 0; i < 4; i++) thud(d, t + i * (0.9 - i * 0.15), 0.8); }
function hissBush(d, t) { rustle(d, t, 0.8); noise(d, t + 0.9, 0.5, 'highpass', 3500, 0.6, 0.15, 0.1); }
function chitter(d, t) { for (let i = 0; i < 24; i++) tone(d, t + i * 0.04, 0.025, 'sawtooth', 1100 + (i % 5) * 120, 900, 0.05); }
function copiedCluck(d, t) { for (let i = 0; i < 4; i++) { const a = tone(d, t + i * 0.4, 0.08, 'square', 760 - i * 90, 520 - i * 80, 0.07); vib(a, t + i * 0.4, 0.08, 40, 60); } }
function warpMoo(d, t) { const a = tone(d, t, 1.6, 'sawtooth', 120, 60, 0.12, 0.2); vib(a, t, 1.6, 4, 15); crunch(d, t + 1.4, 5, 0.3); }
const WARN = {
  fogwalker: (d, t) => { bellTone(d, t, 330); bellTone(d, t + 1.6, 294); bellTone(d, t + 3.2, 262); }, // 🔔 bells ringing far away
  paleCrawler: (d, t) => crunch(d, t, 7, 0.12), // a short burst of crunching in the dark (eating something... not you, yet)
  grinToon: (d, t) => musicBox(d, t, [0, 4, 7, 4, 0, -1, 0, 7], 880), // a warped music box
  mimic: (d, t) => { const a = tone(d, t, 1.6, 'sawtooth', 110, 55, 0.14, 0.2); vib(a, t, 1.6, 4, 12); }, // a moo that sinks lower and lower
  hollowDweller: (d, t) => whisperTalk(d, t, 2400, 8), // whispering high up
  knocker: (d, t) => { for (let i = 0; i < 5; i++) knockOnce(d, t + i * 0.16, 1); }, // a sudden fast knock-knock-knock
  antlerfiend: (d, t) => howlYelp(d, t, 300), // 🐺 a howl that ends in a yelp
  watcher: (d, t) => { clockTicks(d, t, 6, 0.4); tone(d, t, 2.4, 'sine', 44, 44, 0.2, 1); },
  hornedHowler: (d, t) => goatWarp(d, t, 520), // 🐐 goat bleats that warp
  staticTower: (d, t) => radioTalk(d, t),
  trailkeeper: (d, t) => { for (let i = 0; i < 24; i++) noise(d, t + i * 0.13, 0.05, 'bandpass', 1100, 3, 0.6); }, // running feet, all around you
  glitch: (d, t) => stutterBleeps(d, t),
  hanger: (d, t) => { creak(d, t, 1.2); chimes(d, t + 0.4); },
  listener: (d, t) => slowHeart(d, t),
  copycat: (d, t) => whisperTalk(d, t, 700, 10), // a murmured "conversation" of two voices
  unlit: (d, t) => candleOut(d, t), // a candle going out
  anomaly: (d, t) => reverseChime(d, t),
  windowWatcher: (d, t) => { glassTaps(d, t); glassTaps(d, t + 2.6); }, // tapping on glass... twice
  breathBehind: (d, t) => { for (let i = 0; i < 3; i++) { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 300; l.connect(d); noise(l, t + i * 1.1, 0.6, 'lowpass', 300, 0.7, 0.8, 0.3); noise(l, t + i * 1.1 + 0.6, 0.45, 'lowpass', 240, 0.7, 0.9, 0.1); } }, // slow, heavy, LOW breathing
  echoSkin: (d, t) => leatherCreak(d, t),
  parroted: (d, t) => copiedCluck(d, t),
  timberStalker: (d, t) => treeCrack(d, t),
  stoneLurker: (d, t) => farThuds(d, t),
  sweepingAngel: (d, t) => { for (let i = 0; i < 6; i++) { const n = noise(d, t + i * 0.8, 0.6, 'bandpass', 600, 1.5, 0.3, 0.2); n.f.frequency.linearRampToValueAtTime(1400, t + i * 0.8 + 0.6); } }, // a stone broom sweeping, slow and low
  rotwalker: (d, t) => moanChorus(d, t),
  bonebow: (d, t) => boneRattle(d, t),
  treeper: (d, t) => hissBush(d, t),
  thicketSpider: (d, t) => chitter(d, t),
  cinderWraith: (d, t) => { for (let i = 0; i < 8; i++) tone(d, t + i * 0.18, 0.15, 'triangle', 880 - i * 40, 860 - i * 40, 0.05, 0.05); noise(d, t, 1.6, 'bandpass', 2600, 1.5, 0.1, 0.4); }, // 🔥 rods ringing like chimes in a fire
  ashBrute: (d, t) => { for (let i = 0; i < 3; i++) thud(d, t + i * 0.7, 1); noise(d, t + 2.1, 0.8, 'lowpass', 350, 0.8, 0.3, 0.3); }, // three heavy steps, then crumbling ash
  magmaHopper: (d, t) => { for (let i = 0; i < 7; i++) tone(d, t + i * 0.22 + Math.random() * 0.05, 0.09, 'sine', 260 - i * 18, 110, 0.2); }, // bloop bloop bloop, lower and lower
  weeper: (d, t) => formant(d, t, 3.2, 300, 220, [[650, 6, 1.2, 420], [1100, 8, 0.5]], 0.22, 0.6), // a far-away wail
  charhog: (d, t) => { for (let i = 0; i < 4; i++) noise(d, t + i * 0.3, 0.15, 'bandpass', 420 + i * 30, 2, 0.35); tone(d, t + 1.3, 0.5, 'sawtooth', 200, 380, 0.1, 0.1); }, // snort snort snort... SQUEAL
  hollowBat: (d, t) => { for (let i = 0; i < 30; i++) noise(d, t + i * 0.05 + Math.random() * 0.02, 0.035, 'bandpass', 1400 + (i % 4) * 300, 3, 0.1); tone(d, t + 1.4, 0.6, 'sine', 5200, 3800, 0.05, 0.2); }, // 🦇 a cloud of wings, then one thin squeal
  bloodGiant: (d, t) => warDrums(d, t),
};
Object.assign(WARN, {
  toonHound: (d, t) => { const a = tone(d, t, 0.8, 'sine', 400, 1600, 0.12, 0.02); tone(d, t + 0.9, 0.6, 'sine', 1600, 300, 0.12, 0.02); for (let i = 0; i < 4; i++) tone(d, t + 1.7 + i * 0.14, 0.1, 'square', 700 - i * 60, 600, 0.07); void a; }, // a cartoon slide whistle + a laugh
  whistler: (d, t) => { [0, 4, 7, 12, 7, 4, 0].forEach((n, i) => { const f = 1200 * Math.pow(2, n / 12); const a = tone(d, t + i * 0.36, 0.34, 'sine', f, f * 0.99, 0.08, 0.04); vib(a, t + i * 0.36, 0.34, 6, 12); }); },
  harvester: (d, t) => { for (let i = 0; i < 4; i++) { const n = noise(d, t + i * 0.7, 0.45, 'bandpass', 2500, 6, 0.3, 0.05); n.f.frequency.linearRampToValueAtTime(5200, t + i * 0.7 + 0.45); } }, // a scythe being sharpened
  shroud: (d, t) => { for (const f of [98, 116, 131]) formant(d, t, 3.2, f, f * 0.97, [[350, 8, 1.4], [700, 10, 0.5]], 0.1, 1.2); }, // a low, wordless choir
  gargoyle: (d, t) => { noise(d, t, 1.6, 'lowpass', 500, 2, 0.4, 0.2); for (let i = 0; i < 3; i++) noise(d, t + 1.8 + i * 0.18, 0.12, 'bandpass', 300, 1, 0.5, 0.01); }, // stone grinding, then wing flaps
  ratMimic: (d, t) => { for (let i = 0; i < 14; i++) tone(d, t + i * 0.11 + Math.random() * 0.05, 0.05, 'sine', 3000 + Math.random() * 1500, 3600, 0.06, 0.003); crunch(d, t + 1.2, 6, 0.1); }, // squeaks + scratching
  maskStalker: (d, t) => { lullabyHum(d, t); for (let i = 0; i < 3; i++) noise(d, t + 3 + i * 0.3, 0.02, 'bandpass', 1300, 6, 0.5); }, // a hummed lullaby + tapping on a plastic mask
  theDark: (d, t) => { tone(d, t, 4, 'sine', 32, 30, 0.6, 2.5); for (let i = 0; i < 8; i++) { const k = t + 1 + i * Math.max(0.18, 0.6 - i * 0.06); tone(d, k, 0.12, 'sine', 58, 40, 0.5); } }, // a deep swell + a heartbeat speeding up
});
Object.assign(VOICES, {
  toonHound: { idle: V((d, t) => { for (let i = 0; i < 5; i++) tone(d, t + i * 0.12, 0.09, 'square', 820 - i * 40 + (i % 2) * 150, 700, 0.07); }), chase: V((d, t) => { for (let i = 0; i < 8; i++) tone(d, t + i * 0.09, 0.07, 'square', 900 + (i % 2) * 300, 800, 0.07); }), attack: V((d, t) => tone(d, t, 0.2, 'square', 400, 1400, 0.12)) },
  whistler: { idle: V((d, t) => { const a = tone(d, t, 1.2, 'sine', 1400, 1700, 0.1, 0.1); vib(a, t, 1.2, 5, 25); }), chase: V((d, t) => { const a = tone(d, t, 0.6, 'sine', 2000, 900, 0.1, 0.02); vib(a, t, 0.6, 9, 40); }), attack: V((d, t) => shriek(d, t, 1200, 2000, 0.4, 0.5)) },
  harvester: { idle: V((d, t) => { rustle(d, t, 1.4); }), chase: V((d, t) => { noise(d, t, 0.3, 'bandpass', 3000, 5, 0.3); noise(d, t + 0.4, 0.3, 'bandpass', 3400, 5, 0.3); }), attack: V((d, t) => { const n = noise(d, t, 0.25, 'bandpass', 2000, 4, 0.6, 0.01); n.f.frequency.linearRampToValueAtTime(6000, t + 0.25); }) },
  shroud: { idle: V((d, t) => formant(d, t, 2, 90, 85, [[320, 8, 1.4]], 0.12, 0.8)), chase: V((d, t) => reversed(d, t, 0.8, 'lowpass', 400, 1, 0.5)), attack: V((d, t) => shriek(d, t, 300, 900, 0.5, 0.8)), reveal: V((d, t) => { reversed(d, t, 0.6, 'bandpass', 900, 2, 0.6); shriek(d, t + 0.6, 400, 1100, 0.6, 0.8); }) },
  gargoyle: { idle: V((d, t) => noise(d, t, 0.8, 'lowpass', 400, 2, 0.3, 0.2)), chase: V((d, t) => { for (let i = 0; i < 4; i++) noise(d, t + i * 0.15, 0.1, 'bandpass', 280, 1, 0.5, 0.01); }), attack: V((d, t) => shriek(d, t, 500, 1200, 0.4, 0.7)), reveal: V((d, t) => { noise(d, t, 0.6, 'lowpass', 600, 1, 0.6); shriek(d, t + 0.5, 600, 1400, 0.6, 0.7); }) },
  ratMimic: { idle: V((d, t) => { for (let i = 0; i < 4; i++) tone(d, t + i * 0.15, 0.06, 'sine', 3400, 3800, 0.06, 0.003); }), chase: V((d, t) => { for (let i = 0; i < 8; i++) tone(d, t + i * 0.08, 0.05, 'sine', 2600 + i * 100, 3000, 0.07, 0.003); }), attack: V((d, t) => shriek(d, t, 1600, 2600, 0.3, 0.7)), reveal: V((d, t) => { tone(d, t, 0.6, 'sine', 3800, 300, 0.15, 0.01); shriek(d, t + 0.5, 300, 1200, 0.8, 0.8); }) },
  maskStalker: { idle: V((d, t) => lullabyHum(d, t)), chase: V((d, t) => { for (let i = 0; i < 4; i++) noise(d, t + i * 0.2, 0.02, 'bandpass', 1300, 6, 0.5); }), attack: V((d, t) => { formant(d, t, 0.4, 260, 520, [[900, 4, 1.4], [2400, 6, 0.6]], 0.35, 0.01); }) },
  theDark: { idle: V((d, t) => tone(d, t, 2, 'sine', 36, 34, 0.5, 1)), chase: V((d, t) => reversed(d, t, 1.2, 'lowpass', 200, 1, 0.7)), attack: V((d, t) => { tone(d, t, 0.6, 'sine', 60, 30, 0.7); noise(d, t, 0.5, 'lowpass', 300, 1, 0.5); }) },
});
// ---------- 😱 v26: 7 more monsters (all synthesized, our own sounds) ----------
function ironBell(d, t, f, peak = 0.14, dur = 3) { for (const [m, k, l] of [[1, 1, 1], [2.32, 0.55, 0.7], [3.9, 0.35, 0.5], [5.2, 0.2, 0.35]]) tone(d, t, dur * l, 'sine', f * m, f * m * 0.996, peak * k, 0.003); noise(d, t, 0.04, 'bandpass', f * 6, 4, peak * 1.6); } // an old cracked iron bell: harsh, inharmonic
function inkDrip(d, t, n = 6) { for (let i = 0; i < n; i++) { const k = t + i * (0.32 + Math.random() * 0.4), f = 700 + Math.random() * 500; tone(d, k, 0.07, 'sine', f, f * 0.35, 0.16, 0.002); } }
function woodClack(d, t, n, gap, accel = 1) { let k = t, g = gap; for (let i = 0; i < n; i++) { noise(d, k, 0.03, 'bandpass', 950 + (i % 3) * 180, 6, 0.42); tone(d, k, 0.04, 'triangle', 320 + (i % 2) * 60, 220, 0.06); k += g; g *= accel; } }
function teethGrind(d, t, dur) { for (let i = 0; i < dur / 0.09; i++) noise(d, t + i * 0.09, 0.06, 'bandpass', 1700 + (i % 4) * 260, 7, 0.22); }
function fingerTaps(d, t, n, gap = 0.07) { for (let i = 0; i < n; i++) { const k = t + i * gap * (0.6 + Math.random() * 0.8); noise(d, k, 0.012, 'bandpass', 2200 + Math.random() * 900, 5, 0.32); noise(d, k + 0.004, 0.01, 'lowpass', 600, 1, 0.15); } }
function rasp(d, t, dur, f = 75) { formant(d, t, dur, f, f * 0.85, [[480, 4, 1.3], [1300, 6, 0.5]], 0.16, dur * 0.4); noise(d, t, dur, 'bandpass', 1100, 1.2, 0.12, dur * 0.3); }
function bleat(d, t, f, dur = 1.1) { const a = formant(d, t, dur, f, f * 0.82, [[620, 6, 1.3, 520], [1500, 8, 0.5]], 0.2, 0.06); void a; const b = tone(d, t, dur, 'sawtooth', f * 1.01, f * 0.8, 0.03, 0.06); vib(b, t, dur, 7, f * 0.06); }
function hooves(d, t, n, gap) { for (let i = 0; i < n; i++) { const k = t + i * gap; tone(d, k, 0.18, 'sine', 95, 45, 0.55); noise(d, k, 0.06, 'bandpass', 500, 2, 0.4); } }
Object.assign(WARN, {
  bellmast: (d, t) => { [[98, 0], [87, 1.4], [116, 2.6]].forEach(([f, k]) => ironBell(d, t + k, f, 0.2, 3.2)); creak(d, t + 3.4, 0.8); }, // 🔔 three slow far-off bell tolls, then iron creaking
  smudgegrin: (d, t) => { inkDrip(d, t, 7); const a = tone(d, t + 2.4, 0.9, 'sawtooth', 180, 620, 0.05, 0.1); vib(a, t + 2.4, 0.9, 9, 30); }, // 💧 dripping... then a rubbery STRETCH
  stiltskull: (d, t) => { woodClack(d, t, 22, 0.2, 0.93); creak(d, t + 2.6, 0.6); }, // 🕷️ clack-clack of many wooden legs, getting faster
  grinningReed: (d, t) => { rustle(d, t, 1.6); formant(d, t + 1.4, 1.6, 120, 118, [[300, 10, 1.4], [800, 12, 0.3]], 0.12, 0.6); teethGrind(d, t + 3.1, 0.6); }, // 🟢 grass rustling, a low smiling "mmmm", teeth grinding
  manyhand: (d, t) => { fingerTaps(d, t, 40, 0.07); fingerTaps(d, t + 1.2, 30, 0.04); }, // 🦂 lots of fingers tapping on stone, faster and faster
  redStilt: (d, t) => { crackClicks(d, t, 5); rasp(d, t + 0.7, 2.2, 70); }, // 😈 knuckles cracking, then a long low rasp
  stiltRam: (d, t) => { hooves(d, t, 3, 0.55); bleat(d, t + 1.9, 260, 1.8); }, // 🐐 three heavy hoof stamps and a long warped bleat
});
Object.assign(VOICES, {
  bellmast: { idle: V((d, t) => { ironBell(d, t, 196, 0.12, 5); ironBell(d, t + 0.6, 233, 0.08, 4.4); creak(d, t + 0.9, 0.5); }), chase: V((d, t) => { for (let i = 0; i < 6; i++) ironBell(d, t + i * 0.26, [196, 233, 175, 262][i % 4], 0.1, 1.2); }), attack: V((d, t) => { ironBell(d, t, 131, 0.22, 2.2); scrape(d, t + 0.1, 0.6); }) },
  smudgegrin: { idle: V((d, t) => { for (let i = 0; i < 3; i++) { const k = t + i * 0.36, f = 1300 + (i % 3) * 260; tone(d, k, 0.08, 'sine', f, f * 0.4, 0.16, 0.002); } formant(d, t + 0.3, 0.8, 230, 200, [[700, 6, 1.2], [1500, 8, 0.6]], 0.07, 0.3); }), chase: V((d, t) => { for (let i = 0; i < 5; i++) formant(d, t + i * 0.17, 0.13, 260 - i * 12, 240, [[560, 5, 1.2], [1200, 7, 0.4]], 0.13, 0.01); inkDrip(d, t + 0.9, 3); }), attack: V((d, t) => { noise(d, t, 0.28, 'lowpass', 500, 1, 0.6, 0.01); tone(d, t, 0.22, 'sine', 300, 90, 0.2); }) },
  stiltskull: { idle: V((d, t) => { creak(d, t, 0.35); for (let i = 0; i < 3; i++) { noise(d, t + 0.15 + i * 0.1, 0.04, 'bandpass', 520, 5, 0.4); tone(d, t + 0.15 + i * 0.1, 0.06, 'triangle', 180, 120, 0.08); } }), chase: V((d, t) => woodClack(d, t, 14, 0.09)), attack: V((d, t) => { noise(d, t, 0.06, 'bandpass', 700, 3, 0.7); woodClack(d, t + 0.08, 2, 0.08); tone(d, t, 0.3, 'triangle', 160, 70, 0.15); }) },
  grinningReed: { idle: V((d, t) => { rustle(d, t, 0.9); teethGrind(d, t + 0.8, 0.5); }), chase: V((d, t) => { rustle(d, t, 0.6); for (let i = 0; i < 10; i++) noise(d, t + i * 0.06, 0.02, 'bandpass', 2400, 8, 0.3); }), attack: V((d, t) => { noise(d, t, 0.04, 'bandpass', 1900, 5, 0.8); noise(d, t + 0.05, 0.04, 'bandpass', 1500, 5, 0.6); }) },
  manyhand: { idle: V((d, t) => { for (let i = 0; i < 26; i++) { const k = t + i * 0.06 * (0.6 + Math.random() * 0.8); noise(d, k, 0.012, 'bandpass', 3000 + Math.random() * 1200, 5, 0.32); } }), chase: V((d, t) => { fingerTaps(d, t, 30, 0.03); chitter(d, t + 0.3); }), attack: V((d, t) => { noise(d, t, 0.25, 'highpass', 2800, 0.7, 0.3, 0.02); noise(d, t + 0.2, 0.05, 'bandpass', 900, 3, 0.6); }) },
  redStilt: { idle: V((d, t) => formant(d, t, 3.0, 62, 50, [[300, 4, 1.3], [640, 6, 0.4]], 0.2, 0.6)), chase: V((d, t) => { for (let i = 0; i < 8; i++) { const k = t + i * 0.14 + (i % 2) * 0.04; tone(d, k, 0.1, 'sine', 80, 50, 0.35); noise(d, k, 0.04, 'lowpass', 400, 1, 0.25); } rasp(d, t + 0.4, 0.6, 110); }), attack: V((d, t) => shriek(d, t, 700, 1500, 0.35, 0.8)) },
  stiltRam: { idle: V((d, t) => { bleat(d, t, 300, 1.0); bleat(d, t + 1.2, 262, 1.0); bleat(d, t + 2.3, 240, 0.7); }), chase: V((d, t) => { hooves(d, t, 8, 0.16); bleat(d, t + 0.2, 380, 0.6); }), attack: V((d, t) => { tone(d, t, 0.35, 'sine', 70, 35, 0.8); crunch(d, t, 5, 0.04); }) },
});
// ---------- 😱 v28: 4 more monsters (all synthesized, our own sounds) ----------
function jingle(d, t, n = 6, gap = 0.11, f = 2900, peak = 0.05, wob = 0) { for (let i = 0; i < n; i++) { const k = t + i * gap * (0.8 + Math.random() * 0.4), ff = f * (1 + (Math.random() - 0.5) * 0.06) * (1 - wob * i / n); for (const [m2, a] of [[1, 1], [1.51, 0.6], [2.33, 0.35]]) tone(d, k, 0.14, 'sine', ff * m2, ff * m2 * 0.995, peak * a, 0.002); noise(d, k, 0.03, 'highpass', 6500, 1, peak * 1.4); } } // little sleigh bells
function sniff(d, t, n = 3) { for (let i = 0; i < n; i++) noise(d, t + i * 0.16, 0.08, 'bandpass', 2400 + i * 200, 2.5, 0.22, 0.01); }
function chainDrag(d, t, dur = 1.6) { noise(d, t, dur, 'bandpass', 900, 1.2, 0.18, 0.2); for (let i = 0; i < dur / 0.09; i++) { const k = t + i * 0.09 + Math.random() * 0.04; tone(d, k, 0.06, 'square', 1900 + Math.random() * 900, 1500, 0.025, 0.002); noise(d, k, 0.02, 'bandpass', 3200, 6, 0.12); } }
function iceWind(d, t, dur = 2.4, f = 900) { const n = noise(d, t, dur, 'bandpass', f, 3, 0.2, dur * 0.4); n.f.frequency.setValueAtTime(f, t); n.f.frequency.linearRampToValueAtTime(f * 1.7, t + dur * 0.6); n.f.frequency.linearRampToValueAtTime(f * 0.8, t + dur); }
function glassCrack(d, t) { for (let i = 0; i < 6; i++) noise(d, t + i * 0.025 + Math.random() * 0.02, 0.02, 'highpass', 4500, 2, 0.4); tone(d, t, 0.6, 'sine', 3100, 2900, 0.05, 0.002); }
function squelch(d, t, n = 3) { for (let i = 0; i < n; i++) { const k = t + i * (0.18 + Math.random() * 0.1); const a = tone(d, k, 0.14, 'sine', 180 + Math.random() * 60, 90, 0.25, 0.01); void a; noise(d, k, 0.1, 'lowpass', 700, 2, 0.2); } }
function rubberStretch(d, t, dur = 1.2, f0 = 160, f1 = 520) { const a = tone(d, t, dur, 'sawtooth', f0, f1, 0.05, dur * 0.3); vib(a, t, dur, 11, 18); noise(d, t, dur, 'highpass', 4000, 0.7, 0.08, dur * 0.6); } // a balloon squeaking as it swells
Object.assign(WARN, {
  christmasHound: (d, t) => { jingle(d, t, 5, 0.32, 2700, 0.06, 0.25); sniff(d, t + 1.9, 4); growl(d, t + 2.8, 70, 1.1, 0.5); jingle(d, t + 3.4, 3, 0.4, 2400, 0.04, 0.3); }, // 🔔 a slow, sad jingle... sniffing... a low growl
  santaKrampus: (d, t) => { chainDrag(d, t, 1.8); jingle(d, t + 1.2, 6, 0.42, 1200, 0.07, 0.35); formant(d, t + 2.6, 2.2, 58, 46, [[350, 5, 1.3], [700, 7, 0.5]], 0.22, 0.5); hooves(d, t + 4.4, 3, 0.6); }, // ⛓️ chains dragging, heavy sleigh bells running down, a deep slow "hoooo", hooves
  deathGlobe: (d, t) => { musicBox(d, t, [0, 4, 7, 12, 7, 4, 0, -1, -5], 1318); iceWind(d, t + 0.5, 3, 700); glassCrack(d, t + 3.4); }, // 🔮 a music box running down, icy wind, glass cracking
  bloodExpander: (d, t) => { squelch(d, t, 4); rubberStretch(d, t + 1.2, 1.4); noise(d, t + 2.8, 1.2, 'highpass', 5000, 0.6, 0.1, 0.3); }, // 🩸 squelching, a rubbery stretch, a slow leaking hiss
});
Object.assign(VOICES, {
  christmasHound: { idle: V((d, t) => { sniff(d, t, 3); jingle(d, t + 0.6, 3, 0.18, 2900, 0.045); }), chase: V((d, t) => { for (let i = 0; i < 3; i++) { const a = tone(d, t + i * 0.28, 0.16, 'sawtooth', 420 - i * 30, 260, 0.12, 0.01); vib(a, t + i * 0.28, 0.16, 30, 40); noise(d, t + i * 0.28, 0.1, 'bandpass', 1200, 2, 0.2); } jingle(d, t, 10, 0.07, 3000, 0.05); }), attack: V((d, t) => { noise(d, t, 0.05, 'bandpass', 1800, 3, 0.7); tone(d, t, 0.1, 'triangle', 300, 120, 0.2); jingle(d, t + 0.02, 3, 0.04, 3100, 0.05); }) },
  santaKrampus: { idle: V((d, t) => { chainDrag(d, t, 1.0); formant(d, t + 0.3, 1.4, 52, 48, [[320, 5, 1.3], [640, 7, 0.4]], 0.16, 0.5); }), chase: V((d, t) => { hooves(d, t, 6, 0.32); jingle(d, t, 8, 0.2, 1300, 0.06); growl(d, t + 0.5, 60, 1.2, 0.6); }), attack: V((d, t) => { growl(d, t, 48, 0.9, 0.9); chainDrag(d, t + 0.1, 0.4); }) },
  deathGlobe: { idle: V((d, t) => { iceWind(d, t, 2, 800); for (const k of [0.4, 1.1]) tone(d, t + k, 1.4, 'sine', 2093 + k * 100, 2080, 0.04, 0.002); }), chase: V((d, t) => { iceWind(d, t, 1.4, 1300); glassCrack(d, t + 0.9); }), attack: V((d, t) => { glassCrack(d, t); noise(d, t, 0.4, 'lowpass', 500, 1, 0.5, 0.01); }) },
  bloodExpander: { idle: V((d, t) => squelch(d, t, 3)), chase: V((d, t) => rubberStretch(d, t, 0.55, 300, 700)), attack: V((d, t) => rubberStretch(d, t, 1.6, 140, 900)) },
});
// ---------- 😱 v39: 5 GIGANTIC monsters (all synthesized, our own sounds) ----------
function metalGroan(d, t, dur = 2, f = 52) { const g = distortion(); g.connect(d); fm(g, t, dur, f, f * 0.72, 0.5, 6, 0.26, dur * 0.3); noise(d, t, dur, 'bandpass', 320, 3, 0.12, dur * 0.4); }
function giantStep(d, t, n = 3, gap = 0.9, f = 46) { for (let i = 0; i < n; i++) { const k = t + i * gap; tone(d, k, 0.5, 'sine', f, f * 0.5, 0.7); noise(d, k, 0.3, 'lowpass', 220, 1, 0.45); } } // far-off giant footsteps: deep thuds
function gloveSqueak(d, t, n = 3) { for (let i = 0; i < n; i++) { const k = t + i * (0.22 + Math.random() * 0.12), a = tone(d, k, 0.14, 'sine', 1700 + Math.random() * 500, 2400, 0.06, 0.01); vib(a, k, 0.14, 40, 120); } }
function giggle(d, t, n = 7, f = 520) { for (let i = 0; i < n; i++) { const k = t + i * 0.13, ff = f * (1 + (i % 2) * 0.2 - i * 0.025); formant(d, k, 0.1, ff, ff * 0.92, [[900, 6, 1.2], [2200, 8, 0.4]], 0.12, 0.01); } }
function porcelainCrack(d, t) { for (let i = 0; i < 5; i++) noise(d, t + i * 0.03 + Math.random() * 0.02, 0.025, 'highpass', 3800, 2, 0.35); tone(d, t, 0.5, 'sine', 2300, 2250, 0.04, 0.002); }
function rockCrumble(d, t, dur = 1.2) { for (let i = 0; i < dur / 0.05; i++) { const k = t + i * 0.05 + Math.random() * 0.04; noise(d, k, 0.06, 'lowpass', 500 + Math.random() * 700, 1, 0.22 * (1 - i * 0.05 / dur)); } }
function brushSwish(d, t, dur = 0.6, peak = 0.16) { const n = noise(d, t, dur, 'bandpass', 900, 1.4, peak, dur * 0.5); n.f.frequency.setValueAtTime(700, t); n.f.frequency.linearRampToValueAtTime(2600, t + dur); }
function lowChoir(d, t, dur = 3, f = 98, peak = 0.12) { for (const [m, k] of [[1, 1], [1.5, 0.6], [2.01, 0.4]]) formant(d, t, dur, f * m, f * m * 0.98, [[420, 6, 1.2], [800, 8, 0.4]], peak * k, dur * 0.4); }
Object.assign(WARN, {
  mawSpinner: (d, t) => { giantStep(d, t, 3, 1.0); chainDrag(d, t + 0.4, 2.4); metalGroan(d, t + 2.8, 2.2, 48); ironBell(d, t + 4.6, 82, 0.12, 2.2); }, // ⚙️ huge footsteps, chains, a deep iron groan, a hollow clang from its chest
  mittMangler: (d, t) => { giantStep(d, t, 2, 0.8, 58); gloveSqueak(d, t + 1.4, 4); giggle(d, t + 2.6, 8, 470); porcelainCrack(d, t + 4.0); }, // 🧤 thuds, rubbery glove squeaks, a giggle from far up, porcelain cracking
  gravemaw: (d, t) => { rockCrumble(d, t, 1.6); crunch(d, t + 1.2, 8, 0.2); formant(d, t + 2.6, 2.4, 44, 36, [[300, 4, 1.3], [620, 6, 0.4]], 0.24, 0.8); giantStep(d, t + 4.4, 2, 0.7, 40); }, // 💀 rocks crumbling, bones grinding, a long hollow groan, slams
  crimsonHush: (d, t) => { const n = noise(d, t, 2.4, 'bandpass', 600, 1.5, 0.18, 0.4); n.f.frequency.linearRampToValueAtTime(180, t + 2.4); tone(d, t + 2.6, 2.6, 'sine', 38, 36, 0.35, 1.2); brushSwish(d, t + 4.6, 0.7, 0.12); }, // 🟥 the wind drops away... deep silence (a sub hum)... one soft brush stroke
  tallGrin: (d, t) => { lowChoir(d, t, 3.2, 82, 0.1); reversed(d, t + 2.6, 1.4, 'lowpass', 500, 1, 0.5); whisperTalk(d, t + 3.4, 520, 4); }, // 👤 a low wordless choir, a backwards swell, a whisper
});
Object.assign(VOICES, {
  mawSpinner: { idle: V((d, t) => { metalGroan(d, t, 1.6, 56); chainDrag(d, t + 0.4, 0.8); }), chase: V((d, t) => { giantStep(d, t, 3, 0.45, 50); chainDrag(d, t, 1.2); metalGroan(d, t + 0.5, 1.0, 70); }), attack: V((d, t) => { ironBell(d, t, 92, 0.2, 1.6); growl(d, t, 52, 1.0, 0.8); }), reveal: V((d, t) => { const g = distortion(); g.connect(d); fm(g, t, 1.6, 90, 45, 0.5, 9, 0.35, 0.05); ironBell(d, t + 0.1, 110, 0.14, 1.4); }) },
  mittMangler: { idle: V((d, t) => { giggle(d, t, 5, 500); gloveSqueak(d, t + 0.9, 2); }), chase: V((d, t) => { giggle(d, t, 9, 620); gloveSqueak(d, t + 0.2, 3); }), attack: V((d, t) => { noise(d, t, 0.25, 'lowpass', 600, 1, 0.6, 0.01); gloveSqueak(d, t + 0.05, 2); giggle(d, t + 0.3, 6, 700); }), reveal: V((d, t) => { giggle(d, t, 12, 560); porcelainCrack(d, t + 1.4); }) },
  gravemaw: { idle: V((d, t) => { crunch(d, t, 5, 0.22); formant(d, t + 0.6, 1.6, 46, 40, [[300, 4, 1.3], [620, 6, 0.4]], 0.18, 0.5); }), chase: V((d, t) => { giantStep(d, t, 4, 0.38, 42); rockCrumble(d, t + 0.2, 0.8); }), attack: V((d, t) => { crunch(d, t, 6, 0.05); fm(d, t, 1.2, 70, 40, 0.5, 7, 0.3, 0.05); }), reveal: V((d, t) => { rockCrumble(d, t, 0.9); formant(d, t + 0.3, 1.6, 60, 42, [[330, 4, 1.3], [700, 6, 0.5]], 0.32, 0.1); }) },
  crimsonHush: { idle: V((d, t) => brushSwish(d, t, 0.8, 0.07), { vol: 0.6 }), chase: V((d, t) => { brushSwish(d, t, 0.4, 0.1); brushSwish(d, t + 0.5, 0.4, 0.1); }, { vol: 0.7 }), attack: V((d, t) => { brushSwish(d, t, 0.25, 0.3); tone(d, t + 0.2, 0.5, 'sine', 50, 30, 0.5); }), reveal: V((d, t) => { tone(d, t, 1.6, 'sine', 40, 34, 0.4, 0.6); reversed(d, t + 0.8, 0.9, 'bandpass', 1200, 2, 0.4); }) },
  tallGrin: { idle: V((d, t) => lowChoir(d, t, 2, 87, 0.08)), chase: V((d, t) => { reversed(d, t, 0.8, 'lowpass', 400, 1, 0.5); lowChoir(d, t + 0.7, 1.2, 110, 0.1); }), attack: V((d, t) => shriek(d, t, 260, 700, 0.5, 0.7)), reveal: V((d, t) => { lowChoir(d, t, 1.6, 73, 0.16); shriek(d, t + 1.2, 300, 900, 0.5, 0.6); }) },
});
// ---------- 🎬 v43: 5 cartoon monsters (all synthesized, our own sounds — old-cartoon flavour, no recordings) ----------
function slideWhistle(d, t, f0, f1, dur = 0.6, peak = 0.1) { const a = tone(d, t, dur, 'sine', f0, f1, peak, 0.02); vib(a, t, dur, 6, 10); }
function boingS(d, t, f = 220, peak = 0.16) { const a = tone(d, t, 0.45, 'triangle', f, f * 0.55, peak, 0.004); vib(a, t, 0.45, 16, f * 0.12); }
function clipClops(d, t, n = 6, gap = 0.2, f = 900) { for (let i = 0; i < n; i++) { const k = t + i * gap + (i % 2) * gap * 0.35; noise(d, k, 0.03, 'bandpass', f + (i % 2) * 260, 7, 0.45); tone(d, k, 0.05, 'sine', 520 + (i % 2) * 140, 300, 0.12, 0.002); } } /* hollow woodblock hoofbeats */
function bray(d, t, f = 300, peak = 0.16) { for (let i = 0; i < 3; i++) { const hi = i % 2 === 0; formant(d, t + i * 0.42, 0.36, hi ? f * 1.6 : f * 0.7, hi ? f * 1.4 : f * 0.62, [[hi ? 900 : 500, 6, 1.3], [hi ? 2000 : 1100, 8, 0.5]], peak, 0.03); } }
function projectorWhirr(d, t, dur = 1.6, peak = 0.18) { noise(d, t, dur, 'bandpass', 1800, 2, peak * 0.4, 0.1); for (let i = 0; i < dur * 18; i++) noise(d, t + i / 18, 0.012, 'highpass', 3000, 1, peak); tone(d, t, dur, 'sine', 120, 118, peak * 0.25, 0.1); }
function recordCrackle(d, t, dur = 1.5) { for (let i = 0; i < dur * 14; i++) noise(d, t + Math.random() * dur, 0.006, 'highpass', 4500, 1, 0.25 + Math.random() * 0.2); }
function oldPiano(d, t, notes, f0 = 262, gap = 0.26, peak = 0.07) { notes.forEach((n, i) => { const f = f0 * Math.pow(2, n / 12) * (0.99 + Math.random() * 0.02); for (const k of [1, 1.006]) tone(d, t + i * gap, 0.5, 'triangle', f * k, f * k * 0.995, peak, 0.004); tone(d, t + i * gap, 0.3, 'sine', f * 2, f * 2, peak * 0.3, 0.003); }); }
function crinkle(d, t, dur = 0.8, n = 14) { for (let i = 0; i < n; i++) noise(d, t + Math.random() * dur, 0.02 + Math.random() * 0.03, 'bandpass', 2500 + Math.random() * 3000, 1.5, 0.22); }
function paperFlap(d, t, peak = 0.4) { noise(d, t, 0.08, 'lowpass', 1400, 0.8, peak, 0.002); noise(d, t + 0.05, 0.12, 'bandpass', 3200, 1, peak * 0.4, 0.004); }
function snip(d, t, n = 3) { for (let i = 0; i < n; i++) { const k = t + i * 0.45; noise(d, k, 0.03, 'highpass', 5000, 1, 0.35); noise(d, k + 0.07, 0.03, 'highpass', 4200, 1, 0.3); tone(d, k + 0.07, 0.03, 'square', 2400, 1800, 0.03); } }
function kazoo(d, t, notes, f0 = 392, gap = 0.3) { notes.forEach((n, i) => { const f = f0 * Math.pow(2, n / 12); formant(d, t + i * gap, gap * 0.9, f, f * 0.99, [[1100, 4, 1.2], [2600, 6, 0.6]], 0.09, 0.02, 'square'); }); }
function glug(d, t, n = 4, f = 140) { for (let i = 0; i < n; i++) { const k = t + i * (0.2 + Math.random() * 0.08); tone(d, k, 0.12, 'sine', f * (0.8 + Math.random() * 0.4), f * 2.2, 0.22, 0.01); noise(d, k, 0.08, 'lowpass', 500, 2, 0.15); } }
function nibScratch(d, t, dur = 1.2) { for (let i = 0; i < dur * 9; i++) { const n = noise(d, t + i / 9, 0.08, 'bandpass', 3500, 4, 0.12, 0.01); n.f.frequency.linearRampToValueAtTime(5200, t + i / 9 + 0.08); } }
function dripPlink(d, t, n = 5) { for (let i = 0; i < n; i++) { const k = t + i * (0.5 + Math.random() * 0.3), f = 900 + Math.random() * 400; tone(d, k, 0.1, 'sine', f, f * 1.8, 0.12, 0.002); } }
function ratchet(d, t, n = 6, gap = 0.12) { for (let i = 0; i < n; i++) { noise(d, t + i * gap, 0.015, 'bandpass', 1500, 6, 0.4); tone(d, t + i * gap, 0.02, 'square', 700, 500, 0.04); } }
function balloonSqueak(d, t, dur = 0.5, f0 = 700, f1 = 1300) { const a = tone(d, t, dur, 'sawtooth', f0, f1, 0.05, 0.02); vib(a, t, dur, 28, 80); noise(d, t, dur, 'bandpass', 2400, 3, 0.06, 0.02); }
const TWISTLE_TUNE = [0, 7, 5, 4, 2, 4, 0, -5, -1, 2, 0]; /* our own little tune */
function warpedJingle(d, t, slow = 0) { TWISTLE_TUNE.forEach((n, i) => { const k = i / TWISTLE_TUNE.length, stretch = 1 + slow * k * 1.6, tt = t + i * 0.24 * (1 + slow * k), drop = 1 - slow * k * 0.12, f = 784 * Math.pow(2, n / 12) * drop * (0.99 + Math.random() * 0.02); for (const det of [1, 1.012]) tone(d, tt, 0.42 * stretch, 'triangle', f * det, f * det * (1 - 0.02 * slow), 0.06, 0.003); tone(d, tt, 0.3, 'sine', f * 2.02, f * 2, 0.025, 0.003); }); }
Object.assign(WARN, {
  clipClop: (d, t) => { clipClops(d, t, 10, 0.22, 800); bray(d, t + 2.4, 260, 0.14); slideWhistle(d, t + 3.8, 300, 1400, 0.9, 0.07); }, // 🐴 far-off woodblock hoofbeats, a warped bray, a slide whistle going UP
  matinee: (d, t) => { projectorWhirr(d, t, 4, 0.12); recordCrackle(d, t, 4); oldPiano(d, t + 0.4, [0, 4, 7, 12, 11, 7, 4, 2, 0], 262, 0.32, 0.06); }, // 🎟️ a film projector rattling, crackle, an old out-of-tune piano intro
  paperPete: (d, t) => { crinkle(d, t, 1.2); snip(d, t + 1.1, 3); kazoo(d, t + 2.7, [0, 2, 4, 0, 7], 330, 0.28); }, // 📄 paper crinkling, scissors snipping, a thin kazoo tune
  inkpot: (d, t) => { dripPlink(d, t, 4); glug(d, t + 2, 5, 110); nibScratch(d, t + 3.4, 1.2); }, // 🖋️ drips into a bottle, a deep glug-glug, a pen nib scratching
  twistle: (d, t) => { warpedJingle(d, t, 0.9); balloonSqueak(d, t + 3.4, 0.5, 600, 1100); }, // 🎈 its warped wind-up tune, running down at the end, then a balloon squeak
});
Object.assign(VOICES, {
  clipClop: { idle: V((d, t) => { bray(d, t, 300, 0.15); clipClops(d, t + 1.3, 9, 0.18, 760); }), chase: V((d, t) => { clipClops(d, t, 6, 0.14, 1000); boingS(d, t + 0.5, 240, 0.1); }), attack: V((d, t) => { formant(d, t, 0.5, 700, 380, [[1000, 5, 1.3], [2300, 7, 0.5]], 0.22, 0.01); clipClops(d, t + 0.4, 2, 0.1, 700); }), reveal: V((d, t) => { slideWhistle(d, t, 260, 1500, 0.9, 0.12); boingS(d, t + 0.95, 180, 0.14); }) },
  matinee: { idle: V((d, t) => { projectorWhirr(d, t, 2.6, 0.08); oldPiano(d, t + 0.3, [0, 4, 7, 4], 196, 0.4, 0.08); }), chase: V((d, t) => { projectorWhirr(d, t, 0.8, 0.2); recordCrackle(d, t, 0.8); }), attack: V((d, t) => { noise(d, t, 0.06, 'lowpass', 3000, 0.7, 0.8, 0.002); for (let i = 0; i < 4; i++) formant(d, t + 0.15 + i * 0.17, 0.12, 220 - i * 12, 200 - i * 12, [[800, 6, 1.2], [1800, 8, 0.4]], 0.14, 0.01); }), reveal: V((d, t) => { recordCrackle(d, t, 0.6); oldPiano(d, t + 0.1, [12, 11, 10, 9], 262, 0.14, 0.07); }) },
  paperPete: { idle: V((d, t) => { crinkle(d, t, 0.7, 10); paperFlap(d, t + 0.1, 0.5); paperFlap(d, t + 0.35, 0.5); paperFlap(d, t + 0.6, 0.45); }), chase: V((d, t) => { for (let i = 0; i < 5; i++) paperFlap(d, t + i * 0.16, 0.3); }), attack: V((d, t) => { const n = noise(d, t, 0.35, 'bandpass', 1800, 1.2, 0.5, 0.01); n.f.frequency.linearRampToValueAtTime(4800, t + 0.35); }), reveal: V((d, t) => { paperFlap(d, t, 0.6); kazoo(d, t + 0.15, [7, 5, 7], 440, 0.12); }) },
  inkpot: { idle: V((d, t) => { glug(d, t, 3, 150); glug(d, t + 1.0, 2, 120); }), chase: V((d, t) => { squelch(d, t, 4); dripPlink(d, t + 0.2, 2); }), attack: V((d, t) => { noise(d, t, 0.18, 'lowpass', 900, 1, 0.7, 0.005); glug(d, t + 0.1, 2, 90); }), reveal: V((d, t) => { glug(d, t, 2, 120); formant(d, t + 0.4, 0.6, 160, 300, [[600, 5, 1.2], [1300, 7, 0.5]], 0.14, 0.02); }) },
  twistle: { idle: V((d, t) => warpedJingle(d, t, 0)), chase: V((d, t) => { ratchet(d, t, 8, 0.15); balloonSqueak(d, t + 1.3, 0.4, 900, 500); }), attack: V((d, t) => { balloonSqueak(d, t, 0.25, 800, 1600); noise(d, t + 0.25, 0.05, 'lowpass', 2500, 0.8, 0.5, 0.002); }), reveal: V((d, t) => { ratchet(d, t, 3, 0.08); warpedJingle(d, t + 0.3, 0); }) },
});
// ---------- 🎬 v52: Mister Puddlebill + The Understudy (synthesized, our own sounds) ----------
/* a nasal, warbly cartoon-duck honk (not a recording): a buzzy saw through two "nose" formants, pitch dropping */
function duckHonk(d, t, f = 420, peak = 0.16, dur = 0.22) { const a = formant(d, t, dur, f * 1.08, f * 0.82, [[1050, 7, 1.5], [2500, 9, 0.7]], peak, 0.012); vib({ o: a }, t, dur, 24, f * 0.06); noise(d, t, dur * 0.6, 'bandpass', 1600, 3, peak * 0.25, 0.01); }
/* the HONK-LAUGH: hah-hah-hah-HAAA, each one lower, with a wobble */
function honkLaugh(d, t, f = 460, peak = 0.17) { for (let i = 0; i < 5; i++) duckHonk(d, t + i * 0.2, f * (1 - i * 0.07), peak * (i === 4 ? 1.2 : 0.9), i === 4 ? 0.55 : 0.15); }
function splishSteps(d, t, n = 6, gap = 0.36) { for (let i = 0; i < n; i++) { const k = t + i * gap; noise(d, k, 0.09, 'bandpass', 900 + (i % 2) * 300, 2, 0.32, 0.004); tone(d, k + 0.02, 0.1, 'sine', 260, 120, 0.1, 0.004); noise(d, k + 0.05, 0.12, 'highpass', 3000, 1, 0.1, 0.01); } }
function woodCreak(d, t, dur = 0.7, f = 110, peak = 0.12) { const a = tone(d, t, dur, 'sawtooth', f, f * 1.35, peak * 0.5, 0.05); vib(a, t, dur, 9, f * 0.12); noise(d, t, dur, 'bandpass', 520, 9, peak, 0.05); }
function mannequinClack(d, t, f = 700, peak = 0.4) { noise(d, t, 0.025, 'bandpass', f, 6, peak, 0.001); tone(d, t, 0.06, 'sine', f * 0.6, f * 0.4, 0.12, 0.001); }
function mirrorRing(d, t, peak = 0.05, dur = 1.6) { for (const [f, k] of [[1760, 1], [2637, 0.6], [3951, 0.35], [5274, 0.2]]) tone(d, t, dur, 'sine', f, f * 0.998, peak * k, 0.004); }
/* your footsteps... echoed back a moment too late */
function echoSteps(d, t, n = 5, gap = 0.5) { for (let i = 0; i < n; i++) { mannequinClack(d, t + i * gap, 380, 0.3); mannequinClack(d, t + i * gap + 0.26, 360, 0.14); } }
Object.assign(WARN, {
  puddlebill: (d, t) => { splishSteps(d, t, 7, 0.38); dripPlink(d, t + 0.4, 4); honkLaugh(d, t + 3.1, 400, 0.1); }, /*  🦆 wet webbed footsteps, a dripping umbrella, a far-off honk-laugh */
  understudy: (d, t) => { echoSteps(d, t, 5, 0.5); woodCreak(d, t + 2.7, 0.9, 95, 0.1); mirrorRing(d, t + 3.5, 0.045, 1.8); }, /*  🪞 footsteps echoed a beat too late, a wooden creak, a glassy ring */
});
Object.assign(VOICES, {
  puddlebill: { idle: V((d, t) => { splishSteps(d, t, 3, 0.34); duckHonk(d, t + 1.1, 360, 0.12, 0.3); }), chase: V((d, t) => { splishSteps(d, t, 6, 0.18); duckHonk(d, t + 0.4, 480, 0.13, 0.16); }), attack: V((d, t) => { noise(d, t, 0.05, 'bandpass', 1400, 2, 0.6, 0.002); duckHonk(d, t + 0.05, 560, 0.18, 0.18); }), reveal: V((d, t) => honkLaugh(d, t, 470, 0.2), { reverb: 0.5 }) },
  understudy: { idle: V((d, t) => { woodCreak(d, t, 0.8, 100, 0.1); mirrorRing(d, t + 0.6, 0.03, 1.4); }), chase: V((d, t) => { for (let i = 0; i < 6; i++) mannequinClack(d, t + i * 0.13, 600 + (i % 2) * 120, 0.35); }), attack: V((d, t) => { mannequinClack(d, t, 500, 0.6); noise(d, t + 0.04, 0.2, 'lowpass', 1200, 1, 0.4, 0.01); }), reveal: V((d, t) => { glassCrack(d, t); glassCrack(d, t + 0.12); for (const f of [98, 104, 147]) tone(d, t + 0.3, 1.4, 'sawtooth', f, f * 0.97, 0.05, 0.05); }, { reverb: 0.4 }) },
});
for (const [id, fn] of Object.entries(WARN)) { VOICES[id] = { ...(VOICES[id] || {}), warn: V(fn, { reverb: 0.35 }) }; }
export const WARN_IDS = Object.keys(WARN);
export const WARN_KIT = { bellTone, howlYelp, goatWarp, whisperTalk, crunch, musicBox, radioTalk, runSteps, chimes, clockTicks, glassTaps, sweep, lullabyHum, reverseChime };

// ---------- 🌍 v13: Wild World biome ambience (crossfaded as you walk) ----------
const amb = { key: null, bed: null, filt: null, gain: null, nextT: 0 };
const AMB = {
  plains: { f: 700, q: 0.4, g: 0.05, type: 'lowpass' }, forest: { f: 1200, q: 0.5, g: 0.04, type: 'bandpass' }, pale: { f: 1400, q: 0.5, g: 0.04, type: 'bandpass' },
  dark: { f: 220, q: 0.8, g: 0.07, type: 'lowpass' }, desert: { f: 900, q: 1.5, g: 0.06, type: 'bandpass' }, snowy: { f: 600, q: 4, g: 0.08, type: 'bandpass' },
  swamp: { f: 400, q: 0.6, g: 0.05, type: 'lowpass' }, ocean: { f: 500, q: 0.4, g: 0.1, type: 'lowpass' }, beach: { f: 600, q: 0.4, g: 0.09, type: 'lowpass' },
  mountains: { f: 2600, q: 2.5, g: 0.06, type: 'bandpass' }, cave: { f: 160, q: 0.6, g: 0.06, type: 'lowpass' },
  lush: { f: 1000, q: 0.8, g: 0.035, type: 'bandpass' }, // 🌿 v19 Lush Caves: soft, airy
};
function ambienceEvent(key, night) {
  const d = out({ pos: randomAround(), vol: 0.6 }), t = now();
  if (key === 'lush') { const notes = [784, 880, 1047, 1175, 1319, 1568]; for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) { const e = out({ pos: randomAround(), vol: 0.22, echo: 0.5 }); const f = notes[Math.floor(Math.random() * notes.length)]; tone(e, t + i * 0.35, 0.9, 'sine', f, f, 0.07, 0.01); } if (Math.random() < 0.5) tone(d, t + 0.2, 0.06, 'sine', 1400, 700, 0.1, 0.002); return; } // 🎐 soft chimes + a drip
  if (key === 'cave') { tone(d, t, 0.08, 'sine', 1800 + Math.random() * 600, 900, 0.12, 0.002); const e = out({ pos: randomAround(), vol: 0.3, echo: 0.6 }); tone(e, t + 0.05, 0.06, 'sine', 1500, 800, 0.08, 0.002); }
  else if ((key === 'plains' || key === 'forest' || key === 'pale') && !night) { for (let i = 0; i < 3 + Math.floor(Math.random() * 4); i++) tone(d, t + i * 0.12, 0.08, 'sine', 2600 + Math.random() * 1400, 3200 + Math.random() * 800, 0.05, 0.005); }
  else if ((key === 'forest' || key === 'pale' || key === 'dark') && night) { formant(d, t, 0.5, 330, 300, [[380, 8, 1.4]], 0.1, 0.05); formant(d, t + 0.7, 0.8, 330, 290, [[380, 8, 1.4]], 0.1, 0.05); } // 🦉
  else if (key === 'swamp') { if (Math.random() < 0.6) { for (let i = 0; i < 3; i++) { const a = tone(d, t + i * 0.22, 0.15, 'square', 180, 140, 0.05, 0.01); vib(a, t + i * 0.22, 0.15, 30, 20); } } else for (let i = 0; i < 4; i++) tone(d, t + i * 0.1, 0.05, 'sine', 300 + Math.random() * 300, 900, 0.05, 0.002); } // 🐸 frogs + bubbles
  else if (key === 'ocean' || key === 'beach') { const n = noise(d, t, 3, 'lowpass', 600, 0.5, 0.25, 1.4); n.f.frequency.linearRampToValueAtTime(1400, t + 1.5); } // 🌊 a wave
  else if (key === 'snowy') { const n = noise(d, t, 3, 'bandpass', 500, 6, 0.2, 1.2); n.f.frequency.linearRampToValueAtTime(1300, t + 3); } // howling wind
  else if (key === 'desert') { noise(d, t, 2.5, 'bandpass', 1100, 1.2, 0.18, 1); }
  else if (key === 'mountains') { const n = noise(d, t, 2.5, 'bandpass', 2400, 8, 0.15, 1); n.f.frequency.linearRampToValueAtTime(3400, t + 2.5); }
  else if (key === 'dark') { tone(d, t, 4, 'sine', 55, 52, 0.15, 1.5); tone(d, t, 4, 'sine', 58.5, 55, 0.12, 1.5); }
}
function setAmbience(key, night) {
  if (!ctx) return;
  if (!amb.bed) {
    amb.bed = ctx.createBufferSource(); amb.bed.buffer = noiseBuf; amb.bed.loop = true;
    amb.filt = ctx.createBiquadFilter(); amb.gain = ctx.createGain(); amb.gain.gain.value = 0;
    amb.bed.connect(amb.filt); amb.filt.connect(amb.gain); amb.gain.connect(musicBus); amb.bed.start();
  }
  const A = AMB[key];
  const t = now();
  if (key !== amb.key) {
    amb.key = key;
    amb.gain.gain.setTargetAtTime(A ? A.g : 0, t, 1.2); // crossfade
    if (A) { amb.filt.type = A.type; amb.filt.frequency.setTargetAtTime(A.f, t, 1.0); amb.filt.Q.setTargetAtTime(A.q, t, 1.0); }
  }
  if (A && t > amb.nextT) { amb.nextT = t + 1.5 + Math.random() * 4; ambienceEvent(key, night); }
}

const MAT = { stone: [900, 1.2], dirt: [420, 0.8], wood: [650, 2.5], sand: [2200, 0.5], glass: [3500, 6], leaf: [1800, 0.6], ice: [2800, 3] };

const MONSTER_SFX = new Set(['knock', 'scream', 'growl', 'howl', 'giggle', 'whisper', 'skitter', 'breath', 'reveal', 'lunge', 'climb', 'twitch', 'stomp', 'smash', 'treeRip', 'treeCrash', 'shove', 'shoveWind', 'whoosh', 'glassShatter', 'listen', 'glitch', 'pound', 'crumble', 'vanish', 'twig']);
const SFX = {
  // ---- v11 ----
  twitch: (o) => { const t = now(); crackClicks(out(o), t, 3 + Math.floor(Math.random() * 3)); },
  stomp: (o) => { const t = now(); const dst = out(o); tone(dst, t, 0.5, 'sine', 48, 26, 0.8); noise(dst, t, 0.35, 'lowpass', 220, 1, 0.5); },
  glassShatter: (o) => { const t = now(); const dst = out(o); noise(dst, t, 0.25, 'highpass', 2600, 0.8, 0.6); for (let i = 0; i < 9; i++) { const k = 0.03 + i * 0.045 + Math.random() * 0.04; noise(dst, t + k, 0.03, 'bandpass', 3000 + Math.random() * 3000, 9, 0.35); tone(dst, t + k, 0.18, 'sine', 2200 + Math.random() * 2400, 2000 + Math.random() * 2000, 0.05, 0.002); } }, /* 🪟 v49C the Window Watcher's arms smash a pane */
  smash: (o) => { const t = now(); const dst = out(o); noise(dst, t, 0.3, 'lowpass', 1200, 1, 0.7); tone(dst, t, 0.2, 'sine', 110, 50, 0.5); },
  whoosh: (o) => { const t = now(); noise(out(o), t, 0.7, 'bandpass', 500, 0.7, 0.4, 0.2); },
  treeRip: (o) => { const t = now(); const dst = out(o); creak(dst, t, 0.5); noise(dst, t + 0.3, 0.6, 'lowpass', 700, 0.8, 0.6); rustle(dst, t, 1.0); },
  treeCrash: (o) => { const t = now(); const dst = out(o); noise(dst, t, 0.5, 'lowpass', 900, 0.8, 0.8); tone(dst, t, 0.4, 'sine', 90, 40, 0.6); rustle(dst, t, 0.6); },
  shoveWind: (o) => { const t = now(); noise(out(o), t, 0.35, 'bandpass', 300, 0.8, 0.35, 0.2); },
  shove: (o) => { const t = now(); const dst = out(o); noise(dst, t, 0.2, 'lowpass', 500, 1, 0.8); tone(dst, t, 0.25, 'sine', 120, 50, 0.6); },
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
  /* 🔩 v47 Reinforcer: a quick rivet-gun rattle, then a solid clunk + a bright little ping when the block is locked */
  rivet: (o) => { const t = now(); const dst = out(o); for (let i = 0; i < 4; i++) { noise(dst, t + i * 0.055, 0.025, 'bandpass', 2600 + i * 150, 5, 0.25); tone(dst, t + i * 0.055, 0.02, 'square', 900, 600, 0.05); } },
  rivetDone: (o) => { const t = now(); const dst = out(o); noise(dst, t, 0.09, 'lowpass', 700, 2, 0.5); tone(dst, t, 0.12, 'sine', 160, 90, 0.35); tone(dst, t + 0.07, 0.35, 'triangle', 1568, 1568, 0.07, 0.003); tone(dst, t + 0.07, 0.3, 'sine', 2350, 2350, 0.03, 0.003); },
  zap: (o) => { const t = now(); const dst = out(o); noise(dst, t, 0.18, 'highpass', 3000, 1, 0.5); tone(dst, t, 0.15, 'sawtooth', 1200, 300, 0.12); },
  laserAlarm: () => { const t = now(); for (let i = 0; i < 3; i++) { tone(sfxBus, t + i * 0.22, 0.13, 'square', 1900, 1900, 0.32); tone(sfxBus, t + i * 0.22, 0.13, 'square', 2850, 2850, 0.12); } }, // 🚨 three LOUD sharp beeps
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
  spinUp: (o) => { const t = now(), d = (o && o.dur) || 1.1; const a = tone(sfxBus, t, d + 0.1, 'sawtooth', 70, 420, 0.07, 0.05); vib(a, t, d, 30, 8); noise(sfxBus, t, d, 'bandpass', 900, 2, 0.12, 0.1); }, // 🌀 v27 rotary barrels winding up
  spinDown: () => { const t = now(); tone(sfxBus, t, 0.9, 'sawtooth', 420, 60, 0.06, 0.05); noise(sfxBus, t, 0.8, 'bandpass', 700, 2, 0.08, 0.05); },
  dash: () => { const t = now(); noise(sfxBus, t, 0.35, 'bandpass', 1800, 0.8, 0.35, 0.02); tone(sfxBus, t, 0.3, 'sine', 900, 200, 0.12, 0.02); }, // 👻 v27 Phantom dash
  shoot: (o) => {
    const t = now();
    const P = {
      pistol: [1800, 0.5, 120, 0.12], revolver: [1100, 0.8, 80, 0.22], smg: [2200, 0.45, 140, 0.09],
      rifle: [1500, 0.6, 95, 0.14], shotgun: [800, 0.9, 60, 0.3], sniper: [1000, 1, 55, 0.45],
      pdw: [2100, 0.5, 130, 0.09], wildcat: [1100, 0.8, 70, 0.25], serviceHandgun: [1900, 0.5, 125, 0.11], heavy45: [1200, 0.75, 75, 0.2], tacShotgun: [850, 0.9, 60, 0.28], bullpupSniper: [1000, 1, 55, 0.42], battleRifle: [1100, 0.9, 70, 0.28], revolverCarbine: [1050, 0.85, 75, 0.26], silentSmg: [2100, 0.45, 140, 0.09], heavyRifle: [600, 1.1, 40, 0.6], drumShotgun: [800, 0.9, 60, 0.26], carbine: [1600, 0.6, 95, 0.13], autoPistol: [2300, 0.45, 145, 0.08], slugGun: [750, 1, 55, 0.34], heavyMG: [700, 1.1, 45, 0.3], compactSniper: [1050, 1, 60, 0.4], holoRifle: [1500, 0.6, 95, 0.13], compactSmg: [2250, 0.45, 140, 0.085], modernBullpup: [1550, 0.6, 98, 0.13], tacticalRifle: [1000, 1, 58, 0.4], minigun: [1700, 0.42, 110, 0.06], handCannon: [900, 1, 60, 0.32],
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
  // 🧊🦇 v14 sounds
  bearHum: (o) => { const t = now(); tone(out(o), t, 0.7, 'sawtooth', 95, 80, 0.12, 0.15); tone(out(o), t + 0.05, 0.6, 'triangle', 190, 160, 0.06, 0.1); },
  squeak: (o) => { const t = now(); tone(out(o), t, 0.12, 'sine', 1400, 2000, 0.07); tone(out(o), t + 0.16, 0.1, 'sine', 1650, 2300, 0.05); }, // 🦎 axolotl
  yip: (o) => { const t = now(); tone(out(o), t, 0.08, 'triangle', 900, 1300, 0.09); tone(out(o), t + 0.12, 0.08, 'triangle', 950, 1400, 0.08); },
  honk: (o) => { const t = now(); tone(out(o), t, 0.18, 'square', 520, 470, 0.06, 0.02); tone(out(o), t + 0.22, 0.14, 'square', 560, 500, 0.05, 0.02); },
  batSqueak: (o) => { const t = now(); for (let i = 0; i < 3; i++) tone(out(o), t + i * 0.06, 0.04, 'sine', 3200 + Math.random() * 800, 2600, 0.035); },
  stoneCrack: (o) => { const t = now(); for (let i = 0; i < 5; i++) tone(out(o), t + i * 0.05, 0.03, 'square', 180 + Math.random() * 120, 90, 0.08); },
  drip: (o) => { const t = now(); tone(out(o), t, 0.09, 'sine', 1400, 700, 0.06); },
  mendDone: () => { const t = now(); [392, 523, 659, 784, 1046].forEach((f, i) => tone(sfxBus, t + i * 0.07, 0.45, 'sine', f, f * 1.003, 0.12)); tone(sfxBus, t + 0.4, 0.8, 'triangle', 1568, 1568, 0.05); }, /* 🪄 v50 Worldmender finished: a soft rising sparkle */
  levelUp: () => { const t = now(); [523, 659, 784, 1046].forEach((f, i) => tone(sfxBus, t + i * 0.09, 0.3, 'triangle', f, f, 0.15)); },
  death: () => { const t = now(); tone(sfxBus, t, 1.5, 'sawtooth', 300, 40, 0.25, 0.02); noise(sfxBus, t, 1.2, 'lowpass', 600, 1, 0.3); },
};

// ---------- 🎵 mood music / ambience ----------
const mood = { cur: null, nodes: [], timer: 0 };
// ───── 🎶 v49B the Listener's record (see audio.playRecord) ─────
const RECORD = {
  beat: 0.86, tune: -32, // seconds per beat (12/8: 3 triplets a beat) · whole record tuned flat (cents)
  chords: [[48, [60, 64, 67]], [45, [57, 60, 64]], [41, [56, 60, 65]], [43, [55, 59, 62, 65]], [48, [60, 64, 67, 72]]], // C · Am · Fm · G7 · C
  melody: [[76, 3], [74, 1], [72, 2], [67, 3], [69, 2], [67, 1], [76, 3], [76, 1], [74, 2], [72, 6], [68, 3], [72, 1], [77, 2], [75, 3], [72, 3], [74, 2], [71, 1], [67, 3], [77, 3], [74, 3], [72, 9]], // [midi, triplets]
};
let recordNow = null;
const mhz = (n) => 440 * Math.pow(2, (n - 69) / 12);
function oldRecord(follow, vol) {
  if (recordNow && recordNow.playing()) return recordNow; // one record at a time
  const t0 = ctx.currentTime + 0.05, B = RECORD.beat, tr = B / 3, bars = RECORD.chords.length, end = t0 + bars * B * 4 + 0.6;
  // the 3D source that follows the monster
  const p = ctx.createPanner();
  p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 4; p.maxDistance = 80; p.rolloffFactor = 1.0;
  const place = () => { const q = follow.pos, y = (q.y || 0) + 2.6; if (p.positionX) { p.positionX.setTargetAtTime(q.x, ctx.currentTime, 0.05); p.positionY.setTargetAtTime(y, ctx.currentTime, 0.05); p.positionZ.setTargetAtTime(q.z, ctx.currentTime, 0.05); } else p.setPosition(q.x, y, q.z); };
  place();
  const outG = ctx.createGain(); outG.gain.setValueAtTime(0.0001, t0); outG.gain.exponentialRampToValueAtTime(0.8 * vol, t0 + 0.6);
  outG.gain.setValueAtTime(0.8 * vol, end - 2.4); outG.gain.linearRampToValueAtTime(0.0001, end);
  // a thin old-radio / gramophone sound: cut the lows and the highs, a little honky middle
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 240;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 0.9;
  const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 1100; pk.gain.value = 5; pk.Q.value = 1.2;
  const mix = ctx.createGain();
  mix.connect(hp); hp.connect(pk); pk.connect(lp); lp.connect(outG); outG.connect(p); p.connect(monsterBus);
  if (reverbIn) { const r = ctx.createGain(); r.gain.value = 0.35; lp.connect(r); r.connect(reverbIn); }
  // pitch wobble shared by every note: slow "wow", fast "flutter", and the wind-down at the end
  const wow = ctx.createOscillator(), wowG = ctx.createGain(); wow.frequency.value = 0.55; wowG.gain.value = 24; wow.connect(wowG);
  const flu = ctx.createOscillator(), fluG = ctx.createGain(); flu.frequency.value = 6.5; fluG.gain.value = 6; flu.connect(fluG);
  const sag = ctx.createConstantSource(); sag.offset.setValueAtTime(RECORD.tune, t0); sag.offset.setValueAtTime(RECORD.tune, end - 3.2); sag.offset.linearRampToValueAtTime(RECORD.tune - 900, end);
  for (const o of [wow, flu, sag]) { o.start(t0); o.stop(end + 0.1); }
  const warble = (o) => { wowG.connect(o.detune); fluG.connect(o.detune); sag.connect(o.detune); return o; };
  const note = (type, f, t, dur, peak, a = 0.01, detune = 0) => { const n = tone(mix, t, dur, type, f, f, peak, a); n.o.detune.value = detune; warble(n.o); return n; };
  RECORD.chords.forEach(([bass, ch], bar) => {
    const tb = t0 + bar * B * 4, last = bar === bars - 1;
    // walking bass on beats 1 + 3 (root, then fifth)
    for (const [k, n] of [[0, bass], [2, bass + 7]]) { if (last && k) continue; note('sine', mhz(n), tb + k * B, B * 1.6, 0.34, 0.01); note('triangle', mhz(n + 12), tb + k * B, B * 0.5, 0.06, 0.005); }
    // soft piano triplets (the slow-ballad pulse); one key is out of tune
    for (let i = 0; i < (last ? 3 : 12); i++) {
      const acc = i % 3 === 0 ? 1 : 0.6, t = tb + i * tr;
      ch.forEach((n, j) => { note('triangle', mhz(n), t, last ? B * 3 : tr * 0.9, 0.045 * acc, 0.004, j === 1 ? 22 : 0); note('sine', mhz(n + 12), t, tr * 0.5, 0.012 * acc, 0.003); });
    }
  });
  // the melody: a wobbly "musical saw" that slides from note to note
  let tm = t0, prev = null;
  for (const [n, len] of RECORD.melody) {
    const f = mhz(n), dur = len * tr, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(prev || f, tm); o.frequency.exponentialRampToValueAtTime(f, tm + Math.min(0.12, dur * 0.3));
    const vibO = ctx.createOscillator(), vibG = ctx.createGain(); vibO.frequency.value = 5.2; vibG.gain.value = f * 0.012; vibO.connect(vibG); vibG.connect(o.frequency);
    warble(o);
    g.gain.setValueAtTime(0.0001, tm); g.gain.exponentialRampToValueAtTime(0.16, tm + 0.08); g.gain.setValueAtTime(0.16, tm + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, tm + dur + 0.05);
    const o2 = ctx.createOscillator(), g2 = ctx.createGain(); o2.type = 'triangle'; o2.frequency.value = f * 2.003; warble(o2); g2.gain.value = 0.18; o2.connect(g2); g2.connect(g); // a little "reedy" overtone
    o.connect(g); g.connect(mix);
    for (const x of [o, vibO, o2]) { x.start(tm); x.stop(tm + dur + 0.1); }
    prev = f; tm += dur;
  }
  // crackle + hiss of the worn-out record (bright, so it goes around the radio filter)
  const hiss = noise(lp, t0, end - t0, 'bandpass', 3200, 0.6, 0.018, 0.4);
  void hiss;
  for (let i = 0; i < (end - t0) * 9; i++) { const k = t0 + Math.random() * (end - t0); noise(outG, k, 0.004 + Math.random() * 0.006, 'highpass', 3500 + Math.random() * 2500, 1, 0.12 + Math.random() * 0.18); }
  for (let k = t0 + 1.8; k < end; k += 1.8) noise(outG, k, 0.012, 'lowpass', 900, 1, 0.22); // the needle bumping over a scratch every turn
  let stopped = false;
  const timer = setInterval(() => {
    if (!ctx || ctx.currentTime > end + 0.2) { clearInterval(timer); return; }
    if (!follow.alive) { h.stop(); return; }
    place();
  }, 100);
  const h = {
    end,
    playing: () => !stopped && ctx.currentTime < end - 2.4,
    stop(fade = 1) {
      if (stopped) return; stopped = true; clearInterval(timer);
      const n = ctx.currentTime; outG.gain.cancelScheduledValues(n); outG.gain.setValueAtTime(Math.max(0.0001, outG.gain.value), n); outG.gain.linearRampToValueAtTime(0.0001, n + fade);
      setTimeout(() => { try { outG.disconnect(); } catch { /* gone */ } }, fade * 1000 + 100);
    },
  };
  recordNow = h;
  return h;
}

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

// 🎬 v43 cartoon monster sound effects (hints use MONSTERS[id].sound as an effect name)
for (const n of ['boing', 'projector', 'paper', 'slosh', 'jingle', 'windKey']) MONSTER_SFX.add(n);
/* 🎬 v52 */
for (const n of ['puddleHonk', 'mirrorChime', 'mirrorMend']) MONSTER_SFX.add(n);
Object.assign(SFX, {
  puddleHonk: (o) => { const t = now(); duckHonk(out(o), t, 430, 0.14, 0.26); },
  mirrorChime: (o) => { const t = now(); mirrorRing(out(o), t, 0.05, 1.4); },
  mirrorMend: (o) => { const t = now(); const d = out(o); for (let i = 0; i < 5; i++) tone(d, t + i * 0.07, 0.25, 'sine', 2200 + i * 380, 2300 + i * 380, 0.035, 0.01); mirrorRing(d, t + 0.4, 0.04, 1.0); },
});
Object.assign(SFX, {
  boing: (o) => { const t = now(); boingS(out(o), t, 200 + Math.random() * 60, 0.15); },
  projector: (o) => { const t = now(); const d = out(o); projectorWhirr(d, t, 0.5, 0.14); noise(d, t + 0.18, 0.05, 'lowpass', 1200, 1, 0.3, 0.003); },
  paper: (o) => { const t = now(); paperFlap(out(o), t, 0.45); },
  slosh: (o) => { const t = now(); const d = out(o); squelch(d, t, 2); glug(d, t + 0.1, 1, 130); },
  jingle: (o) => { const t = now(); warpedJingle(out(o), t, 0.6); },
  windKey: (o) => { const t = now(); ratchet(out(o), t, 2, 0.09); },
});

// ⚡ v54c S-tier class power sounds (classPowers.js / powersV54.js). Each one is layered: a body, a sparkle and a tail in the reverb.
function pwrBus(wetAmt = 0.45, vol = 1) { const g = ctx.createGain(); g.gain.value = vol; g.connect(sfxBus); if (reverbIn) { const r = ctx.createGain(); r.gain.value = wetAmt; g.connect(r); r.connect(reverbIn); } return g; }
function glassTings(d, t, n, lo = 2400, hi = 6200, peak = 0.05) { for (let i = 0; i < n; i++) { const f = lo * Math.pow(hi / lo, Math.random()); tone(d, t + Math.random() * 0.18, 0.18 + Math.random() * 0.35, 'sine', f, f * 0.99, peak * (0.5 + Math.random() * 0.5), 0.002); } }
Object.assign(SFX, {
  /* ⚡ Stormcaller: crackling charge that rises, then a crack of thunder + long rolling rumble */
  stormCharge: () => { const t = now(), d = pwrBus(0.3); for (let i = 0; i < 26; i++) { const k = t + (i / 26) ** 0.7 * 0.6; noise(d, k, 0.012 + Math.random() * 0.02, 'highpass', 2600 + Math.random() * 4000, 1.5, 0.12 + i * 0.012); } tone(d, t, 0.62, 'sawtooth', 70, 420, 0.05, 0.3); noise(d, t, 0.62, 'bandpass', 1800, 3, 0.12, 0.5); },
  thunder: (o = {}) => { const t = now(), v = o.vol ?? 1, d = pwrBus(0.8, v); const x = distortion(); x.connect(d); noise(x, t, 0.16, 'highpass', 1400, 0.7, 0.9, 0.001); noise(d, t, 0.09, 'bandpass', 5200, 1, 0.5, 0.001); tone(x, t, 0.3, 'square', 110, 40, 0.35, 0.002); noise(d, t + 0.05, 2.6, 'lowpass', 220, 0.8, 0.75, 0.25); noise(d, t + 0.5, 2.0, 'lowpass', 140, 1, 0.55, 0.5); tone(d, t, 2.2, 'sine', 46, 28, 0.55, 0.08); noise(d, t + 1.1, 1.6, 'lowpass', 110, 1, 0.35, 0.6); },
  arcZap: (o = {}) => { const t = now(), d = out(o); noise(d, t, 0.1, 'highpass', 3500, 1, 0.35, 0.001); tone(d, t, 0.1, 'sawtooth', 1600, 240, 0.07, 0.002); for (let i = 0; i < 4; i++) noise(d, t + 0.03 + i * 0.025, 0.012, 'highpass', 5000, 2, 0.25); },
  /* 🛡️ Bulwark: a humming energy wall powering up, zing when something hits it, crystal shatter at the end */
  shieldUp: () => { const t = now(), d = pwrBus(0.55); tone(d, t, 0.5, 'sine', 160, 640, 0.18, 0.08); tone(d, t, 0.5, 'triangle', 240, 960, 0.06, 0.1); noise(d, t, 0.45, 'bandpass', 900, 0.8, 0.22, 0.2); bellTone(d, t + 0.42, 1318, 0.08); bellTone(d, t + 0.5, 1976, 0.05); const h = tone(d, t + 0.4, 1.2, 'sawtooth', 110, 110, 0.03, 0.2); vib(h, t + 0.4, 1.2, 7, 4); },
  shieldHit: (o = {}) => { const t = now(), d = out(o); tone(d, t, 0.22, 'sine', 900, 380, 0.14, 0.002); tone(d, t, 0.3, 'triangle', 1800, 1700, 0.04, 0.002); noise(d, t, 0.12, 'bandpass', 2400, 2, 0.18, 0.001); },
  shieldBash: () => { const t = now(), d = pwrBus(0.5); tone(d, t, 0.35, 'sine', 180, 60, 0.5, 0.004); noise(d, t, 0.25, 'lowpass', 900, 1, 0.5, 0.002); tone(d, t, 0.4, 'sine', 700, 1400, 0.06, 0.01); },
  shatter: (o = {}) => { const t = now(), d = o.pos ? out(o) : pwrBus(0.6); glassTings(d, t, 22, 2000, 7000, 0.07); noise(d, t, 0.35, 'highpass', 3000, 0.8, 0.35, 0.002); noise(d, t, 0.2, 'bandpass', 1200, 1, 0.2, 0.002); tone(d, t, 0.6, 'sine', 520, 260, 0.08, 0.004); },
  /* 🐺 Beastmaster: an echoing spirit howl, and a snappy bite */
  spiritHowl: () => { const t = now(), d = pwrBus(0.9); howlYelp(d, t + 0.15, 360); howlYelp(d, t + 0.25, 540); noise(d, t, 0.6, 'bandpass', 1400, 0.7, 0.2, 0.3); glassTings(d, t, 8, 1600, 3600, 0.03); },
  wolfBite: (o = {}) => { const t = now(), d = out(o); noise(d, t, 0.05, 'bandpass', 1800, 2, 0.55, 0.001); tone(d, t, 0.08, 'square', 240, 90, 0.12, 0.002); const g = tone(d, t + 0.02, 0.35, 'sawtooth', 120, 85, 0.06, 0.03); vib(g, t, 0.35, 24, 20); },
  spiritFade: () => { const t = now(), d = pwrBus(0.8); glassTings(d, t, 10, 1200, 3200, 0.04); noise(d, t, 0.8, 'bandpass', 2400, 1, 0.1, 0.4); },
  /* 🕰️ Chronist: time bends: a whoosh that drops in pitch, a deep bell and a tick-tock that slows right down */
  timeStop: () => { const t = now(), d = pwrBus(0.9); tone(d, t, 1.0, 'sawtooth', 1400, 60, 0.05, 0.02); noise(d, t, 0.9, 'bandpass', 700, 0.8, 0.25, 0.05); bellTone(d, t + 0.05, 196, 0.22); bellTone(d, t + 0.05, 294, 0.1); let k = t + 0.5; for (let i = 0; i < 8; i++) { noise(d, k, 0.02, 'highpass', 2200, 2, i % 2 ? 0.22 : 0.34); tone(d, k, 0.05, 'sine', i % 2 ? 1300 : 1700, 1200, 0.03); k += 0.28 + i * 0.09; } tone(d, t, 2.2, 'sine', 55, 52, 0.3, 0.1); },
  timeResume: () => { const t = now(), d = pwrBus(0.6); tone(d, t, 0.5, 'sawtooth', 90, 900, 0.035, 0.2); bellTone(d, t + 0.3, 392, 0.08); },
  /* 🧪 Alchemist: cork pop + whoosh, then glass shatter with a bubbling splash */
  potionThrow: () => { const t = now(), d = pwrBus(0.3); tone(d, t, 0.06, 'sine', 900, 300, 0.25, 0.002); noise(d, t, 0.04, 'bandpass', 2000, 2, 0.3, 0.001); noise(d, t + 0.05, 0.4, 'bandpass', 1100, 0.9, 0.15, 0.15); },
  potionSmash: (o = {}) => { const t = now(), d = o.pos ? out(o) : pwrBus(0.5); glassTings(d, t, 14, 2600, 6600, 0.06); noise(d, t, 0.25, 'highpass', 2500, 0.8, 0.3, 0.002); noise(d, t + 0.02, 0.5, 'lowpass', 900, 1, 0.35, 0.02); grains(d, t + 0.1, 0.9, 20, 260, 1100, 0.04, 'sine', 0.06); },
  brewUp: () => { const t = now(), d = pwrBus(0.6); grains(d, t, 0.8, 18, 300, 900, 0.05, 'sine', 0.07); tone(d, t + 0.1, 0.7, 'triangle', 330, 990, 0.06, 0.2); bellTone(d, t + 0.6, 1046, 0.06); bellTone(d, t + 0.7, 1568, 0.04); },
  /* 🧭 Pathfinder: a sonar ping that echoes outwards, then little chimes as things are found */
  sonarPing: () => { const t = now(), d = pwrBus(0.7); for (let i = 0; i < 4; i++) { tone(d, t + i * 0.32, 1.0, 'sine', 1240, 1180, 0.16 * Math.pow(0.55, i), 0.004); tone(d, t + i * 0.32, 0.6, 'sine', 2480, 2400, 0.03 * Math.pow(0.55, i), 0.004); } tone(d, t, 1.1, 'sine', 90, 260, 0.2, 0.1); noise(d, t, 0.8, 'bandpass', 600, 0.7, 0.12, 0.3); },
  revealChime: (o = {}) => { const t = now(), d = pwrBus(0.6, 0.8); bellTone(d, t, o.f || 1568, 0.05); },
  /* 👻 Phantom / 🔦 Watchman extras */
  phantomWhoosh: () => { const t = now(), d = pwrBus(0.8); noise(d, t, 0.5, 'bandpass', 900, 0.6, 0.35, 0.05); tone(d, t, 0.6, 'sine', 700, 140, 0.1, 0.03); reversed(d, t + 0.35, 0.5, 'bandpass', 2400, 4, 0.12); },
  beamOn: () => { const t = now(), d = pwrBus(0.2); noise(d, t, 0.03, 'bandpass', 2600, 3, 0.3, 0.001); tone(d, t, 0.25, 'sine', 420, 880, 0.06, 0.02); },
  blastPop: (o = {}) => { const t = now(), d = out(o); tone(d, t, 0.2, 'sine', 160, 50, 0.3, 0.002); noise(d, t, 0.15, 'lowpass', 1500, 1, 0.3, 0.001); },
});
