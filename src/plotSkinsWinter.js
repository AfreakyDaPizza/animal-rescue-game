// 🎨 Plot Skins：7 款聖誕／冬天皮膚（Issue #25）— ⛄ Snowman、🌲 Taiga、🎁 Present、💡 Festive Lights、🍭 Candy Cane、🍪 Gingerbread、🧊 Ice Palace
// 每款 { build() → { root, anim? }, floor(ctx, rand, glowOnly), seed, look（地板物料）, ring（面板相框顏色）}
import * as THREE from 'three';
import { B, GX, GZ, M, PI, PILLAR_X, R, RB, archRing, blob, circle, gatePillars, glowM, greeters, inDisc, postsAt, put, railsBetween, ringPoints, rnd, snowflake, star } from './plotSkinKit.js';

const FLOORS = {
  // ⛄ 鬆軟雪地 + 一粒粒雪球 + 雪花
  snowman(ctx, rand) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.7, '#f1f7fd');
    g.addColorStop(1, '#d6e6f4');
    ctx.fillStyle = g;
    ctx.fillRect(-R, -R, R * 2, R * 2);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = i % 3 ? 'rgba(170,200,232,0.16)' : 'rgba(255,255,255,0.7)';
      const [x, y] = inDisc(rand);
      blob(ctx, rand, x, y, rnd(rand, 0.4, 1.3));
    }
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = rand() < 0.5 ? 'rgba(150,185,225,0.35)' : 'rgba(255,255,255,0.95)';
      const [x, y] = inDisc(rand);
      ctx.fillRect(x, y, 0.05, 0.05);
    }
    // 雪花
    ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const [x, y] = inDisc(rand, R - 0.8);
      ctx.strokeStyle = 'rgba(110,165,225,0.55)';
      ctx.lineWidth = 0.045;
      snowflake(ctx, x, y, rnd(rand, 0.18, 0.34), rand());
    }
    // 雪球（有影 + 光）
    for (let i = 0; i < 40; i++) {
      const [x, y] = inDisc(rand, R - 0.6);
      const r = rnd(rand, 0.18, 0.36);
      ctx.fillStyle = 'rgba(110,150,200,0.28)';
      ctx.beginPath();
      ctx.ellipse(x + r * 0.25, y + r * 0.35, r * 1.05, r * 0.8, 0, 0, PI * 2);
      ctx.fill();
      const sg = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(0.7, '#eef5fc');
      sg.addColorStop(1, '#b9d3ec');
      ctx.fillStyle = sg;
      circle(ctx, x, y, r);
      ctx.fill();
    }
    // 圍欄內邊一圈淺藍雪溝
    ctx.strokeStyle = 'rgba(140,185,228,0.35)';
    ctx.lineWidth = 0.6;
    circle(ctx, 0, 0, R - 0.45);
    ctx.stroke();
  },
  // 🌲 針葉林地：青苔、松針、松果、石仔、一笪笪雪
  taiga(ctx, rand) {
    ctx.fillStyle = '#56653a';
    ctx.fillRect(-R, -R, R * 2, R * 2);
    const patch = ['#4a5631', '#63723f', '#6b5b3b', '#4f6b35', '#7a6c46', '#3f4d2a'];
    for (let i = 0; i < 150; i++) {
      ctx.fillStyle = patch[i % patch.length];
      ctx.globalAlpha = 0.6;
      const [x, y] = inDisc(rand);
      blob(ctx, rand, x, y, rnd(rand, 0.3, 1.0));
    }
    ctx.globalAlpha = 1;
    // 松針
    ctx.lineCap = 'round';
    const needle = ['#2f4a22', '#8b6b3d', '#a3804a', '#3b5d2a', '#c9a66b'];
    for (let i = 0; i < 2600; i++) {
      const [x, y] = inDisc(rand);
      const a = rand() * PI;
      const l = rnd(rand, 0.1, 0.22);
      ctx.strokeStyle = needle[i % needle.length];
      ctx.lineWidth = 0.025;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      ctx.stroke();
    }
    // 青苔
    for (let i = 0; i < 45; i++) {
      const [x, y] = inDisc(rand);
      for (let k = 0; k < 6; k++) {
        ctx.fillStyle = k % 2 ? '#7fa843' : '#5f8a33';
        circle(ctx, x + rnd(rand, -0.25, 0.25), y + rnd(rand, -0.25, 0.25), rnd(rand, 0.07, 0.15));
        ctx.fill();
      }
    }
    // 樹枝
    ctx.strokeStyle = '#4e3524';
    for (let i = 0; i < 22; i++) {
      const [x, y] = inDisc(rand);
      const a = rand() * PI;
      ctx.lineWidth = 0.05;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * 0.55, y + Math.sin(a) * 0.55);
      ctx.moveTo(x + Math.cos(a) * 0.3, y + Math.sin(a) * 0.3);
      ctx.lineTo(x + Math.cos(a + 0.6) * 0.5, y + Math.sin(a + 0.6) * 0.5);
      ctx.stroke();
    }
    // 石仔
    for (let i = 0; i < 16; i++) {
      const [x, y] = inDisc(rand, R - 0.5);
      const r = rnd(rand, 0.15, 0.32);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(x + 0.06, y + 0.07, r * 1.1, r * 0.8, 0, 0, PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8f979c';
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.1, r * 0.8, rand(), 0, PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b7bfc4';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.3, y - r * 0.25, r * 0.45, r * 0.28, 0, 0, PI * 2);
      ctx.fill();
    }
    // 松果
    for (let i = 0; i < 30; i++) {
      const [x, y] = inDisc(rand, R - 0.4);
      const a = rand() * PI;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.fillStyle = '#6d4c2f';
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.1, 0.17, 0, 0, PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3e2a19';
      ctx.lineWidth = 0.022;
      for (const yy of [-0.08, 0, 0.08]) {
        ctx.beginPath();
        ctx.arc(0, yy - 0.06, 0.1, 0.3 * PI, 0.7 * PI);
        ctx.stroke();
      }
      ctx.restore();
    }
    // 雪
    for (let i = 0; i < 20; i++) {
      const [x, y] = inDisc(rand, R - 0.3);
      ctx.fillStyle = 'rgba(200,215,225,0.8)';
      blob(ctx, rand, x + 0.05, y + 0.06, rnd(rand, 0.35, 0.9), 7);
      ctx.fillStyle = '#f6f9fc';
      blob(ctx, rand, x, y, rnd(rand, 0.35, 0.9), 7);
    }
  },
  // 🎁 包裝紙：紅底星星 + 金色絲帶十字 + 中間大蝴蝶結
  present(ctx, rand) {
    ctx.fillStyle = '#c62828';
    ctx.fillRect(-R, -R, R * 2, R * 2);
    ctx.save();
    ctx.rotate(PI / 4);
    ctx.fillStyle = 'rgba(0,0,0,0.09)';
    for (let x = -R * 1.5; x < R * 1.5; x += 1.0) ctx.fillRect(x, -R * 1.5, 0.35, R * 3);
    ctx.restore();
    const S = 1.15;
    for (let j = -8; j <= 8; j++)
      for (let i = -8; i <= 8; i++) {
        const x = i * S + (j % 2 ? S / 2 : 0);
        const y = j * S;
        if ((i + j) % 2 === 0) {
          ctx.fillStyle = '#ffd54f';
          star(ctx, x, y, 0.2, 0.09, 5, -PI / 2 + (i + j) * 0.2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#ffffff';
          for (const [dx, dy] of [[0, -0.1], [-0.1, 0.07], [0.1, 0.07]]) {
            circle(ctx, x + dx, y + dy, 0.065);
            ctx.fill();
          }
        }
      }
    // 絲帶十字
    const W = 0.65;
    const ribbon = (vertical) => {
      const rect = (a, b, w, l) => (vertical ? ctx.fillRect(a, -R, w, l) : ctx.fillRect(-R, a, l, w));
      ctx.fillStyle = '#ffc61a';
      rect(-W, 0, W * 2, R * 2);
      ctx.fillStyle = '#d99a00';
      rect(-W, 0, 0.1, R * 2);
      rect(W - 0.1, 0, 0.1, R * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      rect(-W * 0.45, 0, 0.14, R * 2);
    };
    ribbon(true);
    ribbon(false);
    // 蝴蝶結
    const loop = (s) => {
      ctx.save();
      ctx.translate(s * 1.0, -0.15);
      ctx.rotate(s * -0.35);
      ctx.fillStyle = '#e0a400';
      ctx.beginPath();
      ctx.ellipse(0, 0, 1.15, 0.72, 0, 0, PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7a4f00';
      ctx.lineWidth = 0.09;
      ctx.stroke();
      ctx.fillStyle = '#ffcf33';
      ctx.beginPath();
      ctx.ellipse(-s * 0.05, -0.05, 1.0, 0.6, 0, 0, PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b37f00';
      ctx.beginPath();
      ctx.ellipse(-s * 0.35, 0.02, 0.45, 0.22, 0, 0, PI * 2);
      ctx.fill();
      ctx.restore();
    };
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#e0a400';
      ctx.beginPath();
      ctx.moveTo(s * 0.15, 0.2);
      ctx.lineTo(s * 1.0, 1.9);
      ctx.lineTo(s * 0.75, 1.7);
      ctx.lineTo(s * 0.55, 2.0);
      ctx.lineTo(s * -0.15, 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7a4f00';
      ctx.lineWidth = 0.07;
      ctx.stroke();
    }
    loop(-1);
    loop(1);
    ctx.fillStyle = '#ffb300';
    ctx.beginPath();
    ctx.roundRect(-0.38, -0.5, 0.76, 0.76, 0.16);
    ctx.fill();
    ctx.strokeStyle = '#7a4f00';
    ctx.lineWidth = 0.08;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(-0.25, -0.4, 0.14, 0.5);
  },
  // 💡 深藍／深綠夜空地板 + 一圈圈發光燈串（glowOnly = 只畫發光部分，做 emissiveMap）
  lights(ctx, rand, glowOnly) {
    if (glowOnly) {
      ctx.fillStyle = '#000';
      ctx.fillRect(-R, -R, R * 2, R * 2);
    } else {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
      g.addColorStop(0, '#173d63');
      g.addColorStop(0.55, '#0f2c45');
      g.addColorStop(1, '#0b2a1d');
      ctx.fillStyle = g;
      ctx.fillRect(-R, -R, R * 2, R * 2);
      for (let i = 0; i < 260; i++) {
        const [x, y] = inDisc(rand);
        ctx.fillStyle = `rgba(255,255,255,${rnd(rand, 0.1, 0.35)})`;
        ctx.fillRect(x, y, 0.04, 0.04);
      }
    }
    const COLS = ['#ff3b5c', '#ffd60a', '#30d158', '#0a84ff', '#ff9f0a', '#bf5af2'];
    let ci = 0;
    for (const [rad, wob, ph] of [[1.9, 0.18, 0], [3.5, 0.28, 1], [5.1, 0.3, 2], [6.7, 0.25, 0.5]]) {
      const pts = [];
      const n = Math.round((rad * PI * 2) / 0.05);
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * PI * 2;
        const rr = rad + Math.sin(a * 7 + ph) * wob;
        pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
      }
      if (!glowOnly) {
        ctx.strokeStyle = '#21402c';
        ctx.lineWidth = 0.05;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      }
      const every = Math.round(0.55 / 0.05);
      for (let i = 0; i < pts.length - 1; i += every) {
        const [x, y] = pts[i];
        const col = COLS[ci++ % COLS.length];
        const h = ctx.createRadialGradient(x, y, 0, x, y, 0.42);
        h.addColorStop(0, col + 'aa');
        h.addColorStop(1, col + '00');
        ctx.fillStyle = h;
        circle(ctx, x, y, 0.42);
        ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(x, y, 0.1, 0.13, Math.atan2(y, x), 0, PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        circle(ctx, x - 0.03, y - 0.04, 0.035);
        ctx.fill();
      }
    }
    // 中間一粒大金星
    const h = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.4);
    h.addColorStop(0, 'rgba(255,214,10,0.7)');
    h.addColorStop(1, 'rgba(255,214,10,0)');
    ctx.fillStyle = h;
    circle(ctx, 0, 0, 1.4);
    ctx.fill();
    ctx.fillStyle = '#ffd60a';
    star(ctx, 0, 0, 0.8, 0.36);
    ctx.fill();
    ctx.fillStyle = '#fff59d';
    star(ctx, 0, 0, 0.45, 0.2);
    ctx.fill();
  },
  // 🍭 薄荷糖漩渦
  candyCane(ctx, rand) {
    ctx.fillStyle = '#fffafa';
    ctx.fillRect(-R, -R, R * 2, R * 2);
    const N = 10;
    const twist = 0.3;
    for (let k = 0; k < N; k++) {
      const a0 = (k / N) * PI * 2;
      const w = PI / N;
      ctx.fillStyle = '#e53935';
      ctx.beginPath();
      for (let r = 0.4; r <= R + 0.2; r += 0.1) ctx.lineTo(Math.cos(a0 + r * twist) * r, Math.sin(a0 + r * twist) * r);
      for (let r = R + 0.2; r >= 0.4; r -= 0.1) ctx.lineTo(Math.cos(a0 + w + r * twist) * r, Math.sin(a0 + w + r * twist) * r);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,140,140,0.55)';
      ctx.beginPath();
      for (let r = 0.6; r <= R + 0.2; r += 0.1) ctx.lineTo(Math.cos(a0 + w * 0.2 + r * twist) * r, Math.sin(a0 + w * 0.2 + r * twist) * r);
      for (let r = R + 0.2; r >= 0.6; r -= 0.1) ctx.lineTo(Math.cos(a0 + w * 0.35 + r * twist) * r, Math.sin(a0 + w * 0.35 + r * twist) * r);
      ctx.fill();
    }
    // 中心
    ctx.fillStyle = '#ffffff';
    circle(ctx, 0, 0, 0.85);
    ctx.fill();
    ctx.strokeStyle = '#f48fb1';
    ctx.lineWidth = 0.16;
    circle(ctx, 0, 0, 0.85);
    ctx.stroke();
    ctx.fillStyle = '#e53935';
    circle(ctx, 0, 0, 0.3);
    ctx.fill();
    // 光澤
    const gl = ctx.createRadialGradient(-2.5, -2.5, 0, -2.5, -2.5, 6);
    gl.addColorStop(0, 'rgba(255,255,255,0.35)');
    gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(-R, -R, R * 2, R * 2);
    // 外圈粉紅糖霜 + 糖粒
    ctx.strokeStyle = '#f8a5c2';
    ctx.lineWidth = 0.9;
    circle(ctx, 0, 0, R - 0.45);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.08;
    circle(ctx, 0, 0, R - 0.92);
    ctx.stroke();
    const spr = ['#ffffff', '#e53935', '#66bb6a', '#ffeb3b', '#42a5f5'];
    for (let i = 0; i < 160; i++) {
      const a = rand() * PI * 2;
      const d = rnd(rand, R - 0.85, R - 0.05);
      ctx.save();
      ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
      ctx.rotate(rand() * PI);
      ctx.fillStyle = spr[i % spr.length];
      ctx.fillRect(-0.07, -0.025, 0.14, 0.05);
      ctx.restore();
    }
  },
  // 🍪 薑餅地磚 + 白色糖霜 + 軟糖
  gingerbread(ctx, rand) {
    ctx.fillStyle = '#5b3417';
    ctx.fillRect(-R, -R, R * 2, R * 2);
    const S = 1.4;
    const GUM = ['#e53935', '#43a047', '#fdd835', '#8e24aa', '#fb8c00', '#1e88e5'];
    ctx.lineCap = 'round';
    for (let j = -7; j <= 6; j++)
      for (let i = -7; i <= 6; i++) {
        const x = i * S + 0.06;
        const y = j * S + 0.06;
        const w = S - 0.12;
        const l = rnd(rand, -6, 6);
        ctx.fillStyle = `hsl(28, 58%, ${46 + l}%)`;
        ctx.beginPath();
        ctx.roundRect(x, y, w, w, 0.16);
        ctx.fill();
        ctx.strokeStyle = 'rgba(110,55,15,0.55)';
        ctx.lineWidth = 0.1;
        ctx.beginPath();
        ctx.roundRect(x + 0.06, y + 0.06, w - 0.12, w - 0.12, 0.12);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,220,170,0.25)';
        ctx.fillRect(x + 0.14, y + 0.12, w - 0.3, 0.07);
        const cx = x + w / 2;
        const cy = y + w / 2;
        const t = ((i + j) % 3 + 3) % 3;
        ctx.strokeStyle = '#fffdf7';
        ctx.fillStyle = '#fffdf7';
        ctx.lineWidth = 0.06;
        if (t === 0) {
          // 波浪糖霜框
          ctx.beginPath();
          const q = w / 2 - 0.25;
          for (let s = 0; s <= 24; s++) {
            const p = s / 24;
            const side = Math.floor(p * 4);
            const f = (p * 4) % 1;
            const pts = [[-q, -q], [q, -q], [q, q], [-q, q], [-q, -q]];
            const [ax, ay] = pts[side];
            const [bx, by] = pts[side + 1] || pts[0];
            const wv = Math.sin(f * PI * 6) * 0.05;
            ctx.lineTo(cx + ax + (bx - ax) * f + (side % 2 ? wv : 0), cy + ay + (by - ay) * f + (side % 2 ? 0 : wv));
          }
          ctx.stroke();
          ctx.fillStyle = GUM[(i * 7 + j * 3 + 49) % GUM.length];
          circle(ctx, cx, cy, 0.13);
          ctx.fill();
        } else if (t === 1) {
          for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            circle(ctx, cx + dx * 0.33, cy + dy * 0.33, 0.07);
            ctx.fill();
          }
          ctx.fillStyle = GUM[(i * 5 + j * 2 + 70) % GUM.length];
          circle(ctx, cx, cy, 0.17);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          circle(ctx, cx - 0.05, cy - 0.06, 0.05);
          ctx.fill();
        } else {
          ctx.strokeStyle = '#fffdf7';
          snowflake(ctx, cx, cy, 0.4, PI / 6);
        }
      }
    // 糖粒
    const spr = ['#ffffff', '#ff5252', '#69f0ae', '#ffd740', '#40c4ff'];
    for (let i = 0; i < 260; i++) {
      const [x, y] = inDisc(rand);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rand() * PI);
      ctx.fillStyle = spr[i % spr.length];
      ctx.fillRect(-0.05, -0.018, 0.1, 0.036);
      ctx.restore();
    }
  },
  // 🧊 冰磚（有斜邊光）+ 裂紋 + 中間大雪花
  icePalace(ctx, rand) {
    ctx.fillStyle = '#8cc8e6';
    ctx.fillRect(-R, -R, R * 2, R * 2);
    const S = 1.5;
    for (let j = -6; j <= 5; j++)
      for (let i = -6; i <= 5; i++) {
        const x = i * S + 0.04;
        const y = j * S + 0.04;
        const w = S - 0.08;
        const l = rnd(rand, -4, 4);
        const g = ctx.createLinearGradient(x, y, x + w, y + w);
        g.addColorStop(0, `hsl(196, 85%, ${88 + l / 2}%)`);
        g.addColorStop(1, `hsl(202, 72%, ${68 + l}%)`);
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, w);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(x, y, w, 0.07);
        ctx.fillRect(x, y, 0.07, w);
        ctx.fillStyle = 'rgba(90,150,195,0.55)';
        ctx.fillRect(x, y + w - 0.07, w, 0.07);
        ctx.fillRect(x + w - 0.07, y, 0.07, w);
        if (rand() < 0.45) {
          ctx.fillStyle = 'rgba(255,255,255,0.4)';
          ctx.beginPath();
          ctx.moveTo(x + 0.25, y + w - 0.2);
          ctx.lineTo(x + 0.45, y + w - 0.2);
          ctx.lineTo(x + w - 0.2, y + 0.45);
          ctx.lineTo(x + w - 0.2, y + 0.25);
          ctx.fill();
        }
      }
    // 裂紋
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 0.028;
    for (let i = 0; i < 34; i++) {
      let [x, y] = inDisc(rand);
      let a = rand() * PI * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        a += rnd(rand, -0.9, 0.9);
        x += Math.cos(a) * 0.3;
        y += Math.sin(a) * 0.3;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // 中間雪花
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1f7fc4';
    ctx.lineWidth = 0.3;
    snowflake(ctx, 0, 0, 2.3);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.07;
    snowflake(ctx, 0, 0, 2.3);
    ctx.strokeStyle = '#1f7fc4';
    ctx.lineWidth = 0.14;
    circle(ctx, 0, 0, 2.75);
    ctx.stroke();
    // 閃光
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 120; i++) {
      const [x, y] = inDisc(rand);
      star(ctx, x, y, rnd(rand, 0.06, 0.12), 0.02, 4, 0);
      ctx.fill();
    }
  },
};


