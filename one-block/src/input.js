// 🎮 Keyboard + mouse. Made for PC; v19: optional 📱 mobile controls (touch.js, off by default) — see boot.js.
// Looking around works three ways, so every PC can play (kid: "im using small pc and i cant move my cam at all"):
//   1. mouse lock (click the game)  2. if mouse lock fails / is off: click-and-drag to look  3. arrow keys
// 🖱️ mouse-look spike filter (kid: "the camera is quite funky when you move it").
// Chrome pointer lock sometimes sends one giant fake jump (e.g. 500 px) — drop single events that are huge
// or far bigger than the recent average. No smoothing, so there is no lag.
export function createLookFilter() {
  let avg = 8, skip = 0;
  return {
    reset() { skip = 2; avg = 8; }, // the first events right after locking are often junk
    accept(dx, dy) {
      const m = Math.hypot(dx, dy);
      if (skip > 0) { skip--; return false; }
      if (m > 200 || (m > 120 && m > avg * 10)) return false;
      avg = avg * 0.85 + m * 0.15;
      return true;
    },
  };
}

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let drag = null; // { id, x, y }
  const filter = createLookFilter();
  let fails = 0, userDrag = false, quiet = false;
  let attempt = 0, pending = null, promiseApi = true, everLocked = false;
  let lastMouseAt = 0, lastTouchAt = 0; // 📱 which was used last on a touch laptop: the mouse or the screen?
  const inp = {
    keys,
    look: { x: 0, y: 0 },
    wheel: 0,
    mouse: { left: false, right: false },
    locked: false,
    touch: false, move: { x: 0, y: 0 }, joySprint: false, aimToggle: false, // 📱 v19 mobile controls (touch.js)
    dragMode: false, // true = no mouse lock, drag to look
    wantLock: false,
    onDragMode: null,
    down: (c) => keys.has(c),
    pressed: (c) => pressed.has(c),
    press: (c) => pressed.add(c),
    // can the player control the game right now? (mouse locked, or drag-to-look mode)
    active: () => inp.vr || inp.locked || ((inp.dragMode || inp.touch) && inp.wantLock), // 🥽 v23: in VR the controllers are always "locked"
    endFrame() { pressed.clear(); inp.look.x = inp.look.y = 0; inp.wheel = 0; },
    // 📱 v29 fix (kid: "WHEN YOU JOIN IN A WILD WORLD IN MOBILE YOU CANT MOVE YOUR CAMERA"): with mobile controls on, the
    // game (joining a world, respawning, closing a panel) must NOT ask for mouse lock by itself. A phone / tablet browser
    // that grants it treats the screen as a locked mouse and the touch drags never reach the game. Only a real mouse
    // click (fromMouse) still locks, so a touch laptop with a mouse keeps working (v19 F).
    // 🖱️ v30 fix (kid: "the camera shows the cursor like you can move it"): a lock request Chrome turns down (too soon
    // after Esc, or a world that took > 5 s to load so the click no longer counts as a user action) used to be counted
    // THREE times (the unadjustedMovement try + the plain retry + the pointerlockerror event), so one refusal flipped the
    // game into drag-to-look for good: cursor on screen, camera moving while you drag. Now: one refusal = 1 fail, only a
    // real click counts, drag mode only switches on when mouse lock has never worked on this page, and even then every
    // click quietly tries the lock again.
    lock(fromMouse = false) {
      if (inp.vr) return;
      // 📱 mobile controls: the game never asks for the lock by itself, unless the last thing used was a real mouse
      // (a touch laptop played with a mouse). A phone never sends mouse pointer events, so it never locks.
      if (inp.touch && !fromMouse && !(lastMouseAt > lastTouchAt)) return;
      if ((inp.dragMode && (userDrag || !fromMouse)) || document.pointerLockElement === canvas) return;
      if (!canvas.requestPointerLock) { setDragMode(true, 'no-api'); return; }
      const id = ++attempt;
      let done = false;
      const fail = () => {
        if (done || inp.locked) return; done = true;
        if (!fromMouse || id !== attempt) return; // only a real click that was refused counts
        fails++;
        if (fails >= 3 && !everLocked) setDragMode(true, 'denied');
      };
      pending = fail;
      const plain = () => { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(fail); else promiseApi = false; } catch { fail(); } };
      try {
        // raw mouse movement where the browser supports it, otherwise the normal kind
        const p = canvas.requestPointerLock({ unadjustedMovement: true });
        if (p && p.catch) p.catch((e) => { if (e && e.name === 'NotSupportedError') plain(); else fail(); });
        else promiseApi = false;
      } catch { plain(); }
    },
    unlock() { if (document.pointerLockElement) document.exitPointerLock(); },
    // let go of the mouse lock WITHOUT opening the pause menu (a touch while the mouse is locked)
    quietUnlock() { if (document.pointerLockElement) { quiet = true; document.exitPointerLock(); } },
    setDragMode(on) { userDrag = on; setDragMode(on, 'setting'); },
    filter,
    onUnlock: null,
  };
  function setDragMode(on, why) {
    if (inp.dragMode === on) return;
    inp.dragMode = on;
    if (on && document.pointerLockElement) document.exitPointerLock();
    inp.onDragMode && inp.onDragMode(on, why);
  }
  // old browsers without the promise: the error event is the only sign (one per request, same rules as above)
  document.addEventListener('pointerlockerror', () => { if (!promiseApi && pending) pending(); });
  const seen = (e) => { if (e.pointerType === 'mouse') lastMouseAt = performance.now(); else lastTouchAt = performance.now(); };
  addEventListener('pointerdown', seen, true);
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) seen(e); }, true);

  addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); inp.mouse.left = inp.mouse.right = false; drag = null; });

  // --- buttons + drag-to-look (pointer events = mouse, trackpad, pen and touch screens) ---
  canvas.addEventListener('pointerdown', (e) => {
    if (inp.touch && e.pointerType !== 'mouse') return; // 📱 touches are handled by touch.js
    if (!inp.locked && !inp.dragMode && inp.wantLock) { inp.lock(e.pointerType === 'mouse'); return; } // every click tries mouse lock again
    if (inp.dragMode && !userDrag && inp.wantLock && e.pointerType === 'mouse') inp.lock(true); // 🖱️ v30: auto drag mode keeps trying the lock (and still drags)
    if (!inp.active()) return;
    if (e.button === 0) { inp.mouse.left = true; pressed.add('Mouse0'); }
    if (e.button === 2) { inp.mouse.right = true; pressed.add('Mouse2'); }
    if (inp.dragMode) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch {} }
  });
  addEventListener('pointerup', (e) => {
    if (inp.touch && e.pointerType !== 'mouse') return;
    if (e.button === 0 || e.pointerType !== 'mouse') inp.mouse.left = false;
    if (e.button === 2) inp.mouse.right = false;
    if (drag && drag.id === e.pointerId) drag = null;
  });
  addEventListener('pointercancel', (e) => { if (inp.touch && e.pointerType !== 'mouse') return; drag = null; inp.mouse.left = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('pointermove', (e) => {
    if (inp.locked) {
      if (!filter.accept(e.movementX, e.movementY)) return; // drop fake spikes
      inp.look.x += e.movementX;
      inp.look.y += e.movementY;
    } else if (drag && drag.id === e.pointerId) {
      inp.look.x += (e.clientX - drag.x) * 1.6;
      inp.look.y += (e.clientY - drag.y) * 1.6;
      drag.x = e.clientX; drag.y = e.clientY;
    }
  });
  // 🖱️ v50c (kid: "when I use the middle it scrolls left to right"): some mice send little wheel ticks when the wheel is PRESSED,
  // which flicked the hotbar. Ignore the wheel while the middle button is held and for a moment after, only count clear
  // up / down ticks (not sideways tilt), and stop the browser's middle-click auto-scroll.
  let midT = -1e9, midDown = false, wheelAcc = 0;
  addEventListener('mousedown', (e) => { if (e.button === 1) { midDown = true; midT = performance.now(); e.preventDefault(); } }, true);
  addEventListener('mouseup', (e) => { if (e.button === 1) { midDown = false; midT = performance.now(); } }, true);
  addEventListener('auxclick', (e) => { if (e.button === 1) e.preventDefault(); });
  addEventListener('wheel', (e) => {
    if (!inp.active()) return;
    if (midDown || performance.now() - midT < 350) { wheelAcc = 0; return; } /* pressing the wheel is not scrolling */
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; /* sideways tilt: not the hotbar */
    wheelAcc += e.deltaMode ? e.deltaY * 40 : e.deltaY;
    if (Math.abs(wheelAcc) >= 30) { inp.wheel += Math.sign(wheelAcc); wheelAcc = 0; }
  }, { passive: true });
  document.addEventListener('pointerlockchange', () => {
    const was = inp.locked;
    inp.locked = document.pointerLockElement === canvas;
    if (inp.locked) { fails = 0; everLocked = true; pending = null; filter.reset(); if (inp.dragMode && !userDrag) setDragMode(false, 'locked'); } // lock works -> no drag mode
    if (!inp.locked) { inp.mouse.left = inp.mouse.right = false; }
    if (was && !inp.locked && inp.onUnlock && !quiet) inp.onUnlock();
    if (!inp.locked) quiet = false;
  });

  return inp;
}
