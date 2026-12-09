// 📡 Signal Detector + 🪏 鏟（第一身，掛喺鏡頭）—— Issue #38 第 3a 階段
// 小朋友：「pull out your signal the signal will tell you how close you are at ??% and at 100% a shovel will appear and you dig」
// const tools = createTools(view)
//   tools.set({ detector, shovel })     // 拎住邊樣
//   tools.signal(pct, heat)              // 螢幕：??% + 冷（藍）→ 熱（紅）
//   tools.swing() / tools.dig()          // 揮鏟 / 掘一下
//   tools.update(dt, time, moveK)

import * as THREE from 'three';

const PI = Math.PI;

export function createTools(view) {
  const root = new THREE.Group();
  root.name = 'kdhTools';
  root.visible = false;
  view.add(root);

  // ---------- 📡 Detector ----------
  const det = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ color: 0xffb300, roughness: 0.5, metalness: 0.15 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.6, metalness: 0.3 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.06), shell);
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.16, 0.02), dark);
  bezel.position.set(0, 0.04, 0.035);
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 112;
  const cx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const screenMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  screenMat.color.setScalar(1.5);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.13), screenMat);
  screen.position.set(0, 0.04, 0.047);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 0.07), dark);
  grip.position.set(0, -0.2, -0.01);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.22, 5), dark);
  ant.position.set(0.07, 0.26, 0);
  const tipMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.2, 2.8), toneMapped: false });
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), tipMat);
  tip.position.set(0.07, 0.38, 0);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.02, 0.04, 10, 1, true), dark);
  dish.position.set(-0.04, 0.18, 0);
  dish.rotation.x = -0.5;
  const btns = [0xe53935, 0x43a047, 0x1e88e5].map((c, i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.02), new THREE.MeshBasicMaterial({ color: c }));
    b.position.set(-0.05 + i * 0.05, -0.09, 0.035);
    return b;
  });
  det.add(body, bezel, screen, grip, ant, tip, dish, ...btns);
  det.position.set(0.24, -0.25, -0.52);
  det.rotation.set(0.25, -0.2, 0.05);
  root.add(det);

  // ---------- 🪏 Shovel ----------
  const sh = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x9c6b43, roughness: 0.8 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xb8c4cf, roughness: 0.3, metalness: 0.8 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.5 });
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.9, 0.045), wood);
  handle.position.y = 0.2;
  const dgrip = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 5, 10, PI), red);
  dgrip.position.y = 0.66;
  dgrip.rotation.z = 0;
  const gripBar = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, 0.03), red);
  gripBar.position.y = 0.66;
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.05), steel);
  neck.position.y = -0.27;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.02), steel);
  blade.position.y = -0.45;
  const bladeTip = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.06, 0.02), steel);
  bladeTip.position.y = -0.62;
  const glint = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.025), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 2.2, 2.6), toneMapped: false }));
  glint.position.y = -0.33;
  sh.add(handle, dgrip, gripBar, neck, blade, bladeTip, glint);
  const shPivot = new THREE.Group();
  shPivot.add(sh);
  sh.position.set(0, 0.25, 0);
  shPivot.position.set(0.34, -0.42, -0.62);
  root.add(shPivot);

  let swingT = -1;
  let digT = -1;
  let last = { pct: -1, heat: -1 };
  let have = { detector: false, shovel: false };
  let showK = 0;

  function drawScreen(pct, heat, found) {
    const W = canvas.width, H = canvas.height;
    const c = new THREE.Color().setHSL(0.6 - heat * 0.6, 1, 0.5);
    cx.fillStyle = '#06101a';
    cx.fillRect(0, 0, W, H);
    // 雷達圈
    cx.strokeStyle = `#${c.getHexString()}`;
    cx.globalAlpha = 0.35;
    cx.lineWidth = 2;
    for (const r of [18, 34, 50]) {
      cx.beginPath();
      cx.arc(W / 2, H * 0.47, r, 0, PI * 2);
      cx.stroke();
    }
    cx.globalAlpha = 1;
    cx.fillStyle = `#${c.getHexString()}`;
    cx.font = '800 38px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(found ? 'DIG!' : pct < 0 ? '??%' : `${pct}%`, W / 2, H * 0.47);
    // 訊號格
    for (let i = 0; i < 8; i++) {
      cx.fillStyle = i < Math.round(heat * 8) ? `#${c.getHexString()}` : '#1d2a36';
      cx.fillRect(10 + i * 14, H - 18, 11, 12 - (7 - i) * 0.9);
    }
    tex.needsUpdate = true;
  }
  drawScreen(-1, 0, false);

  return {
    root,
    set(h) {
      have = { ...have, ...h };
    },
    hide() {
      have = { detector: false, shovel: false };
      showK = 0;
      root.visible = false;
    },
    signal(pct, heat, found = false) {
      const p = Math.round(pct);
      if (p === last.pct && Math.abs(heat - last.heat) < 0.03 && found === last.found) return;
      last = { pct: p, heat, found };
      drawScreen(p, heat, found);
      tipMat.color.setHSL(0.6 - heat * 0.6, 1, 0.55).multiplyScalar(2.6);
    },
    blink(on) {
      tip.visible = on;
    },
    swing() {
      if (swingT >= 0 && swingT < 0.22) return false;
      swingT = 0;
      return true;
    },
    dig() {
      digT = 0;
    },
    get swinging() { return swingT >= 0 && swingT < 0.3; },
    update(dt, time, moveK = 0) {
      showK += ((have.detector || have.shovel ? 1 : 0) - showK) * Math.min(1, dt * 8);
      root.visible = showK > 0.02;
      det.visible = have.detector;
      shPivot.visible = have.shovel;
      const bob = Math.sin(time * 9) * 0.012 * moveK;
      det.position.set(have.shovel ? 0.08 : 0.24, -0.25 - (1 - showK) * 0.4 + bob, -0.52);
      det.rotation.set(0.25 + Math.sin(time * 2) * 0.02, -0.2, 0.05);
      // 揮鏟：舉高 → 斜斜劈落 → 收返
      let rx = 0, rz = 0, px = 0.34, py = -0.42 - (1 - showK) * 0.5 + bob, pz = -0.62;
      if (have.detector) px = 0.42;
      if (swingT >= 0) {
        swingT += dt;
        const t = swingT;
        if (t < 0.08) {
          const k = t / 0.08;
          rx = 0.9 * k;
          rz = -0.5 * k;
        } else if (t < 0.2) {
          const k = (t - 0.08) / 0.12;
          rx = 0.9 - 2.6 * k;
          rz = -0.5 + 1.1 * k;
          px -= 0.2 * k;
          pz -= 0.15 * k;
        } else if (t < 0.4) {
          const k = (t - 0.2) / 0.2;
          rx = -1.7 * (1 - k);
          rz = 0.6 * (1 - k);
          px -= 0.2 * (1 - k);
          pz -= 0.15 * (1 - k);
        } else swingT = -1;
      }
      if (digT >= 0) {
        digT += dt;
        const t = digT;
        const k = t < 0.15 ? t / 0.15 : t < 0.45 ? 1 - (t - 0.15) / 0.3 : 0;
        rx = -1.3 * k;
        py -= 0.2 * k;
        pz -= 0.25 * k;
        px -= 0.1 * k;
        if (t > 0.45) digT = -1;
      }
      shPivot.position.set(px, py, pz);
      shPivot.rotation.set(rx + 0.1, -0.15, rz + 0.25);
    },
  };
}
