// 🎆 New Year 倒數（Issue #41：小朋友要 New Year countdown）
// 12 月 31 號（或者午夜前 24 個鐘內）頂中間出「🎆 New Year in HH:MM:SS」膠囊；
// 到 0 就出大橫額 + 彩紙（DOM/CSS，唔閃），8 秒後淡出。
// Fly for Eggs 冇聖誕限定內容（雪係 Frosty Peaks 生態區同開場故事，全年都有），所以唔使 reload。
// 測試：window.__ffeNY.force(5) → 5 秒後倒數到 0。

const TARGET = new Date(2027, 0, 1).getTime(); /* 玩家本地時間 2027-01-01 00:00 */
const DAY = 24 * 3600 * 1000;
let target = TARGET;
let pill = null;
let fired = false;

const pad = (n) => String(n).padStart(2, '0');

function css() {
  if (document.getElementById('ny-css')) return;
  const s = document.createElement('style');
  s.id = 'ny-css';
  s.textContent = `
#ny-pill { padding: 5px 14px; border-radius: 99px; font-size: 14px; font-weight: 700; white-space: nowrap; color: #fff3c4; border-color: rgba(255, 213, 79, 0.7); font-variant-numeric: tabular-nums; }
#ny-banner { position: fixed; inset: 0; z-index: 200; pointer-events: none; display: grid; place-items: center; overflow: hidden; transition: opacity 1.2s ease; }
#ny-banner.out { opacity: 0; }
#ny-banner .ny-text { font: 800 clamp(30px, 7vw, 72px)/1.1 var(--font, sans-serif); color: #ffd54f; text-align: center; padding: 18px 30px; text-shadow: 0 4px 0 rgba(0,0,0,0.45), 0 0 24px rgba(255, 180, 60, 0.6);
  background: linear-gradient(90deg, transparent, rgba(10, 20, 45, 0.8) 15%, rgba(10, 20, 45, 0.8) 85%, transparent); width: 100%; animation: ny-pop 0.7s cubic-bezier(.2,1.6,.4,1) both; }
@keyframes ny-pop { from { transform: scale(0.4); opacity: 0; } to { transform: scale(1); opacity: 1; } }
#ny-banner i { position: absolute; left: 50%; top: 45%; width: 10px; height: 14px; border-radius: 2px; opacity: 0; animation: ny-burst var(--d) ease-out var(--w) forwards; }
@keyframes ny-burst { 0% { opacity: 1; transform: translate(0, 0) rotate(0); } 70% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--x), var(--y)) rotate(var(--r)); } }
`;
  document.head.appendChild(s);
}

function celebrate() {
  const b = document.createElement('div');
  b.id = 'ny-banner';
  b.innerHTML = '<div class="ny-text">🎆 HAPPY NEW YEAR 2027! 🎆</div>';
  const colors = ['#ff5252', '#ffd54f', '#69f0ae', '#40c4ff', '#e040fb', '#ffffff', '#ff9100'];
  for (let k = 0; k < 140; k++) {
    const p = document.createElement('i');
    const a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 420;
    const wave = Math.floor(k / 35); /* 4 輪煙花，每輪隔 1.2 秒 */
    p.style.cssText = `background:${colors[k % colors.length]};left:${30 + (wave % 2) * 40 + Math.random() * 6}%;--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r + 160}px;--r:${Math.random() * 720 - 360}deg;--d:${2.2 + Math.random() * 1.6}s;--w:${wave * 1.2}s`;
    b.appendChild(p);
  }
  document.body.appendChild(b);
  setTimeout(() => b.classList.add('out'), 8000);
  setTimeout(() => b.remove(), 9400);
}

function tick() {
  const now = Date.now();
  const left = target - now;
  if (left <= 0) {
    if (pill) { pill.remove(); pill = null; }
    if (!fired && left > -10000) { fired = true; celebrate(); }
    return;
  }
  if (left > DAY) { if (pill) pill.hidden = true; return; }
  if (!pill) {
    const bar = document.getElementById('topbar');
    if (!bar) return;
    pill = document.createElement('div');
    pill.id = 'ny-pill';
    pill.className = 'glass';
    bar.prepend(pill);
  }
  pill.hidden = false;
  const s = Math.ceil(left / 1000);
  pill.textContent = `🎆 New Year in ${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

export function createNewYear() {
  if (Date.now() >= TARGET) return; /* 已經過咗新年，乜都唔做 */
  css();
  tick();
  const id = setInterval(() => { tick(); if (fired || Date.now() > target + 10000) clearInterval(id); }, 250);
}

window.__ffeNY = {
  force(secondsLeft = 5) {
    target = Date.now() + secondsLeft * 1000;
    fired = false;
    css();
    const id = setInterval(() => { tick(); if (fired) clearInterval(id); }, 250);
    tick();
  },
};
