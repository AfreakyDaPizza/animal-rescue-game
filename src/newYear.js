// 🎆 New Year countdown (Issue #41, kid 2026-12-31: "both have a countdown and also once it hits 0 new admin abuse
// and the christmas stuff are all GONE"). Counts to the player's LOCAL midnight. At 0: a big banner + fireworks,
// then the page reloads (skipping the intro) so the snowy Hub / Christmas stuff are gone (WINTER_EVENT_ON is read at
// load) and the New Year Admin Abuse (AA_JAN_1 in adminAbuse.js) starts. Test: window.__arNY.force(10)
const TARGET = new Date(2027, 0, 1).getTime();
let target = TARGET;
let pill = null, done = false;
const pad = (n) => String(n).padStart(2, '0');

function css() {
  const st = document.createElement('style');
  st.textContent = `
  #ny-pill{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:60;padding:6px 16px;border-radius:999px;
    background:rgba(20,24,60,.82);border:2px solid #ffd76a;color:#fff;font:700 17px Fredoka,system-ui,sans-serif;
    box-shadow:0 4px 18px rgba(0,0,0,.4);pointer-events:none;letter-spacing:.5px;white-space:nowrap}
  #ny-pill b{color:#ffd76a}
  #ny-banner{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;flex-direction:column;
    background:radial-gradient(ellipse at center,rgba(20,10,60,.55),rgba(0,0,0,.75));pointer-events:none;animation:nyIn .8s ease-out}
  #ny-banner h1{margin:0;font:800 clamp(34px,7vw,92px) Fredoka,system-ui,sans-serif;color:#fff;text-align:center;
    text-shadow:0 0 18px #ffb347,0 0 40px #ff4fd8,0 4px 0 #6a2cff}
  #ny-banner p{margin:12px 0 0;font:600 clamp(16px,2.4vw,26px) Fredoka,system-ui,sans-serif;color:#ffe9a8}
  .ny-spark{position:fixed;width:7px;height:7px;border-radius:50%;z-index:10000;pointer-events:none}
  @keyframes nyIn{from{opacity:0;transform:scale(1.2)}to{opacity:1;transform:none}}`;
  document.head.appendChild(st);
}

function burst() {
  const cols = ['#ffd76a', '#ff4fd8', '#5ee7ff', '#7dff8a', '#ff7a45', '#b48cff', '#ffffff'];
  const x = 10 + Math.random() * 80, y = 12 + Math.random() * 45, c = cols[(Math.random() * cols.length) | 0];
  for (let i = 0; i < 34; i++) {
    const s = document.createElement('div');
    s.className = 'ny-spark';
    s.style.left = x + 'vw'; s.style.top = y + 'vh'; s.style.background = c; s.style.boxShadow = `0 0 8px ${c}`;
    document.body.appendChild(s);
    const a = (i / 34) * Math.PI * 2, d = 90 + Math.random() * 110;
    s.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d + 60}px)`, opacity: 0 }], { duration: 1500 + Math.random() * 600, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => s.remove();
  }
}

function celebrate() {
  done = true;
  pill?.remove();
  const b = document.createElement('div');
  b.id = 'ny-banner';
  b.innerHTML = '<h1>🎆 HAPPY NEW YEAR 2027! 🎆</h1><p>Christmas is over... the NEW YEAR ADMIN ABUSE is starting! 📢</p>';
  document.body.appendChild(b);
  const iv = setInterval(burst, 280);
  setTimeout(() => {
    clearInterval(iv);
    try { sessionStorage.setItem('animal-rescue-skip-intro', '1'); } catch {}
    if (!window.__arNY?.noReload) location.reload();
    else b.remove();
  }, 9000);
}

function tick() {
  if (done) return;
  const left = target - Date.now();
  if (left <= 0) { celebrate(); return; }
  if (left > 36 * 3600 * 1000) { pill?.remove(); pill = null; return; } /* only shown in the last 36 hours */
  if (!pill) { pill = document.createElement('div'); pill.id = 'ny-pill'; document.body.appendChild(pill); }
  const s = Math.ceil(left / 1000);
  pill.innerHTML = `🎆 New Year in <b>${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}</b>`;
}

if (Date.now() < TARGET + 5000) {
  css();
  setInterval(tick, 250);
  tick();
}
window.__arNY = { force(sec = 10) { if (!document.getElementById('ny-pill') && !pill) css(); done = false; target = Date.now() + sec * 1000; setInterval(tick, 250); }, noReload: false };
