// 🐭 聖誕老鼠（Issue #26，2026-12-01，小朋友：「add some mice Christmas pets」）：方塊（Roblox）風格，同 winterPets2.js 一樣嘅做法
//   🍭 Candy Cane Mouse（Rare）：白毛 + 紅間條、薄荷綠煲呔、捧住一支拐杖糖，尾都係紅白間條（Santa Parade 禮物）
//   🍪 Gingerbread Mouse（Epic）：薑餅老鼠，白色糖霜邊、紅綠軟糖鈕、糖霜笑口（Holly Train 村莊交易）
//   🔔 Jingle Bell Mouse（Legendary）：灰老鼠，Santa 帽、頸掛大金鈴（會搖）、紅綠雪花冷衫、拎住一盞發光燈籠（Holly Train 村莊交易，少見）
// 全部面向 -z。每個回傳 Group：userData.animate(time, moving)、userData.height、userData.move

import * as THREE from 'three';
import { box, pivot, material, cuteEyes, ball } from './modelKit.js';
import { liveEyes, blink, sig, sp, bump, jumpK } from './petKit39.js'; // 🐾 Issue #39：識眨眼大眼 + 簽名動作

const PI = Math.PI;
const glowMat = (color, k = 1.2, extra = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3, ...extra });
const metal = (color, extra = {}) => material(color, { metalness: 0.65, roughness: 0.3, ...extra });
const GOLD = 0xffc93c;
function sparkleCloud(parent, n, { color = 0xffffff, size = 0.08, r = 1, h = 1.5, y0 = 0, speed = 0.4, swirl = 1 } = {}) {
  const pos = new Float32Array(n * 3);
  const seeds = Array.from({ length: n }, (_, i) => ({ a: i * 2.399, k: (i * 0.618) % 1, s: 0.6 + ((i * 7) % 5) / 6, rr: 0.4 + ((i * 13) % 7) / 10 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false;
  parent.add(pts);
  return (t) => {
    for (let i = 0; i < n; i++) {
      const s = seeds[i];
      const k = (s.k + t * speed * s.s) % 1;
      const a = s.a + t * swirl * s.s;
      pos[i * 3] = Math.cos(a) * r * s.rr;
      pos[i * 3 + 1] = y0 + k * h;
      pos[i * 3 + 2] = Math.sin(a) * r * s.rr;
    }
    geo.attributes.position.needsUpdate = true;
  };
}

// 喺 canvas 畫圖案嘅物料（貼住個圓身，唔會好似加塊板咁凸出嚟）
function canvasMat(draw, { w = 128, h = 128, repeat = [1, 1], ...extra } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(...repeat);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, ...extra });
}

// 🐭 老鼠底（三隻共用）：肥圓身、大圓耳、長尾（一節節會擺）、鬚、粉紅鼻、門牙
// opts: fur, belly, earIn, tail(i) → 第 i 節尾嘅顏色, nose, eyes
function mouseBase({ fur, belly, earIn = 0xf8a5c2, tail = () => fur, nose = 0xf06292, iris = 0x3e2723, earRim = null }) {
  const g = new THREE.Group();
  const root = pivot(g);
  const BODY_Y = 0.55;
  // 腳（細細粉紅腳）
  const feet = [-1, 1].map((s) => {
    const p = pivot(root, s * 0.22, 0.14, -0.02);
    box(p, 0.2, 0.12, 0.3, fur, 0, -0.06, -0.06, 0.45);
    box(p, 0.16, 0.05, 0.12, earIn, 0, -0.1, -0.2, 0.4);
    return p;
  });
  const body = pivot(root, 0, BODY_Y, 0.05);
  const bodyMesh = box(body, 0.9, 0.8, 0.95, fur, 0, 0, 0, 0.48); // 肥碌碌
  const bellyMesh = box(body, 0.62, 0.56, 0.2, belly, 0, -0.06, -0.42, 0.45); // 肚
  // 手（細細）
  const arms = [-1, 1].map((s) => {
    const p = pivot(body, s * 0.36, 0.1, -0.36);
    box(p, 0.15, 0.26, 0.15, fur, 0, -0.1, -0.04, 0.45);
    box(p, 0.12, 0.08, 0.12, earIn, 0, -0.24, -0.06, 0.4);
    return p;
  });
  // 頭（尖少少嘅嘴）
  const head = pivot(root, 0, BODY_Y + 0.6, -0.12);
  box(head, 0.78, 0.64, 0.7, fur, 0, 0, 0, 0.46);
  const snout = box(head, 0.42, 0.32, 0.34, fur, 0, -0.1, -0.42, 0.45);
  snout.rotation.x = 0.1;
  box(head, 0.34, 0.2, 0.14, belly, 0, -0.18, -0.5, 0.45);
  const noseM = ball(head, 0.085, 0.07, 0.07, nose, 0, -0.05, -0.62, { roughness: 0.3 });
  box(head, 0.11, 0.08, 0.03, 0xffffff, 0, -0.26, -0.56, 0.3); // 門牙
  box(head, 0.01, 0.08, 0.035, 0xbdbdbd, 0, -0.26, -0.575, 0.1);
  const eyes = liveEyes(head, 0.17, 0.08, -0.35, 0.16, { iris });
  for (const s of [-1, 1]) ball(head, 0.06, 0.04, 0.02, 0, s * 0.27, -0.06, -0.37, material(0xff8a80)); // 面紅紅
  // 鬚（每邊 3 條）
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const w = box(head, 0.36, 0.015, 0.015, 0x5d4037, s * 0.3, -0.1 + (k - 1) * 0.05, -0.52, 0.3);
    w.rotation.z = s * (k - 1) * 0.18;
    w.rotation.y = s * 0.25;
  }
  // 大圓耳
  const ears = [-1, 1].map((s) => {
    const e = pivot(head, s * 0.34, 0.3, 0.02);
    e.rotation.z = s * -0.35;
    ball(e, 0.3, 0.3, 0.07, fur, 0, 0.22, 0);
    ball(e, 0.21, 0.21, 0.04, earIn, 0, 0.22, -0.04);
    if (earRim) ball(e, 0.32, 0.32, 0.05, earRim, 0, 0.22, 0.02);
    return e;
  });
  // 長尾：9 節，向後再向上捲
  const tailRoot = pivot(body, 0, -0.22, 0.46);
  const tailSegs = [];
  let parent = tailRoot;
  for (let k = 0; k < 9; k++) {
    const p = pivot(parent, 0, 0, k === 0 ? 0 : 0.17);
    const r = 0.065 * (1 - k / 11);
    box(p, r * 2, r * 2, 0.2, tail(k), 0, 0, 0.08, 0.45);
    tailSegs.push(p);
    parent = p;
  }
  const base = (t, moving) => {
    const sw = Math.sin(t * 12) * 0.55 * moving;
    feet[0].rotation.x = sw;
    feet[1].rotation.x = -sw;
    root.position.y = Math.abs(Math.sin(t * 12)) * 0.07 * moving + Math.max(0, Math.sin(t * 2.6)) ** 10 * 0.16 * (1 - moving); // 企定就間中跳一跳
    body.rotation.z = Math.sin(t * 12) * 0.05 * moving;
    head.rotation.z = Math.sin(t * 1.7) * 0.07;
    head.rotation.x = Math.sin(t * 2.3) * 0.04;
    noseM.scale.set(0.085 + Math.sin(t * 18) * 0.008, 0.07, 0.07); // 鼻郁郁
    ears.forEach((e, i) => (e.rotation.x = (t % 3.7) < 0.15 && i === 0 ? -0.35 : Math.sin(t * 2 + i) * 0.05)); // 耳仔間中郁一下
    tailSegs.forEach((p, k) => {
      p.rotation.x = k === 0 ? -0.35 : -0.12 - k * 0.02;
      p.rotation.y = Math.sin(t * 3 - k * 0.5) * (0.12 + k * 0.025) * (1 + moving);
    });
  };
  // 🐾 Issue #39 簽名動作（三隻共用）：企起身用後腳企、鼻同鬚狂郁咁嗅，再用兩隻手仔洗面；跳：手仔舉高、尾翹起
  // 每隻自己個 animate 最尾叫 groom(t, info)（蓋過手嘅動作）
  const groom = (t, info) => {
    const s = sig(info);
    const k = sp(info);
    const jk = jumpK(info);
    const wash = k < 0 ? 0 : bump(k, 0.4, 0.95);
    body.rotation.x = s * 0.35;
    head.rotation.x += s * 0.25 - wash * 0.35;
    root.position.y += s * 0.12;
    noseM.scale.x *= 1 + Math.sin(t * 40) * 0.15 * s;
    arms.forEach((a, i) => {
      a.rotation.x = a.rotation.x * (1 - wash) + (-2.0 + Math.sin(t * 14 + i * PI) * 0.35) * wash;
      a.rotation.z = (i ? -1 : 1) * 0.35 * wash;
    });
    if (jk > 0) arms.forEach((a, i) => (a.rotation.x -= jk * 1.4));
    tailSegs[0].rotation.x -= jk * 0.5 + s * 0.3;
    blink(eyes, t, 1.3);
  };
  return { g, root, body, head, arms, ears, base, bodyMesh, bellyMesh, groom };
}

