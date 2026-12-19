// 🐉 Issue #41「Dragon update」第 2 部分：好遠嘅聖誕世界嘅美術（純裝飾，唔理玩法）
// - ❄️ Frostway Crossing：東西大道（雪地石仔路、路燈、花環、糖果柱、中間一個大雪球、西頭返 Hub 傳送門）
// - 4 個生態區地板 + 圍牆 + 兩邊裝飾（中間留空俾動物、障礙物、Boss）：
//   🪖 Clockwork Toyworks、🍭 Gumdrop Grove、🏡 Hearthglow Hamlet、🏰 Frostspire Citadel
// - 每區閘口（橫樑頂 = GATE_BEAM_Y，Boss 牌企喺上面）+ 區名橫額
// - 落雪（一個 Points，跟住鏡頭；淨係喺呢個世界入面先見到）
// 用法：const update = buildXmasWorldArt(root); 每格 update(dt, t, camPos)
// 唔郁嘅嘢全部 chunks（celestialKit.js）焊埋；會郁嘅（齒輪、發條匙、玩具火車、煙、雪球入面嘅雪、傳送門）另外放
// 每區用「本地座標」砌：lx = 左右（0 = 中線），d = 由閘口行入去幾多米；本地 +z 向住大道
import * as THREE from 'three';
import { FROSTWAY, XMAS_ZONES, XMAS_BIOME_INFO, GATE_BEAM_Y, SIDE_STRIP, zoneZ, BOSS_DEPTH, DRAGON_ARENA, CURSE_PILLAR, RETURN_PORTAL, SNOWGLOBE_CENTER, ZONE_DEPTH, inXmasWorld } from './data/xmasBiomes.js';
import { mat, glow, additive, makeChunks, put, rng, runeTexture, dotTexture } from './celestialKit.js';
import { addCollider } from './world.js';
import { makeSign, THEMES } from './signs.js';

const PI = Math.PI;
const HALF = 55; // 每區一半闊（110 / 2）
const MID = HALF - SIDE_STRIP; // |lx| < 45 = 中間（唔放實心嘢）
const FAR = BOSS_DEPTH + 8; // d > 136 = Boss 後面（可以放裝飾）
const WALL_T = 5; // 圍牆厚（兩區中間 10 米 = 兩幅 5 米牆）

