# ❄️ Snowy Bunker：模組分工同 API（Issue #33）

`bunker.js`（主控）擁有：玩家（第一身 FPS 控制、血、肚餓）、HUD、Loot 抽獎、一局嘅開始／完結、大堂、Jolly Train、職業、Frozen Shop。
佢 `import` 下面 4 個模組；每個模組**唔可以 import bunker.js**（避免循環），淨係用參數 ctx 傳入嘅嘢。

共用：`src/bunker/shape.js`（位置）、`src/bunker/collide.js`（AABB 撞牆／射線）、`src/bunker/items.js`（物品、合成、Loot 表）、`src/data/bunkerGuns.js`（槍數值）。
聲效用 `addSounds`／`play`（`src/sound.js`）。座標：-z = 向前（去終點）。玩家「腳」位 = `pos`（y = 腳），眼 = pos.y + 1.6。

---

## 1. 🏙️ `src/bunker/city.js` —— 結冰城市地圖（分段）

```js
import { createCity } from './city.js';
const city = createCity({ scene, mode, seed });   // mode: 'easy'|'medium'|'hard'
city.update(playerZ, dt, time)    // 起前面 / 拆後面嘅段；動畫（雪、閃燈）
city.boxesNear(x, z, r) → Box[]   // collide.js 格式
city.raycast(origin, dir, max, { bullets }) → { dist, point, normal, box } | null
city.chests                        // [{ id, x, y, z, kind: 'chest'|'ammo'|'med'|'food'|'weapon'|'boss', opened, items: null }]（而家起咗嘅段）
city.openChest(chest)              // 播開蓋動畫 + 變暗（bunker.js 叫）
city.onChunk = (chunk) => {}       // 新段起好咗：chunk = { index, z0, z1, spawns: [{x, z, tier}], boss?: {x, z} }
city.finishZ                       // Safe Zone 喺邊（z）
city.safeZone = { x, z, r }        // 終點範圍（入咗 = 贏）
city.dispose()
```
- 闊 `CITY.halfW*2`（140 米），中間大街 + 兩邊大廈（入得去：門口、樓梯 / 梯 `climb:true`、天台）、店舖（超市、槍舖、藥房：對應 Loot kind）、車、路障、冰柱、雪堆。
- 大約每段 3–6 個箱（`chest` 最多；槍舖 `weapon`；藥房 `med`；超市 `food`；軍車 `ammo`）。
- 起點（z 0 → 30）：Jolly Train 月台 + 「SAFE ZONE ➜ x km」牌；終點：大閘 + 綠色 Safe Zone + 直升機坪 / 軍營。
- 效能：每段合併 geometry（`mergeGeometries`／InstancedMesh），每段 < 60 draw calls，冇 shadow-casting 點光源。

## 2. 🧊 `src/bunker/monsters.js` —— 40 種冰怪（數據 `src/data/iceMonsters.js`，模型 `src/bunker/monsterModels.js`）

```js
import { createIceMonsters, ICE_MONSTERS } from './monsters.js';
const mobs = createIceMonsters({ scene, play, boxesNear, raycastWorld });
mobs.spawn(typeId, x, z, { level })      → monster
mobs.spawnForChunk(chunk, mode, distanceKm)  // 揀邊啲冰怪（越遠越勁），佢自己 spawn；段太遠（> SPAWN_AHEAD 160 米）先排隊，玩家行近先出
mobs.hideDist = 140                          // 幾遠就收埋（bunker.js 跟畫質設）；難度數值喺 data/iceMonsters.js MONSTER_MODE_RULES
mobs.update(dt, time, player)
//   player = { pos(Vector3 腳), eye(Vector3), alive, hurt(amount, { from, kind }), slow(seconds, mult), stealth: 0..1 }
mobs.raycast(origin, dir, max) → { monster, dist, point, head: bool } | null
mobs.damage(monster, amount, { head, from, kind })   // kind: 'bullet'|'melee'|'fire'|'poison'|'boulder'|'explosion'|'summon'
mobs.inRadius(center, r) → monster[]
mobs.onKill = ({ type, pos, iceBalls, boss }) => {}
mobs.list, mobs.clear(), mobs.dispose()
```
- 冇殭屍（小朋友講明）；冇血：死 = 碎成冰塊 / 溶咗，跌 ❄️ Ice Balls（越勁越多）。
- 40 種（家族 × 變種）：Armoured Ice Golem、Ice Wizard（掟冰彈、傳送）、Frostbite（細、快、咬 = 慢）、Ice Skeleton（弓）、Snow Wolf、Yeti Brute、Frost Wraith（穿牆飄）、Icicle Spider、Blizzard Elemental、Crystal Knight… + 5 個 Mini-boss。
- 能力：近戰、遠程彈、冰圈 AoE、跳撲、盾擋前面、叫細佬、凍結（slow）、隱身、爆炸。地上有提示圈先打。

