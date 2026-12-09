// ⚡ Issue #38 第 12 點「MAKE BOTH MOBILE AND PC NOT LAGGY」：唔改任何嘢嘅樣，淨係唔好做「睇唔到」嘅工夫
//
// 1) skipHiddenMatrices(scene)：three.js 每格都幫場景入面「每一件」嘢重新計位置（幾萬件），
//    連收埋咗（visible = false）嘅都計。收埋咗嘅唔使計 —— 佢下次出返嚟嗰格先計返（一定計啱，見下面）。
// 2) createAreaCull(scene)：每格畫之前，將「點都睇唔到」嘅成組嘢暫時收埋，畫完即刻擺返原狀
//    （遊戲自己嘅 visible 唔會俾我哋改到）：
//    - 喺鏡頭可視距離（camera.far）以外：本身已經唔會畫，收埋只係慳咗逐件檢查、逐件計位置嘅時間
//    - 喺鏡頭後面／旁邊（畫面外）而且離你 150 米以上：都係本身唔會畫；影（太陽影只係計你附近 ±30 米）亦唔會影到
//    - 霧入面嘅嘢唔收：霧色同天空唔係完全一樣，收咗會睇到分別
//    - 低畫質（detailDist）：舊 perfCull 嘅「110 米外細節唔畫」搬咗嚟呢度，唔使每 1.5 秒成個場景 traverse 一次
import * as THREE from 'three';

const PROTO_UMW = THREE.Object3D.prototype.updateMatrixWorld;

function updateVisibleMatrices(o, force) {
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.matrixWorldNeedsUpdate || force) {
    if (o.matrixWorldAutoUpdate === true) {
      if (o.parent === null) o.matrixWorld.copy(o.matrix);
      else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
    }
    o.matrixWorldNeedsUpdate = false;
    force = true;
  }
  const ch = o.children;
  for (let i = 0, l = ch.length; i < l; i++) {
    const c = ch[i];
    if (c.visible === false) {
      // 收埋咗：唔計；記住「下次要計」，出返嚟嗰格會連埋下面全部重新計（就算佢收埋期間郁過）
      c.matrixWorldNeedsUpdate = true;
      continue;
    }
    if (c.updateMatrixWorld !== PROTO_UMW) c.updateMatrixWorld(force); // 鏡頭等自己有特別寫法
    else updateVisibleMatrices(c, force);
  }
}

export function skipHiddenMatrices(scene) {
  scene.updateMatrixWorld = function (force) {
    updateVisibleMatrices(this, force);
  };
}

const SPLIT_R = 140; // 一組嘢大過呢個半徑：拆開逐件（例如成個 Hub 嘅一大組裝飾）睇
const MAX_DEPTH = 3;
const _box = new THREE.Box3();
const _s = new THREE.Sphere();
const _p = new THREE.Vector3();
const _f = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _frustum = new THREE.Frustum();
const OFFSCREEN_DIST = 150; // 畫面外又咁遠：連影都影唔到你附近
let _pinned = false;
const _pin = (o) => {
  if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.frustumCulled === false) _pinned = true;
};
// 有啲嘢自己決定喺邊度畫（例如天空、跟住鏡頭嘅雪、拖尾粒子，frustumCulled = false）：佢個「盒」唔準 → 成組永遠唔收
function scanPinned(root, u) {
  _pinned = false;
  root.traverse(_pin);
  u.pinned = _pinned;
}

// 3) 半透明 + 雙面（DoubleSide）嘅物料：three.js 每格分兩次畫（先背面、後正面），每次都當物料「改咗」重新檢查 shader
//    （每格幾百次，好嘥）。如果用呢種物料嘅全部都係平面（光圈、地上嘅圈、牌），一個平面每個三角形都係同一面向住你，
//    兩次畫其實得一次有嘢 → 改做一次過畫，畫出嚟一模一樣。每 2 秒左右睇一次有冇新嘅；有新嘅唔係平面就變返。
const FLAT = new Set(['PlaneGeometry', 'RingGeometry', 'CircleGeometry']);
export function createFlatSinglePass(scene) {
  let t = 0;
  const users = new Map(); // 物料 → 全部用佢嘅都係平面？
  const visit = (o) => {
    const m = o.material;
    if (!m || Array.isArray(m) || !m.transparent || m.side !== THREE.DoubleSide) return;
    if (m.forceSinglePass && !m.userData.__flatSP) return; // 本身已經係一次過（唔係我哋改嘅）
    const flat = (o.isMesh && !o.isInstancedMesh && FLAT.has(o.geometry?.type)) || false;
    users.set(m, (users.get(m) ?? true) && flat);
  };
  return () => {
    if (--t > 0) return;
    t = 120;
    users.clear();
    scene.traverse(visit);
    for (const [m, flat] of users) {
      if (flat && !m.forceSinglePass) {
        m.forceSinglePass = true;
        m.userData.__flatSP = true;
      } else if (!flat && m.userData.__flatSP) {
        m.forceSinglePass = false;
        delete m.userData.__flatSP;
      }
    }
  };
}

