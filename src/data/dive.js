// 🌊 Krampus' Dimension 第 2 部分：同 Rud 潛水（Issue #38）—— 小朋友可以改呢度啲數字！
// 小朋友：「first part of there you can go swimming in the cold ocean use candy canes to buy better swim suit for more air
//   and a net upgrader so you dive down find custom christmas pets and try and find the secret christmas key to do the fusion shh!
//   so at the surface you'll meet rud who will help you through the dive and tell you the secret key. so you have to find your
//   first pet which is a fisch ( christmas fish) then yeah and the best pet in the dive is the abyssal icejaw」
// 2026-12-10 v3：「make it 3d the swimming and make it biggr with parkcore to dodge and better geres」
//   → 3D 游水、大好多嘅海（6 個地帶）、障礙物（parkour）、更多 Gear（Suits／Tanks／Fins／Nets／Lights + Dash）
// 玩法喺 src/dimension/dive/（API 見 src/dimension/API.md）；寵物數值喺 src/data/divePets.js
//
// 🍭 Prices are in Candy Canes (state.candyCanes). For comparison: a Christmas mini game gives about 10–60 🍭,
//    the Advent Calendar 100–1,000 🍭 a day, and ONE dive gives about 200–600 🍭 (presents + floating candy canes + rings).
// You must buy the gear in order (tier 1, then tier 2...). The first one of each is free.

import { FISCH, ABYSSAL_ICEJAW } from './divePets.js';

// 🤿 SWIM SUITS: more AIR (seconds under water) and faster swimming. Each suit has its own helmet!
//   air = seconds of air · speed = metres per second
export const DIVE_SUITS = [
  { id: 'wetsuit', name: 'Wetsuit', emoji: '🩱', price: 0, air: 45, speed: 7.0, color: '#ff7043', desc: 'A comfy starter suit with a snorkel mask.' },
  { id: 'thermal', name: 'Thermal Suit', emoji: '🧥', price: 150, air: 70, speed: 7.6, color: '#ffca28', desc: 'Warm and fluffy inside! Comes with a hood.' },
  { id: 'icediver', name: 'Ice Diver Suit', emoji: '🥶', price: 500, air: 100, speed: 8.3, color: '#4fc3f7', desc: 'A round glass bubble helmet!' },
  { id: 'abyss', name: 'Abyss Suit', emoji: '🌑', price: 1200, air: 140, speed: 9.0, color: '#7e57c2', desc: 'A heavy brass helmet with round windows.' },
  { id: 'aurora', name: 'Aurora Suit', emoji: '🌌', price: 3000, air: 200, speed: 10.0, color: '#69f0ae', desc: 'Glows like the northern lights!' },
  { id: 'glacier', name: 'Glacier King Suit', emoji: '👑', price: 7500, air: 260, speed: 11.0, color: '#e0f7ff', desc: 'A crystal crown helmet. Fit for a king!' },
];

// 🫧 AIR TANKS (on your back): EXTRA air, and ARMOR = you lose less air when an obstacle hits you.
//   air = extra seconds · armor = 0.2 means you lose 20% less air when you get hit
export const DIVE_TANKS = [
  { id: 'small', name: 'Small Tank', emoji: '🧯', price: 0, air: 0, armor: 0, color: '#ffd54f', desc: 'One little yellow tank.' },
  { id: 'twin', name: 'Twin Tanks', emoji: '🛢️', price: 250, air: 20, armor: 0.1, color: '#90a4ae', desc: 'Two tanks are better than one!' },
  { id: 'candy', name: 'Candy Cane Tanks', emoji: '🍭', price: 800, air: 40, armor: 0.2, color: '#ff5252', desc: 'Red and white stripes. Yum!' },
  { id: 'frost', name: 'Frost Tanks', emoji: '❄️', price: 2000, air: 70, armor: 0.3, color: '#80d8ff', desc: 'Glowing blue ice tanks.' },
  { id: 'jet', name: 'Aurora Jet Tanks', emoji: '🚀', price: 5000, air: 110, armor: 0.45, color: '#b388ff', desc: 'Huge glowing tanks with little jets!' },
];

// 🦶 FINS: swim FASTER and a stronger DASH (press Q / the DASH button to zoom past obstacles!)
//   speedMul = 1.2 means 20% faster · dash = dash speed · dashCd = seconds before you can dash again
export const DIVE_FINS = [
  { id: 'flippers', name: 'Flippers', emoji: '🦶', price: 0, speedMul: 1.0, dash: 16, dashCd: 4.0, color: '#ffd54f', desc: 'Basic yellow flippers.' },
  { id: 'long', name: 'Long Fins', emoji: '🐸', price: 200, speedMul: 1.08, dash: 18, dashCd: 3.5, color: '#66bb6a', desc: 'Long green frog fins.' },
  { id: 'candy', name: 'Candy Fins', emoji: '🍬', price: 700, speedMul: 1.16, dash: 20, dashCd: 3.0, color: '#ff4081', desc: 'Pink and white swirly fins.' },
  { id: 'shark', name: 'Shark Fins', emoji: '🦈', price: 1800, speedMul: 1.25, dash: 23, dashCd: 2.4, color: '#78909c', desc: 'Sharp and super quick!' },
  { id: 'jet', name: 'Jet Fins', emoji: '💨', price: 4500, speedMul: 1.36, dash: 27, dashCd: 1.8, color: '#40c4ff', desc: 'Tiny glowing jet engines!' },
];

