// 🎆🎇🐉 新年變異嘅寵物特效（小朋友 2027-01-01，Issue #41：「the new 2027 mutation and the fireworks mutation and the dragons mutation」）
// Fly for Eggs 自己整（唔借 Animal Rescue fireAura）：
//   🎇 FIREWORKS：寵物身邊輪流爆細細嘅煙花（柔和淡出，唔閃）
//   🎆 2027：頭頂浮住金色「2027」字 + 一圈金色閃粒
//   🐉 DRAGON：一條紅金色細龍圍住寵物打圈飛
// addNyAura(model, kind) → 加喺 model 入面（大細跟寵物）；animateNyAuras(t) 每格郁；寵物離開咗場景 3 秒 → 自己清走（dispose）
// 設定「Mutation Effects」收埋（src/fireAura.js mutationFxHidden）都會收埋呢啲
import * as THREE from 'three';
import { mutationFxHidden } from '../../src/fireAura.js';
import { sparkMaterial } from './fireworks.js';

const entries = new Set();
const _box = new THREE.Box3();
const _b2 = new THREE.Box3();
const _v = new THREE.Vector3();
const _ws = new THREE.Vector3();

// 寵物本身（唔計其他變異特效）嘅大細，用 model 自己嘅座標
function petBox(model) {
  model.updateWorldMatrix(true, true);
  _box.makeEmpty();
  const walk = (o) => {
    if (o.userData?.isMutationAura) return;
    if (o.isMesh && o.geometry) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      _b2.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
      _box.union(_b2);
    }
    for (const c of o.children) walk(c);
  };
  walk(model);
  if (_box.isEmpty()) _box.set(_v.set(-0.5, 0, -0.5).applyMatrix4(model.matrixWorld), _ws.set(0.5, 1, 0.5).applyMatrix4(model.matrixWorld));
  const ws = model.getWorldScale(_ws).x || 1;
  const size = _box.getSize(new THREE.Vector3()).divideScalar(ws);
  const center = model.worldToLocal(_box.getCenter(new THREE.Vector3()));
  return { size, center, ws, minY: center.y - size.y / 2, maxY: center.y + size.y / 2 };
}

const onStage = (o) => {
  while (o.parent) o = o.parent;
  return !!o.isScene;
};

// ---------- 共用嘅 geometry／material（唔使每隻寵物 dispose）----------
const SEG = new THREE.BoxGeometry(1, 1, 1);
const DRAGON_MAT = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.3, emissive: 0x4a0000, emissiveIntensity: 0.6 });
const GOLD_MAT = new THREE.MeshStandardMaterial({ color: 0xffd54f, roughness: 0.3, metalness: 0.7, emissive: 0x8d5a00, emissiveIntensity: 0.7 });
const EYE_MAT = new THREE.MeshBasicMaterial({ color: 0x111111 });
let textTex = null;
function text2027() {
  if (textTex) return textTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const g = c.getContext('2d');
  g.font = '900 150px "Fredoka", "Arial Black", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = 'rgba(255, 170, 0, 0.95)';
  g.shadowBlur = 26;
  const grad = g.createLinearGradient(0, 30, 0, 170);
  grad.addColorStop(0, '#fffde7');
  grad.addColorStop(0.5, '#ffd740');
  grad.addColorStop(1, '#ff8f00');
  g.fillStyle = grad;
  g.fillText('2027', 256, 100);
  g.shadowBlur = 0;
  g.lineWidth = 6;
  g.strokeStyle = '#7a3e00';
  g.strokeText('2027', 256, 100);
  g.fillText('2027', 256, 100);
  textTex = new THREE.CanvasTexture(c);
  textTex.colorSpace = THREE.SRGBColorSpace;
  return textTex;
}
const FW_COLORS = [0xff5252, 0xffd740, 0x69f0ae, 0x40c4ff, 0xe040fb, 0xffffff, 0xff9100].map((h) => new THREE.Color(h));

