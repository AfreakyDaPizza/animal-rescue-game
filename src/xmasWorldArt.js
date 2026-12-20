// 🐉 Issue #41「Dragon update」第 2 部分：好遠嘅聖誕世界嘅美術（純裝飾，唔理玩法）
// Issue #41 v2（2026-12-20 小朋友：「dont make the biomes too big」「the walls there are not cool at all」）：
//   每區 70 × 100、每區自己主題嘅圍邊（🪖 齒輪鐘塔／🍭 糖晶崖／🏡 雪石城牆 + 燈籠／🏰 冰刺 + 發光符文）、新閘門、🪹 巢
// - ❄️ Frostway Crossing：東西大道（雪地石仔路、冰燈、中間一個大雪球、西頭 🌀 返 Snowy Village 嘅 Frostway Gate）
// - 4 個生態區地板 + 圍邊 + 兩邊裝飾（中間留空俾動物、巢、障礙物、Boss）：
//   🪖 Clockwork Toyworks、🍭 Gumdrop Grove、🏡 Hearthglow Hamlet、🏰 Frostspire Citadel
// - 每區閘口（橫樑頂 = GATE_BEAM_Y，Boss 牌企喺上面）+ 區名橫額
// - 落雪（一個 Points，跟住鏡頭；淨係喺呢個世界入面先見到）
// 用法：const update = buildXmasWorldArt(root); 每格 update(dt, t, camPos)
// 唔郁嘅嘢全部 chunks（celestialKit.js）焊埋；會郁嘅（齒輪、發條匙、玩具火車、煙、雪球入面嘅雪、傳送門）另外放
// 每區用「本地座標」砌：lx = 左右（0 = 中線），d = 由閘口行入去幾多米；本地 +z 向住大道
import * as THREE from 'three';
import { FROSTWAY, XMAS_ZONES, XMAS_BIOME_INFO, GATE_BEAM_Y, SIDE_STRIP, MID, ZONE_HALF, zoneZ, DRAGON_ARENA, CURSE_PILLAR, RETURN_PORTAL, SNOWGLOBE_CENTER, ZONE_DEPTH, NEST_SPOTS, inXmasWorld } from './data/xmasBiomes.js';
import { mat, glow, additive, makeChunks, put, rng, runeTexture, dotTexture } from './celestialKit.js';
import { addCollider } from './world.js';
import { makeSign, THEMES } from './signs.js';

const PI = Math.PI;
const HALF = ZONE_HALF; // 每區一半闊（v2：35）；|lx| < MID（28）= 中間（唔放實心嘢）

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

