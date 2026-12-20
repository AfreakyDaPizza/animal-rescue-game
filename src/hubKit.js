// 🧱 Hub 新圍牆 + 新裝飾用嘅「積木套裝」（Issue #41，小朋友：「make the whole hub walls and decorations absolutely new without lag」）
//
// 點解唔 lag：
//   以前每件裝飾自己一隻物料（石、木、金、藤…幾十隻），焊埋之後都係每隻物料一舊 → 每格幾十個 draw call，
//   而且 12 月鋪雪個 shader 令佢哋唔可以再焊（lag v6 未做）。
//   呢度全部零件都用 **同一隻物料**：顏色、粗糙度、金屬感、發光、花紋（石磚／木紋／瓦／葉…）全部寫落每個頂點，
//   一個區（sector）嘅零件焊做一舊 mesh → 成個 Hub 圍牆 + 裝飾得十幾個 draw call，冇 PointLight（燈籠、符文用發光 + Bloom）。
//   12 月嘅雪直接喺呢隻物料個 shader 入面鋪（向上嘅面變白，發光嘅唔鋪），唔使換物料。
//
// 用法：
//   const kit = createKit({ sectorOf: (x, z) => 'a' })      // sectorOf：零件屬於邊個區（同一區焊埋）
//   kit.box(w, h, d, x, y, z, ry, LOOK)                        // LOOK = look(顏色, { r, m, e, ei, p })
//   kit.cyl(rTop, rBot, h, seg, x, y, z, LOOK) / kit.cone(...) / kit.sphere(...) / kit.add(geometry, matrix, LOOK)
//   kit.build(parent)                                          // 焊好加入 parent，回傳 mesh list
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---- 花紋（一張 4 × 2 格嘅灰色圖，shader 按頂點揀格；每格 1 米 = 一格圖 × TILE）----
export const PAT = { none: 0, stone: 1, wood: 2, roof: 3, cobble: 4, leaf: 5, plaster: 6, brick: 7 };
const CELL = 128;
function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
let detailTex = null;
function detailTexture() {
  if (detailTex) return detailTex;
  const c = document.createElement('canvas');
  c.width = CELL * 4;
  c.height = CELL * 2;
  const ctx = c.getContext('2d');
  const rnd = seeded(4141);
  const g = (v) => `rgb(${v},${v},${v})`;
  const cell = (i, draw) => {
    ctx.save();
    ctx.translate((i % 4) * CELL, Math.floor(i / 4) * CELL);
    ctx.beginPath();
    ctx.rect(0, 0, CELL, CELL);
    ctx.clip();
    draw();
    ctx.restore();
  };
  const speckle = (n, lo, hi, s = 4) => {
    for (let k = 0; k < n; k++) {
      ctx.fillStyle = g(Math.round(lo + rnd() * (hi - lo)));
      ctx.fillRect(Math.floor((rnd() * CELL) / s) * s, Math.floor((rnd() * CELL) / s) * s, s, s);
    }
  };
  // 0：平（淨係好淡嘅雜點）
  cell(0, () => {
    ctx.fillStyle = g(200);
    ctx.fillRect(0, 0, CELL, CELL);
    speckle(260, 188, 212);
  });
  // 1：大石磚（每行錯開）
  cell(1, () => {
    ctx.fillStyle = g(120);
    ctx.fillRect(0, 0, CELL, CELL);
    const rows = 4;
    const h = CELL / rows;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 ? CELL / 4 : 0;
      for (let k = -1; k < 2; k++) {
        const x = off + k * (CELL / 2);
        const v = 190 + Math.round(rnd() * 40);
        ctx.fillStyle = g(v);
        ctx.fillRect(x + 3, r * h + 3, CELL / 2 - 6, h - 6);
        ctx.fillStyle = g(v + 14);
        ctx.fillRect(x + 3, r * h + 3, CELL / 2 - 6, 4); // 上邊光
        ctx.fillStyle = g(v - 26);
        ctx.fillRect(x + 3, r * h + h - 7, CELL / 2 - 6, 4); // 下邊影
      }
    }
    speckle(220, 150, 235);
  });
  // 2：木板（直紋）
  cell(2, () => {
    ctx.fillStyle = g(190);
    ctx.fillRect(0, 0, CELL, CELL);
    for (let x = 0; x < CELL; x += 4) {
      ctx.fillStyle = g(176 + Math.round(Math.sin(x * 0.7) * 10 + rnd() * 16));
      ctx.fillRect(x, 0, 4, CELL);
    }
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = g(120);
      ctx.fillRect(k * 32, 0, 3, CELL); // 板縫
    }
    for (let k = 0; k < 10; k++) {
      ctx.fillStyle = g(140);
      ctx.fillRect(Math.floor(rnd() * 32) * 4, Math.floor(rnd() * 32) * 4, 4, 8); // 木結
    }
  });
  // 3：瓦（一行行魚鱗）
  cell(3, () => {
    ctx.fillStyle = g(110);
    ctx.fillRect(0, 0, CELL, CELL);
    const rows = 6;
    const h = CELL / rows;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 ? 10 : 0;
      for (let x = -20 + off; x < CELL; x += 21) {
        const v = 185 + Math.round(rnd() * 45);
        ctx.fillStyle = g(v);
        ctx.fillRect(x + 2, r * h + 2, 18, h - 3);
        ctx.fillStyle = g(v - 40);
        ctx.fillRect(x + 2, r * h + h - 5, 18, 3);
      }
    }
  });
  // 4：碎石（圓石路邊）
  cell(4, () => {
    ctx.fillStyle = g(110);
    ctx.fillRect(0, 0, CELL, CELL);
    for (let k = 0; k < 46; k++) {
      const x = rnd() * CELL;
      const y = rnd() * CELL;
      const r = 7 + rnd() * 9;
      ctx.fillStyle = g(175 + Math.round(rnd() * 60));
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.8, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  // 5：葉（方塊雜色）
  cell(5, () => {
    ctx.fillStyle = g(190);
    ctx.fillRect(0, 0, CELL, CELL);
    for (let y = 0; y < CELL; y += 8)
      for (let x = 0; x < CELL; x += 8) {
        ctx.fillStyle = g(150 + Math.round(rnd() * 100));
        ctx.fillRect(x, y, 8, 8);
      }
    speckle(60, 240, 255, 4);
  });
  // 6：白灰（好淡）
  cell(6, () => {
    ctx.fillStyle = g(214);
    ctx.fillRect(0, 0, CELL, CELL);
    speckle(400, 196, 228, 4);
  });
  // 7：細磚（地台、花槽）
  cell(7, () => {
    ctx.fillStyle = g(125);
    ctx.fillRect(0, 0, CELL, CELL);
    const rows = 8;
    const h = CELL / rows;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 ? 16 : 0;
      for (let x = -32 + off; x < CELL; x += 32) {
        ctx.fillStyle = g(188 + Math.round(rnd() * 44));
        ctx.fillRect(x + 2, r * h + 2, 28, h - 3);
      }
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; // 方塊（Roblox）風
  t.minFilter = THREE.LinearFilter; // 冇 mipmap：格同格之間唔會有縫；遠處 shader 自己淡出花紋
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  detailTex = t;
  return t;
}

// ---- 共用物料（Winter 版本會鋪雪）----
const mats = new Map();
export function kitMaterial({ snow = false } = {}) {
  const key = snow ? 'snow' : 'plain';
  if (mats.has(key)) return mats.get(key);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  const uniforms = { kitDetail: { value: detailTexture() } };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.kitDetail = uniforms.kitDetail;
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec2 aRM; attribute vec3 aEm; attribute vec3 aKit;
        varying vec2 vRM; varying vec3 vEm; varying vec3 vKit; varying vec3 vKitW; varying vec3 vKitN;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRM = aRM; vEm = aEm; vKit = aKit;
        #ifdef USE_INSTANCING
          vKitW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          vKitN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
        #else
          vKitW = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vKitN = normalize(mat3(modelMatrix) * objectNormal);
        #endif`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D kitDetail;
        varying vec2 vRM; varying vec3 vEm; varying vec3 vKit; varying vec3 vKitW; varying vec3 vKitN;`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          float pat = floor(vKit.z + 0.5);
          if (pat > 0.5) {
            vec2 cellId = vec2(mod(pat, 4.0), floor(pat / 4.0));
            vec2 auv = (cellId + 0.004 + fract(vKit.xy) * 0.992) / vec2(4.0, 2.0);
            float d = texture2D(kitDetail, auv).r;
            float fade = 1.0 - smoothstep(30.0, 75.0, distance(cameraPosition, vKitW));
            diffuseColor.rgb *= mix(0.86, 0.45 + d * 0.75, fade);
          }
          ${snow ? `
          float up = smoothstep(0.5, 0.82, vKitN.y);
          float k = up * step(0.12, vKitW.y) * (1.0 - step(0.25, dot(vEm, vec3(1.0))));
          float n = fract(sin(dot(floor(vKitW.xz * 6.0), vec2(127.1, 311.7))) * 43758.5453);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.86, 0.91, 0.98), vec3(0.97, 0.985, 1.0), n), k * (0.9 + n * 0.1));` : ''}
        }`,
      )
      .replace('#include <roughnessmap_fragment>', THREE.ShaderChunk.roughnessmap_fragment.replace('roughnessFactor = roughness;', 'roughnessFactor = vRM.x;'))
      .replace('#include <metalnessmap_fragment>', THREE.ShaderChunk.metalnessmap_fragment.replace('metalnessFactor = metalness;', 'metalnessFactor = vRM.y;'))
      .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vEm;');
  };
  m.customProgramCacheKey = () => `hubKit-${key}`;
  m.name = `hubKit-${key}`;
  m.userData.noSnow = true; // winterHub.js 唔好再換物料（雪喺上面個 shader 自己鋪）
  mats.set(key, m);
  return m;
}

