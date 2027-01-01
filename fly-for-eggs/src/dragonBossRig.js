// 🐉 龍 Boss 共用骨架（🌩️ Stormcrag Wyvern、🪙 Aurelion the Midas Dragon 用）
// buildDragonRig(o) → { g, animate(t, mode, dt), head, jaw, mouth(): 口嘅世界位置, P（動作權重）}
// g 面向 +z，腳底 y = 0；mode：'idle' | 'roar' | 'chase'（俯衝）| 'return'（拍翼飛返屋企）
// o：legs 2／4、scale（{ base, dark, spot, glow, glowColor, metal }）、belly、membrane、membraneGlow、eye、horn、spikes 'crystal'／'plate'、
//    horns 'swept'／'crown'、crystal（水晶顏色）、size（成隻放大）
// 慳 draw call：同物料嘅唔郁零件喺每個轉軸入面焊埋（kit.js mergeStatic）
import * as THREE from 'three';
import { mergeStatic } from './kit.js';

function canvasTex(draw, size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// 鱗片紋理：一排排半圓鱗 + 光點；glow = 發光紋（閃電裂紋／寶石點）
function scaleTex({ base, dark, spot }) {
  return canvasTex((x, S) => {
    x.fillStyle = base;
    x.fillRect(0, 0, S, S);
    for (let r = 0; r < 17; r++) {
      for (let c = 0; c < 17; c++) {
        x.fillStyle = (r * 7 + c * 3) % 5 ? dark : spot;
        x.beginPath();
        x.arc(c * 16 + (r % 2) * 8, r * 16, 9, 0, Math.PI);
        x.fill();
        x.strokeStyle = 'rgba(255,255,255,0.18)';
        x.lineWidth = 1.5;
        x.beginPath();
        x.arc(c * 16 + (r % 2) * 8, r * 16 - 1, 8, 0.3, Math.PI - 0.3);
        x.stroke();
      }
    }
  });
}
function glowTex(kind, color) {
  return canvasTex((x, S) => {
    x.fillStyle = '#000';
    x.fillRect(0, 0, S, S);
    x.strokeStyle = color;
    x.fillStyle = color;
    let s = 11;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    if (kind === 'lightning') {
      for (let k = 0; k < 7; k++) {
        let px = rnd() * S;
        let py = rnd() * S;
        x.lineWidth = 2 + rnd() * 2;
        x.beginPath();
        x.moveTo(px, py);
        for (let j = 0; j < 6; j++) {
          px += (rnd() - 0.5) * 60;
          py += 10 + rnd() * 30;
          x.lineTo(px, py);
        }
        x.stroke();
      }
    } else {
      // 寶石點 + 金線
      for (let k = 0; k < 14; k++) {
        x.beginPath();
        x.arc(rnd() * S, rnd() * S, 3 + rnd() * 5, 0, Math.PI * 2);
        x.fill();
      }
      x.lineWidth = 2;
      for (let k = 0; k < 5; k++) {
        x.beginPath();
        x.arc(S / 2, S / 2, 20 + k * 22, rnd() * 6, rnd() * 6 + 1.2);
        x.stroke();
      }
    }
  });
}
function membraneTex(base, vein) {
  return canvasTex((x, S) => {
    const g = x.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, base);
    g.addColorStop(1, '#000');
    x.fillStyle = base;
    x.fillRect(0, 0, S, S);
    x.globalAlpha = 0.35;
    x.fillStyle = g;
    x.fillRect(0, 0, S, S);
    x.globalAlpha = 1;
    x.strokeStyle = vein;
    x.lineWidth = 3;
    for (let k = 0; k < 9; k++) {
      x.beginPath();
      x.moveTo(0, S * 0.2);
      x.quadraticCurveTo(S * 0.4, S * (0.1 + k * 0.1), S, S * (k / 8));
      x.stroke();
    }
  });
}

const smooth = (cur, to, dt, k = 4) => cur + (to - cur) * Math.min(1, dt * k);

