// 🎨 Plot Skins：📖 Index 獎勵皮膚（Issue #25）— 每個生態區一款、成本 Index 一款、Special Pets 幾款
// 解鎖規則喺 src/data/plotSkinRewards.js；呢度淨係外觀（同 plotSkinsWinter.js 一樣格式）
// 每款 { build() → { root, anim? }, floor(ctx, rand, glowOnly), seed, look, ring }
import * as THREE from 'three';
import { EXTRA_INDEX_SKINS } from './plotSkinsIndex2.js'; // 🎰📢🧬 Issue #38：第 2 批
import { PI, R, GX, GZ, PILLAR_X, M, glowM, B, RB, put, ringPoints, railsBetween, postsAt, gatePillars, greeters, archRing, circle, blob, star, rnd, inDisc } from './plotSkinKit.js';

const cyl = (r1, r2, h, n = 8) => new THREE.CylinderGeometry(r1, r2, h, n);
const fillAll = (ctx, c) => {
  ctx.fillStyle = c;
  ctx.fillRect(-R, -R, R * 2, R * 2);
};
function leafShape(ctx, x, y, len, w, a, col, vein) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -w, len, 0);
  ctx.quadraticCurveTo(len * 0.5, w, 0, 0);
  ctx.fill();
  if (vein) {
    ctx.strokeStyle = vein;
    ctx.lineWidth = 0.02;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len * 0.92, 0);
    ctx.stroke();
  }
  ctx.restore();
}
// 一條「垂低」嘅橫欄（例如繩、絲絨帶）：n 段
function sagRail(g, len, y, sag, r, mat, n = 6) {
  for (let i = 0; i < n; i++) {
    const t0 = i / n;
    const t1 = (i + 1) / n;
    const x0 = (t0 - 0.5) * len;
    const x1 = (t1 - 0.5) * len;
    const y0 = y - Math.sin(t0 * PI) * sag;
    const y1 = y - Math.sin(t1 * PI) * sag;
    put(g, cyl(r, r, Math.hypot(x1 - x0, y1 - y0) + 0.02, 6), mat, (x0 + x1) / 2, (y0 + y1) / 2, 0, 0, 0, Math.atan2(y1 - y0, x1 - x0) + PI / 2);
  }
}
// 間條紋理（黃黑警告線等）
function stripeTex(c1, c2, rx, ry) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(64, 64);
  const a = new THREE.Color(c1);
  const b = new THREE.Color(c2);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const k = (x + y) % 64 < 32 ? a : b;
      img.data.set([k.r * 255, k.g * 255, k.b * 255, 255], (y * 64 + x) * 4);
    }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  return t;
}

// ===================================================================== 🌳 Rainforest Revival
function rainforestFloor(ctx, rand) {
  fillAll(ctx, '#3e5a26');
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = ['#4a3a24', '#35511f', '#4d6b2a', '#2f4a1c'][i % 4];
    ctx.globalAlpha = 0.6;
    const [x, y] = inDisc(rand);
    blob(ctx, rand, x, y, rnd(rand, 0.4, 1.1));
  }
  ctx.globalAlpha = 1;
  const greens = ['#2e7d32', '#43a047', '#66bb6a', '#1b5e20', '#7cb342', '#558b2f'];
  for (let i = 0; i < 520; i++) {
    const [x, y] = inDisc(rand);
    const l = rnd(rand, 0.25, 0.6);
    leafShape(ctx, x, y, l, l * 0.35, rand() * PI * 2, greens[i % greens.length], 'rgba(255,255,255,0.25)');
  }
  for (let i = 0; i < 40; i++) {
    const [x, y] = inDisc(rand, R - 0.5);
    const c = ['#ff5252', '#ffeb3b', '#ff80ab', '#ffffff'][i % 4];
    for (let k = 0; k < 5; k++) {
      ctx.fillStyle = c;
      circle(ctx, x + Math.cos((k / 5) * PI * 2) * 0.08, y + Math.sin((k / 5) * PI * 2) * 0.08, 0.07);
      ctx.fill();
    }
    ctx.fillStyle = '#ff9800';
    circle(ctx, x, y, 0.05);
    ctx.fill();
  }
}
function rainforestSkin() {
  const root = new THREE.Group();
  const wood = M(0x795548, { roughness: 0.9 });
  const dark = M(0x4e342e, { roughness: 0.9 });
  const vine = M(0x388e3c, { roughness: 0.8 });
  const leafs = [M(0x43a047, { roughness: 0.8 }), M(0x2e7d32, { roughness: 0.8 }), M(0x7cb342, { roughness: 0.8 })];
  const flower = [M(0xff5252), M(0xffeb3b), M(0xff80ab)];
  const canopy = (g, y, s, k) => {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2 + k;
      put(g, RB(0.5 * s, 0.12 * s, 0.24 * s, 0.05 * s), leafs[(i + k) % 3], Math.cos(a) * 0.2 * s, y, Math.sin(a) * 0.2 * s, -a, 0, 0.45);
    }
    put(g, RB(0.34 * s, 0.3 * s, 0.34 * s, 0.08 * s), leafs[k % 3], 0, y + 0.1 * s, 0, k);
  };
  const pts = ringPoints(1.3);
  postsAt(root, pts, (g, p) => {
    if (p.k % 3 === 1) {
      // 小樹苗（重新種返嘅樹！）
      put(g, B(0.12, 1.1, 0.12), wood, 0, 0.55, 0);
      put(g, RB(0.7, 0.55, 0.7, 0.15), leafs[p.k % 3], 0, 1.3, 0, p.k);
      put(g, RB(0.5, 0.4, 0.5, 0.12), leafs[(p.k + 1) % 3], 0.1, 1.65, 0.05, p.k * 2);
      put(g, RB(0.3, 0.14, 0.3, 0.05), dark, 0, 0.07, 0);
      return;
    }
    put(g, RB(0.24, 1.35, 0.24, 0.05), wood, 0, 0.675, 0);
    for (let i = 0; i < 7; i++) put(g, B(0.27, 0.06, 0.06), vine, 0, 0.15 + i * 0.17, 0, i * 0.9);
    canopy(g, 1.42, 0.9, p.k);
    put(g, B(0.09, 0.09, 0.09), flower[p.k % 3], 0.1, 1.0, 0.13);
  });
  railsBetween(root, pts, (g, len, i) => {
    put(g, RB(len + 0.05, 0.12, 0.1, 0.04), wood, 0, 0.45, 0);
    put(g, RB(len + 0.05, 0.12, 0.1, 0.04), wood, 0, 0.95, 0);
    for (let k = 0; k < 3; k++) {
      const x = (k / 2 - 0.5) * len * 0.7;
      const h = 0.25 + ((i + k) % 3) * 0.12;
      put(g, B(0.04, h, 0.04), vine, x, 0.95 - h / 2, 0.07);
      put(g, RB(0.16, 0.1, 0.05, 0.02), leafs[(i + k) % 3], x, 0.95 - h, 0.08, 0, 0, 0.6);
    }
  });
  gatePillars(root, (g, s) => {
    put(g, RB(0.46, 4.3, 0.46, 0.08), wood, 0, 2.15, 0);
    for (let i = 0; i < 16; i++) put(g, B(0.5, 0.07, 0.07), vine, 0, 0.2 + i * 0.26, 0, i * 0.8);
    canopy(g, 4.5, 2.0, s > 0 ? 0 : 1);
    for (let i = 0; i < 4; i++) put(g, B(0.12, 0.12, 0.12), flower[i % 3], Math.cos(i * 1.7) * 0.27, 1 + i * 0.8, Math.sin(i * 1.7) * 0.27);
  });
  archRing(root, vine, PILLAR_X, 4.35, 0.12);
  for (let i = 1; i < 10; i++) {
    const a = (i / 10) * PI;
    put(root, RB(0.3, 0.1, 0.18, 0.04), leafs[i % 3], GX + Math.cos(a) * PILLAR_X, 4.35 + Math.sin(a) * PILLAR_X, GZ, 0, 0, a);
    if (i % 2) put(root, B(0.12, 0.12, 0.12), flower[i % 3], GX + Math.cos(a) * PILLAR_X, 4.35 + Math.sin(a) * PILLAR_X + 0.05, GZ - 0.1);
  }
  greeters(root, (g, s) => {
    put(g, B(0.22, 1.8, 0.22), wood, 0, 0.9, 0);
    canopy(g, 1.9, 2.2, s > 0 ? 2 : 0);
  });
  return { root };
}

// ===================================================================== 🐠 Coral Reef
function reefFloor(ctx, rand) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
  g.addColorStop(0, '#26c6da');
  g.addColorStop(0.75, '#00acc1');
  g.addColorStop(0.86, '#4dd0e1');
  g.addColorStop(0.9, '#f3dfa8');
  g.addColorStop(1, '#e8cf8f');
  ctx.fillStyle = g;
  ctx.fillRect(-R, -R, R * 2, R * 2);
  // 水光（caustics）
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 0.05;
  for (let i = 0; i < 160; i++) {
    const [x, y] = inDisc(rand, R - 1.2);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + rnd(rand, -0.4, 0.4), y + rnd(rand, -0.4, 0.4), x + rnd(rand, -0.4, 0.4), y + rnd(rand, -0.4, 0.4), x + rnd(rand, -0.6, 0.6), y + rnd(rand, -0.6, 0.6));
    ctx.stroke();
  }
  // 沙地上嘅細點
  for (let i = 0; i < 300; i++) {
    const a = rand() * PI * 2;
    const d = rnd(rand, R - 1.0, R);
    ctx.fillStyle = rand() < 0.5 ? '#d7b978' : '#fff3d0';
    ctx.fillRect(Math.cos(a) * d, Math.sin(a) * d, 0.05, 0.05);
  }
  // 海草
  for (let i = 0; i < 24; i++) {
    const [x, y] = inDisc(rand, R - 1.5);
    for (let k = 0; k < 4; k++) leafShape(ctx, x, y, rnd(rand, 0.4, 0.7), 0.08, rand() * PI * 2, k % 2 ? '#2e7d32' : '#43a047');
  }
  // 海星 + 貝殼 + 細魚
  for (let i = 0; i < 22; i++) {
    const [x, y] = inDisc(rand, R - 0.4);
    ctx.fillStyle = ['#ff7043', '#ffca28', '#ec407a', '#ab47bc'][i % 4];
    star(ctx, x, y, rnd(rand, 0.16, 0.26), 0.07, 5, rand() * PI);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    circle(ctx, x, y, 0.03);
    ctx.fill();
  }
  for (let i = 0; i < 18; i++) {
    const a = rand() * PI * 2;
    const d = rnd(rand, R - 0.9, R - 0.2);
    ctx.save();
    ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
    ctx.rotate(rand() * PI);
    ctx.fillStyle = i % 2 ? '#fff8e1' : '#ffccbc';
    ctx.beginPath();
    ctx.moveTo(0, 0.12);
    ctx.arc(0, 0, 0.14, PI * 1.1, PI * 1.9);
    ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < 14; i++) {
    const [x, y] = inDisc(rand, R - 1.6);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * PI * 2);
    ctx.fillStyle = ['#ff9800', '#ffeb3b', '#e91e63', '#1e88e5'][i % 4];
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.18, 0.09, 0, 0, PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.15, 0);
    ctx.lineTo(-0.3, -0.09);
    ctx.lineTo(-0.3, 0.09);
    ctx.fill();
    ctx.fillStyle = '#fff';
    circle(ctx, 0.09, -0.02, 0.03);
    ctx.fill();
    ctx.restore();
  }
}
function reefSkin() {
  const root = new THREE.Group();
  const coral = [M(0xff7f8f, { roughness: 0.7 }), M(0xffa726, { roughness: 0.7 }), M(0xba68c8, { roughness: 0.7 }), M(0x4dd0e1, { roughness: 0.7 })];
  const rope = M(0xd7b98a, { roughness: 0.95 });
  const sand = M(0xf0dca0, { roughness: 0.95 });
  const red = M(0xe53935, { roughness: 0.4 });
  const white = M(0xffffff, { roughness: 0.4 });
  const coralTree = (g, s, k) => {
    const m = coral[k % coral.length];
    put(g, RB(0.18 * s, 0.9 * s, 0.18 * s, 0.06 * s), m, 0, 0.45 * s, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * PI * 2 + k;
      const br = put(g, RB(0.13 * s, 0.6 * s, 0.13 * s, 0.05 * s), m, Math.cos(a) * 0.17 * s, 0.85 * s + i * 0.1 * s, Math.sin(a) * 0.17 * s, 0, Math.sin(a) * 0.55, -Math.cos(a) * 0.55);
      br.userData.k = i;
      put(g, RB(0.16 * s, 0.16 * s, 0.16 * s, 0.07 * s), m, Math.cos(a) * 0.32 * s, 1.15 * s + i * 0.1 * s, Math.sin(a) * 0.32 * s);
    }
    put(g, RB(0.2 * s, 0.2 * s, 0.2 * s, 0.08 * s), m, 0, 0.95 * s, 0);
    put(g, RB(0.5 * s, 0.14 * s, 0.5 * s, 0.06 * s), sand, 0, 0.07 * s, 0);
  };
  const buoy = (g, x, y, z, s = 1) => {
    put(g, new THREE.SphereGeometry(0.15 * s, 10, 8), red, x, y, z);
    put(g, cyl(0.152 * s, 0.152 * s, 0.07 * s, 10), white, x, y, z);
  };
  const pts = ringPoints(1.45);
  postsAt(root, pts, (g, p) => {
    if (p.k % 2) coralTree(g, 1.65, p.k);
    else {
      put(g, cyl(0.12, 0.14, 1.2), M(0x8d6e63, { roughness: 0.9 }), 0, 0.6, 0);
      coralTree(g, 0.7, p.k + 1);
      put(g, cyl(0.13, 0.13, 0.06), rope, 0, 0.88, 0);
      put(g, cyl(0.13, 0.13, 0.06), rope, 0, 0.45, 0);
      put(g, RB(0.18, 0.18, 0.08, 0.04), [coral[1], coral[2]][p.k % 4 ? 0 : 1], 0, 1.05, 0.14, 0, 0, PI / 4); // 海星
    }
  });
  railsBetween(root, pts, (g, len, i) => {
    sagRail(g, len, 0.88, 0.12, 0.04, rope, 5);
    sagRail(g, len, 0.45, 0.08, 0.035, rope, 4);
    if (i % 2 === 0) buoy(g, 0, 0.72, 0.03);
  });
  gatePillars(root, (g, s) => {
    put(g, cyl(0.24, 0.3, 4.3), M(0x8d6e63, { roughness: 0.9 }), 0, 2.15, 0);
    for (const y of [1.0, 2.0, 3.0, 4.0]) put(g, cyl(0.26, 0.26, 0.1), rope, 0, y, 0);
    coralTree(g, 1.6, s > 0 ? 0 : 2);
    const ring = put(g, new THREE.TorusGeometry(0.42, 0.13, 8, 20), red, 0, 2.3, 0.3);
    ring.userData = {};
    for (let i = 0; i < 4; i++) put(g, B(0.16, 0.3, 0.3), white, Math.cos((i / 4) * PI * 2 + PI / 4) * 0.42, 2.3 + Math.sin((i / 4) * PI * 2 + PI / 4) * 0.42, 0.3, 0, 0, (i / 4) * PI * 2 + PI / 4);
  });
  archRing(root, rope, PILLAR_X, 4.35, 0.1);
  for (let i = 1; i < 6; i++) buoy(root, GX + Math.cos((i / 6) * PI) * PILLAR_X, 4.35 + Math.sin((i / 6) * PI) * PILLAR_X - 0.2, GZ - 0.05, 0.9);
  greeters(root, (g, s) => coralTree(g, 2.0, s > 0 ? 3 : 0));
  return { root };
}

