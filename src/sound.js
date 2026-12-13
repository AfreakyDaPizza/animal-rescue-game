// 聲效同背景音樂：全部用 Web Audio 即場合成（唔使聲音檔）
// play('borrow') 出聲效；setMusicMood('hub') 轉音樂；撳 N 開／關全部聲
// 🎵 背景音樂 v2（Issue #25，小朋友 2026-11-29：「舊首歌 soo annoying」）：每個地方一首歌、轉地方慢慢 crossfade、
//    Music Volume／Music 開關（My Stats → Settings，存喺 localStorage）、12 月 Hub 播聖誕歌（Jingle Bells、Deck the Halls，公共領域）

let ctx = null;
let master = null;
let sfxGain = null;
let musicGain = null; // 背景音樂總音量（Music Volume × 暫停／靜音）
let musicIn = null; // 所有歌經呢度 → 壓縮器 → musicGain
let reverbIn = null; // 殘響（令啲音柔和啲、遠啲）
let musicBus = null; // 而家排緊音嗰首歌自己嘅 gain（crossfade 用；恐怖音樂嘅樂器直接用佢）
let musicPaused = false; // 睇片嗰陣暫停背景音樂
const MASTER_VOLUME = 0.9;
const MUSIC_BASE = 0.5; // Music Volume 100% 時有幾大聲
let muted = false;
let musicVolume = 0.6; // 0–1，玩家揀
let musicMuted = false;
try {
  muted = localStorage.getItem('animal-rescue-muted') === '1';
  const v = parseFloat(localStorage.getItem('animal-rescue-music-volume'));
  if (v >= 0 && v <= 1) musicVolume = v;
  musicMuted = localStorage.getItem('animal-rescue-music-muted') === '1';
} catch {
  // 冇 localStorage 都照玩
}
const musicTarget = () => (musicPaused || musicMuted ? 0 : MUSIC_BASE * musicVolume ** 1.6); // ** 1.6：拉桿感覺平均啲（細聲嗰頭幼細啲）

function ensure() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER_VOLUME;
    master.connect(ctx.destination);
    sfxGain = ctx.createGain();
    sfxGain.gain.value = 1.6; // 聲效大聲啲（之前太細聲）
    sfxGain.connect(master);
    musicGain = ctx.createGain();
    musicGain.gain.value = musicTarget();
    musicGain.connect(master);
    const comp = ctx.createDynamicsCompressor(); // 每首歌差唔多大聲、唔會突然好嘈
    comp.threshold.value = -20;
    comp.knee.value = 12;
    comp.ratio.value = 3;
    comp.attack.value = 0.02;
    comp.release.value = 0.3;
    comp.connect(musicGain);
    musicIn = ctx.createGain();
    musicIn.connect(comp);
    reverbIn = makeReverb();
    reverbIn.connect(comp);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

// 一個音：頻率 freq，由 start 開始響 dur 秒；slide = 尾段滑去幾多倍頻率
function tone(freq, start, dur, { type = 'sine', vol = 0.3, slide = 1, out = null } = {}) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slide !== 1) osc.frequency.exponentialRampToValueAtTime(freq * slide, start + dur);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain).connect(out || sfxGain);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

