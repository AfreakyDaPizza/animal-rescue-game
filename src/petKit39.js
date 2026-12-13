// 🐾 Issue #39（2026-12-13）：冬天／聖誕寵物（第 B 組）共用小工具
// - liveEyes()：同 modelKit 嘅 cuteEyes() 一樣嘅參數，但係起「識眨眼」嘅立體大眼（animals20v3 嘅 eye()：眼白 + 眼珠 + 兩粒反光）
//   回傳兩個轉軸（eyeL／eyeR），animate 入面叫 blink(eyes, t, off)
// - sig(info)：簽名動作進度 0 → 1 → 0（petAnim.js specialK）；sp(info)：原始進度 0–1（唔係簽名動作 = -1）
// - jumpK(info)：跳緊幾多（0–1），睇 petAnim 俾嘅 info（'jump'／'air'）
// - puffs()：簽名動作噴氣／噴火／噴冰（幾粒發光波波，由嘴度向前飛出去再散）
import * as THREE from 'three';
import { pivot } from './modelKit.js';
import { eye, blinkAt } from './animals20v3.js';
import { specialK, specialP } from './petAnim.js';

const PI = Math.PI;
export const sig = (info, a = 0.15) => specialK(info, a);
export const sp = (info) => specialP(info);
export const jumpK = (s) => {
  if (!s || typeof s !== 'object') return s === 'jump' || s === 'air' ? 1 : 0;
  if (s.jumpK >= 0) return Math.sin(Math.min(1, s.jumpK) * PI);
  return s.state === 'air' ? 1 : 0;
};
export const happyK = (s) => (s && s.happyK >= 0 ? Math.sin(s.happyK * PI) : 0);
export const arc = (p) => (p <= 0 || p >= 1 ? 0 : 4 * p * (1 - p));
export const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
// 一段時間入面 0 → 1 → 0（k 喺 a–b 之間）
export const bump = (k, a, b) => (k <= a || k >= b ? 0 : Math.sin(((k - a) / (b - a)) * PI));

const nm = (o, n) => ((o.name = n), o);
// cuteEyes(head, dx, y, z, size, { iris }) 嘅立體版：z = 面嘅表面
export function liveEyes(head, dx, y, z, size = 0.12, { iris = 0x3b2a20, turn = 0.2, lash = null, white = 0xffffff, scale = 1 } = {}) {
  const r = size * 0.56 * scale;
  return [-1, 1].map((s, i) => {
    const e = nm(eye(head, s * dx, y, z - r * 0.32, r, { iris, turn, lash, white }), i ? 'eyeR' : 'eyeL');
    e.userData.anim = true; // santaPets／yuleLeviathanRex 嘅 bake 唔好跨過（要眨眼）
    return e;
  });
}
export function blink(eyes, t, off = 0) {
  const b = blinkAt(t, off);
  for (const e of eyes) e.scale.y = b;
}

// 噴氣：n 粒波波（Additive），pivot 喺嘴前面、向 -z 噴；k = 0–1 力度；t = 時間
const puffGeo = new THREE.SphereGeometry(1, 10, 8);
export function puffs(parent, x, y, z, { color = 0xb3e5fc, n = 6, size = 0.12, reach = 1.4, spread = 0.25, name = 'breath' } = {}) {
  const p = nm(pivot(parent, x, y, z), name);
  p.userData.anim = true;
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
  const balls = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(puffGeo, mat);
    m.castShadow = false;
    m.visible = false;
    m.userData.keep = true; // 唔好俾 bake() 焊埋（會變做一大嚿）
    p.add(m);
    balls.push(m);
  }
  return (t, k) => {
    for (let i = 0; i < n; i++) {
      const m = balls[i];
      if (k <= 0.02) {
        m.visible = false;
        continue;
      }
      const u = (t * 1.6 + i / n) % 1;
      const s = size * (0.5 + u * 1.6) * k;
      m.visible = true;
      m.scale.setScalar(s);
      m.position.set(Math.sin(i * 2.4 + t) * spread * u, Math.cos(i * 1.7) * spread * 0.5 * u, -u * reach);
    }
    mat.opacity = 0.75 * k;
  };
}