// ===================================================================== 🐦 Bird Sanctuary
function birdsFloor(ctx, rand) {
  fillAll(ctx, '#7cb342');
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = ['#8bc34a', '#689f38', '#9ccc65', '#7cb342'][i % 4];
    ctx.globalAlpha = 0.7;
    const [x, y] = inDisc(rand);
    blob(ctx, rand, x, y, rnd(rand, 0.3, 1));
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 0.025;
  for (let i = 0; i < 2000; i++) {
    const [x, y] = inDisc(rand);
    ctx.strokeStyle = ['#558b2f', '#9ccc65', '#33691e', '#aed581'][i % 4];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rnd(rand, -0.04, 0.04), y - rnd(rand, 0.08, 0.16));
    ctx.stroke();
  }
  // 小花
  for (let i = 0; i < 70; i++) {
    const [x, y] = inDisc(rand);
    ctx.fillStyle = ['#ffffff', '#fff176', '#f48fb1', '#b39ddb'][i % 4];
    for (let k = 0; k < 4; k++) {
      circle(ctx, x + Math.cos(k * PI / 2) * 0.05, y + Math.sin(k * PI / 2) * 0.05, 0.045);
      ctx.fill();
    }
  }
  // 羽毛
  for (let i = 0; i < 30; i++) {
    const [x, y] = inDisc(rand, R - 0.6);
    const c = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa', '#ff7043'][i % 6];
    leafShape(ctx, x, y, 0.45, 0.1, rand() * PI * 2, c, 'rgba(255,255,255,0.7)');
  }
  // 雀巢 + 蛋
  for (let i = 0; i < 7; i++) {
    const [x, y] = inDisc(rand, R - 1.5);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    circle(ctx, x + 0.06, y + 0.08, 0.42);
    ctx.fill();
    ctx.strokeStyle = '#8d6e63';
    ctx.lineWidth = 0.14;
    circle(ctx, x, y, 0.32);
    ctx.stroke();
    ctx.strokeStyle = '#5d4037';
    ctx.lineWidth = 0.03;
    for (let k = 0; k < 14; k++) {
      const a = rand() * PI * 2;
      ctx.beginPath();
      ctx.arc(x, y, rnd(rand, 0.26, 0.38), a, a + 0.7);
      ctx.stroke();
    }
    ctx.fillStyle = '#6d4c41';
    circle(ctx, x, y, 0.24);
    ctx.fill();
    for (const [dx, dy] of [[-0.08, -0.04], [0.08, -0.02], [0, 0.08]]) {
      ctx.fillStyle = '#81d4fa';
      ctx.beginPath();
      ctx.ellipse(x + dx, y + dy, 0.07, 0.09, 0.4, 0, PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      circle(ctx, x + dx - 0.02, y + dy - 0.03, 0.02);
      ctx.fill();
    }
  }
}
const BIRD_COLS = [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047, 0xff7043, 0x8e24aa];
function blockBird(g, x, y, z, c, mats, s = 1, ry = 0) {
  const b = new THREE.Group();
  b.position.set(x, y, z);
  b.rotation.y = ry;
  b.scale.setScalar(s);
  put(b, RB(0.2, 0.16, 0.14, 0.05), mats.bird[c % mats.bird.length], 0, 0.08, 0);
  put(b, RB(0.12, 0.12, 0.12, 0.04), mats.bird[c % mats.bird.length], 0.09, 0.18, 0);
  put(b, new THREE.ConeGeometry(0.03, 0.08, 4), mats.beak, 0.18, 0.18, 0, 0, 0, -PI / 2);
  for (const zz of [-0.05, 0.05]) put(b, B(0.025, 0.025, 0.02), mats.eye, 0.13, 0.21, zz);
  put(b, B(0.1, 0.03, 0.1), mats.bird[(c + 2) % mats.bird.length], -0.13, 0.12, 0, 0, 0, 0.4);
  g.add(b);
}
function birdsSkin() {
  const root = new THREE.Group();
  const pole = M(0x8d6e63, { roughness: 0.9 });
  const branch = M(0x6d4c41, { roughness: 0.95 });
  const houses = [M(0xffb74d), M(0x81d4fa), M(0xf48fb1), M(0xaed581), M(0xfff176)];
  const roof = M(0xc62828, { roughness: 0.6 });
  const roof2 = M(0x1565c0, { roughness: 0.6 });
  const hole = M(0x1a1a1a);
  const leaf = M(0x43a047, { roughness: 0.8 });
  const mats = { bird: BIRD_COLS.map((c) => M(c, { roughness: 0.5 })), beak: M(0xffa000), eye: M(0x111111) };
  const house = (g, y, s, k) => {
    put(g, RB(0.42 * s, 0.42 * s, 0.42 * s, 0.04 * s), houses[k % houses.length], 0, y + 0.21 * s, 0);
    for (const sd of [-1, 1]) put(g, B(0.36 * s, 0.05 * s, 0.56 * s), k % 2 ? roof : roof2, sd * 0.13 * s, y + 0.5 * s, 0, 0, 0, sd * -0.7);
    put(g, cyl(0.07 * s, 0.07 * s, 0.03, 10), hole, 0, y + 0.26 * s, 0.215 * s, 0, PI / 2);
    put(g, B(0.03 * s, 0.03 * s, 0.12 * s), branch, 0, y + 0.14 * s, 0.26 * s);
  };
  const pts = ringPoints(1.45);
  postsAt(root, pts, (g, p) => {
    if (p.k % 2 === 0) {
      put(g, B(0.12, 1.25, 0.12), pole, 0, 0.62, 0);
      house(g, 1.25, 1, p.k / 2);
    } else {
      put(g, cyl(0.08, 0.1, 1.05), branch, 0, 0.52, 0);
      put(g, RB(0.3, 0.2, 0.3, 0.06), leaf, 0, 1.12, 0);
    }
  });
  railsBetween(root, pts, (g, len, i) => {
    put(g, cyl(0.05, 0.06, len + 0.05, 6), branch, 0, 0.9, 0, 0, 0, PI / 2);
    put(g, cyl(0.045, 0.05, len + 0.05, 6), branch, 0, 0.45, 0, 0, 0, PI / 2);
    put(g, RB(0.18, 0.08, 0.12, 0.03), leaf, -0.2 * len, 0.93, 0.04, 0, 0, 0.4);
    if (i % 3 === 0) blockBird(g, 0.15 * len, 0.95, 0, i, mats, 1, i % 2 ? 0 : PI);
  });
  gatePillars(root, (g, s) => {
    put(g, B(0.3, 3.6, 0.3), pole, 0, 1.8, 0);
    house(g, 3.6, 1.6, s > 0 ? 0 : 2);
    blockBird(g, 0.1, 1.5, 0.2, s > 0 ? 1 : 4, mats, 1.3, PI / 2);
  });
  archRing(root, branch, PILLAR_X, 4.35, 0.09);
  for (let i = 1; i < 5; i++) {
    const a = (i / 5) * PI;
    blockBird(root, GX + Math.cos(a) * PILLAR_X, 4.35 + Math.sin(a) * PILLAR_X + 0.06, GZ, i, mats, 1.4, PI / 2 + (i % 2 ? 0.4 : -0.4));
  }
  greeters(root, (g, s) => {
    put(g, B(0.16, 2.2, 0.16), pole, 0, 1.1, 0);
    house(g, 2.2, 1.3, s > 0 ? 3 : 1);
  });
  return { root };
}

