// ✨ 變異特效（小朋友 Issue #14：「每個變異都要有自己嘅動畫」）
// 用法（同以前一樣）：addFireAura(model, 'astral')（或者 'fire+eclipse'）；main.js 每格畫面叫 animateFireAuras(time)
// 🔥 Fire：火舌一路升 + 火星 + 地上一圈火光
// 🌑 Eclipse：頭頂一個黑太陽（白紫色光邊）+ 轉緊嘅日冕光芒 + 兩個一閃一閃嘅光環 + 黑紫煙 + 光點被吸入黑太陽
// 👻 Spectral：半透明青色「鬼影分身」一個接一個飄走 + 鬼火繞圈
// 🟣 Phantom：紫色煙螺旋升上去 + 每隔幾秒「瞬間移動」一閃（寵物消失一下、一個紫色光圈由腳掃到頭）
// ☄️ Meteoric：四粒藍色細隕石（有尾巴）繞圈飛 + 地上藍水晶碎 + 藍色電火花
// 🌌 Astral：斜斜一圈轉緊嘅星環 + 星座連線一閃一閃 + 後面一團星雲光
// 😈 Demonic：紅黑火 + 背後一對細蝙蝠翼拍拍下 + 一對發光彎角 + 地上一個轉緊嘅紅色符文圈
// ⏳ Time（小朋友 2026-11-03）：好可愛！頭上一對大「搖搖眼」（googly eyes，眼珠會跟住郁嚟郁去）+ 粉紅面珠
//    + 頭頂一個金色時鐘光環（刻度 + 慢慢行嘅針，永遠面向鏡頭）+ 地上一個轉緊嘅時鐘圈 + 金色／青色星光
// 🤠 Tame（小朋友 Issue #16）：可愛牛仔！頭上一頂細牛仔帽（跟住個頭郁、啵一聲彈出嚟、搖下搖下）
//    + 一個轉緊嘅套索繩圈圍住隻寵物（有個繩結，斜斜咁轉）+ 地上一陣陣沙塵 + 金色／橙色星星
// ⚔️ Godfall（小朋友 Issue #37）：頭頂破碎金光環 + 碎片、金色神聖碎晶繞圈、天降淡神光、金光點跌落嚟、地上金符文圈
// 🧊 Frozen：寵物本身結冰（冰藍皮膚）+ 背脊細冰晶 + 細冰柱 + 冰光點（Issue #38：拆咗大冰殼）
// 🔮 Rune（Issue #38）：一圈紫／青發光盧恩符文貼腰轉 + 身上符文線一閃一閃 + 符文火花升上去
//
// Issue #38（小朋友：「MAKE MUTATIONS BETTER AND DONT MAKE THEM SO BIG LIKE THE ICE BLOCK OR ECLIPS」）：
// - 大細用寵物零件自己量（localBox），寵物打斜都唔會量大咗；光環、星環、煙、火全部收細貼身
// - 疊咗幾種變異：地上嘅圈／光淨係第一層畫（唔會一大堆圈疊埋）
//
// 效能（地塊可以有好多隻寵物）：
// - 粒子全部用 THREE.Points（每種一個 draw call），物料／貼圖／形狀全部共用；分身、隕石、水晶、角、翼用 InstancedMesh
// - 唔加燈（加燈會令所有 shader 重新 compile）
// - 只郁「畫緊」嘅寵物（onBeforeRender 登記），遠嘅郁少啲、粒子少啲；畫質低（setAuraQuality）粒子少啲；疊咗幾種變異每種都減少粒子
// - 粒子大細跟寵物縮放（自己寫嘅 shader），所以地塊、手上、Hatch 動畫都啱 size

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { unmergeWithin, setAnimalReskin } from './animalMerge.js'; // ⚡ Issue #38
import { mutationInfo, MUTATIONS } from './data/animals.js'; // 🧩 Issue #39：疊變異揀主角（最值錢）
import { buildWantedAura } from './dimension/bunkerHunt/rewardModels.js'; // 📜 Issue #38 Gunner 嘅店：WANTED 變異

const TAU = Math.PI * 2;
const fract = (x) => x - Math.floor(x);
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---------- 畫質 ----------
// main.js 嘅 applyQuality 叫：3 高、2 中、1 低、0 最低
let quality = 3;
const QUALITY_MUL = [0.3, 0.55, 0.8, 1];
export function setAuraQuality(q) {
  quality = Math.max(0, Math.min(3, q | 0));
}

// ---------- 貼圖（用 canvas 畫，唔使載圖）----------
function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const radial = (ctx, x, y, r, stops) => {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [k, c] of stops) g.addColorStop(k, c);
  return g;
};
const TEX = {};
function tex(name) {
  if (TEX[name]) return TEX[name];
  const make = {
    // 圓形柔光點
    glow: () => canvasTex(64, (ctx, n) => {
      ctx.fillStyle = radial(ctx, n / 2, n / 2, n / 2, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.8)'], [0.6, 'rgba(255,255,255,0.18)'], [1, 'rgba(255,255,255,0)']]);
      ctx.fillRect(0, 0, n, n);
    }),
    // 火舌：下面圓、上面尖（好似水滴倒轉）
    flame: () => canvasTex(128, (ctx, n) => {
      ctx.save();
      ctx.translate(n / 2, n * 0.66);
      ctx.scale(1, 1.75);
      ctx.fillStyle = radial(ctx, 0, 0, n * 0.3, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.75)'], [0.75, 'rgba(255,255,255,0.2)'], [1, 'rgba(255,255,255,0)']]);
      ctx.beginPath();
      ctx.arc(0, 0, n * 0.3, 0, TAU);
      ctx.fill();
      ctx.restore();
    }),
    // 一團團煙
    smoke: () => canvasTex(128, (ctx, n) => {
      const blobs = [[0.5, 0.5, 0.34], [0.36, 0.56, 0.22], [0.64, 0.58, 0.22], [0.5, 0.36, 0.22], [0.42, 0.42, 0.18], [0.6, 0.42, 0.18]];
      for (const [x, y, r] of blobs) {
        ctx.fillStyle = radial(ctx, x * n, y * n, r * n, [[0, 'rgba(255,255,255,0.55)'], [0.6, 'rgba(255,255,255,0.25)'], [1, 'rgba(255,255,255,0)']]);
        ctx.fillRect(0, 0, n, n);
      }
    }),
    // 星星：四角閃光
    star: () => canvasTex(64, (ctx, n) => {
      const h = n / 2;
      ctx.fillStyle = radial(ctx, h, h, h * 0.5, [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']]);
      ctx.fillRect(0, 0, n, n);
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      for (const rot of [0, Math.PI / 2]) {
        ctx.save();
        ctx.translate(h, h);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.moveTo(-h, 0);
        ctx.quadraticCurveTo(0, -n * 0.05, h, 0);
        ctx.quadraticCurveTo(0, n * 0.05, -h, 0);
        ctx.fill();
        ctx.restore();
      }
    }),
    // 🌑 黑太陽：黑色圓 + 白紫色光邊
    sun: () => canvasTex(256, (ctx, n) => {
      const h = n / 2;
      ctx.fillStyle = radial(ctx, h, h, h, [[0.3, 'rgba(234,128,252,0.9)'], [0.37, 'rgba(255,255,255,1)'], [0.43, 'rgba(206,147,216,0.85)'], [0.62, 'rgba(124,77,255,0.3)'], [1, 'rgba(74,20,140,0)']]);
      ctx.fillRect(0, 0, n, n);
      ctx.fillStyle = '#07000d';
      ctx.beginPath();
      ctx.arc(h, h, n * 0.355, 0, TAU);
      ctx.fill();
    }),
    // 🌑 日冕光芒：一條條由中間射出去（中間空心）
    rays: () => canvasTex(256, (ctx, n) => {
      const h = n / 2;
      ctx.translate(h, h);
      for (let i = 0; i < 44; i++) {
        const a = (i / 44) * TAU + Math.sin(i * 7.3) * 0.05;
        const len = h * (0.62 + 0.36 * fract(Math.sin(i * 12.9898) * 43758.5));
        const g = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
        g.addColorStop(0.34, 'rgba(255,255,255,0)');
        g.addColorStop(0.4, 'rgba(255,255,255,0.9)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = i % 3 ? 1.5 : 3.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.stroke();
      }
    }),
    // 🌌 星雲：幾團彩色光
    nebula: () => canvasTex(256, (ctx, n) => {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = radial(ctx, n / 2, n / 2, n * 0.45, [[0, 'rgba(20,0,60,0.75)'], [0.6, 'rgba(26,0,70,0.45)'], [1, 'rgba(26,0,70,0)']]);
      ctx.fillRect(0, 0, n, n);
      const blobs = [[0.42, 0.45, 0.32, '124,77,255'], [0.6, 0.55, 0.28, '245,0,87'], [0.5, 0.62, 0.26, '0,176,255'], [0.55, 0.38, 0.22, '213,0,249'], [0.36, 0.6, 0.2, '83,109,254']];
      for (const [x, y, r, c] of blobs) {
        ctx.fillStyle = radial(ctx, x * n, y * n, r * n, [[0, `rgba(${c},0.55)`], [0.5, `rgba(${c},0.22)`], [1, `rgba(${c},0)`]]);
        ctx.fillRect(0, 0, n, n);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (let i = 0; i < 40; i++) {
        const a = fract(Math.sin(i * 78.233) * 43758.5) * TAU;
        const r = Math.sqrt(fract(Math.sin(i * 12.9898) * 43758.5)) * n * 0.36;
        ctx.globalAlpha = 0.3 + 0.7 * fract(i * 0.618);
        ctx.fillRect(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r, 1.5, 1.5);
      }
    }),
    // ⏳ 地上時鐘圈：兩個圓 + 60 格刻度（3、6、9、12 粗啲）
    clockDial: () => canvasTex(256, (ctx, n) => {
      const h = n / 2;
      ctx.translate(h, h);
      ctx.strokeStyle = 'rgba(255,255,255,1)';
      ctx.fillStyle = 'rgba(255,255,255,1)';
      ctx.shadowColor = 'rgba(255,255,255,1)';
      ctx.shadowBlur = 8;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, h * 0.92, 0, TAU);
      ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, h * 0.62, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 60; i++) {
        const big = i % 15 === 0;
        const mid = i % 5 === 0;
        if (!mid && i % 2) continue;
        ctx.save();
        ctx.rotate((i / 60) * TAU);
        ctx.fillRect(-(big ? 5 : mid ? 3 : 1.2), -h * 0.88, big ? 10 : mid ? 6 : 2.4, big ? h * 0.2 : mid ? h * 0.13 : h * 0.06);
        ctx.restore();
      }
    }),
    // 😈 地上符文圈：兩個圓 + 一圈尖刺 + 細菱形（唔用五角星）
    runes: () => canvasTex(256, (ctx, n) => {
      const h = n / 2;
      ctx.translate(h, h);
      ctx.strokeStyle = 'rgba(255,255,255,1)';
      ctx.fillStyle = 'rgba(255,255,255,1)';
      ctx.shadowColor = 'rgba(255,255,255,1)';
      ctx.shadowBlur = 8;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, h * 0.92, 0, TAU);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, h * 0.74, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        ctx.save();
        ctx.rotate((i / 12) * TAU);
        ctx.beginPath();
        ctx.moveTo(0, -h * 0.88);
        ctx.lineTo(h * 0.05, -h * 0.83);
        ctx.lineTo(0, -h * 0.78);
        ctx.lineTo(-h * 0.05, -h * 0.83);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * TAU;
        const r = i % 2 ? h * 0.42 : h * 0.7;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.stroke();
    }),
  }[name];
  TEX[name] = make();
  return TEX[name];
}

// ---------- 粒子 shader（大細跟寵物縮放、霧、每粒自己顏色同透明度）----------
const halfH = { value: 400 }; // 畫面高度一半（像素），onBeforeRender 更新
const PVERT = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
uniform float uHalfH;
varying vec3 vColor;
varying float vAlpha;
#include <fog_pars_vertex>
void main() {
  vColor = aColor;
  vAlpha = aAlpha;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  float ws = length(modelMatrix[0].xyz);
  gl_PointSize = aAlpha <= 0.003 ? 0.0 : aSize * ws * projectionMatrix[1][1] * uHalfH / max(0.05, -mvPosition.z);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const PFRAG = /* glsl */ `
uniform sampler2D uMap;
varying vec3 vColor;
varying float vAlpha;
#include <fog_pars_fragment>
void main() {
  vec4 t = texture2D(uMap, vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y));
  gl_FragColor = vec4(vColor * t.rgb, t.a * vAlpha);
  if (gl_FragColor.a < 0.004) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float ff = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      float ff = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    #ifdef ADDITIVE
      gl_FragColor.a *= 1.0 - ff;
    #else
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, ff);
    #endif
  #endif
}`;
const pointMats = {};
function pointMat(texName, additive) {
  const key = `${texName}|${additive}`;
  return (pointMats[key] ??= new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uMap: { value: tex(texName) }, uHalfH: halfH },
    vertexShader: PVERT,
    fragmentShader: PFRAG,
    defines: additive ? { ADDITIVE: '' } : {},
    transparent: true,
    depthWrite: false,
    fog: true,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  }));
}

// ---------- 共用形狀同物料 ----------
const lin = (hex) => new THREE.Color(hex);
const unitPlane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); // 地上嘅圈
// 光環：三段光（轉起嚟睇得出喺度轉）
const ringGeo = (() => {
  const g = new THREE.TorusGeometry(1, 0.035, 6, 72);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getY(i), p.getX(i));
    const k = 0.22 + 0.78 * Math.pow(0.5 + 0.5 * Math.cos(a * 3), 2);
    col.set([k, k, k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
})();
const additiveBasic = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...o });
const MAT = {
  fireGlow: additiveBasic({ color: 0xff6d00, map: tex('glow'), opacity: 0.5 }),
  eclipseRing: additiveBasic({ color: 0xb388ff, vertexColors: true, opacity: 0.95 }),
  sun: new THREE.SpriteMaterial({ map: tex('sun'), transparent: true, depthWrite: false }),
  rays: new THREE.SpriteMaterial({ map: tex('rays'), color: 0xd1a8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }),
  // 👻 分身：普通混色（光天白日都睇到），每個分身嘅透明度放喺 instanceColor 嘅光度
  ghost: (() => {
    const m = new THREE.MeshBasicMaterial({ color: 0xa7ffff, transparent: true, depthWrite: false });
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n#ifdef USE_COLOR\n  diffuseColor = vec4(diffuse, opacity * max(vColor.r, max(vColor.g, vColor.b)));\n#endif');
    };
    return m;
  })(),
  phantomRing: additiveBasic({ color: 0xb388ff, vertexColors: true }),
  rock: new THREE.MeshStandardMaterial({ color: 0x1a237e, emissive: 0x2962ff, emissiveIntensity: 1.1, roughness: 0.6, flatShading: true }),
  crystal: new THREE.MeshStandardMaterial({ color: 0x80d8ff, emissive: 0x0091ea, emissiveIntensity: 0.8, roughness: 0.15, metalness: 0.2, flatShading: true, transparent: true, opacity: 0.9 }),
  starLines: new THREE.LineBasicMaterial({ color: 0xd1c4e9, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }),
  nebula: new THREE.SpriteMaterial({ map: tex('nebula'), transparent: true, depthWrite: false, opacity: 0.6 }), // 普通混色：日頭都見到深紫色星空
  horn: new THREE.MeshBasicMaterial({ vertexColors: true }),
  wing: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  runes: additiveBasic({ color: 0xff1744, map: tex('runes'), opacity: 0.6, side: THREE.DoubleSide }),
  // ⏳ Time：普通混色（日頭都見到）嘅金色鐘 + 白色搖搖眼
  clockGold: new THREE.MeshBasicMaterial({ color: 0xffc400 }),
  clockWhite: new THREE.MeshBasicMaterial({ color: 0xfffde7 }),
  clockCyan: new THREE.MeshBasicMaterial({ color: 0x18ffff }),
  clockGlow: additiveBasic({ color: 0xffd54f, map: tex('glow'), opacity: 0.55, side: THREE.DoubleSide }),
  clockDial: additiveBasic({ color: 0xffd740, map: tex('clockDial'), opacity: 0.7, side: THREE.DoubleSide }),
  eyeWhite: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  eyeRim: new THREE.MeshBasicMaterial({ color: 0x1b1b1b }),
  eyePupil: new THREE.MeshBasicMaterial({ color: 0x0d0d0d }),
  blush: new THREE.MeshBasicMaterial({ color: 0xff80ab, transparent: true, opacity: 0.75, depthWrite: false }),
  planet: new THREE.MeshBasicMaterial({ color: 0xffffff }), // 🌌 Cosmic 細星球（顏色喺 instanceColor）
};
// ⏳ 時鐘光環零件（全部共用）：圈、12 格刻度（焊埋一個形狀）、針（原點喺針尾）
const clockRingGeo = new THREE.TorusGeometry(1, 0.07, 8, 56);
const clockInnerGeo = new THREE.TorusGeometry(0.84, 0.025, 6, 48);
const clockTickGeo = (() => {
  const parts = [];
  for (let i = 0; i < 12; i++) {
    const big = i % 3 === 0;
    const b = new THREE.BoxGeometry(big ? 0.09 : 0.05, big ? 0.22 : 0.13, 0.04);
    b.translate(0, 0.84 - (big ? 0.11 : 0.065), 0);
    b.rotateZ((i / 12) * TAU);
    b.deleteAttribute('uv');
    parts.push(b);
  }
  return mergeGeometries(parts, false);
})();
const handGeo = (len, w) => new THREE.BoxGeometry(w, len, 0.04).translate(0, len / 2 - 0.05, 0.03);
const clockHourGeo = handGeo(0.48, 0.09);
const clockMinGeo = handGeo(0.7, 0.06);
const clockDotGeo = new THREE.CircleGeometry(0.1, 16).translate(0, 0, 0.06);
const glowPlaneGeo = new THREE.PlaneGeometry(1, 1);
// 搖搖眼：一粒波（壓扁），眼白、黑邊、眼珠、反光、面珠全部用佢
const eyeBallGeo = new THREE.SphereGeometry(1, 18, 12);
const rockGeo = new THREE.DodecahedronGeometry(1, 0);
const crystalGeo = new THREE.OctahedronGeometry(1, 0).scale(0.32, 1, 0.32).translate(0, 0.7, 0);
// 😈 彎角：一節節收窄，底深紅、尖端橙黃（MeshBasic = 自己發光）
const hornGeo = (() => {
  const curve = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0.04, 0.2, 0.02), V(0.14, 0.36, 0.08), V(0.28, 0.44, 0.18)]);
  const SEG = 10;
  const RAD = 8;
  const pos = [];
  const col = [];
  const idx = [];
  const c0 = lin(0x3d0000);
  const c1 = lin(0xff3d00);
  const c2 = lin(0xffd740);
  const c = new THREE.Color();
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG;
    const p = curve.getPoint(t);
    const tan = curve.getTangent(t);
    const n = new THREE.Vector3(0, 0, 1).cross(tan).normalize();
    if (n.lengthSq() < 0.01) n.set(1, 0, 0);
    const b = tan.clone().cross(n).normalize();
    const r = 0.11 * (1 - t) + 0.006;
    if (t < 0.6) c.copy(c0).lerp(c1, t / 0.6);
    else c.copy(c1).lerp(c2, (t - 0.6) / 0.4);
    for (let j = 0; j < RAD; j++) {
      const a = (j / RAD) * TAU;
      pos.push(p.x + (n.x * Math.cos(a) + b.x * Math.sin(a)) * r, p.y + (n.y * Math.cos(a) + b.y * Math.sin(a)) * r, p.z + (n.z * Math.cos(a) + b.z * Math.sin(a)) * r);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) {
    const a = i * RAD + j;
    const b2 = i * RAD + ((j + 1) % RAD);
    idx.push(a, a + RAD, b2, b2, a + RAD, b2 + RAD);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
})();
// 😈 蝙蝠翼：x 向外、平放（-z 向前），下面一條條波浪邊；翼根深色、外面紅色發光
const wingGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0.05);
  s.quadraticCurveTo(0.18, 0.3, 0.42, 0.28);
  s.lineTo(0.62, 0.34);
  s.quadraticCurveTo(0.56, 0.16, 0.6, 0.02);
  s.quadraticCurveTo(0.5, 0.1, 0.42, 0.0);
  s.quadraticCurveTo(0.32, 0.1, 0.24, -0.04);
  s.quadraticCurveTo(0.14, 0.06, 0, -0.08);
  s.closePath();
  const g = new THREE.ShapeGeometry(s, 6); // 企喺 xy 平面：由後面同前面都睇到成塊翼
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    c.copy(lin(0x1a0000)).lerp(lin(0xd50000), Math.pow(p.getX(i) / 0.62, 1.6));
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
})();
// 🤠 Tame：牛仔帽（帽簷、帽頂、帽帶、金星）+ 套索繩圈（全部共用）
const TAME_MAT = {
  hat: new THREE.MeshStandardMaterial({ color: 0x9a6233, roughness: 0.75 }),
  hatDark: new THREE.MeshStandardMaterial({ color: 0x6d4022, roughness: 0.8 }),
  band: new THREE.MeshStandardMaterial({ color: 0xd84315, roughness: 0.6 }),
  star: new THREE.MeshBasicMaterial({ color: 0xffd740 }),
  rope: new THREE.MeshStandardMaterial({ color: 0xe0b276, roughness: 0.9 }),
  ropeDark: new THREE.MeshStandardMaterial({ color: 0xa47442, roughness: 0.9 }),
};
// 帽簷：兩邊向上屈（牛仔帽招牌樣），中間平
const hatBrimGeo = (() => {
  const g = new THREE.CylinderGeometry(1, 1, 0.07, 28, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const side = Math.abs(x);
    p.setY(i, p.getY(i) + Math.max(0, side - 0.45) ** 2 * 0.9 - Math.max(0, -z - 0.6) * 0.08); // 兩邊翹起、前面少少向下
    p.setZ(i, z * 0.86);
  }
  g.computeVertexNormals();
  return g;
})();
// 帽頂：上面中間撳低（pinch）
const hatCrownGeo = (() => {
  const g = new THREE.CylinderGeometry(0.5, 0.6, 0.62, 18, 3).translate(0, 0.31, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y > 0.6) p.setY(i, y - 0.12 * Math.max(0, 1 - Math.abs(p.getX(i)) / 0.25)); // 中間一條坑
    p.setZ(i, p.getZ(i) * 0.85);
  }
  g.computeVertexNormals();
  return g;
})();
const hatBandGeo = new THREE.CylinderGeometry(0.61, 0.62, 0.12, 18, 1, true).scale(1, 1, 0.86).translate(0, 0.1, 0);
const hatStarGeo = (() => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + Math.PI / 2;
    const r = i % 2 ? 0.07 : 0.16;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ShapeGeometry(s);
})();
const lassoGeo = new THREE.TorusGeometry(1, 0.055, 8, 56); // Issue #25 polish：粗啲，遠睇都見到
const lassoKnotGeo = new THREE.BoxGeometry(0.14, 0.1, 0.1);
// 繩尾：由繩結伸出去，彎彎咁（好似手拎住嗰段）
const lassoTailGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(1, 0, 0), V(1.12, 0.06, 0.08), V(1.25, 0.16, 0.04), V(1.35, 0.3, -0.05)]), 10, 0.03, 5, false);

function V(x, y, z) {
  return new THREE.Vector3(x, y, z);
}

