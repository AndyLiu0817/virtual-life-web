# 未來人生・進行曲｜修正全職業棋盤走路動畫（32 組方向翻轉＋9 組重做）

## 背景
Andy 檢查後發現很多職業在棋盤上的走路動畫有問題：腳步變形，或左右方向錯誤。全面檢查 1–3 階 33 個職業（男女×前後共 132 組）後確認：**程式的方向邏輯與縮放沒有問題，問題都在走路圖檔本身**。

已修正並驗證通過的共 41 組、每組 8 幀，合計 **328 個 `104×192 RGBA .webp`**：
- **32 組水平翻轉**：女角 `front` 面向左（應面向右），或女角 `back` 往右走（應往左）。只做左右鏡像，內容不變。
- **9 組重做**：中途轉向／不是背面，或腳步融化、打結、外套變色。已重新製作並逐幀檢查。

這些檔案已放在分支 `assets/walk-animation-fix`（從 `main` 的 `3bd6afc` 切出）的相同路徑下，並附 `SPEC.md`（內容與本檔相同）。

## 請 Codex 做的事

### 1. 取得素材（位元組完全一致）
- 從分支 `assets/walk-animation-fix` 取出下列 41 組共 328 個檔案，放到 PR 分支的**相同路徑**：
  ```
  git fetch origin assets/walk-animation-fix
  git checkout origin/assets/walk-animation-fix -- art/jobs
  ```
  （`art/jobs` 在該分支只有這 328 個走路檔有變動，`jobs-manifest.json` 沒有變。）
- **必須位元組完全一致**：不要重新壓縮、轉檔、改尺寸、去背或再做任何影像處理。可用 MD5 比對確認：
  ```
  git diff --stat origin/assets/walk-animation-fix -- art/jobs   # 應無輸出
  ```
- **不要把 `SPEC.md` 併進 PR**（它只放在素材分支供參考）。

#### 32 組水平翻轉
- `art/jobs/assistant/walk/girl-back-{1..8}.webp`
- `art/jobs/assistant/walk/girl-front-{1..8}.webp`
- `art/jobs/athlete/walk/girl-front-{1..8}.webp`
- `art/jobs/beautician/walk/girl-front-{1..8}.webp`
- `art/jobs/chef/walk/girl-back-{1..8}.webp`
- `art/jobs/chef/walk/girl-front-{1..8}.webp`
- `art/jobs/clerk/walk/girl-back-{1..8}.webp`
- `art/jobs/clerk/walk/girl-front-{1..8}.webp`
- `art/jobs/cpa/walk/girl-front-{1..8}.webp`
- `art/jobs/engineer/walk/girl-front-{1..8}.webp`
- `art/jobs/engineer_asst/walk/girl-front-{1..8}.webp`
- `art/jobs/esports/walk/girl-front-{1..8}.webp`
- `art/jobs/guard/walk/girl-front-{1..8}.webp`
- `art/jobs/idol/walk/girl-front-{1..8}.webp`
- `art/jobs/lawyer/walk/girl-front-{1..8}.webp`
- `art/jobs/mechanic/walk/girl-front-{1..8}.webp`
- `art/jobs/parttime/walk/girl-back-{1..8}.webp`
- `art/jobs/parttime/walk/girl-front-{1..8}.webp`
- `art/jobs/photographer/walk/girl-front-{1..8}.webp`
- `art/jobs/programmer/walk/girl-front-{1..8}.webp`
- `art/jobs/psychologist/walk/girl-front-{1..8}.webp`
- `art/jobs/realtor/walk/girl-back-{1..8}.webp`
- `art/jobs/realtor/walk/girl-front-{1..8}.webp`
- `art/jobs/reporter/walk/girl-back-{1..8}.webp`
- `art/jobs/reporter/walk/girl-front-{1..8}.webp`
- `art/jobs/researcher/walk/girl-front-{1..8}.webp`
- `art/jobs/sales/walk/girl-front-{1..8}.webp`
- `art/jobs/social_worker/walk/girl-front-{1..8}.webp`
- `art/jobs/stylist/walk/girl-front-{1..8}.webp`
- `art/jobs/swat/walk/girl-front-{1..8}.webp`
- `art/jobs/teacher/walk/girl-front-{1..8}.webp`
- `art/jobs/warehouse/walk/girl-front-{1..8}.webp`

#### 9 組重做
- `art/jobs/cpa/walk/boy-back-{1..8}.webp`
- `art/jobs/detective/walk/boy-back-{1..8}.webp`
- `art/jobs/detective/walk/girl-back-{1..8}.webp`
- `art/jobs/entrepreneur/walk/boy-back-{1..8}.webp`
- `art/jobs/programmer/walk/girl-back-{1..8}.webp`
- `art/jobs/psychologist/walk/girl-back-{1..8}.webp`
- `art/jobs/teacher/walk/boy-back-{1..8}.webp`
- `art/jobs/warehouse/walk/boy-back-{1..8}.webp`
- `art/jobs/warehouse/walk/boy-front-{1..8}.webp`

### 2. 更新素材 MD5 清單
`tests/fixtures/batch4-assets.txt` 裡只有廚師女角的走路圖有列 MD5。請把下列 16 行**整行替換**成新值（格式：`路徑 尺寸 byte大小 MD5`，其他 117 行不動，總行數仍為 133）：

