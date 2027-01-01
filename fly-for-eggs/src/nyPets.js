// 🏮 New Year Dragon Festival 寵物（小朋友 2027-01-01，Issue #41：「get cool stuff including new pets」）
// 原創（唔係任何現有角色）：紅 + 金 + 玉色嘅新年龍、燈籠、煙花、利是主題。
// 用返 dragonPets.js 嘅方塊身形（drake／wyvern／lizard／griffin／serpent／beetle／golem），
// 淨係加入佢個名單（DRAGON_PETS），所以 petModel(name) 自動識；名單喺 data/pets.js 嘅 festival。
import { DRAGON_PETS } from './dragonPets.js';

Object.assign(DRAGON_PETS, {
  // Common
  'Lantern Newt': { plan: 'lizard', c: 0xd32f2f, b: 0xffd54f, a: 0xffb300, e: 0x212121, glow: 0xffab40, size: 0.75 },
  'Firecracker Gecko': { plan: 'lizard', c: 0xe53935, b: 0xfff3e0, a: 0xffd740, e: 0xfff176, size: 0.75 },
  // Uncommon
  'Red Envelope Drakeling': { plan: 'drake', c: 0xc62828, b: 0xffe082, a: 0xffc400, m: 0xef5350, e: 0xffd740, gold: false, size: 0.85 },
  'Dumpling Wyrmling': { plan: 'serpent', c: 0xfff8e1, b: 0xffe0b2, a: 0xff7043, m: 0xffccbc, e: 0x3e2723, size: 0.85 },
  // Rare
  'Paper Lantern Wyvern': { plan: 'wyvern', c: 0xe53935, b: 0xffe57f, a: 0xffab00, m: 0xff8a65, e: 0xfff59d, glow: 0xffab40, size: 0.95 },
  'Fortune Beetle': { plan: 'beetle', c: 0xd50000, b: 0x3e2723, a: 0xffd740, e: 0xffd740, gold: true, size: 0.8 },
  // Epic
  'Sparkler Griffin': { plan: 'griffin', c: 0x311b92, b: 0xfff9c4, a: 0xffea00, m: 0x7c4dff, e: 0xffff8d, glow: 0xffea00, size: 1.0 },
  'Lion Dance Drake': { plan: 'drake', c: 0xff3d00, b: 0xfff176, a: 0xffffff, m: 0xffab00, e: 0x1b5e20, horns: 'ram', crown: true, size: 1.05 },
  // Legendary
  'Firework Wyvern': { plan: 'wyvern', c: 0x1a237e, b: 0xff80ab, a: 0x18ffff, m: 0xea80fc, e: 0xffffff, glow: 0xff4081, crystal: 0xffea00, size: 1.15 },
  'Jade Cloud Serpent': { plan: 'serpent', c: 0x00897b, b: 0xe0f2f1, a: 0xffd740, m: 0x80cbc4, e: 0xff1744, glow: 0x64ffda, wings: true, size: 1.15 },
  // Mythic
  'Midnight Countdown Drake': { plan: 'drake', c: 0x0d1440, b: 0x5c6bc0, a: 0xffd740, m: 0x283593, e: 0xffffff, glow: 0xffd740, crystal: 0xfff59d, horns: 'long', size: 1.25 },
  'Confetti Golem': { plan: 'golem', c: 0xff4081, b: 0x40c4ff, a: 0xffea00, e: 0x69f0ae, glow: 0xffea00, crown: true, size: 1.2 },
  // Eternal
  'Aurora Festival Serpent': { plan: 'serpent', c: 0x1de9b6, b: 0xea80fc, a: 0xffffff, m: 0x84ffff, e: 0xffffff, glow: 0x18ffff, wings: true, crystal: 0xea80fc, size: 1.3 },
  // ✨ Divine
  'Celestial New Year Dragon': { plan: 'serpent', c: 0xd50000, b: 0xffe082, a: 0xffd740, m: 0xffecb3, e: 0xfff59d, glow: 0xffd740, gold: true, wings: true, divine: true, size: 1.45 },
  'Dawn of 2027 Drake': { plan: 'drake', c: 0xff6f00, b: 0xfff8e1, a: 0xffffff, m: 0xffd180, e: 0xfff59d, glow: 0xffe57f, gold: true, crystal: 0xff1744, horns: 'crown', crown: true, divine: true, size: 1.45 },
});
