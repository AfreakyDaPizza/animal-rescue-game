// 🎮 控制：鍵盤 + 滑鼠（電腦）、搖桿 + JUMP／USE 掣 + 拖右邊轉鏡頭（手機）
// 滑鼠：撳一下畫面鎖住滑鼠（第一身咁轉頭）；Esc 放返。點解要過濾大跳：Chrome pointer-lock 間中俾一個好大嘅假 movementX（Animal Rescue MouseLook 都係咁做）

// 🐛 Issue #41（小朋友：「CANT MOVE MY CAMERA」）：以前 `'ontouchstart' in window` 都當係手機 → 有輕觸芒嘅手提電腦／Chromebook
// 撳畫面唔會鎖滑鼠、又冇滑鼠拖嘅方法 → 鏡頭轉唔到。而家：淨係「主要指標係手指」先當手機（觸控 UI）；
// 滑鼠永遠用得（撳一下鎖滑鼠；鎖唔到／撳住右掣拖都轉到），手指拖永遠用得。
export const isTouch = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;

export const input = {
  keys: new Set(),
  move: { x: 0, y: 0 }, // x = 右，y = 前
  look: { dx: 0, dy: 0 }, // 呢格轉幾多（像素）
  jump: false, // 呢格啱啱撳
  jumpHeld: false,
  use: false,
  zoom: 0,
  enabled: true,
  onKey: null, // (code) => {}：其他快捷鍵（main.js）
};

let locked = false;
export const pointerLocked = () => locked;

export function setupInput(canvas) {
  addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (!input.keys.has(e.code)) {
      if (e.code === 'Space') {
        input.jump = true;
        e.preventDefault();
      }
      if (e.code === 'KeyE') input.use = true;
      input.onKey?.(e.code, e);
    }
    input.keys.add(e.code);
    if (e.code === 'Space') input.jumpHeld = true;
  });
  addEventListener('keyup', (e) => {
    if (e.code === 'Space' && e.target?.tagName === 'BUTTON') e.preventDefault(); // Space 唔好撳到 HUD 掣
    input.keys.delete(e.code);
    if (e.code === 'Space') input.jumpHeld = false;
  });
  addEventListener('blur', () => input.keys.clear());

  // 🖱️ 滑鼠：左掣撳一下（冇拖）= 鎖滑鼠；撳住拖（左或右掣，Roblox 款）= 直接轉鏡頭（鎖唔到都用得）
  const drag = { on: false, x: 0, y: 0, moved: 0, id: null };
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || locked || !input.enabled) return;
    Object.assign(drag, { on: true, x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId, button: e.button });
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag.on || e.pointerId !== drag.id || locked) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    input.look.dx += dx * 1.4;
    input.look.dy += dy * 1.4;
  });
  const endDrag = (e) => {
    if (!drag.on || e.pointerId !== drag.id) return;
    drag.on = false;
    // 左掣冇拖點：鎖滑鼠（之後郁滑鼠就轉）
    if (drag.button === 0 && drag.moved < 6 && input.enabled && !locked) {
      try {
        const r = canvas.requestPointerLock?.();
        r?.catch?.(() => input.onLockFail?.());
      } catch {
        input.onLockFail?.();
      }
    }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  document.addEventListener('pointerlockchange', () => (locked = document.pointerLockElement === canvas));
  document.addEventListener('pointerlockerror', () => input.onLockFail?.());
  addEventListener('mousemove', (e) => {
    if (!locked) return;
    const dx = e.movementX || 0;
    const dy = e.movementY || 0;
    if (Math.abs(dx) > 300 || Math.abs(dy) > 300) return; // 假大跳
    input.look.dx += dx;
    input.look.dy += dy;
  });
  addEventListener('wheel', (e) => {
    if (e.target !== canvas && !locked) return;
    input.zoom += Math.sign(e.deltaY);
  }, { passive: true });

  // 👆 手指拖轉鏡頭：永遠用得（觸控手提電腦都得）；搖桿／JUMP 掣淨係手機先出（或者第一次用手指）
  setupTouchLook(canvas);
  if (isTouch) setupTouch(canvas);
  else addEventListener('touchstart', () => {
    if (!document.getElementById('touch-ui')) setupTouch(canvas);
  }, { once: true, passive: true });
}

