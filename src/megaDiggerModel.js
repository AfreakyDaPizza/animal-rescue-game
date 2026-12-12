// ⛏️ Biome 6 Mining Mountain Boss：MEGA DIGGER（450M Speed）v2（Issue #38，2026-12-12 小朋友：「redesign teh robot 450m speed one」）
// 方塊（Roblox）款巨型挖礦機械人：黃色刮花鐵甲 + 黑黃警告斜紋、駕駛艙 + 發紅光嘅面罩眼、頭頂橙色警告燈（轉）、
// 背脊兩支排氣管（出方塊黑煙）、右手大鑽頭（一節節扭住，會轉）、左手挖斗（有牙，追人時會鏟）、
// 兩隻粗機械腳 + 履帶鞋（行路時履帶會碌）、液壓活塞、鉚釘、編號牌「MD-06」
// 回傳同其他 Boss 一樣嘅 rig：{ g, root, legs, arms, head, torso }（bosses.js animateRig 郁手腳）；
// g.userData.extra(t, moving, b)：鑽頭、挖斗、警告燈、煙、履帶、眼
// Boss Skin：rig.head 第一個 mesh = 駕駛艙（cowboy 帽用嚟度大細），頭頂 y > 0.28 嘅零件戴帽時會收埋
import * as THREE from 'three';
import { B, pivot, std, glow, scratchTex, hazardTex, textTex, bakeDirect } from './blockyBossKit.js';

const PI = Math.PI;
let M = null;
function mats() {
  if (M) return M;
  const scr = scratchTex();
  M = {
    paint: std(0xffb300, { map: scr, roughness: 0.5, metalness: 0.1 }),
    paint2: std(0xe58f00, { map: scr, roughness: 0.55, metalness: 0.1 }),
    steel: std(0xb4bcc4, { map: scr, roughness: 0.4, metalness: 0.35 }),
    dark: std(0x454b52, { map: scr, roughness: 0.6, metalness: 0.25 }),
    black: std(0x16181b, { roughness: 0.8 }),
    chrome: std(0xe8eef2, { roughness: 0.25, metalness: 0.45 }),
    rust: std(0x8a4a22, { roughness: 0.9 }),
    hazard: std(0xffffff, { map: hazardTex(), roughness: 0.6 }),
    glass: std(0x2a6f7a, { roughness: 0.08, metalness: 0.7, emissive: 0x00838f, emissiveIntensity: 0.35 }),
    plate: std(0xffffff, { map: textTex('MD-06'), roughness: 0.5 }),
    lamp: glow(0xfff3c4, 1.6),
  };
  return M;
}

