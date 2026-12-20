# 😈 Krampus' Dimension：模組分工同 API（Issue #38）

第 1 階段：Hub 傳送門開 → 🌀 入場動畫 → ❄️ Frozen Lab 逃走（障礙物 + 冰怪追）→ 🏘️ Snowy Village（Rud、Gunner、火車站、Wilderness：coming soon）→ ⬅ 返 Hub。
之後嘅階段（🌊 同 Rud 潛水、💥 同 Gunner 搵 Bunker、🚂 Holly Train 去森林、🌲 The Wilderness、🔨 Forger）由村入面嘅位開始（位置喺 `shape.js`）。

自己一個 `THREE.Scene` + 鏡頭（同 Snowy Bunker 一樣）。`dimension.js`（主控）擁有：玩家（用 `src/bunker/fps.js`）、HUD、入出動畫、存檔。
其他模組**唔可以 import dimension.js**，淨係用參數傳入嘅嘢。座標：-z = 向前（Lab 入口 → 出口 → 村），腳 y = 0 = 地面。

| 檔 | 做咩 |
|---|---|
| `dimension.js` | 主控：入／出、Lab 一局、村、HUD、輸入、霧／燈 |
| `shape.js` | 所有位置（Lab 長度、檢查點、村、NPC、傳送門） |
| `kit.js` | 紋理、共用物料、`createBuilder()`（合併幾何 + 撞牆箱）、`boxGrid`、字牌、漩渦 shader、Krampus 天空 |
| `lab.js` | Frozen Lab 地圖 + 8 種障礙物 + 檢查點旗 + 出口大閘 |
| `chasers.js` | 追你嘅冰怪（模型用 `src/bunker/monsterModels.js`，數據 `src/data/iceMonsters.js`） |
| `village.js` | Snowy Village 地圖 + Rud / Gunner + 返 Hub 傳送門 |
| `fx.js` | 粒子（爆開 + 落雪，各 1 個 Points） |
| `dimension.css` | HUD |
| `../data/krampusDim.js` | 開放日期 `KRAMPUS_DIM_OPEN_DATE`、`isKrampusDimOpen(state)`、追逐數值 `LAB_CHASE` |

撞牆箱格式同 `src/bunker/collide.js` 一樣（`{ x0, x1, y0, y1, z0, z1 }`）。

---

## main.js 點用

```js
const dim = createKrampusDimension({ mainCamera, controls, play, popup, announce, showLoading, isMobile, hubScene, hubView, hubPortal, goHome });
dim.enter({ lab })      // 開始入場動畫（喺 Hub scene 飛入漩渦）；lab: true = 一定去 Lab（唔理做完未）
dim.update(dt, time, { paused })
dim.busy                // 入面或者播緊動畫 → main.js 唔郁 Hub 玩家、唔俾騎寵物
dim.showing             // 要畫 dim.renderScene / dim.view（入場動畫頭段 renderScene = Hub scene）
dim.active, dim.where   // 'lab' | 'village' | 'off'
dim.village()           // 當做咗 Lab，直接去村（控制面板）
dim.lab()               // 再跑一次 Lab
dim.leave()             // 出場動畫 → goHome()；dim.leaveNow() = 冇動畫
dim.reset()             // 清 state.krampusDim
dim.debug               // window.game.dim（DEV）：enter/leave/village/lab/tp(z, x)/win()/god/R/W/fps
```
Hub 傳送門：`createKrampusPortal({ ..., isOpen: () => isKrampusDimOpen(state), onEnter })`（開咗就收埋鐵鏈同鎖）。
控制面板：🎉 Events →「😈 Krampus' Dimension」（`adminExtras.krampusDim`）。
音樂：`musicFor` → Lab = `boss`，村 = `tundra`。
喺入面 `body.in-bunker` + `body.in-dim`（收埋 Hub HUD；Hub 嘅 popup／announce 唔出）。

## 存檔

- `state.krampusDimEarly`：提早開傳送門
- `state.krampusDim = { labDone, runs, bestTime（秒）, phewSeen, visits }`（`dimSave()` 補預設）

## lab.js

```js
const lab = buildLab(scene, fx)
lab.update(dt, time, p) → { hit: 'hammer'|'door'|'laser'|'icicle'|'fan'|'steam'|null, events: ['swing'|'door'|'laser'|'steam'|'icicle'|'exit'] }
lab.boxes, lab.dynBoxes(), lab.pitAt(x, z), lab.conveyorAt(x, z), lab.blockZ(zFrom, zTo)
lab.flags[i].reach(), lab.exit.set(open), lab.nearMiss, lab.reset()
```
障礙物佈局喺 `lab.js` 頂 `LAYOUT` / `PITS` / `CONVEYORS`（z 座標），檢查點喺 `shape.js CHECKPOINTS`。

## chasers.js

```js
const ch = createChasers(scene, lab)
ch.start(z, delay)     // 喺檢查點 z 後面排好，等 delay 秒先追
ch.update(dt, time, { x, y, z }, play) → 'caught' | null
ch.nearest, ch.atWard, ch.hide(), ch.list
```

## village.js

```js
const v = buildVillage(scene)
v.boxes, v.npcs（id, name, x, z, lines）, v.spots（火車站、Wilderness 閘）, v.portal, v.portalLocal(x, z), v.wardMat, v.update(dt, time, pos)
```

---

## 🤿 第 2 階段：同 Rud 潛水（`dive/`）—— v3：3D + 大海 + Parkour + 更多 Gear（2026-12-10）

小朋友（GitHub #38）：「make it 3d the swimming and make it biggr with parkcore to dodge and better geres」（之前 v1 = 3D 第一身 → v2 = 2D 側面 → **v3 = 3D 第三身**）

流程：村碼頭頭 🤿 Rud（`dive/rud.js`，會郁）撳 E → 對白（第一次講解；潛咗 `DIVE_HINT_AFTER` 次之後講秘密；搵到鑰匙之後「shh!」）→ 🛒 **Rud's Dive Shop**（`dive/diveShop.js`）→ 🌊 START DIVE（或者 🪢 揀去過嘅地帶；碼頭尾 `DIVE_SPOT` 撳 E = 由洞口）
→ 跳落冰洞動畫（`anim.kind = 'dive'`，`anim.zone`）→ `S.where = 'dive'` → 水底 **3D 第三身**（`dive/ocean.js` 喺 `OCEAN` x +1000，本地 (0,0,0) = 洞口，向 −z 游 = 越去越深，6 個地帶）
→ 游返入洞口／⬆ Surface 掣／R／冇晒 air → `anim.kind = 'surface'` → 企返碼頭尾（`PIER_BACK`）+ 今次潛水總結。

