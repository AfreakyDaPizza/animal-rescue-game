// 🧱 碰撞：企得上嘅地方（雲、彈床、攤位頂）+ 行唔過嘅方塊
// 簡單做法：圓形平台（雲）+ 長方形實心方塊（攤位、餐廳），地下 y = 0
export const HUB_R = 46; // Hub 圓形半徑（行到邊就有草山圍住）

export const platforms = []; // { x, z, r, top, kind, ref }
export const solids = []; // { minX, maxX, minZ, maxZ, top }

export function addPlatform(p) {
  platforms.push(p);
  return p;
}
export function addSolid(cx, cz, w, d, top, rotY = 0) {
  // 轉咗 90° 嘅方塊：闊同深對調（其他角度用最大框，夠用）
  const q = Math.abs(Math.sin(rotY)) > 0.7;
  const hw = (q ? d : w) / 2;
  const hd = (q ? w : d) / 2;
  const s = { minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd, top };
  solids.push(s);
  return s;
}

// 腳下最高嘅地面（只計喺你腳底下面或者啱啱高少少嘅）
export function groundAt(x, z, feetY) {
  let best = 0;
  let what = null;
  for (const p of platforms) {
    if (p.off) continue;
    if (p.top > feetY + 0.35 || p.top <= best) continue;
    const dx = x - p.x;
    const dz = z - p.z;
    if (dx * dx + dz * dz < p.r * p.r) {
      best = p.top;
      what = p;
    }
  }
  for (const s of solids) {
    if (s.top > feetY + 0.35 || s.top <= best) continue;
    if (x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ) {
      best = s.top;
      what = s;
    }
  }
  return { y: best, what };
}

// 撞牆：推返出去（腳低過方塊頂先計）
export function pushOut(pos, radius = 0.45) {
  for (const s of solids) {
    if (pos.y >= s.top - 0.05) continue;
    if (s.top <= 0.45) continue; // 好矮（例如地塊泥地）：當梯級，直接行上去（groundAt 會托起）
    if (pos.x < s.minX - radius || pos.x > s.maxX + radius || pos.z < s.minZ - radius || pos.z > s.maxZ + radius) continue;
    const dl = pos.x - (s.minX - radius);
    const dr = s.maxX + radius - pos.x;
    const dn = pos.z - (s.minZ - radius);
    const ds = s.maxZ + radius - pos.z;
    const m = Math.min(dl, dr, dn, ds);
    if (m === dl) pos.x = s.minX - radius;
    else if (m === dr) pos.x = s.maxX + radius;
    else if (m === dn) pos.z = s.minZ - radius;
    else pos.z = s.maxZ + radius;
  }
  // Hub 邊：低過 10 米就唔可以行出草山
  if (pos.y < 10) {
    const r = Math.hypot(pos.x, pos.z);
    const max = HUB_R - 1;
    if (r > max) {
      // 喺地下：即刻擺返入嚟；半空跌緊：慢慢推返入嚟（唔好一下跳）
      const k = pos.y < 1 ? max / r : (r - Math.min(r - max, 0.5)) / r;
      pos.x *= k;
      pos.z *= k;
    }
  }
}