// ---------- 小工具 ----------
// 一團粒子：seeds 每粒 4 個隨機數；位置等等每格寫
function cloud(e, n, texName, additive, { colors = null, center = e.c, radius = e.bound } = {}) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const size = new Float32Array(n);
  const alpha = new Float32Array(n);
  const seeds = new Float32Array(n * 4).map(() => Math.random());
  const attr = (a, k) => new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', attr(pos, 3));
  geo.setAttribute('aColor', attr(col, 3));
  geo.setAttribute('aSize', attr(size, 1));
  geo.setAttribute('aAlpha', attr(alpha, 1));
  geo.boundingSphere = new THREE.Sphere(center.clone(), radius);
  if (colors) for (let i = 0; i < n; i++) {
    const c = colors[Math.floor(seeds[i * 4 + 3] * colors.length) % colors.length];
    col.set([c.r, c.g, c.b], i * 3);
  }
  const pts = new THREE.Points(geo, pointMat(texName, additive));
  pts.renderOrder = additive ? 3 : 2;
  e.own.push(geo);
  return { pts, geo, pos, col, size, alpha, seeds, n };
}
function flush(cl, count, colorsToo = false) {
  cl.geo.setDrawRange(0, count);
  const a = cl.geo.attributes;
  a.position.needsUpdate = a.aSize.needsUpdate = a.aAlpha.needsUpdate = true;
  if (colorsToo) a.aColor.needsUpdate = true;
}
const cnt = (n, mul) => Math.max(1, Math.min(n, Math.round(n * mul)));
function instanced(e, geo, mat, n) {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.boundingSphere = new THREE.Sphere(e.c.clone(), e.bound);
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _eul = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _col = new THREE.Color();
function setInst(mesh, i, x, y, z, rx, ry, rz, sx, sy = sx, sz = sx, order = 'XYZ') {
  _eul.set(rx, ry, rz, order);
  _m.compose(_p.set(x, y, z), _q.setFromEuler(_eul), _s.set(sx, sy, sz));
  mesh.setMatrixAt(i, _m);
}
function ramp(out, stops, u) {
  const n = stops.length - 1;
  const k = Math.min(n - 1e-6, Math.max(0, u * n));
  const i = Math.floor(k);
  return out.copy(stops[i]).lerp(stops[i + 1], k - i);
}

// 火舌（Fire／Demonic／Eclipse 煙共用）：由腳底一圈升上去、收窄、變細
function flameParticle(e, cl, i, t, { speed = 0.9, spread = 1, rise = 0.8, big = 0.85, stops = null }) {
  const S = cl.seeds;
  const a = S[i * 4];
  const b = S[i * 4 + 1];
  const p = S[i * 4 + 2];
  const sp = 0.75 + S[i * 4 + 3] * 0.5;
  const u = fract(t * speed * sp + p);
  const ang = a * TAU + Math.sin(t * 1.3 + p * 6) * 0.25;
  const rr = e.R * (0.55 + 0.45 * b) * (1 - 0.5 * u) * spread;
  const wob = Math.sin(t * 7 + p * 20) * 0.06 * e.s * u;
  cl.pos[i * 3] = e.c.x + Math.cos(ang) * rr + wob;
  const sz = e.s * (big * Math.pow(1 - u, 0.7) + 0.1) * (0.9 + 0.2 * Math.sin(t * 13 + p * 30));
  cl.size[i] = sz;
  cl.pos[i * 3 + 1] = e.minY + sz * 0.3 + u * e.H * rise; // 火舌底喺地面（唔好穿落地下）
  cl.pos[i * 3 + 2] = e.c.z + Math.sin(ang) * rr;

  cl.alpha[i] = smooth(0, 0.1, u) * Math.pow(1 - u, 1.1);
  if (stops) {
    ramp(_col, stops, u);
    cl.col[i * 3] = _col.r;
    cl.col[i * 3 + 1] = _col.g;
    cl.col[i * 3 + 2] = _col.b;
  }
}
// 火星：螺旋飄高，一閃一閃
function emberParticle(e, cl, i, t, { speed = 0.4, rise = 1.5, size = 0.1 } = {}) {
  const S = cl.seeds;
  const p = S[i * 4 + 2];
  const sp = 0.75 + S[i * 4 + 1] * 0.5;
  const u = fract(t * speed * sp + p);
  const ang = S[i * 4] * TAU + u * 3 + t * 0.4;
  const rr = e.R * (1 - 0.5 * u);
  cl.pos[i * 3] = e.c.x + Math.cos(ang) * rr;
  cl.pos[i * 3 + 1] = e.minY + u * e.H * rise;
  cl.pos[i * 3 + 2] = e.c.z + Math.sin(ang) * rr;
  cl.size[i] = size * e.s * (0.7 + 0.6 * Math.abs(Math.sin(t * 9 + p * 40)));
  cl.alpha[i] = Math.sin(Math.PI * u) * (0.6 + 0.4 * Math.sin(t * 15 + p * 50));
}

// 由鏡頭望過去、寵物「後面」嘅方向（寵物自己座標、打橫）；未畫過就當 +z
const _inv = new THREE.Matrix4();
const _dir = new THREE.Vector3();
function awayDir(e) {
  if (e.camX === undefined) return _dir.set(0, 0, 1);
  _inv.copy(e.g.matrixWorld).invert();
  _dir.set(e.camX, e.camY, e.camZ).applyMatrix4(_inv).sub(e.c);
  _dir.y = 0;
  if (_dir.lengthSq() < 1e-10) return _dir.set(0, 0, 1);
  return _dir.normalize().negate();
}

// ---------- 每種變異 ----------
const FIRE_STOPS = [lin(0xfff176), lin(0xffa000), lin(0xff5722), lin(0xb71c1c)].map((c) => c.multiplyScalar(1.6)); // 火舌用普通混色（日頭都見到），光啲先夠
const DEMON_STOPS = [lin(0xffab40), lin(0xff1744), lin(0xb71c1c), lin(0x4a0000)].map((c) => c.multiplyScalar(1.5));
const DARK_STOPS = [lin(0x2a0000), lin(0x120000), lin(0x050000)];
const ECLIPSE_SMOKE = [lin(0x4a148c), lin(0x2a0845), lin(0x12001f)];
const pal = (...hex) => hex.map(lin);


// 🎁 Present 用嘅形狀同物料（Issue #25）：絲帶圈（扁扁嘅開口圓筒）、蝴蝶結、細禮物盒
// 圓角四方形嘅絲帶圈（superellipse n=4）：包住隻寵物似一個禮物盒；喺 x-z 平面，闊（y）= 1
const presentBandGeo = (() => {
  const N = 64;
  const pos = [];
  const nor = [];
  const idx = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const x = Math.sign(c) * Math.abs(c) ** 0.5;
    const z = Math.sign(s) * Math.abs(s) ** 0.5;
    const nx = Math.sign(c) * Math.abs(c) ** 1.5;
    const nz = Math.sign(s) * Math.abs(s) ** 1.5;
    const l = Math.hypot(nx, nz) || 1;
    pos.push(x, -0.5, z, x, 0.5, z);
    nor.push(nx / l, 0, nz / l, nx / l, 0, nz / l);
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
})();
const presentLoopGeo = new THREE.TorusGeometry(0.5, 0.17, 8, 22);
const presentKnotGeo = new THREE.SphereGeometry(0.22, 12, 8);
const presentTailGeo = new THREE.BoxGeometry(0.22, 0.75, 0.05).translate(0, -0.37, 0);
const presentBoxGeo = new THREE.BoxGeometry(1, 1, 1);
const presentStripGeo = new THREE.BoxGeometry(1.04, 1.04, 0.22);
const PRESENT_MAT = {
  ribbon: new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xd50000, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.2, side: THREE.DoubleSide }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffd54f, emissive: 0xffab00, emissiveIntensity: 0.6, roughness: 0.25, metalness: 0.6, side: THREE.DoubleSide }),
  boxes: [0x2e7d32, 0x1e88e5, 0xd32f2f, 0x8e24aa].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.25, roughness: 0.5 })),
};

// 🏔️ Tundra 用：積雪（扁扁圓嚿）、霜毛（尖錐）、雪地
const tundraBlobGeo = new THREE.SphereGeometry(1, 10, 7);
const tundraTuftGeo = new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0);
const TUNDRA_MAT = {
  snow: new THREE.MeshStandardMaterial({ color: 0xeef6fc, emissive: 0xdff3ff, emissiveIntensity: 0.06, roughness: 0.9 }),
  frost: new THREE.MeshStandardMaterial({ color: 0xeef8ff, emissive: 0xb3e5fc, emissiveIntensity: 0.35, roughness: 0.6 }),
  ground: new THREE.MeshBasicMaterial({ color: 0xf2f9ff, map: tex('glow'), transparent: true, opacity: 0.45, depthWrite: false }),
};
// 用射線搵寵物真正嘅表面（模型自己座標）：top = 由上面射落嚟（積雪）、side = 由兩邊射入嚟（霜毛）、mouth = 前面最高嗰個位（呼氣）
const _ray = new THREE.Raycaster();
function surfaceHits(e) {
  const model = e.model;
  model.updateWorldMatrix(true, true);
  const meshes = [];
  model.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry?.attributes.position) return;
    for (let p = o; p && p !== model; p = p.parent) if (p.userData.isMutationAura || p.visible === false) return;
    meshes.push(o);
  });
  const toW = (x, y, z) => model.localToWorld(V(x, y, z));
  const toL = (v) => model.worldToLocal(v.clone());
  const top = [];
  const side = [];
  const hw = e.width / 2;
  const hd = e.depth / 2;
  const N = 6;
  let mouth = null;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const lx = e.c.x + ((i + 0.5) / N - 0.5) * hw * 1.7;
    const lz = e.c.z + ((j + 0.5) / N - 0.5) * hd * 1.7;
    const from = toW(lx, e.maxY + e.H, lz);
    const to = toW(lx, e.minY, lz);
    _ray.set(from, to.clone().sub(from).normalize());
    _ray.far = from.distanceTo(to);
    const hit = _ray.intersectObjects(meshes, false)[0];
    if (!hit) continue;
    const p = toL(hit.point);
    if (p.y < e.minY + e.H * 0.35) continue; // 太低（腳）唔積雪
    top.push({ x: p.x, y: p.y, z: p.z, k: 0.8 + ((i * 7 + j * 3) % 5) / 10, r: i + j });
    if (!mouth || p.z < mouth.z - 0.05 * e.s || (Math.abs(p.z - mouth.z) < 0.05 * e.s && p.y > mouth.y)) mouth = { x: p.x, y: p.y, z: p.z };
  }
  for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const ly = e.minY + e.H * (0.4 + j * 0.18);
    const lz = e.c.z + ((i + 0.5) / 4 - 0.5) * hd * 1.6;
    const from = toW(e.c.x + sd * (hw + e.s), ly, lz);
    const to = toW(e.c.x, ly, lz);
    _ray.set(from, to.clone().sub(from).normalize());
    _ray.far = from.distanceTo(to);
    const hit = _ray.intersectObjects(meshes, false)[0];
    if (!hit) continue;
    const p = toL(hit.point);
    side.push({ x: p.x, y: p.y, z: p.z, rx: (i - 1.5) * 0.15, rz: -sd * (1.1 + j * 0.15) });
  }
  // 冇搵到（例如好細嘅寵物）：放返喺個框頂
  if (!top.length) top.push({ x: e.c.x, y: e.maxY, z: e.c.z, k: 1, r: 0 });
  mouth ??= { x: e.c.x, y: e.minY + e.H * 0.7, z: e.c.z - e.depth / 2 };
  // 呼氣：由最前嗰點再前少少、向前
  const m = { x: mouth.x, y: mouth.y - 0.08 * e.s, z: mouth.z - 0.12 * e.s, dx: 0, dz: -1 };
  return { top: top.slice(0, 36), side: side.slice(0, 24), mouth: m };
}

// 🧊 Frozen 用：冰柱、冰晶（Issue #38：拆咗以前包住成隻寵物嘅大冰殼）
const frozenIcicleGeo = new THREE.ConeGeometry(1, 1, 6).rotateX(Math.PI).translate(0, -0.5, 0);
const frozenSpikeGeo = new THREE.OctahedronGeometry(1, 0).translate(0, 0.6, 0);
const FROZEN_MAT = {
  ice: new THREE.MeshStandardMaterial({ color: 0xd6f5ff, emissive: 0x4fc3f7, emissiveIntensity: 0.6, roughness: 0.1, transparent: true, opacity: 0.85, flatShading: true }),
  crystal: new THREE.MeshStandardMaterial({ color: 0x9be7ff, emissive: 0x00b0ff, emissiveIntensity: 1.0, roughness: 0.15, flatShading: true }),
  ground: additiveBasic({ color: 0x4fc3f7, map: tex('glow'), opacity: 0.3 }),
};

// 👽 Alien 用嘅形狀同物料
const alienSaucerGeo = new THREE.SphereGeometry(1, 20, 10);
const alienRimGeo = new THREE.TorusGeometry(0.98, 0.07, 6, 28);
const alienDomeGeo = new THREE.SphereGeometry(0.45, 16, 8, 0, TAU, 0, Math.PI / 2);
const alienLightGeo = new THREE.SphereGeometry(0.09, 8, 6);
const alienBeamGeo = new THREE.CylinderGeometry(0.15, 1, 1, 20, 1, true);
const ALIEN_MAT = {
  hull: new THREE.MeshStandardMaterial({ color: 0xb0bec5, metalness: 0.9, roughness: 0.25 }),
  rim: new THREE.MeshStandardMaterial({ color: 0x7c4dff, emissive: 0x651fff, emissiveIntensity: 0.8, metalness: 0.6 }),
  dome: new THREE.MeshStandardMaterial({ color: 0x76ff03, emissive: 0x64dd17, emissiveIntensity: 0.6, transparent: true, opacity: 0.7, roughness: 0.1 }),
  light: new THREE.MeshBasicMaterial({ color: 0xb2ff59 }),
  beam: additiveBasic({ color: 0x76ff03, opacity: 0.2, side: THREE.DoubleSide }),
  ground: additiveBasic({ color: 0x76ff03, map: tex('glow'), opacity: 0.45 }),
};

// ⚔️ Godfall 用（Issue #37）：破碎金光環（有缺口）、斷出嚟嘅碎片、金色神聖碎晶、天降神光
const godHaloGeo = new THREE.TorusGeometry(1, 0.11, 8, 48, TAU - 1.0);
const godFragGeo = new THREE.TorusGeometry(1, 0.1, 6, 5, 0.3);
const godSpikeGeo = (() => {
  // 光環外面一圈尖刺（焊埋一個形狀），淨係喺未斷嗰段
  const parts = [];
  for (let k = 0; k < 11; k++) {
    const a = ((k + 0.5) / 11) * (TAU - 1.0);
    const c = new THREE.ConeGeometry(0.06, k % 2 ? 0.2 : 0.32, 4);
    c.translate(0, 1.08 + (k % 2 ? 0.1 : 0.16), 0);
    c.rotateZ(a - Math.PI / 2);
    c.deleteAttribute('uv');
    parts.push(c);
  }
  return mergeGeometries(parts, false);
})();
const godShardGeo = new THREE.OctahedronGeometry(1, 0).scale(0.55, 1.3, 0.55);
const godBeamGeo = new THREE.CylinderGeometry(0.55, 1, 1, 20, 1, true).translate(0, 0.5, 0);
const GOD_MAT = {
  gold: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 0.78, 0.16) }), // 少少 >1 → 有少少 bloom，但仲係金色（唔會變白）
  shard: new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffb300, emissiveIntensity: 0.9, roughness: 0.2, metalness: 0.4, flatShading: true }),
  glow: new THREE.SpriteMaterial({ map: tex('glow'), color: 0xffd54f, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending }),
  sigil: additiveBasic({ color: 0xffd740, map: tex('runes'), opacity: 0.55, side: THREE.DoubleSide }),
  beam: additiveBasic({ color: 0xffe9a8, opacity: 0.1, side: THREE.DoubleSide, map: canvasTex(32, (ctx, n) => {
    const g = ctx.createLinearGradient(0, 0, 0, n); // 上面淡、下面光（CylinderGeometry uv.v = 0 喺底）
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.22)');
    g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, n, n);
  }) }),
};