// ======================== 紋理（拐杖糖間條、薄荷糖）========================
let stripeTex = null;
export function caneStripes() {
  if (stripeTex) return stripeTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(64, 64);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const v = (x + y) % 64;
      const red = v < 22;
      const thin = v >= 30 && v < 34; // 幼紅線
      const i = (y * 64 + x) * 4;
      const [r, g, b] = red ? [214, 32, 40] : thin ? [240, 120, 120] : [255, 250, 250];
      img.data.set([r, g, b, 255], i);
    }
  ctx.putImageData(img, 0, 0);
  stripeTex = new THREE.CanvasTexture(c);
  stripeTex.colorSpace = THREE.SRGBColorSpace;
  stripeTex.wrapS = stripeTex.wrapT = THREE.RepeatWrapping;
  return stripeTex;
}
function mintTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.translate(64, 64);
  ctx.fillStyle = '#fffafa';
  circle(ctx, 0, 0, 64);
  ctx.fill();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2;
    ctx.fillStyle = '#e53935';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let r = 0; r <= 62; r += 4) ctx.lineTo(Math.cos(a + r * 0.012) * r, Math.sin(a + r * 0.012) * r);
    for (let r = 62; r >= 0; r -= 4) ctx.lineTo(Math.cos(a + PI / 8 + r * 0.012) * r, Math.sin(a + PI / 8 + r * 0.012) * r);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  circle(ctx, 0, 0, 9);
  ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ======================== 7 款圍欄 ========================
