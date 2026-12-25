import type { Stat } from "../game/opening";

export type ChoiceResult = {
  text: string;
  changes: Partial<Record<Stat | "cash", number>>;
  doubleSalary?: true;
};

export type EventChoice = { name: string } & (
  | { original: true }
  | {
      result: ChoiceResult;
      requiresBeast?: true;
      allowPartialPayment?: true;
      detail?: string;
    }
  | {
      condition: {
        stat: Stat;
        threshold: number;
        success: ChoiceResult;
        failure: ChoiceResult;
      };
    }
);

export type EventChoices = readonly [EventChoice, EventChoice];

export const choiceEvents: Record<string, EventChoices | undefined> = {
  "junior-good-12": [
    {
      name: "收學費開班",
      result: {
        text: "你開了一堂「白鷺鷥英文」，路人真的排隊付錢。",
        changes: {
          cash: 500,
          morality: -6,
        },
      },
    },
    {
      name: "免費教大家",
      result: {
        text: "你把單字寫在河堤上，大家念完都跟你道謝。",
        changes: {
          morality: 14,
          intellect: 6,
        },
      },
    },
  ],
  "junior-good-15": [
    {
      name: "收下獎金",
      result: {
        text: "獎金入袋，你決定下一篇也寫成饒舌。",
        changes: {
          cash: 600,
        },
      },
    },
    {
      name: "捐給圖書館買書",
      result: {
        text: "圖書館多了一排新書，管理員特別留了你的借書證號碼。",
        changes: {
          morality: 16,
          intellect: 6,
        },
      },
    },
  ],
  "junior-good-10": [
    {
      name: "開班授課",
      result: {
        text: "同學繳了學費，第一堂課就夾到三隻。",
        changes: {
          charm: 14,
          cash: 200,
        },
      },
    },
    {
      name: "把娃娃送人",
      result: {
        text: "娃娃換了新主人，大家說你比娃娃還可愛。",
        changes: {
          morality: 14,
          charm: 6,
        },
      },
    },
  ],
  "junior-good-08": [
    {
      name: "收下分紅",
      result: {
        text: "攤販把今天的收入分你一份。",
        changes: {
          cash: 500,
        },
      },
    },
    {
      name: "留下來幫忙顧攤",
      result: {
        text: "你幫忙撈了一下午金魚，攤販說下次園遊會再找你。",
        changes: {
          morality: 12,
          charm: 8,
          fitness: -4,
        },
      },
    },
  ],
  "junior-good-05": [
    {
      name: "加入特別節目",
      result: {
        text: "你和三隻狗一起登台，掌聲比狗叫聲還大。",
        changes: {
          charm: 16,
          fitness: -6,
        },
      },
    },
    {
      name: "教社團吹直笛",
      result: {
        text: "你把海豚音的訣竅寫成筆記，社辦牆上多了一張。",
        changes: {
          intellect: 10,
          morality: 8,
        },
      },
    },
  ],
  "junior-bad-02": [
    {
      name: "留下來一起清",
      result: {
        text: "你把碎片一片片撿起來，圖書館恢復安靜。",
        changes: {
          morality: 12,
          fitness: -6,
        },
      },
    },
    {
      name: "先溜再說",
      result: {
        text: "你溜得很快，但背後好像有人在記你的名字。",
        changes: {
          morality: -10,
          intellect: 4,
        },
      },
    },
  ],
  "junior-bad-09": [
    {
      name: "付錢了事",
      result: {
        text: "你付了加料的錢，老闆說下次幫你做原味。",
        changes: {
          cash: -400,
        },
      },
    },
    {
      name: "幫忙洗碗抵帳",
      result: {
        text: "你洗了一大疊碗，老闆說你洗得比工讀生還乾淨。",
        changes: {
          fitness: -10,
          morality: 8,
        },
      },
    },
  ],
  "junior-bad-16": [
    {
      name: "一本本扶回去",
      result: {
        text: "你順便看了好幾本書背，扶完也讀完了。",
        changes: {
          intellect: 8,
          fitness: -8,
        },
      },
    },
    {
      name: "找同學一起整理",
      result: {
        text: "大家一起把書架排好，還順便聊了最近的漫畫。",
        changes: {
          charm: 8,
          morality: 6,
        },
      },
    },
  ],
  "junior-bad-01": [
    {
      name: "老實承認睡著",
      result: {
        text: "老師笑著說誠實的孩子可以再睡五分鐘。",
        changes: {
          morality: 10,
          charm: -4,
        },
      },
    },
    {
      name: "開玩笑帶過",
      result: {
        text: "全班被你逗笑，老師卻在本子上記了一筆。",
        changes: {
          charm: 10,
          morality: -8,
        },
      },
    },
  ],
  "junior-bad-18": [
    {
      name: "照價賠償",
      result: {
        text: "你賠了亮片錢，地上還閃閃發光。",
        changes: {
          cash: -350,
        },
      },
    },
    {
      name: "留下來清乾淨",
      result: {
        text: "你掃了一整節課，掃把上都是亮片。",
        changes: {
          morality: 12,
          fitness: -10,
        },
      },
    },
  ],
  "high-good-04": [
    {
      name: "收下酬勞",
      result: {
        text: "老闆把酬勞裝在杯套裡遞給你。",
        changes: {
          cash: 800,
        },
      },
    },
    {
      name: "請全班喝",
      result: {
        text: "全班舉杯喊你的名字，你成了那天的飲料英雄。",
        changes: {
          charm: 16,
          morality: 6,
          cash: -300,
        },
      },
    },
  ],
  "high-good-13": [
    {
      name: "收下獎金",
      result: {
        text: "獎金到手，你手上還有烤肉香。",
        changes: {
          cash: 700,
        },
      },
    },
    {
      name: "分給大家吃",
      result: {
        text: "大家搶著拿烤好的肉，你只吃到一片，但很開心。",
        changes: {
          morality: 14,
          charm: 8,
        },
      },
    },
  ],
  "high-good-16": [
    {
      name: "認真叫賣一整天",
      result: {
        text: "你用英文叫賣，外國遊客特地繞過來買。",
        changes: {
          charm: 10,
          cash: 500,
        },
      },
    },
    {
      name: "教同學一起喊",
      result: {
        text: "同學學會了幾句，攤位變成小型英文課。",
        changes: {
          intellect: 12,
          morality: 6,
        },
      },
    },
  ],
  "high-good-09": [
    {
      name: "參加廣播社",
      result: {
        text: "廣播社立刻發你一支麥克風。",
        changes: {
          charm: 16,
          intellect: -4,
        },
      },
    },
    {
      name: "把稿子寫成作文",
      result: {
        text: "你的廣播稿被老師貼在公布欄當範文。",
        changes: {
          intellect: 14,
          morality: 4,
        },
      },
    },
  ],
  "high-good-18": [
    {
      name: "自己吃掉",
      result: {
        text: "你吃得乾乾淨淨，飽到下午都想睡。",
        changes: {
          fitness: 16,
          charm: -4,
        },
      },
    },
    {
      name: "和同學分著吃",
      result: {
        text: "一支雞腿分成好幾塊，友情也跟著變大。",
        changes: {
          morality: 12,
          charm: 10,
        },
      },
    },
  ],
  "high-bad-01": [
    {
      name: "留下來訂正",
      result: {
        text: "你把每題都訂正一遍，下次看到 B 會多看一眼。",
        changes: {
          intellect: 12,
          fitness: -6,
        },
      },
    },
    {
      name: "笑笑就算了",
      result: {
        text: "你把考卷摺成紙飛機，老師在後面嘆了口氣。",
        changes: {
          charm: 8,
          intellect: -8,
        },
      },
    },
  ],
  "high-bad-04": [
    {
      name: "照價買下",
      result: {
        text: "你買了一杯熱奶茶，捧著它度過整個八月。",
        changes: {
          cash: -500,
        },
      },
    },
    {
      name: "幫忙顧店抵掉",
      result: {
        text: "你幫忙顧了一小時店，老闆請你喝一杯冰的。",
        changes: {
          morality: 10,
          fitness: -8,
        },
      },
    },
  ],
  "high-bad-13": [
    {
      name: "買新的賠",
      result: {
        text: "你買了新吐司，烤吐司機還在冒煙。",
        changes: {
          cash: -400,
        },
      },
    },
    {
      name: "自己動手清烤吐司機",
      result: {
        text: "你把烤吐司機刷乾淨，阿姨說你有誠意。",
        changes: {
          morality: 10,
          fitness: -6,
        },
      },
    },
  ],
  "high-bad-10": [
    {
      name: "搭計程車趕回去",
      result: {
        text: "計程車司機聽完也笑了，但還是準時把你送到。",
        changes: {
          cash: -600,
        },
      },
    },
    {
      name: "走路回去",
      result: {
        text: "你走了一大段路，到的時候腿很痠，腦袋很清醒。",
        changes: {
          fitness: 12,
          intellect: -6,
        },
      },
    },
  ],
  "high-bad-15": [
    {
      name: "跟老師解釋",
      result: {
        text: "老師聽完，把集點卡還你，叫你下次帶准考證。",
        changes: {
          morality: 10,
          charm: -4,
        },
      },
    },
    {
      name: "回家苦讀",
      result: {
        text: "你回家把課本讀了三遍，集點卡被夾在第一頁。",
        changes: {
          intellect: 14,
          charm: -6,
        },
      },
    },
  ],
  "university-good-04": [
    {
      name: "收代言費",
      result: {
        text: "店家把代言費匯給你，貓咪拉花繼續厭世。",
        changes: {
          cash: 1000,
        },
      },
    },
    {
      name: "把錢捐給動物之家",
      result: {
        text: "動物之家寄來一張貓咪照片，表情比拿鐵開心。",
        changes: {
          morality: 16,
          charm: 6,
        },
      },
    },
  ],
  "university-good-07": [
    {
      name: "收下雞排獎金",
      result: {
        text: "雞排和獎金一起到手，今天很歐趴。",
        changes: {
          cash: 900,
        },
      },
    },
    {
      name: "請讀書會吃宵夜",
      result: {
        text: "讀書會吃完宵夜，決定下次還要找你一起讀書。",
        changes: {
          charm: 14,
          morality: 8,
          cash: -300,
        },
      },
    },
  ],
  "university-good-13": [
    {
      name: "領獎並受訪",
      result: {
        text: "你拿著倒著的獎牌受訪，照片被轉了好幾次。",
        changes: {
          charm: 18,
          intellect: -4,
        },
      },
    },
    {
      name: "把獎金捐出去",
      result: {
        text: "你只留了一點獎金，其餘捐給系學會辦活動。",
        changes: {
          morality: 16,
          cash: 300,
        },
      },
    },
  ],
  "university-good-10": [
    {
      name: "接住全部自己吃",
      result: {
        text: "你接住每一顆，晚餐直接解決。",
        changes: {
          fitness: 12,
          charm: -4,
        },
      },
    },
    {
      name: "分給排隊的人",
      result: {
        text: "排隊的人接到雞蛋糕，紛紛幫你鼓掌。",
        changes: {
          morality: 12,
          charm: 10,
        },
      },
    },
  ],
  "university-good-14": [
    {
      name: "收下暖場費",
      result: {
        text: "主辦單位把暖場費交給你。",
        changes: {
          cash: 900,
        },
      },
    },
    {
      name: "留下來幫忙收拾",
      result: {
        text: "你幫忙收完場地，工作人員說下次還想找你。",
        changes: {
          morality: 14,
          fitness: -6,
        },
      },
    },
  ],
  "university-bad-18": [
    {
      name: "認分付錢",
      result: {
        text: "你付了一週飯錢，決定這週吃清淡一點。",
        changes: {
          cash: -700,
        },
      },
    },
    {
      name: "打工抵帳",
      allowPartialPayment: true,
      result: {
        text: "你在學餐洗了一晚盤子，老闆少收你一些。",
        changes: {
          fitness: -10,
          morality: 8,
          cash: -200,
        },
      },
    },
  ],
  "university-bad-04": [
    {
      name: "賠償清潔費",
      result: {
        text: "你付了清潔費，地板看起來很滿意。",
        changes: {
          cash: -600,
        },
      },
    },
    {
      name: "自己留下來拖乾淨",
      result: {
        text: "你拖了一整間教室，地板終於不黏了。",
        changes: {
          morality: 12,
          fitness: -10,
        },
      },
    },
  ],
  "university-bad-13": [
    {
      name: "送修",
      result: {
        text: "車行老闆說這台車比你還想休息。",
        changes: {
          cash: -800,
        },
      },
    },
    {
      name: "自己學修車",
      result: {
        text: "你看了三部教學影片，終於把車鍊裝回去。",
        changes: {
          intellect: 10,
          fitness: -8,
        },
      },
    },
  ],
  "university-bad-15": [
    {
      name: "去找教授討論",
      result: {
        text: "教授看了你的考古題筆記，提醒你題目每年都會變。",
        changes: {
          intellect: 14,
          charm: -4,
        },
      },
    },
    {
      name: "一笑置之",
      result: {
        text: "你把考卷貼在牆上當紀念，下次還是沒讀到重點。",
        changes: {
          charm: 8,
          intellect: -8,
        },
      },
    },
  ],
  "university-bad-16": [
    {
      name: "一個人完成發表",
      result: {
        text: "你一個人講完全場，教授給了你很高的分數。",
        changes: {
          intellect: 10,
          charm: 6,
          fitness: -8,
        },
      },
    },
    {
      name: "找組員理論",
      result: {
        text: "組員終於回訊息，但氣氛有點尷尬。",
        changes: {
          morality: 8,
          charm: -8,
        },
      },
    },
  ],
  "chenxi-life-1": [
    {
      name: "留下來多念幾段",
      result: {
        text: "你念到天黑，阿姨們約你下週再來。",
        changes: {
          intellect: 30,
          fitness: -10,
        },
      },
    },
    {
      name: "念完就回家休息",
      result: {
        text: "你早早回家，睡了一個好覺。",
        changes: {
          intellect: 15,
          fitness: 8,
        },
      },
    },
  ],
  "chenxi-life-2": [
    {
      name: "請假補眠",
      result: {
        text: "你請了半天假，醒來終於記得結局。",
        changes: {
          cash: -3000,
          fitness: 12,
        },
      },
    },
    {
      name: "硬撐去上班",
      result: {
        text: "你在會議上打了三個哈欠，主管都看到了。",
        changes: {
          intellect: -25,
          charm: -6,
        },
      },
    },
  ],
  "chenxi-life-3": [
    {
      name: "接受訪問邀約",
      result: {
        text: "你上了節目，講話比上次更有條理。",
        changes: {
          charm: 25,
          fitness: -10,
        },
      },
    },
    {
      name: "婉拒邀約",
      result: {
        text: "你把時間拿來讀書，心裡很踏實。",
        changes: {
          morality: 10,
          intellect: 8,
        },
      },
    },
  ],
  "chenxi-life-5": [
    {
      name: "存起來",
      result: {
        text: "紅包變成存款，你覺得自己長大了。",
        changes: {
          cash: 9000,
        },
      },
    },
    {
      name: "請同事喝下午茶",
      result: {
        text: "下午茶讓整個部門都記住你的紅包。",
        changes: {
          cash: 5000,
          charm: 15,
        },
      },
    },
  ],
  "chenxi-life-6": [
    {
      name: "一次繳清",
      result: {
        text: "帳單繳清，手機終於完全屬於你。",
        changes: {
          cash: -4000,
        },
      },
    },
    {
      name: "申請延後付款",
      allowPartialPayment: true,
      result: {
        text: "你付了一部分，剩下的下個月再說。",
        changes: {
          cash: -2000,
          morality: -8,
        },
      },
    },
  ],
  "chenxi-life-7": [
    {
      name: "全部存起來",
      result: {
        text: "獎金全進帳戶，你決定不張揚。",
        changes: {
          cash: 24000,
        },
      },
    },
    {
      name: "請朋友吃大餐",
      result: {
        text: "朋友們吃得很開心，還幫你拍了合照。",
        changes: {
          cash: 16000,
          charm: 18,
        },
      },
    },
  ],
  "chenxi-life-8": [
    {
      name: "照分攤付錢",
      result: {
        text: "你付了分攤費，水終於不再漏。",
        changes: {
          cash: -6000,
        },
      },
    },
    {
      name: "自己先動手修",
      condition: {
        stat: "fitness",
        threshold: 300,
        success: {
          text: "你捲起袖子修好了小管線，住戶都來道謝。",
          changes: {
            fitness: 10,
          },
        },
        failure: {
          text: "你越修越漏，最後還是請師傅來。",
          changes: {
            cash: -6000,
            fitness: -8,
          },
        },
      },
    },
  ],
  "chenxi-life-11": [
    {
      name: "帶靈獸去看醫生",
      result: {
        text: "醫生說只是吃太飽，靈獸恢復精神。",
        changes: {
          cash: -3000,
        },
      },
      requiresBeast: true,
    },
    {
      name: "讓靈獸自己休息",
      original: true,
    },
  ],
  "chenxi-life-26": [
    {
      name: "收下卡片",
      original: true,
    },
    {
      name: "把卡片讓給旁邊的小孩",
      result: {
        text: "小孩開心地收下卡片，老闆對你比了個讚。",
        changes: {
          morality: 15,
          charm: 6,
        },
      },
    },
  ],
  "chenxi-life-27": [
    {
      name: "買件新外套",
      result: {
        text: "新外套口袋很牢，卡片一張都沒少。",
        changes: {
          cash: -2500,
        },
      },
      detail: "不失去卡片",
    },
    {
      name: "摸摸口袋認了",
      original: true,
    },
  ],
  "chenxi-life-29": [
    {
      name: "搭計程車趕上",
      result: {
        text: "計程車一路超車，你準時抵達。",
        changes: {
          cash: -1500,
        },
      },
      detail: "不會暫停下一回合",
    },
    {
      name: "認了，今天休息",
      original: true,
    },
  ],
  "chenxi-life-32": [
    {
      name: "謝謝老闆就好",
      original: true,
    },
    {
      name: "趁機提出改善提案",
      condition: {
        stat: "intellect",
        threshold: 400,
        success: {
          text: "老闆聽完你的提案，決定加薪之外再給你一個新專案。",
          changes: {
            intellect: 15,
          },
          doubleSalary: true,
        },
        failure: {
          text: "老闆點點頭，說下次準備好再來。",
          changes: {},
          doubleSalary: true,
        },
      },
    },
  ],
};
