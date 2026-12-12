// 🔨 SACRIFICE ANVIL 打出嚟嘅 Gear（小朋友 Issue #38：「SACRUFICE PETS TO MAKE BATS AND GEARS THAT SLAP ANIMALS FLING ANIMALS」）
//   🏏 Frost Slap Bat／🏏 Rune Bonk Bat：野生動物隔籬撳 E = 摑一下 → 隻動物彈去 Hub 方向 + 暈（頭頂轉星星），
//      之後借佢：Boss 暈咗，俾多啲秒先追（SLAP.bossHeadStart）；Rune Bonk Bat 仲可以摑追緊你嘅 Boss（stunBoss）
//   🧤 Frost Fling Glove：用返 main.js 嘅 plasmaSmash（createPlasmaFling）一嘢飛返 Hub = 救咗
// 呢個檔：
//   SACRIFICE_GEAR_STYLES／SACRIFICE_GEAR_MOTIFS：圖示 + 手上 3D（gearArt.js 加入）
//   createSlap(scene) → { slap(w, kind, isWalkable), update(dt, time), headStart(w) }：摑嘢動畫 + 星星
// ⚠️ 唔可以 import gearArt.js（佢 import 呢度）
// 數值：src/data/runeForge.js（SLAP、SACRIFICE_RECIPES）

import * as THREE from 'three';
import { SLAP } from './data/runeForge.js';

const PI = Math.PI;
const TAU = PI * 2;

// ---------- 3D（手上）----------
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
const glow = (color, k = 2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3, flatShading: true });
function box(parent, w, h, d, mat, x = 0, y = 0, z = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.z = rz;
  parent.add(m);
  return m;
}

// 🏏 球棒：木柄 + 冰包住嘅大頭；rune = 石頭頭 + 發光符文帶
function buildBatModel(rune) {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  g.add(spin);
  const grip = std(0x3e2723, { roughness: 0.9 });
  const wood = std(rune ? 0x6d4c41 : 0x8d6e63, { roughness: 0.8 });
  // 柄（下）→ 頭（上），沿 y
  box(spin, 0.07, 0.28, 0.07, grip, 0, -0.5);
  box(spin, 0.11, 0.05, 0.11, grip, 0, -0.66);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.045, 0.5, 8), wood);
  shaft.position.y = -0.2;
  spin.add(shaft);
  const headGeo = new THREE.CylinderGeometry(0.14, 0.075, 0.62, 8);
  const head = new THREE.Mesh(headGeo, rune ? std(0x78909c, { roughness: 0.7, flatShading: true }) : std(0xb3e5fc, { roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85, flatShading: true }));
  head.position.y = 0.33;
  spin.add(head);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6, 0, TAU, 0, PI / 2), head.material);
  cap.position.y = 0.64;
  spin.add(cap);
  const glowM = glow(rune ? 0x8fe9ff : 0x18ffff, rune ? 2.4 : 1.6);
  if (rune) {
    // 兩條發光符文帶 + 三粒符文
    for (const y of [0.2, 0.46]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.128 - (y - 0.2) * 0.05 + 0.015, 0.018, 6, 20), glowM);
      ring.rotation.x = PI / 2;
      ring.position.y = y;
      spin.add(ring);
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      const r = box(spin, 0.03, 0.12, 0.02, glowM, Math.cos(a) * 0.13, 0.33, Math.sin(a) * 0.13);
      r.rotation.y = -a + PI / 2;
    }
  } else {
    // 冰刺
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 4), glowM);
      sp.position.set(Math.cos(a) * 0.13, 0.42 + (i % 2) * 0.12, Math.sin(a) * 0.13);
      sp.rotation.z = -Math.cos(a) * 1.3;
      sp.rotation.x = Math.sin(a) * 1.3;
      spin.add(sp);
    }
  }
  spin.rotation.z = -0.35;
  g.userData.animate = (t) => {
    spin.rotation.y = Math.sin(t * 1.4) * 0.35;
    glowM.emissiveIntensity = (rune ? 2.2 : 1.4) + Math.sin(t * 5) * 0.5;
  };
  return g;
}

