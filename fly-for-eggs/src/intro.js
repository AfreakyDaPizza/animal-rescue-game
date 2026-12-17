// 🎬 Fly for Eggs 開場短片（Issue #41，小朋友原稿：「you were caught by krampus and placed into a machine and you suddenly teleport in this game」）
//
// 用法：await playIntro({ renderer, play, setMood })
//   renderer = 主遊戲嘅 WebGLRenderer（已經擺好喺畫面）；我哋自己開一個 scene + 鏡頭，自己 requestAnimationFrame
//   play(name) = sound.js 嘅 play；setMood(mood) = sound.js setMusicMood（冇都得）
// 故事（大約 17 秒，隨時可以 ⏭ Skip／Enter／Esc／Space 跳過）：
//   1) 落雪嘅夜晚森林，護林員行緊路 → 2) Krampus 由黑暗飄出嚟、吼 → 3) 一手捉住你 →
//   4) 揸住你飄去一部發光傳送機，掟你入玻璃管 → 5) 拉掣，機器充電、閃電 → 6) 白光！→
//   7) 你喺一條雲 + 蛋嘅天空隧道入面轉轉轉咁飛 →「Fly for Eggs!」→ 白色淡出（主遊戲 Hub 喺後面出現）
// 完咗：清走自己整嘅 geometry／物料、移除畫面上嘅字幕層，resolve。
// 注意：Krampus 同護林員公仔嘅物料係佢哋檔案共用嘅（krampusModel.js／thirdPerson.js），唔好 dispose 佢哋。

import * as THREE from 'three';
import { buildAvatar, applyRangerSkin } from '../../src/thirdPerson.js';
import { buildKrampusRig, krampusFx } from '../../src/krampusModel.js';
import { RANGER_SKINS } from '../../src/skins.js';

const DURATION = 17.2; // 秒
const MACHINE = new THREE.Vector3(10, 0, -2); // 傳送機位置
const TUNNEL = new THREE.Vector3(3000, 0, 0);
const ZAXIS = new THREE.Vector3(0, 0, 1); // 天空隧道放喺好遠（同森林分開）

// ---------- 字幕層 CSS（自己塞落 <head>，唔使另外 link）----------
const CSS = `
#ffe-intro { position: fixed; inset: 0; z-index: 50; pointer-events: none; font-family: 'Fredoka', 'Trebuchet MS', system-ui, sans-serif; }
#ffe-intro .bar { position: absolute; left: 0; right: 0; height: 0; background: #000; transition: height 0.6s ease; }
#ffe-intro .bar.top { top: 0; } #ffe-intro .bar.bot { bottom: 0; }
#ffe-intro.on .bar { height: 11vh; }
#ffe-intro .cap { position: absolute; left: 50%; bottom: calc(11vh + 14px); transform: translate(-50%, 10px); opacity: 0; max-width: 90vw;
  text-align: center; color: #fff; font-weight: 700; font-size: clamp(18px, 3.6vw, 30px); letter-spacing: 0.3px;
  padding: 8px 22px; border-radius: 999px; background: linear-gradient(170deg, rgba(32,52,92,0.88), rgba(11,19,38,0.88));
  border: 1.5px solid rgba(255,255,255,0.25); box-shadow: 0 6px 18px rgba(0,0,0,0.35); text-shadow: 0 2px 0 rgba(0,0,0,0.35);
  transition: opacity 0.35s ease, transform 0.35s ease; }
#ffe-intro .cap.show { opacity: 1; transform: translate(-50%, 0); }
#ffe-intro .title { position: absolute; left: 50%; top: 42%; transform: translate(-50%, -50%) scale(0.6); opacity: 0; white-space: nowrap;
  font-weight: 700; font-size: clamp(44px, 11vw, 110px); color: #fff8d6; letter-spacing: 1px;
  text-shadow: 0 4px 0 #e0a100, 0 8px 0 #8a5a00, 0 14px 30px rgba(0,0,0,0.45); transition: opacity 0.5s ease, transform 0.6s cubic-bezier(.2,1.6,.4,1); }
#ffe-intro .title.show { opacity: 1; transform: translate(-50%, -50%) scale(1); }
#ffe-intro .flash { position: absolute; inset: 0; background: #fff; opacity: 0; }
#ffe-intro .skip { position: absolute; right: calc(16px + env(safe-area-inset-right, 0px)); bottom: calc(11vh + 14px + env(safe-area-inset-bottom, 0px));
  pointer-events: auto; cursor: pointer; font: 700 16px/1 'Fredoka', system-ui, sans-serif; color: #eef4ff; padding: 10px 16px; min-height: 42px;
  border-radius: 999px; border: 1.5px solid rgba(255,255,255,0.3); background: linear-gradient(170deg, rgba(32,52,92,0.9), rgba(11,19,38,0.9));
  box-shadow: 0 3px 0 rgba(0,0,0,0.35); touch-action: manipulation; }
#ffe-intro .skip:active { transform: translateY(2px); }
#ffe-intro .skip kbd { font: 700 11px/1.4 'Fredoka', system-ui, sans-serif; padding: 0 5px; border-radius: 5px; background: #ffc107; color: #3e2723; margin-left: 6px; }
@media (pointer: coarse) { #ffe-intro .skip kbd { display: none; } }
@media (max-width: 600px) { #ffe-intro .cap { bottom: calc(11vh + 70px); font-size: 19px; max-width: calc(100vw - 32px); width: max-content; border-radius: 18px; } #ffe-intro .title { font-size: 13vw; white-space: normal; text-align: center; width: 92vw; line-height: 1.05; } }
@media (max-height: 500px) { #ffe-intro.on .bar { height: 7vh; } #ffe-intro .cap, #ffe-intro .skip { bottom: calc(7vh + 8px); } }
`;

