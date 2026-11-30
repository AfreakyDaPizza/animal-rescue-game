// 🎨 INDEX REWARD plot skins (Issue #25, kid's idea): complete part of the 📖 Animal Index → free Safety Zoo look!
// - Each biome: find ALL its species (Animals tab) → that biome's skin
// - The WHOLE Animals tab (every biome) → 🧭 Nature's Wild Explorer
// - Some ✨ Special Pets groups → special skins
// You never need to "claim" them: as soon as the Index is complete, the skin is in the 🎨 Plot Skins chooser.
// (Players who already finished a biome get it straight away.)
//
// unlock: { biome: N }  → map biome number (0 = Deforestation Site … 7 = Winter Tundra)
//         { all: true } → every animal in the Animals tab
//         { lists: [...] } → every pet in these special lists

import { ANIMALS, HALLOWEEN_PETS, METEOR_PETS, DEMONIC_CHEST_PETS, DEMONIC_EGG_PETS, TAME_PETS, TAME_ANIMALS, WINTER_PETS, ROYAL_PETS, animalsInBiome } from './animals.js';
import { BIOMES, petBiomeOf } from './biomeList.js';
import { state } from '../state.js';

export const PLOT_SKIN_REWARDS = [
  { id: 'rainforest', emoji: '🌳', name: 'Rainforest Revival', unlock: { biome: 0 }, text: 'Leafy jungle floor, vine-wrapped posts and baby trees growing back!' },
  { id: 'reef', emoji: '🐠', name: 'Coral Reef', unlock: { biome: 1 }, text: 'A clean blue lagoon floor with starfish, coral posts and buoys.' },
  { id: 'birds', emoji: '🐦', name: 'Bird Sanctuary', unlock: { biome: 2 }, text: 'Meadow with nests and feathers, and colourful birdhouse posts.' },
  { id: 'arctic', emoji: '🐧', name: 'Penguin Floe', unlock: { biome: 3 }, text: 'Ice floes on the sea and a ring of little penguins!' },
  { id: 'crates', emoji: '📦', name: 'Rescue Depot', unlock: { biome: 4 }, text: 'Concrete yard with rescue stripes, crate posts and open cages - every animal set free!' },
  { id: 'mine', emoji: '💎', name: 'Crystal Mine', unlock: { biome: 5 }, text: 'Rocky floor with gem veins, glowing gem rocks and mine-cart rails.' },
  { id: 'enchanted', emoji: '🍄', name: 'Enchanted Grove', unlock: { biome: 6 }, text: 'Mossy stones, glowing magic mushrooms and fireflies.' },
  { id: 'tundra', emoji: '🦣', name: 'Mammoth Tundra', unlock: { biome: 7 }, text: 'Frosty tundra grass, stone cairns and big mammoth tusks.' },
  { id: 'explorer', emoji: '🧭', name: "Nature's Wild Explorer", unlock: { all: true }, text: 'The ultimate skin: a golden explorer map floor, animal totems and flags from every biome!' },
  { id: 'pumpkin', emoji: '🎃', name: 'Pumpkin Patch', unlock: { lists: [HALLOWEEN_PETS], name: 'all 🎃 Halloween Pets' }, text: 'Spooky pumpkin patch with glowing jack-o-lanterns!' },
  { id: 'meteor', emoji: '☄️', name: 'Meteor Crater', unlock: { lists: [METEOR_PETS], name: 'the ☄️ Meteoric Shop pets' }, text: 'Space rocks, glowing meteor crystals and a starry crater floor.' },
  { id: 'hellfire', emoji: '😈', name: 'Hellfire', unlock: { lists: [DEMONIC_CHEST_PETS, DEMONIC_EGG_PETS], name: 'the 😈 Demonic Chest + 🧙 Witch Tower Eggs pets' }, text: 'Lava cracks, black stone spikes and burning torches.' },
  { id: 'ranch', emoji: '🤠', name: 'Wild West Ranch', unlock: { lists: [TAME_PETS, TAME_ANIMALS], name: 'all 🤠 Catch & Tame pets' }, text: 'Hay and dirt floor, a wooden ranch fence and wagon wheels. Yee-haw!' },
  { id: 'royal', emoji: '👑', name: 'Royal Treasury', unlock: { lists: [ROYAL_PETS, WINTER_PETS], name: 'the 👑 Royal Chest + 🎄 Winter Event pets' }, text: 'Red carpet floor, golden pillars and piles of treasure!' },
];

const found = () => new Set([...(state.indexFound || []), ...(state.pets || []).map((p) => p?.name), ...(state.borrowed || []).map((p) => p?.name)]);
export const rewardList = (r) => (r.unlock.all ? ANIMALS : r.unlock.lists ? r.unlock.lists.flat() : animalsInBiome(petBiomeOf(r.unlock.biome)));
// [got, total]
export function rewardProgress(r) {
  const f = found();
  const list = rewardList(r);
  return [list.filter((a) => f.has(a.name)).length, list.length];
}
export function rewardUnlocked(r) {
  const [got, total] = rewardProgress(r);
  return total > 0 && got >= total;
}
export const rewardHint = (r) => (r.unlock.all ? 'Complete the WHOLE Animal Index (every biome)' : r.unlock.lists ? `Find ${r.unlock.name} in the Index` : `Complete the ${BIOMES[r.unlock.biome].short} Index`);
export const rewardForBiome = (mb) => PLOT_SKIN_REWARDS.find((r) => r.unlock.biome === mb) || null;
// ✨ Special Pets group (its pet list) → reward
export const rewardForList = (list) => PLOT_SKIN_REWARDS.find((r) => r.unlock.lists?.some((l) => l === list || (l.length && list.length && list.every((a) => l.includes(a))))) || null;