| 檔 | 做咩 |
|---|---|
| `dive/ocean.js` | 3D 海：`KEYS` 表（z → 海底／天花／半闊，smoothstep）→ `floorY(x,z)`、`ceilY(x,z)`（兩邊升起做牆）；`ZONE_Z`（6 個地帶 z 範圍）、`ZONE_START`（🪢 Rud 條繩起點）、`zoneIdAt(z)`、`BOUNDS`。每個地帶一個 Group（`o.cull(camZ, far)` 開關）+ 自己嘅 Builder 合併 + 海草 InstancedMesh。靜態撞牆 `o.solids`（box／sph／cyl，10 米 z 格仔；`pushOut(v, r)`、`hits(x,y,z,r)`）。地帶美術：🫧 拐杖糖珊瑚 + 冰柱；🍬 粉紅珊瑚、聖誕樹、薑餅屋、2 道有窿糖果閘（`wallWithHoles`）；🌿 海草牆迷宮（DFS 生成，`o.maze.path` 正路有 🏮、死路有 🎁）；⚓ 3 隻沉船（船艙有 🎁）+ 冰刀輪閘（`o.wreckGate`）；❄️ 窄深坑 + 冰隧道牆（`o.tunnel`）；🌑 發光菇、巨型冰柱、盡頭石牆 🔴 裂縫 → 🛷 秘密洞（`o.cave`、`o.key`）。另外：水底天（跟鏡頭）、光柱、魚群、🎁、🍭、🫧 氣泡泉 `o.vents`、泡泡 + 海雪 + 呼吸泡（1 個 Points） |
| `dive/obstacles.js` | 🗑️ 2026-12-10 刪咗（Issue #38 12:04「first dont add obstacles」：海底冇障礙物、冇 Dash） |
| `dive/diver.js` | 3D 潛水員（第三身睇住）：`setGear({ suit, tank, fins, net, light })` 每級換樣（頭盔 6 款、氧氣樽 5 款、蛙鞋 5 款、網圈色 + 大細、燈 5 款）、游水／Dash／捉／受傷閃紅動畫 |
| `dive/dive.js` | 3D 游水（滑鼠／手機拖 = 望；WASD／搖桿 = 向住望嘅方向游；Space／⬆ 上；Shift／C／⬇ 落；Q／💨 = Dash，衝緊唔會中）、第三身鏡頭 `camera(view, dt)`（撞牆會拉近）、air（Suit + Tank）、撞到 = 彈開 + 冇 `DIVE_HIT_AIR` 秒 air（Tank armor 減少）、新地帶大字卡 + 記低 `zones`、野生寵物（3D，pool 重用）、🥅 捉寵物小遊戲（瞄準：望住 + 網嘅距離）、🎁／🍭／🌟、🗝️ 鑰匙 → 🪨 逃走倒數（`DIVE_ESCAPE_TIME`）、HUD（目標圈、Dash 圈、冇 air 箭咀、受傷紅邊、逃走倒數）、`diveSave()`、`diveBoost()`、`suitOf/tankOf/finsOf/netOf/lightOf/gearOf` |
| `dive/diveShop.js` | Dive Shop：5 個分頁（Suits／Tanks／Fins／Nets／Lights，順序買）+ 右邊 3D 轉盤試着（`bunkerHunt/shopPreview.js`，item 有 `build()` 就用自己嘅模型）+ 🪢 起點揀地帶 + 統計 + 🗝️ |
| `dive/dive.css` | 水底 HUD + Dive Shop（冰藍磨砂玻璃） |
| `dive/divePets.js` | 12 隻潛水寵物模型 `DIVE_MODELS` |
| `../data/dive.js` | **小朋友改數字**：`DIVE_SUITS`、`DIVE_TANKS`、`DIVE_FINS`、`DIVE_NETS`、`DIVE_LIGHTS`、`DIVE_ZONES`（名 + 字）、`DIVE_SPAWNS`、`DIVE_CATCH`、air／障礙物（`DIVE_HIT_*`、`DIVE_DASH_TIME`、`DIVE_CURRENT_PUSH`、`DIVE_GEYSER_LAUNCH`、`DIVE_RING_*`、`DIVE_TUNNEL_SPEED`、`DIVE_ESCAPE_*`）、🍭 數值、`DIVE_KEY_FUSION`（= ULTIMATE_PET） |

```js
const dv = createDive({ scene, view, mainCamera, play, banner, toast, hudRoot, isMobile, renderer, compileTarget, lights: { hemi, sun, playerLight, fountainLight, portalLight } })
dv.warm()            // 起海底 + compileAsync（同 Rud 傾偈時叫）
dv.start(zoneId?) / dv.stop()   // zoneId 要喺 state.krampusDim.zones 入面，唔係就由洞口
dv.update(dt, time, { fwd, side, up, down, dash, lock, surface }, pressed) → null | 'surface' | 'air'   // pressed 有 KeyQ = Dash、KeyE = 網
dv.camera(view, dt)  // diveFrame 每格叫：第三身（方向 = mainCamera，fov 70，Dash 時 +10）
dv.prompt, dv.locked（捉緊）, dv.zone, dv.depth, dv.summary（{ pets: [emoji], canes, key, depth, rings, hits, zone }）, dv.worldPos(v)
```
- 鍵：Q 平時唔係 Dimension 嘅鍵（主遊戲 Q = 控制面板），淨係 `S.where === 'dive'` 先攔（`isGameKey`）。
- 燈：**唔加新燈**。`playerLight` = 🔦 Dive Light（顏色／距離跟 `DIVE_LIGHTS`，越深越光）、`fountainLight` = 秘密洞紅光（近 Abyss 盡頭）或者最近嘅氣泡泉（青）、`portalLight` = 洞口光柱或者崩緊嘅隧道（紅閃）；`stop()` 還原。霧：越深越近，`DIVE_LIGHTS.see` 令深海睇得遠啲；地帶按霧距離開關。
- 寵物：`state.pets.push({ name, biome: 10, kg, rarity, onPlot: false })` → `state.js markNewPets()` 自動標 `needsMachine`；新物種俾 `INDEX_NEW_SPECIES_REWARD[10]`。
- 🐟 `firstFisch` 未 true 之前：野生淨係出 Fisch。🐉 Abyssal Icejaw 淨係 The Abyss（`zoneIdAt(z) === 'abyss'`）、最多 1 隻、貼近海底。
- 💗 **Icey Heart hook**：`state.krampusDim.diveBoost`（最多 `DIVE_BOOST_MAX`）→ 寵物運氣 × 同 🍭 ×（禮物、拐杖糖、金環、鑰匙、逃走獎）。
- 🗝️ `state.krampusDim.secretKey = true` → 3 秒後 🪨 地震（`DIVE_ESCAPE_TIME` 秒）：由裂縫游返出去 = `escaped = true` + `DIVE_ESCAPE_CANES`；夠鐘未出 = 冇 25% air（唔會輸）。開 Gunner 屋後面地窖門 → 秘密 Fusion 房（見下面「🗝️ Gunner 屋秘密 Fusion 房」；`DIVE_KEY_FUSION = ULTIMATE_PET`）。

