// 🤖 Robot Krampus（Mecha-Krampus，12-20 Admin Abuse 故事，Issue #41：「krampus is now a robot helping the frost dragon」）
// 原創設計：鐵甲身、金屬彎角、發光紅色眼罩、兩隻手係鐵鏈鞭、噴射靴；身上 4 粒 ⚡ 能量核心（胸口、背脊、兩邊膊頭）
// 面向 +z、腳喺 y = 0，大約 6 單位高
// fx(t, { moving, fly, heat, whip: [L, R] 0..1, broken }) 每格叫
// setCore(i, 'ok' | 'hot' | 'target' | 'broken')
import * as THREE from 'three';

const PI = Math.PI;
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.75, flatShading: true, ...o });

export function buildRobotKrampus() {
  const STEEL = std(0x4a5160);
  const DARK = std(0x23262e, { roughness: 0.5 });
  const RED = std(0x9b1b1b, { emissive: 0x4a0000, emissiveIntensity: 0.6, metalness: 0.55 });
  const HORN = std(0x4e3a2c, { metalness: 0.65, roughness: 0.42 });
  const TIP = std(0xc62828, { emissive: 0xff1744, emissiveIntensity: 1.2 });
  const VISOR = new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff1744, emissiveIntensity: 3.2, roughness: 0.2 });
  const CHAIN = std(0x8a8f99, { metalness: 0.9, roughness: 0.3 });
  const FLAME = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const FLAME_IN = new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });

  const g = new THREE.Group();
  const add = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const piv = (parent, x, y, z) => {
    const o = new THREE.Group();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const C = (rt, rb, h, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s);

  // ---------- 腳 + 噴射靴 ----------
  const legs = [];
  const flames = [];
  for (const s of [-1, 1]) {
    const hip = piv(g, s * 0.55, 2.15, 0);
    add(hip, B(0.6, 1.05, 0.7), STEEL, 0, -0.5, 0);
    add(hip, B(0.66, 0.28, 0.76), DARK, 0, -0.08, 0);
    const knee = piv(hip, 0, -1.05, 0);
    add(knee, B(0.7, 0.32, 0.8), RED, 0, 0, 0.05); // 膝甲
    add(knee, B(0.62, 0.8, 0.7), STEEL, 0, -0.45, 0);
    add(knee, C(0.42, 0.52, 0.5, 10), DARK, 0, -0.95, 0.05); // 噴射靴
    add(knee, B(0.7, 0.18, 0.95), STEEL, 0, -1.05, 0.15);
    const fl = piv(knee, 0, -1.2, 0.05);
    const f1 = add(fl, new THREE.ConeGeometry(0.4, 1.6, 10, 1, true), FLAME, 0, -0.8, 0, PI, 0, 0);
    const f2 = add(fl, new THREE.ConeGeometry(0.2, 1.0, 8, 1, true), FLAME_IN, 0, -0.5, 0, PI, 0, 0);
    f1.castShadow = f2.castShadow = false;
    fl.visible = false;
    flames.push(fl);
    legs.push({ hip, knee });
  }

  // ---------- 身 ----------
  const torso = piv(g, 0, 2.35, 0);
  add(torso, B(1.7, 0.6, 1.05), DARK, 0, 0.05, 0); // 腰
  add(torso, B(2.3, 1.55, 1.35), STEEL, 0, 1.05, 0); // 胸
  add(torso, B(1.9, 0.5, 1.42), RED, 0, 1.55, 0.02); // 胸口紅帶
  add(torso, B(1.2, 0.9, 0.2), DARK, 0, 0.95, 0.72); // 胸口核心座
  add(torso, B(1.5, 1.2, 0.5), DARK, 0, 1.0, -0.85); // 背囊
  for (const s of [-1, 1]) {
    add(torso, C(0.16, 0.2, 0.9, 8), STEEL, s * 0.5, 1.55, -1.0, 0.3, 0, 0); // 排氣管
    add(torso, C(0.12, 0.12, 0.14, 8), RED, s * 0.5, 2.0, -1.12, 0.3, 0, 0);
  }
  // 鐵毛領（一圈尖甲）
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * PI - PI / 2;
    add(torso, new THREE.ConeGeometry(0.16, 0.6, 5), DARK, Math.sin(a) * 0.95, 1.95, Math.cos(a) * 0.5 - 0.1, -0.5 * Math.cos(a), 0, -0.5 * Math.sin(a));
  }

  // ---------- ⚡ 4 粒核心 ----------
  const cores = [];
  const ringG = new THREE.TorusGeometry(0.42, 0.08, 8, 20);
  function core(parent, x, y, z, rx, ry) {
    const mat = new THREE.MeshStandardMaterial({ color: 0x80f0ff, emissive: 0x30d8ff, emissiveIntensity: 2.4, roughness: 0.15, metalness: 0.2 });
    const o = piv(parent, x, y, z);
    o.rotation.set(rx, ry, 0);
    const ball = add(o, new THREE.SphereGeometry(0.3, 14, 10), mat, 0, 0, 0);
    add(o, ringG, STEEL, 0, 0, 0);
    // 💨 冒煙（爛咗）
    const smoke = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 5), new THREE.MeshBasicMaterial({ color: 0x444444, transparent: true, opacity: 0.5, depthWrite: false }));
    smoke.visible = false;
    o.add(smoke);
    cores.push({ o, ball, mat, smoke, state: 'ok' });
  }
  core(torso, 0, 0.95, 0.84, 0, 0); // 胸口
  core(torso, 0, 1.05, -1.12, 0, PI); // 背脊

  // ---------- 手 + 鐵鏈鞭 ----------
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = piv(torso, s * 1.38, 1.45, 0);
    const pad = piv(sh, 0, 0.25, 0);
    add(pad, B(0.95, 0.45, 1.05), RED, 0, 0, 0, 0, 0, s * -0.25);
    for (let k = 0; k < 3; k++) add(pad, new THREE.ConeGeometry(0.12, 0.5, 5), DARK, s * (0.1 + k * 0.15), 0.35, -0.3 + k * 0.3, 0, 0, s * -0.4);
    core(pad, s * 0.15, 0.32, 0, -PI / 2 + 0.0, 0); // 膊頭核心（向上）
    add(sh, C(0.26, 0.24, 0.9, 8), STEEL, 0, -0.45, 0);
    const elbow = piv(sh, 0, -0.95, 0);
    add(elbow, B(0.52, 0.95, 0.55), DARK, 0, -0.45, 0);
    add(elbow, B(0.58, 0.25, 0.6), RED, 0, -0.1, 0);
    const hand = piv(elbow, 0, -1.0, 0);
    for (let k = 0; k < 3; k++) add(hand, new THREE.ConeGeometry(0.08, 0.38, 4), STEEL, (k - 1) * 0.16, -0.18, 0.12, 0.3, 0, 0); // 爪
    sh.rotation.z = s * 0.12;
    arms.push({ sh, elbow, hand, s });
  }

  // ---------- 頭 ----------
  const head = piv(torso, 0, 2.15, 0.12);
  add(head, B(1.0, 0.85, 0.95), STEEL, 0, 0.3, 0);
  add(head, B(1.06, 0.26, 0.6), DARK, 0, 0.72, -0.1); // 頭頂甲
  const visor = add(head, B(0.86, 0.17, 0.06), VISOR, 0, 0.38, 0.49); // 🔴 眼罩
  add(head, B(0.9, 0.3, 0.12), DARK, 0, 0.06, 0.47); // 下巴甲
  for (let k = 0; k < 5; k++) add(head, B(0.08, 0.12, 0.06), CHAIN, -0.3 + k * 0.15, -0.05, 0.53); // 鐵牙
  add(head, B(0.14, 0.5, 0.1), RED, 0, 0.62, 0.48); // 額頭紅條
  // 金屬彎角：每隻 5 節，向外 → 向上 → 向後
  for (const s of [-1, 1]) {
    let p = piv(head, s * 0.45, 0.72, -0.05);
    p.rotation.set(-0.25, 0, s * -1.05);
    for (let k = 0; k < 5; k++) {
      const r0 = 0.17 - k * 0.028;
      const len = 0.42;
      add(p, C(r0 * 0.8, r0, len, 7), k === 4 ? TIP : HORN, 0, len / 2, 0);
      const n = piv(p, 0, len, 0);
      n.rotation.set(-0.28, 0, s * 0.36);
      p = n;
    }
    add(p, new THREE.ConeGeometry(0.05, 0.3, 6), TIP, 0, 0.15, 0);
  }
  // 眼罩光（細細盞，令周圍紅紅地）
  const visorGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  visorGlow.position.set(0, 0.38, 0.53);
  head.add(visorGlow);

  // 鐵鏈（掛喺 g 度，每格由隻手計返位置）
  const LINKS = 16;
  const linkG = new THREE.TorusGeometry(0.16, 0.05, 6, 10);
  const chains = arms.map(() => {
    const grp = new THREE.Group();
    g.add(grp);
    const links = [];
    for (let i = 0; i < LINKS; i++) {
      const m = new THREE.Mesh(linkG, CHAIN);
      m.castShadow = true;
      grp.add(m);
      links.push(m);
    }
    // 鏈尾：尖刺錘
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 0), RED);
    ball.castShadow = true;
    grp.add(ball);
    return { grp, links, ball };
  });

  const tmp = new THREE.Vector3();
  const C_OK = new THREE.Color(0x30d8ff);
  const C_HOT = new THREE.Color(0xff6d00);
  const C_TGT = new THREE.Color(0xffe0a0);
  function setCore(i, st) {
    const c = cores[i];
    if (!c) return;
    c.state = st;
    c.smoke.visible = st === 'broken';
    if (st === 'broken') {
      c.mat.color.set(0x333333);
      c.mat.emissive.set(0x000000);
      c.mat.emissiveIntensity = 0;
    } else {
      c.mat.color.set(st === 'ok' ? 0x80f0ff : 0xffb070);
      c.mat.emissive.copy(st === 'ok' ? C_OK : st === 'hot' ? C_HOT : C_TGT);
    }
  }

  // 每格
  function fx(t, { moving = 0, fly = 0, heat = 0, whip = [0, 0], broken = 0, armUp = [0, 0] } = {}) {
    // 行路／飛
    const sw = Math.sin(t * 7) * 0.5 * moving * (1 - fly);
    legs[0].hip.rotation.x = sw - fly * 0.35;
    legs[1].hip.rotation.x = -sw - fly * 0.2;
    legs[0].knee.rotation.x = Math.max(0, -sw) * 0.6 + fly * 0.5;
    legs[1].knee.rotation.x = Math.max(0, sw) * 0.6 + fly * 0.4;
    flames.forEach((f, i) => {
      f.visible = fly > 0.05;
      f.scale.set(1, (0.6 + fly * 0.6) * (0.85 + 0.25 * Math.sin(t * 40 + i * 2)), 1);
    });
    // 過熱：跪低、垂頭、核心閃
    torso.rotation.x = heat * 0.45 + broken * 0.6;
    torso.position.y = 2.35 - heat * 0.55 - broken * 0.8;
    head.rotation.x = heat * 0.35 + broken * 0.4;
    head.rotation.y = Math.sin(t * 0.7) * 0.2 * (1 - heat);
    VISOR.emissiveIntensity = (3.2 + Math.sin(t * 5) * 0.5) * (1 - heat * 0.6) * (1 - broken * 0.95);
    visorGlow.material.opacity = 0.35 * (1 - heat * 0.6) * (1 - broken);
    for (const c of cores) {
      if (c.state === 'hot') c.mat.emissiveIntensity = 2 + Math.sin(t * 9) * 1.2;
      else if (c.state === 'target') {
        c.mat.emissiveIntensity = 3.5 + Math.sin(t * 14) * 1.6;
        c.ball.scale.setScalar(1.15 + Math.sin(t * 14) * 0.12);
      } else if (c.state === 'ok') {
        c.mat.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.4;
        c.ball.scale.setScalar(1);
      }
      if (c.state === 'broken') {
        c.ball.scale.setScalar(0.8);
        const k = (t * 0.8) % 1;
        c.smoke.position.set(0, 0.2 + k * 1.2, 0);
        c.smoke.scale.setScalar(0.6 + k * 1.6);
        c.smoke.material.opacity = 0.5 * (1 - k);
      }
    }
    // 手
    arms.forEach((a, i) => {
      const w = whip[i] || 0;
      const up = armUp[i] || 0;
      a.sh.rotation.x = -0.15 + Math.sin(t * 1.3 + i) * 0.08 - w * 1.6 - up * 2.6 + heat * 0.6;
      a.elbow.rotation.x = -0.35 - w * 0.2 + heat * 0.3;
      a.sh.rotation.z = a.s * (0.12 + heat * 0.25);
    });
    // 鐵鏈
    g.updateMatrixWorld(true);
    chains.forEach((ch, i) => {
      const a = arms[i];
      a.hand.getWorldPosition(tmp);
      g.worldToLocal(tmp);
      const w = whip[i] || 0;
      const L = 2.6 + w * 12; // 甩出去最長 ~14.6
      const n = ch.links.length;
      for (let k = 0; k <= n; k++) {
        const u = k / n;
        // 平時：吊低 + 擺；甩：沿 +z 拉直
        const hx = Math.sin(t * 1.8 + i * 2 + u * 2) * 0.25 * u;
        const hang = { x: tmp.x + hx, y: tmp.y - u * L * (1 - w), z: tmp.z + Math.sin(t * 1.4 + i) * 0.2 * u };
        const lash = { x: tmp.x + a.s * u * 0.6, y: Math.max(0.4, tmp.y - u * (tmp.y - 0.6)), z: tmp.z + u * L };
        const x = hang.x + (lash.x - hang.x) * w;
        const y = Math.max(0.15, hang.y + (lash.y - hang.y) * w);
        const z = hang.z + (lash.z - hang.z) * w;
        const m = k < n ? ch.links[k] : ch.ball;
        m.position.set(x, y, z);
        if (k < n) m.rotation.set(w * PI / 2, (k % 2) * PI / 2, 0);
      }
    });
  }
  fx(0);
  return { g, torso, head, visor, cores, arms, legs, chains, flames, setCore, fx };
}
