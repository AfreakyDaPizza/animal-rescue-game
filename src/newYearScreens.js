// 🎆 New Year welcome + loading screen (Issue #41, kid 2027-01-02:
//    "make the welcome to animal rescue page having fire works and 2027")
// While the New Year event is on (NEW_YEAR_SCREENS_ON in src/data/newYear.js):
//  - start screen (#start): night sky, soft fireworks on a 2D canvas behind the card, a big glowing gold/red "2027",
//    red lanterns, little dragons / lanterns floating up
//  - loading screen (#loading-screen): theme "newyear" (style in src/newYearScreens.css, tips in src/loading.js) + the same fireworks
// Loaded straight from index.html (only imports the data file) so it is ready before the big game code.
// Fireworks only run while their screen is showing (stop the moment you press PLAY); 2D canvas, no WebGL.
// prefers-reduced-motion → one still picture of fireworks, nothing moves.
import { NEW_YEAR_SCREENS_ON } from './data/newYear.js';

const reduced = (() => {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
})();

const COLORS = [
  ['#ffd54f', '#fff3c4'], // gold
  ['#ff5252', '#ffcdd2'], // red
  ['#ff9e40', '#ffe0b2'], // orange
  ['#ff80ab', '#fce4ec'], // pink
  ['#ffe57f', '#ffffff'], // white gold
  ['#69f0ae', '#e8f5e9'], // jade (a little bit of the game's green)
  ['#b388ff', '#ede7f6'], // violet
];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (l) => l[Math.floor(Math.random() * l.length)];