// 一嚿雜音（腳步、撞嘢、風聲）
function noise(start, dur, { vol = 0.2, freq = 1000, q = 1, type = 'lowpass' } = {}) {
  const length = Math.ceil(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(sfxGain);
  src.start(start);
}

// 幾個音一個跟一個（琶音）
const arp = (t, notes, gap, opts) => notes.forEach((f, i) => tone(f, t + i * gap, gap * 2.5, opts));

const SOUNDS = {
  click: (t) => tone(900, t, 0.05, { type: 'square', vol: 0.06 }),
  step: (t) => noise(t, 0.07, { vol: 0.12, freq: 400 }),
  blip: (t) => tone(660, t, 0.08, { type: 'triangle', vol: 0.1, slide: 1.5 }),
  borrow: (t) => arp(t, [523, 659, 784, 1047], 0.07, { type: 'triangle', vol: 0.22 }),
  rescue: (t) => {
    arp(t, [523, 659, 784], 0.1, { type: 'square', vol: 0.12 });
    tone(1047, t + 0.3, 0.6, { type: 'square', vol: 0.15 });
    tone(784, t + 0.3, 0.6, { type: 'triangle', vol: 0.15 });
  },
  coin: (t) => {
    tone(988, t, 0.08, { type: 'square', vol: 0.1 });
    tone(1319, t + 0.08, 0.3, { type: 'square', vol: 0.1 });
  },
  upgrade: (t) => arp(t, [392, 523, 659, 784, 1047, 1319], 0.06, { type: 'triangle', vol: 0.2 }),
  tierUp: (t) => {
    arp(t, [523, 659, 784, 1047, 1319, 1568, 2093], 0.07, { type: 'sine', vol: 0.22 });
    noise(t + 0.4, 0.8, { vol: 0.08, freq: 6000, type: 'highpass' }); // 閃閃聲
  },
  pop: (t) => tone(300, t, 0.15, { type: 'sine', vol: 0.3, slide: 3 }),
  ding: (t) => {
    tone(1568, t, 0.8, { vol: 0.15 });
    tone(2093, t + 0.12, 0.8, { vol: 0.12 });
  },
  right: (t) => {
    tone(784, t, 0.12, { type: 'triangle', vol: 0.25 });
    tone(1175, t + 0.12, 0.35, { type: 'triangle', vol: 0.25 });
  },
  wrong: (t) => {
    tone(220, t, 0.25, { type: 'sawtooth', vol: 0.15, slide: 0.8 });
    tone(165, t + 0.25, 0.4, { type: 'sawtooth', vol: 0.15, slide: 0.8 });
  },
  hit: (t) => {
    noise(t, 0.3, { vol: 0.35, freq: 600 });
    tone(150, t, 0.3, { type: 'square', vol: 0.15, slide: 0.5 });
  },
  alarm: (t) => {
    for (let i = 0; i < 3; i++) {
      tone(700, t + i * 0.3, 0.15, { type: 'square', vol: 0.1, slide: 1.3 });
      tone(900, t + i * 0.3 + 0.15, 0.15, { type: 'square', vol: 0.1, slide: 0.8 });
    }
  },
  boing: (t) => tone(180, t, 0.5, { type: 'sine', vol: 0.3, slide: 4 }),
  night: (t) => {
    tone(98, t, 2.5, { type: 'sine', vol: 0.3 });
    tone(147, t, 2.5, { type: 'sine', vol: 0.15 });
  },
  day: (t) => arp(t, [523, 784, 1047, 1568], 0.12, { type: 'sine', vol: 0.18 }),
  magic: (t) => {
    for (let i = 0; i < 10; i++) tone(1000 + Math.random() * 2000, t + i * 0.06, 0.3, { vol: 0.07 });
    arp(t + 0.6, [659, 831, 988, 1319], 0.1, { type: 'triangle', vol: 0.18 });
  },
  // 🎃 Halloween：行雷、鬼魂笑聲
  thunder: (t) => {
    noise(t, 0.15, { vol: 0.55, freq: 2200 });
    noise(t + 0.1, 2.6, { vol: 0.5, freq: 220 });
    tone(38, t + 0.05, 2.4, { type: 'sine', vol: 0.4, slide: 0.7 });
  },
  spooky: (t) => {
    tone(330, t, 1.2, { type: 'sine', vol: 0.12, slide: 0.6 });
    tone(415, t + 0.25, 1.4, { type: 'sine', vol: 0.1, slide: 0.55 });
  },
  rumble: (t) => {
    noise(t, 2.2, { vol: 0.45, freq: 140 });
    tone(45, t, 2.2, { type: 'sine', vol: 0.35, slide: 0.8 });
  },
  ring: (t) => {
    for (let i = 0; i < 4; i++) tone(i % 2 ? 1180 : 940, t + i * 0.12, 0.1, { type: 'square', vol: 0.06 });
    for (let i = 0; i < 4; i++) tone(i % 2 ? 1180 : 940, t + 0.8 + i * 0.12, 0.1, { type: 'square', vol: 0.06 });
  },
  engine: (t) => {
    noise(t, 3, { vol: 0.25, freq: 220 });
    tone(70, t, 3, { type: 'sawtooth', vol: 0.06, slide: 1.4 });
  },
  type: (t) => tone(1500 + Math.random() * 300, t, 0.03, { type: 'square', vol: 0.04 }),
  // 打鼓（Eternal 出現）：越打越快越大聲，最尾一下鑔
  drumroll: (t) => {
    for (let i = 0; i < 28; i++) noise(t + i * 0.055, 0.05, { vol: 0.08 + i * 0.008, freq: 250 + i * 6 });
    noise(t + 1.6, 0.9, { vol: 0.35, freq: 6000, q: 0.5, type: 'highpass' });
    tone(110, t + 1.6, 0.5, { type: 'triangle', vol: 0.3, slide: 0.6 });
  },
  // 水晶聲：高音叮叮
  crystal: (t) => {
    [1568, 2093, 2637, 3136, 2637, 3520].forEach((f, i) => tone(f, t + i * 0.08, 0.6, { type: 'sine', vol: 0.09 }));
    tone(4186, t + 0.5, 1.2, { type: 'sine', vol: 0.05 });
  },
  swoosh: (t) => noise(t, 0.25, { vol: 0.2, freq: 1500, q: 0.7, type: 'bandpass' }),
  // 敲玻璃（第一隻寵物出世動畫）：叩叩
  knock: (t) => {
    tone(1250, t, 0.07, { type: 'triangle', vol: 0.28, slide: 0.6 });
    noise(t, 0.05, { vol: 0.25, freq: 2600, q: 1.2, type: 'bandpass' });
    tone(1150, t + 0.13, 0.07, { type: 'triangle', vol: 0.24, slide: 0.6 });
    noise(t + 0.13, 0.05, { vol: 0.22, freq: 2400, q: 1.2, type: 'bandpass' });
  },
  // Issue #2：實驗室 Boss 戰
  boom: (t) => {
    noise(t, 0.7, { vol: 0.5, freq: 350 });
    tone(90, t, 0.6, { type: 'sine', vol: 0.4, slide: 0.4 });
  },
  slam: (t) => {
    noise(t, 0.45, { vol: 0.55, freq: 220 });
    tone(70, t, 0.45, { type: 'square', vol: 0.18, slide: 0.5 });
  },
  roar: (t) => {
    tone(130, t, 1.1, { type: 'sawtooth', vol: 0.16, slide: 0.6 });
    tone(97, t + 0.05, 1.1, { type: 'sawtooth', vol: 0.12, slide: 0.65 });
    noise(t, 0.9, { vol: 0.2, freq: 600 });
  },
  yawn: (t) => tone(330, t, 1.0, { type: 'triangle', vol: 0.14, slide: 0.55 }),
  portal: (t) => {
    tone(160, t, 1.4, { type: 'sawtooth', vol: 0.07, slide: 5 });
    tone(240, t + 0.1, 1.3, { type: 'sine', vol: 0.12, slide: 3 });
  },
  drone: (t) => {
    for (let i = 0; i < 6; i++) tone(210 + (i % 2) * 30, t + i * 0.12, 0.12, { type: 'sawtooth', vol: 0.04 });
  },
  poof: (t) => noise(t, 0.6, { vol: 0.25, freq: 2500, q: 0.6, type: 'bandpass' }),
  splash: (t) => { // 🎣 魚咬鈎：水花
    noise(t, 0.35, { vol: 0.35, freq: 900, q: 0.8, type: 'bandpass' });
    tone(220, t, 0.25, { type: 'sine', vol: 0.18, slide: 0.5 });
  },
  // 🎣 釣魚（Issue #8 #9）：拋竿「咻」、浮標落水「啵」、收線「嗒」、Candy Corn「叮叮」、大獎音樂
  cast: (t) => {
    noise(t, 0.3, { vol: 0.28, freq: 2200, q: 0.6, type: 'bandpass' });
    tone(900, t, 0.25, { type: 'sine', vol: 0.06, slide: 0.4 });
  },
  plop: (t) => {
    tone(420, t, 0.12, { type: 'sine', vol: 0.3, slide: 0.35 });
    noise(t + 0.02, 0.25, { vol: 0.2, freq: 1100, q: 0.9, type: 'bandpass' });
  },
  reel: (t) => {
    tone(1700 + Math.random() * 400, t, 0.035, { type: 'square', vol: 0.05 });
    noise(t, 0.04, { vol: 0.08, freq: 3500, q: 1.5, type: 'bandpass' });
  },
  candy: (t) => {
    arp(t, [1047, 1319, 1568], 0.05, { type: 'triangle', vol: 0.16 });
    tone(2093, t + 0.18, 0.3, { type: 'sine', vol: 0.08 });
  },
  bigCatch: (t) => {
    arp(t, [523, 659, 784, 1047], 0.09, { type: 'square', vol: 0.09 });
    [523, 659, 784, 1047].forEach((f) => tone(f, t + 0.45, 1.3, { type: 'triangle', vol: 0.12 }));
    arp(t + 0.5, [1568, 2093, 2637, 3136, 2637, 3136, 4186], 0.07, { type: 'sine', vol: 0.06 });
    noise(t + 0.4, 1.2, { vol: 0.12, freq: 6000, type: 'highpass' });
    tone(130, t + 0.4, 0.6, { type: 'sine', vol: 0.35, slide: 0.5 });
  },
  solar: (t) => {
    arp(t, [784, 988, 1175, 1568, 1976], 0.06, { type: 'triangle', vol: 0.2 });
    noise(t, 0.9, { vol: 0.12, freq: 5000, type: 'highpass' });
  },
  ouch: (t) => tone(500, t, 0.6, { type: 'square', vol: 0.1, slide: 0.4 }),
  zone: (t) => {
    tone(392, t, 0.4, { type: 'triangle', vol: 0.15 });
    tone(587, t + 0.15, 0.5, { type: 'triangle', vol: 0.15 });
  },
  // 🚂 Phantom Express 汽笛（兩個音，有啲走音，陰陰森森）
  whistle: (t) => {
    tone(587, t, 1.1, { type: 'sine', vol: 0.18, slide: 0.97 });
    tone(740, t, 1.1, { type: 'sine', vol: 0.12, slide: 0.96 });
    tone(587, t + 1.3, 0.7, { type: 'sine', vol: 0.15, slide: 0.9 });
    noise(t, 1.8, { vol: 0.06, freq: 3000, type: 'highpass' }); // 蒸汽
  },
  // 🧹 吸塵機（揸住嘅時候每 0.25 秒叫一次）
  vacuum: (t) => {
    noise(t, 0.3, { vol: 0.09, freq: 900, q: 0.8, type: 'bandpass' });
    tone(110, t, 0.3, { type: 'sawtooth', vol: 0.025 });
  },
  // 👻 捉到鬼：「咻」吸入去 +「啵」一聲 + 閃閃
  soulCatch: (t) => {
    noise(t, 0.3, { vol: 0.22, freq: 2400, q: 0.9, type: 'bandpass' });
    tone(220, t, 0.28, { type: 'sine', vol: 0.25, slide: 5 });
    tone(140, t + 0.28, 0.12, { type: 'square', vol: 0.12, slide: 0.4 }); // 啵
    noise(t + 0.28, 0.12, { vol: 0.3, freq: 700 });
    arp(t + 0.36, [880, 1175, 1568, 2093], 0.06, { type: 'triangle', vol: 0.14 });
  },
  // 💔 俾光球打中，跌一粒心
  heartLost: (t) => {
    tone(440, t, 0.18, { type: 'square', vol: 0.12, slide: 0.6 });
    tone(330, t + 0.16, 0.3, { type: 'square', vol: 0.1, slide: 0.5 });
    noise(t, 0.15, { vol: 0.25, freq: 500 });
  },
  // ❤️ 回返一粒心
  heartBack: (t) => arp(t, [659, 988], 0.07, { type: 'sine', vol: 0.12 }),
  // 💫 冇晒心：暈低
  knockedOut: (t) => {
    arp(t, [523, 440, 349, 262], 0.16, { type: 'triangle', vol: 0.18 });
    tone(196, t + 0.7, 0.9, { type: 'sine', vol: 0.15, slide: 0.5 });
  },
  // ☄️ METEORIC（Issue #10）：隕石「咻——」飛過天、轟一聲撞落地、遠處撞落嘅低沉隆隆聲、執到水晶「叮鈴」
  meteorWhoosh: (t) => {
    noise(t, 2.6, { vol: 0.32, freq: 700, q: 0.7, type: 'bandpass' });
    tone(1400, t, 2.4, { type: 'sine', vol: 0.05, slide: 0.25 });
    tone(90, t + 1.2, 1.6, { type: 'sawtooth', vol: 0.05, slide: 0.6 });
  },
  meteorBoom: (t) => {
    noise(t, 1.8, { vol: 0.9, freq: 420 });
    noise(t, 0.35, { vol: 0.5, freq: 2600, q: 0.5, type: 'bandpass' });
    tone(70, t, 1.4, { type: 'sine', vol: 0.6, slide: 0.45 });
    tone(140, t, 0.5, { type: 'square', vol: 0.12, slide: 0.3 });
    arp(t + 0.25, [1568, 2093, 2637], 0.08, { type: 'triangle', vol: 0.05 }); // 水晶碎「叮叮」
  },
  // 🌠 Cosmic Meteor Ranger 落地：「嘭」一聲 + 水晶「嗡」
  superLand: (t) => {
    noise(t, 0.35, { vol: 0.5, freq: 260 });
    tone(80, t, 0.4, { type: 'sine', vol: 0.45, slide: 0.45 });
    tone(1320, t + 0.03, 0.5, { type: 'triangle', vol: 0.07, slide: 0.5 });
    noise(t + 0.05, 0.4, { vol: 0.08, freq: 4000, type: 'highpass' });
  },
  meteorRumble: (t) => {
    noise(t, 1.4, { vol: 0.35, freq: 220 });
    tone(55, t, 1.2, { type: 'sine', vol: 0.25, slide: 0.6 });
  },
  crystal: (t) => {
    arp(t, [1319, 1760, 2349, 2637], 0.05, { type: 'triangle', vol: 0.16 });
    tone(3136, t + 0.2, 0.45, { type: 'sine', vol: 0.06 });
    noise(t, 0.25, { vol: 0.06, freq: 6000, type: 'highpass' });
  },
  // 😈 Demonic Ranger 跳：「呼——」一嚿火噴射（Issue #11）
  fireJet: (t) => {
    noise(t, 0.45, { vol: 0.5, freq: 900, q: 0.6, type: 'bandpass' });
    noise(t, 0.3, { vol: 0.3, freq: 300 });
    tone(110, t, 0.35, { type: 'sawtooth', vol: 0.08, slide: 1.8 });
  },
  // 😈 Demonic 嘢（解鎖、Boss 皮膚）：低沉「嗡」+ 火聲 + 細細笑聲咁嘅琶音
  demonic: (t) => {
    tone(73, t, 0.9, { type: 'sawtooth', vol: 0.12, slide: 0.7 });
    noise(t, 0.6, { vol: 0.25, freq: 700, q: 0.5, type: 'bandpass' });
    arp(t + 0.25, [523, 494, 523, 659], 0.08, { type: 'square', vol: 0.06 });
  },
  // 🔮 Halloween Shard
  shard: (t) => {
    arp(t, [440, 523, 659, 831, 988], 0.09, { type: 'sine', vol: 0.2 });
    noise(t + 0.3, 1, { vol: 0.08, freq: 5000, type: 'highpass' });
  },
};

// 其他檔案加自己嘅聲效（例如 src/weapons.js、src/reaperBoss.js）：addSounds({ name: (t, { tone, noise, arp }) => ... })
export function addSounds(map) {
  for (const [name, fn] of Object.entries(map)) SOUNDS[name] = (t) => fn(t, { tone, noise, arp });
}

// 🔇 Issue #39：喺 Krampus' Dimension／Snowy Bunker 入面，Hub 嘅更新（稀有動物、活動、Parade…）唔好出聲
// main.js 喺行 Hub 更新嗰陣 setHubHush(true)，行 Dimension／Bunker 自己嘅更新之前 setHubHush(false)
let hubHush = false;
export function setHubHush(on) {
  hubHush = !!on;
}
export function play(name) {
  if (muted || hubHush) return;
  if (import.meta.env.DEV) (window.__sfx ||= []).push(name); // 🔇 Issue #39 測試：出過咩聲
  try {
    ensure();
    SOUNDS[name](ctx.currentTime);
  } catch {
    // 瀏覽器唔俾出聲就算
  }
}

// ================= 🎵 背景音樂 v2（Issue #25，2026-11-29） =================
// 每個地方一首歌（TRACKS）。一首歌 = 和弦進行（每小節一個和弦）+ 旋律 + 樂器：
// - 旋律由「動機」(2 小節) 砌成 8 小節樂句：重複、移調跟和弦、變奏、尾段收返主音 → 聽落似一首真嘅歌，唔係亂彈
// - 一首歌有幾段（A／B／C…，C 通常冇旋律，淨係和弦 + 琶音，俾隻耳休息下），每段 8 小節，成首大約 2–3 分鐘
// - 播完一輪：A 段旋律保留（認得出首歌），其他段重新作過 + 加花／和聲，所以唔會好重複
// - 轉地方：新歌慢慢大聲、舊歌慢慢細聲（crossfade 約 2–3 秒），兩首同時排音
// - 🎃👻 Halloween／Ghost World／🔥 Hell 用另一套「恐怖」寫法（spooky: true，下面 scheduleSpooky）
// - 🎄 christmas：12 月嘅 Hub，Jingle Bells + Deck the Halls（兩首都係公共領域，十九世紀嘅歌），鐘琴 + 雪橇鈴
const midi = (m) => 440 * 2 ** ((m - 69) / 12);
let noiseBuf = null;

// ---------- 殘響（自己整一段「回音」）----------
function makeReverb() {
  const len = Math.floor(ctx.sampleRate * 2.6);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      lp = lp * 0.55 + (Math.random() * 2 - 1) * 0.45; // 柔和啲（冇咁「嘶」）
      d[i] = lp * (1 - i / len) ** 3.4 * Math.min(1, i / 300);
    }
  }
  const conv = ctx.createConvolver();
  conv.buffer = buf;
  const out = ctx.createGain();
  out.gain.value = 0.9;
  conv.connect(out);
  conv.out = out;
  return { connect: (n) => out.connect(n), input: conv };
}

