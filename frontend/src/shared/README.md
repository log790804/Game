# 對戰遊戲共用底層

範例：`src/games/game19/`（平台爭霸）。每款遊戲只需要三個部分：規則 `sim.js`、畫面 `view.js`、定義 `GameNNView.vue`。

## 1. 外殼 `arcade/ArcadeGame.vue`

選單、HUD、倒數、暫停、結算、戰績、大廳比分、靜音、全螢幕都由外殼處理。遊戲傳入一個 `game` 物件：

| 欄位 | 說明 |
|---|---|
| `id, title, heading, blurb` | `id` 為 `gameNN`，戰績會自動存到同名檔案 |
| `controls` | `[['left right', '移動'], ['attack', '攻擊']]`，自動換成兩位玩家的按鍵名稱 |
| `tips` | 字串陣列 |
| `createSim({ seed })` | 回傳模擬物件 |
| `createBot(id, { level })` | 回傳 `(sim) => 輸入`；用於單人練習、選單示範與測試 |
| `createView(THREE, canvas, { calm, sim })` | 回傳 `{ event(e, sim), frame(sim, dt, alpha, real), resize(w, h, ratio), dispose(), reset?(sim) }` |
| `hud(sim)` | `{ clock, hurry, plates: [{ value, unit?, heat?, gauge?, ready?, pips?, pipsMax?, note? }, …] }` |
| `result(sim)` | `{ scores: [a, b], rows: [{ label, a, b }] }` |
| `onEvent(e, ctx)` | `ctx = { say(文字, 'start'\|'hot'\|'lost'\|'small', 毫秒), cutin(玩家, 招式名), combo(玩家, 次數, 標籤), sfx, audio, slowMo(倍率, 秒), rumble(玩家, 強度, 毫秒), sim }` |
| 選填 | `goText, overText, theme: { page, chip }, plates: 'sides', gaugeName, ownMusic, onPause` |
| 選填：不用 Three.js | `three: false`，`createView` 的第一個參數會是 `null` |
| 選填：自訂按鍵 | `keys`（同 `createInput` 的 bindings）、`keyNames: [{ 動作: '顯示名稱' }, …]`、`pad`（手把對應）、`createInput`（整個換掉，需回傳 `read / rumble / clear / dispose`） |

開發時 `window.__arcade` 提供 `sim, view, loop, start(bot), setBots([a, b]), tick(n)`，方便截圖與測試。

## 2. 規則 `arcade/core.js`

`createCore({ seed, seconds })` 處理倒數、頓幀、亂數與結束。遊戲只寫 `sim.update(inputs)`，每 1/120 秒執行一次，與螢幕更新率無關。

- `sim.emit(type, data)`：畫面與音效都由事件觸發，規則裡不碰畫面。
- `sim.hitstop(秒)`、`sim.finish(勝者 0/1，平手 -1)`、`sim.rnd()`（不要用 `Math.random`，測試才會穩定）。
- 選填：`sim.moving()` 回傳需要插值的物件（會自動存 `px, py`）、`sim.timeUp()`、`sim.idle()`、`sim.after()`。
- 工具：`noInput()`、`gain(sim, p, 量)`（能量條，滿了發 `gaugeFull`）、`chord(p, 輸入)`（同時按攻擊與重擊）。

## 3. 輸入 `arcade/input.js`

`createInput(bindings, { onBlur, pad })`。`bindings` 為每位玩家一個 `{ 動作: [e.code…] }`，**動作名稱可自訂**。`read()` 對每個動作回傳 `動作`（按住）與 `動作Press`（剛按下，不漏快速點按），另有 `x, y`（上為正）。

手把已內建 `left right up down jump attack power skill fire shield` 的對應；其他動作用 `pad: { 動作: [按鈕編號] }` 指定。

## 4. 音效 `arcade/audio.js`

`audio.sfx.*` 是內建音效。自組音效用：

