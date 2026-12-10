// 覺醒事件與對手「影」。標「暫定」的都是文件沒寫、待 Andy 試玩後調整的值。
export const chenxiMainline = {
  shadowTrueName: "祁默",
  shadowIntroTurn: 3, // 劇本「約第 3 回合」：第 3 回合結束時插播場次 2
  awakenTurn: 15, // 劇本「約第 15 回合必定觸發」：第 15 回合結束時插播
  beastChoice: "awakening" as "awakening" | "opening", // 暫定：照劇本；"opening" 退回開局選
  detour: "巷口好像有人在吵架，你繞路走了。", // 設計草案原句，覺醒前的平常戰格
  // 暫定：正式 CG 完成前先用既有事件背景（art/event_*_final.jpg）
  scenes: {
    shadowIntro: "gate_dusk",
    market: "festival", // 4-1～4-4 星光夜市
    bookstore: "library", // 4-5、4-6、場次 5
    invite: "arcade_rain", // 場次 8 夜裡巷口
    duel: "arcade_rain", // 場次 9 對決前後台詞
  },
  shadow: {
    startTile: 0, // 暫定：場次 2 播完後影的棋子從起點出發
    startCash: 40000, // 暫定
    reserve: 5000, // 暫定：買地後保留的現金；同區已有影的街區時不保留
    buildReserve: 10000, // 暫定：加蓋後至少留這麼多；同區全數持有時用 reserve
    buyoutReserve: 10000, // 暫定：強制收購後保留的現金
    buyoutChance: 0.5, // 暫定：每回合最多一次強制收購
    career: ["社會新鮮人", "保全", "修護技工"], // 暫定：第 3 級後轉下一個
    beast: "shanleng", // 定案：閃稜同族墨環色
    beastLevelBonus: 1, // 暫定：對決等級＝平常戰基準等級＋1
    duelScale: { hp: 1.2, attack: 1.1, defense: 1.1, speed: 1 }, // 暫定
    duelCashRate: 0.2, // 暫定：線索拿滿後打贏，拿走影現金的 20%
    lotBeast: "qingmang", // 暫定：雷屬性的青芒
    lotLevelOffset: -2, // 暫定：靈獸格等級＝對決等級−2，最低 1
    stepMs: 160, // 暫定：每步動畫時間
  },
  debugCash: 100000, // 除錯「影：現金 ＋100,000」
} as const;