// ---------- 樂器 ----------
function gainTo(out, v) {
  const g = ctx.createGain();
  g.gain.value = v;
  g.connect(out);
  return g;
}
// 一個音量包絡：a 秒升到 peak → 停 hold 秒 → d 秒慢慢收細
function envGain(out, t, a, peak, d, hold = 0) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  if (hold > 0) g.gain.setValueAtTime(Math.max(0.0002, peak), t + a + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + d);
  g.connect(out);
  return g;
}
function osc(type, f, t, stop, out, detune = 0) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (detune) o.detune.value = detune;
  o.connect(out);
  o.start(t);
  o.stop(stop);
  return o;
}
function panned(out, pan) {
  if (!pan || !ctx.createStereoPanner) return out;
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  p.connect(out);
  return p;
}
function lowpass(out, f, q = 0.7) {
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = f;
  lp.Q.value = q;
  lp.connect(out);
  return lp;
}
function vibrato(o, t, stop, f, depth, rate = 5.2, delay = 0.3) {
  const l = ctx.createOscillator();
  l.frequency.value = rate;
  const lg = ctx.createGain();
  lg.gain.setValueAtTime(0, t);
  lg.gain.linearRampToValueAtTime(f * depth, t + delay);
  l.connect(lg).connect(o.frequency);
  l.start(t);
  l.stop(stop);
}
// 旋律樂器：VOICES[名](開始時間, 頻率, 長度秒, 音量, 輸出)
const VOICES = {
  // 🔔 鐘琴（glockenspiel）：清脆、尾音長
  bell(t, f, d, v, out) {
    for (const [m, k, len] of [[1, 1, 1.7], [2.756, 0.28, 0.6], [5.404, 0.1, 0.22]]) osc('sine', f * m, t, t + len + 0.05, envGain(out, t, 0.003, v * k, len));
  },
  // ✨ 鋼片琴（celesta）：細細粒、柔和
  celesta(t, f, d, v, out) {
    for (const [m, k, len] of [[1, 1, 1.3], [2, 0.3, 0.6], [3, 0.08, 0.3]]) osc('sine', f * m, t, t + len + 0.05, envGain(out, t, 0.004, v * k, len));
  },
  // 🎹 電鋼琴（柔和）
  piano(t, f, d, v, out) {
    const len = Math.min(2.4, 0.45 + d * 1.3);
    osc('triangle', f, t, t + len + 0.05, envGain(out, t, 0.006, v * 0.75, len));
    osc('sine', f, t, t + len + 0.05, envGain(out, t, 0.01, v * 0.5, len * 1.1));
    osc('sine', f * 2, t, t + len * 0.45 + 0.05, envGain(out, t, 0.004, v * 0.18, len * 0.45));
  },
  // 🪈 長笛：慢慢入、有顫音
  flute(t, f, d, v, out) {
    const g = envGain(out, t, 0.07, v, 0.25, Math.max(0.02, d - 0.1));
    const o = osc('sine', f, t, t + d + 0.35, g);
    osc('triangle', f * 2, t, t + d + 0.35, gainTo(g, 0.07));
    vibrato(o, t, t + d + 0.35, f, 0.005);
  },
  // 😗 口哨（牛仔）：由少少低滑上去
  whistle(t, f, d, v, out) {
    const g = envGain(out, t, 0.04, v, 0.18, Math.max(0.02, d - 0.12));
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f * 0.96, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
    o.connect(g);
    o.start(t);
    o.stop(t + d + 0.3);
    vibrato(o, t, t + d + 0.3, f, 0.008, 6, 0.15);
  },
  // 🪕 撥弦（豎琴／結他）
  pluck(t, f, d, v, out) {
    const len = 0.8 + Math.min(1, d);
    osc('triangle', f, t, t + len + 0.05, envGain(out, t, 0.003, v, len));
    osc('sine', f * 2, t, t + 0.3, envGain(out, t, 0.002, v * 0.3, 0.25));
  },
  harp(t, f, d, v, out) {
    const len = 1.6 + Math.min(1, d);
    osc('triangle', f, t, t + len + 0.05, envGain(lowpass(out, 2600), t, 0.004, v, len));
    osc('sine', f * 2, t, t + 0.6, envGain(out, t, 0.003, v * 0.2, 0.5));
  },
  // 🥁 馬林巴（木琴，海邊）
  marimba(t, f, d, v, out) {
    osc('sine', f, t, t + 0.65, envGain(out, t, 0.003, v, 0.55));
    osc('sine', f * 4, t, t + 0.12, envGain(out, t, 0.002, v * 0.16, 0.08));
  },
  // ⚔️ Boss 主音：兩個鋸齒波 + 低通（唔好太刺耳）
  lead(t, f, d, v, out) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 3;
    lp.frequency.setValueAtTime(2600, t);
    lp.frequency.exponentialRampToValueAtTime(1000, t + d + 0.1);
    lp.connect(out);
    const g = envGain(lp, t, 0.01, v, 0.15, Math.max(0.02, d - 0.08));
    osc('sawtooth', f, t, t + d + 0.25, g, -7);
    osc('sawtooth', f, t, t + d + 0.25, g, 7);
  },
  // 🔬 合成器（實驗室）：短短嘅方波
  synth(t, f, d, v, out) {
    const len = Math.min(0.5, d + 0.1);
    osc('square', f, t, t + len + 0.05, envGain(lowpass(out, 1500), t, 0.005, v * 0.6, len));
    osc('sine', f, t, t + len + 0.05, envGain(out, t, 0.005, v * 0.4, len));
  },
  // ⛪ 風琴
  organ(t, f, d, v, out) {
    const g = envGain(out, t, 0.05, v, 0.35, Math.max(0.02, d - 0.05));
    osc('sine', f, t, t + d + 0.45, g);
    osc('sine', f * 2, t, t + d + 0.45, gainTo(g, 0.45));
    osc('sine', f * 3, t, t + d + 0.45, gainTo(g, 0.18));
  },
  // 👻 合唱「啊——」（Hell）：鋸齒波過兩個共鳴峰
  choir(t, f, d, v, out) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.35);
    g.gain.setValueAtTime(v, t + Math.max(0.36, d));
    g.gain.linearRampToValueAtTime(0, t + d + 0.8);
    g.connect(out);
    for (const [ff, q, k] of [[700, 3, 1], [1150, 4, 0.6], [2600, 5, 0.15]]) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = ff;
      bp.Q.value = q;
      bp.connect(gainTo(g, k * 3));
      for (const c of [-8, 8]) osc('sawtooth', f, t, t + d + 0.9, bp, c);
    }
  },
};
// 和弦墊底（每小節一次）
function padChord(kind, t, dur, notes, vol, out) {
  const att = Math.min(1.2, dur * 0.3);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + att);
  g.gain.setValueAtTime(vol, t + dur);
  g.gain.linearRampToValueAtTime(0, t + dur + 0.9);
  g.connect(out);
  const stop = t + dur + 1;
  if (kind === 'choir') return notes.forEach((n) => VOICES.choir(t, midi(n), dur, vol, out));
  const dest = kind === 'warm' ? lowpass(g, 800) : kind === 'strings' ? lowpass(g, 1700) : g;
  for (const n of notes) {
    const f = midi(n);
    if (kind === 'warm' || kind === 'strings') {
      for (const c of [-9, 9]) osc('sawtooth', f, t, stop, dest, c);
    } else if (kind === 'organ') {
      osc('sine', f, t, stop, dest);
      osc('sine', f * 2, t, stop, gainTo(dest, 0.3));
    } else { // glass：玻璃感
      osc('sine', f, t, stop, dest);
      osc('triangle', f * 2, t, stop, gainTo(dest, 0.12), 6);
    }
  }
}
// 低音
function bassNote(kind, t, f, d, v, out) {
  if (kind === 'upright') {
    const len = Math.min(1.3, d + 0.35);
    osc('sine', f, t, t + len + 0.05, envGain(out, t, 0.006, v, len));
    osc('triangle', f, t, t + len + 0.05, envGain(out, t, 0.006, v * 0.45, len * 0.6));
  } else if (kind === 'pluck') {
    osc('triangle', f, t, t + 0.6, envGain(out, t, 0.004, v, 0.5));
    osc('sine', f, t, t + 0.6, envGain(out, t, 0.004, v * 0.6, 0.5));
  } else if (kind === 'drive') {
    osc('sawtooth', f, t, t + d + 0.1, envGain(lowpass(out, 420, 2), t, 0.005, v * 0.7, 0.08, Math.max(0.02, d - 0.08)));
    osc('sine', f, t, t + d + 0.1, envGain(out, t, 0.005, v * 0.6, 0.08, Math.max(0.02, d - 0.08)));
  } else { // sub：長長嘅低音
    osc('sine', f, t, t + d + 0.5, envGain(out, t, 0.04, v, 0.4, Math.max(0.02, d - 0.1)));
  }
}
// 鼓（全部好輕力）
function noiseHit(t, dur, v, out, type, freq, q = 1, attack = 0.002) {
  const src = ctx.createBufferSource();
  src.buffer = getNoise();
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  src.connect(f).connect(envGain(out, t, attack, v, dur));
  src.start(t, Math.random() * 1.5);
  src.stop(t + dur + attack + 0.05);
}
function drum(kind, t, v, out) {
  if (kind === 'kick') {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(115, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    o.connect(envGain(out, t, 0.003, v * 0.9, 0.24));
    o.start(t);
    o.stop(t + 0.3);
  } else if (kind === 'snare') {
    noiseHit(t, 0.14, v * 0.35, out, 'bandpass', 1900, 0.8);
    osc('triangle', 190, t, t + 0.1, envGain(out, t, 0.002, v * 0.3, 0.07));
  } else if (kind === 'hat') noiseHit(t, 0.035, v * 0.16, out, 'highpass', 8000);
  else if (kind === 'shaker') noiseHit(t, 0.06, v * 0.12, out, 'bandpass', 6500, 1.4, 0.012);
  else if (kind === 'sleigh') { // 🛷 雪橇鈴：幾粒細鈴「沙沙」
    for (let i = 0; i < 3; i++) {
      const tt = t + i * 0.018 + Math.random() * 0.01;
      noiseHit(tt, 0.05, v * 0.1, out, 'highpass', 7500);
      osc('sine', 5200 + Math.random() * 2600, tt, tt + 0.14, envGain(out, tt, 0.002, v * 0.025, 0.11));
    }
  } else if (kind === 'tick') { // 木魚
    osc('sine', 1700, t, t + 0.08, envGain(out, t, 0.001, v * 0.2, 0.05));
  } else if (kind === 'clop') { // 🐴 馬蹄
    for (const [dt, k] of [[0, 1], [0.07, 0.7]]) {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(620, t + dt);
      o.frequency.exponentialRampToValueAtTime(380, t + dt + 0.05);
      o.connect(envGain(out, t + dt, 0.001, v * 0.18 * k, 0.05));
      o.start(t + dt);
      o.stop(t + dt + 0.08);
    }
  } else if (kind === 'taiko') { // 低沉大鼓
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(82, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.5);
    o.connect(envGain(out, t, 0.004, v * 0.8, 0.7));
    o.start(t);
    o.stop(t + 0.8);
    noiseHit(t, 0.2, v * 0.12, out, 'lowpass', 300);
  }
}

// ---------- 作曲 ----------
const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
  mixo: [0, 2, 4, 5, 7, 9, 10], harmonic: [0, 2, 3, 5, 7, 8, 11],
};
const degMidi = (T, d) => T.key + 12 * Math.floor(d / 7) + SCALES[T.scale][((d % 7) + 7) % 7];
function seeded(seed) { // 固定 seed 嘅亂數（同一首歌每次都一樣，認得出）
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 節奏格（每小節 16 格；[開始, 長度]）
const CELLS = {
  calm: [[[0, 4], [4, 4], [8, 8]], [[0, 6], [6, 2], [8, 4], [12, 4]], [[0, 4], [4, 2], [6, 2], [8, 8]], [[0, 8], [8, 4], [12, 4]], [[2, 2], [4, 4], [8, 4], [12, 4]], [[0, 4], [4, 4], [8, 4], [12, 4]], [[0, 4], [6, 2], [8, 6], [14, 2]]],
  lively: [[[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 4]], [[0, 3], [3, 3], [6, 2], [8, 4], [12, 2], [14, 2]], [[0, 4], [4, 2], [6, 2], [8, 2], [10, 2], [12, 4]], [[0, 2], [2, 2], [4, 2], [6, 2], [8, 8]], [[0, 4], [4, 4], [8, 2], [10, 2], [12, 2], [14, 2]]],
  slow: [[[0, 8], [8, 8]], [[0, 12], [12, 4]], [[0, 4], [4, 12]], [[0, 6], [6, 2], [8, 8]], [[0, 8], [8, 4], [12, 4]]],
};
const CADENCE = { calm: [[[0, 12]], [[0, 4], [4, 12]], [[0, 8], [8, 8]]], lively: [[[0, 4], [4, 4], [8, 8]], [[0, 2], [2, 2], [4, 12]]], slow: [[[0, 16]], [[0, 8], [8, 8]]] };
const strong = (n) => n.s % 8 === 0 || n.d >= 8;
function nearTone(d, c, rootOnly = false) { // 最近嘅和弦音（度數）
  let best = d;
  let bd = 99;
  for (let x = d - 5; x <= d + 5; x++) {
    const r = (((x - c) % 7) + 7) % 7;
    if (rootOnly ? r !== 0 : r !== 0 && r !== 2 && r !== 4) continue;
    const dist = Math.abs(x - d) + (x < d ? 0.1 : 0);
    if (dist < bd) {
      bd = dist;
      best = x;
    }
  }
  return best;
}
const inRange = (T, d) => {
  const lo = T.lo ?? 2;
  const hi = T.hi ?? 11;
  for (let i = 0; i < 4 && (d < lo || d > hi); i++) d = d > hi ? 2 * hi - d : 2 * lo - d; // 去到邊就「彈返」轉頭（唔會突然跳一個八度）
  return Math.max(lo, Math.min(hi, d));
};
function genBar(T, R, cell, chord, start) {
  let cur = start;
  return cell.map(([s, d], i) => {
    if (i > 0) {
      const r = R();
      cur += r < 0.32 ? 1 : r < 0.64 ? -1 : r < 0.76 ? 2 : r < 0.88 ? -2 : r < 0.94 ? 3 : -3;
    }
    if (s % 8 === 0 || d >= 8) cur = nearTone(cur, chord);
    cur = inRange(T, cur);
    if (s % 8 === 0 || d >= 8) cur = inRange(T, nearTone(cur, chord));
    return { s, d, deg: cur };
  });
}
const shiftBar = (T, bar, delta, chord) => bar.map((n) => {
  let deg = n.deg + delta;
  if (strong(n)) deg = nearTone(deg, chord);
  return { ...n, deg: inRange(T, deg) };
});
function cadenceBar(T, R, chord, from, final) {
  const cell = CADENCE[T.feel][Math.floor(R() * CADENCE[T.feel].length)];
  const target = inRange(T, nearTone(from, chord, final));
  return cell.map(([s, d], i) => ({ s, d, deg: i === cell.length - 1 ? target : inRange(T, target + (cell.length - 1 - i) * (from > target ? 1 : -1)) }));
}
// 一段 4 或 8 小節嘅旋律（度數）
function makePhrase(T, prog, R) {
  const cells = CELLS[T.feel];
  const pick = () => cells[Math.floor(R() * cells.length)];
  const last = (b) => b[b.length - 1].deg;
  const m1 = genBar(T, R, pick(), prog[0], nearTone(4 + Math.floor(R() * 3), prog[0]));
  const m2 = genBar(T, R, pick(), prog[1], last(m1));
  const bars = [m1, m2];
  for (let i = 2; i < prog.length; i++) {
    const pos = i % 4;
    if (i === prog.length - 1) bars.push(cadenceBar(T, R, prog[i], last(bars[i - 1]), true));
    else if (pos === 3) bars.push(cadenceBar(T, R, prog[i], last(bars[i - 1]), false)); // 半終止（喘下氣）
    else if (pos === 0 || pos === 2) bars.push(shiftBar(T, m1, prog[i] - prog[0], prog[i])); // 動機再嚟（跟和弦移位）
    else bars.push(R() < 0.5 ? shiftBar(T, m2, prog[i] - prog[1], prog[i]) : genBar(T, R, pick(), prog[i], last(bars[i - 1])));
  }
  return bars;
}
// 變奏：rep = 呢段第幾次出現
function varyBar(T, bar, rep, R, chord, barInPhrase) {
  let out = bar.map((n) => ({ ...n }));
  if (rep >= 1) { // 加花：長音分兩粒，第二粒行一步
    const next = [];
    for (const n of out) {
      if (n.d >= 4 && n.d <= 8 && R() < 0.35) {
        const h = n.d / 2;
        next.push({ ...n, d: h }, { s: n.s + h, d: h, deg: inRange(T, n.deg + (R() < 0.5 ? 1 : -1)) });
      } else next.push(n);
    }
    out = next;
  }
  if (rep >= 2 && barInPhrase % 2 === 1) out.forEach((n) => (n.alt = true)); // 一問一答：另一件樂器答
  if (rep >= 2 && T.harmony !== false) out.forEach((n) => strong(n) && (n.h = nearTone(n.deg - 2, chord))); // 和聲（三度）
  if (T.staccato) out.forEach((n) => (n.d = Math.max(1, Math.min(n.d, 2))));
  return out;
}
function triad(T, c) {
  let base = degMidi(T, c) - 12;
  if (base > T.key - 12 + 6) base -= 12;
  const r = degMidi(T, c);
  return [0, 2, 4].map((i) => degMidi(T, c + i) - r + base);
}
// 將成首歌砌好（pass = 第幾輪，A 段永遠一樣，其他段每輪唔同）
function compileTrack(T, pass) {
  if (T.christmas) return compileCarol(T, pass);
  const bars = [];
  const R = seeded(T.seed * 977 + pass * 131);
  const stepLen = 60 / T.bpm / 4;
  const themes = {};
  const reps = {};
  const push = (prog, part, mel, energy) => prog.forEach((c, i) => {
    const chord = triad(T, c);
    bars.push({
      stepLen, chord, bass: chord[0] - 12, energy,
      mel: mel ? varyBar(T, mel[i], reps[part], R, c, i).map((n) => ({ s: n.s, d: n.d, n: degMidi(T, n.deg) + 12 * (T.leadOct || 0), h: n.h != null ? degMidi(T, n.h) + 12 * (T.leadOct || 0) : null, alt: n.alt })) : [],
    });
  });
  if (pass === 0) push(T.parts.A.prog.slice(0, 2), 'intro', null, 0.55); // 開頭兩小節：淨係和弦（入新地方慢慢開始）
  for (const part of T.form) {
    const P = T.parts[part];
    reps[part] = (reps[part] ?? (pass > 0 && part === 'A' ? 1 : -1)) + 1;
    if (P.mel !== false) themes[part] ??= makePhrase(T, P.prog, seeded(T.seed * 31 + part.charCodeAt(0) * 7 + (part === 'A' ? 0 : pass) * 1009));
    push(P.prog, part, P.mel === false ? null : themes[part], P.energy ?? 1);
  }
  return bars;
}

// ---------- 🎄 聖誕歌（公共領域：Jingle Bells 1857、Deck the Halls 古老威爾斯民歌）----------
// 旋律：[MIDI 音高（0 = 休止）, 拍數]；和弦：每小節一個（或者 [前半, 後半]）；C 大調
const CH = { C: [48, 52, 55], F: [48, 53, 57], G: [47, 50, 55], G7: [47, 50, 53, 55], D7: [48, 50, 54, 57], Dm: [50, 53, 57], Am: [48, 52, 57], D: [50, 54, 57] };
const CHB = { C: 36, F: 41, G: 43, G7: 43, D7: 38, Dm: 38, Am: 45, D: 38 };
const CAROLS = {
  jingle: {
    bpm: 118,
    mel: [
      // Dashing through the snow…
      [67, 1], [76, 1], [74, 1], [72, 1], [67, 3], [67, 0.5], [67, 0.5], [67, 1], [76, 1], [74, 1], [72, 1], [69, 4],
      [69, 1], [77, 1], [76, 1], [74, 1], [71, 4], [79, 1], [79, 1], [77, 1], [74, 1], [76, 4],
      [67, 1], [76, 1], [74, 1], [72, 1], [67, 4], [67, 1], [76, 1], [74, 1], [72, 1], [69, 3], [69, 1],
      [69, 1], [77, 1], [76, 1], [74, 1], [79, 1], [79, 1], [79, 1], [79, 1], [81, 1], [79, 1], [77, 1], [74, 1], [72, 4],
      // Jingle bells, jingle bells…
      [76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2], [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4],
      [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5], [76, 1], [74, 1], [74, 1], [76, 1], [74, 2], [79, 2],
      [76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2], [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4],
      [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5], [79, 1], [79, 1], [77, 1], [74, 1], [72, 4],
    ],
    chords: ['C', 'C', 'C', 'F', 'Dm', 'G', 'G7', 'C', 'C', 'C', 'C', 'F', 'Dm', 'G', 'G7', 'C',
      'C', 'C', 'C', 'C', 'F', 'C', 'D7', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G7', 'C'],
    drums: { sleigh: 'x.o.x.o.x.o.x.o.', kick: 'o.......o.......' },
    bassPat: 'r.......f.......',
  },
  deck: {
    bpm: 108,
    mel: [
      // Deck the halls with boughs of holly, fa la la la la, la la la la
      [79, 1.5], [77, 0.5], [76, 1], [74, 1], [72, 1], [74, 1], [76, 1], [72, 1], [74, 0.5], [76, 0.5], [77, 0.5], [74, 0.5], [76, 1.5], [74, 0.5], [72, 1], [71, 1], [72, 2],
      [79, 1.5], [77, 0.5], [76, 1], [74, 1], [72, 1], [74, 1], [76, 1], [72, 1], [74, 0.5], [76, 0.5], [77, 0.5], [74, 0.5], [76, 1.5], [74, 0.5], [72, 1], [71, 1], [72, 2],
      // See the blazing yule before us…
      [74, 1.5], [76, 0.5], [77, 1], [74, 1], [76, 1.5], [77, 0.5], [79, 1], [74, 1], [76, 0.5], [78, 0.5], [79, 1], [81, 0.5], [83, 0.5], [84, 1], [83, 1], [81, 1], [79, 2],
      [79, 1.5], [77, 0.5], [76, 1], [74, 1], [72, 1], [74, 1], [76, 1], [72, 1], [81, 0.5], [81, 0.5], [81, 0.5], [81, 0.5], [79, 1.5], [77, 0.5], [76, 1], [74, 1], [72, 2],
    ],
    chords: ['C', ['F', 'C'], ['G7', 'C'], ['G7', 'C'], 'C', ['F', 'C'], ['G7', 'C'], ['G7', 'C'],
      'G7', ['C', 'G'], ['Am', 'D7'], ['D7', 'G'], 'C', ['F', 'C'], ['F', 'C'], ['G7', 'C']],
    drums: { sleigh: '....x.......x...' },
    bassPat: 'r.......f.......',
  },
};
// C 大調入面向下三度（和聲用；唔喺音階就唔要）
const C_MAJOR = [0, 2, 4, 5, 7, 9, 11];
function thirdBelow(n) {
  const pc = ((n % 12) + 12) % 12;
  const i = C_MAJOR.indexOf(pc);
  if (i < 0) return null;
  const j = (i + 5) % 7; // 向下兩級
  let m = n - pc + C_MAJOR[j];
  if (m >= n) m -= 12;
  return m;
}
function compileCarol(T, pass) {
  const name = pass % 2 === 0 ? 'jingle' : 'deck';
  const song = CAROLS[name];
  const fancy = Math.floor(pass / 2) % 2 === 1; // 第二次播：加和聲、換樂器
  const stepLen = 60 / song.bpm / 4;
  const nBars = song.chords.length;
  const bars = song.chords.map((c) => {
    const [a, b] = Array.isArray(c) ? c : [c, null];
    return { stepLen, chord: CH[a], chord2: b ? CH[b] : null, bass: CHB[a], bass2: b ? CHB[b] : null, energy: 1, mel: [], drums: song.drums, bassPat: song.bassPat };
  });
  let pos = 0;
  for (const [n, beats] of song.mel) {
    const d = beats * 4;
    const bar = bars[Math.floor(pos / 16)];
    if (n && bar) bar.mel.push({ s: pos % 16, d, n, h: fancy ? thirdBelow(n) : null, dbl: !fancy, alt: fancy });
    pos += d;
  }
  if (name === 'deck') { // Deck the Halls 短啲：播兩次（第二次有和聲）
    const again = bars.map((b) => ({ ...b, mel: b.mel.map((n) => ({ ...n, h: thirdBelow(n.n), dbl: false })) }));
    bars.push(...again);
  }
  const tail = bars[nBars - 1];
  bars.push({ ...tail, chord2: null, mel: [], energy: 0.5 }, { ...tail, chord2: null, mel: [], energy: 0 }); // 歌與歌之間抖一抖
  return bars;
}

// ---------- 每個地方嘅歌 ----------
// key：主音 MIDI；scale；bpm；feel（calm／lively／slow 旋律節奏）；parts：每段和弦（音階度數，0 = 主和弦）；form：段落次序
// lead／lead2（答句）／leadVol；pad；bass + bassPat（r 根音、f 五度、o 高八度）；arp + arpPat（數字 = 第幾個和弦音）；drums（X 大力 x 中 o 輕）
const pat = (s) => [...s].map((c) => (c === '.' ? null : c));
const arpPat = (s) => [...s].map((c) => (c === '.' ? null : Number(c)));
const TRACKS = {
  // 🏡 Hub：輕鬆開心（F 大調）
  hub: {
    key: 65, scale: 'major', bpm: 90, feel: 'calm', seed: 11, reverb: 0.32,
    lead: 'piano', lead2: 'flute', leadVol: 0.12, pad: 'warm', padVol: 0.02,
    bass: 'upright', bassVol: 0.15, bassPat: pat('r.......f.....r.'), arp: 'pluck', arpVol: 0.03, arpPat: arpPat('0...2...1...2...'), arpOct: 1,
    drums: { kick: 'o.......o.......', shaker: '..o...o...o...o.' }, drumVol: 0.6,
    parts: { A: { prog: [0, 4, 5, 3, 0, 4, 3, 4] }, B: { prog: [3, 4, 2, 5, 1, 4, 0, 0] }, C: { prog: [5, 3, 0, 4], mel: false, energy: 0.6 } },
    form: ['A', 'A', 'B', 'A', 'C', 'B', 'A'],
  },
  // 🌙 Hub 夜晚：搖籃曲
  night: {
    key: 65, scale: 'major', bpm: 64, feel: 'slow', seed: 23, reverb: 0.5,
    lead: 'celesta', lead2: 'flute', leadVol: 0.11, pad: 'glass', padVol: 0.028,
    bass: 'sub', bassVol: 0.11, bassPat: pat('r...............'), bassLen: 14, arp: 'harp', arpVol: 0.028, arpPat: arpPat('0...1...2...1...'), arpOct: 1,
    parts: { A: { prog: [0, 5, 3, 4, 0, 5, 1, 4] }, B: { prog: [3, 0, 3, 4, 5, 3, 1, 4] }, C: { prog: [0, 3, 0, 4], mel: false, energy: 0.6 } },
    form: ['A', 'B', 'A', 'C', 'B', 'A'],
  },
  // 🎄 12 月 Hub：聖誕歌
  christmas: {
    christmas: true, reverb: 0.34, lead: 'bell', lead2: 'celesta', leadVol: 0.1, dblVoice: 'celesta', harmVoice: 'bell',
    pad: 'strings', padVol: 0.014, bass: 'pluck', bassVol: 0.15, drumVol: 0.7,
  },
  // ❄️ Winter Tundra：冰冷、鐘聲（D 小調）
  tundra: {
    key: 62, scale: 'minor', bpm: 74, feel: 'slow', seed: 37, reverb: 0.5, wind: 0.014,
    lead: 'bell', lead2: 'celesta', leadVol: 0.09, leadOct: 1, hi: 9, pad: 'glass', padVol: 0.03,
    bass: 'sub', bassVol: 0.11, bassPat: pat('r.......f.......'), bassLen: 7, arp: 'celesta', arpVol: 0.018, arpPat: arpPat('0.1.2.4.3.2.1.2.'), arpOct: 2,
    drums: { sleigh: 'o...............' }, drumVol: 0.5, sparkle: 0.05,
    parts: { A: { prog: [0, 5, 2, 6, 0, 5, 3, 4] }, B: { prog: [3, 0, 5, 6, 3, 1, 4, 4] }, C: { prog: [0, 5, 3, 6], mel: false, energy: 0.6 } },
    form: ['A', 'A', 'B', 'C', 'A', 'B'],
  },
  // ⚔️ Boss：快、刺激（E 和聲小調）
  boss: {
    key: 64, scale: 'harmonic', bpm: 146, feel: 'lively', seed: 53, reverb: 0.14, harmony: false,
    lead: 'lead', lead2: 'synth', leadVol: 0.06, pad: 'strings', padVol: 0.014,
    bass: 'drive', bassVol: 0.11, bassPat: pat('r.r.r.r.r.r.o.r.'), bassLen: 1.6, arp: 'synth', arpVol: 0.018, arpPat: arpPat('0.1.2.1.0.1.2.1.'), arpOct: 1,
    drums: { kick: 'X...x...X...x.o.', snare: '....X.......X...', hat: 'o.x.o.x.o.x.o.xo' }, drumVol: 0.55,
    parts: { A: { prog: [0, 5, 3, 4, 0, 5, 3, 4] }, B: { prog: [3, 4, 5, 4, 3, 4, 0, 4] }, C: { prog: [0, 0, 5, 4], mel: false, energy: 0.75 } },
    form: ['A', 'A', 'B', 'C', 'A', 'B'],
  },
  // 🌳 Biome 1 森林
  forest: {
    key: 67, scale: 'major', bpm: 96, feel: 'calm', seed: 61, reverb: 0.3,
    lead: 'flute', lead2: 'pluck', leadVol: 0.085, pad: 'warm', padVol: 0.018,
    bass: 'upright', bassVol: 0.14, bassPat: pat('r.......f.....r.'), arp: 'marimba', arpVol: 0.03, arpPat: arpPat('0.2.1.2.0.2.1.2.'), arpOct: 1,
    drums: { shaker: 'o.o.o.o.o.o.o.o.', kick: 'o.......o.......' }, drumVol: 0.45,
    parts: { A: { prog: [0, 3, 4, 0, 5, 3, 1, 4] }, B: { prog: [3, 0, 3, 4, 5, 2, 3, 4] }, C: { prog: [0, 3, 0, 4], mel: false, energy: 0.6 } },
    form: ['A', 'A', 'B', 'C', 'A', 'B'],
  },
  // 🌊 Biome 2 海洋 + 秘密沙灘
  ocean: {
    key: 60, scale: 'major', bpm: 86, feel: 'calm', seed: 71, reverb: 0.4,
    lead: 'marimba', lead2: 'flute', leadVol: 0.1, pad: 'glass', padVol: 0.026,
    bass: 'sub', bassVol: 0.12, bassPat: pat('r.....f.........'), bassLen: 6, arp: 'harp', arpVol: 0.026, arpPat: arpPat('0..1..2..1..0...'), arpOct: 1,
    drums: { shaker: '..o...o...o...o.' }, drumVol: 0.4,
    parts: { A: { prog: [0, 5, 3, 4, 0, 5, 1, 4] }, B: { prog: [3, 4, 2, 5, 1, 4, 0, 0] }, C: { prog: [5, 3, 0, 4], mel: false, energy: 0.6 } },
    form: ['A', 'B', 'A', 'C', 'B', 'A'],
  },
  // 🐦 Biome 3 雀鳥
  birds: {
    key: 62, scale: 'major', bpm: 102, feel: 'lively', seed: 83, reverb: 0.3,
    lead: 'flute', lead2: 'piano', leadVol: 0.07, lo: 4, hi: 13, pad: 'warm', padVol: 0.018,
    bass: 'pluck', bassVol: 0.12, bassPat: pat('r...f...r...f...'), arp: 'pluck', arpVol: 0.024, arpPat: arpPat('0.1.2.1.0.1.2.1.'), arpOct: 1,
    drums: { shaker: 'o.o.o.o.o.o.o.o.', kick: 'o.......o.......' }, drumVol: 0.4,
    parts: { A: { prog: [0, 4, 5, 3, 0, 4, 3, 4] }, B: { prog: [3, 0, 4, 5, 3, 0, 1, 4] }, C: { prog: [5, 3, 0, 4], mel: false, energy: 0.6 } },
    form: ['A', 'A', 'B', 'C', 'A', 'B'],
  },
  // 🧊 Biome 4 北極
  arctic: {
    key: 57, scale: 'minor', bpm: 80, feel: 'calm', seed: 97, reverb: 0.45, wind: 0.01,
    lead: 'celesta', lead2: 'flute', leadVol: 0.09, leadOct: 1, pad: 'glass', padVol: 0.028,
    bass: 'sub', bassVol: 0.1, bassPat: pat('r.......r.......'), bassLen: 7, arp: 'bell', arpVol: 0.016, arpPat: arpPat('0...2...3...2...'), arpOct: 2, sparkle: 0.03,
    parts: { A: { prog: [0, 5, 2, 6, 0, 3, 4, 4] }, B: { prog: [5, 6, 0, 0, 3, 6, 2, 4] }, C: { prog: [0, 5, 0, 6], mel: false, energy: 0.6 } },
    form: ['A', 'A', 'B', 'C', 'A', 'B'],
  },
  // 📦 Biome 5 走私者：靜靜雞（E 多利亞，短音）
  smugglers: {
    key: 64, scale: 'dorian', bpm: 100, feel: 'lively', seed: 109, reverb: 0.25, staccato: true,
    lead: 'pluck', lead2: 'marimba', leadVol: 0.1, pad: 'strings', padVol: 0.011,
    bass: 'upright', bassVol: 0.15, bassPat: pat('r...f...r...o...'), bassLen: 2,
    drums: { tick: 'o..o..o.o..o..o.', shaker: '..o...o...o...o.' }, drumVol: 0.5,
    parts: { A: { prog: [0, 0, 3, 3, 0, 0, 4, 3] }, B: { prog: [5, 6, 0, 0, 5, 6, 4, 4] }, C: { prog: [0, 3, 0, 4], mel: false, energy: 0.7 } },
    form: ['A', 'A', 'B', 'C', 'A', 'B'],
  },
  // ⛰️ Biome 6 礦山
  mountain: {
    key: 62, scale: 'mixo', bpm: 88, feel: 'calm', seed: 127, reverb: 0.38,
    lead: 'flute', lead2: 'piano', leadVol: 0.085, pad: 'strings', padVol: 0.018,
    bass: 'upright', bassVol: 0.14, bassPat: pat('r.......f.......'), arp: 'harp', arpVol: 0.024, arpPat: arpPat('0.1.2.3.2.1.0.1.'), arpOct: 1,
    drums: { taiko: 'o...............' }, drumVol: 0.6,
    parts: { A: { prog: [0, 6, 3, 0, 0, 6, 4, 0] }, B: { prog: [3, 0, 6, 0, 3, 4, 6, 0] }, C: { prog: [0, 6, 3, 0], mel: false, energy: 0.6 } },
    form: ['A', 'A', 'B', 'C', 'A', 'B'],
  },
  // 👑 Biome 7 魔法王國：豎琴 + 長笛
  kingdom: {
    key: 70, scale: 'major', bpm: 82, feel: 'calm', seed: 139, reverb: 0.42,
    lead: 'flute', lead2: 'harp', leadVol: 0.08, pad: 'strings', padVol: 0.02,
    bass: 'upright', bassVol: 0.13, bassPat: pat('r.......f.......'), arp: 'harp', arpVol: 0.028, arpPat: arpPat('0.1.2.3.4.3.2.1.'), arpOct: 0, sparkle: 0.02,
    parts: { A: { prog: [0, 3, 4, 0, 5, 1, 4, 0] }, B: { prog: [3, 4, 2, 5, 3, 1, 4, 4] }, C: { prog: [5, 3, 0, 4], mel: false, energy: 0.6 } },
    form: ['A', 'A', 'B', 'C', 'A', 'B'],
  },
  // ⚔️ Biome 9 Godfall（Issue #38）：莊嚴、神聖、鐘聲 + 弦樂（D mixolydian，好光）
  godfall: {
    key: 62, scale: 'mixo', bpm: 78, feel: 'calm', seed: 211, reverb: 0.55,
    lead: 'bell', lead2: 'harp', leadVol: 0.085, leadOct: 1, pad: 'strings', padVol: 0.026,
    bass: 'upright', bassVol: 0.12, bassPat: pat('r.......f.......'), arp: 'harp', arpVol: 0.03, arpPat: arpPat('0.2.4.2.0.2.4.6.'), arpOct: 1, sparkle: 0.04,
    parts: { A: { prog: [0, 4, 5, 3, 0, 6, 3, 4] }, B: { prog: [3, 4, 0, 5, 3, 6, 4, 4] }, C: { prog: [0, 3, 6, 4], mel: false, energy: 0.6 } },
    form: ['A', 'A', 'B', 'C', 'A', 'B'],
  },
  // 🌠 Biome 10 Starfall（Issue #38）：夜空、夢幻、玻璃聲 + 閃閃（A dorian，慢）
  starfall: {
    key: 57, scale: 'dorian', bpm: 68, feel: 'slow', seed: 223, reverb: 0.6, wind: 0.008,
    lead: 'celesta', lead2: 'harp', leadVol: 0.09, leadOct: 1, pad: 'glass', padVol: 0.032,
    bass: 'sub', bassVol: 0.11, bassPat: pat('r...............'), bassLen: 12, arp: 'celesta', arpVol: 0.022, arpPat: arpPat('0.2.4.6.4.2.1.3.'), arpOct: 2, sparkle: 0.07,
    parts: { A: { prog: [0, 3, 6, 4, 0, 3, 5, 4] }, B: { prog: [5, 3, 0, 4, 5, 6, 3, 4] }, C: { prog: [0, 6, 3, 4], mel: false, energy: 0.55 } },
    form: ['A', 'B', 'A', 'C', 'B', 'A'],
  },
  // 🔬 實驗室（同 Boss Arena 未打嗰陣）
  lab: {
    key: 57, scale: 'minor', bpm: 100, feel: 'lively', seed: 151, reverb: 0.3,
    lead: 'synth', lead2: 'bell', leadVol: 0.06, pad: 'glass', padVol: 0.02,
    bass: 'sub', bassVol: 0.1, bassPat: pat('r.....r.....r...'), bassLen: 3, arp: 'synth', arpVol: 0.012, arpPat: arpPat('0120120120120120'), arpOct: 1,
    drums: { hat: '..o...o...o...o.', kick: 'o.......o.......' }, drumVol: 0.45,
    parts: { A: { prog: [0, 5, 2, 6, 0, 5, 3, 4] }, B: { prog: [3, 4, 0, 0, 3, 4, 6, 4] }, C: { prog: [0, 3, 0, 4], mel: false, energy: 0.65 } },
    form: ['A', 'A', 'B', 'C', 'A', 'B'],
  },
  // 💪 Gym：有勁
  gym: {
    key: 60, scale: 'major', bpm: 118, feel: 'lively', seed: 163, reverb: 0.2,
    lead: 'piano', lead2: 'synth', leadVol: 0.085, pad: 'warm', padVol: 0.015,
    bass: 'drive', bassVol: 0.08, bassPat: pat('r.r.r.r.r.r.r.r.'), bassLen: 1.5,
    drums: { kick: 'X...X...X...X...', hat: '..o...o...o...o.', snare: '....x.......x...' }, drumVol: 0.45,
    parts: { A: { prog: [0, 4, 5, 3, 0, 4, 5, 3] }, B: { prog: [3, 4, 0, 5, 3, 4, 4, 4] }, C: { prog: [5, 3, 0, 4], mel: false, energy: 0.75 } },
    form: ['A', 'A', 'B', 'C', 'A', 'B'],
  },
  // 🤠 Catch & Tame：牛仔（口哨 + 馬蹄）
  tame: {
    key: 67, scale: 'major', bpm: 106, feel: 'lively', seed: 179, reverb: 0.25,
    lead: 'whistle', lead2: 'pluck', leadVol: 0.07,
    bass: 'upright', bassVol: 0.15, bassPat: pat('r...f...r...f...'), bassLen: 2, arp: 'pluck', arpVol: 0.03, arpPat: arpPat('..0.2...1.2...0.'), arpOct: 1,
    drums: { clop: 'x..x....x..x....' }, drumVol: 0.5,
    parts: { A: { prog: [0, 3, 0, 4, 0, 3, 4, 0] }, B: { prog: [3, 3, 0, 0, 4, 4, 0, 0] }, C: { prog: [0, 3, 0, 4], mel: false, energy: 0.65 } },
    form: ['A', 'A', 'B', 'C', 'A', 'B'],
  },
  // 🎃 Halloween 世界：D 和聲小調（Dm、Bb、Gm、A）；八音盒搖籃曲 + 撥弦低音 + 間中貓頭鷹／木門聲／遠處鐘
  //   2026-10-22 小朋友：「make more scary music」；恐怖但唔嚇親小朋友：細聲、慢、冇尖叫冇突然好大聲
  spooky: {
    spooky: true, bpm: 76, detune: 6, drone: [38, 45], droneVol: 0.028, wind: 0.018, heart: 0, boxVol: 0.15,
    chords: [[50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52]],
    melody: [81, 0, 77, 0, 74, 0, 77, 76, 74, 0, 70, 0, 74, 0, 77, 0, 79, 0, 82, 0, 81, 0, 79, 77, 76, 0, 73, 0, 76, 79, 81, 0],
    extras: { owl: 0.12, creak: 0.1, bell: 0.08, whisper: 0, caw: 0 },
  },
  // 👻 Ghost World：更慢、減七和弦、三全音 drone、走晒音嘅八音盒、心跳、悄悄話、遠處鐘樓
  ghost: {
    spooky: true, bpm: 60, detune: 16, drone: [26, 38, 44], droneVol: 0.032, wind: 0.028, heart: 0.42, boxVol: 0.13, sag: true,
    chords: [[50, 53, 57], [49, 52, 55, 58], [46, 49, 53], [45, 49, 52, 58]],
    melody: [74, 0, 0, 77, 0, 76, 0, 0, 73, 0, 0, 76, 0, 74, 0, 0, 70, 0, 0, 73, 0, 74, 0, 77, 76, 0, 0, 0, 73, 0, 0, 0],
    extras: { owl: 0, creak: 0.2, bell: 0.3, whisper: 0.25, caw: 0.14 },
  },
  // 🔥 Hell／Witch Castle／Witch Tower：黑暗（C 弗里吉亞）：好低嘅 drone、慢慢嘅合唱、大鼓、敲鐘
  hell: {
    spooky: true, bpm: 54, detune: 3, drone: [24, 31, 36], droneVol: 0.03, wind: 0.02, heart: 0, taiko: 0.26, voice: 'choir', boxVol: 0.035,
    chords: [[48, 51, 55], [49, 53, 56], [46, 49, 53], [47, 50, 53, 55]],
    melody: [60, 0, 0, 63, 0, 62, 0, 0, 61, 0, 0, 0, 65, 0, 63, 0, 58, 0, 0, 61, 0, 60, 0, 0, 59, 0, 0, 0, 62, 0, 0, 0],
    extras: { owl: 0, creak: 0.06, bell: 0.3, whisper: 0.08, caw: 0 },
  },
};
// 一首歌嘅總音量（聽落差唔多大聲）
const TRACK_GAIN = { boss: 0.85, gym: 0.85, christmas: 1, spooky: 1, ghost: 1, hell: 1.1 };

// 排一格（16 分音符）嘅音；回傳呢格幾長（秒）
function playStep(p, t) {
  const T = p.T;
  const bar = p.bars[p.bar];
  const s = p.step;
  const sl = bar.stepLen;
  const out = p.bus;
  const e = bar.energy ?? 1;
  const ch = s >= 8 && bar.chord2 ? bar.chord2 : bar.chord;
  if (e > 0) {
    if (T.pad && (s === 0 || (s === 8 && bar.chord2))) padChord(T.pad, t, (bar.chord2 ? 8 : 16) * sl, ch, T.padVol * (e < 1 ? 1.2 : 1), out);
    const bp = (bar.bassPat ? pat(bar.bassPat) : T.bassPat)?.[s];
    if (T.bass && bp) {
      const root = s >= 8 && bar.bass2 != null ? bar.bass2 : bar.bass;
      bassNote(T.bass, t, midi(bp === 'f' ? root + 7 : bp === 'o' ? root + 12 : root), (T.bassLen || 4) * sl, T.bassVol * Math.min(1, e + 0.25), out);
    }
    const ap = T.arpPat?.[s];
    if (T.arp && ap != null) {
      const n = ch[ap % ch.length] + 12 * (Math.floor(ap / ch.length) + (T.arpOct ?? 1));
      VOICES[T.arp](t, midi(n), 2 * sl, T.arpVol * (e < 1 ? 1.35 : 1), panned(out, ((s % 8) / 7 - 0.5) * 0.5));
    }
    for (const n of bar.mel) {
      if (n.s !== s) continue;
      const vname = n.alt ? T.lead2 || T.lead : T.lead;
      VOICES[vname](t, midi(n.n), n.d * sl, T.leadVol * (n.alt ? 0.85 : 1), out);
      if (n.h) VOICES[T.harmVoice || vname](t, midi(n.h), n.d * sl, T.leadVol * 0.4, panned(out, 0.25));
      if (n.dbl && T.dblVoice) VOICES[T.dblVoice](t, midi(n.n - 12), n.d * sl, T.leadVol * 0.4, panned(out, -0.25));
    }
    const drums = bar.drums || T.drums;
    if (drums && e > 0.4) {
      for (const k in drums) {
        const c = drums[k][s];
        if (c && c !== '.') drum(k, t, (c === 'X' ? 1 : c === 'x' ? 0.65 : 0.35) * (T.drumVol ?? 0.5) * e, out);
      }
    }
    if (T.sparkle && s % 2 === 0 && p.R() < T.sparkle) VOICES.celesta(t, midi(bar.chord[Math.floor(p.R() * bar.chord.length)] + 36), 0.3, T.leadVol * 0.3, panned(out, (p.R() - 0.5) * 1.4)); // 間中一粒細細嘅星星聲
  }
  p.step++;
  if (p.step >= 16) {
    p.step = 0;
    p.bar++;
    if (p.bar >= p.bars.length) {
      p.loops++;
      p.bar = 0;
      p.bars = compileTrack(T, p.loops);
    }
  }
  return sl;
}
// ---------- 🎃👻 恐怖音樂嘅樂器（全部接去 musicBus）----------
const cents = (c) => 2 ** (c / 1200);
function getNoise() {
  if (!noiseBuf) {
    const len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}
// 一個 gain（可以擺左／右聲道）接去 musicBus；過咗 life 秒自動拆走
function outGain(vol, pan = 0, life = 8) {
  const g = ctx.createGain();
  g.gain.value = vol;
  let p = null;
  if (pan && ctx.createStereoPanner) {
    p = ctx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p).connect(musicBus);
  } else g.connect(musicBus);
  setTimeout(() => {
    g.disconnect();
    p?.disconnect();
  }, life * 1000);
  return g;
}
// 八音盒：清脆嘅鐵片聲（基音 + 高八度 + 好短嘅「叮」），慢慢收細；走音少少（舊八音盒）
function musicBox(freq, t, vol, detune, sag) {
  const f = freq * cents((Math.random() - 0.5) * 2 * detune);
  const g = outGain(1, (Math.random() - 0.5) * 0.4);
  for (const [mul, v, dur] of [[1, vol, 1.8], [2.01, vol * 0.28, 0.9], [4.2, vol * 0.12, 0.12]]) {
    const o = ctx.createOscillator();
    const e = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f * mul, t);
    if (sag) o.frequency.exponentialRampToValueAtTime(f * mul * 0.985, t + dur); // 走晒音，好似就嚟冇電
    e.gain.setValueAtTime(0.0001, t);
    e.gain.exponentialRampToValueAtTime(v, t + 0.006);
    e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(e).connect(g);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}
// 柔和和弦墊底（慢慢淡入淡出，冇「叮」一聲）
function pad(freq, t, dur, vol) {
  const o = ctx.createOscillator();
  const o2 = ctx.createOscillator();
  o.type = 'triangle';
  o2.type = 'sine';
  o.frequency.value = freq;
  o2.frequency.value = freq * cents(9); // 少少走音 → 陰陰森森
  const e = ctx.createGain();
  e.gain.setValueAtTime(0, t);
  e.gain.linearRampToValueAtTime(vol, t + dur * 0.35);
  e.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(e);
  o2.connect(e);
  e.connect(musicBus);
  for (const x of [o, o2]) {
    x.start(t);
    x.stop(t + dur + 0.05);
  }
}
// 心跳：「咚—咚」好低沉
function heartbeat(t, vol) {
  for (const [dt, k] of [[0, 1], [0.26, 0.7]]) {
    const o = ctx.createOscillator();
    const e = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(62, t + dt);
    o.frequency.exponentialRampToValueAtTime(38, t + dt + 0.22);
    e.gain.setValueAtTime(0.0001, t + dt);
    e.gain.exponentialRampToValueAtTime(vol * k, t + dt + 0.015);
    e.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.3);
    o.connect(e).connect(musicBus);
    o.start(t + dt);
    o.stop(t + dt + 0.35);
  }
}
// 悄悄話：好似有人細細聲講嘢（得氣聲、冇字），喺左或者右邊
function whisper(t) {
  const dur = 1.4 + Math.random() * 0.8;
  const src = ctx.createBufferSource();
  src.buffer = getNoise();
  src.loop = true;
  let node = src;
  for (const [type, freq, q] of [['highpass', 400, 0.7], ['peaking', 700 + Math.random() * 500, 4], ['bandpass', 1900 + Math.random() * 700, 2.5]]) {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    if (type === 'peaking') f.gain.value = 12;
    node.connect(f);
    node = f;
  }
  const e = ctx.createGain();
  e.gain.setValueAtTime(0, t);
  const n = 3 + Math.floor(Math.random() * 3); // 幾個「音節」
  for (let i = 0; i < n; i++) {
    const x = t + (dur / n) * i, len = dur / n;
    e.gain.linearRampToValueAtTime(0.6 + Math.random() * 0.4, x + len * 0.3);
    e.gain.linearRampToValueAtTime(0.05, x + len * 0.9);
  }
  e.gain.linearRampToValueAtTime(0, t + dur);
  node.connect(e).connect(outGain(0.07, Math.random() < 0.5 ? -0.7 : 0.7));
  src.start(t, Math.random());
  src.stop(t + dur + 0.1);
}
// 舊木門／木地板「吱——」
function creak(t) {
  const dur = 0.7 + Math.random() * 0.6;
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(14 + Math.random() * 8, t); // 好低頻嘅鋸齒波 = 一粒粒「嗒嗒嗒」
  o.frequency.linearRampToValueAtTime(30 + Math.random() * 20, t + dur * 0.6);
  o.frequency.linearRampToValueAtTime(18, t + dur);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(900 + Math.random() * 500, t);
  bp.frequency.linearRampToValueAtTime(1300 + Math.random() * 400, t + dur);
  bp.Q.value = 6;
  const e = ctx.createGain();
  e.gain.setValueAtTime(0, t);
  e.gain.linearRampToValueAtTime(1, t + 0.08);
  e.gain.setValueAtTime(1, t + dur * 0.7);
  e.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(bp).connect(e).connect(outGain(0.09, (Math.random() - 0.5) * 1.2));
  o.start(t);
  o.stop(t + dur + 0.05);
}
// 遠處嘅鐘（教堂鐘樓）：唔和諧嘅泛音、好長嘅尾音、過濾咗（聽落好遠）
function bell(t, freq, vol) {
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1400;
  lp.connect(outGain(1, (Math.random() - 0.5) * 0.6, 12));
  for (const [mul, v, dur] of [[0.5, 0.5, 6], [1, 1, 4.5], [1.19, 0.5, 3.5], [1.5, 0.35, 3], [2, 0.3, 2.5], [2.74, 0.18, 1.6]]) {
    const o = ctx.createOscillator();
    const e = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq * mul;
    e.gain.setValueAtTime(0.0001, t);
    e.gain.exponentialRampToValueAtTime(vol * v, t + 0.02);
    e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(e).connect(lp);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}
// 貓頭鷹「呼—呼」（Halloween 世界）
function owl(t) {
  for (const [dt, len] of [[0, 0.35], [0.5, 0.6]]) {
    const o = ctx.createOscillator();
    const e = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(440, t + dt);
    o.frequency.linearRampToValueAtTime(395, t + dt + len);
    e.gain.setValueAtTime(0, t + dt);
    e.gain.linearRampToValueAtTime(0.06, t + dt + 0.08);
    e.gain.linearRampToValueAtTime(0, t + dt + len);
    o.connect(e).connect(musicBus);
    o.start(t + dt);
    o.stop(t + dt + len + 0.05);
  }
}
// 遠處烏鴉「呀——呀」
function caw(t) {
  const n = 2 + Math.floor(Math.random() * 2);
  const out = outGain(0.05, (Math.random() - 0.5) * 1.4);
  for (let i = 0; i < n; i++) {
    const s = t + i * 0.42;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(560, s);
    o.frequency.exponentialRampToValueAtTime(410, s + 0.24);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1300;
    bp.Q.value = 2.5;
    const e = ctx.createGain();
    e.gain.setValueAtTime(0.0001, s);
    e.gain.exponentialRampToValueAtTime(1, s + 0.03);
    e.gain.exponentialRampToValueAtTime(0.0001, s + 0.26);
    o.connect(bp).connect(e).connect(out);
    o.start(s);
    o.stop(s + 0.3);
  }
}

// 恐怖音樂一格（8 分音符）；p = 播緊呢首嘅 player（step、loops 喺佢度）
function scheduleSpooky(time, m, p) {
  const stepLength = 60 / m.bpm / 2; // 八分音符
  const step = p.step;
  const bar = Math.floor(step / 8);
  const chord = m.chords[bar % 4];
  // 每小節頭：和弦墊底 + 心跳 + 隨機嘅環境聲
  if (step % 8 === 0) {
    chord.forEach((n) => pad(midi(n), time, stepLength * 8.5, 0.035));
    if (m.heart) heartbeat(time, m.heart);
    if (m.taiko && step % 16 === 0) drum('taiko', time, m.taiko, musicBus);
    const x = m.extras;
    const later = time + stepLength * (2 + Math.random() * 4); // 唔好同拍子撞埋
    if (Math.random() < x.creak) creak(later);
    if (Math.random() < x.whisper) whisper(later + 0.3);
    if (Math.random() < x.caw) caw(later + 0.6);
    if (Math.random() < x.owl) owl(later);
    if (bar === 0 && Math.random() < x.bell * 3) bell(time + 0.05, midi(m.chords[0][0] - 12), 0.06);
    else if (Math.random() < x.bell * 0.3) bell(later, midi(m.chords[0][0] - 5), 0.04);
  }
  // 低音：撥弦咁，第 1、3 拍（Halloween）；Ghost World 淨係心跳之後一下
  if (step % 4 === 0 && (!m.heart || step % 8 === 0)) tone(midi(chord[0] - 12), time + (m.heart ? 0.6 : 0), stepLength * 1.6, { type: 'triangle', vol: 0.22, out: musicBus });
  // 旋律：八音盒（Halloween 每 4 輪有一輪高八度；Ghost World 每 3 輪有一輪「走晒音」）；🔥 Hell 用合唱
  const note = m.melody[step];
  if (note) {
    const up = p.loops % 4 === 3 && !m.heart && !m.voice ? 12 : 0;
    const skip = p.loops % 2 === 1 && Math.random() < 0.2; // 間中漏一粒（似舊八音盒）
    if (m.voice) VOICES[m.voice](time, midi(note + (p.loops % 3 === 2 ? 12 : 0)), stepLength * 3, m.boxVol, musicBus);
    else if (!skip) musicBox(midi(note + up), time, m.boxVol, m.detune, m.sag && p.loops % 3 === 2);
  }
  // Halloween：輕輕嘅「嗒」保持節奏；Ghost World／Hell 冇
  if (!m.heart && !m.voice && step % 4 === 2) tone(midi(note ? 62 : 57), time, 0.08, { type: 'square', vol: 0.025, out: musicBus });
  p.step = (step + 1) % 32;
  if (p.step === 0) p.loops++;
  return stepLength;
}

// 一直響住嘅 drone（幾個走咗少少音嘅鋸齒波，過低通濾波器，慢慢郁）+ 風聲；冇 drone 嘅（❄️ 雪原）淨係風
function startAmbience(m) {
  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(1, now + 4);
  gain.connect(musicBus);
  const nodes = [];
  if (m.drone) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;
    lp.Q.value = 3;
    const dg = ctx.createGain();
    dg.gain.value = m.droneVol;
    lp.connect(dg).connect(gain);
    m.drone.forEach((n, i) => {
      for (const c of [-9, 7]) {
        const o = ctx.createOscillator();
        o.type = n < 30 ? 'sine' : 'sawtooth';
        o.frequency.value = midi(n) * cents(c + i * 2);
        o.connect(lp);
        nodes.push(o);
      }
    });
    const lfo = ctx.createOscillator(); // 濾波器慢慢開合（好似喘氣）
    lfo.frequency.value = 0.06;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 160;
    lfo.connect(lfoG).connect(lp.frequency);
    nodes.push(lfo);
  }
  // 風：雜音 → 帶通（頻率慢慢郁）→ 一陣陣
  const src = ctx.createBufferSource();
  src.buffer = getNoise();
  src.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 450;
  bp.Q.value = 0.8;
  const wg = ctx.createGain();
  wg.gain.value = m.wind;
  const wl = ctx.createOscillator();
  wl.frequency.value = 0.045;
  const wlg = ctx.createGain();
  wlg.gain.value = 260;
  wl.connect(wlg).connect(bp.frequency);
  const gust = ctx.createOscillator();
  gust.frequency.value = 0.09;
  const gustG = ctx.createGain();
  gustG.gain.value = m.wind * 0.8;
  gust.connect(gustG).connect(wg.gain);
  src.connect(bp).connect(wg).connect(gain);
  nodes.push(src, wl, gust);
  nodes.forEach((n) => n.start(now));
  return { gain, nodes };
}
function stopAmbience(amb) {
  if (!amb) return;
  const now = ctx.currentTime;
  amb.nodes.forEach((n) => n.stop(now + 0.1));
  setTimeout(() => amb.gain.disconnect(), 500);
}

// ---------- 播放器：每首歌一個，轉地方就 crossfade ----------
const players = []; // 播緊（包括淡出緊）嘅歌
let current = null;
let wantMood = 'hub';
let wantSince = 0;
let musicTimer = null;

function makePlayer(mood, fade) {
  const T = TRACKS[mood];
  const bus = ctx.createGain();
  const now = ctx.currentTime;
  bus.gain.setValueAtTime(0.0001, now);
  bus.gain.setTargetAtTime(TRACK_GAIN[mood] ?? 1, now, fade);
  bus.connect(musicIn);
  const send = ctx.createGain();
  send.gain.value = T.reverb ?? 0.3;
  bus.connect(send).connect(reverbIn.input);
  const p = { mood, T, bus, send, next: now + 0.06, step: 0, bar: 0, loops: 0, R: seeded(Date.now() & 0xffff), amb: null, dieAt: 0 };
  musicBus = bus;
  if (T.spooky || T.wind) p.amb = startAmbience(T.spooky ? T : { wind: T.wind });
  if (!T.spooky) p.bars = compileTrack(T, 0);
  return p;
}
function retire(p, fade) {
  const now = ctx.currentTime;
  p.bus.gain.cancelScheduledValues(now);
  p.bus.gain.setValueAtTime(Math.max(0.0001, p.bus.gain.value), now);
  p.bus.gain.setTargetAtTime(0.0001, now, fade);
  p.dieAt = now + fade * 5;
}
function dispose(p) {
  musicBus = p.bus;
  stopAmbience(p.amb);
  setTimeout(() => {
    p.bus.disconnect();
    p.send.disconnect();
  }, 600);
}
function switchTo(mood) {
  const toBoss = mood === 'boss';
  const fromBoss = current?.mood === 'boss';
  if (current) retire(current, toBoss ? 0.2 : fromBoss ? 0.9 : 0.7);
  current = makePlayer(mood, toBoss ? 0.25 : 0.9);
  players.push(current);
  while (players.length > 3) dispose(players.shift()); // 轉得太快：最舊嗰首即刻收
}

function startMusic() {
  if (musicTimer) return;
  // 每 50 毫秒睇一次，預先排定之後 0.25 秒嘅音（咁樣節奏先穩定）
  musicTimer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      // 要轉歌：等一陣先轉（喺兩個地方嘅邊界行嚟行去唔會不停轉）；Boss 追就即刻轉
      if (!current || current.mood !== wantMood) {
        const wait = wantMood === 'boss' ? 120 : current?.mood === 'boss' ? 1500 : 700;
        if (!current || performance.now() - wantSince > wait) switchTo(wantMood);
      }
      const silent = musicTarget() === 0 && musicGain.gain.value < 0.002; // 熄咗音樂：唔排音（慳 CPU），時間照行
      for (let i = players.length - 1; i >= 0; i--) {
        const p = players[i];
        if (p.dieAt && now > p.dieAt) {
          dispose(p);
          players.splice(i, 1);
          continue;
        }
        if (p.next < now - 0.3 || silent) p.next = now + 0.05; // 轉咗 tab（timer 慢咗）：唔好一次過補晒啲音
        if (silent) continue;
        musicBus = p.bus;
        while (p.next < now + 0.25) p.next += p.T.spooky ? scheduleSpooky(p.next, p.T, p) : playStep(p, p.next);
      }
    } catch (e) {
      if (import.meta.env?.DEV) console.warn('music', e);
    }
  }, 50);
}