// ---------------- canvas 紋理 ----------------
function tex(size, draw, rx = 1, ry = rx, { srgb = true, h = size } = {}) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, size, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const rr = (g, x, y, w, h, r) => {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
};
// 雪地石仔路（大道 + 雪村小路）
function cobbleTex(rx, ry, warm = false) {
  return tex(256, (g, S) => {
    g.fillStyle = '#eef4fb';
    g.fillRect(0, 0, S, S);
    const r = rng(warm ? 61 : 17);
    const n = 6;
    const cs = S / n;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const off = j % 2 ? cs / 2 : 0;
        const x = i * cs + off + 3 + r() * 3;
        const y = j * cs + 3 + r() * 3;
        const w = cs - 7 - r() * 4;
        const h = cs - 7 - r() * 4;
        const v = Math.floor(r() * 30);
        g.fillStyle = warm ? `rgb(${150 + v},${130 + v},${115 + v})` : `rgb(${118 + v},${130 + v},${152 + v})`;
        for (const dx of [0, -S]) {
          rr(g, x + dx, y, w, h, 9);
          g.fill();
        }
        g.fillStyle = 'rgba(255,255,255,0.22)';
        rr(g, x + 3, y + 2, w - 8, h * 0.35, 6);
        g.fill();
        // 石面上一撻雪
        if (r() < 0.35) {
          g.fillStyle = 'rgba(250,253,255,0.85)';
          g.beginPath();
          g.ellipse(x + w * r(), y + h * 0.2, 6 + r() * 8, 3 + r() * 3, 0, 0, PI * 2);
          g.fill();
        }
      }
  }, rx, ry);
}
// 雪地：白色 + 淡藍陰影 + 閃粉
function snowTex(rx, ry = rx) {
  return tex(256, (g, S) => {
    g.fillStyle = '#f4f8fd';
    g.fillRect(0, 0, S, S);
    const r = rng(23);
    for (let i = 0; i < 90; i++) {
      const x = r() * S;
      const y = r() * S;
      const rad = 10 + r() * 34;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, 'rgba(190,210,235,0.35)');
      grd.addColorStop(1, 'rgba(190,210,235,0)');
      g.fillStyle = grd;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 260; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.95)' : 'rgba(200,220,245,0.6)';
      g.fillRect(r() * S, r() * S, 1.5, 1.5);
    }
  }, rx, ry);
}
// 木地板
function plankTex(rx, ry) {
  return tex(256, (g, S) => {
    const r = rng(5);
    const rows = 4;
    const h = S / rows;
    for (let j = 0; j < rows; j++) {
      let x = -r() * 120;
      while (x < S) {
        const w = 90 + r() * 90;
        const v = Math.floor(r() * 26);
        g.fillStyle = `rgb(${196 + v},${150 + v},${98 + v * 0.6})`;
        g.fillRect(x, j * h, w, h);
        g.strokeStyle = 'rgba(120,80,40,0.25)';
        g.lineWidth = 1;
        for (let k = 0; k < 5; k++) {
          g.beginPath();
          const yy = j * h + 6 + r() * (h - 12);
          g.moveTo(x, yy);
          g.bezierCurveTo(x + w * 0.3, yy + (r() - 0.5) * 6, x + w * 0.6, yy + (r() - 0.5) * 6, x + w, yy);
          g.stroke();
        }
        g.fillStyle = 'rgba(90,55,25,0.55)';
        g.fillRect(x, j * h, 2, h);
        g.fillStyle = '#7a5a3a';
        g.fillRect(x + 6, j * h + 6, 3, 3);
        g.fillRect(x + 6, j * h + h - 9, 3, 3);
        x += w;
      }
      g.fillStyle = 'rgba(80,50,20,0.6)';
      g.fillRect(0, j * h, S, 2);
    }
  }, rx, ry);
}
// 格仔地氈
function checkerTex(rx, ry) {
  return tex(128, (g, S) => {
    const c = S / 2;
    g.fillStyle = '#d84343';
    g.fillRect(0, 0, S, S);
    g.fillStyle = '#fff1d6';
    g.fillRect(0, 0, c, c);
    g.fillRect(c, c, c, c);
    g.strokeStyle = 'rgba(0,0,0,0.08)';
    g.strokeRect(0, 0, S, S);
  }, rx, ry);
}
// 忌廉糖霜地（+ 彩色糖粒）
function frostingTex(base, swirl, rx, ry, seed = 3) {
  return tex(256, (g, S) => {
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);
    const r = rng(seed);
    g.strokeStyle = swirl;
    g.lineWidth = 5;
    g.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const x = r() * S;
      const y = r() * S;
      g.beginPath();
      for (let a = 0; a < 9; a += 0.3) g.lineTo(x + Math.cos(a) * a * 2.6, y + Math.sin(a) * a * 2.6);
      g.globalAlpha = 0.45;
      g.stroke();
      g.globalAlpha = 1;
    }
    const cols = ['#ff5252', '#ffeb3b', '#40c4ff', '#69f0ae', '#ffffff', '#b388ff', '#ff9100'];
    for (let i = 0; i < 260; i++) {
      g.save();
      g.translate(r() * S, r() * S);
      g.rotate(r() * PI);
      g.fillStyle = cols[Math.floor(r() * cols.length)];
      rr(g, -4, -1.3, 8, 2.6, 1.3);
      g.fill();
      g.restore();
    }
  }, rx, ry);
}
// 冰磚（擦亮）
function iceTileTex(rx, ry) {
  return tex(256, (g, S) => {
    const grd = g.createLinearGradient(0, 0, S, S);
    grd.addColorStop(0, '#d6ecff');
    grd.addColorStop(1, '#b9dcfa');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
    const r = rng(41);
    for (let i = 0; i < 30; i++) {
      g.fillStyle = `rgba(255,255,255,${0.08 + r() * 0.12})`;
      g.beginPath();
      g.ellipse(r() * S, r() * S, 10 + r() * 30, 4 + r() * 10, r() * PI, 0, PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) {
      let x = r() * S;
      let y = r() * S;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (r() - 0.5) * 40;
        y += (r() - 0.5) * 40;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.strokeStyle = '#f5fbff';
    g.lineWidth = 4;
    g.strokeRect(2, 2, S - 4, S - 4);
    g.strokeStyle = 'rgba(120,170,220,0.5)';
    g.lineWidth = 1;
    g.strokeRect(6, 6, S - 12, S - 12);
  }, rx, ry);
}
// 糖果條紋（斜紋 → 包喺圓柱上面變螺旋）
function stripeTex(c1 = '#e53935', c2 = '#ffffff', diag = true, n = 4) {
  return tex(128, (g, S) => {
    g.fillStyle = c2;
    g.fillRect(0, 0, S, S);
    g.fillStyle = c1;
    const w = S / n;
    for (let i = -n; i < n * 2; i++) {
      g.beginPath();
      if (diag) {
        g.moveTo(i * w, 0);
        g.lineTo(i * w + w / 2, 0);
        g.lineTo(i * w + w / 2 + S, S);
        g.lineTo(i * w + S, S);
      } else {
        g.rect(i * w, 0, w / 2, S);
      }
      g.fill();
    }
  });
}
// 字母積木（4×4 格，每格一個顏色 + 字母）
function letterAtlas() {
  const cols = ['#e53935', '#1e88e5', '#43a047', '#fdd835', '#fb8c00', '#8e24aa', '#00acc1', '#f06292'];
  const t = tex(512, (g, S) => {
    const c = S / 4;
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        const k = j * 4 + i;
        const x = i * c;
        const y = j * c;
        g.fillStyle = cols[k % 8];
        g.fillRect(x, y, c, c);
        g.strokeStyle = 'rgba(255,255,255,0.55)';
        g.lineWidth = 8;
        g.strokeRect(x + 10, y + 10, c - 20, c - 20);
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.font = `900 ${c * 0.62}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const L = 'ABCDEFGHIJKLMNOP'[k];
        g.fillText(L, x + c / 2 + 4, y + c / 2 + 6);
        g.fillStyle = '#fff';
        g.fillText(L, x + c / 2, y + c / 2 + 2);
      }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
// 一粒積木：每面揀一格字母
function letterBox(s, r) {
  const g = new THREE.BoxGeometry(s, s, s);
  const uv = g.attributes.uv;
  for (let f = 0; f < 6; f++) {
    const cell = Math.floor(r() * 16);
    const u0 = (cell % 4) / 4;
    const v0 = 1 - (Math.floor(cell / 4) + 1) / 4;
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, u0 + uv.getX(i) * 0.25, v0 + uv.getY(i) * 0.25);
    }
  }
  return g;
}
// 威化餅（糖果區圍牆）
function waferTex(rx, ry) {
  return tex(128, (g, S) => {
    g.fillStyle = '#e8b86a';
    g.fillRect(0, 0, S, S);
    g.fillStyle = '#c98f3e';
    for (let i = 0; i < 8; i++) {
      g.fillRect(i * 16, 0, 3, S);
      g.fillRect(0, i * 16, S, 3);
    }
    g.fillStyle = 'rgba(255,240,200,0.35)';
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) g.fillRect(i * 16 + 5, j * 16 + 5, 4, 4);
  }, rx, ry);
}
// 薄荷糖漩渦（波板糖、地上糖）
function swirlTex(c1 = '#e53935', c2 = '#ffffff', arms = 6) {
  return tex(256, (g, S) => {
    const C = S / 2;
    g.fillStyle = c2;
    g.fillRect(0, 0, S, S);
    g.fillStyle = c1;
    for (let k = 0; k < arms; k++) {
      g.beginPath();
      g.moveTo(C, C);
      for (let a = 0; a <= 1.001; a += 0.02) {
        const ang = (k / arms) * PI * 2 + a * 3.2;
        g.lineTo(C + Math.cos(ang) * a * C, C + Math.sin(ang) * a * C);
      }
      for (let a = 1; a >= 0; a -= 0.02) {
        const ang = (k / arms) * PI * 2 + a * 3.2 + 0.42;
        g.lineTo(C + Math.cos(ang) * a * C, C + Math.sin(ang) * a * C);
      }
      g.fill();
    }
    const grd = g.createRadialGradient(C * 0.7, C * 0.7, 0, C, C, C);
    grd.addColorStop(0, 'rgba(255,255,255,0.35)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
  });
}
// 霜石磚（大道兩邊牆）
function frostStoneTex() {
  return tex(256, (g, S) => {
    g.fillStyle = '#c9d6e6';
    g.fillRect(0, 0, S, S);
    const r = rng(71);
    const bh = S / 4;
    for (let j = 0; j < 4; j++) {
      const off = j % 2 ? 64 : 0;
      for (let i = -1; i < 3; i++) {
        const v = Math.floor(r() * 26);
        g.fillStyle = `rgb(${150 + v},${165 + v},${190 + v})`;
        rr(g, i * 128 + off + 3, j * bh + 3, 122, bh - 6, 6);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.25)';
        g.fillRect(i * 128 + off + 8, j * bh + 6, 110, 5);
      }
    }
    // 霜花
    g.strokeStyle = 'rgba(255,255,255,0.6)';
    for (let i = 0; i < 14; i++) {
      const x = r() * S;
      const y = r() * S;
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * PI;
        g.beginPath();
        g.moveTo(x - Math.cos(a) * 6, y - Math.sin(a) * 6);
        g.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6);
        g.stroke();
      }
    }
  });
}
// 鐘面
function clockTex() {
  return tex(256, (g, S) => {
    const C = S / 2;
    g.fillStyle = '#fff8e1';
    g.beginPath();
    g.arc(C, C, C - 4, 0, PI * 2);
    g.fill();
    g.lineWidth = 12;
    g.strokeStyle = '#c9a227';
    g.stroke();
    g.fillStyle = '#4e342e';
    g.font = '900 34px "Trebuchet MS", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) {
      const a = (i / 12) * PI * 2 - PI / 2;
      g.fillText(String(i), C + Math.cos(a) * (C - 34), C + Math.sin(a) * (C - 34));
    }
  });
}
// 結冰旗（藍底白雪花）
function bannerTex() {
  return tex(128, (g, S, H) => {
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#1e63b8');
    grd.addColorStop(1, '#0d3a78');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, H);
    g.fillStyle = '#9fdcff';
    g.fillRect(0, 0, S, 10);
    g.fillRect(8, 0, 6, H);
    g.fillRect(S - 14, 0, 6, H);
    // 雪花
    g.strokeStyle = '#ffffff';
    g.lineWidth = 6;
    g.lineCap = 'round';
    const cx = S / 2;
    const cy = H * 0.42;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(a) * 38, cy + Math.sin(a) * 38);
      g.moveTo(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22);
      g.lineTo(cx + Math.cos(a + 0.5) * 32, cy + Math.sin(a + 0.5) * 32);
      g.moveTo(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22);
      g.lineTo(cx + Math.cos(a - 0.5) * 32, cy + Math.sin(a - 0.5) * 32);
      g.stroke();
    }
    // 尾巴燕尾
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.moveTo(0, H);
    g.lineTo(S / 2, H - 40);
    g.lineTo(S, H);
    g.fill();
  }, 1, 1, { h: 256 });
}
// 朱古力河（會流：update 郁 offset）
function chocoTex() {
  return tex(128, (g, S) => {
    g.fillStyle = '#6d3b1f';
    g.fillRect(0, 0, S, S);
    const r = rng(9);
    for (let i = 0; i < 18; i++) {
      g.strokeStyle = `rgba(${150 + r() * 40},${90 + r() * 30},${50},0.55)`;
      g.lineWidth = 2 + r() * 3;
      const y = r() * S;
      g.beginPath();
      for (let x = -4; x <= S + 4; x += 8) g.lineTo(x, y + Math.sin((x / S) * PI * 2 + i) * 5);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,220,180,0.25)';
    for (let i = 0; i < 10; i++) {
      g.beginPath();
      g.ellipse(r() * S, r() * S, 8, 2, 0, 0, PI * 2);
      g.fill();
    }
  }, 1, 1);
}

// ---------------- 小幾何 ----------------
function roofGeo(w, h, d) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  s.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  g.translate(0, 0, -d / 2);
  return g;
}
function gearGeo(teeth = 12) {
  const s = new THREE.Shape();
  const R = 1;
  const r0 = 0.8;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * PI * 2;
    const da = PI / teeth;
    const pts = [[r0, a - da * 0.5], [R, a - da * 0.32], [R, a + da * 0.32], [r0, a + da * 0.5], [r0, a + da * 1.5]];
    pts.forEach(([rad, ang], k) => (i === 0 && k === 0 ? s.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad) : s.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad)));
  }
  const hole = (x, y, rad) => {
    const h = new THREE.Path();
    h.absarc(x, y, rad, 0, PI * 2, true);
    s.holes.push(h);
  };
  hole(0, 0, 0.16);
  for (let k = 0; k < 5; k++) hole(Math.cos((k / 5) * PI * 2) * 0.5, Math.sin((k / 5) * PI * 2) * 0.5, 0.15);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -0.14);
  return g;
}
function add(parent, geo, m, x, y, z, rx = 0, ry = 0, rz = 0, shadow = true) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const mod = (a, m) => ((a % m) + m) % m;

// =====================================================================
export function buildXmasWorldArt(root) {
  const C = makeChunks(root, 60);
  const updates = [];
  const r = rng(4141);

  // ---- 共用物料 ----
  const M = {
    snow: mat(0xf6f9fe, { roughness: 0.9 }),
    snowBlue: mat(0xe3edf8, { roughness: 0.9 }),
    iron: mat(0x1f3b2f, { roughness: 0.5, metalness: 0.5 }),
    gold: mat(0xf2c14e, { metalness: 0.7, roughness: 0.3, emissive: 0x6a4500, emissiveIntensity: 0.25 }),
    lampGlow: glow(0xffd98a, 1.8),
    green: mat(0x1f7a3d, { roughness: 0.7, flatShading: true }),
    darkGreen: mat(0x145c32, { roughness: 0.8, flatShading: true }),
    red: mat(0xd32f2f, { roughness: 0.45 }),
    wood: mat(0x8d5a32, { roughness: 0.8 }),
    darkWood: mat(0x5d3a1f, { roughness: 0.85 }),
    bulbs: [glow(0xff4d4d, 1.8), glow(0xffd54f, 1.8), glow(0x4dd0ff, 1.8), glow(0x69f07a, 1.8)],
    stripeMat: new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.35 }),
    stone: new THREE.MeshStandardMaterial({ map: frostStoneTex(), roughness: 0.8 }),
    white: mat(0xffffff, { roughness: 0.5 }),
  };

  // ---- 地面：最底一大塊雪（圍牆外都係雪）----
  const base = new THREE.Mesh(new THREE.PlaneGeometry(420, 470), new THREE.MeshStandardMaterial({ map: snowTex(42, 47), roughness: 0.95 }));
  base.rotation.x = -PI / 2;
  base.position.set(1200, -0.06, -1200);
  base.receiveShadow = true;
  root.add(base);

  buildFrostway(root, C, M, updates, r);
  for (let i = 0; i < 4; i++) buildZone(root, C, M, updates, XMAS_ZONES[i], i);
  buildDistant(C, r);
  updates.push(buildSnowfall(root));

  C.bake();
  return (dt, t, camPos) => {
    for (const u of updates) u(t, dt, camPos);
  };
}

// =====================================================================
// ❄️ Frostway Crossing
// =====================================================================
function buildFrostway(root, C, M, updates, r) {
  const F = FROSTWAY;
  const W = F.maxX - F.minX + 4;
  const D = F.maxZ - F.minZ;
  const cx = (F.minX + F.maxX) / 2;
  const cz = (F.minZ + F.maxZ) / 2;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 1, D), new THREE.MeshStandardMaterial({ map: cobbleTex(W / 6, D / 6), roughness: 0.85 }));
  floor.position.set(cx, -0.5, cz);
  floor.receiveShadow = true;
  root.add(floor);
  // 中間兩條金邊 + 雪花地磚（平面，唔擋路）
  for (const s of [-1, 1]) put(C, new THREE.BoxGeometry(W - 20, 0.04, 0.3), M.gold, cx + 4, 0.02, cz + s * 5.5, 0, 0, 0, false);
  const flakeTex = tex(256, (g, S) => {
    g.clearRect(0, 0, S, S);
    g.strokeStyle = '#7fc8ff';
    g.lineWidth = 10;
    g.lineCap = 'round';
    const c = S / 2;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2;
      g.beginPath();
      g.moveTo(c, c);
      g.lineTo(c + Math.cos(a) * 110, c + Math.sin(a) * 110);
      for (const t of [55, 85]) {
        g.moveTo(c + Math.cos(a) * t, c + Math.sin(a) * t);
        g.lineTo(c + Math.cos(a + 0.45) * (t + 22), c + Math.sin(a + 0.45) * (t + 22));
        g.moveTo(c + Math.cos(a) * t, c + Math.sin(a) * t);
        g.lineTo(c + Math.cos(a - 0.45) * (t + 22), c + Math.sin(a - 0.45) * (t + 22));
      }
      g.stroke();
    }
  });
  const flakeMat = new THREE.MeshStandardMaterial({ map: flakeTex, transparent: true, emissive: 0x3aa0ff, emissiveMap: flakeTex, emissiveIntensity: 0.6, roughness: 0.3, depthWrite: false });
  const flakeGeo = new THREE.PlaneGeometry(7, 7);
  for (let x = F.minX + 34; x < F.maxX - 6; x += 34) {
    if (Math.abs(x - SNOWGLOBE_CENTER.x) < 14) continue;
    put(C, flakeGeo, flakeMat, x, 0.025, cz, -PI / 2, 0, 0, false);
  }

  // ---- 兩邊牆（閘口開窿）----
  const gatesOn = (z) => XMAS_ZONES.filter((zn) => zn.gate.z === z).map((zn) => [zn.gate.x - zn.gate.halfW - 2.6, zn.gate.x + zn.gate.halfW + 2.6]);
  const WALL_H = 7;
  const garland = mat(0x2e7d32, { roughness: 0.9, flatShading: true });
  const bulbGeo = new THREE.IcosahedronGeometry(0.13, 0);
  const bowGeo = new THREE.ConeGeometry(0.28, 0.6, 4);
  const bankGeo = new THREE.SphereGeometry(1, 9, 4, 0, PI * 2, 0, PI / 2);
  for (const [z, inward] of [[F.minZ, 1], [F.maxZ, -1]]) {
    const holes = gatesOn(z);
    // 牆段 = 大道長度減閘口
    const segs = [];
    let x0 = F.minX - 2;
    for (const [a, b] of holes.sort((p, q) => p[0] - q[0])) {
      segs.push([x0, a]);
      x0 = b;
    }
    segs.push([x0, F.maxX + 2]);
    for (const [a, b] of segs) {
      const len = b - a;
      const mx = (a + b) / 2;
      const wallGeo = new THREE.BoxGeometry(len, WALL_H, 1.6);
      // 紋理跟長度鋪
      const uv = wallGeo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (len / 6), uv.getY(i) * (WALL_H / 6));
      put(C, wallGeo, M.stone, mx, WALL_H / 2, z);
      put(C, new THREE.BoxGeometry(len + 0.2, 0.6, 2.1), M.snow, mx, WALL_H + 0.25, z, 0, 0, 0, false);
      // 雪堆（大道嗰邊牆腳）
      for (let x = a + 2; x < b - 1; x += 3.2 + r() * 2) {
        const bank = new THREE.Mesh(bankGeo, M.snow);
        bank.scale.set(1.6 + r() * 1.4, 0.6 + r() * 0.6, 1 + r() * 0.4);
        bank.position.set(x, 0, z + inward * 0.8);
        bank.receiveShadow = true;
        C.add(bank);
      }
      // 柱 + 花環（每 8 米一段）
      const n = Math.max(1, Math.round(len / 8));
      const step = len / n;
      for (let k = 0; k <= n; k++) {
        const px = a + k * step;
        const nearGate = (k === 0 && a > F.minX) || (k === n && b < F.maxX); // 閘口兩邊有主題柱，唔使石柱
        if (!nearGate) put(C, new THREE.BoxGeometry(2.2, WALL_H + 1.2, 2.2), M.stone, px, (WALL_H + 1.2) / 2, z);
        if (!nearGate) put(C, new THREE.BoxGeometry(2.6, 0.5, 2.6), M.snow, px, WALL_H + 1.4, z, 0, 0, 0, false);
        if (!nearGate) put(C, new THREE.SphereGeometry(0.45, 12, 8), M.gold, px, WALL_H + 2.1, z, 0, 0, 0, false);
        // 蝴蝶結
        const fz = z + inward * 1.15;
        put(C, bowGeo, M.red, px - 0.3, 5.3, fz, 0, 0, PI / 2, false);
        put(C, bowGeo, M.red, px + 0.3, 5.3, fz, 0, 0, -PI / 2, false);
        put(C, new THREE.SphereGeometry(0.16, 8, 6), M.red, px, 5.3, fz, 0, 0, 0, false);
        if (k === n) continue;
        const qx = px + step;
        const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(px + 0.5, 5.2, fz), new THREE.Vector3((px + qx) / 2, 3.4, fz + inward * 0.3), new THREE.Vector3(qx - 0.5, 5.2, fz));
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.22, 5), garland);
        C.add(tube);
        for (let b2 = 1; b2 < 8; b2++) {
          const p = curve.getPoint(b2 / 8);
          put(C, bulbGeo, M.bulbs[(b2 + k) % 4], p.x, p.y - 0.22, p.z + inward * 0.15, 0, 0, 0, false);
        }
      }
    }
  }
  // 兩頭牆
  for (const [x, label] of [[F.minX - 2.8, 'w'], [F.maxX + 2.8, 'e']]) {
    put(C, new THREE.BoxGeometry(1.6, WALL_H + 2, D + 3.2), M.stone, x, (WALL_H + 2) / 2, cz);
    put(C, new THREE.BoxGeometry(2.1, 0.6, D + 3.6), M.snow, x, WALL_H + 2.25, cz, 0, 0, 0, false);
    if (label === 'e') {
      // 東頭：一個大花環
      const wx = x - 1.1;
      const wreath = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.9, 10, 40), garland);
      wreath.position.set(wx, 5.2, cz);
      wreath.rotation.y = PI / 2;
      C.add(wreath);
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * PI * 2;
        put(C, new THREE.IcosahedronGeometry(0.3, 0), M.bulbs[k % 4], wx - 0.7, 5.2 + Math.sin(a) * 3.6, cz + Math.cos(a) * 3.6, 0, 0, 0, false);
      }
      put(C, new THREE.ConeGeometry(0.8, 1.8, 4), M.red, wx - 0.6, 1.7, cz - 0.9, PI / 2 + 0.3, 0, 0, false);
      put(C, new THREE.ConeGeometry(0.8, 1.8, 4), M.red, wx - 0.6, 1.7, cz + 0.9, PI / 2 - 0.3, 0, PI, false);
      put(C, new THREE.ConeGeometry(0.8, 1.6, 4), M.red, wx - 0.9, 1.6, cz, 0, 0, PI / 2, false);
      put(C, new THREE.SphereGeometry(0.5, 10, 8), M.red, wx - 0.9, 1.6, cz, 0, 0, 0, false);
    }
  }

  // ---- 🏮 路燈（街燈，唔係寵物）+ 糖果柱 ----
  const postGeo = new THREE.CylinderGeometry(0.12, 0.16, 4.6, 8);
  const postBase = new THREE.CylinderGeometry(0.32, 0.4, 0.5, 8);
  const sleeve = new THREE.CylinderGeometry(0.19, 0.19, 1.8, 10);
  const headGeo = new THREE.SphereGeometry(0.42, 12, 10);
  const capGeo = new THREE.ConeGeometry(0.55, 0.55, 6);
  const ringGeo = new THREE.TorusGeometry(0.42, 0.06, 6, 16);
  const wreathGeo = new THREE.TorusGeometry(0.36, 0.13, 6, 14);
  const lamp = (x, z) => {
    put(C, postBase, M.iron, x, 0.25, z, 0, 0, 0, false);
    put(C, postGeo, M.iron, x, 2.3, z);
    put(C, sleeve, M.stripeMat, x, 1.4, z, 0, 0, 0, false);
    put(C, ringGeo, M.gold, x, 4.6, z, PI / 2, 0, 0, false);
    put(C, headGeo, M.lampGlow, x, 4.95, z, 0, 0, 0, false);
    put(C, capGeo, M.iron, x, 5.5, z, 0, 0, 0, false);
    put(C, new THREE.SphereGeometry(0.1, 6, 4), M.gold, x, 5.85, z, 0, 0, 0, false);
    put(C, wreathGeo, garland, x, 3.2, z, 0, PI / 2, 0, false);
    put(C, new THREE.SphereGeometry(0.1, 6, 4), M.red, x, 2.88, z, 0, 0, 0, false);
    addCollider(x, z, 0.4);
  };
  const bollGeo = new THREE.CylinderGeometry(0.28, 0.32, 1.1, 12);
  const bollTop = new THREE.SphereGeometry(0.3, 12, 8, 0, PI * 2, 0, PI / 2);
  const bollard = (x, z) => {
    put(C, bollGeo, M.stripeMat, x, 0.55, z, 0, 0, 0, false);
    put(C, bollTop, M.white, x, 1.1, z, 0, 0, 0, false);
    addCollider(x, z, 0.35);
  };
  const busyX = (x, z) => x < F.minX + 14 || Math.abs(x - SNOWGLOBE_CENTER.x) < 11 || XMAS_ZONES.some((zn) => zn.gate.z === z && Math.abs(x - zn.gate.x) < 10);
  for (let x = F.minX + 16; x < F.maxX - 4; x += 14) {
    if (!busyX(x, F.minZ)) lamp(x, F.minZ + 2);
    if (!busyX(x, F.maxZ)) lamp(x, F.maxZ - 2);
  }
  // 每個閘口前面兩對糖果柱
  for (const zn of XMAS_ZONES) {
    const inward = zn.north ? 1 : -1;
    for (const s of [-1, 1]) {
      bollard(zn.gate.x + s * 6.2, zn.gate.z + inward * 2.4);
      bollard(zn.gate.x + s * 8.6, zn.gate.z + inward * 2.4);
    }
  }
  // 雪球周圍一圈糖果柱
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2 + PI / 8;
    bollard(SNOWGLOBE_CENTER.x + Math.cos(a) * 9.2, SNOWGLOBE_CENTER.z + Math.sin(a) * 9.2);
  }

  buildSnowGlobe(root, C, M, updates);
  buildReturnPortal(root, C, M, updates);
}

// ---- 🌨️ 大雪球 ----
function buildSnowGlobe(root, C, M, updates) {
  const { x, z } = SNOWGLOBE_CENTER;
  const R = 6;
  const theta = 0.7 * PI;
  const baseTop = 2.4;
  const yc = baseTop - Math.cos(theta) * R; // 球心
  const ringR = Math.sin(theta) * R;
  const woodM = mat(0x6b3d1f, { roughness: 0.55, metalness: 0.05 });
  // 底座：木 + 金邊 + 一圈燈
  put(C, new THREE.CylinderGeometry(6.0, 6.5, 0.6, 40), M.gold, x, 0.3, z);
  put(C, new THREE.CylinderGeometry(5.4, 6.0, 1.5, 40), woodM, x, 1.35, z);
  put(C, new THREE.CylinderGeometry(5.5, 5.5, 0.3, 40), M.gold, x, 2.25, z, 0, 0, 0, false);
  put(C, new THREE.TorusGeometry(5.75, 0.12, 6, 60), M.gold, x, 0.95, z, PI / 2, 0, 0, false);
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * PI * 2;
    put(C, new THREE.IcosahedronGeometry(0.16, 0), M.bulbs[k % 4], x + Math.cos(a) * 5.78, 1.35, z + Math.sin(a) * 5.78, 0, 0, 0, false);
  }
  // 入面：雪地小山 + 樹 + 3 間小屋
  const mound = new THREE.Mesh(new THREE.SphereGeometry(ringR, 32, 10, 0, PI * 2, 0, PI / 2), M.snow);
  mound.scale.y = 0.18;
  mound.position.set(x, baseTop, z);
  C.add(mound);
  const tree = (tx, tz, s) => {
    put(C, new THREE.CylinderGeometry(0.12 * s, 0.16 * s, 0.6 * s, 6), M.darkWood, tx, baseTop + 0.5 + 0.3 * s, tz, 0, 0, 0, false);
    for (let i = 0; i < 4; i++) put(C, new THREE.ConeGeometry((1.1 - i * 0.22) * s, 1.1 * s, 8), i % 2 ? M.darkGreen : M.green, tx, baseTop + 0.5 + (0.9 + i * 0.6) * s, tz, 0, i, 0, false);
    put(C, new THREE.OctahedronGeometry(0.28 * s, 0), glow(0xffe066, 2), tx, baseTop + 0.5 + 3.3 * s, tz, 0, 0, 0, false);
  };
  tree(x, z, 1.05);
  for (let k = 0; k < 10; k++) {
    const a = k * 0.63;
    const rad = 0.5 + (k % 3) * 0.25;
    put(C, new THREE.IcosahedronGeometry(0.1, 0), M.bulbs[k % 4], x + Math.cos(a) * rad, baseTop + 1.5 + k * 0.18, z + Math.sin(a) * rad, 0, 0, 0, false);
  }
  const wallM = mat(0xffe0b2);
  const winM = glow(0xffc164, 1.6);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * PI * 2 + 0.4;
    const hx = x + Math.cos(a) * 2.9;
    const hz = z + Math.sin(a) * 2.9;
    const g = new THREE.Group();
    add(g, new THREE.BoxGeometry(1.1, 0.8, 0.9), wallM, 0, 0.4, 0, 0, 0, 0, false);
    add(g, roofGeo(1.4, 0.6, 1.1), M.red, 0, 0.8, 0, 0, 0, 0, false);
    add(g, roofGeo(1.45, 0.25, 1.15), M.snow, 0, 1.18, 0, 0, 0, 0, false);
    add(g, new THREE.BoxGeometry(0.25, 0.25, 0.05), winM, 0.25, 0.45, 0.46, 0, 0, 0, false);
    add(g, new THREE.BoxGeometry(0.25, 0.25, 0.05), winM, -0.25, 0.45, 0.46, 0, 0, 0, false);
    g.position.set(hx, baseTop + 0.3, hz);
    g.rotation.y = -a + PI / 2;
    C.add(g);
  }
  for (let k = 0; k < 4; k++) tree(x + Math.cos(k * 1.6 + 1.2) * 3.6, z + Math.sin(k * 1.6 + 1.2) * 3.6, 0.45);
  // 玻璃（Fresnel：邊位亮、中間透明）
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(R, 48, 32, 0, PI * 2, 0, theta),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uT: { value: 0 } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 wp = modelMatrix*vec4(position,1.); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix*viewMatrix*wp; }',
      fragmentShader: 'uniform float uT; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1. - abs(dot(normalize(vN), vV)), 2.4); float hi = pow(max(dot(normalize(vN), normalize(vec3(-0.4,0.8,0.45))),0.),40.); vec3 c = mix(vec3(0.75,0.9,1.), vec3(1.), f); gl_FragColor = vec4(c, 0.05 + f*0.55 + hi*0.8); }',
    }),
  );
  glass.position.set(x, yc, z);
  glass.renderOrder = 2;
  root.add(glass);
  // 入面嘅雪（打圈飄）
  const N = 260;
  const pr = rng(9);
  const flakes = Array.from({ length: N }, () => ({ a: pr() * PI * 2, rad: 0.4 + pr() * (R - 1.2), y: pr(), sp: 0.3 + pr() * 0.5, ph: pr() * 6 }));
  const pos = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.18, map: dotTexture(), transparent: true, depthWrite: false, opacity: 0.95 }));
  pts.frustumCulled = false;
  pts.renderOrder = 1;
  root.add(pts);
  const yLo = baseTop + 0.4;
  const yHi = yc + R * 0.8;
  updates.push((t) => {
    for (let i = 0; i < N; i++) {
      const f = flakes[i];
      const k = mod(f.y - t * 0.05 * f.sp, 1);
      const yy = yLo + k * (yHi - yLo);
      const maxR = Math.sqrt(Math.max(0.2, R * R - (yy - yc) ** 2)) - 0.4;
      const rad = Math.min(f.rad, maxR);
      const a = f.a + t * f.sp * 0.6;
      pos[i * 3] = x + Math.cos(a) * rad;
      pos[i * 3 + 1] = yy + Math.sin(t + f.ph) * 0.1;
      pos[i * 3 + 2] = z + Math.sin(a) * rad;
    }
    geo.attributes.position.needsUpdate = true;
  });
  addCollider(x, z, SNOWGLOBE_CENTER.r || 6.5);
}

// ---- 🌀 返 Hub 傳送門（大道西頭，望東）----
function buildReturnPortal(root, C, M, updates) {
  const { x, z } = RETURN_PORTAL;
  const iceM = mat(0xbfe6ff, { roughness: 0.15, metalness: 0.1, emissive: 0x2f8fd8, emissiveIntensity: 0.35, flatShading: true });
  const cyan = glow(0x7fdcff, 1.6);
  const W2 = 4; // 一半闊
  const H = 5;
  for (const s of [-1, 1]) {
    put(C, new THREE.BoxGeometry(2.4, 0.8, 2.4), M.stone, x, 0.4, z + s * (W2 + 0.9));
    put(C, new THREE.CylinderGeometry(0.7, 0.85, H, 6), iceM, x, H / 2 + 0.6, z + s * (W2 + 0.9));
    put(C, new THREE.OctahedronGeometry(0.9, 0), cyan, x, H + 1.6, z + s * (W2 + 0.9), 0, 0, 0, false);
    // 細冰晶
    for (let k = 0; k < 3; k++) put(C, new THREE.ConeGeometry(0.35, 1.8 - k * 0.4, 5), iceM, x + (k - 1) * 0.6, 1.0 + k * 0.3, z + s * (W2 + 1.9), 0, 0, s * 0.4, false);
    addCollider(x, z + s * (W2 + 0.9), 1.3);
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(W2 + 0.9, 0.55, 8, 32, PI), iceM);
  arch.position.set(x, H + 0.6, z);
  arch.rotation.y = PI / 2;
  C.add(arch);
  const arch2 = new THREE.Mesh(new THREE.TorusGeometry(W2 + 0.25, 0.14, 6, 40, PI), cyan);
  arch2.position.set(x + 0.1, H + 0.6, z);
  arch2.rotation.y = PI / 2;
  C.add(arch2);
  put(C, new THREE.BoxGeometry(3.4, 0.12, W2 * 2 + 4), cyan, x + 0.4, 0.04, z, 0, 0, 0, false);
  // 漩渦（自己 shader）
  const s = new THREE.Shape();
  s.moveTo(-W2, 0);
  s.lineTo(W2, 0);
  s.lineTo(W2, H);
  s.absarc(0, H, W2, 0, PI, false);
  s.lineTo(-W2, 0);
  const swirl = new THREE.Mesh(
    new THREE.ShapeGeometry(s, 24),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uT: { value: 0 } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float uT; varying vec2 vP; void main(){ vec2 p = vP - vec2(0., ${(H - 0.5).toFixed(1)}); float r = length(p); float a = atan(p.y, p.x);
        float sw = 0.5 + 0.5*sin(a*3. + r*1.8 - uT*3.2); float sw2 = 0.5 + 0.5*sin(a*5. - r*2.6 + uT*2.);
        vec3 c = mix(vec3(0.22,0.55,0.95), vec3(0.85,0.97,1.), sw*0.7 + sw2*0.3);
        c += vec3(1.)*smoothstep(1.2, 0., r)*0.6;
        gl_FragColor = vec4(c, 0.82); }`,
    }),
  );
  swirl.position.set(x + 0.05, 0.6, z);
  swirl.rotation.y = PI / 2;
  root.add(swirl);
  updates.push((t) => (swirl.material.uniforms.uT.value = t));
  const sign = makeSign([{ text: '🏡 Back to the Hub', size: 0.55 }], 7.5, 1.5, THEMES.ice);
  sign.position.set(x + 0.9, H + W2 + 2.6, z);
  sign.rotation.y = PI / 2;
  root.add(sign);
  // 頂上雪花
  const star = new THREE.Group();
  for (let k = 0; k < 3; k++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.4, 0.25), cyan);
    bar.rotation.x = (k / 3) * PI;
    star.add(bar);
  }
  star.position.set(x, H + W2 + 4.6, z);
  root.add(star);
  updates.push((t) => (star.rotation.x = t * 0.6));
}

