// 暫定，待 Andy 確認。其餘設定來自企劃 §9～§11 與劇本稿。
export const chenxiStory = {
  tiles: [10, 23, 40],
  awakenTurn: 14, // 暫定：第 15 回合視為已覺醒。
  dreams: 3,
  clues: 3,
  // 暫定：正式場景完成前使用既有背景。
  scenes: {
    dream1: "gate_dusk",
    dream2: "library",
    dream3: "gate_dusk",
    clue1: "library",
    visit: "library",
    clue2: "riverside",
    clue3: "arcade_rain",
    family: "cafe",
  },
  noDream: "旁白：今晚沒有夢。街上很安靜。",
  noClue: "旁白：三張線索都收好了。接下來，會有人來找你。",
};

export const chenxiLove = {
  tiles: [5, 30],
  proposeAffection: 99,
  weddingFee: 10000,
  spouseStat: 10,
  // 暫定：家庭事件回饋。
  family: { charm: 10, cash: 1500 },
};

export const familyEvents = [
  {
    id: "chenxi-family-breakfast",
    title: "早餐桌",
    text: "{戀人}把煎蛋翻成了愛心，其實是蛋破了一個洞。你們笑到差點誤了出門。",
    reward: "charm",
  },
  {
    id: "chenxi-family-laundry",
    title: "一起晾衣服",
    text: "{戀人}把你的襪子配成奇怪的一對，還堅持這樣才有個性。你只好穿著出門。",
    reward: "charm",
  },
  {
    id: "chenxi-family-jar",
    title: "抽屜裡的零錢罐",
    text: "{戀人}清出一個舊錢罐，倒出來數了又數，說這個月的菜錢有著落了。",
    reward: "cash",
  },
  {
    id: "chenxi-family-walk",
    title: "晚餐後散步",
    text: "路邊攤的老闆說你們感情真好，多送了一份小菜，結帳時還便宜了一點。",
    reward: "cash",
  },
] as const;

export const commuteRush = {
  tiles: [13, 27, 45],
  durationMs: 30000,
  lanes: 3,
  startLane: 1,
  walker: { speed: 0.45, chance: 0.7 },
  scooter: { speed: 0.8, chance: 0.3 },
  spawnIntervalMs: { start: 900, end: 500 },
  hitPenalty: 2,
  stunMs: 600,
  invulnerableMs: 1000,
  tiers: { S: 36, A: 28, B: 18 },
  // 暫定：固定時間步與玩家碰撞位置。
  tickMs: 10,
  playerPosition: 0.85,
};

export const commuteRewards = {
  S: { cash: 3000, fitness: 20, card: 1 },
  A: { cash: 2000, fitness: 12, card: 0 },
  B: { cash: 1000, fitness: 0, card: 0 },
  C: { cash: 0, fitness: 0, card: 0 },
  skip: "B",
  jobDouble: "電競選手",
  jobMultiplier: 2,
} as const;

export const chenxiMoney = (amount: number) =>
  `NT$${amount.toLocaleString("zh-TW")}`;
