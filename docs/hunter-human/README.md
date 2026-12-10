# 追獵者人形與劇情 CG 驗收

以下 30 張截圖取自 Playwright 的劇情流程。變身退路透過攔截 CG 請求回傳 HTTP 404 重現。

| 場景 | 390×844 | 360×780 | 1280×800 |
| --- | --- | --- | --- |
| 登場前半，影說話 | [390x844-intro-before-arrival.jpg](review/390x844-intro-before-arrival.jpg) | [360x780-intro-before-arrival.jpg](review/360x780-intro-before-arrival.jpg) | [1280x800-intro-before-arrival.jpg](review/1280x800-intro-before-arrival.jpg) |
| 追獵者登場 CG，男主角 | [390x844-intro-entrance-male.jpg](review/390x844-intro-entrance-male.jpg) | [360x780-intro-entrance-male.jpg](review/360x780-intro-entrance-male.jpg) | [1280x800-intro-entrance-male.jpg](review/1280x800-intro-entrance-male.jpg) |
| 追獵者登場 CG，女主角 | [390x844-intro-entrance-female.jpg](review/390x844-intro-entrance-female.jpg) | [360x780-intro-entrance-female.jpg](review/360x780-intro-entrance-female.jpg) | [1280x800-intro-entrance-female.jpg](review/1280x800-intro-entrance-female.jpg) |
| 開場 CG | [390x844-opening.jpg](review/390x844-opening.jpg) | [360x780-opening.jpg](review/360x780-opening.jpg) | [1280x800-opening.jpg](review/1280x800-opening.jpg) |
| 變身 CG | [390x844-transform.jpg](review/390x844-transform.jpg) | [360x780-transform.jpg](review/360x780-transform.jpg) | [1280x800-transform.jpg](review/1280x800-transform.jpg) |
| 變身 CG 缺檔，「人形裂開」前 | [390x844-transform-fallback-before.jpg](review/390x844-transform-fallback-before.jpg) | [360x780-transform-fallback-before.jpg](review/360x780-transform-fallback-before.jpg) | [1280x800-transform-fallback-before.jpg](review/1280x800-transform-fallback-before.jpg) |
| 變身 CG 缺檔，「人形裂開」當句 | [390x844-transform-fallback-after.jpg](review/390x844-transform-fallback-after.jpg) | [360x780-transform-fallback-after.jpg](review/360x780-transform-fallback-after.jpg) | [1280x800-transform-fallback-after.jpg](review/1280x800-transform-fallback-after.jpg) |
| 第 60 回合耗盡後的失敗 CG | [390x844-failure.jpg](review/390x844-failure.jpg) | [360x780-failure.jpg](review/360x780-failure.jpg) | [1280x800-failure.jpg](review/1280x800-failure.jpg) |
| 戰敗後追獵者說話，右側立繪 | [390x844-defeat-hunter.jpg](review/390x844-defeat-hunter.jpg) | [360x780-defeat-hunter.jpg](review/360x780-defeat-hunter.jpg) | [1280x800-defeat-hunter.jpg](review/1280x800-defeat-hunter.jpg) |
| 戰敗後影說話，左側站姿與右側立繪 | [390x844-defeat-shadow.jpg](review/390x844-defeat-shadow.jpg) | [360x780-defeat-shadow.jpg](review/360x780-defeat-shadow.jpg) | [1280x800-defeat-shadow.jpg](review/1280x800-defeat-shadow.jpg) |

站姿槽沿用規格的左側 6%、底部 23%、寬 `min(52%, 360px)`、高 56%，圖片置中貼底。寬度 480 px 以下的直式畫面，站姿與右側立繪同框時，站姿槽內加 12% 右側留白，避免站姿遮到影的頭髮或蔡伯的立繪。

直式畫面沿用滿版 `object-fit: cover`，登場 CG 的水平焦點設在 65%，失敗 CG 設在 75%，保留追獵者的臉。

設定 `HUNTER_HUMAN_SCREENSHOTS=docs/hunter-human/review`，執行 `npm run test:browser -- tests/browser/hunter-human-art.spec.ts` 可重拍。