// 每款回傳 { root（未焊）, live（會郁嘅，唔焊）, anim(t) }


// 細雪人（本地 +z 向前）
function snowmanFigure(g, k, mats, scale = 1) {
  const s = scale;
  const { snow, coal, carrot, scarves, hat, twig } = mats;
  put(g, RB(0.72 * s, 0.62 * s, 0.72 * s, 0.26 * s), snow, 0, 0.31 * s, 0);
  put(g, RB(0.54 * s, 0.48 * s, 0.54 * s, 0.2 * s), snow, 0, 0.83 * s, 0);
  put(g, RB(0.42 * s, 0.4 * s, 0.42 * s, 0.16 * s), snow, 0, 1.25 * s, 0);
  for (const x of [-0.09, 0.09]) put(g, B(0.07 * s, 0.07 * s, 0.03 * s), coal, x * s, 1.3 * s, 0.21 * s);
  put(g, new THREE.ConeGeometry(0.045 * s, 0.22 * s, 4), carrot, 0, 1.22 * s, 0.31 * s, 0, PI / 2);
  for (const y of [0.92, 0.78]) put(g, B(0.07 * s, 0.07 * s, 0.03 * s), coal, 0, y * s, 0.27 * s);
  const scarf = scarves[k % scarves.length];
  put(g, RB(0.5 * s, 0.11 * s, 0.5 * s, 0.04 * s), scarf, 0, 1.05 * s, 0);
  put(g, B(0.12 * s, 0.3 * s, 0.05 * s), scarf, 0.14 * s, 0.92 * s, 0.26 * s, 0, 0, 0.12);
  put(g, B(0.48 * s, 0.05 * s, 0.48 * s), hat, 0, 1.47 * s, 0);
  put(g, B(0.3 * s, 0.3 * s, 0.3 * s), hat, 0, 1.64 * s, 0);
  put(g, B(0.31 * s, 0.07 * s, 0.31 * s), scarf, 0, 1.53 * s, 0);
  for (const x of [-1, 1]) put(g, B(0.42 * s, 0.04 * s, 0.04 * s), twig, x * 0.42 * s, 0.95 * s, 0, 0, 0, x * 0.5);
}
function snowmanSkin() {
  const root = new THREE.Group();
  const mats = {
    snow: M(0xf7fbff, { roughness: 0.9 }),
    coal: M(0x263238),
    carrot: M(0xff8f00),
    scarves: [M(0xe53935), M(0x43a047), M(0x1e88e5)],
    hat: M(0x212121, { roughness: 0.5 }),
    twig: M(0x6d4c41),
  };
  const drift = M(0xe6f1fb, { roughness: 0.95 });
  const ice = M(0xb3e5fc, { roughness: 0.3 });
  const pts = ringPoints(1.9);
  postsAt(root, pts, (g, p) => snowmanFigure(g, p.k, mats));
  railsBetween(root, pts, (g, len, i) => {
    put(g, RB(len + 0.2, 0.42, 0.5, 0.18), drift, 0, 0.2, 0);
    put(g, RB(len * 0.55, 0.22, 0.36, 0.1), mats.snow, 0, 0.45, 0);
    put(g, RB(0.24, 0.22, 0.24, 0.1), mats.snow, (i % 2 ? 0.25 : -0.25) * len, 0.62, 0.02);
    put(g, B(len, 0.06, 0.06), mats.scarves[i % 3], 0, 0.5, 0.2); // 小小彩帶
  });
  gatePillars(root, (g) => {
    put(g, RB(0.95, 0.85, 0.95, 0.35), mats.snow, 0, 0.42, 0);
    put(g, RB(0.78, 0.7, 0.78, 0.3), mats.snow, 0, 1.18, 0);
    put(g, RB(0.62, 0.58, 0.62, 0.25), mats.snow, 0, 1.8, 0);
    put(g, RB(0.36, 2.4, 0.36, 0.08), ice, 0, 3.15, 0);
    for (let k = 0; k < 6; k++) put(g, B(0.4, 0.08, 0.4), mats.scarves[k % 3], 0, 2.25 + k * 0.36, 0, k * 0.5);
    put(g, RB(0.5, 0.46, 0.5, 0.2), mats.snow, 0, 4.5, 0);
  });
  archRing(root, mats.snow, PILLAR_X, 4.35, 0.2);
  archRing(root, mats.scarves[0], PILLAR_X - 0.26, 4.35, 0.06);
  greeters(root, (g, s) => snowmanFigure(g, s > 0 ? 0 : 1, mats, 1.35));
  return { root };
}