export function readMove() {
  const k = input.keys;
  let x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
  let y = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
  if (touch.active) {
    x = touch.x;
    y = touch.y;
  }
  const l = Math.hypot(x, y);
  if (l > 1) {
    x /= l;
    y /= l;
  }
  input.move.x = x;
  input.move.y = y;
  return input.move;
}

// 每格最尾叫：清走「啱啱撳」
export function endFrame() {
  input.jump = false;
  input.use = false;
  input.look.dx = 0;
  input.look.dy = 0;
  input.zoom = 0;
}

// ---------------- 📱 手機 ----------------
const touch = { active: false, x: 0, y: 0, id: null, lookId: null, lx: 0, ly: 0 };
// 拖畫面（唔係掣）= 轉鏡頭
function setupTouchLook(canvas) {
  canvas.addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) {
      if (touch.lookId === null) {
        touch.lookId = t.identifier;
        touch.lx = t.clientX;
        touch.ly = t.clientY;
      }
    }
  }, { passive: true });
  addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier !== touch.lookId) continue;
      input.look.dx += (t.clientX - touch.lx) * 1.6;
      input.look.dy += (t.clientY - touch.ly) * 1.6;
      touch.lx = t.clientX;
      touch.ly = t.clientY;
    }
  }, { passive: true });
  const end = (e) => {
    for (const t of e.changedTouches) if (t.identifier === touch.lookId) touch.lookId = null;
  };
  addEventListener('touchend', end);
  addEventListener('touchcancel', end);
}
function setupTouch(canvas) {
  document.body.classList.add('touch');
  const ui = document.createElement('div');
  ui.id = 'touch-ui';
  ui.innerHTML = `
    <div id="joy"><div id="joy-knob"></div></div>
    <button id="btn-jump" aria-label="Jump">⬆<small>JUMP</small></button>
    <button id="btn-use" aria-label="Use">E<small>USE</small></button>
    <div id="zoom-btns"><button id="btn-zin" aria-label="Zoom in">＋</button><button id="btn-zout" aria-label="Zoom out">－</button></div>`;
  document.body.appendChild(ui);
  const joy = ui.querySelector('#joy');
  const knob = ui.querySelector('#joy-knob');
  const R = 46;
  const setKnob = (dx, dy) => (knob.style.transform = `translate(${dx}px, ${dy}px)`);
  joy.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const t = e.changedTouches[0];
    touch.id = t.identifier;
    touch.active = true;
    moveJoy(t);
  }, { passive: false });
  const moveJoy = (t) => {
    const r = joy.getBoundingClientRect();
    let dx = t.clientX - (r.left + r.width / 2);
    let dy = t.clientY - (r.top + r.height / 2);
    const l = Math.hypot(dx, dy);
    if (l > R) {
      dx *= R / l;
      dy *= R / l;
    }
    setKnob(dx, dy);
    touch.x = dx / R;
    touch.y = -dy / R;
  };
  addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touch.id) moveJoy(t);

    }
  }, { passive: true });
  const end = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touch.id) {
        touch.id = null;
        touch.active = false;
        touch.x = touch.y = 0;
        setKnob(0, 0);
      }
    }
  };
  addEventListener('touchend', end);
  addEventListener('touchcancel', end);

  const hold = (id, down, up) => {
    const b = ui.querySelector(id);
    b.addEventListener('touchstart', (e) => {
      e.preventDefault();
      b.classList.add('down');
      down();
    }, { passive: false });
    b.addEventListener('touchend', (e) => {
      e.preventDefault();
      b.classList.remove('down');
      up?.();
    });
  };
  hold('#btn-jump', () => {
    input.jump = true;
    input.jumpHeld = true;
  }, () => (input.jumpHeld = false));
  hold('#btn-use', () => (input.use = true));
  hold('#btn-zin', () => (input.zoom -= 1));
  hold('#btn-zout', () => (input.zoom += 1));
}