存檔（`state.krampusDim` 加多）：`suit, net, tank, fins, light, zones, rings, escaped, dives, caught, firstFisch, secretKey, rudMet, hintSeen, keyTalked, bestDepth, diveBoost, diveCaught`（舊存檔 `suit`／`net` 照用；新 Gear 由 0 開始）。

控制面板「😈 Krampus' Dimension」：🌊 Start a dive、🍭 +1,000 Candy Canes、🗝️ Give the key、🔄 Reset dive progress（`dim.dive()`／`dim.giveKey()`／`dim.resetDive()`）。
音樂：`musicFor` → 潛水 = `ocean`。

測試（console，DEV）：`game.dim.dive()`（或者 `dive('abyss')`）、`game.dim.surface()`、`game.dim.rud()`、`game.dim.shop()`、
`dv.zone('kelp')`、`dv.tp(100)`、`dv.swim(x, y, z)`、`dv.obstacle('anchor', 0)`（去第 n 個障礙物前面：ring／floe／current／geyser／jelly／bomb／anchor／wheel／icicle／tunnel）、`dv.advance(2)`（快轉秒數）、
`dv.cave()`／`dv.inCave()`、`dv.escape()`、`dv.spawn('Aurora Manta')`、`dv.catchNow()`、`dv.win()`、`dv.key()`、`dv.air(5)`、`dv.dash()`、`dv.gear({ suit: 5, tank: 4, fins: 4, net: 5, light: 4 })`、`dv.state`、`game.dim.giveKey()`、`game.dim.resetDive()`。

---|---|
| `dive/ocean.js` | 2D 海底：輪廓 `floorY(x)`（`PTS` 表：Shallows x -60→30、Reef →100、Trench →150、Abyss →200）、實心石 `rects`、地形切面（z +4.5）+ 後面山坡、背景水色 shader + 2 層遠山剪影（parallax）、厚冰面 + 洞口 + 碼頭、光柱、石、珊瑚、沉船、聖誕樹、海草（中間層 + 前景）、水母、🐠 魚群、🎁、🍭、🫧 氣泡泉、Trench 石柱、🛷🗝️ 秘密洞（盡頭大石 + 紅光裂縫，入面黑幕入咗先淡出）、泡泡 + 海雪 + 呼吸泡（1 個 Points） |
| `dive/diver.js` | 2D 潛水員模型（套裝色跟 suit、拎 🥅 網、手腳游水動畫、轉身） |
| `dive/dive.js` | 2D 游水（WASD／方向鍵／手機搖桿 = 上下左右）、側面鏡頭 `camera(view, dt)`（跟住 + 望前少少，捉緊拉近）、air、深度、新地帶大字卡、野生寵物（pool 重用模型，側面游）、🥅 捉寵物小遊戲、俾寵物、禮物／拐杖糖、鑰匙、水底 HUD（目標圈、冇 air 箭咀）、`diveSave()`、`diveBoost()` |
| `dive/diveShop.js` | Dive Shop 面板（Suits／Nets 順序買、統計、🗝️、START DIVE） |
| `dive/dive.css` | 水底 HUD + Dive Shop（冰藍磨砂玻璃） |
| `dive/divePets.js` | 12 隻潛水寵物模型 `DIVE_MODELS` |
| `../data/dive.js` | **小朋友改數字**：`DIVE_SUITS`、`DIVE_NETS`、`DIVE_ZONES`、`DIVE_SPAWNS`、`DIVE_CATCH`、air／🍭 數值、`DIVE_KEY_FUSION`（= ULTIMATE_PET） |

```js
const dv = createDive({ scene, view, mainCamera, play, banner, toast, hudRoot, isMobile, renderer, compileTarget, lights: { hemi, sun, playerLight, fountainLight, portalLight } })
dv.warm()            // 起海底 + compileAsync（同 Rud 傾偈時叫）
dv.start() / dv.stop()
dv.update(dt, time, { fwd, side, up, down, lock, surface }, pressed) → null | 'surface' | 'air'   // 2D：上 = fwd + up − down，左右 = side
dv.camera(view, dt)  // diveFrame 每格叫：側面鏡頭（fov 50）
dv.prompt, dv.locked（捉緊）, dv.zone, dv.depth, dv.summary（{ pets: [emoji], canes, key, depth }）, dv.worldPos(v)
```
- 燈：**唔加新燈**（加燈 = 全部物料重新編譯）。潛水時借 `playerLight`（頭燈，越深越光）、`fountainLight`（秘密洞紅光）、`portalLight`（洞口光柱），`stop()` 還原顏色／距離。
- 寵物：`state.pets.push({ name, biome: 10, kg, rarity, onPlot: false })` → `state.js markNewPets()` 自動標 `needsMachine`（要先入 Happy Machine）；新物種俾 `INDEX_NEW_SPECIES_REWARD[10]`。
- 🐟 `firstFisch` 未 true 之前：野生淨係出 Fisch（Rud 話第一隻一定係 Fisch）。🐉 Abyssal Icejaw 淨係 The Abyss（深過 80 米）、最多 1 隻。
- 💗 **Icey Heart hook**（第 3 階段 Gunner 嘅店）：設 `state.krampusDim.diveBoost`（例如 1.5，最多 `DIVE_BOOST_MAX`）→ 寵物運氣 × 同 🍭 ×。`diveBoost()` 喺 `dive.js` export。
- 🗝️ `state.krampusDim.secretKey = true`。開 Gunner 屋秘密 Fusion 房（`DIVE_KEY_FUSION = ULTIMATE_PET`）。

存檔（`state.krampusDim` 加多）：`suit, net, dives, caught, firstFisch, secretKey, rudMet, hintSeen, keyTalked, bestDepth, diveBoost, diveCaught`。

控制面板「😈 Krampus' Dimension」：🌊 Start a dive、🍭 +1,000 Candy Canes、🗝️ Give the key、🔄 Reset dive progress（`dim.dive()`／`dim.giveKey()`／`dim.resetDive()`）。
音樂：`musicFor` → 潛水 = `ocean`。

測試（console，DEV）：`game.dim.dive()`、`game.dim.surface()`、`game.dim.rud()`（企喺 Rud 前面）、`game.dim.shop()`、
`game.dim.dv.tp(100)`（去 100 米深）、`dv.swim(x, y)`、`dv.cave()`／`dv.inCave()`（秘密洞外／入面）、`dv.spawn('Aurora Manta')`、`dv.catchNow()`、`dv.win()`（捉緊即刻贏）、`dv.key()`、`dv.air(5)`、`game.dim.giveKey()`、`game.dim.resetDive()`。

