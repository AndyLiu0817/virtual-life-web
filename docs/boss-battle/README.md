# 追獵者魔王戰驗收

固定亂數模擬以十隻一般靈獸輪替擔任唯一主力，使用當回合可選的屬性技。組合策略優先出必殺，其次出靈能連鎖。兩種策略使用配對的種子。基本矩陣共 5,000 局，另針對難度目標每組驗證 5,000 局。

- 血量倍率從 1.0 調至 1.5，攻擊倍率從 1.0 調至 1.48。裂稜、障幕與本體的基礎數值保持規格設定。套用倍率後，手下仍合計佔總血條一半。
- 羈絆 +10%、弱點 1、優先出組合時，Lv4 勝率 8.7%，Lv8 勝率 73.4%，Lv12 勝率 99.9%。不出牌同條件勝率分別為 0.0%、0.0%、8.7%。[完整結果](simulation.md)

```sh
./node_modules/.bin/esbuild docs/boss-battle/simulate.ts --bundle --platform=node --format=esm --outfile=/tmp/chenxi-boss-sim.mjs
node /tmp/chenxi-boss-sim.mjs
```

## 直式與橫式截圖

```sh
BOSS_SCREENSHOTS=docs/boss-battle npm run test:browser -- tests/browser/boss.spec.ts
```

| 畫面              | 手機 390×844                                | 電腦 1280×720                                |
| ----------------- | ------------------------------------------- | -------------------------------------------- |
| 場次 10・拒絕入幫 | [直式](portrait-01-intro-refused.jpg)       | [橫式](landscape-01-intro-refused.jpg)       |
| 場次 10・答應入幫 | [直式](portrait-02-intro-accepted.jpg)      | [橫式](landscape-02-intro-accepted.jpg)      |
| 第一階段・裂稜    | [直式](portrait-03-phase-one-lieleng.jpg)   | [橫式](landscape-03-phase-one-lieleng.jpg)   |
| 第一階段・障幕    | [直式](portrait-04-phase-one-zhangmu.jpg)   | [橫式](landscape-04-phase-one-zhangmu.jpg)   |
| 變身前的血條      | [直式](portrait-05-half-health-before.jpg)  | [橫式](landscape-05-half-health-before.jpg)  |
| 變身劇情          | [直式](portrait-06-transform.jpg)           | [橫式](landscape-06-transform.jpg)           |
| 變身後的 50% 血條 | [直式](portrait-07-half-health-after.jpg)   | [橫式](landscape-07-half-health-after.jpg)   |
| 第二階段・追獵者  | [直式](portrait-08-phase-two.jpg)           | [橫式](landscape-08-phase-two.jpg)           |
| 揭開三個弱點      | [直式](portrait-09-three-weaknesses.jpg)    | [橫式](landscape-09-three-weaknesses.jpg)    |
| 八張手牌          | [直式](portrait-10-hand.jpg)                | [橫式](landscape-10-hand.jpg)                |
| 弱點尚未揭開      | [直式](portrait-11-zero-weaknesses.jpg)     | [橫式](landscape-11-zero-weaknesses.jpg)     |
| 靈能連鎖          | [直式](portrait-12-chain.jpg)               | [橫式](landscape-12-chain.jpg)               |
| 必殺              | [直式](portrait-13-special.jpg)             | [橫式](landscape-13-special.jpg)             |
| 限時剩五秒        | [直式](portrait-13b-timer-urgent.jpg)       | [橫式](landscape-13b-timer-urgent.jpg)       |
| 戰勝              | [直式](portrait-14-victory.jpg)             | [橫式](landscape-14-victory.jpg)             |
| 傳說靈獸現身      | [直式](portrait-15-legendary.jpg)           | [橫式](landscape-15-legendary.jpg)           |
| 收服成功          | [直式](portrait-16-capture.jpg)             | [橫式](landscape-16-capture.jpg)             |
| 收服失敗          | [直式](portrait-17-capture-missed.jpg)      | [橫式](landscape-17-capture-missed.jpg)      |
| 待續・祁默        | [直式](portrait-18-continuation.jpg)        | [橫式](landscape-18-continuation.jpg)        |
| S 評價            | [直式](portrait-19-grade-s.jpg)             | [橫式](landscape-19-grade-s.jpg)             |
| C 評價            | [直式](portrait-20-grade-c.jpg)             | [橫式](landscape-20-grade-c.jpg)             |
| 標題畫面          | [直式](portrait-21-title.jpg)               | [橫式](landscape-21-title.jpg)               |
| 重玩確認          | [直式](portrait-22-replay-confirmation.jpg) | [橫式](landscape-22-replay-confirmation.jpg) |
| 戰敗退場          | [直式](portrait-23-defeat.jpg)              | [橫式](landscape-23-defeat.jpg)              |
| 失敗劇情          | [直式](portrait-24-failure.jpg)             | [橫式](landscape-24-failure.jpg)             |
| 失敗後的選擇      | [直式](portrait-25-failure-choice.jpg)      | [橫式](landscape-25-failure-choice.jpg)      |
| 平凡人生          | [直式](portrait-26-ordinary-ending.jpg)     | [橫式](landscape-26-ordinary-ending.jpg)     |
