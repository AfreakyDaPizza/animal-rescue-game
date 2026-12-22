// 🎮 Keyboard + mouse (pointer lock). One Block is PC only (kid: "NO MOBILE VERSION ONLY PC") — see boot.js.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const inp = {
    keys,
    look: { x: 0, y: 0 },
    wheel: 0,
    mouse: { left: false, right: false },
    locked: false,
    enabled: true, // false while a panel is open
    wantLock: false,
    down: (c) => keys.has(c),
    pressed: (c) => pressed.has(c),
    press: (c) => pressed.add(c),
    endFrame() { pressed.clear(); inp.look.x = inp.look.y = 0; inp.wheel = 0; },
    lock() { if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.()?.catch?.(() => {}); },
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

  return inp;
}