// ---------- 🎇 FIREWORKS ----------
function buildFireworks(e) {
  const E = 3; // 同時幾個煙花
  const N = 22; // 每個幾粒
  const pos = new Float32Array(E * N * 3);
  const col = new Float32Array(E * N * 3);
  const alp = new Float32Array(E * N);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('alpha', new THREE.BufferAttribute(alp, 1));
  const m = sparkMaterial(Math.max(0.06, Math.max(e.H, e.R) * e.ws * 0.09));
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  e.root.add(pts);
  const dirs = Array.from({ length: N }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / N;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
  const bursts = Array.from({ length: E }, (_, k) => ({ t0: -k * 0.55, at: new THREE.Vector3(), c: FW_COLORS[k % FW_COLORS.length] }));
  const LIFE = 1.5;
  const reset = (b, t) => {
    b.t0 = t;
    const a = Math.random() * Math.PI * 2;
    b.at.set(e.cx + Math.cos(a) * e.R * 0.95, e.minY + e.H * (0.6 + Math.random() * 0.55), e.cz + Math.sin(a) * e.R * 0.95);
    b.c = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
  };
  e.update = (t) => {
    for (let k = 0; k < E; k++) {
      const b = bursts[k];
      if (b.t0 < 0 && t > 0 && b.at.lengthSq() === 0) reset(b, t + b.t0);
      let p = (t - b.t0) / LIFE;
      if (p > 1 || p < 0) {
        reset(b, t);
        p = 0;
      }
      const ease = 1 - (1 - p) * (1 - p);
      const rad = e.R * 0.75 * ease;
      const drop = e.H * 0.35 * p * p;
      const fade = Math.max(0, 1 - p) ** 1.5;
      for (let i = 0; i < N; i++) {
        const j = (k * N + i) * 3;
        const d = dirs[i];
        pos[j] = b.at.x + d[0] * rad;
        pos[j + 1] = b.at.y + d[1] * rad - drop;
        pos[j + 2] = b.at.z + d[2] * rad;
        col[j] = b.c.r;
        col[j + 1] = b.c.g;
        col[j + 2] = b.c.b;
        alp[k * N + i] = fade;
      }
    }
    g.attributes.position.needsUpdate = true;
    g.attributes.color.needsUpdate = true;
    g.attributes.alpha.needsUpdate = true;
  };
  e.dispose = () => {
    g.dispose();
    m.dispose();
  };
}

// ---------- 🎆 2027 ----------
function build2027(e) {
  const sm = new THREE.SpriteMaterial({ map: text2027(), transparent: true, depthWrite: false });
  const spr = new THREE.Sprite(sm);
  const w = Math.max(e.size.x, e.size.z, e.H) * 0.9;
  spr.scale.set(w, w * 0.375, 1);
  e.root.add(spr);
  const N = 14;
  const pos = new Float32Array(N * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3).map((_, i) => [1, 0.8, 0.2][i % 3]), 3));
  g.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(N).fill(0.95), 1));
  const m = sparkMaterial(Math.max(0.07, e.H * e.ws * 0.1));
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  e.root.add(pts);
  e.update = (t) => {
    spr.position.set(e.cx, e.maxY + w * 0.32 + Math.sin(t * 2) * e.H * 0.05, e.cz);
    sm.rotation = Math.sin(t * 1.3) * 0.08;
    for (let i = 0; i < N; i++) {
      const a = t * 1.2 + (i / N) * Math.PI * 2;
      const y = e.minY + e.H * (0.2 + 0.6 * ((i * 0.37 + t * 0.15) % 1));
      pos.set([e.cx + Math.cos(a) * e.R, y, e.cz + Math.sin(a) * e.R], i * 3);
    }
    g.attributes.position.needsUpdate = true;
  };
  e.dispose = () => {
    sm.dispose();
    g.dispose();
    m.dispose();
  };
}