- `audio.tone({ f, to, t, type, v, at })`：頻率、結束頻率、秒數、波形、音量、延遲。
- `audio.hiss({ t, v, f, to, q, type, at })`：濾波噪音。

## 5. 手繪風畫面 `arcade2d/`（所有遊戲的美術標準）

| 檔案 | 用途 |
|---|---|
| `stage.js` | `createStage2d(THREE, canvas, { calm, view: [寬, 高], center })`：正交鏡頭、特效、`shake / focus / look / render`。固定畫面的遊戲用這個最快 |
| `paint.js` | `createPaint(THREE)`：`layer(w, h, draw, { ox, oy, order, unit, res, add })` 把 Canvas 畫的圖變成圖層；`cel()` 畫描邊＋漸層＋暗部＋亮部，`stroke()` 畫線 |
| `avatar.js` | `createAvatar(paint, id, { order, weapon })`：Q 版主角紙娃娃，`id` 0 粉、1 藍 |
| `looks.js` | 主角造型圖與表情 |
| `nature.js` | `createNature(seed)`：`foliage, tuft, flower, island, cloud, tree, mushroomHouse, mushroom, fence` |
| `scenery.js` | `createScenery(paint, scene, nature)`：整組多層背景（透視鏡頭用），`update(time, hot)` |
| `fx.js` | `createFx(paint, scene)`：`hit, burst, ring, circle（魔法陣）, slash（劍光）, lines, bolt, glow, trail, petals, dust, boom, ko, word（擬聲字）, number（傷害／得分數字）, confetti` |

角色以姿勢參數驅動，不綁定任何遊戲的動作名稱：

```js
const av = createAvatar(paint, 0, { order: 100 })
scene.add(av.root)
av.root.position.set(x, y, 0)       // 腳底中心
av.flip.scale.x = facing            // 1 向右，-1 向左
av.pivot.rotation.z = 0.2           // 以腰部旋轉整個身體；正值往後仰
av.head.rotation.z = 0
av.face('fight')                    // idle blink fight charge hurt dizzy happy
av.pose({ hf: [0.4, 0.1], hb: [0.2, 0], ff: [0.12, -0.52, 0], fb: [-0.11, -0.52, 0], w: 0.7 })
// hf hb 前後手、ff fb 前後腳：相對腰部的位置（公尺），腳可加角度；w 為武器角度（弧度）
av.flash.value.set(1, 1, 1, 0.8)    // 整隻染色：r g b 強度
av.weapon.add(自訂圖層)              // weapon: false 時不畫預設武器，手上可掛任何道具
```

姿勢的混合與彈性請參考 `game19/render/fighter.js`。角色站立高約 1.9 公尺。

### 圖層順序（`order`，沒有深度測試）

0 到 49 背景、50 到 65 地面、88 到 95 角色後方特效、100 到 189 角色與物件、190 到 199 前景、200 以上特效、220 以上文字。

### 美術規範

1. **描邊用同色系的深色**，不用純黑：粉色物件用深莓紅、草用墨綠、木頭用深棕。
2. **每個物件至少三層明暗**：漸層底色、裁切在形狀內的暗部、左上方的亮部。不要單色塊。
3. **光從左上來**。葉叢、石頭、建築都一致。
4. **背景比前景淡、對比低**，並往下方淡出成霧，角色才跳得出來。
5. **形狀圓潤、比例 Q 版**：頭約佔身高一半，配件（蝴蝶結、護目鏡、金飾）要大而清楚。
6. **每個動作有預備、命中、收招**，命中瞬間要同時有頓幀、閃光、碎片、數字與震動。
7. **得分與傷害用 `fx.number`**，大事件（必殺、進球、消四行）用 `fx.circle`＋`fx.word`＋推近鏡頭。
8. 玩家 1 一律粉色系、玩家 2 一律藍色系，中立與獎勵用金色。
9. 角色、圖案與名稱全部原創，不描摹現有遊戲的素材。

共用底層由「平台爭霸」討論串維護，其他遊戲請不要直接修改，需要時提出需求。
