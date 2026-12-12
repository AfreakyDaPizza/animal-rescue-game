// 🔮 Rune Giant 打得出嚟嘅外觀（小朋友 Issue #38 Ice Forge Rune 階段）：價錢喺 src/data/runeForge.js
//   🎨 RUNE_PLOT_SKINS／RUNE_PLOT_INFO：🪨 Runestone Ring、⚒️ Ice Forge、🌳 Rune Grove 地塊皮膚（plotSkins.js 加入）
//   🧑 runeOutfits(K)：🧑‍🏭 Rune Smith Ranger、🛡️ Rune Knight Ranger（rangerOutfits.js 用佢嘅 kit 砌）
//   🦹 setBossRune／animateRune：🗿 Rune Boss Skin（Boss 頭頂符文皇冠 + 圍住轉嘅符文石 + 地上符文圈；cowboyBossSkin.js 輪）
//   💎 RUNE_GEAR_STYLES／RUNE_GEAR_MOTIFS：🔮 Rune Shard、🧲 Rune Magnet、🏮 Rune Lantern 圖示 + 手上 3D（gearArt.js 加入）
//   🧰 buildRuneChest()：Rune Chest（chests.js CHEST_TYPES.runeChest）
// ⚠️ 唔可以 import plotSkins.js／rangerOutfits.js／gearArt.js／cowboyBossSkin.js（佢哋 import 呢度）

import * as THREE from 'three';
import { B, GX, GZ, M, PI, PILLAR_X, R as PLOT_R, RB, circle, gatePillars, glowM, greeters, inDisc, postsAt, put, railsBetween, ringPoints, rnd } from './plotSkinKit.js';
import { glyphGeometry, drawGlyph, runeCircleTexture, stoneTexture } from './runeArt.js';
import { short } from './format.js';
import { fitBoss } from './bossSkinFit.js';

// ============================================================================================
// 🎨 PLOT SKINS
// ============================================================================================
// 符文（發光凸字）：喺 group 本地 (x, y, z)，面向 +z 或者 ry
const glyph = (g, i, w, mat, x, y, z, ry = 0) => put(g, glyphGeometry(i, w, 0.04, 0.15), mat, x, y, z, ry);

function runestoneSkin() {
  const root = new THREE.Group();
  const stone = M(0xffffff, { map: stoneTexture('#7d8794', 5), roughness: 0.95 });
  const stoneD = M(0xffffff, { map: stoneTexture('#5b6472', 6), roughness: 0.95 });
  const moss = M(0x6d8f3a, { roughness: 1 });
  const rune = glowM(0x6ee7ff, 2.4);
  const rune2 = glowM(0xffd27a, 2.2);
  const pts = ringPoints(1.9);
  postsAt(root, pts, (g, p) => {
    const h = 1.3 + ((p.k * 37) % 5) * 0.12;
    const s = put(g, RB(0.55, h, 0.36, 0.08), p.k % 2 ? stone : stoneD, 0, h / 2, 0);
    s.rotation.z = (((p.k * 13) % 7) - 3) * 0.02;
    put(g, RB(0.6, 0.1, 0.4, 0.04), moss, 0, h - 0.02, 0);
    glyph(g, p.k, 0.32, p.k % 3 === 0 ? rune2 : rune, 0, h * 0.55, -0.19, PI); // 向內
  });
  railsBetween(root, pts, (g, len) => {
    put(g, RB(len, 0.34, 0.3, 0.05), stoneD, 0, 0.17, 0);
    put(g, B(len * 0.9, 0.04, 0.04), rune, 0, 0.28, -0.16);
  });
  // 閘口：兩條大符文石柱 + 頂一條橫石（好似巨石陣）
  gatePillars(root, (g) => {
    put(g, RB(0.8, 4.0, 0.62, 0.1), stone, 0, 2.0, 0);
    for (let i = 0; i < 3; i++) glyph(g, 4 + i, 0.42, i === 1 ? rune2 : rune, 0, 1.0 + i * 1.05, 0.32);
    for (let i = 0; i < 3; i++) glyph(g, 7 + i, 0.42, rune, 0, 1.0 + i * 1.05, -0.32, PI);
  });
  put(root, RB(PILLAR_X * 2 + 1.4, 0.6, 0.8, 0.1), stoneD, GX, 4.3, GZ);
  for (let i = 0; i < 5; i++) glyph(root, i, 0.36, rune2, GX - 1.2 + i * 0.6, 4.3, GZ - 0.41, PI);
  // 迎賓：符文祭壇 + 浮住嘅水晶（會郁，唔焊）
  const live = new THREE.Group();
  const crystal = glowM(0x8fe9ff, 2.2, { flatShading: true });
  const gems = [];
  greeters(root, (g) => {
    put(g, RB(0.8, 0.7, 0.8, 0.08), stone, 0, 0.35, 0);
    put(g, RB(0.95, 0.12, 0.95, 0.04), stoneD, 0, 0.76, 0);
    glyph(g, 2, 0.4, rune, 0, 0.38, 0.41);
  });
  for (const s of [-1, 1]) {
    const gm = put(live, new THREE.OctahedronGeometry(0.26, 0), crystal, GX + s * 2.85, 1.35, GZ - 0.75);
    gm.scale.y = 1.6;
    gems.push(gm);
  }
  return {
    root,
    live,
    anim(t) {
      rune.emissiveIntensity = 1.9 + Math.sin(t * 2) * 0.7;
      rune2.emissiveIntensity = 1.8 + Math.sin(t * 2 + 2) * 0.6;
      gems.forEach((g, i) => {
        g.rotation.y = t * 1.3 + i;
        g.position.y = 1.35 + Math.sin(t * 2 + i * 2) * 0.12;
      });
    },
  };
}

