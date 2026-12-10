// 🎨 Plot Skins：📖 Index 獎勵皮膚 第 2 批（Issue #38，小朋友 2026-12-10：「add more plot skins to index rewards like the santa rng and admin abuse or even mutations」）
// - 🎰 santaRng   Santa's Lucky Workshop：糖果棒柱、角子機（禮物轉輪會轉）、閃燈、金幣地板
// - 📢 aaArena    Admin Abuse Arena：雪堡圍牆、射燈架（光柱會掃）、大聲公、雪人、彩紙落
// - 🧪 mutLab     Mutation Lab：變異試管柱、大水缸（泡泡）、DNA 螺旋（會轉）
// - 🌈 prismatic  Prismatic Mutation：每種變異一隻顏色嘅水晶、彩虹拱門、浮水晶
// 解鎖規則喺 src/data/plotSkinRewards.js；格式同 plotSkinsIndex.js 一樣（plotSkinsIndex.js 將 EXTRA_INDEX_SKINS 併入 INDEX_SKINS）
// 唔郁嘅嘢 plotSkins.js 會焊埋；會郁嘅放 `live`（唔焊）：mesh 設 userData.live = true，最尾 liftLive() 搬出嚟
import * as THREE from 'three';
import { PI, R, GX, GZ, PILLAR_X, M, glowM, B, RB, put, ringPoints, railsBetween, postsAt, gatePillars, greeters, archRing, circle, star, rnd, inDisc, seeded } from './plotSkinKit.js';
import { caneStripes, giftBox, GIFT_COLS } from './plotSkinsWinter.js';
import { MUTATIONS, mutationInfo } from './data/animals.js';

const cyl = (r1, r2, h, n = 10, open = false) => new THREE.CylinderGeometry(r1, r2, h, n, 1, open);
const fillAll = (ctx, c) => {
  ctx.fillStyle = c;
  ctx.fillRect(-R, -R, R * 2, R * 2);
};
const MUT_COLS = MUTATIONS.map((m) => mutationInfo(m)?.color || '#ffffff');
const live = (m) => ((m.userData.live = true), m);
// 將 userData.live 嘅 mesh 由 root 搬去一個唔焊嘅 group（位置／角度保持）
function liftLive(root) {
  const out = new THREE.Group();
  root.updateMatrixWorld(true);
  out.updateMatrixWorld(true);
  const list = [];
  root.traverse((o) => o.userData.live && list.push(o));
  for (const o of list) {
    out.attach(o);
    o.userData.q0 = o.quaternion.clone();
    o.userData.p0 = o.position.clone();
    o.traverse((c) => {
      c.userData.noSnow = true;
      if (c.isMesh) c.frustumCulled = false;
    });
  }
  out.userData.noSnow = true;
  return out;
}
// 文字牌（canvas 貼圖，發光）
function textTex(text, { w = 512, h = 128, bg = '#b71c1c', fg = '#ffeb3b', border = '#ffc107', font = 'bold 84px Arial Black, Arial, sans-serif' } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = border;
  ctx.lineWidth = h * 0.1;
  ctx.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText(text, w / 2, h / 2 + 4);
  ctx.fillStyle = fg;
  ctx.fillText(text, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const signMat = (tex, k = 0.6) => new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: k, roughness: 0.5 });
const ease = (x) => (x >= 1 ? 1 : 1 - Math.pow(1 - x, 3));