## 3. 🔫 `src/bunker/gunHand.js` + `src/bunker/gunModels.js` —— 寫實槍、近戰、配件

```js
import { createGunHand } from './gunHand.js';
import { buildGunModel, gunIcon } from './gunModels.js';
const hand = createGunHand({ camera, scene, play });
hand.equip(stack | null)            // stack = 背包一格（{ id, n, ammo, att }）；可以係槍、近戰、掟嘅嘢、其他（拎住個 emoji 盒）
hand.update(dt, input, time)
//   input = { fireHeld, firePressed, aimHeld, reloadPressed, moving, sprinting, sliding, airborne,
//             reserve(ammoType) → n, takeAmmo(ammoType, n) → 攞到幾多 }
hand.onShot = ({ origin, dirs: [Vector3], damage, headMult, range, kind: 'bullet'|'fire'|'arrow', gunId }) => {}
hand.onMelee = ({ origin, dir, range, arc, damage, heavy }) => {}
hand.onThrow = ({ id, origin, velocity }) => {}
hand.impact(point, normal, { monster })   // bunker.js 計完打中邊，叫返嚟整火花 / 冰碎 / 彈孔
hand.fovMul                         // 瞄準時 < 1（bunker.js 用嚟改 camera.fov）
hand.aiming, hand.reloading, hand.info → { name, inMag, mag, ammoType } | null
hand.scopeOverlay                   // true = 用狙擊鏡（bunker.js 顯示黑圈 HUD）
buildGunModel(id, { attachments }) → THREE.Group（地上 / 商店用；+z 槍口）
gunIcon(id) → dataURL（背包圖，cache）
```
- 小朋友：「make it look good not like the halloweens」→ 寫實：鋼灰／黑色金屬、木槍托（AKM）、Picatinny 導軌、彈匣、扳機護圈、準星、瞄準鏡鏡片反光。
- 要型：瞄準（右鍵）＝ 槍移去正中、望落準星／紅點／狙擊鏡；換彈動畫（除彈匣 → 插新彈匣 → 拉槍機；霰彈一粒粒塞；狙擊拉栓；弓拉弦）；後座力 + 槍口火 + 彈殼飛出；跑步時槍斜落；近戰揮動。
- 槍：G17、Desert Eagle、MP5、PP-19 Bizon、UZI、AKM、AK-12、M4A1、SCAR-L、Pump Shotgun、Double Barrel、AWM、Kar98k、Bocek Bow、M249、Flamethrower（Flamethrower 職業）。
- 近戰：Combat Knife、Crowbar、Baseball Bat、Fire Axe、Machete、Katana、Ice Pick、Sledgehammer。
- 配件：Red Dot、Holo、4x Scope、8x Scope、Extended Mag、Quick Mag、Vertical Grip、Angled Grip、Suppressor、Compensator。

## 4. 🎒 `src/bunker/inventoryUI.js` —— Minecraft 款背包 + 合成 + 配方書 + 開箱

```js
import { createBunkerInventory } from './inventoryUI.js';
const inv = createBunkerInventory({ play, classId: () => currentClass });
inv.data = { armour: [head, chest, legs, feet], offhand, slots: Array(36) }   // slots 0–8 = 快捷欄
inv.reset(startStacks)        // 新一局：清晒 + 放起始物品
inv.add(stack) → 剩低幾多（放唔落）
inv.count(id), inv.take(id, n) → 攞到幾多
inv.selected() → 快捷欄揀咗嗰格（stack | null），inv.selectedIndex，inv.select(i)，inv.scroll(±1)
inv.armourValue() → 0..1（擋幾多 %），inv.damageArmour(amount)
inv.open(chest | null)        // chest = { items: stack[]（長度 27）, title }：上面箱、下面背包
inv.close(), inv.isOpen, inv.onChange = () => {}, inv.onUse = (slotIndex) => {}
inv.hotbarEl                  // 快捷欄 HUD（畫面底，常駐）
```
- 小朋友：「the inventory in the game is very ugly and unusable」→ 好睇（深藍磨砂玻璃，同 `src/panels.css`）、易用：
  拖放、左鍵攞成格 / 右鍵攞一半、**Shift + click = 即刻搬去另一邊**（箱 ↔ 背包、背包 ↔ 快捷欄、盔甲自動着）、
  **🔃 Sort 掣 + 撳 R（背包開住）自動排**、懸停顯示資料卡、雙擊收埋同款。
- 左：人仔 + 4 格盔甲 + 副手；中：27 格 + 9 格快捷欄；右：🛠️ 合成（夠料先亮）+ 📖 Recipe Book（全部配方、分類、要咩料）。
- Tab / E 開關（bunker.js 會叫 `open/close`）；手機：大格、撳一下揀、撳第二格搬。
