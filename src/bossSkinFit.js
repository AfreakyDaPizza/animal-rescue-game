// 🧩 Boss Skin 度身（小朋友 Issue #38 2026-12-12：「the boss skins are too ugly look at the mammoth」）
// 以前每個皮膚自己估「頭／身／手／腳」喺邊（量第一個 mesh、收埋 y > 0.28 嘅嘢），
// 遇到 ❄️ Ice Mammoth（四隻腳）、⛏️ Mega Digger（機械人）、⚔️ Fallen Archon（頭係身嘅子物件）就亂晒：帽浮喺半空、角大到離譜、成個頭收埋……
// 而家所有 Boss Skin 都用呢度：每隻 Boss 一份「身型表」（BODY），話晒佢個頭殼幾大、帽戴喺邊、心口喺邊、膊頭喺邊、手喺邊、腳底喺邊
// 新 Boss 冇登記：自動量（generic），都唔會太離譜
//
// 用法：
//   const F = fitBoss(b)       // b = { rig: { head, torso, arms, legs, yeti? }, biome }
//   F.kind                     // 'human'（兩隻腳公仔）| 'boat'（船長：腳收埋喺船）| 'robot'（Mega Digger）| 'quad'（四隻腳：Ice Mammoth）
//   F.skull                    // Box3（頭嘅本地座標）：頭殼（帽戴喺 skull.max.y）
//   F.hideHat()                // 收埋原本頂帽／皇冠／角（戴帽先叫）→ 返回收埋咗嘅 list（除皮膚時 visible = true）
//   F.faceZ / F.mouthY         // 塊面最前（-z）／個口大約高度（頭本地）
//   F.chest                    // Box3（torso 本地）：心口嗰嚿（唔計頭、手、披風）
//   F.shoulders                // [{ x, y, z, w }]（torso 本地）：膊頭頂（左、右）
//   F.hands                    // [{ part, pos, w }]：手（arms[i] 本地），可以揸嘢
//   F.feet                     // [{ part, box }]：腳（leg 本地框，腳底 = box.min.y）
//   F.back                     // Vector3（torso 本地）：背脊中間（披風／翼／袋）
//   F.top                      // rig.g 本地：個 Boss 最高大約幾高（唔計浮住嘅嘢）
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const box3 = (cx, cy, cz, sx, sy, sz) => new THREE.Box3(V(cx - sx / 2, cy - sy / 2, cz - sz / 2), V(cx + sx / 2, cy + sy / 2, cz + sz / 2));

// 方塊公仔（bosses.js blockPerson）共用：頭 0.8、身 1.05×1.15×0.55（身係 mesh，中心 0）、膊頭 pivot (±0.78, 2.25)
const PERSON = {
  kind: 'human',
  skull: box3(0, 0, 0, 0.8, 0.8, 0.8),
  hatY: 0.28,
  chest: box3(0, 0, 0, 1.05, 1.15, 0.55),
  shoulders: [V(-0.78, 0.52, 0), V(0.78, 0.52, 0)],
  shoulderW: 0.48,
  hand: V(0, -1.05, 0),
  handW: 0.42,
};

