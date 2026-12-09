// 🎮 Hub 小遊戲傳送門嘅樣（Issue #38，小朋友：「MAKE THE MINIGAME PORTAL LOOK BETTER」）
// 聖誕 + 機舖風：
//   - 兩層圓台（雪邊）+ 地上一圈會轉嘅霓虹光格
//   - 兩部街機做門柱（發光屏幕「PRESS E」、搖桿、掣），上面一個紅白拐杖糖拱門 + 走馬燈 + 金星
//   - 門入面：會旋轉嘅漩渦（shader）+ 兩個轉緊嘅光環 + 閃粉（Points）+ 背後光暈
//   - 拱門上 4 個圓章 = 4 個小遊戲（而家輪到嗰個會發光、彈下彈下）
//   - 頂上大屏幕（金框 + 走馬燈）：而家玩邊個、幾耐換（xmasGames.js 畫字）
// 用法（xmasGames.js）：const art = buildMiniPortal(portal, games)
//   art.front / art.back = dynamicSign（{ mesh, draw }）；art.update(dt, time, currentIdx)
// 靜態部分 mergeStatic 焊埋（每種物料 1 個 draw call）

import * as THREE from 'three';
import { dynamicSign } from './signs.js';
import { M, GLOW, add, box, rbox, cyl, sphere, glowTexture, mergeStatic, GOLD } from './winterModels.js';