// ================= 🍭 Candy Cane Mouse（Rare）=================
function buildCandyCaneMouse() {
  const RED = 0xe53935;
  const WHITE = 0xfafafa;
  const MINT = 0x4cd6a0;
  const m = mouseBase({ fur: WHITE, belly: 0xffeaea, tail: (k) => (k % 2 ? RED : WHITE), nose: 0xff5c8a });
  const { g, body, head, arms, base, bodyMesh } = m;
  // 身：紅白斜紋（拐杖糖）
  bodyMesh.material = canvasMat((x, w, h) => {
    x.fillStyle = '#fafafa';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#e53935';
    for (let i = -h; i < w + h; i += 32) {
      x.beginPath();
      x.moveTo(i, 0);
      x.lineTo(i + 14, 0);
      x.lineTo(i + 14 + h * 0.6, h);
      x.lineTo(i + h * 0.6, h);
      x.fill();
    }
  }, { repeat: [1.5, 1.5], roughness: 0.35 });
  // 薄荷綠煲呔
  const bow = pivot(head, 0, -0.36, -0.28);
  box(bow, 0.12, 0.12, 0.08, MINT, 0, 0, 0, 0.4);
  for (const s of [-1, 1]) box(bow, 0.2, 0.16, 0.06, MINT, s * 0.14, 0, 0, 0.45).rotation.z = s * 0.35;
  // 拐杖糖（捧喺前面）：直身 + 頂彎
  const cane = pivot(body, 0.46, -0.2, -0.42); // 右手邊
  cane.rotation.z = -0.15;
  for (let i = 0; i < 7; i++) box(cane, 0.1, 0.12, 0.1, i % 2 ? RED : WHITE, 0, -0.3 + i * 0.12, 0, 0.3);
  for (let i = 0; i < 5; i++) {
    const a = (i / 4) * PI;
    box(cane, 0.1, 0.1, 0.1, i % 2 ? WHITE : RED, -0.14 + Math.cos(a) * 0.14, 0.52 + Math.sin(a) * 0.14, 0, 0.3);
  }
  const sparkle = sparkleCloud(g, 12, { color: 0xffcdd2, size: 0.06, r: 0.8, h: 1.6, y0: 0.2, speed: 0.3, swirl: 0.8 });
  g.userData.animate = (t, moving, info) => {
    base(t, moving);
    arms.forEach((a, i) => (a.rotation.x = -0.7 + Math.sin(t * 2 + i) * 0.05));
    cane.rotation.z = -0.15 + Math.sin(t * 2.2) * 0.08;
    bow.rotation.z = Math.sin(t * 3) * 0.08;
    m.groom(t, info);
    sparkle(t);
  };
  g.userData.move = 'walk';
  g.userData.height = 1.8;
  g.userData.signature = true;
  g.scale.setScalar(1.05);
  return g;
}