// 🌲 細松樹（方塊，一層層 + 雪頂）
function pineTree(g, h, mats) {
  const { trunk, pine, pineDark, snow } = mats;
  put(g, B(0.18, h * 0.22, 0.18), trunk, 0, h * 0.11, 0);
  const tiers = 4;
  for (let t = 0; t < tiers; t++) {
    const w = (1 - t / tiers) * h * 0.45 + 0.12;
    const y = h * 0.2 + t * h * 0.19;
    put(g, B(w, h * 0.2, w), t % 2 ? pineDark : pine, 0, y + h * 0.1, 0, t * PI / 4);
    put(g, B(w * 0.7, 0.05, w * 0.7), snow, 0, y + h * 0.2 + 0.02, 0, t * PI / 4);
  }
  put(g, B(0.12, h * 0.12, 0.12), pine, 0, h * 0.2 + tiers * h * 0.19 + h * 0.04, 0);
}
function logAlong(g, len, y, r, mat, endMat, z = 0) {
  const geo = new THREE.CylinderGeometry(r, r, len, 8);
  put(g, geo, mat, 0, y, z, 0, 0, PI / 2);
  for (const s of [-1, 1]) put(g, new THREE.CircleGeometry(r * 0.95, 8), endMat, s * len / 2 + s * 0.002, y, z, s * PI / 2);
}
function taigaSkin() {
  const root = new THREE.Group();
  const mats = { trunk: M(0x5d4037), pine: M(0x2e7d32, { roughness: 0.85 }), pineDark: M(0x1b5e20, { roughness: 0.85 }), snow: M(0xf7fbff, { roughness: 0.9 }) };
  const bark = M(0x6d4c41, { roughness: 0.95 });
  const ring = M(0xd7a86e, { roughness: 0.9 });
  const pts = ringPoints(1.15);
  postsAt(root, pts, (g, p) => {
    if (p.k % 3 === 1) pineTree(g, 2.0 + (p.k % 2) * 0.5, mats);
    else {
      put(g, new THREE.CylinderGeometry(0.15, 0.17, 1.15, 8), bark, 0, 0.575, 0);
      put(g, new THREE.CircleGeometry(0.15, 8), ring, 0, 1.152, 0, 0, -PI / 2);
      put(g, new THREE.CylinderGeometry(0.16, 0.16, 0.05, 8), mats.snow, 0, 1.18, 0);
    }
  });
  railsBetween(root, pts, (g, len) => {
    logAlong(g, len + 0.1, 0.42, 0.09, bark, ring);
    logAlong(g, len + 0.1, 0.86, 0.09, bark, ring);
    put(g, B(len, 0.04, 0.12), mats.snow, 0, 0.95, 0);
  });
  gatePillars(root, (g) => {
    put(g, new THREE.CylinderGeometry(0.24, 0.3, 4.3, 8), bark, 0, 2.15, 0);
    put(g, new THREE.CylinderGeometry(0.25, 0.25, 0.08, 8), mats.snow, 0, 4.33, 0);
    for (const y of [1.0, 2.2]) put(g, new THREE.CylinderGeometry(0.31, 0.31, 0.12, 8), M(0x4e342e), 0, y, 0);
  });
  // 橫樑 log（頂）
  const beam = new THREE.Group();
  beam.position.set(GX, 0, GZ);
  logAlong(beam, PILLAR_X * 2 + 0.9, 4.25, 0.17, bark, ring);
  put(beam, B(PILLAR_X * 2 + 0.8, 0.07, 0.2), mats.snow, 0, 4.42, 0);
  root.add(beam);
  greeters(root, (g) => pineTree(g, 3.2, mats));
  return { root };
}

