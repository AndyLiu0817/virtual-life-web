import { chooseBeast } from "../battle-view";
import * as script from "../data/chenxi-mainline-script";
import { chenxiMainline } from "../data/chenxi-mainline";
import type { Scene } from "../data/chenxi-story-script";
import { scriptVars } from "../game/chenxi-story";
import type { Save } from "../game/saves";
import { playScript } from "./script-player";

type MainlineControls = {
  app: HTMLElement;
  getSave(): Save;
  commit(save: Save): void;
  prompt(
    title: string,
    detail?: string,
    choices?: string[],
    cancel?: "block",
  ): Promise<number>;
};

export function bindMainline({
  app,
  getSave,
  commit,
  prompt,
}: MainlineControls) {
  const play = (scene: Scene) => playScript(app, scene, scriptVars(getSave()));

  function updateStory(flags: Partial<Save["chenxi"]["story"]>) {
    const save = getSave();
    commit({
      ...save,
      chenxi: { ...save.chenxi, story: { ...save.chenxi.story, ...flags } },
    });
  }

  async function selectBeast() {
    if (getSave().chenxi.beast) return;
    const species = await chooseBeast(app);
    const save = getSave();
    commit({
      ...save,
      chenxi: { ...save.chenxi, beast: { species, level: 1, xp: 0 } },
    });
  }

  function activateShadow() {
    const save = getSave();
    if (save.chenxi.shadow.active) return;
    commit({
      ...save,
      chenxi: {
        ...save.chenxi,
        story: { ...save.chenxi.story, shadowIntroSeen: true },
        shadow: {
          ...save.chenxi.shadow,
          active: true,
          tile: chenxiMainline.shadow.startTile,
          previousTile: null,
        },
      },
    });
  }

  async function intro() {
    await play(script.shadowIntro);
    activateShadow();
  }

  async function playAwakening() {
    await play(script.awakenMarket);
    await selectBeast();
    await play(script.awakenBeast);
    await play(script.awakenBookstore);
    await play(script.policeAsk);
    const choice = await prompt(
      "",
      "",
      ["把他們交給警察", "不交給警察"],
      "block",
    );
    const policeChoice = choice === 0 ? "police" : "release";
    await play(choice === 0 ? script.policeYes : script.policeNo);
    updateStory({ awakened: true, policeChoice });
  }

  async function invite() {
    await play(script.invite);
    const choice = await prompt("", "", ["答應加入", "拒絕"], "block");
    const gangChoice = choice === 0 ? "join" : "refuse";
    await play(choice === 0 ? script.inviteJoin : script.inviteRefuse);
    updateStory({ gangChoice });
  }

  return { intro, activateShadow, playAwakening, selectBeast, invite, play };
}
