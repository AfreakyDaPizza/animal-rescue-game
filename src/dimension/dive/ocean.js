// 🌊 冰下海底 2D 版（Issue #38：小朋友「make it 2d for the fishing」）—— 淨係美術 + 地形 + 撞牆，玩法喺 dive.js
// 側面睇（好似 2D 潛水遊戲）：玩家喺 z = 0 呢塊「玩嘅平面」上下左右游；鏡頭喺 +z 望入去（透視鏡頭 → 後面嘅層自動有 parallax）。
//
// 喺 Dimension 個 scene 入面，擺喺好遠（shape.js OCEAN，x +1000）→ 村／Lab 喺鏡頭 far 之外，唔使畫。
// 座標：本地座標（group.position = OCEAN）。潛水洞喺 (0, 0)，冰面 y = 0，越 -y 越深，向 +x 游 = 越去越深：
//   x -60 → 30    🫧 Icy Shallows（沙 + 海草 + 拐杖糖珊瑚，海底 -19）
//   x 30 → 100    🍬 Candy Reef（斜落去 -43：沉船、沉咗嘅聖誕樹）
//   x 100 → 150   ❄️ Frozen Trench（懸崖跌落 -77，兩條石柱）
//   x 150 → 200   🌑 The Abyss（-118，好黑）：盡頭一大嚿石 + 巨型冰柱，紅光裂縫後面係 🛷 沉咗嘅雪橇 + 🗝️ 秘密鑰匙
// 層（由後到前）：背景水色（跟鏡頭，shader）→ 遠山剪影 2 層（z -60 / -100）→ 後面山坡 + 海草林（z -4 → -40）
//   → 玩嘅平面（z 0：禮物、拐杖糖、氣泡泉、寵物、潛水員）→ 前景深色海草（z +6）。地形前面有一個「切面」（z +4.5）好似 2D 遊戲。
//
// ⚡ 手機：靜態嘢全部合併（kit.js createBuilder，每種物料 1 個 draw call）；海草 / 禮物 / 拐杖糖 / 水母 / 魚群用 InstancedMesh；
//   泡泡 + 海雪 + 潛水員呼吸泡 = 1 個 Points；冇新燈（dive.js 借 dimension.js 原有 3 盞 PointLight）、冇影。
//
// const o = buildOcean(scene, { mobile })
//   o.group、o.floorY(x)、o.rects（[{ x0, x1, y0, y1 }] 實心石）、o.bounds（{ xMin, xMax }）
//   o.presents（[{ x, y, open }]）、o.openPresent(i)、o.pickups（[{ x, y, got }]）、o.takePickup(i)、o.vents（[{ x, y, r, top }]）
//   o.cave = { x0, x1, y0, y1, crackX, crackY, chest }、o.inCave(x, y)、o.key = { x, y, obj }、o.hideKey(on)
//   o.puff(x, y)（潛水員呼吸泡）、o.waterColor(y, out)（背景 / 霧色）、o.reset()、o.update(dt, time, cam, diver, deep)

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createBuilder, rng, dotTexture } from '../kit.js';

const PI = Math.PI;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sm = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = (v, m) => ((v % m) + m) % m;

export const HOLE_R = 2.4;
export const OCEAN_BOUNDS = { xMin: -56, xMax: 200 };
export const PLAY_Z = 0;
const FRONT_Z = 4.5; // 地形切面
const CEIL = -1.2; // 冰底

// ---------- 🏔️ 海底輪廓（x → y），兩點之間 smoothstep（一級級好似梯田）----------
const PTS = [
  [-80, 6], [-62, 2], [-55, -9], [-49, -17.5], [-30, -19], [-12, -18.2], [8, -19.5], [26, -20], [36, -26], [48, -41], [62, -43.5],
  [80, -42], [92, -44], [100, -56], [106, -75], [120, -77], [134, -76], [144, -80], [150, -98], [156, -116], [170, -118], [198, -118],
  [203, -86], [212, 6], [230, 6],
];
function baseFloor(x) {
  if (x <= PTS[0][0]) return PTS[0][1];
  for (let i = 0; i < PTS.length - 1; i++) {
    const [x0, y0] = PTS[i];
    const [x1, y1] = PTS[i + 1];
    if (x < x1) return lerp(y0, y1, sm(x0, x1, x));
  }
  return PTS[PTS.length - 1][1];
}
const bumps = (x) => (0.7 * Math.sin(x * 0.37 + 1.1) * Math.sin(x * 0.13) + 0.35 * Math.sin(x * 1.1)) * (x > 158 && x < 200 ? 0.12 : 1);
export function floorY(x) {
  return Math.min(baseFloor(x) + bumps(x), -1.25);
}
// 地形（有 z）：前面 = floorY，後面慢慢升做山坡
function hAt(x, z) {
  const f = floorY(x);
  const b = sm(-6, -42, z);
  // 後面山坡：淺水矮啲（唔好遮住成個畫面），深水高啲
  const hill = (2.5 + 5 * (0.5 + 0.5 * Math.sin(x * 0.061 + 0.7))) * (0.7 + 0.3 * Math.sin(x * 0.017 + 2)) * (0.6 + 1.4 * sm(-20, -90, f));
  const n = Math.sin(x * 0.31 + z * 0.47) * Math.cos(z * 0.21 - x * 0.11);
  return Math.min(f + b * hill + n * (0.25 + b * 1.3), -1.3);
}

// 🌊 水色（背景 + 霧）：y = 深度（負數）
const WC = [
  [0, new THREE.Color(0.2, 0.62, 0.72)],
  [-22, new THREE.Color(0.07, 0.38, 0.52)],
  [-45, new THREE.Color(0.03, 0.19, 0.33)],
  [-80, new THREE.Color(0.012, 0.07, 0.15)],
  [-118, new THREE.Color(0.004, 0.018, 0.045)],
];
function waterColor(y, out) {
  if (y >= WC[0][0]) return out.copy(WC[0][1]);
  for (let i = 0; i < WC.length - 1; i++) {
    if (y >= WC[i + 1][0]) return out.copy(WC[i][1]).lerp(WC[i + 1][1], (WC[i][0] - y) / (WC[i][0] - WC[i + 1][0]));
  }
  return out.copy(WC[WC.length - 1][1]);
}

// ---------- 細工具 ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// 冰：淺藍 + 裂紋 + 光斑
function iceTexture() {
  const r = rng(808);
  return canvasTex(256, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#c8f4ff');
    g.addColorStop(1, '#9ee3fb');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.25})`;
      ctx.beginPath();
      ctx.ellipse(r() * w, r() * h, 8 + r() * 30, 5 + r() * 16, r() * PI, 0, PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(70,150,190,0.55)';
    for (let i = 0; i < 18; i++) {
      ctx.lineWidth = 1 + r() * 2;
      ctx.beginPath();
      let x = r() * w;
      let y = r() * h;
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (r() - 0.5) * 70;
        y += (r() - 0.5) * 70;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  });
}

// 🌿 搖嚟搖去（海草）：vertex shader 按高度推 → 一個 uniform 搞掂
const swayTime = { value: 0 };
function addSway(mat, k = 0.022) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSwayT = swayTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uSwayT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          float hh = max(position.y, 0.0);
          #ifdef USE_INSTANCING
            vec4 ip = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          #else
            vec4 ip = vec4(0.0);
          #endif
          float ph = uSwayT * 1.15 + ip.x * 0.31 + ip.z * 0.23;
          transformed.x += sin(ph) * ${k.toFixed(4)} * hh * hh;
          transformed.z += cos(ph * 0.83 + 1.7) * ${(k * 0.5).toFixed(4)} * hh * hh;
        }`);
  };
  mat.customProgramCacheKey = () => `sway2d${k}`;
  return mat;
}

// 幾何 + 頂點色（俾 InstancedMesh 用）
function colored(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const c = new THREE.Color();
  if (Array.isArray(color)) for (let i = 0; i < n; i++) arr.set(color, i * 3);
  else {
    c.setHex(color);
    for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}
const bxg = (w, h, d, x, y, z, color, { rx = 0, ry = 0, rz = 0 } = {}) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.rotateZ(rz);
  g.rotateX(rx);
  g.rotateY(ry);
  g.translate(x, y, z);
  return colored(g, color);
};

