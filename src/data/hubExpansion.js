// 🎄 DEC 25 HUB EXPANSION (Issue #41, kid 2026-12-20): a big wooden-plank ring floor OUTSIDE the Hub wall (the "O" around the Hub).
// - Opens by itself on HUB_EXPANSION_DATE (your computer's date). Before that the Hub stays like before.
// - Test it early: Ranger Control Panel → 🎉 Events → "🎄 Hub Expansion" (Force ON / OFF / By date, saved in this browser, reloads),
//   or in the console: localStorage.setItem('animal-rescue-hub-expansion', '1') then reload ('0' = force OFF, remove = by date).
// - When it is open: the Christmas Hall is gone (normal wall again) and the Christmas things move onto the ring.
// This file has no imports from the game (only data), so any file can use it.
import { WINTER_EVENT_ON } from './winter.js';

export const HUB_EXPANSION_DATE = '2026-12-25';
export const HUB_EXPANSION_FORCE_KEY = 'animal-rescue-hub-expansion';
function forced() {
  try {
    const v = localStorage.getItem(HUB_EXPANSION_FORCE_KEY);
    return v === '1' ? true : v === '0' ? false : null;
  } catch {
    return null;
  }
}
export const hubExpansionForced = () => forced();
export function isHubExpansionDate(now = new Date()) {
  const [y, m, d] = HUB_EXPANSION_DATE.split('-').map(Number);
  return now >= new Date(y, m - 1, d); // from 00:00 local time
}
// Checked once when the game loads (the ring and the moved Christmas things are built at the start).
export const HUB_EXPANSION_ON = (() => forced() ?? isHubExpansionDate())();
// 🏠 The old Christmas Hall / Christmas Square only exists in December when the expansion is NOT open yet
export const XMAS_HALL_ON = WINTER_EVENT_ON && !HUB_EXPANSION_ON;

// ---- 📐 The ring (metres; Hub centre is x 0, z 24, the wall is 38 m from the centre) ----
// It is the east half of the "O": the west side is Godfall/Starfall (open Jan 3), the north is the biome path,
// the south is the yard behind the big park gate — the ring stops before those so nothing gets blocked.
export const RING = { cx: 0, cz: 24, r0: 39.7, r1: 74, minZ: 0.6, southX: 26, southZ: 50 };
// Doors through the Hub wall onto the ring (angle in degrees around the Hub centre: 0 = east, 90 = south)
export const RING_DOORS = [{ deg: -26, half: 2.4 }, { deg: 40, half: 2.4 }];
const rad = (d) => (d * Math.PI) / 180;
// on the ring floor? (m = keep this far from the edges)
export function inRing(x, z, m = 0) {
  const d = Math.hypot(x - RING.cx, z - RING.cz);
  if (d < RING.r0 + m || d > RING.r1 - m) return false;
  if (z < RING.minZ + m) return false;
  if (z > RING.southZ && x < RING.southX + m) return false;
  return x > 0;
}
// inside one of the door passages through the wall?
export function inRingDoor(x, z, m = 0) {
  for (const door of RING_DOORS) {
    const a = rad(door.deg);
    const dx = x - RING.cx;
    const dz = z - RING.cz;
    const along = dx * Math.cos(a) + dz * Math.sin(a); // distance from the Hub centre along the door direction
    const side = -dx * Math.sin(a) + dz * Math.cos(a);
    if (along > 35.5 && along < RING.r0 + 1.2 && Math.abs(side) < door.half - m) return true;
  }
  return false;
}
export const ringDoorPoint = (door, r) => ({ x: RING.cx + Math.cos(rad(door.deg)) * r, z: RING.cz + Math.sin(rad(door.deg)) * r });

// ---- 📍 Where things go on the ring ----
export const RING_SPOTS = {
  krampus: { x: 46, z: 4.6, rotY: 0 }, // 😈 Krampus' Dimension portal (faces south / +z)
  santaRng: { x: 41.5, z: 14.5 }, // 🎰
  santaRest: { x: 46.5, z: 34, s: 1.4 }, // 🛷 sleigh centre, reindeer in front (-z)
  seasonBoard: { x: 41.5, z: 39 }, // ❄️
  tree: { x: 48, z: 51, r: 4.6, h: 15.5, plazaR: 7.0, gateA: Math.PI }, // 🎄
  parade: { cx: 50, cz: 26, r: 12.5, y: 10.5 }, // 🎅 Santa Parade circle
  jolly: { platformX: 62, trackX: 67.6, z0: 6, z1: 42, boardZ: 24 }, // 🚂 Jolly Train (track north-south, same z as before)
  miniPortal: { x: 33.5, z: 62 }, // 🎮 Christmas minigames portal
  flyForEggs: { x: 45, z: 64.5 }, // 🥚🪽 Fly for Eggs portal
  countdown: { x: 57.5, z: 47.5 }, // 📅 big countdown sign
};
// 🌟 Festive Star Monarch event (src/festiveStar.js): its ⭐ Star Forge stall stands on a clear round plaza on the ring (nothing else inside r).
// Only exported while the expansion is open; before that it is null and festiveStar.js uses its own spot inside the Hub.
export const FESTIVE_STAR_PLAZA = { x: 54.5, z: 14, r: 5.5, y: 0, rotY: Math.atan2(RING.cx - 54.5, RING.cz - 14) }; // rotY: front (+z) faces the Hub
export const FESTIVE_STAR_SPOT = HUB_EXPANSION_ON ? FESTIVE_STAR_PLAZA : null;
// 🥚🪽 The other game (same website, relative path works with Vite base './')
export const FLY_FOR_EGGS_URL = './fly-for-eggs/';