// ===================================================================== 🎰 Santa's Lucky Workshop
// 轉輪貼圖：6 個聖誕符號（禮物、星、糖果棒、鐘、7、聖誕樹）
let reelTexCache = null;
function reelTex() {
  if (reelTexCache) return reelTexCache;
  const S = 96;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S * 6;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 6; i++) {
    const y0 = i * S;
    ctx.fillStyle = i % 2 ? '#fffdf5' : '#fff3e0';
    ctx.fillRect(0, y0, S, S);
    ctx.save();
    ctx.translate(S / 2, y0 + S / 2);
    if (i === 0) { // 🎁
      ctx.fillStyle = '#e53935';
      ctx.fillRect(-26, -18, 52, 42);
      ctx.fillStyle = '#ffc107';
      ctx.fillRect(-5, -18, 10, 42);
      ctx.fillRect(-26, -6, 52, 8);
      ctx.beginPath();
      ctx.ellipse(-10, -24, 11, 7, -0.4, 0, PI * 2);
      ctx.ellipse(10, -24, 11, 7, 0.4, 0, PI * 2);
      ctx.fill();
    } else if (i === 1) { // ⭐
      ctx.fillStyle = '#ffb300';
      star(ctx, 0, 2, 36, 15);
      ctx.fill();
      ctx.fillStyle = '#fff59d';
      star(ctx, -2, 0, 18, 8);
      ctx.fill();
    } else if (i === 2) { // 🍬 糖果棒
      ctx.lineCap = 'round';
      ctx.lineWidth = 13;
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(8, 34);
      ctx.lineTo(8, -12);
      ctx.arc(-6, -12, 14, 0, PI, true);
      ctx.stroke();
      ctx.strokeStyle = '#d32f2f';
      ctx.setLineDash([7, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (i === 3) { // 🔔
      ctx.fillStyle = '#fbc02d';
      ctx.beginPath();
      ctx.moveTo(-28, 22);
      ctx.quadraticCurveTo(-24, -30, 0, -30);
      ctx.quadraticCurveTo(24, -30, 28, 22);
      ctx.fill();
      ctx.fillRect(-32, 18, 64, 8);
      ctx.fillStyle = '#e65100';
      circle(ctx, 0, 30, 7);
      ctx.fill();
    } else if (i === 4) { // 7
      ctx.font = 'bold 80px Arial Black, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#ffc107';
      ctx.strokeText('7', 0, 4);
      ctx.fillStyle = '#d50000';
      ctx.fillText('7', 0, 4);
    } else { // 🎄
      ctx.fillStyle = '#2e7d32';
      for (const [y, w] of [[-30, 18], [-12, 28], [8, 36]]) {
        ctx.beginPath();
        ctx.moveTo(0, y - 6);
        ctx.lineTo(w, y + 20);
        ctx.lineTo(-w, y + 20);
        ctx.fill();
      }
      ctx.fillStyle = '#6d4c41';
      ctx.fillRect(-6, 28, 12, 10);
      ctx.fillStyle = '#ffeb3b';
      star(ctx, 0, -36, 9, 4);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, y0, S, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  reelTexCache = t;
  return t;
}
function luckyFloor(ctx, rand, G) {
  if (G) {
    fillAll(ctx, '#000');
  } else {
    // 紅絨布 + 金色菱形格
    fillAll(ctx, '#8e1b1b');
    ctx.strokeStyle = 'rgba(255,193,7,0.22)';
    ctx.lineWidth = 0.05;
    for (let k = -14; k <= 14; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 1.2 - R, -R);
      ctx.lineTo(k * 1.2 + R, R);
      ctx.moveTo(k * 1.2 + R, -R);
      ctx.lineTo(k * 1.2 - R, R);
      ctx.stroke();
    }
    for (let i = 0; i < 70; i++) {
      const [x, y] = inDisc(rand, R - 0.3);
      ctx.fillStyle = 'rgba(80,0,0,0.25)';
      circle(ctx, x, y, rnd(rand, 0.3, 0.9));
      ctx.fill();
    }
    // 糖果棒邊（圓圈）
    for (let k = 0; k < 64; k++) {
      ctx.fillStyle = k % 2 ? '#ffffff' : '#d50000';
      ctx.beginPath();
      ctx.arc(0, 0, R - 0.05, (k / 64) * PI * 2, ((k + 1) / 64) * PI * 2);
      ctx.arc(0, 0, R - 0.5, ((k + 1) / 64) * PI * 2 - 0.05, (k / 64) * PI * 2 - 0.05, true);
      ctx.fill();
    }
    // 金幣散落
    const coin = (x, y, r) => {
      ctx.fillStyle = '#a87400';
      circle(ctx, x + r * 0.12, y + r * 0.15, r);
      ctx.fill();
      ctx.fillStyle = '#ffc107';
      circle(ctx, x, y, r);
      ctx.fill();
      ctx.strokeStyle = '#ffe082';
      ctx.lineWidth = r * 0.12;
      circle(ctx, x, y, r * 0.72);
      ctx.stroke();
      ctx.fillStyle = '#fff8e1';
      star(ctx, x, y, r * 0.42, r * 0.18);
      ctx.fill();
    };
    for (let i = 0; i < 70; i++) {
      const [x, y] = inDisc(rand, R - 0.8);
      if (Math.hypot(x, y) < 3.6) continue;
      coin(x, y, rnd(rand, 0.13, 0.22));
    }
    // 中間大金幣 + 777
    ctx.fillStyle = '#5d0000';
    circle(ctx, 0, 0, 3.0);
    ctx.fill();
    coin(0, 0, 2.3);
    ctx.save();
    ctx.rotate(PI); // 由閘口（北）睇係正
    ctx.scale(0.01, 0.01);
    ctx.font = 'bold 120px Arial Black, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText('777', 0, 8);
    ctx.fillStyle = '#d50000';
    ctx.fillText('777', 0, 8);
    ctx.restore();
  }
  // 💡 中間一圈頭獎燈（發光）
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * PI * 2;
    ctx.fillStyle = k % 2 ? '#ffeb3b' : '#ff5252';
    circle(ctx, Math.cos(a) * 2.65, Math.sin(a) * 2.65, 0.11);
    ctx.fill();
  }
}
function luckySkin() {
  const root = new THREE.Group();
  const cane = caneStripes().clone();
  cane.needsUpdate = true;
  cane.repeat.set(1, 2.5);
  const caneM = M(0xffffff, { map: cane, roughness: 0.35 });
  const gold = M(0xffc107, { roughness: 0.25, metalness: 0.8, emissive: 0x6d4c00, emissiveIntensity: 0.35 });
  const red = M(0xc62828, { roughness: 0.4 });
  const green = M(0x1b5e20, { roughness: 0.5 });
  const dark = M(0x1a1a1a, { roughness: 0.5 });
  const bulbA = glowM(0xffeb3b, 2.0);
  const bulbB = glowM(0xff5252, 2.0);
  const leverBall = glowM(0xff1744, 1.2);
  const rt = reelTex();
  const reelM = new THREE.MeshStandardMaterial({ map: rt, emissive: 0xffffff, emissiveMap: rt, emissiveIntensity: 0.35, roughness: 0.4 });
  const giftMats = { box: GIFT_COLS.map((c) => M(c, { roughness: 0.45 })), gold, red };
  const reels = [];
  // 角子機（面向本地 -z），s = 大細
  const slot = (g, s, faceZ = -1) => {
    const w = 0.8 * s;
    const h = 1.25 * s;
    const d = 0.55 * s;
    put(g, RB(w + 0.1 * s, 0.12 * s, d + 0.1 * s, 0.03), gold, 0, 0.06 * s, 0);
    put(g, RB(w, h, d, 0.06 * s), red, 0, 0.12 * s + h / 2, 0);
    // 螢幕：黑底 + 金框 + 3 個轉輪
    const sy = 0.12 * s + h * 0.62;
    const fz = (faceZ * d) / 2;
    put(g, B(w * 0.86, h * 0.34, 0.04), gold, 0, sy, fz + faceZ * 0.01);
    put(g, B(w * 0.78, h * 0.28, 0.05), dark, 0, sy, fz + faceZ * 0.02);
    const rr = h * 0.15;
    const rw = (w * 0.7) / 3;
    for (let i = 0; i < 3; i++) {
      const geo = cyl(rr, rr, rw * 0.9, 18);
      const uv = geo.attributes.uv; // u ↔ v：符號沿住圓周排（轉輪轉就換符號）
      for (let k = 0; k < uv.count; k++) uv.setXY(k, 1 - uv.getY(k), uv.getX(k));
      geo.rotateZ(PI / 2);
      const m = live(put(g, geo, reelM, (i - 1) * rw, sy, fz + faceZ * (0.04 - rr * 0.55)));
      reels.push(m);
    }
    // 頭頂燈箱（星）+ 燈泡
    put(g, RB(w * 0.9, 0.24 * s, d * 0.8, 0.05), gold, 0, 0.12 * s + h + 0.12 * s, 0);
    put(g, B(w * 0.7, 0.14 * s, 0.02), bulbA, 0, 0.12 * s + h + 0.12 * s, faceZ * (d * 0.4 + 0.01));
    const st = put(g, new THREE.OctahedronGeometry(0.16 * s, 0), bulbA, 0, 0.12 * s + h + 0.42 * s, 0);
    st.scale.set(1, 1.2, 0.4);
    // 出錢口 + 金幣
    put(g, B(w * 0.5, 0.1 * s, 0.12 * s), dark, 0, 0.32 * s, fz + faceZ * 0.05);
    for (let i = 0; i < 3; i++) put(g, cyl(0.06 * s, 0.06 * s, 0.02, 10), gold, -0.08 * s + i * 0.08 * s, 0.39 * s + i * 0.012, fz + faceZ * 0.09);
    // 拉桿
    put(g, cyl(0.03 * s, 0.03 * s, 0.6 * s, 6), gold, w / 2 + 0.06 * s, 0.12 * s + h * 0.75, 0, 0, 0, -0.15);
    put(g, new THREE.SphereGeometry(0.08 * s, 10, 8), leverBall, w / 2 + 0.1 * s, 0.12 * s + h * 0.75 + 0.32 * s, 0);
    // 兩邊燈泡
    for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) put(g, new THREE.SphereGeometry(0.035 * s, 6, 5), k % 2 ? bulbA : bulbB, sx * (w / 2 + 0.01), 0.3 * s + k * h * 0.2, faceZ * (d / 2 - 0.02));
  };
  const pts = ringPoints(1.6);
  postsAt(root, pts, (g, p) => {
    put(g, cyl(0.1, 0.12, 1.25, 12), caneM, 0, 0.62, 0);
    put(g, cyl(0.15, 0.15, 0.08, 12), gold, 0, 1.27, 0);
    put(g, new THREE.SphereGeometry(0.11, 10, 8), p.k % 2 ? bulbA : bulbB, 0, 1.4, 0);
    if (p.k % 6 === 3) {
      const m = new THREE.Group();
      m.position.set(0, 0, -0.55);
      slot(m, 0.9);
      g.add(m);
    } else if (p.k % 6 === 0) {
      const gg = new THREE.Group();
      gg.position.set(0, 0, -0.5);
      giftBox(gg, 0.45, 0, p.k, giftMats, 0.3);
      giftBox(gg, 0.28, 0.45, p.k + 2, giftMats, -0.2);
      g.add(gg);
    }
  });
  railsBetween(root, pts, (g, len, i) => {
    put(g, B(len, 0.08, 0.08), gold, 0, 1.0, 0);
    put(g, B(len, 0.06, 0.06), green, 0, 0.45, 0);
    const n = Math.max(2, Math.round(len / 0.4));
    for (let k = 0; k < n; k++) put(g, new THREE.SphereGeometry(0.05, 6, 5), (k + i) % 2 ? bulbA : bulbB, ((k + 0.5) / n - 0.5) * len, 1.08, 0);
  });
  // 閘口：兩部大角子機（面向北／出面 = 本地 +z）
  gatePillars(root, (g, s) => {
    const m = new THREE.Group();
    m.position.x = -s * 0.45; // 移出少少，唔好阻住閘口
    slot(m, 1.8, 1);
    g.add(m);
    put(g, cyl(0.14, 0.14, 1.3, 10), caneM, -s * 0.15, 3.75, 0);
  });
  archRing(root, gold, PILLAR_X + 0.15, 4.35, 0.1);
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * PI;
    put(root, new THREE.SphereGeometry(0.07, 8, 6), i % 2 ? bulbA : bulbB, GX + Math.cos(a) * (PILLAR_X + 0.15), 4.35 + Math.sin(a) * (PILLAR_X + 0.15), GZ - 0.12);
  }
  // 頂上「LUCKY」牌（兩面）
  const tex = textTex('LUCKY!', { bg: '#b71c1c', fg: '#ffeb3b', border: '#ffffff' });
  const sm = signMat(tex, 0.55);
  put(root, B(2.4, 0.62, 0.1), gold, GX, 6.45, GZ);
  put(root, new THREE.PlaneGeometry(2.25, 0.52), sm, GX, 6.45, GZ - 0.06, PI);
  put(root, new THREE.PlaneGeometry(2.25, 0.52), sm, GX, 6.45, GZ + 0.06);
  greeters(root, (g, s) => {
    giftBox(g, 0.6, 0, s > 0 ? 0 : 2, giftMats, 0.2);
    giftBox(g, 0.38, 0.6, s > 0 ? 3 : 1, giftMats, -0.3);
    const pile = new THREE.Group();
    pile.position.set(s * 0.55, 0, 0.35);
    for (let i = 0; i < 8; i++) put(pile, cyl(0.1, 0.1, 0.03, 12), gold, (i % 3) * 0.05 - 0.05, 0.016 + i * 0.032, (i % 2) * 0.04);
    g.add(pile);
  });
  const liveG = liftLive(root);
  const step = (PI * 2) / 6;
  return {
    root,
    live: liveG,
    anim(t) {
      const on = Math.sin(t * 6) > 0;
      bulbA.emissiveIntensity = on ? 2.4 : 0.5;
      bulbB.emissiveIntensity = on ? 0.5 : 2.4;
      leverBall.emissiveIntensity = 1 + Math.sin(t * 3) * 0.4;
      // 轉輪：每 4 秒轉一轉，停喺一個符號
      reels.forEach((m, i) => {
        const T = 4;
        const off = (i % 3) * 0.35 + Math.floor(i / 3) * 0.9;
        const n = Math.floor((t + off) / T);
        const u = (t + off) % T;
        const tgt = (k) => k * PI * 2 * 3 + ((k * 5 + i * 3) % 6) * step;
        const a = tgt(n - 1) + ease(u / (2 + (i % 3) * 0.4)) * (tgt(n) - tgt(n - 1));
        m.quaternion.copy(m.userData.q0);
        m.rotateX(-a);
      });
    },
  };
}