// ---------------- v2 新紋理 ----------------
// 🪖 鋼板（鉚釘 + 黃銅邊）
function steelPlateTex() {
  return tex(256, (g, S) => {
    g.fillStyle = '#2b2f36';
    g.fillRect(0, 0, S, S);
    const r = rng(511);
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 2; i++) {
        const v = Math.floor(r() * 18);
        const grd = g.createLinearGradient(0, j * 128, 0, j * 128 + 128);
        grd.addColorStop(0, `rgb(${70 + v},${76 + v},${86 + v})`);
        grd.addColorStop(1, `rgb(${46 + v},${50 + v},${58 + v})`);
        g.fillStyle = grd;
        g.fillRect(i * 128 + 4, j * 128 + 4, 120, 120);
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.fillRect(i * 128 + 6, j * 128 + 6, 116, 4);
        g.fillStyle = '#c9a24a';
        for (const [x, y] of [[12, 12], [116, 12], [12, 116], [116, 116], [64, 12], [64, 116], [12, 64], [116, 64]]) {
          g.beginPath();
          g.arc(i * 128 + x, j * 128 + y, 4, 0, PI * 2);
          g.fill();
        }
      }
    // 銹／油漬
    for (let k = 0; k < 18; k++) {
      g.fillStyle = `rgba(${120 + r() * 60},${60 + r() * 30},20,${0.05 + r() * 0.08})`;
      g.beginPath();
      g.ellipse(r() * S, r() * S, 6 + r() * 18, 3 + r() * 10, r() * 3, 0, PI * 2);
      g.fill();
    }
  });
}
// 🏡 大石磚（灰藍、白色灰縫、苔／霜）
function rampartTex() {
  return tex(256, (g, S) => {
    g.fillStyle = '#d8dde4';
    g.fillRect(0, 0, S, S);
    const r = rng(733);
    const rows = 4;
    const bh = S / rows;
    for (let j = 0; j < rows; j++) {
      const off = j % 2 ? 48 : 0;
      for (let i = -1; i < 3; i++) {
        const v = Math.floor(r() * 30);
        const w = 96;
        g.fillStyle = `rgb(${104 + v},${112 + v},${126 + v})`;
        rr(g, i * w + off + 3, j * bh + 3, w - 6, bh - 6, 4);
        g.fill();
        g.fillStyle = 'rgba(0,0,0,0.18)';
        g.fillRect(i * w + off + 5, j * bh + bh - 12, w - 10, 6);
        g.fillStyle = 'rgba(255,255,255,0.22)';
        g.fillRect(i * w + off + 6, j * bh + 6, w - 14, 4);
      }
    }
    for (let k = 0; k < 40; k++) {
      g.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.06})`;
      g.fillRect(r() * S, r() * S, 2 + r() * 6, 2 + r() * 6);
    }
  });
}
// 🏰 深冰（裂紋）
function glacierTex() {
  return tex(256, (g, S) => {
    const grd = g.createLinearGradient(0, 0, 0, S);
    grd.addColorStop(0, '#9fd8ff');
    grd.addColorStop(1, '#1f4f8f');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
    const r = rng(907);
    g.strokeStyle = 'rgba(230,248,255,0.55)';
    for (let k = 0; k < 22; k++) {
      g.lineWidth = 1 + r() * 2.5;
      let x = r() * S;
      let y = r() * S;
      g.beginPath();
      g.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        x += (r() - 0.5) * 70;
        y += (r() - 0.5) * 70;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  });
}

// =====================================================================
// v2 尺寸（Issue #41 v2：區縮細到 70 × 100）
// =====================================================================
const GATE_PX = 6.6; // 閘柱中心（閘口 10 米闊 = halfW 5）

export function buildXmasWorldArt(root) {
  const C = makeChunks(root, 60);
  const updates = [];
  const r = rng(4141);

  // ---- 共用物料 ----
  const M = {
    snow: mat(0xf6f9fe, { roughness: 0.9 }),
    snowBlue: mat(0xe3edf8, { roughness: 0.9 }),
    iron: mat(0x1f2a33, { roughness: 0.45, metalness: 0.6 }),
    gold: mat(0xf2c14e, { metalness: 0.75, roughness: 0.3, emissive: 0x6a4500, emissiveIntensity: 0.25 }),
    lampGlow: glow(0xffd98a, 1.8),
    green: mat(0x1f7a3d, { roughness: 0.7, flatShading: true }),
    darkGreen: mat(0x145c32, { roughness: 0.8, flatShading: true }),
    red: mat(0xb71c1c, { roughness: 0.45 }),
    wood: mat(0x8d5a32, { roughness: 0.8 }),
    darkWood: mat(0x4a2e18, { roughness: 0.85 }),
    bulbs: [glow(0xff4d4d, 1.8), glow(0xffd54f, 1.8), glow(0x4dd0ff, 1.8), glow(0x69f07a, 1.8)],
    stripeMat: new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.35 }),
    stone: new THREE.MeshStandardMaterial({ map: frostStoneTex(), roughness: 0.8 }),
    white: mat(0xffffff, { roughness: 0.5 }),
    frostDark: mat(0x3a4a66, { roughness: 0.7, flatShading: true }),
    iceTop: mat(0xd6f1ff, { roughness: 0.1, metalness: 0.1, emissive: 0x3a8fd8, emissiveIntensity: 0.45, flatShading: true }),
    cyan: glow(0x7fdcff, 1.7, { flatShading: true }),
  };

  // ---- 地面：最底一大塊雪（圍牆外都係雪）----
  const base = new THREE.Mesh(new THREE.PlaneGeometry(320, 340), new THREE.MeshStandardMaterial({ map: snowTex(32, 34), roughness: 0.95 }));
  base.rotation.x = -PI / 2;
  base.position.set(1195, -0.06, -1200);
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
// ❄️ Frostway Crossing（大道）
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
  // 中間兩條發光冰線 + 雪花地磚（平面，唔擋路）
  for (const s of [-1, 1]) put(C, new THREE.BoxGeometry(W - 20, 0.04, 0.3), M.cyan, cx + 4, 0.02, cz + s * 5.5, 0, 0, 0, false);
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
  for (let x = F.minX + 30; x < F.maxX - 6; x += 30) {
    if (Math.abs(x - SNOWGLOBE_CENTER.x) < 14) continue;
    put(C, flakeGeo, flakeMat, x, 0.025, cz, -PI / 2, 0, 0, false);
  }

  // ---- 大道兩邊：唔係生態區前面嘅位（西頭、兩區中間、東頭）= 冰石柱牆 ----
  // 生態區前面嗰段牆由 buildZone 用自己主題起（大道兩邊一望就見到 4 種圍邊）
  const zoneSpans = XMAS_ZONES.filter((zn) => zn.north).map((zn) => [zn.rect.minX, zn.rect.maxX]);
  const gaps = [];
  let x0 = F.minX - 2;
  for (const [a, b] of zoneSpans.sort((p, q) => p[0] - q[0])) {
    if (a > x0) gaps.push([x0, a]);
    x0 = b;
  }
  gaps.push([x0, F.maxX + 2]);
  const WALL_H = 6.5;
  for (const z of [F.minZ, F.maxZ]) {
    for (const [a, b] of gaps) {
      const len = b - a;
      const mx = (a + b) / 2;
      const wallGeo = new THREE.BoxGeometry(len, WALL_H, 1.6);
      const uv = wallGeo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (len / 6), uv.getY(i) * (WALL_H / 6));
      put(C, wallGeo, M.stone, mx, WALL_H / 2, z);
      put(C, new THREE.BoxGeometry(len + 0.2, 0.5, 2.0), M.snow, mx, WALL_H + 0.2, z, 0, 0, 0, false);
      frostPillars(C, M, a, b, z, WALL_H, r);
    }
  }
  // 兩頭牆（西頭有 🌀 Frostway Gate）
  for (const x of [F.minX - 2.8, F.maxX + 2.8]) {
    put(C, new THREE.BoxGeometry(1.6, WALL_H + 2, D + 3.2), M.stone, x, (WALL_H + 2) / 2, cz);
    put(C, new THREE.BoxGeometry(2.1, 0.6, D + 3.6), M.snow, x, WALL_H + 2.25, cz, 0, 0, 0, false);
    for (const zz of [F.minZ + 0.5, F.maxZ - 0.5]) iceSpireCluster(C, M, x, zz, 1.4, r);
  }
  // 東頭：大冰晶 + 符文圈
  {
    const ex = F.maxX + 1.6;
    iceSpireCluster(C, M, ex, cz, 2.4, r);
    const rune = new THREE.Mesh(new THREE.CircleGeometry(4.6, 40), additive(0x8fe0ff, 0.55, { map: runeTexture('#a8e8ff', 77) }));
    rune.position.set(ex - 0.9, 5.4, cz);
    rune.rotation.y = -PI / 2;
    root.add(rune);
    updates.push((t) => (rune.rotation.z = t * 0.2));
  }

  // ---- 🏮 路燈 + 冰柱樁 ----
  const postGeo = new THREE.CylinderGeometry(0.12, 0.16, 4.6, 8);
  const postBase = new THREE.CylinderGeometry(0.32, 0.4, 0.5, 8);
  const headGeo = new THREE.OctahedronGeometry(0.42, 0);
  const capGeo = new THREE.ConeGeometry(0.55, 0.7, 6);
  const ringGeo = new THREE.TorusGeometry(0.42, 0.06, 6, 16);
  const lamp = (x, z) => {
    put(C, postBase, M.iron, x, 0.25, z, 0, 0, 0, false);
    put(C, postGeo, M.iron, x, 2.3, z);
    put(C, ringGeo, M.gold, x, 4.6, z, PI / 2, 0, 0, false);
    put(C, headGeo, M.cyan, x, 5.0, z, 0, 0, 0, false);
    put(C, capGeo, M.iron, x, 5.6, z, 0, 0, 0, false);
    addCollider(x, z, 0.4);
  };
  const bollGeo = new THREE.CylinderGeometry(0.28, 0.36, 1.1, 6);
  const bollTop = new THREE.OctahedronGeometry(0.34, 0);
  const bollard = (x, z) => {
    put(C, bollGeo, M.frostDark, x, 0.55, z, 0, 0, 0, false);
    put(C, bollTop, M.iceTop, x, 1.3, z, 0, 0, 0, false);
    addCollider(x, z, 0.35);
  };
  const busyX = (x, z) => x < F.minX + 14 || Math.abs(x - SNOWGLOBE_CENTER.x) < 11 || XMAS_ZONES.some((zn) => zn.gate.z === z && Math.abs(x - zn.gate.x) < 11);
  for (let x = F.minX + 18; x < F.maxX - 4; x += 14) {
    if (!busyX(x, F.minZ)) lamp(x, F.minZ + 2);
    if (!busyX(x, F.maxZ)) lamp(x, F.maxZ - 2);
  }
  for (const zn of XMAS_ZONES) {
    const inward = zn.north ? 1 : -1;
    for (const s of [-1, 1]) bollard(zn.gate.x + s * 9.2, zn.gate.z + inward * 2.4);
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2 + PI / 8;
    bollard(SNOWGLOBE_CENTER.x + Math.cos(a) * 9.2, SNOWGLOBE_CENTER.z + Math.sin(a) * 9.2);
  }

  buildSnowGlobe(root, C, M, updates);
  buildReturnPortal(root, C, M, updates);
}

// 冰石柱（牆段兩頭 + 每 8 米）
function frostPillars(C, M, a, b, z, H, r) {
  const n = Math.max(1, Math.round((b - a) / 8));
  const step = (b - a) / n;
  for (let k = 0; k <= n; k++) {
    const px = a + k * step;
    put(C, new THREE.BoxGeometry(2.2, H + 1.2, 2.2), M.frostDark, px, (H + 1.2) / 2, z);
    put(C, new THREE.BoxGeometry(2.6, 0.4, 2.6), M.snow, px, H + 1.4, z, 0, 0, 0, false);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.9, 3.2 + r() * 1.4, 5), M.iceTop);
    sp.position.set(px, H + 3.2, z);
    sp.rotation.set((r() - 0.5) * 0.2, r() * 3, (r() - 0.5) * 0.2);
    sp.castShadow = true;
    C.add(sp);
    for (const s of [-1, 1]) put(C, new THREE.BoxGeometry(0.16, H - 1, 0.16), M.cyan, px, H / 2, z + s * 1.12, 0, 0, 0, false);
  }
}
// 一叢冰晶（大道兩頭）
function iceSpireCluster(C, M, x, z, s, r) {
  for (let k = 0; k < 5; k++) {
    const h = (4 + r() * 6) * s;
    const m = new THREE.Mesh(new THREE.ConeGeometry((0.7 + r() * 0.5) * s, h, 5), k % 3 ? M.iceTop : M.cyan);
    const a = (k / 5) * PI * 2;
    m.position.set(x + Math.cos(a) * 0.9 * s, h / 2, z + Math.sin(a) * 0.9 * s);
    m.rotation.set(Math.sin(a) * 0.25, r() * 3, -Math.cos(a) * 0.25);
    m.castShadow = true;
    C.add(m);
  }
}

// ---- 🌨️ 大雪球 ----
function buildSnowGlobe(root, C, M, updates) {
  const { x, z } = SNOWGLOBE_CENTER;
  const R = 6;
  const theta = 0.7 * PI;
  const baseTop = 2.4;
  const yc = baseTop - Math.cos(theta) * R; // 球心
  const ringR = Math.sin(theta) * R;
  const woodM = mat(0x3b2416, { roughness: 0.55, metalness: 0.05 });
  put(C, new THREE.CylinderGeometry(6.0, 6.5, 0.6, 40), M.gold, x, 0.3, z);
  put(C, new THREE.CylinderGeometry(5.4, 6.0, 1.5, 40), woodM, x, 1.35, z);
  put(C, new THREE.CylinderGeometry(5.5, 5.5, 0.3, 40), M.gold, x, 2.25, z, 0, 0, 0, false);
  put(C, new THREE.TorusGeometry(5.75, 0.12, 6, 60), M.gold, x, 0.95, z, PI / 2, 0, 0, false);
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * PI * 2;
    put(C, new THREE.IcosahedronGeometry(0.16, 0), M.bulbs[2], x + Math.cos(a) * 5.78, 1.35, z + Math.sin(a) * 5.78, 0, 0, 0, false);
  }
  // 入面：雪山 + 細細嘅冰城堡（Frostspire 縮細版）+ 冰龍剪影
  const mound = new THREE.Mesh(new THREE.SphereGeometry(ringR, 32, 10, 0, PI * 2, 0, PI / 2), M.snow);
  mound.scale.y = 0.18;
  mound.position.set(x, baseTop, z);
  C.add(mound);
  const iceM = mat(0xcfeaff, { roughness: 0.12, metalness: 0.1, emissive: 0x2a7fd0, emissiveIntensity: 0.3, flatShading: true });
  for (const [dx, dz, h, rad] of [[0, 0, 3.4, 0.7], [-1.4, 0.6, 2.4, 0.5], [1.4, 0.6, 2.4, 0.5], [-0.8, -1.1, 2.0, 0.42], [0.8, -1.1, 2.0, 0.42]]) {
    put(C, new THREE.CylinderGeometry(rad, rad * 1.1, h, 8), iceM, x + dx, baseTop + 0.6 + h / 2, z + dz, 0, 0, 0, false);
    put(C, new THREE.ConeGeometry(rad * 1.1, h * 0.7, 8), M.cyan, x + dx, baseTop + 0.6 + h + h * 0.35, z + dz, 0, 0, 0, false);
  }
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
  const N = 220;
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
  updates.push((t, dt, cam) => {
    if (cam && Math.hypot(cam.x - x, cam.z - z) > 90) return; // 離遠唔使郁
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

// ---- 🌀 Frostway Gate：返 😈 Krampus' Dimension Snowy Village（大道西頭，望東）----
function buildReturnPortal(root, C, M, updates) {
  const { x, z } = RETURN_PORTAL;
  const iceM = mat(0xbfe6ff, { roughness: 0.15, metalness: 0.1, emissive: 0x2f8fd8, emissiveIntensity: 0.35, flatShading: true });
  const krampM = mat(0x2a1626, { roughness: 0.6, flatShading: true });
  const W2 = 4;
  const H = 5;
  for (const s of [-1, 1]) {
    const pz = z + s * (W2 + 1.0);
    put(C, new THREE.BoxGeometry(2.6, 0.9, 2.6), M.frostDark, x, 0.45, pz);
    // 一叢斜斜嘅冰刺做柱
    put(C, new THREE.CylinderGeometry(0.7, 0.95, H + 0.6, 5), iceM, x, (H + 0.6) / 2 + 0.6, pz);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * PI * 2 + 0.4;
      const h = 2.6 + k * 0.7;
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.45, h, 5), k % 2 ? iceM : M.cyan);
      m.position.set(x + Math.cos(a) * 0.9, 0.6 + h / 2, pz + Math.sin(a) * 0.9);
      m.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
      C.add(m);
    }
    put(C, new THREE.OctahedronGeometry(0.9, 0), M.cyan, x, H + 2.0, pz, 0, 0, 0, false);
    addCollider(x, pz, 1.4);
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(W2 + 1.0, 0.6, 6, 28, PI), iceM);
  arch.position.set(x, H + 0.6, z);
  arch.rotation.y = PI / 2;
  C.add(arch);
  // 😈 Krampus 彎角（話俾你知呢度通去 Krampus' Dimension）
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.28, 6, 14, PI * 0.9), krampM);
    horn.position.set(x, H + W2 + 1.3, z + s * 1.4);
    horn.rotation.set(0, PI / 2, s > 0 ? -0.2 : PI + 0.2);
    C.add(horn);
  }
  put(C, new THREE.BoxGeometry(3.4, 0.12, W2 * 2 + 4), M.cyan, x + 0.4, 0.04, z, 0, 0, 0, false);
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
        vec3 c = mix(vec3(0.35,0.12,0.45), vec3(0.75,0.95,1.), sw*0.7 + sw2*0.3);
        c += vec3(1.)*smoothstep(1.2, 0., r)*0.6;
        gl_FragColor = vec4(c, 0.85); }`,
    }),
  );
  swirl.position.set(x + 0.05, 0.6, z);
  swirl.rotation.y = PI / 2;
  root.add(swirl);
  updates.push((t) => (swirl.material.uniforms.uT.value = t));
  const sign = makeSign([{ text: '😈 Back to the Snowy Village', size: 0.42 }, { text: 'Carrying a pet? It goes to your Hub!', size: 0.24, color: '#b3e5fc' }], 8.4, 1.9, THEMES.ice);
  sign.position.set(x + 0.9, H + W2 + 3.4, z);
  sign.rotation.y = PI / 2;
  root.add(sign);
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
  const v = new THREE.Vector3();
  const Z = {
    zn, S, L, s, i,
    wx: (lx) => cx + s * lx,
    wz: (d) => zoneZ(zn, d),
    col: (lx, d, rad) => addCollider(cx + s * lx, zoneZ(zn, d), rad),
    // 喺某個 group（S 入面）嘅本地座標加撞牆圓
    colIn: (g, x, z, rad) => {
      g.updateWorldMatrix(true, false);
      v.set(x, 0, z).applyMatrix4(g.matrixWorld);
      addCollider(v.x, v.z, rad);
    },
    face: (lx) => (lx < 0 ? PI / 2 : -PI / 2), // 兩邊嘅嘢望中間
    updates,
  };
  // 地板
  const floorMat = [toyFloor, candyFloor, hamletFloor, citadelFloor][i]();
  const floor = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2, 1, ZONE_DEPTH), floorMat);
  floor.position.set(0, -0.5, -ZONE_DEPTH / 2);
  floor.receiveShadow = true;
  L.add(floor); // 有紋理：唔焊
  // 主題圍邊（左、右、尾、前面兩段；前面中間留閘口）
  const wall = [toyWall, candyWall, hamletWall, citadelWall][i](Z, Mz);
  const hole = GATE_PX + 1.7;
  wallRun(Z, -HALF, 0, -HALF, ZONE_DEPTH, wall, 'side');
  wallRun(Z, HALF, ZONE_DEPTH, HALF, 0, wall, 'side');
  wallRun(Z, -HALF, ZONE_DEPTH, HALF, ZONE_DEPTH, wall, 'back');
  wallRun(Z, -HALF, 0, -hole, 0, wall, 'front');
  wallRun(Z, hole, 0, HALF, 0, wall, 'front');
  // 區入面嘅嘢
  [toyZone, candyZone, hamletZone, citadelZone][i](Z, Mz);
  buildNests(Z, Mz);
  gateArch(Z, Mz, i, info);
  // 拆入 chunks
  S.updateMatrixWorld(true);
  for (const child of [...S.children]) {
    child.updateMatrixWorld(true);
    child.applyMatrix4(S.matrixWorld);
    C.add(child);
  }
}