const BUILD = {
  fire(e) {
    const fl = cloud(e, 36, 'flame', false);
    const em = cloud(e, 20, 'glow', true, { colors: pal(0xffab40, 0xffd740, 0xff6d00) });
    const glow = new THREE.Mesh(unitPlane, MAT.fireGlow);
    glow.position.set(e.c.x, e.minY + (0.02 + e.layer * 0.008) * e.s, e.c.z);
    glow.renderOrder = 1;
    if (e.layer === 0) e.g.add(glow); // 疊咗幾種變異：地上淨係畫第一層嘅光
    e.g.add(fl.pts, em.pts);
    return {
      anchor: fl.pts,
      update(t, mul) {
        const n = cnt(36, mul);
        for (let i = 0; i < n; i++) flameParticle(e, fl, i, t, { stops: FIRE_STOPS, spread: 0.85, big: 0.72, rise: 0.78 });
        flush(fl, n, true);
        const m = cnt(20, mul);
        for (let i = 0; i < m; i++) emberParticle(e, em, i, t);
        flush(em, m);
        glow.scale.setScalar(e.R * 2.1 * (1 + 0.06 * Math.sin(t * 9 + e.seed * 9)));
      },
    };
  },

  // 🌑 Eclipse（Issue #38 小朋友：「DONT MAKE THEM SO BIG」）：細細個黑太陽喺頭後面（唔再大過隻寵物）+ 短啲嘅日冕
  // + 兩條貼住腰嘅幼光環（跟寵物闊／長）+ 腳邊少少黑紫煙 + 光點被吸入黑太陽
  eclipse(e) {
    const D = Math.min(0.62 * e.s, Math.max(0.36 * e.s, e.H * 0.42)); // 黑太陽直徑：同個頭差唔多大
    const sunPos = V(e.c.x, e.maxY + D * 0.15, e.c.z + e.depth * 0.25);
    const sun = new THREE.Sprite(MAT.sun);
    sun.position.copy(sunPos);
    sun.scale.setScalar(D);
    sun.renderOrder = 1;
    const rays = new THREE.Sprite(MAT.rays);
    rays.position.copy(sunPos);
    rays.renderOrder = 2;
    const rings = instanced(e, ringGeo, MAT.eclipseRing, 2);
    rings.renderOrder = 3;
    const smoke = cloud(e, 14, 'smoke', false);
    const sparks = cloud(e, 16, 'glow', true, { colors: pal(0xffffff, 0xea80fc, 0xb388ff, 0xffd740) });
    const reach = e.bound + D;
    smoke.geo.boundingSphere.radius = sparks.geo.boundingSphere.radius = reach;
    e.g.add(sun, rays, rings, smoke.pts, sparks.pts);
    const hx = e.width * 0.46 + 0.08 * e.s; // 光環貼住身（橢圓）
    const hz = e.depth * 0.46 + 0.08 * e.s;
    return {
      anchor: smoke.pts,
      secondary: [rays],
      big: [rays, rings], // 🧩 Issue #39：疊咗幾種變異又唔係主角 → 收埋呢啲大件嘢（淨係留細記號）
      update(t, mul) {
        // 黑太陽：喺頭頂後面少少（以鏡頭計），永遠喺佢背後、唔會遮住隻寵物
        awayDir(e);
        sunPos.set(e.c.x + _dir.x * e.R * 0.55, e.maxY + D * 0.15 + Math.sin(t * 1.4 + e.seed * 5) * 0.03 * e.s, e.c.z + _dir.z * e.R * 0.55);
        sun.position.copy(sunPos);
        rays.position.copy(sunPos);
        const pulse = 1 + 0.05 * Math.sin(t * 3 + e.seed * 5);
        rays.scale.setScalar(D * 1.75 * (1 + 0.07 * Math.sin(t * 2.2 + e.seed * 3)));
        sun.scale.setScalar(D * (1 + 0.03 * Math.sin(t * 4)));
        // 一條平平貼腰、一條斜少少，反方向轉
        setInst(rings, 0, e.c.x, e.minY + e.H * 0.45, e.c.z, Math.PI / 2, 0, t * 1.4, hx * pulse, hz * pulse, hx);
        setInst(rings, 1, e.c.x, e.minY + e.H * 0.58, e.c.z, Math.PI / 2 + 0.35, 0.2, -t * 1.9, hx * 0.9 * (2 - pulse), hz * 0.9 * (2 - pulse), hx * 0.6);
        rings.instanceMatrix.needsUpdate = true;
        const n = cnt(14, mul);
        for (let i = 0; i < n; i++) {
          flameParticle(e, smoke, i, t, { speed: 0.4, spread: 0.9, rise: 0.45, big: 0.55, stops: ECLIPSE_SMOKE });
          smoke.alpha[i] *= 0.7;
        }
        flush(smoke, n, true);
        // 光點由身邊螺旋吸入黑太陽
        const m = cnt(16, mul);
        const S = sparks.seeds;
        for (let i = 0; i < m; i++) {
          const u = fract(t * (0.35 + S[i * 4 + 1] * 0.25) + S[i * 4 + 2]);
          const k = u * u;
          const a = S[i * 4] * TAU + u * 2.5;
          const r0 = e.R * 1.05 * (1 - k);
          const y0 = e.minY + S[i * 4 + 3] * e.H;
          sparks.pos[i * 3] = e.c.x + Math.cos(a) * r0 + (sunPos.x - e.c.x) * k;
          sparks.pos[i * 3 + 1] = y0 + (sunPos.y - y0) * k;
          sparks.pos[i * 3 + 2] = e.c.z + Math.sin(a) * r0 + (sunPos.z - e.c.z) * k;
          sparks.size[i] = e.s * 0.09 * (1 - 0.5 * k);
          sparks.alpha[i] = Math.sin(Math.PI * u);
        }
        flush(sparks, m);
      },
    };
  },

  spectral(e) {
    const ghostGeo = ghostGeometry(e.model);
    let echoes = null;
    if (ghostGeo) {
      echoes = instanced(e, ghostGeo, MAT.ghost, 3);
      echoes.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(9), 3).setUsage(THREE.DynamicDrawUsage);
      echoes.renderOrder = 2;
      echoes.boundingSphere.radius = e.bound + e.depth;
      e.g.add(echoes);
    }
    const wisps = cloud(e, 24, 'glow', false, { colors: pal(0x00e5ff, 0x84ffff, 0x18ffff, 0xe0ffff).map((c) => c.multiplyScalar(1.3)) });
    e.g.add(wisps.pts);
    const tint = lin(0x4dd0e1);
    return {
      anchor: wisps.pts,
      secondary: echoes ? [echoes] : [],
      big: echoes ? [echoes] : [], // 🧩 Issue #39：疊咗幾種變異又唔係主角 → 收埋呢啲大件嘢（淨係留細記號）
      update(t, mul) {
        if (echoes && echoes.visible) {
          const n = quality === 0 ? 1 : 3;
          echoes.count = n;
          for (let k = 0; k < n; k++) {
            // 分身：由身體慢慢飄去後面、飄高少少、變大少少、淡出
            const u = fract(t * 0.5 + k / 3 + e.seed);
            const sc = 1 + 0.14 * u;
            const side = Math.sin(t * 1.7 + k * 2.1) * 0.12 * e.s;
            const ox = e.c.x + side;
            const oy = e.c.y + u * e.H * 0.25;
            const oz = e.c.z + u * e.depth * 0.55;
            // 以身體中心放大：T(o) S T(-c)
            _m.makeScale(sc, sc, sc);
            _m.setPosition(ox - e.c.x * sc, oy - e.c.y * sc, oz - e.c.z * sc);
            echoes.setMatrixAt(k, _m);
            const k2 = smooth(0, 0.12, u) * Math.pow(1 - u, 1.5) * 0.55;
            echoes.instanceColor.setXYZ(k, tint.r * k2, tint.g * k2, tint.b * k2);
          }
          echoes.instanceMatrix.needsUpdate = true;
          echoes.instanceColor.needsUpdate = true;
        }
        const n = cnt(24, mul);
        const S = wisps.seeds;
        for (let i = 0; i < n; i++) {
          const dir = S[i * 4 + 3] > 0.5 ? 1 : -1;
          const u = fract(t * 0.16 * (0.7 + S[i * 4 + 1] * 0.6) + S[i * 4 + 2]);
          const ang = S[i * 4] * TAU + t * (0.6 + 0.5 * S[i * 4 + 1]) * dir;
          const rr = e.R * (0.85 + 0.3 * Math.sin(t * 1.1 + S[i * 4 + 2] * 9));
          wisps.pos[i * 3] = e.c.x + Math.cos(ang) * rr;
          wisps.pos[i * 3 + 1] = e.minY + u * e.H * 1.35;
          wisps.pos[i * 3 + 2] = e.c.z + Math.sin(ang) * rr;
          wisps.size[i] = e.s * (0.16 + 0.1 * Math.sin(t * 3 + i));
          wisps.alpha[i] = Math.sin(Math.PI * u) * (0.55 + 0.45 * Math.sin(t * 5 + i * 1.7));
        }
        flush(wisps, n);
      },
    };
  },

  phantom(e) {
    const smoke = cloud(e, 26, 'smoke', false, { colors: pal(0x5e35b1, 0x7c4dff, 0x6a1b9a, 0x9575cd) }); // Issue #25 polish：以前深色煙似一嚿嚿泥，而家光啲、紫啲
    const sparks = cloud(e, 15, 'glow', true, { colors: pal(0xb388ff, 0xe1bee7, 0x7c4dff) });
    sparks.col.set([0.7, 0.5, 1], 0);
    const ring = new THREE.Mesh(ringGeo, MAT.phantomRing.clone()); // 自己一份：每隻寵物閃嘅時間唔同
    e.own.push(ring.material);
    ring.visible = false;
    ring.renderOrder = 3;
    e.g.add(smoke.pts, sparks.pts, ring);
    const period = 4.5 + e.seed * 3;
    return {
      anchor: smoke.pts,
      big: [ring], // 🧩 Issue #39：疊咗幾種變異又唔係主角 → 收埋呢啲大件嘢（淨係留細記號）
      update(t, mul) {
        const n = cnt(26, mul);
        const S = smoke.seeds;
        for (let i = 0; i < n; i++) {
          // 紫煙：螺旋升上去，越升越大越淡
          const u = fract(t * 0.32 * (0.8 + S[i * 4 + 1] * 0.4) + S[i * 4 + 2]);
          const ang = S[i * 4] * TAU + u * 4 + t * 0.8;
          const rr = e.R * (0.55 + 0.3 * u);
          smoke.pos[i * 3] = e.c.x + Math.cos(ang) * rr;
          smoke.pos[i * 3 + 1] = e.minY + u * e.H * 1.1;
          smoke.pos[i * 3 + 2] = e.c.z + Math.sin(ang) * rr;
          smoke.size[i] = e.s * (0.25 + 0.45 * u);
          smoke.alpha[i] = Math.sin(Math.PI * u) * 0.7;
        }
        flush(smoke, n);
        // 瞬間移動：每 period 秒一次
        const ph = fract(t / period + e.seed);
        const blink = ph * period; // 呢次閃咗幾耐（秒）
        const m = cnt(14, mul);
        const P = sparks.seeds;
        for (let i = 1; i <= m; i++) {
          const ang = P[i * 4] * TAU + t * (2 + P[i * 4 + 1] * 2);
          const rr = e.R * (0.6 + 0.35 * P[i * 4 + 2]);
          sparks.pos[i * 3] = e.c.x + Math.cos(ang) * rr;
          sparks.pos[i * 3 + 1] = e.minY + e.H * (0.15 + 0.8 * fract(P[i * 4 + 3] + t * 0.2));
          sparks.pos[i * 3 + 2] = e.c.z + Math.sin(ang) * rr;
          sparks.size[i] = e.s * 0.1;
          sparks.alpha[i] = 0.5 + 0.5 * Math.sin(t * 8 + i);
        }
        // 第 0 粒 = 瞬移閃光
        const flashK = blink < 0.45 ? 1 - blink / 0.45 : 0;
        sparks.pos[0] = e.c.x;
        sparks.pos[1] = e.c.y;
        sparks.pos[2] = e.c.z;
        sparks.size[0] = e.s * (1 + 2.2 * (1 - flashK)) * 1.2;
        sparks.alpha[0] = flashK * 0.9;
        flush(sparks, m + 1);
        // 紫色光圈由腳掃到頭
        ring.visible = blink < 0.5;
        if (ring.visible) {
          const k = blink / 0.5;
          ring.position.set(e.c.x, e.minY + k * e.H * 1.05, e.c.z);
          ring.rotation.set(Math.PI / 2, 0, t * 6);
          ring.scale.setScalar(e.R * (0.95 - 0.25 * k));
          ring.material.opacity = 1 - k * 0.7;
        }
        // 寵物消失一下下（0.05–0.17 秒）
        setHidden(e, blink > 0.05 && blink < 0.17);
      },
    };
  },

  meteoric(e) {
    const rocks = instanced(e, rockGeo, MAT.rock, 4);
    const crystals = instanced(e, crystalGeo, MAT.crystal, 6);
    const pts = cloud(e, 4 * 7 + 14, 'glow', true);
    // 尾巴顏色：頭白藍、尾深藍；火花：光青色
    const head = lin(0xb3e5fc);
    const tail = lin(0x2962ff);
    for (let k = 0; k < 4; k++) for (let j = 0; j < 7; j++) {
      _col.copy(head).lerp(tail, j / 6);
      pts.col.set([_col.r, _col.g, _col.b], (k * 7 + j) * 3);
    }
    for (let i = 28; i < pts.n; i++) pts.col.set([0.55, 0.9, 1], i * 3);
    const incl = [0.35, -0.55, 0.85, -0.2];
    const crystalAt = Array.from({ length: 6 }, (_, i) => ({ a: (i / 6) * TAU + Math.random() * 0.5, sz: 0.2 + Math.random() * 0.14, tilt: 0.25 + Math.random() * 0.3 }));
    e.g.add(rocks, crystals, pts.pts);
    const orbit = (k, time, out) => {
      const a = time * 1.5 * (1 + 0.15 * k) + (k * Math.PI) / 2;
      const r = e.R * 1.0;
      const x = Math.cos(a) * r;
      const z0 = Math.sin(a) * r;
      const inc = incl[k];
      out.set(e.c.x + x, e.c.y + z0 * Math.sin(inc) * 0.6, e.c.z + z0 * Math.cos(inc));
      return out;
    };
    return {
      anchor: pts.pts,
      secondary: [crystals],
      big: [crystals], // 🧩 Issue #39：疊咗幾種變異又唔係主角 → 收埋呢啲大件嘢（淨係留細記號）
      update(t, mul) {
        const nRocks = mul < 0.3 ? 2 : 4;
        rocks.count = nRocks;
        for (let k = 0; k < nRocks; k++) {
          orbit(k, t, _p);
          setInst(rocks, k, _p.x, _p.y, _p.z, t * 2 + k, t * 3, 0, e.s * 0.15);
          // 尾巴：之前嘅位置
          for (let j = 0; j < 7; j++) {
            orbit(k, t - j * 0.045, _p);
            const i = k * 7 + j;
            pts.pos.set([_p.x, _p.y, _p.z], i * 3);
            pts.size[i] = e.s * (0.32 - j * 0.035);
            pts.alpha[i] = 1 - j / 7;
          }
        }
        for (let i = nRocks * 7; i < 28; i++) pts.alpha[i] = 0;
        rocks.instanceMatrix.needsUpdate = true;
        // 電火花：身邊隨機位置一閃即逝
        const m = cnt(14, mul);
        const S = pts.seeds;
        for (let j = 0; j < m; j++) {
          const i = 28 + j;
          const tick = Math.floor(t * 7 + S[i * 4] * 10);
          const h1 = fract(Math.sin(tick * 12.9898 + i * 78.233) * 43758.5);
          const h2 = fract(Math.sin(tick * 39.346 + i * 11.135) * 43758.5);
          const h3 = fract(Math.sin(tick * 73.156 + i * 5.789) * 43758.5);
          const a = h1 * TAU;
          pts.pos.set([e.c.x + Math.cos(a) * e.R * (0.7 + 0.3 * h3), e.minY + h2 * e.H * 1.05, e.c.z + Math.sin(a) * e.R * (0.7 + 0.3 * h3)], i * 3);
          pts.size[i] = e.s * 0.13;
          pts.alpha[i] = Math.pow(1 - fract(t * 7 + S[i * 4] * 10), 2);
        }
        flush(pts, 28 + m);
        if (crystals.visible) {
          crystalAt.forEach(({ a, sz, tilt }, i) => {
            const r = e.R * 0.95;
            setInst(crystals, i, e.c.x + Math.cos(a) * r, e.minY + (0.02 + Math.sin(t * 2 + i) * 0.05) * e.s, e.c.z + Math.sin(a) * r, Math.sin(a) * tilt, t * 0.6 + i, -Math.cos(a) * tilt, e.s * sz * 1.6, e.s * sz * 1.6, e.s * sz * 1.6, 'XYZ');
          });
          crystals.instanceMatrix.needsUpdate = true;
        }
      },
    };
  },

  astral(e) {
    // 星環喺一個斜咗嘅 group 入面成個轉（唔使逐粒計位置）
    const tiltG = new THREE.Group();
    tiltG.position.copy(e.c);
    tiltG.rotation.set(0.42 + e.layer * 0.25, 0, 0.28);
    const spin = new THREE.Group();
    tiltG.add(spin);
    const N = 44;
    const stars = cloud(e, N, 'star', true, { colors: pal(0xffffff, 0xf8bbd0, 0xd1c4e9, 0x80d8ff, 0xea80fc), center: V(0, 0, 0), radius: e.bound });
    const angles = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU + (stars.seeds[i * 4] - 0.5) * 0.12;
      const r = e.R * (0.95 + 0.2 * stars.seeds[i * 4 + 1]);
      angles.push(a);
      stars.pos.set([Math.cos(a) * r, (stars.seeds[i * 4 + 2] - 0.5) * e.H * 0.14, Math.sin(a) * r], i * 3);
      stars.size[i] = e.s * (0.1 + 0.2 * Math.pow(stars.seeds[i * 4 + 3], 2));
    }
    stars.geo.attributes.position.needsUpdate = true;
    stars.geo.attributes.aSize.needsUpdate = true;
    // 星座：幾組 3–4 粒相鄰嘅星連埋
    const seg = [];
    for (let start = 0; start < N - 4; start += 9) for (let j = start; j < start + 3; j++) seg.push(...stars.pos.slice(j * 3, j * 3 + 3), ...stars.pos.slice((j + 1) * 3, (j + 1) * 3 + 3));
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
    lg.boundingSphere = new THREE.Sphere(V(0, 0, 0), e.bound);
    e.own.push(lg);
    const lines = new THREE.LineSegments(lg, MAT.starLines);
    lines.renderOrder = 2;
    spin.add(stars.pts, lines);
    const neb = new THREE.Sprite(MAT.nebula);
    neb.renderOrder = 1;
    e.g.add(neb, tiltG);
    return {
      anchor: stars.pts,
      secondary: [lines, neb],
      big: [lines, neb], // 🧩 Issue #39：疊咗幾種變異又唔係主角 → 收埋呢啲大件嘢（淨係留細記號）
      update(t, mul) {
        spin.rotation.y = t * 0.35 * (e.layer % 2 ? -1 : 1);
        const n = cnt(N, mul);
        const S = stars.seeds;
        for (let i = 0; i < n; i++) stars.alpha[i] = 0.35 + 0.65 * Math.abs(Math.sin(t * (1.2 + 3 * S[i * 4 + 1]) + S[i * 4 + 2] * 20));
        stars.geo.setDrawRange(0, n);
        stars.geo.attributes.aAlpha.needsUpdate = true;
        awayDir(e); // 星雲放喺寵物後面（以鏡頭計）
        neb.position.set(e.c.x + _dir.x * e.R * 0.8, e.c.y + e.H * 0.1, e.c.z + _dir.z * e.R * 0.8);
        neb.scale.setScalar(e.R * 1.8 * (1 + 0.06 * Math.sin(t * 1.3 + e.seed * 4)));
      },
    };
  },

  // 🌠 AURORA（Issue #33 Snowy Bunker Frozen Shop：Aurora Shard）：頭頂三條郁緊嘅北極光簾（綠 → 青 → 紫）+ 細雪光點慢慢跌
  aurora(e) {
    const N = 96;
    const cur = cloud(e, N, 'glow', true, { colors: pal(0x69f0ae, 0x64ffda, 0x18ffff, 0x40c4ff, 0xb388ff, 0xea80fc), center: V(0, 0, 0), radius: e.bound });
    const hold = new THREE.Group();
    hold.position.set(e.c.x, e.minY + e.H * 1.05, e.c.z);
    hold.add(cur.pts);
    const flakes = cloud(e, 26, 'glow', true, { colors: pal(0xffffff, 0xb2ebf2), center: V(0, 0, 0), radius: e.bound });
    const fall = new THREE.Group();
    fall.position.set(e.c.x, e.minY, e.c.z);
    fall.add(flakes.pts);
    e.g.add(hold, fall);
    return {
      anchor: cur.pts,
      secondary: [flakes.pts],
      update(t, mul) {
        const S = cur.seeds;
        const n = cnt(N, mul);
        for (let i = 0; i < n; i++) {
          const band = i % 3; // 三條簾
          const u = S[i * 4] * 2 - 1; // -1..1 沿住簾
          const x = u * e.R * 1.1;
          const z = (band - 1) * e.R * 0.32 + Math.sin(u * 3 + t * 0.9 + band * 2) * e.R * 0.25;
          const y = S[i * 4 + 1] * e.H * 0.4 + Math.sin(u * 5 - t * 1.6 + band) * e.H * 0.05;
          cur.pos.set([x, y, z], i * 3);
          cur.size[i] = e.s * (0.1 + 0.16 * S[i * 4 + 2]) * (1 - S[i * 4 + 1] * 0.5);
          cur.alpha[i] = (0.25 + 0.6 * Math.max(0, Math.sin(t * (0.6 + S[i * 4 + 3]) + u * 4 + band * 1.7))) * (1 - S[i * 4 + 1] * 0.6);
        }
        cur.geo.setDrawRange(0, n);
        cur.geo.attributes.position.needsUpdate = true;
        cur.geo.attributes.aSize.needsUpdate = true;
        cur.geo.attributes.aAlpha.needsUpdate = true;
        const F = flakes.seeds;
        for (let i = 0; i < 26; i++) {
          const k = (t * (0.12 + F[i * 4] * 0.1) + F[i * 4 + 1]) % 1;
          const a = F[i * 4 + 2] * Math.PI * 2 + t * 0.3;
          const r = e.R * (0.35 + 0.6 * F[i * 4 + 3]);
          flakes.pos.set([Math.cos(a) * r, e.H * (1.1 - k * 1.1), Math.sin(a) * r], i * 3);
          flakes.size[i] = e.s * 0.08;
          flakes.alpha[i] = Math.sin(k * Math.PI) * 0.9;
        }
        flakes.geo.attributes.position.needsUpdate = true;
        flakes.geo.attributes.aSize.needsUpdate = true;
        flakes.geo.attributes.aAlpha.needsUpdate = true;
        hold.position.set(e.c.x, e.minY + e.H * 1.05, e.c.z);
        fall.position.set(e.c.x, e.minY, e.c.z);
      },
    };
  },

  // 🌌 COSMIC（Issue #31 Admin Abuse「Cosmic Weather」）：腳底一個慢慢轉嘅螺旋銀河 + 三粒細星球圍住寵物轉
  cosmic(e) {
    const N = 70;
    const gal = cloud(e, N, 'glow', true, { colors: pal(0xb388ff, 0x7c4dff, 0x18ffff, 0xff80ab, 0xffd740, 0xffffff), center: V(0, 0, 0), radius: e.bound });
    const disc = new THREE.Group();
    disc.position.set(e.c.x, e.minY + e.H * 0.08, e.c.z);
    disc.rotation.x = 0.12;
    const spin = new THREE.Group();
    disc.add(spin);
    for (let i = 0; i < N; i++) {
      const S = gal.seeds;
      const arm = i % 2;
      const u = Math.pow(S[i * 4], 0.7); // 0 = 中間、1 = 外面
      const a = arm * Math.PI + u * 4.2 + (S[i * 4 + 1] - 0.5) * 0.5;
      const r = e.R * (0.15 + 0.95 * u);
      gal.pos.set([Math.cos(a) * r, (S[i * 4 + 2] - 0.5) * e.s * 0.08, Math.sin(a) * r], i * 3);
      gal.size[i] = e.s * (0.1 + 0.28 * (1 - u) * S[i * 4 + 3] + (i < 4 ? 0.3 : 0));
    }
    gal.geo.attributes.position.needsUpdate = true;
    gal.geo.attributes.aSize.needsUpdate = true;
    gal.geo.attributes.aColor.needsUpdate = true;
    spin.add(gal.pts);
    const planets = instanced(e, eyeBallGeo, MAT.planet, 3);
    planets.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array([0.7, 0.45, 1, 0.3, 0.9, 1, 1, 0.75, 0.3]), 3);
    const neb = new THREE.Sprite(MAT.nebula);
    neb.renderOrder = 1;
    e.g.add(neb, disc, planets);
    return {
      anchor: gal.pts,
      secondary: [planets, neb],
      big: [neb, disc], // 🧩 Issue #39：疊咗幾種變異又唔係主角 → 收埋呢啲大件嘢（淨係留細記號）
      update(t, mul) {
        spin.rotation.y = -t * 0.5;
        const S = gal.seeds;
        const n = cnt(N, mul);
        for (let i = 0; i < n; i++) gal.alpha[i] = 0.45 + 0.55 * Math.abs(Math.sin(t * (0.8 + 2 * S[i * 4 + 1]) + S[i * 4 + 2] * 30));
        gal.geo.setDrawRange(0, n);
        gal.geo.attributes.aAlpha.needsUpdate = true;
        for (let k = 0; k < 3; k++) {
          const a = t * (0.7 + k * 0.35) + k * 2.1 + e.seed * 6;
          const r = e.R * (0.9 + k * 0.14);
          setInst(planets, k, e.c.x + Math.cos(a) * r, e.minY + e.H * (0.35 + 0.25 * k) + Math.sin(t * 1.3 + k) * e.s * 0.1, e.c.z + Math.sin(a) * r, 0, t, 0, e.s * (0.09 + 0.04 * k));
        }
        planets.instanceMatrix.needsUpdate = true;
        awayDir(e);
        neb.position.set(e.c.x + _dir.x * e.R * 0.7, e.c.y, e.c.z + _dir.z * e.R * 0.7);
        neb.scale.setScalar(e.R * 1.7 * (1 + 0.08 * Math.sin(t * 1.1 + e.seed * 4)));
      },
    };
  },

  demonic(e) {
    const dark = cloud(e, 18, 'flame', false);
    const red = cloud(e, 32, 'flame', false);
    red.pts.renderOrder = 3; // 紅火畫喺黑火前面
    for (let i = 22; i < 32; i++) red.col.set([1, 0.25, 0.1], i * 3);
    const horns = instanced(e, hornGeo, MAT.horn, 2);
    horns.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(6).fill(1), 3).setUsage(THREE.DynamicDrawUsage);
    const wings = instanced(e, wingGeo, MAT.wing, 2);
    const runes = new THREE.Mesh(unitPlane, MAT.runes);
    runes.position.set(e.c.x, e.minY + (0.03 + e.layer * 0.008) * e.s, e.c.z);
    runes.renderOrder = 1;
    if (e.layer === 0) e.g.add(runes);
    e.g.add(dark.pts, red.pts, horns, wings);
    const hx = e.width * 0.17;
    const hornS = e.s * 0.6;
    const wingS = e.s * 0.75;
    return {
      anchor: red.pts,
      secondary: [wings],
      big: [wings], // 🧩 Issue #39：疊咗幾種變異又唔係主角 → 收埋呢啲大件嘢（淨係留細記號）
      update(t, mul) {
        const n = cnt(18, mul);
        for (let i = 0; i < n; i++) flameParticle(e, dark, i, t, { speed: 0.8, spread: 0.85, rise: 0.7, big: 0.7, stops: DARK_STOPS });
        flush(dark, n, true);
        const m = cnt(22, mul);
        for (let i = 0; i < m; i++) flameParticle(e, red, i, t, { speed: 1.05, spread: 0.85, rise: 0.75, big: 0.6, stops: DEMON_STOPS });
        const k = cnt(10, mul);
        for (let j = 0; j < k; j++) emberParticle(e, red, m + j, t, { speed: 0.45, size: 0.09 });
        flush(red, m + k, true);
        // 角：上下郁少少，一閃一閃
        const glow = 0.85 + 0.35 * Math.abs(Math.sin(t * 2.2 + e.seed * 6));
        for (const [i, side] of [[0, -1], [1, 1]]) {
          setInst(horns, i, e.c.x + side * hx, e.maxY - 0.04 * e.s + Math.sin(t * 2.4 + i) * 0.03 * e.s, e.c.z - e.depth * 0.18, 0, 0, side * -0.25, side * hornS, hornS, hornS);
          horns.instanceColor.setXYZ(i, glow, glow, glow);
        }
        horns.instanceMatrix.needsUpdate = true;
        horns.instanceColor.needsUpdate = true;
        // 蝙蝠翼：喺背脊（身體頂、偏後），快快拍
        if (wings.visible) {
          const flap = 0.4 + 0.45 * Math.sin(t * 10 + e.seed * 7); // 翼向後拍拍下
          for (const [i, side] of [[0, -1], [1, 1]]) setInst(wings, i, e.c.x + side * e.width * 0.1, e.maxY - e.H * 0.3, e.c.z + e.depth * 0.15, 0, -side * flap, side * 0.35, side * wingS, wingS, wingS, 'XYZ');
          wings.instanceMatrix.needsUpdate = true;
        }
        runes.scale.setScalar(e.R * 2.0);
        runes.rotation.y = t * 0.4;
      },
    };
  },
  // ⏳ Time：可愛搖搖眼 + 時鐘光環 + 地上時鐘圈 + 星光
  time(e) {
    const head = findHead(e);
    // 地上時鐘圈（慢慢轉）
    const dial = new THREE.Mesh(unitPlane, MAT.clockDial);
    dial.position.set(e.c.x, e.minY + (0.025 + e.layer * 0.008) * e.s, e.c.z);
    dial.renderOrder = 1;
    // 頭頂時鐘光環：face 永遠面向鏡頭（好似天使光環咁浮喺頭頂）
    const hr = Math.min(Math.max(0.24 * e.s, head.w * 0.62), 0.4 * e.s);
    const clock = new THREE.Group();
    const face = new THREE.Group();
    clock.add(face);
    const glow = new THREE.Mesh(glowPlaneGeo, MAT.clockGlow);
    glow.scale.setScalar(3.1);
    glow.renderOrder = 1;
    const ring = new THREE.Mesh(clockRingGeo, MAT.clockGold);
    const inner = new THREE.Mesh(clockInnerGeo, MAT.clockWhite);
    const ticks = new THREE.Mesh(clockTickGeo, MAT.clockGold);
    const hourHand = new THREE.Mesh(clockHourGeo, MAT.clockGold);
    const minHand = new THREE.Mesh(clockMinGeo, MAT.clockCyan);
    const dot = new THREE.Mesh(clockDotGeo, MAT.clockWhite);
    face.add(glow, ring, inner, ticks, hourHand, minHand, dot);
    face.scale.setScalar(hr);
    const haloY = Math.max(e.maxY, head.top) + hr * 1.05;
    clock.position.set(head.x, haloY, head.z + head.d * 0.3);
    const stars = cloud(e, 26, 'star', true, { colors: pal(0xffd740, 0xfff59d, 0x18ffff, 0xffffff) });
    if (e.layer === 0) e.g.add(dial); // 疊咗幾種變異：地上淨係第一層有圈
    e.g.add(clock, stars.pts);
    // 搖搖眼：貼喺個頭（跟住個頭郁）
    const eyes = buildGooglyEyes(e, head);
    const born = { t: null };
    return {
      anchor: stars.pts,
      secondary: [dial],
      big: [clock, dial], // 🧩 Issue #39：疊咗幾種變異又唔係主角 → 收埋呢啲大件嘢（淨係留細記號）
      update(t, mul, lod = 0) {
        if (born.t == null && t > 0) born.t = t; // 第一次真正郁先開始計（整嗰陣嗰下 t = 0 唔算）
        const pop = born.t == null ? 0.001 : popIn(t - born.t); // 啱啱變／啱啱擺出嚟：眼同光環「啵」一聲彈出嚟
        // 時鐘：面向鏡頭、浮下浮下、針慢慢行
        awayDir(e);
        face.rotation.set(0.12, Math.atan2(-_dir.x, -_dir.z), 0, 'YXZ');
        clock.position.y = haloY + Math.sin(t * 1.6 + e.seed * 5) * 0.06 * e.s;
        clock.scale.setScalar(pop);
        minHand.rotation.z = -t * 1.3;
        hourHand.rotation.z = -t * 0.11 - e.seed * 6;
        dial.scale.setScalar(e.R * 2.0 * pop);
        dial.rotation.y = -t * 0.3;
        // 星光：慢慢螺旋升，一閃一閃
        const n = cnt(26, mul);
        const S = stars.seeds;
        for (let i = 0; i < n; i++) {
          emberParticle(e, stars, i, t, { speed: 0.22, rise: 1.25, size: 0.13 });
          stars.alpha[i] *= 0.55 + 0.45 * Math.abs(Math.sin(t * (2 + 3 * S[i * 4 + 1]) + S[i * 4 + 2] * 30));
        }
        flush(stars, n);
        if (eyes) {
          eyes.box.scale.setScalar(pop);
          if (lod < 2) wobbleEyes(eyes, t);
        }
      },
    };
  },
  // 🤠 Tame：牛仔帽 + 轉緊嘅套索 + 沙塵 + 星星
  tame(e) {
    const head = findHead(e);
    // 套索：斜斜一個繩圈圍住隻寵物（腰嘅高度），繩結 + 繩尾跟住轉
    const lasso = new THREE.Group();
    const ring = new THREE.Mesh(lassoGeo, TAME_MAT.rope);
    ring.rotation.x = Math.PI / 2;
    const knot = new THREE.Mesh(lassoKnotGeo, TAME_MAT.ropeDark);
    knot.position.set(1, 0, 0);
    const tail = new THREE.Mesh(lassoTailGeo, TAME_MAT.rope);
    lasso.add(ring, knot, tail);
    const lassoR = e.R * 0.82;
    lasso.scale.setScalar(lassoR);
    const tilt = new THREE.Group(); // 斜住、慢慢「搖」（好似真係揮緊條繩）
    tilt.position.set(e.c.x, e.minY + e.H * 0.55, e.c.z);
    tilt.add(lasso);
    // 沙塵（地上一陣陣）+ 星星
    const dust = cloud(e, 14, 'smoke', false, { colors: pal(0xd7b98e, 0xc8a26e, 0xe8d3b0) });
    const stars = cloud(e, 18, 'star', true, { colors: pal(0xffd740, 0xff9e40, 0xffffff, 0xffab40) });
    e.g.add(tilt, dust.pts, stars.pts);
    // 牛仔帽：貼喺個頭（跟住個頭郁），同搖搖眼一樣嘅做法
    const parent = head.parent || e.model;
    const root = new THREE.Group();
    root.userData.isMutationAura = true;
    parent.updateMatrixWorld(true);
    new THREE.Matrix4().copy(parent.matrixWorld).invert().multiply(e.model.matrixWorld).decompose(root.position, root.quaternion, root.scale);
    const hat = new THREE.Group();
    const hatS = Math.min(Math.max(head.w * 0.78, 0.2 * e.s), 0.52 * e.s); // 帽簷半徑（Issue #25 polish：大啲，一眼睇到）
    hat.position.set(head.x, head.top - hatS * 0.08, head.z + head.d * 0.5);
    const inner = new THREE.Group(); // 搖下搖下 + 啵一聲彈出嚟
    inner.rotation.set(-0.12, 0, 0.16); // 戴得歪歪哋：型啲
    inner.add(new THREE.Mesh(hatBrimGeo, TAME_MAT.hat), new THREE.Mesh(hatCrownGeo, TAME_MAT.hat), new THREE.Mesh(hatBandGeo, TAME_MAT.band));
    const star = new THREE.Mesh(hatStarGeo, TAME_MAT.star);
    star.position.set(0, 0.32, -0.535);
    star.rotation.y = Math.PI;
    inner.add(star);
    inner.scale.setScalar(hatS);
    hat.add(inner);
    root.add(hat);
    root.traverse((o) => {
      o.castShadow = false;
      o.receiveShadow = false;
    });
    parent.add(root);
    const born = { t: null };
    return {
      anchor: stars.pts,
      secondary: [tilt],
      big: [tilt], // 🧩 Issue #39：疊咗幾種變異又唔係主角 → 收埋呢啲大件嘢（淨係留細記號）
      update(t, mul) {
        if (born.t == null && t > 0) born.t = t;
        const pop = born.t == null ? 0.001 : popIn(t - born.t);
        inner.scale.setScalar(hatS * pop * (e.mini ? 0.75 : 1));
        inner.rotation.z = 0.16 + Math.sin(t * 2.1 + e.seed * 7) * 0.06;
        hat.position.y = head.top - hatS * 0.08 + Math.abs(Math.sin(t * 3 + e.seed * 4)) * 0.03 * e.s; // 帽仔彈下彈下
        // 套索：轉 + 斜斜咁搖（precess）
        lasso.rotation.y = t * 4.2;
        tilt.rotation.set(Math.sin(t * 1.3 + e.seed * 5) * 0.18, 0, Math.cos(t * 1.3 + e.seed * 5) * 0.18);
        tilt.scale.setScalar(pop);
        // 沙塵：喺腳邊冒出嚟、慢慢散開
        const n = cnt(14, mul);
        const D = dust.seeds;
        for (let i = 0; i < n; i++) {
          const u = fract(t * 0.35 * (0.7 + D[i * 4 + 1] * 0.6) + D[i * 4 + 2]);
          const a = D[i * 4] * TAU;
          const rr = e.R * (0.6 + u * 0.8);
          dust.pos[i * 3] = e.c.x + Math.cos(a) * rr;
          dust.pos[i * 3 + 1] = e.minY + 0.05 * e.s + u * 0.35 * e.s;
          dust.pos[i * 3 + 2] = e.c.z + Math.sin(a) * rr;
          dust.size[i] = e.s * (0.25 + u * 0.45);
          dust.alpha[i] = Math.sin(Math.PI * u) * 0.3;
        }
        flush(dust, n);
        // 星星：沿住套索閃（同一個圈），一閃一閃
        const m = cnt(18, mul);
        const S = stars.seeds;
        for (let i = 0; i < m; i++) {
          if (i % 2) {
            emberParticle(e, stars, i, t, { speed: 0.3, rise: 1.3, size: 0.12 });
          } else {
            const a = S[i * 4] * TAU + t * 4.2;
            const y = e.minY + e.H * 0.55;
            stars.pos[i * 3] = e.c.x + Math.cos(a) * lassoR;
            stars.pos[i * 3 + 1] = y + Math.sin(a + t) * lassoR * 0.25;
            stars.pos[i * 3 + 2] = e.c.z - Math.sin(a) * lassoR;
            stars.size[i] = 0.11 * e.s;
            stars.alpha[i] = 0.4 + 0.6 * Math.abs(Math.sin(t * 5 + S[i * 4 + 2] * 30));
          }
          stars.alpha[i] *= 0.55 + 0.45 * Math.abs(Math.sin(t * (2 + 3 * S[i * 4 + 1]) + S[i * 4 + 2] * 30));
        }
        flush(stars, m);
      },
    };
  },

  // 🎁 PRESENT（Issue #25：Santa Parade 禮物 → Present Shard）：成隻寵物好似包咗做禮物 —— 兩條紅絲帶十字咁包住（金邊）、
  //    頂上一個大蝴蝶結（會彈）、三個細禮物盒圍住轉、紅／金／綠閃星
  present(e) {
    const hx = Math.max(e.width * 0.52, 0.2 * e.s);
    const hz = Math.max(e.depth * 0.52, 0.2 * e.s);
    const hy = Math.max(e.H * 0.52, 0.2 * e.s);
    const bw = Math.max(0.1 * e.s, Math.min(hx, hz) * 0.18); // 絲帶闊
    const wrap = new THREE.Group();
    wrap.position.set(e.c.x, e.minY + hy * 0.98, e.c.z);
    const bands = [];
    for (const axis of ['x', 'z']) {
      for (const [m, w] of [[PRESENT_MAT.ribbon, bw], [PRESENT_MAT.gold, bw * 1.35]]) {
        const b = new THREE.Mesh(presentBandGeo, m);
        // axis 'x'：圈喺 y-z 平面（前後兜過背脊）；'z'：圈喺 x-y 平面（左右兜）
        if (axis === 'x') {
          b.rotation.z = Math.PI / 2;
          b.scale.set(hy * (m === PRESENT_MAT.gold ? 0.995 : 1.0), w, hz * (m === PRESENT_MAT.gold ? 0.995 : 1.0));
        } else {
          b.rotation.x = Math.PI / 2;
          b.scale.set(hx * (m === PRESENT_MAT.gold ? 0.995 : 1.0), w, hy * (m === PRESENT_MAT.gold ? 0.995 : 1.0));
        }
        b.renderOrder = 2;
        wrap.add(b);
        bands.push(b);
      }
    }
    // 蝴蝶結：兩個圈 + 中間個結 + 兩條尾（坐喺絲帶交叉點，即係頂）
    const bow = new THREE.Group();
    const bowS = Math.max(0.24 * e.s, Math.min(hx, hz) * 0.6);
    const inner = new THREE.Group();
    for (const sd of [-1, 1]) {
      const loop = new THREE.Mesh(presentLoopGeo, PRESENT_MAT.ribbon);
      loop.position.set(sd * 0.5, 0.28, 0);
      loop.rotation.set(0, 0, sd * 0.55);
      loop.scale.set(1, 0.8, 0.8);
      const tail = new THREE.Mesh(presentTailGeo, PRESENT_MAT.ribbon);
      tail.position.set(sd * 0.12, 0.05, -0.12);
      tail.rotation.set(-0.5, 0, sd * 0.5);
      inner.add(loop, tail);
    }
    const knot = new THREE.Mesh(presentKnotGeo, PRESENT_MAT.gold);
    knot.position.y = 0.2;
    inner.add(knot);
    inner.scale.setScalar(bowS);
    bow.add(inner);
    bow.position.set(e.c.x, e.minY + hy * 1.96, e.c.z);
    // 細禮物盒（三個圍住轉）
    const gifts = [0, 1, 2].map((k) => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(presentBoxGeo, PRESENT_MAT.boxes[k % PRESENT_MAT.boxes.length]));
      const s1 = new THREE.Mesh(presentStripGeo, PRESENT_MAT.gold);
      const s2 = new THREE.Mesh(presentStripGeo, PRESENT_MAT.gold);
      s2.rotation.y = Math.PI / 2;
      g.add(s1, s2);
      g.scale.setScalar(Math.max(0.11 * e.s, e.R * 0.15));
      return g;
    });
    const sparks = cloud(e, 22, 'star', true, { colors: pal(0xff1744, 0xffd54f, 0x69f0ae, 0xffffff) });
    e.g.add(wrap, bow, ...gifts, sparks.pts);
    const born = { t: null };
    return {
      anchor: sparks.pts,
      secondary: gifts,
      big: [wrap], // 🧩 Issue #39：疊咗幾種變異又唔係主角 → 收埋呢啲大件嘢（淨係留細記號）
      update(t, mul) {
        if (born.t == null && t > 0) born.t = t;
        const pop = born.t == null ? 0.001 : popIn(t - born.t);
        wrap.scale.setScalar(pop);
        // 蝴蝶結：輕輕彈下彈下、擰少少
        const bob = Math.abs(Math.sin(t * 2.6 + e.seed * 5));
        const bs = bowS * pop * (e.mini ? 0.55 : 1); // 🧩 Issue #39：唔係主角 → 細個蝴蝶結
        inner.scale.set(bs * (1 + bob * 0.08), bs * (1 - bob * 0.06), bs);
        bow.rotation.y = Math.sin(t * 1.2 + e.seed * 3) * 0.25;
        PRESENT_MAT.ribbon.emissiveIntensity = 0.45 + 0.2 * Math.sin(t * 3);
        // 細禮物盒：一圈慢慢轉、上上落落、自己轉
        gifts.forEach((g, k) => {
          const a = t * 0.8 + (k / 3) * TAU + e.seed * TAU;
          g.position.set(e.c.x + Math.cos(a) * e.R * 1.0, e.minY + e.H * (0.45 + 0.25 * Math.sin(t * 1.6 + k * 2)), e.c.z + Math.sin(a) * e.R * 1.0);
          g.rotation.set(0.3, t * 1.5 + k, 0.2);
        });
        // 閃星：喺絲帶附近一閃一閃
        const n = cnt(22, mul);
        const S = sparks.seeds;
        for (let i = 0; i < n; i++) {
          const u = fract(t * (0.4 + S[i * 4 + 1] * 0.4) + S[i * 4 + 2]);
          const a = S[i * 4] * TAU;
          const onX = i % 2;
          sparks.pos[i * 3] = e.c.x + (onX ? 0 : Math.cos(a) * hx);
          sparks.pos[i * 3 + 1] = wrap.position.y + Math.sin(a) * hy + u * 0.3 * e.s;
          sparks.pos[i * 3 + 2] = e.c.z + (onX ? Math.cos(a) * hz : 0);
          sparks.size[i] = 0.13 * e.s;
          sparks.alpha[i] = Math.sin(Math.PI * u);
        }
        flush(sparks, n);
      },
    };
  },

  // 👽 ALIEN（Issue #21：Alien Mothership 繁殖機 50% 機會）：頭頂一隻細飛碟轉圈 + 綠色牽引光照住隻寵物 + 綠色光點
  alien(e) {
    const ufo = new THREE.Group();
    const saucer = new THREE.Mesh(alienSaucerGeo, ALIEN_MAT.hull);
    saucer.scale.set(1, 0.28, 1);
    const rim = new THREE.Mesh(alienRimGeo, ALIEN_MAT.rim);
    rim.rotation.x = Math.PI / 2;
    const dome = new THREE.Mesh(alienDomeGeo, ALIEN_MAT.dome);
    dome.position.y = 0.12;
    ufo.add(saucer, rim, dome);
    const lights = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      const l = new THREE.Mesh(alienLightGeo, ALIEN_MAT.light);
      l.position.set(Math.cos(a) * 0.9, -0.02, Math.sin(a) * 0.9);
      ufo.add(l);
      lights.push(l);
    }
    const beam = new THREE.Mesh(alienBeamGeo, ALIEN_MAT.beam);
    const size = Math.min(0.42 * e.s, Math.max(0.24 * e.s, e.R * 0.32)); // Issue #38：細隻啲，唔好大過個頭
    ufo.scale.setScalar(size);
    const hover = e.maxY + 0.35 * e.s + size * 0.3;
    const glow = new THREE.Mesh(unitPlane, ALIEN_MAT.ground);
    glow.position.set(e.c.x, e.minY + (0.02 + e.layer * 0.008) * e.s, e.c.z);
    glow.renderOrder = 1;
    const sparks = cloud(e, 20, 'glow', true, { colors: pal(0x76ff03, 0xb2ff59, 0x18ffff, 0xffffff) });
    if (e.layer === 0) e.g.add(glow);
    e.g.add(ufo, beam, sparks.pts);
    return {
      anchor: sparks.pts,
      secondary: [ufo, beam],
      big: [beam], // 🧩 Issue #39：疊咗幾種變異又唔係主角 → 收埋呢啲大件嘢（淨係留細記號）
      update(t, mul) {
        const a = t * 0.9 + e.seed * TAU;
        const r = e.R * 0.35;
        const ux = e.c.x + Math.cos(a) * r;
        const uz = e.c.z + Math.sin(a) * r;
        const uy = hover + Math.sin(t * 2 + e.seed * 9) * 0.08 * e.s;
        ufo.position.set(ux, uy, uz);
        ufo.rotation.y = t * 2.5;
        ufo.rotation.z = Math.sin(t * 1.7) * 0.12;
        lights.forEach((l, k) => l.scale.setScalar(0.6 + 0.6 * Math.abs(Math.sin(t * 6 + k))));
        // 牽引光：由飛碟照落隻寵物（圓錐，頂喺飛碟）
        const len = Math.max(0.1, uy - e.minY);
        beam.position.set((ux + e.c.x) / 2, e.minY + len / 2, (uz + e.c.z) / 2);
        beam.scale.set(e.R * 0.75, len, e.R * 0.75);
        ALIEN_MAT.beam.opacity = 0.16 + 0.08 * Math.sin(t * 5);
        glow.scale.setScalar(e.R * 2.0 * (1 + 0.08 * Math.sin(t * 4 + e.seed * 9)));
        // 綠色光點：沿住光柱升上飛碟
        const n = cnt(20, mul);
        const S = sparks.seeds;
        for (let i = 0; i < n; i++) {
          const u = fract(t * 0.45 * (0.6 + S[i * 4 + 1] * 0.8) + S[i * 4 + 2]);
          const ang = S[i * 4] * TAU + t;
          const rr = e.R * 0.5 * (1 - u * 0.6);
          sparks.pos[i * 3] = e.c.x + (ux - e.c.x) * u + Math.cos(ang) * rr;
          sparks.pos[i * 3 + 1] = e.minY + u * len;
          sparks.pos[i * 3 + 2] = e.c.z + (uz - e.c.z) * u + Math.sin(ang) * rr;
          sparks.size[i] = 0.1 * e.s;
          sparks.alpha[i] = Math.sin(Math.PI * u) * 0.9;
        }
        flush(sparks, n);
      },
    };
  },
  // ⚔️ GODFALL（小朋友 Issue #37）：一個跌落凡間嘅神 —— 頭頂一個破碎金光環（有缺口 + 尖刺，兩塊碎片浮喺缺口隔籬）
  // + 幾粒金色神聖碎晶圍住隻寵物慢慢轉 + 天上照落嚟一道淡淡神光 + 金光點慢慢跌落嚟 + 地上一個轉緊嘅金色符文圈
  godfall(e) {
    const head = findHead(e);
    const hr = Math.min(Math.max(0.32 * e.s, head.w * 0.8), 0.5 * e.s);
    const haloY = Math.max(e.maxY, head.top) + hr * 0.5;
    const halo = new THREE.Group();
    const tilt = new THREE.Group(); // 斜少少：一睇就知「爛咗、跌咗落嚟」
    tilt.rotation.set(Math.PI / 2 - 0.32, 0, 0.22);
    halo.add(tilt);
    const ring = new THREE.Mesh(godHaloGeo, GOD_MAT.gold);
    const spikes = new THREE.Mesh(godSpikeGeo, GOD_MAT.gold);
    const frags = [0, 1].map(() => new THREE.Mesh(godFragGeo, GOD_MAT.gold));
    tilt.add(ring, spikes, ...frags);
    halo.scale.setScalar(hr);
    halo.position.set(head.x, haloY, head.z + head.d * 0.5);
    const shine = new THREE.Sprite(GOD_MAT.glow);
    shine.scale.setScalar(hr * 2.2);
    shine.position.copy(halo.position);
    // 碎晶（InstancedMesh：一個 draw call）
    const NS = 5;
    const shards = instanced(e, godShardGeo, GOD_MAT.shard, NS);
    // 地上符文圈 + 神光
    const sigil = new THREE.Mesh(unitPlane, GOD_MAT.sigil);
    sigil.position.set(e.c.x, e.minY + (0.03 + e.layer * 0.008) * e.s, e.c.z);
    sigil.renderOrder = 1;
    const beam = new THREE.Mesh(godBeamGeo, GOD_MAT.beam);
    beam.position.set(e.c.x, e.minY, e.c.z);
    beam.scale.set(e.R * 0.5, e.H + 3 * e.s, e.R * 0.5);
    beam.renderOrder = 2;
    const motes = cloud(e, 28, 'glow', true, { colors: pal(0xffd740, 0xffe082, 0xfff8e1, 0xffc400) });
    const stars = cloud(e, 10, 'star', true, { colors: pal(0xffffff, 0xffe57f) });
    if (e.layer === 0) e.g.add(sigil);
    e.g.add(halo, shine, shards, beam, motes.pts, stars.pts);
    const born = { t: null };
    return {
      anchor: motes.pts,
      secondary: [sigil, beam, stars.pts],
      big: [sigil, beam, shards, shine], // 🧩 Issue #39：疊咗幾種變異又唔係主角 → 收埋呢啲大件嘢（淨係留細記號）
      update(t, mul, lod = 0) {
        if (born.t == null && t > 0) born.t = t;
        const pop = born.t == null ? 0.001 : popIn(t - born.t);
        // 光環：慢慢轉、浮下浮下；兩塊碎片喺缺口隔籬飄
        halo.position.y = haloY + Math.sin(t * 1.5 + e.seed * 5) * 0.05 * e.s;
        halo.scale.setScalar(hr * pop * (e.mini ? 0.75 : 1));
        tilt.rotation.y = Math.sin(t * 0.7 + e.seed * 3) * 0.12;
        ring.rotation.z = spikes.rotation.z = t * 0.35;
        frags.forEach((f, k) => {
          const a = t * 0.35 - 0.3 - k * 0.38;
          const d = 1 + 0.18 + 0.1 * Math.sin(t * 1.4 + k * 2);
          f.position.set(Math.cos(a) * (d - 1), Math.sin(a) * (d - 1), Math.sin(t * 1.2 + k) * 0.12);
          f.rotation.z = a + Math.sin(t * 2 + k) * 0.08;
        });
        shine.position.y = halo.position.y;
        shine.scale.setScalar(hr * 2.2 * pop * (0.9 + 0.12 * Math.sin(t * 2.5)));
        // 碎晶：喺身邊一圈慢慢轉、上下浮、自己轉
        for (let k = 0; k < NS; k++) {
          const a = t * 0.55 + (k / NS) * TAU + e.seed * TAU;
          const rr = e.R * (0.9 + 0.06 * Math.sin(t + k));
          const y = e.minY + e.H * (0.35 + 0.25 * ((k * 0.37) % 1)) + Math.sin(t * 1.8 + k * 1.7) * 0.08 * e.s;
          const sc = 0.12 * e.s * pop;
          setInst(shards, k, e.c.x + Math.cos(a) * rr, y, e.c.z + Math.sin(a) * rr, 0.3, t * 1.4 + k, 0.2, sc);
        }
        shards.instanceMatrix.needsUpdate = true;
        GOD_MAT.shard.emissiveIntensity = 0.75 + 0.35 * Math.sin(t * 3);
        if (lod < 2) {
          sigil.scale.setScalar(e.R * 2.0 * pop);
          sigil.rotation.y = t * 0.25;
          GOD_MAT.beam.opacity = 0.09 + 0.03 * Math.sin(t * 1.6);
        }
        // 金光點：由頭頂上面慢慢跌落嚟（打圈飄），近地面淡出
        const n = cnt(28, mul);
        const S = motes.seeds;
        const top = e.maxY + 0.9 * e.s;
        for (let i = 0; i < n; i++) {
          const u = fract(t * 0.18 * (0.6 + S[i * 4 + 1] * 0.8) + S[i * 4 + 2]);
          const ang = S[i * 4] * TAU + u * 2.5;
          const rr = e.R * (0.25 + 0.75 * S[i * 4 + 3]);
          motes.pos[i * 3] = e.c.x + Math.cos(ang) * rr;
          motes.pos[i * 3 + 1] = top - u * (top - e.minY);
          motes.pos[i * 3 + 2] = e.c.z + Math.sin(ang) * rr;
          motes.size[i] = 0.09 * e.s * (0.7 + 0.5 * Math.abs(Math.sin(t * 6 + i)));
          motes.alpha[i] = smooth(0, 0.12, u) * (1 - smooth(0.8, 1, u)) * 0.95;
        }
        flush(motes, n);
        // 閃閃星：喺光環附近一閃一閃
        const ns = cnt(10, mul);
        const T = stars.seeds;
        for (let i = 0; i < ns; i++) {
          const u = fract(t * 0.5 * (0.5 + T[i * 4 + 1]) + T[i * 4 + 2]);
          const ang = T[i * 4] * TAU;
          stars.pos[i * 3] = halo.position.x + Math.cos(ang) * hr * 1.6;
          stars.pos[i * 3 + 1] = haloY + (T[i * 4 + 3] - 0.3) * hr * 1.4;
          stars.pos[i * 3 + 2] = halo.position.z + Math.sin(ang) * hr * 1.6;
          stars.size[i] = 0.16 * e.s * Math.sin(Math.PI * u);
          stars.alpha[i] = Math.sin(Math.PI * u);
        }
        flush(stars, ns);
      },
    };
  },
  // 🏔️ TUNDRA（Issue #25 Seasonal Shop）：好似喺暴風雪行咗一日 —— 背脊／頭頂積住一嚿嚿雪（跟住寵物真正嘅形，用射線搵表面）
  // + 兩邊白色霜毛（尖尖一撮撮）+ 慢慢飄落嘅雪花 + 前面呼白氣 + 腳下一圈雪地
  tundra(e) {
    const hits = surfaceHits(e);
    const blobs = instanced(e, tundraBlobGeo, TUNDRA_MAT.snow, Math.max(1, hits.top.length));
    const tufts = instanced(e, tundraTuftGeo, TUNDRA_MAT.frost, Math.max(1, hits.side.length));
    hits.top.forEach((h, i) => setInst(blobs, i, h.x, h.y, h.z, 0, h.r * 3, 0, h.k * e.s * 0.16, h.k * e.s * 0.09, h.k * e.s * 0.15));
    hits.side.forEach((h, i) => setInst(tufts, i, h.x, h.y, h.z, h.rx, 0, h.rz, e.s * 0.06, e.s * 0.2, e.s * 0.06));
    blobs.count = hits.top.length;
    tufts.count = hits.side.length;
    blobs.instanceMatrix.needsUpdate = tufts.instanceMatrix.needsUpdate = true;
    const ground = new THREE.Mesh(unitPlane, TUNDRA_MAT.ground);
    ground.position.set(e.c.x, e.minY + (0.015 + e.layer * 0.008) * e.s, e.c.z);
    ground.scale.setScalar(e.R * 2.2);
    ground.renderOrder = 1;
    const flakes = cloud(e, 26, 'star', true, { colors: pal(0xffffff, 0xe1f5fe, 0xb3e5fc) });
    const breath = cloud(e, 8, 'smoke', false, { colors: pal(0xf5fbff, 0xe3f2fd) });
    if (e.layer === 0) e.g.add(ground);
    e.g.add(blobs, tufts, flakes.pts, breath.pts);
    const born = { t: null };
    const mouth = hits.mouth;
    return {
      anchor: flakes.pts,
      secondary: [breath.pts],
      update(t, mul) {
        if (born.t == null && t > 0) born.t = t;
        const pop = born.t == null ? 0.001 : popIn(t - born.t);
        blobs.scale.setScalar(1);
        blobs.visible = tufts.visible = pop > 0.05;
        TUNDRA_MAT.snow.emissiveIntensity = 0.05 + 0.03 * Math.sin(t * 2);
        // 雪花：圍住隻寵物慢慢搖落嚟
        const n = cnt(26, mul);
        const S = flakes.seeds;
        for (let i = 0; i < n; i++) {
          const u = fract(t * (0.08 + S[i * 4 + 1] * 0.08) + S[i * 4 + 2]);
          const a = S[i * 4] * TAU + t * 0.2;
          const r = e.R * (0.45 + S[i * 4 + 3] * 0.9);
          flakes.pos[i * 3] = e.c.x + Math.cos(a) * r + Math.sin(t * 1.3 + i) * 0.08 * e.s;
          flakes.pos[i * 3 + 1] = e.maxY + e.H * 0.5 - u * (e.H * 1.5);
          flakes.pos[i * 3 + 2] = e.c.z + Math.sin(a) * r;
          flakes.size[i] = (0.1 + S[i * 4 + 3] * 0.08) * e.s;
          flakes.alpha[i] = Math.sin(Math.PI * u) * 0.95;
        }
        flush(flakes, n);
        // 呼白氣：每 2.6 秒一啖
        const B = breath.seeds;
        for (let i = 0; i < 8; i++) {
          const u = fract(t / 2.6 + e.seed) * 2.6 - i * 0.07;
          const k = u / 1.3;
          const on = k > 0 && k < 1;
          breath.pos[i * 3] = mouth.x + (B[i * 4] - 0.5) * 0.15 * e.s + mouth.dx * k * 0.5 * e.s;
          breath.pos[i * 3 + 1] = mouth.y + k * 0.25 * e.s;
          breath.pos[i * 3 + 2] = mouth.z + mouth.dz * k * 0.6 * e.s;
          breath.size[i] = (0.12 + k * 0.35) * e.s;
          breath.alpha[i] = on ? 0.55 * Math.sin(Math.PI * k) : 0;
        }
        flush(breath, 8);
        ground.material.opacity = 0.45;
        void pop;
      },
    };
  },
  // 🧊 FROZEN（Issue #25 Seasonal Shop；Issue #38 小朋友：「DONT MAKE THEM SO BIG LIKE THE ICE BLOCK」）：
  // 唔再焗喺一大嚿冰殼入面 —— 而家係隻寵物本身結咗冰（冰藍色皮膚 + 發光邊，見 SKIN.frozen）
  // + 背脊／頭頂長出一撮撮細冰晶（用射線搵真正表面）+ 兩邊細霜晶 + 肚邊吊住細冰柱 + 冰面一閃一閃 + 腳邊少少冷霧
  frozen(e) {
    const hits = surfaceHits(e);
    const tops = hits.top.filter((_, i) => i % 3 === 1).slice(0, 8);
    if (!tops.length) tops.push(hits.top[0]);
    const sides = hits.side.filter((_, i) => i % 3 === 2).slice(0, 8); // 高嗰行：霜晶
    const lows = hits.side.filter((_, i) => i % 3 === 0).slice(0, 6); // 低嗰行：冰柱
    const crystals = instanced(e, frozenSpikeGeo, FROZEN_MAT.crystal, tops.length * 2 + sides.length);
    let k = 0;
    tops.forEach((h, i) => {
      for (let j = 0; j < 2; j++) {
        const yaw = h.r * 1.7 + j * 2.6 + i;
        const lean = 0.18 + 0.28 * j;
        const w = e.s * (0.04 + 0.012 * ((i + j) % 3));
        setInst(crystals, k++, h.x, h.y - w * 0.5, h.z, Math.cos(yaw) * lean, 0, Math.sin(yaw) * lean, w, w * (j ? 2.2 : 3.2), w);
      }
    });
    sides.forEach((h) => {
      const w = e.s * 0.03;
      setInst(crystals, k++, h.x, h.y, h.z, h.rx, 0, h.rz * 0.8, w, w * 2.4, w);
    });
    crystals.count = k;
    const icicles = instanced(e, frozenIcicleGeo, FROZEN_MAT.ice, Math.max(1, lows.length));
    lows.forEach((h, i) => setInst(icicles, i, h.x, h.y - e.H * 0.08, h.z, 0, 0, 0, e.s * 0.025, e.s * (0.08 + ((i * 37) % 10) / 100), e.s * 0.025));
    icicles.count = lows.length;
    crystals.instanceMatrix.needsUpdate = icicles.instanceMatrix.needsUpdate = true;
    // 閃光點：喺冰晶同身體表面
    const spots = [...tops, ...hits.side].map((h) => [h.x, h.y, h.z]);
    const ground = new THREE.Mesh(unitPlane, FROZEN_MAT.ground);
    ground.position.set(e.c.x, e.minY + (0.02 + e.layer * 0.008) * e.s, e.c.z);
    ground.scale.setScalar(e.R * 2.0);
    ground.renderOrder = 1;
    const mist = cloud(e, 10, 'smoke', false, { colors: pal(0xe1f5fe, 0xb3e5fc) });
    const glints = cloud(e, 14, 'star', true, { colors: pal(0xffffff, 0x80d8ff, 0xb3e5fc) });
    if (e.layer === 0) e.g.add(ground); // 疊咗幾種變異：地上淨係畫第一層嘅圈，唔會一大堆圈
    e.g.add(crystals, icicles, mist.pts, glints.pts);
    const born = { t: null };
    return {
      anchor: glints.pts,
      secondary: [mist.pts, icicles],
      update(t, mul) {
        if (born.t == null && t > 0) born.t = t;
        const pop = born.t == null ? 0.001 : popIn(t - born.t);
        crystals.visible = pop > 0.05;
        FROZEN_MAT.crystal.emissiveIntensity = 0.7 + 0.35 * Math.sin(t * 2.4);
        // 冷霧：喺腳邊慢慢散開（細細團）
        const n = cnt(10, mul);
        const M2 = mist.seeds;
        for (let i = 0; i < n; i++) {
          const u = fract(t * 0.12 + M2[i * 4 + 2]);
          const a = M2[i * 4] * TAU + t * 0.1;
          const r = e.R * (0.5 + u * 0.55);
          mist.pos[i * 3] = e.c.x + Math.cos(a) * r;
          mist.pos[i * 3 + 1] = e.minY + (0.04 + u * 0.15) * e.s;
          mist.pos[i * 3 + 2] = e.c.z + Math.sin(a) * r;
          mist.size[i] = (0.3 + u * 0.35) * e.s;
          mist.alpha[i] = 0.2 * Math.sin(Math.PI * u);
        }
        flush(mist, n);
        // 冰面光點：喺表面某啲位一閃（好似陽光照落冰）
        const g2 = cnt(14, mul);
        const G2 = glints.seeds;
        for (let i = 0; i < g2; i++) {
          const u = fract(t * (0.45 + G2[i * 4 + 1] * 0.5) + G2[i * 4 + 2]);
          const sp = spots[Math.floor(G2[i * 4] * spots.length + Math.floor(t * 0.45 + G2[i * 4 + 2]) * 3) % spots.length];
          glints.pos[i * 3] = sp[0];
          glints.pos[i * 3 + 1] = sp[1] + 0.03 * e.s;
          glints.pos[i * 3 + 2] = sp[2];
          glints.size[i] = 0.14 * e.s;
          glints.alpha[i] = Math.max(0, Math.sin(Math.PI * u)) ** 3;
        }
        flush(glints, g2);
      },
    };
  },
};