---

## 💥 第 3a 階段：同 Gunner 搵 Bunker（`bunkerHunt/`）

流程：村 💥 Gunner（佢屋側邊）撳 E → 第一次：🎬 故事短片（`bunkerHunt/gunnerScene.js`，可以 ⏭ Skip；全息 😈 Krampus + 🧪 Dr Toxin + Bunker 地圖）→ 送 📡 Signal Detector + 🪏 Shovel
→ 村月台（`STATION`）撳 E → 🚂 坐 Holly Train（`S.where = 'train'`，`bunkerHunt/ride.js`：三條路軌，A/D 轉線、SPACE 跳、S/C 踎；撞到 = 震 + 慢，唔會輸）
→ 🌲 Bunker Grounds（`'grounds'`，`bunkerHunt/grounds.js`，640 × 640 米雪林）：工具欄 1 = 📡、2 = 🪏（F 轉；一次淨係拎一樣）拎 📡 → ??% → 100% = 發光鏟 + 光柱 → 撳 E／左撳掘 `DIG_HITS` 下 → hatch → E 入去
→ 💥 Bunker 入面（`'bunker'`，`bunkerHunt/bunkerMap.js` 起、出返嚟就 dispose）：🪏 打爛 📦🛢️🎁🖥️🔒 = ⚡ Cores + 💾 Chips；👑 Boss（`bunkerHunt/fighters.js`）死 = 🎯 +1 Bounty + 💳 卡
→ 🧭 箭咀 → 讀卡機（E）→ 寶庫門開 → 💰 大獎 → 🪏 打爛 💻 秘密面板 → ⚠️ 自爆倒數 → 🪜 梯（E）→ 出返森林 → 💥 爆炸 → 火山口（等下一輪先返嚟）
→ 森林月台撳 E → 🚂 短啲嘅火車返村。每 30 分鐘（真鐘）20 個 Bunker 換晒位置（`huntEpoch`）。

| 檔 | 做咩 |
|---|---|
| `bunkerHunt/hunt.js` | 主控：存檔 `huntSave()`、每輪 Bunker 位置、火車／森林／Bunker 每格、📡、🪏、戰利品、Boss 事件、卡／寶庫／面板／自爆、爆炸、HUD、飛埋嚟嘅 ⚡💾、彈出字 |
| `bunkerHunt/grounds.js` | 森林：高度表（`groundAt` 同畫出嚟嘅三角形一樣；山脊、`PONDS` 結冰湖、`TRAILS` 雪路）、5×5 塊地形（flat shading，每塊三角形自己顏色：雪／藍影／石崖／松針／冰邊／雪路）、4 款樹 + 石 InstancedMesh（每塊地）、雪叢／木／樹樁／大石／發光蘑菇／冰晶、結冰小溪 + 湖（冰紋理）、廢墟、🧪 Dr Toxin 營地、😈 Krampus 營地、舊木屋、月台（燈、櫈、雪人）+ 火車、警告牌、hatch／火山口／發光鏟／爆炸 |
| `bunkerHunt/groundsArt.js` | 森林零件：`treeGeos()`（pine／spruce／fir／dead）、`propGeos()`、`iceTexture()`、`buildToxinCamp`／`buildKrampusCamp` |
| `bunkerHunt/ride.js` | 火車小遊戲（借 `winterModels.js` 嘅 `buildHollyTrain`／`buildTrainObstacle`／`buildTrainScenery`，冇改 Hub 個 Holly Train） |
| `bunkerHunt/bunkerMap.js` | Bunker 入面：一格格 20 米房（入口、房、走廊、Boss 房、寶物房、寶庫），10 個主題 `THEMES`（牆／地紋理、油漆帶、水管色、海報）、`roomDetails`（水管、抽氣口、牆燈、海報、黃線、滅火筒）、戰利品 InstancedMesh、寶庫門 + 讀卡機、💻 面板、💰 大獎、BFS 路（箭咀） |
| `bunkerHunt/bunkerArt.js` | Bunker 紋理（`bh_conc`／`bh_steel`／`bh_tile`／`bh_grate`／`bh_poster` atlas，加入 kit.js `mats()`）+ `tbox`（世界 UV）、`poster`、`pipes`、`vent`、`wallLamp`、`extinguisher` |
| `bunkerHunt/fighters.js` | Boss（swing／slam 紅圈／throw 冰球／一半血大叫 + 衝擊波 + 叫小冰怪）+ 小冰怪；模型 `src/bunker/monsterModels.js`（唔改）+ `bossKit.js` |
| `bunkerHunt/bossKit.js` | `dressBoss`（皇冠、角、發光眼、胸口核心、肩甲、腰帶、背脊冰晶、手上冰球）、`poseFighter`（唞氣、踩地 + 塵、出招預備／衝前、被打中後仰、大叫、瞓緊、死 = 退後 → 跪低 → 白熱 → 碎）、`createDebris`（碎冰 InstancedMesh） |
| `bunkerHunt/tools.js` | 第一身 📡（canvas 螢幕 ??%）+ 🪏（隻手揸住、鏟頭向前向下；揮 = 舉起 → 劈落 → 收；掘 = 插落 → 撬起有泥 → 甩）；`equip('detector'|'shovel'|null)` 一次一樣，換嘢有收埋／拎出動畫；鏡頭轉有 sway |
| `bunkerHunt/gunnerScene.js` | 🎬 Gunner 短片 |
| `bunkerHunt/hunt.css` | HUD |
| `../data/bunkerHunt.js` | **小朋友改數字**：Bunker 數目、重設分鐘、📡 距離、掘幾下、血、鏟、戰利品、Boss、寶庫、自爆秒數、火車、20 款 `BUNKER_TYPES`、`THEME_MINIONS` |

地方（`shape.js`）：`GROUNDS`（x +3000）、`RIDE`（x −3000）、`BUNKER_AT`（x +6000）、`VILLAGE_TRAIN`、`STATION_BACK`。
`src/bunker/fps.js` 加咗 `opts.groundAt(x, z)`（有起伏嘅地；落斜貼地）；`fx.js` 嘅 `burst` 加咗 `floor`（山上嘅粒子）。
燈：唔加新燈。Bunker 入面借 `playerLight`（頭燈）、`fountainLight`（Boss 房／自爆紅閃）、`portalLight`（寶庫），出返嚟還原。

