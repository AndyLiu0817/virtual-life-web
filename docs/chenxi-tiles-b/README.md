# 晨曦市格子內容 B

## 截圖

Playwright 使用 390×844 與 1280×720 視窗產生截圖，可用以下指令重製。

```sh
CHENXI_B_SCREENSHOTS=docs/chenxi-tiles-b npm run test:browser -- tests/browser/chenxi-tiles-b.spec.ts
```

| 畫面 | 390×844 | 1280×720 |
| --- | --- | --- |
| 夢一・去去就回來 | [直式](01-dream1-portrait.png) | [橫式](01-dream1-landscape.png) |
| 夢二・插圖釘的那面牆 | [直式](02-dream2-portrait.png) | [橫式](02-dream2-landscape.png) |
| 夢三・回不了頭 | [直式](03-dream3-portrait.png) | [橫式](03-dream3-landscape.png) |
| 線索①・已有鑰匙 | [直式](04-clue1-key-portrait.png) | [橫式](04-clue1-key-landscape.png) |
| 線索①・老林帶來鐵盒 | [直式](05-clue1-no-key-portrait.png) | [橫式](05-clue1-no-key-landscape.png) |
| 老林來訪 | [直式](06-visit-portrait.png) | [橫式](06-visit-landscape.png) |
| 線索②・二十年前的雨夜 | [直式](07-clue2-portrait.png) | [橫式](07-clue2-landscape.png) |
| 線索③・調查名單 | [直式](08-clue3-portrait.png) | [橫式](08-clue3-landscape.png) |
| 棋盤 HUD・父親線索 3／3 | [直式](09-clues-hud-portrait.png) | [橫式](09-clues-hud-landscape.png) |
| 認識對象列表 | [直式](10-meet-portrait.png) | [橫式](10-meet-landscape.png) |
| 交往選單與求婚按鈕 | [直式](11-dating-menu-portrait.png) | [橫式](11-dating-menu-landscape.png) |
| 都會約會題目 | [直式](12-date-question-portrait.png) | [橫式](12-date-question-landscape.png) |
| 求婚確認 | [直式](13-propose-confirm-portrait.png) | [橫式](13-propose-confirm-landscape.png) |
| 婚禮 CG 與對話 | [直式](14-wedding-portrait.png) | [橫式](14-wedding-landscape.png) |
| 結婚結算 | [直式](15-wedding-result-portrait.png) | [橫式](15-wedding-result-landscape.png) |
| 婚後家庭事件 | [直式](16-family-event-portrait.png) | [橫式](16-family-event-landscape.png) |
| 選擇②・告訴戀人或先不說 | [直式](17-family-choice-portrait.png) | [橫式](17-family-choice-landscape.png) |
| 打卡衝刺說明 | [直式](18-commute-intro-portrait.png) | [橫式](18-commute-intro-landscape.png) |
| 打卡衝刺遊戲中 | [直式](19-commute-play-portrait.png) | [橫式](19-commute-play-landscape.png) |
| 打卡衝刺 S 級結算 | [直式](20-commute-s-portrait.png) | [橫式](20-commute-s-landscape.png) |
| 打卡衝刺 C 級結算 | [直式](21-commute-c-portrait.png) | [橫式](21-commute-c-landscape.png) |

## 待製作美術

| 素材 | 規格 |
| --- | --- |
| 父親線索 CG | ①保險箱與合照、②老港埕茶行、③調查名單。每張各有男、女主角版，共 6 張。 |
| 父親夢境立繪 | 黃雨衣背影與回頭一組，三段夢境共用。 |
| 故事角色立繪 | 蔡伯、老林、阿源伯各至少一張，建議各有 2～3 種表情。 |
| 故事背景 | 書香街書店後間、老港埕靠河茶行、夜市後巷、家門雨夜與老家客廳。 |
| 晨曦市約會對象 | 8 位原創對象，每位 5 種表情與 1 張婚禮 CG。 |
| 打卡衝刺 | 男、女玩家各一張，另有路人、機車、街道背景及公司門口終點。 |
| 家庭事件插圖 | 可選。 |

故事背景的替換點是 `src/data/chenxi-story.ts` 的 `scenes`。約會名單沿用 `src/data/love-partners.ts`，婚禮取用對應 ID 的既有 CG。打卡衝刺以文字與 CSS 顯示角色及街道。