// ---------- ⏳ Time 用 ----------
// 彈出嚟：0 → 大少少 → 1（大約 0.7 秒）
function popIn(age) {
  if (age >= 0.7) return 1;
  const k = Math.max(0, age / 0.7);
  return Math.max(0.001, 1 - Math.cos(k * Math.PI * 2.5) * Math.exp(-k * 5) * (1 - k * 0.2));
}

// 搵個頭：上半身最前（-z，動物全部面向 -z）嗰堆零件；用最大嗰件做「頭」（眼貼喺佢前面）
// 回傳（寵物自己座標）：x、y（眼高度）、z（面）、w（頭闊）、top、d、size（眼大細）、parent（貼眼用）
const _bb = new THREE.Box3();
const _mi = new THREE.Matrix4();
function findHead(e) {
  const model = e.model;
  model.updateWorldMatrix(true, true);
  _mi.copy(model.matrixWorld).invert();
  const parts = [];
  model.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry?.attributes.position) return;
    for (let p = o; p && p !== model; p = p.parent) if (p.userData.isMutationAura || p.visible === false) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const box = o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(_mi, o.matrixWorld));
    if (box.isEmpty()) return;
    const sz = box.getSize(V(0, 0, 0));
    parts.push({ o, box, vol: Math.max(sz.x, 1e-4) * Math.max(sz.y, 1e-4) * Math.max(sz.z, 1e-4) });
  });
  if (!parts.length) return { x: e.c.x, y: e.minY + e.H * 0.75, z: e.c.z - e.depth * 0.5, w: e.width * 0.5, top: e.maxY, d: e.depth * 0.3, parent: model, size: 0.12 * e.s };
  // 用零件自己計大細（e.H／e.depth 係由世界方框計返嚟，寵物斜咗嗰陣會大咗，唔準）
  _bb.makeEmpty();
  for (const p of parts) _bb.union(p.box);
  const minY = _bb.min.y;
  const H = _bb.max.y - _bb.min.y;
  const depth = _bb.max.z - _bb.min.z;
  const upper = parts.filter((p) => (p.box.min.y + p.box.max.y) / 2 > minY + H * 0.42);
  const pool = upper.length ? upper : parts;
  const front = Math.min(...pool.map((p) => p.box.min.z));
  const reach = Math.max(0.35 * depth, 0.15 * e.s);
  const near = pool.filter((p) => p.box.min.z < front + reach);
  // 「頭」：前面嗰堆入面又大、又近前、又高嗰件（細細粒嘅鼻、眼唔算；身體、長頸大但喺後面／低啲，唔好揀咗佢）
  const score = (p) => Math.sqrt(p.vol) * Math.max(0.02, 1 - (p.box.min.z - front) / reach) ** 2 * (0.3 + ((p.box.min.y + p.box.max.y) / 2 - minY) / Math.max(1e-4, H)) ** 2;
  const big = (near.length ? near : pool).reduce((a, b) => (score(b) > score(a) ? b : a));
  const hb = big.box;
  const hs = hb.getSize(V(0, 0, 0));
  _bb.makeEmpty();
  for (const p of near) _bb.union(p.box);
  const w = Math.max(hs.x, 0.05 * e.s);
  return {
    x: (hb.min.x + hb.max.x) / 2,
    y: hb.min.y + hs.y * 0.66,
    z: hb.min.z,
    w,
    top: _bb.isEmpty() ? hb.max.y : Math.max(hb.max.y, _bb.max.y),
    d: hs.z,
    parent: big.o.parent || model,
    size: Math.min(Math.max(w * 0.27, 0.07 * e.s), Math.max(hs.y * 0.42, 0.06 * e.s), 0.24 * e.s),
  };
}