export function createAreaCull(scene) {
  const units = new Map(); // obj → unit
  let list = [];
  let cursor = 0;
  let frame = 0;
  const hidden = [];
  const S = { enabled: true, detailDist: Infinity, stats: { units: 0, culled: 0 } };

  // 成組量一次（traverse）：記低個球喺「佢自己座標」入面嘅位，之後佢成組搬位就唔使再 traverse
  function measure(u) {
    const o = u.obj;
    _box.setFromObject(o);
    if (_box.isEmpty()) {
      u.r = -1;
      return;
    }
    _box.getBoundingSphere(_s);
    u.x = _s.center.x;
    u.y = _s.center.y;
    u.z = _s.center.z;
    u.r = _s.radius;
    _m.copy(o.matrixWorld).invert();
    u.lc.copy(_s.center).applyMatrix4(_m);
    u.lr = _s.radius / Math.max(1e-6, o.matrixWorld.getMaxScaleOnAxis());
    snap(u);
    if (u.r > SPLIT_R && u.depth < MAX_DEPTH && o.children.length > 1 && !o.isMesh) u.container = true;
    if (u.pinScan-- <= 0) {
      scanPinned(o, u);
      u.pinScan = 8; // 加咗 frustumCulled = false 嘅嘢好少見：每 8 次先再睇
    }
  }
  function snap(u) {
    const o = u.obj;
    const t = u.t;
    t[0] = o.position.x; t[1] = o.position.y; t[2] = o.position.z;
    t[3] = o.quaternion.x; t[4] = o.quaternion.y; t[5] = o.quaternion.z; t[6] = o.quaternion.w;
    t[7] = o.scale.x; t[8] = o.scale.y; t[9] = o.scale.z;
  }
  // 每格：成組搬咗位（position／rotation／scale）→ 用記低嘅球即刻計返新位（唔使 traverse）
  function follow(u) {
    const o = u.obj;
    const t = u.t;
    if (t[0] === o.position.x && t[1] === o.position.y && t[2] === o.position.z && t[3] === o.quaternion.x && t[4] === o.quaternion.y && t[5] === o.quaternion.z && t[6] === o.quaternion.w && t[7] === o.scale.x && t[8] === o.scale.y && t[9] === o.scale.z) return;
    snap(u);
    u.movedAt = frame;
    if (!o.matrixAutoUpdate) return; // 自己管 matrix 嘅：等輪到佢先重新量
    _m.compose(o.position, o.quaternion, o.scale);
    if (o.parent && o.parent !== scene) _m.premultiply(o.parent.matrixWorld);
    _s.center.copy(u.lc).applyMatrix4(_m);
    u.x = _s.center.x;
    u.y = _s.center.y;
    u.z = _s.center.z;
    u.r = u.lr * _m.getMaxScaleOnAxis();
  }

  function addUnit(obj, depth) {
    if (obj.isLight || obj.isCamera || obj.isScene) return;
    if (obj.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender && !obj.isPoints) return; // 天空（畫之前搬去鏡頭度）
    const u = { obj, depth, r: -1, x: 0, y: 0, z: 0, lc: new THREE.Vector3(), lr: 0, t: new Float64Array(10), movedAt: -1e9, container: false, pinned: true, pinScan: 0 };
    units.set(obj, u);
    measure(u);
  }

  function rebuild() {
    const seen = new Set();
    const walk = (parent, depth) => {
      for (const c of parent.children) {
        seen.add(c);
        let u = units.get(c);
        if (!u) {
          addUnit(c, depth);
          u = units.get(c);
        }
        if (u?.container) walk(c, depth + 1);
      }
    };
    walk(scene, 0);
    for (const o of units.keys()) if (!seen.has(o)) units.delete(o);
    list = [...units.values()];
  }

  // 每格畫之前叫：cam = 今格用嚟畫嘅鏡頭
  S.begin = (cam) => {
    if (!S.enabled) return;
    frame++;
    if (frame % 30 === 1) rebuild();
    // 慢慢輪住成組重新量（入面嘅嘢自己郁都會跟到）
    const n = list.length;
    for (let k = 0; k < Math.min(n, 8); k++) {
      cursor = (cursor + 1) % n;
      measure(list[cursor]);
    }
    cam.updateMatrixWorld();
    const p = cam.getWorldPosition(_p);
    const f = cam.getWorldDirection(_f);
    const far = cam.far;
    _frustum.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let culled = 0;
    for (const u of list) {
      if (u.container || u.r < 0) continue;
      const o = u.obj;
      if (!o.visible || o.parent === null) continue;
      follow(u);
      if (u.pinned) continue;
      const pad = u.r + (frame - u.movedAt < 120 ? 25 : 10); // 郁緊嘅：留多啲位（入面嘅嘢可能行咗少少）
      // depth = 最近嗰點「向前」有幾遠（three.js 嘅可視距離同霧都係用呢個，唔係直線距離）
      const depth = (u.x - p.x) * f.x + (u.y - p.y) * f.y + (u.z - p.z) * f.z - pad;
      const dist = Math.hypot(u.x - p.x, u.y - p.y, u.z - p.z) - pad;
      let off = depth > far || dist > S.detailDist;
      if (!off && dist > OFFSCREEN_DIST) {
        _s.center.set(u.x, u.y, u.z);
        _s.radius = pad;
        off = !_frustum.intersectsSphere(_s);
      }
      if (off) {
        o.visible = false;
        hidden.push(o);
        culled++;
      }
    }
    S.stats.units = list.length;
    S.stats.culled = culled;
  };
  // 畫完叫：擺返原狀
  S.end = () => {
    for (const o of hidden) o.visible = true;
    hidden.length = 0;
  };
  S.debug = () => list.filter((u) => !u.container).map((u) => ({ tag: u.obj.userData.tag, x: Math.round(u.x), z: Math.round(u.z), r: Math.round(u.r), pinned: u.pinned, moved: frame - u.movedAt < 120 }));
  return S;
}
