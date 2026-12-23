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

## 5. 美術風格：未定案

使用者已否決 `arcade2d/` 裡的向量手繪風（角色、自然景物、背景）。在新樣張確認之前：

- 不要使用 `arcade2d/looks.js`、`avatar.js`、`nature.js`、`scenery.js`，它們會被移除或重做。
- 畫面請獨立成一個檔案（例如 `view.js`），規則與手感先完成，之後只換畫面。
- 平台爭霸目前使用 `arcade3d/`（`stage.js`、`kit.js`、`fx.js`）的 3D 版本。
- `arcade2d/paint.js`、`stage.js`、`fx.js` 是與風格無關的貼圖圖層與粒子工具，可暫時使用，介面可能調整。

共用底層由「平台爭霸」討論串維護，其他遊戲請不要直接修改，需要時提出需求。