// 一段圍邊：本地 (lx, d) 由 a 去 b；build(g, gL, len, kind) 喺 g 入面砌：x 沿住牆、+z = 向住區入面、z < 0 = 牆外
//   kind：'side'（兩區中間，外面有 5 米）、'back'（最尾，外面好闊）、'front'（大道嗰邊：牆薄，兩面都見到）
function wallRun(Z, lxA, dA, lxB, dB, build, kind) {
  const ax = lxA, az = -dA, bx = lxB, bz = -dB;
  const dx = bx - ax, dz = bz - az;
  const len = Math.hypot(dx, dz);
  const th = Math.atan2(-dz, dx);
  const mx = (ax + bx) / 2, mz = (az + bz) / 2;
  const nx = -dz / len, nz = dx / len; // 本地 +z 指去邊
  const flip = nx * (0 - mx) + nz * (-ZONE_DEPTH / 2 - mz) < 0; // 本地 +z 一定指去區中間
  const g = new THREE.Group();
  const gL = new THREE.Group();
  for (const q of [g, gL]) {
    q.position.set(mx, 0, mz);
    q.rotation.y = th + (flip ? PI : 0);
  }
  Z.S.add(g);
  Z.L.add(gL);
  build(g, gL, len, kind);
}

// ---- 地板物料 ----
function toyFloor() {
  return new THREE.MeshStandardMaterial({ map: plankTex(HALF / 3, ZONE_DEPTH / 6), roughness: 0.7 });
}
function candyFloor() {
  return new THREE.MeshStandardMaterial({ map: frostingTex('#f3a6c6', '#fde4ee', HALF / 5, ZONE_DEPTH / 10), roughness: 0.6 });
}
function hamletFloor() {
  return new THREE.MeshStandardMaterial({ map: snowTex(HALF / 7, ZONE_DEPTH / 14), roughness: 0.92 });
}
function citadelFloor() {
  return new THREE.MeshStandardMaterial({ map: iceTileTex(HALF / 2.5, ZONE_DEPTH / 5), roughness: 0.12, metalness: 0.15 });
}

// =====================================================================
// 🧱 主題圍邊（Issue #41 v2 小朋友：「the walls there are not cool at all」）
// =====================================================================
// 🪖 Toyworks：巨型齒輪 + 發條鐘塔 + 蒸汽管（鋼板牆、黃銅邊、會轉嘅大齒輪、火爐窗）
function toyWall(Z, M) {
  const plate = new THREE.MeshStandardMaterial({ map: steelPlateTex(), roughness: 0.5, metalness: 0.55 });
  const brass = mat(0xc99a3e, { metalness: 0.85, roughness: 0.28 });
  const copper = mat(0xb5643a, { metalness: 0.8, roughness: 0.35 });
  const steel = mat(0x8f9aa6, { metalness: 0.85, roughness: 0.3 });
  const furnace = glow(0xff8a2a, 2.2);
  const clockM = new THREE.MeshStandardMaterial({ map: clockTex(), roughness: 0.5, emissive: 0xffe9b0, emissiveIntensity: 0.35, emissiveMap: clockTex() });
  const gGeo = gearGeo(14);
  const gGeo2 = gearGeo(10);
  const r = rng(2201);
  const gears = [];
  Z.updates.push((t) => gears.forEach((q) => (q.m.rotation.z = t * q.sp + q.p)));
  return (g, gL, len, kind) => {
    const front = kind === 'front';
    const T = front ? 1.4 : 4.2;
    const H = front ? 7.5 : 9;
    const zc = front ? 0 : -T / 2;
    const wg = new THREE.BoxGeometry(len, H, T);
    const uv = wg.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / 5), uv.getY(k) * (H / 5));
    add(g, wg, plate, 0, H / 2, zc);
    for (const y of [0.4, H - 0.3]) add(g, new THREE.BoxGeometry(len, 0.5, T + 0.3), brass, 0, y, zc, 0, 0, 0, false);
    // 蒸汽管（頂）
    add(g, new THREE.CylinderGeometry(0.38, 0.38, len, 10), copper, 0, H + 0.4, zc, 0, 0, PI / 2, false);
    // 發條鐘塔：每 ~16 米一座（兩頭唔放，留俾轉角）
    const n = Math.max(1, Math.round(len / 16));
    const step = len / n;
    for (let k = 0; k <= n; k++) {
      const x = -len / 2 + k * step;
      if (front && (k === 0 || k === n)) continue;
      const tz = zc;
      const th = H + 5 + (k % 2) * 2.5;
      add(g, new THREE.CylinderGeometry(2.0, 2.3, th, 12), plate, x, th / 2, tz);
      for (let y = 1.2; y < th - 0.5; y += 2.6) add(g, new THREE.TorusGeometry(2.12, 0.16, 6, 20), brass, x, y, tz, PI / 2, 0, 0, false);
      // 火爐窗（入面嗰面 + 外面）
      for (const sz of [1, -1]) {
        add(g, new THREE.BoxGeometry(0.8, 1.6, 0.2), furnace, x, th * 0.45, tz + sz * 2.15, 0, 0, 0, false);
        add(g, new THREE.CircleGeometry(1.25, 28), clockM, x, th - 1.6, tz + sz * 2.2, 0, sz > 0 ? 0 : PI, 0, false);
        add(g, new THREE.TorusGeometry(1.32, 0.14, 6, 28), brass, x, th - 1.6, tz + sz * 2.22, 0, 0, 0, false);
      }
      // 頂：齒輪皇冠 + 尖頂 + 煙囪
      const crown = add(g, gGeo, brass, x, th + 0.15, tz, PI / 2, 0, 0, false);
      crown.scale.set(2.5, 2.5, 1.2);
      add(g, new THREE.ConeGeometry(1.9, 3.2, 12), copper, x, th + 1.9, tz, 0, 0, 0, false);
      add(g, new THREE.SphereGeometry(0.35, 10, 8), brass, x, th + 3.7, tz, 0, 0, 0, false);
      add(g, new THREE.CylinderGeometry(0.3, 0.38, 2.2, 8), steel, x + 1.2, th + 1.4, tz - 0.6, 0, 0, 0, false);
      Z.colIn(g, x, tz, 2.4);
    }
    // 大齒輪（入面嗰面，會轉）：每兩座塔中間一個，大細唔同
    for (let k = 0; k < n; k++) {
      const x = -len / 2 + (k + 0.5) * step;
      const R = 2.4 + r() * 1.3;
      const y = R * 0.55 + 1.6 + r() * 1.2;
      const m = new THREE.Mesh(k % 2 ? gGeo2 : gGeo, k % 3 ? brass : steel);
      m.scale.set(R, R, 1.6);
      m.position.set(x, y, zc + T / 2 + 0.3);
      m.castShadow = true;
      gL.add(m);
      gears.push({ m, sp: (k % 2 ? 1 : -1) * (0.5 / R), p: r() * 6 });
      add(g, new THREE.CylinderGeometry(0.4, 0.4, 0.9, 10), brass, x, y, zc + T / 2 + 0.3, PI / 2, 0, 0, false);
      // 咬住嘅細齒輪
      const r2 = R * 0.5;
      const m2 = new THREE.Mesh(gGeo2, copper);
      m2.scale.set(r2, r2, 1.6);
      const a = 0.6 + r() * 0.8;
      m2.position.set(x + Math.cos(a) * (R + r2) * 0.86, y + Math.sin(a) * (R + r2) * 0.86, zc + T / 2 + 0.35);
      gL.add(m2);
      gears.push({ m: m2, sp: -(k % 2 ? 1 : -1) * (0.5 / r2), p: r() * 6 });
      if (front) {
        // 大道嗰面都有一個（細啲）
        const m3 = new THREE.Mesh(gGeo, brass);
        m3.scale.set(R * 0.8, R * 0.8, 1.4);
        m3.position.set(x, y, -T / 2 - 0.3);
        gL.add(m3);
        gears.push({ m: m3, sp: (k % 2 ? -1 : 1) * (0.5 / R), p: r() * 6 });
      }
    }
  };
}

// 🍭 Gumdrop Grove：糖晶崖（一叢叢尖尖嘅半透明硬糖水晶，入面發光；焦糖滴）
function candyWall(Z, M) {
  const cols = [0xff5fa2, 0xc65bff, 0x5ff2c8, 0xffb3e0, 0xff8a4d];
  const crys = cols.map((c) => mat(c, { roughness: 0.08, metalness: 0.15, emissive: c, emissiveIntensity: 0.32, flatShading: true }));
  const tips = cols.map((c) => glow(c, 1.7, { flatShading: true }));
  const rock = mat(0x5b2346, { roughness: 0.6, flatShading: true }); // 深莓色糖岩
  const caramel = mat(0xd98a2b, { roughness: 0.25, metalness: 0.1 });
  const r = rng(2202);
  const shardGeo = new THREE.CylinderGeometry(0.62, 1, 1, 6);
  shardGeo.translate(0, 0.5, 0);
  const tipGeo = new THREE.ConeGeometry(0.62, 1, 6);
  tipGeo.translate(0, 0.5, 0);
  const shard = (g, x, z, rad, h, tilt, rot, ci) => {
    const p = new THREE.Group();
    p.position.set(x, 0, z);
    p.rotation.set(tilt[0], rot, tilt[1]);
    const body = add(p, shardGeo, crys[ci], 0, 0, 0, 0, 0, 0);
    body.scale.set(rad, h, rad);
    const tip = add(p, tipGeo, h > 7 ? tips[ci] : crys[ci], 0, h, 0, 0, 0, 0, false);
    tip.scale.set(rad * 0.62, rad * 1.8, rad * 0.62);
    g.add(p);
  };
  return (g, gL, len, kind) => {
    const front = kind === 'front';
    const T = front ? 1.4 : 4.4;
    const zc = front ? 0 : -T / 2;
    // 糖岩底（起伏）
    for (let x = -len / 2; x < len / 2; x += 3.5) {
      const w = Math.min(4.2, len / 2 - x + 0.4);
      const h = 3 + r() * 2.5;
      const b = add(g, new THREE.DodecahedronGeometry(1, 0), rock, x + w / 2, h * 0.45, zc, r(), r(), r());
      b.scale.set(w * 0.75, h, T * 0.62);
    }
    // 糖晶：大支喺牆中線，細支向兩邊斜出嚟
    for (let x = -len / 2 + 1; x < len / 2 - 0.5; x += 1.5 + r() * 1.6) {
      const big = r() < 0.35;
      const h = big ? 9 + r() * 7 : 4 + r() * 4.5;
      const rad = big ? 1.1 + r() * 0.6 : 0.6 + r() * 0.5;
      const side = r() < 0.5 ? 1 : -1;
      const z = zc + (big ? (r() - 0.5) * T * 0.4 : side * T * 0.32);
      const lean = big ? 0.12 : 0.35;
      shard(g, x, z, rad, h, [side * lean * (0.4 + r()), (r() - 0.5) * 0.3], r() * 6, Math.floor(r() * cols.length));
    }
    // 入面嗰面：腳下細糖晶（發光）+ 焦糖滴
    for (let x = -len / 2 + 1.2; x < len / 2 - 0.8; x += 2.2 + r() * 2) {
      const ci = Math.floor(r() * cols.length);
      shard(g, x, zc + T / 2 + 0.3, 0.3 + r() * 0.25, 1 + r() * 1.4, [0.5 + r() * 0.3, 0], r() * 6, ci);
      if (r() < 0.5) {
        const l = 0.8 + r() * 1.8;
        add(g, new THREE.CylinderGeometry(0.18, 0.12, l, 6), caramel, x + 0.6, 3.6 - l / 2, zc + T / 2 - 0.05, 0, 0, 0, false);
        add(g, new THREE.SphereGeometry(0.2, 6, 4), caramel, x + 0.6, 3.6 - l, zc + T / 2 - 0.05, 0, 0, 0, false);
      }
    }
    if (!front) for (let x = -len / 2 + 6; x < len / 2 - 4; x += 12) Z.colIn(g, x, zc + T / 2 + 0.3, 1.2);
  };
}