// 一對搖搖眼（眼白 + 黑邊 + 眼珠 + 反光點）+ 粉紅面珠
function buildGooglyEyes(e, head) {
  const parent = head.parent || e.model;
  // 容器：由寵物座標轉去個頭嘅座標（之後個頭郁，眼跟住郁）
  const root = new THREE.Group();
  root.userData.isMutationAura = true;
  parent.updateMatrixWorld(true);
  new THREE.Matrix4().copy(parent.matrixWorld).invert().multiply(e.model.matrixWorld).decompose(root.position, root.quaternion, root.scale);
  const holder = new THREE.Group(); // 眼喺呢度（scale 用嚟「啵」出嚟）
  holder.position.set(head.x, head.y, head.z);
  root.add(holder);
  const r = head.size;
  const list = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(side * r * 1.02, side * r * 0.06, -r * 0.18); // 一隻高少少：傻啲
    eye.rotation.y = side * 0.18;
    const rim = new THREE.Mesh(eyeBallGeo, MAT.eyeRim);
    rim.scale.set(r * 1.1, r * 1.1, r * 0.5);
    const white = new THREE.Mesh(eyeBallGeo, MAT.eyeWhite);
    white.scale.set(r, r, r * 0.55);
    white.position.z = -r * 0.04;
    const pupil = new THREE.Group();
    const dark = new THREE.Mesh(eyeBallGeo, MAT.eyePupil);
    dark.scale.set(r * 0.46, r * 0.46, r * 0.18);
    const shine = new THREE.Mesh(eyeBallGeo, MAT.eyeWhite);
    shine.scale.set(r * 0.13, r * 0.13, r * 0.06);
    shine.position.set(r * 0.14, r * 0.15, -r * 0.12);
    pupil.add(dark, shine);
    pupil.position.z = -r * 0.56;
    eye.add(rim, white, pupil);
    holder.add(eye);
    // 粉紅面珠
    const blush = new THREE.Mesh(eyeBallGeo, MAT.blush);
    blush.scale.set(r * 0.42, r * 0.24, r * 0.08);
    blush.position.set(side * r * 1.75, -r * 1.05, r * 0.02);
    blush.renderOrder = 2;
    holder.add(blush);
    list.push({ pupil, ox: side * 0.1, oy: -0.1, vx: 0, vy: 0, side });
  }
  root.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
  });
  parent.add(root);
  return { box: holder, root, list, r, last: null, prevV: null, kick: 0, lastT: null };
}

// 眼珠物理：好似真嘅搖搖眼——跟住郁（慣性）、有少少地心吸力、撞到邊會彈返
const _wp = new THREE.Vector3();
const _wq = new THREE.Quaternion();
const _acc = new THREE.Vector3();
function wobbleEyes(eyes, t) {
  const dt = eyes.lastT == null ? 0 : Math.min(0.05, Math.max(0, t - eyes.lastT));
  eyes.lastT = t;
  eyes.box.getWorldPosition(_wp);
  eyes.box.getWorldQuaternion(_wq).invert();
  const ws = _s.setFromMatrixColumn(eyes.box.matrixWorld, 0).length() || 1;
  const eyeR = Math.max(1e-4, eyes.r * ws); // 眼喺世界有幾大
  _acc.set(0, 0, 0);
  if (dt > 0 && eyes.last) {
    const vx = (_wp.x - eyes.last.x) / dt;
    const vy = (_wp.y - eyes.last.y) / dt;
    const vz = (_wp.z - eyes.last.z) / dt;
    if (eyes.prevV) _acc.set((vx - eyes.prevV.x) / dt, (vy - eyes.prevV.y) / dt, (vz - eyes.prevV.z) / dt);
    eyes.prevV = { x: vx, y: vy, z: vz };
  }
  eyes.last = { x: _wp.x, y: _wp.y, z: _wp.z };
  // 世界嘅加速度（慣性：眼珠向相反方向甩）→ 眼自己嘅方向（x 右、y 上）；以眼嘅大細計（大細寵物都一樣咁傻）
  _acc.multiplyScalar(-0.012 / eyeR).applyQuaternion(_wq);
  const fx = Math.max(-60, Math.min(60, _acc.x));
  const fy = Math.max(-60, Math.min(60, _acc.y)) - 1.4; // 少少地心吸力：眼珠鍾意跌落去
  // 隔一陣自己「震一震」（企定都會郁）
  if (t > eyes.kick) {
    eyes.kick = t + 0.9 + Math.random() * 2.2;
    for (const p of eyes.list) {
      p.vx += (Math.random() - 0.5) * 5;
      p.vy += Math.random() * 3 + 1;
    }
  }
  const MAX = 0.42;
  for (const p of eyes.list) {
    if (dt > 0) {
      // 好軟嘅彈簧 + 阻力 + 少少自己搖
      p.vx += (fx - p.ox * 9 - p.vx * 2.2 + Math.sin(t * 3.1 + p.side) * 1.5) * dt;
      p.vy += (fy - p.oy * 9 - p.vy * 2.2 + Math.cos(t * 2.3 + p.side * 2) * 1.5) * dt;
      p.ox += p.vx * dt;
      p.oy += p.vy * dt;
      const d = Math.hypot(p.ox, p.oy);
      if (d > MAX) {
        // 撞邊：退返入去 + 反彈
        const nx = p.ox / d;
        const ny = p.oy / d;
        p.ox = nx * MAX;
        p.oy = ny * MAX;
        const vn = p.vx * nx + p.vy * ny;
        if (vn > 0) {
          p.vx -= 1.6 * vn * nx;
          p.vy -= 1.6 * vn * ny;
        }
      }
    }
    p.pupil.position.x = p.ox * eyes.r;
    p.pupil.position.y = p.oy * eyes.r;
  }
}

// 👻 Spectral 分身用：成隻寵物焊做一個形狀（只要位置），同一款動物共用
const ghostCache = new Map();
function ghostGeometry(model) {
  const parts = [];
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert();
  let verts = 0;
  model.traverse((o) => {
    if (o.userData.isMutationAura) return;
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.geometry?.attributes.position) return;
    let hidden = false;
    for (let p = o; p && p !== model; p = p.parent) if (p.userData.isMutationAura || p.visible === false) hidden = true;
    if (hidden) return;
    parts.push(o);
    verts += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count;
  });
  if (!parts.length || parts.length > 400) return null;
  const key = `${model.userData.animalName || model.children[0]?.userData.animalName || '?'}|${parts.length}|${verts}|${new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).multiplyScalar(100).round().toArray().join(',')}|${model.scale.x.toFixed(3)}`;
  if (ghostCache.has(key)) return ghostCache.get(key);
  // 每件零件用佢個框（方塊）代替：Blocky 風格睇落差唔多，但點數少好多（熊貓 67000 → 1400）
  const geos = parts.map((o) => {
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox;
    const sz = bb.getSize(V(0, 0, 0));
    const ctr = bb.getCenter(V(0, 0, 0));
    const g = new THREE.BoxGeometry(Math.max(sz.x, 1e-3), Math.max(sz.y, 1e-3), Math.max(sz.z, 1e-3)).translate(ctr.x, ctr.y, ctr.z);
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    return g;
  });
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  if (ghostCache.size > 80) ghostCache.clear(); // 太多就清（用緊嘅會照用返自己嗰份）
  ghostCache.set(key, merged);
  return merged;
}

// 🟣 Phantom 瞬移：收埋寵物本身（唔收特效）
function setHidden(e, hide) {
  if (!!e.hidden === hide) return;
  e.hidden = hide;
  for (const ch of e.model.children) {
    if (ch.userData.isMutationAura) continue;
    if (hide) {
      ch.userData.phantomWasVisible = ch.visible;
      ch.visible = false;
    } else if (ch.userData.phantomWasVisible !== undefined) {
      ch.visible = ch.userData.phantomWasVisible;
      delete ch.userData.phantomWasVisible;
    }
  }
}

// ---------- ✨ 變異「皮膚」（Issue #25：「some of the MUTATIONS still doesn't pop out」）----------
// 以前淨係身邊有特效，隻寵物本身冇變 → 遠睇／特效細嘅變異（Tame、Time、Phantom…）好難認。
// 而家寵物本身都會變：每個變異一隻顏色（color）＋ 邊緣發光（rim，好似描咗一條發光邊）＋ 少少染色（tint）
// ＋ 變暗（dark：Eclipse／Demonic 黑化）＋ 星星（stars：Astral 身上有閃閃星空）＋ 閃動（flicker：Spectral／Phantom 鬼咁閃）
// 做法：將寵物每件零件嘅物料換做一份「加咗 shader」嘅副本（共用 cache，唔會加 draw call、唔加燈）；
// 原本物料記喺 mesh.userData.mutOrig，Hide Mutations 會換返原本。疊咗幾種變異：顏色會輪住轉。
// 📜 WANTED（Issue #38 🔫 Gunner 嘅店 Wanted Shard）：頭頂 WANTED 海報 + 轉緊嘅警長星 + 地上金繩圈（樣喺 rewardModels.js）
BUILD.wanted = (e) => buildWantedAura(e, { cloud, flush, cnt, pal, popIn });