// 每隻 Boss 嘅身型（key = biome，或者 'yeti'）
const BODY = {
  0: { ...PERSON, faceZ: -0.46 }, // 🪓 Lumberjack（大鬍鬚凸出嚟）
  1: { ...PERSON, kind: 'boat', skull: box3(0, 0, 0, 0.82, 0.82, 0.82), faceZ: -0.47, chest: box3(0, 0, 0, 1.1, 1.1, 0.6), shoulders: [V(-0.8, 0.62, 0), V(0.8, 0.62, 0)], shoulderW: 0.52, hand: V(0, -0.95, 0) }, // 🛢️ Captain Oil Spill
  2: { ...PERSON }, // 🎯 Hunter
  3: { ...PERSON }, // 🛢️ Oil Driller
  4: { ...PERSON, faceZ: -0.46 }, // 👑 Smuggler King（黑超）
  5: {
    // ⛏️ Mega Digger：駕駛艙係頭（head scale 1.2），心口係車身
    kind: 'robot',
    skull: box3(0, 0, 0, 1.3, 0.85, 1.05),
    hatY: 0.45,
    faceZ: -0.6,
    mouthY: -0.33,
    chest: box3(0, 0, 0, 2.1, 1.3, 1.5),
    shoulders: [V(-1.35, 0.6, 0), V(1.35, 0.6, 0)],
    shoulderW: 0.55,
    hand: null, // 手係鑽頭／挖斗：唔揸嘢
  },
  6: { ...PERSON, skull: box3(0, 0, 0, 0.82, 0.82, 0.82), hatY: 0.3, faceZ: -0.46, chest: box3(0, 0, 0, 1.2, 1.2, 0.65), shoulders: [V(-0.85, 0.7, 0), V(0.85, 0.7, 0)], shoulderW: 0.66, hand: V(0, -1.0, 0), handW: 0.48 }, // 🛡️ Royal Guardian
  7: {
    // 🦣 Ice Mammoth：四隻腳；帽戴喺高額頭（y 1.22）上面，收埋冰頭盔 + 冰角（嬲嬲眉、大耳照留）
    kind: 'quad',
    skull: new THREE.Box3(V(-0.8, -0.62, -0.55), V(0.8, 1.22, 0.75)),
    hatY: 0.55,
    keep: (m) => Math.abs(m.position.y - 0.95) < 0.01 && Math.abs(m.position.z - 0.15) < 0.01, // 高額頭（毛）
    faceZ: -0.88,
    mouthY: -0.5,
    chest: box3(0, 0.35, 0.05, 2.4, 2.0, 3.2), // 主身
    hump: V(0, 2.05, -0.75), // 膊頭駝峰頂
    shoulders: [],
    hand: null,
  },
  8: {
    // ⚔️ Fallen Archon：頭盔 0.72（y 0.3）；收埋頂羽冠 + 斷光環
    ...PERSON,
    skull: box3(0, 0.3, 0, 0.72, 0.75, 0.75),
    hatY: 0.7,
    faceZ: -0.4,
    chest: box3(0, 0.95, 0, 1.25, 1.2, 0.75),
    shoulders: [V(-0.9, 1.85, 0), V(0.9, 1.85, 0)],
    shoulderW: 0.64,
    hand: V(0, -1.55, -0.02),
    handW: 0.38,
    cape: true,
  },
  9: {
    // 🌠 Meteor Colossus：細細個石頭（y 0.28）；收埋水晶皇冠
    ...PERSON,
    skull: box3(0, 0.28, 0, 0.75, 0.6, 0.7),
    hatY: 0.6,
    faceZ: -0.37,
    chest: box3(0, 1.1, 0, 1.7, 1.35, 1.0),
    shoulders: [V(-1.15, 1.9, 0), V(1.15, 1.9, 0)],
    shoulderW: 0.82,
    hand: V(0, -1.75, -0.05),
    handW: 0.6,
  },
  yeti: {
    // 🦍 Yeti（head scale 1.18）：毛頭 1.5；收埋頭頂毛 + 冰角
    ...PERSON,
    skull: box3(0, 0.38, 0.05, 1.5, 1.35, 1.4),
    hatY: 0.8,
    faceZ: -0.9,
    mouthY: -0.05,
    chest: box3(0, 1.45, 0, 2.8, 1.75, 1.85),
    shoulders: [V(-1.55, 2.83, 0.05), V(1.55, 2.83, 0.05)],
    shoulderW: 1.4,
    hand: null, // 下面自動量（拳頭喺手肘入面）
    handW: 0.8,
  },
};

const _inv = new THREE.Matrix4();
const _m = new THREE.Matrix4();
// 某個 part（唔計 skip 入面嘅子樹、Points、Sprite、皮膚裝飾）喺 part 本地座標嘅框
export function localBox(part, skip = new Set()) {
  part.updateWorldMatrix(true, true);
  _inv.copy(part.matrixWorld).invert();
  const out = new THREE.Box3();
  const walk = (o) => {
    if (skip.has(o) || o.userData.skinDecor || o.isPoints || o.isSprite || !o.visible) return;
    if (o.isMesh && o.geometry) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      _m.multiplyMatrices(_inv, o.matrixWorld);
      out.union(o.geometry.boundingBox.clone().applyMatrix4(_m));
    }
    for (const c of o.children) walk(c);
  };
  walk(part);
  return out;
}