// 轉音樂：'hub'、'night'、'christmas'、'boss'、'tundra'、'forest'、'ocean'、'birds'、'arctic'、'smugglers'、'mountain'、
// 'kingdom'、'lab'、'gym'、'tame'、'spooky'（🎃）、'ghost'（👻）、'hell'（🔥）。main.js 每格叫，轉咗先 crossfade
let forced = null; // 測試用（game.music.force('tundra')）
export function forceMusic(m) {
  forced = TRACKS[m] ? m : null;
  if (forced) {
    wantMood = forced;
    wantSince = -1e9;
  }
}
export function setMusicMood(newMood) {
  if (forced || !TRACKS[newMood] || newMood === wantMood) return;
  wantMood = newMood;
  wantSince = performance.now();
}
export const musicMoods = () => Object.keys(TRACKS);

// 測試用（dev console）：而家播緊邊首、第幾小節
export const musicDebug = () => ({
  mood: current?.mood, want: wantMood, players: players.map((p) => `${p.mood}${p.dieAt ? ' (fading)' : ''} bar ${p.bar} loop ${p.loops}`),
  volume: musicVolume, musicMuted, gain: musicGain?.gain.value, ctx: ctx?.state,
});

// 第一次撳「Click to Play」時叫：瀏覽器要撳過嘢先俾出聲，順便開始播音樂
export function unlockAudio() {
  try {
    ensure();
    startMusic();
  } catch {
    // 唔得就算
  }
}