// 🔮 RUNE（Issue #38 小朋友：「LIKE A MAGICAL RUNES」）：一圈發光符文（紫／青）貼住腰慢慢轉（上下兩條幼光線夾住）
// + 身上淡淡嘅符文線一閃一閃（SKIN.rune 嘅 glyph，喺 shader 畫）+ 細細粒符文火花由身邊升上去
// 效能：成圈符文焊做一個形狀（一個 draw call）、全部共用；火花用 Points
const RUNE_GLYPHS = [
  // 每個字：幾條線（0..1，y 向下）—— 似北歐盧恩字母
  [[0.4, 0.15, 0.4, 0.85], [0.4, 0.4, 0.66, 0.22], [0.4, 0.58, 0.66, 0.4]],
  [[0.35, 0.85, 0.35, 0.15], [0.35, 0.15, 0.65, 0.35], [0.65, 0.35, 0.65, 0.85]],
  [[0.4, 0.15, 0.4, 0.85], [0.4, 0.32, 0.64, 0.5], [0.64, 0.5, 0.4, 0.68]],
  [[0.4, 0.15, 0.4, 0.85], [0.4, 0.15, 0.64, 0.33], [0.4, 0.35, 0.64, 0.53]],
  [[0.38, 0.15, 0.38, 0.85], [0.38, 0.15, 0.62, 0.32], [0.62, 0.32, 0.38, 0.5], [0.38, 0.5, 0.64, 0.85]],
  [[0.5, 0.15, 0.5, 0.85], [0.5, 0.45, 0.28, 0.2], [0.5, 0.45, 0.72, 0.2]],
  [[0.5, 0.15, 0.72, 0.4], [0.72, 0.4, 0.5, 0.64], [0.5, 0.64, 0.28, 0.4], [0.28, 0.4, 0.5, 0.15], [0.4, 0.53, 0.66, 0.85], [0.6, 0.53, 0.34, 0.85]],
  [[0.28, 0.2, 0.28, 0.8], [0.72, 0.2, 0.72, 0.8], [0.28, 0.2, 0.72, 0.8], [0.72, 0.2, 0.28, 0.8]],
];
// 符文貼圖：4 × 2 格，每格一個字（白色 + 光暈，顏色由 vertex color 嚟）
const runeAtlas = canvasTex(512, (ctx, n) => {
  const cw = n / 4;
  const ch = n / 2;
  ctx.lineCap = ctx.lineJoin = 'round';
  RUNE_GLYPHS.forEach((lines, i) => {
    const ox = (i % 4) * cw;
    const oy = Math.floor(i / 4) * ch;
    // 字後面一團淡光
    ctx.fillStyle = radial(ctx, ox + cw / 2, oy + ch / 2, cw * 0.45, [[0, 'rgba(255,255,255,0.16)'], [1, 'rgba(255,255,255,0)']]);
    ctx.fillRect(ox, oy, cw, ch);
    for (const [blur, width, a] of [[14, cw * 0.11, 0.55], [0, cw * 0.06, 1]]) {
      ctx.shadowColor = 'rgba(255,255,255,1)';
      ctx.shadowBlur = blur;
      ctx.strokeStyle = `rgba(255,255,255,${a})`;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (const [x1, y1, x2, y2] of lines) {
        ctx.moveTo(ox + x1 * cw, oy + y1 * ch);
        ctx.lineTo(ox + x2 * cw, oy + y2 * ch);
      }
      ctx.stroke();
    }
  });
});
// 一圈符文（半徑 1、y = 0 喺中間）：每個字一塊向外嘅四方片，紫青相間
const RUNE_N = 9;
const runeBandGeo = (() => {
  const pos = [];
  const uv = [];
  const col = [];
  const idx = [];
  const half = 0.2;
  const cols = [lin(0xc77dff), lin(0x40e0ff), lin(0xe040fb)].map((c) => c.multiplyScalar(1.5)); // >1：有少少 bloom
  for (let i = 0; i < RUNE_N; i++) {
    const a = (i / RUNE_N) * TAU;
    const tx = -Math.sin(a);
    const tz = Math.cos(a);
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const g = (i * 5) % 8;
    const u0 = (g % 4) / 4;
    const v1 = 1 - Math.floor(g / 4) / 2;
    const v0 = v1 - 0.5;
    const c = cols[i % 3];
    const b = pos.length / 3;
    for (const [sx, sy, u, v] of [[-1, -1, u0, v0], [1, -1, u0 + 0.25, v0], [1, 1, u0 + 0.25, v1], [-1, 1, u0, v1]]) {
      pos.push(cx + tx * sx * half, sy * half, cz + tz * sx * half);
      uv.push(u, v);
      col.push(c.r, c.g, c.b);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
})();
const runeLineGeo = (() => {
  // 上下兩條幼光線（焊埋一個形狀）
  const a = new THREE.TorusGeometry(1, 0.008, 4, 72).rotateX(Math.PI / 2).translate(0, 0.27, 0);
  const b = new THREE.TorusGeometry(1, 0.008, 4, 72).rotateX(Math.PI / 2).translate(0, -0.27, 0);
  a.deleteAttribute('uv');
  b.deleteAttribute('uv');
  return mergeGeometries([a, b], false);
})();
const RUNE_MAT = {
  glyphs: new THREE.MeshBasicMaterial({ map: runeAtlas, vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false }), // 普通混色：日頭都睇得清楚
  lines: additiveBasic({ color: 0xa98bff, opacity: 0.35 }),
  ground: additiveBasic({ color: 0x9d6bff, map: tex('glow'), opacity: 0.35 }),
};
BUILD.rune = (e) => {
  const hx = e.width * 0.5 + 0.16 * e.s; // 貼住身（橢圓，跟寵物闊同長）
  const hz = e.depth * 0.5 + 0.16 * e.s;
  const gs = Math.min(0.7 * e.s, Math.max(0.35 * e.s, (hx + hz) * 0.5)); // 符文大細（唔好太大）
  const tilt = new THREE.Group();
  tilt.position.set(e.c.x, e.minY + e.H * 0.48, e.c.z);
  const ellipse = new THREE.Group(); // 橢圓：符文沿住身形轉
  ellipse.scale.set(hx, gs, hz);
  const spin = new THREE.Group();
  const band = new THREE.Mesh(runeBandGeo, RUNE_MAT.glyphs);
  band.renderOrder = 3;
  const lines = new THREE.Mesh(runeLineGeo, RUNE_MAT.lines);
  lines.renderOrder = 2;
  spin.add(band);
  ellipse.add(spin, lines);
  tilt.add(ellipse);
  const glow = new THREE.Mesh(unitPlane, RUNE_MAT.ground);
  glow.position.set(e.c.x, e.minY + (0.02 + e.layer * 0.008) * e.s, e.c.z);
  glow.scale.setScalar(e.R * 1.8);
  glow.renderOrder = 1;
  const sparks = cloud(e, 18, 'star', true, { colors: pal(0xd0a8ff, 0x7df9ff, 0xffffff, 0xb388ff) });
  if (e.layer === 0) e.g.add(glow);
  e.g.add(tilt, sparks.pts);
  const born = { t: null };
  return {
    anchor: sparks.pts,
    secondary: [lines],
    big: [tilt], // 🧩 Issue #39：疊咗幾種變異又唔係主角 → 收埋呢啲大件嘢（淨係留細記號）
    update(t, mul) {
      if (born.t == null && t > 0) born.t = t;
      const pop = born.t == null ? 0.001 : popIn(t - born.t);
      spin.rotation.y = t * 0.6 * (e.layer % 2 ? -1 : 1);
      tilt.rotation.set(Math.sin(t * 0.9 + e.seed * 6) * 0.08, 0, Math.cos(t * 0.7 + e.seed * 4) * 0.08);
      tilt.position.y = e.minY + e.H * 0.48 + Math.sin(t * 1.3 + e.seed * 5) * 0.04 * e.s;
      tilt.scale.setScalar(pop);
      RUNE_MAT.glyphs.opacity = 0.8 + 0.2 * Math.sin(t * 2.3);
      // 符文火花：由身邊慢慢升上去、一閃一閃、越升越細
      const n = cnt(18, mul);
      const S = sparks.seeds;
      for (let i = 0; i < n; i++) {
        const u = fract(t * 0.3 * (0.6 + S[i * 4 + 1] * 0.8) + S[i * 4 + 2]);
        const a = S[i * 4] * TAU + u * 1.5;
        const rr = (0.75 + 0.25 * S[i * 4 + 3]) * (1 - 0.35 * u);
        sparks.pos[i * 3] = e.c.x + Math.cos(a) * hx * rr;
        sparks.pos[i * 3 + 1] = e.minY + e.H * (0.25 + 0.95 * u);
        sparks.pos[i * 3 + 2] = e.c.z + Math.sin(a) * hz * rr;
        sparks.size[i] = e.s * 0.11 * (1 - 0.5 * u) * (0.7 + 0.3 * Math.abs(Math.sin(t * 7 + i)));
        sparks.alpha[i] = smooth(0, 0.15, u) * (1 - smooth(0.7, 1, u));
      }
      flush(sparks, n);
    },
  };
};

// 🌟 STARFALL（Issue #38 12-13 Admin Abuse「⭐ Starfall Heights」；小朋友：變異要細細粒、靚）：
// 背脊上面一個細細嘅金白星環（七粒四角星慢慢轉、一閃一閃）+ 間中一粒細流星斜斜跌落隻寵物度「叮」一聲散開星光 + 身邊幾粒星塵
// 效能：全部一個 Points（34 粒）+ 地上一塊淡光（第一層先有）
const STARFALL_MAT = { ground: additiveBasic({ color: 0x4f6dff, map: tex('glow'), opacity: 0.3 }) };
const SF_HALO = 7;
const SF_TRAIL = 9;
const SF_BURST = 8;
const SF_DUST = 10;
const SF_N = SF_HALO + SF_TRAIL + SF_BURST + SF_DUST;
const SF_GOLD = lin(0xffe082);
const SF_WHITE = lin(0xffffff);
const SF_BLUE = lin(0x9ec5ff);
BUILD.starfall = (e) => {
  const sp = cloud(e, SF_N, 'star', true);
  const glow = new THREE.Mesh(unitPlane, STARFALL_MAT.ground);
  glow.position.set(e.c.x, e.minY + (0.02 + e.layer * 0.008) * e.s, e.c.z);
  glow.scale.setScalar(e.R * 1.6);
  glow.renderOrder = 1;
  if (e.layer === 0) e.g.add(glow);
  e.g.add(sp.pts);
  const hr = Math.min(e.R * 0.55, 0.42 * e.s); // 星環半徑（細細個）
  const hy = e.maxY + 0.16 * e.s; // 星環高度
  const period = 2.6 + e.seed * 1.4; // 幾耐跌一粒流星
  const born = { t: null };
  const setP = (i, x, y, z, size, a, c) => {
    sp.pos[i * 3] = x;
    sp.pos[i * 3 + 1] = y;
    sp.pos[i * 3 + 2] = z;
    sp.size[i] = size;
    sp.alpha[i] = a;
    sp.col[i * 3] = c.r;
    sp.col[i * 3 + 1] = c.g;
    sp.col[i * 3 + 2] = c.b;
  };
  return {
    anchor: sp.pts,
    secondary: [],
    update(t, mul) {
      if (born.t == null && t > 0) born.t = t;
      const pop = born.t == null ? 0.001 : popIn(t - born.t);
      const S = sp.seeds;
      // ① 星環：打斜少少、慢慢轉，粒粒一閃一閃（金白相間）
      for (let i = 0; i < SF_HALO; i++) {
        const a = (i / SF_HALO) * TAU + t * 0.7;
        const tw = 0.55 + 0.45 * Math.abs(Math.sin(t * (1.6 + S[i * 4] * 2) + i * 1.7));
        setP(i, e.c.x + Math.cos(a) * hr * pop, hy + Math.sin(a) * hr * 0.22 + Math.sin(t * 1.4 + e.seed * 5) * 0.03 * e.s, e.c.z + Math.sin(a) * hr * pop, e.s * (i % 2 ? 0.13 : 0.19) * tw * pop, 0.95 * tw, i % 2 ? SF_WHITE : SF_GOLD);
      }
      // ② 細流星：由斜上面跌落背脊（period 秒一次，0.55 秒跌落嚟），尾巴越後越淡
      const u = fract((t + e.seed * 9) / period);
      const fallT = u * period; // 今次跌咗幾耐（秒）
      const dir = e.seed * TAU;
      const sx = e.c.x + Math.cos(dir) * e.R * 1.8;
      const sz = e.c.z + Math.sin(dir) * e.R * 1.8;
      const sy = e.maxY + e.H * 1.3 + 0.6 * e.s;
      const ex = e.c.x;
      const ez = e.c.z;
      const ey = e.maxY;
      const k = Math.min(1, fallT / 0.55);
      const flying = fallT < 0.55;
      for (let j = 0; j < SF_TRAIL; j++) {
        const i = SF_HALO + j;
        const kk = Math.max(0, k - j * 0.045);
        const on = flying && kk > 0 ? 1 - j / SF_TRAIL : 0;
        setP(i, sx + (ex - sx) * kk, sy + (ey - sy) * kk, sz + (ez - sz) * kk, e.s * (0.17 - j * 0.014), on * 0.95, j < 2 ? SF_WHITE : j < 5 ? SF_GOLD : SF_BLUE);
      }
      // ③ 撞落去：一圈細星光散開（0.7 秒）
      const b = (fallT - 0.55) / 0.7;
      for (let j = 0; j < SF_BURST; j++) {
        const i = SF_HALO + SF_TRAIL + j;
        const on = b > 0 && b < 1 ? 1 - b : 0;
        const a = (j / SF_BURST) * TAU + e.seed * 3;
        const r = e.s * 0.45 * Math.sqrt(Math.max(0, b));
        setP(i, ex + Math.cos(a) * r, ey + 0.05 * e.s + Math.sin(b * Math.PI) * 0.15 * e.s, ez + Math.sin(a) * r, e.s * 0.12 * on, on, j % 2 ? SF_GOLD : SF_WHITE);
      }
      // ④ 星塵：身邊慢慢升、一閃一閃
      const n = cnt(SF_DUST, mul);
      for (let j = 0; j < SF_DUST; j++) {
        const i = SF_HALO + SF_TRAIL + SF_BURST + j;
        if (j >= n) {
          sp.alpha[i] = 0;
          continue;
        }
        const uu = fract(t * 0.22 * (0.6 + S[i * 4 + 1] * 0.8) + S[i * 4 + 2]);
        const a = S[i * 4] * TAU + uu;
        const rr = e.R * (0.6 + 0.4 * S[i * 4 + 3]);
        setP(i, e.c.x + Math.cos(a) * rr, e.minY + e.H * (0.15 + uu), e.c.z + Math.sin(a) * rr, e.s * 0.08 * (0.6 + 0.4 * Math.abs(Math.sin(t * 6 + i))), Math.sin(uu * Math.PI) * 0.85, j % 3 ? SF_BLUE : SF_GOLD);
      }
      flush(sp, SF_N, true);
      glow.material.opacity = 0.22 + 0.08 * Math.sin(t * 1.7);
    },
  };
};

// 🌨️ SNOWGLOBE（Issue #41 Dragon update，原創變異）：隻寵物好似住咗喺一個聖誕雪球入面 ——
// 透明玻璃球（前面一抹反光）+ 木底座 + 金邊 + 紅絲帶，球入面啲雪一路慢慢轉、落、間中「搖一搖」成球雪捲起
// 效能：玻璃 2 個 mesh、底座 3 個（共用 geometry／物料）、雪 1 個 Points
const SG_GEO = { ball: new THREE.SphereGeometry(1, 24, 16), base: new THREE.CylinderGeometry(1, 1.12, 1, 24), rim: new THREE.TorusGeometry(1, 0.06, 6, 32), shine: new THREE.SphereGeometry(1, 10, 8) };
const SG_MAT = {
  glass: new THREE.MeshStandardMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.3, emissive: 0x4fa3d8, emissiveIntensity: 0.12, depthWrite: false, side: THREE.FrontSide }),
  edge: new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: {}, vertexShader: 'varying float vR; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); vR = 1.0 - abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying float vR; void main() { float k = pow(vR, 2.2); gl_FragColor = vec4(mix(vec3(0.55, 0.8, 0.98), vec3(1.0), k * 0.5), 0.08 + k * 0.75); }' }), // 玻璃邊：邊位發光（好似真玻璃球）
  shine: additiveBasic({ color: 0xffffff, opacity: 0.4 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x6d3f22, roughness: 0.7 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffc93c, metalness: 0.8, roughness: 0.25, emissive: 0x5a3a00, emissiveIntensity: 0.4 }),
  ribbon: new THREE.MeshStandardMaterial({ color: 0xd81b3c, roughness: 0.5 }),
};
BUILD.snowglobe = (e) => {
  const r = Math.max(e.R * 0.95, e.H * 0.6) + 0.05 * e.s; // 球半徑：包住成隻寵物
  const cy = e.minY + r * 0.86; // 球心（底少少埋落底座）
  const glass = new THREE.Mesh(SG_GEO.ball, SG_MAT.glass);
  glass.position.set(e.c.x, cy, e.c.z);
  glass.scale.setScalar(r);
  glass.renderOrder = 4;
  const edge = new THREE.Mesh(SG_GEO.ball, SG_MAT.edge);
  edge.position.copy(glass.position);
  edge.scale.setScalar(r * 1.015);
  edge.renderOrder = 4;
  const shine = new THREE.Mesh(SG_GEO.shine, SG_MAT.shine);
  shine.scale.set(r * 0.06, r * 0.16, r * 0.03);
  shine.renderOrder = 5;
  const baseH = Math.max(0.1 * e.s, r * 0.2);
  const base = new THREE.Mesh(SG_GEO.base, SG_MAT.wood);
  base.position.set(e.c.x, e.minY - baseH * 0.35, e.c.z);
  base.scale.set(r * 0.78, baseH, r * 0.78);
  const rim = new THREE.Mesh(SG_GEO.rim, SG_MAT.gold);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(e.c.x, e.minY + baseH * 0.15, e.c.z);
  rim.scale.setScalar(r * 0.8);
  const ribbon = new THREE.Mesh(SG_GEO.rim, SG_MAT.ribbon);
  ribbon.rotation.x = Math.PI / 2;
  ribbon.position.set(e.c.x, e.minY - baseH * 0.35, e.c.z);
  ribbon.scale.set(r * 0.84, r * 0.84, baseH * 6);
  const snow = cloud(e, 40, 'glow', false, { colors: pal(0xffffff, 0xeaf6ff, 0xdff1ff) });
  e.g.add(glass, edge, base, rim, ribbon, snow.pts);
  if (e.layer === 0) e.g.add(shine);
  const born = { t: null };
  return {
    anchor: snow.pts,
    secondary: [],
    big: [glass, edge, base, rim, ribbon, shine],
    update(t, mul) {
      if (born.t == null && t > 0) born.t = t;
      const pop = born.t == null ? 0.001 : popIn(t - born.t);
      glass.scale.setScalar(r * pop);
      edge.scale.setScalar(r * 1.015 * pop);
      // 反光：跟住鏡頭望過嚟嗰邊（冇鏡頭資料就擺左上）
      const dx = (e.camX ?? e.c.x - 5) - e.c.x;
      const dz = (e.camZ ?? e.c.z - 5) - e.c.z;
      const d = Math.hypot(dx, dz) || 1;
      const a = Math.atan2(dz, dx) + 0.55;
      shine.position.set(e.c.x + Math.cos(a) * r * 0.86 * pop, cy + r * 0.38, e.c.z + Math.sin(a) * r * 0.86 * pop);
      shine.rotation.y = -a;
      void d;
      // 每 7 秒「搖一搖」：雪捲起再慢慢落返
      const shake = Math.max(0, 1 - fract((t + e.seed * 7) / 7) * 3.5);
      const n = cnt(40, mul);
      const S = snow.seeds;
      for (let i = 0; i < n; i++) {
        const fall = fract(S[i * 4 + 2] - t * (0.05 + S[i * 4 + 1] * 0.05) + shake * 0.4);
        const yy = -0.85 + fall * 1.75; // 由頂（+0.9）落到底（-0.85）
        const rr = Math.sqrt(Math.max(0, 1 - yy * yy)) * 0.9 * Math.sqrt(S[i * 4 + 3]);
        const ang = S[i * 4] * TAU + t * (0.25 + shake * 3) * (i % 2 ? 1 : -1);
        snow.pos[i * 3] = e.c.x + Math.cos(ang) * rr * r;
        snow.pos[i * 3 + 1] = cy + yy * r * 0.95;
        snow.pos[i * 3 + 2] = e.c.z + Math.sin(ang) * rr * r;
        snow.size[i] = e.s * (0.06 + 0.05 * S[i * 4 + 1]) * pop;
        snow.alpha[i] = 0.9;
      }
      flush(snow, n);
    },
  };
};

// 🤖 MECHA（Issue #41，12-20 Admin Abuse 獎品）：頭頂一個轉緊嘅鐵齒輪（紅色發光齒）+ 身邊細細紅橙火花
const MECHA_MAT = {
  steel: new THREE.MeshStandardMaterial({ color: 0x8a93a3, metalness: 0.85, roughness: 0.3 }),
  red: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.35, 0.35), toneMapped: false }),
};
const MECHA_GEO = { ring: new THREE.TorusGeometry(1, 0.16, 6, 24), tooth: new THREE.BoxGeometry(0.34, 0.3, 0.22), hub: new THREE.CylinderGeometry(0.32, 0.32, 0.18, 10).rotateX(Math.PI / 2) };
BUILD.mecha = (e) => {
  const gear = new THREE.Group();
  gear.add(new THREE.Mesh(MECHA_GEO.ring, MECHA_MAT.steel));
  gear.add(new THREE.Mesh(MECHA_GEO.hub, MECHA_MAT.red));
  for (let i = 0; i < 8; i++) {
    const t = new THREE.Mesh(MECHA_GEO.tooth, i % 2 ? MECHA_MAT.steel : MECHA_MAT.red);
    const a = (i / 8) * TAU;
    t.position.set(Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0);
    t.rotation.z = a;
    gear.add(t);
  }
  const gs = Math.max(0.18 * e.s, e.R * 0.32);
  gear.rotation.x = -Math.PI / 2;
  const top = e.maxY + gs * 0.9;
  gear.position.set(e.c.x, top, e.c.z);
  const sparks = cloud(e, 24, 'glow', true, { colors: pal(0xff5252, 0xffab40, 0xffd180) });
  e.g.add(gear, sparks.pts);
  const born = { t: null };
  return {
    anchor: sparks.pts,
    secondary: [],
    big: [gear],
    update(t, mul) {
      if (born.t == null && t > 0) born.t = t;
      const pop = born.t == null ? 0.001 : popIn(t - born.t);
      gear.scale.setScalar(gs * pop);
      gear.rotation.z = t * 1.6;
      gear.position.y = top + Math.sin(t * 2 + e.seed * 6) * 0.04 * e.s;
      const n = cnt(24, mul);
      const S = sparks.seeds;
      for (let i = 0; i < n; i++) {
        const k = fract(S[i * 4 + 2] + t * (0.6 + S[i * 4 + 1] * 0.6));
        const a = S[i * 4] * TAU + t * 0.8;
        const rr = e.R * (0.6 + 0.5 * S[i * 4 + 3]);
        sparks.pos[i * 3] = e.c.x + Math.cos(a) * rr;
        sparks.pos[i * 3 + 1] = e.minY + e.H * (0.2 + 0.9 * k);
        sparks.pos[i * 3 + 2] = e.c.z + Math.sin(a) * rr;
        sparks.size[i] = e.s * 0.07 * pop * (1 - k);
        sparks.alpha[i] = 1 - k;
      }
      flush(sparks, n);
    },
  };
};

// 💫 STARSTRUCK（Issue #41 Festive Star：天上嘅星跌中咗，x0.8，唔開心嘅變異）：隻動物好似「眼冒金星」——
// 頭頂五粒暗淡嘅灰金星打圈（慢、一閃一閃、有啲熄咗咁）+ 間中一粒暗星屑跌落嚟；唔傷害動物，淨係望落有啲暈
// 效能：一個 Points（5 + 6 粒），冇地光
const SS_ORBIT = 5;
const SS_FALL = 6;
const SS_DIM = lin(0xb8a878);
const SS_GREY = lin(0x8a8f9e);
BUILD.starstruck = (e) => {
  const sp = cloud(e, SS_ORBIT + SS_FALL, 'star', true);
  e.g.add(sp.pts);
  const hr = Math.min(e.R * 0.5, 0.36 * e.s);
  const hy = e.maxY + 0.12 * e.s;
  const born = { t: null };
  return {
    anchor: sp.pts,
    secondary: [],
    update(t, mul) {
      if (born.t == null && t > 0) born.t = t;
      const pop = born.t == null ? 0.001 : popIn(t - born.t);
      const S = sp.seeds;
      for (let i = 0; i < SS_ORBIT; i++) {
        const a = (i / SS_ORBIT) * TAU + t * 1.1;
        const fl = 0.35 + 0.35 * Math.abs(Math.sin(t * (1.1 + S[i * 4] * 1.5) + i * 2.3)); // 暗暗哋閃，唔夠光
        sp.pos[i * 3] = e.c.x + Math.cos(a) * hr * pop;
        sp.pos[i * 3 + 1] = hy + Math.sin(a * 2 + t) * hr * 0.15;
        sp.pos[i * 3 + 2] = e.c.z + Math.sin(a) * hr * pop;
        sp.size[i] = e.s * 0.15 * pop * (0.7 + 0.3 * fl);
        sp.alpha[i] = fl;
        const c = i % 2 ? SS_GREY : SS_DIM;
        sp.col[i * 3] = c.r;
        sp.col[i * 3 + 1] = c.g;
        sp.col[i * 3 + 2] = c.b;
      }
      const n = cnt(SS_FALL, mul);
      for (let j = 0; j < SS_FALL; j++) {
        const i = SS_ORBIT + j;
        if (j >= n) {
          sp.alpha[i] = 0;
          continue;
        }
        const u = fract(t * 0.35 * (0.6 + S[i * 4 + 1] * 0.6) + S[i * 4 + 2]);
        const a = S[i * 4] * TAU;
        sp.pos[i * 3] = e.c.x + Math.cos(a) * hr * 0.8;
        sp.pos[i * 3 + 1] = hy - u * e.H * 0.9;
        sp.pos[i * 3 + 2] = e.c.z + Math.sin(a) * hr * 0.8;
        sp.size[i] = e.s * 0.07 * (1 - u);
        sp.alpha[i] = (1 - u) * 0.55;
        sp.col[i * 3] = SS_DIM.r;
        sp.col[i * 3 + 1] = SS_DIM.g;
        sp.col[i * 3 + 2] = SS_DIM.b;
      }
      flush(sp, SS_ORBIT + SS_FALL, true);
    },
  };
};