// =====================================================================
// 4 個生態區
// =====================================================================
function buildZone(root, C, Mz, updates, zn, i) {
  const info = XMAS_BIOME_INFO[i];
  const cx = (zn.rect.minX + zn.rect.maxX) / 2;
  const base = zn.north ? 0 : PI;
  const S = new THREE.Group(); // 唔郁（之後拆入 chunks）
  const L = new THREE.Group(); // 會郁／透明／牌
  for (const g of [S, L]) {
    g.position.set(cx, 0, zn.gate.z);
    g.rotation.y = base;
  }
  root.add(L);
  const s = zn.north ? 1 : -1;
  const Z = {
    zn, S, L, s,
    wx: (lx) => cx + s * lx,
    wz: (d) => zoneZ(zn, d),
    col: (lx, d, rad) => addCollider(cx + s * lx, zoneZ(zn, d), rad),
    face: (lx) => (lx < 0 ? PI / 2 : -PI / 2), // 兩邊嘅嘢望中間
    updates,
  };
  // 地板
  const floorMat = [toyFloor, candyFloor, hamletFloor, citadelFloor][i]();
  const floor = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2, 1, ZONE_DEPTH), floorMat);
  floor.position.set(0, -0.5, -ZONE_DEPTH / 2);
  floor.receiveShadow = true;
  L.add(floor); // 有紋理：唔焊
  [toyZone, candyZone, hamletZone, citadelZone][i](Z, Mz);
  // 閘口
  gateArch(Z, Mz, i, info);
  // 拆入 chunks
  S.updateMatrixWorld(true);
  for (const child of [...S.children]) {
    child.applyMatrix4(S.matrixWorld);
    C.add(child);
  }
}