// 🥅 NETS: bigger reach, a bigger green zone in the catch game, a slower catch needle, and more LUCK for rare pets.
//   range = how far away you can catch (metres) · zone = extra green zone · slow = needle speed cut (0.3 = 30% slower)
//   luck = rare pets show up more often (Epic and better) · misses = how many misses before the pet escapes
export const DIVE_NETS = [
  { id: 'rope', name: 'Rope Net', emoji: '🪢', price: 0, range: 5.0, zone: 0, slow: 0, luck: 1, misses: 2, color: '#bcaaa4', desc: 'An old net. It works!' },
  { id: 'candy', name: 'Candy Net', emoji: '🍬', price: 200, range: 6.0, zone: 0.03, slow: 0.1, luck: 1.15, misses: 2, color: '#ff5252', desc: 'Red and white stripes.' },
  { id: 'tinsel', name: 'Tinsel Net', emoji: '✨', price: 600, range: 7.0, zone: 0.05, slow: 0.18, luck: 1.35, misses: 3, color: '#ffd740', desc: 'Shiny tinsel. Pets love it.' },
  { id: 'frost', name: 'Frost Net', emoji: '❄️', price: 1500, range: 8.0, zone: 0.07, slow: 0.25, luck: 1.6, misses: 3, color: '#80d8ff', desc: 'Freezes pets for a moment.' },
  { id: 'aurora', name: 'Aurora Net', emoji: '🌠', price: 4000, range: 9.5, zone: 0.1, slow: 0.32, luck: 2.0, misses: 4, color: '#b388ff', desc: 'The best net in the village!' },
  { id: 'starfall', name: 'Starfall Net', emoji: '🌟', price: 9000, range: 11, zone: 0.12, slow: 0.38, luck: 2.5, misses: 4, color: '#fff176', desc: 'Made from a fallen star. WOW!' },
];

// 🔦 DIVE LIGHTS: see further in the dark (The Abyss is VERY dark!)
//   range = how far your light shines (metres) · see = how much further you can see in deep water (0.5 = 50% further)
export const DIVE_LIGHTS = [
  { id: 'head', name: 'Head Lamp', emoji: '🔦', price: 0, range: 22, see: 0, color: '#fff3c4', desc: 'A little lamp on your head.' },
  { id: 'lantern', name: 'Candle Lantern', emoji: '🏮', price: 180, range: 30, see: 0.12, color: '#ffb74d', desc: 'A cosy lantern on your belt.' },
  { id: 'glow', name: 'Glow Stick Lamp', emoji: '🧪', price: 600, range: 38, see: 0.25, color: '#69f0ae', desc: 'Bright green glow sticks!' },
  { id: 'aurora', name: 'Aurora Lamp', emoji: '🌈', price: 1600, range: 48, see: 0.4, color: '#80d8ff', desc: 'Northern lights in a jar.' },
  { id: 'star', name: 'Star Beacon', emoji: '⭐', price: 4000, range: 62, see: 0.6, color: '#fff59d', desc: 'Shines like a star! See EVERYTHING.' },
];

// 🌊 ZONES (you swim FORWARD and DOWN through them). Deeper = darker = rarer pets.
//   The map shape lives in src/dimension/dive/ocean.js. sub = the small words on the big title card.
export const DIVE_ZONES = [
  { id: 'shallows', name: 'Icy Shallows', emoji: '🫧', sub: 'Fisch and friends live here 🐟' },
  { id: 'reef', name: 'Candy Reef', emoji: '🍬', sub: 'Watch out for zappy jellyfish! ⚡' },
  { id: 'kelp', name: 'Kelp Forest Maze', emoji: '🌿', sub: 'Find the way through! Dead ends hide presents 🎁' },
  { id: 'wrecks', name: 'Shipwreck Graveyard', emoji: '⚓', sub: 'Dodge the swinging anchors! ⚓' },
  { id: 'trench', name: 'Frozen Trench', emoji: '❄️', sub: 'Falling icicles! Swim fast through the ice tunnel!' },
  { id: 'abyss', name: 'The Abyss', emoji: '🌑', sub: 'Mythic pets... and the Icejaw? 🐉' },
];

