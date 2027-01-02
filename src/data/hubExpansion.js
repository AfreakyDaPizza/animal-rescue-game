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
// 🎄 Issue #41（2027-01-02 小朋友：「I thought ALL OF THE CHRISTMAS STUFF IS GONE」）：大木板地淨係聖誕季（WINTER_EVENT_ON，12 月／控制面板 Force ON）先有；
// 1 月起冇咗（Fly for Eggs 傳送門搬落地面，見 flyPortal.js）。明年 12 月再返嚟。
export const HUB_EXPANSION_ON = WINTER_EVENT_ON && (() => forced() ?? isHubExpansionDate())();
// 🏠 The old Christmas Hall / Christmas Square only exists in December when the expansion is NOT open yet
export const XMAS_HALL_ON = WINTER_EVENT_ON && !HUB_EXPANSION_ON;

// ---- 📐 The deck (metres; Hub centre is x 0, z 24, the wall is 38 m from the centre and 7 m high) ----
// Kid 2026-12-21: no floor above the openings (biome path, the big park gate, the west gate), things spread EQUALLY round the circle,
// the train + the Christmas tree stay on the ground, and you get up by jumping against the wall (wall-jump, main.js).
export const DECK_Y = 7.8; // deck floor height (just above the Hub wall roof)
export const RING = { cx: 0, cz: 24, r0: 38.4, r1: 64 }; // from the wall top out to 64 m
// 🕳️ Gaps (open sky, no deck): rectangles in world x/z
export const RING_GAPS = [
  { name: 'biome path', minX: -27, maxX: 27, minZ: -999, maxZ: 6 }, // north: the biome path + its gate towers
  { name: 'park gate', minX: -27, maxX: 27, minZ: 52, maxZ: 999 }, // south: the big ANIMAL RESCUE PARK gate + yard
  { name: 'west gate', minX: -999, maxX: 0, minZ: 4, maxZ: 17 }, // west: the gate to Godfall / Starfall
];
export const inRingGap = (x, z, m = 0) => RING_GAPS.some((g) => x > g.minX - m && x < g.maxX + m && z > g.minZ - m && z < g.maxZ + m);
// (old stairs/doors idea — not used any more; kept empty so older code paths stay simple)
export const RING_DOORS = [];
export const RING_STAIRS = [];
export const STAIR_STEPS = 20;
export const stairTopAt = () => -1;
export const inRingGround = () => false;
export const inRingDoor = () => false;
export const ringDoorPoint = (door, r) => ({ x: RING.cx + Math.cos((door.deg * Math.PI) / 180) * r, z: RING.cz + Math.sin((door.deg * Math.PI) / 180) * r });
// on the deck floor? (m = keep this far from the edges)
export function inRing(x, z, m = 0) {
  const d = Math.hypot(x - RING.cx, z - RING.cz);
  return d >= RING.r0 + m && d <= RING.r1 - m && !inRingGap(x, z, m);
}
// near the Hub (so the deck rules only apply here, not in far away worlds)
export const nearRing = (x, z) => Math.hypot(x - RING.cx, z - RING.cz) < RING.r1 + 6;
// 🧗 wall-jump: how far from the wall you can be, and how long the climb takes
export const WALL_JUMP = { reach: 2.4, seconds: 0.8, landR: RING.r0 + 1.8 };

// ---- 📍 Where things go: on the deck they are spread EQUALLY by angle (every 36°, skipping the gaps) ----
const Y = DECK_Y;
export const RING_SLOTS = [-54, -18, 18, 46, 128, 162, 234]; // degrees round the Hub centre (0 = east, 90 = south)
const slot = (deg, r = 51) => ({ x: RING.cx + Math.cos((deg * Math.PI) / 180) * r, z: RING.cz + Math.sin((deg * Math.PI) / 180) * r, deg });
const face = (p) => Math.atan2(RING.cx - p.x, RING.cz - p.z); // front (+z) faces the Hub
const tang = (p, d) => ({ x: p.x - Math.sin((p.deg * Math.PI) / 180) * d, z: p.z + Math.cos((p.deg * Math.PI) / 180) * d }); // move along the circle
export const RING_SPOTS = {
  santaRng: { ...slot(-54), y: Y }, // 🎰
  santaRest: { ...slot(18, 52), y: Y, s: 1.4 }, // 🛷 sleigh centre, reindeer in front (-z)
  parade: { cx: slot(18).x, cz: slot(18).z, r: 12.5, y: Y + 10.5 }, // 🎅 Santa Parade circle (over the sleigh)
  seasonBoard: { ...tang(slot(46), -4.2), y: Y }, // ❄️ (shares a slot with the countdown)
  countdown: { ...tang(slot(46), 4.4), y: Y }, // 📅 big countdown sign
  flyForEggs: { ...slot(128), y: Y }, // 🥚🪽 Fly for Eggs portal
  miniPortal: { ...slot(162), y: Y }, // 🎮 Christmas minigames portal
  krampus: { ...slot(234, 54), y: Y, rotY: face(slot(234, 54)) }, // 😈 Krampus' Dimension portal (faces the Hub)
  // 🏠 on the GROUND (first floor), inside the Hub's east side (the old Christmas Hall is gone; in December the ranch is put away)
  tree: { x: 17.5, z: 22, r: 4.6, h: 15.5, plazaR: 6.0, gateA: Math.PI }, // 🎄 big tree + Calendar
  jolly: { platformX: 26.5, trackX: 30.7, z0: 6, z1: 42, boardZ: 24 }, // 🚂 Jolly Train (track north-south by the east wall)
};
// 🌟 Festive Star Monarch event (src/festiveStar.js): its ⭐ Star Forge stall stands on a round plaza on the deck (slot -18°).
// Only exported while the expansion is open; before that it is null and festiveStar.js uses its own spot inside the Hub.
const FS = slot(-18);
export const FESTIVE_STAR_PLAZA = { x: FS.x, z: FS.z, r: 5.5, y: Y, rotY: face(FS) };
export const FESTIVE_STAR_SPOT = HUB_EXPANSION_ON ? FESTIVE_STAR_PLAZA : null;
// 🥚🪽 The other game (same website, relative path works with Vite base './')
export const FLY_FOR_EGGS_URL = './fly-for-eggs/';
// 🥚🪽 Issue #41（2027-01-02）：聖誕季以外（冇大木板地）Fly for Eggs 傳送門喺地面：南門大路西邊、背脊貼牆、面向 Hub 中間
// （= 12 月 Krampus 傳送門嘅位，hubDecor／hubWalls 本身已經喺度留空）
const FLY_A = (106 * Math.PI) / 180;
export const FLY_PORTAL_GROUND = { x: RING.cx + Math.cos(FLY_A) * 32.6, z: RING.cz + Math.sin(FLY_A) * 32.6, y: 0 };
