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
//   tools.swing(gap?) / tools.dig()              // 揮鏟 / 掘一下（swing 冷卻緊就回 false；gap = 兩下之間最少幾秒）
//   tools.addGear(id, obj, kind)                 // 🔨🏏🧤 Hit Gear 模型（hitGearModels.js）；之後 equip(id) 拎住（Issue #38 2026-12-12）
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
  // 2026-12-10 v3（Issue #38 12:12「SHOVELS KINDA WEIRD」）：以前鏟頭平放喺前面好似塊船槳、兩隻手套好大舊。
  //   而家好似真係揸住把鏟：右手揸住紅色 D 柄（畫面右下），條柄斜斜向前、向下，鏟頭喺畫面中間下面
  //   插向雪地，望到鏟面（有凹位、兩邊翹起、鐵邊閃光）；左手揸喺柄中間。
  // 本地（shovel 自己）：D 柄喺 (0,0,0)，柄沿 -y 伸落去，鏟頭喺 y -1.04 → -1.44，鏟面（凹入去嗰面）向 -z
  const SH_HAND = new THREE.Vector3(0, 0, 0); // shPivot 原點 = 右手
  const SH_DIR = new THREE.Vector3(-0.42, -0.2, -0.9).normalize(); // 柄由右手指去鏟頭嘅方向（鏡頭座標）
  const shovel = new THREE.Group();
  {
    // D 柄（紅色）+ 柄頂鐵箍
    shovel.add(box(0.15, 0.035, 0.035, red, 0, 0, 0)); // 揸手橫條（右手揸喺度）
    for (const s of [-1, 1]) shovel.add(box(0.028, 0.15, 0.03, red, s * 0.062, -0.07, 0, 0, 0, s * 0.32)); // D 兩邊
    shovel.add(box(0.06, 0.05, 0.06, steelDark, 0, -0.15, 0)); // 柄頂鐵箍
    // 木柄（兩條深色帶）
    shovel.add(box(0.045, 0.86, 0.045, wood, 0, -0.6, 0));
    shovel.add(box(0.05, 0.04, 0.05, woodDark, 0, -0.42, 0));
    shovel.add(box(0.05, 0.04, 0.05, woodDark, 0, -0.78, 0));
    // 鐵頸
    shovel.add(box(0.07, 0.12, 0.06, steelDark, 0, -1.0, 0.005));
    const head = new THREE.Group();
    head.position.set(0, -1.05, 0);
    head.rotation.x = 0.3; head.scale.setScalar(1.25); // 鏟頭向鏡頭翹起（望到成塊鏟面，唔係淨係睇到條邊）
    // 鏟面：上面闊、下面收尖（bladeGeo 係平放向 -z 嘅形，轉返做企直向 -y）
    const blade = new THREE.Mesh(bladeGeo(), steel);
    blade.rotation.x = PI / 2; // bladeGeo 嘅鏟尖其實喺 +z → 轉去 -y
    blade.scale.set(1.05, 1.05, 1);
    head.add(blade);
    head.add(box(0.34, 0.035, 0.05, steelDark, 0, 0, -0.01)); // 鏟頭頂嘅腳踏邊
    for (const s of [-1, 1]) head.add(box(0.02, 0.32, 0.05, steel, s * 0.17, -0.17, -0.025, 0, 0, s * 0.05)); // 兩邊翹起（凹位）
    head.add(box(0.03, 0.3, 0.012, steelDark, 0, -0.17, -0.02)); // 中間嘅坑
    const glint = box(0.25, 0.02, 0.01, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 2.1, 2.5), toneMapped: false }), 0, -0.44, -0.016); // 鏟口閃光
    head.add(glint);
    // 掘嘢嗰陣鏟面上面嘅泥 + 雪
    const clump = new THREE.Group();
    clump.add(box(0.22, 0.2, 0.1, dirtMat, 0, -0.2, -0.06, 0.2, 0.3));
    clump.add(box(0.13, 0.12, 0.09, dirtMat, 0.05, -0.12, -0.1, -0.3, 0.9));
    clump.add(box(0.12, 0.1, 0.07, snowMat, -0.05, -0.27, -0.11, 0.1, 0.2));
    clump.visible = false;
    head.add(clump);
    shovel.add(head);
    shovel.userData = { head, clump };
    // 成把鏟轉到 SH_DIR：本地 -y → SH_DIR；鏟面闊度（本地 x）保持打橫（同地面平衡），咁鏟面就向上、望到
    const yAx = SH_DIR.clone().negate();
    const xAx = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), yAx).normalize();
    if (xAx.x < 0) xAx.negate();
    const zAx = new THREE.Vector3().crossVectors(xAx, yAx).normalize();
    shovel.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAx, yAx, zAx));
  }
  // 細細隻手套 + 衫袖（衫袖由手腕伸去 `to`，鏡頭座標）
  function gloveArm(at, to, withSleeve = true) {
    const g = new THREE.Group();
    g.position.copy(at);
    g.add(box(0.085, 0.08, 0.1, glove, 0, 0, 0)); // 手掌包住條柄
    g.add(box(0.03, 0.035, 0.09, glove, -0.05, 0.02, 0)); // 拇指
    if (withSleeve) {
      const d = new THREE.Vector3().subVectors(to, at);
      const len = d.length();
      const sl = new THREE.Group();
      sl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
      sl.add(box(0.09, 0.09, 0.05, gloveCuff, 0, 0, 0.06)); // 手套口（毛邊）
      sl.add(box(0.1, 0.1, len, sleeve, 0, 0, 0.06 + len / 2)); // 衫袖
      g.add(sl);
    }
    return g;
  }
  const shPivot = new THREE.Group();
  shPivot.add(shovel);
  // 右手：揸住 D 柄，衫袖去畫面右下角
  shPivot.add(gloveArm(SH_HAND, new THREE.Vector3(0.22, -0.32, 0.3)));
  // 左手：揸喺柄中間，衫袖去畫面下面
  const leftAt = SH_DIR.clone().multiplyScalar(0.5);
  shPivot.add(gloveArm(leftAt, leftAt.clone().add(new THREE.Vector3(-0.3, -0.32, 0.4))));
  shPivot.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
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

  // ---------- 🔨🏏🧤 Hit Gears（Issue #38 2026-12-12：Sacrifice Anvil 嘅 Gear + Plasma Hammer 喺 Bunker 入面都用得）----------
  // hunt.js 起模型再 addGear(id, obj, kind)；kind = 'bat' | 'glove' | 'hammer'（揸法 + 揮法同 Wilderness 一樣）
  const gearPivot = new THREE.Group();
  root.add(gearPivot);
  const gearModels = {};
  let swingLen = 0.48;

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

  // 🛡️ Issue #41：Warden Trader 升級咗嘅樣（換物料顏色，唔使起過）
  //   📡 0 黃 → 1 Warden Signaler 青 → 2 Aurora Tracker 紫（發光）→ 3 Warden's Eye 金（發光）
  //   🪏 0 紅柄鐵鏟 → 1 Steel Spade 藍柄 → 2 Frostbite 冰藍發光鏟口 → 3 Titan Digger 金色發光
  const DET_TIER = [[0xffb300, 0x000000], [0x26c6da, 0x063a40], [0x9c6bff, 0x2a0d6a], [0xeef4f8, 0x2a6f7a]]; // Lv3 = 銀白 + 冰藍光
  const SHO_TIER = [[0xd32f2f, 0xdfe7ef, 0x34404e], [0x1e88e5, 0xe8f1ff, 0x3a4f6a], [0x26c6da, 0xbff4ff, 0x2a8fc0], [0x6d4c00, 0xffd54f, 0x8a5a00]];
  let tierKey = '';
  function tier(detLv = 0, shoLv = 0) {
    const key = `${detLv}|${shoLv}`;
    if (key === tierKey) return;
    tierKey = key;
    const d = DET_TIER[Math.min(DET_TIER.length - 1, detLv | 0)];
    shell.color.setHex(d[0]);
    shell.emissive.setHex(d[1]);
    shell.emissiveIntensity = detLv >= 2 ? 0.6 : 0.3;
    const s = SHO_TIER[Math.min(SHO_TIER.length - 1, shoLv | 0)];
    red.color.setHex(s[0]);
    steel.color.setHex(s[1]);
    steel.emissive.setHex(s[2]);
    steel.emissiveIntensity = shoLv >= 2 ? 0.9 : 1;
  }
  return {
    root,
    equip,
    tier,
    set(h) {
      // 舊 API（hunt.js 用）：邊樣 true 就拎邊樣
      equip(h.detector ? 'detector' : h.shovel ? 'shovel' : null);
    },
    get held() { return want; },
    addGear(id, obj, kind) {
      obj.visible = false;
      obj.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; } });
      gearPivot.add(obj);
      gearModels[id] = { obj, kind };
    },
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
    swing(gap = 0.3) {
      if ((held !== 'shovel' && !gearModels[held]) || want !== held || showK < 0.6) return false;
      if (swingT >= 0 && swingT < gap) return false;
      const kind = gearModels[held]?.kind;
      swingLen = kind === 'hammer' ? 0.75 : kind === 'bat' ? 0.45 : kind === 'glove' ? 0.4 : 0.48;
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
      const gm = gearModels[held];
      gearPivot.visible = !!gm;
      for (const id in gearModels) gearModels[id].obj.visible = id === held;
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

      // ---------- 🔨🏏🧤（姿勢 + 揮法抄 wilderness.js updateHand）----------
      if (gm) {
        const kind = gm.kind;
        const bob = by + sway.y;
        let px = 0.4 * narrow + bx + sway.x, py = -0.5 + bob - drop * 0.5, pz = -0.7, rx = -0.55, ry = -0.15 + sway.x * 1.5, rz = 0.3;
        if (kind === 'hammer') { px = 0.5 * narrow + bx + sway.x; py = -0.78 + bob - drop * 0.5; pz = -0.85; rx = -0.3; ry = -0.35; rz = 0.32; }
        if (kind === 'bat') { px = 0.46 * narrow + bx + sway.x; rx = -0.95; rz = -0.15; }
        if (kind === 'glove') { px = 0.36 * narrow + bx + sway.x; py = -0.42 + bob - drop * 0.5; pz = -0.62; rx = 0; ry = 0.15; rz = 0.1; }
        if (swingT >= 0) {
          swingT += dt;
          const t = swingT;
          if (t >= swingLen) swingT = -1;
          else if (kind === 'bat') {
            if (t < 0.07) { const a = t / 0.07; ry -= 0.9 * a; rz += 0.6 * a; px += 0.08 * a; }
            else if (t < 0.2) { const a = ease((t - 0.07) / 0.13); ry += -0.9 + 2.6 * a; rz += 0.6 - 1.9 * a; px += 0.08 - 0.5 * a; pz -= 0.1 * Math.sin(a * PI); rx += 0.3 * Math.sin(a * PI); }
            else { const a = (t - 0.2) / 0.25; ry += 1.7 * (1 - a); rz += -1.3 * (1 - a); px += -0.42 * (1 - a); }
          } else if (kind === 'glove') {
            if (t < 0.06) { const a = t / 0.06; pz += 0.12 * a; px += 0.05 * a; }
            else if (t < 0.13) { const a = ease((t - 0.06) / 0.07); pz += 0.12 - 0.55 * a; px += 0.05 - 0.25 * a; py += 0.08 * a; }
            else { const a = (t - 0.13) / 0.27; pz -= 0.43 * (1 - a); px -= 0.2 * (1 - a); py += 0.08 * (1 - a); }
          } else {
            if (t < 0.19) { const a = ease(t / 0.19); rx += 1.2 * a; py += 0.2 * a; pz += 0.1 * a; }
            else if (t < 0.26) { const a = (t - 0.19) / 0.07; rx += 1.2 - 2.9 * a; py += 0.2 - 0.4 * a; pz += 0.1 - 0.35 * a; }
            else { const a = (t - 0.26) / 0.49; rx += -1.7 * (1 - a); py += -0.2 * (1 - a); pz -= 0.25 * (1 - a); }
          }
        }
        gearPivot.position.set(px, py, pz);
        gearPivot.rotation.set(rx, ry, rz);
        gm.obj.userData.animate?.(time);
        return;
      }

      // ---------- 🪏 ----------
      // 拎住嘅姿勢：右手（D 柄）喺右下角，條柄斜斜指去畫面中間下面，鏟頭向住雪地（姿勢喺 SH_DIR，呢度係郁嘅量）
      let px = 0.4 * narrow + bx + sway.x, py = -0.3 + by + sway.y - drop * 0.55, pz = -0.56;
      let rx = Math.sin(time * 1.8) * 0.012, ry = sway.x * 1.5, rz = 0;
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