// ===================================================================== 🐧 Penguin Floe
function arcticFloor(ctx, rand) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
  g.addColorStop(0, '#1e88e5');
  g.addColorStop(1, '#0d47a1');
  ctx.fillStyle = g;
  ctx.fillRect(-R, -R, R * 2, R * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 0.04;
  for (let i = 0; i < 80; i++) {
    const [x, y] = inDisc(rand);
    ctx.beginPath();
    ctx.arc(x, y, rnd(rand, 0.2, 0.5), PI * 1.1, PI * 1.9);
    ctx.stroke();
  }
  // 浮冰（多邊形）：用一個格仔隨機郁角
  const S = 1.7;
  for (let j = -6; j <= 5; j++)
    for (let i = -6; i <= 5; i++) {
      const cx = (i + 0.5) * S + rnd(rand, -0.45, 0.45);
      const cy = (j + 0.5) * S + rnd(rand, -0.45, 0.45);
      if (Math.hypot(cx, cy) > R + 0.5 || rand() < 0.22) continue;
      const n = 5 + Math.floor(rand() * 4);
      const big = rnd(rand, 0.6, 1.25);
      const pts = [];
      for (let k = 0; k < n; k++) {
        const a = (k / n) * PI * 2 + rand() * 0.5;
        const d = S * big * rnd(rand, 0.25, 0.5);
        pts.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d]);
      }
      ctx.fillStyle = '#90caf9';
      ctx.beginPath();
      pts.forEach(([x, y], k) => (k ? ctx.lineTo(x + 0.06, y + 0.08) : ctx.moveTo(x + 0.06, y + 0.08)));
      ctx.fill();
      ctx.fillStyle = '#f5fbff';
      ctx.beginPath();
      pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.fill();
      ctx.fillStyle = 'rgba(180,215,240,0.6)';
      blob(ctx, rand, cx + 0.1, cy + 0.1, S * 0.2);
    }
  // 細魚喺水度
  for (let i = 0; i < 10; i++) {
    const [x, y] = inDisc(rand, R - 1);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y, 0.15, 0.06, rand() * PI, 0, PI * 2);
    ctx.fill();
  }
}
function penguin(g, s, mats, k = 0) {
  const { black, white, orange, eye } = mats;
  put(g, RB(0.46 * s, 0.7 * s, 0.4 * s, 0.16 * s), black, 0, 0.42 * s, 0);
  put(g, RB(0.34 * s, 0.52 * s, 0.06 * s, 0.03 * s), white, 0, 0.38 * s, 0.19 * s);
  put(g, RB(0.38 * s, 0.32 * s, 0.36 * s, 0.13 * s), black, 0, 0.9 * s, 0);
  put(g, RB(0.24 * s, 0.16 * s, 0.05 * s, 0.03 * s), white, 0, 0.88 * s, 0.17 * s);
  put(g, new THREE.ConeGeometry(0.05 * s, 0.14 * s, 4), orange, 0, 0.86 * s, 0.25 * s, 0, PI / 2);
  for (const x of [-0.07, 0.07]) put(g, B(0.05 * s, 0.05 * s, 0.02 * s), eye, x * s, 0.95 * s, 0.2 * s);
  for (const x of [-1, 1]) {
    put(g, RB(0.07 * s, 0.4 * s, 0.18 * s, 0.03 * s), black, x * 0.26 * s, 0.48 * s, 0, 0, 0, x * (0.2 + (k % 3) * 0.15));
    put(g, B(0.13 * s, 0.05 * s, 0.18 * s), orange, x * 0.1 * s, 0.03 * s, 0.07 * s);
  }
  if (k % 3 === 0) put(g, B(0.4 * s, 0.07 * s, 0.38 * s), mats.scarf[k % mats.scarf.length], 0, 0.75 * s, 0); // 頸巾
}
function arcticSkin() {
  const root = new THREE.Group();
  const mats = { black: M(0x263238, { roughness: 0.5 }), white: M(0xfafafa, { roughness: 0.6 }), orange: M(0xff9800), eye: M(0x000000), scarf: [M(0xe53935), M(0x1e88e5), M(0x43a047)] };
  const snow = M(0xf5fbff, { roughness: 0.9 });
  const ice = M(0xb3e5fc, { roughness: 0.2, metalness: 0.05 });
  const pts = ringPoints(1.5);
  postsAt(root, pts, (g, p) => {
    put(g, RB(0.6, 0.22, 0.6, 0.08), ice, 0, 0.11, 0);
    const pg = new THREE.Group();
    pg.position.y = 0.2;
    pg.rotation.y = ((p.k % 5) - 2) * 0.25;
    penguin(pg, 1, mats, p.k);
    g.add(pg);
  });
  railsBetween(root, pts, (g, len, i) => {
    const n = Math.max(2, Math.round(len / 0.5));
    for (let k = 0; k < n; k++) {
      const x = ((k + 0.5) / n - 0.5) * len;
      put(g, RB(len / n - 0.03, 0.36, 0.42, 0.06), k % 2 ? snow : ice, x, 0.18, 0);
      if ((k + i) % 2 === 0) put(g, RB(len / n - 0.08, 0.28, 0.36, 0.06), snow, x, 0.5, 0);
    }
  });
  gatePillars(root, (g, s) => {
    for (let k = 0; k < 7; k++) put(g, RB(0.75 - k * 0.03, 0.6, 0.75 - k * 0.03, 0.08), k % 2 ? snow : ice, 0, 0.3 + k * 0.6, 0, k * 0.2 * s);
    put(g, RB(0.8, 0.12, 0.8, 0.05), snow, 0, 4.3, 0);
  });
  archRing(root, snow, PILLAR_X, 4.35, 0.2);
  archRing(root, ice, PILLAR_X - 0.28, 4.35, 0.07);
  greeters(root, (g, s) => penguin(g, 2.0, mats, s > 0 ? 0 : 3));
  return { root };
}

// ===================================================================== 📦 Rescue Depot
function cratesFloor(ctx, rand) {
  fillAll(ctx, '#9e9e9e');
  const S = 1.6;
  for (let j = -6; j <= 5; j++)
    for (let i = -6; i <= 5; i++) {
      const l = rnd(rand, -6, 6);
      ctx.fillStyle = `hsl(30, 4%, ${62 + l}%)`;
      ctx.fillRect(i * S + 0.03, j * S + 0.03, S - 0.06, S - 0.06);
      for (let k = 0; k < 12; k++) {
        ctx.fillStyle = rand() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.12)';
        ctx.fillRect(i * S + rand() * S, j * S + rand() * S, 0.08, 0.08);
      }
    }
  // 黃黑警告圈
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, PI * 2);
  ctx.arc(0, 0, R - 0.7, 0, PI * 2, true);
  ctx.clip();
  fillAll(ctx, '#ffca28');
  ctx.fillStyle = '#212121';
  for (let k = 0; k < 64; k++) {
    const a = (k / 64) * PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (R - 0.8), Math.sin(a) * (R - 0.8));
    ctx.lineTo(Math.cos(a + 0.05) * (R + 0.2), Math.sin(a + 0.05) * (R + 0.2));
    ctx.lineTo(Math.cos(a + 0.095) * (R + 0.2), Math.sin(a + 0.095) * (R + 0.2));
    ctx.lineTo(Math.cos(a + 0.045) * (R - 0.8), Math.sin(a + 0.045) * (R - 0.8));
    ctx.fill();
  }
  ctx.restore();
  // 中間綠色腳印 + 字
  ctx.save();
  ctx.rotate(PI); // 由閘口（北）望入去字係正
  ctx.fillStyle = '#2e7d32';
  circle(ctx, 0, 0, 2.6);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 0.15;
  circle(ctx, 0, 0, 2.35);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, 0.45, 0.75, 0.6, 0, 0, PI * 2);
  ctx.fill();
  for (const [x, y] of [[-0.85, -0.35], [-0.32, -0.85], [0.32, -0.85], [0.85, -0.35]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, 0.24, 0.3, x * 0.4, 0, PI * 2);
    ctx.fill();
  }
  ctx.font = '900 0.55px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FREE!', 0, 1.75);
  ctx.fillText('RESCUE', 0, -1.45);
  ctx.restore();
  // 地上嘅腳印路
  ctx.fillStyle = 'rgba(46,125,50,0.55)';
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * PI * 2;
    const d = 4.8 + (k % 2) * 0.35;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    ctx.beginPath();
    ctx.ellipse(x, y, 0.16, 0.13, a, 0, PI * 2);
    ctx.fill();
    for (let t = 0; t < 3; t++) {
      circle(ctx, x + Math.cos(a + (t - 1) * 0.5) * 0.22, y + Math.sin(a + (t - 1) * 0.5) * 0.22, 0.06);
      ctx.fill();
    }
  }
}
function cratesSkin() {
  const root = new THREE.Group();
  const wood = M(0xc8a165, { roughness: 0.85 });
  const frame = M(0x8d6e47, { roughness: 0.85 });
  const metal = M(0x90a4ae, { roughness: 0.4, metalness: 0.6 });
  const hazard = M(0xffffff, { map: stripeTex(0xffca28, 0x212121, 6, 1), roughness: 0.5 });
  const green = M(0x43a047, { roughness: 0.5 });
  const crate = (g, s, y, ry = 0) => {
    const c = new THREE.Group();
    c.position.y = y;
    c.rotation.y = ry;
    put(c, B(s, s, s), wood, 0, s / 2, 0);
    for (const [x, z, w, d] of [[0, s / 2, s + 0.02, 0.06], [0, -s / 2, s + 0.02, 0.06], [s / 2, 0, 0.06, s + 0.02], [-s / 2, 0, 0.06, s + 0.02]]) {
      put(c, B(w, 0.07, d), frame, x, 0.035, z);
      put(c, B(w, 0.07, d), frame, x, s - 0.035, z);
    }
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) put(c, B(0.07, s, 0.07), frame, (x * s) / 2, s / 2, (z * s) / 2);
    put(c, B(0.06, s * 1.3, 0.02), frame, 0, s / 2, s / 2 + 0.01, 0, 0, PI / 4);
    put(c, B(0.06, s * 1.3, 0.02), frame, 0, s / 2, -s / 2 - 0.01, 0, 0, PI / 4);
    g.add(c);
  };
  const cage = (g) => {
    put(g, B(0.75, 0.06, 0.75), metal, 0, 0.03, 0);
    put(g, B(0.75, 0.05, 0.75), metal, 0, 0.75, 0);
    for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) put(g, B(0.03, 0.72, 0.03), metal, -0.35 + i * 0.175, 0.39, sd * 0.36);
    for (let i = 1; i < 4; i++) put(g, B(0.03, 0.72, 0.03), metal, -0.36, 0.39, -0.35 + i * 0.175);
    // 開咗嘅門（向外打開）+ 綠色 ✔
    const door = new THREE.Group();
    door.position.set(0.37, 0, 0.37);
    door.rotation.y = -1.9;
    for (let i = 0; i < 4; i++) put(door, B(0.03, 0.72, 0.03), metal, 0, 0.39, -i * 0.2);
    put(door, B(0.03, 0.04, 0.65), metal, 0, 0.72, -0.3);
    g.add(door);
    put(g, B(0.14, 0.04, 0.02), green, -0.05, 0.95, 0.0, 0, 0, -0.8);
    put(g, B(0.26, 0.04, 0.02), green, 0.07, 1.0, 0.0, 0, 0, 0.8);
  };
  const pts = ringPoints(1.5);
  postsAt(root, pts, (g, p) => {
    if (p.k % 4 === 2) cage(g);
    else {
      crate(g, 0.7, 0, (p.k % 3) * 0.15);
      if (p.k % 4 === 0) crate(g, 0.45, 0.7, 0.4);
    }
  });
  railsBetween(root, pts, (g, len) => {
    put(g, B(len, 0.14, 0.08), hazard, 0, 0.82, 0);
    put(g, B(len, 0.1, 0.06), hazard, 0, 0.4, 0);
  });
  gatePillars(root, (g, s) => {
    crate(g, 1.0, 0, 0.1 * s);
    crate(g, 0.85, 1.0, -0.2 * s);
    crate(g, 0.7, 1.85, 0.3 * s);
    put(g, B(0.22, 4.4 - 2.55, 0.22), hazard, 0, 2.55 + (4.4 - 2.55) / 2, 0);
  });
  archRing(root, hazard, PILLAR_X, 4.35, 0.13);
  greeters(root, (g) => cage(g));
  return { root };
}

