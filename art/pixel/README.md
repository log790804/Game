# 像素素材產生流程

需要 Python 3.13、`bpy`、`OpenEXR`、`numpy`、`Pillow`（只有重做素材時才需要，遊戲本身不用）。

1. 角色（紅方赤焰劍士、藍方蒼魂死神）：`python isle_render.py 0 out0`（0 劍士、1 死神）→ `python pack.py out0 p1 0` 產生圖集、法線圖與 JSON。
   - 造型在 `isle_rig.py`，每一格的姿勢在 `isle_moves.py`。格數或順序改了，要同步改 `frontend/src/games/game19/render/pose.js` 與 `clips.js`，PNG 與 JSON 要一起換。
   - 節奏大師的演奏圖集：`python isle_render.py play-0 outp0` → `python pack.py outp0 p1-play 0`，圖片放 `assets/G06/pixel/`，JSON 放 `game06/render/`。
   - 只重算部分動作：`python isle_render.py 0 out0 0/1 jab1,win`；`0/4` 到 `3/4` 可以分給四個程序同時算。
   - 這兩張圖集由翻牌對決、節奏大師、空氣曲棍球、方塊對戰、接歌對決、成語炸彈與頒獎台共用，動作名稱不能刪。
2. 骨架與打光：`rig.py`、`render_sprites.py` 是所有角色共用的底層；`moves.py`、`tween.py` 是第一版的動作表，仍供其他遊戲的角色使用。
3. 場景：`python env.py island out/island.exr` → `python pack_env.py out 輸出資料夾`。
4. 頭像：`python faces.py p1 p2 輸出資料夾`。
5. 檢查：`python contact.py 總覽.png p1 3` 把所有動作排成一張圖。

圖片放到 `frontend/public/assets/G19/pixel/`，JSON 放到 `frontend/src/games/game19/render/`。

## 為其他遊戲製作素材

每款遊戲的討論串可以用這些工具自己算圖。新增自己的檔案（例如 `g03_tower.py`），不要改 `kit.py`、`rig.py`、`env.py`、`pack.py`、`pack_env.py`。

**環境**：Python 3.13 的 venv，`pip install bpy OpenEXR numpy scipy Pillow`。只裝在容器的暫存區，不要加進 repo。

**單張圖（道具、建築、場景層）**：範例是 `arena.py`。

```python
from env import *            # 內含 kit.py 的建模與材質工具
SIZE = dict(crate=(48, 48, 0, 0))          # 寬、高（像素）、畫面中心的世界座標 x、z（公尺）
def crate(): block((0, 0, 0), (1, 1, 1), mat('wood', '#8a5a3a', bump=.6))
render('crate', 'out/crate.exr', SIZE['crate'], crate)
```

算完執行 `python pack_env.py out 輸出資料夾`，得到分色、描邊後的 `crate.png` 與 `crate-n.png`。需要更換分色設定時，在自己的檔案匯入 `read`、`tone` 另寫一支打包程式。

**會動的角色**：`rig.py` 是兩足骨架，`body(p, 參數)` 產生身體，再加上頭、裝甲與布料；範例是 `brawl_rig.py`（造型）與 `brawl_moves.py`（動作）。雙人格鬥的待機與主要招式在 `brawl_strikes.py`，技能、空中技能、奧義與連段銜接在 `brawl_skills.py`（格子順序要和 `render/fighter.js` 的對格一致），檔頭寫了擺姿勢的原則（起手往後拉、揮出前不放中間格、命中那格伸到最長、呼吸由肩膀先動），做新角色時可以照用。四足或非人形角色自己寫一個 `pose()`，沿用 `render_sprites.py` 的 `setup()` 打光，再用 `pack.py` 拼圖集。

**要一致的地方**

- 40 像素 = 1 公尺，正交鏡頭（橫向遊戲前傾 9 度），深色 1 像素外框。
- 燈光：暖白主光、粉色與青色邊光、偏紫環境光。背景偏藍紫低對比，玩家與危險物用高飽和亮色。
- 剪影優先：細節要至少 2 像素寬才看得到，太細會變雜點。
- 先算 2～4 格放大檢查，再平行算全部（一格約 2 秒，4 核心開 4 個程序）。
- 造型必須原創。

**節奏大師**：`g06_stage.py`（管風琴、舞台、音箱、燈架、觀眾），輸出到 `frontend/public/assets/G06/pixel/`。

**雙人排球**：`g21_rig.py`（小熊貓與鯊魚的造型）、`g21_moves.py`（動作）、`g21_render.py`（算圖、頭像與手部座標）、`g21_beach.py`（沙灘、看台、竹牆、球網、排球、觀眾），輸出到 `frontend/public/assets/G21/pixel/`。

**接歌對決**：`g26_stage.py`（表演廳、大點唱機、唱片、麥克風、鏡球），用 `pack_env.py` 轉成像素圖，輸出到 `frontend/public/assets/G26/pixel/`。歌手沿用平台爭霸與節奏大師的角色圖集。

**找不同**：`g22_props.py`（69 種道具，每種有不同造型與顏色）、`g22_render.py`（平行算圖）、`g22_pack.py`（拼成圖集並輸出 `data/props.js`）、`g22_scenes.py`（6 個場景與擺放位置）、`g22_icons.py`（干擾卡圖示、放大鏡、頭像），輸出到 `frontend/public/assets/G22/pixel/`。新增道具只要在 `g22_props.py` 多寫一個 `@prop`，題目會自動用到。

**偵探對決**：`g23_cast.py`（四種動物嫌疑人與大衣、帽子、眼鏡、圍巾、手持物，分層算圖後在遊戲裡疊起來）、`g23_faces.py`（兩位偵探頭像）、`g23_hall.py`（牆、格子、桌子、證詞紙、測謊機、大小兩種技能牌）、`g23_pack.py`（拼圖集），輸出到 `frontend/public/assets/G23/pixel/`。

**雙塔大戰**：`g24_snacks.py`（七種小吃兵的造型與動作，紅藍各一套）、`g24_market.py`（攤車塔三個等級與四種表情、大鍋、夜市背景、兩種大小的圖示）、`g24_pack.py`（拼圖集），背景再用 `pack_env.py` 分色，輸出到 `frontend/public/assets/G24/pixel/`。

**合成召喚大戰**：`g25_beasts.py`（五種怪獸各四階的造型與動作、合成盤用的小圖）、`g25_land.py`（兩座塔各三種損壞程度、地面、樹林、合成盤，用 `pack_env.py` 拼圖）、`g25_pack.py`（怪獸圖集與兩張頭像），輸出到 `frontend/public/assets/G25/pixel/`，圖集座標放在 `frontend/src/games/game25/render/`。

**成語接龍炸彈**：`g27_yard.py`（元宵夜的書院與戲台、卷軸、選項木牌、炸彈），用 `pack_env.py` 打包，輸出到 `frontend/public/assets/G27/pixel/`。引信與火花由程式畫。