// 🐟 Which pets swim in each zone (bigger number = shows up more often).
//   The Abyssal Icejaw ONLY lives in The Abyss, and it is very rare.
export const DIVE_SPAWNS = {
  shallows: { [FISCH]: 40, 'Candy Cane Shrimp': 40, 'Jingle Jellyfish': 10, 'Gingerbread Crab': 10 },
  reef: { [FISCH]: 10, 'Candy Cane Shrimp': 15, 'Jingle Jellyfish': 20, 'Gingerbread Crab': 20, 'Elf Seal Pup': 20, 'Ornament Pufferfish': 10, 'Snowflake Seahorse': 10 },
  kelp: { 'Candy Cane Shrimp': 10, 'Gingerbread Crab': 15, 'Elf Seal Pup': 25, 'Ornament Pufferfish': 20, 'Snowflake Seahorse': 25, 'Present Turtle': 5 },
  wrecks: { 'Elf Seal Pup': 10, 'Ornament Pufferfish': 25, 'Snowflake Seahorse': 15, 'Present Turtle': 20, 'Wreath Octopus': 20, 'Frosty Narwhal Calf': 5, 'Aurora Manta': 5 },
  trench: { 'Ornament Pufferfish': 15, 'Snowflake Seahorse': 15, 'Present Turtle': 20, 'Wreath Octopus': 20, 'Frosty Narwhal Calf': 15, 'Aurora Manta': 15 },
  abyss: { 'Ornament Pufferfish': 10, 'Present Turtle': 15, 'Wreath Octopus': 20, 'Frosty Narwhal Calf': 25, 'Aurora Manta': 25, [ABYSSAL_ICEJAW]: 0.6 },
};

// 🎯 CATCH GAME: hits = how many times you must stop the needle in the green zone
//   zone = size of the green zone (0.3 = 30% of the bar) · speed = how fast the needle moves
export const DIVE_CATCH = {
  Common: { hits: 1, zone: 0.34, speed: 0.9 },
  Rare: { hits: 2, zone: 0.27, speed: 1.15 },
  Epic: { hits: 2, zone: 0.22, speed: 1.4 },
  Legendary: { hits: 3, zone: 0.18, speed: 1.65 },
  Mythic: { hits: 3, zone: 0.14, speed: 1.95 },
  Eternal: { hits: 4, zone: 0.11, speed: 2.25 },
};

// 🫧 AIR
export const DIVE_AIR_DEPTH_DRAIN = 0.005; // deeper = air goes faster (at 130 m it goes 1.65x faster)
export const DIVE_AIR_VENT_REFILL = 14; // air seconds you get back per second inside a bubble vent
export const DIVE_AIR_WARN = 0.25; // air bar flashes red under 25%

// 💥 OBSTACLES (parkour!) — getting hit never ends the dive, it just bumps you back and takes some air
export const DIVE_HIT_AIR = 6; // seconds of air you lose when something hits you (Air Tank armor makes this smaller)
export const DIVE_HIT_PUSH = 11; // how hard you get bumped back
export const DIVE_HIT_SAFE = 1.2; // seconds you can't get hit again after a hit
export const DIVE_DASH_TIME = 0.35; // how long a dash lasts (seconds). You can't get hit while dashing!
export const DIVE_CURRENT_PUSH = 9; // how strong the water currents push you
export const DIVE_GEYSER_LAUNCH = 17; // how hard bubble geysers shoot you up
export const DIVE_RING_CANES = 5; // 🍭 for swimming through a golden ring
export const DIVE_RING_AIR = 4; // 🫧 air seconds for swimming through a golden ring
export const DIVE_TUNNEL_SPEED = 6.5; // how fast the ice tunnel collapses behind you (metres per second)
export const DIVE_ESCAPE_TIME = 25; // seconds to escape Santa's cave after you take the key
export const DIVE_ESCAPE_CANES = 250; // 🍭 bonus for escaping in time

// 🎁 CANDY CANES under water
export const DIVE_PRESENT_CANES = [15, 40]; // a sunken present gives this many 🍭 (random)
export const DIVE_PICKUP_CANES = 3; // each floating candy cane you swim through
export const DIVE_KEY_CANES = 1000; // 🗝️ bonus for finding the Secret Christmas Key (only once)

// 🤫 Rud tells you the secret after this many dives
export const DIVE_HINT_AFTER = 2;

// 🧬 The SECRET CHRISTMAS KEY is "to do the fusion" (kid). WHICH fusion it unlocks is still to be decided by the kid!
//   TODO (Issue #38): when the kid picks the recipe, add it to src/data/fusion.js + src/fusionAltar.js and make it
//   check `state.krampusDim.secretKey === true`. Until then the key is only saved (and shown in the Dive Shop).
export const DIVE_KEY_FUSION = null;

// 💗 "Icey Heart" (sold in Gunner's shop): set state.krampusDim.diveBoost (e.g. 1.5)
//   It multiplies 🍀 luck for rare dive pets AND the 🍭 Candy Canes you find under water.
export const DIVE_BOOST_MAX = 5;