// ---- 地板物料 ----
function toyFloor() {
  return new THREE.MeshStandardMaterial({ map: plankTex(HALF / 3, ZONE_DEPTH / 6), roughness: 0.7 });
}
function candyFloor() {
  return new THREE.MeshStandardMaterial({ map: frostingTex('#f8bbd0', '#fde4ee', HALF / 5, ZONE_DEPTH / 10), roughness: 0.6 });
}
function hamletFloor() {
  return new THREE.MeshStandardMaterial({ map: snowTex(HALF / 7, ZONE_DEPTH / 14), roughness: 0.92 });
}
function citadelFloor() {
  return new THREE.MeshStandardMaterial({ map: iceTileTex(HALF / 2.5, ZONE_DEPTH / 5), roughness: 0.12, metalness: 0.15 });
}

// ---- 圍牆：本地座標，一幅牆沿住本地 x，入面向 +z；place 擺落三邊 ----
// side：-1 左、1 右、0 最尾
function wallPlacements() {
  return [
    { side: -1, len: ZONE_DEPTH, x: -(HALF + WALL_T / 2), z: -ZONE_DEPTH / 2, ry: PI / 2 },
    { side: 1, len: ZONE_DEPTH, x: HALF + WALL_T / 2, z: -ZONE_DEPTH / 2, ry: -PI / 2 },
    { side: 0, len: HALF * 2 + WALL_T * 2, x: 0, z: -(ZONE_DEPTH + WALL_T / 2), ry: 0 },
  ];
}
function placeWall(parent, w, build) {
  const g = new THREE.Group();
  build(g, w.len, w.side);
  g.position.set(w.x, 0, w.z);
  g.rotation.y = w.ry;
  parent.add(g);
  return g;
}

// 閘口（本地 d = 0；本地 +z = 大道）
function gateArch(Z, M, i, info) {
  const { S, L } = Z;
  const PX = 6.2; // 柱中心
  const beamH = 1.2;
  const beamY = GATE_BEAM_Y - beamH / 2;
  const themes = [THEMES.red, THEMES.pink, THEMES.orange, THEMES.ice];
  if (i === 0) {
    const atlas = letterMat();
    const rb = rng(31);
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 3; k++) add(S, letterBox(2.75, rb), atlas, sx * PX, 1.375 + k * 2.75, 0, 0, k * 0.12 - 0.12, 0);
      add(S, letterBox(1.5, rb), atlas, sx * PX, beamY + beamH + 0.75, 0, PI / 4, PI / 4, 0, false);
    }
    add(S, new THREE.BoxGeometry(PX * 2 + 3, beamH, 1.8), mat(0xf6c344, { roughness: 0.5 }), 0, beamY, 0);
    for (let k = -7; k <= 7; k++) add(S, new THREE.BoxGeometry(0.12, k % 2 ? 0.35 : 0.6, 0.04), mat(0x5d4037), k * 0.95, beamY + 0.3, 0.92, 0, 0, 0, false);
  } else if (i === 1) {
    const stripe = candyStripeMat();
    for (const sx of [-1, 1]) {
      add(S, new THREE.CylinderGeometry(1.0, 1.0, GATE_BEAM_Y + 0.4, 16), stripe, sx * PX, (GATE_BEAM_Y + 0.4) / 2, 0);
      const hook = add(S, new THREE.TorusGeometry(1.4, 1.0, 10, 20, PI), stripe, sx * PX - sx * 1.4, GATE_BEAM_Y + 0.4, 0, 0, sx > 0 ? 0 : PI, 0, false);
      hook.scale.set(1, 0.9, 1);
      for (let k = 0; k < 4; k++) add(S, new THREE.SphereGeometry(0.9 - k * 0.1, 10, 8), mat([0xff5c8a, 0x7ee0c3, 0xffd54f, 0xb388ff][k]), sx * (PX + 0.2), 0.6 + k * 0.1, 1.4 - k * 0.9, 0, 0, 0, false);
    }
    const choc = mat(0x5a2f17, { roughness: 0.45 });
    add(S, new THREE.BoxGeometry(PX * 2 + 1, beamH, 1.8), choc, 0, beamY, 0);
    for (let k = -5; k <= 5; k++) add(S, new THREE.BoxGeometry(0.12, beamH * 0.8, 1.9), mat(0x3e1f0e), k * 1.15, beamY, 0, 0, 0, 0, false);
    const icing = mat(0xffc1dc, { roughness: 0.4 });
    for (let k = -6; k <= 6; k++) {
      const len = 0.4 + ((k * 7 + 3) % 5) * 0.18;
      for (const zz of [0.85, -0.85]) {
        add(S, new THREE.CylinderGeometry(0.16, 0.16, len, 6), icing, k * 0.95, beamY - beamH / 2 - len / 2 + 0.05, zz, 0, 0, 0, false);
        add(S, new THREE.SphereGeometry(0.16, 6, 4), icing, k * 0.95, beamY - beamH / 2 - len + 0.05, zz, 0, 0, 0, false);
      }
    }
  } else if (i === 2) {
    const logM = mat(0x7a4a26, { roughness: 0.9 });
    const stoneM = mat(0x9aa4b0, { roughness: 0.9, flatShading: true });
    for (const sx of [-1, 1]) {
      add(S, new THREE.BoxGeometry(2.6, 1.6, 2.6), stoneM, sx * PX, 0.8, 0);
      add(S, new THREE.CylinderGeometry(0.85, 0.95, GATE_BEAM_Y - 1.6, 10), logM, sx * PX, 1.6 + (GATE_BEAM_Y - 1.6) / 2, 0);
      add(S, new THREE.CylinderGeometry(1.0, 0.85, 0.5, 10), M.snow, sx * PX, GATE_BEAM_Y + 0.25, 0, 0, 0, 0, false);
      // 花環（兩面）
      for (const zz of [1.0, -1.0]) {
        add(S, new THREE.TorusGeometry(0.7, 0.24, 8, 18), M.green, sx * PX, 4.6, zz, 0, 0, 0, false);
        add(S, new THREE.SphereGeometry(0.2, 8, 6), M.red, sx * PX, 4.0, zz, 0, 0, 0, false);
        for (let k = 0; k < 6; k++) add(S, new THREE.IcosahedronGeometry(0.1, 0), M.red, sx * PX + Math.cos(k) * 0.7, 4.6 + Math.sin(k) * 0.7, zz * 1.2, 0, 0, 0, false);
      }
    }
    add(S, new THREE.BoxGeometry(PX * 2 + 3, beamH, 1.6), logM, 0, beamY, 0);
    for (const sx of [-1, 1]) add(S, new THREE.BoxGeometry(2.2, 0.35, 1.8), M.snow, sx * (PX + 0.6), GATE_BEAM_Y + 0.1, 0, 0, 0, 0, false);
    // 橫樑下面一串燈
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-PX + 1, beamY - 0.6, 0.85), new THREE.Vector3(0, beamY - 1.6, 0.95), new THREE.Vector3(PX - 1, beamY - 0.6, 0.85));
    for (let k = 1; k < 14; k++) {
      const p = curve.getPoint(k / 14);
      add(S, new THREE.IcosahedronGeometry(0.14, 0), M.bulbs[k % 4], p.x, p.y, p.z, 0, 0, 0, false);
    }
  } else {
    const iceM = mat(0xcbeaff, { roughness: 0.1, metalness: 0.1, emissive: 0x2a7fd0, emissiveIntensity: 0.35, flatShading: true });
    const cy = glow(0x7fdcff, 1.6, { flatShading: true });
    for (const sx of [-1, 1]) {
      add(S, new THREE.CylinderGeometry(1.1, 1.3, GATE_BEAM_Y, 6), iceM, sx * PX, GATE_BEAM_Y / 2, 0);
      add(S, new THREE.ConeGeometry(1.1, 3.2, 6), iceM, sx * PX, GATE_BEAM_Y + 1.6, 0, 0, 0, 0, false);
      add(S, new THREE.BoxGeometry(0.25, GATE_BEAM_Y - 1.4, 0.25), cy, sx * PX, GATE_BEAM_Y / 2, 1.2, 0, 0, 0, false);
      add(S, new THREE.BoxGeometry(0.25, GATE_BEAM_Y - 1.4, 0.25), cy, sx * PX, GATE_BEAM_Y / 2, -1.2, 0, 0, 0, false);
      for (let k = 0; k < 3; k++) add(S, new THREE.ConeGeometry(0.4, 2.2 - k * 0.5, 5), iceM, sx * (PX + 1.4), 1 + k * 0.2, (k - 1) * 0.9, 0, 0, -sx * 0.35, false);
    }
    add(S, new THREE.BoxGeometry(PX * 2 + 2, beamH, 1.8), iceM, 0, beamY, 0);
    add(S, new THREE.BoxGeometry(PX * 2 + 2.1, 0.18, 1.85), cy, 0, beamY - beamH / 2 + 0.1, 0, 0, 0, 0, false);
    for (let k = -6; k <= 6; k++) for (const zz of [0.8, -0.8]) add(S, new THREE.ConeGeometry(0.16, 0.6 + ((k * 5 + 7) % 4) * 0.25, 5), iceM, k * 1.0, beamY - beamH / 2 - 0.4, zz, PI, 0, 0, false);
  }
  for (const sx of [-1, 1]) Z.col(sx * PX, 0, 1.6);
  // 區名橫額（大道嗰面 + 入面嗰面）
  const num = info.name.split(' - ')[0];
  for (const side of [1, -1]) {
    const sign = makeSign([{ text: `${info.emoji} ${num}`, size: 0.26 }, { text: info.short, size: 0.4 }], 9, 1.9, themes[i]);
    sign.position.set(0, beamY - beamH / 2 - 1.15, side * 0.98);
    sign.rotation.y = side > 0 ? 0 : PI;
    sign.material.side = THREE.FrontSide; // 背面唔好見到反轉字
    L.add(sign);
  }
}

let _letterMat = null;
const letterMat = () => (_letterMat ||= new THREE.MeshStandardMaterial({ map: letterAtlas(), roughness: 0.55 }));
let _candyStripe = null;
const candyStripeMat = () => (_candyStripe ||= new THREE.MeshStandardMaterial({ map: stripeTex('#e53935', '#ffffff', true, 3), roughness: 0.3 }));

// 地上平面貼紙（唔擋路）
function decal(parent, geo, m, lx, d, y = 0.02, rot = 0) {
  return add(parent, geo, m, lx, y, -d, -PI / 2, 0, rot, false);
}
// 兩邊條（side strip）揀位：lx 喺 ±(MID + pad … HALF - pad)
const sideX = (side, r, pad = 2.2) => side * (MID + pad + r() * (SIDE_STRIP - pad * 2));

