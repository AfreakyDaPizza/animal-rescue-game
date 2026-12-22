// 🖥️ One Block Horror is PC only (kid: "NO MOBILE VERSION ONLY PC").
// Touch-only phones / tablets get a friendly screen; a touch laptop with a mouse or trackpad still plays.
const hasFinePointer = matchMedia('(any-pointer: fine)').matches || matchMedia('(pointer: fine)').matches;
const touchOnly = !hasFinePointer && (navigator.maxTouchPoints > 0 || 'ontouchstart' in window);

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
  </div>`;
  document.body.appendChild(g);
} else {
  import('./main.js');
}
