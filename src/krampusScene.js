// 😈 Admin Abuse 尾嘅短片（Issue #33，小朋友 2026-12-06）
// 「at the end of admin abuse there will be a cutscene the scientist after getting defeated is now building snowy creatures
//   and he made a new villian... the Krampus」
// 場景：好遠嘅一間結冰秘密實驗室（KRAMPUS_LAB，x 3300，冇人行到）：
//   🧪 Mutated Scientist Poacher（labBoss.js 個 rig）喺工作枱前面整雪怪（紅眼雪人一排排）→ 中間大玻璃艙閃電 → 😈 KRAMPUS 升起
// 用法：createKrampusScene({ scene, camera, play }).play(onDone)；測試 game.krampus()
import * as THREE from 'three';
import { buildScientist } from './labBoss.js';
import { buildKrampusModel } from './krampusModel.js';
import { playMovie, once, shake as movieShake } from './movie.js';

export const KRAMPUS_LAB = { x: 3300, z: 0 };
const PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(KRAMPUS_LAB.x + x, y, KRAMPUS_LAB.z + z);
const std = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...extra });
const glow = (c, k = 1.6) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.3 });
function mesh(parent, geo, m, x, y, z) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}

export function createKrampusScene({ scene, camera, play = () => {} }) {
  let built = null;
  function build() {
    const g = new THREE.Group();
    g.position.set(KRAMPUS_LAB.x, 0, KRAMPUS_LAB.z);
    g.visible = false;
    scene.add(g);
    // 地板 + 冰牆 + 天花
    const floor = mesh(g, new THREE.CircleGeometry(40, 48), std(0x1b2632, { metalness: 0.5, roughness: 0.35 }), 0, 0.02, 0);
    floor.rotation.x = -PI / 2;
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * PI * 2;
      const w = mesh(g, new THREE.BoxGeometry(8.5, 22, 2), std(i % 2 ? 0x4f7fa8 : 0x5d90bb, { roughness: 0.25, metalness: 0.2 }), Math.cos(a) * 34, 11, Math.sin(a) * 34);
      w.rotation.y = -a + PI / 2;
    }
    const roof = mesh(g, new THREE.CircleGeometry(36, 40), std(0x0b1118), 0, 22, 0);
    roof.rotation.x = PI / 2;
    // 綠色藥水缸（兩邊）
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        mesh(g, new THREE.CylinderGeometry(1.4, 1.4, 6, 20), new THREE.MeshStandardMaterial({ color: 0x76ff03, emissive: 0x33691e, emissiveIntensity: 0.8, transparent: true, opacity: 0.55 }), s * (20 + k * 3), 3, -10 + k * 7);
        mesh(g, new THREE.CylinderGeometry(1.6, 1.6, 0.5, 20), std(0x37474f, { metalness: 0.8 }), s * (20 + k * 3), 6.2, -10 + k * 7);
      }
    }
    // 工作枱 + 一排排整緊嘅雪怪（紅眼雪人）
    const snowM = std(0xf4f9ff, { roughness: 0.9 });
    const eyeM = glow(0xff1744, 2.2);
    const bots = [];
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 4; i++) {
        const x = -12 + i * 8;
        const z = 10 + row * 7;
        mesh(g, new THREE.BoxGeometry(5, 1.2, 2.6), std(0x455a64, { metalness: 0.6 }), x, 0.6, z);
        const sn = new THREE.Group();
        sn.position.set(x, 1.2, z);
        g.add(sn);
        mesh(sn, new THREE.SphereGeometry(0.75, 14, 10), snowM, 0, 0.7, 0);
        mesh(sn, new THREE.SphereGeometry(0.52, 14, 10), snowM, 0, 1.75, 0);
        for (const s of [-1, 1]) mesh(sn, new THREE.SphereGeometry(0.08, 8, 6), eyeM, s * 0.17, 1.85, -0.45);
        // 有啲未整完：冇頭 + 機械手臂
        if ((i + row) % 3 === 1) sn.children[1].visible = false;
        const arm = mesh(g, new THREE.BoxGeometry(0.25, 3, 0.25), std(0xffc107, { metalness: 0.6 }), x + 1.8, 2.6, z);
        arm.rotation.z = 0.5;
        bots.push({ sn, arm, p: i + row * 4 });
      }
    }
    // 中間大玻璃艙（Krampus 喺入面）
    const pod = new THREE.Group();
    pod.position.set(0, 0, -12);
    g.add(pod);
    mesh(pod, new THREE.CylinderGeometry(5.2, 5.6, 1.2, 32), std(0x263238, { metalness: 0.8 }), 0, 0.6, 0);
    mesh(pod, new THREE.CylinderGeometry(5.2, 5.6, 1.2, 32), std(0x263238, { metalness: 0.8 }), 0, 13, 0);
    const glass = mesh(pod, new THREE.CylinderGeometry(4.6, 4.6, 11.4, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x80d8ff, emissive: 0x0d47a1, emissiveIntensity: 0.4, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }), 0, 7, 0);
    const podLight = new THREE.PointLight(0xff1744, 0, 40, 1.5);
    podLight.position.set(0, 8, 2);
    pod.add(podLight);
    const k = buildKrampusModel();
    k.g.scale.setScalar(1.6);
    k.g.position.set(0, 1.2, 0);
    k.g.rotation.y = PI; // 面向 +z（鏡頭）
    pod.add(k.g);
    // 閃電（幾條鋸齒線）
    const bolts = [];
    for (let i = 0; i < 5; i++) {
      const pts = [];
      for (let j = 0; j <= 8; j++) pts.push(new THREE.Vector3((Math.random() - 0.5) * 3, 13 - j * 1.5, (Math.random() - 0.5) * 3));
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xb388ff }));
      l.visible = false;
      pod.add(l);
      bolts.push(l);
    }
    // 科學家
    const sci = buildScientist();
    sci.g.position.set(-11, 0, 7); // 唔好遮住最尾 Krampus 個鏡頭
    sci.g.rotation.y = PI * 0.8;
    g.add(sci.g);
    const light = new THREE.PointLight(0x80d8ff, 80, 70, 1.4);
    light.position.set(0, 18, 4);
    g.add(light);
    built = { g, k, pod, glass, podLight, bolts, sci, bots };
  }

  function playScene(onDone) {
    if (!built) build();
    const B = built;
    B.g.visible = true;
    B.k.g.position.y = -9; // 喺艙底收埋，之後升上嚟
    B.podLight.intensity = 0;
    B.glass.material.opacity = 0.25;
    playMovie(camera, {
      length: 22,
      skipText: 'Click or press any key to skip ▶',
      shots: [
        [0, 5.5, { p: V(18, 10, 30), l: V(0, 3, 10) }, { p: V(10, 8, 26), l: V(-4, 3, 8) }],
        [5.5, 10, { p: V(-4, 6, 18), l: V(-11, 6, 7) }, { p: V(-3, 7, 17), l: V(-11, 7, 7) }],
        [10, 15, { p: V(0, 7, 20), l: V(0, 8, -12) }, { p: V(0, 8, 14), l: V(0, 8, -12) }],
        [15, 22, { p: V(0, 6, 8), l: V(0, 11, -12) }, { p: V(0, 5, 5), l: V(0, 12, -12) }],
      ],
      captions: [
        [0.3, '🧪 Meanwhile... the Mutated Scientist Poacher is BACK in a secret frozen lab!'],
        [5.7, '"Mwahaha! My snowy creatures will be UNSTOPPABLE!"'],
        [10.2, '⚡ But his greatest creation is inside the big capsule...'],
        [15.2, '😈 The new villain... KRAMPUS!!!'],
      ],
      final: { at: 19.5, html: '😈 KRAMPUS is coming...<br><small>Stay tuned, rangers! 🎄</small>', length: 2.5 },
      update(t) {
        const tt = performance.now() / 1000;
        // 科學家：手郁郁（整嘢）、笑（彈）
        const arms = B.sci.arms || [];
        arms.forEach((a, i) => (a.rotation.x = Math.sin(tt * 6 + i) * 0.4));
        B.sci.g.position.y = t > 5.5 && t < 10 ? Math.abs(Math.sin(tt * 10)) * 0.3 : 0;
        if (t > 5.6 && once('laugh')) play('spooky');
        B.bots.forEach((b) => (b.arm.rotation.z = 0.5 + Math.sin(tt * 4 + b.p) * 0.3));
        // 閃電 + 艙發紅光
        if (t > 10) {
          B.bolts.forEach((l) => (l.visible = Math.random() < 0.4));
          B.podLight.intensity = 30 + Math.random() * 40;
          if (once('zap')) play('thunder');
          if (Math.random() < 0.05) movieShake(0.3);
        }
        // Krampus 升起
        if (t > 12) {
          const r = Math.min(1, (t - 12) / 4);
          B.k.g.position.y = -9 + (1.2 + 9) * (r * r * (3 - 2 * r));
          B.k.animate(tt);
        }
        if (t > 15.2 && once('roar')) {
          play('roar');
          movieShake(1.2);
          B.k.eyeM.emissiveIntensity = 5;
        }
        if (t > 16) B.glass.material.opacity = Math.max(0, 0.25 - (t - 16) * 0.2); // 玻璃消失
      },
      onDone: () => {
        B.g.visible = false;
        B.bolts.forEach((l) => (l.visible = false));
        onDone?.();
      },
    });
  }
  return { play: playScene };
}
