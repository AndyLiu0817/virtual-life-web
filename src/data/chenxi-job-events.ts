export type JobEventChoice = {
  name: string;
  text: string;
  cash?: number;
  stats?: Partial<
    Record<"intellect" | "morality" | "charm" | "fitness", number>
  >;
};
export type JobEvent = {
  id: string;
  job: string;
  scene: string;
  npc: string;
  title: string;
  text: string;
  choices: readonly [JobEventChoice, JobEventChoice];
};

export const chenxiJobEvents: readonly JobEvent[] = [
  {
    id: "job-1",
    job: "社會新鮮人",
    scene: "hallway",
    npc: "passerby",
    title: "第一份出勤表",
    text: "人事把出勤表推過來，格子空得讓人緊張。",
    choices: [
      {
        name: "先把今天的待辦寫滿",
        text: "你選擇「先把今天的待辦寫滿」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "先去認識隔壁座位的同事",
        text: "你選擇「先去認識隔壁座位的同事」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-2",
    job: "社會新鮮人",
    scene: "cafe",
    npc: "clerk",
    title: "加班後的便利商店",
    text: "便利商店的燈光很白，你還在想白天會議上沒講完的那句話。",
    choices: [
      {
        name: "買熱食犒賞自己",
        text: "你選擇「買熱食犒賞自己」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "把沒講完的話記進筆記本",
        text: "你選擇「把沒講完的話記進筆記本」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-3",
    job: "保全",
    scene: "gate_dusk",
    npc: "passerby",
    title: "深夜的巡邏鈴",
    text: "對講機忽然響了一聲，監視器裡有個影子停在側門。",
    choices: [
      {
        name: "立刻過去查看",
        text: "你選擇「立刻過去查看」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "先通報值班組長",
        text: "你選擇「先通報值班組長」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-4",
    job: "保全",
    scene: "hallway",
    npc: "clerk",
    title: "遺失的識別證",
    text: "一位住戶急著找識別證，櫃檯前已經排了三個人。",
    choices: [
      {
        name: "陪他調監視器",
        text: "你選擇「陪他調監視器」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "先發臨時通行證",
        text: "你選擇「先發臨時通行證」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-5",
    job: "廚師",
    scene: "cafe",
    npc: "passerby",
    title: "試菜的那一匙",
    text: "主廚要你試今天的新湯，旁邊的學徒都在看你的表情。",
    choices: [
      {
        name: "老實說出鹹淡",
        text: "你選擇「老實說出鹹淡」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "先稱讚火候再提建議",
        text: "你選擇「先稱讚火候再提建議」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-6",
    job: "廚師",
    scene: "festival",
    npc: "clerk",
    title: "夜市客串",
    text: "夜市攤主要你幫忙顧十分鐘爐火，鍋裡的油正在唱歌。",
    choices: [
      {
        name: "接手把這輪做完",
        text: "你選擇「接手把這輪做完」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "婉拒，免得壞了人家招牌",
        text: "你選擇「婉拒，免得壞了人家招牌」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-7",
    job: "門市",
    scene: "cafe",
    npc: "passerby",
    title: "奧客的找零",
    text: "客人堅持剛才付的是千元鈔，抽屜裡卻對得上帳。",
    choices: [
      {
        name: "再點一次現金",
        text: "你選擇「再點一次現金」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "請值班主管一起核對",
        text: "你選擇「請值班主管一起核對」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-8",
    job: "門市",
    scene: "hallway",
    npc: "clerk",
    title: "櫥窗重新佈置",
    text: "店長要你在開店前把櫥窗換季，紙箱堆到膝蓋。",
    choices: [
      {
        name: "自己動手排到最好看",
        text: "你選擇「自己動手排到最好看」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "找同事一起加快速度",
        text: "你選擇「找同事一起加快速度」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-9",
    job: "倉管",
    scene: "hallway",
    npc: "passerby",
    title: "對不上的棧板",
    text: "出貨單寫十二板，現場卻只看到十一板。",
    choices: [
      {
        name: "把整區重點一次",
        text: "你選擇「把整區重點一次」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "先問司機有沒有漏卸",
        text: "你選擇「先問司機有沒有漏卸」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-10",
    job: "倉管",
    scene: "gate_dusk",
    npc: "clerk",
    title: "雨天的進貨",
    text: "貨車晚到，紙箱邊已經濕了一角。",
    choices: [
      {
        name: "先把受潮的挑出來",
        text: "你選擇「先把受潮的挑出來」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "全部入庫再慢慢查",
        text: "你選擇「全部入庫再慢慢查」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-11",
    job: "護理師",
    scene: "clinic",
    npc: "passerby",
    title: "走廊上的呼叫鈴",
    text: "病房鈴響個不停，你手上還有兩份未寫完的紀錄。",
    choices: [
      {
        name: "先去看最急的那床",
        text: "你選擇「先去看最急的那床」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "請同事支援後再過去",
        text: "你選擇「請同事支援後再過去」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-12",
    job: "護理師",
    scene: "hallway",
    npc: "clerk",
    title: "家屬的提問",
    text: "家屬拉著你問恢復進度，語氣又急又軟。",
    choices: [
      {
        name: "用聽得懂的話說明",
        text: "你選擇「用聽得懂的話說明」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "請醫師稍後一起解釋",
        text: "你選擇「請醫師稍後一起解釋」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-13",
    job: "助理",
    scene: "hallway",
    npc: "passerby",
    title: "臨時改期的會議",
    text: "主管要你十分鐘內把會議室、資料和點心全部重排。",
    choices: [
      {
        name: "先鎖會議室再通知大家",
        text: "你選擇「先鎖會議室再通知大家」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "先把資料印出來",
        text: "你選擇「先把資料印出來」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-14",
    job: "助理",
    scene: "cafe",
    npc: "clerk",
    title: "主管忘了的便當",
    text: "主管開會開到一半才發現沒吃飯，眼神飄向你。",
    choices: [
      {
        name: "幫忙買一份熱的",
        text: "你選擇「幫忙買一份熱的」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "提醒他自己抽空去買",
        text: "你選擇「提醒他自己抽空去買」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-15",
    job: "工程助理",
    scene: "field",
    npc: "passerby",
    title: "工地的水平尺",
    text: "師傅把水平尺塞給你，要你確認這面牆有沒有歪。",
    choices: [
      {
        name: "再量一次才回報",
        text: "你選擇「再量一次才回報」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "相信目測先說沒問題",
        text: "你選擇「相信目測先說沒問題」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-16",
    job: "工程助理",
    scene: "hallway",
    npc: "clerk",
    title: "缺料的下午",
    text: "水泥晚到，現場師傅開始不耐煩。",
    choices: [
      {
        name: "打電話追料並回報時程",
        text: "你選擇「打電話追料並回報時程」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "先做其他能做的工序",
        text: "你選擇「先做其他能做的工序」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-17",
    job: "空服員",
    scene: "gate_dusk",
    npc: "passerby",
    title: "亂流前的廣播",
    text: "機長提醒即將進入亂流，艙裡有小孩開始哭。",
    choices: [
      {
        name: "先安撫那一排旅客",
        text: "你選擇「先安撫那一排旅客」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "再檢查一次安全帶",
        text: "你選擇「再檢查一次安全帶」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-18",
    job: "空服員",
    scene: "cafe",
    npc: "clerk",
    title: "落地後的微笑",
    text: "旅客下機時跟你說今天飛得很穩，你其實累得腳跟發疼。",
    choices: [
      {
        name: "回以同樣的笑容",
        text: "你選擇「回以同樣的笑容」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "誠實說謝謝，然後去休息",
        text: "你選擇「誠實說謝謝，然後去休息」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-19",
    job: "打工族",
    scene: "festival",
    npc: "passerby",
    title: "連上兩班的週末",
    text: "第二份工的店長問你能不能再留一小時。",
    choices: [
      {
        name: "留下來把這班做完",
        text: "你選擇「留下來把這班做完」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "婉拒，把體力留給明天",
        text: "你選擇「婉拒，把體力留給明天」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-20",
    job: "打工族",
    scene: "arcade_rain",
    npc: "clerk",
    title: "時薪晚入帳",
    text: "這個月的薪水比說好的日子晚了兩天。",
    choices: [
      {
        name: "禮貌詢問店長",
        text: "你選擇「禮貌詢問店長」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "先記下來，下週再問",
        text: "你選擇「先記下來，下週再問」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-21",
    job: "消防員",
    scene: "field",
    npc: "passerby",
    title: "巷弄裡的煙味",
    text: "巡邏時聞到焦味，巷底有人在燒金紙。",
    choices: [
      {
        name: "上前確認火勢",
        text: "你選擇「上前確認火勢」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "先通報再靠近",
        text: "你選擇「先通報再靠近」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-22",
    job: "消防員",
    scene: "hallway",
    npc: "clerk",
    title: "社區防火宣導",
    text: "里長請你跟孩子們講怎麼逃生，麥克風還在回授。",
    choices: [
      {
        name: "用故事把步驟講完",
        text: "你選擇「用故事把步驟講完」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "請孩子實際走一次路線",
        text: "你選擇「請孩子實際走一次路線」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-23",
    job: "業務",
    scene: "cafe",
    npc: "passerby",
    title: "被已讀的提案",
    text: "客戶已讀不回第三天，你的簡報還躺在信箱。",
    choices: [
      {
        name: "再打一通簡短電話",
        text: "你選擇「再打一通簡短電話」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "改寄一頁重點摘要",
        text: "你選擇「改寄一頁重點摘要」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-24",
    job: "業務",
    scene: "hallway",
    npc: "clerk",
    title: "尾牙前的業績",
    text: "同事已經超標，你還差最後一張單。",
    choices: [
      {
        name: "再拜訪一位舊客戶",
        text: "你選擇「再拜訪一位舊客戶」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "把時間拿去整理名單",
        text: "你選擇「把時間拿去整理名單」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-25",
    job: "徵信偵探",
    scene: "arcade_rain",
    npc: "passerby",
    title: "跟丟的那班車",
    text: "目標上了公車，你只拍到車牌的一半。",
    choices: [
      {
        name: "改查沿線監視器",
        text: "你選擇「改查沿線監視器」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "先回報目前進度",
        text: "你選擇「先回報目前進度」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-26",
    job: "徵信偵探",
    scene: "cafe",
    npc: "clerk",
    title: "證人欲言又止",
    text: "約訪的人攪著咖啡，始終不看你。",
    choices: [
      {
        name: "把問題放慢再問一次",
        text: "你選擇「把問題放慢再問一次」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "先結束，改天再約",
        text: "你選擇「先結束，改天再約」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-27",
    job: "修護技工",
    scene: "hallway",
    npc: "passerby",
    title: "半夜的叫修",
    text: "住戶說熱水器只出冷水，語氣已經快冒煙。",
    choices: [
      {
        name: "立刻出門查看",
        text: "你選擇「立刻出門查看」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "先在電話裡排除簡單原因",
        text: "你選擇「先在電話裡排除簡單原因」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-28",
    job: "修護技工",
    scene: "field",
    npc: "clerk",
    title: "舊零件還能用嗎",
    text: "拆下來的零件看起來還能撐，新品要等兩天。",
    choices: [
      {
        name: "更換新品比較穩",
        text: "你選擇「更換新品比較穩」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "清潔後先裝回去觀察",
        text: "你選擇「清潔後先裝回去觀察」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-29",
    job: "美容師",
    scene: "cafe",
    npc: "passerby",
    title: "客人指定的顏色",
    text: "客人拿出一張濾鏡很重的照片，要你做出一模一樣的髮色。",
    choices: [
      {
        name: "說明光線差異再調色",
        text: "你選擇「說明光線差異再調色」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "盡量做到照片裡的樣子",
        text: "你選擇「盡量做到照片裡的樣子」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-30",
    job: "美容師",
    scene: "festival",
    npc: "clerk",
    title: "婚禮前的檔期",
    text: "新娘臨時要把時間提前一小時，後面還有客人。",
    choices: [
      {
        name: "協調同事接手下一筆",
        text: "你選擇「協調同事接手下一筆」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "請新娘稍微延後",
        text: "你選擇「請新娘稍微延後」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-31",
    job: "攝影師",
    scene: "riverside",
    npc: "passerby",
    title: "黃金時刻只剩十分鐘",
    text: "天空正在轉色，模特的髮絲卻被風吹亂。",
    choices: [
      {
        name: "立刻按下快門",
        text: "你選擇「立刻按下快門」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "先整理造型再拍",
        text: "你選擇「先整理造型再拍」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-32",
    job: "攝影師",
    scene: "festival",
    npc: "clerk",
    title: "被要求修掉的路人",
    text: "客人希望成品裡完全沒有路人，現場卻很熱鬧。",
    choices: [
      {
        name: "換角度再拍一輪",
        text: "你選擇「換角度再拍一輪」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "說明後期能做到的範圍",
        text: "你選擇「說明後期能做到的範圍」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-33",
    job: "研究員",
    scene: "library",
    npc: "passerby",
    title: "對不上的數據",
    text: "同一組實驗跑了三次，第三次忽然偏離。",
    choices: [
      {
        name: "重做並檢查儀器",
        text: "你選擇「重做並檢查儀器」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "先把異常值標起來",
        text: "你選擇「先把異常值標起來」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-34",
    job: "研究員",
    scene: "hallway",
    npc: "clerk",
    title: "指導教授的提問",
    text: "教授問你為什麼選這個變因，你其實還在猶豫。",
    choices: [
      {
        name: "把目前的推論講清楚",
        text: "你選擇「把目前的推論講清楚」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "承認還要再查文獻",
        text: "你選擇「承認還要再查文獻」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-35",
    job: "工程師",
    scene: "hallway",
    npc: "passerby",
    title: "上線前的紅字",
    text: "測試報告跳出一行紅字，距離上線只剩今晚。",
    choices: [
      {
        name: "先修這個錯誤",
        text: "你選擇「先修這個錯誤」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "評估能不能延後上線",
        text: "你選擇「評估能不能延後上線」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-36",
    job: "工程師",
    scene: "cafe",
    npc: "clerk",
    title: "跨部門的規格",
    text: "業務答應客戶的功能，規格書上卻沒寫。",
    choices: [
      {
        name: "把風險寫進會議紀錄",
        text: "你選擇「把風險寫進會議紀錄」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "先做最小可用版本",
        text: "你選擇「先做最小可用版本」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-37",
    job: "社工",
    scene: "hallway",
    npc: "passerby",
    title: "訪視時的沉默",
    text: "案家只倒了水，沒有人先開口。",
    choices: [
      {
        name: "從生活近況慢慢聊",
        text: "你選擇「從生活近況慢慢聊」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "直接說明今天的來意",
        text: "你選擇「直接說明今天的來意」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-38",
    job: "社工",
    scene: "clinic",
    npc: "clerk",
    title: "資源轉介單",
    text: "你手上有兩個單位都能接，但名額都只剩一個。",
    choices: [
      {
        name: "先打給比較近的單位",
        text: "你選擇「先打給比較近的單位」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "讓案家自己選",
        text: "你選擇「讓案家自己選」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-39",
    job: "老師",
    scene: "classroom",
    npc: "passerby",
    title: "考卷上的空白",
    text: "有個學生整張考卷只寫了名字。",
    choices: [
      {
        name: "下課後留下來問原因",
        text: "你選擇「下課後留下來問原因」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "先批改其他考卷",
        text: "你選擇「先批改其他考卷」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-40",
    job: "老師",
    scene: "library",
    npc: "clerk",
    title: "家長日的提問",
    text: "家長問孩子為什麼最近都不愛說話。",
    choices: [
      {
        name: "分享課堂觀察",
        text: "你選擇「分享課堂觀察」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "約時間再深入談",
        text: "你選擇「約時間再深入談」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-41",
    job: "程式設計師",
    scene: "hallway",
    npc: "passerby",
    title: "半夜的警報",
    text: "監控跳出錯誤，群組裡已經有人在問。",
    choices: [
      {
        name: "先看日誌找原因",
        text: "你選擇「先看日誌找原因」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "先重啟服務止血",
        text: "你選擇「先重啟服務止血」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-42",
    job: "程式設計師",
    scene: "cafe",
    npc: "clerk",
    title: "重構還是先交差",
    text: "這段程式能跑，但每次改都要祈禱。",
    choices: [
      {
        name: "花時間重構",
        text: "你選擇「花時間重構」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "先加註解交差",
        text: "你選擇「先加註解交差」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-43",
    job: "會計",
    scene: "hallway",
    npc: "passerby",
    title: "差一塊錢的帳",
    text: "月底帳差一塊錢，你已經對了兩次。",
    choices: [
      {
        name: "把傳票全部重核",
        text: "你選擇「把傳票全部重核」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "先做調整分錄",
        text: "你選擇「先做調整分錄」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-44",
    job: "會計",
    scene: "cafe",
    npc: "clerk",
    title: "同事來借發票",
    text: "同事拿著一疊皺掉的發票，說這個月一定要報完。",
    choices: [
      {
        name: "幫他分類再入帳",
        text: "你選擇「幫他分類再入帳」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "請他先自己整理",
        text: "你選擇「請他先自己整理」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-45",
    job: "偶像",
    scene: "auditorium",
    npc: "passerby",
    title: "安可的最後一首",
    text: "台下還在喊安可，你的耳機已經沒電。",
    choices: [
      {
        name: "清唱把這首唱完",
        text: "你選擇「清唱把這首唱完」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "鞠躬致謝後下台",
        text: "你選擇「鞠躬致謝後下台」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-46",
    job: "偶像",
    scene: "festival",
    npc: "clerk",
    title: "簽名會的隊伍",
    text: "隊伍排到騎樓外，工作人員問你能不能再留二十分鐘。",
    choices: [
      {
        name: "留下來簽完",
        text: "你選擇「留下來簽完」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "依原定時間結束",
        text: "你選擇「依原定時間結束」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-47",
    job: "房仲",
    scene: "hallway",
    npc: "passerby",
    title: "議價到最後一哩",
    text: "屋主和買家只差三萬，兩邊都說不能再退。",
    choices: [
      {
        name: "提出家具折價方案",
        text: "你選擇「提出家具折價方案」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "請雙方先冷靜一天",
        text: "你選擇「請雙方先冷靜一天」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-48",
    job: "房仲",
    scene: "riverside",
    npc: "clerk",
    title: "看屋時的漏水痕",
    text: "天花板有一塊淡淡的水痕，買家還沒發現。",
    choices: [
      {
        name: "主動指出並說明",
        text: "你選擇「主動指出並說明」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "等對方自己問再講",
        text: "你選擇「等對方自己問再講」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-49",
    job: "職業運動員",
    scene: "field",
    npc: "passerby",
    title: "練習賽的最後一球",
    text: "教練在場邊比了暫停手勢，你的呼吸還沒穩。",
    choices: [
      {
        name: "再拼這一球",
        text: "你選擇「再拼這一球」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "先聽戰術再上場",
        text: "你選擇「先聽戰術再上場」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-50",
    job: "職業運動員",
    scene: "clinic",
    npc: "clerk",
    title: "舊傷隱隱作痛",
    text: "熱身時膝蓋又緊了一下，明天有正式賽。",
    choices: [
      {
        name: "立刻找防護員",
        text: "你選擇「立刻找防護員」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "先冰敷再觀察",
        text: "你選擇「先冰敷再觀察」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-51",
    job: "造型師",
    scene: "festival",
    npc: "passerby",
    title: "走秀前十分鐘",
    text: "模特的裙擺被踩到脫線，後台只剩你和針線包。",
    choices: [
      {
        name: "當場縫好",
        text: "你選擇「當場縫好」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "換一套備案服裝",
        text: "你選擇「換一套備案服裝」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-52",
    job: "造型師",
    scene: "cafe",
    npc: "clerk",
    title: "客人想剪很短",
    text: "客人說想大改變，卻一直滑以前的長髮照片。",
    choices: [
      {
        name: "先剪到鎖骨觀察",
        text: "你選擇「先剪到鎖骨觀察」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "尊重決定一次剪短",
        text: "你選擇「尊重決定一次剪短」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-53",
    job: "特勤警察",
    scene: "gate_dusk",
    npc: "passerby",
    title: "巷口的聚集",
    text: "通報說巷口有人爭吵，你到的時候雙方還在對罵。",
    choices: [
      {
        name: "先隔開兩邊",
        text: "你選擇「先隔開兩邊」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "先表明身分再靠近",
        text: "你選擇「先表明身分再靠近」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-54",
    job: "特勤警察",
    scene: "hallway",
    npc: "clerk",
    title: "走失兒童",
    text: "孩子抓著你的衣角，說不出家人的電話。",
    choices: [
      {
        name: "先帶到服務台廣播",
        text: "你選擇「先帶到服務台廣播」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "陪他在原地等一下",
        text: "你選擇「陪他在原地等一下」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-55",
    job: "記者",
    scene: "festival",
    npc: "passerby",
    title: "截稿前的一句話",
    text: "受訪者忽然願意多講一句關鍵的話，錄音筆卻快沒電。",
    choices: [
      {
        name: "立刻換電池",
        text: "你選擇「立刻換電池」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "先用手機備錄",
        text: "你選擇「先用手機備錄」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-56",
    job: "記者",
    scene: "cafe",
    npc: "clerk",
    title: "消息來源的條件",
    text: "對方願意提供資料，但要求不能寫出單位名稱。",
    choices: [
      {
        name: "接受並交叉查證",
        text: "你選擇「接受並交叉查證」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "婉拒，改找公開來源",
        text: "你選擇「婉拒，改找公開來源」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-57",
    job: "醫師",
    scene: "clinic",
    npc: "passerby",
    title: "候診區的咳嗽聲",
    text: "下一位病人還沒進來，你已經聽到急促的咳嗽。",
    choices: [
      {
        name: "提前請他進來",
        text: "你選擇「提前請他進來」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "按原順序叫號",
        text: "你選擇「按原順序叫號」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-58",
    job: "醫師",
    scene: "hallway",
    npc: "clerk",
    title: "家屬要求保證",
    text: "家屬問你能不能保證明天就出院。",
    choices: [
      {
        name: "說明可能的變化",
        text: "你選擇「說明可能的變化」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "只講目前觀察到的狀況",
        text: "你選擇「只講目前觀察到的狀況」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-59",
    job: "律師",
    scene: "library",
    npc: "passerby",
    title: "合約裡的小字",
    text: "當事人覺得那行小字不重要，你卻越看越不對勁。",
    choices: [
      {
        name: "逐條解釋風險",
        text: "你選擇「逐條解釋風險」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "先請對方帶回去再看",
        text: "你選擇「先請對方帶回去再看」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-60",
    job: "律師",
    scene: "hallway",
    npc: "clerk",
    title: "調解桌上的火氣",
    text: "兩邊都提高音量，調解委員看向你。",
    choices: [
      {
        name: "先重述雙方訴求",
        text: "你選擇「先重述雙方訴求」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "提議休息十分鐘",
        text: "你選擇「提議休息十分鐘」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-61",
    job: "電競選手",
    scene: "clubroom",
    npc: "passerby",
    title: "練習賽連敗",
    text: "今晚第三場又輸在同一波團戰。",
    choices: [
      {
        name: "立刻重看那一段",
        text: "你選擇「立刻重看那一段」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "先休息再練",
        text: "你選擇「先休息再練」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-62",
    job: "電競選手",
    scene: "cafe",
    npc: "clerk",
    title: "直播上的失誤",
    text: "你按錯技能，聊天室瞬間刷過一片問號。",
    choices: [
      {
        name: "笑著帶過並繼續",
        text: "你選擇「笑著帶過並繼續」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "說明剛才的判斷",
        text: "你選擇「說明剛才的判斷」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-63",
    job: "創業家",
    scene: "hallway",
    npc: "passerby",
    title: "投資人改期",
    text: "原本約好的簡報被改到明早，投影片還有兩頁空白。",
    choices: [
      {
        name: "今晚把故事補完",
        text: "你選擇「今晚把故事補完」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "改用現有版本上場",
        text: "你選擇「改用現有版本上場」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-64",
    job: "創業家",
    scene: "cafe",
    npc: "clerk",
    title: "第一位離職的同事",
    text: "一起創業的同事說想先離開，語氣很平靜。",
    choices: [
      {
        name: "問清楚原因再決定",
        text: "你選擇「問清楚原因再決定」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "尊重選擇並交接",
        text: "你選擇「尊重選擇並交接」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-65",
    job: "會計師",
    scene: "library",
    npc: "passerby",
    title: "簽證前的疑點",
    text: "客戶的庫存數字漂亮得不太合理。",
    choices: [
      {
        name: "要求補更多憑證",
        text: "你選擇「要求補更多憑證」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "先出具保留意見的草稿",
        text: "你選擇「先出具保留意見的草稿」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-66",
    job: "會計師",
    scene: "hallway",
    npc: "clerk",
    title: "被催的報告",
    text: "客戶一直問報告何時能出，你還在等一份對帳單。",
    choices: [
      {
        name: "先說明卡關原因",
        text: "你選擇「先說明卡關原因」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "加班把能做的先做完",
        text: "你選擇「加班把能做的先做完」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-67",
    job: "心理師",
    scene: "clinic",
    npc: "passerby",
    title: "第一次晤談的沉默",
    text: "個案坐下後很久沒說話，時鐘走得很清楚。",
    choices: [
      {
        name: "先陪他待一會兒",
        text: "你選擇「先陪他待一會兒」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "用簡單問題開場",
        text: "你選擇「用簡單問題開場」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-68",
    job: "心理師",
    scene: "hallway",
    npc: "clerk",
    title: "結束後的簡訊",
    text: "個案傳訊息問今晚能不能再談一次。",
    choices: [
      {
        name: "回覆界線並約下次",
        text: "你選擇「回覆界線並約下次」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "簡短關心後仍維持約定",
        text: "你選擇「簡短關心後仍維持約定」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-69",
    job: "時空行者",
    scene: "riverside",
    npc: "passerby",
    title: "重疊的河岸",
    text: "同一條河面上忽然疊出另一個黃昏，行人卻毫無所覺。",
    choices: [
      {
        name: "走近看清楚",
        text: "你選擇「走近看清楚」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "先記下時間與方位",
        text: "你選擇「先記下時間與方位」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-70",
    job: "時空行者",
    scene: "gate_dusk",
    npc: "clerk",
    title: "慢了半拍的鐘",
    text: "車站的鐘慢了半拍，你眨眼後又恢復正常。",
    choices: [
      {
        name: "追問站務員",
        text: "你選擇「追問站務員」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "當作疲勞，繼續前進",
        text: "你選擇「當作疲勞，繼續前進」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-71",
    job: "馭獸師",
    scene: "field",
    npc: "passerby",
    title: "不願進籠的靈獸",
    text: "剛收服的靈獸趴在籠口，怎麼喚都不肯進去。",
    choices: [
      {
        name: "蹲下來慢慢安撫",
        text: "你選擇「蹲下來慢慢安撫」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "請同伴從另一側引導",
        text: "你選擇「請同伴從另一側引導」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-72",
    job: "馭獸師",
    scene: "riverside",
    npc: "clerk",
    title: "河邊的足跡",
    text: "泥地上有一串還溫熱的足跡，方向通往蘆葦叢。",
    choices: [
      {
        name: "循跡跟上",
        text: "你選擇「循跡跟上」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "先設下溫和的誘餌",
        text: "你選擇「先設下溫和的誘餌」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-73",
    job: "織影者",
    scene: "arcade_rain",
    npc: "passerby",
    title: "櫥窗裡的第二個影子",
    text: "玻璃上除了你，還有一道慢半拍的影子。",
    choices: [
      {
        name: "轉身確認來源",
        text: "你選擇「轉身確認來源」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "假裝沒看見繼續走",
        text: "你選擇「假裝沒看見繼續走」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-74",
    job: "織影者",
    scene: "hallway",
    npc: "clerk",
    title: "被剪斷的監視畫面",
    text: "監視器空白了三秒，回來時走廊已經沒人。",
    choices: [
      {
        name: "調出前後片段比對",
        text: "你選擇「調出前後片段比對」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "先封鎖這層樓",
        text: "你選擇「先封鎖這層樓」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-75",
    job: "靈域守",
    scene: "field",
    npc: "passerby",
    title: "界線上的裂縫",
    text: "你負責的街區邊緣出現一道細縫，風從裡面吹出來。",
    choices: [
      {
        name: "立刻補強結界",
        text: "你選擇「立刻補強結界」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "先疏散附近的人",
        text: "你選擇「先疏散附近的人」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-76",
    job: "靈域守",
    scene: "gate_dusk",
    npc: "clerk",
    title: "夜巡的燈",
    text: "駐守靈獸忽然低吼，路燈一盞盞暗下去。",
    choices: [
      {
        name: "跟著靈獸查看",
        text: "你選擇「跟著靈獸查看」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "先點亮備用燈",
        text: "你選擇「先點亮備用燈」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-77",
    job: "靈甲戰士",
    scene: "field",
    npc: "passerby",
    title: "甲葉上的刮痕",
    text: "剛卸下的靈甲多了一道不該有的刮痕。",
    choices: [
      {
        name: "連夜檢修",
        text: "你選擇「連夜檢修」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "先記錄再請人鑑定",
        text: "你選擇「先記錄再請人鑑定」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-78",
    job: "靈甲戰士",
    scene: "hallway",
    npc: "clerk",
    title: "請求支援的訊號",
    text: "通訊器傳來斷續的求援，座標卻一直跳動。",
    choices: [
      {
        name: "立刻出發",
        text: "你選擇「立刻出發」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "先回報指揮再行動",
        text: "你選擇「先回報指揮再行動」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-79",
    job: "靈醫",
    scene: "clinic",
    npc: "passerby",
    title: "靈傷比外傷更深",
    text: "病人的傷口已經止血，氣色卻還是灰的。",
    choices: [
      {
        name: "先穩定氣息",
        text: "你選擇「先穩定氣息」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "再檢查有沒有殘留術式",
        text: "你選擇「再檢查有沒有殘留術式」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-80",
    job: "靈醫",
    scene: "riverside",
    npc: "clerk",
    title: "河邊的微光",
    text: "有人把受傷的小靈獸放在石椅上，自己卻跑了。",
    choices: [
      {
        name: "先救治再找飼主",
        text: "你選擇「先救治再找飼主」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "送到附近的照護站",
        text: "你選擇「送到附近的照護站」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-81",
    job: "預知者",
    scene: "library",
    npc: "passerby",
    title: "自己翻開的書",
    text: "書架上有一本書自己翻到某一頁，頁角寫著明天的日期。",
    choices: [
      {
        name: "把內容抄下來",
        text: "你選擇「把內容抄下來」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "把書闔上，當作沒看見",
        text: "你選擇「把書闔上，當作沒看見」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-82",
    job: "預知者",
    scene: "gate_dusk",
    npc: "clerk",
    title: "重複的公車",
    text: "同一班公車連續出現兩次，第二次車上空無一人。",
    choices: [
      {
        name: "上車看個究竟",
        text: "你選擇「上車看個究竟」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "改走別條路",
        text: "你選擇「改走別條路」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
  {
    id: "job-83",
    job: "鎮罪使",
    scene: "hallway",
    npc: "passerby",
    title: "未完成的判決",
    text: "卷宗最後一頁空白，墨水卻還是溫的。",
    choices: [
      {
        name: "補上你看見的事實",
        text: "你選擇「補上你看見的事實」，事情往前推了一小步。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
      {
        name: "先封存，等待更多證據",
        text: "你選擇「先封存，等待更多證據」，心裡比較踏實。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
    ],
  },
  {
    id: "job-84",
    job: "鎮罪使",
    scene: "festival",
    npc: "clerk",
    title: "人群裡的罪紋",
    text: "熱鬧的市集裡，有人袖口閃過一絲不該出現的紋路。",
    choices: [
      {
        name: "跟上並觀察",
        text: "你選擇「跟上並觀察」，事情往前推了一小步。",
        cash: 600,
        stats: {
          intellect: 7,
        },
      },
      {
        name: "先通知同伴",
        text: "你選擇「先通知同伴」，心裡比較踏實。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
    ],
  },
  {
    id: "job-85",
    job: "靈尊",
    scene: "auditorium",
    npc: "passerby",
    title: "眾人的請託",
    text: "幾位後輩同時找上你，希望你裁示誰先進入試煉。",
    choices: [
      {
        name: "依準備程度排序",
        text: "你選擇「依準備程度排序」，事情往前推了一小步。",
        cash: 1200,
        stats: {
          morality: 6,
        },
      },
      {
        name: "讓他們自行協調",
        text: "你選擇「讓他們自行協調」，心裡比較踏實。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
    ],
  },
  {
    id: "job-86",
    job: "靈尊",
    scene: "riverside",
    npc: "clerk",
    title: "河面上的倒影",
    text: "倒影裡的你比本人慢了一步，像在提醒什麼。",
    choices: [
      {
        name: "停下腳步感受",
        text: "你選擇「停下腳步感受」，事情往前推了一小步。",
        cash: 800,
        stats: {
          charm: 5,
        },
      },
      {
        name: "繼續走，把提醒放在心上",
        text: "你選擇「繼續走，把提醒放在心上」，心裡比較踏實。",
        cash: 1500,
        stats: {
          fitness: 6,
        },
      },
    ],
  },
];
