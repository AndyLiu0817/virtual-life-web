export const fortuneStories = {
  good: [
    {
      id: "fortune-lantern",
      title: "燈籠忽然亮了",
      text: "巷口的舊燈籠無風自動亮了一下，你忽然覺得今天的路特別順。",
      scene: "gate_dusk",
      npc: "passerby",
    },
    {
      id: "fortune-coin",
      title: "口袋裡的舊銅錢",
      text: "你摸到一枚不知何時留下的舊銅錢，攤商笑說這是招財的兆頭。",
      scene: "festival",
      npc: "clerk",
    },
  ],
  bad: [
    {
      id: "fortune-crow",
      title: "烏鴉停在招牌上",
      text: "一隻烏鴉停在你正要進去的店門口，叫了兩聲才飛走，心裡忽然一沉。",
      scene: "arcade_rain",
      npc: "passerby",
    },
    {
      id: "fortune-slip",
      title: "籤詩寫著小凶",
      text: "廟口的籤詩被風吹到腳邊，上面寫著「今日宜守不宜攻」。",
      scene: "hallway",
      npc: "emcee",
    },
  ],
} as const;
