# 🥚🪽 Fly for Eggs（小朋友設計原稿，Issue #41，2026-12-17）

小朋友嘅原文（唔好改；改動記喺下面「決定」）：

> 
> ok wait actually no i dont want a ragdoll game, i want hmm maybe fly for eggs 3d game ? This idea seems fun, so you fly for eggs you fly to cloud biomes and each Wing upgrade to 10 levels ( level 1 wood, level2 stone, level 3 steel, level4 iron, level 5 gold, level 6 diamond, level 7 wildlife (diamond naturely look), level 8 molten, level 9 doom (green, yellow aura with diamond steel wrapped with nature vines around its wings ), level 10 arch-platnium ( blue aurora whole new wing redesign doom steel around the wings the feathers are animated ) so you each fly upgrade makes you jump higher 1x - 2x etc and more jump counts (starts at 8)  and then the map will be a circle and there will be a plot and the shop for wings and a trampoline and a weight( you get fat to drop faster) that can upgrade to prehistoric ( in animal rescue same levels ) so it isnt like each second your jump increases its like a bar and youll neeed to fill it up to get 5 jump power every fulled bar ( each level has a maximum)  so in the middle will be the egg thing so the first biome is forest as you can see the gaurdian which is a tree lion so there will be 8 clouds there until you can reach to the next biome so the higher clouds that egg is the rarer it gets (rarity : common, uncommon, rare, epic, legendary, and mythic ) so the eggs are yours to set the money and the egg look and the pet look (you can use the animal rescue pets dw) so the weight thingy looks like a restaurant and there will be save stall, sell pets stall, and a skin shop stall ( can use ranger skins) and then sfirst biome max rarity is epic, second biome dusty dunes Pyramid pharoph boss max rarity legendary 10 clouds , 3rd biome the hollow boss is mushroom warden max rarity legendary 15 clouds, 4th biome abyissal heights boss leviathan max rarity legendary 18 clouds, 5th biome frosty peaks boss is grand yeti max rarity mythic 21 clouds, 6th biome Molten Hell boss is lava colosiousis max rarity mythic 21 clouds, 6th biome toxic waste land boss toxic dragon max rarity is mythic 30 clouds. The biomes have cool decorations and each biome has a max egg spawn limit 1st biome 5 2nd 7 3rd 8 4th 9 5th 10 6th 11. and each biomes cloud will be further and further with decorations from the sky and when you stay in a biome your jump counts repleneshes by 1 every 20 seconds, next place eggs in your plot and they have to take time to grow thats when you upgrade your plot ( upgrade to level 10 the designs you make like level 1 wood plot etc) it gives you faster hatching time and more pet slots note the best pet in the game in the last biome makes 1 dec/s so think of the prices, next the hud has to be good including the Profile the same design and features as in animal rescue the see hatching time and pets button, the index, the quests, the hide pets, the make you slower button, the AP which is basically the same as the animal rescue one the same password but different admin powers, the mute sound button, the idk button? next you set the bosses recomended drop speed and the next biomes required jump power so when you steal an egg jump down and the boss will chase youy DOWN and then every 15 minutes will be an mutation event hold out your pets in you new inventory and it might get hit with the mutation, there is gold, diamond, windy, giant, blizzard, cosmic, zen, hacked, inferno mutations and a index rewards like plot skins and ranger skins and at the start add a tutorial and a cutscene so you were caught by krampus and placed into a machine and you suddenly teleport in this game and each mutation event makes the whole map change and the border looks like grassy hills when normal but change during events and also further you go up you'll notice the sky will change color and the clouds will change shaps and falling obstacles will come and add animations for all pets + ranger walking flying etc and also make the hud look nice and you can add a random player named gunner and when interacting he'll will say help me ... we are stuck in an alternive universe

> actually no repo — just make the game and send the link（13:53Z）

## 決定（技術）
- 唔開新 repo：放喺 animal-rescue-game 入面 `fly-for-eggs/`（Vite 多頁），網址 https://afreakydapizza.github.io/animal-rescue-game/fly-for-eggs/
- 借用 Animal Rescue 嘅寵物模型（`src/animalModels.js` 等）、護林員皮膚、HUD 樣式。
- 存檔 localStorage 用自己嘅 key（`fly-for-eggs-*`），唔好同 Animal Rescue 撞。
- 分階段做，每階段做完即刻玩到。
- `src/state.js`（Animal Rescue）：Fly for Eggs 頁設 `globalThis.__FFE_PAGE`，佢就唔讀／唔寫 Animal Rescue 存檔（借模型會間接 import 佢）。
- 檔案：`fly-for-eggs/src/`：`main.js`（主 loop）、`hub.js`（圓形 Hub + 攤位）、`forest.js`（Biome 1 雲、蛋）、`boss.js` + `treeLion.js`、`player.js`（跳、重量、鏡頭）、`wings.js`（10 級翼）、`plot.js`（地塊、孵蛋）、`eggs.js`、`ui.js`（HUD + 面板 + AP）、`intro.js`（Krampus 開場）、`tutorial.js`、`sky.js`、`input.js`（鍵盤／手機搖桿）。
- **全部數值喺 `fly-for-eggs/src/data/balance.js`**（小朋友可以喺 GitHub 改）；邊隻蛋孵邊隻寵物喺 `data/pets.js`。
- 測試：dev console `ffe.*`（例如 `ffe.act('apMoney', 1e6)`、`ffe.teleport(x, y, z)`、`ffe.spawnEgg(7, 'Epic')`）。

## 決定（數值，第 1 階段揀嘅，小朋友可以改）
- 錢：寵物 $/s = 生態區基本錢 × 稀有度倍數 × 大細（0.85–1.25）。生態區基本錢：Forest 5、Dunes 400K、Hollow 30B、Abyssal 2Qa、Frosty 150Qi、Molten 12Sp、Toxic 1No；稀有度：Common ×1、Uncommon ×3、Rare ×9、Epic ×30、Legendary ×120、Mythic ×1000 → Toxic Mythic = **1 Dc/s**（小朋友要求）。
- 孵蛋：Common 15 秒、Uncommon 30、Rare 60、Epic 2 分、Legendary 4 分、Mythic 7 分（× 地塊倍數）。賣寵物 = 30 秒嘅錢。
- 跳：每跳高度 =（2.4 米 + Jump Power × 0.06）× 翼倍數；地下跳唔使次數，半空跳用 1 次；喺生態區每 20 秒 +1，返 Hub 地下補滿。
- 彈床：每彈一下 bar +0.25 × 翼嘅 train；滿 bar = +5 Jump Power（去到翼嘅上限為止）。
- 翼 Lv1–10：倍數 1 → 2.5、跳 8 → 20 次、Jump Power 上限 60 → 3,500、價錢 0 / 1.5K / 40K / 30M / 800B / 50Qa / 3Sx / 200Sp / 15No / 500Dc。
- 重量 Lv1–16（Basic → Prehistoric Age，名同 Animal Rescue 跑步機一樣）：每級跌快 15%（20 → 65 米/秒）。
- 地塊 Lv1–10（Wood → Arch-Platinum）：3 → 12 個位、孵蛋時間 ×1 → ×0.3。
- Forest：8 朵雲（12 → 103 米）、最多 5 隻蛋、最高 Epic；Tree Lion 追落嚟 25 米/秒 → 推介重量 Lv3 Iron Steel（26 米/秒）。下一區 Dusty Dunes 要 250 Jump Power（閘鎖住）。

## 分階段
**第 1 階段（2026-12-17 完成）**：開場短片（Krampus 捉你入機器 → 傳送）+ 開始畫面 + 教學；圓形 Hub（草山邊、孵蛋場、地塊、翼店、彈床、🍔 重量餐廳、💾 存檔、💰 賣寵物、👕 皮膚店、Gunner「help me… we are stuck in an alternate universe」）；跳 + 半空跳次數 + Jump Power bar；10 級翼（背脊見到，高級會發光、Lv10 羽毛會郁）；Biome 1 Forest + Tree Lion；孵蛋 → Animal Rescue 寵物賺錢；升級翼／重量／地塊；HUD（Profile、Pets、Index、Quests（淨係睇進度）、Hide pets、Slow me、Sound、AP、Help）；越高天空顏色越唔同；自動存檔；手機搖桿。
**第 2 階段（下一步）**：Biome 2 Dusty Dunes（10 朵雲、7 隻蛋、最高 Legendary、Pyramid Pharaoh）+ Biome 3 The Hollow（15 朵雲、8 隻蛋、Mushroom Warden）；閘：夠 Jump Power 就開；每區雲形狀唔同、越高越遠。
**第 3 階段**：Biome 4 Abyssal Heights（Leviathan）、5 Frosty Peaks（Grand Yeti，開始有 Mythic）、6 Molten Hell（Lava Colossus）、7 Toxic Wasteland（Toxic Dragon，30 朵雲）；天上跌落嚟嘅障礙物。
**第 4 階段**：每 15 分鐘變異活動（Gold、Diamond、Windy、Giant、Blizzard、Cosmic、Zen、Hacked、Inferno）：新背包揸住寵物出去俾佢變異，成個地圖（連草山邊）跟住變樣。
**第 5 階段**：Index 獎勵（地塊皮膚、護林員皮膚）、完整 Quests + 獎品、更多寵物動畫。

## 要問小朋友
- 原稿話 6th biome 有兩個（Molten Hell、Toxic Wasteland），我哋當 Toxic 係第 7 個；Toxic 嘅「最多幾多隻蛋」原稿冇講，暫定 11。
- HUD「the idk button?」：暫時做咗 ❔ Help（控制說明），想要其他功能可以改。
- Quests 暫時淨係睇進度（冇獎品），等小朋友講想要乜獎。