```js
const hunt = createBunkerHunt({ scene, view, mainCamera, controls, play, hudRoot, isMobile, renderer, compileTarget, fps, face, fx, snow, sky, lights, gunner,
  banner, toast, fade(fn, label), setWhere(w), setPlace(t), backToVillage(), locked })
hunt.board('grounds' | 'village'), hunt.update(dt, time, input, pressed, keys), hunt.prompt（{ html, action, dig }）
hunt.cutscene(onDone), hunt.cine, hunt.cineUpdate(dt, time, pressed), hunt.stop(), hunt.goGrounds(), hunt.nearest(), hunt.resetNow()
```
dimension.js：`S.anim.kind = 'fade'`（黑幕轉場）、`huntFrame()`／`cineFrame()`、`dim.hunt`（控制面板：`gear() loot() bounty() go() nearest() reset() stats()`）。
🛒 **Gunner's Shop**（Part 3b）：同 Gunner 傾完偈開 `bunkerHunt/gunnerShopUI.js`（`dim.openGunnerShop`，可以換；樣 `gunnerShop.css`）。左邊 ✨ 大 3D 轉盤 `bunkerHunt/shopPreview.js`（hover／揀一樣嘢 = 見到佢郁：Ranger 皮膚、地塊、Boss 皮膚、#102 蛋、Gear、⚡💾💗🍭；撳 🎯 Bounty 條 = 3 隻 Experiment 輪住出；**借遊戲個 renderer 畫落 render target 再讀返 pixel**，唔開新 WebGL context；閂舖 dispose）。貨品／價錢／`buy()` 喺 `src/data/gunnerShop.js`；圖示 `rewardModels.js gunnerIconUrl` + `gearArt.js gearIconUrl`；買 Ranger 皮膚即刻着（`ctx.equipRanger`）、地塊皮膚 `equipPlotSkin`。
Bunker 執到嘅 ⚡／💾 乘 `coreMult(state)`／`chipMult(state)`；打贏 Boss 用 `addBountyPoints(state, BOUNTY_PER_BOSS)`（100 分自動送 Experiment）；`huntSave()` 會叫 `gunnerSave(state)`。
音樂（`main.js musicFor`）：🚂 = `christmas`、🌲 = `forest`、Bunker 入面 = `boss`。

存檔（`state.krampusDim` 加多）：`gunnerMet, detector, shovel, cores, chips, bounty, huntEpoch, huntSalt, raided, dug, bunkersRaided, bossesBeaten, rides, perfectRides`。
每個 Bunker 入面做到邊（打爛咗邊啲、Boss、卡、寶庫）淨係記喺記憶體（重設或者重新載入就清）。

控制面板「😈 Krampus' Dimension」：📡 Give detector + shovel、⚡💾 +500、🎯 +10 Bounty、🌲 Go to the Bunker Grounds、📍 Teleport to the nearest bunker、🔄 Reset the bunkers now。

測試（console，DEV）：`game.dim.gunner()`（企喺 Gunner 前面）、`game.dim.huntGo()`、`game.dim.train()`，
`game.dim.h.finishRide()`、`h.found()`（去最近 Bunker + 100%）、`h.dig()`、`h.enter()`、`h.tpBoss()`、`h.killBoss()`、`h.card()`、`h.reader()`、`h.vault()`、`h.panel()`、`h.smash()`、`h.ladder()`、`h.escape()`、`h.hp(5)`、`h.resetNow()`。

---

## 🌲 第 4 階段：THE WILDERNESS（`wilderness/`）

流程：村尾 🌲 Wilderness 閘（兩扇木門行近自己打開）→ 行入去（或者撳 E）→ ⬛ 黑幕 → 🎬 入場動畫（鏡頭自己行入黑森林、濃霧散開、狼嚎、大字「🌲 THE WILDERNESS」；第一次 7.5 秒、之後 4.2 秒，E／左撳／Space 跳過）
→ `S.where = 'wild'`（`wildFrame` 叫 `wild.update`）→ 🏕️ Mr Survivo 營地（第一次傾偈：講解 + 送 🏏 Candy Cane Bat，冇鏟就再送 🪏）
→ 👾 打冰怪（1 🪏 / 2 🏏 / 3 🔨，左撳／F 揮）→ 每隻跌一樣：⚡ / 💾 / 🍭 / 🌸 / 稀有 🔥 Fire Summoner Ore
→ 🗿 中間召喚圈：祭壇放 5 粒 = 輪盤揀隨機 Boss（😈 Krampus 最常見）；或者企喺某個雕像前面 = 指定嗰隻（貴少少）
→ ⚡ 閃電 + 地裂 + 大字 → Boss 由地底升起 + 🌌 極光牆（出唔到）→ 打贏 = 💥 大爆炸 + 🏆 大獎卡 + 🔥 Fire Ore（Gear）+ 煙花
→ 營地南邊 ⬅ 木拱門行入去 = 返村（`WILD_BACK`）。暈低 = 返營地（嘢照留；打緊 Boss = Boss 返入雕像 + 退返礦石）。