```
art/jobs/chef/walk/girl-back-1.webp 104x192 6942B f5b7b7143c68c13ce889e64506fc6516
art/jobs/chef/walk/girl-back-2.webp 104x192 7128B f01e70da7af5c474f76b74a4c8a69f85
art/jobs/chef/walk/girl-back-3.webp 104x192 6810B 19fdd71a9ced78a88111d2533f81a690
art/jobs/chef/walk/girl-back-4.webp 104x192 6892B 7ad58382c290054bf67b4222cc30f150
art/jobs/chef/walk/girl-back-5.webp 104x192 6990B 5c42092f1557f8b7a9d8bab919dba316
art/jobs/chef/walk/girl-back-6.webp 104x192 7320B 23152f6a0ab2180aa3d5832acc71e248
art/jobs/chef/walk/girl-back-7.webp 104x192 7256B 2b80ec59ba160c14f9a234227d8e45b0
art/jobs/chef/walk/girl-back-8.webp 104x192 7178B d1c28594098c78345430d3d35c2d574f
art/jobs/chef/walk/girl-front-1.webp 104x192 8214B 2c0d75157fa5916cb0d51c1b66ba077f
art/jobs/chef/walk/girl-front-2.webp 104x192 8128B 9b1497d053e991d4f3d9928479e59a4a
art/jobs/chef/walk/girl-front-3.webp 104x192 7356B 88f57b02493041c23d0e5247b99ae459
art/jobs/chef/walk/girl-front-4.webp 104x192 7632B 1704cb715f0ddae3fa930722dbd547a0
art/jobs/chef/walk/girl-front-5.webp 104x192 7682B 089df215e196e49a20c3aa118f8f5b26
art/jobs/chef/walk/girl-front-6.webp 104x192 7540B 966742cac13ee671d2cf97a46da71d58
art/jobs/chef/walk/girl-front-7.webp 104x192 7572B aacf25acbf015b208f0eeb84405bb5c7
art/jobs/chef/walk/girl-front-8.webp 104x192 7270B ea43038a758ee320fed694295850b453
```

若跑測試時發現還有其他測試或清單記錄了這 328 個檔案的 MD5／大小，也請同步更新成新檔的值，並在 PR 說明中列出。

### 3. 不要改程式邏輯
- **不要修改任何遊戲邏輯或方向計算程式碼**：`src/board-view.ts`、`src/chenxi-job-art.ts`、`src/data/chenxi-job-motion.ts` 等一律維持原狀。方向問題已在圖檔層修正。
- 除了上述 328 個圖檔和必要的 MD5 清單外，不要改其他檔案。

### 4. 驗證並開 PR
- 執行 `npm run lint`、`npm run build`、`npx vitest run`（特別確認 `tests/batch4-assets.test.ts` 全過），以及專案既有的其他相關測試，確認全部通過。
- 開 PR 到 `main`，PR 標題：`未來人生・進行曲｜修正全職業棋盤走路動畫（32 組方向翻轉＋9 組重做）`
- PR 說明請列出：替換的 328 個檔案數、MD5 清單更新的 16 行、各項檢查結果。