// ---------- 🐉 DRAGON ----------
function buildDragon(e) {
  const N = 18;
  const body = new THREE.InstancedMesh(SEG, DRAGON_MAT, N);
  body.frustumCulled = false;
  const red = new THREE.Color(0xe53935);
  const gold = new THREE.Color(0xffc400);
  for (let i = 0; i < N; i++) body.setColorAt(i, i % 3 === 1 ? gold : red);
  e.root.add(body);
  // 個頭：紅方塊 + 金角 + 金鬚 + 黑眼
  const head = new THREE.Group();
  const s = e.seg;
  const addBox = (m, w, h, d, x, y, z, rz = 0) => {
    const b = new THREE.Mesh(SEG, m);
    b.scale.set(w, h, d);
    b.position.set(x, y, z);
    b.rotation.z = rz;
    head.add(b);
  };
  const headMat = DRAGON_MAT.clone();
  headMat.color.setHex(0xe53935);
  e.headMat = headMat;
  addBox(headMat, s * 1.5, s * 1.3, s * 1.9, 0, 0, s * 0.3);
  addBox(GOLD_MAT, s * 1.2, s * 0.45, s * 0.9, 0, -s * 0.35, s * 1.3); // 嘴
  for (const sd of [-1, 1]) {
    addBox(GOLD_MAT, s * 0.22, s * 1.1, s * 0.22, sd * s * 0.45, s * 0.95, -s * 0.2, -sd * 0.4); // 角
    addBox(EYE_MAT, s * 0.25, s * 0.3, s * 0.1, sd * s * 0.5, s * 0.25, s * 1.26);
    addBox(GOLD_MAT, s * 0.9, s * 0.08, s * 0.08, sd * s * 1.0, -s * 0.2, s * 1.5, sd * 0.35); // 鬚
  }
  head.traverse((o) => (o.castShadow = false));
  e.root.add(head);
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const _n = new THREE.Vector3();
  const _sc = new THREE.Vector3();
  const dA = (s * 0.85) / (e.R * 1.1); // 一節節貼住（唔會散開）
  const at = (t, i, out) => {
    const a = t * 1.5 - i * dA;
    return out.set(e.cx + Math.cos(a) * e.R * 1.1, e.minY + e.H * (0.55 + 0.22 * Math.sin(a * 2 + 1)), e.cz + Math.sin(a) * e.R * 1.1);
  };
  e.update = (t) => {
    for (let i = 0; i < N; i++) {
      at(t, i, _p);
      at(t, i - 0.5, _n);
      _m.lookAt(_n, _p, THREE.Object3D.DEFAULT_UP);
      _q.setFromRotationMatrix(_m);
      const k = 1 - (i / N) * 0.6;
      _sc.set(s * k, s * k, s * 1.2);
      _m.compose(_p, _q, _sc);
      body.setMatrixAt(i, _m);
    }
    body.instanceMatrix.needsUpdate = true;
    at(t, -1.2, head.position);
    at(t, -1.7, _n);
    head.lookAt(_n.applyMatrix4(e.root.matrixWorld));
  };
  e.dispose = () => {
    body.dispose();
    headMat.dispose();
  };
}

const BUILDERS = { fireworks: buildFireworks, y2027: build2027, dragon: buildDragon };

export function addNyAura(model, kind) {
  if (!BUILDERS[kind]) return;
  model.userData.nyAuras ??= {};
  if (model.userData.nyAuras[kind]) return;
  const b = petBox(model);
  const root = new THREE.Group();
  root.userData.isMutationAura = true;
  const H = Math.max(0.2, b.size.y);
  const R = Math.max(b.size.x, b.size.z) * 0.6 + H * 0.1;
  const e = { kind, model, root, size: b.size, H, R, ws: b.ws, cx: b.center.x, cz: b.center.z, minY: b.minY, maxY: b.maxY, seg: Math.max(0.06, Math.max(H, b.size.x * 0.5, b.size.z * 0.5) * 0.13), offT: 0, update: () => {}, dispose: () => {} };
  BUILDERS[kind](e);
  root.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
  });
  model.add(root);
  model.userData.nyAuras[kind] = root;
  e.update(performance.now() / 1000);
  entries.add(e);
}

let clock = 0;
export function animateNyAuras(time, dt = 0.016) {
  clock += dt;
  const hide = mutationFxHidden();
  for (const e of entries) {
    if (!onStage(e.model) || !e.root.parent) {
      e.offT += dt;
      if (e.offT > 3) {
        e.root.removeFromParent();
        e.dispose();
        entries.delete(e);
      }
      continue;
    }
    e.offT = 0;
    e.root.visible = !hide;
    if (!hide) e.update(time);
  }
}
export const nyAuraCount = () => entries.size;