// ===================================================================== 📢 Admin Abuse Arena
const CONFETTI = [0xff1744, 0xffea00, 0x00e676, 0x2979ff, 0xd500f9, 0xff9100, 0x18ffff];
function arenaFloor(ctx, rand, G) {
  if (G) fillAll(ctx, '#000');
  else {
    // 冰藍舞台木板
    const P = 0.55;
    for (let j = -16; j < 16; j++) {
      ctx.fillStyle = ['#cfe8f5', '#bfdff0', '#d9eef8', '#c6e3f2'][(j + 32) % 4];
      ctx.fillRect(-R, j * P, R * 2, P);
      ctx.fillStyle = 'rgba(60,110,150,0.35)';
      ctx.fillRect(-R, j * P, R * 2, 0.025);
      for (let x = -R + ((j * 1.37) % 2.4); x < R; x += 2.4) ctx.fillRect(x, j * P, 0.025, P);
    }
    // 霜花
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 260; i++) {
      const [x, y] = inDisc(rand);
      ctx.fillRect(x, y, 0.05, 0.05);
    }
    // 中間圓形舞台
    ctx.fillStyle = '#4a148c';
    circle(ctx, 0, 0, 3.1);
    ctx.fill();
    ctx.strokeStyle = '#ffc107';
    ctx.lineWidth = 0.14;
    circle(ctx, 0, 0, 3.0);
    ctx.stroke();
    ctx.lineWidth = 0.05;
    circle(ctx, 0, 0, 2.5);
    ctx.stroke();
    ctx.fillStyle = '#7c4dff';
    star(ctx, 0, 0, 1.9, 0.8);
    ctx.fill();
    ctx.save();
    ctx.rotate(PI); // 由閘口（北）睇係正
    ctx.scale(0.01, 0.01);
    ctx.font = 'bold 90px Arial Black, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#311b92';
    ctx.strokeText('AA', 0, 6);
    ctx.fillStyle = '#ffeb3b';
    ctx.fillText('AA', 0, 6);
    ctx.restore();
    // 雪球堆影 + 彩紙
    for (let i = 0; i < 180; i++) {
      const [x, y] = inDisc(rand, R - 0.3);
      if (Math.hypot(x, y) < 3.2) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rand() * PI);
      ctx.fillStyle = '#' + CONFETTI[i % CONFETTI.length].toString(16).padStart(6, '0');
      ctx.fillRect(-0.06, -0.03, 0.12, 0.06);
      ctx.restore();
    }
  }
  // 射燈圈（發光）
  for (const [x, y, c] of [[-4.6, 1.8, 'rgba(255,255,255,0.32)'], [4.4, 2.6, 'rgba(255,234,0,0.28)'], [0.6, 5.4, 'rgba(213,0,249,0.26)'], [-2.4, -4.6, 'rgba(0,229,255,0.26)']]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, 1.5);
    g.addColorStop(0, c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    circle(ctx, x, y, 1.5);
    ctx.fill();
  }
  // 舞台邊燈
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * PI * 2;
    ctx.fillStyle = ['#ff1744', '#ffea00', '#00e5ff'][k % 3];
    circle(ctx, Math.cos(a) * 3.0, Math.sin(a) * 3.0, 0.08);
    ctx.fill();
  }
}
function arenaSkin() {
  const root = new THREE.Group();
  const snow = M(0xf4f9ff, { roughness: 0.85 });
  const snow2 = M(0xdcebf7, { roughness: 0.85 });
  const ice = M(0xb3e5fc, { roughness: 0.2, transparent: true, opacity: 0.85 });
  const steel = M(0x37474f, { roughness: 0.4, metalness: 0.7 });
  const coal = M(0x212121, { roughness: 0.9 });
  const carrot = M(0xff7043, { roughness: 0.6 });
  const scarfR = M(0xe53935, { roughness: 0.7 });
  const scarfB = M(0x1e88e5, { roughness: 0.7 });
  const megaRed = M(0xe53935, { roughness: 0.35, side: THREE.DoubleSide });
  const megaW = M(0xfafafa, { roughness: 0.35, side: THREE.DoubleSide });
  const lens = glowM(0xfffde7, 2.2);
  const blink = CONFETTI.slice(0, 4).map((c) => glowM(c, 1.6));
  const beamM = new THREE.MeshBasicMaterial({ color: 0xfff8e1, transparent: true, opacity: 0.11, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beams = [];
  const megas = [];
  const snowman = (g, s = 1, scarf = scarfR, f = -1) => { // f = 面向本地 -z（-1）定 +z（1）
    put(g, new THREE.SphereGeometry(0.32 * s, 12, 10), snow, 0, 0.28 * s, 0);
    put(g, new THREE.SphereGeometry(0.24 * s, 12, 10), snow, 0, 0.72 * s, 0);
    put(g, new THREE.SphereGeometry(0.17 * s, 12, 10), snow, 0, 1.06 * s, 0);
    put(g, cyl(0.19 * s, 0.19 * s, 0.07 * s, 10), scarf, 0, 0.9 * s, 0);
    put(g, cyl(0.13 * s, 0.13 * s, 0.03 * s, 12), coal, 0, 1.21 * s, 0);
    put(g, cyl(0.09 * s, 0.09 * s, 0.2 * s, 12), coal, 0, 1.32 * s, 0);
    put(g, new THREE.ConeGeometry(0.035 * s, 0.18 * s, 6), carrot, 0, 1.06 * s, f * 0.24 * s, 0, f * PI / 2);
    for (const x of [-0.06, 0.06]) put(g, B(0.035 * s, 0.035 * s, 0.02), coal, x * s, 1.12 * s, f * 0.155 * s);
    for (const y of [0.62, 0.74]) put(g, B(0.04 * s, 0.04 * s, 0.02), coal, 0, y * s, f * 0.235 * s);
  };
  const snowballs = (g) => {
    for (const [x, y, z] of [[-0.12, 0.09, 0], [0.12, 0.09, 0], [0, 0.09, 0.15], [0, 0.24, 0.05]]) put(g, new THREE.SphereGeometry(0.1, 8, 6), snow2, x, y, z);
  };
  // 射燈架（3 米），燈頭向住地塊中心（本地 -z）
  const tower = (g, h, beamCol = 0) => {
    for (const [x, z] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) put(g, B(0.05, h, 0.05), steel, x, h / 2, z);
    for (let y = 0.4; y < h; y += 0.6) {
      put(g, B(0.4, 0.04, 0.04), steel, 0, y, -0.18);
      put(g, B(0.4, 0.04, 0.04), steel, 0, y, 0.18);
      put(g, B(0.04, 0.04, 0.4), steel, -0.18, y, 0);
      put(g, B(0.04, 0.04, 0.4), steel, 0.18, y, 0);
    }
    put(g, B(0.5, 0.06, 0.5), steel, 0, h, 0);
    const head = new THREE.Group();
    head.position.set(0, h + 0.2, 0);
    head.rotation.x = -0.85;
    put(head, cyl(0.16, 0.2, 0.36, 12), steel, 0, 0, 0, 0, PI / 2);
    put(head, new THREE.CircleGeometry(0.15, 14), lens, 0, 0, -0.19, PI);
    g.add(head);
    // 光柱（live，掃嚟掃去）
    const beam = new THREE.Group();
    beam.position.set(0, h + 0.2, 0);
    const len = h + 2.2;
    const cone = new THREE.Mesh(cyl(0.12, 1.0, len, 16, true), beamM);
    cone.geometry.translate(0, -len / 2, 0);
    cone.rotation.x = PI / 2 - 0.85;
    beam.add(cone);
    beam.userData.live = true;
    beam.userData.phase = beamCol;
    g.add(beam);
    beams.push(beam);
  };
  // 大聲公：本地 +z 出口
  const megaphone = (g, s = 1) => {
    const m = new THREE.Group();
    put(m, cyl(0.5 * s, 0.12 * s, 0.9 * s, 16, true), megaRed, 0, 0, 0, 0, PI / 2);
    put(m, cyl(0.45 * s, 0.11 * s, 0.86 * s, 16, true), megaW, 0, 0, 0.01, 0, PI / 2);
    put(m, new THREE.TorusGeometry(0.5 * s, 0.05 * s, 6, 20), M(0xffc107, { roughness: 0.3, metalness: 0.6 }), 0, 0, 0.45 * s);
    put(m, cyl(0.13 * s, 0.13 * s, 0.35 * s, 10), megaRed, 0, 0, -0.6 * s, 0, PI / 2);
    put(m, B(0.08 * s, 0.32 * s, 0.1 * s), coal, 0, -0.2 * s, -0.55 * s);
    put(m, new THREE.CircleGeometry(0.22 * s, 14), lens, 0, 0, -0.2 * s);
    return m;
  };
  const pts = ringPoints(1.5);
  postsAt(root, pts, (g, p) => {
    // 雪磚柱 + 城垛
    put(g, RB(0.5, 1.05, 0.5, 0.06), p.k % 2 ? snow : snow2, 0, 0.52, 0);
    put(g, RB(0.6, 0.16, 0.6, 0.05), snow, 0, 1.1, 0);
    put(g, RB(0.2, 0.2, 0.2, 0.04), ice, 0, 1.28, 0);
    if (p.k % 8 === 2) {
      const t = new THREE.Group();
      t.position.set(0, 0, 0.35);
      tower(t, 3.2, p.k);
      g.add(t);
    } else if (p.k % 8 === 6) {
      const sm = new THREE.Group();
      sm.position.set(0, 0, -0.55);
      snowman(sm, 0.95, p.k % 16 === 6 ? scarfR : scarfB);
      g.add(sm);
    } else if (p.k % 4 === 0) {
      const sb = new THREE.Group();
      sb.position.set(0.1, 0, -0.5);
      snowballs(sb);
      g.add(sb);
    }
  });
  // 雪堡牆：兩行雪磚（錯位）+ 城垛
  railsBetween(root, pts, (g, len, i) => {
    const n = Math.max(2, Math.round(len / 0.42));
    const bw = len / n;
    for (let k = 0; k < n; k++) put(g, RB(bw - 0.03, 0.3, 0.38, 0.05), (k + i) % 3 ? snow : snow2, ((k + 0.5) / n - 0.5) * len, 0.16, 0);
    for (let k = 0; k < n - 1; k++) put(g, RB(bw - 0.03, 0.3, 0.36, 0.05), (k + i) % 2 ? snow2 : snow, ((k + 1) / n - 0.5) * len, 0.47, 0);
    for (let k = 0; k < n; k += 2) put(g, RB(bw * 0.7, 0.2, 0.32, 0.05), snow, ((k + 0.5) / n - 0.5) * len, 0.72, 0);
  });
  // 閘口：高射燈架 + 頂上大聲公（向出面）
  gatePillars(root, (g, s) => {
    for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) put(g, B(0.08, 4.3, 0.08), steel, x, 2.15, z);
    for (let y = 0.5; y < 4.3; y += 0.7) {
      for (const z of [-0.3, 0.3]) put(g, B(0.66, 0.05, 0.05), steel, 0, y, z, 0, 0, 0.0);
      for (const x of [-0.3, 0.3]) put(g, B(0.05, 0.05, 0.66), steel, x, y, 0);
      put(g, B(0.05, 0.8, 0.05), steel, 0, y + 0.35, 0.3, 0, 0, 0.75);
    }
    put(g, RB(0.9, 0.3, 0.9, 0.05), snow, 0, 0.15, 0);
    put(g, B(0.8, 0.08, 0.8), steel, 0, 4.3, 0);
    for (let k = 0; k < 4; k++) put(g, new THREE.SphereGeometry(0.07, 8, 6), blink[k], -0.3 + k * 0.2, 4.4, 0.42);
    const m = megaphone(g, 1.25);
    m.position.set(s * 0.1, 4.95, 0.1);
    m.rotation.set(-0.3, -s * 1.0, 0); // 向外斜（睇到個喇叭形）
    live(m);
    g.add(m);
    megas.push(m);
  });
  // 頂上橫樑 + 「ADMIN ABUSE!」牌
  put(root, B(PILLAR_X * 2 + 0.7, 0.18, 0.18), steel, GX, 4.3, GZ);
  put(root, B(PILLAR_X * 2 + 0.7, 0.18, 0.18), steel, GX, 3.75, GZ);
  for (let k = 0; k < 7; k++) put(root, B(0.05, 0.62, 0.05), steel, GX - PILLAR_X + 0.1 + k * ((PILLAR_X * 2 - 0.2) / 6), 4.02, GZ, 0, 0, k % 2 ? 0.6 : -0.6);
  const tex = textTex('ADMIN ABUSE!', { w: 768, h: 128, bg: '#311b92', fg: '#ffea00', border: '#ff1744', font: 'bold 82px Arial Black, Arial, sans-serif' });
  const sm = signMat(tex, 0.6);
  put(root, B(3.5, 0.66, 0.08), M(0xffc107, { roughness: 0.3, metalness: 0.5 }), GX, 4.9, GZ);
  put(root, new THREE.PlaneGeometry(3.35, 0.56), sm, GX, 4.9, GZ - 0.05, PI);
  put(root, new THREE.PlaneGeometry(3.35, 0.56), sm, GX, 4.9, GZ + 0.05);
  for (let k = 0; k < 10; k++) put(root, new THREE.SphereGeometry(0.06, 8, 6), blink[k % 4], GX - 1.7 + k * 0.38, 5.28, GZ - 0.06);
  greeters(root, (g, s) => {
    snowman(g, 1.15, s > 0 ? scarfB : scarfR, 1);
    const m = megaphone(g, 0.32);
    m.position.set(s * 0.28, 0.86, 0.2);
    m.rotation.set(-0.4, -s * 1.1, 0);
    g.add(m);
    const sb = new THREE.Group();
    sb.position.set(-s * 0.45, 0, 0.3);
    snowballs(sb);
    g.add(sb);
  });
  // 🎊 彩紙（live，一個 InstancedMesh）
  const N = 150;
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 0.06), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.25 }), N);
  const rand = seeded(77);
  const cdata = [];
  const col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const [x, z] = inDisc(rand, R - 0.6);
    cdata.push({ x, z, y0: rand() * 6, sp: rnd(rand, 0.5, 0.9), spin: rnd(rand, 1, 3), ph: rand() * 6 });
    conf.setColorAt(i, col.setHex(CONFETTI[i % CONFETTI.length]));
  }
  conf.userData.live = true;
  conf.castShadow = false;
  root.add(conf);
  const liveG = liftLive(root);
  const dummy = new THREE.Object3D();
  return {
    root,
    live: liveG,
    anim(t) {
      lens.emissiveIntensity = 2 + Math.sin(t * 5) * 0.4;
      blink.forEach((m, i) => (m.emissiveIntensity = Math.sin(t * 5 + i * 1.6) > 0 ? 2.2 : 0.4));
      beams.forEach((b, i) => {
        b.quaternion.copy(b.userData.q0);
        b.rotateY(Math.sin(t * 0.7 + i * 1.3) * 0.45);
      });
      megas.forEach((m, i) => {
        const k = 1 + Math.max(0, Math.sin(t * 4 + i * PI)) * 0.12;
        m.scale.setScalar(k);
      });
      for (let i = 0; i < N; i++) {
        const c = cdata[i];
        const y = 6 - ((c.y0 + t * c.sp) % 6);
        dummy.position.set(c.x + Math.sin(t * 1.3 + c.ph) * 0.3, y + 0.1, c.z + Math.cos(t * 1.1 + c.ph) * 0.3);
        dummy.rotation.set(t * c.spin + c.ph, t * c.spin * 0.7, c.ph);
        dummy.updateMatrix();
        conf.setMatrixAt(i, dummy.matrix);
      }
      conf.instanceMatrix.needsUpdate = true;
    },
  };
}