export function buildDragonRig(o) {
  const S = o.size || 1;
  const keep = (g) => ((g.userData.keep = true), g);
  const piv = [];
  const pivot = (parent, x, y, z) => {
    const g = keep(new THREE.Group());
    g.position.set(x, y, z);
    parent.add(g);
    piv.push(g);
    return g;
  };
  const M = {
    scale: new THREE.MeshStandardMaterial({ map: scaleTex(o.scale), emissiveMap: glowTex(o.scale.glow, o.scale.glowColor), emissive: 0xffffff, emissiveIntensity: 0.9, roughness: o.scale.metal ? 0.35 : 0.55, metalness: o.scale.metal || 0.15 }),
    belly: new THREE.MeshStandardMaterial({ color: o.belly, roughness: 0.5, metalness: (o.scale.metal || 0) * 0.6, flatShading: true }),
    horn: new THREE.MeshStandardMaterial({ color: o.horn, roughness: 0.3, metalness: 0.35, flatShading: true }),
    membrane: new THREE.MeshStandardMaterial({ map: membraneTex(o.membrane, o.membraneVein), emissive: o.membraneGlow || 0x000000, emissiveIntensity: 0.35, roughness: 0.7, side: THREE.DoubleSide }),
    eye: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: o.eye, emissiveIntensity: 3 }),
    claw: new THREE.MeshStandardMaterial({ color: 0xf2ead6, roughness: 0.4 }),
    mouth: new THREE.MeshStandardMaterial({ color: 0x140808, emissive: o.mouthGlow || 0x3a0a00, emissiveIntensity: 1 }),
    crystal: new THREE.MeshStandardMaterial({ color: o.crystal || 0xffffff, emissive: o.crystal || 0xffffff, emissiveIntensity: 1.1, roughness: 0.15, metalness: 0.1, flatShading: true }),
  };
  const mesh = (geo, m, parent, x = 0, y = 0, z = 0) => {
    const me = new THREE.Mesh(geo, m);
    me.position.set(x, y, z);
    me.castShadow = true;
    parent.add(me);
    return me;
  };
  const g = new THREE.Group();
  const root = pivot(g, 0, 0, 0); // 成隻（飛嘅時候成隻郁）
  const four = o.legs === 4;
  const H = four ? 2.3 : 2.9; // 身離地幾高
  const body = pivot(root, 0, H, 0);
  // 身：拉長嘅球 + 肚
  const torso = mesh(new THREE.SphereGeometry(1, 18, 12), M.scale, body);
  torso.scale.set(1.25, 1.1, four ? 2.2 : 1.8);
  const belly = mesh(new THREE.SphereGeometry(1, 14, 10), M.belly, body, 0, -0.35, 0.15);
  belly.scale.set(1.0, 0.85, four ? 2.0 : 1.6);
  if (!four) body.rotation.x = -0.35;
  // 背刺
  const spikeN = four ? 9 : 7;
  for (let i = 0; i < spikeN; i++) {
    const k = i / (spikeN - 1);
    const z = (four ? 1.9 : 1.5) - k * (four ? 3.8 : 3.0);
    const y = 1.0 * Math.sqrt(Math.max(0.05, 1 - ((z / (four ? 2.2 : 1.8)) ** 2)));
    if (o.spikes === 'crystal') {
      const c = mesh(new THREE.OctahedronGeometry(0.28 + (i % 2) * 0.12, 0), M.crystal, body, 0, y + 0.35, z);
      c.scale.y = 2.4;
    } else {
      const c = mesh(new THREE.ConeGeometry(0.28, 0.9 - k * 0.3, 4), M.horn, body, 0, y + 0.3, z);
      c.rotation.x = -0.5;
    }
  }
  // 頸
  const neckSegs = [];
  let par = body;
  let nz = four ? 1.9 : 1.5;
  for (let i = 0; i < 4; i++) {
    const s = pivot(par, 0, i ? 0.35 : 0.45, i ? 0.42 : nz);
    const n = mesh(new THREE.SphereGeometry(0.62 - i * 0.06, 12, 8), M.scale, s, 0, 0.1, 0.2);
    n.scale.set(1, 1, 1.25);
    const nb = mesh(new THREE.SphereGeometry(0.46 - i * 0.05, 10, 6), M.belly, s, 0, -0.18, 0.28);
    nb.scale.set(1, 0.7, 1.1);
    if (o.spikes === 'crystal') mesh(new THREE.OctahedronGeometry(0.18, 0), M.crystal, s, 0, 0.7, 0.1).scale.y = 2;
    else mesh(new THREE.ConeGeometry(0.16, 0.5, 4), M.horn, s, 0, 0.7, 0.1).rotation.x = -0.6;
    neckSegs.push(s);
    par = s;
  }
  // 頭
  const head = pivot(par, 0, 0.35, 0.55);
  const skull = mesh(new THREE.BoxGeometry(1.2, 0.9, 1.2), M.scale, head, 0, 0.1, 0.2);
  skull.geometry.translate(0, 0, 0);
  const snout = mesh(new THREE.BoxGeometry(0.9, 0.55, 1.1), M.scale, head, 0, 0.05, 1.2);
  snout.rotation.x = 0.06;
  mesh(new THREE.BoxGeometry(1.3, 0.18, 0.5), M.horn, head, 0, 0.6, 0.55); // 眉
  for (const sd of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(0.13, 8, 6), M.eye, head, sd * 0.48, 0.35, 0.75);
    e.scale.set(1, 0.6, 0.6);
    mesh(new THREE.BoxGeometry(0.08, 0.08, 0.05), M.mouth, head, sd * 0.2, 0.3, 1.76); // 鼻孔
    if (o.horns === 'crown') {
      for (let k = 0; k < 3; k++) {
        const h = mesh(new THREE.ConeGeometry(0.13, 1.1 - k * 0.2, 5), M.horn, head, sd * (0.25 + k * 0.2), 0.75, -0.15 - k * 0.15);
        h.rotation.set(-0.9, 0, sd * (-0.2 - k * 0.2));
      }
    } else {
      const h = mesh(new THREE.ConeGeometry(0.17, 1.6, 6), M.horn, head, sd * 0.38, 0.75, -0.35);
      h.rotation.set(-1.15, 0, sd * -0.25);
      const h2 = mesh(new THREE.ConeGeometry(0.1, 0.7, 5), M.horn, head, sd * 0.62, 0.2, -0.1);
      h2.rotation.set(-1.2, 0, sd * -0.9);
    }
    // 頰刺
    const cf = mesh(new THREE.ConeGeometry(0.12, 0.6, 4), M.horn, head, sd * 0.62, -0.05, 0.1);
    cf.rotation.set(-1.4, 0, sd * -1.0);
  }
  for (let k = 0; k < 5; k++) mesh(new THREE.ConeGeometry(0.05, 0.2, 4), M.claw, head, -0.32 + k * 0.16, -0.27, 1.55).rotation.x = Math.PI;
  const jaw = pivot(head, 0, -0.25, 0.35);
  mesh(new THREE.BoxGeometry(0.85, 0.24, 1.35), M.belly, jaw, 0, -0.1, 0.65);
  mesh(new THREE.BoxGeometry(0.7, 0.05, 1.1), M.mouth, jaw, 0, 0.03, 0.6);
  for (let k = 0; k < 4; k++) mesh(new THREE.ConeGeometry(0.05, 0.18, 4), M.claw, jaw, -0.27 + k * 0.18, 0.08, 1.2);
  if (o.crown) o.crown(head, M);
  // 腳
  const legs = [];
  const legSpots = four ? [[-0.95, 1.2], [0.95, 1.2], [-0.95, -1.3], [0.95, -1.3]] : [[-0.85, -0.5], [0.85, -0.5]];
  for (const [x, z] of legSpots) {
    const L = pivot(root, x, H - 0.2, z);
    const up = mesh(new THREE.CylinderGeometry(0.42, 0.32, H * 0.6, 10), M.scale, L, 0, -H * 0.28, 0);
    up.rotation.x = 0.2;
    const knee = pivot(L, 0, -H * 0.55, 0.15);
    mesh(new THREE.CylinderGeometry(0.28, 0.22, H * 0.48, 8), M.scale, knee, 0, -H * 0.2, -0.05).rotation.x = -0.25;
    const foot = mesh(new THREE.BoxGeometry(0.6, 0.22, 0.8), M.scale, knee, 0, -H * 0.42, 0.12);
    foot.castShadow = true;
    for (const cx of [-0.2, 0, 0.2]) mesh(new THREE.ConeGeometry(0.07, 0.3, 4), M.claw, knee, cx, -H * 0.43, 0.6).rotation.x = Math.PI / 2;
    L.userData.side = Math.sign(x);
    L.userData.front = z > 0;
    legs.push({ L, knee });
  }
  // 翼（兩節：肩 → 腕）
  const wings = [];
  const span = (four ? 4.6 : 5.6) * (o.wingMul || 1);
  for (const sd of [-1, 1]) {
    const wr = pivot(body, sd * 0.9, 0.75, four ? 0.9 : 0.5);
    const arm = mesh(new THREE.CylinderGeometry(0.12, 0.16, span * 0.45, 8), M.horn, wr, sd * span * 0.22, 0, 0);
    arm.rotation.z = Math.PI / 2;
    const wrist = pivot(wr, sd * span * 0.45, 0, 0);
    mesh(new THREE.SphereGeometry(0.17, 8, 6), M.horn, wrist);
    mesh(new THREE.ConeGeometry(0.08, 0.5, 4), M.claw, wrist, 0, 0.2, 0.15).rotation.x = -0.6;
    // 內翼膜（肩 → 腕 → 身）
    const inner = new THREE.Shape();
    inner.moveTo(0, 0);
    inner.lineTo(span * 0.45, 0);
    inner.lineTo(span * 0.42, -span * 0.35);
    inner.quadraticCurveTo(span * 0.2, -span * 0.2, 0, -span * 0.38);
    const ig = new THREE.ShapeGeometry(inner, 6);
    ig.rotateX(Math.PI / 2); // 形狀 y → 世界 +z（向前）；負數 = 向後
    ig.scale(sd, 1, 1);
    mesh(ig, M.membrane, wr);
    // 外翼膜（腕 → 指）
    const fingers = [[0.55, 0.15], [0.62, -0.18], [0.45, -0.45], [0.22, -0.52]];
    const outer = new THREE.Shape();
    outer.moveTo(0, 0);
    fingers.forEach(([fx, fz], k) => {
      if (k) {
        const [px, pz] = fingers[k - 1];
        outer.quadraticCurveTo(((px + fx) / 2) * span * 0.75, ((pz + fz) / 2) * span * 0.75, fx * span, fz * span);
      } else outer.lineTo(fx * span, fz * span);
    });
    outer.lineTo(-0.03 * span, -0.36 * span);
    outer.lineTo(0, 0);
    const og = new THREE.ShapeGeometry(outer, 6);
    og.rotateX(Math.PI / 2);
    og.scale(sd, 1, 1);
    mesh(og, M.membrane, wrist);
    for (const [fx, fz] of fingers) {
      const dir = new THREE.Vector3(sd * fx, 0, fz);
      const l = dir.length() * span;
      const f = mesh(new THREE.CylinderGeometry(0.04, 0.08, l, 5), M.horn, wrist, (sd * fx * span) / 2, 0.03, (fz * span) / 2);
      f.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }
    wings.push({ root: wr, wrist, side: sd });
  }
  // 尾
  const tail = [];
  par = body;
  const tN = 7;
  for (let i = 0; i < tN; i++) {
    const s = pivot(par, 0, i ? 0 : 0.1, i ? -0.7 : (four ? -2.0 : -1.6));
    const r = 0.55 * (1 - i / tN) + 0.08;
    const tg = mesh(new THREE.CylinderGeometry(r * 0.85, r, 0.8, 10), M.scale, s, 0, 0, -0.35);
    tg.rotation.x = Math.PI / 2;
    if (i % 2 === 0) {
      if (o.spikes === 'crystal') mesh(new THREE.OctahedronGeometry(0.14 + r * 0.2, 0), M.crystal, s, 0, r + 0.1, -0.3).scale.y = 2;
      else mesh(new THREE.ConeGeometry(0.12, 0.45, 4), M.horn, s, 0, r + 0.1, -0.3).rotation.x = -0.6;
    }
    tail.push(s);
    par = s;
  }
  if (o.tailTip) o.tailTip(par, M);
  else {
    const tip = mesh(new THREE.OctahedronGeometry(0.45, 0), o.spikes === 'crystal' ? M.crystal : M.horn, par, 0, 0, -0.9);
    tip.scale.set(1.2, 0.3, 1.6);
  }
  // 焊
  mergeStatic(g);
  for (const p of piv) mergeStatic(p);
  g.scale.setScalar(S);

  const P = { roar: 0, dive: 0, fly: 0, idle: 1 };
  const mouthLocal = new THREE.Vector3(0, -0.1, 1.9);
  const mouthWorld = new THREE.Vector3();
  function animate(t, mode = 'idle', dt = 1 / 60) {
    P.roar = smooth(P.roar, mode === 'roar' ? 1 : 0, dt, 6);
    P.dive = smooth(P.dive, mode === 'chase' ? 1 : 0, dt, 4);
    P.fly = smooth(P.fly, mode === 'return' ? 1 : 0, dt, 4);
    const idle = Math.max(0, 1 - P.roar - P.dive - P.fly);
    P.idle = idle;
    const breathe = Math.sin(t * 1.6);
    const flapSpeed = 5 + P.fly * 2 + P.roar * 3;
    const flap = Math.sin(t * flapSpeed);
    root.position.y = (P.fly + P.dive) * (1.2 + Math.sin(t * flapSpeed) * 0.25);
    body.rotation.x = (four ? 0 : -0.35) * (1 - P.dive) + P.dive * 0.55 - P.roar * 0.25;
    body.scale.set(1 + breathe * 0.015 * idle, 1 + breathe * 0.025 * idle, 1);
    for (const { L, knee } of legs) {
      const ph = (L.userData.side > 0) !== L.userData.front ? 0 : Math.PI;
      L.rotation.x = Math.sin(t * 1.1 + ph) * 0.04 * idle - (P.fly + P.dive) * (L.userData.front ? 0.9 : -0.5) - P.roar * (L.userData.front ? 0.35 : 0);
      knee.rotation.x = (P.fly + P.dive) * 0.9;
    }
    neckSegs.forEach((s, i) => {
      s.rotation.x = (0.12 - i * 0.1) * idle - 0.3 * P.roar + 0.2 * P.dive + Math.sin(t * 1.3 - i * 0.6) * 0.05;
      s.rotation.y = Math.sin(t * 0.45 - i * 0.4) * 0.16 * idle;
    });
    head.rotation.x = 0.2 * idle - 0.5 * P.roar + 0.35 * P.dive;
    jaw.rotation.x = P.roar * (0.65 + Math.sin(t * 30) * 0.05) + Math.max(0, Math.sin(t * 0.7)) * 0.1 * idle + P.dive * 0.3;
    for (const w of wings) {
      const s = w.side;
      const fold = idle;
      w.root.rotation.set(-0.1 * fold, s * (0.9 * fold + 0.25 * P.roar + 1.1 * P.dive + 0.05 * P.fly), s * (0.5 * fold + 0.55 * P.roar + 0.12 * P.dive + flap * 0.7 * P.fly + breathe * 0.05 * fold + Math.sin(t * 9) * 0.08 * P.roar));
      w.wrist.rotation.set(0, s * (1.3 * fold + 0.5 * P.dive + flap * 0.25 * P.fly), s * (-0.55 * fold - 0.15 * P.dive - 0.2 * P.roar));
    }
    tail.forEach((s, i) => {
      s.rotation.y = Math.sin(t * 1.3 - i * 0.6) * (0.16 * idle + 0.08 * P.fly + 0.12 * P.roar);
      s.rotation.x = (four ? 0.06 : 0.12) * idle + i * 0.015 - P.dive * 0.1;
    });
    M.scale.emissiveIntensity = 0.7 + Math.sin(t * 1.7) * 0.25 + P.roar * 1.4 + P.dive * 0.4;
    M.eye.emissiveIntensity = 2.6 + Math.sin(t * 3) * 0.4 + (P.roar + P.dive) * 2.4;
    M.membrane.emissiveIntensity = 0.3 + Math.sin(t * 2.2) * 0.1 + P.roar * 0.6;
    if (o.spikes === 'crystal') M.crystal.emissiveIntensity = 1 + Math.sin(t * 2) * 0.3 + P.roar * 1.2;
  }
  function mouth(into) {
    head.updateWorldMatrix(true, false);
    mouthWorld.copy(mouthLocal).applyMatrix4(head.matrixWorld);
    return into ? into.worldToLocal(mouthWorld) : mouthWorld;
  }
  animate(0, 'idle', 0);
  return { g, root, body, head, jaw, wings, tail, legs, animate, mouth, P, H: (four ? 5.5 : 6.2) * S, M };
}