// 字幕時間表：[開始, 完, 字]
const CAPTIONS = [
  [0.6, 2.6, 'One snowy night in the forest...'],
  [3.3, 5.0, 'Who is that?!'],
  [5.4, 7.8, 'Krampus caught you!'],
  [8.1, 10.6, 'He threw you into his machine...'],
  [10.9, 12.6, 'The machine is charging up!'],
  [13.3, 15.4, 'ZAP! You were teleported to a world in the sky...'],
];
const TITLE_AT = 15.4;

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x) => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};
const seg = (t, a, b) => smooth((t - a) / (b - a)); // t 喺 a→b 之間：0→1（平滑）
const lerp = (a, b, k) => a + (b - a) * k;

export function playIntro({ renderer, play = () => {}, setMood = () => {} } = {}) {
  return new Promise((resolve) => {
    const own = []; // 自己整嘅 geometry／物料／紋理：完咗 dispose
    const keep = (x) => (own.push(x), x);
    const M = (opts) => keep(new THREE.MeshStandardMaterial(opts));
    const G = (g) => keep(g);

    // ---------- 字幕層 ----------
    let style = document.getElementById('ffe-intro-style');
    if (!style) {
      style = document.createElement('style');
      style.id = 'ffe-intro-style';
      style.textContent = CSS;
      document.head.appendChild(style);
    }
    const ui = document.createElement('div');
    ui.id = 'ffe-intro';
    ui.innerHTML = '<div class="bar top"></div><div class="bar bot"></div><div class="cap"></div><div class="title">🥚 Fly for Eggs! 🪽</div><div class="flash"></div><button class="skip" type="button">⏭ Skip<kbd>Enter</kbd></button>';
    document.body.appendChild(ui);
    const capEl = ui.querySelector('.cap');
    const titleEl = ui.querySelector('.title');
    const flashEl = ui.querySelector('.flash');
    requestAnimationFrame(() => ui.classList.add('on'));

    // ---------- scene + 鏡頭 ----------
    const scene = new THREE.Scene();
    const nightBg = new THREE.Color(0x0b1230);
    scene.background = nightBg;
    scene.fog = new THREE.Fog(0x0b1230, 14, 46);
    const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 400);
    const onResize = () => {
      camera.aspect = innerWidth / innerHeight;
      // 打直手機：畫面窄 → 闊啲嘅視野，唔好切走 Krampus
      camera.fov = camera.aspect < 0.8 ? 70 : 50;
      camera.updateProjectionMatrix();
    };
    onResize();
    addEventListener('resize', onResize);

    // ---------- 🌲 夜晚森林 ----------
    const forest = new THREE.Group();
    scene.add(forest);
    forest.add(new THREE.HemisphereLight(0x5c7cc8, 0x1a1a2e, 0.9));
    const moon = new THREE.DirectionalLight(0xbcd2ff, 1.1);
    moon.position.set(-10, 20, 8);
    forest.add(moon);
    const ground = new THREE.Mesh(G(new THREE.CircleGeometry(60, 32)), M({ color: 0xe8eef8, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    forest.add(ground);
    const moonBall = new THREE.Mesh(G(new THREE.SphereGeometry(3, 16, 12)), keep(new THREE.MeshBasicMaterial({ color: 0xfff6d6, fog: false })));
    moonBall.position.set(-24, 22, -40);
    forest.add(moonBall);
    // 樹：兩款 InstancedMesh（樹身 + 三層葉），好輕
    const treeSpots = [];
    for (let i = 0; i < 46; i++) {
      const a = i * 2.39996;
      const r = 13 + ((i * 37) % 23);
      const x = Math.cos(a) * r + 3;
      const z = Math.sin(a) * r - 4;
      if (Math.abs(z + 1) < 6 && x > -14 && x < 16) continue; // 留空地俾故事
      treeSpots.push([x, z, 0.8 + ((i * 13) % 7) * 0.12]);
    }
    const trunkI = new THREE.InstancedMesh(G(new THREE.CylinderGeometry(0.25, 0.35, 2, 6)), M({ color: 0x4e342e, roughness: 1 }), treeSpots.length);
    const leafI = new THREE.InstancedMesh(G(new THREE.ConeGeometry(1.8, 2.6, 7)), M({ color: 0x1b4332, roughness: 0.9, flatShading: true }), treeSpots.length * 3);
    const snowI = new THREE.InstancedMesh(G(new THREE.ConeGeometry(0.9, 1.0, 7)), M({ color: 0xf4f8ff, roughness: 1, flatShading: true }), treeSpots.length);
    const mtx = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    treeSpots.forEach(([x, z, s], i) => {
      trunkI.setMatrixAt(i, mtx.compose(v.set(x, 1 * s, z), q.identity(), sc.set(s, s, s)));
      for (let k = 0; k < 3; k++) leafI.setMatrixAt(i * 3 + k, mtx.compose(v.set(x, (2.2 + k * 1.3) * s, z), q, sc.setScalar(s * (1 - k * 0.22))));
      snowI.setMatrixAt(i, mtx.compose(v.set(x, 5.4 * s, z), q, sc.setScalar(s)));
    });
    forest.add(trunkI, leafI, snowI);
    // 落雪
    const SNOW = 500;
    const snowPos = new Float32Array(SNOW * 3);
    for (let i = 0; i < SNOW; i++) snowPos.set([Math.random() * 50 - 20, Math.random() * 16, Math.random() * 40 - 25], i * 3);
    const snowG = G(new THREE.BufferGeometry());
    snowG.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    const snow = new THREE.Points(snowG, keep(new THREE.PointsMaterial({ color: 0xffffff, size: 0.12, transparent: true, opacity: 0.85, depthWrite: false })));
    snow.frustumCulled = false;
    forest.add(snow);

    // ---------- ⚡ 傳送機（原創：底座 + 玻璃管 + 3 個轉圈 + 頂蓋 + 電線 + 控制箱 + 拉桿）----------
    const machine = new THREE.Group();
    machine.position.copy(MACHINE);
    forest.add(machine);
    const metal = M({ color: 0x37474f, metalness: 0.8, roughness: 0.35 });
    const dark = M({ color: 0x1c2329, metalness: 0.6, roughness: 0.5 });
    const glowM = M({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 1.2 });
    const glassM = M({ color: 0x9be7ff, emissive: 0x0b6b80, emissiveIntensity: 0.4, transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false });
    const base = new THREE.Mesh(G(new THREE.CylinderGeometry(1.9, 2.2, 0.7, 20)), metal);
    base.position.y = 0.35;
    const baseRing = new THREE.Mesh(G(new THREE.TorusGeometry(1.65, 0.07, 6, 32)), glowM);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = 0.72;
    const glass = new THREE.Mesh(G(new THREE.CylinderGeometry(1.2, 1.2, 3.6, 20, 1, true)), glassM);
    glass.position.y = 2.5;
    glass.renderOrder = 2;
    const lid = new THREE.Group();
    lid.position.y = 6.6; // 開住（之後落返去 4.35）
    lid.add(new THREE.Mesh(G(new THREE.CylinderGeometry(1.45, 1.35, 0.5, 20)), metal));
    const ant = new THREE.Mesh(G(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 6)), dark);
    ant.position.y = 0.8;
    const antBall = new THREE.Mesh(G(new THREE.SphereGeometry(0.2, 10, 8)), glowM);
    antBall.position.y = 1.45;
    lid.add(ant, antBall);
    const core = new THREE.Mesh(G(new THREE.CylinderGeometry(1.05, 1.05, 3.4, 16, 1, true)), keep(new THREE.MeshBasicMaterial({ color: 0x7ff6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
    core.position.y = 2.5;
    machine.add(base, baseRing, glass, lid, core);
    // 4 支柱 + 轉圈
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const p = new THREE.Mesh(G(new THREE.BoxGeometry(0.28, 4.0, 0.28)), dark);
      p.position.set(Math.cos(a) * 1.65, 2.6, Math.sin(a) * 1.65);
      machine.add(p);
    }
    const rings = [0, 1, 2].map((i) => {
      const r = new THREE.Mesh(G(new THREE.TorusGeometry(1.5, 0.11, 6, 28)), glowM);
      r.position.y = 1.4 + i * 1.2;
      r.rotation.x = Math.PI / 2;
      machine.add(r);
      return r;
    });
    // 控制箱 + 拉桿（喺機嘅後面左手邊）
    const box = new THREE.Mesh(G(new THREE.BoxGeometry(1.2, 1.6, 0.9)), metal);
    box.position.set(-3.2, 0.8, -1.6);
    const screen = new THREE.Mesh(G(new THREE.PlaneGeometry(0.8, 0.45)), keep(new THREE.MeshBasicMaterial({ color: 0xff1744 })));
    screen.position.set(-3.2, 1.25, -1.14);
    const lever = new THREE.Group();
    lever.position.set(-3.2, 1.6, -1.5);
    const stick = new THREE.Mesh(G(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 6)), dark);
    stick.position.y = 0.5;
    const knob = new THREE.Mesh(G(new THREE.SphereGeometry(0.17, 10, 8)), M({ color: 0xff1744, emissive: 0x7f0000 }));
    knob.position.y = 1.0;
    lever.add(stick, knob);
    lever.rotation.x = -0.7;
    machine.add(box, screen, lever);
    // 電線（由控制箱去底座）
    for (let i = 0; i < 3; i++) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.7, 0.3 + i * 0.25, -1.3),
        new THREE.Vector3(-2.1, 0.05, -0.6 + i * 0.3),
        new THREE.Vector3(-1.6, 0.25 + i * 0.1, 0.2 * i),
      ]);
      machine.add(new THREE.Mesh(G(new THREE.TubeGeometry(curve, 10, 0.07, 5)), i === 1 ? glowM : dark));
    }
    const mLight = new THREE.PointLight(0x00e5ff, 6, 14, 1.6);
    mLight.position.y = 3;
    machine.add(mLight);
    // ⚡ 閃電：一舊 LineSegments，每 0.06 秒重新砌
    const BOLTS = 4;
    const BSEG = 9;
    const boltPos = new Float32Array(BOLTS * BSEG * 2 * 3);
    const boltG = G(new THREE.BufferGeometry());
    boltG.setAttribute('position', new THREE.BufferAttribute(boltPos, 3));
    const bolts = new THREE.LineSegments(boltG, keep(new THREE.LineBasicMaterial({ color: 0xbff8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })));
    bolts.frustumCulled = false;
    machine.add(bolts);
    const rebuildBolts = () => {
      let o = 0;
      for (let b = 0; b < BOLTS; b++) {
        const a0 = Math.random() * Math.PI * 2;
        let px = Math.cos(a0) * 1.5;
        let py = 0.9 + Math.random() * 0.5;
        let pz = Math.sin(a0) * 1.5;
        for (let s = 0; s < BSEG; s++) {
          const nx = px * 0.82 + (Math.random() - 0.5) * 0.7;
          const ny = py + 0.42;
          const nz = pz * 0.82 + (Math.random() - 0.5) * 0.7;
          boltPos.set([px, py, pz, nx, ny, nz], o);
          o += 6;
          px = nx;
          py = ny;
          pz = nz;
        }
      }
      boltG.attributes.position.needsUpdate = true;
    };

    // ---------- 🧑 護林員 ----------
    const av = buildAvatar();
    applyRangerSkin({ avatar: av, flute: null }, RANGER_SKINS[0]);
    forest.add(av.g);
    av.g.rotation.order = 'YXZ';

    // ---------- 😈 Krampus ----------
    const { g: kg, r: kr } = buildKrampusRig({ light: true });
    const krampus = new THREE.Group();
    krampus.add(kg);
    forest.add(krampus);
    const kBaseY = kg.position.y;
    const handLocal = new THREE.Vector3(0, -1.35, 0.25);
    const handPos = new THREE.Vector3();

    // ---------- ☁️ 天空隧道（雲 + 蛋）----------
    const tunnel = new THREE.Group();
    tunnel.position.copy(TUNNEL);
    tunnel.visible = false;
    scene.add(tunnel);
    tunnel.add(new THREE.HemisphereLight(0xffffff, 0x88aaff, 1.6));
    const sun = new THREE.DirectionalLight(0xfff0d0, 1.4);
    sun.position.set(5, 10, 6);
    tunnel.add(sun);
    const skyCv = document.createElement('canvas');
    skyCv.width = 4;
    skyCv.height = 256;
    const sctx = skyCv.getContext('2d');
    const grad = sctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#3f8cff');
    grad.addColorStop(0.55, '#9fd3ff');
    grad.addColorStop(1, '#ffd6f2');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 4, 256);
    const skyTex = keep(new THREE.CanvasTexture(skyCv));
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const CLOUDS = 90;
    const cloudI = new THREE.InstancedMesh(G(new THREE.IcosahedronGeometry(1, 1)), M({ color: 0xffffff, roughness: 1, flatShading: true, emissive: 0x8899bb, emissiveIntensity: 0.25 }), CLOUDS);
    cloudI.frustumCulled = false;
    const cloudData = Array.from({ length: CLOUDS }, (_, i) => ({ a: Math.random() * Math.PI * 2, r: 7 + Math.random() * 10, z: -Math.random() * 140, s: 1.4 + Math.random() * 2.6, sq: 0.55 + Math.random() * 0.3, i }));
    tunnel.add(cloudI);
    // 蛋：canvas 斑點紋理 × 5 隻顏色
    const eggColors = [['#f5f0e1', '#b0a48a'], ['#c8e6c9', '#43a047'], ['#bbdefb', '#1e88e5'], ['#e1bee7', '#8e24aa'], ['#fff3c4', '#ffb300']];
    const eggGeo = G(new THREE.SphereGeometry(0.7, 16, 12));
    eggGeo.scale(1, 1.3, 1);
    const eggs = [];
    eggColors.forEach(([bg, sp], ci) => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 64;
      const x = c.getContext('2d');
      x.fillStyle = bg;
      x.fillRect(0, 0, 128, 64);
      x.fillStyle = sp;
      for (let k = 0; k < 14; k++) {
        x.beginPath();
        x.arc((k * 47) % 128, (k * 29 + 9) % 64, 4 + (k % 3) * 2, 0, Math.PI * 2);
        x.fill();
      }
      const tex = keep(new THREE.CanvasTexture(c));
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = M({ map: tex, roughness: 0.4, emissive: new THREE.Color(sp), emissiveIntensity: 0.12 });
      for (let k = 0; k < 3; k++) {
        const e = new THREE.Mesh(eggGeo, mat);
        e.userData = { a: Math.random() * Math.PI * 2, r: 3.5 + Math.random() * 5, z: -20 - Math.random() * 110, spin: 1 + Math.random() * 2 };
        tunnel.add(e);
        eggs.push(e);
      }
    });
    // 速度線
    const LINES = 70;
    const linePos = new Float32Array(LINES * 6);
    const lineData = Array.from({ length: LINES }, () => ({ a: Math.random() * Math.PI * 2, r: 2.5 + Math.random() * 12, z: -Math.random() * 120 }));
    const lineG = G(new THREE.BufferGeometry());
    lineG.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
    const speedLines = new THREE.LineSegments(lineG, keep(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })));
    speedLines.frustumCulled = false;
    tunnel.add(speedLines);

    // ---------- 播放 ----------
    if (import.meta.env?.DEV) window.__ffeIntro = { av, krampus, kr, get t() { return t; } }; // 測試用
    let t = 0;
    let last = performance.now();
    let raf = 0;
    let done = false;
    let boltT = 0;
    let shake = 0;
    const fired = new Set();
    const once = (id, at, fn) => {
      if (t >= at && !fired.has(id)) {
        fired.add(id);
        fn();
      }
    };
    let capIdx = -1;
    const lookAt = new THREE.Vector3();
    const camPos = new THREE.Vector3();
    const avTarget = new THREE.Vector3();
    let thrownFrom = null;
    setMood('spooky');

    // 公仔手腳：行路／驚／掙扎
    const poseAvatar = ({ walk = 0, phase = 0, flail = 0, scared = 0, tt = 0 }) => {
      const s = Math.sin(phase);
      av.legs[0].rotation.set(s * 0.7 * walk + Math.sin(tt * 17) * 0.5 * flail, 0, 0);
      av.legs[1].rotation.set(-s * 0.7 * walk - Math.sin(tt * 17) * 0.5 * flail, 0, 0);
      av.arms[0].rotation.set(-s * 0.7 * walk - scared * 2.6 + Math.sin(tt * 19) * 0.6 * flail, 0, -0.2 * scared - 0.5 * flail);
      av.arms[1].rotation.set(s * 0.7 * walk - scared * 2.6 - Math.sin(tt * 19 + 1) * 0.6 * flail, 0, 0.2 * scared + 0.5 * flail);
      av.head.rotation.set(-0.25 * scared, Math.sin(tt * 9) * 0.3 * flail, 0);
    };

    const frame = (now) => {
      if (done) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      t += dt;
      if (t >= DURATION) return finish();

      // ---- 字幕 ----
      const ci = CAPTIONS.findIndex(([a, b]) => t >= a && t < b);
      if (ci !== capIdx) {
        capIdx = ci;
        if (ci >= 0) {
          capEl.textContent = CAPTIONS[ci][2];
          capEl.classList.add('show');
        } else capEl.classList.remove('show');
      }
      if (t >= TITLE_AT) titleEl.classList.add('show');

      // ---- 聲 ----
      once('roar', 3.4, () => (play('roar'), setMood('boss'), (shake = 0.6)));
      once('grab', 5.3, () => play('swoosh'));
      once('throw', 8.4, () => play('whistle'));
      once('lid', 9.25, () => (play('slam'), (shake = 0.35)));
      once('lever', 10.3, () => (play('knock'), play('engine')));
      once('zap1', 11.2, () => play('thunder'));
      once('zap2', 12.2, () => play('thunder'));
      once('boom', 12.85, () => (play('boom'), (shake = 0.8)));
      once('portal', 13.2, () => (play('portal'), setMood('hub')));
      once('magic', TITLE_AT, () => play('magic'));

      const forestOn = t < 13.0;
      forest.visible = forestOn;
      tunnel.visible = !forestOn;

      if (forestOn) {
        scene.background = nightBg;
        scene.fog.color.copy(nightBg);
        scene.fog.near = 14;
        scene.fog.far = 46;
        // 落雪
        const p = snowG.attributes.position;
        for (let i = 0; i < SNOW; i++) {
          let y = p.getY(i) - dt * (1.2 + (i % 5) * 0.2);
          if (y < 0) y += 16;
          p.setY(i, y);
          p.setX(i, p.getX(i) + Math.sin(t + i) * dt * 0.3);
        }
        p.needsUpdate = true;

        // ---- 護林員 ----
        const kpos = krampus.position;
        if (t < 3.0) {
          // 由左邊行入嚟（面向 +x）
          const k = t / 3.0;
          av.g.position.set(lerp(-9, -0.5, k), 0, 0);
          av.g.rotation.set(0, -Math.PI / 2, 0);
          poseAvatar({ walk: 1, phase: t * 7, tt: t });
        } else if (t < 5.4) {
          // 停低、轉頭望 Krampus、驚到雙手舉高、跳一跳
          av.g.position.set(-0.5, Math.max(0, Math.sin((t - 3.5) * 6)) * (t > 3.5 && t < 4.0 ? 0.6 : 0), 0);
          const face = Math.atan2(-(kpos.x - av.g.position.x), -(kpos.z - av.g.position.z));
          av.g.rotation.set(0, lerp(-Math.PI / 2, face, seg(t, 3.0, 3.5)), 0);
          poseAvatar({ scared: seg(t, 3.4, 3.7), tt: t, phase: 0 });
          av.g.position.x -= seg(t, 4.0, 5.2) * 0.8; // 退後
        } else if (t < 8.4) {
          // 俾 Krampus 揸住（手嘅位置）
          kr.armR.updateWorldMatrix(true, false);
          handPos.copy(handLocal).applyMatrix4(kr.armR.matrixWorld);
          const k = seg(t, 5.4, 5.8);
          avTarget.set(handPos.x, handPos.y - 1.3, handPos.z);
          av.g.position.lerp(avTarget, k);
          av.g.rotation.set(0.2, krampus.rotation.y + Math.PI, Math.sin(t * 6) * 0.15);
          poseAvatar({ flail: 1, scared: 0.5, tt: t });
          thrownFrom = av.g.position.clone();
        } else if (t < 9.2) {
          // 掟入玻璃管：拋物線跌落管入面
          const k = clamp01((t - 8.4) / 0.8);
          const end = new THREE.Vector3(MACHINE.x, 0.7, MACHINE.z);
          av.g.position.set(lerp(thrownFrom.x, end.x, k), lerp(thrownFrom.y, end.y, k) + Math.sin(k * Math.PI) * 2.2, lerp(thrownFrom.z, end.z, k));
          av.g.rotation.set(k * Math.PI * 2, krampus.rotation.y + Math.PI, 0);
          poseAvatar({ flail: 1, tt: t });
        } else {
          // 喺管入面：拍玻璃 → 充電時浮起、轉圈
          const lift = seg(t, 10.6, 12.8);
          av.g.position.set(MACHINE.x, 0.7 + lift * 1.2 + Math.sin(t * 3) * 0.1 * lift, MACHINE.z);
          av.g.rotation.set(0, t < 10.6 ? 0 : (t - 10.6) * (2 + lift * 9), 0);
          const knock = t < 10.6 ? Math.abs(Math.sin(t * 9)) : 0;
          poseAvatar({ scared: 0.4 + 0.6 * lift, tt: t });
          if (t < 10.6) av.arms[1].rotation.x = -1.6 - knock * 0.5;
        }

        // ---- Krampus ----
        let moving = 0;
        let rage = 0;
        if (t < 2.4) {
          kpos.set(4.5, -6, -9); // 收埋喺地底（未出場）
        } else if (t < 5.2) {
          // 由樹後面飄出嚟（升起）→ 飄埋去
          const up = seg(t, 2.4, 3.2);
          kpos.set(lerp(4.5, 2.4, seg(t, 3.9, 5.2)), lerp(-6, 0, up), lerp(-9, -2.2, seg(t, 3.0, 5.2)));
          moving = seg(t, 3.9, 5.2) * 0.8;
          rage = t > 3.3 && t < 4.4 ? 1 : 0;
          krampus.rotation.y = Math.atan2(av.g.position.x - kpos.x, av.g.position.z - kpos.z);
        } else if (t < 8.1) {
          // 揸住你飄去傳送機（站喺管前面）
          const k = seg(t, 5.9, 7.9);
          kpos.set(lerp(2.4, MACHINE.x - 2.1, k), 0, lerp(-2.2, MACHINE.z + 0.2, k));
          moving = k > 0 && k < 1 ? 1 : 0;
          krampus.rotation.y = t < 7.9 ? Math.atan2(MACHINE.x - kpos.x, MACHINE.z - kpos.z) * Math.min(1, (t - 5.4) * 2) : Math.PI / 2;
        } else if (t < 9.8) {
          krampus.rotation.y = Math.PI / 2;
        } else {
          // 去拉掣
          const k = seg(t, 9.4, 10.1);
          kpos.set(lerp(MACHINE.x - 2.1, MACHINE.x - 3.2, k), 0, lerp(MACHINE.z + 0.2, MACHINE.z - 0.2, k));
          krampus.rotation.y = lerp(Math.PI / 2, Math.PI, k);
          rage = t > 11 ? 1 : 0;
        }
        kg.position.y = kBaseY + Math.sin(t * 2) * 0.12;
        // 手：吼 = 雙手張開；捉 = 右手伸前；揸住 = 舉高；掟 = 甩落；拉掣 = 右手壓落
        let ar = 0;
        let al = 0;
        if (t > 3.3 && t < 4.4) {
          const k = seg(t, 3.3, 3.6) * (1 - seg(t, 4.1, 4.4));
          ar = -1.4 * k;
          al = -1.4 * k;
          kr.armL.rotation.z = -0.6 * k;
          kr.armR.rotation.z = 0.6 * k;
          kr.head.rotation.x = -0.35 * k + Math.sin(t * 30) * 0.05 * k;
        } else {
          kr.armL.rotation.z = 0;
          kr.armR.rotation.z = 0;
          kr.head.rotation.x = 0;
        }
        if (t >= 4.6 && t < 5.4) ar = -1.5 * seg(t, 4.6, 5.3);
        else if (t >= 5.4 && t < 8.3) ar = lerp(-1.5, -2.1, seg(t, 5.4, 6.2));
        else if (t >= 8.3 && t < 9.0) ar = lerp(-2.1, -0.9, seg(t, 8.3, 8.6));
        else if (t >= 9.0 && t < 10.6) ar = lerp(-0.9, -1.4, seg(t, 9.6, 10.0)) + seg(t, 10.0, 10.3) * 0.7;
        kr.armR.rotation.x = ar;
        kr.armL.rotation.x = al + Math.sin(t * 2) * 0.08;
        krampusFx(kr, t, moving, rage);

        // ---- 傳送機 ----
        lid.position.y = lerp(6.6, 4.55, seg(t, 9.0, 9.25));
        lever.rotation.x = t < 10.1 ? -0.7 : lerp(-0.7, 0.7, seg(t, 10.1, 10.35));
        const charge = seg(t, 10.3, 12.8);
        const spin = 0.6 + charge * 14;
        rings.forEach((r, i) => {
          r.rotation.z += dt * spin * (i % 2 ? -1 : 1);
          r.position.y = 1.4 + i * 1.2 + Math.sin(t * (2 + charge * 8) + i * 2) * 0.25 * charge;
        });
        glowM.emissiveIntensity = 1.2 + charge * 4 + (charge > 0 ? Math.sin(t * 40) * charge : 0);
        core.material.opacity = charge * 0.55 + (charge > 0.6 ? Math.random() * 0.2 : 0);
        mLight.intensity = 6 + charge * 30;
        screen.material.color.setHex(t > 10.3 ? (Math.sin(t * 16) > 0 ? 0x00e676 : 0x00b0ff) : 0xff1744);
        bolts.material.opacity = charge > 0.15 ? 0.95 : 0;
        boltT -= dt;
        if (charge > 0.15 && boltT <= 0) {
          rebuildBolts();
          boltT = 0.06;
        }
        flashEl.style.opacity = String(seg(t, 12.45, 12.85) * (1 - seg(t, 13.0, 13.6)));

        // ---- 鏡頭 ----
        if (t < 3.0) {
          camPos.set(lerp(-10, -3, t / 3), 2.6, 8.5);
          lookAt.set(av.g.position.x + 1.5, 1.5, 0);
        } else if (t < 5.4) {
          // 低角度望上 Krampus（鏡頭擺右邊：護林員喺畫面左邊，唔遮住佢）
          const k = seg(t, 3.0, 4.0);
          camPos.set(lerp(-3, 3.5, k), lerp(2.6, 1.8, k), lerp(8.5, 4.8, k));
          lookAt.set(lerp(av.g.position.x + 1.5, kpos.x - 0.4, k), lerp(1.5, 3.2, k), lerp(0, kpos.z, k));
        } else if (t < 9.4) {
          // 喺 Krampus 前面側邊：見到佢塊面 + 揸住嘅護林員，再轉去見埋傳送機
          const k = seg(t, 5.4, 6.0);
          const k2 = seg(t, 7.4, 8.4);
          camPos.set(lerp(3.5, kpos.x + 5.5, k) + k2 * 2.0, lerp(1.8, 3.6, k) + k2 * 0.6, lerp(4.8, kpos.z + 7.5, k) + k2 * 4.0);
          lookAt.set(lerp(kpos.x - 0.4, kpos.x + 1.6, k) + k2 * 0.8, 3.1, kpos.z - 0.4);
        } else {
          const k = seg(t, 10.2, 12.8);
          camPos.set(lerp(MACHINE.x - 5, MACHINE.x - 1.2, k), lerp(4.2, 2.6, k), lerp(7.5, MACHINE.z + 4.6, k));
          lookAt.set(MACHINE.x, lerp(2.4, 2.2, k), MACHINE.z);
          shake = Math.max(shake, charge * 0.12);
        }
        camera.position.copy(camPos);
        camera.lookAt(lookAt);
      } else {
        // ---- ☁️ 天空隧道 ----
        scene.background = skyTex;
        scene.fog.color.setHex(0xcfe8ff);
        scene.fog.near = 30;
        scene.fog.far = 130;
        const tt = t - 13.0;
        const speed = 42 + tt * 8;
        const swirl = tt * 0.9;
        // 公仔：喺中間轉轉轉、四圍飄（開心啲：雙手張開）
        // 以個身中間（腳底上 1.2 米）做軸轉，唔好成個人甩出畫面
        av.g.rotation.set(tt * 3.1, tt * 1.7, tt * 2.3);
        v.set(0, 1.2, 0).applyEuler(av.g.rotation);
        av.g.position.set(TUNNEL.x + Math.sin(tt * 1.3) * 0.5 - v.x, TUNNEL.y + Math.cos(tt * 1.1) * 0.3 - v.y, TUNNEL.z - 8 - v.z);
        poseAvatar({ flail: 0.6, tt: t });
        av.arms[0].rotation.z = -1.3;
        av.arms[1].rotation.z = 1.3;
        if (av.g.parent !== scene) scene.add(av.g); // 離開森林 group（森林收埋咗）
        cloudData.forEach((c) => {
          c.z += speed * dt;
          if (c.z > 8) c.z -= 140;
          const a = c.a + swirl;
          cloudI.setMatrixAt(c.i, mtx.compose(v.set(Math.cos(a) * c.r, Math.sin(a) * c.r, c.z), q.setFromAxisAngle(ZAXIS, a), sc.set(c.s * 1.5, c.s * c.sq, c.s)));
        });
        cloudI.instanceMatrix.needsUpdate = true;
        eggs.forEach((e) => {
          const d = e.userData;
          d.z += speed * 0.8 * dt;
          if (d.z > 8) d.z -= 130;
          const a = d.a + swirl * 1.2;
          e.position.set(Math.cos(a) * d.r, Math.sin(a) * d.r, d.z);
          e.rotation.set(t * d.spin, t * d.spin * 0.7, 0);
        });
        let o = 0;
        lineData.forEach((l) => {
          l.z += speed * 1.6 * dt;
          if (l.z > 8) l.z -= 120;
          const a = l.a + swirl * 0.5;
          const x = Math.cos(a) * l.r;
          const y = Math.sin(a) * l.r;
          linePos.set([x, y, l.z, x, y, l.z - 3 - speed * 0.05], o);
          o += 6;
        });
        lineG.attributes.position.needsUpdate = true;
        camera.position.set(TUNNEL.x + Math.sin(tt * 0.7) * 0.6, TUNNEL.y + 1.2, TUNNEL.z + 2.5);
        camera.lookAt(TUNNEL.x, TUNNEL.y, TUNNEL.z - 30);
        camera.rotateZ(Math.sin(tt * 0.8) * 0.25);
        // 白光：入隧道淡出；最尾淡入白（之後主遊戲淡出白色）
        flashEl.style.opacity = String(Math.max(1 - seg(t, 13.0, 13.6), seg(t, DURATION - 0.9, DURATION)));
      }

      // 震
      if (shake > 0) {
        camera.position.x += (Math.random() - 0.5) * shake;
        camera.position.y += (Math.random() - 0.5) * shake;
        shake = Math.max(0, shake - dt * 1.2);
      }
      renderer.render(scene, camera);
    };

    const onKey = (e) => {
      if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        finish();
      }
    };
    const skipBtn = ui.querySelector('.skip');
    const onSkip = (e) => {
      e.preventDefault();
      e.stopPropagation();
      finish();
    };
    skipBtn.addEventListener('click', onSkip);
    skipBtn.addEventListener('touchend', onSkip, { passive: false });
    addEventListener('keydown', onKey, true);

    function finish() {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      removeEventListener('keydown', onKey, true);
      removeEventListener('resize', onResize);
      // 白色淡出（主遊戲喺後面出現），然後移除字幕層
      ui.classList.remove('on');
      capEl.classList.remove('show');
      titleEl.classList.remove('show');
      skipBtn.remove();
      flashEl.style.transition = 'none';
      flashEl.style.opacity = '1';
      requestAnimationFrame(() => {
        flashEl.style.transition = 'opacity 0.7s ease';
        flashEl.style.opacity = '0';
      });
      setTimeout(() => ui.remove(), 900);
      // 清走自己整嘅嘢（Krampus／公仔嘅物料係共用嘅，唔好 dispose）
      scene.remove(forest, tunnel, av.g, krampus);
      for (const x of own) x.dispose?.();
      scene.background = null;
      resolve();
    }

    raf = requestAnimationFrame(frame);
  });
}
