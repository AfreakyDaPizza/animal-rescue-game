// 🐉☄️ 1 月 9 號「Wings + Trail」更新（Issue #41，小朋友 2027-01-01：「new wings new trail in rescue and fly」）— you can change these numbers!
// Before this date the Luck Machine shows "Coming January 9th" 🔒. Control Panel → 🎉 Events → "🐉☄️ Wings + Trail update" can open it early.
// The ☄️ Starlight Comet Trail itself lives in data/luck.js (TRAILS, id 'starlightComet', update: true).
export const WINGS_UPDATE_DATE = '2027-01-01'; // kid 2027-01-01: "THEY'RE BOTH OUT NOW" (was 2027-01-09)

// 🪽 Wings: a back cosmetic on your ranger (see them in third person). Buy at the 🍀 Luck Machine with 💰 money.
// variant = the look in src/celestialWings.js (same wings as Fly for Eggs Lv12)
export const AR_WINGS = [
  { id: 'celestialDragon', name: 'Celestial Dragon Wings', emoji: '🐉', cost: 20000000000000, variant: 'celestial', update: true },
];

// 🪂 Glide: wearing wings + HOLD Space (or JUMP on mobile) while falling = fall slowly (metres per second). 0 = no glide.
export const WINGS_GLIDE_FALL = 4.5;
