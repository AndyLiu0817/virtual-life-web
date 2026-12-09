# 影「墨環」色版＋「打卡衝刺」美術（素材分支 `assets/shadow-mohuan-punch`，只含素材）

Andy 於 2026-12-09 核可兩組美術；霆冕墨環版依 Andy 指示「提亮一點」處理。
接入方式見 `/home/box/shared/virtual-life-web/墨環與打卡衝刺接入_Codex規格.md`。

## 墨環（影帶的 #07 閃稜／雷環／霆冕 墨環色差，12 張）

- 待機立繪 3 張：`art/beasts/spirit_beast_07_stage{1,2,3}_{shanleng,leihuan,tingmian}_mohuan.png`（與 `art/beasts/` 原圖同尺寸、同格式）
- 戰鬥逐格 9 張：`art/battle-anim/beast07_{shanleng,leihuan,tingmian}_mohuan_{charge,attack,hit}.webp`（透明無損 WebP，與 `art/battle-anim/` 既有動作圖同畫布、同 baseline_y）
- alpha 與對應原圖逐像素相同，所以輪廓、位置、大小完全一致；可直接沿用原圖的 `docs/battle-art/manifest.json` 與 `art/battle-anim/process_info.json` 數值。
- 沒有修改 `process_info.json`、`docs/battle-art/manifest.json`、`src/battle-frame-bounds.json`（既有測試要求 process_info 的靈獸條目數＝33）。

### 霆冕提亮
- 只改霆冕 4 張（待機、蓄力、出招、受擊）：在 CIE Lab 只調整明度 L*（a*、b* 不變，所以墨色色相不變），曲線為單調遞增的 PCHIP 控制點 (L* 輸入→輸出)：
  (0,0)、(4,6)、(12,24)、(25,42)、(45,62)、(70,82)、(100,100)。黑色固定不動，暗部與中間調明顯提亮，亮部輕微提亮。
- 結果：霆冕墨環待機中位明度 L* 29.3 → 46.9；alpha 不變；透明像素的 RGB 保留原值。
- 閃稜、雷環墨環版與 Andy 核可版本完全相同（逐位元相同）。
- 前後比較：`墨環_霆冕提亮_前後比較.jpg`；總覽：`墨環_總覽.jpg`（只有第三段下排是提亮後）。

## 打卡衝刺（晨曦市小遊戲格，30 張圖＋幾何 JSON）

放在 `src/chenxi-tiles/commute-art/`（與 `src/chenxi-tiles/commute-view.ts` 同層，比照 `shadow-art/`、`gear-icons/` 的做法）：

- `characters/`：男、女主角各 run_a／run_b／stun（背面），無損 WebP
- `npc/`：路人 4（慢）、機車 2（快），正面迎面，無損 WebP
- `fx/`：打卡成功章、彩片、灰塵、撞擊閃光、打卡鐘、＋1 閃光、暈眩星、迴旋，無損 WebP
- `bg/`：直式 720×1280、橫式 1280×720 街景各 4 個虛線相位 p0～p3（保留原 JPG）；終點公司門口 2 張；`commute_geometry.json`（消失點、路緣直線、線道中心、縮放公式、建議高度）
- 角色一律以「腳底中央」為錨點，錨點見 `asset_manifest.json` 的 `commute_sprite_anchors`。

`asset_manifest.json` 列出全部檔案的尺寸與 md5。
