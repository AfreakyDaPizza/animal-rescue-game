// 🖥️ One Block Horror is made for PC (kid: "NO MOBILE VERSION ONLY PC").
// Touch-only phones / tablets get a friendly screen; a touch laptop with a mouse or trackpad still plays.
// 📱 v19 (kid: "In settings add a mobile version but when you join is pc"): the phone screen can turn on mobile controls.
const hasFinePointer = matchMedia('(any-pointer: fine)').matches || matchMedia('(pointer: fine)').matches;
// 🥽 v23: a VR headset browser (Meta Quest) goes straight in — VR mode is played with the controllers
const vrHeadset = /OculusBrowser|Quest|Pico/i.test(navigator.userAgent);
const touchOnly = !vrHeadset && !hasFinePointer && (navigator.maxTouchPoints > 0 || 'ontouchstart' in window);

if (touchOnly) {
  document.getElementById('boot')?.remove();
  const g = document.createElement('div');
  g.id = 'pconly';
  g.innerHTML = `<div class="pc-card">
    <div class="pc-icon">🖥️</div>
    <h1>One Block <span>Horror</span></h1>
    <div class="pc-sub">but Guns</div>
    <p><b>One Block Horror is PC only.</b><br>Play on a computer with a keyboard and mouse.</p>
    <p class="pc-small">See you on the big screen... if you dare. 👀</p>
    <button class="btn big" id="pcAnyway">⌨️ I have a keyboard / mouse — play</button>
    <button class="btn big" id="pcMobile">📱 Play with mobile controls</button>
  </div>`;
  document.body.appendChild(g);
  // a touch laptop / small PC with a keyboard: let it through
  const go = () => { removeEventListener('keydown', go); g.remove(); import('./main.js'); };
  g.querySelector('#pcAnyway').onclick = go;
  g.querySelector('#pcMobile').onclick = () => { // turn the setting on (and suggest low graphics), then load
    try { const k = 'one-block-settings', s = JSON.parse(localStorage.getItem(k) || '{}') || {}; if (!s.mobile) { s.mobile = true; s.low = true; s.wildDist = Math.min(s.wildDist || 4, 3); } localStorage.setItem(k, JSON.stringify(s)); } catch { /* private mode: still play */ }
    go();
  };
  addEventListener('keydown', go);
} else {
  import('./main.js');
}