function iceForgeSkin() {
  const root = new THREE.Group();
  const iron = M(0x4b5966, { roughness: 0.45, metalness: 0.6 });
  const ironD = M(0x2c353e, { roughness: 0.5, metalness: 0.5 });
  const frost = M(0xe8f6ff, { roughness: 0.6, emissive: 0xbfe9ff, emissiveIntensity: 0.15 });
  const flame = glowM(0x40c4ff, 2.6);
  const flameW = glowM(0xe1f5fe, 2.8);
  const stone = M(0xffffff, { map: stoneTexture('#8fa3b3', 8), roughness: 0.9 });
  const pts = ringPoints(1.6);
  postsAt(root, pts, (g, p) => {
    put(g, B(0.16, 1.5, 0.16), iron, 0, 0.75, 0);
    put(g, new THREE.ConeGeometry(0.12, 0.3, 4), ironD, 0, 1.65, 0, PI / 4);
    put(g, B(0.22, 0.06, 0.22), frost, 0, 1.5, 0);
    if (p.k % 3 === 0) {
      // 冰火盆
      put(g, new THREE.CylinderGeometry(0.28, 0.16, 0.22, 8), ironD, 0, 1.62, -0.22);
      put(g, new THREE.ConeGeometry(0.2, 0.5, 6), flame, 0, 1.96, -0.22);
      put(g, new THREE.ConeGeometry(0.1, 0.3, 6), flameW, 0, 1.9, -0.22);
    }
  });
  railsBetween(root, pts, (g, len) => {
    for (const y of [0.35, 1.05]) put(g, B(len, 0.07, 0.07), iron, 0, y, 0);
    for (let x = -len / 2 + 0.25; x < len / 2; x += 0.3) put(g, B(0.04, 0.7, 0.04), ironD, x, 0.7, 0);
    put(g, B(len, 0.05, 0.12), frost, 0, 1.1, 0);
  });
  gatePillars(root, (g) => {
    put(g, RB(0.9, 3.4, 0.9, 0.08), stone, 0, 1.7, 0);
    put(g, RB(1.1, 0.18, 1.1, 0.05), frost, 0, 3.45, 0);
    put(g, new THREE.CylinderGeometry(0.55, 0.3, 0.4, 8), ironD, 0, 3.75, 0);
    put(g, new THREE.ConeGeometry(0.42, 1.1, 6), flame, 0, 4.4, 0);
    put(g, new THREE.ConeGeometry(0.22, 0.7, 6), flameW, 0, 4.25, 0);
    glyph(g, 5, 0.5, flame, 0, 1.8, 0.46);
  });
  // 迎賓：鐵砧 + 鎚
  greeters(root, (g) => {
    put(g, RB(0.5, 0.45, 0.5, 0.05), stone, 0, 0.22, 0);
    put(g, RB(0.34, 0.3, 0.3, 0.04), ironD, 0, 0.6, 0);
    put(g, RB(0.9, 0.22, 0.42, 0.05), iron, 0, 0.86, 0);
    put(g, new THREE.ConeGeometry(0.2, 0.36, 4), iron, 0.6, 0.88, 0, 0, 0, -PI / 2);
    put(g, B(0.05, 0.5, 0.05), M(0x6d4c41), -0.15, 1.15, 0.05, 0, 0, 0.6);
    put(g, RB(0.3, 0.14, 0.14, 0.03), ironD, -0.3, 1.37, 0.05, 0, 0, 0.6);
  });
  return {
    root,
    anim(t) {
      flame.emissiveIntensity = 2.2 + Math.sin(t * 9) * 0.5 + Math.sin(t * 13) * 0.3;
      flameW.emissiveIntensity = 2.6 + Math.sin(t * 11 + 1) * 0.5;
    },
  };
}

function runeGroveSkin() {
  const root = new THREE.Group();
  const wood = M(0x8a5a32, { roughness: 0.9 });
  const woodD = M(0x5e3b1f, { roughness: 0.95 });
  const leaf = M(0x4f8f2f, { roughness: 0.9 });
  const leafL = M(0x7cb342, { roughness: 0.9 });
  const copper = glowM(0xff9e40, 1.8);
  const cap = glowM(0xb388ff, 1.4);
  const cap2 = glowM(0x64ffda, 1.4);
  const stem = M(0xf3e5d0, { roughness: 0.8 });
  const pts = ringPoints(1.8);
  postsAt(root, pts, (g, p) => {
    put(g, new THREE.CylinderGeometry(0.17, 0.2, 1.4, 8), wood, 0, 0.7, 0);
    put(g, new THREE.CylinderGeometry(0.21, 0.21, 0.08, 8), copper, 0, 0.95, 0);
    glyph(g, p.k + 2, 0.26, copper, 0, 0.55, -0.2, PI);
    put(g, RB(0.42, 0.2, 0.42, 0.06), p.k % 2 ? leaf : leafL, 0, 1.45, 0);
    if (p.k % 3 === 1) {
      put(g, new THREE.CylinderGeometry(0.03, 0.04, 0.22, 6), stem, 0.2, 0.11, -0.25);
      put(g, new THREE.SphereGeometry(0.11, 8, 6, 0, PI * 2, 0, PI / 2), p.k % 2 ? cap : cap2, 0.2, 0.2, -0.25);
    }
  });
  railsBetween(root, pts, (g, len) => {
    put(g, B(len, 0.1, 0.1), woodD, 0, 0.45, 0);
    put(g, B(len, 0.08, 0.08), wood, 0, 0.85, 0);
  });
  // 閘口：雕刻圖騰柱 + 翼 + 樹葉頂
  gatePillars(root, (g) => {
    for (let i = 0; i < 3; i++) {
      put(g, RB(0.7, 1.1, 0.7, 0.08), i % 2 ? woodD : wood, 0, 0.55 + i * 1.1, 0);
      for (const z of [0.36, -0.36]) {
        put(g, B(0.12, 0.08, 0.04), copper, -0.15, 0.75 + i * 1.1, z);
        put(g, B(0.12, 0.08, 0.04), copper, 0.15, 0.75 + i * 1.1, z);
        put(g, B(0.3, 0.06, 0.04), woodD, 0, 0.45 + i * 1.1, z);
      }
    }
    for (const s of [-1, 1]) put(g, RB(0.9, 0.3, 0.12, 0.04), wood, s * 0.75, 2.9, 0, 0, 0, s * 0.35);
    put(g, RB(1.3, 0.6, 1.3, 0.12), leaf, 0, 3.65, 0);
    put(g, RB(0.9, 0.45, 0.9, 0.1), leafL, 0, 4.1, 0);
    glyph(g, 9, 0.46, copper, 0, 1.65, 0.36);
  });
  // 迎賓：大發光菇
  greeters(root, (g, s) => {
    put(g, new THREE.CylinderGeometry(0.16, 0.22, 1.0, 8), stem, 0, 0.5, 0);
    put(g, new THREE.SphereGeometry(0.62, 12, 8, 0, PI * 2, 0, PI / 2), s > 0 ? cap : cap2, 0, 0.95, 0);
    for (let i = 0; i < 5; i++) put(g, new THREE.SphereGeometry(0.07, 6, 5), stem, Math.cos(i * 1.3) * 0.4, 1.25, Math.sin(i * 1.3) * 0.4);
  });
  return {
    root,
    anim(t) {
      copper.emissiveIntensity = 1.4 + Math.sin(t * 1.8) * 0.5;
      cap.emissiveIntensity = 1.1 + Math.sin(t * 2.4) * 0.5;
      cap2.emissiveIntensity = 1.1 + Math.sin(t * 2.4 + 2) * 0.5;
    },
  };
}