## 附錄：328 個檔案的 MD5（供比對）
```
art/jobs/assistant/walk/girl-back-1.webp 6286B 639e969412d3884ea7bae0f8856fe068
art/jobs/assistant/walk/girl-back-2.webp 6576B de7edbdcb0b1d107e04f173d9c641850
art/jobs/assistant/walk/girl-back-3.webp 6400B 734c9246910674e90c0332de0ac2a888
art/jobs/assistant/walk/girl-back-4.webp 6722B c266a4a3a7626a13fd2d5ca0e3729269
art/jobs/assistant/walk/girl-back-5.webp 7172B 8ec802b9b3bf1480de0d599d33e54093
art/jobs/assistant/walk/girl-back-6.webp 7180B 7508ddd94e073b0b8e7a255eae3acc72
art/jobs/assistant/walk/girl-back-7.webp 7092B 9572199f82b3481e55de17037bf2da5a
art/jobs/assistant/walk/girl-back-8.webp 6810B c706af9c4b34a54ec5f80095190ba325
art/jobs/assistant/walk/girl-front-1.webp 7898B aad805248fa93801faa8605aa40b2da3
art/jobs/assistant/walk/girl-front-2.webp 9162B 2589f59ee53ba973efa727b63c987fc0
art/jobs/assistant/walk/girl-front-3.webp 8996B 2311ba9b45ed4e707d5349d17f1f2358
art/jobs/assistant/walk/girl-front-4.webp 7520B 42cf1bd2fae95052fbf15168e57313cc
art/jobs/assistant/walk/girl-front-5.webp 8150B 0102b6f8ff1812a1fa925a32a16d283b
art/jobs/assistant/walk/girl-front-6.webp 8592B ae83d30df3196b3a2855060a93a0c178
art/jobs/assistant/walk/girl-front-7.webp 8650B c4e723962222274c4c6612bbba41a0d0
art/jobs/assistant/walk/girl-front-8.webp 8556B cfd18bc9420694f53fc39e14fc75c469
art/jobs/athlete/walk/girl-front-1.webp 7978B 8b2a393973200f115434d0f4c3e70cd5
art/jobs/athlete/walk/girl-front-2.webp 9590B 6c9e03f9d38299a88aea37156acafdaf
art/jobs/athlete/walk/girl-front-3.webp 9276B b3cdbdb4995cb522d60f365c8cec9235
art/jobs/athlete/walk/girl-front-4.webp 9450B 0d3c181e38824b55c3e71eafc32f489c
art/jobs/athlete/walk/girl-front-5.webp 8270B be3e16ade34e1c808a38160141f65b62
art/jobs/athlete/walk/girl-front-6.webp 8942B f2f73cc512bd0d8a284d703a2bc07e76
art/jobs/athlete/walk/girl-front-7.webp 9428B da693edb91bf123d357a92cf45b0df9b
art/jobs/athlete/walk/girl-front-8.webp 9282B 2a872aa1b92def9c388ea955034f08bc
art/jobs/beautician/walk/girl-front-1.webp 8214B 7024fb00e28881234746a224d5efae6d
art/jobs/beautician/walk/girl-front-2.webp 8450B 82fb2dabfb1082f188cce52286407024
art/jobs/beautician/walk/girl-front-3.webp 7692B baf6da9a5f514936e6b21fded8100200
art/jobs/beautician/walk/girl-front-4.webp 7938B ac8894772e645028bde5e7f3aaef6c76
art/jobs/beautician/walk/girl-front-5.webp 7440B e846b52b81861ea41e803ad7249d0815
art/jobs/beautician/walk/girl-front-6.webp 7720B c899b3eef4a835014944fe2def23fa79
art/jobs/beautician/walk/girl-front-7.webp 8008B 466885c63f840427a35e3791303ba753
art/jobs/beautician/walk/girl-front-8.webp 8420B de8bd47bc4233ed692289e33211efe0b
art/jobs/chef/walk/girl-back-1.webp 6942B f5b7b7143c68c13ce889e64506fc6516
art/jobs/chef/walk/girl-back-2.webp 7128B f01e70da7af5c474f76b74a4c8a69f85
art/jobs/chef/walk/girl-back-3.webp 6810B 19fdd71a9ced78a88111d2533f81a690
art/jobs/chef/walk/girl-back-4.webp 6892B 7ad58382c290054bf67b4222cc30f150
art/jobs/chef/walk/girl-back-5.webp 6990B 5c42092f1557f8b7a9d8bab919dba316
art/jobs/chef/walk/girl-back-6.webp 7320B 23152f6a0ab2180aa3d5832acc71e248
art/jobs/chef/walk/girl-back-7.webp 7256B 2b80ec59ba160c14f9a234227d8e45b0
art/jobs/chef/walk/girl-back-8.webp 7178B d1c28594098c78345430d3d35c2d574f
art/jobs/chef/walk/girl-front-1.webp 8214B 2c0d75157fa5916cb0d51c1b66ba077f
art/jobs/chef/walk/girl-front-2.webp 8128B 9b1497d053e991d4f3d9928479e59a4a
art/jobs/chef/walk/girl-front-3.webp 7356B 88f57b02493041c23d0e5247b99ae459
art/jobs/chef/walk/girl-front-4.webp 7632B 1704cb715f0ddae3fa930722dbd547a0
art/jobs/chef/walk/girl-front-5.webp 7682B 089df215e196e49a20c3aa118f8f5b26
art/jobs/chef/walk/girl-front-6.webp 7540B 966742cac13ee671d2cf97a46da71d58
art/jobs/chef/walk/girl-front-7.webp 7572B aacf25acbf015b208f0eeb84405bb5c7
art/jobs/chef/walk/girl-front-8.webp 7270B ea43038a758ee320fed694295850b453
art/jobs/clerk/walk/girl-back-1.webp 6928B ff1af8eb0c9b247b6d31c4e42a87c0e4
art/jobs/clerk/walk/girl-back-2.webp 7470B 5773b2dac273efba6d22ef1911a654e3
art/jobs/clerk/walk/girl-back-3.webp 7908B e3ec3e48800a7d1b4cc88922e35f670b
art/jobs/clerk/walk/girl-back-4.webp 7080B f0ac447620aa391576ba68810f04aafd
art/jobs/clerk/walk/girl-back-5.webp 7816B 9d3d59fcbc2beaa9062f0dc9ac19a035
art/jobs/clerk/walk/girl-back-6.webp 8146B fe2ea311ee0bfa6ea9357f5429d80b67
art/jobs/clerk/walk/girl-back-7.webp 7804B e51b1e3e4092ddf3318918153f0f1d0d
art/jobs/clerk/walk/girl-back-8.webp 7562B 3dedcffb184f6a82edde59002fbda2f1
art/jobs/clerk/walk/girl-front-1.webp 8152B 80ff3f761c2cb09919f58e1bec7549f1
art/jobs/clerk/walk/girl-front-2.webp 9546B 6482d20882213e6285a397d8eec6c4d4
art/jobs/clerk/walk/girl-front-3.webp 9170B c68b50eef8d0611afd80983399977ca4
art/jobs/clerk/walk/girl-front-4.webp 9152B 1c9e69e0de381cbffc173fe16d2bf3d8
art/jobs/clerk/walk/girl-front-5.webp 8888B 2cfe37851c41de59e4dd40dfd89dcc51
art/jobs/clerk/walk/girl-front-6.webp 8970B af2d9c32dc06f75bceee9e8d158a490a
art/jobs/clerk/walk/girl-front-7.webp 8960B c09b6f3ddf2d9b55ddf8ea1cc049e0f6
art/jobs/clerk/walk/girl-front-8.webp 9062B 484a7228308e634e10291af74e94d863
art/jobs/cpa/walk/boy-back-1.webp 6106B d308b8728429687ef62c649712f57265
art/jobs/cpa/walk/boy-back-2.webp 5612B 6e2ffc0dcebdf44b9399057eb27ffc75
art/jobs/cpa/walk/boy-back-3.webp 6042B 25f384f94081ac6581490964117ab69e
art/jobs/cpa/walk/boy-back-4.webp 6458B d294898dc54ff380568d350c9fd85b80
art/jobs/cpa/walk/boy-back-5.webp 6772B c542ff6d1028eea5c93b1cacab5f87c0
art/jobs/cpa/walk/boy-back-6.webp 6576B 5f4a33d3e4bf0c8732ee7f048953617a
art/jobs/cpa/walk/boy-back-7.webp 6342B ab29fe4a0257817882b520cf3925bf8a
art/jobs/cpa/walk/boy-back-8.webp 6212B ab6e82893a48da551d24f833925a3bd9
art/jobs/cpa/walk/girl-front-1.webp 8224B e68cde8e94df080d17238491739e9930
art/jobs/cpa/walk/girl-front-2.webp 8946B db984963a83842c3314e4a91eacb0b5a
art/jobs/cpa/walk/girl-front-3.webp 8418B 636fff185889fcfdf32ce025a9941fbf
art/jobs/cpa/walk/girl-front-4.webp 8594B e1958c253bfd5f8736212abb1c1fa756
art/jobs/cpa/walk/girl-front-5.webp 7940B 043313d99dc9e222b7a93955fca0eb50
art/jobs/cpa/walk/girl-front-6.webp 8226B 58b5139a10621610136a1075678e38d5
art/jobs/cpa/walk/girl-front-7.webp 8538B a2f0a09013e1ff5101dfb933fb55adc4
art/jobs/cpa/walk/girl-front-8.webp 8586B f98465023278d52497b840029cf5e548
art/jobs/detective/walk/boy-back-1.webp 7438B cef81ce1085224a26f28df36ae96edb7
art/jobs/detective/walk/boy-back-2.webp 6936B 927f61fd9832b4ef1962f08bdb82e2f8
art/jobs/detective/walk/boy-back-3.webp 7550B e8661f93ce1fb6a5b87c12678fcc0343
art/jobs/detective/walk/boy-back-4.webp 7720B 140291448197495cd9b03247db0c8b59
art/jobs/detective/walk/boy-back-5.webp 7858B 34b5fd969a920384233ca6200290be6e
art/jobs/detective/walk/boy-back-6.webp 7866B b272ce9b047e908480cb3b43e660e93f
art/jobs/detective/walk/boy-back-7.webp 7580B e87c48ac9fba7d6d69a4a4128dd14f5c
art/jobs/detective/walk/boy-back-8.webp 7742B 177d53a196693b24fbc452c95c821e00
art/jobs/detective/walk/girl-back-1.webp 7354B bc52123e96ebd8377f33f1764e3064ca
art/jobs/detective/walk/girl-back-2.webp 7252B a293cfe2e243decff2ea4f13b9afd367
art/jobs/detective/walk/girl-back-3.webp 7542B 7c1a701d36379e711e1f5cbc0bc55c03
art/jobs/detective/walk/girl-back-4.webp 7282B 858682341021d00a2b4d6faba197a7a5
art/jobs/detective/walk/girl-back-5.webp 8624B 5b37d2759e0e968e2f2e994fda907a68
art/jobs/detective/walk/girl-back-6.webp 8876B 7b50440733f2f0f1a52ff0da1e0f3ae7
art/jobs/detective/walk/girl-back-7.webp 8216B ebb501a2542044ef384fce8ae373d1f4
art/jobs/detective/walk/girl-back-8.webp 6966B 05f11ef3fddde4f0eb65557d258abd8d
art/jobs/engineer/walk/girl-front-1.webp 8392B 3e217686772a30333ffbbf599926abe0
art/jobs/engineer/walk/girl-front-2.webp 9358B bbf49dc4846dc5cc8dfabee62730d679
art/jobs/engineer/walk/girl-front-3.webp 9400B cbbd43fd05a062bacb80a6032a3f40c9
art/jobs/engineer/walk/girl-front-4.webp 9400B 6c4f7a85aaf7a59471109837a707f595
art/jobs/engineer/walk/girl-front-5.webp 9006B 8e62623e2c6b94513efa7298e0df974a
art/jobs/engineer/walk/girl-front-6.webp 9138B bf5b9708062f0f95fa8504a5cfb36dda
art/jobs/engineer/walk/girl-front-7.webp 9626B 6bb52f91a5a8c68cc595c09530588aa6
art/jobs/engineer/walk/girl-front-8.webp 9502B 2783ff30a8aeee3e90be0fae230823d2
art/jobs/engineer_asst/walk/girl-front-1.webp 7712B 5e1dc87f28c0a93072bf56be8d3cd290
art/jobs/engineer_asst/walk/girl-front-2.webp 6678B b1971844110e902d0e61bf8ea1a77a9f
art/jobs/engineer_asst/walk/girl-front-3.webp 6286B 5f85668421c7a20cc2148fcb5f5b9352
art/jobs/engineer_asst/walk/girl-front-4.webp 6536B a7abab348d4e4b717da00498f8ef07f4
art/jobs/engineer_asst/walk/girl-front-5.webp 6336B 879381dc8f3fd93df6ed58e0facab841
art/jobs/engineer_asst/walk/girl-front-6.webp 6426B eb0d1be437bdd0ba1a3ede0c5f345a0e
art/jobs/engineer_asst/walk/girl-front-7.webp 6610B 9b1fb7d48d379fd2358f477be180f0df
art/jobs/engineer_asst/walk/girl-front-8.webp 6494B dfd8b09ded604165f19db982a426d09c
art/jobs/entrepreneur/walk/boy-back-1.webp 6942B 7bd750afe46a0a1853e5c9b70298992a
art/jobs/entrepreneur/walk/boy-back-2.webp 7158B 715543f16243463234f365e5a144681e
art/jobs/entrepreneur/walk/boy-back-3.webp 6902B c6fd204c991f768e4e568358750ae2bc
art/jobs/entrepreneur/walk/boy-back-4.webp 6076B 6162d06489e679a7c6f7e4af8d3daa48
art/jobs/entrepreneur/walk/boy-back-5.webp 6844B 8dff7544bebcd059c224d7930c188ef7
art/jobs/entrepreneur/walk/boy-back-6.webp 7758B 638d667ba436e51121b34888a1492ccf
art/jobs/entrepreneur/walk/boy-back-7.webp 7350B 87c78e9af1be6c964dd55b6d62757cf3
art/jobs/entrepreneur/walk/boy-back-8.webp 5966B a75857aa8e8b10d7f59c53ed477eb7cb
art/jobs/esports/walk/girl-front-1.webp 8472B 435a007ff7ccc590a5e70de1b2405c21
art/jobs/esports/walk/girl-front-2.webp 8204B d90897a4109b2ac6054c0af00f953d19
art/jobs/esports/walk/girl-front-3.webp 8668B e9d617e4131ee52b885e7fd645294acc
art/jobs/esports/walk/girl-front-4.webp 8854B f7e5935e9ec89345691b14b4213990f6
art/jobs/esports/walk/girl-front-5.webp 8556B 4e3237243b9da0fb17c0f134748fb023
art/jobs/esports/walk/girl-front-6.webp 9076B 227ae070f86b70e245b5f826be900c50
art/jobs/esports/walk/girl-front-7.webp 8160B f8d64a05ddb22de260a68e2b26e25ccd
art/jobs/esports/walk/girl-front-8.webp 10204B 1a2d0f059d7ccd39806d63944e2c75f1
art/jobs/guard/walk/girl-front-1.webp 7552B e33cfde8e2df23ca6af6fb863fd77844
art/jobs/guard/walk/girl-front-2.webp 6610B a02e8aa8690a77345baada8bc6a5e982
art/jobs/guard/walk/girl-front-3.webp 6948B 3a7181bff897eb8dfdffe23687f8be33
art/jobs/guard/walk/girl-front-4.webp 7068B 6bd7586104f02eb85f7ef4bb3ee5c44e
art/jobs/guard/walk/girl-front-5.webp 7408B 1648616dd8f47767c39765baf767b830
art/jobs/guard/walk/girl-front-6.webp 8568B 2e108ef5464f005f2836f53dbd23bab6
art/jobs/guard/walk/girl-front-7.webp 8954B 128accabe38c27869bdbc8c8e76d88bc
art/jobs/guard/walk/girl-front-8.webp 8916B 87f249702c24b6dadffc325098020187
art/jobs/idol/walk/girl-front-1.webp 9276B 4de8e9542600f663f3f2e9341ecaf28a
art/jobs/idol/walk/girl-front-2.webp 11080B fafd5450fcbb39405ceeb8827c767a6b
art/jobs/idol/walk/girl-front-3.webp 11078B b95f7cf6709097d69a4de752b0d15e6f
art/jobs/idol/walk/girl-front-4.webp 11216B 69bab2b8ecb020cd339cbfdcbfd25936
art/jobs/idol/walk/girl-front-5.webp 9700B 3449b2c8a5d40ad64c576b624deb61bf
art/jobs/idol/walk/girl-front-6.webp 9320B 2129464fb3103b36053abe79ee4e599f
art/jobs/idol/walk/girl-front-7.webp 9314B 6e2ee59986e3b850eb65f10987b2088d
art/jobs/idol/walk/girl-front-8.webp 9312B 919c01b28f22ccaaefd117b2834ad489
art/jobs/lawyer/walk/girl-front-1.webp 7898B ecc80b141c97312f4d5761b3bf0455f4
art/jobs/lawyer/walk/girl-front-2.webp 8658B d02d88bab3270177f318a7ef78b3a028
art/jobs/lawyer/walk/girl-front-3.webp 8272B 292e1d12de9bf5bfe2d9edd9100e53dd
art/jobs/lawyer/walk/girl-front-4.webp 8674B ba6b9bdfe3364534ef8e8f6883b165e9
art/jobs/lawyer/walk/girl-front-5.webp 8128B a5ad834a3bcbd0a69bcc006ebc32bb35
art/jobs/lawyer/walk/girl-front-6.webp 8294B 0cbf754ddb18d4c464f332fd69d97fea
art/jobs/lawyer/walk/girl-front-7.webp 8622B 7b7b3b85ec77456ef041b3e217d30367
art/jobs/lawyer/walk/girl-front-8.webp 8634B f0a0b1ae418d5882afb7babcbe3afd3c
art/jobs/mechanic/walk/girl-front-1.webp 10152B b2daee44d5bcba1b2aa229a45d0f2b9b
art/jobs/mechanic/walk/girl-front-2.webp 11836B 1f926bba7750a2105b05f4387b088a24
art/jobs/mechanic/walk/girl-front-3.webp 11512B 0d4ab91de8f0d77fd8473e812ad653ae
art/jobs/mechanic/walk/girl-front-4.webp 11862B 2042ba686c02ec5623fab90bcce89074
art/jobs/mechanic/walk/girl-front-5.webp 10776B 20e449594a96f8cc8008f75e09d088cb
art/jobs/mechanic/walk/girl-front-6.webp 11246B 790aa92728360c8f0c2df0e7af5777d0
art/jobs/mechanic/walk/girl-front-7.webp 11330B 46f181ac84a8bb9f9094dea543e39088
art/jobs/mechanic/walk/girl-front-8.webp 10718B 56ac9e693fd3417ab61541c5fbf0c0c7
art/jobs/parttime/walk/girl-back-1.webp 7428B df6187c192fb68a4ae15d98e736d939a
art/jobs/parttime/walk/girl-back-2.webp 7748B 4248778fd6aa1107fd41d04fef822bcc
art/jobs/parttime/walk/girl-back-3.webp 7548B 2d0a290c302526409fe94ea908217b10
art/jobs/parttime/walk/girl-back-4.webp 7514B 84d4ed2a1d4e128f460765b23beeea24
art/jobs/parttime/walk/girl-back-5.webp 7244B ba3869e4262f92479f4933e41c11025e
art/jobs/parttime/walk/girl-back-6.webp 7524B c1e0aecc8d072e82c8e6655fba8e333a
art/jobs/parttime/walk/girl-back-7.webp 7478B 8659e644a4c7b0fb05bd3c105ca6dc76
art/jobs/parttime/walk/girl-back-8.webp 7390B 51bea38a0dc7b9590b44e4586a1c4a44
art/jobs/parttime/walk/girl-front-1.webp 8284B a3e1a6ee0825f7f3e224cd302ce4c9a6
art/jobs/parttime/walk/girl-front-2.webp 7858B 71c751a462c86ff64a2ec07d8d67cf60
art/jobs/parttime/walk/girl-front-3.webp 7968B c4f921cc1a5c16f21aa7f1edafb1e719
art/jobs/parttime/walk/girl-front-4.webp 7946B ab1933eba6c4c8e2a82709cf093edf5d
art/jobs/parttime/walk/girl-front-5.webp 7882B a9e8280ed9d565a4beb492d69725e23b
art/jobs/parttime/walk/girl-front-6.webp 8072B 6966c12889e1d865bc954488cf129690
art/jobs/parttime/walk/girl-front-7.webp 7940B 4969a8a094a8556d1332ec21acb113a1
art/jobs/parttime/walk/girl-front-8.webp 7992B d00f7ab296059e18787fbc7757ed2644
art/jobs/photographer/walk/girl-front-1.webp 9326B aedfc81daae556e1fb4ccb2de01eed5c
art/jobs/photographer/walk/girl-front-2.webp 9214B e695f67aa2e5d534cd5784b3a42e28fc
art/jobs/photographer/walk/girl-front-3.webp 9764B 6af95fc99f8f32f5a331459e02a0d3a2
art/jobs/photographer/walk/girl-front-4.webp 9382B 4cb27cee0051ea093ba329d776a20022
art/jobs/photographer/walk/girl-front-5.webp 8780B 2dd39bb2686f50438aa3d6f796b94a90
art/jobs/photographer/walk/girl-front-6.webp 8906B 8737b55f53bc5103459cca5e1eac3a32
art/jobs/photographer/walk/girl-front-7.webp 9236B ca4a73df3f8a9ba749b22164bd3d87dc
art/jobs/photographer/walk/girl-front-8.webp 8914B 4c4e5276d82840e714d2e78617ac6c98
art/jobs/programmer/walk/girl-back-1.webp 7572B 4e13c47ba6c39fe1f89870cb69b25167
art/jobs/programmer/walk/girl-back-2.webp 6502B 7bd6ae2de11e9f86cc9a751f875daf1a
art/jobs/programmer/walk/girl-back-3.webp 7350B 8cfa01b27e711fcff0210e7d90465b29
art/jobs/programmer/walk/girl-back-4.webp 7500B a9f2ffa9e0acf5f04631c2db432609d6
art/jobs/programmer/walk/girl-back-5.webp 7162B 0ab5aaab41ef44a72c966f73c961d32f
art/jobs/programmer/walk/girl-back-6.webp 6916B 4c8c574083e541066d267721f7d9e77e
art/jobs/programmer/walk/girl-back-7.webp 7084B 30a9708f72ce7b9845dcda7e5131e2a2
art/jobs/programmer/walk/girl-back-8.webp 7978B fe9b51bf00b4f4cde060f932fcc087a6
art/jobs/programmer/walk/girl-front-1.webp 8326B 00ec554e030067db2d713cfe1bd55d8b
art/jobs/programmer/walk/girl-front-2.webp 9352B a3b99a5f30befed9f843a675e906522a
art/jobs/programmer/walk/girl-front-3.webp 8810B f0c73525f3590dbae1864af2fc7fb1c2
art/jobs/programmer/walk/girl-front-4.webp 9068B a9ad524c22cfd17d82183220e39a6861
art/jobs/programmer/walk/girl-front-5.webp 8468B 6e0f5648bb2be931ad8d1012f7e09d3b
art/jobs/programmer/walk/girl-front-6.webp 8616B b308f5213d874d97c63811e4f129bb89
art/jobs/programmer/walk/girl-front-7.webp 8910B dd01bf4ebe994936aa73a6c278de9d44
art/jobs/programmer/walk/girl-front-8.webp 8760B 3cc731ec47a0846f060e5f348e3fef77
art/jobs/psychologist/walk/girl-back-1.webp 6002B ed04215d253bc29b9f00fb1064c50b11
art/jobs/psychologist/walk/girl-back-2.webp 7286B 0c09145403f664d23dd5d30681a1560e
art/jobs/psychologist/walk/girl-back-3.webp 7288B 0dacc2684cebc2a9f5afa6d1387f2ec5
art/jobs/psychologist/walk/girl-back-4.webp 6530B 50517faa2deac602873f77ebad9267dc
art/jobs/psychologist/walk/girl-back-5.webp 7936B 543779006d99888b527b57634c66dd84
art/jobs/psychologist/walk/girl-back-6.webp 6542B 03733a47c76689751ce4da949f336e07
art/jobs/psychologist/walk/girl-back-7.webp 7358B 98a2084d489e4d96de90c4dbec32c60a
art/jobs/psychologist/walk/girl-back-8.webp 7454B 7982189a58b987ec06e96c0d60b63ed4
art/jobs/psychologist/walk/girl-front-1.webp 7568B e9e3b1e763ed0dd4814c93363e24d0b9
art/jobs/psychologist/walk/girl-front-2.webp 9014B cbc5b02d0920d7fa59a949cfd82e66c1
art/jobs/psychologist/walk/girl-front-3.webp 8916B 97194c609e443900f471c2868589d753
art/jobs/psychologist/walk/girl-front-4.webp 9072B 0c0c0064450c31ffd3d7f1dab1e8f9d7
art/jobs/psychologist/walk/girl-front-5.webp 7696B acded5a82235dceeb7c8661671456d56
art/jobs/psychologist/walk/girl-front-6.webp 8232B 27bb3e4500675b0b716394e6a6ad88e0
art/jobs/psychologist/walk/girl-front-7.webp 8226B 4fb603bedc7c44b937a3df24ea8c29a1
art/jobs/psychologist/walk/girl-front-8.webp 8048B 342690078e1d21bf90c3bbc5c278faec
art/jobs/realtor/walk/girl-back-1.webp 7806B 401fd39b9d5f15a6f558075c8df194fd
art/jobs/realtor/walk/girl-back-2.webp 7028B 6314abfd245574b7c038106f381926fb
art/jobs/realtor/walk/girl-back-3.webp 7914B af735fcf330a956108dff32fed001b07
art/jobs/realtor/walk/girl-back-4.webp 7526B a025a11a92201ffdc7f1d51ac2c0ca9f
art/jobs/realtor/walk/girl-back-5.webp 7580B 70681beecc18b36f2a1b2849e5e81944
art/jobs/realtor/walk/girl-back-6.webp 7864B f9add6dc67c27e9c31c6bafb48391dad
art/jobs/realtor/walk/girl-back-7.webp 7874B 71ee1971b2f0159756f4275ad4eeb910
art/jobs/realtor/walk/girl-back-8.webp 7932B fe84874eda4dd355975b9a6ee0a7ed1b
art/jobs/realtor/walk/girl-front-1.webp 7976B 017ea488b41d18f17dbd06a6a4bd869a
art/jobs/realtor/walk/girl-front-2.webp 8696B a6f83a2c11bf14eca539afec33ff98e4
art/jobs/realtor/walk/girl-front-3.webp 8484B f7953e454e675c56863eed5ea8f27bdd
art/jobs/realtor/walk/girl-front-4.webp 8440B 965d8f8d9466fb9dedec680c4889a9b4
art/jobs/realtor/walk/girl-front-5.webp 8198B c77c336d3546f1f037d774e0f1260fa2
art/jobs/realtor/walk/girl-front-6.webp 8692B b49168ac589d586f2b684d88ee26ebda
art/jobs/realtor/walk/girl-front-7.webp 8940B ca44ed370125d18b254c3a4d39940e46
art/jobs/realtor/walk/girl-front-8.webp 8764B ed394e8e0aedd652a04896999dbf178f
art/jobs/reporter/walk/girl-back-1.webp 7102B 864d19949373610c509b2d43d85d24ea
art/jobs/reporter/walk/girl-back-2.webp 7414B dd1b8f33072b9b132ec76c688eac66bf
art/jobs/reporter/walk/girl-back-3.webp 8416B 3a5a94fa53e2e4e1c293f8abd7d3c8dc
art/jobs/reporter/walk/girl-back-4.webp 8464B dfb0bf97955208a5ecca875da63046a1
art/jobs/reporter/walk/girl-back-5.webp 8760B 9b49dc872b5f0b54ed6d3c33ce643015
art/jobs/reporter/walk/girl-back-6.webp 9060B b885003e71ea2748308d69b268dfe87e
art/jobs/reporter/walk/girl-back-7.webp 8600B fb0a8232d1e88ad4034194d77bd9e3a9
art/jobs/reporter/walk/girl-back-8.webp 8536B d29ae225919db2fa9867775db237f9d4
art/jobs/reporter/walk/girl-front-1.webp 8202B d7a4481ec252c77e64faa1709a86b4c2
art/jobs/reporter/walk/girl-front-2.webp 8886B 1445f5b728b8196ba4cc6ab5ba4e92c4
art/jobs/reporter/walk/girl-front-3.webp 8644B c0f4370bc11921d329792882459a19a8
art/jobs/reporter/walk/girl-front-4.webp 9020B 956361c2892bcfb2c26e7ce335975c0e
art/jobs/reporter/walk/girl-front-5.webp 8360B 53d90a28ffcc82a231625a165fa2627e
art/jobs/reporter/walk/girl-front-6.webp 8670B 97ecfe3a24863a438554c3801d269fb1
art/jobs/reporter/walk/girl-front-7.webp 8940B ce35a300a4fbd3b8e11e96a0efc0f4a0
art/jobs/reporter/walk/girl-front-8.webp 9062B c340f1a0dc826864b275a13ce8c28d3d
art/jobs/researcher/walk/girl-front-1.webp 7120B 3a1561d286a3f40a0b3be897578b4d15
art/jobs/researcher/walk/girl-front-2.webp 8788B 448ca38a77522991b6c3a8aad82310aa
art/jobs/researcher/walk/girl-front-3.webp 8662B 7ce69947f414a5a8d1ce532d834b5eb3
art/jobs/researcher/walk/girl-front-4.webp 8518B 8bb0fd4433ee942bd138f52d983c4e24
art/jobs/researcher/walk/girl-front-5.webp 8394B a3640a8b0a25277c950eeeaee7db6310
art/jobs/researcher/walk/girl-front-6.webp 8404B ac66f5323f510b67bc453920f66f1443
art/jobs/researcher/walk/girl-front-7.webp 8638B e55636b01cea23c76a718330ae9ccd3b
art/jobs/researcher/walk/girl-front-8.webp 8126B fab1fb0d3c55dabd73df758549217af0
art/jobs/sales/walk/girl-front-1.webp 7608B 0691f96a2daddffaaf82b788c3e8237e
art/jobs/sales/walk/girl-front-2.webp 8568B 14a2c33572d8c6bf1c41cb96d6725a52
art/jobs/sales/walk/girl-front-3.webp 8438B 5ee0b720462537964186701cbc5e8685
art/jobs/sales/walk/girl-front-4.webp 8530B 14be0128c06ddffcffb6fd8eb8beafb8
art/jobs/sales/walk/girl-front-5.webp 7886B 39794908b8b1d9b38b687840002b02bb
art/jobs/sales/walk/girl-front-6.webp 8274B 3e96f3ed77c2c84a99f72e3e665abbb3
art/jobs/sales/walk/girl-front-7.webp 8472B 29b614a11638db8e92e7acca8231c5e3
art/jobs/sales/walk/girl-front-8.webp 8388B 4744067f394cecf8d36b11998ad40fab
art/jobs/social_worker/walk/girl-front-1.webp 8158B 31a6f858a7c227dd2c5aaf8668fdde8a
art/jobs/social_worker/walk/girl-front-2.webp 7982B 578f00fa4a40dc7505fe5780ad15fccc
art/jobs/social_worker/walk/girl-front-3.webp 7764B ffd6f63d5117200e382d760af0d2a51b
art/jobs/social_worker/walk/girl-front-4.webp 8052B 8b3c441ce91a527fc4be5044ab63dcfa
art/jobs/social_worker/walk/girl-front-5.webp 7786B 32bf37beef4dfbe1ee24c83d5e8a4e8a
art/jobs/social_worker/walk/girl-front-6.webp 7916B a158a4b432272bdf3dc6e95608b84d1b
art/jobs/social_worker/walk/girl-front-7.webp 8568B 7c170fb08d16fc4af7410365ccc9193c
art/jobs/social_worker/walk/girl-front-8.webp 8414B c57ebc8a6e04c014b2802c2f7908bcb6
art/jobs/stylist/walk/girl-front-1.webp 8622B 76e3c2aaefb1b2a81b89c81a44155db7
art/jobs/stylist/walk/girl-front-2.webp 10090B eba2542d8861ab1ed70c31e72acb1d98
art/jobs/stylist/walk/girl-front-3.webp 9578B 422c4713d551ad7ddf89f561012c127f
art/jobs/stylist/walk/girl-front-4.webp 9848B 4396e83bc38e01151a841cc33c0ff89d
art/jobs/stylist/walk/girl-front-5.webp 7948B 1b687d95e1f04daa174925bd8b300dd8
art/jobs/stylist/walk/girl-front-6.webp 9134B d9bab6464c7b5ec0d172aa547e775d8f
art/jobs/stylist/walk/girl-front-7.webp 9292B b81ba54ddef7901a4cda541b0451fd18
art/jobs/stylist/walk/girl-front-8.webp 9072B b8018c08f7bacc948cad1219886dc9f8
art/jobs/swat/walk/girl-front-1.webp 8546B 1e4f92b79ace2d5e4c468c3331ef42e8
art/jobs/swat/walk/girl-front-2.webp 8866B 228f405c31a4b684b87e93583f65db54
art/jobs/swat/walk/girl-front-3.webp 7676B 94dab9e2f6f9a9a3da2b9aed9d35918e
art/jobs/swat/walk/girl-front-4.webp 8346B 37d2712b8fdd6077b38118fa1108c9d7
art/jobs/swat/walk/girl-front-5.webp 7938B 622499f84234e7df71e63d7a5ba65b30
art/jobs/swat/walk/girl-front-6.webp 8152B f43b755696644a6dda72a17fbf76f2e8
art/jobs/swat/walk/girl-front-7.webp 8060B 2c041036c25ae7562275f1e73646d1a4
art/jobs/swat/walk/girl-front-8.webp 9040B e4af6d9cfdb282ab6ee27cff51080e95
art/jobs/teacher/walk/boy-back-1.webp 6156B 121d7360ea5c735ca023c05741531d0d
art/jobs/teacher/walk/boy-back-2.webp 6500B c94b8c20e9af3e5c692af08320aaef47
art/jobs/teacher/walk/boy-back-3.webp 6108B a4887ce08105f2530de52c06f7edd5c2
art/jobs/teacher/walk/boy-back-4.webp 5796B 1357fabc8efa7f90ed3bde51c3d9f08d
art/jobs/teacher/walk/boy-back-5.webp 5526B 1c0c141daf5fbaf8c15a4c51b265a2fb
art/jobs/teacher/walk/boy-back-6.webp 6500B 803dc191ab7822dbbd05b2c0712ec29c
art/jobs/teacher/walk/boy-back-7.webp 6244B b85d85f6716e4c74d40424d174944b32
art/jobs/teacher/walk/boy-back-8.webp 5428B 9020b15c2546c49cf934658cd3c5406e
art/jobs/teacher/walk/girl-front-1.webp 8410B 70e8b226a1bf0636c3666fd31fff7fe4
art/jobs/teacher/walk/girl-front-2.webp 8416B 6e2368a6d60b42824ed33d4704e002ff
art/jobs/teacher/walk/girl-front-3.webp 8766B 73fbd789e2b6895e08af318ec931f155
art/jobs/teacher/walk/girl-front-4.webp 9136B dee75ce99a453d43b61248645033846b
art/jobs/teacher/walk/girl-front-5.webp 9330B 3c2195e9eff6f67f715791a239e6ccac
art/jobs/teacher/walk/girl-front-6.webp 9036B 30952fe9a494b902d174dfd04b36deeb
art/jobs/teacher/walk/girl-front-7.webp 9218B 3d3d0249c18ed79f0b8f969ead090531
art/jobs/teacher/walk/girl-front-8.webp 8950B 591c0d6f85ab24a89c0fa50393c5c764
art/jobs/warehouse/walk/boy-back-1.webp 7200B 0728e5ece753b798f056796c4303eafd
art/jobs/warehouse/walk/boy-back-2.webp 7008B 208de9ceecd39423b03d7e492e0d84e1
art/jobs/warehouse/walk/boy-back-3.webp 6890B b9c2e8f952f1323b45c6efb85ae1870d
art/jobs/warehouse/walk/boy-back-4.webp 6754B 994f7b5782842bcba3fed369ac280a74
art/jobs/warehouse/walk/boy-back-5.webp 7724B e3d27287ef477547fdc61b16fa9bbfc4
art/jobs/warehouse/walk/boy-back-6.webp 7388B 1a3ecb890d073662bd0a1c6394d8422b
art/jobs/warehouse/walk/boy-back-7.webp 6546B 7179ff44e306cf19a7c657d1f9f8a33b
art/jobs/warehouse/walk/boy-back-8.webp 6714B 0dda825fca7f3c2175d2d2e09e000dd5
art/jobs/warehouse/walk/boy-front-1.webp 7394B 4f3c5c121476a619aaef3399ccf3f611
art/jobs/warehouse/walk/boy-front-2.webp 7256B 14f1c39d91f3fc0f2fb3abcf076ff246
art/jobs/warehouse/walk/boy-front-3.webp 6960B 232387a0e06fb76f9343edae0ea95493
art/jobs/warehouse/walk/boy-front-4.webp 7630B 2222cfa6434a0bb765c029908db5cbf2
art/jobs/warehouse/walk/boy-front-5.webp 7176B b02aa5c6a70d15196be871b927a83938
art/jobs/warehouse/walk/boy-front-6.webp 7696B f2c6edfd9648078304c4c9642cc7e6db
art/jobs/warehouse/walk/boy-front-7.webp 6702B fbe122004aacb73291a06cc2737332b2
art/jobs/warehouse/walk/boy-front-8.webp 7388B ed6a74a8b3dc26996d85ab35173e9eef
art/jobs/warehouse/walk/girl-front-1.webp 8670B 124753098c350d81348af0b1a94cf975
art/jobs/warehouse/walk/girl-front-2.webp 9154B 00591a037159adcdd11eab498c106d41
art/jobs/warehouse/walk/girl-front-3.webp 8634B 3792f80ac0fab2da14af6381e370ea6d
art/jobs/warehouse/walk/girl-front-4.webp 9192B edd34d1dbdd7097bf55d1fec438e33f6
art/jobs/warehouse/walk/girl-front-5.webp 7870B 95deb1865de1787623120af1092ee14f
art/jobs/warehouse/walk/girl-front-6.webp 8610B e4a6fbbe0a49fbc99fa0c077b8540f7c
art/jobs/warehouse/walk/girl-front-7.webp 9048B cb794868329abb928f191ccedaba569f
art/jobs/warehouse/walk/girl-front-8.webp 8936B d09fd73e54cd6b5d14fad6e65b226273
```