// ===================================================================== 💎 Crystal Mine
const GEM_COLS = ['#18ffff', '#e040fb', '#76ff03', '#ffd740', '#ff4081'];
function mineFloor(ctx, rand, G) {
  if (G) fillAll(ctx, '#000');
  else {
    fillAll(ctx, '#776b5f');
    // 石磚（大大舊）
    for (let i = 0; i < 160; i++) {
      const [x, y] = inDisc(rand, R + 0.5);
      const l = rnd(rand, -8, 8);
      ctx.fillStyle = `hsl(28, 9%, ${47 + l}%)`;
      ctx.beginPath();
      const n = 6;
      const r = rnd(rand, 0.4, 0.8);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * PI * 2 + rand() * 0.4;
        ctx.lineTo(x + Math.cos(a) * r * rnd(rand, 0.7, 1), y + Math.sin(a) * r * rnd(rand, 0.7, 1));
      }
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x - r * 0.4, y - r * 0.5, r * 0.5, 0.06);
    }
    for (let i = 0; i < 300; i++) {
      const [x, y] = inDisc(rand);
      ctx.fillStyle = rand() < 0.5 ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.12)';
      ctx.fillRect(x, y, 0.06, 0.06);
    }
    // 礦車路（一圈）
    ctx.strokeStyle = '#5d4037';
    ctx.lineWidth = 0.18;
    for (let k = 0; k < 70; k++) {
      const a = (k / 70) * PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (R - 1.6), Math.sin(a) * (R - 1.6));
      ctx.lineTo(Math.cos(a) * (R - 0.9), Math.sin(a) * (R - 0.9));
      ctx.stroke();
    }
    ctx.strokeStyle = '#b0bec5';
    ctx.lineWidth = 0.07;
    for (const r of [R - 1.45, R - 1.05]) {
      circle(ctx, 0, 0, r);
      ctx.stroke();
    }
  }
  // 寶石礦脈（會發光）
  for (let i = 0; i < 26; i++) {
    const [x, y] = inDisc(rand, R - 2);
    const col = GEM_COLS[i % GEM_COLS.length];
    const h = ctx.createRadialGradient(x, y, 0, x, y, 0.7);
    h.addColorStop(0, col + (G ? 'aa' : '66'));
    h.addColorStop(1, col + '00');
    ctx.fillStyle = h;
    circle(ctx, x, y, 0.7);
    ctx.fill();
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = col;
      ctx.save();
      ctx.translate(x + rnd(rand, -0.25, 0.25), y + rnd(rand, -0.25, 0.25));
      ctx.rotate(rand() * PI);
      ctx.beginPath();
      ctx.moveTo(0, -0.16);
      ctx.lineTo(0.08, 0);
      ctx.lineTo(0, 0.16);
      ctx.lineTo(-0.08, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillRect(-0.02, -0.08, 0.03, 0.06);
      ctx.restore();
    }
  }
}
function mineSkin() {
  const root = new THREE.Group();
  const rock = M(0x8f8173, { roughness: 0.95, flatShading: true });
  const rock2 = M(0x75695e, { roughness: 0.95, flatShading: true });
  const timber = M(0x8d6e63, { roughness: 0.9 });
  const steel = M(0xb0bec5, { roughness: 0.3, metalness: 0.8 });
  const gems = [0x18ffff, 0xe040fb, 0x76ff03, 0xffd740, 0xff4081].map((c) => glowM(c, 1.5, { flatShading: true }));
  const lamp = glowM(0xffcc80, 2.2);
  const gemCluster = (g, y, s, k) => {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * PI * 2 + k;
      const c = put(g, new THREE.OctahedronGeometry(0.12 * s, 0), gems[(k + i) % gems.length], Math.cos(a) * 0.1 * s, y + 0.1 * s, Math.sin(a) * 0.1 * s, a, Math.sin(a) * 0.4, Math.cos(a) * 0.4);
      c.scale.y = 2;
    }
  };
  const pts = ringPoints(1.5);
  postsAt(root, pts, (g, p) => {
    const r = put(g, new THREE.DodecahedronGeometry(0.42, 0), p.k % 2 ? rock : rock2, 0, 0.38, 0, p.k);
    r.scale.set(1, 1.1, 0.9);
    put(g, new THREE.DodecahedronGeometry(0.28, 0), rock2, 0.05, 0.85, 0, p.k * 2);
    gemCluster(g, 1.0, 1.2, p.k);
  });
  railsBetween(root, pts, (g, len, i) => {
    put(g, B(len, 0.16, 0.16), timber, 0, 0.62, 0);
    put(g, B(len, 0.05, 0.05), steel, 0, 0.73, 0.05);
    put(g, B(len, 0.05, 0.05), steel, 0, 0.73, -0.05);
    put(g, B(len, 0.12, 0.12), timber, 0, 0.25, 0);
    if (i % 3 === 0) {
      put(g, B(0.05, 0.25, 0.05), steel, 0, 0.6, 0.1);
      put(g, B(0.14, 0.2, 0.14), lamp, 0, 0.42, 0.1);
    }
  });
  gatePillars(root, (g, s) => {
    put(g, B(0.4, 4.3, 0.4), timber, 0, 2.15, 0);
    put(g, B(0.46, 0.12, 0.46), steel, 0, 1.0, 0);
    put(g, B(0.46, 0.12, 0.46), steel, 0, 3.0, 0);
    const r = put(g, new THREE.DodecahedronGeometry(0.7, 0), rock, 0, 0.45, 0, s);
    r.scale.y = 0.75;
    gemCluster(g, 0.85, 2.0, s > 0 ? 0 : 2);
  });
  // 木樑 + 吊燈
  const beam = new THREE.Group();
  beam.position.set(GX, 0, GZ);
  put(beam, B(PILLAR_X * 2 + 0.8, 0.35, 0.42), timber, 0, 4.4, 0);
  for (const x of [-0.9, 0.9]) {
    put(beam, B(0.03, 0.4, 0.03), steel, x, 4.05, -0.25);
    put(beam, RB(0.2, 0.26, 0.2, 0.05), lamp, x, 3.75, -0.25);
  }
  root.add(beam);
  greeters(root, (g, s) => {
    const r = put(g, new THREE.DodecahedronGeometry(0.75, 0), rock, 0, 0.6, 0, s);
    r.scale.y = 0.9;
    gemCluster(g, 1.2, 2.6, s > 0 ? 1 : 3);
  });
  return { root, anim: (t) => gems.forEach((m, i) => (m.emissiveIntensity = 1.2 + Math.sin(t * 2 + i * 1.3) * 0.5)) };
}

// ===================================================================== 🍄 Enchanted Grove
function enchantedFloor(ctx, rand, G) {
  if (G) fillAll(ctx, '#000');
  else {
    fillAll(ctx, '#3f6b35');
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = ['#4c7f3d', '#36602e', '#5a8f45', '#2f5428'][i % 4];
      ctx.globalAlpha = 0.7;
      const [x, y] = inDisc(rand);
      blob(ctx, rand, x, y, rnd(rand, 0.3, 0.9));
    }
    ctx.globalAlpha = 1;
    // 石仔路：一圈 + 十字
    const stone = (x, y, r) => {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(x + 0.04, y + 0.05, r, r * 0.8, 0, 0, PI * 2);
      ctx.fill();
      ctx.fillStyle = `hsl(220, 6%, ${58 + rnd(rand, -8, 8)}%)`;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.8, rand(), 0, PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120,180,90,0.7)';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.3, y + r * 0.3, r * 0.4, r * 0.2, 0, 0, PI * 2);
      ctx.fill();
    };
    for (let k = 0; k < 60; k++) {
      const a = (k / 60) * PI * 2;
      stone(Math.cos(a) * 4.4 + rnd(rand, -0.1, 0.1), Math.sin(a) * 4.4 + rnd(rand, -0.1, 0.1), rnd(rand, 0.2, 0.3));
    }
    for (let k = 0; k < 18; k++) {
      const a = Math.floor(k / 4.5) * (PI / 2) - PI / 2;
      const d = 0.9 + (k % 4.5) * 0.8;
      stone(Math.cos(a) * d, Math.sin(a) * d, 0.28);
    }
    // 小花 + 三葉草
    for (let i = 0; i < 90; i++) {
      const [x, y] = inDisc(rand);
      ctx.fillStyle = ['#b39ddb', '#80deea', '#f8bbd0', '#fff59d'][i % 4];
      circle(ctx, x, y, 0.06);
      ctx.fill();
    }
  }
  // 發光蘑菇圈 + 螢火蟲點（會發光）
  for (let i = 0; i < 70; i++) {
    const [x, y] = inDisc(rand, R - 0.4);
    const col = ['#b2ff59', '#18ffff', '#ea80fc'][i % 3];
    const h = ctx.createRadialGradient(x, y, 0, x, y, 0.22);
    h.addColorStop(0, col + 'cc');
    h.addColorStop(1, col + '00');
    ctx.fillStyle = h;
    circle(ctx, x, y, 0.22);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    circle(ctx, x, y, 0.035);
    ctx.fill();
  }
  for (let i = 0; i < 9; i++) {
    const [x, y] = inDisc(rand, R - 1.5);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * PI * 2;
      ctx.fillStyle = '#ce93d8';
      circle(ctx, x + Math.cos(a) * 0.4, y + Math.sin(a) * 0.4, 0.1);
      ctx.fill();
      ctx.fillStyle = '#fff';
      circle(ctx, x + Math.cos(a) * 0.4 - 0.02, y + Math.sin(a) * 0.4 - 0.02, 0.025);
      ctx.fill();
    }
  }
}
function enchantedSkin() {
  const root = new THREE.Group();
  const stem = M(0xf5f0e1, { roughness: 0.7 });
  const caps = [glowM(0xe040fb, 0.55), glowM(0x18ffff, 0.55), glowM(0xff5252, 0.45), glowM(0xb2ff59, 0.5)];
  const dot = M(0xffffff, { roughness: 0.5 });
  const stone = M(0x8d929a, { roughness: 0.95 });
  const moss = M(0x5a8f45, { roughness: 0.95 });
  const fly = glowM(0xfff59d, 2.5);
  const mushroom = (g, s, k, y = 0) => {
    put(g, cyl(0.09 * s, 0.13 * s, 0.7 * s, 8), stem, 0, y + 0.35 * s, 0);
    const cap = put(g, new THREE.SphereGeometry(0.34 * s, 12, 6, 0, PI * 2, 0, PI / 2), caps[k % caps.length], 0, y + 0.66 * s, 0);
    cap.scale.y = 0.75;
    put(g, cyl(0.3 * s, 0.3 * s, 0.03 * s, 12), stem, 0, y + 0.665 * s, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2 + k;
      put(g, new THREE.SphereGeometry(0.045 * s, 6, 4), dot, Math.cos(a) * 0.2 * s, y + 0.84 * s, Math.sin(a) * 0.2 * s);
    }
  };
  const pts = ringPoints(1.4);
  postsAt(root, pts, (g, p) => {
    put(g, RB(0.4, 0.3, 0.4, 0.08), stone, 0, 0.15, 0);
    mushroom(g, 1.4, p.k, 0.25);
    if (p.k % 2) {
      const small = new THREE.Group();
      small.position.set(0.3, 0, 0.12);
      mushroom(small, 0.6, p.k + 1, 0.25);
      g.add(small);
    }
    put(g, new THREE.SphereGeometry(0.04, 6, 4), fly, 0.25, 1.6 + (p.k % 3) * 0.15, 0.1);
  });
  railsBetween(root, pts, (g, len, i) => {
    const n = Math.max(2, Math.round(len / 0.45));
    for (let k = 0; k < n; k++) {
      const x = ((k + 0.5) / n - 0.5) * len;
      put(g, RB(len / n + 0.02, 0.38 + ((k + i) % 2) * 0.1, 0.32, 0.08), stone, x, 0.2, 0, 0, 0, ((k + i) % 3 - 1) * 0.05);
    }
    put(g, RB(len, 0.08, 0.34, 0.04), moss, 0, 0.44, 0);
    if (i % 2) put(g, new THREE.SphereGeometry(0.035, 6, 4), fly, 0, 0.9, 0.1);
  });
  gatePillars(root, (g, s) => {
    put(g, cyl(0.2, 0.32, 4.3, 10), stem, 0, 2.15, 0);
    const cap = put(g, new THREE.SphereGeometry(0.85, 14, 7, 0, PI * 2, 0, PI / 2), caps[s > 0 ? 0 : 1], 0, 4.25, 0);
    cap.scale.y = 0.6;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2;
      put(g, new THREE.SphereGeometry(0.08, 6, 4), dot, Math.cos(a) * 0.55, 4.55, Math.sin(a) * 0.55);
    }
    put(g, RB(0.7, 0.3, 0.7, 0.1), stone, 0, 0.15, 0);
    for (let i = 0; i < 4; i++) put(g, new THREE.SphereGeometry(0.05, 6, 4), fly, Math.cos(i * 2) * 0.5, 1.5 + i * 0.6, Math.sin(i * 2) * 0.5);
  });
  archRing(root, moss, PILLAR_X, 4.1, 0.1);
  greeters(root, (g, s) => mushroom(g, 2.6, s > 0 ? 2 : 3));
  return {
    root,
    anim(t) {
      fly.emissiveIntensity = 1.6 + Math.sin(t * 3.1) * 1.0;
      caps.forEach((m, i) => (m.emissiveIntensity = 0.4 + Math.sin(t * 1.3 + i) * 0.18));
    },
  };
}