// ---- 地板（canvas，用「米」畫；glowOnly = 淨係發光嘅部分）----
const FLOORS = {
  runestone(ctx, rand, glowOnly) {
    const R = PLOT_R;
    ctx.fillStyle = glowOnly ? '#000' : '#5e6672';
    ctx.fillRect(-R, -R, R * 2, R * 2);
    if (!glowOnly) {
      // 一圈圈石板
      for (let ring = 0; ring < 6; ring++) {
        const r0 = ring * 1.45;
        const n = Math.max(1, Math.round((ring + 0.5) * 6));
        for (let i = 0; i < n; i++) {
          const a0 = (i / n) * PI * 2 + ring * 0.3;
          const a1 = ((i + 1) / n) * PI * 2 + ring * 0.3;
          const v = 90 + Math.floor(rand() * 40);
          ctx.fillStyle = `rgb(${v},${v + 6},${v + 16})`;
          ctx.beginPath();
          ctx.arc(0, 0, r0 + 1.4, a0 + 0.02, a1 - 0.02);
          ctx.arc(0, 0, r0 + 0.05, a1 - 0.02, a0 + 0.02, true);
          ctx.closePath();
          ctx.fill();
        }
      }
      for (let i = 0; i < 40; i++) {
        const [x, y] = inDisc(rand);
        ctx.fillStyle = 'rgba(110,150,60,0.45)';
        circle(ctx, x, y, rnd(rand, 0.1, 0.35));
        ctx.fill();
      }
    }
    // 發光符文圈
    ctx.save();
    ctx.globalAlpha = glowOnly ? 1 : 0.9;
    const img = runeCircleTexture('#6ee7ff', 512).image;
    ctx.drawImage(img, -4.6, -4.6, 9.2, 9.2);
    ctx.restore();
  },
  iceforge(ctx, rand, glowOnly) {
    const R = PLOT_R;
    ctx.fillStyle = glowOnly ? '#000' : '#3f4c58';
    ctx.fillRect(-R, -R, R * 2, R * 2);
    const W = 1.4;
    for (let x = -R; x < R; x += W) {
      for (let y = -R; y < R; y += W) {
        if (!glowOnly) {
          const v = 64 + Math.floor(rand() * 26);
          ctx.fillStyle = `rgb(${v},${v + 12},${v + 24})`;
          ctx.fillRect(x + 0.04, y + 0.04, W - 0.08, W - 0.08);
          ctx.fillStyle = '#9fb0bd';
          for (const [ex, ey] of [[0.15, 0.15], [W - 0.15, 0.15], [0.15, W - 0.15], [W - 0.15, W - 0.15]]) {
            circle(ctx, x + ex, y + ey, 0.05);
            ctx.fill();
          }
          if (rand() < 0.3) {
            ctx.fillStyle = 'rgba(225,245,255,0.5)';
            ctx.fillRect(x + rand() * W * 0.5, y + rand() * W * 0.7, rnd(rand, 0.3, 0.8), 0.08);
          }
        }
      }
    }
    // 發光冰裂紋（由中間向外）
    ctx.strokeStyle = '#40c4ff';
    ctx.lineWidth = 0.09;
    ctx.shadowColor = '#40c4ff';
    ctx.shadowBlur = 0.4;
    for (let i = 0; i < 9; i++) {
      let a = (i / 9) * PI * 2 + rand() * 0.3;
      let x = 0;
      let y = 0;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 7; k++) {
        a += (rand() - 0.5) * 0.7;
        x += Math.cos(a) * 1.1;
        y += Math.sin(a) * 1.1;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#80d8ff';
    circle(ctx, 0, 0, 0.9);
    ctx.fill();
    drawGlyph(ctx, 5, 0, 0, 1.3, glowOnly ? '#ffffff' : '#e1f5fe', null, 0.14);
  },
  runegrove(ctx, rand, glowOnly) {
    const R = PLOT_R;
    ctx.fillStyle = glowOnly ? '#000' : '#4c7a2c';
    ctx.fillRect(-R, -R, R * 2, R * 2);
    if (!glowOnly) {
      for (let i = 0; i < 260; i++) {
        const [x, y] = inDisc(rand);
        ctx.fillStyle = rand() < 0.5 ? 'rgba(124,179,66,0.6)' : 'rgba(46,90,26,0.5)';
        circle(ctx, x, y, rnd(rand, 0.1, 0.45));
        ctx.fill();
      }
      // 泥路螺旋
      ctx.strokeStyle = '#a0603e';
      ctx.lineWidth = 0.75;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let a = 0; a < PI * 5; a += 0.1) {
        const r = 0.6 + a * 0.45;
        if (a === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.stroke();
      ctx.strokeStyle = '#7d4528';
      ctx.lineWidth = 0.08;
      ctx.stroke();
    }
    // 發光菇點 + 銅符文
    for (let i = 0; i < 26; i++) {
      const [x, y] = inDisc(rand, PLOT_R - 0.6);
      ctx.fillStyle = i % 2 ? '#b388ff' : '#64ffda';
      circle(ctx, x, y, rnd(rand, 0.07, 0.14));
      ctx.fill();
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2;
      drawGlyph(ctx, i + 3, Math.cos(a) * 5.4, Math.sin(a) * 5.4, 0.9, '#ffab40', null, 0.16);
    }
  },
};

export const RUNE_PLOT_SKINS = {
  runestone: { build: runestoneSkin, floor: FLOORS.runestone, seed: 391, look: { roughness: 0.9, glow: 1.6, glowMap: true }, ring: '#6ee7ff' },
  iceforge: { build: iceForgeSkin, floor: FLOORS.iceforge, seed: 392, look: { roughness: 0.5, metalness: 0.3, glow: 1.5, glowMap: true }, ring: '#40c4ff' },
  runegrove: { build: runeGroveSkin, floor: FLOORS.runegrove, seed: 393, look: { roughness: 0.95, glow: 1.2, glowMap: true }, ring: '#ffab40' },
};
// 揀皮膚面板用（rune: true → 鎖住時顯示「去 Ice Forge 搵 Rune Giant 打」）
export const RUNE_PLOT_INFO = [
  { id: 'runestone', emoji: '🪨', name: 'Runestone Ring', rune: true, text: 'Giant standing stones with glowing runes and a magic rune circle on the floor.' },
  { id: 'iceforge', emoji: '⚒️', name: 'Ice Forge', rune: true, text: 'Iron fence, anvils and blue ice-fire braziers on a frosty metal floor.' },
  { id: 'runegrove', emoji: '🌳', name: 'Rune Grove', rune: true, text: 'Carved wooden totems with copper runes, a clay spiral path and glowing mushrooms.' },
];

// ============================================================================================
// 🧑 RANGER OUTFITS（rangerOutfits.js：Object.assign(OUTFITS, runeOutfits({...})))
// ============================================================================================
export function runeOutfits(K) {
  const { mat, glowF, metal, tex, T, ARMS, LEGS, belt, gloves, boots, cape, particles, hair, SKIN } = K;
  const PI2 = Math.PI;
  return {
    // 🧑‍🏭 RUNE SMITH：皮圍裙（銅符文）、額頭護目鏡（發光鏡片）、捲起衫袖、銅符文手套、背後一支大鎚、腰間工具帶
    runeSmith: {
      body: {
        shirt: { map: T.fabric(0x8d6e63, 1.2) }, sleeve: { map: T.fabric(0xa1887f, 1.2) },
        pants: { map: T.fabric(0x4e4a46, 1.4) }, shoes: { c: 0x3e2723 }, skin: { c: SKIN },
      },
      face: { brows: 0x4e342e },
      build(k) {
        const apron = tex(T.leather(0x6d4426), { roughness: 0.8 });
        const strap = tex(T.leather(0x3e2716));
        const copper = glowF(0xff9e40, 1.8);
        const iron = metal(0x78909c, 0.35);
        const ironD = metal(0x455a64, 0.4);
        const lens = glowF(0x40c4ff, 2.2);
        const handle = mat(0x6d4c41, { roughness: 0.85 });
        hair(k, mat(0x5d4037));
        // 護目鏡（頭頂）
        k.box('head', 0.72, 0.1, 0.72, strap, 0, 0.2, 0, null, 0.3);
        for (const s of [-1, 1]) {
          k.cyl('head', 0.12, 0.12, 0.09, ironD, s * 0.15, 0.26, -0.33, [PI2 / 2, 0, 0], 12);
          k.cyl('head', 0.09, 0.09, 0.1, lens, s * 0.15, 0.26, -0.34, [PI2 / 2, 0, 0], 12);
        }
        // 圍裙 + 銅符文 + 頸帶
        k.box('torso', 0.78, 1.0, 0.05, apron, 0, 1.25, -0.25, null, 0.2);
        k.add('torso', glyphGeometry(0, 0.28, 0.03, 0.15), copper, 0, 1.35, -0.285);
        k.add('torso', glyphGeometry(9, 0.18, 0.03, 0.15), copper, 0, 1.0, -0.285);
        for (const s of [-1, 1]) k.box('torso', 0.08, 0.5, 0.05, strap, s * 0.24, 1.7, -0.24, [0, 0, s * 0.25], 0.3);
        // 工具帶 + 細鎚 + 鉗
        belt(k, strap, copper, { y: 0.98, h: 0.13 });
        k.box('torso', 0.06, 0.3, 0.06, handle, 0.38, 0.84, -0.18, [0, 0, 0.2]);
        k.box('torso', 0.16, 0.08, 0.08, iron, 0.4, 1.0, -0.18, [0, 0, 0.2]);
        // 背後大鎚
        k.at(0, 1.35, 0.3, [0, 0, 0.65], () => {
          k.box('torso', 0.08, 1.3, 0.08, handle, 0, 0, 0);
          k.box('torso', 0.5, 0.26, 0.26, iron, 0, 0.62, 0, null, 0.15);
          k.box('torso', 0.06, 0.28, 0.28, copper, 0.12, 0.62, 0, null, 0.1);
          k.box('torso', 0.06, 0.28, 0.28, copper, -0.12, 0.62, 0, null, 0.1);
        });
        // 捲起衫袖 + 皮手套（銅符文）
        for (const [b] of ARMS) k.box(b, 0.42, 0.12, 0.42, tex(T.fabric(0xa1887f, 1.2)), 0, -0.3, 0, null, 0.3);
        gloves(k, tex(T.leather(0x8d5524)), copper, { big: 0.03 });
        boots(k, tex(T.leather(0x3e2716)), { h: 0.3, sole: mat(0x1b120b) });
        particles(k, { n: 14, colors: [0xffab40, 0xff6d00, 0xffe082], mode: 'rise', speed: 0.5, size: 0.07, c: [0, 1.1, 0], r: [0.7, 0.9, 0.6] });
      },
    },
    // 🛡️ RUNE KNIGHT：石盔甲（藍色發光符文）、符文皇冠、石披風、腰帶、肩甲、身邊浮住三粒符文石
    runeKnight: {
      body: {
        shirt: { map: T.cracks(0x6f7b88, 0x40c4ff), rough: 0.8 },
        sleeve: { map: T.cracks(0x5f6a76, 0x40c4ff), rough: 0.85 },
        pants: { map: T.fabric(0x3c4550, 1.5) }, shoes: { c: 0x37414b }, skin: { c: SKIN },
      },
      face: { brows: 0x37474f },
      build(k) {
        const stone = mat(0xffffff, { map: stoneTexture('#7d8794', 11), roughness: 0.9 });
        const stoneD = mat(0xffffff, { map: stoneTexture('#525c68', 12), roughness: 0.9 });
        const rune = glowF(0x6ee7ff, 2.4);
        const gold = glowF(0xffd27a, 1.6);
        hair(k, mat(0x263238));
        // 符文皇冠
        k.box('head', 0.76, 0.14, 0.76, stoneD, 0, 0.37, 0, null, 0.2);
        for (const [x, z] of [[-0.3, -0.3], [0, -0.36], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3], [0, 0.36]]) k.box('head', 0.1, 0.22, 0.1, stone, x, 0.52, z, null, 0.2);
        k.gem('head', 0.08, rune, 0, 0.42, -0.4);
        // 胸甲 + 符文
        k.box('torso', 0.92, 0.76, 0.52, stone, 0, 1.48, 0, null, 0.15);
        k.add('torso', glyphGeometry(11, 0.36, 0.04, 0.15), rune, 0, 1.5, -0.28);
        k.add('torso', glyphGeometry(3, 0.2, 0.04, 0.15), rune, 0, 1.5, 0.28, [0, PI2, 0]);
        for (const s of [-1, 1]) {
          k.box('torso', 0.36, 0.22, 0.6, stoneD, s * 0.52, 1.82, 0, [0, 0, s * 0.3], 0.2);
          k.add('torso', glyphGeometry(5, 0.12, 0.03, 0.18), gold, s * 0.55, 1.86, -0.31);
        }
        belt(k, stoneD, gold, { y: 0.98, h: 0.14 });
        cape(k, stoneD, { trim: rune, w: 0.88, h: 1.25 });
        for (const [b] of ARMS) {
          k.box(b, 0.42, 0.3, 0.42, stone, 0, -0.45, 0, null, 0.2);
          k.add(b, glyphGeometry(6, 0.14, 0.03, 0.18), rune, 0, -0.45, -0.22);
        }
        gloves(k, stoneD, rune, { big: 0.03 });
        boots(k, stone, { h: 0.34, cuff: rune, sole: stoneD });
        // 浮住嘅符文石（轉）
        const orbit = k.group(k.bones.root, 0, 1.3, 0);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          k.at(Math.cos(a) * 0.95, Math.sin(i * 2.1) * 0.2, Math.sin(a) * 0.95, [0, -a, 0], () => {
            k.box(orbit, 0.22, 0.3, 0.08, stone, 0, 0, 0, null, 0.2);
            k.add(orbit, glyphGeometry(i + 7, 0.14, 0.03, 0.18), rune, 0, 0, 0.05);
            k.add(orbit, glyphGeometry(i + 7, 0.14, 0.03, 0.18), rune, 0, 0, -0.05);
          });
        }
        k.fx((t) => {
          orbit.rotation.y = t * 0.9;
          orbit.position.y = 1.3 + Math.sin(t * 1.7) * 0.08;
          rune.emissiveIntensity = 2 + Math.sin(t * 2.5) * 0.6;
        });
        particles(k, { n: 16, colors: [0x6ee7ff, 0xffd27a, 0xffffff], mode: 'orbit', speed: 0.6, size: 0.07, c: [0, 1.2, 0], r: [0.9, 0.7, 0.9] });
      },
    },
  };
}