// ---- 一款「樣」：顏色 + 粗糙度 r + 金屬 m + 發光 e（顏色）× ei + 花紋 p + 花紋大細 s（米／格）----
const _c = new THREE.Color();
export function look(color, { r = 0.8, m = 0, e = 0, ei = 1, p = PAT.none, s = 1 } = {}) {
  _c.setHex(color); // three 會自動轉線性（ColorManagement）
  const out = { cr: _c.r, cg: _c.g, cb: _c.b, r, m, er: 0, eg: 0, eb: 0, p, s };
  if (e) {
    _c.setHex(e);
    out.er = _c.r * ei;
    out.eg = _c.g * ei;
    out.eb = _c.b * ei;
  }
  return out;
}

// geometry 嘅每個面：uv 乘返米數（一格花紋 = s 米），咁石磚大細唔會跟住件嘢大細拉長
function scaleBoxUV(g, w, h, d, s) {
  const uv = g.attributes.uv;
  // BoxGeometry 面次序：+x, -x, +y, -y, +z, -z（每面 4 個頂點）
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    uv.setXY(i, (uv.getX(i) * dims[f][0]) / s, (uv.getY(i) * dims[f][1]) / s);
  }
}

export function createKit({ sectorOf = () => 'all', snow = false } = {}) {
  const buckets = new Map();
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  let count = 0;
  let lift = 0;

  function add(g, matrix, L, sector = null) {
    g = g.index ? g.toNonIndexed() : g;
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(matrix);
    if (lift) g.translate(0, lift, 0); // 🎄 Issue #41：大木板地上面嘅嘢（setLift(DECK_Y)）
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    const rm = new Float32Array(n * 2);
    const em = new Float32Array(n * 3);
    const kit = new Float32Array(n * 3);
    const uv = g.attributes.uv;
    for (let i = 0; i < n; i++) {
      col[i * 3] = L.cr;
      col[i * 3 + 1] = L.cg;
      col[i * 3 + 2] = L.cb;
      rm[i * 2] = L.r;
      rm[i * 2 + 1] = L.m;
      em[i * 3] = L.er;
      em[i * 3 + 1] = L.eg;
      em[i * 3 + 2] = L.eb;
      kit[i * 3] = uv.getX(i);
      kit[i * 3 + 1] = uv.getY(i);
      kit[i * 3 + 2] = L.p;
    }
    g.deleteAttribute('uv');
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aRM', new THREE.BufferAttribute(rm, 2));
    g.setAttribute('aEm', new THREE.BufferAttribute(em, 3));
    g.setAttribute('aKit', new THREE.BufferAttribute(kit, 3));
    if (sector === null) {
      v.setFromMatrixPosition(matrix);
      sector = sectorOf(v.x, v.z);
    }
    if (!buckets.has(sector)) buckets.set(sector, []);
    buckets.get(sector).push(g);
    count++;
    return g;
  }
  const mat = (x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    e.set(rx, ry, rz, 'YXZ');
    q.setFromEuler(e);
    return m4.compose(v.set(x, y, z), q, one.set(sx, sy, sz));
  };
  const api = {
    get count() {
      return count;
    },
    setLift(y) {
      lift = y || 0;
    },
    add: (g, matrix, L, sector) => add(g, matrix, L, sector),
    mat,
    // 長方體（ry = 轉幾多；rx/rz 可選）
    box(w, h, d, x, y, z, ry, L, rx = 0, rz = 0, sector = null) {
      const g = new THREE.BoxGeometry(w, h, d);
      if (L.p) scaleBoxUV(g, w, h, d, L.s);
      return add(g, mat(x, y, z, ry, rx, rz), L, sector);
    },
    cyl(rt, rb, h, seg, x, y, z, L, ry = 0, rx = 0, rz = 0, sector = null, open = false) {
      const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
      if (L.p) {
        const uv = g.attributes.uv;
        const circ = (Math.PI * 2 * Math.max(rt, rb)) / L.s;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * circ, (uv.getY(i) * h) / L.s);
      }
      return add(g, mat(x, y, z, ry, rx, rz), L, sector);
    },
    cone(r, h, seg, x, y, z, L, ry = 0, rx = 0, rz = 0, sector = null) {
      const g = new THREE.ConeGeometry(r, h, seg);
      if (L.p) {
        const uv = g.attributes.uv;
        const circ = (Math.PI * 2 * r) / L.s;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * circ, (uv.getY(i) * Math.hypot(h, r)) / L.s);
      }
      return add(g, mat(x, y, z, ry, rx, rz), L, sector);
    },
    sphere(r, x, y, z, L, ws = 8, hs = 6, sy = 1, sector = null) {
      return add(new THREE.SphereGeometry(r, ws, hs), mat(x, y, z, 0, 0, 0, 1, sy, 1), L, sector);
    },
    ico(r, x, y, z, L, sy = 1, ry = 0, sector = null) {
      return add(new THREE.IcosahedronGeometry(r, 0), mat(x, y, z, ry, 0, 0, 1, sy, 1), L, sector);
    },
    // 將一組普通 mesh（有自己物料）焊入嚟：顏色、粗糙度、金屬、發光照抄（MeshBasic 用發光扮）；冇貼圖嘅先得
    addObject(obj) {
      obj.updateMatrixWorld(true);
      obj.traverse((o) => {
        if (!o.isMesh || !o.material?.color || Array.isArray(o.material)) return;
        const m = o.material;
        const c = m.color;
        const em = new THREE.Color(0, 0, 0);
        if (m.emissive) em.copy(m.emissive).multiplyScalar(m.emissiveIntensity ?? 1);
        if (!m.isMeshStandardMaterial) em.copy(c).multiplyScalar(0.85);
        add(o.geometry.clone(), o.matrixWorld, { cr: c.r, cg: c.g, cb: c.b, r: m.roughness ?? 0.8, m: m.metalness ?? 0, er: em.r, eg: em.g, eb: em.b, p: 0, s: 1 });
      });
    },
    // 唔分區：成堆零件焊做一個 geometry（俾 InstancedMesh 用，例如 hubOutskirts.js 嘅樹）
    geometry() {
      const all = [];
      for (const list of buckets.values()) all.push(...list);
      buckets.clear();
      return mergeGeometries(all);
    },
    // 焊：每個區一舊 mesh（全部投影；平嘅嘢投影都唔使多計幾多）
    build(parent, { castShadow = true, name = 'hubKit' } = {}) {
      const material = kitMaterial({ snow });
      const out = [];
      for (const [sector, list] of buckets) {
        if (!list.length) continue;
        const mesh = new THREE.Mesh(mergeGeometries(list), material);
        mesh.name = `${name}:${sector}`;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;
        mesh.matrixAutoUpdate = false;
        mesh.userData.noSnow = true;
        mesh.userData.hubKit = true;
        mesh.geometry.computeBoundingSphere();
        parent.add(mesh);
        out.push(mesh);
      }
      buckets.clear();
      return out;
    },
  };
  return api;
}

// 細工具：hash（0…1），俾每段牆揀唔同嘅藤
export const hash01 = (i, k = 0) => {
  const h = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return h - Math.floor(h);
};

// 自己整好嘅 geometry（已經有 color 頂點色）：補返 kit 物料要嘅 aRM／aEm／aKit（冇花紋、冇發光）
export function fillKitAttributes(g, { r = 0.95, m = 0 } = {}) {
  const n = g.attributes.position.count;
  const rm = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    rm[i * 2] = r;
    rm[i * 2 + 1] = m;
  }
  g.setAttribute('aRM', new THREE.BufferAttribute(rm, 2));
  g.setAttribute('aEm', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aKit', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  return g;
}
