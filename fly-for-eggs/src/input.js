// 🎮 控制：鍵盤 + 滑鼠（電腦）、搖桿 + JUMP／USE 掣 + 拖右邊轉鏡頭（手機）
// 滑鼠：撳一下畫面鎖住滑鼠（第一身咁轉頭）；Esc 放返。點解要過濾大跳：Chrome pointer-lock 間中俾一個好大嘅假 movementX（Animal Rescue MouseLook 都係咁做）

export const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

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
    input.keys.delete(e.code);
    if (e.code === 'Space') input.jumpHeld = false;
  });
  addEventListener('blur', () => input.keys.clear());

  // 滑鼠
  canvas.addEventListener('click', () => {
    if (!isTouch && input.enabled && !locked) canvas.requestPointerLock?.()?.catch?.(() => {});
  });
  document.addEventListener('pointerlockchange', () => (locked = document.pointerLockElement === canvas));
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

  if (isTouch) setupTouch(canvas);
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
      else if (t.identifier === touch.lookId) {
        input.look.dx += (t.clientX - touch.lx) * 1.6;
        input.look.dy += (t.clientY - touch.ly) * 1.6;
        touch.lx = t.clientX;
        touch.ly = t.clientY;
      }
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
      if (t.identifier === touch.lookId) touch.lookId = null;
    }
  };
  addEventListener('touchend', end);
  addEventListener('touchcancel', end);
  // 拖畫面（唔係掣）= 轉鏡頭
  canvas.addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) {
      if (touch.lookId === null) {
        touch.lookId = t.identifier;
        touch.lx = t.clientX;
        touch.ly = t.clientY;
      }
    }
  }, { passive: true });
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