// ============================================================================================
// 🦹 RUNE BOSS SKIN（cowboyBossSkin.js 輪：state.bossSkins[biome] = 'rune'）
// ============================================================================================
let bossMats = null;
const bossM = () => (bossMats ??= {
  stone: new THREE.MeshStandardMaterial({ map: stoneTexture('#7d8794', 21), roughness: 0.9 }),
  rune: new THREE.MeshStandardMaterial({ color: 0x6ee7ff, emissive: 0x6ee7ff, emissiveIntensity: 2.4, roughness: 0.3 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb300, emissiveIntensity: 1.2, roughness: 0.3, metalness: 0.4 }),
  ring: new THREE.MeshBasicMaterial({ map: runeCircleTexture('#6ee7ff', 512), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
});
// 🧩 Issue #38（小朋友：「the boss skins are too ugly」）：以前個符文皇冠浮喺成隻 Boss 最高嗰點上面（連帽一齊計，浮咗喺半空）
// 而家用 bossSkinFit.js 度身：皇冠戴喺頭殼上面（原本頂帽收埋）、心口一塊發光符文石板、膊頭符文石、手腳發光符文環
function buildRuneDecor(b) {
  const m = bossM();
  const F = fitBoss(b);
  const parts = [];
  const hidden = [];
  const glyph = (parent, i, w, x, y, z, ry = 0) => {
    const gl = new THREE.Mesh(glyphGeometry(i, w, 0.02, 0.16), m.rune);
    gl.position.set(x, y, z);
    gl.rotation.y = ry;
    parent.add(gl);
    return gl;
  };
  // 👑 符文皇冠（戴喺頭殼）
  let crown = null;
  if (F.head) {
    hidden.push(...F.hideHat());
    const H = F.skull;
    const hw = F.headW;
    const rx = (H.max.x - H.min.x) / 2;
    const rz = (H.max.z - H.min.z) / 2;
    crown = new THREE.Group();
    crown.position.set((H.min.x + H.max.x) / 2, H.max.y - hw * 0.04, (H.min.z + H.max.z) / 2);
    F.head.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.04, 1, 8, 1, true), m.stone);
    band.scale.set(rx * 1.12, hw * 0.2, rz * 1.12);
    band.position.y = hw * 0.06;
    band.rotation.y = PI / 8;
    crown.add(band);
    const sides = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1), m.gold);
    sides.scale.set(rx * 1.16, hw * 0.05, rz * 1.16);
    sides.position.y = -hw * 0.04;
    sides.rotation.y = PI / 8;
    crown.add(sides);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2;
      const x = Math.cos(a) * rx * 1.08;
      const z = Math.sin(a) * rz * 1.08;
      const sp = new THREE.Mesh(new THREE.BoxGeometry(hw * 0.12, hw * (i % 2 ? 0.2 : 0.34), hw * 0.12), i % 2 ? m.stone : m.gold);
      sp.position.set(x, hw * (i % 2 ? 0.24 : 0.3), z);
      crown.add(sp);
      glyph(crown, i, hw * 0.13, x * 1.06, hw * 0.06, z * 1.06, PI / 2 - a);
    }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(hw * 0.12, 0), m.rune);
    gem.scale.y = 1.6;
    gem.position.set(0, hw * 0.12, -rz * 1.2);
    crown.add(gem);
    parts.push(crown);
  }
  // 🪨 心口一塊符文石板（發光大符文）
  const C = F.chest;
  const cs = F.chestSize;
  const k = Math.min(cs.x, cs.y);
  const tab = new THREE.Group();
  tab.position.set((C.min.x + C.max.x) / 2, C.min.y + cs.y * (F.kind === 'quad' ? 0.62 : 0.55), C.min.z - 0.03);
  F.torso.add(tab);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(k * 0.42, k * 0.48, 0.06), m.stone);
  tab.add(slab);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(k * 0.46, k * 0.52, 0.04), m.gold);
  rim.position.z = 0.02;
  tab.add(rim);
  glyph(tab, 5, k * 0.3, 0, 0, -0.04);
  parts.push(tab);
  // 膊頭：細符文石（企喺膊頭頂）
  F.shoulders.forEach((sh, i) => {
    const st = new THREE.Group();
    st.position.set(sh.x, sh.y + sh.w * 0.12, sh.z);
    F.torso.add(st);
    const s = new THREE.Mesh(new THREE.BoxGeometry(sh.w * 0.7, sh.w * 0.24, sh.w * 0.7), m.stone);
    st.add(s);
    glyph(st, i + 2, sh.w * 0.4, 0, 0, -sh.w * 0.36);
    parts.push(st);
  });
  // 手腳：發光符文環
  const ring = (part, x, y, z, w, d) => {
    const r = new THREE.Mesh(new THREE.BoxGeometry(w, Math.min(w, d) * 0.14, d), m.rune);
    r.position.set(x, y, z);
    part.add(r);
    parts.push(r);
  };
  for (const h of F.hands) ring(h.part, h.pos.x, h.pos.y + h.w * 0.55, h.pos.z, h.w * 1.16, h.w * 1.16);
  for (const { part, box } of F.feet) {
    const w = box.max.x - box.min.x;
    const d = box.max.z - box.min.z;
    const hgt = box.max.y - box.min.y;
    ring(part, (box.min.x + box.max.x) / 2, box.min.y + hgt * 0.35, (box.min.z + box.max.z) / 2, w * 1.06, d * 1.06);
  }
  if (F.kind === 'quad') {
    // 🦣 背脊：一行符文石（冰水晶照留，石喺兩邊）
    for (let i = 0; i < 4; i++) {
      for (const s of [-1, 1]) {
        const st = new THREE.Group();
        st.position.set((C.min.x + C.max.x) / 2 + s * cs.x * 0.51, C.min.y + cs.y * 0.62, C.min.z + cs.z * (0.25 + i * 0.17));
        F.torso.add(st);
        st.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.36), m.stone));
        glyph(st, i + (s > 0 ? 4 : 0), 0.28, s * 0.05, 0, 0, s * PI / 2);
        parts.push(st);
      }
    }
  }
  // 🪨 圍住轉嘅符文石（group 本地）
  const H = F.top * 1.1;
  const orbit = new THREE.Group();
  orbit.position.y = H * 0.55;
  const r = F.radius * 1.1 + 0.6;
  const ss = Math.max(0.35, Math.min(0.9, H * 0.12));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    const st = new THREE.Group();
    st.position.set(Math.cos(a) * r, Math.sin(i * 1.7) * H * 0.1, Math.sin(a) * r);
    st.rotation.y = -a;
    st.add(new THREE.Mesh(new THREE.BoxGeometry(ss * 0.7, ss, ss * 0.22), m.stone));
    for (const z of [-1, 1]) {
      const gl = new THREE.Mesh(glyphGeometry(i + 3, ss * 0.5, 0.02, 0.16), m.rune);
      gl.position.z = z * ss * 0.12;
      st.add(gl);
    }
    orbit.add(st);
  }
  b.group.add(orbit);
  parts.push(orbit);
  // ⭕ 地上符文圈
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.4, r * 2.4), m.ring);
  ground.rotation.x = -PI / 2;
  ground.position.y = 0.08;
  b.group.add(ground);
  parts.push(ground);
  parts.forEach((p) => p.traverse((o) => {
    o.userData.runeDecor = o.userData.skinDecor = true;
    o.castShadow = false;
  }));
  return { parts, hidden, crown, orbit, ring: ground, crownY: crown?.position.y ?? 0 };
}
export function setBossRune(b, on) {
  if (!!b.runeSkin === on) return;
  b.runeSkin = on;
  if (on) b.runeDecor = buildRuneDecor(b);
  else {
    b.runeDecor?.parts.forEach((p) => p.removeFromParent());
    b.runeDecor?.hidden.forEach((m) => (m.visible = true));
    b.runeDecor = null;
  }
  b.label?.userData.setLines?.([
    { text: `${on ? '🗿 RUNE ' : ''}BOSS: ${b.info.name}`, color: on ? '#6ee7ff' : '#ff5252' },
    { text: `${short(b.info.speed)} Speed`, color: '#ffeb3b' },
  ]);
}
export function animateRune(b, time) {
  const d = b.runeDecor;
  if (!d) return;
  d.orbit.rotation.y = time * 0.8;
  d.ring.rotation.z = time * 0.3;
  bossM().rune.emissiveIntensity = 2.1 + Math.sin(time * 2.4) * 0.6;
}