| 檔 | 做咩 |
|---|---|
| `wilderness/wilderness.js` | 主控：存檔 `wildSave()`、入場動畫、HUD、第一身武器（鏟／棒／鎚 + 揮動畫 + 打中停一停）、出怪（最多 14 隻，手機 9）、跌嘢 + 飛埋嚟、血／暈低、Mr Survivo、召喚（礦石飛、輪盤、閃電、地裂）、Boss 大獎、燈／霧 |
| `wilderness/wildMap.js` | 600 × 600 米冰原：高度表 + 5 × 5 塊地形、石崖（雪頂 + 藍冰面 + 冰柱）、發光冰水晶、8 個結冰湖、樹／石 InstancedMesh、入口黑森林、召喚圈（石地、符文圈 + 五角星、5 個 Boss 石像 + 放礦凹位、祭壇火盆、火炬石）、極光牆、營地（營火、帳篷、牌）、返村拱門、冷藍北極光天空 |
| `wilderness/wildFoes.js` | 冰怪 AI（閒逛 → ❗ → 追；melee 扇形 / leap 撲 / slam 震地 / throw 掟雪球，全部有紅色預警 + 身後紅光暈；預備縮低 → 撲前、落地壓扁）、打中（閃白、彈後、向後仰）、碎冰（InstancedMesh 220 舊）、Boss AI（swipe / slam / charge / volley / rain / rings / beam / summon / blink，一半血 😡 變身 `rage`；💫 短時間打太多 = `stagger`；出場位 `bossSpot()` 喺祭壇前面；輸咗零件一件件甩 → 爆；`F.light` = Boss 光）|
| `wilderness/wildModels.js` | 5 隻 Boss 模型 + 動畫（`buildWildBoss(kind)`）、雕像（`buildStatueGeo`）、🧔 Mr Survivo、🏏 棒、🪏 鏟、🔥 礦石；`mergeStatic` 每個關節 merge |
| `wilderness/wildBosses.js` | **Boss v2**（2026-12-10）：5 隻 Boss 模型 + 關節動畫（膝頭／手肘、會開嘅下巴、眉）。`animate(t, dt, A)`，A = `{ move, atk, k, rage 0..1, hurt, run, beam, warn, shot }`；atk 多咗 `rise`／`rage`（變身）／`stagger`／`die`。招式三拍：`k` 0–0.55 預備 → 0.55–0.65 出手 → 收招（`beats()`）。`muzzle` = 掟嘢位。Krampus 嘅 Wilderness 加件（鐵手甲、背後光環、下巴、地下符文圈）只喺呢度加，唔改 `krampusModel.js` |
| `wilderness/wildBlocky.js` | 🧱 **Boss v3**（2026-12-12「detailed like the mega digger」）：`blockify`（圓嘢 → 方塊版：樓梯錐、方塊寶石、八角柱、5 層方塊波；大細／關節唔變）、`skin`（普通物料 clone 加像素紋理：刮花鐵、毛、雪、冰、石、織紋、布）、`vox`／`voxCrack`、`plateMat` 字牌、`addSmoke` 方塊煙、`withExtra`。Snowman 全部重砌（方塊雪球）；Toxin 加方塊玻璃罩、TX-02 牌、警告斜紋、煙囪綠煙；Titan 石磚紋理 + 背脊松樹；Aurora 銀邊／徽章；Krampus 樣唔變淨係加紋理。`mergeStatic` 有 map 就留 uv。Bunker Boss（`bunkerHunt/bossKit.js` `dressBoss`）都用呢度：Boss 物料 clone 加紋理（Snowy Bunker 嗰份唔郁）、加裝全部方塊 + 鉚釘 + 兩層肩甲 + 護腕 + 膝甲，最後每個關節焊埋 |
| `wilderness/wildKit.js` | 共用：形狀、物料 cache（`sm`／`gm`／`ownGlow`／`setGlow`）、`bx`／`pv`／`rod`／`crack`、`mergeStatic`、動畫曲線（`beats`、`roarCurve`）|
| `wilderness/wild.css` | HUD（武器欄、目標、大字卡、大獎卡、手機掣）；血條／Boss 條／彈出字用返 `bunkerHunt/hunt.css` 嘅 `.kdh-*` |
| `../data/wilderness.js` | **小朋友改數字**：地圖大細、血、武器、冰怪表、跌嘢機會、召喚價錢、Boss 血／大獎／寵物機會 |

```js
const wild = createWilderness({ scene, view, mainCamera, controls, play, hudRoot, isMobile, renderer, compileTarget, fps, face, fx, snow, sky, lights,
  banner, toast, fade, setWhere, setPlace, backToVillage, talk(npc, lines, onDone), talking, locked, god })
wild.enter()、wild.goNow()（冇動畫）、wild.update(dt, time, input, pressed, keys)、wild.prompt、wild.npc、wild.cine、wild.fighting、wild.bossKind、wild.stop()
```
- 地方（`shape.js`）：`WILD`（x −6000, z −3000；本地 (0,0) = 召喚圈）、`WILD_ENTRY`、`WILD_GATE`、`WILD_SURVIVO`、`WILD_BACK`。
- 燈：唔加新燈。`fountainLight` = 祭壇火（橙）、`portalLight` = 營火、`playerLight` = Boss 自己顏色光；`stop()` 還原。天空：自己一個（Krampus 天空收埋）。
- 武器：🪏 = `state.krampusDim.shovel`（Gunner 送 / Mr Survivo 後備）、🏏 = `bat`、🔨 = `state.gears` 有 `plasmaHammer`（Gunner's Shop 買）。
  - 2026-12-10（Issue #38 12:32）：🔨 鎚放大（`hammerInner` ×0.85，以前 ×0.5）、`WILD_WEAPONS.hammer` 傷害 110 + 震地圈 8 米；怪多咗：`WILD_MAX_MONSTERS` 24（手機 `WILD_MAX_MONSTERS_PHONE` 14，以前 9）、`WILD_RESPAWN` 1.2 秒、`WILD_SPAWN_NEAR` 26–75 米。
  - 🏏🧤 2026-12-12（Issue #38「more gears that fight or hit you can use it in krampus' dimenoions」）：Sacrifice Anvil 嘅 `frostBat`／`runeBat`／`frostGlove`（`state.gears` 有先出）= 武器欄 4 5 6（數值 `WILD_WEAPONS` 同鎚放埋一齊：`stun` 秒、`freeze` 結冰（`ICE_MAT`）、`fling`、`arc`、`poise` = Boss 企唔穩快幾多倍）。模型 `hitGearModels.js`（`buildHitGearModel`，Wilderness + Bunker 共用）。💥 Bunker Hunt 入面都得：工具欄 2 = 🪏、3 = 🔨、4–6 = 🏏🏏🧤（`tools.addGear`、`F.swing(..., w)`），揀咗記住 `R.bunkerGear`（下個 Bunker 都係佢）。測試：`game.dim.w.hitGears()` 俾晒 3 樣。
  - 🔨 喺 Hub 遊戲（main.js `plasmaSmash`）：快捷欄揀 Plasma Hammer，生態區行近野生動物撳 E／click → `createPlasmaFling` 拋物線飛返 Hub，落地 = `deliver()` 救援成功（`rescueDone()` 同抱返 Hub 共用）。
- 跌嘢：⚡／💾 乘 `coreMult`／`chipMult`；🍭 `addCanes`；🌸 `addPetals`（今季滿咗 → 換 🍭 ×12）；🔥 `fireOre`。
- Boss 大獎：⚡💾🍭🌸 一大袋 + 🔥 Fire Ore Gear（`gears.js` `fireOre`，**用途等小朋友講，TODO**）+ 機會 👑 Royal Chest / 🧪 #102 蛋 / 💥 Eternal Bounty Experiment（`grantBountyReward`）。
- 音樂：`main.js musicFor` → Wilderness = `arctic`、打 Boss = `boss`（`dim.wildBoss`）。

存檔（`state.krampusDim` 加多）：`survivoMet, bat, fireOre, wildVisits, wildKills, oreFound, bossesSummoned, bossWins: { krampus, … }, wildWeapon`。

控制面板「😈 Krampus' Dimension」：🌲 Go to The Wilderness、🔥 +20 ore、🏏 Bat + Shovel、🔨 Plasma Hammer、召喚 5 隻 Boss（`dim.wild.*`）。