const PI = Math.PI;
const CAB_X = 3.6; // 街機（門柱）中心
const BASE_Y = 0.65; // 圓台面
const ARCH_Y = 4.6; // 拱門圓心高度
const IN_R = CAB_X - 0.8; // 門窿半徑

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// 圓章：彩色漸變 + emoji
function badgeTex(emoji, c1, c2) {
  return canvasTex(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 50, 6, 64, 64, 64);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(64, 64, 62, 0, PI * 2);
    ctx.fill();
    ctx.font = '72px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 64, 70);
  });
}
// 街機屏幕
function screenTex(lines, c1) {
  return canvasTex(128, 96, (ctx, w, h) => {
    ctx.fillStyle = '#0a0f2e';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(0, y, w, 1);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = c1;
    ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
    ctx.fillText(lines[0], w / 2, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
    ctx.fillText(lines[1], w / 2, 66);
  });
}

// 漩渦 shader：螺旋紋 + 中間白光 + 邊淡出
function swirlMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform float time; varying vec2 vP;
      void main(){
        vec2 p = (vP - vec2(0.0, ${(ARCH_Y - 0.9).toFixed(2)})) / ${IN_R.toFixed(2)};
        float r = length(p);
        float a = atan(p.y, p.x);
        float sw = sin(a * 3.0 + r * 9.0 - time * 3.2);
        float sw2 = sin(a * 5.0 - r * 14.0 + time * 2.1);
        vec3 cyan = vec3(0.25, 0.9, 1.0);
        vec3 pink = vec3(1.0, 0.3, 0.85);
        vec3 gold = vec3(1.0, 0.82, 0.3);
        vec3 col = mix(cyan, pink, 0.5 + 0.5 * sw);
        col = mix(col, gold, smoothstep(0.55, 1.0, sw2) * 0.6);
        col += vec3(1.0) * smoothstep(0.55, 0.0, r) * 0.9;
        float star = pow(max(0.0, sin(a * 12.0 + time * 1.5) * sin(r * 30.0 - time * 4.0)), 18.0);
        col += star * 1.2;
        float alpha = 0.92 - smoothstep(0.75, 1.35, r) * 0.35;
        gl_FragColor = vec4(col * 1.35, alpha);
      }`,
  });
}

export function buildMiniPortal(portal, games) {
  const skip = new Set();
  const navy = M(0x13204d, { roughness: 0.6 });
  const navyL = M(0x1e3a7a, { roughness: 0.5 });
  const snow = M(0xf4f9ff, { roughness: 0.9 });
  const gold = M(GOLD, { metalness: 0.6, roughness: 0.3 });
  const red = M(0xe53935, { roughness: 0.45 });
  const white = M(0xfafafa, { roughness: 0.45 });
  const cab = M(0x3b1f6b, { roughness: 0.5 });
  const cabD = M(0x24124a, { roughness: 0.6 });
  const neonC = GLOW(0x40c4ff, 2.2);
  const neonP = GLOW(0xff4fd8, 2.2);

  // ---- 圓台（兩層 + 雪邊 + 前面梯級）----
  add(portal, cyl(4.2, 4.4, 0.35, 44), navy, 0, 0.175, 0);
  add(portal, cyl(4.25, 4.25, 0.08, 44), snow, 0, 0.38, 0, false);
  add(portal, cyl(3.7, 3.9, 0.3, 44), navyL, 0, 0.5, 0);
  add(portal, cyl(3.72, 3.72, 0.04, 44), M(0xdbeeff, { roughness: 0.3, metalness: 0.2 }), 0, 0.64, 0, false);
  add(portal, box(3.2, 0.2, 1.0), navyL, 0, 0.1, 4.5);
  const ringGlow = add(portal, new THREE.TorusGeometry(3.55, 0.07, 6, 64), GLOW(0x80d8ff, 2).clone(), 0, 0.67, 0, false); // clone：會閃，唔好郁到共用物料
  ringGlow.rotation.x = PI / 2;
  // 地上會轉嘅霓虹格（一個 mesh）
  const tiles = [];
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * PI * 2;
    const g = new THREE.BoxGeometry(0.42, 0.04, 0.16);
    g.applyMatrix4(m4.makeRotationY(-a));
    g.applyMatrix4(m4.makeTranslation(Math.cos(a) * 3.05, 0, Math.sin(a) * 3.05));
    tiles.push(g);
  }
  const runeMat = GLOW(0xff4fd8, 2.0).clone();
  const runes = add(portal, mergeBoxes(tiles), runeMat, 0, 0.67, 0, false);
  skip.add(runes);

  // ---- 兩部街機（門柱）----
  const screens = [
    screenTex(['PRESS E', 'to play!'], '#69f0ae'),
    screenTex(['PRESS R', 're-roll'], '#ffd54f'),
  ];
  for (const s of [-1, 1]) {
    const x = s * CAB_X;
    add(portal, rbox(1.6, 3.6, 1.5, 0.08), cab, x, BASE_Y + 1.8, 0);
    add(portal, box(1.66, 0.12, 1.56), gold, x, BASE_Y + 0.06, 0, false);
    add(portal, box(1.66, 0.12, 1.56), gold, x, BASE_Y + 3.6, 0, false);
    // 屏幕（向前，少少斜）
    add(portal, box(1.3, 1.1, 0.12), cabD, x, BASE_Y + 2.55, 0.74, false);
    const sc = add(portal, new THREE.PlaneGeometry(1.12, 0.84), new THREE.MeshBasicMaterial({ map: screens[s < 0 ? 0 : 1], toneMapped: false }), x, BASE_Y + 2.55, 0.81, false);
    skip.add(sc);
    // 控制台：搖桿 + 掣
    const panel = add(portal, box(1.5, 0.18, 0.7), cabD, x, BASE_Y + 1.6, 0.95);
    panel.rotation.x = 0.35;
    add(portal, cyl(0.04, 0.04, 0.32, 6), M(0x222222), x - 0.35, BASE_Y + 1.85, 0.95, false);
    add(portal, sphere(0.11, 10, 8), red, x - 0.35, BASE_Y + 2.02, 0.95, false);
    [[0.05, 0xff1744], [0.3, 0x40c4ff], [0.55, 0xffd600]].forEach(([dx, c]) => add(portal, cyl(0.08, 0.08, 0.08, 10), GLOW(c, 1.8), x + dx, BASE_Y + 1.74, 1.0, false));
    // 霓虹邊（前面兩條直 + 頂一條）
    for (const t of [-1, 1]) add(portal, box(0.08, 3.4, 0.08), s * t < 0 ? neonC : neonP, x + t * 0.8, BASE_Y + 1.8, 0.76, false);
    add(portal, box(1.62, 0.08, 0.08), neonC, x, BASE_Y + 3.45, 0.76, false);
    // 側面拐杖糖斜紋（一條條）
    for (let k = 0; k < 6; k++) {
      const st = add(portal, box(0.04, 0.22, 1.2), k % 2 ? white : red, x + s * 0.81, BASE_Y + 0.6 + k * 0.5, 0, false);
      st.rotation.x = 0.5;
    }
  }

  // ---- 拐杖糖拱門 + 走馬燈 ----
  const OUT_R = CAB_X + 0.8;
  const N = 15;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * PI;
    const a1 = ((i + 1) / N) * PI;
    const am = (a0 + a1) / 2;
    const rm = (IN_R + OUT_R) / 2;
    const seg = add(portal, box(OUT_R - IN_R, 2 * rm * Math.sin((a1 - a0) / 2) + 0.03, 1.3), i % 2 ? white : red, Math.cos(am) * rm, ARCH_Y + Math.sin(am) * rm, 0);
    seg.rotation.z = am;
  }
  for (const r of [IN_R, OUT_R]) for (const z of [0.66, -0.66]) add(portal, new THREE.TorusGeometry(r, 0.09, 6, 40, PI), gold, 0, ARCH_Y, z, false);
  // 走馬燈：沿拱門外邊，3 組輪住著
  const chase = [0, 1, 2].map((k) => GLOW([0xffd54f, 0xff5252, 0x69f0ae][k], 1.5).clone());
  const chaseGeo = [[], [], []];
  const NB = 27;
  for (let i = 0; i <= NB; i++) {
    const a = (i / NB) * PI;
    const g = new THREE.SphereGeometry(0.12, 8, 6);
    g.applyMatrix4(m4.makeTranslation(Math.cos(a) * (OUT_R - 0.35), ARCH_Y + Math.sin(a) * (OUT_R - 0.35), 0.7));
    chaseGeo[i % 3].push(g);
  }
  chaseGeo.forEach((list, k) => skip.add(add(portal, mergeBoxes(list), chase[k], 0, 0, 0, false)));
  // 金星（拱門頂）
  const star = add(portal, starGeo(0.85, 0.38, 0.25), GLOW(0xffd54f, 2.2), 0, ARCH_Y + OUT_R + 0.55, 0.2, false);
  skip.add(star);

  // ---- 4 個小遊戲圓章（拱門面）----
  const cols = [['#b3e5fc', '#0277bd'], ['#c8e6c9', '#1b5e20'], ['#ffcdd2', '#b71c1c'], ['#ffe0b2', '#e65100']];
  const badges = games.map((g, i) => {
    const a = PI * (0.84 - i * 0.227);
    const bx = Math.cos(a) * ((IN_R + OUT_R) / 2);
    const by = ARCH_Y + Math.sin(a) * ((IN_R + OUT_R) / 2);
    const grp = new THREE.Group();
    grp.position.set(bx, by, 0.75);
    portal.add(grp);
    skip.add(grp);
    const mat = new THREE.MeshBasicMaterial({ map: badgeTex(g.emoji, ...cols[i % cols.length]), toneMapped: false });
    add(grp, new THREE.CircleGeometry(0.58, 28), mat, 0, 0, 0.04, false);
    add(grp, new THREE.TorusGeometry(0.6, 0.07, 6, 28), gold, 0, 0, 0.02, false);
    return { grp, mat };
  });

  // ---- 漩渦門 ----
  const shape = new THREE.Shape();
  shape.moveTo(-IN_R, BASE_Y);
  shape.lineTo(IN_R, BASE_Y);
  shape.lineTo(IN_R, ARCH_Y);
  shape.absarc(0, ARCH_Y, IN_R, 0, PI, false);
  shape.lineTo(-IN_R, BASE_Y);
  const swirl = swirlMaterial();
  const surf = add(portal, new THREE.ShapeGeometry(shape, 24), swirl, 0, 0, 0, false);
  skip.add(surf);
  // 兩個轉緊嘅光環（疊喺漩渦前面）
  const ringMat = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const rings = [ringMat(0x80d8ff), ringMat(0xff80e0)].map((m, i) => {
    const r = add(portal, new THREE.RingGeometry(IN_R * (0.45 + i * 0.25), IN_R * (0.52 + i * 0.25), 40, 1, 0, PI * 1.4), m, 0, ARCH_Y - 0.9, 0.1 + i * 0.05, false);
    skip.add(r);
    return r;
  });
  // 背後光暈
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x7fdcff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(9, 9, 1);
  halo.position.set(0, ARCH_Y - 0.6, -0.2);
  portal.add(halo);
  skip.add(halo);
  // 閃粉：圍住道門轉 + 慢慢升
  const SPN = 60;
  const sPos = new Float32Array(SPN * 3);
  const sCol = new Float32Array(SPN * 3);
  const palette = [0xffffff, 0x80d8ff, 0xff80e0, 0xffd54f].map((c) => new THREE.Color(c));
  const sp = Array.from({ length: SPN }, (_, i) => {
    const c = palette[i % palette.length];
    sCol.set([c.r * 2, c.g * 2, c.b * 2], i * 3);
    return { a: Math.random() * PI * 2, r: 1.0 + Math.random() * 3.0, y: Math.random() * 7, v: 0.4 + Math.random() * 0.9, w: (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.6) };
  });
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
  const sparkles = new THREE.Points(sGeo, new THREE.PointsMaterial({ size: 0.28, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  sparkles.frustumCulled = false;
  portal.add(sparkles);
  skip.add(sparkles);

  // ---- 頂上大屏幕（金框 + 走馬燈）----
  const SY = ARCH_Y + OUT_R + 2.6; // 屏幕中心
  const SW = 8.0;
  const SH = 3.1;
  add(portal, rbox(SW + 0.7, SH + 0.7, 0.45, 0.1), navy, 0, SY, 0);
  add(portal, box(SW + 0.9, 0.14, 0.55), gold, 0, SY + SH / 2 + 0.36, 0, false);
  add(portal, box(SW + 0.9, 0.14, 0.55), gold, 0, SY - SH / 2 - 0.36, 0, false);
  for (const s of [-1, 1]) add(portal, box(0.14, SH + 0.86, 0.55), gold, s * (SW / 2 + 0.43), SY, 0, false);
  add(portal, box(SW + 0.8, 0.22, 0.6), snow, 0, SY + SH / 2 + 0.52, 0, false); // 頂雪
  // 支架（拱門頂 → 屏幕）
  for (const s of [-1, 1]) add(portal, box(0.22, 1.2, 0.22), gold, s * 1.8, SY - SH / 2 - 0.9, 0);
  // 屏幕邊走馬燈
  const fGeo = [[], [], []];
  let fi = 0;
  const bulbAt = (x, y) => {
    for (const z of [0.25, -0.25]) {
      const g = new THREE.SphereGeometry(0.1, 8, 6);
      g.applyMatrix4(m4.makeTranslation(x, y, z));
      fGeo[fi % 3].push(g);
    }
    fi++;
  };
  for (let i = 0; i <= 20; i++) bulbAt(-SW / 2 - 0.2 + ((SW + 0.4) * i) / 20, SY + SH / 2 + 0.22);
  for (let i = 1; i <= 7; i++) bulbAt(SW / 2 + 0.2, SY + SH / 2 + 0.22 - ((SH + 0.44) * i) / 8);
  for (let i = 0; i <= 20; i++) bulbAt(SW / 2 + 0.2 - ((SW + 0.4) * i) / 20, SY - SH / 2 - 0.22);
  for (let i = 1; i <= 7; i++) bulbAt(-SW / 2 - 0.2, SY - SH / 2 - 0.22 + ((SH + 0.44) * i) / 8);
  fGeo.forEach((list, k) => skip.add(add(portal, mergeBoxes(list), chase[k], 0, 0, 0, false)));
  const front = dynamicSign(SW, SH);
  front.mesh.position.set(0, SY, 0.24);
  portal.add(front.mesh);
  skip.add(front.mesh);
  const back = dynamicSign(SW, SH);
  back.mesh.position.set(0, SY, -0.24);
  back.mesh.rotation.y = PI;
  portal.add(back.mesh);
  skip.add(back.mesh);
  // 屏幕頂兩粒霓虹星
  const tinyStars = [-1, 1].map((s) => {
    const m = add(portal, starGeo(0.4, 0.18, 0.15), GLOW(s < 0 ? 0x40c4ff : 0xff4fd8, 2.2), s * (SW / 2 + 0.1), SY + SH / 2 + 0.75, 0, false);
    skip.add(m);
    return m;
  });

  mergeStatic(portal, skip);

  const tmp = new THREE.Color();
  return {
    front,
    back,
    update(dt, time, cur) {
      swirl.uniforms.time.value = time;
      rings[0].rotation.z = time * 1.4;
      rings[1].rotation.z = -time * 0.9;
      runes.rotation.y = time * 0.35;
      runeMat.emissiveIntensity = 1.6 + Math.sin(time * 3) * 0.6;
      ringGlow.material.emissiveIntensity = 1.4 + Math.sin(time * 3) * 0.5;
      halo.material.opacity = 0.45 + Math.sin(time * 2.2) * 0.15;
      star.rotation.y = time * 1.2;
      tinyStars.forEach((m, i) => (m.rotation.y = -time * (1.5 + i * 0.4)));
      const step = Math.floor(time * 6) % 3;
      chase.forEach((m, k) => (m.emissiveIntensity = k === step ? 2.8 : 0.35));
      badges.forEach((b, i) => {
        const on = i === cur;
        const k = on ? 1.22 + Math.sin(time * 5) * 0.08 : 0.92;
        b.grp.scale.setScalar(b.grp.scale.x + (k - b.grp.scale.x) * Math.min(1, dt * 8));
        b.mat.color.copy(tmp.setScalar(on ? 1.25 : 0.45));
      });
      for (let i = 0; i < SPN; i++) {
        const p = sp[i];
        p.a += p.w * dt;
        p.y += p.v * dt;
        if (p.y > 8.5) p.y = 0.7;
        sPos[i * 3] = Math.cos(p.a) * p.r;
        sPos[i * 3 + 1] = p.y;
        sPos[i * 3 + 2] = Math.sin(p.a) * p.r * 0.35 + 0.4;
      }
      sGeo.attributes.position.needsUpdate = true;
    },
  };
}

function mergeBoxes(list) {
  const pos = [];
  const nor = [];
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}
function starGeo(r1, r2, depth) {
  const s = new THREE.Shape();
  for (let i = 0; i <= 10; i++) {
    const a = PI / 2 + (i * PI) / 5;
    const r = i % 2 ? r2 : r1;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.4, bevelSize: r2 * 0.25, bevelSegments: 1 });
  g.center();
  return g;
}