// 🏡 Hearthglow Hamlet：雪石城牆 + 垛口 + 燈籠 + 尖頂哨塔
function hamletWall(Z, M) {
  const stone = new THREE.MeshStandardMaterial({ map: rampartTex(), roughness: 0.9 });
  const darkStone = mat(0x4c5563, { roughness: 0.9, flatShading: true });
  const slate = mat(0x34404f, { roughness: 0.7, flatShading: true });
  const iron = mat(0x1e1e22, { roughness: 0.5, metalness: 0.6 });
  const lanternGlass = glow(0xffb347, 2.4);
  const banner = mat(0x8e1b1b, { roughness: 0.8, side: THREE.DoubleSide });
  const wreath = mat(0x1f6b3a, { roughness: 0.8, flatShading: true });
  const r = rng(2203);
  const lantern = (g, x, y, z, dir) => {
    add(g, new THREE.BoxGeometry(0.12, 0.12, 0.9), iron, x, y + 0.75, z + dir * 0.45, 0, 0, 0, false);
    add(g, new THREE.BoxGeometry(0.55, 0.75, 0.55), lanternGlass, x, y, z + dir * 0.9, 0, 0, 0, false);
    add(g, new THREE.ConeGeometry(0.48, 0.42, 4), iron, x, y + 0.6, z + dir * 0.9, 0, PI / 4, 0, false);
    add(g, new THREE.BoxGeometry(0.62, 0.1, 0.62), iron, x, y - 0.42, z + dir * 0.9, 0, 0, 0, false);
  };
  return (g, gL, len, kind) => {
    const front = kind === 'front';
    const T = front ? 1.6 : 4.0;
    const H = front ? 6.5 : 8;
    const zc = front ? 0 : -T / 2;
    const wg = new THREE.BoxGeometry(len, H, T);
    const uv = wg.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / 4.5), uv.getY(k) * (H / 4.5));
    add(g, wg, stone, 0, H / 2, zc);
    add(g, new THREE.BoxGeometry(len, 1.1, T + 0.5), darkStone, 0, 0.55, zc, 0, 0, 0, false);
    add(g, new THREE.BoxGeometry(len + 0.1, 0.35, T + 0.5), M.snow, 0, H + 0.15, zc, 0, 0, 0, false);
    // 垛口（頂）+ 雪
    for (let x = -len / 2 + 0.7; x < len / 2 - 0.4; x += 2.1) {
      add(g, new THREE.BoxGeometry(1.2, 1.2, T), stone, x, H + 0.9, zc, 0, 0, 0, false);
      add(g, new THREE.BoxGeometry(1.3, 0.3, T + 0.1), M.snow, x, H + 1.6, zc, 0, 0, 0, false);
    }
    // 燈籠（每 7 米；入面嗰面，前面牆兩面都有）
    for (let x = -len / 2 + 3.5; x < len / 2 - 2; x += 7) {
      lantern(g, x, H - 2.4, zc + T / 2, 1);
      if (front) lantern(g, x, H - 2.4, zc - T / 2, -1);
    }
    // 哨塔：每 ~22 米（前面牆唔放）
    if (!front) {
      const n = Math.max(1, Math.round(len / 22));
      for (let k = 0; k <= n; k++) {
        const x = -len / 2 + (k * len) / n;
        const th = H + 4;
        add(g, new THREE.BoxGeometry(4.2, th, 4.2), stone, x, th / 2, zc);
        add(g, new THREE.BoxGeometry(4.8, 0.6, 4.8), darkStone, x, th, zc, 0, 0, 0, false);
        add(g, new THREE.ConeGeometry(3.6, 4.6, 4), slate, x, th + 2.6, zc, 0, PI / 4, 0);
        add(g, new THREE.ConeGeometry(2.4, 1.4, 4), M.snow, x, th + 2.0, zc, 0, PI / 4, 0, false);
        add(g, new THREE.BoxGeometry(0.5, 1.4, 0.15), lanternGlass, x, th - 2.2, zc + 2.12, 0, 0, 0, false);
        add(g, new THREE.CylinderGeometry(0.06, 0.06, 2.2, 5), iron, x, th + 5.6, zc, 0, 0, 0, false);
        const flag = add(g, new THREE.PlaneGeometry(1.4, 0.8), banner, x + 0.72, th + 6.2, zc, 0, 0, 0, false);
        flag.rotation.y = r();
        Z.colIn(g, x, zc + 1.5, 2.2);
      }
      // 紅旗 + 花環（入面嗰面）
      for (let x = -len / 2 + 11; x < len / 2 - 6; x += 22) {
        add(g, new THREE.PlaneGeometry(1.8, 3.4), banner, x, H - 2.6, zc + T / 2 + 0.06, 0, 0, 0, false);
        add(g, new THREE.TorusGeometry(0.6, 0.2, 6, 14), wreath, x, H - 2.0, zc + T / 2 + 0.2, 0, 0, 0, false);
      }
    }
    // 牆腳雪堆
    for (let x = -len / 2 + 1; x < len / 2; x += 3 + r() * 2.5) {
      const b = add(g, new THREE.SphereGeometry(1, 9, 4, 0, PI * 2, 0, PI / 2), M.snow, x, 0, zc + T / 2 + 0.1, 0, 0, 0, false);
      b.scale.set(1.4 + r() * 1.2, 0.5 + r() * 0.5, 0.8);
    }
  };
}

// 🏰 Frostspire Citadel：一排參差嘅冰刺尖塔 + 發光符文石
let _runeMat = null;
function citadelWall(Z, M) {
  const iceL = mat(0xd8f2ff, { roughness: 0.08, metalness: 0.12, emissive: 0x3a8fd8, emissiveIntensity: 0.32, flatShading: true });
  const iceD = mat(0x5f9fd8, { roughness: 0.1, metalness: 0.2, emissive: 0x1d4f98, emissiveIntensity: 0.4, flatShading: true });
  const core = new THREE.MeshStandardMaterial({ map: glacierTex(), roughness: 0.15, metalness: 0.15, emissive: 0x0d2f68, emissiveIntensity: 0.35 });
  const runeStone = mat(0x1c2438, { roughness: 0.7, flatShading: true });
  const runeM = (_runeMat ||= additive(0x8fe8ff, 0.85, { map: runeTexture('#9feaff', 141) }));
  const cyan = glow(0x7fdcff, 1.9, { flatShading: true });
  const r = rng(2204);
  const spikeGeo = new THREE.ConeGeometry(1, 1, 5);
  spikeGeo.translate(0, 0.5, 0);
  Z.updates.push((t) => (runeM.opacity = 0.55 + 0.35 * Math.sin(t * 1.7) ** 2));
  return (g, gL, len, kind) => {
    const front = kind === 'front';
    const T = front ? 1.6 : 4.4;
    const zc = front ? 0 : -T / 2;
    const H = front ? 5 : 6.5;
    const wg = new THREE.BoxGeometry(len, H, T);
    const uv = wg.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / 8), uv.getY(k) * 1);
    add(g, wg, core, 0, H / 2, zc);
    add(g, new THREE.BoxGeometry(len, 0.18, 0.12), cyan, 0, 0.7, zc + T / 2 + 0.06, 0, 0, 0, false);
    // 冰刺：參差高低（大支 12–22 米），向外少少斜
    for (let x = -len / 2 + 0.8; x < len / 2 - 0.4; x += 1.3 + r() * 1.5) {
      const big = r() < 0.3;
      const h = big ? 12 + r() * 10 : 5 + r() * 6;
      const rad = big ? 1.4 + r() * 0.7 : 0.7 + r() * 0.6;
      const m = add(g, spikeGeo, r() < 0.55 ? iceL : iceD, x, H * 0.4, zc + (r() - 0.5) * T * 0.6, -0.12 - r() * 0.15, r() * 6, (r() - 0.5) * 0.3);
      m.scale.set(rad, h, rad * (0.7 + r() * 0.4));
    }
    // 細冰刺（入面嗰面，斜向外面）
    for (let x = -len / 2 + 1; x < len / 2 - 0.5; x += 1.6 + r() * 1.2) {
      const m = add(g, spikeGeo, iceL, x, 0, zc + T / 2 + 0.2, 0.55 + r() * 0.3, r() * 6, 0, false);
      m.scale.set(0.35 + r() * 0.2, 1.6 + r() * 1.6, 0.35);
    }
    // 符文石（每 6 米）：黑石碑 + 發光符文
    for (let x = -len / 2 + 3; x < len / 2 - 2; x += 6) {
      add(g, new THREE.BoxGeometry(1.4, 2.6, 0.7), runeStone, x, 1.3, zc + T / 2 + 0.4, -0.06, 0, 0);
      add(gL, new THREE.PlaneGeometry(1.2, 1.2), runeM, x, 1.5, zc + T / 2 + 0.78, 0, 0, 0, false); // 會閃：唔焊
      add(g, new THREE.OctahedronGeometry(0.28, 0), cyan, x, 3.0, zc + T / 2 + 0.4, 0, 0, 0, false);
      if (front) {
        add(g, new THREE.BoxGeometry(1.4, 2.6, 0.7), runeStone, x, 1.3, zc - T / 2 - 0.4, 0.06, 0, 0);
        add(gL, new THREE.PlaneGeometry(1.2, 1.2), runeM, x, 1.5, zc - T / 2 - 0.78, 0, PI, 0, false);
      }
      if (!front && Math.round(x) % 12 === 0) Z.colIn(g, x, zc + T / 2 + 0.4, 0.9);
    }
  };
}