測試（console，DEV）：`game.dim.wildGo()`（有動畫）、`game.dim.wildNow()`、`game.dim.w.survivo()`、`w.center()`、`w.ore(20)`、`w.summon('krampus'|'snowman'|'toxin'|'titan'|'aurora')`、`w.altar()`、
`w.hurtBoss(0.55)`、`w.killBoss()`、`w.bossMove('beam')`、`w.spawn('snowWolf', 8)`、`w.killAll()`、`w.hp(5)`、`w.weapon('hammer')`、`w.hammer()`、`w.intro()`。
`w.adv(秒)` = 唔使等畫面直接推遊戲時間（headless 測試好用）、`w.talk()`／`w.met()`（Mr Survivo）、`game.dim.enterNow()` + `game.dim.W.wild.goNow()` = 冇動畫即刻入。

---

## 🗝️ Gunner 屋秘密 Fusion 房（Issue #38，2026-12-10）

流程：村 Gunner 屋後面地窖門（`SECRET_DOOR_USE` 撳 E）→ 冇 `state.krampusDim.secretKey` = 鎖住 + 提示；有 = `anim.kind = 'vault'`（轉頭、門開、霜爆、黑幕）→ `S.where = 'vault'`（主 frame 同村一樣行路；`vaultInteraction()`）→ 祭壇 E = Fusion 面板 → 動畫 → 樓梯底 E = `startFade` 返 `SECRET_DOOR_BACK`。

| 檔 | 做咩 |
|---|---|
| `fuseVault.js` | 美術：地窖門（兩扇會開、匙孔光）+ 秘密房（`FUSE_VAULT`）+ 石座全息投影 + 祭壇；撞牆箱加入 `W.near` |
| `secretFusion.js` / `.css` | 面板（3 欄揀寵物、問兩次）、`fuse()`、Fusion 動畫（`sf.cine` = `{ p, l, fov }`，dimension.js 擺 view）|
| `../yuleLeviathanRex.js` | ULTIMATE 寵物模型（`ULTIMATE_MODELS`，animalModels.js 用）|
| `../data/fusion.js` | `ULTIMATE_PET`（名）、`ULTIMATE_MONEY`、`ULTIMATE_RECIPE` |

```js
const fv = buildFuseVault(scene)   // fv.boxes, fv.setDoor(k), fv.update(dt, time, { pos, cam, hasKey, owned, inVault }), fv.pedTop(i), fv.altarTop, fv.pedestal(i, k), fv.charge(k), fv.holo(i, on), fv.local(x, z)
const sf = createSecretFusion({ root, play, vault, scene, hub, banner, toast, onClose })  // sf.open/close/isOpen, sf.cine, sf.cineT, sf.cineUpdate(dt, time, pressed), sf.owned(), sf.skip(), sf.debug
```
- 燈：唔加新燈。房入面 `fountainLight`（極光青）+ `portalLight`（祭壇金），霧近啲、冇雪冇天空；離開（任何方法）主 frame 自動還原（`W.lightHome`）。
- 存檔：`state.krampusDim.vaultVisits`、`ultimateFusions`。
- 控制面板：🧬 Go to the secret fusion room（`dim.vault.go()`）、🐉❄️🦣 Give the 3 fusion pets（`dim.vault.give()`）。
- 測試（DEV）：`game.dim.vault()`、`door()`、`give3(muts)`、`altar()`、`fusePanel()`、`sf.fuse()`、`sf.outcome()`、`skipFuse()`。

---

## 🗝️ Gunner 屋秘密 Fusion 房（Issue #38，2026-12-10）

小朋友：「THE SECRET FUSE ROOM IS IN GUNNERS HOUSE FUSING THE ABYSAL ICEJAW, THE GLACIERNORATH AND THE GRAND YULE MAMMOTH TO MAKE THE ULTIMATE INSANE BEST PET」

流程：村 💥 Gunner 屋後牆嘅地窖門（`SECRET_DOOR`，撳 E 嘅位 `SECRET_DOOR_USE`）→ 冇 🗝️ = toast 提示；有 = `S.anim.kind = 'vault'`（轉頭望門 → 門開 + 霜爆 → 黑幕）
→ `S.where = 'vault'`（秘密房，`FUSE_VAULT` 世界 x 400 z −1400；本地 (0,0) = 祭壇；用返村嘅 main frame：`fps` + 撞牆 `W.near` 已經包埋 `vault.boxes`）
→ 祭壇撳 E = 🧬 面板（`secretFusion.js`）→ 問兩次 → 🎬 動畫（`sf.cine` 有嘢 = 動畫擁有鏡頭：`animOwnsCam`、輸入 lock；E／撳一下 = 跳過）
→ 樓梯底（`VAULT_EXIT`）撳 E = 黑幕返村（`SECRET_DOOR_BACK`）。

| 檔 | 做咩 |
|---|---|
| `fuseVault.js` | 美術：地窖門（兩扇會開、金匙孔、發光樓梯）+ 秘密房（冰磚 + 鐵肋牆、符文圈、極光天花、冰晶柱、花環 + 彩燈、樓梯、3 個石座 + 全息投影 + 名牌、能量管、祭壇 + 冰晶星 + 金環 + 光柱） |
| `secretFusion.js` | 面板（`.kdf`）、`fuse()`（同 `src/fusionAltar.js` 一樣規則）、動畫（`#kdf-fx` 黑邊 + 字幕 + 閃光 + 大字）、`giveFusionPets()` |
| `secretFusion.css` | 面板 + 動畫字幕樣 |
| `../yuleLeviathanRex.js` | 🐲 ULTIMATE 寵物模型（`ULTIMATE_MODELS`，animalModels.js 登記）|
| `../data/fusion.js` | `ULTIMATE_PET`（名，改呢度）、`ULTIMATE_MONEY`、`ULTIMATE_RECIPE`；寵物資料喺 `FUSION_ALTAR_PETS` |

```js
const fv = buildFuseVault(scene)
fv.boxes, fv.setDoor(k), fv.update(dt, time, { pos, cam, hasKey, owned: [bool×3], inVault })
fv.pedTop(i), fv.altarTop, fv.star, fv.pedestal(i, k), fv.charge(k), fv.holo(i, on), fv.local(x, z), fv.toWorld(lx, lz)

const sf = createSecretFusion({ root, play, vault, scene, hub, banner, toast, onClose })
sf.open() / sf.close(silent) / sf.isOpen, sf.owned(), sf.cine（{ p, l, fov } 或 null）, sf.cineT, sf.cineUpdate(dt, time, pressed), sf.skip()
```
- 燈：唔加新燈。房入面借 `fountainLight`（極光青，房中間上面）+ `portalLight`（祭壇金）；`W.lightHome` 記低村嘅位／色／距離，離開（任何方法）由 `restoreVaultLights()` 還原。房入面收埋雪 + Krampus 天空。
- 寵物：`state.pets.push(...)` + `save()` → `markNewPets()` 標 `needsMachine`；用咗嘅寵物喺地塊 → `unequipPet(ctx.hub, p)`（main.js 傳 `hub`）。
- 存檔（`state.krampusDim` 加）：`vaultVisits, ultimateFusions`。
- 控制面板：🧬 Go to the secret fusion room（`dim.vault.go()`，順手俾鎖匙）、🐉❄️🦣 Give the 3 fusion pets（`dim.vault.give()`）。
- 測試（console，DEV）：`game.dim.vault()`、`game.dim.door()`（企喺地窖門前面）、`game.dim.give3(['fire', null, 'eclipse'])`、`game.dim.altar()`、`game.dim.fusePanel()`、`game.dim.sf.fuse()`（唔問直接溶 + 播片）、`game.dim.sf.outcome()`、`game.dim.skipFuse()`、`game.dim.W.sf.cineT`。

