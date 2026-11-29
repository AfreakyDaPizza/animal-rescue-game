// 🎨 PLOT SKINS shop (Issue #25, kid's idea): new LOOKS for your Safety Zoo.
// The shop is the "🎨 PLOT SKINS" sign inside the Safety Zoo, on the LEFT of the gate
// (the "BIGGER SAFETY ZOO" upgrade sign is on the right).
//
// A plot skin only changes how it LOOKS (the fence + the floor inside).
// It does NOT change how many pets fit or how much money they make — that is still your upgrade level.
// "Use upgrade look" goes back to the normal look of your upgrade level.
//
// ✏️ Kids can change the prices here!
//   currency: 'canes'  → 🍭 Candy Canes   (Santa Parade presents, Holly Train, Christmas Calendar)
//             'petals' → 🌸 Snowy Petals  (Christmas Calendar, Santa Parade; max 2,000 per season)
//             'money'  → 💰 $ money       (pets in your Safety Zoo)
//   cost: how much it costs (write big numbers like 500_000 or 500000)
//   winter: true → shows a "🎄 Winter skin" tag (you can still buy it any time)
//
// Order here = order in the shop.

export const PLOT_SKIN_SHOP = [
  { id: 'snowman', emoji: '⛄', name: 'Snowman', currency: 'canes', cost: 750, winter: true, text: 'Fluffy snow floor and a ring of happy little snowmen!' },
  { id: 'candyCane', emoji: '🍭', name: 'Candy Cane', currency: 'canes', cost: 1000, winter: true, text: 'A peppermint swirl floor and red & white candy cane posts.' },
  { id: 'present', emoji: '🎁', name: 'Present', currency: 'canes', cost: 1250, winter: true, text: 'Wrapping paper floor, a giant bow and gift-box posts.' },
  { id: 'gingerbread', emoji: '🍪', name: 'Gingerbread', currency: 'canes', cost: 1500, winter: true, text: 'Cookie tiles with icing, gingerbread men and gumdrops!' },
  { id: 'taiga', emoji: '🌲', name: 'Taiga', currency: 'money', cost: 500_000, winter: false, text: 'A snowy pine forest floor, mini pine trees and log rails.' },
  { id: 'lights', emoji: '💡', name: 'Festive Lights', currency: 'petals', cost: 150, winter: true, text: 'A night-time floor full of glowing lights, and twinkly bulbs on the fence!' },
  { id: 'icePalace', emoji: '🧊', name: 'Ice Palace', currency: 'petals', cost: 300, winter: true, text: 'Shiny ice tiles and glowing crystal ice pillars. So fancy!' },
];

export const PLOT_SKIN_CURRENCY = {
  canes: { emoji: '🍭', name: 'Candy Canes', where: 'Get 🍭 from 🎅 Santa Parade presents and the 🚂 Holly Train!' },
  petals: { emoji: '🌸', name: 'Snowy Petals', where: 'Get 🌸 from the 🎄 Christmas Calendar and the 🎅 Santa Parade!' },
  money: { emoji: '💰', name: 'money', where: 'Earn 💰 with pets in your Safety Zoo!' },
};