// ============================================================================================
// 💎 GEAR ART（gearArt.js：STYLES + MOTIFS）
// ============================================================================================
function buildMagnetModel() {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xe53935, roughness: 0.4, metalness: 0.3 });
  const tip = new THREE.MeshStandardMaterial({ color: 0xcfd8dc, roughness: 0.3, metalness: 0.8 });
  const rune = new THREE.MeshStandardMaterial({ color: 0x6ee7ff, emissive: 0x6ee7ff, emissiveIntensity: 2.2 });
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.07, 8, 20, Math.PI), red);
  arc.rotation.z = Math.PI;
  g.add(arc);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.14), red);
    leg.position.set(s * 0.2, 0.1, 0);
    g.add(leg);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.15), tip);
    t.position.set(s * 0.2, 0.24, 0);
    g.add(t);
  }
  const gl = new THREE.Mesh(glyphGeometry(9, 0.14, 0.03, 0.18), rune);
  gl.position.set(0, -0.16, -0.08);
  gl.rotation.y = Math.PI;
  g.add(gl);
  g.userData.animate = (t) => {
    g.rotation.y = Math.sin(t * 1.4) * 0.5;
    rune.emissiveIntensity = 1.8 + Math.sin(t * 5) * 0.6;
  };
  return g;
}
function buildLanternModel() {
  const g = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: 0x3e4a54, roughness: 0.5, metalness: 0.6 });
  const fire = new THREE.MeshStandardMaterial({ color: 0xffb74d, emissive: 0xffb74d, emissiveIntensity: 2.6 });
  for (const y of [-0.18, 0.18]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.3), iron);
    p.position.y = y;
    g.add(p);
  }
  for (const [x, z] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.36, 0.035), iron);
    b.position.set(x, 0, z);
    g.add(b);
  }
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), fire);
  core.scale.y = 1.4;
  g.add(core);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 14), iron);
  ring.position.y = 0.26;
  g.add(ring);
  g.userData.animate = (t) => {
    core.rotation.y = t * 2;
    fire.emissiveIntensity = 2.2 + Math.sin(t * 7) * 0.5;
    g.rotation.z = Math.sin(t * 2) * 0.12;
  };
  return g;
}
export const RUNE_GEAR_STYLES = {
  runeMagnet: { body: ['#ffcdd2', '#e53935', '#5a0f0f'], glow: '#6ee7ff', accent: '#6ee7ff', motif: 'runeMagnet', noShard: true, model: buildMagnetModel }, // 🧲
  runeLantern: { body: ['#ffe0b2', '#ffb74d', '#5d3a12'], glow: '#ffb74d', accent: '#ffe082', motif: 'runeLantern', noShard: true, model: buildLanternModel }, // 🏮
  runeChest: { body: ['#c5cae9', '#6e7bff', '#1a1f5c'], glow: '#8fe9ff', accent: '#8fe9ff', motif: 'runeChest', noShard: true, model: () => { // 🧰
    const c = buildRuneChest();
    const g = new THREE.Group();
    c.g.scale.setScalar(0.42);
    c.g.position.y = -0.2;
    g.add(c.g);
    g.userData.animate = (t) => {
      g.rotation.y = Math.sin(t * 1.2) * 0.4;
      c.glowMat.emissiveIntensity = 1.6 + Math.sin(t * 4) * 0.6;
    };
    return g;
  } },
};
const sparkle = (c, x, y, r, col) => {
  c.save();
  c.fillStyle = col;
  c.shadowColor = col;
  c.shadowBlur = r * 2;
  c.beginPath();
  c.moveTo(x, y - r);
  c.lineTo(x + r * 0.3, y - r * 0.3);
  c.lineTo(x + r, y);
  c.lineTo(x + r * 0.3, y + r * 0.3);
  c.lineTo(x, y + r);
  c.lineTo(x - r * 0.3, y + r * 0.3);
  c.lineTo(x - r, y);
  c.lineTo(x - r * 0.3, y - r * 0.3);
  c.closePath();
  c.fill();
  c.restore();
};
export const RUNE_GEAR_MOTIFS = {
  // 🧰 石箱 + 銅邊 + 發光符文 + 蓋頂水晶
  runeChest: {
    back(c) {
      for (let i = 0; i < 6; i++) sparkle(c, 30 + ((i * 61) % 196), 30 + ((i * 89) % 120), 7, i % 2 ? '#8fe9ff' : '#b388ff');
    },
    front(c) {
      c.save();
      c.translate(128, 150);
      c.fillStyle = '#5b6576';
      c.fillRect(-88, -36, 176, 96);
      c.fillStyle = '#434b59';
      c.fillRect(-94, -76, 188, 44);
      c.fillStyle = '#d9773a';
      for (const x of [-94, 78]) c.fillRect(x, -76, 16, 136);
      c.fillRect(-94, -40, 188, 10);
      drawGlyph(c, 9, 0, 14, 52, '#ffffff', '#6e7bff', 0.16);
      c.fillStyle = '#8fe9ff';
      c.shadowColor = '#8fe9ff';
      c.shadowBlur = 18;
      c.beginPath();
      c.moveTo(0, -112);
      c.lineTo(14, -90);
      c.lineTo(0, -72);
      c.lineTo(-14, -90);
      c.closePath();
      c.fill();
      c.restore();
    },
  },
  runeMagnet: {
    back(c) {
      for (let i = 0; i < 7; i++) sparkle(c, 30 + ((i * 53) % 200), 40 + ((i * 97) % 170), 8, i % 2 ? '#6ee7ff' : '#ffd27a');
    },
    front(c) {
      c.save();
      c.translate(128, 140);
      c.lineWidth = 40;
      c.lineCap = 'butt';
      c.strokeStyle = '#e53935';
      c.beginPath();
      c.arc(0, -10, 58, Math.PI, 0, true);
      c.stroke();
      c.fillStyle = '#cfd8dc';
      c.fillRect(-78, -40, 40, 30);
      c.fillRect(38, -40, 40, 30);
      c.fillStyle = '#e53935';
      c.fillRect(-78, -10, 40, 10);
      c.fillRect(38, -10, 40, 10);
      drawGlyph(c, 9, 0, 36, 36, '#ffffff', '#6ee7ff', 0.16);
      // 吸緊嘅符文
      for (const [x, y, i] of [[-40, -90, 1], [10, -110, 4], [50, -85, 7]]) drawGlyph(c, i, x, y, 22, '#8fe9ff', '#8fe9ff', 0.16);
      c.restore();
    },
  },
  runeLantern: {
    back(c) {
      const g = c.createRadialGradient(128, 136, 10, 128, 136, 110);
      g.addColorStop(0, 'rgba(255,183,77,0.8)');
      g.addColorStop(1, 'rgba(255,183,77,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 256);
    },
    front(c) {
      c.save();
      c.translate(128, 140);
      c.fillStyle = '#3e4a54';
      c.fillRect(-56, -70, 112, 16);
      c.fillRect(-56, 60, 112, 16);
      for (const x of [-56, -10, 34]) c.fillRect(x, -60, 22, 124);
      c.fillStyle = '#ffb74d';
      c.shadowColor = '#ffb74d';
      c.shadowBlur = 30;
      c.fillRect(-34, -52, 68, 108);
      c.shadowBlur = 0;
      drawGlyph(c, 4, 0, 4, 60, '#fff8e1', '#ff9100', 0.16);
      c.strokeStyle = '#3e4a54';
      c.lineWidth = 8;
      c.beginPath();
      c.arc(0, -84, 18, Math.PI, 0);
      c.stroke();
      c.restore();
    },
  },
};

// ============================================================================================
// 🧰 RUNE CHEST（chests.js 用：{ g, lid, base, glowMat, innerGlow }）
// ============================================================================================
export function buildRuneChest() {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ map: stoneTexture('#6f7a88', 31), roughness: 0.85 });
  const stoneD = new THREE.MeshStandardMaterial({ map: stoneTexture('#4a5260', 32), roughness: 0.9 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xd9773a, roughness: 0.35, metalness: 0.7 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0x6e7bff, emissive: 0x6e7bff, emissiveIntensity: 2.0, roughness: 0.3 });
  const base = new THREE.Group();
  base.position.y = 0.32;
  g.add(base);
  const mb = (p, w, h, d, m, x, y, z) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    p.add(o);
    return o;
  };
  mb(base, 1.0, 0.6, 0.7, stone, 0, 0, 0);
  for (const x of [-0.5, 0.5]) for (const z of [-0.35, 0.35]) mb(base, 0.1, 0.64, 0.1, copper, x, 0, z);
  mb(base, 1.04, 0.07, 0.74, copper, 0, -0.28, 0);
  const front = new THREE.Mesh(glyphGeometry(9, 0.36, 0.03, 0.15), glowMat);
  front.position.set(0, 0, -0.37);
  front.rotation.y = Math.PI;
  base.add(front);
  for (const s of [-1, 1]) {
    const gl = new THREE.Mesh(glyphGeometry(s > 0 ? 4 : 6, 0.26, 0.03, 0.15), glowMat);
    gl.position.set(s * 0.52, 0, 0);
    gl.rotation.y = s * Math.PI / 2;
    base.add(gl);
  }
  // 蓋（後邊做軸）
  const lid = new THREE.Group();
  lid.position.set(0, 0.62, 0.35);
  g.add(lid);
  const lidBody = new THREE.Group();
  lidBody.position.set(0, 0, -0.35);
  lid.add(lidBody);
  mb(lidBody, 1.04, 0.2, 0.74, stoneD, 0, 0.1, 0);
  mb(lidBody, 0.7, 0.14, 0.5, stone, 0, 0.27, 0);
  mb(lidBody, 1.08, 0.05, 0.1, copper, 0, 0.02, -0.34);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glowMat);
  gem.scale.y = 1.5;
  gem.position.set(0, 0.46, 0);
  lidBody.add(gem);
  const innerGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshBasicMaterial({ color: 0x8fe9ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  innerGlow.rotation.x = -Math.PI / 2;
  innerGlow.position.y = 0.61;
  g.add(innerGlow);
  return { g, lid, base, glowMat, innerGlow };
}