// 🎁 禮物盒（絲帶十字 + 蝴蝶結）
export const GIFT_COLS = [0xe53935, 0x43a047, 0x1e88e5, 0x8e24aa, 0xffb300, 0xf5f5f5];
export function giftBox(g, s, y, ci, mats, rot = 0) {
  const box = mats.box[ci % mats.box.length];
  const rib = ci % mats.box.length >= 4 ? mats.red : mats.gold;
  const h = new THREE.Group();
  h.position.y = y;
  h.rotation.y = rot;
  put(h, RB(s, s, s, 0.05), box, 0, s / 2, 0);
  put(h, B(s + 0.02, s + 0.02, s * 0.16), rib, 0, s / 2, 0);
  put(h, B(s * 0.16, s + 0.02, s + 0.02), rib, 0, s / 2, 0);
  const bow = s * 0.3;
  for (const sd of [-1, 1]) put(h, RB(bow, bow * 0.6, bow * 0.45, 0.03), rib, sd * bow * 0.45, s + bow * 0.25, 0, 0, 0, sd * -0.5);
  put(h, B(bow * 0.35, bow * 0.35, bow * 0.35), rib, 0, s + bow * 0.12, 0);
  g.add(h);
  return s;
}
function presentSkin() {
  const root = new THREE.Group();
  const mats = { box: GIFT_COLS.map((c) => M(c, { roughness: 0.45 })), gold: M(0xffca28, { roughness: 0.3, metalness: 0.4 }), red: M(0xd32f2f, { roughness: 0.4 }) };
  const pts = ringPoints(1.45);
  postsAt(root, pts, (g, p) => {
    const s = [0.78, 0.62, 0.86][p.k % 3];
    giftBox(g, s, 0, p.k, mats, (p.k % 4) * 0.2 - 0.3);
    if (p.k % 3 === 2) giftBox(g, 0.42, s, p.k + 3, mats, 0.6);
  });
  railsBetween(root, pts, (g, len, i) => {
    put(g, B(len, 0.2, 0.05), mats.gold, 0, 0.5, 0);
    put(g, B(len, 0.1, 0.04), mats.red, 0, 0.26, 0.01);
    if (i % 2) for (const sd of [-1, 1]) put(g, RB(0.16, 0.1, 0.06, 0.02), mats.red, sd * 0.08, 0.5, 0.04, 0, 0, sd * -0.5);
  });
  gatePillars(root, (g, s) => {
    let y = 0;
    y += giftBox(g, 1.0, y, s > 0 ? 0 : 1, mats, 0.2);
    y += 0.05 + giftBox(g, 0.82, y + 0.05, s > 0 ? 2 : 3, mats, -0.3) + 0.08;
    y += giftBox(g, 0.66, y + 0.15, s > 0 ? 4 : 5, mats, 0.4) + 0.15;
    put(g, new THREE.CylinderGeometry(0.1, 0.1, 4.4 - y, 8), mats.gold, 0, (y + 4.4) / 2, 0);
  });
  archRing(root, mats.gold, PILLAR_X, 4.35, 0.15);
  archRing(root, mats.red, PILLAR_X - 0.22, 4.35, 0.06);
  // 頂上大蝴蝶結
  const bow = new THREE.Group();
  bow.position.set(GX, 4.35 + PILLAR_X + 0.1, GZ);
  for (const sd of [-1, 1]) {
    put(bow, RB(0.7, 0.42, 0.22, 0.1), mats.red, sd * 0.38, 0.1, 0, 0, 0, sd * -0.45);
    put(bow, RB(0.18, 0.55, 0.1, 0.04), mats.red, sd * 0.22, -0.35, 0, 0, 0, sd * 0.4);
  }
  put(bow, RB(0.26, 0.26, 0.26, 0.08), mats.gold, 0, 0.05, 0);
  root.add(bow);
  return { root };
}