export function buildMegaDiggerRig() {
  const m = mats();
  // 會郁嘅光：每隻 Boss 自己一份
  const eyeM = new THREE.MeshStandardMaterial({ color: 0xd50000, emissive: 0xff1100, emissiveIntensity: 1.8, roughness: 0.35 });
  const beaconM = glow(0xff9100, 2.5, { transparent: true, opacity: 0.95 });
  const smokeM = new THREE.MeshStandardMaterial({ color: 0x6b6b6b, roughness: 1, transparent: true, opacity: 0.7, depthWrite: false });
  const g = new THREE.Group();
  const root = pivot(g, 0, 0, 0);

  // ---- 腳：粗機械腳 + 履帶鞋 ----
  const treads = [];
  const legs = [-1, 1].map((s) => {
    const hip = pivot(root, s * 0.82, 1.4, 0.1);
    B(hip, 0.7, 0.38, 0.78, m.paint, 0, 0.02, 0); // 髖甲
    B(hip, 0.72, 0.08, 0.8, m.hazard, 0, -0.18, 0);
    B(hip, 0.48, 0.5, 0.5, m.dark, 0, -0.38, 0); // 大髀
    B(hip, 0.58, 0.28, 0.3, m.steel, 0, -0.66, 0); // 膝
    B(hip, 0.1, 0.55, 0.1, m.chrome, s * 0.2, -0.5, 0.3); // 液壓活塞
    B(hip, 0.16, 0.3, 0.16, m.dark, s * 0.2, -0.32, 0.3);
    B(hip, 0.64, 0.42, 0.72, m.paint, 0, -0.92, -0.02); // 小腿甲
    B(hip, 0.66, 0.08, 0.74, m.hazard, 0, -0.78, -0.02);
    for (const z of [-0.39, 0.35]) for (const x of [-0.22, 0.22]) B(hip, 0.06, 0.06, 0.04, m.dark, x, -0.95, z); // 鉚釘
    // 履帶鞋
    const foot = pivot(hip, 0, -1.2, -0.1);
    B(foot, 0.82, 0.34, 1.5, m.black, 0, 0, 0);
    B(foot, 0.86, 0.2, 1.1, m.dark, 0, 0, 0); // 轆框
    for (const z of [-0.52, 0, 0.52]) for (const x of [-0.44, 0.44]) {
      B(foot, 0.04, 0.22, 0.22, m.steel, x, 0, z, PI / 4); // 轆（打斜嘅方塊）
      B(foot, 0.05, 0.08, 0.08, m.paint, x * 1.02, 0, z);
    }
    B(foot, 0.9, 0.14, 0.22, m.paint, 0, 0.2, -0.62); // 前面擋泥板
    // 履帶齒：沿住一個長方形行（行路時碌）
    const cleats = [];
    for (let i = 0; i < 14; i++) cleats.push(B(foot, 0.86, 0.06, 0.1, m.steel, 0, 0, 0));
    treads.push({ cleats, phase: 0 });
    bakeDirect(hip);
    bakeDirect(foot, new Set(cleats));
    return hip;
  });
  const placeCleat = (c, k) => {
    // 周長：上 1.4、前後 0.34 → 長方形
    const L = 1.4, H = 0.34, P = 2 * (L + H);
    let d = ((k % 1) + 1) % 1 * P;
    if (d < L) c.position.set(0, H / 2 + 0.02, -L / 2 + d);
    else if ((d -= L) < H) c.position.set(0, H / 2 - d, L / 2 + 0.03);
    else if ((d -= H) < L) c.position.set(0, -H / 2 - 0.02, L / 2 - d);
    else c.position.set(0, -H / 2 + (d - L), -L / 2 - 0.03);
  };

  // ---- 身：大鐵甲箱 ----
  const torso = pivot(root, 0, 2.2, 0);
  B(torso, 2.1, 1.3, 1.5, m.paint, 0, 0, 0); // 主身（第一個 mesh）
  B(torso, 1.8, 0.36, 1.3, m.dark, 0, -0.8, 0); // 腰
  B(torso, 2.14, 0.2, 1.54, m.hazard, 0, -0.5, 0); // 警告帶
  B(torso, 2.14, 0.08, 1.54, m.paint2, 0, 0.62, 0); // 頂邊
  // 胸口鐵板 + 刮痕 + 鉚釘 + 散熱格
  B(torso, 1.3, 0.72, 0.08, m.steel, 0, 0.12, -0.78);
  for (const [x, y] of [[-0.58, 0.42], [0.58, 0.42], [-0.58, -0.18], [0.58, -0.18], [0, 0.42], [0, -0.18]]) B(torso, 0.07, 0.07, 0.05, m.dark, x, y, -0.83);
  B(torso, 0.5, 0.03, 0.02, m.black, -0.2, 0.2, -0.825, 0, 0, 0.5);
  B(torso, 0.3, 0.03, 0.02, m.black, 0.25, 0.0, -0.825, 0, 0, -0.4);
  for (let i = 0; i < 5; i++) B(torso, 0.9, 0.05, 0.05, m.black, 0, -0.08 + i * 0.1 - 0.15, -0.84);
  B(torso, 0.62, 0.16, 0.03, m.plate, 0, 0.32, -0.835); // 編號牌 MD-06
  // 兩邊車門板
  for (const s of [-1, 1]) {
    B(torso, 0.06, 0.9, 1.1, m.paint2, s * 1.07, 0.05, 0);
    B(torso, 0.07, 0.04, 0.8, m.black, s * 1.08, 0.3, 0);
    B(torso, 0.07, 0.04, 0.8, m.black, s * 1.08, -0.2, 0);
    B(torso, 0.1, 0.12, 0.05, m.lamp, s * 0.85, -0.3, -0.77); // 頭燈
  }
  // 生鏽嘅凹位
  B(torso, 0.22, 0.12, 0.02, m.rust, 0.62, -0.32, -0.76);
  B(torso, 0.14, 0.2, 0.02, m.rust, -0.98, 0.35, -0.6, 0, PI / 2);
  // 背脊引擎 + 排氣管
  B(torso, 1.4, 0.9, 0.5, m.dark, 0, 0.05, 0.98);
  for (let i = 0; i < 4; i++) B(torso, 1.44, 0.06, 0.4, m.steel, 0, -0.25 + i * 0.18, 1.02);
  const stacks = [-1, 1].map((s) => {
    B(torso, 0.24, 1.15, 0.24, m.dark, s * 0.48, 0.95, 0.98);
    B(torso, 0.3, 0.1, 0.3, m.chrome, s * 0.48, 1.52, 0.98);
    B(torso, 0.3, 0.06, 0.3, m.chrome, s * 0.48, 0.7, 0.98);
    return new THREE.Vector3(s * 0.48, 1.6, 0.98);
  });
  // 膊頭甲
  for (const s of [-1, 1]) {
    B(torso, 0.75, 0.45, 0.95, m.paint, s * 1.3, 0.55, 0);
    B(torso, 0.77, 0.08, 0.97, m.hazard, s * 1.3, 0.38, 0);
    B(torso, 0.5, 0.12, 0.7, m.paint2, s * 1.3, 0.82, 0);
  }
  // 方塊黑煙（每支排氣管 7 嚿，循環上升變大變淡）
  const smoke = [];
  const smokeRoot = pivot(root, 0, 2.2, 0); // 唔放 torso：Boss Skin 度 torso 大細時唔計啲煙
  for (const st of stacks) for (let i = 0; i < 7; i++) {
    const c = B(smokeRoot, 0.22, 0.22, 0.22, smokeM, st.x, st.y, st.z);
    c.castShadow = false;
    smoke.push({ c, base: st, k: i / 7, spin: (i % 3) - 1 });
  }
  bakeDirect(torso);

  // ---- 頭：駕駛艙 + 面罩 + 警告燈 ----
  const head = pivot(root, 0, 3.3, -0.15);
  head.scale.setScalar(1.2); // 大個頭（方塊公仔款）
  B(head, 1.3, 0.85, 1.05, m.paint, 0, 0, 0); // 駕駛艙（第一個 mesh：Boss Skin 用嚟度頭）
  B(head, 1.1, 0.5, 0.05, m.glass, 0, 0.07, -0.53); // 擋風玻璃
  B(head, 0.04, 0.5, 0.06, m.dark, 0, 0.07, -0.54);
  B(head, 1.0, 0.07, 0.05, eyeM, 0, -0.02, -0.565); // 紅光面罩
  for (const s of [-1, 1]) {
    B(head, 0.24, 0.16, 0.05, eyeM, s * 0.28, 0.08, -0.57); // 眼
    B(head, 0.4, 0.09, 0.08, m.black, s * 0.28, 0.27, -0.57, 0, 0, s * 0.3); // 嬲嬲眉
    B(head, 0.05, 0.85, 1.07, m.paint2, s * 0.66, 0, 0); // 側邊
    B(head, 0.08, 0.22, 0.22, m.steel, s * 0.7, -0.1, 0.1); // 耳（喇叭）
    B(head, 0.04, 0.16, 0.16, m.black, s * 0.75, -0.1, 0.1);
  }
  B(head, 0.95, 0.22, 0.12, m.dark, 0, -0.33, -0.52); // 下巴散熱格
  for (let i = 0; i < 6; i++) B(head, 0.06, 0.18, 0.04, m.steel, -0.3 + i * 0.12, -0.33, -0.59);
  B(head, 1.34, 0.07, 1.09, m.hazard, 0, -0.4, 0);
  // 頭頂：防撞架 + 警告燈 + 天線（y > 0.28：戴帽時收埋）
  for (const [x, z] of [[-0.55, -0.42], [0.55, -0.42], [-0.55, 0.42], [0.55, 0.42]]) B(head, 0.07, 0.2, 0.07, m.chrome, x, 0.52, z);
  B(head, 1.17, 0.07, 0.07, m.chrome, 0, 0.62, -0.42);
  B(head, 1.17, 0.07, 0.07, m.chrome, 0, 0.62, 0.42);
  B(head, 0.07, 0.07, 0.9, m.chrome, -0.55, 0.62, 0);
  B(head, 0.07, 0.07, 0.9, m.chrome, 0.55, 0.62, 0);
  B(head, 0.34, 0.12, 0.34, m.dark, 0, 0.5, 0.05);
  const beacon = B(head, 0.26, 0.24, 0.26, beaconM, 0, 0.68, 0.05);
  const rotor = pivot(beacon); // 跟住警告燈（戴帽收埋燈，轉葉都一齊收）
  B(rotor, 0.4, 0.14, 0.05, glow(0xffd180, 3.2), 0, 0, 0);
  B(head, 0.04, 0.55, 0.04, m.chrome, 0.45, 0.65, 0.35);
  B(head, 0.1, 0.1, 0.1, glow(0xff1744, 2.5), 0.45, 0.95, 0.35);

  // ---- 手：液壓臂 + 鑽頭（右）／挖斗（左） ----
  let drill = null;
  let bucket = null;
  const elbows = [];
  const arms = [-1, 1].map((s) => {
    const shoulder = pivot(root, s * 1.35, 2.55, 0);
    B(shoulder, 0.5, 0.5, 0.5, m.steel, 0, 0, 0); // 膊頭關節
    B(shoulder, 0.48, 0.85, 0.52, m.paint, 0, -0.55, 0); // 上臂
    B(shoulder, 0.5, 0.08, 0.54, m.hazard, 0, -0.3, 0);
    B(shoulder, 0.1, 0.6, 0.1, m.chrome, 0, -0.62, -0.32); // 活塞
    B(shoulder, 0.17, 0.32, 0.17, m.dark, 0, -0.36, -0.32);
    const elbow = pivot(shoulder, 0, -1.02, 0);
    elbow.rotation.x = 1.05; // 前臂向前
    elbows.push(elbow);
    B(elbow, 0.44, 0.44, 0.44, m.steel, 0, 0, 0);
    B(elbow, 0.54, 0.72, 0.58, m.paint, 0, -0.42, 0);
    B(elbow, 0.56, 0.08, 0.6, m.hazard, 0, -0.66, 0);
    B(elbow, 0.06, 0.06, 0.04, m.dark, 0.16, -0.25, -0.3);
    B(elbow, 0.06, 0.06, 0.04, m.dark, -0.16, -0.25, -0.3);
    const tool = pivot(elbow, 0, -0.82, 0);
    if (s === 1) {
      // 🌀 大鑽頭：一節節細落去、每節扭少少（方塊螺旋），會轉
      B(tool, 0.8, 0.24, 0.8, m.dark, 0, 0, 0);
      B(tool, 0.84, 0.07, 0.84, m.hazard, 0, -0.12, 0);
      for (const a of [0, PI / 2]) B(tool, 0.9, 0.12, 0.12, m.paint2, 0, 0.02, 0, 0, a, 0);
      drill = pivot(tool, 0, -0.14, 0);
      const N = 10;
      for (let i = 0; i < N; i++) {
        const w = 0.78 * (1 - i / (N + 0.8));
        B(drill, w, 0.2, w, i % 2 ? m.steel : m.chrome, 0, -0.1 - i * 0.19, 0, 0, i * 0.3, 0);
        B(drill, w * 1.22, 0.06, 0.1, m.dark, 0, -0.19 - i * 0.19, 0, 0, i * 0.3 + 0.7, 0); // 螺旋刃
      }
      B(drill, 0.12, 0.26, 0.12, m.dark, 0, -0.12 - N * 0.19, 0, 0, PI / 4, 0); // 尖
      bakeDirect(drill);
    } else {
      // 🪣 挖斗（有牙）
      B(tool, 0.5, 0.2, 0.5, m.dark, 0, 0, 0);
      bucket = pivot(tool, 0, -0.1, 0);
      B(bucket, 0.95, 0.1, 0.7, m.steel, 0, -0.05, -0.15); // 頂板
      B(bucket, 0.95, 0.75, 0.1, m.steel, 0, -0.42, 0.18); // 背板
      B(bucket, 0.95, 0.1, 0.62, m.steel, 0, -0.78, -0.1); // 底
      for (const x of [-0.47, 0.47]) B(bucket, 0.06, 0.8, 0.72, m.paint2, x, -0.42, -0.12); // 兩邊
      B(bucket, 0.98, 0.08, 0.74, m.hazard, 0, -0.02, -0.15);
      for (let i = 0; i < 5; i++) B(bucket, 0.1, 0.1, 0.24, m.chrome, -0.36 + i * 0.18, -0.8, -0.5); // 牙
      B(bucket, 0.3, 0.12, 0.2, m.rust, 0.18, -0.78, 0.05);
      bakeDirect(bucket);
    }
    bakeDirect(elbow);
    bakeDirect(shoulder);
    return shoulder;
  });

  let lastT = null;
  g.userData.extra = (t, moving = 0, b) => {
    const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    const chase = b?.mode === 'chase' || moving > 0.8;
    // 鑽頭：平時慢慢轉，追人好快
    if (drill) drill.rotation.y += dt * (chase ? 22 : 2.5);
    // 挖斗：追人時一下下鏟；平時輕輕擺
    if (bucket) bucket.rotation.x = chase ? -0.35 + Math.sin(t * 6) * 0.75 : Math.sin(t * 1.2) * 0.12;
    elbows[0].rotation.x = 1.05 + (chase ? Math.sin(t * 6 - 0.6) * 0.35 : 0);
    elbows[1].rotation.x = 1.05 + (chase ? 0.25 : Math.sin(t * 0.9) * 0.08); // 追人：鑽頭指住你
    // 警告燈：轉 + 閃
    rotor.rotation.y = t * (chase ? 10 : 4);
    beaconM.emissiveIntensity = 2 + Math.max(0, Math.sin(t * (chase ? 14 : 6))) * 2.5;
    eyeM.emissiveIntensity = chase ? 2.6 + Math.sin(t * 12) * 0.9 : 1.7 + Math.sin(t * 2.5) * 0.4;
    // 頭：守住時四圍望
    head.rotation.y = chase ? 0 : Math.sin(t * 0.55) * 0.35;
    // 排氣管黑煙
    const rate = chase ? 0.9 : 0.35;
    smokeM.opacity = chase ? 0.8 : 0.55;
    smokeM.color.setHex(chase ? 0x3c3c3c : 0x6b6b6b);
    for (const sm of smoke) {
      sm.k = (sm.k + dt * rate) % 1;
      const k = sm.k;
      sm.c.position.set(sm.base.x + Math.sin(k * 5 + sm.spin) * 0.12 * k, sm.base.y + k * 2.0, sm.base.z + k * 0.9);
      sm.c.scale.setScalar(0.5 + k * 1.6);
      sm.c.rotation.set(k * sm.spin, k * 2 * sm.spin, 0);
      sm.c.visible = k < 0.97;
    }
    // 履帶：行得快碌得快
    for (let i = 0; i < 2; i++) {
      const tr = treads[i];
      tr.phase += dt * (0.15 + moving * 1.4) * (i ? 1 : 1);
      tr.cleats.forEach((c, j) => placeCleat(c, tr.phase + j / tr.cleats.length));
    }
  };
  g.userData.extra(0, 0);
  return { g, root, legs, arms, head, torso, labelY: 5.3, starsY: 4.8 }; // 頭頂牌高啲（警告燈 + 天線）
}