// 🧤 Frost Fling Glove：藍色大手套 + 冰晶指節 + 手腕光圈
// 右手手套（Issue #38：小朋友要「戴」喺手上）：手指 +y、手背（冰晶）+z、手指公 -x；厚度同公仔隻手差唔多（包住成隻手）
function buildGloveModel() {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  g.add(spin);
  const blue = std(0x4fc3f7, { roughness: 0.55 });
  const dark = std(0x0277bd, { roughness: 0.6 });
  const fur = std(0xffffff, { roughness: 1 });
  const ice = glow(0x18ffff, 1.8);
  box(spin, 0.42, 0.36, 0.4, blue, 0, 0.04); // 手掌（厚，包住隻手）
  for (let i = 0; i < 4; i++) box(spin, 0.095, 0.22, 0.3, blue, 0.15 - i * 0.1, 0.3 - Math.abs(i - 1.5) * 0.025, -0.02); // 手指（尾指 +x → 食指 -x）
  for (let i = 0; i < 4; i++) {
    const k = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), ice);
    k.position.set(0.15 - i * 0.1, 0.2, 0.2);
    spin.add(k);
  }
  box(spin, 0.12, 0.22, 0.2, blue, -0.25, 0.06, -0.04, 0.5); // 手指公
  box(spin, 0.5, 0.16, 0.48, fur, 0, -0.2); // 毛毛手腕（方塊）
  box(spin, 0.44, 0.05, 0.42, dark, 0, -0.1);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.022, 6, 28), ice);
  ring.rotation.x = PI / 2;
  ring.position.y = -0.2;
  spin.add(ring);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), ice);
  star.position.set(0, 0.03, 0.22);
  spin.add(star);
  g.userData.animate = (t) => {
    spin.rotation.y = g.userData.worn ? 0 : Math.sin(t * 1.2) * 0.4; // 戴住喺手就唔好轉
    ring.scale.setScalar(1 + Math.sin(t * 4) * 0.08);
    star.rotation.set(t * 2, t * 3, 0);
    ice.emissiveIntensity = 1.5 + Math.sin(t * 6) * 0.5;
  };
  return g;
}