// 💡 Festive Lights：深綠柱 + 金帽，柱頂之間一條電線垂住彩燈泡；下面一條綠色花環 + 細燈
const BULB_COLS = [0xff2d55, 0xffd60a, 0x30d158, 0x0a84ff, 0xff9f0a, 0xbf5af2];
function lightsSkin() {
  const root = new THREE.Group();
  const post = M(0x1b3d2a, { roughness: 0.7 });
  const gold = M(0xffc94a, { roughness: 0.3, metalness: 0.6 });
  const wire = M(0x10231a);
  const garland = M(0x2e7d32, { roughness: 0.9 });
  const garland2 = M(0x1b5e20, { roughness: 0.9 });
  const bulbs = BULB_COLS.map((c) => glowM(c, 2));
  const bulbGeo = () => new THREE.SphereGeometry(0.075, 7, 5).scale(1, 1.35, 1);
  let bi = 0;
  const bulb = (g, x, y, z) => put(g, bulbGeo(), bulbs[bi++ % bulbs.length], x, y, z);
  const pts = ringPoints(1.6);
  postsAt(root, pts, (g) => {
    put(g, RB(0.2, 1.5, 0.2, 0.04), post, 0, 0.75, 0);
    put(g, RB(0.3, 0.12, 0.3, 0.04), gold, 0, 1.52, 0);
    put(g, new THREE.OctahedronGeometry(0.12, 0), gold, 0, 1.7, 0);
  });
  railsBetween(root, pts, (g, len) => {
    // 花環（扭兩條）
    put(g, RB(len + 0.1, 0.2, 0.2, 0.08), garland, 0, 0.55, 0);
    put(g, B(len + 0.1, 0.12, 0.12), garland2, 0, 0.55, 0, 0, PI / 4);
    // 垂低嘅電線 + 燈泡
    const n = 6;
    for (let i = 0; i < n; i++) {
      const t0 = i / n;
      const t1 = (i + 1) / n;
      const y0 = 1.45 - Math.sin(t0 * PI) * 0.32;
      const y1 = 1.45 - Math.sin(t1 * PI) * 0.32;
      const x0 = (t0 - 0.5) * len;
      const x1 = (t1 - 0.5) * len;
      put(g, B(Math.hypot(x1 - x0, y1 - y0) + 0.01, 0.025, 0.025), wire, (x0 + x1) / 2, (y0 + y1) / 2, 0, 0, 0, Math.atan2(y1 - y0, x1 - x0));
      if (i > 0) bulb(g, x0, y0 - 0.1, 0);
    }
    for (const f of [-0.3, 0, 0.3]) bulb(g, f * len, 0.68, 0.08);
  });
  gatePillars(root, (g) => {
    put(g, RB(0.34, 4.3, 0.34, 0.06), post, 0, 2.15, 0);
    for (let i = 0; i < 26; i++) {
      const a = i * 0.9;
      bulb(g, Math.cos(a) * 0.24, 0.3 + i * 0.15, Math.sin(a) * 0.24);
    }
    put(g, RB(0.44, 0.14, 0.44, 0.04), gold, 0, 4.32, 0);
  });
  archRing(root, garland, PILLAR_X, 4.35, 0.16);
  const arcBulbs = new THREE.Group();
  for (let i = 1; i < 14; i++) {
    const a = (i / 14) * PI;
    bulb(arcBulbs, GX + Math.cos(a) * PILLAR_X, 4.35 + Math.sin(a) * PILLAR_X + 0.15, GZ - 0.05);
  }
  root.add(arcBulbs);
  // 頂上金星
  const starShape = new THREE.Shape();
  for (let i = 0; i <= 10; i++) {
    const a = PI / 2 + (i / 10) * PI * 2;
    const r = i % 2 ? 0.22 : 0.5;
    if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.12, bevelEnabled: false });
  starGeo.translate(0, 0, -0.06);
  const starMat = glowM(0xffd60a, 1.5);
  put(root, starGeo, starMat, GX, 4.35 + PILLAR_X + 0.6, GZ);
  return {
    root,
    anim(t) {
      bulbs.forEach((m, i) => (m.emissiveIntensity = 0.9 + (0.5 + 0.5 * Math.sin(t * (1.7 + i * 0.41) + i * 2.1)) * 2.2));
      starMat.emissiveIntensity = 1.3 + Math.sin(t * 2) * 0.4;
    },
  };
}

