import type { Save } from "../game/saves";

import { storyCgOrientation } from "../portrait-art";

export type HunterExpression = "calm" | "smirk" | "stern";
export type HunterCg = "boss_entrance" | "boss_transform" | "chenxi_failure";

const human = import.meta.glob<string>("./hunter-art/hunter-*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

const cgs = import.meta.glob<string>(
  "../../art/story/cg_{boss_entrance,boss_transform,chenxi_failure}_*_{1280,portrait}.jpg",
  { eager: true, query: "?url&no-inline", import: "default" },
);

export const hunterExpressions = {
  calm: [
    "找到了。",
    "聽話，今晚還能留一個完整的。",
    "影。讓開。我來驗這塊材料夠不夠格。",
    "願意不夠。我要看你值不值得被收。",
    "第一場，用我的獸就夠了。",
    "你的羈絆、你的卡片、你查到的那些小秘密——",
    "開始。",
    "時間到了。",
    "還不到帶走的時候。留下你，比現在收走更有用。",
    "五個回合。我給你這點時間站起來。",
    "時間用完了。",
    "新覺醒者若收不乾淨，會壞了這座城市的規矩。",
    "靈能已封。普通人比較長壽。",
  ],
  smirk: ["影說你願意過來。有意思。", "原來還有一點意思。"],
  stern: [
    "新覺醒者。把人，還有那隻獸，都交出來。",
    "退隱的人，站在旁邊就好。這不是你的場子。",
    "把你的獸派出來。贏了再談位置，輸了——也一樣會被帶走。",
    "材料就是材料。點頭，不能改變這件事。",
    "今晚都會算進去。別指望我可憐你。",
    "這次，把上次沒打完的，一次收掉。",
    "那我就認真一點。",
    "就這點程度。",
    "下一次，不會再手下留情。",
    "再給你一次。別以為還有很多次",
    "不必等。",
    "別再追了。你父親的事，從五歲那年以後，本來就不屬你管。",
  ],
} satisfies Record<HunterExpression, string[]>;

const expressions = Object.keys(hunterExpressions) as HunterExpression[];
const byLine = new Map(
  expressions.flatMap((expression) =>
    hunterExpressions[expression].map((line) => [line, expression] as const),
  ),
);

export const hunterArrival = "地面輕輕震了一下";
export const hunterTransformation = "人形裂開";

export const hunterExpression = (text: string): HunterExpression =>
  byLine.get(text) ?? "calm";

export const hunterPortrait = (
  expression: HunterExpression,
): string | undefined => human[`./hunter-art/hunter-${expression}.webp`];

export const hunterStand = (): string | undefined =>
  human["./hunter-art/hunter-stand.webp"];

export function hunterCg(
  name: HunterCg,
  gender: Save["gender"],
): string | undefined {
  return hunterCgVariants(name, gender).landscape;
}

export function hunterCgVariants(
  name: HunterCg,
  gender: Save["gender"],
): {
  landscape?: string;
  portrait?: string;
} {
  const prefix = `../../art/story/cg_${name}_${gender === "boy" ? "male" : "female"}`;
  return {
    landscape: cgs[`${prefix}_1280.jpg`],
    portrait: cgs[`${prefix}_portrait.jpg`],
  };
}

type Preload = {
  status: "pending" | "ready" | "failed";
  done: Promise<void>;
};

const preloads = new Map<string, Preload>();

export function preloadHunterImage(url: string) {
  const cached = preloads.get(url);
  if (cached) return cached;

  const image = new Image();
  image.src = url;
  const preload: Preload = {
    status: "pending",
    done: image.decode().then(
      () => {
        preload.status = "ready";
      },
      () => {
        preload.status = "failed";
      },
    ),
  };
  preloads.set(url, preload);
  return preload;
}

let stopHunterPreloads: (() => void) | undefined;

export function preloadHunterCgs(gender: Save["gender"]) {
  stopHunterPreloads?.();
  const orientation = storyCgOrientation();
  function preload() {
    for (const name of [
      "boss_entrance",
      "boss_transform",
      "chenxi_failure",
    ] as const) {
      const { portrait, landscape } = hunterCgVariants(name, gender);
      const url = (orientation.matches && portrait) || landscape;
      if (url) preloadHunterImage(url);
    }
  }
  preload();
  orientation.addEventListener("change", preload);
  stopHunterPreloads = () => orientation.removeEventListener("change", preload);
}

export function preloadHunterHuman() {
  return [hunterStand(), ...expressions.map(hunterPortrait)].flatMap((url) =>
    url ? [preloadHunterImage(url)] : [],
  );
}

export async function waitForHunterCg(preload: Preload) {
  if (preload.status === "pending") {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        preload.done,
        new Promise<void>((resolve) => {
          timer = setTimeout(resolve, 800);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  }
  return preload.status === "ready";
}