// ===================================================================== 🦣 Mammoth Tundra
function tundraFloor(ctx, rand) {
  fillAll(ctx, '#9aa58a');
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = ['#8c9a7a', '#a8b394', '#7f8c6c', '#b5ae8f'][i % 4];
    ctx.globalAlpha = 0.65;
    const [x, y] = inDisc(rand);
    blob(ctx, rand, x, y, rnd(rand, 0.3, 1));
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 0.03;
  for (let i = 0; i < 1800; i++) {
    const [x, y] = inDisc(rand);
    ctx.strokeStyle = ['#c9b98a', '#6f7d5e', '#d8cfae', '#8a9673'][i % 4];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rnd(rand, -0.08, 0.08), y - rnd(rand, 0.1, 0.2));
    ctx.stroke();
  }
  for (let i = 0; i < 40; i++) {
    const [x, y] = inDisc(rand);
    ctx.fillStyle = i % 2 ? '#e8a33d' : '#d9c74a'; // 地衣
    blob(ctx, rand, x, y, rnd(rand, 0.1, 0.22), 4);
  }
  for (let i = 0; i < 24; i++) {
    const [x, y] = inDisc(rand, R - 0.3);
    ctx.fillStyle = 'rgba(190,205,215,0.8)';
    blob(ctx, rand, x + 0.05, y + 0.06, rnd(rand, 0.4, 1.0), 7);
    ctx.fillStyle = '#f4f8fb';
    blob(ctx, rand, x, y, rnd(rand, 0.4, 1.0), 7);
  }
  for (let i = 0; i < 18; i++) {
    const [x, y] = inDisc(rand, R - 0.5);
    const r = rnd(rand, 0.12, 0.28);
    ctx.fillStyle = '#7d8388';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.2, r * 0.8, rand(), 0, PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4f8fb';
    ctx.fillRect(x - r * 0.6, y - r * 0.7, r * 1.2, r * 0.3);
  }
}
function tundraSkin() {
  const root = new THREE.Group();
  const stones = [M(0x8a9096, { roughness: 0.95, flatShading: true }), M(0x6f757a, { roughness: 0.95, flatShading: true }), M(0xa1a7ab, { roughness: 0.95, flatShading: true })];
  const snow = M(0xf5f9fc, { roughness: 0.9 });
  const ivory = M(0xfff3dc, { roughness: 0.45 });
  const leather = M(0x6d4c41, { roughness: 0.9 });
  const fur = M(0x8d6e63, { roughness: 1 });
  const cairn = (g, s, k) => {
    let y = 0;
    for (let i = 0; i < 4; i++) {
      const w = (0.55 - i * 0.09) * s;
      const h = (0.22 - i * 0.02) * s;
      put(g, RB(w, h, w * 0.85, 0.06 * s), stones[(k + i) % 3], ((i % 2) - 0.5) * 0.04 * s, y + h / 2, 0, k + i * 0.7);
      y += h;
    }
    put(g, RB(0.24 * s, 0.06 * s, 0.22 * s, 0.03 * s), snow, 0, y + 0.02 * s, 0);
    return y;
  };
  const pts = ringPoints(1.4);
  postsAt(root, pts, (g, p) => {
    if (p.k % 3 === 1) {
      // 一對象牙
      for (const sd of [-1, 1]) {
        const t = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.09, 8, 12, PI * 0.6), ivory);
        t.position.set(sd * 0.62, 0.25, 0);
        t.rotation.set(0, 0, sd > 0 ? PI * 0.4 : 0);
        g.add(t);
      }
      put(g, RB(0.4, 0.28, 0.3, 0.08), stones[1], 0, 0.14, 0);
    } else cairn(g, 1.6, p.k);
  });
  railsBetween(root, pts, (g, len) => {
    put(g, cyl(0.06, 0.06, len + 0.05, 6), leather, 0, 0.75, 0, 0, 0, PI / 2);
    put(g, cyl(0.05, 0.05, len + 0.05, 6), leather, 0, 0.4, 0, 0, 0, PI / 2);
    put(g, RB(0.22, 0.16, 0.16, 0.06), fur, 0, 0.75, 0);
    put(g, B(len, 0.03, 0.1), snow, 0, 0.8, 0);
  });
  gatePillars(root, (g, s) => {
    let y = 0;
    for (let i = 0; i < 9; i++) {
      const w = 0.72 - i * 0.03;
      put(g, RB(w, 0.46, w * 0.9, 0.08), stones[i % 3], ((i % 2) - 0.5) * 0.05, y + 0.23, 0, i * 0.5 * s);
      y += 0.46;
    }
    put(g, RB(0.5, 0.1, 0.45, 0.04), snow, 0, y + 0.05, 0);
  });
  // 閘口：兩支大象牙交叉做拱門
  for (const s of [-1, 1]) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.16, 10, 20, PI * 0.55), ivory);
    t.position.set(GX + s * (PILLAR_X - 1.6), 4.3, GZ - 0.05);
    t.rotation.set(0, 0, s > 0 ? 0 : PI - PI * 0.55);
    root.add(t);
  }
  greeters(root, (g, s) => cairn(g, 3.0, s > 0 ? 0 : 1));
  return { root };
}

// ===================================================================== 🧭 Nature's Wild Explorer
function explorerFloor(ctx, rand) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
  g.addColorStop(0, '#f6e7c1');
  g.addColorStop(0.8, '#eed9a6');
  g.addColorStop(1, '#c9a86a');
  ctx.fillStyle = g;
  ctx.fillRect(-R, -R, R * 2, R * 2);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = 'rgba(150,110,50,0.07)';
    const [x, y] = inDisc(rand);
    blob(ctx, rand, x, y, rnd(rand, 0.4, 1.2));
  }
  // 8 個「生態區」小島，每個一個圖案
  const icons = [['#66bb6a', 'tree'], ['#29b6f6', 'wave'], ['#9ccc65', 'bird'], ['#b3e5fc', 'ice'], ['#ffb74d', 'box'], ['#a1887f', 'mtn'], ['#b39ddb', 'crown'], ['#e3f2fd', 'flake']];
  icons.forEach(([col, kind], i) => {
    const a = (i / 8) * PI * 2 + PI / 8;
    const x = Math.cos(a) * 5.2;
    const y = Math.sin(a) * 5.2;
    ctx.fillStyle = 'rgba(120,80,30,0.25)';
    blob(ctx, rand, x + 0.08, y + 0.1, 1.0, 8);
    ctx.fillStyle = col;
    blob(ctx, rand, x, y, 1.0, 8);
    ctx.fillStyle = '#5d4037';
    ctx.strokeStyle = '#5d4037';
    ctx.lineWidth = 0.08;
    if (kind === 'tree') {
      ctx.fillRect(x - 0.06, y, 0.12, 0.35);
      ctx.fillStyle = '#2e7d32';
      ctx.beginPath();
      ctx.moveTo(x, y - 0.5);
      ctx.lineTo(x + 0.35, y + 0.1);
      ctx.lineTo(x - 0.35, y + 0.1);
      ctx.fill();
    } else if (kind === 'wave') {
      ctx.strokeStyle = '#ffffff';
      for (const dy of [-0.15, 0.15]) {
        ctx.beginPath();
        for (let t = -0.5; t <= 0.5; t += 0.05) ctx.lineTo(x + t, y + dy + Math.sin(t * 12) * 0.07);
        ctx.stroke();
      }
    } else if (kind === 'bird') {
      ctx.beginPath();
      ctx.moveTo(x - 0.4, y);
      ctx.quadraticCurveTo(x - 0.2, y - 0.25, x, y);
      ctx.quadraticCurveTo(x + 0.2, y - 0.25, x + 0.4, y);
      ctx.stroke();
    } else if (kind === 'ice') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(x - 0.4, y + 0.3);
      ctx.lineTo(x - 0.1, y - 0.4);
      ctx.lineTo(x + 0.4, y + 0.3);
      ctx.fill();
    } else if (kind === 'box') {
      ctx.strokeRect(x - 0.3, y - 0.3, 0.6, 0.6);
      ctx.beginPath();
      ctx.moveTo(x - 0.3, y - 0.3);
      ctx.lineTo(x + 0.3, y + 0.3);
      ctx.stroke();
    } else if (kind === 'mtn') {
      ctx.beginPath();
      ctx.moveTo(x - 0.5, y + 0.3);
      ctx.lineTo(x - 0.1, y - 0.4);
      ctx.lineTo(x + 0.1, y - 0.1);
      ctx.lineTo(x + 0.25, y - 0.3);
      ctx.lineTo(x + 0.5, y + 0.3);
      ctx.fill();
    } else if (kind === 'crown') {
      ctx.fillStyle = '#ffc107';
      ctx.beginPath();
      ctx.moveTo(x - 0.4, y + 0.25);
      ctx.lineTo(x - 0.4, y - 0.2);
      ctx.lineTo(x - 0.2, y + 0.05);
      ctx.lineTo(x, y - 0.3);
      ctx.lineTo(x + 0.2, y + 0.05);
      ctx.lineTo(x + 0.4, y - 0.2);
      ctx.lineTo(x + 0.4, y + 0.25);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#64b5f6';
      for (let k = 0; k < 3; k++) {
        const aa = (k / 3) * PI;
        ctx.beginPath();
        ctx.moveTo(x - Math.cos(aa) * 0.4, y - Math.sin(aa) * 0.4);
        ctx.lineTo(x + Math.cos(aa) * 0.4, y + Math.sin(aa) * 0.4);
        ctx.stroke();
      }
    }
  });
  // 虛線小路連住每個島
  ctx.strokeStyle = '#8d5a2b';
  ctx.lineWidth = 0.07;
  ctx.setLineDash([0.22, 0.18]);
  ctx.beginPath();
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * PI * 2 + PI / 8;
    const r = 5.2 + Math.sin(i * 0.8) * 0.3;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  // 中間指南針
  ctx.fillStyle = '#fff8e1';
  circle(ctx, 0, 0, 2.1);
  ctx.fill();
  ctx.strokeStyle = '#c79100';
  ctx.lineWidth = 0.14;
  circle(ctx, 0, 0, 2.1);
  ctx.stroke();
  ctx.lineWidth = 0.05;
  circle(ctx, 0, 0, 1.75);
  ctx.stroke();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2 - PI / 2;
    const long = k % 2 === 0;
    ctx.fillStyle = k % 4 === 0 ? '#c62828' : long ? '#5d4037' : '#a1887f';
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (long ? 1.9 : 1.2), Math.sin(a) * (long ? 1.9 : 1.2));
    ctx.lineTo(Math.cos(a + 0.35) * 0.3, Math.sin(a + 0.35) * 0.3);
    ctx.lineTo(Math.cos(a - 0.35) * 0.3, Math.sin(a - 0.35) * 0.3);
    ctx.fill();
  }
  ctx.fillStyle = '#ffc107';
  circle(ctx, 0, 0, 0.22);
  ctx.fill();
  ctx.fillStyle = '#5d4037';
  ctx.font = '900 0.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 0, -2.45);
  // 腳印
  ctx.fillStyle = 'rgba(93,64,55,0.45)';
  for (let k = 0; k < 10; k++) {
    const x = -0.4 + (k % 2) * 0.35;
    const y = 2.7 + k * 0.45;
    if (y > R - 0.8) break;
    ctx.beginPath();
    ctx.ellipse(x, y, 0.1, 0.13, 0, 0, PI * 2);
    ctx.fill();
  }
  // 金邊
  ctx.strokeStyle = '#c79100';
  ctx.lineWidth = 0.25;
  circle(ctx, 0, 0, R - 0.25);
  ctx.stroke();
}
function explorerSkin() {
  const root = new THREE.Group();
  const gold = M(0xffc107, { roughness: 0.25, metalness: 0.8, emissive: 0x4a3000, emissiveIntensity: 0.3 });
  const rope = M(0xc8a165, { roughness: 0.95 });
  const blocks = [0x66bb6a, 0x29b6f6, 0x9ccc65, 0xb3e5fc, 0xffb74d, 0xa1887f, 0xb39ddb, 0xe3f2fd].map((c) => M(c, { roughness: 0.6 }));
  const flags = [0xe53935, 0xffeb3b, 0x43a047, 0x1e88e5, 0x8e24aa, 0xff9800].map((c) => M(c, { roughness: 0.6, side: THREE.DoubleSide }));
  const eye = M(0x212121);
  const globe = M(0x1e88e5, { roughness: 0.4 });
  const land = M(0x43a047, { roughness: 0.6 });
  const totem = (g, s, k) => {
    put(g, RB(0.42 * s, 0.1 * s, 0.42 * s, 0.03 * s), gold, 0, 0.05 * s, 0);
    for (let i = 0; i < 3; i++) put(g, RB(0.32 * s, 0.36 * s, 0.32 * s, 0.05 * s), blocks[(k + i * 3) % blocks.length], 0, (0.28 + i * 0.37) * s, 0, (i % 2) * 0.1);
    // 頂：動物頭（耳仔款式輪住）
    const hy = 1.32 * s;
    put(g, RB(0.36 * s, 0.3 * s, 0.34 * s, 0.07 * s), gold, 0, hy, 0);
    for (const x of [-0.07, 0.07]) put(g, B(0.05 * s, 0.05 * s, 0.02), eye, x * s, hy + 0.03 * s, 0.175 * s);
    const style = k % 3;
    for (const sd of [-1, 1]) {
      if (style === 0) put(g, new THREE.ConeGeometry(0.07 * s, 0.18 * s, 4), gold, sd * 0.11 * s, hy + 0.22 * s, 0); // 貓／狐狸
      else if (style === 1) put(g, RB(0.1 * s, 0.1 * s, 0.06 * s, 0.03 * s), gold, sd * 0.16 * s, hy + 0.15 * s, 0); // 熊
      else put(g, RB(0.06 * s, 0.26 * s, 0.05 * s, 0.02 * s), gold, sd * 0.07 * s, hy + 0.26 * s, 0); // 兔
    }
    put(g, RB(0.1 * s, 0.07 * s, 0.06 * s, 0.02 * s), blocks[(k + 4) % 8], 0, hy - 0.06 * s, 0.18 * s);
  };
  const flag = (g, x, y, k) => {
    const f = put(g, new THREE.ConeGeometry(0.11, 0.26, 3), flags[k % flags.length], x, y - 0.13, 0, 0, 0, PI);
    f.scale.z = 0.12;
  };
  const pts = ringPoints(1.5);
  postsAt(root, pts, (g, p) => totem(g, 1, p.k));
  railsBetween(root, pts, (g, len, i) => {
    sagRail(g, len, 1.15, 0.18, 0.025, rope, 6);
    for (let k = 1; k < 6; k++) {
      const t = k / 6;
      flag(g, (t - 0.5) * len, 1.15 - Math.sin(t * PI) * 0.18, i * 5 + k);
    }
    put(g, RB(len, 0.1, 0.08, 0.03), gold, 0, 0.35, 0);
  });
  gatePillars(root, (g, s) => {
    put(g, RB(0.5, 0.3, 0.5, 0.05), gold, 0, 0.15, 0);
    for (let i = 0; i < 8; i++) put(g, RB(0.4, 0.47, 0.4, 0.05), blocks[(i + (s > 0 ? 0 : 4)) % 8], 0, 0.5 + i * 0.47, 0, (i % 2) * 0.15);
    put(g, RB(0.5, 0.1, 0.5, 0.04), gold, 0, 4.3, 0);
    put(g, new THREE.SphereGeometry(0.34, 16, 12), globe, 0, 4.7, 0);
    for (let i = 0; i < 4; i++) put(g, RB(0.2, 0.14, 0.1, 0.04), land, Math.cos(i * 1.6) * 0.3, 4.7 + Math.sin(i * 2.3) * 0.15, Math.sin(i * 1.6) * 0.3, i * 1.6);
  });
  archRing(root, gold, PILLAR_X, 4.35, 0.12);
  greeters(root, (g, s) => totem(g, 1.8, s > 0 ? 0 : 2));
  return { root };
}

