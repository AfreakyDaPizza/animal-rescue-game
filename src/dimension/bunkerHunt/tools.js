// 📡 Signal Detector + 🪏 鏟（第一身，掛喺鏡頭）—— Issue #38 第 3a 階段
// 小朋友：「pull out your signal the signal will tell you how close you are at ??% and at 100% a shovel will appear and you dig」
// 2026-12-10 小朋友：「the shovel is flipped」「why is the detector stick with shovel」
//   → 鏟重做：隻手揸住鏟柄，鏟頭向前、向下（好似真係揸住把鏟咁）；一次淨係拎一樣（1 = 📡、2 = 🪏），換嘢有收埋／拎出動畫。
//
// const tools = createTools(view)
//   tools.equip('detector' | 'shovel' | null)   // 拎住邊樣（換嘢會先收埋舊嗰樣再拎新嗰樣）
//   tools.set({ detector, shovel })              // 舊 API：邊樣 true 就拎邊樣（兩樣都 false = 收埋）
//   tools.held                                   // 而家手上係咩（換緊嘢 = 新嗰樣）
//   tools.signal(pct, heat, found)               // 螢幕：??% + 冷（藍）→ 熱（紅）
//   tools.blink(on)                              // 天線燈閃（嘟一聲）
//   tools.swing() / tools.dig()                  // 揮鏟 / 掘一下（swing 冷卻緊就回 false）
//   tools.update(dt, time, moveK)

import * as THREE from 'three';

const PI = Math.PI;
const clamp = THREE.MathUtils.clamp;
const ease = (t) => t * t * (3 - 2 * t);
const out3 = (t) => 1 - (1 - t) ** 3;

// 鏟頭外形（平面，向 -z 伸出去；y 係厚度）
function bladeGeo() {
  const s = new THREE.Shape();
  s.moveTo(-0.16, 0);
  s.lineTo(0.16, 0);
  s.lineTo(0.17, -0.3);
  s.quadraticCurveTo(0.12, -0.42, 0, -0.47);
  s.quadraticCurveTo(-0.12, -0.42, -0.17, -0.3);
  s.lineTo(-0.16, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.024, bevelEnabled: false, curveSegments: 4 });
  g.rotateX(-PI / 2); // shape 嘅 y → -z；厚度 → y
  g.translate(0, -0.012, 0);
  return g;
}