---

## 🛒 Issue #41：Village Trade（`trade/`，2026-12-19）

每個鐘 **:05–:20**（真實時間；Santa Parade :00/:30、Bunker 重設 :00/:30、Jolly Train :25–:50、Reaper :30、Rune Sky :50 都唔撞）商隊由東邊森林拖住雪橇行入村 → 攤位由地面升起 → :20 收檔行返出去。市集 = `shape.js MARKET`（以前 `FORGE_PLOT` 空地，Gunner 屋同月台中間；雪堆拆咗）。

| 檔 | 做咩 |
|---|---|
| `trade/trade.js` | 主控：起市集（地台、圍欄、燈、倒數牌、攤位、商人、雪橇、彩旗）、行入／行出動畫、HUD 倒數（`.kvt-pill`）、開檔大字、撳 E、🗿 Golem 跟住你（村入面自己一套 `createGolemFollowers`） |
| `trade/traders.js` | 4 個商人模型（`buildTrader('golem'|'warden'|'pets'|'mystery')`，頂點顏色每關節焊一個 mesh）、`buildStall(kind, group)`、`buildSled(group)` |
| `trade/tradeShop.js` | 邏輯（冇 THREE）：`tradeWindow(now)`、`forceTrade()`／`stopTrade()`、`tradeStock(win)`（每個鐘 seed 固定）、`have/pay/costList`、`buyOffer(offer)`、`buffGolem(id)`、`tradeSave()` |
| `trade/tradePanel.js` + `trade.css` | 面板（Dimension 磨砂玻璃；手機全畫面） |
| `../data/villageTrade.js` | 所有數字（小朋友可以改）：時間、新 Golem、🌿、Warden 工具、寵物、神秘袋 |

- dimension.js：`const trade = createVillageTrade({ scene, hudRoot, play, isMobile, banner, toast, talk, openUI, closeUI })`；每格 `trade.update(dt, time, { where, pos, feetY, yaw, cam })`（喺任何地方都叫：開檔公告 + 倒數）；村 `interaction()` 先問 `trade.interaction(x, z)`；`boxesNear` 加 `trade.boxes()`（開咗先有）；`trade.isOpen` 鎖住行路／唔鎖滑鼠。
- 傾偈：用返 Dimension 嘅 `talkStart`（同 Rud／Gunner 一樣嘅泡泡）→ 講完開面板。第一次講兩句，之後一句（`state.krampusDim.trade.met`）。
- 🗿 新 Golem：`data/villageTrade.js TRADE_GOLEMS`（id `trade-<樣>-<符文>`），`data/runeForge.js golemInfo()` 認得；模型 6 個新樣喺 `golemModels.js SHAPES`（`rex`、`skyEmperor`、`swight`、`frostWarden`、`ember`、`serpent`，每隻 ≤ 32 mesh）。Forge 面板 🗿 Golems 分頁下面有「🛒 Village Trade golems」（可以 Equip）。
- 🌿 Rune of the Wild：`state.runes.wild`（`runeSave()` 補）；`runeInfo('wild')` = `WILD_RUNE`（唔入 `RUNES` → 唔會喺 Rune Sky 跌，但執符文有 `WILD_SKY_CHANCE`% 送一粒）。`makeGolemWild(id)` → `state.golems.wild[id] = true`：模型 `golemWild.js addWildLook()`（藤蔓 + 青苔 + 葉皇冠 + 心口 5 色符文石 + 綠光；≤ 40 mesh）、大 `WILD_SIZE` 倍、加成 × `WILD_BOOST_MULT`（`golemPct(id)`）。`golemVersion()` 一變，Hub 同村兩套跟住你嘅 Golem 自動 sync。
- 🛡️ Warden：`state.krampusDim.detectorLv`／`shovelLv`（0–3）→ `bunkerHunt/hunt.js` 用 `detectorStats(lv)`（range、dig、arrow、metres）同 `shovelStats(lv)`（digs、damage）；`tools.tier(detLv, shoLv)` 換 📡／🪏 顏色；HUD `.kdh-det .arr`（箭咀）+ `.m`（米數）。
- 🐾 寵物：`state.pets.push(...)`（入背包，要入 Happy Machine）+ 新品種 Index 獎金（同潛水一樣）。
- 存檔（`state.krampusDim` 加）：`trade: { hour, bought: { offerId: n }, total, met }`、`detectorLv`、`shovelLv`；`state.golems.wild`、`state.runes.wild`。
- 控制面板（Q → 🎉 Events → 😈 Krampus' Dimension）：🛒 Force the Village Trade open（15 分鐘）、📍 Go to the market、⚡💾🍭🔮🌿 Trade currencies、⏹️ Close it now。
- 測試（console，DEV）：`game.dim.trade.force()`、`.stop()`、`.go()`、`.status()`、`.stock()`、`.open('golem'|'warden'|'pets'|'mystery')`、`.buy('golem'|'wild'|'detector'|'shovel'|'pets'|'mystery', i)`、`.wild(golemId)`、`.loot(n)`、`.world`、`.followers`。

---

## ❄️ Issue #41 v2：Frostway Portal（2026-12-20）

村入面 `FROSTWAY_PORTAL`（`shape.js`，村口左手邊，門面向大街）去主 scene 嘅 🎄 Frostway（4 個聖誕生態區）。美術喺 `village.js`（`v.frostPortal`、`v.frostLocal(x, z)`）。
- 行入漩渦／撳 E → `goFrostway()` → `leave('frostway')`（出場動畫飛入呢道門）→ `finishLeave('frostway')` → `ctx.goHome('frostway')`（main.js 叫 `xmasBio.enterWorld()`）。`ctx.frostwayOpen()` = false 就唔俾入。
- 返嚟：main.js `dim.enter({ spot: 'frostway', portal: FROSTWAY_GATE_PORTAL })` → 入場動畫飛入 Frostway 西頭道門 → `toVillage(true, 'frostway')` 企喺 `FROSTWAY_BACK`。
- `dim.frostPortal()`（控制面板）、debug：`game.dim.frostPortal()`、`.frostway()`、`.lookFrostPortal()`、`.now()`。
