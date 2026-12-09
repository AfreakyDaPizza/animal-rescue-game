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
