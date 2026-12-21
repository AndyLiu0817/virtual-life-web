# 未來人生・進行曲｜主線立繪改成全身

請從最新 `main` 開新分支 `codex/story-fullbody-portraits`，完成後開 PR，標題為：
**`未來人生・進行曲｜主線立繪改成全身`**

不要合併。開好 PR 就停。

## 決定

Andy 在 2026-12-20 決定：主角主線劇情裡，其他角色和主角自己的半身立繪都改成全身。
2026-12-21 08:12（柬埔寨時間，UTC+7）他看過全部 37 張全身圖，同意換進遊戲。

這 37 張已經畫好，背景已去成透明，放在素材分支 `assets/story-fullbody-portraits`，路徑和遊戲裡要替換的檔案一致。請從那個分支取圖，不要重畫、不要改圖、不要自己去背。

## 要替換的 37 張

用素材分支裡的同名檔，覆蓋遊戲裡這些檔案：

`art/story/`（25 張）
- grandpa_elem_postcard.webp
- grandpa_elem_trace.webp
- grandpa_high.webp
- grandpa_high_egg.webp
- grandpa_high_paper.webp
- grandpa_high_welcome.webp
- grandpa_high_wet.webp
- grandpa_uni.webp
- grandpa_uni_hospital.webp
- detective_lin.webp
- father_stand.webp
- hero_boy_junior_magnifier.webp
- hero_boy_junior_returned.webp
- hero_boy_high_bento.webp
- hero_boy_high_tear.webp
- hero_boy_uni_letters.webp
- hero_boy_uni_sheets.webp
- hero_boy_uni_tinbox.webp
- hero_girl_junior_magnifier.webp
- hero_girl_junior_returned.webp
- hero_girl_high_bento.webp
- hero_girl_high_tear.webp
- hero_girl_uni_letters.webp
- hero_girl_uni_sheets.webp
- hero_girl_uni_tinbox.webp

`src/chenxi-tiles/npc-art/`（6 張）
- ayuan.webp
- caibo.webp
- laolin.webp
- vendor.webp
- gang_a.webp
- gang_b.webp

`src/chenxi-tiles/shadow-art/`（6 張）
- shadow-calm.webp
- shadow-mock.webp
- shadow-shaken.webp
- shadow-annoyed.webp
- shadow-awake1.webp
- shadow-awake2.webp

不要動這 37 張以外的圖。戀人、追獵者、棋盤棋子、戰鬥立繪、CG、事件 NPC 都不在這次範圍。
`art/story/grandpa_elem.webp`、`grandpa_elem_bow.webp` 也不在這 37 張裡，不要換。
`src/chenxi-tiles/npc-art/shop-clerk.webp` 不要換。

## 顯示

新圖是直式全身，從頭到鞋，比例和舊的半身不同。

- 主線對話裡出現這 37 張時，要看到完整全身，包含腳和鞋子，不可裁掉腿或腳。
- 人物不可被對話框、名字或按鈕蓋住臉。
- 電腦橫向和手機直向都要成立。不要為了 MuMu 另外做版面。
- 夜市覺醒的多人同台（`awaken-market`、`awaken-beast`）也會用到攤販、黑幫手下甲、黑幫手下乙、蔡伯和主角。那裡仍要維持現有規定：人物分開並排、不可互相重疊，頭和臉都在畫面內。換成全身後如果變得太擠，可以一起縮小，但不可重疊，也不可裁掉腳。
- 如果舊的 CSS 是照半身高度裁切或對齊，請改成讓全身完整顯示。不要為了塞進舊框而把全身裁成半身。

## 完成標準

- 上述 37 個路徑都換成素材分支的新圖，其他美術檔不變。
- 附上截圖：電腦橫向 1280×800 與手機直向 390×844，至少包含阿公、主角男、主角女、影，以及夜市多人同台。截圖要能看出全身和腳都在。
- 跑既有測試，PR 說明寫清楚改了哪些檔、測試結果、還有沒做完的地方。
- 開 PR 後不要合併。
