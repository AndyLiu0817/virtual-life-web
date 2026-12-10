# 追獵者・巨獸形立繪驗收

## 畫面

截圖以核可的原始圖為對照。三種尺寸均檢查了完整頭尾、攻擊姿的嘴、名牌、血條及弱點列。動作截圖取自同一組 360 ms 戰鬥動畫，依序在 40、150、260 ms 擷取蓄力、攻擊及受擊。

| 畫面 | 390×844 | 360×780 | 1280×800 |
| --- | --- | --- | --- |
| 待機 | [390x844-idle.jpg](review/390x844-idle.jpg) | [360x780-idle.jpg](review/360x780-idle.jpg) | [1280x800-idle.jpg](review/1280x800-idle.jpg) |
| 蓄力 | [390x844-charge.jpg](review/390x844-charge.jpg) | [360x780-charge.jpg](review/360x780-charge.jpg) | [1280x800-charge.jpg](review/1280x800-charge.jpg) |
| 攻擊 | [390x844-attack.jpg](review/390x844-attack.jpg) | [360x780-attack.jpg](review/360x780-attack.jpg) | [1280x800-attack.jpg](review/1280x800-attack.jpg) |
| 受擊 | [390x844-hit.jpg](review/390x844-hit.jpg) | [360x780-hit.jpg](review/360x780-hit.jpg) | [1280x800-hit.jpg](review/1280x800-hit.jpg) |
| 勝利後、11-3 前的敗退 | [390x844-defeat.jpg](review/390x844-defeat.jpg) | [360x780-defeat.jpg](review/360x780-defeat.jpg) | [1280x800-defeat.jpg](review/1280x800-defeat.jpg) |
| 11-2 變身 | [390x844-transform.jpg](review/390x844-transform.jpg) | [360x780-transform.jpg](review/360x780-transform.jpg) | [1280x800-transform.jpg](review/1280x800-transform.jpg) |
| 缺檔剪影 | [390x844-missing.jpg](review/390x844-missing.jpg) | [360x780-missing.jpg](review/360x780-missing.jpg) | [1280x800-missing.jpg](review/1280x800-missing.jpg) |

第一階段裂稜對照圖為 [390x844-phase-one-lieleng.jpg](review/390x844-phase-one-lieleng.jpg)。[核可姿勢對照圖](../../art/boss/hunter/preview/poses_sheet.jpg)

## 顯示設定

- 本體左對齊，渲染寬度為對手框的 150%。五姿共用畫布比例與 y=760 基線。
- 橫式用原來的對手地面位置。直式採用畫布高度 86% 的上移設定，並以名牌下緣限制上移距離，讓碧絡在出招時也不遮到本體的臉。
- 勝利結果先存檔。敗退圖載妥時在戰鬥畫面顯示 900 ms，再進入 11-3。11-3 沿用原構圖。
- 動作沿用 360 ms，減少動態模式沿用受擊淡化。慢載及缺檔的流程都可繼續。

## 素材 MD5

八個檔案逐一與 `assets/hunter-body@95d8af66636b85b758c3d84243fb1fd305832991` 比對。

| 檔名 | MD5 |
| --- | --- |
| `README.md` | `e0a3db8f34b457a2a13fb21b51f1b528` |
| `hunter_body_attack.webp` | `0be61f0bd787569b71618f3178b23247` |
| `hunter_body_charge.webp` | `305472a2a5f4a0ba9b6acc5883b1521e` |
| `hunter_body_defeat.webp` | `fc3e3777da14fc170a2f1b97bf5286be` |
| `hunter_body_frames.json` | `93bccc4709f0b5dc09acc71fb57f89fd` |
| `hunter_body_hit.webp` | `523602d80f786be49b110d53600a0db6` |
| `hunter_body_idle.webp` | `dbb67a791f0e346815952df8f7fe6db0` |
| `preview/poses_sheet.jpg` | `5605abd83664d9b5ff80e69c2a2377ff` |