// =====================================================================
// 🪖 Biome 11 Clockwork Toyworks
// =====================================================================
function toyZone(Z, M) {
  const { S, L } = Z;
  const r = rng(1111);
  const atlas = letterMat();
  const brass = mat(0xd4a64a, { metalness: 0.8, roughness: 0.3 });
  const silver = mat(0xb8c4cc, { metalness: 0.85, roughness: 0.3 });
  const paint = [mat(0xe53935), mat(0x1e88e5), mat(0x43a047), mat(0xfdd835), mat(0x8e24aa)];
  // 中間格仔地氈 + 金邊
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(84, 128), new THREE.MeshStandardMaterial({ map: checkerTex(84 / 6, 128 / 6), roughness: 0.85 }));
  rug.rotation.x = -PI / 2;
  rug.position.set(0, 0.015, -(4 + 64));
  rug.receiveShadow = true;
  L.add(rug);
  for (const sx of [-1, 1]) add(S, new THREE.BoxGeometry(0.6, 0.05, 128.6), M.gold, sx * 42.2, 0.03, -68, 0, 0, 0, false);
  for (const dd of [4, 132]) add(S, new THREE.BoxGeometry(85, 0.05, 0.6), M.gold, 0, 0.03, -dd, 0, 0, 0, false);

  // 圍牆：一層層大積木（3 層，高 12 米）
  for (const w of wallPlacements()) {
    placeWall(S, w, (g, len) => {
      const bs = 4;
      for (let row = 0; row < 3; row++) {
        const off = row % 2 ? bs / 2 : 0;
        for (let x = -len / 2 - off; x < len / 2; x += bs) {
          const cx = Math.max(-len / 2 + bs / 2, Math.min(len / 2 - bs / 2, x + bs / 2));
          add(g, letterBox(bs, r), atlas, cx, bs / 2 + row * bs, 0, 0, (r() - 0.5) * 0.06, 0, row === 2);
        }
      }
      // 頂上幾粒細積木 + 三角積木
      for (let x = -len / 2 + 3; x < len / 2 - 2; x += 7 + r() * 6) {
        if (r() < 0.5) add(g, letterBox(2.4, r), atlas, x, 13.2, (r() - 0.5) * 1.5, 0, r(), 0);
        else add(g, new THREE.ConeGeometry(1.6, 2.6, 4), paint[Math.floor(r() * 5)], x, 13.3, 0, 0, PI / 4, 0);
      }
    });
  }
  // 🕰️ 牆上齒輪（會轉）
  const gGeo = gearGeo(12);
  const gGeo2 = gearGeo(9);
  const gears = [];
  const gearSpots = [];
  for (const side of [-1, 1]) for (let d = 18; d < 140; d += 24 + r() * 8) gearSpots.push({ side, d });
  gearSpots.forEach(({ side, d }, k) => {
    const rad = 1.8 + r() * 1.6;
    const y = 5 + r() * 5;
    const m = new THREE.Mesh(k % 2 ? gGeo2 : gGeo, k % 3 ? brass : silver);
    m.scale.set(rad, rad, 1.4);
    m.position.set(side * (HALF - 0.25), y, -d);
    m.rotation.y = PI / 2;
    L.add(m);
    gears.push({ m, sp: (k % 2 ? 1 : -1) * (0.6 / rad) });
    // 隔籬一個細齒輪咬住
    const m2 = new THREE.Mesh(gGeo2, k % 3 ? silver : brass);
    const r2 = rad * 0.55;
    m2.scale.set(r2, r2, 1.4);
    m2.position.set(side * (HALF - 0.3), y + (rad + r2) * 0.62, -d + (rad + r2) * 0.75 * (k % 2 ? 1 : -1));
    m2.rotation.y = PI / 2;
    L.add(m2);
    gears.push({ m: m2, sp: -(0.6 / rad) * (rad / r2) * (k % 2 ? 1 : -1), off: 0.3 });
    add(S, new THREE.CylinderGeometry(0.35, 0.35, 0.8, 10), brass, side * (HALF - 0.4), y, -d, 0, 0, PI / 2, false);
  });
  // 最尾牆上一個大齒輪
  const big = new THREE.Mesh(gGeo, brass);
  big.scale.set(5, 5, 2);
  big.position.set(0, 7.5, -(ZONE_DEPTH - 0.4));
  L.add(big);
  gears.push({ m: big, sp: 0.12, axis: 'z' });
  Z.updates.push((t) => gears.forEach((g) => (g.axis === 'z' ? (g.m.rotation.z = t * g.sp) : (g.m.rotation.x = t * g.sp + (g.off || 0)))));

  // 🔑 發條匙（插喺牆上，會轉）
  const keys = [];
  const keyAt = (lx, y, d, axisX, scale) => {
    const k = new THREE.Group();
    add(k, new THREE.CylinderGeometry(0.25, 0.25, 2.2, 10), brass, 0, 0, 0, 0, 0, PI / 2, false);
    for (const sy of [-1, 1]) {
      const loop = add(k, new THREE.TorusGeometry(0.9, 0.28, 8, 20), brass, 1.4, sy * 0.85, 0, 0, 0, 0, false);
      loop.scale.set(0.8, 1, 1);
    }
    add(k, new THREE.SphereGeometry(0.4, 10, 8), brass, 1.2, 0, 0, 0, 0, 0, false);
    k.scale.setScalar(scale);
    k.position.set(lx, y, -d);
    if (!axisX) k.rotation.y = lx < 0 ? 0 : PI;
    L.add(k);
    keys.push(k);
  };
  for (const [side, d] of [[-1, 40], [1, 66], [-1, 102], [1, 120]]) keyAt(side * (HALF - 1.3), 6.5, d, false, 1.6);
  Z.updates.push((t) => keys.forEach((k, i) => (k.rotation.x = t * 1.2 + i)));

  // 兩邊條：積木堆、哨兵亭、緞帶線轆、鼓
  const sentry = (lx, d) => {
    const g = new THREE.Group();
    const sm = new THREE.MeshStandardMaterial({ map: stripeTex('#c62828', '#fff3e0', false, 4), roughness: 0.5 });
    add(g, new THREE.CylinderGeometry(1.6, 1.6, 4.4, 12), sm, 0, 2.2, 0);
    add(g, new THREE.ConeGeometry(2.0, 2.2, 12), mat(0x1e88e5), 0, 5.5, 0);
    add(g, new THREE.SphereGeometry(0.35, 10, 8), M.gold, 0, 6.8, 0, 0, 0, 0, false);
    add(g, new THREE.BoxGeometry(1.6, 2.8, 0.2), mat(0x3e2723), 0, 1.6, 1.52, 0, 0, 0, false);
    add(g, new THREE.TorusGeometry(1.62, 0.12, 6, 24), M.gold, 0, 4.4, 0, PI / 2, 0, 0, false);
    g.position.set(lx, 0, -d);
    g.rotation.y = Z.face(lx);
    S.add(g);
    Z.col(lx, d, 2);
  };
  const spool = (lx, d) => {
    const g = new THREE.Group();
    const c = [0xe91e63, 0x00bcd4, 0x8bc34a, 0xffc107][Math.floor(r() * 4)];
    add(g, new THREE.CylinderGeometry(1.6, 1.6, 0.4, 20), M.wood, 0, 0.2, 0);
    add(g, new THREE.CylinderGeometry(1.15, 1.15, 2.2, 20), mat(c, { roughness: 0.45 }), 0, 1.5, 0);
    add(g, new THREE.CylinderGeometry(1.6, 1.6, 0.4, 20), M.wood, 0, 2.8, 0);
    add(g, new THREE.BoxGeometry(0.9, 0.04, 3), mat(c, { roughness: 0.45 }), 1.2, 0.03, 1.6, 0, 0.5, 0, false);
    g.position.set(lx, 0, -d);
    S.add(g);
    Z.col(lx, d, 1.7);
  };
  const drum = (lx, d) => {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(1.4, 1.4, 1.8, 20), mat(0xd32f2f), 0, 0.9, 0);
    for (const y of [0.1, 1.7]) add(g, new THREE.CylinderGeometry(1.48, 1.48, 0.2, 20), M.gold, 0, y, 0, 0, 0, 0, false);
    add(g, new THREE.CylinderGeometry(1.36, 1.36, 0.04, 20), mat(0xfff8e1), 0, 1.82, 0, 0, 0, 0, false);
    for (let k = 0; k < 8; k++) add(g, new THREE.BoxGeometry(0.06, 1.6, 0.06), M.white, Math.cos((k / 8) * PI * 2) * 1.42, 0.9, Math.sin((k / 8) * PI * 2) * 1.42, 0, 0, (k % 2 ? 0.5 : -0.5), false);
    g.position.set(lx, 0, -d);
    S.add(g);
    Z.col(lx, d, 1.5);
  };
  const stack = (lx, d) => {
    const n = 2 + Math.floor(r() * 2);
    let y = 0;
    for (let k = 0; k < n; k++) {
      const s = 3.2 - k * 0.6;
      add(S, letterBox(s, r), atlas, lx + (r() - 0.5) * 0.6, y + s / 2, -d + (r() - 0.5) * 0.6, 0, r() * 0.6, 0);
      y += s;
    }
    Z.col(lx, d, 2.2);
  };
  // 🕰️ 大鐘樓（左邊條入面）
  clockTower(Z, M, -50, 92, brass);
  const plan = [
    [-1, 14, sentry], [1, 14, sentry], [-1, 32, stack], [1, 28, spool], [-1, 50, drum], [1, 44, stack], [-1, 64, spool], [1, 60, drum],
    [1, 78, sentry], [-1, 76, stack], [1, 96, spool], [1, 112, stack], [-1, 116, drum], [-1, 128, spool], [1, 130, sentry],
  ];
  for (const [side, d, fn] of plan) fn(side * 50, d);

  // 最尾：🚂 玩具火車路軌（打圈）+ 火車會行
  toyTrain(Z, M, brass);

  // 中間地上：彈珠、細積木（平、唔擋）
  const marble = new THREE.SphereGeometry(0.28, 8, 6);
  const marbleMats = [glow(0x4fc3f7, 0.4, { roughness: 0.1 }), glow(0xff8a80, 0.4, { roughness: 0.1 }), glow(0xffe082, 0.4, { roughness: 0.1 })];
  for (let k = 0; k < 40; k++) {
    const lx = (r() - 0.5) * 84;
    const d = 8 + r() * 120;
    add(S, marble, marbleMats[k % 3], lx, 0.28, -d, 0, 0, 0, false);
  }
  for (let k = 0; k < 14; k++) add(S, letterBox(0.6, r), atlas, (r() - 0.5) * 84, 0.3, -(8 + r() * 120), 0, r() * 3, 0, false);
}

function clockTower(Z, M, lx, d, brass) {
  const g = new THREE.Group();
  const red = mat(0xb23a2e, { roughness: 0.7 });
  const cream = mat(0xfff3d6, { roughness: 0.7 });
  add(g, new THREE.BoxGeometry(8, 3, 8), cream, 0, 1.5, 0);
  add(g, new THREE.BoxGeometry(6.4, 16, 6.4), red, 0, 11, 0);
  for (let y = 5; y < 19; y += 3.5) add(g, new THREE.BoxGeometry(6.7, 0.4, 6.7), cream, 0, y, 0, 0, 0, 0, false);
  add(g, new THREE.BoxGeometry(7.6, 6, 7.6), cream, 0, 22, 0);
  const cm = new THREE.MeshStandardMaterial({ map: clockTex(), roughness: 0.5, emissive: 0xfff3c0, emissiveIntensity: 0.25, emissiveMap: clockTex() });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * PI * 2;
    add(g, new THREE.CircleGeometry(2.5, 32), cm, Math.sin(a) * 3.82, 22, Math.cos(a) * 3.82, 0, a, 0, false);
    add(g, new THREE.TorusGeometry(2.55, 0.22, 6, 32), brass, Math.sin(a) * 3.85, 22, Math.cos(a) * 3.85, 0, a, 0, false);
  }
  add(g, new THREE.ConeGeometry(6, 6, 4), mat(0x1565c0, { roughness: 0.5 }), 0, 28, 0, 0, PI / 4, 0);
  add(g, new THREE.CylinderGeometry(0.15, 0.15, 3, 6), brass, 0, 32, 0, 0, 0, 0, false);
  add(g, new THREE.SphereGeometry(0.6, 12, 8), M.gold, 0, 33.5, 0, 0, 0, 0, false);
  for (let k = 0; k < 4; k++) add(g, new THREE.ConeGeometry(0.8, 2.4, 4), mat(0x1565c0), (k % 2 ? 1 : -1) * 3.6, 26.2, (k < 2 ? 1 : -1) * 3.6, 0, PI / 4, 0, false);
  g.position.set(lx, 0, -d);
  g.rotation.y = Z.face(lx);
  Z.S.add(g);
  Z.col(lx, d, 5);
  // 指針（望中間嗰面，會郁）
  const hands = new THREE.Group();
  const hm = mat(0x3e2723);
  const hr = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.4, 0.08), hm);
  hr.geometry.translate(0, 0.6, 0);
  const mn = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.1, 0.08), hm);
  mn.geometry.translate(0, 0.95, 0);
  hands.add(hr, mn);
  // 本地：鐘面 +z 面（group 已經轉咗望中間）→ 用同一個轉法
  const holder = new THREE.Group();
  holder.position.set(lx, 22, -d);
  holder.rotation.y = Z.face(lx);
  hands.position.set(0, 0, 3.95);
  holder.add(hands);
  Z.L.add(holder);
  Z.updates.push((t) => {
    mn.rotation.z = -t * 0.5;
    hr.rotation.z = -t * 0.5 / 12 - 1;
  });
}

function toyTrain(Z, M, brass) {
  const { S, L } = Z;
  const A = 38;
  const B = 4.6;
  const DC = 143; // 中心 d
  const ell = (u, da = 0, db = 0) => new THREE.Vector3(Math.cos(u) * (A + da), 0, -DC + Math.sin(u) * (B + db));
  const railM = mat(0x9e9e9e, { metalness: 0.8, roughness: 0.3 });
  for (const off of [-0.55, 0.55]) {
    const pts = [];
    for (let k = 0; k < 96; k++) pts.push(ell((k / 96) * PI * 2, off, off).setY(0.18));
    add(S, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 160, 0.09, 4, true), railM, 0, 0, 0, 0, 0, 0, false);
  }
  const sleeper = new THREE.BoxGeometry(0.35, 0.12, 1.6);
  for (let k = 0; k < 110; k++) {
    const u = (k / 110) * PI * 2;
    const p = ell(u);
    const tg = new THREE.Vector3(-Math.sin(u) * A, 0, Math.cos(u) * B);
    add(S, sleeper, M.darkWood, p.x, 0.06, p.z, 0, -Math.atan2(tg.z, tg.x), 0, false);
  }
  // 路軌中間：一個玩具小鎮（細屋 + 樹）
  const houseCols = [0xffcc80, 0x90caf9, 0xef9a9a, 0xc5e1a5];
  for (let k = 0; k < 6; k++) {
    const x = -26 + k * 10.4;
    const hg = new THREE.Group();
    add(hg, new THREE.BoxGeometry(2.4, 1.8, 2), mat(houseCols[k % 4]), 0, 0.9, 0, 0, 0, 0, false);
    add(hg, roofGeo(2.9, 1.3, 2.3), M.red, 0, 1.8, 0, 0, 0, 0, false);
    add(hg, roofGeo(3.0, 0.5, 2.4), M.snow, 0, 2.6, 0, 0, 0, 0, false);
    hg.position.set(x, 0, -DC);
    S.add(hg);
    add(S, new THREE.ConeGeometry(0.8, 2.2, 7), M.green, x + 5, 1.1, -DC, 0, 0, 0, false);
  }
  // 火車
  const train = [];
  const car = (kind, c) => {
    const g = new THREE.Group();
    const body = mat(c, { roughness: 0.4 });
    if (kind === 'engine') {
      add(g, new THREE.CylinderGeometry(0.7, 0.7, 2.4, 14), body, 0.3, 1.2, 0, 0, 0, PI / 2);
      add(g, new THREE.BoxGeometry(1.4, 1.8, 1.5), mat(0x1e88e5), -1.2, 1.4, 0);
      add(g, new THREE.BoxGeometry(1.7, 0.2, 1.8), M.gold, -1.2, 2.4, 0, 0, 0, 0, false);
      add(g, new THREE.CylinderGeometry(0.22, 0.32, 0.9, 10), mat(0x212121), 1.0, 2.2, 0, 0, 0, 0, false);
      add(g, new THREE.SphereGeometry(0.25, 8, 6), glow(0xffe08a, 1.8), 1.55, 1.3, 0, 0, 0, 0, false);
      add(g, new THREE.ConeGeometry(0.6, 0.6, 4), M.red, 1.65, 0.55, 0, 0, 0, -PI / 2, false);
    } else {
      add(g, new THREE.BoxGeometry(2.4, 1.1, 1.4), body, 0, 1.0, 0);
      add(g, new THREE.BoxGeometry(2.5, 0.12, 1.5), M.gold, 0, 1.6, 0, 0, 0, 0, false);
      const present = add(g, new THREE.BoxGeometry(0.9, 0.9, 0.9), mat([0x43a047, 0xfdd835, 0x8e24aa][train.length % 3]), 0, 2.05, 0, 0, 0.4, 0, false);
      present.rotation.y = 0.4;
    }
    for (const sx of [-0.8, 0.8]) for (const sz of [-0.72, 0.72]) add(g, new THREE.CylinderGeometry(0.38, 0.38, 0.14, 12), mat(0x212121), sx, 0.42, sz, PI / 2, 0, 0, false);
    L.add(g);
    train.push(g);
  };
  car('engine', 0xd32f2f);
  car('car', 0xfbc02d);
  car('car', 0x43a047);
  car('car', 0x8e24aa);
  const perim = PI * (3 * (A + B) - Math.sqrt((3 * A + B) * (A + 3 * B)));
  Z.updates.push((t) => {
    const u0 = (t * 5) / perim * PI * 2; // 每秒 5 米
    train.forEach((g, k) => {
      const u = u0 - (k * 3.0) / perim * PI * 2 * 1.0;
      const p = ell(u);
      g.position.set(p.x, 0.05, p.z);
      const tx = -Math.sin(u) * A;
      const tz = Math.cos(u) * B;
      g.rotation.y = -Math.atan2(tz, tx);
    });
  });
}

