# 戰鬥美術與靈獸 sprite（定稿）

Andy 2026-12-04 18:39（柬埔寨時間）同意：把已定稿的戰鬥美術與全部靈獸美術放進遊戲。這個目錄與 `art/battle/`、`art/beasts/` 是純素材，沒有程式變更。

- `art/battle/arena_city_landscape.png`（1280×720）、`art/battle/arena_city_portrait.png`（390×844）：城市屋頂擂台背景，橫式、直式各一張。
- `art/beasts/`：33 張靈獸 sprite（01–10 各三段、11 曦樞、附1 裂稜、附2 障幕），透明底 PNG。
- `docs/battle-art/ui_style_A.png`、`card_style_A.png`：HUD 與卡牌的樣式參考圖（只參考樣式，不是要貼進遊戲的素材）。
- `docs/battle-art/evo-sheets/beast_evo_*.png`：各隻靈獸與小晴的尺寸對照圖，圖上標有倍率（小晴高 = 1.0）。
- `docs/battle-art/manifest.json`：檔名、段數、屬性、倍率（heightScale）、透明邊界高度、md5。
- `docs/mockups/battle_layout_*_v7.png`：v7 戰鬥版面示意圖（橫式 1280×720、直式 390×844）。

規則：這些圖都是定稿，不要修改、重新壓縮或覆蓋，md5 以 manifest 為準。要轉 webp 或縮圖，另存成新檔，原檔保留。作廢的 `_v1/_v2/_v3` 備份版不在這裡，也不要使用。
