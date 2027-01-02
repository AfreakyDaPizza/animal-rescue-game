// 🐉 Issue #41（2027-01-02）🎆 Season 2 Pass Tier 10：🏯 Dragon Temple 地塊皮膚
//   紅漆柱 + 金頂、翡翠瓦欄杆、柱頂紅燈籠（會擺）、閘口牌坊（兩層翡翠屋頂 + 金牌匾）、
//   迎賓：石獅龍 + 頭頂浮住嘅發光龍珠；地板：紅磚 + 金邊、中間金色雲紋龍珠圈（發光）。
//   plotSkins.js 加入：DRAGON_PLOT_SKINS（樣）＋ DRAGON_PLOT_INFO（揀皮膚面板文字，season2: true）
import * as THREE from 'three';
import { B, GX, GZ, M, PI, PILLAR_X, R as PLOT_R, RB, circle, gatePillars, glowM, greeters, inDisc, postsAt, put, railsBetween, ringPoints, rnd } from './plotSkinKit.js';

function dragonTempleSkin() {
  const root = new THREE.Group();
  const red = M(0xc62828, { roughness: 0.45 });
  const redD = M(0x8e1b1b, { roughness: 0.5 });
  const gold = M(0xffc23d, { roughness: 0.3, metalness: 0.75 });
  const jade = M(0x1f9e6e, { roughness: 0.35, metalness: 0.2 });
  const jadeD = M(0x136c4b, { roughness: 0.4 });
  const stone = M(0xcfc6b8, { roughness: 0.9 });
  const lantern = glowM(0xff3b2f, 1.6);
  const pearl = glowM(0xffe27a, 2.2);
  const pts = ringPoints(2.2);
  const live = new THREE.Group();
  const swings = [];
  postsAt(root, pts, (g, p) => {
    put(g, RB(0.42, 0.18, 0.42, 0.04), stone, 0, 0.09, 0);
    put(g, new THREE.CylinderGeometry(0.15, 0.17, 1.6, 10), red, 0, 0.98, 0);
    put(g, RB(0.38, 0.1, 0.38, 0.03), gold, 0, 1.82, 0);
    put(g, new THREE.ConeGeometry(0.3, 0.26, 4), jade, 0, 2.0, 0, PI / 4);
    put(g, new THREE.SphereGeometry(0.06, 8, 6), gold, 0, 2.16, 0);
    if (p.k % 2 === 0) {
      // 柱邊掛一盞燈籠（會擺，唔焊）
      const hang = new THREE.Group();
      hang.position.set(p.x - Math.sin(p.rot) * 0.3, 1.72, p.z - Math.cos(p.rot) * 0.3);
      put(hang, B(0.02, 0.18, 0.02), gold, 0, -0.09, 0);
      const l = put(hang, new THREE.SphereGeometry(0.15, 10, 8), lantern, 0, -0.3, 0);
      l.scale.y = 1.2;
      put(hang, new THREE.CylinderGeometry(0.07, 0.07, 0.04, 8), gold, 0, -0.13, 0);
      put(hang, new THREE.CylinderGeometry(0.07, 0.07, 0.04, 8), gold, 0, -0.48, 0);
      live.add(hang);
      swings.push(hang);
    }
  });
  railsBetween(root, pts, (g, len) => {
    put(g, RB(len, 0.1, 0.16, 0.03), redD, 0, 0.35, 0);
    put(g, RB(len, 0.12, 0.2, 0.03), jade, 0, 0.95, 0);
    put(g, B(len * 0.98, 0.04, 0.22), gold, 0, 1.03, 0);
    const n = Math.max(1, Math.round(len / 0.45));
    for (let i = 0; i < n; i++) put(g, B(0.06, 0.55, 0.06), redD, -len / 2 + (i + 0.5) * (len / n), 0.65, 0);
  });
  // 🏯 閘口牌坊：兩條大紅柱 + 石墩 + 金箍
  gatePillars(root, (g) => {
    put(g, RB(0.8, 0.5, 0.8, 0.06), stone, 0, 0.25, 0);
    put(g, new THREE.CylinderGeometry(0.26, 0.28, 4.1, 14), red, 0, 2.5, 0);
    for (const y of [1.0, 3.6]) put(g, new THREE.CylinderGeometry(0.3, 0.3, 0.12, 14), gold, 0, y, 0);
  });
  const w = PILLAR_X * 2 + 1.6;
  put(root, RB(w - 0.6, 0.32, 0.4, 0.05), red, GX, 3.9, GZ);
  put(root, RB(w - 0.4, 0.08, 0.46, 0.03), gold, GX, 4.08, GZ);
  // 兩層翡翠屋頂 + 翹角
  for (const [yy, ww] of [[4.5, w + 1.0], [5.5, w * 0.62]]) {
    put(root, RB(ww, 0.22, 1.5, 0.05), jade, GX, yy, GZ);
    put(root, RB(ww * 0.86, 0.28, 1.1, 0.06), jadeD, GX, yy + 0.24, GZ);
    put(root, RB(ww * 0.5, 0.12, 0.3, 0.03), gold, GX, yy + 0.42, GZ);
    for (const s of [-1, 1]) {
      put(root, new THREE.ConeGeometry(0.14, 0.5, 6), gold, GX + s * (ww / 2 - 0.05), yy + 0.25, GZ, 0, 0, s * -0.9);
    }
  }
  put(root, RB(0.6, 0.9, 0.2, 0.04), red, GX, 5.0, GZ); // 上層中間柱
  // 🪧 金牌匾（canvas 字）
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#7a1010';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#ffd54f';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 84);
  ctx.fillStyle = '#ffd54f';
  ctx.font = 'bold 40px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DRAGON', 128, 50);
  const plaqueTex = new THREE.CanvasTexture(c);
  plaqueTex.colorSpace = THREE.SRGBColorSpace;
  const plaque = M(0xffffff, { map: plaqueTex, emissive: 0xffffff, emissiveMap: plaqueTex, emissiveIntensity: 0.35 });
  for (const sz of [-1, 1]) put(root, new THREE.PlaneGeometry(1.7, 0.64), plaque, GX, 3.9, GZ + sz * 0.21, sz > 0 ? 0 : PI);
  // 🦁 迎賓：石獅龍（方塊）坐喺石墩上（greeters 本地 +z = 向北／出面，所以個頭喺 +z）
  greeters(root, (g) => {
    put(g, RB(0.9, 0.6, 0.9, 0.06), stone, 0, 0.3, 0);
    put(g, RB(1.0, 0.1, 1.0, 0.03), redD, 0, 0.64, 0);
    put(g, RB(0.5, 0.55, 0.62, 0.08), stone, 0, 0.97, -0.05); // 身
    put(g, RB(0.55, 0.5, 0.5, 0.1), stone, 0, 1.45, 0.15); // 頭
    put(g, RB(0.62, 0.36, 0.2, 0.06), jade, 0, 1.5, -0.06); // 鬃毛
    put(g, RB(0.3, 0.18, 0.16, 0.04), stone, 0, 1.36, 0.45); // 嘴
    for (const s of [-1, 1]) {
      put(g, new THREE.SphereGeometry(0.06, 8, 6), pearl, s * 0.14, 1.55, 0.41);
      put(g, new THREE.ConeGeometry(0.05, 0.28, 6), gold, s * 0.16, 1.82, 0.1, 0, -0.3, s * -0.35);
      put(g, RB(0.16, 0.36, 0.18, 0.04), stone, s * 0.16, 0.86, 0.28); // 前腳
    }
  });
  // 浮住嘅龍珠（會郁，唔焊）
  const pearls = [];
  for (const s of [-1, 1]) {
    const pm = put(live, new THREE.IcosahedronGeometry(0.2, 1), pearl, GX + s * 2.85, 2.35, GZ - 0.75);
    pearls.push(pm);
  }
  return {
    root,
    live,
    anim(t) {
      lantern.emissiveIntensity = 1.3 + Math.sin(t * 2.4) * 0.35;
      pearl.emissiveIntensity = 1.8 + Math.sin(t * 3) * 0.6;
      swings.forEach((h, i) => {
        h.rotation.z = Math.sin(t * 1.8 + i) * 0.18;
        h.rotation.x = Math.sin(t * 1.3 + i * 0.7) * 0.1;
      });
      pearls.forEach((p, i) => {
        p.rotation.y = t * 1.2 + i;
        p.position.y = 2.35 + Math.sin(t * 2 + i * 2) * 0.14;
      });
    },
  };
}