// ---------- 圖示（256×256 canvas）----------
function sparkle(c, x, y, r, col) {
  c.save();
  c.fillStyle = col;
  c.shadowColor = col;
  c.shadowBlur = 8;
  c.beginPath();
  c.moveTo(x, y - r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y);
  c.quadraticCurveTo(x, y, x, y - r);
  c.fill();
  c.restore();
}
function drawBat(c, rune) {
  c.save();
  c.translate(128, 136);
  c.rotate(0.7);
  c.lineJoin = 'round';
  // 柄
  c.fillStyle = '#3e2723';
  c.fillRect(-9, 40, 18, 62);
  c.fillStyle = rune ? '#6d4c41' : '#8d6e63';
  c.beginPath();
  c.moveTo(-9, 44);
  c.lineTo(-22, -50);
  c.lineTo(22, -50);
  c.lineTo(9, 44);
  c.fill();
  // 頭
  const gr = c.createLinearGradient(-30, 0, 30, 0);
  if (rune) {
    gr.addColorStop(0, '#546e7a');
    gr.addColorStop(0.5, '#90a4ae');
    gr.addColorStop(1, '#455a64');
  } else {
    gr.addColorStop(0, '#81d4fa');
    gr.addColorStop(0.5, '#e1f5fe');
    gr.addColorStop(1, '#4fc3f7');
  }
  c.fillStyle = gr;
  c.strokeStyle = rune ? '#263238' : '#0277bd';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(-22, -40);
  c.lineTo(-32, -100);
  c.quadraticCurveTo(0, -126, 32, -100);
  c.lineTo(22, -40);
  c.closePath();
  c.fill();
  c.stroke();
  c.shadowBlur = 14;
  if (rune) {
    c.shadowColor = '#8fe9ff';
    c.strokeStyle = '#8fe9ff';
    c.lineWidth = 5;
    for (const y of [-56, -92]) {
      c.beginPath();
      c.moveTo(-26, y);
      c.lineTo(26, y);
      c.stroke();
    }
    c.lineWidth = 4;
    c.beginPath(); // ᚱ
    c.moveTo(-6, -64);
    c.lineTo(-6, -84);
    c.lineTo(6, -78);
    c.lineTo(-6, -72);
    c.lineTo(8, -64);
    c.stroke();
  } else {
    c.shadowColor = '#18ffff';
    c.fillStyle = '#e0ffff';
    for (const [x, y] of [[-30, -70], [30, -82], [-24, -104], [26, -54]]) {
      c.beginPath();
      c.moveTo(x, y - 9);
      c.lineTo(x + Math.sign(x) * 16, y);
      c.lineTo(x, y + 9);
      c.fill();
    }
  }
  c.restore();
}
function drawSlapLines(c, col) {
  c.save();
  c.strokeStyle = col;
  c.lineWidth = 6;
  c.lineCap = 'round';
  c.shadowColor = col;
  c.shadowBlur = 10;
  for (const [x1, y1, x2, y2] of [[34, 70, 60, 86], [28, 108, 58, 110], [38, 146, 62, 132]]) {
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  }
  c.restore();
}
export const SACRIFICE_GEAR_STYLES = {
  frostBat: { body: ['#e1f5fe', '#4fc3f7', '#01579b'], glow: '#4fc3f7', accent: '#18ffff', motif: 'frostBat', noShard: true, model: () => buildBatModel(false) }, // 🏏
  runeBat: { body: ['#e0e4ff', '#6e7bff', '#1a1f5c'], glow: '#8fe9ff', accent: '#8fe9ff', motif: 'runeBat', noShard: true, model: () => buildBatModel(true) }, // 🏏
  frostGlove: { body: ['#e1f5fe', '#29b6f6', '#01579b'], glow: '#18ffff', accent: '#ffffff', motif: 'frostGlove', noShard: true, model: buildGloveModel }, // 🧤
};
export const SACRIFICE_GEAR_MOTIFS = {
  frostBat: {
    back(c) {
      drawSlapLines(c, '#b3e5fc');
      for (let i = 0; i < 6; i++) sparkle(c, 150 + ((i * 47) % 90), 30 + ((i * 71) % 190), 7, i % 2 ? '#ffffff' : '#18ffff');
    },
    front(c) {
      drawBat(c, false);
    },
  },
  runeBat: {
    back(c) {
      drawSlapLines(c, '#b388ff');
      for (let i = 0; i < 6; i++) sparkle(c, 150 + ((i * 47) % 90), 30 + ((i * 71) % 190), 7, i % 2 ? '#b388ff' : '#8fe9ff');
    },
    front(c) {
      drawBat(c, true);
    },
  },
  frostGlove: {
    back(c) {
      c.save();
      c.strokeStyle = 'rgba(24,255,255,.6)';
      c.lineWidth = 5;
      c.setLineDash([14, 10]);
      c.beginPath();
      c.moveTo(40, 220);
      c.quadraticCurveTo(70, 20, 230, 40);
      c.stroke();
      c.restore();
      for (let i = 0; i < 7; i++) sparkle(c, 30 + ((i * 59) % 200), 30 + ((i * 83) % 190), 7, i % 2 ? '#ffffff' : '#18ffff');
    },
    front(c) {
      c.save();
      c.translate(128, 140);
      c.rotate(-0.25);
      c.lineJoin = 'round';
      c.strokeStyle = '#01579b';
      c.lineWidth = 5;
      const gr = c.createLinearGradient(-60, -80, 60, 60);
      gr.addColorStop(0, '#b3e5fc');
      gr.addColorStop(1, '#0288d1');
      c.fillStyle = gr;
      // 手指 4 隻
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.roundRect(-58 + i * 30, -96 + Math.abs(i - 1.5) * 8, 26, 70, 12);
        c.fill();
        c.stroke();
      }
      c.beginPath();
      c.roundRect(-62, -44, 124, 92, 22);
      c.fill();
      c.stroke();
      c.beginPath(); // 手指公
      c.roundRect(48, -20, 46, 26, 12);
      c.fill();
      c.stroke();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.roundRect(-68, 42, 136, 30, 12);
      c.fill();
      c.stroke();
      c.shadowColor = '#18ffff';
      c.shadowBlur = 18;
      c.fillStyle = '#e0ffff';
      c.beginPath(); // 冰晶星
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        const r = k % 2 ? 9 : 22;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.fill();
      c.restore();
    },
  },
};