// ===================================================================== 🧪 Mutation Lab
function labFloor(ctx, rand, G) {
  if (G) fillAll(ctx, '#000');
  else {
    // 實驗室地磚
    const S = 0.9;
    for (let j = -10; j < 10; j++)
      for (let i = -10; i < 10; i++) {
        const v = 226 + Math.floor(rand() * 14);
        ctx.fillStyle = (i + j) % 2 ? `rgb(${v},${v + 4},${v + 6})` : `rgb(${v - 18},${v - 12},${v - 8})`;
        ctx.fillRect(i * S, j * S, S, S);
      }
    ctx.strokeStyle = 'rgba(80,100,110,0.5)';
    ctx.lineWidth = 0.03;
    for (let k = -10; k <= 10; k++) {
      ctx.beginPath();
      ctx.moveTo(k * S, -R);
      ctx.lineTo(k * S, R);
      ctx.moveTo(-R, k * S);
      ctx.lineTo(R, k * S);
      ctx.stroke();
    }
    // 黃黑警告圈
    for (let k = 0; k < 40; k++) {
      ctx.fillStyle = k % 2 ? '#212121' : '#ffd600';
      ctx.beginPath();
      ctx.arc(0, 0, 3.1, (k / 40) * PI * 2, ((k + 1) / 40) * PI * 2);
      ctx.arc(0, 0, 2.75, ((k + 1) / 40) * PI * 2, (k / 40) * PI * 2, true);
      ctx.fill();
    }
    ctx.fillStyle = '#263238';
    circle(ctx, 0, 0, 2.75);
    ctx.fill();
    // 地上管道
    ctx.strokeStyle = '#78909c';
    ctx.lineWidth = 0.22;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2 + 0.3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 3.1, Math.sin(a) * 3.1);
      ctx.lineTo(Math.cos(a) * (R - 0.8), Math.sin(a) * (R - 0.8));
      ctx.stroke();
    }
  }
  // 發光：中間 DNA 螺旋 + 管道入面嘅液
  ctx.lineWidth = 0.09;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * PI * 2 + 0.3;
    ctx.strokeStyle = MUT_COLS[(k * 3) % MUT_COLS.length];
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 3.1, Math.sin(a) * 3.1);
    ctx.lineTo(Math.cos(a) * (R - 0.8), Math.sin(a) * (R - 0.8));
    ctx.stroke();
  }
  for (let i = 0; i <= 40; i++) {
    const y = -2.2 + (i / 40) * 4.4;
    const x = Math.sin((i / 40) * PI * 3) * 0.8;
    ctx.fillStyle = '#76ff03';
    circle(ctx, x, y, 0.12);
    ctx.fill();
    ctx.fillStyle = '#e040fb';
    circle(ctx, -x, y, 0.12);
    ctx.fill();
    if (i % 3 === 0) {
      ctx.strokeStyle = 'rgba(178,255,89,0.8)';
      ctx.lineWidth = 0.05;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(-x, y);
      ctx.stroke();
    }
  }
}
function labSkin() {
  const root = new THREE.Group();
  const steel = M(0xb0bec5, { roughness: 0.3, metalness: 0.8 });
  const steelD = M(0x546e7a, { roughness: 0.4, metalness: 0.7 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xe0f7fa, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false });
  const liquids = MUT_COLS.map((c) => glowM(c, 1.3));
  const green = glowM(0x64dd17, 1.6);
  const purple = glowM(0xd500f9, 1.6);
  const hazard = M(0xffd600, { roughness: 0.5 });
  const black = M(0x212121, { roughness: 0.6 });
  const bench = M(0xeceff1, { roughness: 0.5 });
  const tube = (g, col, h = 0.9, r = 0.13) => {
    put(g, cyl(r + 0.05, r + 0.08, 0.22, 12), steelD, 0, 0.11, 0);
    put(g, cyl(r * 0.8, r * 0.8, h * 0.78, 12), col, 0, 0.22 + h * 0.39, 0);
    put(g, cyl(r, r, h, 12, true), glass, 0, 0.22 + h / 2, 0);
    put(g, cyl(r + 0.03, r + 0.03, 0.08, 12), steel, 0, 0.26 + h, 0);
    put(g, new THREE.SphereGeometry(r * 0.5, 8, 6), col, 0, 0.36 + h, 0);
  };
  const flask = (g, x, z, col, s = 1) => {
    put(g, new THREE.SphereGeometry(0.1 * s, 10, 8), col, x, 0.1 * s, z);
    put(g, cyl(0.03 * s, 0.03 * s, 0.12 * s, 6), glass, x, 0.24 * s, z);
  };
  const pts = ringPoints(1.4);
  postsAt(root, pts, (g, p) => {
    tube(g, liquids[p.k % liquids.length]);
    if (p.k % 7 === 4) {
      const b = new THREE.Group();
      b.position.set(0, 0, -0.6);
      put(b, B(0.9, 0.06, 0.45), bench, 0, 0.62, 0);
      for (const x of [-0.38, 0.38]) put(b, B(0.06, 0.6, 0.4), steelD, x, 0.3, 0);
      const top = new THREE.Group();
      top.position.y = 0.65;
      flask(top, -0.25, 0, liquids[(p.k + 3) % liquids.length]);
      flask(top, 0.02, 0.06, liquids[(p.k + 7) % liquids.length], 1.3);
      flask(top, 0.27, -0.05, liquids[(p.k + 11) % liquids.length], 0.8);
      b.add(top);
      g.add(b);
    }
  });
  railsBetween(root, pts, (g, len, i) => {
    put(g, cyl(0.06, 0.06, len, 8), steel, 0, 0.95, 0, 0, 0, PI / 2);
    put(g, cyl(0.06, 0.06, len, 8), steelD, 0, 0.35, 0, 0, 0, PI / 2);
    put(g, cyl(0.025, 0.025, len, 6), i % 2 ? green : purple, 0, 0.65, 0, 0, 0, PI / 2);
  });
  // 閘口：兩個大水缸（泡泡會升）
  const bubbles = [];
  gatePillars(root, (g0, s) => {
    const g = new THREE.Group();
    g.position.x = -s * 0.3; // 移出少少，唔好阻住閘口
    g0.add(g);
    const col = s > 0 ? green : purple;
    put(g, cyl(0.7, 0.8, 0.5, 16), steelD, 0, 0.25, 0);
    put(g, cyl(0.62, 0.62, 0.12, 16), hazard, 0, 0.56, 0);
    put(g, cyl(0.48, 0.48, 2.9, 16), col, 0, 2.05, 0);
    put(g, cyl(0.55, 0.55, 3.0, 16, true), glass, 0, 2.1, 0);
    for (let k = 0; k < 4; k++) put(g, B(0.05, 3.0, 0.05), steel, Math.cos((k / 4) * PI * 2 + 0.78) * 0.56, 2.1, Math.sin((k / 4) * PI * 2 + 0.78) * 0.56);
    put(g, cyl(0.62, 0.7, 0.4, 16), steelD, 0, 3.8, 0);
    for (let k = 0; k < 8; k++) put(g, B(0.2, 0.12, 0.05), k % 2 ? hazard : black, Math.sin((k / 8) * PI * 2) * 0.66, 3.8, Math.cos((k / 8) * PI * 2) * 0.66, (k / 8) * PI * 2);
    put(g, cyl(0.1, 0.1, 0.6, 8), steel, 0, 4.3, 0);
    for (let k = 0; k < 9; k++) {
      const b = live(put(g, new THREE.SphereGeometry(0.06 + (k % 3) * 0.025, 8, 6), glowM(0xffffff, 0.9, { transparent: true, opacity: 0.75 }), Math.cos(k * 2.4) * 0.28, 0.8, Math.sin(k * 2.4) * 0.28));
      b.userData.k = k;
      bubbles.push(b);
    }
  });
  archRing(root, steel, PILLAR_X, 4.35, 0.12);
  archRing(root, green, PILLAR_X, 4.35, 0.05, GZ - 0.13);
  archRing(root, purple, PILLAR_X, 4.35, 0.05, GZ + 0.13);
  // 頂上 DNA 螺旋（live，轉）
  const dna = new THREE.Group();
  dna.position.set(GX, 7.45, GZ);
  dna.scale.setScalar(1.3);
  const rung = M(0xeceff1, { roughness: 0.4 });
  for (let i = 0; i < 12; i++) {
    const y = -0.9 + i * 0.165;
    const a = i * 0.55;
    const x = Math.cos(a) * 0.35;
    const z = Math.sin(a) * 0.35;
    put(dna, new THREE.SphereGeometry(0.08, 8, 6), green, x, y, z);
    put(dna, new THREE.SphereGeometry(0.08, 8, 6), purple, -x, y, -z);
    put(dna, cyl(0.025, 0.025, 0.7, 6), rung, 0, y, 0, -a, 0, PI / 2);
  }
  put(dna, cyl(0.06, 0.06, 0.35, 8), steel, 0, -1.15, 0);
  live(dna);
  root.add(dna);
  // 「MUTATION LAB」牌
  const tex = textTex('MUTATION LAB', { w: 768, h: 128, bg: '#1b2a30', fg: '#b2ff59', border: '#e040fb', font: 'bold 80px Arial Black, Arial, sans-serif' });
  const sm = signMat(tex, 0.6);
  put(root, B(3.1, 0.6, 0.1), steelD, GX, 6.1, GZ);
  put(root, new THREE.PlaneGeometry(2.95, 0.5), sm, GX, 6.1, GZ - 0.06, PI);
  put(root, new THREE.PlaneGeometry(2.95, 0.5), sm, GX, 6.1, GZ + 0.06);
  greeters(root, (g, s) => {
    // 細實驗車 + 燒瓶
    put(g, B(0.8, 0.06, 0.5), steel, 0, 0.55, 0);
    put(g, B(0.8, 0.05, 0.5), steel, 0, 0.18, 0);
    for (const x of [-0.36, 0.36]) for (const z of [-0.21, 0.21]) put(g, cyl(0.025, 0.025, 0.55, 6), steelD, x, 0.3, z);
    const top = new THREE.Group();
    top.position.y = 0.58;
    flask(top, -0.2, 0, s > 0 ? green : purple, 1.4);
    flask(top, 0.18, 0.08, liquids[s > 0 ? 4 : 9], 1.0);
    g.add(top);
    const tb = new THREE.Group();
    tb.position.x = s * 0.65;
    tube(tb, s > 0 ? purple : green, 0.6, 0.1);
    g.add(tb);
  });
  const liveG = liftLive(root);
  return {
    root,
    live: liveG,
    anim(t) {
      liquids.forEach((m, i) => (m.emissiveIntensity = 1.1 + Math.sin(t * 2 + i * 0.7) * 0.45));
      green.emissiveIntensity = 1.4 + Math.sin(t * 3) * 0.4;
      purple.emissiveIntensity = 1.4 + Math.sin(t * 3 + PI) * 0.4;
      dna.quaternion.copy(dna.userData.q0);
      dna.rotateY(t * 0.9);
      for (const b of bubbles) {
        const u = ((t * 0.45 + b.userData.k * 0.111) % 1);
        b.position.y = b.userData.p0.y + u * 2.6;
        b.position.x = b.userData.p0.x + Math.sin(t * 3 + b.userData.k) * 0.05;
      }
    },
  };
}