// =====================================================================
// 🍭 Biome 12 Gumdrop Grove
// =====================================================================
function candyZone(Z, M) {
  const { S, L } = Z;
  const r = rng(1212);
  const stripe = candyStripeMat();
  const wafer = new THREE.MeshStandardMaterial({ map: waferTex(1, 1), roughness: 0.8 });
  const frostCols = [0xff8fbf, 0xfff0f6, 0x9ff0d4];
  const frostM = frostCols.map((c) => mat(c, { roughness: 0.4 }));
  const gumCols = [0xff5252, 0x69f0ae, 0xffd740, 0xb388ff, 0xff9100, 0x40c4ff];
  const gumM = gumCols.map((c) => mat(c, { roughness: 0.25, emissive: c, emissiveIntensity: 0.12 }));
  const stick = mat(0xfffbf2, { roughness: 0.6 });
  const swirlMats = [['#e53935', '#ffffff'], ['#8e24aa', '#f8bbd0'], ['#00acc1', '#fff59d'], ['#43a047', '#ffffff']].map(([a, b]) => new THREE.MeshStandardMaterial({ map: swirlTex(a, b), roughness: 0.25 }));
  const cotton = [0xffb3d9, 0xb3e5fc, 0xe1bee7, 0xfff59d].map((c) => mat(c, { roughness: 0.95, emissive: c, emissiveIntensity: 0.12 }));

  // 薄荷綠糖霜一撻撻（平）
  const mint = new THREE.MeshStandardMaterial({ map: frostingTex('#b9f6df', '#e8fff6', 2, 2, 8), roughness: 0.6, transparent: true, alphaMap: blobAlpha(), depthWrite: false });
  for (let k = 0; k < 16; k++) {
    const g = new THREE.CircleGeometry(4 + r() * 6, 24);
    decal(S, g, mint, (r() - 0.5) * 100, 6 + r() * 138, 0.012, r() * 6);
  }
  // 地上大薄荷糖（平）
  const discGeo = new THREE.CylinderGeometry(0.9, 0.9, 0.08, 24);
  for (let k = 0; k < 34; k++) add(S, discGeo, swirlMats[k % 4], (r() - 0.5) * 88, 0.04, -(6 + r() * 124), 0, r() * 6, 0, false);

  // 圍牆：威化餅 + 粉紅糖霜頂 + 滴落 + 大拐杖糖
  for (const w of wallPlacements()) {
    placeWall(S, w, (g, len) => {
      const H = 11;
      const wg = new THREE.BoxGeometry(len, H, WALL_T);
      const uv = wg.attributes.uv;
      for (let i2 = 0; i2 < uv.count; i2++) uv.setXY(i2, uv.getX(i2) * (len / 3), uv.getY(i2) * (H / 3));
      add(g, wg, wafer, 0, H / 2, 0);
      add(g, new THREE.BoxGeometry(len + 0.4, 1.2, WALL_T + 0.6), frostM[0], 0, H + 0.5, 0);
      for (let x = -len / 2 + 1; x < len / 2; x += 1.4 + r() * 1.2) {
        const l = 0.6 + r() * 2.4;
        add(g, new THREE.CylinderGeometry(0.32, 0.32, l, 8), frostM[0], x, H - l / 2, WALL_T / 2 + 0.2, 0, 0, 0, false);
        add(g, new THREE.SphereGeometry(0.32, 6, 4), frostM[0], x, H - l, WALL_T / 2 + 0.2, 0, 0, 0, false);
      }
      // 頂上糖果
      for (let x = -len / 2 + 2; x < len / 2 - 1; x += 3 + r() * 4) add(g, new THREE.SphereGeometry(0.6 + r() * 0.5, 10, 6, 0, PI * 2, 0, PI / 2), gumM[Math.floor(r() * gumM.length)], x, H + 1.1, (r() - 0.5) * 2.5, 0, 0, 0, false);
      // 大拐杖糖（靠住牆）
      for (let x = -len / 2 + 8; x < len / 2 - 4; x += 16) {
        add(g, new THREE.CylinderGeometry(0.7, 0.7, 13, 14), stripe, x, 6.5, WALL_T / 2 + 0.9);
        add(g, new THREE.TorusGeometry(1.5, 0.7, 10, 18, PI), stripe, x + 1.5, 13, WALL_T / 2 + 0.9, 0, 0, 0, false);
      }
    });
  }

  // 🍭 波板糖樹
  const lolly = (lx, d, s) => {
    add(S, new THREE.CylinderGeometry(0.22 * s, 0.25 * s, 5 * s, 8), stick, lx, 2.5 * s, -d);
    const disc = add(S, new THREE.CylinderGeometry(2.0 * s, 2.0 * s, 0.6 * s, 28), swirlMats[Math.floor(r() * 4)], lx, 5 * s + 1.6 * s, -d, PI / 2, 0, 0);
    disc.rotation.set(PI / 2, Z.face(lx) + (r() - 0.5) * 0.8, 0, 'YXZ');
    add(S, new THREE.TorusGeometry(0.4 * s, 0.12 * s, 6, 12), mat(0xff80ab), lx, 5 * s, -d, PI / 2, 0, 0, false);
    Z.col(lx, d, 0.6);
  };
  // ☁️ 棉花糖樹
  const cottonTree = (lx, d, s) => {
    add(S, new THREE.CylinderGeometry(0.18 * s, 0.28 * s, 4.5 * s, 7), stick, lx, 2.25 * s, -d);
    const m = cotton[Math.floor(r() * 4)];
    for (let k = 0; k < 5; k++) add(S, new THREE.IcosahedronGeometry((1.3 + r() * 0.9) * s, 1), m, lx + (r() - 0.5) * 2.4 * s, (4.8 + r() * 1.8) * s, -d + (r() - 0.5) * 2.4 * s, r(), r(), 0);
    Z.col(lx, d, 0.8);
  };
  // 🟢 啫喱糖叢
  const gumdrop = (lx, d, s) => {
    const m = gumM[Math.floor(r() * gumM.length)];
    const g = add(S, new THREE.SphereGeometry(1.2 * s, 16, 10, 0, PI * 2, 0, PI / 2), m, lx, 0, -d);
    g.scale.y = 1.15;
    // 糖粒
    for (let k = 0; k < 6; k++) {
      const a = r() * PI * 2;
      const b = r() * 1.2;
      add(S, new THREE.BoxGeometry(0.12, 0.12, 0.12), M.white, lx + Math.cos(a) * Math.sin(b) * 1.18 * s, Math.cos(b) * 1.36 * s, -d + Math.sin(a) * Math.sin(b) * 1.18 * s, r(), r(), 0, false);
    }
    if (s > 0.9) Z.col(lx, d, 1.1 * s);
  };
  // 兩邊條
  for (const side of [-1, 1]) {
    for (let d = 8; d < 146; d += 7 + r() * 4) {
      const k = r();
      const lx = sideX(side, r);
      if (k < 0.4) lolly(lx, d, 0.9 + r() * 0.5);
      else if (k < 0.75) cottonTree(lx, d, 0.9 + r() * 0.4);
      else gumdrop(lx, d, 1 + r() * 0.6);
      // 細啫喱糖
      gumdrop(side * (MID + 0.8 + r() * 1.5), d + 3, 0.45 + r() * 0.25);
    }
    // 🍬 拐杖糖圍欄（矮，唔擋）
    for (let d = 6; d < 140; d += 1.4) {
      if (r() < 0.12) continue;
      const lx = side * (MID - 0.2);
      add(S, new THREE.CylinderGeometry(0.1, 0.1, 1.1, 6), stripe, lx, 0.55, -d, 0, 0, 0, false);
      add(S, new THREE.TorusGeometry(0.22, 0.1, 5, 8, PI), stripe, lx, 1.1, -d - 0.22 * side, 0, PI / 2, 0, false);
    }
  }
  // 🍫 朱古力河（最尾，Boss 後面）
  const choco = chocoTex();
  choco.repeat.set(10, 1);
  const riverM = new THREE.MeshStandardMaterial({ map: choco, roughness: 0.25, metalness: 0.1 });
  const pts = [];
  for (let k = 0; k <= 40; k++) {
    const lx = -HALF + (k / 40) * HALF * 2;
    pts.push([lx, 143 + Math.sin(k * 0.5) * 1.6]);
  }
  const rg = new THREE.BufferGeometry();
  const v = [];
  const uvs = [];
  const idx = [];
  pts.forEach(([lx, d], k) => {
    v.push(lx, 0.03, -(d - 2.6), lx, 0.03, -(d + 2.6));
    uvs.push(k / 40, 0, k / 40, 1);
    if (k < 40) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  });
  rg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  rg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  rg.setIndex(idx);
  rg.computeVertexNormals();
  const river = new THREE.Mesh(rg, riverM);
  river.receiveShadow = true;
  L.add(river);
  // 河邊糖霜
  pts.forEach(([lx, d], k) => {
    if (k % 2) return;
    for (const e of [-2.9, 2.9]) add(S, new THREE.SphereGeometry(0.55, 8, 5, 0, PI * 2, 0, PI / 2), frostM[1], lx, 0, -(d + e), 0, 0, 0, false);
  });
  // 小橋（威化餅）
  for (const lx of [-22, 22]) {
    const k = Math.round(((lx + HALF) / (HALF * 2)) * 40);
    add(S, new THREE.BoxGeometry(4, 0.35, 7), wafer, lx, 0.2, -pts[k][1]);
  }
  Z.updates.push((t) => (choco.offset.x = -t * 0.08));
  // 最尾河後面：大棉花糖樹 + 波板糖
  for (let lx = -48; lx <= 48; lx += 12) (Math.abs(lx) % 24 ? cottonTree : lolly)(lx + (r() - 0.5) * 3, 148, 1.2);
}
let _blob = null;
function blobAlpha() {
  if (_blob) return _blob;
  _blob = tex(128, (g, S) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, S, S);
    const grd = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S / 2);
    grd.addColorStop(0, '#fff');
    grd.addColorStop(1, '#000');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
  }, 1, 1, { srgb: false });
  return _blob;
}