// =====================================================================
// 🚪 閘門（每區一款；橫樑頂 = GATE_BEAM_Y，Boss 牌企喺上面）
// =====================================================================
function gateArch(Z, M, i, info) {
  const { S, L } = Z;
  const PX = GATE_PX;
  const beamH = 1.3;
  const beamY = GATE_BEAM_Y - beamH / 2;
  const themes = [THEMES.red, THEMES.pink, THEMES.orange, THEMES.ice];
  if (i === 0) {
    // 🪖 發條大閘：兩座黃銅齒輪塔 + 頂上半個大齒輪（會轉）+ 中間大鐘 + 活塞
    const plate = new THREE.MeshStandardMaterial({ map: steelPlateTex(), roughness: 0.5, metalness: 0.55 });
    const brass = mat(0xd4a64a, { metalness: 0.85, roughness: 0.26 });
    const copper = mat(0xb5643a, { metalness: 0.8, roughness: 0.35 });
    const furnace = glow(0xff8a2a, 2.2);
    for (const sx of [-1, 1]) {
      add(S, new THREE.BoxGeometry(3.2, GATE_BEAM_Y, 3.2), plate, sx * PX, GATE_BEAM_Y / 2, 0);
      for (let y = 1; y < GATE_BEAM_Y; y += 2.2) add(S, new THREE.BoxGeometry(3.5, 0.3, 3.5), brass, sx * PX, y, 0, 0, 0, 0, false);
      for (const sz of [1, -1]) add(S, new THREE.BoxGeometry(1.0, 2.2, 0.2), furnace, sx * PX, 4.2, sz * 1.65, 0, 0, 0, false);
      add(S, new THREE.ConeGeometry(2.0, 3.0, 4), copper, sx * PX, GATE_BEAM_Y + 2.4, 0, 0, PI / 4, 0);
      add(S, new THREE.SphereGeometry(0.4, 10, 8), brass, sx * PX, GATE_BEAM_Y + 4.1, 0, 0, 0, 0, false);
      // 活塞（會郁）
      const pist = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 2.6, 10), brass);
      pist.position.set(sx * (PX - 2.0), 3, 1.0);
      L.add(pist);
      Z.updates.push((t) => (pist.position.y = 3 + Math.sin(t * 3 + sx) * 0.8));
      add(S, new THREE.CylinderGeometry(0.45, 0.45, 2.4, 10), copper, sx * (PX - 2.0), 1.2, 1.0, 0, 0, 0, false);
    }
    add(S, new THREE.BoxGeometry(PX * 2 + 3.2, beamH, 2.2), plate, 0, beamY, 0);
    for (const y of [beamY - beamH / 2, beamY + beamH / 2]) add(S, new THREE.BoxGeometry(PX * 2 + 3.4, 0.2, 2.4), brass, 0, y, 0, 0, 0, 0, false);
    const big = new THREE.Mesh(gearGeo(16), brass);
    big.scale.set(4.4, 4.4, 1.2);
    big.position.set(0, GATE_BEAM_Y + 0.2, -0.6);
    L.add(big);
    const clockM = new THREE.MeshStandardMaterial({ map: clockTex(), roughness: 0.5, emissive: 0xffe9b0, emissiveIntensity: 0.4, emissiveMap: clockTex() });
    for (const sz of [1, -1]) {
      add(S, new THREE.CircleGeometry(1.5, 32), clockM, 0, GATE_BEAM_Y + 2.6, sz * 0.05 - 0.6 + sz * 0.9, 0, sz > 0 ? 0 : PI, 0, false);
    }
    Z.updates.push((t) => (big.rotation.z = t * 0.25));
  } else if (i === 1) {
    // 🍭 糖晶拱門：兩支扭紋硬糖尖塔交叉成拱 + 中間一粒發光大糖晶
    const pink = mat(0xff5fa2, { roughness: 0.08, metalness: 0.15, emissive: 0xff5fa2, emissiveIntensity: 0.35, flatShading: true });
    const mint = mat(0x5ff2c8, { roughness: 0.08, metalness: 0.15, emissive: 0x5ff2c8, emissiveIntensity: 0.35, flatShading: true });
    const violet = glow(0xc65bff, 1.8, { flatShading: true });
    const rock = mat(0x5b2346, { roughness: 0.6, flatShading: true });
    for (const sx of [-1, 1]) {
      const b = add(S, new THREE.DodecahedronGeometry(2.0, 0), rock, sx * PX, 1.0, 0);
      b.scale.set(1, 0.8, 1);
      for (let k = 0; k < 6; k++) {
        const h = GATE_BEAM_Y + 2 - k * 1.1;
        const m = add(S, new THREE.CylinderGeometry(0.35, 0.8, h, 6), k % 2 ? pink : mint, sx * PX + Math.cos(k * 1.9) * 0.9, h / 2, Math.sin(k * 1.9) * 0.9, Math.sin(k) * 0.12, k, -sx * (0.05 + k * 0.04));
        m.castShadow = true;
      }
      add(S, new THREE.ConeGeometry(0.9, 3.4, 6), violet, sx * PX, GATE_BEAM_Y + 3.2, 0, 0, 0, -sx * 0.15, false);
    }
    // 橫樑 = 一排斜斜嘅糖晶
    add(S, new THREE.BoxGeometry(PX * 2 + 2, beamH, 1.8), rock, 0, beamY, 0);
    for (let k = -6; k <= 6; k++) {
      const m = add(S, new THREE.ConeGeometry(0.45, 1.6 + ((k * 7 + 3) % 4) * 0.5, 6), k % 2 ? pink : mint, k * 1.0, GATE_BEAM_Y + 0.4, 0, 0, 0, k * 0.08, false);
      m.position.y += 0.5;
    }
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.2, 0), violet);
    core.position.set(0, GATE_BEAM_Y + 3.4, 0);
    core.scale.y = 1.6;
    L.add(core);
    Z.updates.push((t) => {
      core.rotation.y = t * 0.8;
      core.position.y = GATE_BEAM_Y + 3.4 + Math.sin(t * 1.5) * 0.3;
    });
  } else if (i === 2) {
    // 🏡 石門樓：兩座石塔 + 吊起咗嘅鐵閘 + 火盆 + 花環
    const stone = new THREE.MeshStandardMaterial({ map: rampartTex(), roughness: 0.9 });
    const slate = mat(0x34404f, { roughness: 0.7, flatShading: true });
    const iron = mat(0x1e1e22, { roughness: 0.5, metalness: 0.6 });
    const fire = glow(0xff9d3a, 2.4);
    const wreath = mat(0x1f6b3a, { roughness: 0.8, flatShading: true });
    for (const sx of [-1, 1]) {
      add(S, new THREE.BoxGeometry(3.6, GATE_BEAM_Y + 1.5, 3.6), stone, sx * PX, (GATE_BEAM_Y + 1.5) / 2, 0);
      add(S, new THREE.ConeGeometry(3.0, 4.2, 4), slate, sx * PX, GATE_BEAM_Y + 3.6, 0, 0, PI / 4, 0);
      add(S, new THREE.ConeGeometry(2.0, 1.2, 4), M.snow, sx * PX, GATE_BEAM_Y + 3.0, 0, 0, PI / 4, 0, false);
      // 火盆（大道嗰面）
      add(S, new THREE.CylinderGeometry(0.7, 0.4, 0.7, 8), iron, sx * (PX + 0.2), 3.4, 2.5, 0, 0, 0, false);
      add(S, new THREE.CylinderGeometry(0.12, 0.12, 3.0, 6), iron, sx * (PX + 0.2), 1.6, 2.5, 0, 0, 0, false);
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.3, 7), fire);
      f.position.set(sx * (PX + 0.2), 4.3, 2.5);
      L.add(f);
      Z.updates.push((t) => f.scale.set(1, 0.85 + Math.abs(Math.sin(t * 9 + sx)) * 0.35, 1));
      for (const zz of [1.85, -1.85]) add(S, new THREE.TorusGeometry(0.75, 0.25, 6, 16), wreath, sx * PX, 6.0, zz, 0, 0, 0, false);
    }
    add(S, new THREE.BoxGeometry(PX * 2 + 3, beamH + 0.6, 2.6), stone, 0, beamY + 0.3, 0);
    add(S, new THREE.BoxGeometry(PX * 2 + 3.2, 0.35, 2.8), M.snow, 0, GATE_BEAM_Y + 0.15, 0, 0, 0, 0, false);
    // 吊起咗嘅鐵閘（喺橫樑下面露出一截尖）
    for (let x = -4.5; x <= 4.5; x += 0.9) {
      add(S, new THREE.BoxGeometry(0.14, 1.6, 0.14), iron, x, beamY - beamH / 2 - 0.6, 0, 0, 0, 0, false);
      add(S, new THREE.ConeGeometry(0.12, 0.35, 4), iron, x, beamY - beamH / 2 - 1.55, 0, PI, 0, 0, false);
    }
    add(S, new THREE.BoxGeometry(9.4, 0.14, 0.14), iron, 0, beamY - beamH / 2 - 0.3, 0, 0, 0, 0, false);
  } else {
    // 🏰 冰符文大閘：兩支巨型冰刺 + 拱形符文 + 浮喺頂嘅冰晶楔石
    const iceL = mat(0xd8f2ff, { roughness: 0.08, metalness: 0.12, emissive: 0x3a8fd8, emissiveIntensity: 0.35, flatShading: true });
    const iceD = mat(0x5f9fd8, { roughness: 0.1, metalness: 0.2, emissive: 0x1d4f98, emissiveIntensity: 0.4, flatShading: true });
    const cyan = glow(0x7fdcff, 1.9, { flatShading: true });
    const runeStone = mat(0x1c2438, { roughness: 0.7, flatShading: true });
    for (const sx of [-1, 1]) {
      add(S, new THREE.CylinderGeometry(1.3, 1.7, GATE_BEAM_Y, 6), iceD, sx * PX, GATE_BEAM_Y / 2, 0);
      add(S, new THREE.ConeGeometry(1.4, 6.5, 6), iceL, sx * PX, GATE_BEAM_Y + 3.25, 0, 0, 0, -sx * 0.08);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * PI * 2 + 0.3;
        const h = 3 + k * 1.2;
        add(S, new THREE.ConeGeometry(0.5, h, 5), k % 2 ? iceL : cyan, sx * PX + Math.cos(a) * 1.5, h / 2, Math.sin(a) * 1.5, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3, false);
      }
      for (const sz of [1, -1]) add(S, new THREE.BoxGeometry(0.22, GATE_BEAM_Y - 1.4, 0.22), cyan, sx * PX, GATE_BEAM_Y / 2, sz * 1.45, 0, 0, 0, false);
    }
    add(S, new THREE.BoxGeometry(PX * 2 + 2.4, beamH, 2.0), runeStone, 0, beamY, 0);
    add(S, new THREE.BoxGeometry(PX * 2 + 2.5, 0.2, 2.05), cyan, 0, beamY - beamH / 2 + 0.1, 0, 0, 0, 0, false);
    const runeM = (_runeMat ||= additive(0x8fe8ff, 0.85, { map: runeTexture('#9feaff', 141) }));
    for (const sz of [1, -1]) for (let k = -2; k <= 2; k++) add(L, new THREE.PlaneGeometry(1.1, 1.1), runeM, k * 2.4, beamY, sz * 1.02, 0, sz > 0 ? 0 : PI, 0, false);
    for (let k = -6; k <= 6; k++) for (const zz of [0.85, -0.85]) add(S, new THREE.ConeGeometry(0.16, 0.6 + ((k * 5 + 7) % 4) * 0.25, 5), iceL, k * 1.0, beamY - beamH / 2 - 0.4, zz, PI, 0, 0, false);
    const key = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), cyan);
    key.scale.y = 1.8;
    key.position.set(0, GATE_BEAM_Y + 3.6, 0);
    L.add(key);
    Z.updates.push((t) => {
      key.rotation.y = t * 0.7;
      key.position.y = GATE_BEAM_Y + 3.6 + Math.sin(t * 1.3) * 0.35;
    });
  }
  for (const sx of [-1, 1]) Z.col(sx * PX, 0, 1.9);
  // 區名橫額（大道嗰面 + 入面嗰面）
  const num = info.name.split(' - ')[0];
  for (const side of [1, -1]) {
    const sign = makeSign([{ text: `${info.emoji} ${num} · ${['1st', '2nd', '3rd', 'FINAL'][i]}`, size: 0.26 }, { text: info.short, size: 0.4 }], 9, 1.9, themes[i]);
    sign.position.set(0, beamY - beamH / 2 - 1.35, side * 1.3);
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
const sideX = (side, r, pad = 1.6) => side * (MID + pad + r() * Math.max(0.1, SIDE_STRIP - pad * 2));

// =====================================================================
// 🪹 巢（野生動物喺度出現；NEST_SPOTS）：每區一款，扁扁唔擋路 + 慢慢閃嘅光圈
// =====================================================================
function buildNests(Z, M) {
  const i = Z.i;
  const r = rng(3300 + i);
  const ringCol = [0xffb74d, 0xff80ab, 0xffcc80, 0x80d8ff][i];
  const ringM = additive(ringCol, 0.5);
  const ringGeo = new THREE.RingGeometry(1.9, 2.3, 40);
  const rings = [];
  Z.updates.push((t) => rings.forEach((q, k) => {
    q.scale.setScalar(1 + Math.sin(t * 2 + k) * 0.05);
  }));
  Z.updates.push((t) => (ringM.opacity = 0.32 + 0.22 * Math.sin(t * 2) ** 2));
  const straw = mat(0xc9a35a, { roughness: 0.95, flatShading: true });
  const twig = mat(0x6d4a2a, { roughness: 0.9 });
  for (const n of NEST_SPOTS) {
    const g = new THREE.Group();
    g.position.set(n.lx, 0, -n.d);
    g.rotation.y = r() * 6;
    Z.S.add(g);
    if (i === 0) {
      // 🪖 打開咗嘅玩具木箱 + 稻草 + 黃銅角
      const wood = mat(0x8a5a2b, { roughness: 0.8 });
      const brass = mat(0xd4a64a, { metalness: 0.8, roughness: 0.3 });
      for (const [x, z, w, d] of [[0, -1.45, 3.2, 0.25], [0, 1.45, 3.2, 0.25], [-1.45, 0, 0.25, 2.9], [1.45, 0, 0.25, 2.9]]) add(g, new THREE.BoxGeometry(w, 0.55, d), wood, x, 0.27, z, 0, 0, 0, false);
      for (const [x, z] of [[-1.45, -1.45], [1.45, -1.45], [-1.45, 1.45], [1.45, 1.45]]) add(g, new THREE.BoxGeometry(0.4, 0.65, 0.4), brass, x, 0.32, z, 0, 0, 0, false);
      add(g, new THREE.CylinderGeometry(1.35, 1.35, 0.2, 16), straw, 0, 0.12, 0, 0, 0, 0, false);
    } else if (i === 1) {
      // 🍭 糖霜碗 + 一圈細糖晶
      const bowl = mat(0xffc7de, { roughness: 0.4 });
      add(g, new THREE.TorusGeometry(1.4, 0.35, 8, 24), bowl, 0, 0.2, 0, PI / 2, 0, 0, false);
      add(g, new THREE.CylinderGeometry(1.3, 1.3, 0.1, 20), mat(0xfff0f6, { roughness: 0.5 }), 0, 0.06, 0, 0, 0, 0, false);
      const cols = [0xff5fa2, 0xc65bff, 0x5ff2c8];
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * PI * 2;
        add(g, new THREE.ConeGeometry(0.2, 0.7 + r() * 0.5, 6), glow(cols[k % 3], 1.2, { flatShading: true }), Math.cos(a) * 1.85, 0.35, Math.sin(a) * 1.85, Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4, false);
      }
    } else if (i === 2) {
      // 🏡 稻草巢 + 冷衫毯 + 細燈籠
      add(g, new THREE.TorusGeometry(1.35, 0.42, 8, 22), straw, 0, 0.25, 0, PI / 2, 0, 0, false);
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * PI * 2;
        add(g, new THREE.CylinderGeometry(0.05, 0.05, 1.4, 4), twig, Math.cos(a) * 1.45, 0.35, Math.sin(a) * 1.45, PI / 2, a, 0.2, false);
      }
      add(g, new THREE.CylinderGeometry(1.15, 1.15, 0.1, 18), mat(0xa63d32, { roughness: 0.95 }), 0, 0.1, 0, 0, 0, 0, false);
      add(g, new THREE.BoxGeometry(0.35, 0.5, 0.35), glow(0xffb347, 2.2), 1.9, 0.25, 0, 0, 0, 0, false);
      add(g, new THREE.ConeGeometry(0.3, 0.25, 4), mat(0x1e1e22, { metalness: 0.6 }), 1.9, 0.62, 0, 0, PI / 4, 0, false);
    } else {
      // 🏰 冰晶搖籃：一圈斜斜嘅冰晶
      const iceL = mat(0xd8f2ff, { roughness: 0.08, emissive: 0x3a8fd8, emissiveIntensity: 0.4, flatShading: true });
      add(g, new THREE.CylinderGeometry(1.4, 1.6, 0.18, 6), mat(0x3f6fa8, { roughness: 0.2, metalness: 0.2, flatShading: true }), 0, 0.09, 0, 0, 0, 0, false);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * PI * 2;
        add(g, new THREE.ConeGeometry(0.28, 1.2 + r() * 0.6, 5), k % 2 ? iceL : M.cyan, Math.cos(a) * 1.75, 0.5, Math.sin(a) * 1.75, Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45, false);
      }
    }
    const ring = new THREE.Mesh(ringGeo, ringM);
    ring.rotation.x = -PI / 2;
    ring.position.set(n.lx, 0.05, -n.d);
    Z.L.add(ring);
    rings.push(ring);
  }
}