// ===================================================================== 🎃 Pumpkin Patch
function pumpkinFloor(ctx, rand) {
  fillAll(ctx, '#3b2a33');
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = ['#46323b', '#2f222a', '#4a3a2f', '#332a3f'][i % 4];
    ctx.globalAlpha = 0.7;
    const [x, y] = inDisc(rand);
    blob(ctx, rand, x, y, rnd(rand, 0.3, 1));
  }
  ctx.globalAlpha = 1;
  // 捲捲藤
  ctx.strokeStyle = '#4e7d2a';
  ctx.lineWidth = 0.06;
  for (let i = 0; i < 26; i++) {
    let [x, y] = inDisc(rand, R - 0.5);
    let a = rand() * PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 14; k++) {
      a += rnd(rand, -0.6, 0.6);
      x += Math.cos(a) * 0.18;
      y += Math.sin(a) * 0.18;
      ctx.lineTo(x, y);
      if (k % 4 === 2) leafShape(ctx, x, y, 0.3, 0.15, a + 1.2, '#558b2f', '#33691e');
    }
    ctx.stroke();
  }
  // 細南瓜
  for (let i = 0; i < 22; i++) {
    const [x, y] = inDisc(rand, R - 0.6);
    const r = rnd(rand, 0.16, 0.3);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x + 0.05, y + 0.07, r * 1.25, r, 0, 0, PI * 2);
    ctx.fill();
    for (const dx of [-0.45, 0, 0.45]) {
      ctx.fillStyle = dx ? '#ef6c00' : '#ff8f00';
      ctx.beginPath();
      ctx.ellipse(x + dx * r, y, r * 0.65, r * 0.9, 0, 0, PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(x - 0.03, y - r - 0.06, 0.06, 0.1);
  }
  // 霧
  for (let i = 0; i < 18; i++) {
    const [x, y] = inDisc(rand);
    const h = ctx.createRadialGradient(x, y, 0, x, y, 1.4);
    h.addColorStop(0, 'rgba(190,170,220,0.18)');
    h.addColorStop(1, 'rgba(190,170,220,0)');
    ctx.fillStyle = h;
    circle(ctx, x, y, 1.4);
    ctx.fill();
  }
}
function pumpkinSkin() {
  const root = new THREE.Group();
  const orange = M(0xff8f00, { roughness: 0.55 });
  const orange2 = M(0xef6c00, { roughness: 0.55 });
  const stemM = M(0x5d4037);
  const face = glowM(0xffd54f, 2.2);
  const wood = M(0x3e2f2a, { roughness: 0.95 });
  const vine = M(0x4e7d2a, { roughness: 0.8 });
  const purple = glowM(0xb388ff, 1.2);
  const jack = (g, y, s, k, lit = true) => {
    for (const [dx, m] of [[-0.12, orange2], [0, orange], [0.12, orange2]]) put(g, RB(0.32 * s, 0.46 * s, 0.5 * s, 0.14 * s), m, dx * s, y + 0.23 * s, 0);
    put(g, B(0.07 * s, 0.16 * s, 0.07 * s), stemM, 0, y + 0.52 * s, 0, 0, 0, 0.2);
    if (!lit) return;
    const z = 0.255 * s;
    for (const sd of [-1, 1]) {
      const e = put(g, new THREE.ConeGeometry(0.06 * s, 0.09 * s, 3), face, sd * 0.1 * s, y + 0.3 * s, z, 0, 0, 0);
      e.scale.z = 0.3;
    }
    put(g, B(0.28 * s, 0.05 * s, 0.03 * s), face, 0, y + 0.14 * s, z);
    for (const x of [-0.08, 0.05]) put(g, B(0.05 * s, 0.05 * s, 0.03 * s), face, x * s, y + 0.18 * s, z);
  };
  const pts = ringPoints(1.5);
  postsAt(root, pts, (g, p) => {
    put(g, B(0.14, 1.25, 0.14), wood, 0, 0.62, 0, 0, 0, ((p.k % 3) - 1) * 0.06);
    put(g, new THREE.ConeGeometry(0.1, 0.25, 4), wood, 0, 1.36, 0);
    if (p.k % 2 === 0) jack(g, 0, 1.0, p.k);
  });
  railsBetween(root, pts, (g, len, i) => {
    put(g, B(len + 0.05, 0.1, 0.06), wood, 0, 0.95, 0, 0, 0, ((i % 3) - 1) * 0.04);
    put(g, B(len + 0.05, 0.1, 0.06), wood, 0, 0.5, 0, 0, 0, ((i % 2) - 0.5) * 0.06);
    for (let k = 0; k < 3; k++) put(g, B(len / 3, 0.035, 0.035), vine, ((k + 0.5) / 3 - 0.5) * len, 0.75 + Math.sin(k + i) * 0.15, 0.05, 0, 0, Math.cos(k * 2 + i) * 0.5);
  });
  gatePillars(root, (g, s) => {
    for (let k = 0; k < 6; k++) put(g, B(0.36, 0.72, 0.36), wood, Math.sin(k * 1.3) * 0.04, 0.36 + k * 0.7, 0, k * 0.3 * s);
    jack(g, 4.25, 1.4, s > 0 ? 0 : 1);
  });
  archRing(root, wood, PILLAR_X, 4.35, 0.12);
  archRing(root, purple, PILLAR_X + 0.15, 4.35, 0.035);
  greeters(root, (g, s) => {
    jack(g, 0, 1.8, 0);
    jack(g, 0.75, 1.1, 1, s > 0);
  });
  return {
    root,
    anim(t) {
      face.emissiveIntensity = 1.8 + Math.sin(t * 9) * 0.25 + Math.sin(t * 23) * 0.2; // 燭光閃
      purple.emissiveIntensity = 1 + Math.sin(t * 1.5) * 0.4;
    },
  };
}

// ===================================================================== ☄️ Meteor Crater
function meteorFloor(ctx, rand, G) {
  if (G) fillAll(ctx, '#000');
  else {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, '#2a1f3d');
    g.addColorStop(0.5, '#3a2f4f');
    g.addColorStop(0.9, '#4b4060');
    g.addColorStop(1, '#2b2338');
    ctx.fillStyle = g;
    ctx.fillRect(-R, -R, R * 2, R * 2);
    // 撞擊放射線
    for (let k = 0; k < 40; k++) {
      const a = rand() * PI * 2;
      ctx.strokeStyle = `rgba(20,10,30,${rnd(rand, 0.2, 0.45)})`;
      ctx.lineWidth = rnd(rand, 0.05, 0.2);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 1.6, Math.sin(a) * 1.6);
      ctx.lineTo(Math.cos(a) * rnd(rand, 4, R), Math.sin(a) * rnd(rand, 4, R));
      ctx.stroke();
    }
    for (let i = 0; i < 26; i++) {
      const [x, y] = inDisc(rand, R - 0.5);
      const r = rnd(rand, 0.2, 0.6);
      ctx.fillStyle = 'rgba(10,5,20,0.45)';
      circle(ctx, x, y, r);
      ctx.fill();
      ctx.strokeStyle = 'rgba(150,130,180,0.35)';
      ctx.lineWidth = 0.05;
      circle(ctx, x - 0.03, y - 0.03, r);
      ctx.stroke();
    }
  }
  // 星塵 + 水晶 + 中心光（發光）
  for (let i = 0; i < 260; i++) {
    const [x, y] = inDisc(rand);
    ctx.fillStyle = `rgba(255,255,255,${rnd(rand, 0.25, 0.8)})`;
    ctx.fillRect(x, y, 0.04, 0.04);
  }
  const hc = ctx.createRadialGradient(0, 0, 0, 0, 0, 2);
  hc.addColorStop(0, 'rgba(64,196,255,0.75)');
  hc.addColorStop(1, 'rgba(64,196,255,0)');
  ctx.fillStyle = hc;
  circle(ctx, 0, 0, 2);
  ctx.fill();
  for (let i = 0; i < 30; i++) {
    const [x, y] = inDisc(rand, R - 0.6);
    const col = ['#40c4ff', '#b388ff', '#18ffff'][i % 3];
    ctx.fillStyle = col;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * PI);
    ctx.beginPath();
    ctx.moveTo(0, -0.2);
    ctx.lineTo(0.08, 0);
    ctx.lineTo(0, 0.2);
    ctx.lineTo(-0.08, 0);
    ctx.fill();
    ctx.restore();
  }
}
function meteorSkin() {
  const root = new THREE.Group();
  const rock = M(0x4a3f5c, { roughness: 0.9, flatShading: true });
  const rock2 = M(0x2f2740, { roughness: 0.9, flatShading: true });
  const cyan = glowM(0x40c4ff, 1.8, { flatShading: true });
  const violet = glowM(0xb388ff, 1.6, { flatShading: true });
  const line = glowM(0x18ffff, 1.4);
  const pts = ringPoints(1.5);
  postsAt(root, pts, (g, p) => {
    const r = put(g, new THREE.DodecahedronGeometry(0.4, 0), p.k % 2 ? rock : rock2, 0, 0.5, 0, p.k, p.k * 0.5);
    r.scale.set(0.9, 1.3, 0.9);
    const c = put(g, new THREE.OctahedronGeometry(0.14, 0), p.k % 2 ? cyan : violet, 0.12, 1.12, 0.05, 0, 0.2, -0.3);
    c.scale.y = 2.2;
    const c2 = put(g, new THREE.OctahedronGeometry(0.09, 0), p.k % 2 ? violet : cyan, -0.15, 1.0, 0, 0, -0.2, 0.4);
    c2.scale.y = 2;
  });
  railsBetween(root, pts, (g, len) => {
    put(g, RB(len, 0.3, 0.3, 0.1), rock2, 0, 0.18, 0);
    put(g, B(len, 0.05, 0.05), line, 0, 0.38, 0.12);
    put(g, B(len, 0.04, 0.04), line, 0, 0.85, 0);
  });
  gatePillars(root, (g, s) => {
    for (let k = 0; k < 5; k++) {
      const r = put(g, new THREE.DodecahedronGeometry(0.5 - k * 0.04, 0), k % 2 ? rock : rock2, 0, 0.45 + k * 0.8, 0, k + s, k);
      r.scale.y = 1.3;
    }
    const c = put(g, new THREE.OctahedronGeometry(0.32, 0), s > 0 ? cyan : violet, 0, 4.5, 0);
    c.scale.y = 1.8;
  });
  archRing(root, line, PILLAR_X, 4.35, 0.06);
  archRing(root, violet, PILLAR_X + 0.2, 4.35, 0.035);
  // 頂上一粒小隕石（拖住尾）
  const met = new THREE.Group();
  met.position.set(GX, 4.35 + PILLAR_X + 0.6, GZ);
  put(met, new THREE.DodecahedronGeometry(0.3, 0), rock, 0, 0, 0, 0.5, 0.5);
  const tail = put(met, new THREE.ConeGeometry(0.25, 1.0, 8), cyan, 0.55, 0.3, 0, 0, 0, PI / 2 + 0.5);
  tail.scale.z = 0.6;
  root.add(met);
  greeters(root, (g, s) => {
    const r = put(g, new THREE.DodecahedronGeometry(0.7, 0), rock2, 0, 0.6, 0, s);
    r.scale.y = 0.85;
    const c = put(g, new THREE.OctahedronGeometry(0.28, 0), s > 0 ? cyan : violet, 0.1, 1.35, 0, 0, 0, 0.2);
    c.scale.y = 2;
  });
  return {
    root,
    anim(t) {
      cyan.emissiveIntensity = 1.4 + Math.sin(t * 2.2) * 0.6;
      violet.emissiveIntensity = 1.3 + Math.sin(t * 2.2 + 1.6) * 0.6;
      line.emissiveIntensity = 1.0 + Math.sin(t * 4) * 0.4;
    },
  };
}