// =====================================================================
// 🏡 Biome 13 Hearthglow Hamlet
// =====================================================================
function hamletZone(Z, M) {
  const { S, L } = Z;
  const r = rng(1313);
  const rock = mat(0x8a96a6, { flatShading: true, roughness: 0.9 });
  const rock2 = mat(0x6f7b8c, { flatShading: true, roughness: 0.9 });
  const trunk = mat(0x5d4037, { roughness: 0.9 });
  const pineM = [mat(0x2e6b47, { flatShading: true }), mat(0x24583b, { flatShading: true })];
  const plaster = [mat(0xfff3e0), mat(0xf5e1c8), mat(0xe8f0f8), mat(0xfde2d6)];
  const roofs = [mat(0xa63d32), mat(0x3d5a80), mat(0x5d7d4a), mat(0x7b4b94)];
  const winM = glow(0xffc36b, 1.7);
  const timber = mat(0x5d4037);
  const pine = (parent, x, z, s, y = 0) => {
    add(parent, new THREE.CylinderGeometry(0.25 * s, 0.35 * s, 1.6 * s, 6), trunk, x, y + 0.8 * s, z, 0, 0, 0, false);
    for (let k = 0; k < 3; k++) {
      add(parent, new THREE.ConeGeometry((2.2 - k * 0.55) * s, 2.4 * s, 8), pineM[k % 2], x, y + (2.2 + k * 1.4) * s, z, 0, k, 0);
      add(parent, new THREE.ConeGeometry((1.3 - k * 0.32) * s, 1.0 * s, 8), M.snow, x, y + (2.95 + k * 1.4) * s, z, 0, k, 0, false);
    }
  };
  // 圍牆：雪山石崖 + 頂上松樹
  for (const w of wallPlacements()) {
    placeWall(S, w, (g, len) => {
      add(g, new THREE.BoxGeometry(len, 10, WALL_T), rock2, 0, 5, -0.5);
      // 石唔好凸出去大道（牆頭 x = -len/2）或者凸入區入面太多
      for (let x = -len / 2 + 3; x < len / 2 - 1; x += 4 + r() * 3) {
        const s = Math.min(3.5 + r() * 3, x + len / 2 + 0.5, len / 2 - x + 0.5);
        // 石壓扁（z），唔好凸出牆外（兩區中間得 10 米，隔籬係 Frostspire 冰牆）
        const rz = 0.4;
        const b = add(g, new THREE.DodecahedronGeometry(s, 0), r() < 0.5 ? rock : rock2, x, s * 0.9 + r() * 3, rz, 0, 0, (r() - 0.5) * 0.6);
        b.scale.set(1, 1.3 + r() * 0.5, Math.min(1, 2.6 / s));
        // 雪頂
        const cap = add(g, new THREE.SphereGeometry(s * 0.85, 8, 5, 0, PI * 2, 0, PI / 2), M.snow, x, s * 0.9 + s * 1.0 + 1.5, rz, 0, 0, 0, false);
        cap.scale.set(1, 0.45, Math.min(1, 2.6 / s));
      }
      add(g, new THREE.BoxGeometry(len, 1, WALL_T + 2), M.snow, 0, 11.5, -1, 0, 0, 0, false);
      for (let x = -len / 2 + 3; x < len / 2 - 2; x += 5 + r() * 4) pine(g, x, -1 - r() * 2, 1.4 + r() * 0.8, 11.8);
    });
  }
  // 中間石仔路（去 Boss）
  const path = new THREE.Mesh(new THREE.PlaneGeometry(9, 132), new THREE.MeshStandardMaterial({ map: cobbleTex(9 / 4, 132 / 4, true), roughness: 0.85, transparent: true, alphaMap: edgeAlpha(), depthWrite: false }));
  path.rotation.x = -PI / 2;
  path.position.set(0, 0.015, -66);
  path.receiveShadow = true;
  L.add(path);

  // 🏠 小屋（兩邊條，望中間）+ 煙囪煙
  const chimneys = [];
  const cottage = (lx, d, k) => {
    const g = new THREE.Group();
    const W = 7;
    const D = 6;
    const H = 4.2;
    add(g, new THREE.BoxGeometry(W, H, D), plaster[k % 4], 0, H / 2, 0);
    // 木框
    for (const x of [-W / 2, W / 2]) add(g, new THREE.BoxGeometry(0.35, H, 0.35), timber, x, H / 2, D / 2, 0, 0, 0, false);
    add(g, new THREE.BoxGeometry(W, 0.35, 0.35), timber, 0, H, D / 2, 0, 0, 0, false);
    add(g, new THREE.BoxGeometry(W, 0.3, 0.3), timber, 0, 1.4, D / 2 + 0.05, 0, 0, 0, false);
    // 屋頂（側面向前：屋脊沿 x）
    const roof = add(g, roofGeo(D + 1.4, 3, W + 1), roofs[k % 4], 0, H, 0, 0, PI / 2, 0);
    roof.castShadow = true;
    add(g, roofGeo(D + 1.6, 1.2, W + 1.2), M.snow, 0, H + 2.05, 0, 0, PI / 2, 0, false);
    // 門 + 花環
    add(g, new THREE.BoxGeometry(1.4, 2.4, 0.2), mat(0x6d3b1f), 0, 1.2, D / 2 + 0.1, 0, 0, 0, false);
    add(g, new THREE.TorusGeometry(0.42, 0.14, 6, 14), M.green, 0, 2.0, D / 2 + 0.25, 0, 0, 0, false);
    add(g, new THREE.SphereGeometry(0.12, 6, 4), M.red, 0, 1.62, D / 2 + 0.3, 0, 0, 0, false);
    // 暖光窗
    for (const x of [-2.3, 2.3]) {
      add(g, new THREE.BoxGeometry(1.3, 1.2, 0.12), winM, x, 2.3, D / 2 + 0.06, 0, 0, 0, false);
      add(g, new THREE.BoxGeometry(1.5, 0.15, 0.3), timber, x, 1.65, D / 2 + 0.12, 0, 0, 0, false);
      add(g, new THREE.BoxGeometry(0.1, 1.2, 0.16), timber, x, 2.3, D / 2 + 0.1, 0, 0, 0, false);
      add(g, new THREE.BoxGeometry(1.6, 0.25, 0.4), M.snow, x, 1.75, D / 2 + 0.25, 0, 0, 0, false);
    }
    for (const z of [-1.5, 1.5]) add(g, new THREE.BoxGeometry(0.12, 1.1, 1), winM, W / 2 + 0.05, 2.3, z, 0, 0, 0, false);
    // 煙囪
    const chx = W / 2 - 1.4;
    add(g, new THREE.BoxGeometry(1, 3.2, 1), mat(0x8d4a3a, { roughness: 0.9 }), chx, H + 2.2, -1.2);
    add(g, new THREE.BoxGeometry(1.3, 0.35, 1.3), M.snow, chx, H + 3.9, -1.2, 0, 0, 0, false);
    // 屋簷燈串
    for (let x = -W / 2 + 0.4; x < W / 2; x += 0.6) add(g, new THREE.IcosahedronGeometry(0.1, 0), M.bulbs[Math.round(x * 3) & 3], x, H - 0.15, D / 2 + 0.9, 0, 0, 0, false);
    g.position.set(lx, 0, -d);
    const ry = Z.face(lx);
    g.rotation.y = ry;
    S.add(g);
    Z.col(lx, d, 4.2);
    // 煙囪本地 → 區本地
    const cxl = lx + Math.cos(ry) * chx + Math.sin(ry) * -1.2;
    const czl = -d + (-Math.sin(ry) * chx + Math.cos(ry) * -1.2);
    chimneys.push(new THREE.Vector3(cxl, H + 4.1, czl));
    // 柴堆（屋側）
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3 - a; b++) add(S, new THREE.CylinderGeometry(0.22, 0.22, 1.6, 7), M.wood, lx, 0.22 + a * 0.4, -d + 4.6 + (b - (2 - a) / 2) * 0.46, 0, 0, PI / 2, false);
  };
  // 白色木欄（矮，唔擋）
  const picket = (lx, d0, d1) => {
    const pm = M.white;
    for (let d = d0; d <= d1; d += 0.6) {
      add(S, new THREE.BoxGeometry(0.12, 1, 0.16), pm, lx, 0.5, -d, 0, 0, 0, false);
      add(S, new THREE.ConeGeometry(0.1, 0.22, 4), pm, lx, 1.1, -d, 0, PI / 4, 0, false);
    }
    for (const y of [0.35, 0.75]) add(S, new THREE.BoxGeometry(0.08, 0.1, d1 - d0), pm, lx, y, -(d0 + d1) / 2, 0, 0, 0, false);
  };
  // ⛄ 友善雪人
  const snowman = (lx, d) => {
    const g = new THREE.Group();
    add(g, new THREE.SphereGeometry(1.1, 14, 10), M.snow, 0, 1, 0);
    add(g, new THREE.SphereGeometry(0.8, 14, 10), M.snow, 0, 2.5, 0);
    add(g, new THREE.SphereGeometry(0.55, 14, 10), M.snow, 0, 3.6, 0);
    add(g, new THREE.ConeGeometry(0.12, 0.6, 8), mat(0xff8f00), 0, 3.6, 0.75, PI / 2, 0, 0, false);
    for (const sx of [-0.2, 0.2]) add(g, new THREE.SphereGeometry(0.07, 6, 4), mat(0x212121), sx, 3.78, 0.48, 0, 0, 0, false);
    for (let k = -2; k <= 2; k++) add(g, new THREE.SphereGeometry(0.05, 5, 4), mat(0x212121), k * 0.12, 3.42 - Math.abs(k) * -0.03 - 0.04 * (2 - Math.abs(k)), 0.5, 0, 0, 0, false);
    add(g, new THREE.TorusGeometry(0.55, 0.15, 6, 16), mat(0xd32f2f), 0, 3.1, 0, PI / 2, 0, 0, false);
    add(g, new THREE.BoxGeometry(0.3, 0.9, 0.12), mat(0xd32f2f), 0.3, 2.7, 0.55, 0, 0, 0.2, false);
    add(g, new THREE.CylinderGeometry(0.5, 0.5, 0.06, 14), mat(0x263238), 0, 4.05, 0, 0, 0, 0, false);
    add(g, new THREE.CylinderGeometry(0.34, 0.34, 0.55, 14), mat(0x263238), 0, 4.35, 0, 0, 0, 0, false);
    for (const sx of [-1, 1]) add(g, new THREE.CylinderGeometry(0.04, 0.05, 1.4, 4), trunk, sx * 1.1, 2.7, 0, 0, 0, -sx * 1.0, false);
    for (const y of [2.3, 2.7]) add(g, new THREE.SphereGeometry(0.08, 6, 4), mat(0x212121), 0, y, 0.78, 0, 0, 0, false);
    g.position.set(lx, 0, -d);
    g.rotation.y = Z.face(lx) * 0.6;
    S.add(g);
    Z.col(lx, d, 1.1);
  };
  let k = 0;
  for (const side of [-1, 1]) {
    for (let d = 14 + (side > 0 ? 8 : 0); d < 132; d += 30) {
      cottage(side * 50.5, d, k++);
      picket(side * (MID + 0.6), d - 5, d + 5);
      pine(S, side * 51, -(d + 12), 1.1 + r() * 0.3);
      Z.col(side * 51, d + 12, 1.2);
    }
  }
  for (const [side, d] of [[-1, 6], [1, 9], [-1, 52], [1, 100], [-1, 112]]) snowman(side * 47.5, d);
  // ❄️ 結冰池塘（平、唔擋）
  const pondM = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, roughness: 0.05, metalness: 0.3, emissive: 0x3d7fbf, emissiveIntensity: 0.15 });
  const pond = decal(S, new THREE.CircleGeometry(7, 40), pondM, 26, 40, 0.02);
  pond.scale.set(1, 0.7, 1);
  const rim = add(S, new THREE.TorusGeometry(7, 0.5, 6, 40), M.snow, 26, 0.05, -40, PI / 2, 0, 0, false);
  rim.scale.set(1, 0.7, 0.3);
  const pond2 = decal(S, new THREE.CircleGeometry(5, 32), pondM, -28, 86, 0.02);
  pond2.scale.set(1, 0.75, 1);
  const rim2 = add(S, new THREE.TorusGeometry(5, 0.45, 6, 32), M.snow, -28, 0.05, -86, PI / 2, 0, 0, false);
  rim2.scale.set(1, 0.75, 0.3);
  // 雪堆（平平哋）
  const lump = new THREE.SphereGeometry(1, 10, 5, 0, PI * 2, 0, PI / 2);
  for (let n = 0; n < 30; n++) {
    const m = add(S, lump, M.snow, (r() - 0.5) * 86, 0, -(6 + r() * 120), 0, 0, 0, false);
    m.scale.set(1 + r() * 2, 0.25, 0.8 + r() * 1.5);
  }
  // 🎄 村廣場大樹（最尾）+ 兩邊街燈
  const tg = new THREE.Group();
  add(tg, new THREE.CylinderGeometry(4.4, 4.8, 0.8, 24), mat(0x9aa4b0, { roughness: 0.9 }), 0, 0.4, 0);
  add(tg, new THREE.CylinderGeometry(0.7, 0.9, 3, 8), trunk, 0, 2.3, 0);
  for (let i = 0; i < 5; i++) {
    add(tg, new THREE.ConeGeometry(5 - i * 0.85, 4, 12), pineM[i % 2], 0, 3.6 + i * 2.6, 0, 0, i, 0);
    add(tg, new THREE.ConeGeometry(3 - i * 0.5, 1.4, 12), M.snow, 0, 4.9 + i * 2.6, 0, 0, i, 0, false);
  }
  for (let i = 0; i < 46; i++) {
    const h = r();
    const y = 2.6 + h * 13;
    const rad = (1 - h) * 4.6 + 0.4;
    const a = r() * PI * 2;
    add(tg, new THREE.SphereGeometry(0.28, 8, 6), M.bulbs[i % 4], Math.cos(a) * rad, y, Math.sin(a) * rad, 0, 0, 0, false);
  }
  add(tg, new THREE.OctahedronGeometry(1.1, 0), glow(0xffe066, 2.2), 0, 17.6, 0, 0, 0, 0, false);
  for (let i = 0; i < 6; i++) add(tg, new THREE.BoxGeometry(1, 1, 1), mat([0xd32f2f, 0x43a047, 0x1e88e5, 0xfdd835][i % 4]), Math.cos(i) * 3.4, 1.3, Math.sin(i) * 3.4, 0, i, 0, false);
  tg.position.set(0, 0, -144);
  S.add(tg);
  Z.col(0, 144, 4.8);
  for (const lx of [-30, -14, 14, 30]) {
    add(S, new THREE.CylinderGeometry(0.12, 0.16, 4.4, 8), M.iron, lx, 2.2, -142);
    add(S, new THREE.SphereGeometry(0.4, 10, 8), M.lampGlow, lx, 4.7, -142, 0, 0, 0, false);
    add(S, new THREE.ConeGeometry(0.5, 0.5, 6), M.iron, lx, 5.2, -142, 0, 0, 0, false);
    Z.col(lx, 142, 0.4);
  }
  // 最尾其他位：松樹
  for (let lx = -50; lx <= 50; lx += 9) if (Math.abs(lx) > 36) pine(S, lx, -(144 + r() * 3), 1.2 + r() * 0.4);
  // 煙（InstancedMesh：每個煙囪 6 團）
  const PER = 6;
  const smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.6, 1), new THREE.MeshStandardMaterial({ color: 0xe6e9ee, roughness: 1, transparent: true, opacity: 0.75, depthWrite: false }), chimneys.length * PER);
  smoke.frustumCulled = false;
  L.add(smoke);
  const dm = new THREE.Object3D();
  Z.updates.push((t) => {
    chimneys.forEach((c, ci) => {
      for (let p = 0; p < PER; p++) {
        const k = mod(t * 0.22 + p / PER + ci * 0.13, 1);
        dm.position.set(c.x + Math.sin(k * 5 + ci) * 0.5 + k * 1.2, c.y + k * 6, c.z + k * 0.8);
        const s = 0.5 + k * 1.6;
        dm.scale.setScalar(s * (k > 0.85 ? (1 - k) / 0.15 : 1));
        dm.updateMatrix();
        smoke.setMatrixAt(ci * PER + p, dm.matrix);
      }
    });
    smoke.instanceMatrix.needsUpdate = true;
  });
}
let _edge = null;
function edgeAlpha() {
  if (_edge) return _edge;
  _edge = tex(64, (g, S) => {
    const grd = g.createLinearGradient(0, 0, S, 0);
    grd.addColorStop(0, '#000');
    grd.addColorStop(0.15, '#fff');
    grd.addColorStop(0.85, '#fff');
    grd.addColorStop(1, '#000');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
  }, 1, 1, { srgb: false });
  return _edge;
}