// ===================== 🎆 Issue #41 New Year 2027：3 個新變異 =====================
// 🎆 2027：頭頂一個發光金色「2027」牌（Sprite：永遠面向鏡頭）+ 彩紙碎慢慢跌 + 金色星光圈
// 🎇 FIREWORKS：頭頂細細煙花（一條火尾升上去 → 柔和咁爆開一圈 → 慢慢跌落嚟淡出；冇閃光，唔係頻閃）
// 🐉 DRAGON：一條細細嘅友善紅金龍繞住隻寵物飛（拍翼、尾巴擺）+ 頭上一對細龍角 + 細火星
function nyBadgeTex() {
  if (TEX.ny2027) return TEX.ny2027;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 78px "Arial Black", Arial, sans-serif';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(90,30,0,0.95)';
  ctx.strokeText('2027', 128, 68);
  const g = ctx.createLinearGradient(0, 30, 0, 106);
  g.addColorStop(0, '#fffde7');
  g.addColorStop(0.45, '#ffd54f');
  g.addColorStop(1, '#ff8f00');
  ctx.fillStyle = g;
  ctx.fillText('2027', 128, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  TEX.ny2027 = t;
  return t;
}
const Y27_MAT = { badge: null };
const Y27_CONF = 26;
const Y27_RING = 12;
BUILD.y2027 = (e) => {
  Y27_MAT.badge ||= new THREE.SpriteMaterial({ map: nyBadgeTex(), transparent: true, depthWrite: false, color: new THREE.Color(1.35, 1.25, 1.1), toneMapped: false });
  const badge = new THREE.Sprite(Y27_MAT.badge);
  const bw = Math.min(Math.max(e.R * 1.15, 0.5 * e.s), 1.3 * e.s);
  const top = e.maxY + bw * 0.32;
  badge.position.set(e.c.x, top, e.c.z);
  badge.renderOrder = 6;
  const conf = cloud(e, Y27_CONF, 'glow', false, { colors: pal(0xffd54f, 0xff5252, 0x40c4ff, 0x69f0ae, 0xea80fc, 0xffffff) });
  const ring = cloud(e, Y27_RING, 'star', true, { colors: pal(0xffe082, 0xffffff, 0xffc400) });
  e.g.add(badge, conf.pts, ring.pts);
  const born = { t: null };
  return {
    anchor: conf.pts,
    secondary: [],
    big: [badge],
    update(t, mul) {
      if (born.t == null && t > 0) born.t = t;
      const pop = born.t == null ? 0.001 : popIn(t - born.t);
      const k = pop * (e.mini ? 0.6 : 1) * (1 + 0.04 * Math.sin(t * 2.4 + e.seed * 6));
      badge.scale.set(bw * k, bw * 0.5 * k, 1);
      badge.position.y = top + Math.sin(t * 1.6 + e.seed * 5) * 0.05 * e.s;
      badge.material.rotation = Math.sin(t * 1.1 + e.seed * 3) * 0.08;
      // 彩紙碎：由頭頂慢慢飄落、打轉
      const n = cnt(Y27_CONF, mul);
      const S = conf.seeds;
      for (let i = 0; i < Y27_CONF; i++) {
        if (i >= n) {
          conf.alpha[i] = 0;
          continue;
        }
        const u = fract(t * (0.16 + S[i * 4 + 1] * 0.12) + S[i * 4 + 2]);
        const a = S[i * 4] * TAU + t * (0.6 + S[i * 4 + 3]);
        const rr = e.R * (0.35 + 0.75 * S[i * 4 + 3]);
        conf.pos[i * 3] = e.c.x + Math.cos(a) * rr;
        conf.pos[i * 3 + 1] = top + 0.2 * e.s - u * (e.H + 0.4 * e.s);
        conf.pos[i * 3 + 2] = e.c.z + Math.sin(a) * rr;
        conf.size[i] = e.s * (0.05 + 0.03 * Math.abs(Math.sin(t * 5 + i))) * pop;
        conf.alpha[i] = Math.min(1, (1 - u) * 3) * 0.95;
      }
      flush(conf, Y27_CONF);
      // 金色星光圈：圍住個牌慢慢轉
      for (let i = 0; i < Y27_RING; i++) {
        const a = (i / Y27_RING) * TAU - t * 0.9;
        const tw = 0.5 + 0.5 * Math.abs(Math.sin(t * 2 + i * 1.9));
        ring.pos[i * 3] = e.c.x + Math.cos(a) * bw * 0.62 * pop;
        ring.pos[i * 3 + 1] = top + Math.sin(a * 2 + t) * 0.06 * e.s;
        ring.pos[i * 3 + 2] = e.c.z + Math.sin(a) * bw * 0.62 * pop;
        ring.size[i] = e.s * 0.1 * tw * pop;
        ring.alpha[i] = 0.9 * tw;
      }
      flush(ring, Y27_RING);
    },
  };
};

// 🎇 FIREWORKS：3 個煙花輪流（每個有自己顏色），每個 = 1 條火尾（6 粒）+ 18 粒火花
const FW_SHOTS = 3;
const FW_TRAIL = 6;
const FW_SPARK = 18;
const FW_PER = FW_TRAIL + FW_SPARK;
const FW_COLS = [pal(0xff5fd2, 0xffc1f0), pal(0xffd740, 0xfff59d), pal(0x40c4ff, 0xb3e5fc), pal(0x69f0ae, 0xccffdd), pal(0xff7043, 0xffccbc)];
BUILD.fireworks = (e) => {
  const sp = cloud(e, FW_SHOTS * FW_PER, 'star', true);
  const glow = new THREE.Mesh(unitPlane, additiveBasic({ color: 0xff5fd2, opacity: 0.18 }));
  glow.position.set(e.c.x, e.minY + (0.02 + e.layer * 0.008) * e.s, e.c.z);
  glow.scale.setScalar(e.R * 1.5);
  glow.renderOrder = 1;
  glow.material.map = tex('glow');
  if (e.layer === 0) e.g.add(glow);
  e.g.add(sp.pts);
  const period = 2.4;
  const burstY = e.maxY + Math.max(0.35 * e.s, e.H * 0.45);
  const born = { t: null };
  return {
    anchor: sp.pts,
    secondary: [],
    update(t, mul) {
      if (born.t == null && t > 0) born.t = t;
      const pop = born.t == null ? 0.001 : popIn(t - born.t);
      const on = Math.max(1, Math.round(FW_SHOTS * Math.min(1, mul + 0.2)));
      for (let s = 0; s < FW_SHOTS; s++) {
        const base = s * FW_PER;
        const cyc = (t + e.seed * 7 + s * (period / FW_SHOTS)) / period;
        const n = Math.floor(cyc);
        const u = fract(cyc); // 0–0.3 = 升、0.3–1 = 爆
        const hsh = fract(Math.sin((n + 1) * 12.9898 + s * 78.233 + e.seed * 31) * 43758.5453);
        const cols = FW_COLS[Math.floor(hsh * FW_COLS.length) % FW_COLS.length];
        const ox = e.c.x + (hsh - 0.5) * e.R * 1.2;
        const oz = e.c.z + (fract(hsh * 7.3) - 0.5) * e.R * 1.2;
        const by = burstY + fract(hsh * 3.7) * 0.3 * e.s;
        const live = s < on;
        for (let j = 0; j < FW_TRAIL; j++) {
          const i = base + j;
          const k = Math.min(1, u / 0.3) - j * 0.05;
          const vis = live && u < 0.3 && k > 0;
          sp.pos[i * 3] = ox;
          sp.pos[i * 3 + 1] = e.minY + e.H * 0.6 + (by - e.minY - e.H * 0.6) * Math.max(0, k);
          sp.pos[i * 3 + 2] = oz;
          sp.size[i] = e.s * (0.08 - j * 0.01) * pop;
          sp.alpha[i] = vis ? 0.9 * (1 - j / FW_TRAIL) : 0;
          const c = cols[1];
          sp.col[i * 3] = c.r;
          sp.col[i * 3 + 1] = c.g;
          sp.col[i * 3 + 2] = c.b;
        }
        const b = (u - 0.3) / 0.7; // 爆開：柔和淡出（冇閃）
        for (let j = 0; j < FW_SPARK; j++) {
          const i = base + FW_TRAIL + j;
          const vis = live && b > 0;
          const a = (j / FW_SPARK) * TAU + hsh * 3;
          const el = ((j % 3) - 1) * 0.5;
          const r = e.s * 0.55 * Math.sqrt(Math.max(0, b)) * (0.85 + 0.15 * ((j * 7) % 3));
          sp.pos[i * 3] = ox + Math.cos(a) * Math.cos(el) * r;
          sp.pos[i * 3 + 1] = by + Math.sin(el) * r - b * b * 0.35 * e.s;
          sp.pos[i * 3 + 2] = oz + Math.sin(a) * Math.cos(el) * r;
          sp.size[i] = e.s * 0.085 * (1 - b * 0.5) * pop;
          sp.alpha[i] = vis ? Math.min(1, b * 6) * (1 - b) * 0.95 : 0;
          const c = cols[j % 2];
          sp.col[i * 3] = c.r;
          sp.col[i * 3 + 1] = c.g;
          sp.col[i * 3 + 2] = c.b;
        }
      }
      flush(sp, FW_SHOTS * FW_PER, true);
      glow.material.opacity = 0.12 + 0.05 * Math.sin(t * 1.3);
    },
  };
};

// 🐉 DRAGON：細龍（共用 geometry／物料）
const DRG_MAT = {
  red: new THREE.MeshStandardMaterial({ color: 0xe0302a, roughness: 0.45, emissive: 0x5a0a00, emissiveIntensity: 0.5 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffc940, metalness: 0.7, roughness: 0.3, emissive: 0x6a4200, emissiveIntensity: 0.5 }),
  wing: new THREE.MeshStandardMaterial({ color: 0xffb03a, roughness: 0.5, side: THREE.DoubleSide, emissive: 0x7a2a00, emissiveIntensity: 0.45 }),
  eye: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 0.6), toneMapped: false }),
};
const DRG_GEO = {
  body: new THREE.SphereGeometry(0.5, 10, 8).scale(0.75, 0.7, 1.25),
  head: new THREE.SphereGeometry(0.36, 10, 8).scale(0.9, 0.85, 1.1),
  snout: new THREE.BoxGeometry(0.34, 0.24, 0.34),
  horn: new THREE.ConeGeometry(0.07, 0.32, 6),
  tail: new THREE.ConeGeometry(0.22, 1.0, 7).rotateX(Math.PI / 2),
  fin: new THREE.ConeGeometry(0.2, 0.3, 4),
  eye: new THREE.SphereGeometry(0.06, 6, 5),
  wing: (() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(1.0, 0.25);
    s.lineTo(0.85, -0.05);
    s.lineTo(0.62, 0.05);
    s.lineTo(0.45, -0.2);
    s.lineTo(0.25, -0.05);
    s.lineTo(0, -0.25);
    return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
  })(),
  petHorn: new THREE.ConeGeometry(1, 2.6, 7),
};
function buildMiniDragon() {
  const d = new THREE.Group();
  const body = new THREE.Mesh(DRG_GEO.body, DRG_MAT.red);
  const head = new THREE.Group();
  head.position.set(0, 0.32, -0.62);
  head.add(new THREE.Mesh(DRG_GEO.head, DRG_MAT.red));
  const snout = new THREE.Mesh(DRG_GEO.snout, DRG_MAT.gold);
  snout.position.set(0, -0.06, -0.32);
  head.add(snout);
  for (const sx of [-1, 1]) {
    const h = new THREE.Mesh(DRG_GEO.horn, DRG_MAT.gold);
    h.position.set(sx * 0.16, 0.3, 0.1);
    h.rotation.set(-0.5, 0, sx * -0.25);
    const eye = new THREE.Mesh(DRG_GEO.eye, DRG_MAT.eye);
    eye.position.set(sx * 0.17, 0.08, -0.24);
    head.add(h, eye);
  }
  const tail = new THREE.Group();
  tail.position.set(0, 0.02, 0.55);
  const tm = new THREE.Mesh(DRG_GEO.tail, DRG_MAT.red);
  tm.position.z = 0.5;
  const tip = new THREE.Mesh(DRG_GEO.fin, DRG_MAT.gold);
  tip.position.set(0, 0, 1.02);
  tip.rotation.x = Math.PI / 2;
  tail.add(tm, tip);
  const wings = [];
  for (const sx of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(sx * 0.28, 0.2, -0.05);
    const m = new THREE.Mesh(DRG_GEO.wing, DRG_MAT.wing);
    m.scale.set(sx, 1, 1);
    w.add(m);
    wings.push(w);
  }
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(DRG_GEO.fin, DRG_MAT.gold);
    f.position.set(0, 0.36 - i * 0.04, -0.2 + i * 0.28);
    f.scale.setScalar(0.6);
    d.add(f);
  }
  d.add(body, head, tail, ...wings);
  return { d, head, tail, wings };
}
BUILD.dragon = (e) => {
  const head = findHead(e);
  const dr = buildMiniDragon();
  const ds = Math.min(Math.max(e.s * 0.32, e.R * 0.28), 0.9 * e.s);
  const orbit = new THREE.Group();
  orbit.position.set(e.c.x, e.minY + e.H * 0.75, e.c.z);
  orbit.add(dr.d);
  const embers = cloud(e, 16, 'glow', true, { colors: pal(0xff7043, 0xffc940, 0xff3d2e) });
  e.g.add(orbit, embers.pts);
  // 🐲 頭上一對細龍角（貼喺個頭，跟住個頭郁）
  const parent = head.parent || e.model;
  const root = new THREE.Group();
  root.userData.isMutationAura = true;
  parent.updateMatrixWorld(true);
  new THREE.Matrix4().copy(parent.matrixWorld).invert().multiply(e.model.matrixWorld).decompose(root.position, root.quaternion, root.scale);
  const hs = Math.min(Math.max(head.w * 0.09, 0.025 * e.s), 0.08 * e.s);
  const horns = [];
  for (const sx of [-1, 1]) {
    const h = new THREE.Mesh(DRG_GEO.petHorn, DRG_MAT.gold);
    h.position.set(head.x + sx * head.w * 0.28, head.top + hs * 0.9, head.z + head.d * 0.45);
    h.rotation.set(0.45, 0, sx * -0.35);
    h.scale.setScalar(0.001);
    horns.push(h);
    root.add(h);
  }
  root.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
  });
  parent.add(root);
  const orbitR = e.R * 1.05 + ds * 0.6;
  const born = { t: null };
  return {
    anchor: embers.pts,
    secondary: [orbit],
    big: [orbit],
    update(t, mul) {
      if (born.t == null && t > 0) born.t = t;
      const pop = born.t == null ? 0.001 : popIn(t - born.t);
      for (const h of horns) h.scale.setScalar(hs * pop);
      const a = t * 0.9 + e.seed * TAU;
      const x = Math.cos(a) * orbitR;
      const z = Math.sin(a) * orbitR;
      dr.d.position.set(x, Math.sin(t * 1.7 + e.seed * 4) * 0.12 * e.s, z);
      dr.d.rotation.set(0, Math.PI - a, Math.sin(t * 1.7) * 0.12); // 頭向飛緊嘅方向（切線）
      dr.d.scale.setScalar(ds * pop * (e.mini ? 0.7 : 1));
      const flap = Math.sin(t * 9 + e.seed * 5);
      dr.wings[0].rotation.z = -0.3 - flap * 0.65;
      dr.wings[1].rotation.z = 0.3 + flap * 0.65;
      dr.tail.rotation.y = Math.sin(t * 3.2) * 0.35;
      dr.head.rotation.y = Math.sin(t * 1.4) * 0.2;
      // 火星：跟住條細龍嘅尾巴飄走
      const n = cnt(16, mul);
      const S = embers.seeds;
      for (let i = 0; i < 16; i++) {
        if (i >= n) {
          embers.alpha[i] = 0;
          continue;
        }
        const u = fract(t * 0.9 + S[i * 4 + 2]);
        const aa = a - u * 0.9;
        embers.pos[i * 3] = e.c.x + Math.cos(aa) * orbitR + (S[i * 4] - 0.5) * 0.2 * e.s;
        embers.pos[i * 3 + 1] = orbit.position.y + u * 0.25 * e.s + (S[i * 4 + 1] - 0.5) * 0.15 * e.s;
        embers.pos[i * 3 + 2] = e.c.z + Math.sin(aa) * orbitR + (S[i * 4 + 3] - 0.5) * 0.2 * e.s;
        embers.size[i] = e.s * 0.07 * (1 - u) * pop;
        embers.alpha[i] = (1 - u) * 0.9;
      }
      flush(embers, n);
    },
  };
};

// ===================== 🐉 Issue #41（2027-01-02）：💰 MONEY／🌠 WISHING／🥇 GOLD =====================
// 💰 MONEY：7 個金幣圍住隻寵物轉（每個自己打轉）+ 綠色鈔票碎慢慢飄落
// 🌠 WISHING：頭頂一粒發光紫金「願望星」+ 3 盞細許願燈籠慢慢升上去（升到頂淡出再由腳底起）+ 星光
// 🥇 GOLD：成隻變金色（SKIN.gold）+ 頭頂金光環 + 金閃閃慢慢升
const NY2_GEO = {
  coin: new THREE.CylinderGeometry(0.5, 0.5, 0.12, 16).rotateX(Math.PI / 2),
  lantern: new THREE.CylinderGeometry(0.32, 0.38, 0.62, 8),
  cap: new THREE.CylinderGeometry(0.2, 0.2, 0.08, 8),
  halo: new THREE.TorusGeometry(1, 0.08, 6, 32),
};
const NY2_MAT = {
  coin: new THREE.MeshStandardMaterial({ color: 0xffd54f, metalness: 0.85, roughness: 0.22, emissive: 0x8a5a00, emissiveIntensity: 0.55 }),
  lantern: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.55, 0.9), transparent: true, opacity: 0.92, toneMapped: false }),
  cap: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.95, 0.3) }),
  halo: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.15, 0.25), toneMapped: false }),
  star: null,
};
function wishStarTex() {
  if (TEX.wishStar) return TEX.wishStar;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  rg.addColorStop(0, 'rgba(255,250,220,0.9)');
  rg.addColorStop(0.35, 'rgba(200,150,255,0.45)');
  rg.addColorStop(1, 'rgba(120,60,255,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 128, 128);
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 17 : 42;
    g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
  }
  g.closePath();
  const sg = g.createLinearGradient(0, 22, 0, 106);
  sg.addColorStop(0, '#fffde7');
  sg.addColorStop(0.5, '#ffe082');
  sg.addColorStop(1, '#ffb300');
  g.fillStyle = sg;
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = 'rgba(120,60,200,0.9)';
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  TEX.wishStar = t;
  return t;
}
const MONEY_COINS = 7;
const MONEY_BILLS = 18;
BUILD.money = (e) => {
  const ring = new THREE.Group();
  const coins = [];
  for (let i = 0; i < MONEY_COINS; i++) {
    const c = new THREE.Mesh(NY2_GEO.coin, NY2_MAT.coin);
    ring.add(c);
    coins.push(c);
  }
  ring.position.set(e.c.x, e.minY + e.H * 0.55, e.c.z);
  const bills = cloud(e, MONEY_BILLS, 'glow', false, { colors: pal(0x69f0ae, 0x2ecc71, 0xb9f6ca, 0xffd54f) });
  e.g.add(ring, bills.pts);
  const rr = Math.max(e.R * 0.95, 0.4 * e.s);
  const cs = Math.max(0.12 * e.s, e.R * 0.16);
  const born = { t: null };
  return {
    anchor: bills.pts,
    secondary: [],
    big: [ring],
    update(t, mul) {
      if (born.t == null && t > 0) born.t = t;
      const pop = born.t == null ? 0.001 : popIn(t - born.t);
      const k = e.mini ? 0.7 : 1;
      coins.forEach((c, i) => {
        const a = (i / MONEY_COINS) * TAU + t * 0.9;
        c.position.set(Math.cos(a) * rr * pop, Math.sin(t * 2 + i) * 0.12 * e.s, Math.sin(a) * rr * pop);
        c.rotation.y = t * 3 + i;
        c.scale.setScalar(cs * pop * k);
      });
      const n = cnt(MONEY_BILLS, mul);
      const S = bills.seeds;
      for (let i = 0; i < MONEY_BILLS; i++) {
        if (i >= n) {
          bills.alpha[i] = 0;
          continue;
        }
        const u = fract(t * (0.14 + S[i * 4 + 1] * 0.1) + S[i * 4 + 2]);
        const a = S[i * 4] * TAU + Math.sin(t * 1.5 + i) * 0.6;
        const r2 = e.R * (0.3 + 0.8 * S[i * 4 + 3]);
        bills.pos[i * 3] = e.c.x + Math.cos(a) * r2 + Math.sin(t * 2 + i) * 0.08 * e.s;
        bills.pos[i * 3 + 1] = e.maxY + 0.3 * e.s - u * (e.H + 0.4 * e.s);
        bills.pos[i * 3 + 2] = e.c.z + Math.sin(a) * r2;
        bills.size[i] = e.s * (0.06 + 0.03 * Math.abs(Math.sin(t * 4 + i))) * pop;
        bills.alpha[i] = Math.min(1, (1 - u) * 3) * 0.9;
      }
      flush(bills, MONEY_BILLS);
    },
  };
};
const WISH_LANTERNS = 3;
const WISH_SPARK = 16;
BUILD.wishing = (e) => {
  NY2_MAT.star ||= new THREE.SpriteMaterial({ map: wishStarTex(), transparent: true, depthWrite: false, color: new THREE.Color(1.4, 1.3, 1.2), toneMapped: false });
  const star = new THREE.Sprite(NY2_MAT.star);
  const sw = Math.min(Math.max(e.R * 0.9, 0.45 * e.s), 1.1 * e.s);
  const top = e.maxY + sw * 0.45;
  star.position.set(e.c.x, top, e.c.z);
  star.renderOrder = 6;
  const lanterns = [];
  for (let i = 0; i < WISH_LANTERNS; i++) {
    const L = new THREE.Group();
    L.add(new THREE.Mesh(NY2_GEO.lantern, NY2_MAT.lantern));
    const cap = new THREE.Mesh(NY2_GEO.cap, NY2_MAT.cap);
    cap.position.y = 0.34;
    L.add(cap);
    e.g.add(L);
    lanterns.push(L);
  }
  const sp = cloud(e, WISH_SPARK, 'star', true, { colors: pal(0xd1b3ff, 0xfff59d, 0xffffff, 0xb388ff) });
  e.g.add(star, sp.pts);
  const ls = Math.max(0.1 * e.s, e.R * 0.14);
  const born = { t: null };
  return {
    anchor: sp.pts,
    secondary: [],
    big: [star, ...lanterns],
    update(t, mul) {
      if (born.t == null && t > 0) born.t = t;
      const pop = born.t == null ? 0.001 : popIn(t - born.t);
      const k = pop * (e.mini ? 0.6 : 1);
      star.scale.set(sw * k * (1 + 0.06 * Math.sin(t * 2.2)), sw * k * (1 + 0.06 * Math.sin(t * 2.2)), 1);
      star.position.y = top + Math.sin(t * 1.5 + e.seed * 4) * 0.06 * e.s;
      star.material.rotation = Math.sin(t * 0.8) * 0.15;
      lanterns.forEach((L, i) => {
        const u = fract(t * 0.12 + i / WISH_LANTERNS + e.seed);
        const a = (i / WISH_LANTERNS) * TAU + t * 0.3;
        const r = e.R * 0.9;
        L.position.set(e.c.x + Math.cos(a) * r, e.minY + u * (e.H + 0.6 * e.s), e.c.z + Math.sin(a) * r);
        const fade = Math.min(1, u * 5, (1 - u) * 4);
        L.scale.setScalar(ls * pop * Math.max(0.001, fade));
        L.rotation.y = t + i;
      });
      const n = cnt(WISH_SPARK, mul);
      const S = sp.seeds;
      for (let i = 0; i < WISH_SPARK; i++) {
        if (i >= n) {
          sp.alpha[i] = 0;
          continue;
        }
        const u = fract(t * (0.35 + S[i * 4 + 1] * 0.3) + S[i * 4 + 2]);
        const a = S[i * 4] * TAU + t * 0.7;
        const r = sw * (0.3 + 0.6 * u);
        sp.pos[i * 3] = e.c.x + Math.cos(a) * r;
        sp.pos[i * 3 + 1] = top - u * 0.5 * e.s;
        sp.pos[i * 3 + 2] = e.c.z + Math.sin(a) * r;
        sp.size[i] = e.s * 0.08 * (1 - u) * pop;
        sp.alpha[i] = (1 - u) * 0.95;
      }
      flush(sp, WISH_SPARK);
    },
  };
};
const GOLD_SPARK = 22;
BUILD.gold = (e) => {
  const halo = new THREE.Mesh(NY2_GEO.halo, NY2_MAT.halo);
  halo.rotation.x = -Math.PI / 2;
  const hr = Math.min(Math.max(e.R * 0.45, 0.22 * e.s), 0.6 * e.s);
  const top = e.maxY + 0.18 * e.s;
  halo.position.set(e.c.x, top, e.c.z);
  const sp = cloud(e, GOLD_SPARK, 'star', true, { colors: pal(0xffd600, 0xfff59d, 0xffffff, 0xffab00) });
  e.g.add(halo, sp.pts);
  const born = { t: null };
  return {
    anchor: sp.pts,
    secondary: [],
    big: [halo],
    update(t, mul) {
      if (born.t == null && t > 0) born.t = t;
      const pop = born.t == null ? 0.001 : popIn(t - born.t);
      halo.scale.setScalar(hr * pop * (e.mini ? 0.7 : 1));
      halo.position.y = top + Math.sin(t * 1.8 + e.seed * 5) * 0.04 * e.s;
      halo.rotation.z = t * 0.6;
      const n = cnt(GOLD_SPARK, mul);
      const S = sp.seeds;
      for (let i = 0; i < GOLD_SPARK; i++) {
        if (i >= n) {
          sp.alpha[i] = 0;
          continue;
        }
        const u = fract(t * (0.25 + S[i * 4 + 1] * 0.25) + S[i * 4 + 2]);
        const a = S[i * 4] * TAU + t * 0.5;
        const r = e.R * (0.4 + 0.7 * S[i * 4 + 3]);
        const tw = 0.5 + 0.5 * Math.abs(Math.sin(t * 3 + i * 1.7));
        sp.pos[i * 3] = e.c.x + Math.cos(a) * r;
        sp.pos[i * 3 + 1] = e.minY + u * (e.H + 0.3 * e.s);
        sp.pos[i * 3 + 2] = e.c.z + Math.sin(a) * r;
        sp.size[i] = e.s * 0.09 * tw * pop * (1 - u * 0.5);
        sp.alpha[i] = Math.min(1, (1 - u) * 2.5) * tw;
      }
      flush(sp, GOLD_SPARK);
    },
  };
};

