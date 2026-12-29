import { lines, type Scene } from "./chenxi-story-script";

const scene = (id: string, background: string, text: string): Scene => ({
  id,
  scene: background,
  lines: lines(text),
});

export const fatherChainScenes = {
  offer: scene(
    "father-quest-offer",
    "library",
    `
蔡伯：店門口那張委託，不是普通跑腿。
蔡伯：你爸爸以前也接過類似的活。走一圈、看一場、再問一個不該問的人。
主角：所以這是在找他？
蔡伯：是在確認你還記得回家的路。接不接，你自己決定。
`,
  ),
  complete: scene(
    "father-quest-complete",
    "library",
    `
蔡伯：三件事都辦完了。我本來不打算把這個拿出來。
旁白：蔡伯從抽屜裡取出一枚舊護符，繩子已經磨白。
蔡伯：你爸爸走的那天，把它留在櫃檯。他說孩子若肯把路走完，就交給孩子。
主角：這能擋住今晚要來的人嗎？
蔡伯：擋不住全部。但能讓你的獸多撐一口氣。
蔡伯：還有一句：影不是第一個知道你父親下落的人。他只是第一個肯跟你對打的。
主角：……我收下。
`,
  ),
};

export const bossChainIntro = lines(`
旁白：護符在胸口輕輕熱了一下。
蔡伯：（遠遠喊）那是你爸爸留下的。今晚別把它摘下來。
追獵者：遺物？有意思。材料身邊原來還有人送行。
主角：這不是遺物。這是他要我走完的路。
`);
