// 🌊 Krampus' Dimension 第 2 部分：同 Rud 潛水（Issue #38）—— 小朋友可以改呢度啲數字！
// 小朋友：「first part of there you can go swimming in the cold ocean use candy canes to buy better swim suit for more air
//   and a net upgrader so you dive down find custom christmas pets and try and find the secret christmas key to do the fusion shh!
//   so at the surface you'll meet rud who will help you through the dive and tell you the secret key. so you have to find your
//   first pet which is a fisch ( christmas fish) then yeah and the best pet in the dive is the abyssal icejaw」
// 2026-12-10 v3：「make it 3d the swimming and make it biggr with parkcore to dodge and better geres」
// 2026-12-10 v4（Issue #38 留言 12:04）：「first dont add obstacles … I DONT WANT THAT MANY UPGRADES AT RUDS」
//   → 冇晒障礙物；Rud 間舖淨係 2 樣嘢：🤿 Swim Suit（air + 速度 + 燈）同 🥅 Net（捉寵物），每樣 3 級
// 玩法喺 src/dimension/dive/（API 見 src/dimension/API.md）；寵物數值喺 src/data/divePets.js
//
// 🍭 Prices are in Candy Canes (state.candyCanes). For comparison: a Christmas mini game gives about 10–60 🍭,
//    the Advent Calendar 100–1,000 🍭 a day, and ONE dive gives about 200–600 🍭 (presents + floating candy canes).
// Rud only sells TWO things: a SWIM SUIT and a NET. 3 of each. You buy them in order. The first one is free.

import { FISCH, ABYSSAL_ICEJAW } from './divePets.js';
import { ULTIMATE_PET } from './fusion.js'; // 🗝️ 秘密鎖匙開嘅 Fusion

// 🤿 SWIM SUITS: more AIR (seconds under water), faster swimming, and a brighter head lamp for the dark Abyss.
//   air = seconds of air · speed = metres per second · lamp = how far your lamp shines (metres)
//   see = how much further you can see in deep water (0.5 = 50% further) · lampColor = colour of your lamp
export const DIVE_SUITS = [
  { id: 'wetsuit', name: 'Wetsuit', emoji: '🩱', price: 0, air: 60, speed: 7.5, lamp: 26, see: 0.1, lampColor: '#fff3c4', color: '#ff7043', desc: 'A comfy starter suit with a snorkel and a little head lamp.' },
  { id: 'thermal', name: 'Candy Thermal Suit', emoji: '🧥', price: 400, air: 110, speed: 8.7, lamp: 40, see: 0.3, lampColor: '#ffb74d', color: '#ffca28', desc: 'Warm and fluffy! Candy cane air tanks and a cosy lantern.' },
  { id: 'aurora', name: 'Aurora Suit', emoji: '🌌', price: 2000, air: 190, speed: 10.2, lamp: 60, see: 0.6, lampColor: '#80d8ff', color: '#69f0ae', desc: 'Glows like the northern lights! Jet tanks and a super bright lamp.' },
];

// 🥅 NETS: bigger reach, a bigger green zone in the catch game, a slower catch needle, and more LUCK for rare pets.
//   range = how far away you can catch (metres) · zone = extra green zone · slow = needle speed cut (0.3 = 30% slower)
//   luck = rare pets show up more often (Epic and better) · misses = how many misses before the pet escapes
export const DIVE_NETS = [
  { id: 'rope', name: 'Rope Net', emoji: '🪢', price: 0, range: 5.5, zone: 0, slow: 0, luck: 1, misses: 2, color: '#bcaaa4', desc: 'An old net. It works!' },
  { id: 'tinsel', name: 'Tinsel Net', emoji: '✨', price: 500, range: 7.5, zone: 0.06, slow: 0.2, luck: 1.5, misses: 3, color: '#ffd740', desc: 'Shiny tinsel. Pets love it!' },
  { id: 'aurora', name: 'Aurora Net', emoji: '🌠', price: 2500, range: 10, zone: 0.11, slow: 0.35, luck: 2.3, misses: 4, color: '#b388ff', desc: 'The best net in the village! Rare pets come to YOU.' },
];

// 🌊 ZONES (you swim FORWARD and DOWN through them). Deeper = darker = rarer pets.
//   The map shape lives in src/dimension/dive/ocean.js. sub = the small words on the big title card.
export const DIVE_ZONES = [
  { id: 'shallows', name: 'Icy Shallows', emoji: '🫧', sub: 'Fisch and friends live here 🐟' },
  { id: 'reef', name: 'Candy Reef', emoji: '🍬', sub: 'Pink coral, candy and sunken presents 🎁' },
  { id: 'kelp', name: 'Kelp Forest', emoji: '🌿', sub: 'Tall swaying kelp and glowing lanterns 🏮' },
  { id: 'wrecks', name: 'Shipwreck Graveyard', emoji: '⚓', sub: 'Old ships with presents inside! 🚢' },
  { id: 'trench', name: 'Frozen Trench', emoji: '❄️', sub: 'Deep, blue and sparkly ❄️' },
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

// 🎁 CANDY CANES under water
export const DIVE_PRESENT_CANES = [15, 40]; // a sunken present gives this many 🍭 (random)
export const DIVE_PICKUP_CANES = 3; // each floating candy cane you swim through
export const DIVE_KEY_CANES = 1000; // 🗝️ bonus for finding the Secret Christmas Key (only once)

// 🤫 Rud tells you the secret after this many dives
export const DIVE_HINT_AFTER = 2;

// 🧬 The SECRET CHRISTMAS KEY is "to do the fusion" (kid). Kid (Issue #38, 2026-12-10): "THE SECRET FUSE ROOM IS IN GUNNERS HOUSE
//   FUSING THE ABYSAL ICEJAW, THE GLACIERNORATH AND THE GRAND YULE MAMMOTH TO MAKE THE ULTIMATE INSANE BEST PET".
//   The key opens the frozen cellar door behind Gunner's house -> secret fusion room (src/dimension/fuseVault.js + secretFusion.js).
//   Recipe, name and $/sec of the ULTIMATE pet: src/data/fusion.js (ULTIMATE_RECIPE, ULTIMATE_PET, ULTIMATE_MONEY).
export const DIVE_KEY_FUSION = ULTIMATE_PET;

// 💗 "Icey Heart" (sold in Gunner's shop): set state.krampusDim.diveBoost (e.g. 1.5)
//   It multiplies 🍀 luck for rare dive pets AND the 🍭 Candy Canes you find under water.
export const DIVE_BOOST_MAX = 5;