export function createTools(view) {
  const root = new THREE.Group();
  root.name = 'kdhTools';
  root.visible = false;
  view.add(root);

  // 共用物料
  const wood = new THREE.MeshStandardMaterial({ color: 0x9c6b43, roughness: 0.8 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x6e4a2c, roughness: 0.85 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xdfe7ef, roughness: 0.3, metalness: 0.25, emissive: 0x34404e });
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x6d7682, roughness: 0.4, metalness: 0.35 });
  const red = new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.5 });
  const glove = new THREE.MeshStandardMaterial({ color: 0x6d4428, roughness: 0.9 });
  const gloveCuff = new THREE.MeshStandardMaterial({ color: 0xe8e2d6, roughness: 1 });
  const sleeve = new THREE.MeshStandardMaterial({ color: 0x2e6b4a, roughness: 0.9 });
  const dirtMat = new THREE.MeshStandardMaterial({ color: 0x6d4c35, roughness: 1, flatShading: true });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf2f7ff, roughness: 1, flatShading: true });
  const box = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    return m;
  };
  // 一隻手（手套 + 衫袖）：手掌喺 (0, 0, 0) 揸住 z 方向嘅柄
  function hand() {
    const h = new THREE.Group();
    h.add(box(0.13, 0.12, 0.15, glove, 0, 0, 0)); // 手掌包住條柄
    h.add(box(0.05, 0.05, 0.13, glove, -0.075, 0.035, -0.005)); // 手指
    h.add(box(0.14, 0.05, 0.07, gloveCuff, 0.01, -0.035, 0.1, 0.4)); // 手套口（毛邊）
    const arm = box(0.15, 0.15, 0.5, sleeve, 0.05, -0.12, 0.33, 0.45); // 衫袖（伸返去鏡頭下面）
    h.add(arm);
    return h;
  }

  // ---------- 🪏 Shovel ----------
  // 本地：手喺 (0,0,0)，柄向 -z 伸出去，鏟頭喺最前（z ≈ -1.0 → -1.5），D 柄喺後面 (+z)
  const shovel = new THREE.Group();
  {
    shovel.add(box(0.05, 0.05, 1.36, wood, 0, 0, -0.26)); // 柄：z +0.42 → -0.94
    shovel.add(box(0.056, 0.056, 0.05, woodDark, 0, 0, -0.62)); // 柄上兩條深色帶
    shovel.add(box(0.056, 0.056, 0.05, woodDark, 0, 0, 0.18));
    // D 柄（紅色，喺後面）
    shovel.add(box(0.03, 0.03, 0.14, red, -0.055, 0, 0.47, 0, 0.35));
    shovel.add(box(0.03, 0.03, 0.14, red, 0.055, 0, 0.47, 0, -0.35));
    shovel.add(box(0.15, 0.035, 0.035, red, 0, 0, 0.545));
    // 鐵頸 + 鏟頭（微微向下彎）
    shovel.add(box(0.075, 0.075, 0.16, steelDark, 0, 0, -0.98));
    const head = new THREE.Group();
    head.position.set(0, -0.005, -1.04);
    head.rotation.x = -0.42; // 鏟頭向下彎（望到鏟面）
    head.scale.setScalar(1.2);
    const blade = new THREE.Mesh(bladeGeo(), steel);
    head.add(blade);
    head.add(box(0.33, 0.02, 0.05, steelDark, 0, 0.015, -0.02)); // 鏟頭上面嘅腳踏邊
    for (const s of [-1, 1]) head.add(box(0.018, 0.05, 0.3, steel, s * 0.162, 0.02, -0.16, 0, 0, s * -0.25)); // 兩邊翹起
    const glint = box(0.24, 0.01, 0.025, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 2.1, 2.5), toneMapped: false }), 0, 0.016, -0.12);
    head.add(glint);
    // 掘嘢嗰陣鏟頭上面嘅泥 + 雪
    const clump = new THREE.Group();
    clump.add(box(0.2, 0.09, 0.2, dirtMat, 0, 0.055, -0.22, 0.2, 0.4));
    clump.add(box(0.13, 0.07, 0.12, dirtMat, 0.05, 0.1, -0.18, -0.3, 0.9));
    clump.add(box(0.12, 0.05, 0.11, snowMat, -0.05, 0.11, -0.27, 0.1, 0.2));
    clump.visible = false;
    head.add(clump);
    shovel.add(head);
    shovel.userData = { head, clump };
    shovel.add(hand()); // 右手揸喺 z = 0
    // 左手（揸前面少少，掘嗰陣先見到多啲）
    const lh = hand();
    lh.position.set(-0.02, 0, -0.42);
    lh.rotation.set(0, 0, 0.6);
    lh.children[3].visible = false; // 唔使衫袖（出晒畫面）
    shovel.add(lh);
  }
  const shPivot = new THREE.Group();
  shPivot.add(shovel);
  root.add(shPivot);

  // ---------- 📡 Detector ----------
  const det = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ color: 0xffb300, roughness: 0.5, metalness: 0.15 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.6, metalness: 0.3 });
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 112;
  const cx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const screenMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  screenMat.color.setScalar(1.5);
  const tipMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.2, 2.8), toneMapped: false });
  const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.2, 2.8), toneMapped: false });
  let tip, antenna, dish;
  {
    det.add(box(0.22, 0.3, 0.07, shell, 0, 0, 0)); // 身
    for (const [x, y] of [[-0.1, 0.135], [0.1, 0.135], [-0.1, -0.135], [0.1, -0.135]]) det.add(box(0.045, 0.045, 0.085, dark, x, y, 0)); // 膠角
    det.add(box(0.18, 0.16, 0.02, dark, 0, 0.04, 0.035)); // 螢幕框
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.155, 0.135), screenMat);
    screen.position.set(0, 0.04, 0.047);
    det.add(screen);
    for (const s of [-1, 1]) det.add(box(0.012, 0.2, 0.02, stripMat, s * 0.112, 0.02, 0.02)); // 兩邊發光條（冷藍 → 熱紅）
    const btns = [0xe53935, 0x43a047, 0x1e88e5].map((c, i) => box(0.035, 0.03, 0.02, new THREE.MeshBasicMaterial({ color: c }), -0.055 + i * 0.055, -0.09, 0.037));
    det.add(...btns);
    det.add(box(0.1, 0.2, 0.08, dark, 0, -0.24, -0.01, -0.15)); // 揸手
    det.add(box(0.11, 0.02, 0.09, shell, 0, -0.16, -0.01)); // 揸手頂
    antenna = new THREE.Group();
    antenna.position.set(0.075, 0.15, -0.005);
    antenna.add(box(0.016, 0.24, 0.016, dark, 0, 0.12, 0));
    tip = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), tipMat);
    tip.position.y = 0.25;
    antenna.add(tip);
    det.add(antenna);
    dish = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.02, 0.045, 10, 1, true), dark);
    dish.position.set(-0.045, 0.19, 0);
    dish.rotation.x = -0.5;
    det.add(dish);
    const h = hand();
    h.position.set(0, -0.25, 0);
    h.rotation.set(PI / 2, 0, 0); // 揸住個直嘅揸手
    det.add(h);
  }
  const detPivot = new THREE.Group();
  detPivot.add(det);
  root.add(detPivot);

  // ---------- 狀態 ----------
  let want = null; // 想拎邊樣
  let held = null; // 手上而家係邊樣
  let showK = 0; // 0 = 收埋（喺畫面下面），1 = 拎住
  let swingT = -1;
  let digT = -1;
  let pingT = 9;
  let last = { pct: -1, heat: -1, found: false };
  const sway = { x: 0, y: 0, lastYaw: null, lastPitch: 0 };
  const _e = new THREE.Euler(0, 0, 0, 'YXZ');

  function drawScreen(pct, heat, found) {
    const W = canvas.width, H = canvas.height;
    const c = new THREE.Color().setHSL(0.6 - heat * 0.6, 1, 0.5);
    const hex = `#${c.getHexString()}`;
    cx.fillStyle = '#06101a';
    cx.fillRect(0, 0, W, H);
    cx.strokeStyle = hex;
    cx.globalAlpha = 0.35;
    cx.lineWidth = 2;
    for (const r of [18, 34, 50]) {
      cx.beginPath();
      cx.arc(W / 2, H * 0.47, r, 0, PI * 2);
      cx.stroke();
    }
    cx.globalAlpha = 1;
    cx.fillStyle = hex;
    cx.font = '800 38px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(found ? 'DIG!' : pct < 0 ? '??%' : `${pct}%`, W / 2, H * 0.47);
    for (let i = 0; i < 8; i++) {
      cx.fillStyle = i < Math.round(heat * 8) ? hex : '#1d2a36';
      cx.fillRect(10 + i * 14, H - 18, 11, 12 - (7 - i) * 0.9);
    }
    tex.needsUpdate = true;
  }
  drawScreen(-1, 0, false);

  function equip(k) {
    want = k || null;
  }

  return {
    root,
    equip,
    set(h) {
      // 舊 API（hunt.js 用）：邊樣 true 就拎邊樣
      equip(h.detector ? 'detector' : h.shovel ? 'shovel' : null);
    },
    get held() { return want; },
    hide() {
      want = held = null;
      showK = 0;
      swingT = digT = -1;
      root.visible = false;
    },
    signal(pct, heat, found = false) {
      const p = Math.round(pct);
      if (p === last.pct && Math.abs(heat - last.heat) < 0.03 && found === last.found) return;
      last = { pct: p, heat, found };
      drawScreen(p, heat, found);
      tipMat.color.setHSL(0.6 - heat * 0.6, 1, 0.55).multiplyScalar(2.6);
      stripMat.color.copy(tipMat.color).multiplyScalar(0.8);
    },
    blink(on) {
      tip.visible = on;
      if (on) pingT = 0;
    },
    swing() {
      if (held !== 'shovel' || want !== 'shovel' || showK < 0.6) return false;
      if (swingT >= 0 && swingT < 0.3) return false;
      swingT = 0;
      digT = -1;
      return true;
    },
    dig() {
      digT = 0;
      swingT = -1;
    },
    get swinging() { return swingT >= 0 && swingT < 0.3; },
    update(dt, time, moveK = 0) {
      // 換嘢：舊嗰樣收落去 → 換 → 新嗰樣拎上嚟
      if (held !== want) {
        showK -= dt * 7;
        if (showK <= 0 || !held) {
          showK = 0;
          held = want;
          swingT = -1; // 掘緊（digT）就留住：拎出鏟之後即刻掘
        }
      } else if (held) showK = Math.min(1, showK + dt * 5.5);
      root.visible = !!held && showK > 0.01;
      shPivot.visible = held === 'shovel';
      detPivot.visible = held === 'detector';
      if (!root.visible) return;
      const k = out3(showK);
      const drop = 1 - k;
      // 📱 直向手機（畫面窄）：拎嘅嘢移入少少、細少少，唔好走出畫面
      const narrow = view.aspect < 1 ? Math.max(0.5, view.aspect) : 1;
      root.scale.setScalar(narrow < 1 ? 0.85 : 1);

      // 鏡頭轉嘅時候件嘢慢少少跟（sway）
      _e.setFromQuaternion(view.quaternion, 'YXZ');
      if (sway.lastYaw == null) { sway.lastYaw = _e.y; sway.lastPitch = _e.x; }
      let dy = _e.y - sway.lastYaw;
      if (dy > PI) dy -= PI * 2;
      if (dy < -PI) dy += PI * 2;
      const dp = _e.x - sway.lastPitch;
      sway.lastYaw = _e.y;
      sway.lastPitch = _e.x;
      const f = Math.min(1, dt * 10);
      sway.x += (clamp(-dy * 1.6, -0.08, 0.08) - sway.x) * f;
      sway.y += (clamp(-dp * 1.6, -0.06, 0.06) - sway.y) * f;
      sway.x *= 1 - Math.min(1, dt * 6);
      sway.y *= 1 - Math.min(1, dt * 6);

      // 行路搖（8 字）+ 唞氣
      const bx = Math.sin(time * 6.5) * 0.018 * moveK;
      const by = -Math.abs(Math.cos(time * 6.5)) * 0.022 * moveK + Math.sin(time * 1.8) * 0.006;

      if (held === 'detector') {
        pingT += dt;
        const ping = pingT < 0.18 ? Math.sin((pingT / 0.18) * PI) : 0;
        detPivot.position.set(0.2 * narrow + bx + sway.x, -0.22 + by + sway.y - drop * 0.45, -0.56);
        detPivot.rotation.set(0.22 + Math.sin(time * 2) * 0.015 - drop * 0.6, -0.22 + sway.x * 2, 0.05 - drop * 0.4);
        det.scale.setScalar(1 + ping * 0.04);
        antenna.rotation.z = Math.sin(time * 3.1) * 0.06 + sway.x * 3;
        antenna.rotation.x = Math.sin(time * 2.3) * 0.04 - moveK * Math.cos(time * 6.5) * 0.08;
        dish.rotation.y = time * 1.2;
        return;
      }

      // ---------- 🪏 ----------
      // 拎住嘅姿勢：手喺右下角，鏟頭伸去前面、向下（指去畫面中間下面）
      let px = 0.3 * narrow + bx + sway.x, py = -0.31 + by + sway.y - drop * 0.55, pz = -0.42;
      let rx = -0.3 + Math.sin(time * 1.8) * 0.012, ry = 0.38 + sway.x * 1.5, rz = -0.22;
      rx -= drop * 0.9;
      const head = shovel.userData.head;
      const clump = shovel.userData.clump;
      clump.visible = false;
      if (swingT >= 0) {
        // 揮：舉起（預備）→ 斜斜劈落（快）→ 跟住甩過去 → 收返
        swingT += dt;
        const t = swingT;
        if (t < 0.11) {
          const a = ease(t / 0.11);
          rx += 0.95 * a;
          ry -= 0.25 * a;
          rz -= 0.35 * a;
          px += 0.06 * a;
          py += 0.1 * a;
          pz += 0.08 * a;
        } else if (t < 0.22) {
          const a = out3((t - 0.11) / 0.11);
          rx += 0.95 - 1.55 * a;
          ry += -0.25 + 0.6 * a;
          rz += -0.35 + 0.75 * a;
          px += 0.06 - 0.2 * a;
          py += 0.1 - 0.14 * a;
          pz += 0.08 - 0.3 * a;
        } else if (t < 0.48) {
          const a = ease((t - 0.22) / 0.26);
          rx += -0.6 * (1 - a);
          ry += 0.35 * (1 - a);
          rz += 0.4 * (1 - a);
          px += -0.14 * (1 - a);
          py += -0.04 * (1 - a);
          pz += -0.22 * (1 - a);
        } else swingT = -1;
      }
      if (digT >= 0) {
        // 掘：插落去 → 撬起（鏟頭有泥）→ 甩去旁邊 → 收返
        digT += dt;
        const t = digT;
        if (t < 0.13) {
          const a = ease(t / 0.13);
          rx -= 0.35 * a;
          py -= 0.12 * a;
          pz -= 0.3 * a;
          px -= 0.08 * a;
        } else if (t < 0.32) {
          const a = ease((t - 0.13) / 0.19);
          rx += -0.35 + 0.95 * a;
          py += -0.12 + 0.18 * a;
          pz += -0.3 + 0.22 * a;
          px -= 0.08;
          clump.visible = true;
        } else if (t < 0.46) {
          const a = ease((t - 0.32) / 0.14);
          rx += 0.6 - 0.2 * a;
          ry -= 0.7 * a;
          rz += 0.5 * a;
          py += 0.06;
          pz -= 0.08;
          px += -0.08 + 0.12 * a;
          clump.visible = a < 0.45;
        } else if (t < 0.66) {
          const a = ease((t - 0.46) / 0.2);
          rx += 0.4 * (1 - a);
          ry -= 0.7 * (1 - a);
          rz += 0.5 * (1 - a);
          py += 0.06 * (1 - a);
          pz -= 0.08 * (1 - a);
          px += 0.04 * (1 - a);
        } else digT = -1;
      }
      head.rotation.z = 0;
      shPivot.position.set(px, py, pz);
      shPivot.rotation.set(rx, ry, rz);
    },
  };
}
