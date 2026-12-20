// 🤖 12-20 Admin Abuse 故事（Issue #41）：Robot Krampus 嘅 ❄️ 天空冰台（好遠嘅東南面，冇人行得到，淨係故事傳送過嚟）
// 圓形平台，地面 y = 0（下面係雲海），world.js 用 inAa20／aa20Walkable
export const AA20 = { x: 6400, z: 2400, r: 26 };
export const AA20_NAME = '🤖 Frozen Sky Platform';
export const AA20_IN = { x: 0, z: 16 }; // 入場位（本地）：望住 -z（Krampus）
export const AA20_KR_HOME = { x: 0, z: -10 };
export const inAa20 = (x, z) => Math.abs(x - AA20.x) < AA20.r + 12 && Math.abs(z - AA20.z) < AA20.r + 12;
export const aa20Walkable = (x, z, radius = 0) => Math.hypot(x - AA20.x, z - AA20.z) <= AA20.r - 1.2 - radius;