export const isMuted = () => muted;
function rampMusic(t = 0.8) {
  if (!ctx || !musicGain) return;
  const now = ctx.currentTime;
  musicGain.gain.cancelScheduledValues(now);
  musicGain.gain.setValueAtTime(musicGain.gain.value, now);
  musicGain.gain.linearRampToValueAtTime(musicTarget(), now + t);
}
// 喺跑步機睇片：背景音樂慢慢靜晒，走咗再慢慢返嚟（聲效照響）
export function setMusicPaused(paused) {
  if (paused === musicPaused) return;
  musicPaused = paused;
  rampMusic();
}
export const isMusicPaused = () => musicPaused;
// 🎵 Music Volume（0–1）同 Music 開關（Settings）：存低
export const getMusicVolume = () => musicVolume;
export const isMusicMuted = () => musicMuted;
export function setMusicVolume(v) {
  musicVolume = Math.max(0, Math.min(1, Number(v) || 0));
  rampMusic(0.15);
  try {
    localStorage.setItem('animal-rescue-music-volume', String(musicVolume));
  } catch {
    // 記唔到就算
  }
}
export function setMusicMuted(on) {
  musicMuted = !!on;
  rampMusic(0.5);
  try {
    localStorage.setItem('animal-rescue-music-muted', musicMuted ? '1' : '0');
  } catch {
    // 記唔到就算
  }
  return musicMuted;
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : MASTER_VOLUME;
  try {
    localStorage.setItem('animal-rescue-muted', muted ? '1' : '0');
  } catch {
    // 記唔到就算
  }
  window.dispatchEvent(new CustomEvent('sound-settings'));
  return muted;
}
// ================= 🧹 Ghost Vacuum 持續嘅吸塵聲 =================
// vacuumHum(on, strain)：每格叫；on = 吸緊；strain 0→1 = 吸緊嗰隻鬼幾接近捉到（越高越尖聲）
let hum = null;
export function vacuumHum(on, strain = 0) {
  if (!ctx && !on) return;
  try {
    ensure();
    if (!hum) {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.2;
      bp.frequency.value = 700;
      const motor = ctx.createOscillator();
      motor.type = 'sawtooth';
      motor.frequency.value = 95;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 500;
      const wobble = ctx.createOscillator(); // 「嗚嗚」聲
      wobble.frequency.value = 7;
      const wobbleGain = ctx.createGain();
      wobbleGain.gain.value = 8;
      wobble.connect(wobbleGain).connect(motor.frequency);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const motorGain = ctx.createGain();
      motorGain.gain.value = 0.35;
      src.connect(bp).connect(gain);
      motor.connect(lp).connect(motorGain).connect(gain);
      gain.connect(sfxGain);
      src.start();
      motor.start();
      wobble.start();
      hum = { gain, bp, motor, lp };
    }
    const now = ctx.currentTime;
    const k = Math.max(0, Math.min(1, strain));
    hum.gain.gain.setTargetAtTime(on && !muted ? 0.09 + k * 0.05 : 0, now, on ? 0.05 : 0.12);
    hum.bp.frequency.setTargetAtTime(650 + k * 2200, now, 0.08);
    hum.motor.frequency.setTargetAtTime(90 + k * 160, now, 0.08);
    hum.lp.frequency.setTargetAtTime(450 + k * 900, now, 0.08);
  } catch {
    // 瀏覽器唔俾出聲就算
  }
}

// 測試用：砌一首歌睇下（唔出聲）
export const musicCompile = (mood, pass = 0) => (TRACKS[mood]?.spooky ? null : compileTrack(TRACKS[mood], pass));
// 測試用：而家背景音樂有幾大聲（RMS dB，量 musicGain 之後）
let meter = null;
export function musicMeter() {
  if (!ctx || !musicGain) return null;
  if (!meter) {
    meter = ctx.createAnalyser();
    meter.fftSize = 2048;
    musicGain.connect(meter);
  }
  const d = new Float32Array(meter.fftSize);
  meter.getFloatTimeDomainData(d);
  let s = 0;
  let peak = 0;
  for (const x of d) {
    s += x * x;
    peak = Math.max(peak, Math.abs(x));
  }
  return { rms: 20 * Math.log10(Math.sqrt(s / d.length) + 1e-9), peak };
}
