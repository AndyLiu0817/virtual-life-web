# 靈獸升級與進化驗收

## 截圖

| 畫面 | 手機直式 | 電腦橫式 |
| --- | --- | --- |
| 靈獸頁・第一段 | [390×844](card-first-390x844.jpg) | [1280×720](card-first-1280x720.jpg) |
| 靈獸頁・第二段 | [390×844](card-second-390x844.jpg) | [1280×720](card-second-1280x720.jpg) |
| 靈獸頁・第三段 | [390×844](card-third-390x844.jpg) | [1280×720](card-third-1280x720.jpg) |
| 靈獸頁・Lv30 | [390×844](card-max-390x844.jpg) | [1280×720](card-max-1280x720.jpg) |
| 爍芯 → 炎弧・0.55 秒蓄力 | [390×844](fire-first-055-charge-390x844.jpg) | [1280×720](fire-first-055-charge-1280x720.jpg) |
| 爍芯 → 炎弧・1.25 秒白剪影 | [390×844](fire-first-125-silhouette-390x844.jpg) | [1280×720](fire-first-125-silhouette-1280x720.jpg) |
| 爍芯 → 炎弧・1.52 秒爆發 | [390×844](fire-first-152-burst-390x844.jpg) | [1280×720](fire-first-152-burst-1280x720.jpg) |
| 爍芯 → 炎弧・2.90 秒結果 | [390×844](fire-first-290-result-390x844.jpg) | [1280×720](fire-first-290-result-1280x720.jpg) |
| 炎弧 → 赫輪・0.55 秒蓄力 | [390×844](fire-second-055-charge-390x844.jpg) | [1280×720](fire-second-055-charge-1280x720.jpg) |
| 炎弧 → 赫輪・1.25 秒白剪影 | [390×844](fire-second-125-silhouette-390x844.jpg) | [1280×720](fire-second-125-silhouette-1280x720.jpg) |
| 炎弧 → 赫輪・1.52 秒爆發 | [390×844](fire-second-152-burst-390x844.jpg) | [1280×720](fire-second-152-burst-1280x720.jpg) |
| 炎弧 → 赫輪・2.90 秒結果 | [390×844](fire-second-290-result-390x844.jpg) | [1280×720](fire-second-290-result-1280x720.jpg) |
| 水・溟珠 → 澄幕 | [390×844](water-result-390x844.jpg) | [1280×720](water-result-1280x720.jpg) |
| 木・青縷 → 翠脈 | [390×844](wood-result-390x844.jpg) | [1280×720](wood-result-1280x720.jpg) |
| 雷・閃稜 → 雷環 | [390×844](thunder-result-390x844.jpg) | [1280×720](thunder-result-1280x720.jpg) |
| 土・埴圓 → 壘晶 | [390×844](earth-result-390x844.jpg) | [1280×720](earth-result-1280x720.jpg) |
| 戰鬥結算・靈獸升級 | [390×844](battle-settlement-390x844.jpg) | [1280×720](battle-settlement-1280x720.jpg) |
| 經過起點・一般升級 | [390×844](pass-start-390x844.jpg) | [1280×720](pass-start-1280x720.jpg) |

## PR #43 追加驗收截圖

| 畫面 | 手機直式 | 電腦橫式 |
| --- | --- | --- |
| 靈獸頁・第一段 | [390×844](review-card-first-390x844.jpg) | [1280×720](review-card-first-1280x720.jpg) |
| 靈獸頁・第二段 | [390×844](review-card-second-390x844.jpg) | [1280×720](review-card-second-1280x720.jpg) |
| 靈獸頁・第三段 | [390×844](review-card-third-390x844.jpg) | [1280×720](review-card-third-1280x720.jpg) |
| 進化結果 | [390×844](review-evolution-result-390x844.jpg) | [1280×720](review-evolution-result-1280x720.jpg) |
| 經過起點・升級閃光 | [390×844](review-pass-start-390x844.jpg) | [1280×720](review-pass-start-1280x720.jpg) |

## 固定種子試算

使用晨曦市棋盤、兩顆骰子、現行敵人等級和戰鬥結算。每組模擬 5,000 局，亂數種子為 `20261208`。第 15 回合結束時取得 Lv1 爍芯，岔路等機率選擇，踩戰鬥格一律以親自戰鬥獲勝結算。模型省略職業加成、捷運、神祇與影的對決。

| 每次經過起點升級數 | 第 60 回合等級中位數（中間 50%） | 第一次進化比例 | 首次進化回合中位數（中間 50%） | 到達 Lv20 |
| --- | --- | --- | --- | --- |
| 0 | Lv5（Lv4–6） | 0.0% | — | 0.0% |
| 1（定稿） | Lv11（Lv10–12） | 90.7%（4,537 局） | 52（48–55） | 0.0% |
| 2（對照） | Lv19（Lv17–21） | 100.0% | 37（34–40） | 41.5% |

每局覺醒後平均經過起點 8.77 次。定稿方案的首次進化中位數、中間 50% 區間及 Lv20 結果與規格的試算相同。這份試算採用固定的戰鬥獲勝假設。

在 repo 根目錄執行下列命令可重現試算。

```bash
npx esbuild docs/beast-growth/simulate.ts --bundle --platform=node --format=esm --outfile=/tmp/beast-pacing.mjs
node /tmp/beast-pacing.mjs
```