// =====================================================================
// 🪖 Biome 11 Clockwork Toyworks
// =====================================================================
function toyZone(Z, M) {
  const { S, L } = Z;
  const r = rng(1111);
  const atlas = letterMat();
  const brass = mat(0xd4a64a, { metalness: 0.8, roughness: 0.3 });
  // 中間格仔地氈 + 金邊
  const RW = MID * 2 - 2;
  const RD = ZONE_DEPTH - 8;
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), new THREE.MeshStandardMaterial({ map: checkerTex(RW / 6, RD / 6), roughness: 0.85 }));
  rug.rotation.x = -PI / 2;
  rug.position.set(0, 0.015, -(4 + RD / 2));
  rug.receiveShadow = true;
  L.add(rug);
  for (const sx of [-1, 1]) add(S, new THREE.BoxGeometry(0.6, 0.05, RD + 0.6), M.gold, sx * (RW / 2 + 0.3), 0.03, -(4 + RD / 2), 0, 0, 0, false);
  // 兩邊條：鋼鐵哨兵亭、積木堆、大發條匙
  const sentry = (lx, d) => {
    const g = new THREE.Group();
    const sm = new THREE.MeshStandardMaterial({ map: stripeTex('#8e1b1b', '#2b2f36', false, 4), roughness: 0.5, metalness: 0.3 });
    add(g, new THREE.CylinderGeometry(1.5, 1.5, 4.2, 12), sm, 0, 2.1, 0);
    add(g, new THREE.ConeGeometry(1.9, 2.2, 12), mat(0x2b2f36, { metalness: 0.6, roughness: 0.3 }), 0, 5.3, 0);
    add(g, new THREE.SphereGeometry(0.35, 10, 8), brass, 0, 6.6, 0, 0, 0, 0, false);
    add(g, new THREE.BoxGeometry(1.2, 0.5, 0.2), glow(0xff8a2a, 2), 0, 3.0, 1.45, 0, 0, 0, false);
    add(g, new THREE.TorusGeometry(1.52, 0.12, 6, 24), brass, 0, 4.2, 0, PI / 2, 0, 0, false);
    g.position.set(lx, 0, -d);
    g.rotation.y = Z.face(lx);
    S.add(g);
    Z.col(lx, d, 1.8);
  };
  const stack = (lx, d) => {
    const n = 2 + Math.floor(r() * 2);
    let y = 0;
    for (let k = 0; k < n; k++) {
      const s = 2.8 - k * 0.6;
      add(S, letterBox(s, r), atlas, lx + (r() - 0.5) * 0.4, y + s / 2, -d + (r() - 0.5) * 0.4, 0, r() * 0.6, 0);
      y += s;
    }
    Z.col(lx, d, 1.9);
  };
  const keys = [];
  const keyAt = (lx, d) => {
    const k = new THREE.Group();
    add(k, new THREE.CylinderGeometry(0.25, 0.25, 2.2, 10), brass, 0, 0, 0, 0, 0, PI / 2, false);
    for (const sy of [-1, 1]) {
      const loop = add(k, new THREE.TorusGeometry(0.9, 0.28, 8, 20), brass, 1.4, sy * 0.85, 0, 0, 0, 0, false);
      loop.scale.set(0.8, 1, 1);
    }
    k.scale.setScalar(1.3);
    k.position.set(lx, 4.2, -d);
    k.rotation.y = lx < 0 ? 0 : PI;
    L.add(k);
    keys.push(k);
  };
  const plan = [[-1, 10, sentry], [1, 10, sentry], [-1, 36, stack], [1, 40, stack], [-1, 62, sentry], [1, 60, stack], [-1, 84, stack], [1, 88, sentry]];
  for (const [side, d, fn] of plan) fn(side * 31.5, d);
  for (const [side, d] of [[-1, 24], [1, 74]]) keyAt(side * 33.6, d);
  Z.updates.push((t) => keys.forEach((k, i) => (k.rotation.x = t * 1.2 + i)));
  // 牆外：🕰️ 大鐘樓（最尾後面，望入區）
  clockTower(Z, M, 0, ZONE_DEPTH + 16, brass);
  // 中間地上：彈珠、細積木（平、唔擋）
  const marble = new THREE.SphereGeometry(0.28, 8, 6);
  const marbleMats = [glow(0x4fc3f7, 0.4, { roughness: 0.1 }), glow(0xff8a80, 0.4, { roughness: 0.1 }), glow(0xffe082, 0.4, { roughness: 0.1 })];
  for (let k = 0; k < 24; k++) add(S, marble, marbleMats[k % 3], (r() - 0.5) * RW, 0.28, -(8 + r() * 80), 0, 0, 0, false);
}