// ---------- 🏏 摑嘢（動畫 + 星星）----------
// w = rescue.wild 入面嘅動物；kind = 'frostBat'／'runeBat'
export function createSlap(scene) {
  const starGeo = new THREE.OctahedronGeometry(0.22, 0);
  const starM = new THREE.MeshBasicMaterial({ color: 0xffeb3b });
  const iceM = new THREE.MeshBasicMaterial({ color: 0x84ffff });
  const hops = []; // { w, from, to, t, T, h }
  const dizzy = []; // { w, stars, until }
  const pops = []; // 「SLAP!」圈
  const ringGeo = new THREE.TorusGeometry(1, 0.1, 6, 32);
  const _v = new THREE.Vector3();

  function starsFor(w) {
    const old = dizzy.find((d) => d.w === w);
    if (old) return old;
    const stars = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Mesh(starGeo, i % 2 ? iceM : starM);
      const a = (i / 5) * TAU;
      s.position.set(Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9);
      stars.add(s);
    }
    scene.add(stars);
    const d = { w, stars, until: 0 };
    dizzy.push(d);
    return d;
  }
  // 隻動物幾高（頭頂擺星星）
  const topOf = (w) => {
    const box = new THREE.Box3().setFromObject(w.model || w.group);
    return Number.isFinite(box.max.y) ? box.max.y - w.group.position.y : 2;
  };

  return {
    slap(w, kind, { isWalkable = null, hubZ = 0 } = {}) {
      const S = SLAP[kind] || SLAP.frostBat;
      const p = w.group.position;
      // 彈去 Hub 方向（+z）；山頂嘅動物（onSummit）唔彈，免得跌落山
      let to = p.clone();
      if (!w.onSummit) {
        const dir = new THREE.Vector3(0, 0, Math.sign(hubZ - p.z) || 1);
        for (let d = S.push; d > 1; d -= 1) {
          const tx = p.x + dir.x * d;
          const tz = p.z + dir.z * d;
          if (!isWalkable || isWalkable(tx, tz, 0.8)) {
            to = new THREE.Vector3(tx, p.y, tz);
            break;
          }
        }
      }
      hops.push({ w, from: p.clone(), to, t: 0, T: 0.55, h: 2.2 + S.push * 0.12, spin: (Math.random() < 0.5 ? -1 : 1) * 2 });
      // 新屋企：唔好行返轉頭
      w.home?.copy?.(to);
      w.target?.copy?.(to);
      w.wait = S.dizzy;
      const d = starsFor(w);
      d.until = performance.now() / 1000 + S.dizzy;
      w.dizzyUntil = Date.now() + S.dizzy * 1000;
      w.slapHeadStart = S.bossHeadStart;
      // SLAP 圈
      const m = new THREE.MeshBasicMaterial({ color: kind === 'runeBat' ? 0xb388ff : 0x84ffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
      const ring = new THREE.Mesh(ringGeo, m);
      ring.position.copy(p).setY(p.y + 1.2);
      ring.lookAt(_v.copy(ring.position).add(new THREE.Vector3(0, 0, 1)));
      scene.add(ring);
      pops.push({ ring, t: 0 });
    },
    // 借佢嗰陣：Boss 多俾幾多秒（未暈晒先有）
    headStart(w) {
      return w && w.dizzyUntil > Date.now() ? w.slapHeadStart || 0 : 0;
    },
    isDizzy: (w) => !!w && w.dizzyUntil > Date.now(),
    update(dt, time) {
      for (let i = hops.length - 1; i >= 0; i--) {
        const h = hops[i];
        h.t += dt;
        const u = Math.min(1, h.t / h.T);
        const g = h.w.group;
        g.position.lerpVectors(h.from, h.to, u);
        g.position.y += 4 * h.h * u * (1 - u);
        g.rotation.z = Math.sin(u * PI) * 0.6 * Math.sign(h.spin);
        if (u >= 1) {
          g.rotation.z = 0;
          hops.splice(i, 1);
        }
      }
      const now = performance.now() / 1000;
      for (let i = dizzy.length - 1; i >= 0; i--) {
        const d = dizzy[i];
        const gone = !d.w.group.parent || now > d.until;
        if (gone) {
          d.stars.removeFromParent();
          dizzy.splice(i, 1);
          continue;
        }
        if (d.top === undefined) d.top = topOf(d.w);
        d.stars.position.copy(d.w.group.position);
        d.stars.position.y += d.top + 0.5;
        d.stars.rotation.y = time * 5;
        // 暈：隻動物搖頭擺腦
        d.w.group.rotation.y += Math.sin(time * 8) * dt * 2;
      }
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i];
        p.t += dt;
        const k = p.t / 0.45;
        p.ring.scale.setScalar(0.4 + k * 3);
        p.ring.material.opacity = Math.max(0, 0.9 * (1 - k));
        if (k >= 1) {
          p.ring.removeFromParent();
          p.ring.material.dispose();
          pops.splice(i, 1);
        }
      }
    },
  };
}