// 🍭 拐杖糖
function caneSkin() {
  const root = new THREE.Group();
  const tex = caneStripes();
  const stripeMat = (rx, ry) => {
    const t = tex.clone();
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
    return M(0xffffff, { map: t, roughness: 0.3 });
  };
  const caneMat = stripeMat(1, 4);
  const hookMat = stripeMat(6, 1);
  const railMat = stripeMat(8, 1);
  const bigMat = stripeMat(2, 14);
  const bigHook = stripeMat(10, 2);
  const mint = M(0xffffff, { map: mintTex(), roughness: 0.3 });
  const mintSide = M(0xfffafa, { roughness: 0.3 });
  const pink = M(0xf48fb1, { roughness: 0.4 });
  const pts = ringPoints(1.5);
  postsAt(root, pts, (g, p) => {
    put(g, new THREE.CylinderGeometry(0.1, 0.1, 1.3, 10), caneMat, 0, 0.65, 0);
    // 鈎：半個圈，向住圍欄方向（輪流左右）
    const dir = p.k % 2 ? 1 : -1;
    put(g, new THREE.TorusGeometry(0.18, 0.1, 8, 12, PI), hookMat, dir * 0.18, 1.3, 0, dir > 0 ? 0 : PI);
    put(g, new THREE.CylinderGeometry(0.1, 0.1, 0.12, 10), caneMat, dir * 0.36, 1.25, 0);
  });
  railsBetween(root, pts, (g, len, i) => {
    for (const y of [0.42, 0.88]) put(g, new THREE.CylinderGeometry(0.06, 0.06, len, 8), railMat, 0, y, 0, 0, 0, PI / 2);
    if (i % 2 === 0) {
      put(g, new THREE.CylinderGeometry(0.24, 0.24, 0.08, 16, 1, true), mintSide, 0, 0.65, 0.06, 0, PI / 2);
      for (const s of [-1, 1]) put(g, new THREE.CircleGeometry(0.24, 16), mint, 0, 0.65, 0.06 + s * 0.04, s > 0 ? 0 : PI);
      for (const s of [-1, 1]) put(g, new THREE.ConeGeometry(0.09, 0.16, 6), mintSide, s * 0.32, 0.65, 0.06, 0, 0, s * PI / 2); // 糖紙
    }
  });
  // 閘口：兩支大拐杖，鈎向中間
  gatePillars(root, (g, s) => {
    put(g, new THREE.CylinderGeometry(0.2, 0.2, 4.2, 14), bigMat, 0, 2.1, 0);
    const hr = PILLAR_X * 0.45;
    // item 轉咗 π → 本地 +x = 世界 -x；s=-1（左，x 負）→ 要向世界 +x = 本地 -x
    const t = put(g, new THREE.TorusGeometry(hr, 0.2, 10, 16, PI), bigHook, s * hr, 4.2, 0);
    if (s > 0) t.rotation.y = 0;
    else t.rotation.y = PI;
    put(g, new THREE.CylinderGeometry(0.2, 0.2, 0.35, 14), bigMat, s * hr * 2, 4.05, 0);
    put(g, new THREE.CylinderGeometry(0.34, 0.38, 0.2, 14), pink, 0, 0.1, 0);
  });
  // 中間頂一粒大薄荷糖
  const big = new THREE.Group();
  big.position.set(GX, 4.35 + PILLAR_X * 0.45 + 0.55, GZ);
  put(big, new THREE.CylinderGeometry(0.5, 0.5, 0.16, 20, 1, true), mintSide, 0, 0, 0, 0, PI / 2);
  for (const s of [-1, 1]) put(big, new THREE.CircleGeometry(0.5, 20), mint, 0, 0, s * 0.08, s > 0 ? 0 : PI);
  for (const s of [-1, 1]) put(big, new THREE.ConeGeometry(0.18, 0.32, 6), mintSide, s * 0.66, 0, 0, 0, 0, s * PI / 2);
  root.add(big);
  return { root };
}

// 🍪 薑餅
const GUM_COLS = [0xe53935, 0x43a047, 0xfdd835, 0x8e24aa, 0xfb8c00, 0x1e88e5];
function gingerMan(g, s, mats, k = 0) {
  const { cookie, icing, gums } = mats;
  const d = 0.11 * s;
  put(g, RB(0.38 * s, 0.36 * s, d, 0.05 * s), cookie, 0, 1.27 * s, 0);
  put(g, RB(0.36 * s, 0.46 * s, d, 0.06 * s), cookie, 0, 0.86 * s, 0);
  put(g, RB(0.78 * s, 0.13 * s, d, 0.05 * s), cookie, 0, 0.98 * s, 0);
  for (const x of [-1, 1]) put(g, RB(0.15 * s, 0.6 * s, d, 0.05 * s), cookie, x * 0.11 * s, 0.38 * s, 0, 0, 0, x * 0.12);
  const z = d / 2 + 0.005;
  for (const x of [-1, 1]) put(g, B(0.05 * s, 0.05 * s, 0.02), icing, x * 0.07 * s, 1.31 * s, z);
  put(g, B(0.15 * s, 0.03 * s, 0.02), icing, 0, 1.2 * s, z);
  for (const [y, c] of [[0.96, 0], [0.84, 1], [0.72, 2]]) put(g, B(0.07 * s, 0.07 * s, 0.04), gums[(c + k) % gums.length], 0, y * s, z);
  for (const x of [-1, 1]) {
    put(g, B(0.03 * s, 0.12 * s, 0.02), icing, x * 0.33 * s, 0.98 * s, z);
    put(g, B(0.13 * s, 0.03 * s, 0.02), icing, x * 0.12 * s, 0.16 * s, z, 0, 0, x * 0.12);
  }
}
function gingerSkin() {
  const root = new THREE.Group();
  const cookie = M(0xb5651d, { roughness: 0.85 });
  const dark = M(0x8d4a16, { roughness: 0.9 });
  const icing = M(0xfffdf7, { roughness: 0.5 });
  const gums = GUM_COLS.map((c) => M(c, { roughness: 0.25 }));
  const mats = { cookie, icing, gums };
  const zig = (g, w, y, z) => {
    for (let i = 0; i < 4; i++) put(g, B(w / 4 + 0.03, 0.035, 0.03), icing, -w / 2 + (i + 0.5) * (w / 4), y, z, 0, 0, i % 2 ? 0.5 : -0.5);
  };
  const pts = ringPoints(1.5);
  postsAt(root, pts, (g, p) => {
    if (p.k % 4 === 2) {
      gingerMan(g, 1, mats, p.k);
      return;
    }
    put(g, RB(0.32, 1.2, 0.32, 0.06), cookie, 0, 0.6, 0);
    zig(g, 0.32, 1.0, 0.165);
    zig(g, 0.32, 0.4, 0.165);
    put(g, RB(0.38, 0.09, 0.38, 0.04), icing, 0, 1.22, 0);
    put(g, new THREE.CylinderGeometry(0.1, 0.17, 0.2, 8), gums[p.k % gums.length], 0, 1.36, 0);
  });
  railsBetween(root, pts, (g, len, i) => {
    for (const y of [0.42, 0.85]) {
      put(g, RB(len, 0.17, 0.09, 0.04), cookie, 0, y, 0);
      put(g, B(len, 0.035, 0.1), icing, 0, y + 0.085, 0);
    }
    put(g, RB(0.1, 0.1, 0.06, 0.03), gums[(i + 2) % gums.length], -0.2 * len, 0.62, 0.03);
    put(g, RB(0.1, 0.1, 0.06, 0.03), gums[(i + 4) % gums.length], 0.2 * len, 0.62, 0.03);
  });
  gatePillars(root, (g, s) => {
    put(g, RB(0.52, 4.3, 0.52, 0.08), cookie, 0, 2.15, 0);
    for (const y of [0.8, 1.6, 2.4, 3.2, 4.0]) {
      put(g, B(0.56, 0.05, 0.56), icing, 0, y, 0);
      for (const sd of [-1, 1]) put(g, RB(0.11, 0.11, 0.06, 0.03), gums[(Math.round(y * 5) + sd + 3) % gums.length], sd * 0.13, y - 0.25, 0.27);
    }
    put(g, RB(0.6, 0.1, 0.6, 0.04), icing, 0, 4.33, 0);
    put(g, new THREE.CylinderGeometry(0.14, 0.24, 0.3, 8), gums[s > 0 ? 0 : 1], 0, 4.52, 0);
    put(g, B(0.6, 0.25, 0.6), dark, 0, 0.12, 0);
  });
  archRing(root, cookie, PILLAR_X, 4.35, 0.17);
  archRing(root, icing, PILLAR_X, 4.35 + 0.04, 0.05, GZ - 0.15);
  greeters(root, (g, s) => gingerMan(g, 1.5, mats, s > 0 ? 0 : 3));
  return { root };
}

