# 像素素材產生流程

需要 Python 3.13、`bpy`、`OpenEXR`、`numpy`、`Pillow`（只有重做素材時才需要，遊戲本身不用）。

1. 角色：`python render_sprites.py 0 out0`（0 騎士、1 死神）→ `python pack.py out0 p1 0` 產生圖集、法線圖與 JSON。
2. 動作：`moves.py` 的動作表定義每一格的姿勢，`rig.py` 是角色造型。
3. 場景：`python env.py island out/island.exr` → `python pack_env.py out 輸出資料夾`。
4. 頭像：`python faces.py p1 p2 輸出資料夾`。
5. 檢查：`python contact.py 總覽.png p1 3` 把所有動作排成一張圖。

圖片放到 `frontend/public/assets/G19/pixel/`，JSON 放到 `frontend/src/games/game19/render/`。