function dragonTempleFloor(ctx, rand, glowOnly) {
  const R = PLOT_R;
  ctx.fillStyle = glowOnly ? '#000' : '#8e2a1e';
  ctx.fillRect(-R, -R, R * 2, R * 2);
  if (!glowOnly) {
    // 紅磚：一格格，深淺唔同
    const S = 1.1;
    for (let x = -R; x < R; x += S) {
      for (let y = -R; y < R; y += S) {
        const v = Math.floor(rand() * 26);
        ctx.fillStyle = `rgb(${150 + v},${46 + v / 2},${34 + v / 3})`;
        ctx.fillRect(x + 0.04, y + 0.04, S - 0.08, S - 0.08);
      }
    }
    // 石仔路由閘口（北）去中心
    ctx.fillStyle = '#d8ccb6';
    ctx.fillRect(-0.9, -R, 1.8, R);
    for (let i = 0; i < 30; i++) {
      const [x, y] = inDisc(rand);
      ctx.fillStyle = 'rgba(255,200,80,0.18)';
      circle(ctx, x, y, rnd(rand, 0.08, 0.2));
      ctx.fill();
    }
  }
  // 金色大圈 + 雲紋 + 中間龍珠（glow 版都畫）
  ctx.save();
  ctx.strokeStyle = glowOnly ? '#b8860b' : '#ffc23d';
  ctx.lineWidth = 0.22;
  circle(ctx, 0, 0, 4.6);
  ctx.stroke();
  ctx.lineWidth = 0.1;
  circle(ctx, 0, 0, 4.2);
  ctx.stroke();
  // 8 個雲紋捲
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const cx = Math.cos(a) * 3.1;
    const cy = Math.sin(a) * 3.1;
    ctx.lineWidth = 0.14;
    ctx.beginPath();
    for (let k = 0; k <= 24; k++) {
      const tt = (k / 24) * PI * 3;
      const r = 0.1 + (k / 24) * 0.6;
      ctx.lineTo(cx + Math.cos(a + tt) * r, cy + Math.sin(a + tt) * r);
    }
    ctx.stroke();
  }
  // 龍身（S 形金帶）
  ctx.lineWidth = 0.35;
  ctx.strokeStyle = glowOnly ? '#a0522d' : '#e53935';
  ctx.beginPath();
  for (let k = 0; k <= 60; k++) {
    const tt = k / 60;
    const a = tt * PI * 2;
    ctx.lineTo(Math.cos(a) * (2.0 + Math.sin(a * 3) * 0.35), Math.sin(a) * (2.0 + Math.sin(a * 3) * 0.35));
  }
  ctx.stroke();
  const g = ctx.createRadialGradient(0, 0, 0.1, 0, 0, 1.2);
  g.addColorStop(0, glowOnly ? '#ffe9a0' : '#fff3c4');
  g.addColorStop(1, glowOnly ? 'rgba(0,0,0,0)' : 'rgba(255,194,61,0.2)');
  ctx.fillStyle = g;
  circle(ctx, 0, 0, 1.2);
  ctx.fill();
  ctx.restore();
}

export const DRAGON_PLOT_SKINS = {
  dragonTemple: { build: dragonTempleSkin, floor: dragonTempleFloor, seed: 2027, look: { roughness: 0.6, glow: 1.3, glowMap: true }, ring: '#ffc23d' },
};
export const DRAGON_PLOT_INFO = [
  { id: 'dragonTemple', emoji: '🏯', name: 'Dragon Temple', season2: true, text: 'Red temple posts with swinging lanterns, a jade-roof gate, stone dragon-lions and a glowing golden dragon circle.' },
];