// ================= 🍪 Gingerbread Mouse（Epic）=================
function buildGingerbreadMouse() {
  const GINGER = 0xb86a2c;
  const ICING = 0xfffaf0;
  const m = mouseBase({ fur: GINGER, belly: 0xc97c3c, earIn: 0xd99055, tail: (k) => (k % 3 === 2 ? ICING : GINGER), nose: 0xd32f2f, iris: 0x1a1a1a, earRim: ICING });
  const { g, body, head, arms, base } = m;
  // 糖霜：手腕、腳腕、肚邊之字線
  for (const a of arms) box(a, 0.17, 0.04, 0.17, ICING, 0, -0.16, -0.04, 0.4);
  // 肚：波浪糖霜邊（畫上去）
  m.bellyMesh.material = canvasMat((x, w, h) => {
    x.fillStyle = '#c97c3c';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#fffaf0';
    x.lineWidth = 7;
    x.lineCap = 'round';
    x.beginPath();
    const pad = 16;
    for (let i = 0; i <= 40; i++) {
      const k = i / 40;
      const per = k * 4;
      const side = Math.floor(per) % 4;
      const f = per - Math.floor(per);
      const wob = Math.sin(f * Math.PI * 6) * 4;
      const pts = [[pad + f * (w - 2 * pad), pad + wob], [w - pad + wob, pad + f * (h - 2 * pad)], [w - pad - f * (w - 2 * pad), h - pad + wob], [pad + wob, h - pad - f * (h - 2 * pad)]][side];
      if (i === 0) x.moveTo(...pts);
      else x.lineTo(...pts);
    }
    x.closePath();
    x.stroke();
  }, { roughness: 0.6 });
  // 紅綠軟糖鈕
  [0xe53935, 0x43a047, 0xe53935].forEach((c, i) => ball(body, 0.07, 0.07, 0.05, 0, 0, 0.12 - i * 0.18, -0.53, glowMat(c, 0.25, { roughness: 0.15 })));
  // 糖霜笑口 + 糖霜眉
  for (const s of [-1, 1]) box(head, 0.035, 0.035, 0.03, ICING, s * 0.34, 0.12, -0.36, 0.3); // 面頰兩點糖霜
  // 頭頂一粒糖霜櫻桃
  ball(head, 0.09, 0.09, 0.09, 0, 0, 0.38, 0.02, glowMat(0xd50000, 0.2, { roughness: 0.15 }));
  box(head, 0.02, 0.1, 0.02, 0x2e7d32, 0.02, 0.5, 0.02, 0.3);
  // 金色閃粉（啱啱焗好）
  const sparkle = sparkleCloud(g, 16, { color: 0xffe0a3, size: 0.07, r: 0.85, h: 1.7, y0: 0.2, speed: 0.25, swirl: 0.7 });
  g.userData.animate = (t, moving, info) => {
    base(t, moving);
    arms.forEach((a, i) => (a.rotation.x = -0.25 + Math.sin(t * 2.4 + i * PI) * 0.25)); // 揮手
    m.groom(t, info);
    sparkle(t);
  };
  g.userData.move = 'walk';
  g.userData.height = 1.8;
  g.userData.signature = true;
  g.scale.setScalar(1.1);
  return g;
}