export function fitBoss(b) {
  const { rig } = b;
  b.group?.updateMatrixWorld(true);
  const key = rig.yeti ? 'yeti' : b.biome;
  const def = BODY[key];
  const parts = new Set([rig.head, rig.torso, ...(rig.arms || []), ...(rig.legs || [])].filter(Boolean));
  const others = (self) => new Set([...parts].filter((p) => p !== self));
  const F = { kind: def?.kind || 'human', def, rig };
  F.head = rig.head;
  F.torso = rig.torso || rig.root;
  // ---- 頭 ----
  if (rig.head) {
    F.skull = def ? def.skull.clone() : localBox(rig.head, others(rig.head));
    const sk = F.skull;
    F.faceZ = def?.faceZ ?? sk.min.z;
    F.mouthY = def?.mouthY ?? sk.min.y + (sk.max.y - sk.min.y) * 0.22;
    F.headW = Math.max(sk.max.x - sk.min.x, sk.max.z - sk.min.z);
    const hatY = def?.hatY ?? sk.max.y - 0.05;
    F.hideHat = () => {
      const hidden = [];
      for (const ch of rig.head.children) {
        if (!ch.visible || ch.userData.skinDecor || ch.isPoints || ch.isSprite) continue;
        if (!(ch.isMesh || ch.isGroup)) continue;
        if (ch.position.y <= hatY || def?.keep?.(ch)) continue;
        ch.visible = false;
        hidden.push(ch);
      }
      return hidden;
    };
  } else F.hideHat = () => [];
  // ---- 身 ----
  F.chest = def ? def.chest.clone() : localBox(F.torso, others(F.torso));
  const ch = F.chest;
  const cs = ch.getSize(V());
  F.chestSize = cs;
  F.back = V((ch.min.x + ch.max.x) / 2, ch.min.y + cs.y * 0.7, ch.max.z);
  F.hump = def?.hump?.clone() ?? null;
  F.shoulders = (def?.shoulders ?? [V(ch.min.x, ch.max.y, 0), V(ch.max.x, ch.max.y, 0)]).map((p) => ({ x: p.x, y: p.y, z: p.z, w: def?.shoulderW ?? cs.x * 0.4 }));
  // ---- 手 ----
  F.hands = [];
  if (F.kind !== 'robot' && F.kind !== 'quad') {
    for (const arm of rig.arms || []) {
      let pos = def?.hand?.clone();
      if (!pos) {
        const bb = localBox(arm, others(arm));
        pos = V((bb.min.x + bb.max.x) / 2, bb.min.y + 0.25 * (def?.handW ?? 0.4), (bb.min.z + bb.max.z) / 2);
      }
      F.hands.push({ part: arm, pos, w: def?.handW ?? 0.42 });
    }
  }
  // ---- 腳 ----
  const legParts = F.kind === 'quad' ? [...(rig.legs || []), ...(rig.arms || [])] : F.kind === 'boat' ? [] : rig.legs || [];
  F.feet = legParts.map((leg) => ({ part: leg, box: localBox(leg, others(leg)) }));
  // ---- 全身高 ----
  const all = localBox(rig.g);
  F.top = all.max.y;
  F.radius = Math.max(all.max.x - all.min.x, all.max.z - all.min.z) / 2;
  F.cape = !!def?.cape;
  // 🦣 背脊發光冰水晶（bakeDirect 焊埋咗，一隻物料一嚿）：放馬鞍／披毯嗰陣收埋，唔係會刺穿張鞍
  F.hideBackCrystals = () => {
    if (F.kind !== 'quad') return [];
    const hidden = [];
    for (const c of F.torso.children) {
      if (c.isMesh && c.visible && !c.userData.skinDecor && c.material?.emissiveIntensity >= 1 && c.material.emissive?.getHex() && c.material.color.b > 0.5) {
        c.visible = false;
        hidden.push(c);
      }
    }
    return hidden;
  };
  return F;
}

// ---- 共用：加嚿嘢 ----
export function addMesh(parent, geo, mat, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  m.castShadow = shadow;
  parent.add(m);
  return m;
}
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
// 皮膚裝飾記號（localBox 唔計佢；各皮膚自己仲有 userData.xxxDecor）
export function markDecor(parts, flag) {
  for (const p of parts) p.traverse((o) => {
    o.userData.skinDecor = true;
    if (flag) o.userData[flag] = true;
  });
}

// 一個材質「染色」：保留原本深淺同少少原色（唔再成隻變一嚿平色），glow 嘅零件變主題光
//   tint = 主題色（THREE.Color），k = 染幾多（0–1）
export function tintMaterial(orig, { tint, k = 0.6, glowColor, glowEmissive, emissive, emissiveK = 0.3, minL = 0.05, maxL = 0.75 }) {
  if (!orig?.isMeshStandardMaterial) return orig;
  const m = orig.clone();
  const glowing = orig.emissiveIntensity > 0.5 && orig.emissive.getHex() !== 0;
  if (glowing) {
    m.color.set(glowColor);
    m.emissive.set(glowEmissive);
    m.emissiveIntensity = Math.max(2.2, orig.emissiveIntensity);
    return m;
  }
  const hsl = {};
  orig.color.getHSL(hsl);
  const t = new THREE.Color(tint);
  const th = {};
  t.getHSL(th);
  // 深淺跟原本（但壓喺 minL–maxL 之間），色相轉主題
  const target = new THREE.Color().setHSL(th.h, th.s * (0.55 + hsl.s * 0.35), minL + hsl.l * (maxL - minL));
  m.color.copy(k >= 1 ? target : orig.color.clone().lerp(target, k));
  if (emissive !== undefined) {
    m.emissive.set(emissive);
    m.emissiveIntensity = emissiveK;
  }
  return m;
}