const SKIN = {
  money: { color: 0x2ecc71, rim: 1.7, tint: 0.12, pow: 1.8, stars: 0.3 }, // 💰 Issue #41：綠金邊
  wishing: { color: 0xb388ff, rim: 2.0, tint: 0.18, pow: 1.6, stars: 0.9 }, // 🌠 紫色願望光 + 閃閃
  gold: { color: 0xffc400, rim: 2.2, tint: 0.6, pow: 1.4, stars: 0.7 }, // 🥇 成隻變金色 + 閃閃
  y2027: { color: 0xffc940, rim: 1.9, tint: 0.2, pow: 1.7, stars: 0.35 }, // 🎆 Issue #41 New Year：金色邊 + 閃閃
  fireworks: { color: 0xff5fd2, rim: 1.9, tint: 0.18, pow: 1.7, stars: 0.45 }, // 🎇 粉紅煙花邊
  dragon: { color: 0xff3d2e, rim: 2.0, tint: 0.16, dark: 0.08, pow: 1.7 }, // 🐉 紅金龍鱗邊
  starstruck: { color: 0xb8a878, rim: 0.9, tint: 0.16, dark: 0.18, pow: 2.3, stars: 0.12 }, // 💫 Issue #41：暗淡灰金邊、成隻暗少少
  fire: { color: 0xff5a14, rim: 1.9, tint: 0.14, pow: 1.8 },
  eclipse: { color: 0xe0a8ff, rim: 2.6, tint: 0.06, dark: 0.42, pow: 2.4, stars: 0.25 },
  spectral: { color: 0x84ffff, rim: 2.2, tint: 0.28, pow: 1.4, flicker: 1 },
  phantom: { color: 0x7c4dff, rim: 2.2, tint: 0.26, dark: 0.1, pow: 1.5, flicker: 1 },
  meteoric: { color: 0x40c4ff, rim: 1.9, tint: 0.2, pow: 1.7, stars: 0.5 },
  astral: { color: 0xff6ec7, rim: 1.8, tint: 0.2, dark: 0.2, pow: 1.7, stars: 1.2 },
  demonic: { color: 0xff1744, rim: 2.2, tint: 0.16, dark: 0.3, pow: 1.6 },
  time: { color: 0xffc400, rim: 1.8, tint: 0.16, pow: 1.8, stars: 0.4 },
  tame: { color: 0xffa726, rim: 1.7, tint: 0.14, pow: 1.9 },
  alien: { color: 0x76ff03, rim: 2.0, tint: 0.22, pow: 1.6 },
  present: { color: 0x00e676, rim: 1.7, tint: 0.12, pow: 1.9, stars: 0.35 },
  tundra: { color: 0xeaf6ff, rim: 1.1, tint: 0.08, pow: 2.2, stars: 0.25 }, // 🏔️ 淡淡白霜邊
  frozen: { color: 0x8fdcff, rim: 1.6, tint: 0.3, dark: 0.12, pow: 1.6, stars: 0.6 }, // 🧊 Issue #38：冇咗大冰殼 → 隻寵物本身變冰藍色 + 閃閃冰光
  cosmic: { color: 0x7c4dff, rim: 2.0, tint: 0.22, dark: 0.15, pow: 1.6, stars: 1.0 }, // 🌌 Issue #31
  aurora: { color: 0x64ffda, rim: 2.1, tint: 0.2, pow: 1.6, stars: 0.6 }, // 🌠 Issue #33
  godfall: { color: 0xffc940, rim: 1.9, tint: 0.18, pow: 1.6, stars: 0.6 }, // ⚔️ Issue #37：金色神聖發光邊 + 閃閃金點
  wanted: { color: 0xffb300, rim: 1.8, tint: 0.12, pow: 1.8, stars: 0.3 }, // 📜 Issue #38：金色警長邊
  rune: { color: 0xb388ff, rim: 2.0, tint: 0.14, dark: 0.08, pow: 1.7, glyph: 1 },
  mecha: { color: 0xff5252, rim: 1.8, tint: 0.1, dark: 0.12, pow: 1.8 }, // 🤖 Issue #41：紅色鐵甲邊
  snowglobe: { color: 0xcfeeff, rim: 1.3, tint: 0.06, pow: 2.0, stars: 0.3 }, // 🌨️ Issue #41：淡淡雪白邊
  starfall: { color: 0x8fb4ff, rim: 1.9, tint: 0.16, dark: 0.08, pow: 1.7, stars: 1.1 }, // 🌟 Issue #38（12-13 Admin Abuse）：淡藍星光邊 + 身上閃閃星 // 🔮 Issue #38：紫色邊 + 身上符文線（glyph）
};
const skinTime = { value: 0 };
const skinSets = new Map(); // 'fire+time' → { uniforms, kinds }
function skinSet(kinds) {
  const key = kinds.join('+');
  if (!skinSets.has(key)) skinSets.set(key, {
    kinds,
    uMutCol: { value: new THREE.Color(SKIN[kinds[0]].color) },
    uMutK: { value: new THREE.Vector4() }, // rim, tint, dark, stars
    uMutF: { value: new THREE.Vector3() }, // pow, flicker, glyph（🔮 符文線）
  });
  return skinSets.get(key);
}
// 每格：疊咗幾種就輪住轉顏色（同埋強度一齊過渡）
const _ka = new THREE.Vector4();
const _kb = new THREE.Vector4();
const _ca = new THREE.Color();
function tickSkins(time) {
  skinTime.value = time;
  for (const set of skinSets.values()) {
    const n = set.kinds.length;
    const u = n > 1 ? (time * 0.5) % n : 0;
    const i = Math.floor(u);
    const f = n > 1 ? smooth(0.6, 1, u - i) : 0;
    const A = SKIN[set.kinds[i]];
    const B = SKIN[set.kinds[(i + 1) % n]];
    set.uMutCol.value.set(A.color).lerp(_ca.set(B.color), f);
    _ka.set(A.rim, A.tint, A.dark || 0, A.stars || 0);
    _kb.set(B.rim, B.tint, B.dark || 0, B.stars || 0);
    set.uMutK.value.copy(_ka).lerp(_kb, f);
    set.uMutF.value.set(A.pow + (B.pow - A.pow) * f, (A.flicker || 0) * (1 - f) + (B.flicker || 0) * f, (A.glyph || 0) * (1 - f) + (B.glyph || 0) * f);
  }
}
const SKIN_FRAG_COLOR = `
  {
    float mutL = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    vec3 mutTinted = uMutCol * (mutL * 1.25 + 0.12);
    diffuseColor.rgb = mix(diffuseColor.rgb, mutTinted, uMutK.y) * (1.0 - uMutK.z);
  }`;
// 🔮 符文線：寵物每件零件自己嘅座標分格（揀最正對嘅一面），有啲格畫一個盧恩字，一個個輪住亮
const SKIN_FRAG_FUNCS = `
float mutSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}
float mutGlyphD(vec2 f, float k) {
  float d = mutSeg(f, vec2(0.4, 0.15), vec2(0.4, 0.85));
  if (k < 0.5) d = min(d, min(mutSeg(f, vec2(0.4, 0.6), vec2(0.66, 0.78)), mutSeg(f, vec2(0.4, 0.42), vec2(0.66, 0.6))));
  else if (k < 1.5) d = min(mutSeg(f, vec2(0.5, 0.15), vec2(0.5, 0.85)), min(mutSeg(f, vec2(0.5, 0.55), vec2(0.28, 0.8)), mutSeg(f, vec2(0.5, 0.55), vec2(0.72, 0.8))));
  else if (k < 2.5) d = min(d, min(mutSeg(f, vec2(0.4, 0.68), vec2(0.64, 0.5)), mutSeg(f, vec2(0.64, 0.5), vec2(0.4, 0.32))));
  else d = min(min(mutSeg(f, vec2(0.3, 0.2), vec2(0.3, 0.8)), mutSeg(f, vec2(0.7, 0.2), vec2(0.7, 0.8))), min(mutSeg(f, vec2(0.3, 0.2), vec2(0.7, 0.8)), mutSeg(f, vec2(0.7, 0.2), vec2(0.3, 0.8))));
  return d;
}`;
const SKIN_FRAG_EMISSIVE = `
  {
    float mutFres = 1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
    float mutWave = 0.82 + 0.18 * sin(uMutT * 3.0 + gl_FragCoord.y * 0.02);
    float mutFl = mix(1.0, 0.55 + 0.45 * step(0.0, sin(uMutT * 11.0) + sin(uMutT * 4.3 + 1.7) + 0.6), uMutF.y);
    totalEmissiveRadiance += uMutCol * (pow(mutFres, uMutF.x) * uMutK.x * mutWave * mutFl + uMutK.y * 0.08);
    if (uMutK.w > 0.0) {
      vec2 mutC = floor(gl_FragCoord.xy / 3.0);
      float mutH = fract(sin(dot(mutC, vec2(12.9898, 78.233))) * 43758.5453);
      float mutTw = step(0.982, mutH) * (0.35 + 0.65 * abs(sin(uMutT * 2.5 + mutH * 80.0)));
      totalEmissiveRadiance += mix(vec3(1.0), uMutCol, 0.3) * mutTw * uMutK.w * 2.2;
    }
    #ifdef MUT_GLYPH
    if (uMutF.z > 0.001) {
      vec3 mutAN = abs(vMutN);
      vec2 mutUV = (mutAN.x > mutAN.y && mutAN.x > mutAN.z ? vMutP.zy : (mutAN.y > mutAN.z ? vMutP.xz : vMutP.xy)) * MUT_GLYPH;
      vec2 mutCell = floor(mutUV);
      float mutR = fract(sin(dot(mutCell, vec2(127.1, 311.7))) * 43758.5453);
      float mutD = mutGlyphD(fract(mutUV), floor(fract(mutR * 7.13) * 4.0));
      float mutAA = max(0.015, fwidth(mutUV.x) + fwidth(mutUV.y));
      float mutLine = 1.0 - smoothstep(0.045, 0.045 + mutAA, mutD);
      float mutFar = 1.0 - smoothstep(0.08, 0.25, mutAA); // 好遠（格太細）就唔畫，唔會閃到花
      float mutOn = 0.2 + 0.8 * pow(0.5 + 0.5 * sin(uMutT * 1.6 + mutR * 40.0), 4.0);
      totalEmissiveRadiance += mix(uMutCol, vec3(0.45, 0.95, 1.0), step(0.8, mutR)) * mutLine * mutFar * mutOn * step(0.5, mutR) * uMutF.z * 1.6;
    }
    #endif
  }`;
const MUT_GLYPH_FREQ = '3.0'; // 每單位幾多格（寵物模型自己嘅單位）
const skinCache = new Map(); // `${material.uuid}|${key}` → 加咗 shader 嘅副本
function skinMaterial(orig, set) {
  if (!orig || !('emissive' in orig) || orig.isShaderMaterial || orig.userData.noMutSkin) return orig;
  const ck = `${orig.uuid}|${set.kinds.join('+')}`;
  let m = skinCache.get(ck);
  if (m) return m;
  if (skinCache.size > 3000) skinCache.clear();
  m = orig.clone();
  m.userData = { ...orig.userData, mutSkinOf: orig };
  m.onBeforeCompile = (shader) => {
    orig.onBeforeCompile?.(shader);
    if (!shader.fragmentShader.includes('#include <emissivemap_fragment>') || !shader.fragmentShader.includes('vViewPosition')) return;
    shader.uniforms.uMutCol = set.uMutCol;
    shader.uniforms.uMutK = set.uMutK;
    shader.uniforms.uMutF = set.uMutF;
    shader.uniforms.uMutT = skinTime;
    // 🔮 符文線要零件自己嘅位置同方向（vertex shader 傳過嚟）；搵唔到位插就唔畫符文
    const glyph = shader.vertexShader.includes('#include <begin_vertex>') && shader.vertexShader.includes('#include <beginnormal_vertex>');
    if (glyph) {
      shader.vertexShader = 'varying vec3 vMutP;\nvarying vec3 vMutN;\n' + shader.vertexShader
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvMutN = objectNormal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMutP = transformed;');
    }
    shader.fragmentShader = (glyph ? `#define MUT_GLYPH ${MUT_GLYPH_FREQ}\nvarying vec3 vMutP;\nvarying vec3 vMutN;\n${SKIN_FRAG_FUNCS}\n` : '') + 'uniform vec3 uMutCol;\nuniform vec4 uMutK;\nuniform vec3 uMutF;\nuniform float uMutT;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n${SKIN_FRAG_COLOR}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${SKIN_FRAG_EMISSIVE}`);
  };
  const base = orig.customProgramCacheKey?.() || '';
  m.customProgramCacheKey = () => `mutskin2|${base}`;
  skinCache.set(ck, m);
  return m;
}
// 寵物本身嘅零件（唔包特效）
function skinMeshes(model, out = []) {
  for (const ch of model.children) {
    if (ch.userData.isMutationAura) continue;
    if ((ch.isMesh || ch.isSkinnedMesh) && !ch.isPoints) out.push(ch);
    skinMeshes(ch, out);
  }
  return out;
}
function restoreSkin(mesh) {
  if (mesh.userData.mutOrig === undefined) return;
  mesh.material = mesh.userData.mutOrig;
  delete mesh.userData.mutOrig;
}
// 跟返寵物而家有咩變異（同 Hide Mutations）換物料
function applySkin(model) {
  const entries = model.userData.auraEntries || [];
  const kinds = Object.keys(model.userData.fireAuras || {}).filter((k) => SKIN[k]);
  const on = kinds.length && entries.some((e) => e.force || !fxHidden);
  const meshes = skinMeshes(model);
  const set = on ? skinSet(MUTATION_ORDER.filter((k) => kinds.includes(k))) : null;
  const pairs = [];
  for (const mesh of meshes) {
    restoreSkin(mesh);
    if (!set) continue;
    const orig = mesh.material;
    const next = Array.isArray(orig) ? orig.map((m) => skinMaterial(m, set)) : skinMaterial(orig, set);
    if (next === orig) continue;
    mesh.userData.mutOrig = orig;
    mesh.material = next;
    for (const [a, b] of Array.isArray(orig) ? orig.map((o, i) => [o, next[i]]) : [[orig, next]]) if (a !== b && !pairs.some((p) => p[0] === a)) pairs.push([a, b]);
  }
  model.userData.mutSkinPairs = pairs;
}
const MUTATION_ORDER = Object.keys(SKIN);
// ⚡ lag v6（Issue #39）：動物焊法用物料表焊咗嘅焊件係新 mesh → 幫佢哋換返變異物料（搵有 fireAuras 嗰層：自己、上面或者下面）
setAnimalReskin((root) => {
  let model = null;
  for (let p = root; p && !model; p = p.parent) if (p.userData.fireAuras) model = p;
  if (!model) root.traverse((o) => { if (!model && o.userData.fireAuras) model = o; });
  if (model) applySkin(model);
});
// 有啲寵物會自己郁物料（眨眼變色、發光一閃一閃）：副本跟返原本
function syncSkin(model) {
  for (const [a, b] of model.userData.mutSkinPairs || []) {
    if (a.color) b.color.copy(a.color);
    if (a.emissive) b.emissive.copy(a.emissive);
    b.emissiveIntensity = a.emissiveIntensity;
    b.opacity = a.opacity;
    b.visible = a.visible;
  }
}

// ---------- 加特效 ----------
const all = new Set(); // 全部（清理用）
let seen = new Set(); // 上一格有畫到嘅
let nextId = 1;
const _cam = new THREE.Vector3();

// 🙈 Hide Mutations（Issue #25，小朋友 2026-11-29）：設定入面收埋所有變異特效（光環、粒子、搖搖眼、帽…），睇得清楚啲、快啲
// 淨係收埋個樣：寵物照樣有變異、照樣賺錢。存喺 localStorage；Index 3D 睇圖同變異動畫（force）照樣顯示
const HIDE_KEY = 'animal-rescue-hide-mutations';
let fxHidden = false;
try {
  fxHidden = localStorage.getItem(HIDE_KEY) === '1';
} catch {
  // 冇 localStorage 就照顯示
}
export const mutationFxHidden = () => fxHidden;
const showEntry = (e) => {
  const on = e.force || !fxHidden;
  for (const r of e.roots) r.visible = on;
  if (!on) setHidden(e, false); // 🟣 Phantom 瞬移收埋咗隻寵物：放返出嚟
  applySkin(e.model); // ✨ 寵物本身嘅變異色都收埋／放返
};
export function setMutationFxHidden(hide) {
  fxHidden = !!hide;
  try {
    localStorage.setItem(HIDE_KEY, fxHidden ? '1' : '0');
  } catch {
    // 記唔到就算
  }
  for (const e of all) showEntry(e);
  return fxHidden;
}

// 寵物本身（唔計特效、收埋咗嘅零件）喺 model 自己座標嘅方框
const _lbM = new THREE.Matrix4();
const _lbInv = new THREE.Matrix4();
const _lbB = new THREE.Box3();
const isGlowMat = (m) => !m || m.blending === THREE.AdditiveBlending || (m.transparent && m.depthWrite === false);
function localBox(model, solidOnly = false) {
  _lbInv.copy(model.matrixWorld).invert();
  const box = new THREE.Box3();
  model.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry?.attributes.position) return;
    for (let p = o; p && p !== model; p = p.parent) if (p.userData.isMutationAura || p.visible === false) return;
    if (solidOnly && [].concat(o.material).some(isGlowMat)) return; // 🧩 Issue #39：寵物自己嘅光暈／透明光片唔計（唔係身體）
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.union(_lbB.copy(o.geometry.boundingBox).applyMatrix4(_lbM.multiplyMatrices(_lbInv, o.matrixWorld)));
  });
  return box;
}

export function addFireAura(model, kind = 'fire', { force = false } = {}) {
  if (kind && kind.includes('+')) return kind.split('+').forEach((k) => addFireAura(model, k, { force })); // 疊咗幾種變異：每種一層（邊個做主角由 restack 揀）
  if (!BUILD[kind]) return;
  model.userData.fireAuras ??= {};
  if (model.userData.fireAuras[kind]) return;
  if (model.userData.noFireAura || model.userData.inner?.userData.noFireAura) return; // Royal Skywhale：小朋友唔要佢身邊有圈火
  unmergeWithin(model); // ⚡ Issue #38：焊咗零件嘅動物（animalMerge.js）拆返先（特效要用原本零件搵個頭、量大細），下一格會再焊過
  // 量大細時唔計之前嘅特效（每層都用返寵物本身嘅大細，唔會一層大過一層）
  const prev = Object.values(model.userData.fireAuras);
  prev.forEach((g) => model.remove(g));
  model.updateWorldMatrix(true, true); // 連埋上面嘅 group 一齊更新（上面啱啱郁咗都計啱大細）
  // Issue #38（「DONT MAKE THEM SO BIG」）：逐件零件喺 model 自己嘅座標量（唔計貼喺個頭嘅搖搖眼／帽）。
  // 以前用世界方框再轉返嚟：寵物打斜咗，方框會大好多 → 特效大過隻寵物
  let box = localBox(model, true);
  if (box.isEmpty()) box = localBox(model);
  if (box.isEmpty()) {
    const world = new THREE.Box3().setFromObject(model);
    if (!world.isEmpty()) {
      // 轉做 model 自己嘅座標（之後放大縮細、搬位都跟住）
      const corners = [];
      for (let i = 0; i < 8; i++) corners.push(model.worldToLocal(V(i & 1 ? world.max.x : world.min.x, i & 2 ? world.max.y : world.min.y, i & 4 ? world.max.z : world.min.z)));
      box = new THREE.Box3().setFromPoints(corners);
    }
  }
  prev.forEach((g) => model.add(g));
  if (box.isEmpty()) return;
  const size = box.getSize(V(0, 0, 0));
  const c = box.getCenter(V(0, 0, 0));
  const layer = prev.length;
  // 全部特效大細跟寵物自己（細隻寵物、手上嘅寵物都啱）。
  // 🧩 Issue #39：唔再淨係用最長嗰邊（長尾／長頸／大翼會令特效大過隻寵物）：同「身體大細」（三邊平均）取細嗰個
  const s = Math.max(0.01, Math.min(Math.max(size.x, size.y, size.z) / 2, Math.cbrt(Math.max(1e-9, size.x * size.y * size.z)) * 0.6));
  const R = (Math.max(size.x, size.z) * 0.55 + 0.1 * s) * (1 + 0.1 * layer); // 第二、三層大少少，唔會撞埋一齊
  const g = new THREE.Group();
  g.userData.isMutationAura = true;
  const e = {
    id: nextId++, kind, model, g, c, R, s, layer, seed: Math.random(),
    H: Math.max(0.2 * s, size.y), minY: box.min.y, maxY: box.max.y, width: size.x, depth: size.z,
    bound: Math.max(R * 1.7, size.y * 1.6) + s, own: [], lod: 0,
  };
  const before = new Set();
  model.traverse((o) => o.userData.isMutationAura && before.add(o));
  const fx = BUILD[kind](e);
  Object.assign(e, fx);
  e.force = force;
  e.secondary ??= [];
  g.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
  });
  // 有畫到先郁：記低邊個鏡頭睇緊（用嚟計遠近）、畫面幾高（粒子大細）
  fx.anchor.onBeforeRender = (renderer, scene, camera) => {
    const rt = renderer.getRenderTarget();
    halfH.value = (rt ? rt.height : renderer.getDrawingBufferSize(_tmp2).y) / 2;
    e.camX = camera.matrixWorld.elements[12];
    e.camY = camera.matrixWorld.elements[13];
    e.camZ = camera.matrixWorld.elements[14];
    seen.add(e);
  };
  model.add(g);
  // 呢層特效所有「根」（g + 貼喺個頭嘅搖搖眼／牛仔帽）：Hide Mutations 用
  e.roots = [];
  model.traverse((o) => o.userData.isMutationAura && !before.has(o) && e.roots.push(o));
  if (fxHidden && !force) showEntry(e);
  model.userData.fireAura = g;
  model.userData.fireAuras[kind] = g;
  model.userData.auraLayers = (model.userData.auraLayers || 0) + 1;
  // 🧩 Issue #39：大件嘢（光環圈、絲帶、光柱…）；錨（anchor）一定要畫到先會郁，唔收
  e.bigSet = new Set((fx.big || []).filter((o) => o && o !== fx.anchor && !isAncestorOf(o, fx.anchor)));
  e.mini = false;
  fx.update(0, 1, 0); // 第一格已經有嘢睇
  all.add(e);
  (model.userData.auraEntries ??= []).push(e);
  restack(model);
  applySkin(model); // ✨ 寵物本身變色 + 發光邊
}

// 💫 Issue #41 Festive Star：⭐ Star Remover 拔走咗星 → 拆走嗰層特效（同埋寵物皮膚變返）
export function removeFireAura(model, kind) {
  if (!model?.userData.fireAuras?.[kind]) return false;
  unmergeWithin(model);
  const list = model.userData.auraEntries || [];
  for (const e of list) {
    if (e.kind !== kind) continue;
    for (const r of e.roots || []) r.removeFromParent();
    e.g.removeFromParent();
    all.delete(e);
    seen.delete(e);
  }
  model.userData.auraEntries = list.filter((e) => e.kind !== kind);
  delete model.userData.fireAuras[kind];
  const left = Object.values(model.userData.fireAuras);
  model.userData.fireAura = left[left.length - 1] || null;
  model.userData.auraLayers = Math.max(0, (model.userData.auraLayers || 1) - 1);
  restack(model);
  applySkin(model);
  return true;
}

// 🧩 Issue #39（小朋友：「yo umm why does it look like this」，疊咗 6 種變異嘅寵物俾特效遮晒）：
// 疊咗幾種變異 → 揀一個做主角（最值錢嗰個；一樣就揀後啲加入遊戲嗰個）全套特效照畫；
// 其他做配角：淨係留細記號（搖搖眼、帽、細蝴蝶結、粒子、寵物皮膚顏色），大件嘢（圈、絲帶、光柱、翼）收埋
function isAncestorOf(a, o) {
  for (let p = o?.parent; p; p = p.parent) if (p === a) return true;
  return false;
}
function restack(model) {
  const list = model.userData.auraEntries || [];
  let main = null;
  let best = -Infinity;
  for (const e of list) {
    const score = (mutationInfo(e.kind)?.money || 1) * 1000 + MUTATIONS.indexOf(e.kind);
    if (score > best) {
      best = score;
      main = e;
    }
  }
  for (const e of list) {
    e.mini = list.length > 1 && e !== main;
    const show = e.lod < 2 && quality > 0;
    for (const o of e.bigSet) o.visible = !e.mini && (!e.secondary.includes(o) || show);
  }
}

// 自己畫嘅場景（例如變異動畫 src/mutateFx.js，嗰陣主畫面暫停緊）：直接郁呢隻寵物嘅特效
export function animateModelAuras(model, time) {
  tickSkins(time);
  syncSkin(model);
  for (const e of model.userData.auraEntries || []) e.update(time, QUALITY_MUL[quality], 0);
}
const _tmp2 = new THREE.Vector2();

// 寵物仲喺唔喺場景
const onStage = (o) => {
  while (o.parent) o = o.parent;
  return o.isScene;
};

let frame = 0;
let lastCount = 0;
export function animateFireAuras(time) {
  frame++;
  const list = seen;
  seen = new Set();
  // 太多隻同時喺畫面：每隻都減少粒子
  const budget = Math.min(1, 40 / Math.max(1, lastCount));
  lastCount = list.size;
  const qMul = QUALITY_MUL[quality];
  for (const e of list) {
    if (!e.g.parent || (fxHidden && !e.force)) continue;
    _cam.set(e.camX, e.camY, e.camZ);
    _p.copy(e.c).applyMatrix4(e.g.matrixWorld);
    const ws = _s.setFromMatrixColumn(e.g.matrixWorld, 0).length();
    const eff = _cam.distanceTo(_p) / (1 + e.R * ws * 0.25);
    const lod = eff < 24 ? 0 : eff < 60 ? 1 : 2;
    if (lod !== e.lod || quality !== e.q) {
      e.lod = lod;
      e.q = quality;
      const show = lod < 2 && quality > 0;
      for (const o of e.secondary) o.visible = show && !(e.mini && e.bigSet.has(o)); // 🧩 Issue #39：配角嘅大件嘢一直收埋
    }
    if (lod === 2 && (frame + e.id) % 3) continue; // 好遠：每 3 格先郁一次
    if (lod === 0 && e.layer === 0) syncSkin(e.model);
    const stack = 1 / (1 + 0.35 * ((e.model.userData.auraLayers || 1) - 1));
    e.update(time, qMul * [1, 0.6, 0.25][lod] * stack * budget, lod);
  }
  tickSkins(time); // ✨ 變異皮膚（顏色輪住轉、閃）
  // 共用物料嘅閃動（每格一次）
  MAT.fireGlow.opacity = 0.38 + 0.14 * Math.sin(time * 7) + 0.06 * Math.sin(time * 17);
  MAT.rays.rotation = time * 0.25;
  MAT.nebula.rotation = -time * 0.08;
  MAT.starLines.opacity = 0.3 + 0.25 * Math.abs(Math.sin(time * 0.9));
  MAT.runes.opacity = 0.45 + 0.25 * Math.abs(Math.sin(time * 2.2));
  MAT.ghost.opacity = 0.8 + 0.2 * Math.sin(time * 9);
  // 每 ~5 秒清理：離開咗場景超過 60 秒嘅放返 GPU 記憶（再出返嚟 three.js 會自動重新上載）
  if (frame % 300 === 0) for (const e of all) {
    if (onStage(e.g)) {
      e.offSince = null;
      continue;
    }
    e.offSince ??= time;
    if (time - e.offSince > 60) {
      setHidden(e, false);
      e.own.forEach((o) => o.dispose());
      all.delete(e);
    }
  }
}