// ===================================================================== 😈 Hellfire
function hellFloor(ctx, rand, G) {
  if (G) fillAll(ctx, '#000');
  else {
    fillAll(ctx, '#1f1a1c');
    const S = 1.3;
    for (let j = -7; j <= 6; j++)
      for (let i = -7; i <= 6; i++) {
        const x = i * S + (j % 2 ? S / 2 : 0) + rnd(rand, -0.1, 0.1);
        const y = j * S + rnd(rand, -0.1, 0.1);
        ctx.fillStyle = `hsl(340, 6%, ${13 + rnd(rand, -3, 4)}%)`;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * PI * 2 + PI / 6;
          ctx.lineTo(x + Math.cos(a) * S * 0.56, y + Math.sin(a) * S * 0.56);
        }
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        ctx.fillRect(x - 0.3, y - 0.35, 0.4, 0.05);
      }
  }
  // 熔岩裂紋（發光）
  ctx.lineCap = 'round';
  // 三層（闊紅光 → 橙 → 黃芯）用同一個 seed，畫同一條線
  for (const [w, col] of [[0.22, 'rgba(255,61,0,0.5)'], [0.09, '#ff9100'], [0.035, '#ffe082']]) {
    const r2 = (() => {
      let s = 9;
      return () => ((s = (s * 16807) % 2147483647) / 2147483647);
    })();
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    for (let i = 0; i < 16; i++) {
      const a0 = r2() * PI * 2;
      const d = r2() * (R - 1);
      const n = 6 + Math.floor(r2() * 8);
      let x = Math.cos(a0) * d;
      let y = Math.sin(a0) * d;
      let a = r2() * PI * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < n; k++) {
        a += (r2() - 0.5) * 1.4;
        x += Math.cos(a) * 0.35;
        y += Math.sin(a) * 0.35;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  // 中間五角星魔法陣（暗紅）
  ctx.strokeStyle = 'rgba(255,82,82,0.55)';
  ctx.lineWidth = 0.08;
  circle(ctx, 0, 0, 2.2);
  ctx.stroke();
  circle(ctx, 0, 0, 1.95);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    ctx.fillStyle = '#ff5252';
    circle(ctx, Math.cos(a) * 2.07, Math.sin(a) * 2.07, 0.1);
    ctx.fill();
  }
}
function hellSkin() {
  const root = new THREE.Group();
  const obsidian = M(0x1c1620, { roughness: 0.3, metalness: 0.3, flatShading: true });
  const iron = M(0x37302f, { roughness: 0.5, metalness: 0.6 });
  const lava = glowM(0xff6d00, 2.0);
  const flame = glowM(0xffab00, 2.6, { transparent: true, opacity: 0.9 });
  const flame2 = glowM(0xff3d00, 2.2);
  const torch = (g, y, s = 1) => {
    put(g, cyl(0.05 * s, 0.04 * s, 0.5 * s, 6), iron, 0, y + 0.25 * s, 0);
    put(g, cyl(0.12 * s, 0.07 * s, 0.12 * s, 6), iron, 0, y + 0.55 * s, 0);
    put(g, new THREE.ConeGeometry(0.11 * s, 0.32 * s, 6), flame2, 0, y + 0.76 * s, 0);
    put(g, new THREE.ConeGeometry(0.06 * s, 0.22 * s, 6), flame, 0, y + 0.8 * s, 0);
  };
  const pts = ringPoints(1.3);
  postsAt(root, pts, (g, p) => {
    if (p.k % 4 === 2) {
      put(g, B(0.16, 0.9, 0.16), iron, 0, 0.45, 0);
      torch(g, 0.9);
      return;
    }
    const h = 1.1 + ((p.k * 7) % 5) * 0.12;
    put(g, new THREE.ConeGeometry(0.2, h, 5), obsidian, 0, h / 2, 0, p.k);
    put(g, new THREE.ConeGeometry(0.1, h * 0.5, 4), obsidian, 0.18, h * 0.25, 0.05, p.k, 0, -0.4);
  });
  railsBetween(root, pts, (g, len) => {
    put(g, B(len, 0.1, 0.1), iron, 0, 0.8, 0);
    put(g, B(len, 0.16, 0.16), iron, 0, 0.3, 0);
    put(g, B(len, 0.04, 0.17), lava, 0, 0.3, 0);
    for (const f of [-0.25, 0.25]) put(g, new THREE.ConeGeometry(0.05, 0.22, 4), iron, f * len, 0.95, 0);
  });
  gatePillars(root, (g, s) => {
    put(g, new THREE.CylinderGeometry(0.22, 0.38, 4.1, 5), obsidian, 0, 2.05, 0, s);
    for (const y of [0.9, 2.0, 3.1]) put(g, B(0.5, 0.06, 0.5), lava, 0, y, 0, s * 0.3);
    for (let i = 0; i < 4; i++) put(g, new THREE.ConeGeometry(0.08, 0.4, 4), obsidian, Math.cos(i * PI / 2) * 0.3, 1.5 + i * 0.5, Math.sin(i * PI / 2) * 0.3, 0, Math.sin(i * PI / 2) * 1.2, -Math.cos(i * PI / 2) * 1.2);
    torch(g, 4.05, 1.4);
  });
  archRing(root, iron, PILLAR_X, 4.35, 0.12);
  archRing(root, lava, PILLAR_X, 4.35, 0.05, GZ - 0.1);
  for (let i = 1; i < 6; i++) {
    const a = (i / 6) * PI;
    put(root, new THREE.ConeGeometry(0.08, 0.35, 4), obsidian, GX + Math.cos(a) * (PILLAR_X + 0.2), 4.35 + Math.sin(a) * (PILLAR_X + 0.2), GZ, 0, 0, a - PI / 2);
  }
  greeters(root, (g) => {
    put(g, B(0.2, 1.6, 0.2), iron, 0, 0.8, 0);
    torch(g, 1.6, 1.6);
  });
  return {
    root,
    anim(t) {
      flame.emissiveIntensity = 2.2 + Math.sin(t * 11) * 0.4 + Math.sin(t * 27) * 0.3;
      flame2.emissiveIntensity = 1.8 + Math.sin(t * 8 + 1) * 0.4;
      lava.emissiveIntensity = 1.6 + Math.sin(t * 1.4) * 0.5;
    },
  };
}

// ===================================================================== 🤠 Wild West Ranch
function ranchFloor(ctx, rand) {
  fillAll(ctx, '#a87c4f');
  for (let i = 0; i < 150; i++) {
    ctx.fillStyle = ['#b58a5a', '#9a6f45', '#c29766', '#8f673f'][i % 4];
    ctx.globalAlpha = 0.65;
    const [x, y] = inDisc(rand);
    blob(ctx, rand, x, y, rnd(rand, 0.3, 1));
  }
  ctx.globalAlpha = 1;
  // 乾草
  ctx.lineWidth = 0.03;
  for (let i = 0; i < 40; i++) {
    const [cx, cy] = inDisc(rand, R - 0.8);
    for (let k = 0; k < 40; k++) {
      const x = cx + rnd(rand, -0.5, 0.5);
      const y = cy + rnd(rand, -0.4, 0.4);
      const a = rand() * PI;
      ctx.strokeStyle = ['#f0d36a', '#e0b84a', '#fbe38c'][k % 3];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * 0.3, y + Math.sin(a) * 0.3);
      ctx.stroke();
    }
  }
  // 蹄印
  ctx.fillStyle = 'rgba(80,50,25,0.45)';
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * PI * 2;
    const d = 3.4 + (k % 2) * 0.4;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    ctx.beginPath();
    ctx.arc(x, y, 0.13, a + 0.5, a + PI * 2 - 0.5);
    ctx.lineTo(x, y);
    ctx.fill();
  }
  // 馬蹄鐵
  for (let i = 0; i < 9; i++) {
    const [x, y] = inDisc(rand, R - 1);
    ctx.strokeStyle = '#90a4ae';
    ctx.lineWidth = 0.08;
    ctx.beginPath();
    ctx.arc(x, y, 0.18, PI * 0.15, PI * 1.85, true);
    ctx.stroke();
  }
  // 中間 ⭐ 牛仔星
  ctx.fillStyle = '#8d5a2b';
  circle(ctx, 0, 0, 1.4);
  ctx.fill();
  ctx.fillStyle = '#ffca28';
  star(ctx, 0, 0, 1.1, 0.48);
  ctx.fill();
  ctx.strokeStyle = '#ffe082';
  ctx.lineWidth = 0.07;
  circle(ctx, 0, 0, 1.3);
  ctx.stroke();
}
function ranchSkin() {
  const root = new THREE.Group();
  const wood = M(0x8d6e4c, { roughness: 0.95 });
  const wood2 = M(0x6d5236, { roughness: 0.95 });
  const hay = M(0xe9c75a, { roughness: 1 });
  const twine = M(0xa1773b, { roughness: 1 });
  const iron = M(0x546e7a, { roughness: 0.4, metalness: 0.7 });
  const red = M(0xc62828, { roughness: 0.6 });
  const wheel = (g, y, s, ry = 0) => {
    const w = new THREE.Group();
    w.position.y = y;
    w.rotation.y = ry;
    put(w, new THREE.TorusGeometry(0.45 * s, 0.05 * s, 6, 18), wood2, 0, 0, 0);
    for (let i = 0; i < 6; i++) put(w, B(0.85 * s, 0.04 * s, 0.04 * s), wood, 0, 0, 0, 0, 0, (i / 6) * PI);
    put(w, cyl(0.08 * s, 0.08 * s, 0.1 * s, 8), iron, 0, 0, 0, 0, PI / 2);
    g.add(w);
  };
  const bale = (g, y, ry = 0) => {
    put(g, RB(0.75, 0.42, 0.45, 0.06), hay, 0, y + 0.21, 0, ry);
    for (const x of [-0.2, 0.2]) put(g, B(0.04, 0.44, 0.47), twine, Math.cos(ry) * x, y + 0.21, -Math.sin(ry) * x, ry);
  };
  const pts = ringPoints(1.6);
  postsAt(root, pts, (g, p) => {
    put(g, RB(0.22, 1.3, 0.22, 0.03), p.k % 2 ? wood : wood2, 0, 0.65, 0, (p.k % 3) * 0.1);
    put(g, B(0.26, 0.05, 0.26), wood2, 0, 1.31, 0);
    if (p.k % 6 === 3) {
      const w = new THREE.Group();
      w.position.z = 0.15;
      wheel(w, 0.5, 1, 0);
      g.add(w);
    }
    if (p.k % 6 === 0) {
      const bg = new THREE.Group();
      bg.position.set(0, 0, -0.55);
      bale(bg, 0, 0.3);
      g.add(bg);
    }
  });
  railsBetween(root, pts, (g, len, i) => {
    for (const [y, m] of [[0.35, wood], [0.72, wood2], [1.08, wood]]) put(g, RB(len + 0.15, 0.13, 0.07, 0.025), m, 0, y + ((i % 2) - 0.5) * 0.03, 0.06, 0, 0, ((i % 3) - 1) * 0.02);
  });
  gatePillars(root, (g) => {
    put(g, RB(0.38, 4.6, 0.38, 0.05), wood2, 0, 2.3, 0);
    wheel(g, 1.2, 1.2, 0);
    g.children[g.children.length - 1].position.z = 0.25;
    bale(g, 0, 0);
    g.children[g.children.length - 1].position.x = 0;
  });
  const beam = new THREE.Group();
  beam.position.set(GX, 0, GZ);
  put(beam, RB(PILLAR_X * 2 + 1.0, 0.3, 0.3, 0.05), wood, 0, 4.4, 0);
  // 馬蹄鐵（開口向上 = 好運）
  const shoe = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 6, 14, PI * 1.6), iron);
  shoe.position.set(0, 4.95, -0.05);
  shoe.rotation.z = -PI * 0.3 + PI;
  beam.add(shoe);
  for (const x of [-1.2, 1.2]) put(beam, B(0.05, 0.4, 0.4), red, x, 4.0, -0.18); // 紅色布
  root.add(beam);
  greeters(root, (g, s) => {
    bale(g, 0, 0);
    bale(g, 0.42, 0.4);
    if (s > 0) {
      const w = new THREE.Group();
      w.position.set(0.5, 0, 0.3);
      wheel(w, 0.45, 1, 0.3);
      g.add(w);
    }
  });
  return { root };
}