// =====================================================================
// 🏰 Biome 14 Frostspire Citadel
// =====================================================================
function citadelZone(Z, M) {
  const { S, L, zn } = Z;
  const r = rng(1414);
  const iceM = mat(0xcfeaff, { roughness: 0.12, metalness: 0.1, emissive: 0x2a7fd0, emissiveIntensity: 0.28, flatShading: true });
  const iceDeep = mat(0x8fc6f0, { roughness: 0.15, metalness: 0.15, emissive: 0x1d5fa8, emissiveIntensity: 0.35, flatShading: true });
  const cyan = glow(0x7fdcff, 1.6, { flatShading: true });
  const violet = glow(0xb39dff, 1.3, { flatShading: true });
  const bannerM = new THREE.MeshStandardMaterial({ map: bannerTex(), side: THREE.DoubleSide, transparent: true, alphaTest: 0.5, roughness: 0.6, emissive: 0x0d3a78, emissiveIntensity: 0.3 });
  const icicle = new THREE.ConeGeometry(0.28, 1, 5);
  const tower = (parent, x, z, rad, h, spire = true) => {
    add(parent, new THREE.CylinderGeometry(rad, rad * 1.1, h, 8), iceM, x, h / 2, z);
    add(parent, new THREE.CylinderGeometry(rad * 1.2, rad * 1.2, 1.2, 8), iceDeep, x, h + 0.6, z, 0, 0, 0, false);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * PI * 2;
      add(parent, new THREE.BoxGeometry(0.9, 1.1, 0.9), iceM, x + Math.cos(a) * rad * 1.1, h + 1.7, z + Math.sin(a) * rad * 1.1, 0, -a, 0, false);
    }
    if (spire) {
      add(parent, new THREE.ConeGeometry(rad * 0.95, h * 0.7, 8), iceDeep, x, h + 1.2 + h * 0.35, z);
      add(parent, new THREE.OctahedronGeometry(0.7, 0), cyan, x, h + 1.4 + h * 0.7, z, 0, 0, 0, false);
    }
    add(parent, new THREE.BoxGeometry(0.2, h * 0.5, 0.2), cyan, x, h * 0.5, z + rad + 0.02, 0, 0, 0, false);
  };
  // 圍牆：冰城牆（高 14）+ 垛口 + 塔 + 冰柱 + 旗 + 藍光帶
  for (const w of wallPlacements()) {
    placeWall(S, w, (g, len, side) => {
      const H = 14;
      add(g, new THREE.BoxGeometry(len, H, WALL_T), iceM, 0, H / 2, 0);
      add(g, new THREE.BoxGeometry(len, 1.2, WALL_T + 0.8), iceDeep, 0, 0.6, 0, 0, 0, 0, false);
      add(g, new THREE.BoxGeometry(len, 0.3, 0.2), cyan, 0, 1.4, WALL_T / 2 + 0.42, 0, 0, 0, false);
      add(g, new THREE.BoxGeometry(len, 0.25, 0.2), cyan, 0, H - 1.2, WALL_T / 2 + 0.05, 0, 0, 0, false);
      for (let x = -len / 2 + 1; x < len / 2; x += 2.4) add(g, new THREE.BoxGeometry(1.3, 1.4, WALL_T), iceM, x, H + 0.7, 0, 0, 0, 0, false);
      // 冰柱
      for (let x = -len / 2 + 0.6; x < len / 2; x += 0.9 + r() * 0.8) {
        const l = 0.8 + r() * 2.4;
        const ic = add(g, icicle, iceM, x, H - l / 2 - 0.1, WALL_T / 2 + 0.25, PI, 0, 0, false);
        ic.scale.set(0.8 + r() * 0.6, l, 0.8 + r() * 0.6);
      }
      // 塔
      for (let x = -len / 2 + (side === 0 ? 0 : 15); x <= len / 2 + 0.1; x += 30) tower(g, x, -1.1, 3.6, H + 4);
      // 旗
      for (let x = -len / 2 + 7.5; x < len / 2 - 2; x += 15) {
        add(g, new THREE.BoxGeometry(3.4, 0.25, 0.25), iceDeep, x, H - 2, WALL_T / 2 + 0.3, 0, 0, 0, false);
        add(g, new THREE.PlaneGeometry(3, 6), bannerM, x, H - 5.1, WALL_T / 2 + 0.32, 0, 0, 0, false);
      }
    });
  }
  // 🏰 最尾：牆外大城堡（尖塔群）
  const keep = new THREE.Group();
  const KD = 170;
  add(keep, new THREE.BoxGeometry(40, 24, 18), iceM, 0, 12, -KD);
  for (let x = -18; x <= 18; x += 3) add(keep, new THREE.BoxGeometry(1.6, 1.6, 18), iceM, x, 24.8, -KD, 0, 0, 0, false);
  tower(keep, -22, -KD + 4, 5, 30);
  tower(keep, 22, -KD + 4, 5, 30);
  tower(keep, -10, -KD - 2, 4, 36);
  tower(keep, 10, -KD - 2, 4, 36);
  tower(keep, 0, -KD, 6, 44);
  // 大窗（發光）
  for (const x of [-12, 0, 12]) {
    add(keep, new THREE.BoxGeometry(3.2, 7, 0.3), violet, x, 14, -KD + 9.1, 0, 0, 0, false);
    add(keep, new THREE.ConeGeometry(1.6 * 1.414, 2.2, 4), violet, x, 18.5, -KD + 9.1, 0, PI / 4, 0, false);
  }
  S.add(keep);

  // 兩邊條：冰水晶叢、冰火盆、冰雕
  const prism = (parent, x, y, z, rad, len, m, rx = 0, rz = 0) => {
    const p = new THREE.Group();
    p.position.set(x, y, z);
    p.rotation.set(rx, 0, rz);
    add(p, new THREE.CylinderGeometry(rad * 0.75, rad, len, 6), m, 0, len / 2, 0);
    add(p, new THREE.ConeGeometry(rad * 0.75, rad * 1.6, 6), m, 0, len + rad * 0.8, 0, 0, 0, 0, false);
    parent.add(p);
    return p;
  };
  const cluster = (lx, d, s) => {
    const g = new THREE.Group();
    prism(g, 0, 0, 0, 1.1 * s, 7 * s, r() < 0.5 ? iceDeep : iceM);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * PI * 2 + r();
      prism(g, Math.cos(a) * 1.1 * s, 0, Math.sin(a) * 1.1 * s, (0.45 + r() * 0.35) * s, (2 + r() * 3.5) * s, k % 3 ? iceM : cyan, Math.sin(a) * 0.4, -Math.cos(a) * 0.4);
    }
    g.position.set(lx, 0, -d);
    g.rotation.y = r() * 6;
    S.add(g);
    Z.col(lx, d, 2 * s);
  };
  const brazier = (lx, d) => {
    add(S, new THREE.CylinderGeometry(0.5, 0.8, 2.4, 8), iceDeep, lx, 1.2, -d);
    add(S, new THREE.CylinderGeometry(1.2, 0.6, 0.8, 8), iceM, lx, 2.8, -d);
    const f = add(S, new THREE.ConeGeometry(0.7, 1.8, 6), cyan, lx, 3.9, -d, 0, 0, 0, false);
    f.scale.set(1, 1, 1);
    Z.col(lx, d, 1);
  };
  for (const side of [-1, 1]) {
    for (let d = 10; d < 140; d += 14) {
      if ((d / 14) % 2 < 1) cluster(side * 50, d + r() * 4, 0.9 + r() * 0.6);
      else brazier(side * 47.5, d);
    }
  }
  // 🐉 圓形戰場（DRAGON_ARENA，入面完全唔放嘢）
  const A = DRAGON_ARENA;
  const ad = Math.abs(A.z - zn.gate.z); // 戰場中心 d
  const ax = (A.x - (zn.rect.minX + zn.rect.maxX) / 2) * Z.s;
  const arenaFloor = new THREE.Mesh(new THREE.CircleGeometry(A.r, 72), new THREE.MeshStandardMaterial({ color: 0x9ccff5, roughness: 0.08, metalness: 0.25, emissive: 0x1d5fa8, emissiveIntensity: 0.25 }));
  arenaFloor.rotation.x = -PI / 2;
  arenaFloor.position.set(ax, 0.02, -ad);
  arenaFloor.receiveShadow = true;
  L.add(arenaFloor);
  const ring = new THREE.Mesh(new THREE.RingGeometry(A.r - 0.7, A.r + 0.5, 96), glow(0x7fdcff, 1.6, { side: THREE.DoubleSide }));
  ring.rotation.x = -PI / 2;
  ring.position.set(ax, 0.04, -ad);
  L.add(ring);
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(A.r - 3.4, A.r - 3.0, 96), glow(0xb3e5ff, 1.2, { side: THREE.DoubleSide }));
  ring2.rotation.x = -PI / 2;
  ring2.position.set(ax, 0.035, -ad);
  L.add(ring2);
  const rune = new THREE.Mesh(new THREE.PlaneGeometry(A.r * 1.8, A.r * 1.8), additive(0x8fe0ff, 0.55, { map: runeTexture('#a8e8ff', 41) }));
  rune.rotation.x = -PI / 2;
  rune.position.set(ax, 0.05, -ad);
  L.add(rune);
  Z.updates.push((t) => {
    rune.rotation.z = t * 0.08;
    ring.material.emissiveIntensity = 1.3 + Math.sin(t * 2) * 0.35;
  });
  // 戰場外圍 8 支矮冰柱（喺 r + 3 以外）
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2 + PI / 8;
    const px = ax + Math.cos(a) * (A.r + 3.5);
    const pd = ad - Math.sin(a) * (A.r + 3.5);
    if (pd > ZONE_DEPTH - 1.5 || Math.abs(px) > HALF - 1) continue;
    add(S, new THREE.CylinderGeometry(0.6, 0.8, 3.2, 6), iceDeep, px, 1.6, -pd);
    add(S, new THREE.OctahedronGeometry(0.6, 0), cyan, px, 3.8, -pd, 0, 0, 0, false);
    Z.col(px, pd, 0.9);
  }
  // 冰咒柱位置（CURSE_PILLAR）：唔放嘢，地上淡淡一個圈
  const cpd = Math.abs(CURSE_PILLAR.z - zn.gate.z);
  const cpx = (CURSE_PILLAR.x - (zn.rect.minX + zn.rect.maxX) / 2) * Z.s;
  const cring = new THREE.Mesh(new THREE.RingGeometry(3, 3.4, 48), additive(0xb39dff, 0.5));
  cring.rotation.x = -PI / 2;
  cring.position.set(cpx, 0.04, -cpd);
  L.add(cring);
  // 去戰場嘅兩條光線（平）
  for (const sx of [-5, 5]) add(S, new THREE.BoxGeometry(0.25, 0.04, cpd - 8), cyan, sx, 0.03, -(4 + (cpd - 8) / 2 + 4), 0, 0, 0, false);
  // 地上碎冰（平、唔擋）
  for (let n = 0; n < 40; n++) {
    const lx = (r() - 0.5) * 86;
    const d = 6 + r() * 138;
    if (Math.hypot(lx - ax, d - ad) < A.r + 2 || Math.hypot(lx - cpx, d - cpd) < 5) continue;
    add(S, new THREE.OctahedronGeometry(0.25 + r() * 0.3, 0), r() < 0.3 ? cyan : iceM, lx, 0.1, -d, r(), r(), r(), false);
  }
  // 飄浮冰晶（L，慢慢轉；喺兩邊上空）
  const floaters = [];
  for (let k = 0; k < 14; k++) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.8 + r() * 0.8, 0), k % 3 ? cyan : violet);
    const side = k % 2 ? 1 : -1;
    m.position.set(side * (40 + r() * 12), 8 + r() * 8, -(10 + r() * 130));
    m.scale.y = 1.8;
    L.add(m);
    floaters.push({ m, y: m.position.y, p: r() * 6 });
  }
  Z.updates.push((t) => floaters.forEach((f) => {
    f.m.position.y = f.y + Math.sin(t * 0.8 + f.p) * 0.8;
    f.m.rotation.y = t * 0.5 + f.p;
  }));
}

// =====================================================================
// 遠山（圍住成個世界）
// =====================================================================
function buildDistant(C, r) {
  const m1 = mat(0xdfe9f5, { flatShading: true, roughness: 0.9 });
  const m2 = mat(0xb6c8de, { flatShading: true, roughness: 0.9 });
  for (let k = 0; k < 22; k++) {
    const a = (k / 22) * PI * 2 + r() * 0.15;
    const rad = 250 + r() * 50;
    const h = 60 + r() * 60;
    const w = 50 + r() * 40;
    const x = 1200 + Math.cos(a) * rad * 1.1;
    const z = -1200 + Math.sin(a) * rad;
    put(C, new THREE.ConeGeometry(w, h, 6 + Math.floor(r() * 3)), k % 2 ? m1 : m2, x, h / 2 - 4, z, 0, r() * 6, 0, false);
    put(C, new THREE.ConeGeometry(w * 0.32, h * 0.32, 7), m1, x, h - 4 - h * 0.16 + 0.5, z, 0, r() * 6, 0, false);
  }
}

// =====================================================================
// 🌨️ 落雪（跟住鏡頭）
// =====================================================================
function buildSnowfall(root) {
  const N = 1800;
  const BX = 80;
  const BY = 30;
  const r = rng(77);
  const fl = Array.from({ length: N }, () => [r() * BX, r() * BY, r() * BX, 0.6 + r() * 0.9, r() * 6]);
  const pos = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.28, map: dotTexture(), transparent: true, opacity: 0.9, depthWrite: false }));
  pts.frustumCulled = false;
  pts.visible = false;
  root.add(pts);
  return (t, dt, cam) => {
    const on = !!cam && inXmasWorld(cam.x, cam.z);
    pts.visible = on;
    if (!on) return;
    const y0 = Math.max(0, cam.y - 8);
    for (let i = 0; i < N; i++) {
      const f = fl[i];
      const dx = Math.sin(t * 0.5 + f[4]) * 1.2 + t * 0.4;
      pos[i * 3] = cam.x - BX / 2 + mod(f[0] + dx - cam.x, BX);
      pos[i * 3 + 1] = y0 + mod(f[1] - t * 1.6 * f[3], BY);
      pos[i * 3 + 2] = cam.z - BX / 2 + mod(f[2] + Math.cos(t * 0.4 + f[4]) * 0.8 - cam.z, BX);
      // 鏡頭前面太近嘅雪花會變一大粒 → 收埋
      if ((pos[i * 3] - cam.x) ** 2 + (pos[i * 3 + 1] - cam.y) ** 2 + (pos[i * 3 + 2] - cam.z) ** 2 < 6) pos[i * 3 + 1] = -50;
    }
    geo.attributes.position.needsUpdate = true;
  };
}
