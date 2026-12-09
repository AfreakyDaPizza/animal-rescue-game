// 🌊 Krampus' Dimension 第 2 部分：同 Rud 潛水（Issue #38）—— 小朋友可以改呢度啲數字！
// 小朋友：「first part of there you can go swimming in the cold ocean use candy canes to buy better swim suit for more air
//   and a net upgrader so you dive down find custom christmas pets and try and find the secret christmas key to do the fusion shh!
//   so at the surface you'll meet rud who will help you through the dive and tell you the secret key. so you have to find your
//   first pet which is a fisch ( christmas fish) then yeah and the best pet in the dive is the abyssal icejaw」
// 玩法喺 src/dimension/dive/（API 見 src/dimension/API.md）；寵物數值喺 src/data/divePets.js
//
// 🍭 Prices are in Candy Canes (state.candyCanes). For comparison: a Christmas mini game gives about 10–60 🍭,
//    the Advent Calendar 100–1,000 🍭 a day, and ONE dive gives about 150–350 🍭 (presents + floating candy canes).

import { FISCH, ABYSSAL_ICEJAW } from './divePets.js';

// 🤿 SWIM SUITS: more AIR (seconds under water) and faster swimming. The first one is free.
export const DIVE_SUITS = [
  { id: 'wetsuit', name: 'Wetsuit', emoji: '🩱', price: 0, air: 45, speed: 5.0, color: '#ff7043', desc: 'A comfy starter suit.' },
  { id: 'thermal', name: 'Thermal Suit', emoji: '🧥', price: 150, air: 70, speed: 5.6, color: '#ffca28', desc: 'Warm and fluffy inside!' },
  { id: 'icediver', name: 'Ice Diver Suit', emoji: '🥶', price: 500, air: 100, speed: 6.3, color: '#4fc3f7', desc: 'Made for freezing water.' },
  { id: 'abyss', name: 'Abyss Suit', emoji: '🌑', price: 1200, air: 140, speed: 7.0, color: '#7e57c2', desc: 'Strong enough for the dark deep.' },
  { id: 'aurora', name: 'Aurora Suit', emoji: '🌌', price: 3000, air: 200, speed: 8.0, color: '#69f0ae', desc: 'Glows like the northern lights!' },
];

// 🥅 NETS: bigger reach, a bigger green zone in the catch game, a slower catch needle, and more LUCK for rare pets.
//   range = how far away you can catch (metres) · zone = extra green zone · slow = needle speed cut (0.3 = 30% slower)
//   luck = rare pets show up more often (Epic and better) · misses = how many misses before the pet escapes
export const DIVE_NETS = [
  { id: 'rope', name: 'Rope Net', emoji: '🪢', price: 0, range: 4.0, zone: 0, slow: 0, luck: 1, misses: 2, color: '#bcaaa4', desc: 'An old net. It works!' },
  { id: 'candy', name: 'Candy Net', emoji: '🍬', price: 200, range: 5.0, zone: 0.03, slow: 0.1, luck: 1.15, misses: 2, color: '#ff5252', desc: 'Red and white stripes.' },
  { id: 'tinsel', name: 'Tinsel Net', emoji: '✨', price: 600, range: 6.0, zone: 0.05, slow: 0.18, luck: 1.35, misses: 3, color: '#ffd740', desc: 'Shiny tinsel. Pets love it.' },
  { id: 'frost', name: 'Frost Net', emoji: '❄️', price: 1500, range: 7.0, zone: 0.07, slow: 0.25, luck: 1.6, misses: 3, color: '#80d8ff', desc: 'Freezes pets for a moment.' },
  { id: 'aurora', name: 'Aurora Net', emoji: '🌠', price: 4000, range: 8.5, zone: 0.1, slow: 0.32, luck: 2.0, misses: 4, color: '#b388ff', desc: 'The best net in the village!' },
];

// 🌊 DEPTH ZONES (metres under the ice). Deeper = rarer pets, darker water.
export const DIVE_ZONES = [
  { id: 'shallows', name: 'Icy Shallows', emoji: '🫧', from: 0, to: 22 },
  { id: 'reef', name: 'Candy Reef', emoji: '🍬', from: 22, to: 45 },
  { id: 'trench', name: 'Frozen Trench', emoji: '❄️', from: 45, to: 80 },
  { id: 'abyss', name: 'The Abyss', emoji: '🌑', from: 80, to: 999 },
];

// 🐟 Which pets swim in each zone (bigger number = shows up more often).
//   The Abyssal Icejaw ONLY lives in The Abyss, and it is very rare.
export const DIVE_SPAWNS = {
  shallows: { [FISCH]: 40, 'Candy Cane Shrimp': 40, 'Jingle Jellyfish': 10, 'Gingerbread Crab': 10 },
  reef: { [FISCH]: 10, 'Candy Cane Shrimp': 15, 'Jingle Jellyfish': 20, 'Gingerbread Crab': 20, 'Elf Seal Pup': 20, 'Ornament Pufferfish': 10, 'Snowflake Seahorse': 10 },
  trench: { 'Elf Seal Pup': 10, 'Ornament Pufferfish': 25, 'Snowflake Seahorse': 25, 'Present Turtle': 15, 'Wreath Octopus': 15, 'Frosty Narwhal Calf': 5, 'Aurora Manta': 5 },
  abyss: { 'Ornament Pufferfish': 10, 'Present Turtle': 20, 'Wreath Octopus': 20, 'Frosty Narwhal Calf': 20, 'Aurora Manta': 20, [ABYSSAL_ICEJAW]: 0.6 },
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
export const DIVE_AIR_DEPTH_DRAIN = 0.006; // deeper = air goes faster (at 100 m it goes 1.6x faster)
export const DIVE_AIR_VENT_REFILL = 12; // air seconds you get back per second inside a bubble vent
export const DIVE_AIR_WARN = 0.25; // air bar flashes red under 25%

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

// 💗 "Icey Heart" (Part 3, sold in Gunner's shop - not built yet): set state.krampusDim.diveBoost (e.g. 1.5)
//   It multiplies 🍀 luck for rare dive pets AND the 🍭 Candy Canes you find under water.
export const DIVE_BOOST_MAX = 5;