// ===================================================================== 👑 Royal Treasury
function royalFloor(ctx, rand) {
  // 雲石格仔
  const S = 1.2;
  for (let j = -8; j <= 7; j++)
    for (let i = -8; i <= 7; i++) {
      ctx.fillStyle = (i + j) % 2 ? '#f3ede2' : '#d9cfbf';
      ctx.fillRect(i * S, j * S, S, S);
    }
  ctx.strokeStyle = 'rgba(150,140,130,0.35)';
  ctx.lineWidth = 0.025;
  for (let i = 0; i < 60; i++) {
    let [x, y] = inDisc(rand);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      x += rnd(rand, -0.4, 0.4);
      y += rnd(rand, -0.4, 0.4);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // 紅地氈（北 → 南）+ 圓形地氈喺中間
  const carpet = (x0, y0, w, h) => {
    ctx.fillStyle = '#b71c1c';
    ctx.fillRect(x0, y0, w, h);
    ctx.fillStyle = '#ffc107';
    ctx.fillRect(x0, y0, 0.12, h);
    ctx.fillRect(x0 + w - 0.12, y0, 0.12, h);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x0 + 0.3, y0, 0.1, h);
  };
  carpet(-1.1, -R, 2.2, R * 2);
  ctx.fillStyle = '#ffc107';
  circle(ctx, 0, 0, 2.6);
  ctx.fill();
  ctx.fillStyle = '#b71c1c';
  circle(ctx, 0, 0, 2.45);
  ctx.fill();
  ctx.strokeStyle = '#ffc107';
  ctx.lineWidth = 0.06;
  circle(ctx, 0, 0, 2.1);
  ctx.stroke();
  // 皇冠
  ctx.fillStyle = '#ffc107';
  ctx.beginPath();
  ctx.moveTo(-1.0, 0.55);
  ctx.lineTo(-1.1, -0.45);
  ctx.lineTo(-0.5, 0.05);
  ctx.lineTo(0, -0.75);
  ctx.lineTo(0.5, 0.05);
  ctx.lineTo(1.1, -0.45);
  ctx.lineTo(1.0, 0.55);
  ctx.fill();
  for (const [x, y, c] of [[-1.1, -0.5, '#e040fb'], [0, -0.8, '#40c4ff'], [1.1, -0.5, '#69f0ae'], [0, 0.3, '#ff1744']]) {
    ctx.fillStyle = c;
    circle(ctx, x, y, 0.13);
    ctx.fill();
  }
  // 金幣
  for (let i = 0; i < 46; i++) {
    const [x, y] = inDisc(rand, R - 0.4);
    if (Math.abs(x) < 1.3) continue;
    ctx.fillStyle = '#c79100';
    circle(ctx, x + 0.02, y + 0.03, 0.12);
    ctx.fill();
    ctx.fillStyle = '#ffd54f';
    circle(ctx, x, y, 0.12);
    ctx.fill();
    ctx.fillStyle = '#fff59d';
    circle(ctx, x - 0.03, y - 0.03, 0.04);
    ctx.fill();
  }
}
function royalSkin() {
  const root = new THREE.Group();
  const marble = M(0xf5f0e6, { roughness: 0.3 });
  const gold = M(0xffc107, { roughness: 0.2, metalness: 0.9, emissive: 0x5d3a00, emissiveIntensity: 0.35 });
  const velvet = M(0xb71c1c, { roughness: 0.8 });
  const chestW = M(0x6d4c41, { roughness: 0.7 });
  const jewels = [0xe040fb, 0x40c4ff, 0x69f0ae, 0xff1744].map((c) => glowM(c, 1.0, { flatShading: true }));
  const coin = M(0xffd54f, { roughness: 0.25, metalness: 0.8, emissive: 0x6d4c00, emissiveIntensity: 0.3 });
  const crown = (g, y, s) => {
    put(g, cyl(0.2 * s, 0.2 * s, 0.12 * s, 10, 1), gold, 0, y, 0);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * PI * 2;
      put(g, new THREE.ConeGeometry(0.05 * s, 0.18 * s, 4), gold, Math.cos(a) * 0.17 * s, y + 0.14 * s, Math.sin(a) * 0.17 * s);
    }
    put(g, new THREE.OctahedronGeometry(0.07 * s, 0), jewels[0], 0, y + 0.12 * s, 0);
  };
  const treasure = (g) => {
    put(g, RB(0.6, 0.35, 0.4, 0.04), chestW, 0, 0.18, 0);
    put(g, RB(0.62, 0.14, 0.42, 0.05), chestW, 0, 0.42, -0.08, 0, -0.5);
    put(g, B(0.64, 0.06, 0.42), gold, 0, 0.3, 0);
    for (let i = 0; i < 7; i++) put(g, cyl(0.07, 0.07, 0.025, 10), coin, -0.18 + (i % 4) * 0.12, 0.37 + Math.floor(i / 4) * 0.03, 0.05 + (i % 2) * 0.06, 0, (i - 3) * 0.2, (i % 3) * 0.2);
    put(g, new THREE.OctahedronGeometry(0.06, 0), jewels[1], 0.1, 0.42, 0.12);
  };
  const pts = ringPoints(1.6);
  postsAt(root, pts, (g, p) => {
    put(g, B(0.36, 0.14, 0.36), gold, 0, 0.07, 0);
    put(g, cyl(0.13, 0.15, 1.05, 12), marble, 0, 0.66, 0);
    put(g, B(0.32, 0.1, 0.32), gold, 0, 1.22, 0);
    put(g, new THREE.SphereGeometry(0.1, 10, 8), gold, 0, 1.34, 0);
    if (p.k % 5 === 2) {
      const t = new THREE.Group();
      t.position.set(0, 0, -0.7);
      treasure(t);
      g.add(t);
    }
  });
  railsBetween(root, pts, (g, len) => sagRail(g, len, 1.1, 0.25, 0.045, velvet, 7));
  gatePillars(root, (g) => {
    put(g, B(0.7, 0.3, 0.7), gold, 0, 0.15, 0);
    put(g, cyl(0.26, 0.3, 3.8, 14), marble, 0, 2.2, 0);
    for (let i = 0; i < 6; i++) put(g, B(0.04, 3.6, 0.04), M(0xe0d8c8, { roughness: 0.4 }), Math.cos((i / 6) * PI * 2) * 0.27, 2.2, Math.sin((i / 6) * PI * 2) * 0.27);
    put(g, B(0.62, 0.2, 0.62), gold, 0, 4.2, 0);
    crown(g, 4.4, 1.6);
  });
  archRing(root, gold, PILLAR_X, 4.35, 0.12);
  for (let i = 1; i < 6; i++) {
    const a = (i / 6) * PI;
    put(root, new THREE.OctahedronGeometry(0.1, 0), jewels[i % 4], GX + Math.cos(a) * PILLAR_X, 4.35 + Math.sin(a) * PILLAR_X, GZ - 0.12);
  }
  greeters(root, (g) => {
    treasure(g);
    const t2 = new THREE.Group();
    t2.position.set(0.3, 0, 0.5);
    for (let i = 0; i < 6; i++) put(t2, cyl(0.08, 0.08, 0.025, 10), coin, 0, 0.015 + i * 0.026, 0);
    g.add(t2);
  });
  return { root, anim: (t) => jewels.forEach((m, i) => (m.emissiveIntensity = 0.8 + Math.sin(t * 2 + i) * 0.4)) };
}

export const INDEX_SKINS = {
  rainforest: { build: rainforestSkin, floor: rainforestFloor, seed: 101, look: { roughness: 0.9 }, ring: '#43a047' },
  reef: { build: reefSkin, floor: reefFloor, seed: 102, look: { roughness: 0.35 }, ring: '#26c6da' },
  birds: { build: birdsSkin, floor: birdsFloor, seed: 103, look: { roughness: 0.95 }, ring: '#fdd835' },
  arctic: { build: arcticSkin, floor: arcticFloor, seed: 104, look: { roughness: 0.3 }, ring: '#1e88e5' },
  crates: { build: cratesSkin, floor: cratesFloor, seed: 105, look: { roughness: 0.9 }, ring: '#ffca28' },
  mine: { build: mineSkin, floor: mineFloor, seed: 106, look: { roughness: 0.9, glow: 1.1, glowMap: true }, ring: '#e040fb' },
  enchanted: { build: enchantedSkin, floor: enchantedFloor, seed: 107, look: { roughness: 0.9, glow: 1.0, glowMap: true }, ring: '#b2ff59' },
  tundra: { build: tundraSkin, floor: tundraFloor, seed: 108, look: { roughness: 0.95 }, ring: '#fff3dc' },
  explorer: { build: explorerSkin, floor: explorerFloor, seed: 109, look: { roughness: 0.8 }, ring: '#ffc107' },
  pumpkin: { build: pumpkinSkin, floor: pumpkinFloor, seed: 110, look: { roughness: 0.95 }, ring: '#ff8f00' },
  meteor: { build: meteorSkin, floor: meteorFloor, seed: 111, look: { roughness: 0.8, glow: 1.2, glowMap: true }, ring: '#40c4ff' },
  hellfire: { build: hellSkin, floor: hellFloor, seed: 112, look: { roughness: 0.6, glow: 1.4, glowMap: true }, ring: '#ff3d00' },
  ranch: { build: ranchSkin, floor: ranchFloor, seed: 113, look: { roughness: 0.95 }, ring: '#a87c4f' },
  royal: { build: royalSkin, floor: royalFloor, seed: 114, look: { roughness: 0.35 }, ring: '#ffc107' },
  ...EXTRA_INDEX_SKINS,
};
