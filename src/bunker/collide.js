// ❄️ Snowy Bunker：撞牆／企地／射線（玩家、冰怪、子彈共用）。冇 THREE（Vector3 都得，只係用 .x .y .z）
//
// 「Box」= 世界座標嘅 AABB：{ x0, x1, y0, y1, z0, z1, climb?, glass?, noBullet? }
//   - city.js 每段地圖都有一個 boxes 陣列；city.boxesNear(x, z, r) 搵附近嘅
//   - y0 = 底、y1 = 頂；企得上去（頂嘅高度 ≤ 腳 + STEP_UP 就自動行上去，好似樓梯）
//   - climb: true = 梯／水管：貼住撳 W 就爬上去（玩家郁）；其他 ≤ MANTLE_MAX 高嘅箱撳 SPACE 貼住就「攀上去」
//   - noBullet: true = 子彈穿過（例如鐵絲網、樹葉）
//
// API：
//   resolveCircle(pos, r, h, boxes)   → 將腳嘅位（pos.x/pos.y/pos.z）推出撞到嘅箱（淨係水平推）；回傳 true 如果撞到
//   groundUnder(x, z, r, yFeet, boxes) → 腳下面最高嘅地（0 = 街）；只計頂部 ≤ yFeet + STEP_UP 嘅箱
//   ceilingAbove(x, z, r, yHead, boxes) → 頭頂最低嘅天花（冇 = Infinity）
//   raycastBoxes(o, d, max, boxes)    → { dist, point:{x,y,z}, normal:{x,y,z}, box } 或 null（d 要係單位向量）
//   mantleTarget(pos, fwdX, fwdZ, r, boxes) → 前面有冇矮過 MANTLE_MAX 嘅箱可以攀：{ y } 或 null

export const STEP_UP = 0.55;
export const MANTLE_MAX = 3.2; // 跳 + 攀：最高攀到幾高（比腳高幾多）

export function resolveCircle(pos, r, h, boxes) {
  let hit = false;
  for (let pass = 0; pass < 2; pass++) {
    for (const b of boxes) {
      if (pos.y >= b.y1 - STEP_UP * 0.999 || pos.y + h <= b.y0) continue; // 企喺上面／喺下面行過
      const cx = Math.max(b.x0, Math.min(pos.x, b.x1));
      const cz = Math.max(b.z0, Math.min(pos.z, b.z1));
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      hit = true;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        pos.x = cx + (dx / d) * r;
        pos.z = cz + (dz / d) * r;
      } else {
        // 個中心喺箱入面：推去最近嗰邊
        const l = pos.x - b.x0 + r, rr = b.x1 - pos.x + r, n = pos.z - b.z0 + r, s = b.z1 - pos.z + r;
        const m = Math.min(l, rr, n, s);
        if (m === l) pos.x = b.x0 - r;
        else if (m === rr) pos.x = b.x1 + r;
        else if (m === n) pos.z = b.z0 - r;
        else pos.z = b.z1 + r;
      }
    }
  }
  return hit;
}

const overlaps = (b, x, z, r) => x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1;

export function groundUnder(x, z, r, yFeet, boxes) {
  let g = 0;
  const rr = r * 0.7;
  for (const b of boxes) {
    if (b.y1 > yFeet + STEP_UP || b.y1 <= g) continue;
    if (overlaps(b, x, z, rr)) g = b.y1;
  }
  return g;
}

export function ceilingAbove(x, z, r, yHead, boxes) {
  let c = Infinity;
  const rr = r * 0.7;
  for (const b of boxes) {
    if (b.y0 < yHead - 0.05 || b.y0 >= c) continue;
    if (overlaps(b, x, z, rr)) c = b.y0;
  }
  return c;
}

export function raycastBoxes(o, d, max, boxes, { bullets = false } = {}) {
  let best = null;
  let bestT = max;
  for (const b of boxes) {
    if (bullets && b.noBullet) continue;
    let t0 = 0, t1 = bestT, ax = -1;
    let nx = 0, ny = 0, nz = 0;
    for (let a = 0; a < 3; a++) {
      const oo = a === 0 ? o.x : a === 1 ? o.y : o.z;
      const dd = a === 0 ? d.x : a === 1 ? d.y : d.z;
      const lo = a === 0 ? b.x0 : a === 1 ? b.y0 : b.z0;
      const hi = a === 0 ? b.x1 : a === 1 ? b.y1 : b.z1;
      if (Math.abs(dd) < 1e-9) {
        if (oo < lo || oo > hi) { t0 = Infinity; break; }
        continue;
      }
      let ta = (lo - oo) / dd, tb = (hi - oo) / dd;
      let sign = -1;
      if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; sign = 1; }
      if (ta > t0) { t0 = ta; ax = a; nx = a === 0 ? sign : 0; ny = a === 1 ? sign : 0; nz = a === 2 ? sign : 0; }
      if (tb < t1) t1 = tb;
      if (t0 > t1) { t0 = Infinity; break; }
    }
    if (t0 === Infinity || ax < 0 || t0 >= bestT) continue; // ax < 0 = 起點喺箱入面：唔計
    bestT = t0;
    best = { dist: t0, point: { x: o.x + d.x * t0, y: o.y + d.y * t0, z: o.z + d.z * t0 }, normal: { x: nx, y: ny, z: nz }, box: b };
  }
  // 地面（y = 0）
  if (d.y < -1e-6) {
    const t = -o.y / d.y;
    if (t > 0 && t < bestT) best = { dist: t, point: { x: o.x + d.x * t, y: 0, z: o.z + d.z * t }, normal: { x: 0, y: 1, z: 0 }, box: null };
  }
  return best;
}

export function mantleTarget(pos, fwdX, fwdZ, r, boxes) {
  const px = pos.x + fwdX * (r + 0.35);
  const pz = pos.z + fwdZ * (r + 0.35);
  let top = -1;
  for (const b of boxes) {
    if (b.y1 <= pos.y + STEP_UP || b.y1 > pos.y + MANTLE_MAX) continue;
    if (b.y0 > pos.y + 1.2) continue; // 要喺腳附近起
    if (px > b.x0 && px < b.x1 && pz > b.z0 && pz < b.z1) top = Math.max(top, b.y1);
  }
  if (top < 0) return null;
  // 上面要有位企（冇其他箱擋住個頭）
  for (const b of boxes) {
    if (b.y0 >= top && b.y0 < top + 1.8 && px > b.x0 - r && px < b.x1 + r && pz > b.z0 - r && pz < b.z1 + r) return null;
  }
  return { y: top };
}
