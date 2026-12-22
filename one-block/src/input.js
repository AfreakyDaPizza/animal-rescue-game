// 🎮 Keyboard + mouse (pointer lock) + phone touch controls.
export const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window && navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches;

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const inp = {
    isTouch,
    keys,
    look: { x: 0, y: 0 },
    wheel: 0,
    mouse: { left: false, right: false },
    move: { x: 0, y: 0 },
    locked: false,
    enabled: true, // false while a panel is open
    wantLock: false,
    down: (c) => keys.has(c),
    pressed: (c) => pressed.has(c),
    press: (c) => pressed.add(c),
    endFrame() { pressed.clear(); inp.look.x = inp.look.y = 0; inp.wheel = 0; },
    lock() { if (!isTouch && document.pointerLockElement !== canvas) canvas.requestPointerLock?.()?.catch?.(() => {}); },
    unlock() { if (document.pointerLockElement) document.exitPointerLock(); },
    onUnlock: null,
  };

  addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); inp.mouse.left = inp.mouse.right = false; });

  canvas.addEventListener('mousedown', (e) => {
    if (isTouch) return;
    if (!inp.locked && inp.wantLock) { inp.lock(); return; }
    if (!inp.locked) return;
    if (e.button === 0) { inp.mouse.left = true; pressed.add('Mouse0'); }
    if (e.button === 2) { inp.mouse.right = true; pressed.add('Mouse2'); }
  });
  addEventListener('mouseup', (e) => {
    if (e.button === 0) inp.mouse.left = false;
    if (e.button === 2) inp.mouse.right = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('mousemove', (e) => {
    if (!inp.locked) return;
    // ignore giant spikes some browsers send when locking
    if (Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return;
    inp.look.x += e.movementX;
    inp.look.y += e.movementY;
  });
  addEventListener('wheel', (e) => { if (inp.locked) inp.wheel += Math.sign(e.deltaY); }, { passive: true });
  document.addEventListener('pointerlockchange', () => {
    const was = inp.locked;
    inp.locked = document.pointerLockElement === canvas;
    if (!inp.locked) { inp.mouse.left = inp.mouse.right = false; }
    if (was && !inp.locked && inp.onUnlock) inp.onUnlock();
  });

  if (isTouch) setupTouch(inp);
  return inp;
}

function setupTouch(inp) {
  document.body.classList.add('touch');
  const ui = document.createElement('div');
  ui.id = 'touch';
  ui.innerHTML = `
    <div id="joy"><i></i></div>
    <div class="tbtns">
      <button data-k="Fire" class="t-fire">⛏️</button>
      <button data-k="Use" class="t-use">🧱</button>
      <button data-k="Jump" class="t-jump">⤒</button>
      <button data-k="Aim" class="t-aim">🎯</button>
      <button data-k="Crouch" class="t-crouch">🧎</button>
      <button data-k="KeyR" class="t-reload">🔄</button>
    </div>
    <div class="ttop">
      <button data-k="KeyV">👁️</button>
      <button data-k="KeyE">🎒</button>
      <button data-k="Escape">⏸</button>
    </div>`;
  document.body.appendChild(ui);
  const joy = ui.querySelector('#joy'), knob = joy.querySelector('i');
  let joyId = null, jx = 0, jy = 0, lookId = null, lx = 0, ly = 0;
  const R = 50;
  joy.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0];
    joyId = t.identifier;
    const r = joy.getBoundingClientRect();
    jx = r.left + r.width / 2; jy = r.top + r.height / 2;
    moveJoy(t);
    e.preventDefault();
  }, { passive: false });
  function moveJoy(t) {
    let dx = t.clientX - jx, dy = t.clientY - jy;
    const l = Math.hypot(dx, dy);
    if (l > R) { dx *= R / l; dy *= R / l; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    inp.move.x = dx / R; inp.move.y = -dy / R;
    inp.sprint = l > R * 0.95;
  }
  addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) moveJoy(t);
      if (t.identifier === lookId) { inp.look.x += (t.clientX - lx) * 2.2; inp.look.y += (t.clientY - ly) * 2.2; lx = t.clientX; ly = t.clientY; }
    }
  }, { passive: false });
  const end = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) { joyId = null; inp.move.x = inp.move.y = 0; knob.style.transform = ''; inp.sprint = false; }
      if (t.identifier === lookId) lookId = null;
    }
  };
  addEventListener('touchend', end);
  addEventListener('touchcancel', end);
  // look: any touch on the canvas
  document.getElementById('game').addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0];
    if (lookId === null) { lookId = t.identifier; lx = t.clientX; ly = t.clientY; }
    e.preventDefault();
  }, { passive: false });
  for (const b of ui.querySelectorAll('button')) {
    const k = b.dataset.k;
    b.addEventListener('touchstart', (e) => {
      e.preventDefault(); e.stopPropagation();
      inp.keys.add(k); inp.press(k);
      if (k === 'Fire') { inp.mouse.left = true; inp.press('Mouse0'); }
      if (k === 'Use') inp.press('Mouse2');
      if (k === 'Aim') inp.aimToggle = !inp.aimToggle;
      if (k === 'Crouch') { inp.crouchToggle = !inp.crouchToggle; b.classList.toggle('lock', inp.crouchToggle); }
      if (k === 'Jump') inp.keys.add('Space');
      b.classList.add('on');
    }, { passive: false });
    const up = (e) => {
      e.preventDefault();
      inp.keys.delete(k);
      if (k === 'Fire') inp.mouse.left = false;
      if (k === 'Jump') inp.keys.delete('Space');
      b.classList.remove('on');
    };
    b.addEventListener('touchend', up);
    b.addEventListener('touchcancel', up);
  }
  inp.setFireIcon = (s) => { ui.querySelector('.t-fire').textContent = s; };
}
