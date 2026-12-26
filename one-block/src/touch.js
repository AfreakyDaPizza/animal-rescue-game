// 📱 v19 Mobile controls (kid: "In settings add a mobile version but when you join is pc").
// OFF by default (the game is made for keyboard + mouse). Turn on in ⚙️ Settings → "📱 Mobile controls",
// or tap "📱 Play with mobile controls" on the phone screen (boot.js). Saved in localStorage (one-block-settings.mobile).
//   joystick (left)  ·  drag on the right half to look  ·  buttons for everything else
// Buttons send the same keys / mouse buttons the PC controls use, so every action works the same way.
//   createTouch(input, KEY) → { setOn(on), on }
export function createTouch(input, KEY) {
  let root = null, on = false;
  const send = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, key: code === 'Escape' ? 'Escape' : code, bubbles: true }));
  const tapKey = (code) => { send('keydown', code); setTimeout(() => send('keyup', code), 60); };
  // [class, label, small text, what it does]
  const BTNS = [
    ['t-fire', '⛏️', 'Break', { mouse: 'left' }],
    ['t-use', '🧱', 'Place', { mouse: 'right' }],
    ['t-jump', '⤒', 'Jump', { hold: () => KEY.jump }],
    ['t-aim', '🎯', 'Aim', { toggle: 'aim' }],
    ['t-crouch', '🧎', 'Crouch', { toggle: 'crouch' }],
    ['t-sprint', '🏃', 'Sprint', { toggle: 'sprint' }],
    ['t-reload', '🔄', 'Reload', { tap: () => KEY.reload }],
    ['t-e', '✋', 'Use / E', { tap: () => KEY.inventory }],
  ];
  const TOP = [
    ['⏸', 'Pause', { tap: () => 'Escape' }], ['🎒', 'Bag', { tap: () => KEY.inventory }], ['🍗', 'Eat', { tap: () => KEY.eat }],
    ['🔁', 'Hands', { tap: () => KEY.swap }], ['🔫', 'Mode', { tap: () => KEY.fireMode }], ['👁️', 'View', { tap: () => KEY.camera }],
  ];
  function build() {
    root = document.createElement('div');
    root.id = 'touch';
    root.innerHTML = `<div id="joy"><i></i></div>
      <div class="tbtns">${BTNS.map(([c, ic, t], i) => `<button data-i="${i}" class="${c}">${ic}<small>${t}</small></button>`).join('')}</div>
      <div class="ttop">${TOP.map(([ic, t], i) => `<button data-t="${i}">${ic}<small>${t}</small></button>`).join('')}</div>
      <div class="thot"><button data-w="-1">◀</button><button data-w="1">▶</button></div>`;
    document.body.appendChild(root);
    const joy = root.querySelector('#joy'), knob = joy.querySelector('i');
    let joyId = null, jx = 0, jy = 0, lookId = null, lx = 0, ly = 0;
    const R = 52;
    const moveJoy = (t) => {
      let dx = t.clientX - jx, dy = t.clientY - jy;
      const l = Math.hypot(dx, dy);
      if (l > R) { dx *= R / l; dy *= R / l; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      input.move.x = dx / R; input.move.y = -dy / R;
      input.joySprint = l > R * 0.97 && -dy > R * 0.7; // pushed all the way forward = sprint
    };
    joy.addEventListener('touchstart', (e) => {
      input.quietUnlock();
      const t = e.changedTouches[0]; joyId = t.identifier;
      const r = joy.getBoundingClientRect(); jx = r.left + r.width / 2; jy = r.top + r.height / 2;
      moveJoy(t); e.preventDefault();
    }, { passive: false });
    addEventListener('touchmove', (e) => {
      if (!on) return;
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) moveJoy(t);
        if (t.identifier === lookId) { input.look.x += (t.clientX - lx) * 2.2; input.look.y += (t.clientY - ly) * 2.2; lx = t.clientX; ly = t.clientY; }
      }
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) { joyId = null; input.move.x = input.move.y = 0; input.joySprint = false; knob.style.transform = ''; }
        if (t.identifier === lookId) lookId = null;
      }
    };
    addEventListener('touchend', end);
    addEventListener('touchcancel', end);
    // 👀 look: drag anywhere on the game picture (the right half is free of buttons)
    document.getElementById('game').addEventListener('touchstart', (e) => {
      if (!on) return;
      input.quietUnlock(); // 📱 v29: a mouse lock left over (e.g. from a mouse click) would swallow the touch drags
      const t = e.changedTouches[0];
      if (lookId === null && t.clientX > innerWidth * 0.35) { lookId = t.identifier; lx = t.clientX; ly = t.clientY; }
      e.preventDefault();
    }, { passive: false });
    const toggles = { aim: false, crouch: false, sprint: false };
    root.querySelectorAll('.tbtns button').forEach((b) => {
      const a = BTNS[+b.dataset.i][3];
      b.addEventListener('touchstart', (e) => {
        e.preventDefault(); e.stopPropagation();
        b.classList.add('on');
        if (a.mouse === 'left') { input.mouse.left = true; input.press('Mouse0'); }
        if (a.mouse === 'right') { input.mouse.right = true; input.press('Mouse2'); }
        if (a.hold) send('keydown', a.hold());
        if (a.tap) tapKey(a.tap());
        if (a.toggle) {
          toggles[a.toggle] = !toggles[a.toggle];
          b.classList.toggle('lock', toggles[a.toggle]);
          if (a.toggle === 'aim') input.aimToggle = toggles.aim;
          if (a.toggle === 'crouch') send(toggles.crouch ? 'keydown' : 'keyup', KEY.crouch);
          if (a.toggle === 'sprint') send(toggles.sprint ? 'keydown' : 'keyup', KEY.sprint);
        }
      }, { passive: false });
      const up = (e) => {
        e.preventDefault();
        b.classList.remove('on');
        if (a.mouse === 'left') input.mouse.left = false;
        if (a.mouse === 'right') input.mouse.right = false;
        if (a.hold) send('keyup', a.hold());
      };
      b.addEventListener('touchend', up);
      b.addEventListener('touchcancel', up);
    });
    root.querySelectorAll('.ttop button').forEach((b) => b.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); tapKey(TOP[+b.dataset.t][2].tap()); }, { passive: false }));
    root.querySelectorAll('.thot button').forEach((b) => b.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); input.wheel += +b.dataset.w; }, { passive: false }));
  }
  // 🛡️ a keyboard / mouse is used while mobile controls are on: say how to turn them off (once)
  let hinted = false;
  const hint = (e) => { if (!on || hinted || (e.type === 'keydown' && !e.isTrusted) || (e.pointerType && e.pointerType !== 'mouse')) return; hinted = true; api.onHint?.(); };
  addEventListener('keydown', hint); addEventListener('pointerdown', hint);
  const api = {
    onHint: null,
    get on() { return on; },
    setOn(v) {
      on = !!v;
      input.touch = on;
      if (on && !root) build();
      if (root) root.hidden = !on;
      document.body.classList.toggle('touch', on);
      if (!on) { input.move.x = input.move.y = 0; input.joySprint = false; input.aimToggle = false; }
    },
  };
  return api;
}