export function buildOcean(scene, { mobile = false } = {}) {
  const group = new THREE.Group();
  group.name = 'krampusOcean2D';
  group.visible = false;
  scene.add(group);
  const r = rng(2412);
  const B = createBuilder();
  const rects = [];
  const _c = new THREE.Color();

  // ================= 🌌 背景水色（一大塊板，跟住鏡頭 x/y；按世界高度變色 + 斜光）=================
  const backMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uCamY: { value: 0 } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uCamY; varying vec3 vW;
      vec3 water(float y) {
        vec3 c0 = vec3(0.2, 0.62, 0.72), c1 = vec3(0.07, 0.38, 0.52), c2 = vec3(0.03, 0.19, 0.33), c3 = vec3(0.012, 0.07, 0.15), c4 = vec3(0.004, 0.018, 0.045);
        float d = -y;
        vec3 c = mix(c0, c1, smoothstep(0.0, 22.0, d));
        c = mix(c, c2, smoothstep(22.0, 45.0, d));
        c = mix(c, c3, smoothstep(45.0, 80.0, d));
        c = mix(c, c4, smoothstep(80.0, 118.0, d));
        return c;
      }
      void main() {
        // 背景板好遠（透視放大咗 ~7 倍）→ 換返做鏡頭附近嘅深度
        float y = uCamY + (vW.y - uCamY) / 7.0;
        vec3 col;
        if (vW.y > 0.0) {
          // ☀️ 冰面上面嘅天（淨係喺洞口附近見到）
          col = mix(vec3(0.85, 0.95, 1.0), vec3(0.55, 0.8, 1.0), clamp(y / 60.0, 0.0, 1.0));
        } else {
          col = water(y);
          // 斜斜嘅光（越深越淡）
          float rx = vW.x * 0.018 + y * 0.006 + sin(vW.x * 0.004 + uTime * 0.12) * 2.0;
          float ray = pow(max(0.0, sin(rx * 6.2831)), 14.0) + 0.6 * pow(max(0.0, sin(rx * 4.1 + 1.7)), 18.0);
          col += vec3(0.35, 0.8, 0.95) * ray * 0.16 * smoothstep(-60.0, -2.0, y) * (0.7 + 0.3 * sin(uTime * 0.6 + vW.x * 0.01));
          // 頂近冰面：光紋
          float s = sin(vW.x * 0.09 + uTime * 0.9) * sin(vW.x * 0.05 - uTime * 0.6 + y * 0.03);
          col += vec3(0.5, 0.9, 1.0) * pow(max(0.0, s), 4.0) * smoothstep(-20.0, -1.0, y) * 0.12;
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
    depthWrite: false,
    fog: false,
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(900, 700), backMat);
  back.position.set(0, 0, -140);
  back.renderOrder = -10;
  back.frustumCulled = false;
  group.add(back);

  // ================= ⛰️ 遠山剪影（2 層，顏色每格跟水色 → 好似隔住水望）=================
  const silMats = [];
  const silhouette = (z, seed, lift, amp, spires, k) => {
    const rr = rng(seed);
    const shape = new THREE.Shape();
    const x0 = -220;
    const x1 = 360;
    shape.moveTo(x0, -260);
    let x = x0;
    while (x <= x1) {
      let y = baseFloor(Math.min(212, Math.max(-62, x))) * 0.9 + lift + amp * (0.5 + 0.5 * Math.sin(x * 0.031 + seed)) * (0.6 + 0.4 * Math.sin(x * 0.011 + seed * 2));
      if (rr() < spires) {
        // 尖柱（冰柱 / 石柱）
        const h = 8 + rr() * 26;
        shape.lineTo(x, Math.min(-3, y));
        shape.lineTo(x + 1.2, Math.min(-3, y + h));
        shape.lineTo(x + 2.6, Math.min(-3, y + h * 0.9));
        shape.lineTo(x + 3.8, Math.min(-3, y));
        x += 4;
        continue;
      }
      y += (rr() - 0.5) * 3;
      shape.lineTo(x, Math.min(-3, y));
      x += 3 + rr() * 4;
    }
    shape.lineTo(x1, -260);
    shape.lineTo(x0, -260);
    const mat = new THREE.MeshBasicMaterial({ color: 0x0a2030, fog: false, depthWrite: true });
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat);
    m.position.z = z;
    m.renderOrder = -9;
    m.frustumCulled = false;
    group.add(m);
    silMats.push([mat, k]);
  };
  silhouette(-100, 7, 10, 22, 0.12, 0.74);
  silhouette(-62, 19, 4, 14, 0.2, 0.5);

  // ================= 🏔️ 海底（高度圖：前面 = 玩嘅地面，後面升做山坡；頂點色，方塊感 flatShading）=================
  const floorMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 });
  const causticT = { value: 0 };
  floorMat.onBeforeCompile = (shader) => {
    shader.uniforms.uCT = causticT;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvCW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCW; uniform float uCT;')
      .replace('#include <fog_fragment>', `{
          // ✨ 海底光紋（淺水先有）
          vec2 q = vCW.xz * 0.32;
          float c1 = sin(q.x * 1.7 + uCT * 1.1 + sin(q.y * 1.3 + uCT * 0.7)) * sin(q.y * 1.5 - uCT * 0.9 + sin(q.x * 1.1 - uCT * 0.5));
          float k = pow(max(0.0, c1), 4.0) * 1.6;
          float shallow = smoothstep(-60.0, -14.0, vCW.y) * smoothstep(0.2, 0.6, normal.y);
          gl_FragColor.rgb += vec3(0.35, 0.85, 1.0) * k * shallow * 0.4;
        }
        #include <fog_fragment>`);
  };
  floorMat.customProgramCacheKey = () => 'kdCaustic2d';
  {
    const STEP = mobile ? 1.6 : 1.0;
    const X0 = -82;
    const X1 = 216;
    const ZS = [FRONT_Z, 3, 1.5, 0, -1.5, -3, -5, -8, -11, -15, -20, -26, -33, -44];
    const nx = Math.ceil((X1 - X0) / STEP);
    const pos = [];
    const v = (x, z) => [x, hAt(x, z), z];
    for (let i = 0; i < nx; i++) {
      const xa = X0 + i * STEP;
      const xb = xa + STEP;
      for (let j = 0; j < ZS.length - 1; j++) {
        const za = ZS[j];
        const zb = ZS[j + 1];
        const a = v(xa, za);
        const b = v(xb, za);
        const c = v(xb, zb);
        const d = v(xa, zb);
        pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
    }
    // 前面切面（z = FRONT_Z）：由地面一直落到好深
    const rows = [0, -0.7, -3.5, -12, null];
    const skirt = [];
    const skirtCol = [];
    for (let i = 0; i < nx; i++) {
      const xa = X0 + i * STEP;
      const xb = xa + STEP;
      const ha = hAt(xa, FRONT_Z);
      const hb = hAt(xb, FRONT_Z);
      for (let k = 0; k < rows.length - 1; k++) {
        const ya0 = ha + rows[k];
        const yb0 = hb + rows[k];
        const ya1 = rows[k + 1] == null ? -170 : ha + rows[k + 1];
        const yb1 = rows[k + 1] == null ? -170 : hb + rows[k + 1];
        skirt.push(xa, ya0, FRONT_Z, xa, ya1, FRONT_Z, xb, yb1, FRONT_Z, xa, ya0, FRONT_Z, xb, yb1, FRONT_Z, xb, yb0, FRONT_Z);
        const top = k;
        for (const [xx, yy, isTop] of [[xa, ya0, 1], [xa, ya1, 0], [xb, yb1, 0], [xa, ya0, 1], [xb, yb1, 0], [xb, yb0, 1]]) {
          const lvl = isTop ? top : top + 1;
          skirtColor(xx, yy, lvl, _c);
          skirtCol.push(_c.r, _c.g, _c.b);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const p = geo.attributes.position;
    const n = geo.attributes.normal;
    const col = new Float32Array(p.count * 3);
    for (let t = 0; t < p.count; t += 3) {
      const x = (p.getX(t) + p.getX(t + 1) + p.getX(t + 2)) / 3;
      const y = (p.getY(t) + p.getY(t + 1) + p.getY(t + 2)) / 3;
      const ny = (n.getY(t) + n.getY(t + 1) + n.getY(t + 2)) / 3;
      surfColor(x, y, ny, r, _c);
      for (let k = 0; k < 3; k++) _c.toArray(col, (t + k) * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(skirt, 3));
    sg.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(skirt.length).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
    sg.setAttribute('color', new THREE.Float32BufferAttribute(skirtCol, 3));
    const floor = new THREE.Mesh(mergeGeometries([geo, sg]), floorMat);
    floor.matrixAutoUpdate = false;
    floor.frustumCulled = false;
    group.add(floor);
  }
  // 切面上面一嚿嚿半埋嘅石（好似泥入面嘅石）
  for (let i = 0; i < (mobile ? 70 : 120); i++) {
    const x = r.range(-60, 204);
    const top = hAt(x, FRONT_Z);
    const y = top - 1.2 - r() * 9;
    const s = 0.4 + r() * 1.1;
    const deep = sm(-20, -110, y);
    B.geo('paint', new THREE.DodecahedronGeometry(s, 0), x, y, FRONT_Z - s * 0.4, _c.setHex(0x6d7f95).lerp(new THREE.Color(0x141a2a), deep).getHex(), { sy: 0.7, ry: r() * PI });
  }

  // ================= 🧊 冰面（厚厚一塊，有洞）+ 上面嘅雪 + 碼頭 =================
  const iceMat = new THREE.MeshStandardMaterial({ map: iceTexture(), color: 0xbfefff, emissive: 0x1d4c66, roughness: 0.25, metalness: 0.05 });
  iceMat.map.repeat.set(1, 1);
  const iceGeos = [];
  const iceBox = (x0, x1, z0, z1) => {
    const g = new THREE.BoxGeometry(x1 - x0, -CEIL, z1 - z0);
    // UV 跟世界米數（14 米一格）
    const pp = g.attributes.position;
    const nn = g.attributes.normal;
    const uv = g.attributes.uv;
    for (let i = 0; i < pp.count; i++) {
      const X = pp.getX(i) + (x0 + x1) / 2;
      const Y = pp.getY(i) + CEIL / 2;
      const Z = pp.getZ(i) + (z0 + z1) / 2;
      const ay = Math.abs(nn.getY(i));
      uv.setXY(i, X / 14, (ay > 0.5 ? Z : Y * 3) / 14);
    }
    g.translate((x0 + x1) / 2, CEIL / 2, (z0 + z1) / 2);
    iceGeos.push(g);
  };
  iceBox(-120, -HOLE_R, -6, 5.5);
  iceBox(HOLE_R, 260, -6, 5.5);
  iceBox(-120, 260, -150, -6);
  const ice = new THREE.Mesh(mergeGeometries(iceGeos), iceMat);
  ice.matrixAutoUpdate = false;
  group.add(ice);
  // 雪（冰面上）
  B.box('snow', -120, -HOLE_R - 0.3, 0, 0.55, -150, 5.5, 0xffffff);
  B.box('snow', HOLE_R + 0.3, 260, 0, 0.55, -150, 5.5, 0xffffff);
  // 洞口冰邊
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1;
    const s = 0.5 + r() * 0.5;
    B.geo('ice', new THREE.DodecahedronGeometry(s, 0), side * (HOLE_R + 0.2 + r() * 0.6), 0.25 - r() * 0.6, r.range(-5, 5), 0xe6f9ff, { sy: 0.6 });
  }
  // 冰柱（冰底吊落嚟）：前面一排（玩嘅平面附近）+ 後面
  for (let i = 0; i < (mobile ? 70 : 120); i++) {
    const x = r.range(-60, 210);
    if (Math.abs(x) < HOLE_R + 1) continue;
    const z = r() < 0.6 ? r.range(-3, 5) : r.range(-30, -4);
    const len = 0.5 + r() * (z > -3 ? 2.2 : 3.2);
    B.geo('ice', new THREE.ConeGeometry(0.2 + r() * 0.3, len, 5), x, CEIL - len / 2 + 0.05, z, 0xd6f4ff, { rx: PI });
  }
  // 🪵 Rud 個碼頭（喺冰面上，洞口隔籬）+ 雪松（遠啲）
  B.box('wood', HOLE_R + 0.6, 18, 0.55, 0.95, -1.6, 1.6, 0x8d6e63);
  for (const x of [5, 9, 13, 17]) for (const z of [-1.3, 1.3]) B.box('wood', x - 0.18, x + 0.18, 0.55, 1.9, z - 0.18, z + 0.18, 0x6d4c41);
  B.geo('glow', new THREE.SphereGeometry(0.22, 8, 6), 3.6, 2.2, 1.3, [2.6, 2.0, 0.6]); // 碼頭盞燈
  B.box('wood', 3.5, 3.7, 0.55, 2.0, 1.2, 1.4, 0x5d4037);
  for (let i = 0; i < 26; i++) {
    const x = r.range(-70, 120);
    if (Math.abs(x) < 22) continue;
    const z = r.range(-60, -14);
    const s = 1.4 + r() * 1.6;
    B.box('wood', x - 0.2 * s, x + 0.2 * s, 0.4, 0.4 + 1.2 * s, z - 0.2 * s, z + 0.2 * s, 0x5d4037);
    for (let k = 0; k < 3; k++) B.geo('paint', new THREE.ConeGeometry((1.5 - k * 0.38) * s, 1.6 * s, 7), x, 0.4 + (1.6 + k * 1.05) * s, z, k === 2 ? 0xeaf6ff : 0x2f6b4f);
  }

  // ================= ☀️ 光柱（由冰洞 / 冰面裂縫射落嚟，面向鏡頭）=================
  let shafts;
  {
    const list = [];
    const shaft = (x, z, len, w0, w1, tilt, seed) => {
      const g = new THREE.PlaneGeometry(1, 1, 1, 1);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const top = p.getY(i) > 0;
        p.setX(i, p.getX(i) * (top ? w0 : w1));
        p.setY(i, top ? 0 : -len);
      }
      g.rotateZ(tilt);
      g.translate(x, CEIL + 0.1, z);
      g.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(p.count).fill(seed), 1));
      list.push(g);
    };
    shaft(0, -0.6, 40, 5.2, 14, 0.06, 0.3); // 洞口大光柱
    shaft(0.4, -2.5, 30, 2.6, 7, -0.08, 1.7);
    for (let i = 0; i < (mobile ? 10 : 16); i++) shaft(r.range(-50, 110), r.range(-24, -3), 22 + r() * 24, 1.0 + r() * 1.8, 4 + r() * 6, -0.25 + (r() - 0.5) * 0.15, r() * 6);
    const geo = mergeGeometries(list);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uK: { value: 1 } },
      vertexShader: 'attribute float seed; varying vec2 vUv; varying float vSeed; void main(){ vUv = uv; vSeed = seed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `uniform float uTime; uniform float uK; varying vec2 vUv; varying float vSeed;
        void main() {
          float edge = sin(vUv.x * 3.14159);
          float fall = pow(vUv.y, 1.6);
          float sh = 0.6 + 0.4 * sin(uTime * 0.7 + vSeed * 5.0 + vUv.x * 6.0 - vUv.y * 2.0);
          float a = edge * edge * fall * sh * uK;
          gl_FragColor = vec4(vec3(0.5, 0.92, 1.0) * a * 0.34, 1.0);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false,
    });
    shafts = new THREE.Mesh(geo, mat);
    shafts.frustumCulled = false;
    shafts.renderOrder = 5;
    group.add(shafts);
  }

  // 🛷 秘密洞（The Abyss 盡頭）：一大嚿石 + 左邊一條紅光裂縫
  const CAVE = { x0: 177, x1: 198.5, y0: -118.5, y1: -106, crackX: 174.5, crackY: -114.1 };
  rects.push(
    { x0: 172, x1: 206, y0: -106, y1: -84 }, // 頂
    { x0: 172, x1: 177, y0: -130, y1: -115.2 }, // 左下
    { x0: 172, x1: 177, y0: -113.0, y1: -106 }, // 左上（中間 = 裂縫 2.2 米）
    { x0: 198.5, x1: 206, y0: -130, y1: -106 }, // 右
  );
  const inCave = (x, y) => x > CAVE.x0 && x < CAVE.x1 && y > CAVE.y0 && y < CAVE.y1;
  const clear = (x, pad = 2) => Math.abs(x) > 6 && (x < 170 - pad || x > 207);

  // ================= 🪨 石 =================
  const rockCol = (y) => _c.setHex(0x7d90a6).lerp(new THREE.Color(0x232e45), sm(-16, -110, y)).getHex();
  const addRock = (x, z, s, snow = false) => {
    const y = hAt(x, z) + s * 0.35;
    B.geo('paint', new THREE.DodecahedronGeometry(s, 0), x, y, z, rockCol(y), { ry: r() * PI, sy: 0.6 + r() * 0.5, rx: r() * 0.4 });
    if (snow) B.geo('snow', new THREE.DodecahedronGeometry(s * 0.7, 0), x, y + s * 0.35, z, 0xffffff, { sy: 0.35 });
  };
  for (let i = 0; i < (mobile ? 110 : 180); i++) {
    const x = r.range(-58, 206);
    const z = r() < 0.3 ? r.range(-2, 3.5) : r.range(-34, -5);
    if (!clear(x, 1) && z > -9) continue;
    addRock(x, z, 0.4 + r() * (z < -10 ? 3.0 : 0.8), x < 40 && r() < 0.3);
  }

  // ================= 🍬 拐杖糖珊瑚 / ❄️ 冰晶珊瑚 / 🎄 聖誕波 / 🌸 腦珊瑚 / ⭐ 海星 =================
  const RED = 0xff2a3a;
  const WHITE = 0xfff4f4;
  const GREEN = 0x1fbf5a;
  const cane = (x, y, z, h, ry, s, cols = [RED, WHITE]) => {
    const seg = 0.3 * s;
    let i = 0;
    const ca = Math.cos(ry);
    const sa = Math.sin(ry);
    for (let t = 0; t < h; t += seg, i++) B.geo('paint', new THREE.BoxGeometry(0.26 * s, seg, 0.26 * s), x, y + t + seg / 2, z, cols[i % 2], { ry });
    const R = 0.42 * s;
    for (let k = 1; k <= 6; k++, i++) {
      const a = (k / 6) * PI;
      const u = R - R * Math.cos(a);
      const v = R * Math.sin(a);
      B.geo('paint', new THREE.BoxGeometry(0.26 * s, 0.26 * s, 0.26 * s), x + ca * u, y + h + v, z - sa * u, cols[i % 2], { ry, rz: a });
    }
  };
  const candyCoral = (x, z, s = 1) => {
    const y = hAt(x, z) - 0.2;
    const n = 2 + Math.floor(r() * 3);
    // ry 揀側面（等鏡頭見到個鈎）
    for (let i = 0; i < n; i++) cane(x + r.range(-0.9, 0.9) * s, y, z + r.range(-0.6, 0.6) * s, (1.2 + r() * 2.4) * s, r() < 0.5 ? 0 : PI, s, r() < 0.25 ? [GREEN, WHITE] : [RED, WHITE]);
  };
  const crystalCoral = (x, z, s = 1, glowCol = [0.5, 1.9, 2.6]) => {
    const y = hAt(x, z) - 0.2;
    const n = 3 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const len = (1 + r() * 2.6) * s;
      const tz = (r() - 0.5) * 1.0;
      const ox = x + r.range(-0.6, 0.6) * s;
      B.geo('ice', new THREE.CylinderGeometry(0.08 * s, 0.32 * s, len, 6), ox - Math.sin(tz) * len * 0.5, y + len / 2, z, 0xbfeeff, { rz: tz });
      if (r() < 0.7) B.geo('glow', new THREE.OctahedronGeometry(0.17 * s, 0), ox - Math.sin(tz) * len, y + len * Math.cos(tz), z, glowCol);
    }
  };
  const ORN = [[2.4, 0.3, 0.35], [0.35, 2.2, 0.6], [2.5, 1.9, 0.4], [0.5, 1.2, 2.6], [2.1, 0.4, 2.2]];
  const ornament = (x, z, s = 0.35) => B.geo('glow', new THREE.IcosahedronGeometry(s, 1), x, hAt(x, z) + s * 0.4, z, r.pick(ORN).map((v) => v * 0.6));
  const blob = (x, z, s) => B.geo('paint', new THREE.IcosahedronGeometry(s, 1), x, hAt(x, z) + s * 0.3, z, r.pick([0xe53950, 0x2fae66, 0xf06292, 0xffb74d]), { sy: 0.7 });
  const star = (x, z) => {
    const y = hAt(x, z) + 0.1;
    const c = r.pick([0xffc23c, 0xff7043, 0xff4d6d]);
    // 海星企起（等側面見到）：貼住切面前面
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * PI * 2 + PI / 2;
      B.geo('paint', new THREE.BoxGeometry(0.5, 0.16, 0.1), x + Math.cos(a) * 0.22, y + 0.35 + Math.sin(a) * 0.22, z, c, { rz: a });
    }
  };
  const zPlay = () => (r() < 0.45 ? r.range(-3, 1.2) : r.range(-14, -3)); // 前面少啲（唔好遮住寵物）
  for (let i = 0; i < (mobile ? 36 : 56); i++) {
    const x = r.range(-48, 98);
    if (!clear(x)) continue;
    candyCoral(x, zPlay(), 0.8 + r() * 0.8);
  }
  for (let i = 0; i < (mobile ? 46 : 74); i++) {
    const x = r.range(-48, 204);
    if (!clear(x, 1)) continue;
    crystalCoral(x, zPlay(), 0.7 + r() * (x > 100 ? 1.4 : 0.9), x > 148 ? [1.3, 0.6, 2.6] : [0.5, 1.9, 2.6]);
  }
  for (let i = 0; i < (mobile ? 50 : 80); i++) {
    const x = r.range(-50, 104);
    if (!clear(x, 1)) continue;
    const z = r() < 0.3 ? r.range(2.5, 4.2) : zPlay();
    if (r() < 0.4) ornament(x, z, 0.2 + r() * 0.3);
    else if (r() < 0.6) blob(x, z, 0.4 + r() * 0.8);
    else star(x, z);
  }
  // ✨ 深海發光管蟲（Trench + Abyss 好黑，靠佢哋發光）
  const TUBE = [[0.4, 2.2, 2.6], [1.6, 0.5, 2.6], [0.5, 2.6, 1.4], [2.6, 0.6, 1.6]];
  for (let i = 0; i < (mobile ? 46 : 80); i++) {
    const x = r.range(100, 200);
    if (!clear(x, 1)) continue;
    const z = zPlay();
    const y = hAt(x, z) - 0.1;
    const c = r.pick(TUBE);
    const n = 3 + Math.floor(r() * 5);
    for (let k = 0; k < n; k++) {
      const ox = x + r.range(-0.8, 0.8);
      const oz = z + r.range(-0.5, 0.5);
      const h = 0.5 + r() * 1.8;
      B.geo('paint', new THREE.CylinderGeometry(0.07, 0.1, h, 5), ox, y + h / 2, oz, 0x2a3550);
      B.geo('glow', new THREE.SphereGeometry(0.14, 6, 4), ox, y + h + 0.05, oz, c);
    }
  }

  // ================= 🗿 Trench 兩條石柱（撞得到）=================
  for (const [cx, top, w] of [[118, -60, 4.2], [134, -66, 3.6]]) {
    const y0 = floorY(cx) - 2;
    rects.push({ x0: cx - w / 2, x1: cx + w / 2, y0: y0 - 10, y1: top });
    let y = y0;
    let k = 0;
    while (y < top) {
      const h = Math.min(top - y, 2.4 + r() * 1.6);
      const ww = w * (1 - k * 0.04) + (r() - 0.5) * 0.5;
      B.box('paint', cx - ww / 2 + (r() - 0.5) * 0.4, cx + ww / 2 + (r() - 0.5) * 0.4, y, y + h, -2.6, 2.6, rockCol(y));
      y += h;
      k++;
    }
    // 頂：雪 + 冰晶
    B.box('snow', cx - w / 2 - 0.2, cx + w / 2 + 0.2, top, top + 0.35, -2.8, 2.8, 0xeaf6ff);
    for (let i = 0; i < 4; i++) B.geo('ice', new THREE.ConeGeometry(0.4, 1.6 + r() * 1.6, 5), cx + r.range(-1.4, 1.4), top + 1, r.range(-1.6, 1.6), 0xbfeeff, { rz: (r() - 0.5) * 0.5 });
    B.geo('glow', new THREE.OctahedronGeometry(0.3, 0), cx, top + 2.4, 0, [0.6, 1.8, 2.6]);
  }

  // ================= 🚢 沉船（Candy Reef，側面睇）=================
  {
    const sx = 72;
    const sz = -10;
    const y = hAt(sx, sz) - 1.2;
    const tilt = 0.1;
    const rot = (dx, dy) => [sx + dx * Math.cos(tilt) - dy * Math.sin(tilt), y + dx * Math.sin(tilt) + dy * Math.cos(tilt)];
    for (let i = 0; i < 12; i++) {
      const dx = -8 + i * 1.45;
      const lift = Math.abs(i - 5.5) > 4 ? 0.8 : 0;
      for (let k = 0; k < 3; k++) {
        const [px, py] = rot(dx, 0.7 + lift + k * 1.0);
        B.geo('wood', new THREE.BoxGeometry(1.4, 0.95, 4.2 - k * 0.3), px, py, sz, (i + k) % 3 === 1 ? 0x6b4a33 : 0x8a6247, { rz: tilt });
      }
      // 拐杖糖間條
      const [sx2, sy2] = rot(dx, 3.3 + lift);
      B.geo('paint', new THREE.BoxGeometry(1.42, 0.3, 4.3), sx2, sy2, sz, i % 2 ? 0xff2a3a : 0xfff4f4, { rz: tilt });
    }
    // 船窗（發金光）
    for (let i = 0; i < 4; i++) {
      const [px, py] = rot(-4.5 + i * 3, 1.9);
      B.geo('glow', new THREE.CylinderGeometry(0.34, 0.34, 0.1, 10), px, py, sz + 2.2, [2.2, 1.6, 0.5], { rx: PI / 2 });
    }
    // 斷咗嘅桅 + 破帆
    const [mx, my] = rot(1, 3.6);
    B.geo('wood', new THREE.CylinderGeometry(0.22, 0.28, 9, 6), mx + 1.2, my + 4.2, sz, 0x6b4a33, { rz: -0.28 });
    B.geo('paint', new THREE.BoxGeometry(3.2, 3.4, 0.1), mx + 2.8, my + 5.6, sz + 0.3, 0xe8e0d0, { rz: -0.2, ry: 0.15 });
    B.geo('paint', new THREE.BoxGeometry(1.1, 0.8, 0.12), mx + 2.2, my + 8.1, sz + 0.3, 0xff2a3a, { rz: -0.4 }); // 旗
    // 金幣
    for (let i = 0; i < 16; i++) {
      const gx = sx + r.range(-9, 10);
      const gz = r.range(-1, 2.5);
      B.geo('glow', new THREE.CylinderGeometry(0.17, 0.17, 0.06, 8), gx, hAt(gx, gz) + 0.06, gz, [2.2, 1.7, 0.4], { rx: 0.3, rz: r() });
    }
  }

  // ================= 🎄 沉咗嘅聖誕樹（Candy Reef，斜咗）=================
  {
    const tx = 54;
    const tz = -4;
    const y0 = hAt(tx, tz) - 0.3;
    const tilt = -0.55;
    const ax = -Math.sin(tilt);
    const ay = Math.cos(tilt);
    B.geo('wood', new THREE.BoxGeometry(0.6, 1.8, 0.6), tx + ax * 0.9, y0 + ay * 0.9, tz, 0x6b4a33, { rz: tilt });
    const tiers = [[2.8, 2.6, 1.8], [2.2, 2.4, 3.5], [1.5, 2.2, 5.0], [0.9, 1.8, 6.3]];
    for (const [rad, h, d] of tiers) {
      B.geo('paint', new THREE.ConeGeometry(rad, h, 7), tx + ax * d, y0 + ay * d, tz, 0x1d5a40, { rz: tilt });
      for (let k = 0; k < 7; k++) {
        const a = r() * PI * 2;
        const dd = d - h * 0.3 + r() * h * 0.4;
        const rr = rad * 0.75;
        B.geo('glow', new THREE.IcosahedronGeometry(0.18, 0), tx + ax * dd + Math.cos(a) * rr * ay, y0 + ay * dd - Math.cos(a) * rr * ax * -1, tz + Math.sin(a) * rr, r.pick(ORN));
      }
    }
    B.geo('glow', new THREE.OctahedronGeometry(0.6, 0), tx + ax * 7.6, y0 + ay * 7.6, tz, [3, 2.4, 0.6]);
  }

  // ================= 🫧 氣泡泉（補 air）=================
  const vents = [];
  for (const x of [-30, 66, 126, 162]) {
    const y = floorY(x);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2;
      B.geo('paint', new THREE.DodecahedronGeometry(0.8 + r() * 0.5, 0), x + Math.cos(a) * 1.5, y + 0.2, Math.sin(a) * 1.2, rockCol(y), { sy: 0.7 });
    }
    B.geo('glow', new THREE.CylinderGeometry(0.95, 1.15, 0.22, 10), x, y + 0.55, 0, [0.4, 2.2, 2.6]);
    vents.push({ x, y, r: 2.4, top: Math.min(-2, y + 30) });
  }

  // ================= 🛷🗝️ 秘密：沉咗嘅雪橇 + Secret Christmas Key =================
  {
    const ROCK = 0x34466a;
    // 大石（切面）：頂 + 左右牆 + 後牆
    B.box('paint', 172, 206, -106, -84, -9, 4.6, ROCK);
    B.box('paint', 172, 177, -130, -115.2, -9, 4.6, ROCK);
    B.box('paint', 172, 177, -113.0, -106, -9, 4.6, ROCK);
    B.box('paint', 198.5, 206, -130, -106, -9, 4.6, ROCK);
    B.box('paint', 172, 206, -130, -84, -11, -9, 0x101828); // 後牆（洞入面見到）
    B.box('snow', 171.6, 206.4, -84, -83.5, -9.4, 5.0, 0xd8eeff);
    // 石面上嘅藍冰紋
    for (let i = 0; i < 16; i++) {
      const x = r.range(173, 205);
      const y = r.range(-104, -86);
      B.geo('ice', new THREE.BoxGeometry(0.25, 2 + r() * 4, 0.2), x, y, 4.65, 0x6fc8ff, { rz: (r() - 0.5) * 1.2 });
    }
    // 🧊 巨型冰柱（Rud：「red glow between giant ice pillars」）
    for (const [x, h] of [[171, 34], [178, 22], [185, 28], [192, 18], [199, 26], [205, 30]]) {
      B.geo('ice', new THREE.CylinderGeometry(0.9, 1.9, h, 6), x, -84 + h / 2 - 1, r.range(-3, 1), 0x9fd8ff, { rz: (r() - 0.5) * 0.12 });
      B.geo('glow', new THREE.OctahedronGeometry(0.4, 0), x, -84 + h + 0.2, 0, [2.2, 0.5, 0.6]);
    }
    // 🔴 裂縫：紅光
    for (let k = 0; k < 9; k++) {
      const y = CAVE.crackY + (k - 4) * 1.6 + (r() - 0.5) * 0.5;
      if (Math.abs(y - CAVE.crackY) < 1.3) continue;
      B.geo('glow', new THREE.BoxGeometry(0.12, 1.3 + r(), 0.1), 172.2 + r() * 2, y, 4.7, [2.6, 0.3, 0.32], { rz: (r() - 0.5) * 1.0 });
    }
    B.box('glow', 172, 177, -115.35, -115.2, -9, 4.62, [2.6, 0.35, 0.35]);
    B.box('glow', 172, 177, -113.0, -112.85, -9, 4.62, [2.6, 0.35, 0.35]);
    // 洞入面：冰晶、金幣、禮物、雪橇、寶箱
    for (let i = 0; i < 10; i++) B.geo('ice', new THREE.ConeGeometry(0.35, 1.5 + r() * 2, 5), r.range(179, 197), -106.2 - r() * 0.4, r.range(-7, 2), 0x9fd8ff, { rx: PI });
    const fy = floorY(186);
    const sx = 184.5;
    const sy = fy + 0.2;
    const rot = { rz: 0.12 };
    B.geo('paint', new THREE.BoxGeometry(3.6, 1.2, 2.0), sx, sy + 1.0, -2, 0xb3122a, rot);
    B.geo('paint', new THREE.BoxGeometry(3.7, 0.25, 2.1), sx, sy + 1.65, -2, 0x7a0c1c, rot);
    B.geo('paint', new THREE.BoxGeometry(0.4, 1.6, 2.0), sx - 1.6, sy + 2.1, -2, 0xb3122a, rot);
    for (const s of [-1, 1]) {
      B.geo('glow', new THREE.BoxGeometry(4.4, 0.14, 0.14), sx + 0.2, sy + 0.2, -2 + s * 0.9, [1.8, 1.4, 0.4], rot);
      B.geo('glow', new THREE.TorusGeometry(0.5, 0.07, 5, 10, PI), sx + 2.4, sy + 0.7, -2 + s * 0.9, [1.8, 1.4, 0.4], { rz: -PI / 2 + 0.12 });
    }
    for (let k = 0; k < 7; k++) {
      const gx = r.range(179, 196);
      const s = 0.4 + r() * 0.4;
      B.geo('paint', new THREE.BoxGeometry(s, s, s), gx, floorY(gx) + s / 2, r.range(-6, 1), r.pick([0x2e7d32, 0x1565c0, 0x6a1b9a, 0xc62828]), { ry: r() * PI });
    }
    for (let i = 0; i < 18; i++) {
      const gx = r.range(186, 197);
      B.geo('glow', new THREE.CylinderGeometry(0.16, 0.16, 0.05, 8), gx, floorY(gx) + 0.05, r.range(-2, 2), [2.2, 1.7, 0.4]);
    }
    const chX = 192;
    const chY = floorY(chX);
    B.geo('wood', new THREE.BoxGeometry(1.6, 1.0, 1.1), chX, chY + 0.5, 0, 0x7b4a28);
    B.geo('glow', new THREE.BoxGeometry(1.64, 0.14, 1.14), chX, chY + 0.68, 0, [1.9, 1.4, 0.4]);
    B.geo('wood', new THREE.BoxGeometry(1.6, 0.14, 1.1), chX - 0.55, chY + 1.5, 0, 0x8b5a30, { rz: 1.1 });
    B.geo('glow', new THREE.BoxGeometry(1.3, 0.1, 0.8), chX, chY + 1.02, 0, [2.6, 2.0, 0.5]);
    CAVE.chest = { x: chX, y: chY + 1.2 };
  }

  // ================= 合併靜態嘢 =================
  B.build(group);

  // 🔴 裂縫紅光（加法）+ 🌑 洞口黑幕（入咗去先淡出 → 秘密房）
  const crackGlow = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshBasicMaterial({ map: dotTexture(), color: new THREE.Color(2.4, 0.25, 0.3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }));
  crackGlow.position.set(CAVE.crackX - 1, CAVE.crackY, 4.9);
  crackGlow.renderOrder = 6;
  group.add(crackGlow);
  const coverMat = new THREE.MeshBasicMaterial({ color: 0x020409, transparent: true, opacity: 0.95, depthWrite: false, fog: false });
  const cover = new THREE.Mesh(new THREE.PlaneGeometry(CAVE.x1 - CAVE.x0 + 0.4, CAVE.y1 - CAVE.y0 + 0.6), coverMat);
  cover.position.set((CAVE.x0 + CAVE.x1) / 2, (CAVE.y0 + CAVE.y1) / 2, 4.75);
  cover.renderOrder = 7;
  group.add(cover);

  // ================= 🗝️ 鑰匙（自己郁：轉 + 浮）=================
  const key = new THREE.Group();
  {
    const gold = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.8, 0.45), toneMapped: false });
    const gem = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.3, 0.4), toneMapped: false });
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 6, 14), gold);
    bow.position.y = 0.55;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), gold);
    shaft.position.y = -0.05;
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.1), gold);
    t1.position.set(0.14, -0.38, 0);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.1), gold);
    t2.position.set(0.1, -0.2, 0);
    const g1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), gem);
    g1.position.y = 0.55;
    const tree = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.0, 0.6), toneMapped: false }));
    tree.position.y = 1.0;
    key.add(bow, shaft, t1, t2, g1, tree);
    key.position.set(CAVE.chest.x, CAVE.chest.y + 0.8, 0.4);
    key.scale.setScalar(1.6);
    group.add(key);
  }

  // ================= 🌿 海草（InstancedMesh，shader 搖）：中間層 + 前景（深色）=================
  const kelpMat = addSway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true }));
  const kelpGlow = addSway(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const kelpGeo = (() => {
    const parts = [];
    const glowParts = [];
    const segs = 7;
    for (let i = 0; i < segs; i++) {
      const w = 0.32 - i * 0.025;
      const c = new THREE.Color(0x1e7a43).lerp(new THREE.Color(0x58c76a), i / segs).getHex();
      parts.push(bxg(w, 0.95, w * 0.55, Math.sin(i * 0.9) * 0.06, i * 0.95 + 0.47, 0, c));
      const s = i % 2 ? 1 : -1;
      parts.push(bxg(0.6, 0.13, 0.08, s * 0.34, i * 0.95 + 0.6, 0, c, { rz: s * 0.5 }));
    }
    glowParts.push(bxg(0.24, 0.24, 0.24, 0.3, 2.4, 0, [2.4, 0.35, 0.35], { ry: 0.7, rx: 0.7 }));
    glowParts.push(bxg(0.22, 0.22, 0.22, -0.3, 4.3, 0, [2.5, 1.9, 0.4], { ry: 0.7, rx: 0.7 }));
    glowParts.push(bxg(0.2, 0.2, 0.2, 0.25, 6.1, 0, [0.5, 1.3, 2.6], { ry: 0.7, rx: 0.7 }));
    return mergeGeometries([mergeGeometries(parts), mergeGeometries(glowParts)], true);
  })();
  const kelpSpots = [];
  for (let i = 0; i < (mobile ? 26 : 42); i++) {
    const cx = r.range(-52, 150);
    const cz = r() < 0.25 ? r.range(-4, -2) : r.range(-26, -5);
    if (cx > 58 && cx < 88 && cz > -16) continue; // 唔好遮住沉船
    const n = 4 + Math.floor(r() * 6);
    for (let k = 0; k < n; k++) {
      const x = cx + r.range(-3, 3);
      const z = cz + r.range(-2, 2);
      if (clear(x, 1.5)) kelpSpots.push([x, z, 0.65 + r() * 0.9, 1]);
    }
  }
  // 前景：深色剪影（近鏡頭，parallax 快）
  for (let i = 0; i < (mobile ? 14 : 24); i++) {
    const x = r.range(-55, 196);
    if (!clear(x, 4)) continue;
    kelpSpots.push([x, r.range(6, 8.5), 0.35 + r() * 0.25, 0.22]);
  }
  const kelp = new THREE.InstancedMesh(kelpGeo, [kelpMat, kelpGlow], kelpSpots.length);
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const c = new THREE.Color();
    kelpSpots.forEach(([x, z, k, tint], i) => {
      const fg = tint < 1;
      p.set(x, (fg ? floorY(x) - 1.5 : hAt(x, z)) - 0.2, z);
      q.setFromEuler(e.set(0, r() < 0.5 ? 0 : PI, 0));
      s.set(k, k * (0.8 + r() * 0.7), k);
      kelp.setMatrixAt(i, m.compose(p, q, s));
      kelp.setColorAt(i, c.setScalar(tint));
    });
    kelp.instanceMatrix.needsUpdate = true;
    kelp.computeBoundingSphere();
  }
  kelp.frustumCulled = false;
  group.add(kelp);

  // ================= 🪼 發光水母（裝飾，後面幾層）=================
  const jellyGeo = (() => {
    const dome = new THREE.SphereGeometry(0.6, 10, 6, 0, PI * 2, 0, PI / 2);
    const parts = [colored(dome, 0xffffff)];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2;
      parts.push(bxg(0.05, 1.3, 0.05, Math.cos(a) * 0.35, -0.65, Math.sin(a) * 0.35, 0xffffff));
    }
    return mergeGeometries(parts);
  })();
  const jellyMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const JN = mobile ? 16 : 28;
  const jellies = new THREE.InstancedMesh(jellyGeo, jellyMat, JN);
  const jellyList = [];
  const JC = [[2.2, 0.5, 1.6], [0.4, 1.6, 2.4], [1.4, 0.5, 2.4], [0.5, 2.2, 1.2]];
  for (let i = 0; i < JN; i++) {
    const x = r.range(-40, 200);
    const z = r.range(-24, -4);
    const fy = hAt(x, z);
    jellyList.push({ x, z, y: r.range(fy + 3, Math.min(-3, fy + 22)), s: 0.7 + r() * 1.0, ph: r() * 10 });
    jellies.setColorAt(i, new THREE.Color(...r.pick(JC)));
  }
  jellies.frustumCulled = false;
  group.add(jellies);

  // ================= 🐠 魚群（裝飾，後面游過）=================
  const fishGeo = mergeGeometries([
    bxg(0.55, 0.24, 0.12, 0, 0, 0, 0xffffff),
    bxg(0.2, 0.3, 0.05, -0.34, 0, 0, 0xdddddd, { rz: 0.0 }),
    bxg(0.08, 0.08, 0.13, 0.17, 0.04, 0, 0x222222),
  ]);
  const SCHOOLS = mobile ? 3 : 5;
  const PER = mobile ? 9 : 12;
  const fish = new THREE.InstancedMesh(fishGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 }), SCHOOLS * PER);
  const schools = [];
  const FC = [0xffd54f, 0x4fc3f7, 0xff8a80, 0xb2ff59, 0xe1bee7];
  for (let s = 0; s < SCHOOLS; s++) {
    const col = new THREE.Color(FC[s % FC.length]);
    schools.push({ x: r.range(-40, 160), y: r.range(-60, -6), z: r.range(-16, -5), dir: r() < 0.5 ? -1 : 1, sp: 1.6 + r() * 1.4, ph: r() * 10, off: Array.from({ length: PER }, () => [r.range(-3, 3), r.range(-1.4, 1.4), r.range(-1.2, 1.2), r() * 6]) });
    for (let k = 0; k < PER; k++) fish.setColorAt(s * PER + k, col);
  }
  fish.frustumCulled = false;
  group.add(fish);

  // ================= 🎁 沉咗嘅禮物（E 開：🍭）=================
  const presents = [];
  for (const x of [-44, -24, -8, 11, 24, 40, 58, 84, 96, 112, 128, 142, 160, 168, 189]) {
    presents.push({ x, y: floorY(x) + 0.5, open: false, s: 0.85 + r() * 0.35, ry: r() * PI });
  }
  const presentBox = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), presents.length);
  const ribbonGeo = mergeGeometries([new THREE.BoxGeometry(1.04, 1.04, 0.2), new THREE.BoxGeometry(0.2, 1.04, 1.04), new THREE.TorusGeometry(0.18, 0.06, 5, 10).translate(0.12, 0.6, 0), new THREE.TorusGeometry(0.18, 0.06, 5, 10).translate(-0.12, 0.6, 0)].map((g) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g; }));
  const ribbons = new THREE.InstancedMesh(ribbonGeo, new THREE.MeshBasicMaterial({ toneMapped: false }), presents.length);
  const PCOL = [0xd32f2f, 0x2e7d32, 0x1565c0, 0x7b1fa2, 0xf9a825];
  const RCOL = [[2.2, 1.7, 0.4], [2.4, 2.4, 2.4], [2.3, 0.4, 0.5]];
  presents.forEach((p, i) => {
    presentBox.setColorAt(i, new THREE.Color(r.pick(PCOL)));
    ribbons.setColorAt(i, new THREE.Color(...r.pick(RCOL)));
  });
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _s = new THREE.Vector3();
  const _p = new THREE.Vector3();
  function placePresent(i) {
    const p = presents[i];
    const k = p.open ? 0.0001 : p.s;
    _m.compose(_p.set(p.x, p.y + (p.open ? -50 : 0), 0.3), _q.setFromEuler(_e.set(0.12, p.ry, 0.08)), _s.setScalar(k));
    presentBox.setMatrixAt(i, _m);
    ribbons.setMatrixAt(i, _m);
    presentBox.instanceMatrix.needsUpdate = true;
    ribbons.instanceMatrix.needsUpdate = true;
  }
  presentBox.frustumCulled = false;
  ribbons.frustumCulled = false;
  group.add(presentBox, ribbons);

  // ================= 🍭 浮喺水入面嘅拐杖糖（游過去就攞到）=================
  const pickups = [];
  // 由洞口斜斜落去嘅一條「路」（教你向下 + 向右游）
  for (let i = 0; i < 10; i++) pickups.push({ x: 2 + i * 2.3, y: -3.5 - i * 1.35 + Math.sin(i * 0.9) * 0.6 });
  // 一條條弧線
  const arcs = [[-36, -10], [-14, -12], [30, -12], [46, -30], [70, -28], [88, -22], [104, -48], [126, -50], [144, -62], [160, -96], [176, -76], [186, -60]];
  for (const [ax, ay] of arcs) {
    const fy = floorY(ax);
    const y0 = Math.max(fy + 3, Math.min(-4, ay));
    for (let k = 0; k < 5; k++) pickups.push({ x: ax + k * 1.5, y: y0 + Math.sin((k / 4) * PI) * 2.2 });
  }
  const caneGeo = (() => {
    const parts = [];
    for (let i = 0; i < 6; i++) parts.push(bxg(0.18, 0.2, 0.18, 0, -0.55 + i * 0.2, 0, i % 2 ? [2.4, 2.4, 2.4] : [2.6, 0.25, 0.3]));
    for (let k = 1; k <= 5; k++) {
      const a = (k / 5) * PI;
      parts.push(bxg(0.18, 0.18, 0.18, 0.24 - 0.24 * Math.cos(a), 0.62 + 0.24 * Math.sin(a), 0, k % 2 ? [2.4, 2.4, 2.4] : [2.6, 0.25, 0.3], { rz: a }));
    }
    return mergeGeometries(parts);
  })();
  const canes = new THREE.InstancedMesh(caneGeo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), pickups.length);
  canes.frustumCulled = false;
  group.add(canes);

  // ================= 🫧 泡泡 + 海雪 + 潛水員呼吸泡（1 個 Points）=================
  const NB = mobile ? 120 : 200;
  const NV = vents.length * (mobile ? 22 : 34);
  const NS = mobile ? 180 : 300;
  const NT = 40;
  const NP = NB + NV + NS + NT;
  const ppos = new Float32Array(NP * 3);
  const pcol = new Float32Array(NP * 3);
  const pseed = Array.from({ length: NP }, () => [Math.random(), Math.random(), Math.random(), 0.5 + Math.random()]);
  for (let i = 0; i < NP; i++) {
    const c = i < NB ? [0.75, 1.0, 1.1] : i < NB + NV ? [0.9, 1.5, 1.7] : i < NB + NV + NS ? [0.5, 0.6, 0.66] : [1.1, 1.4, 1.5];
    pcol.set(c, i * 3);
  }
  const trail = Array.from({ length: NT }, () => ({ x: 0, y: -999, t: 9, vx: 0 }));
  let trailNext = 0;
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  pgeo.setAttribute('color', new THREE.BufferAttribute(pcol, 3));
  const pts = new THREE.Points(pgeo, new THREE.PointsMaterial({ size: 0.24, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  pts.frustumCulled = false;
  group.add(pts);

  // ---------- reset（每次落水）----------
  function reset() {
    presents.forEach((p, i) => {
      p.open = false;
      placePresent(i);
    });
    pickups.forEach((p) => (p.got = false));
    for (const t of trail) t.t = 9;
    coverK = 0.95;
  }
  let coverK = 0.95;
  reset();

  const O = {
    group, floorY, rects, presents, pickups, vents, cave: CAVE, inCave, bounds: OCEAN_BOUNDS, waterColor,
    key: { x: key.position.x, y: key.position.y, obj: key },
    reset,
    openPresent(i) {
      presents[i].open = true;
      placePresent(i);
    },
    takePickup(i) {
      pickups[i].got = true;
    },
    hideKey(on) {
      key.visible = !on;
    },
    // 潛水員呼吸泡（dive.js 每隔一陣叫）
    puff(x, y, n = 3) {
      for (let k = 0; k < n; k++) {
        const t = trail[trailNext];
        trailNext = (trailNext + 1) % NT;
        t.x = x + (Math.random() - 0.5) * 0.2;
        t.y = y + k * 0.18;
        t.t = 0;
        t.vx = (Math.random() - 0.5) * 0.4;
        t.ph = Math.random() * 6;
      }
    },
    // cam / diver = 本地 { x, y }；deep = 0（水面）→ 1（最深）
    update(dt, time, cam, diver, deep) {
      swayTime.value = time;
      causticT.value = time;
      backMat.uniforms.uTime.value = time;
      back.position.x = cam.x;
      back.position.y = cam.y;
      backMat.uniforms.uCamY.value = cam.y;
      shafts.material.uniforms.uTime.value = time;
      shafts.material.uniforms.uK.value = 1 - sm(0.08, 0.5, deep);
      shafts.visible = deep < 0.55;
      waterColor(cam.y, _c);
      for (const [mat, k] of silMats) mat.color.copy(_c).multiplyScalar(k);
      // 🗝️
      key.rotation.y = time * 1.6;
      key.position.y = O.key.y + Math.sin(time * 2) * 0.15;
      // 🔴 裂縫閃 + 🌑 黑幕（入咗秘密房就淡出）
      crackGlow.material.opacity = 0.75 + 0.25 * Math.sin(time * 3.2);
      crackGlow.scale.setScalar(1 + 0.08 * Math.sin(time * 2.1));
      const want = diver.x > CAVE.x0 - 1.5 && diver.y < CAVE.y1 + 0.5 && diver.x < CAVE.x1 + 1 && diver.y > CAVE.y0 - 2 ? 0 : 0.95;
      coverK += (want - coverK) * Math.min(1, dt * 3);
      coverMat.opacity = coverK;
      cover.visible = coverK > 0.01;
      // 🪼
      for (let i = 0; i < JN; i++) {
        const j = jellyList[i];
        const pulse = 1 + Math.sin(time * 2.2 + j.ph) * 0.12;
        _m.compose(_p.set(j.x + Math.sin(time * 0.3 + j.ph) * 1.5, j.y + Math.sin(time * 0.7 + j.ph) * 1.2, j.z), _q.setFromEuler(_e.set(0, 0, Math.sin(time * 0.5 + j.ph) * 0.2)), _s.set(j.s * pulse, j.s / pulse, j.s * pulse));
        jellies.setMatrixAt(i, _m);
      }
      jellies.instanceMatrix.needsUpdate = true;
      // 🐠 魚群：一路游，離鏡頭太遠就喺另一邊再出現
      for (let s = 0; s < SCHOOLS; s++) {
        const sc = schools[s];
        sc.x += sc.dir * sc.sp * dt;
        if (Math.abs(sc.x - cam.x) > 70) {
          sc.dir = sc.x > cam.x ? -1 : 1;
          sc.x = cam.x - sc.dir * 60;
          sc.y = Math.min(-5, Math.max(floorY(sc.x) + 6, cam.y + (Math.random() - 0.5) * 20));
        }
        for (let k = 0; k < PER; k++) {
          const o = sc.off[k];
          const wob = Math.sin(time * 2 + o[3] + sc.ph);
          _m.compose(
            _p.set(sc.x + o[0] + wob * 0.3, sc.y + o[1] + Math.sin(time * 1.3 + o[3]) * 0.4, sc.z + o[2]),
            _q.setFromEuler(_e.set(0, (sc.dir < 0 ? PI : 0) + Math.sin(time * 6 + o[3]) * 0.25, 0)),
            _s.setScalar(1),
          );
          fish.setMatrixAt(s * PER + k, _m);
        }
      }
      fish.instanceMatrix.needsUpdate = true;
      // 🍭
      pickups.forEach((p, i) => {
        const k = p.got ? 0.0001 : 1;
        _m.compose(_p.set(p.x, p.got ? -999 : p.y + Math.sin(time * 1.8 + i) * 0.2, 0.2), _q.setFromEuler(_e.set(0, time * 1.5 + i, 0.3)), _s.setScalar(k * 1.15));
        canes.setMatrixAt(i, _m);
      });
      canes.instanceMatrix.needsUpdate = true;
      // 🫧 粒子
      let i = 0;
      for (; i < NB; i++) {
        const s = pseed[i];
        const H = 30;
        ppos[i * 3] = cam.x + wrap(s[0] * 56 - cam.x, 56) - 28 + Math.sin(time * 1.3 + s[2] * 20) * 0.3;
        ppos[i * 3 + 1] = cam.y + wrap(s[2] * H + time * 1.6 * s[3] - cam.y, H) - H / 2;
        ppos[i * 3 + 2] = -14 + s[1] * 22;
      }
      for (; i < NB + NV; i++) {
        const s = pseed[i];
        const v = vents[Math.floor((i - NB) / (NV / vents.length))];
        const H = v.top - v.y;
        const t = (s[2] * H + time * 2.8 * s[3]) % H;
        ppos[i * 3] = v.x + (s[0] - 0.5) * 1.6 + Math.sin(time * 3 + s[1] * 30) * 0.18 * (1 + t * 0.05);
        ppos[i * 3 + 1] = v.y + 0.6 + t;
        ppos[i * 3 + 2] = (s[1] - 0.5) * 1.6;
      }
      for (; i < NB + NV + NS; i++) {
        const s = pseed[i];
        const H = 30;
        ppos[i * 3] = cam.x + wrap(s[0] * 60 - cam.x + Math.sin(time * 0.2 + s[2] * 9) * 0.8, 60) - 30;
        ppos[i * 3 + 1] = cam.y + wrap(s[2] * H - time * 0.35 * s[3] - cam.y, H) - H / 2;
        ppos[i * 3 + 2] = -18 + s[1] * 26;
      }
      for (let k = 0; i < NP; i++, k++) {
        const t = trail[k];
        if (t.t < 2.6) {
          t.t += dt;
          t.y += (1.2 + t.t * 0.8) * dt;
          t.x += (t.vx + Math.sin(time * 5 + t.ph) * 0.3) * dt;
        }
        const alive = t.t < 2.6 && t.y < CEIL;
        ppos[i * 3] = t.x;
        ppos[i * 3 + 1] = alive ? t.y : -999;
        ppos[i * 3 + 2] = 0.6;
      }
      for (let k = 0; k < NP * 3; k += 3) if (ppos[k + 1] > CEIL - 0.1 && ppos[k + 1] > -900) ppos[k + 1] = CEIL - 0.1; // 唔好穿出冰面
      pgeo.attributes.position.needsUpdate = true;
    },
  };
  return O;
}

// 地面顏色（每個三角形一隻色）
function surfColor(x, y, ny, r, c) {
  const sand = new THREE.Color(0xe9dcb2);
  const reef = new THREE.Color(0xeac0b4);
  const trench = new THREE.Color(0x5a6f8c);
  const abyss = new THREE.Color(0x232c45);
  c.copy(sand).lerp(reef, sm(-22, -38, y)).lerp(trench, sm(-48, -70, y)).lerp(abyss, sm(-88, -112, y));
  const rock = new THREE.Color(0x7d90a6).lerp(new THREE.Color(0x26324a), sm(-20, -80, y)).lerp(new THREE.Color(0x141a2c), sm(-90, -115, y));
  c.lerp(rock, sm(0.82, 0.5, ny));
  if (ny > 0.9 && y > -24 && r() < 0.2) c.lerp(new THREE.Color(0xf2fbff), 0.55);
  if (ny > 0.85 && y < -88 && r() < 0.06) c.lerp(new THREE.Color(0x4a3a8a), 0.6); // 深海紫色斑
  c.multiplyScalar(0.9 + r() * 0.18);
  return c;
}
// 切面顏色：頂 = 地面色，落去越來越深（好似泥 → 石）
function skirtColor(x, y, lvl, c) {
  const top = new THREE.Color(0xd9c99c).lerp(new THREE.Color(0xd8a99c), sm(-22, -38, y)).lerp(new THREE.Color(0x4c5f7c), sm(-48, -70, y)).lerp(new THREE.Color(0x1d2540), sm(-88, -112, y));
  if (lvl === 0) return c.copy(top);
  if (lvl === 1) return c.copy(top).multiplyScalar(0.72);
  if (lvl === 2) return c.setHex(0x4d5a70).lerp(new THREE.Color(0x1a2034), sm(-40, -110, y));
  if (lvl === 3) return c.setHex(0x2a3348).lerp(new THREE.Color(0x0c1020), sm(-40, -120, y));
  return c.setHex(0x05070e);
}