// ================= 🔔 Jingle Bell Mouse（Legendary）=================
function buildJingleBellMouse() {
  const GREY = 0xa7a3b0;
  const RED = 0xc62828;
  const GREEN = 0x2e7d32;
  const m = mouseBase({ fur: GREY, belly: 0xece8f2, tail: () => 0xb9a9b6, nose: 0xff6fa0 });
  const { g, root, body, head, arms, base } = m;
  // 紅綠冷衫（雪花白點）
  const sweater = canvasMat((x, w, h) => {
    x.fillStyle = '#c62828';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#2e7d32';
    x.fillRect(0, h * 0.12, w, h * 0.12);
    x.fillRect(0, h * 0.76, w, h * 0.12);
    x.fillStyle = '#ffffff';
    for (let i = 0; i < 4; i++) {
      const cx = (i + 0.5) * (w / 4);
      const cy = h * 0.5 + (i % 2 ? 8 : -8);
      for (let a = 0; a < 3; a++) {
        x.save();
        x.translate(cx, cy);
        x.rotate((a * Math.PI) / 3);
        x.fillRect(-10, -1.5, 20, 3);
        x.restore();
      }
    }
    for (let i = 0; i < 8; i++) x.fillRect(i * (w / 8) + 4, h * 0.165, 6, 6);
    for (let i = 0; i < 8; i++) x.fillRect(i * (w / 8) + 4, h * 0.805, 6, 6);
  }, { roughness: 0.85 });
  m.bodyMesh.material = sweater; // 🧶 紅綠雪花冷衫
  m.bellyMesh.material = sweater;
  // 🔔 頸掛大金鈴（會搖）+ 紅色頸帶
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    box(root, 0.22, 0.1, 0.1, RED, Math.sin(a) * 0.34, 0.95, Math.cos(a) * 0.32 - 0.05, 0.3).rotation.y = a;
  }
  const bell = pivot(root, 0, 0.92, -0.42);
  ball(bell, 0.17, 0.16, 0.17, 0, 0, -0.16, 0, metal(GOLD));
  box(bell, 0.2, 0.04, 0.04, 0x5d4410, 0, -0.2, -0.16, 0.4);
  ball(bell, 0.04, 0.04, 0.04, 0, 0, -0.3, 0, metal(0x8d6e00));
  // 🎅 Santa 帽：白毛邊 + 紅帽（向後彎）+ 白波波
  box(head, 0.74, 0.13, 0.66, 0xfafafa, 0, 0.3, 0.02, 0.45);
  const hat1 = pivot(head, 0, 0.36, 0.04);
  box(hat1, 0.56, 0.28, 0.5, RED, 0, 0.13, 0, 0.4);
  const hat2 = pivot(hat1, 0, 0.26, 0.02);
  hat2.rotation.x = 0.5;
  box(hat2, 0.36, 0.28, 0.32, RED, 0, 0.13, 0, 0.4);
  const hat3 = pivot(hat2, 0, 0.26, 0);
  hat3.rotation.x = 0.7;
  box(hat3, 0.2, 0.26, 0.2, RED, 0, 0.12, 0, 0.4);
  ball(hat3, 0.12, 0.12, 0.12, 0xffffff, 0, 0.3, 0);
  // 耳仔穿過帽（帽喺兩隻耳中間）→ 耳仔向外打開少少
  m.ears.forEach((e, i) => (e.position.x *= 1.12));
  // 🏮 發光燈籠（右手）
  const lantern = pivot(arms[1], 0, -0.26, -0.1);
  box(lantern, 0.03, 0.14, 0.03, 0x3e2723, 0, -0.06, 0, 0.2);
  box(lantern, 0.2, 0.05, 0.2, 0x3e2723, 0, -0.16, 0, 0.3);
  const LIGHT = glowMat(0xffd36b, 2.2);
  box(lantern, 0.16, 0.2, 0.16, 0xffffff, 0, -0.29, 0, 0.25).material = LIGHT;
  box(lantern, 0.2, 0.05, 0.2, 0x3e2723, 0, -0.42, 0, 0.3);
  const sparkle = sparkleCloud(g, 22, { color: 0xffe082, size: 0.08, r: 0.9, h: 1.9, y0: 0.2, speed: 0.3, swirl: 0.9 });
  g.userData.animate = (t, moving, info) => {
    base(t, moving);
    arms[0].rotation.x = -0.2 + Math.sin(t * 2 + 1) * 0.08;
    arms[1].rotation.x = -0.9 + Math.sin(t * 2) * 0.06;
    lantern.rotation.x = 0.9 + Math.sin(t * 3) * 0.12; // 燈籠吊直
    bell.rotation.z = Math.sin(t * (moving ? 14 : 5)) * (moving ? 0.45 : 0.18); // 🔔 叮噹
    hat2.rotation.x = 0.5 + Math.sin(t * 4) * 0.1;
    hat3.rotation.x = 0.7 + Math.sin(t * 4 - 0.6) * 0.18;
    LIGHT.emissiveIntensity = 2 + Math.sin(t * 6) * 0.3 + Math.sin(t * 17) * 0.15;
    m.groom(t, info);
    sparkle(t);
  };
  g.userData.move = 'walk';
  g.userData.height = 2.1;
  g.userData.signature = true;
  g.scale.setScalar(1.12);
  return g;
}

export const XMAS_MICE_MODELS = {
  'Candy Cane Mouse': buildCandyCaneMouse,
  'Gingerbread Mouse': buildGingerbreadMouse,
  'Jingle Bell Mouse': buildJingleBellMouse,
};