// ===================================================================== 🌈 Prismatic Mutation
function prismFloor(ctx, rand, G) {
  const n = MUT_COLS.length;
  // 每種變異一塊彩虹扇形
  for (let k = 0; k < n; k++) {
    ctx.fillStyle = MUT_COLS[k];
    ctx.globalAlpha = G ? 0.35 : 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, R + 0.1, (k / n) * PI * 2 - PI / 2, ((k + 1) / n) * PI * 2 - PI / 2 + 0.01);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (!G) {
    // 柔和白光漸變（中間白、外面深）
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.25)');
    g.addColorStop(0.8, 'rgba(20,10,50,0.15)');
    g.addColorStop(1, 'rgba(20,10,50,0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(-R, -R, R * 2, R * 2);
    // 水晶地磚紋
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 0.035;
    for (let r = 1.5; r < R; r += 1.5) {
      circle(ctx, 0, 0, r);
      ctx.stroke();
    }
    for (let k = 0; k < n; k++) {
      const a = (k / n) * PI * 2 - PI / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-R, -R, R * 2, R * 2);
  }
  // ✨ 星星（發光）
  for (let i = 0; i < 70; i++) {
    const [x, y] = inDisc(rand, R - 0.3);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    star(ctx, x, y, rnd(rand, 0.06, 0.16), 0.03, 4, 0);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  star(ctx, 0, 0, 1.2, 0.35, 8);
  ctx.fill();
}
function prismSkin() {
  const root = new THREE.Group();
  const marble = M(0xf3f0ff, { roughness: 0.25 });
  const silver = M(0xe0e0e0, { roughness: 0.2, metalness: 0.9 });
  const gems = MUT_COLS.map((c) => glowM(c, 1.2, { flatShading: true, roughness: 0.15 }));
  const white = glowM(0xffffff, 0.9, { flatShading: true, roughness: 0.1 });
  const prism = (g, mat, h = 0.9, r = 0.14, y = 0.2, tilt = 0) => {
    const p = new THREE.Group();
    p.position.y = y;
    p.rotation.set(tilt, 0, tilt * 0.5);
    put(p, new THREE.CylinderGeometry(r, r, h, 6), mat, 0, h / 2, 0);
    put(p, new THREE.ConeGeometry(r, r * 1.6, 6), mat, 0, h + r * 0.8, 0);
    g.add(p);
    return p;
  };
  const pts = ringPoints(1.35);
  postsAt(root, pts, (g, p) => {
    put(g, cyl(0.2, 0.24, 0.2, 6), marble, 0, 0.1, 0);
    prism(g, gems[p.k % gems.length], 0.85 + (p.k % 3) * 0.15, 0.13);
    if (p.k % 3 === 1) {
      const sm = new THREE.Group();
      sm.position.set(0.18, 0, -0.1);
      prism(sm, gems[(p.k + 5) % gems.length], 0.4, 0.07, 0.15, 0.35);
      g.add(sm);
    }
  });
  railsBetween(root, pts, (g, len, i) => {
    put(g, B(len, 0.05, 0.05), gems[i % gems.length], 0, 0.75, 0);
    put(g, B(len, 0.05, 0.05), gems[(i + 6) % gems.length], 0, 0.45, 0);
    put(g, B(len, 0.12, 0.12), marble, 0, 0.06, 0);
  });
  // 閘口：水晶塔
  gatePillars(root, (g0, s) => {
    const g = new THREE.Group();
    g.position.x = -s * 0.4; // 移出少少，唔好阻住閘口
    g0.add(g);
    put(g, cyl(0.6, 0.7, 0.35, 6), marble, 0, 0.18, 0);
    put(g, cyl(0.45, 0.5, 0.12, 6), silver, 0, 0.41, 0);
    prism(g, white, 3.2, 0.3, 0.45);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * PI * 2 + s;
      const sub = new THREE.Group();
      sub.position.set(Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38);
      prism(sub, gems[(k * 3 + (s > 0 ? 0 : 1)) % gems.length], 1.0 + (k % 3) * 0.5, 0.12, 0.4, 0.25);
      sub.rotation.y = -a;
      g.add(sub);
    }
  });
  // 彩虹拱門（7 條）
  const bow = [0xff1744, 0xff9100, 0xffea00, 0x00e676, 0x00b0ff, 0x651fff, 0xd500f9];
  const bowM = bow.map((c) => glowM(c, 1.2));
  bowM.forEach((m, i) => archRing(root, m, PILLAR_X + 0.75 - i * 0.12, 4.0, 0.065));
  // 浮水晶（live）
  const floaters = [];
  const big = live(put(root, new THREE.OctahedronGeometry(0.42, 0), white, GX, 6.35, GZ));
  big.scale.y = 1.5;
  floaters.push(big);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * PI * 2;
    const f = live(put(root, new THREE.OctahedronGeometry(0.16, 0), gems[(k * 3) % gems.length], Math.cos(a) * (R - 1.1), 2.4, Math.sin(a) * (R - 1.1)));
    f.scale.y = 1.6;
    f.userData.a = a;
    floaters.push(f);
  }
  greeters(root, (g, s) => {
    put(g, cyl(0.35, 0.4, 0.25, 6), marble, 0, 0.12, 0);
    prism(g, gems[s > 0 ? 2 : 13], 0.9, 0.16, 0.25);
    const sub = new THREE.Group();
    sub.position.set(-s * 0.2, 0, 0.1);
    prism(sub, gems[s > 0 ? 10 : 6], 0.5, 0.1, 0.22, 0.4);
    g.add(sub);
  });
  const liveG = liftLive(root);
  return {
    root,
    live: liveG,
    anim(t) {
      gems.forEach((m, i) => (m.emissiveIntensity = 1.0 + Math.sin(t * 2.4 - i * 0.37) * 0.55));
      bowM.forEach((m, i) => (m.emissiveIntensity = 1.0 + Math.sin(t * 3 - i * 0.6) * 0.5));
      white.emissiveIntensity = 0.8 + Math.sin(t * 1.7) * 0.3;
      floaters.forEach((f, i) => {
        f.quaternion.copy(f.userData.q0);
        f.rotateY(t * (i ? 1.4 : 0.8));
        if (i === 0) f.position.y = f.userData.p0.y + Math.sin(t * 1.5) * 0.15;
        else {
          const a = f.userData.a + t * 0.15;
          f.position.set(Math.cos(a) * (R - 1.1), 2.4 + Math.sin(t * 1.8 + i) * 0.25, Math.sin(a) * (R - 1.1));
        }
      });
    },
  };
}

export const EXTRA_INDEX_SKINS = {
  santaRng: { build: luckySkin, floor: luckyFloor, seed: 115, look: { roughness: 0.85, glow: 1.0, glowMap: true }, ring: '#ffc107' },
  aaArena: { build: arenaSkin, floor: arenaFloor, seed: 116, look: { roughness: 0.6, glow: 0.9, glowMap: true }, ring: '#7c4dff' },
  mutLab: { build: labSkin, floor: labFloor, seed: 117, look: { roughness: 0.35, glow: 1.0, glowMap: true }, ring: '#76ff03' },
  prismatic: { build: prismSkin, floor: prismFloor, seed: 118, look: { roughness: 0.3, glow: 0.8, glowMap: true }, ring: '#e040fb' },
};
