// 🎄 DEC 25 HUB EXPANSION (Issue #41, kid 2026-12-20): a giant wooden deck "O" all the way round the Hub,
// at the height of the Hub wall top (like a second floor wrapping the whole Hub).
// Kid: "THERES ONE MORE BIG 'O' COVERING THE SMALL O ... THE BIG 'O' FLOOR HEIGHT IS MATCHING WITH THE HUB BORDER HEIGHT"
// - Opens by itself on HUB_EXPANSION_DATE (your computer's date). Before that the Hub stays like before.
// - Test it early: Ranger Control Panel → 🎉 Events → "🎄 Hub Expansion" (Open early / Force OFF / By date, saved in this browser, reloads),
//   or in the console: localStorage.setItem('animal-rescue-hub-expansion', '1') then reload ('0' = force OFF, remove = by date).
// - When it is open: the Christmas Hall is gone (normal wall again) and the Christmas things move up onto the deck.
// - Everything at ground level still works: the biome path, the big park gate + yard, the west gate go UNDER the deck (like a bridge).
// This file only has data (no game imports), so any file can use it.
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
// Checked once when the game loads (the deck and the moved Christmas things are built at the start).
export const HUB_EXPANSION_ON = (() => forced() ?? isHubExpansionDate())();
// 🏠 The old Christmas Hall / Christmas Square only exists in December when the expansion is NOT open yet
export const XMAS_HALL_ON = WINTER_EVENT_ON && !HUB_EXPANSION_ON;

// ---- 📐 The deck (metres; Hub centre is x 0, z 24, the wall is 38 m from the centre and 7 m high) ----
export const DECK_Y = 7.8; // deck floor height (just above the Hub wall roof)
export const RING = { cx: 0, cz: 24, r0: 38.4, r1: 68 }; // from the wall top out to 68 m
// Doors through the Hub wall (ground level) → stairs up to the deck (angle in degrees around the Hub centre: 0 = east, 90 = south)
export const RING_DOORS = [{ deg: -26, half: 2.4 }, { deg: 40, half: 2.4 }];
// Stairs (straight, under a hole in the deck): from the ground landing outside each door up to the deck.
// axis 'x' = climbs towards +x, 'z' = climbs towards +z; 20 steps.
export const RING_STAIRS = [
  { axis: 'x', min: 38.6, max: 50.6, w0: 5.1, w1: 8.3, landing: { minX: 34.6, maxX: 39.8, minZ: 3.6, maxZ: 9.4 } },
  { axis: 'z', min: 52.4, max: 64.4, w0: 29.1, w1: 32.3, landing: { minX: 27.4, maxX: 33.8, minZ: 47.2, maxZ: 53.6 } },
];
export const STAIR_STEPS = 20;
// top of the stair step under (x, z), or -1 if not on a stair
export function stairTopAt(x, z) {
  for (const s of RING_STAIRS) {
    const a = s.axis === 'x' ? x : z;
    const b = s.axis === 'x' ? z : x;
    if (a < s.min || a > s.max || b < s.w0 || b > s.w1) continue;
    const k = Math.min(STAIR_STEPS - 1, Math.floor(((a - s.min) / (s.max - s.min)) * STAIR_STEPS));
    return ((k + 1) * DECK_Y) / STAIR_STEPS;
  }
  return -1;
}
const inHole = (x, z, m = 0) => RING_STAIRS.some((s) => {
  const a = s.axis === 'x' ? x : z;
  const b = s.axis === 'x' ? z : x;
  return a > s.min - m && a < s.max - 0.6 + m && b > s.w0 - m && b < s.w1 + m;
});
// on the deck floor? (m = keep this far from the edges; the stair holes are not floor)
export function inRing(x, z, m = 0) {
  const d = Math.hypot(x - RING.cx, z - RING.cz);
  return d >= RING.r0 + m && d <= RING.r1 - m && !inHole(x, z, m);
}
// inside one of the door passages through the wall (ground level)?
const rad = (d) => (d * Math.PI) / 180;
export function inRingDoor(x, z, m = 0) {
  for (const door of RING_DOORS) {
    const a = rad(door.deg);
    const dx = x - RING.cx;
    const dz = z - RING.cz;
    const along = dx * Math.cos(a) + dz * Math.sin(a);
    const side = -dx * Math.sin(a) + dz * Math.cos(a);
    if (along > 35.5 && along < RING.r0 + 1.6 && Math.abs(side) < door.half - m) return true;
  }
  return false;
}
// ground-level walkable bits outside the wall: door passages, stair landings, stairs
export function inRingGround(x, z, m = 0) {
  if (inRingDoor(x, z, m)) return true;
  for (const s of RING_STAIRS) {
    const L = s.landing;
    if (x > L.minX + m && x < L.maxX - m && z > L.minZ + m && z < L.maxZ - m) return true;
  }
  return stairTopAt(x, z) >= 0 && inHole(x, z, -m);
}
export const ringDoorPoint = (door, r) => ({ x: RING.cx + Math.cos(rad(door.deg)) * r, z: RING.cz + Math.sin(rad(door.deg)) * r });
// near the Hub (so the deck rules only apply here, not in far away worlds)
export const nearRing = (x, z) => Math.hypot(x - RING.cx, z - RING.cz) < RING.r1 + 6;

// ---- 📍 Where things go on the deck (y = deck height) ----
const Y = DECK_Y;
export const RING_SPOTS = {
  krampus: { x: 40, z: -6, y: Y, rotY: 0 }, // 😈 Krampus' Dimension portal (north-east, faces south / +z)
  santaRng: { x: 52, z: -4, y: Y }, // 🎰
  santaRest: { x: 47, z: 38, y: Y, s: 1.4 }, // 🛷 sleigh centre, reindeer in front (-z)
  seasonBoard: { x: 41.5, z: 33, y: Y }, // ❄️
  tree: { x: 48, z: 52, y: Y, r: 4.6, h: 15.5, plazaR: 7.0, gateA: Math.PI }, // 🎄
  parade: { cx: 50, cz: 28, r: 12.5, y: Y + 10.5 }, // 🎅 Santa Parade circle
  jolly: { platformX: 56.4, trackX: 62, z0: 6, z1: 42, boardZ: 24, y: Y }, // 🚂 Jolly Train (track north-south, same z as before)
  miniPortal: { x: 34, z: 70, y: Y }, // 🎮 Christmas minigames portal
  flyForEggs: { x: 44, z: 66, y: Y }, // 🥚🪽 Fly for Eggs portal
  countdown: { x: 40, z: 45, y: Y }, // 📅 big countdown sign
};
// 🌟 Festive Star Monarch event (src/festiveStar.js): its ⭐ Star Forge stall stands on a clear round plaza on the deck.
// Only exported while the expansion is open; before that it is null and festiveStar.js uses its own spot inside the Hub.
export const FESTIVE_STAR_PLAZA = { x: 46, z: 16, r: 5.5, y: Y, rotY: Math.atan2(RING.cx - 46, RING.cz - 16) }; // rotY: front (+z) faces the Hub
export const FESTIVE_STAR_SPOT = HUB_EXPANSION_ON ? FESTIVE_STAR_PLAZA : null;
// 🥚🪽 The other game (same website, relative path works with Vite base './')
export const FLY_FOR_EGGS_URL = './fly-for-eggs/';