// 🧊 冰宮
function iceSkin() {
  const root = new THREE.Group();
  const ice = M(0x8fd8ff, { roughness: 0.08, metalness: 0.1, emissive: 0x29b6f6, emissiveIntensity: 0.3, transparent: true, opacity: 0.85 });
  const glass = M(0xc8f0ff, { roughness: 0.05, metalness: 0.1, emissive: 0x29b6f6, emissiveIntensity: 0.15, transparent: true, opacity: 0.42, depthWrite: false });
  const frost = M(0xf2fbff, { roughness: 0.6 });
  const crystal = glowM(0x80deea, 1.4, { flatShading: true });
  const crystal2 = glowM(0xb388ff, 1.2, { flatShading: true });
  const pts = ringPoints(1.6);
  postsAt(root, pts, (g, p) => {
    put(g, new THREE.CylinderGeometry(0.17, 0.23, 1.5, 6), ice, 0, 0.75, 0);
    const c = put(g, new THREE.OctahedronGeometry(0.17, 0), p.k % 3 === 1 ? crystal2 : crystal, 0, 1.75, 0);
    c.scale.y = 1.9;
    for (const s of [-1, 1]) {
      const sh = put(g, new THREE.OctahedronGeometry(0.09, 0), crystal, s * 0.22, 0.2, 0.05, 0, 0, s * -0.5);
      sh.scale.y = 2;
    }
    put(g, new THREE.CylinderGeometry(0.28, 0.3, 0.12, 6), frost, 0, 0.06, 0);
  });
  railsBetween(root, pts, (g, len) => {
    put(g, B(len, 0.12, 0.42), frost, 0, 0.06, 0);
    put(g, B(len, 0.75, 0.16), glass, 0, 0.5, 0);
    put(g, RB(len + 0.04, 0.09, 0.22, 0.04), frost, 0, 0.9, 0);
  });
  gatePillars(root, (g) => {
    put(g, new THREE.CylinderGeometry(0.26, 0.38, 4.1, 6), ice, 0, 2.05, 0);
    put(g, new THREE.CylinderGeometry(0.5, 0.55, 0.25, 6), frost, 0, 0.12, 0);
    const tip = put(g, new THREE.OctahedronGeometry(0.32, 0), crystal, 0, 4.6, 0);
    tip.scale.y = 1.8;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * PI * 2;
      const sh = put(g, new THREE.OctahedronGeometry(0.13, 0), k % 2 ? crystal2 : crystal, Math.cos(a) * 0.4, 0.45, Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4, -Math.sin(a) * 0.4);
      sh.scale.y = 2.2;
    }
  });
  archRing(root, ice, PILLAR_X, 4.35, 0.17);
  archRing(root, crystal, PILLAR_X + 0.22, 4.35, 0.04);
  for (let i = 1; i < 6; i++) {
    const a = (i / 6) * PI;
    const sp = put(root, new THREE.OctahedronGeometry(0.12, 0), crystal, GX + Math.cos(a) * (PILLAR_X + 0.25), 4.35 + Math.sin(a) * (PILLAR_X + 0.25) + 0.15, GZ);
    sp.scale.y = 1.8;
  }
  return {
    root,
    anim(t) {
      crystal.emissiveIntensity = 1.1 + Math.sin(t * 1.8) * 0.45;
      crystal2.emissiveIntensity = 1.0 + Math.sin(t * 1.8 + 2) * 0.45;
      ice.emissiveIntensity = 0.22 + Math.sin(t * 1.2) * 0.08;
    },
  };
}


export const WINTER_SKINS = {
  snowman: { build: snowmanSkin, floor: FLOORS.snowman, seed: 11, look: { roughness: 0.95 }, ring: '#e3f2fd' },
  taiga: { build: taigaSkin, floor: FLOORS.taiga, seed: 22, look: { roughness: 0.95 }, ring: '#2e7d32' },
  present: { build: presentSkin, floor: FLOORS.present, seed: 33, look: { roughness: 0.55 }, ring: '#ffca28' },
  lights: { build: lightsSkin, floor: FLOORS.lights, seed: 44, look: { roughness: 0.7, glow: 1.2, glowMap: true }, ring: '#30d158' },
  candyCane: { build: caneSkin, floor: FLOORS.candyCane, seed: 55, look: { roughness: 0.35 }, ring: '#e53935' },
  gingerbread: { build: gingerSkin, floor: FLOORS.gingerbread, seed: 66, look: { roughness: 0.85 }, ring: '#b5651d' },
  icePalace: { build: iceSkin, floor: FLOORS.icePalace, seed: 77, look: { roughness: 0.12, metalness: 0.1, glow: 0.1 }, ring: '#80deea' },
};