function clockTower(Z, M, lx, d, brass) {
  const g = new THREE.Group();
  const plate = new THREE.MeshStandardMaterial({ map: steelPlateTex(), roughness: 0.5, metalness: 0.55 });
  const red = mat(0x6e1d18, { roughness: 0.6 });
  add(g, new THREE.BoxGeometry(10, 3, 10), plate, 0, 1.5, 0);
  add(g, new THREE.BoxGeometry(7.4, 22, 7.4), red, 0, 14, 0);
  for (let y = 5; y < 25; y += 3.5) add(g, new THREE.BoxGeometry(7.8, 0.45, 7.8), brass, 0, y, 0, 0, 0, 0, false);
  add(g, new THREE.BoxGeometry(9, 7, 9), plate, 0, 28, 0);
  const cm = new THREE.MeshStandardMaterial({ map: clockTex(), roughness: 0.5, emissive: 0xfff3c0, emissiveIntensity: 0.45, emissiveMap: clockTex() });
  add(g, new THREE.CircleGeometry(3.0, 32), cm, 0, 28, 4.55, 0, 0, 0, false);
  add(g, new THREE.TorusGeometry(3.05, 0.28, 6, 32), brass, 0, 28, 4.6, 0, 0, 0, false);
  add(g, new THREE.ConeGeometry(6.6, 7, 4), mat(0x2b2f36, { metalness: 0.6, roughness: 0.3 }), 0, 35, 0, 0, PI / 4, 0);
  add(g, new THREE.SphereGeometry(0.8, 12, 8), M.gold, 0, 39.2, 0, 0, 0, 0, false);
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.3, 6, 0.3), glow(0xff8a2a, 2), sx * 2, 14, 3.75, 0, 0, 0, false);
  g.position.set(lx, 0, -d);
  Z.S.add(g);
  const hands = new THREE.Group();
  const hm = mat(0x1c1410);
  const hr = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.7, 0.08), hm);
  hr.geometry.translate(0, 0.7, 0);
  const mn = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.5, 0.08), hm);
  mn.geometry.translate(0, 1.15, 0);
  hands.add(hr, mn);
  hands.position.set(lx, 28, -d + 4.7);
  Z.L.add(hands);
  Z.updates.push((t) => {
    mn.rotation.z = -t * 0.5;
    hr.rotation.z = -t * 0.5 / 12 - 1;
  });
}