// ---- one fireworks canvas ----
function createFireworks(canvas, { isOn, avoidCenter = true, busy = 1 }) {
  const ctx = canvas.getContext('2d');
  let w = 0;
  let h = 0;
  let dpr = 1;
  let raf = 0;
  let last = 0;
  let nextLaunch = 0;
  const rockets = [];
  const sparks = [];
  const glows = [];
  const MAX_SPARKS = 420;

  function resize() {
    const r = canvas.getBoundingClientRect();
    const small = Math.min(innerWidth, innerHeight) < 600;
    dpr = Math.min(window.devicePixelRatio || 1, small ? 1 : 1.5);
    w = Math.max(1, r.width);
    h = Math.max(1, r.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // where a firework pops: mostly the two sides + above the card, so the card text stays easy to read
  function target() {
    let x = rand(0.05, 0.95);
    if (avoidCenter && Math.random() < 0.75) x = Math.random() < 0.5 ? rand(0.04, 0.3) : rand(0.7, 0.96);
    const y = avoidCenter && x > 0.3 && x < 0.7 ? rand(0.06, 0.16) : rand(0.08, 0.42);
    return { x: x * w, y: y * h };
  }

  function launch() {
    const t = target();
    const x0 = t.x + rand(-40, 40);
    const y0 = h + 10;
    const time = rand(0.9, 1.3);
    rockets.push({ x: x0, y: y0, tx: t.x, ty: t.y, sx: x0, sy: y0, t: 0, time, color: pick(COLORS) });
  }

  function burst(x, y, color) {
    const kind = Math.random();
    const size = Math.min(w, h);
    const speed = size * rand(0.3, 0.4);
    const n = w < 600 ? 44 : 64;
    const room = MAX_SPARKS - sparks.length;
    const count = Math.min(n, room);
    const second = Math.random() < 0.35 ? pick(COLORS) : color;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand(-0.05, 0.05);
      let v = speed * (kind < 0.3 ? 1 : rand(0.45, 1)); // < 0.3 = ring, else peony (round ball)
      const willow = kind > 0.82; // golden willow: droops down slowly
      if (willow) v *= 0.75;
      const c = willow ? COLORS[0] : i % 2 ? second : color;
      sparks.push({
        x, y, px: x, py: y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: 0, max: willow ? rand(2.1, 2.7) : rand(1.2, 1.7),
        drag: willow ? 1.4 : 2.1, grav: willow ? size * 0.09 : size * 0.13,
        c: c[0], core: c[1], r: willow ? 1.4 : 1.8,
        twinkle: Math.random() < 0.3,
      });
    }
    glows.push({ x, y, life: 0, max: 0.5, c: color[0], r: size * 0.09 });
  }

  function step(dt) {
    // rockets go up on a gentle curve
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.t += dt;
      const k = Math.min(1, r.t / r.time);
      const e = 1 - (1 - k) * (1 - k);
      r.px = r.x;
      r.py = r.y;
      r.x = r.sx + (r.tx - r.sx) * e;
      r.y = r.sy + (r.ty - r.sy) * e;
      if (k >= 1) {
        rockets.splice(i, 1);
        burst(r.x, r.y, r.color);
      }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life += dt;
      if (s.life >= s.max) {
        sparks.splice(i, 1);
        continue;
      }
      s.px = s.x;
      s.py = s.y;
      const d = Math.exp(-s.drag * dt);
      s.vx *= d;
      s.vy = s.vy * d + s.grav * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    for (let i = glows.length - 1; i >= 0; i--) {
      glows[i].life += dt;
      if (glows[i].life >= glows[i].max) glows.splice(i, 1);
    }
  }

  function draw(fadeTrails = true) {
    // fade what was drawn last frame → soft trails (never a full-screen flash)
    if (fadeTrails) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const g of glows) {
      const a = 0.22 * (1 - g.life / g.max);
      const grd = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r);
      grd.addColorStop(0, hexA(g.c, a));
      grd.addColorStop(1, hexA(g.c, 0));
      ctx.fillStyle = grd;
      ctx.fillRect(g.x - g.r, g.y - g.r, g.r * 2, g.r * 2);
    }
    ctx.globalCompositeOperation = 'source-over'; // sparks keep their colour (adding them all up turns them white)
    ctx.lineCap = 'round';
    for (const r of rockets) {
      ctx.strokeStyle = 'rgba(255, 230, 160, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r.px ?? r.x, (r.py ?? r.y) + 6);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();
      ctx.fillStyle = '#fff8e1';
      ctx.fillRect(r.x - 1.5, r.y - 1.5, 3, 3);
    }
    for (const s of sparks) {
      const k = s.life / s.max;
      let a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      if (s.twinkle && k > 0.45) a *= 0.55 + 0.45 * Math.sin(s.life * 22); // gentle sparkle, not a strobe
      a *= 0.9;
      ctx.strokeStyle = hexA(s.c, a * 0.85);
      ctx.lineWidth = s.r * 1.8;
      ctx.beginPath();
      ctx.moveTo(s.px, s.py);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
      ctx.fillStyle = hexA(k < 0.25 ? s.core : s.c, a);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * (1.15 - k * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function frame(now) {
    raf = 0;
    if (!isOn()) return stop();
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    tick(dt);
    raf = requestAnimationFrame(frame);
  }
  function tick(dt) {
    nextLaunch -= dt;
    if (nextLaunch <= 0 && rockets.length < 4) {
      launch();
      if (Math.random() < 0.3) launch(); // sometimes two at once
      nextLaunch = rand(0.55, 1.1) / busy;
    }
    step(dt);
    draw();
  }

  // reduced motion: one still picture (sparks frozen part-way out)
  function still() {
    resize();
    ctx.clearRect(0, 0, w, h);
    sparks.length = 0;
    rockets.length = 0;
    glows.length = 0;
    for (let i = 0; i < 5; i++) {
      const t = target();
      burst(t.x, t.y, pick(COLORS));
    }
    for (let i = 0; i < 30; i++) step(1 / 60);
    draw(false);
    sparks.length = 0;
    glows.length = 0;
  }

  function start() {
    if (reduced) return still();
    if (raf) return;
    resize();
    last = performance.now();
    nextLaunch = 0.15;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    rockets.length = 0;
    sparks.length = 0;
    glows.length = 0;
    ctx.clearRect(0, 0, w, h);
  }
  const sync = () => (isOn() ? start() : stop());
  addEventListener('resize', () => {
    if (!isOn()) return;
    if (reduced) still();
    else resize();
  });
  document.addEventListener('visibilitychange', sync);
  // tests (slow headless browsers): jump the show forward `sec` seconds at 60 fps
  const sim = (sec) => {
    resize();
    for (let i = 0; i < sec * 60; i++) tick(1 / 60);
  };
  return { sync, stop, sim, running: () => !!raf };
}

const hexCache = new Map();
function hexA(hex, a) {
  let rgb = hexCache.get(hex);
  if (!rgb) {
    const n = parseInt(hex.slice(1), 16);
    rgb = `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
    hexCache.set(hex, rgb);
  }
  return `rgba(${rgb}, ${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

function lanterns() {
  const box = el('div', 'ny-lanterns');
  box.setAttribute('aria-hidden', 'true');
  // left + right, different string lengths, each swings a little
  for (const [side, x, len, d, s] of [['l', 3, 96, 0, 1], ['l', 11, 74, -1.3, 0.78], ['r', 11, 80, -0.7, 0.82], ['r', 3, 104, -2.1, 1]]) {
    const l = el('div', 'ny-lantern', '<i class="ny-string"></i><b class="ny-body"><span>福</span></b><i class="ny-tassel"></i>');
    l.style.cssText = `${side === 'l' ? 'left' : 'right'}:${x}%;--len:${len}px;--d:${d}s;--s:${s}`;
    box.appendChild(l);
  }
  return box;
}

function setupStart() {
  const start = document.getElementById('start');
  if (!start) return;
  start.classList.add('ny-start');
  const canvas = el('canvas', 'ny-fw');
  canvas.setAttribute('aria-hidden', 'true');
  start.prepend(canvas);
  start.querySelector('.start-bg')?.after(lanterns());
  // floating emoji: snow → lanterns, dragons, red envelopes
  const swap = ['🏮', '🐉', '🧧', '✨', '🎆'];
  let k = 0;
  start.querySelectorAll('.start-bg span').forEach((s, i) => {
    if (i % 2 === 1 || /❄|⛄/.test(s.textContent)) s.textContent = swap[k++ % swap.length];
  });
  const card = start.querySelector('.start-card');
  if (card) {
    const badge = el('div', 'ny-badge', '<span class="ny-happy">✨ HAPPY NEW YEAR ✨</span><span class="ny-year" data-text="2027">2027</span><span class="ny-dragon">🐉</span>');
    badge.setAttribute('aria-label', 'Happy New Year 2027');
    card.before(badge); // outside the card (the card scrolls, it would cut the numbers off); sits over its top edge
  }
  const tag = card?.querySelector('.tagline');
  if (tag) tag.innerHTML = 'Rescue endangered animals. Learn. Protect our planet. 🌍<br /><span class="ny-tag">🐉 The New Year Dragon update is here!</span>';
  const fw = createFireworks(canvas, { isOn: () => !start.hidden && document.visibilityState === 'visible', busy: 1 });
  new MutationObserver(fw.sync).observe(start, { attributes: true, attributeFilter: ['hidden'] });
  fw.sync();
  return fw;
}

function setupLoading() {
  const ls = document.getElementById('loading-screen');
  const bg = ls?.querySelector('.ls-bg');
  if (!bg) return;
  // the first loading screen comes straight from index.html (snow emoji) → New Year ones
  const ny = ['🏮', '✨', '🧧', '🐉', '🏮', '🎇'];
  ls.querySelectorAll('.ls-floaters span').forEach((s, i) => (s.textContent = ny[i % ny.length]));
  ls.querySelectorAll('.ls-flyer i').forEach((f) => ((f.textContent = '🐉'), (f.style.transform = 'scaleX(-1)')));
  ls.querySelectorAll('.ls-animal, .ls-rider').forEach((a) => (a.textContent = '🐉'));
  const orbit = ls.querySelector('.ls-orbit span');
  if (orbit) orbit.textContent = '🎆';
  const canvas = el('canvas', 'ny-fw');
  canvas.setAttribute('aria-hidden', 'true');
  const rays = bg.querySelector('.ls-rays');
  if (rays) rays.after(canvas);
  else bg.prepend(canvas);
  const isOn = () => ls.dataset.theme === 'newyear' && ls.classList.contains('show') && !ls.hidden && document.visibilityState === 'visible';
  const fw = createFireworks(canvas, { isOn, busy: 0.8 });
  new MutationObserver(fw.sync).observe(ls, { attributes: true, attributeFilter: ['hidden', 'class', 'data-theme'] });
  fw.sync();
  return fw;
}

if (NEW_YEAR_SCREENS_ON) {
  document.documentElement.classList.add('new-year');
  const fw = { start: setupStart(), loading: setupLoading() };
  window.__nyScreens = fw; // tests: window.__nyScreens.start.running() = false after PLAY
} else {
  // index.html guessed New Year from the date, but the switch in src/data/newYear.js is off → back to normal
  document.documentElement.classList.remove('new-year');
  const ls = document.getElementById('loading-screen');
  if (ls?.dataset.theme === 'newyear') ls.dataset.theme = 'nature';
}
