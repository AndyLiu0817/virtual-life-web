# 第一批戰鬥逐格動作

手動普通攻擊，攜帶爍芯對戰黑幫手下丙的閃稜。出招畫面同時呈現閃稜受擊，受擊畫面取自閃稜還擊。

| 尺寸 | 主角 | 蓄力 | 出招 | 受擊 |
| --- | --- | --- | --- | --- |
| 390×844 | 男 | [boy-charge-portrait-390x844.jpg](./boy-charge-portrait-390x844.jpg) | [boy-attack-portrait-390x844.jpg](./boy-attack-portrait-390x844.jpg) | [boy-hit-portrait-390x844.jpg](./boy-hit-portrait-390x844.jpg) |
| 390×844 | 女 | [girl-charge-portrait-390x844.jpg](./girl-charge-portrait-390x844.jpg) | [girl-attack-portrait-390x844.jpg](./girl-attack-portrait-390x844.jpg) | [girl-hit-portrait-390x844.jpg](./girl-hit-portrait-390x844.jpg) |
| 360×780 | 男 | [boy-charge-portrait-360x780.jpg](./boy-charge-portrait-360x780.jpg) | [boy-attack-portrait-360x780.jpg](./boy-attack-portrait-360x780.jpg) | [boy-hit-portrait-360x780.jpg](./boy-hit-portrait-360x780.jpg) |
| 360×780 | 女 | [girl-charge-portrait-360x780.jpg](./girl-charge-portrait-360x780.jpg) | [girl-attack-portrait-360x780.jpg](./girl-attack-portrait-360x780.jpg) | [girl-hit-portrait-360x780.jpg](./girl-hit-portrait-360x780.jpg) |
| 1280×720 | 男 | [boy-charge-landscape-1280x720.jpg](./boy-charge-landscape-1280x720.jpg) | [boy-attack-landscape-1280x720.jpg](./boy-attack-landscape-1280x720.jpg) | [boy-hit-landscape-1280x720.jpg](./boy-hit-landscape-1280x720.jpg) |
| 1280×720 | 女 | [girl-charge-landscape-1280x720.jpg](./girl-charge-landscape-1280x720.jpg) | [girl-attack-landscape-1280x720.jpg](./girl-attack-landscape-1280x720.jpg) | [girl-hit-landscape-1280x720.jpg](./girl-hit-landscape-1280x720.jpg) |
| 1280×800 | 男 | [boy-charge-landscape-1280x800.jpg](./boy-charge-landscape-1280x800.jpg) | [boy-attack-landscape-1280x800.jpg](./boy-attack-landscape-1280x800.jpg) | [boy-hit-landscape-1280x800.jpg](./boy-hit-landscape-1280x800.jpg) |
| 1280×800 | 女 | [girl-charge-landscape-1280x800.jpg](./girl-charge-landscape-1280x800.jpg) | [girl-attack-landscape-1280x800.jpg](./girl-attack-landscape-1280x800.jpg) | [girl-hit-landscape-1280x800.jpg](./girl-hit-landscape-1280x800.jpg) |

重拍畫面可執行 `BATTLE_ANIM_SCREENSHOTS=docs/battle-anim npm run test:browser -- tests/browser/battle-animation.spec.ts`。

## 血條時序

以女主角和爍芯對戰閃稜。蓄力時雙方 HP 為 83／83、120／120。閃稜第一次受擊時扣至 102／120，女主角仍為 83／83。爍芯助攻後閃稜為 86／120，女主角直到閃稜還擊才扣至 78／83。

| 尺寸 | 主角蓄力 | 閃稜受擊 | 主角受擊 |
| --- | --- | --- | --- |
| 390×844 | [hp-charge-portrait-390x844.jpg](hp-charge-portrait-390x844.jpg) | [hp-opponent-hit-portrait-390x844.jpg](hp-opponent-hit-portrait-390x844.jpg) | [hp-hero-hit-portrait-390x844.jpg](hp-hero-hit-portrait-390x844.jpg) |
| 1280×720 | [hp-charge-landscape-1280x720.jpg](hp-charge-landscape-1280x720.jpg) | [hp-opponent-hit-landscape-1280x720.jpg](hp-opponent-hit-landscape-1280x720.jpg) | [hp-hero-hit-landscape-1280x720.jpg](hp-hero-hit-landscape-1280x720.jpg) |

重拍血條時序可執行 `BATTLE_HP_SCREENSHOTS=docs/battle-anim npm run test:browser -- tests/browser/battle-animation.spec.ts`。

## 第二批戰鬥逐格動作

女主角攜帶面向右的三階靈獸霆冕上場。我方霆冕沿用定稿的翻轉規則，敵方裂稜維持稿件朝向。「受擊」截圖取自霆冕助攻、敵方切換受擊姿並扣 HP 的同一刻。「還擊」截圖取自敵方出招、主角受擊的同一刻。

| 尺寸 | 敵方 | 受擊（霆冕助攻） | 還擊 |
| --- | --- | --- | --- |
| 390×844 | 赫輪（三階） | [batch2-helun-hit-portrait-390x844.jpg](batch2-helun-hit-portrait-390x844.jpg) | [batch2-helun-attack-portrait-390x844.jpg](batch2-helun-attack-portrait-390x844.jpg) |
| 390×844 | 曦樞 | [batch2-xishu-hit-portrait-390x844.jpg](batch2-xishu-hit-portrait-390x844.jpg) | [batch2-xishu-attack-portrait-390x844.jpg](batch2-xishu-attack-portrait-390x844.jpg) |
| 390×844 | 裂稜（黑幫手下甲） | [batch2-lieleng-hit-portrait-390x844.jpg](batch2-lieleng-hit-portrait-390x844.jpg) | [batch2-lieleng-attack-portrait-390x844.jpg](batch2-lieleng-attack-portrait-390x844.jpg) |
| 1280×720 | 赫輪（三階） | [batch2-helun-hit-landscape-1280x720.jpg](batch2-helun-hit-landscape-1280x720.jpg) | [batch2-helun-attack-landscape-1280x720.jpg](batch2-helun-attack-landscape-1280x720.jpg) |
| 1280×720 | 曦樞 | [batch2-xishu-hit-landscape-1280x720.jpg](batch2-xishu-hit-landscape-1280x720.jpg) | [batch2-xishu-attack-landscape-1280x720.jpg](batch2-xishu-attack-landscape-1280x720.jpg) |
| 1280×720 | 裂稜（黑幫手下甲） | [batch2-lieleng-hit-landscape-1280x720.jpg](batch2-lieleng-hit-landscape-1280x720.jpg) | [batch2-lieleng-attack-landscape-1280x720.jpg](batch2-lieleng-attack-landscape-1280x720.jpg) |

重拍第二批畫面可執行 `BATTLE_BATCH2_SCREENSHOTS=docs/battle-anim npm run test:browser -- tests/browser/battle-animation.spec.ts --grep 第二批`。