// =====================================================================
// 🍭 Biome 12 Gumdrop Grove
// =====================================================================
function candyZone(Z, M) {
  const { S, L } = Z;
  const r = rng(1212);
  const stick = mat(0xfffbf2, { roughness: 0.6 });
  const swirlMats = [['#c2185b', '#ffffff'], ['#6a1b9a', '#f8bbd0'], ['#00897b', '#fff59d'], ['#b71c1c', '#ffffff']].map(([a, b]) => new THREE.MeshStandardMaterial({ map: swirlTex(a, b), roughness: 0.25 }));
  const gumCols = [0xff5252, 0x69f0ae, 0xffd740, 0xb388ff, 0xff9100, 0x40c4ff];
  const gumM = gumCols.map((c) => mat(c, { roughness: 0.15, emissive: c, emissiveIntensity: 0.22 }));
  // 薄荷綠糖霜一撻撻（平）
  const mint = new THREE.MeshStandardMaterial({ map: frostingTex('#b9f6df', '#e8fff6', 2, 2, 8), roughness: 0.6, transparent: true, alphaMap: blobAlpha(), depthWrite: false });
  for (let k = 0; k < 10; k++) decal(S, new THREE.CircleGeometry(3 + r() * 4, 24), mint, (r() - 0.5) * MID * 1.8, 6 + r() * 88, 0.012, r() * 6);
  const discGeo = new THREE.CylinderGeometry(0.9, 0.9, 0.08, 24);
  for (let k = 0; k < 16; k++) add(S, discGeo, swirlMats[k % 4], (r() - 0.5) * MID * 1.8, 0.04, -(6 + r() * 84), 0, r() * 6, 0, false);
  const lolly = (lx, d, s) => {
    add(S, new THREE.CylinderGeometry(0.22 * s, 0.25 * s, 5 * s, 8), stick, lx, 2.5 * s, -d);
    const disc = add(S, new THREE.CylinderGeometry(2.0 * s, 2.0 * s, 0.6 * s, 28), swirlMats[Math.floor(r() * 4)], lx, 6.6 * s, -d);
    disc.rotation.set(PI / 2, Z.face(lx) + (r() - 0.5) * 0.8, 0, 'YXZ');
    Z.col(lx, d, 0.6);
  };
  const gumdrop = (lx, d, s) => {
    const g = add(S, new THREE.SphereGeometry(1.2 * s, 16, 10, 0, PI * 2, 0, PI / 2), gumM[Math.floor(r() * gumM.length)], lx, 0, -d);
    g.scale.y = 1.15;
    if (s > 0.9) Z.col(lx, d, 1.1 * s);
  };
  for (const side of [-1, 1]) {
    for (let d = 8; d < 96; d += 9 + r() * 4) {
      if (r() < 0.5) lolly(sideX(side, r), d, 0.9 + r() * 0.4);
      else gumdrop(sideX(side, r), d, 1 + r() * 0.5);
    }
  }
  // 牆外：糖晶山（最尾後面）+ 巨型波板糖
  const peakCols = [0xff5fa2, 0xc65bff, 0x5ff2c8];
  for (let k = 0; k < 9; k++) {
    const lx = -40 + k * 10 + (r() - 0.5) * 4;
    const h = 18 + r() * 16;
    const m = add(S, new THREE.ConeGeometry(4 + r() * 3, h, 6), mat(peakCols[k % 3], { roughness: 0.1, emissive: peakCols[k % 3], emissiveIntensity: 0.3, flatShading: true }), lx, h / 2, -(ZONE_DEPTH + 10 + r() * 8), (r() - 0.5) * 0.2, r() * 3, (r() - 0.5) * 0.2, false);
    m.castShadow = false;
  }
  for (const lx of [-26, 26]) {
    add(S, new THREE.CylinderGeometry(0.6, 0.7, 20, 10), stick, lx, 10, -(ZONE_DEPTH + 7));
    add(S, new THREE.CylinderGeometry(6, 6, 1.2, 36), swirlMats[lx > 0 ? 1 : 0], lx, 24, -(ZONE_DEPTH + 7), PI / 2, 0, 0);
  }
  // ✨ 糖粒閃光（一個 Points）
  L.add(sparkles(Z, 160, [0xffc1e3, 0xc6a0ff, 0xa8ffe8], 0.22));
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
// 一團閃閃（區入面上空，慢慢升）：回傳 Points
function sparkles(Z, n, cols, size) {
  const r = rng(5500 + Z.i);
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const seed = [];
  const c = new THREE.Color();
  for (let k = 0; k < n; k++) {
    seed.push([(r() - 0.5) * HALF * 2, r() * 8, -r() * ZONE_DEPTH, r() * 6]);
    c.setHex(cols[k % cols.length]);
    col.set([c.r, c.g, c.b], k * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false;
  Z.updates.push((t, dt, cam) => {
    if (cam && !inXmasWorld(cam.x, cam.z)) return;
    for (let k = 0; k < n; k++) {
      const s = seed[k];
      pos[k * 3] = s[0] + Math.sin(t * 0.4 + s[3]) * 0.6;
      pos[k * 3 + 1] = mod(s[1] + t * 0.5, 9) + 0.3;
      pos[k * 3 + 2] = s[2] + Math.cos(t * 0.3 + s[3]) * 0.6;
    }
    geo.attributes.position.needsUpdate = true;
  });
  return pts;
}

// =====================================================================
// 🏡 Biome 13 Hearthglow Hamlet
// =====================================================================
function hamletZone(Z, M) {
  const { S, L } = Z;
  const r = rng(1313);
  const trunk = mat(0x5d4037, { roughness: 0.9 });
  const pineM = [mat(0x2e6b47, { flatShading: true }), mat(0x24583b, { flatShading: true })];
  const plaster = [mat(0xe8dcc8), mat(0xd9c6aa), mat(0xc9d3de)];
  const roofs = [mat(0x6b2a24), mat(0x2f3e55), mat(0x3d4a32)];
  const winM = glow(0xffb347, 2.0);
  const timber = mat(0x3e2a1a);
  const pine = (parent, x, z, s, y = 0) => {
    add(parent, new THREE.CylinderGeometry(0.25 * s, 0.35 * s, 1.6 * s, 6), trunk, x, y + 0.8 * s, z, 0, 0, 0, false);
    for (let k = 0; k < 3; k++) {
      add(parent, new THREE.ConeGeometry((2.2 - k * 0.55) * s, 2.4 * s, 8), pineM[k % 2], x, y + (2.2 + k * 1.4) * s, z, 0, k, 0);
      add(parent, new THREE.ConeGeometry((1.3 - k * 0.32) * s, 1.0 * s, 8), M.snow, x, y + (2.95 + k * 1.4) * s, z, 0, k, 0, false);
    }
  };
  // 中間石仔路
  const path = new THREE.Mesh(new THREE.PlaneGeometry(8, ZONE_DEPTH - 8), new THREE.MeshStandardMaterial({ map: cobbleTex(8 / 4, (ZONE_DEPTH - 8) / 4, true), roughness: 0.85, transparent: true, alphaMap: edgeAlpha(), depthWrite: false }));
  path.rotation.x = -PI / 2;
  path.position.set(0, 0.015, -ZONE_DEPTH / 2);
  path.receiveShadow = true;
  L.add(path);
  // 🏠 小屋（兩邊條，望中間；細啲）+ 煙囪煙
  const chimneys = [];
  const cottage = (lx, d, k) => {
    const g = new THREE.Group();
    const W = 6;
    const D = 5;
    const H = 3.8;
    add(g, new THREE.BoxGeometry(W, H, D), plaster[k % 3], 0, H / 2, 0);
    for (const x of [-W / 2, W / 2]) add(g, new THREE.BoxGeometry(0.35, H, 0.35), timber, x, H / 2, D / 2, 0, 0, 0, false);
    add(g, new THREE.BoxGeometry(W, 0.35, 0.35), timber, 0, H, D / 2, 0, 0, 0, false);
    add(g, roofGeo(D + 1.4, 2.8, W + 1), roofs[k % 3], 0, H, 0, 0, PI / 2, 0);
    add(g, roofGeo(D + 1.6, 1.1, W + 1.2), M.snow, 0, H + 1.9, 0, 0, PI / 2, 0, false);
    add(g, new THREE.BoxGeometry(1.3, 2.3, 0.2), mat(0x4a2614), 0, 1.15, D / 2 + 0.1, 0, 0, 0, false);
    for (const x of [-1.9, 1.9]) add(g, new THREE.BoxGeometry(1.1, 1.1, 0.12), winM, x, 2.2, D / 2 + 0.06, 0, 0, 0, false);
    const chx = W / 2 - 1.2;
    add(g, new THREE.BoxGeometry(0.9, 3, 0.9), mat(0x6b3a2e, { roughness: 0.9 }), chx, H + 2, -1);
    g.position.set(lx, 0, -d);
    const ry = Z.face(lx);
    g.rotation.y = ry;
    S.add(g);
    Z.col(lx, d, 3.4);
    const cxl = lx + Math.cos(ry) * chx + Math.sin(ry) * -1;
    const czl = -d + (-Math.sin(ry) * chx + Math.cos(ry) * -1);
    chimneys.push(new THREE.Vector3(cxl, H + 3.6, czl));
  };
  let k = 0;
  for (const side of [-1, 1]) for (let d = 12 + (side > 0 ? 10 : 0); d < 92; d += 26) {
    if (side < 0 && Math.abs(d - 30) < 8) continue; // 西邊 d 30 = ⛏️ 礦洞門口
    cottage(side * 31.2, d, k++);
  }
  for (const [side, d] of [[-1, 8], [1, 50], [-1, 70], [1, 92]]) {
    pine(S, side * 32, -d, 1.0 + r() * 0.3);
    Z.col(side * 32, d, 1.1);
  }
  // ❄️ 結冰池塘（平）
  const pondM = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, roughness: 0.05, metalness: 0.3, emissive: 0x3d7fbf, emissiveIntensity: 0.15 });
  const pond = decal(S, new THREE.CircleGeometry(4.5, 40), pondM, 10, 78, 0.02);
  pond.scale.set(1, 0.7, 1);
  // 🎄 村廣場大樹（牆外最尾，望到）
  const tg = new THREE.Group();
  add(tg, new THREE.CylinderGeometry(0.9, 1.1, 4, 8), trunk, 0, 2, 0);
  for (let i = 0; i < 6; i++) {
    add(tg, new THREE.ConeGeometry(7 - i * 1.05, 5, 12), pineM[i % 2], 0, 4.5 + i * 3.2, 0, 0, i, 0);
    add(tg, new THREE.ConeGeometry(4.2 - i * 0.6, 1.6, 12), M.snow, 0, 6.2 + i * 3.2, 0, 0, i, 0, false);
  }
  for (let i = 0; i < 40; i++) {
    const h = r();
    const a = r() * PI * 2;
    const rad = (1 - h) * 6.4 + 0.5;
    add(tg, new THREE.SphereGeometry(0.34, 8, 6), M.bulbs[i % 4], Math.cos(a) * rad, 3 + h * 17, Math.sin(a) * rad, 0, 0, 0, false);
  }
  add(tg, new THREE.OctahedronGeometry(1.4, 0), glow(0xffe066, 2.2), 0, 24.5, 0, 0, 0, 0, false);
  tg.position.set(0, 0, -(ZONE_DEPTH + 14));
  S.add(tg);
  for (let lx = -36; lx <= 36; lx += 9) if (Math.abs(lx) > 12) pine(S, lx, -(ZONE_DEPTH + 9 + r() * 5), 1.6 + r() * 0.6);
  // 煙（InstancedMesh）
  const PER = 5;
  const smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.6, 1), new THREE.MeshStandardMaterial({ color: 0xe6e9ee, roughness: 1, transparent: true, opacity: 0.75, depthWrite: false }), Math.max(1, chimneys.length * PER));
  smoke.frustumCulled = false;
  L.add(smoke);
  const dm = new THREE.Object3D();
  Z.updates.push((t) => {
    chimneys.forEach((c, ci) => {
      for (let p = 0; p < PER; p++) {
        const q = mod(t * 0.22 + p / PER + ci * 0.13, 1);
        dm.position.set(c.x + Math.sin(q * 5 + ci) * 0.5 + q * 1.2, c.y + q * 6, c.z + q * 0.8);
        const s = 0.5 + q * 1.6;
        dm.scale.setScalar(s * (q > 0.85 ? (1 - q) / 0.15 : 1));
        dm.updateMatrix();
        smoke.setMatrixAt(ci * PER + p, dm.matrix);
      }
    });
    smoke.instanceMatrix.needsUpdate = true;
  });
  // 🔥 燈籠光點（暖色閃閃）
  L.add(sparkles(Z, 90, [0xffc46b, 0xff9d3a], 0.18));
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
  const tower = (parent, x, z, rad, h) => {
    add(parent, new THREE.CylinderGeometry(rad, rad * 1.1, h, 8), iceM, x, h / 2, z);
    add(parent, new THREE.CylinderGeometry(rad * 1.2, rad * 1.2, 1.2, 8), iceDeep, x, h + 0.6, z, 0, 0, 0, false);
    add(parent, new THREE.ConeGeometry(rad * 0.95, h * 0.7, 8), iceDeep, x, h + 1.2 + h * 0.35, z);
    add(parent, new THREE.OctahedronGeometry(0.7, 0), cyan, x, h + 1.4 + h * 0.7, z, 0, 0, 0, false);
    add(parent, new THREE.BoxGeometry(0.2, h * 0.5, 0.2), cyan, x, h * 0.5, z + rad + 0.02, 0, 0, 0, false);
  };
  // 🏰 最尾：牆外大城堡（尖塔群）
  const keep = new THREE.Group();
  const KD = ZONE_DEPTH + 18;
  add(keep, new THREE.BoxGeometry(36, 22, 14), iceM, 0, 11, -KD);
  tower(keep, -20, -KD + 4, 4.5, 26);
  tower(keep, 20, -KD + 4, 4.5, 26);
  tower(keep, -9, -KD - 2, 3.6, 32);
  tower(keep, 9, -KD - 2, 3.6, 32);
  tower(keep, 0, -KD, 5.5, 40);
  for (const x of [-11, 0, 11]) add(keep, new THREE.BoxGeometry(3, 6.5, 0.3), violet, x, 13, -KD + 7.1, 0, 0, 0, false);
  S.add(keep);
  // 兩邊條：冰水晶叢、冰火盆
  const prism = (parent, x, y, z, rad, len, m, rx = 0, rz = 0) => {
    const p = new THREE.Group();
    p.position.set(x, y, z);
    p.rotation.set(rx, 0, rz);
    add(p, new THREE.CylinderGeometry(rad * 0.75, rad, len, 6), m, 0, len / 2, 0);
    add(p, new THREE.ConeGeometry(rad * 0.75, rad * 1.6, 6), m, 0, len + rad * 0.8, 0, 0, 0, 0, false);
    parent.add(p);
  };
  const cluster = (lx, d, s) => {
    const g = new THREE.Group();
    prism(g, 0, 0, 0, 1.0 * s, 6 * s, r() < 0.5 ? iceDeep : iceM);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * PI * 2 + r();
      prism(g, Math.cos(a) * 1.0 * s, 0, Math.sin(a) * 1.0 * s, (0.4 + r() * 0.3) * s, (2 + r() * 3) * s, k % 3 ? iceM : cyan, Math.sin(a) * 0.4, -Math.cos(a) * 0.4);
    }
    g.position.set(lx, 0, -d);
    g.rotation.y = r() * 6;
    S.add(g);
    Z.col(lx, d, 1.8 * s);
  };
  const brazier = (lx, d) => {
    add(S, new THREE.CylinderGeometry(0.5, 0.8, 2.4, 8), iceDeep, lx, 1.2, -d);
    add(S, new THREE.CylinderGeometry(1.2, 0.6, 0.8, 8), iceM, lx, 2.8, -d);
    add(S, new THREE.ConeGeometry(0.7, 1.8, 6), cyan, lx, 3.9, -d, 0, 0, 0, false);
    Z.col(lx, d, 1);
  };
  for (const side of [-1, 1]) {
    for (let d = 8; d < 96; d += 11) {
      if (Math.round(d / 11) % 2) cluster(side * 31.5, d + r() * 3, 0.85 + r() * 0.4);
      else brazier(side * 30.5, d);
    }
  }
  // 🐉 圓形戰場（DRAGON_ARENA）
  const A = DRAGON_ARENA;
  const ad = Math.abs(A.z - zn.gate.z);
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
  const rune = new THREE.Mesh(new THREE.PlaneGeometry(A.r * 1.8, A.r * 1.8), additive(0x8fe0ff, 0.55, { map: runeTexture('#a8e8ff', 41) }));
  rune.rotation.x = -PI / 2;
  rune.position.set(ax, 0.05, -ad);
  L.add(rune);
  Z.updates.push((t) => {
    rune.rotation.z = t * 0.08;
    ring.material.emissiveIntensity = 1.3 + Math.sin(t * 2) * 0.35;
  });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2 + PI / 8;
    const px = ax + Math.cos(a) * (A.r + 2.5);
    const pd = ad - Math.sin(a) * (A.r + 2.5);
    if (pd > ZONE_DEPTH - 1.5 || Math.abs(px) > HALF - 1.5) continue;
    add(S, new THREE.CylinderGeometry(0.6, 0.8, 3.2, 6), iceDeep, px, 1.6, -pd);
    add(S, new THREE.OctahedronGeometry(0.6, 0), cyan, px, 3.8, -pd, 0, 0, 0, false);
    Z.col(px, pd, 0.9);
  }
  const cpd = Math.abs(CURSE_PILLAR.z - zn.gate.z);
  const cpx = (CURSE_PILLAR.x - (zn.rect.minX + zn.rect.maxX) / 2) * Z.s;
  const cring = new THREE.Mesh(new THREE.RingGeometry(3, 3.4, 48), additive(0xb39dff, 0.5));
  cring.rotation.x = -PI / 2;
  cring.position.set(cpx, 0.04, -cpd);
  L.add(cring);
  for (const sx of [-5, 5]) add(S, new THREE.BoxGeometry(0.25, 0.04, cpd - 8), cyan, sx, 0.03, -(4 + (cpd - 8) / 2), 0, 0, 0, false);
  // 飄浮冰晶
  const floaters = [];
  for (let k = 0; k < 10; k++) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.7 + r() * 0.6, 0), k % 3 ? cyan : violet);
    const side = k % 2 ? 1 : -1;
    m.position.set(side * (30 + r() * 4), 9 + r() * 7, -(8 + r() * 86));
    m.scale.y = 1.8;
    L.add(m);
    floaters.push({ m, y: m.position.y, p: r() * 6 });
  }
  Z.updates.push((t) => floaters.forEach((f) => {
    f.m.position.y = f.y + Math.sin(t * 0.8 + f.p) * 0.8;
    f.m.rotation.y = t * 0.5 + f.p;
  }));
  L.add(sparkles(Z, 140, [0xbff4ff, 0x9fd8ff, 0xd0c4ff], 0.2));
}

// =====================================================================
// 遠山（圍住成個世界）
// =====================================================================
function buildDistant(C, r) {
  const m1 = mat(0xdfe9f5, { flatShading: true, roughness: 0.9 });
  const m2 = mat(0xb6c8de, { flatShading: true, roughness: 0.9 });
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * PI * 2 + r() * 0.15;
    const rad = 200 + r() * 40;
    const h = 55 + r() * 55;
    const w = 45 + r() * 35;
    const x = 1195 + Math.cos(a) * rad * 1.1;
    const z = -1200 + Math.sin(a) * rad;
    put(C, new THREE.ConeGeometry(w, h, 6 + Math.floor(r() * 3)), k % 2 ? m1 : m2, x, h / 2 - 4, z, 0, r() * 6, 0, false);
    put(C, new THREE.ConeGeometry(w * 0.32, h * 0.32, 7), m1, x, h - 4 - h * 0.16 + 0.5, z, 0, r() * 6, 0, false);
  }
}

// =====================================================================
// 🌨️ 落雪（跟住鏡頭）
// =====================================================================
function buildSnowfall(root) {
  const N = 1500;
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
      if ((pos[i * 3] - cam.x) ** 2 + (pos[i * 3 + 1] - cam.y) ** 2 + (pos[i * 3 + 2] - cam.z) ** 2 < 6) pos[i * 3 + 1] = -50;
    }
    geo.attributes.position.needsUpdate = true;
  };
}
