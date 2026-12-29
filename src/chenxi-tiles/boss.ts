import { updateCollection } from "../collection-view";
import { insureCashEvent } from "./map-card-turn";
import { playEffect } from "../audio";
import { bossArt } from "../boss-art";
import { bossArenaArt, playBossBattle } from "../boss-battle-view";
import {
  ordinaryChoices,
  showBossRating,
  showOrdinaryEnding,
} from "../boss-result-view";
import { bossScene, repeatDefeat } from "../data/boss-script";
import { bossTuning } from "../data/boss-tuning";
import { chenxiMainline } from "../data/chenxi-mainline";
import type { Scene } from "../data/chenxi-story-script";
import { BossBattle } from "../game/boss-battle";
import {
  bossAtTurnStart,
  defeatBoss,
  defeatByBoss,
  failBossIfExhausted,
  resolveLegendary,
  grantNgPlusCosmetics,
  restartChenxi,
  saveBossBattle,
  withBoss,
  withOutcome,
} from "../game/boss-flow";
import { chenxiRating, recordChenxiRating } from "../game/campaign";
import { shadowRevealBranch } from "../game/chenxi-mainline";
import { fatherChainComplete } from "../game/chenxi-quests";
import { scriptVars, type ScriptVars } from "../game/chenxi-story";
import type { Save } from "../game/saves";
import { hunterCgVariants, type HunterCg } from "./hunter-art";
import { playScript } from "./script-player";

type Controls = {
  app: HTMLElement;
  getSave: () => Save;
  commit: (save: Save) => void;
  home: () => void;
  place: () => void;
  placeRival?: (tile: number | null) => void;
  selectBeast: () => Promise<void>;
  prompt: (
    title: string,
    detail?: string,
    choices?: string[],
    cancel?: "block",
  ) => Promise<number>;
};

export function bindBoss({
  app,
  getSave,
  commit,
  home,
  place,
  placeRival,
  selectBeast,
  prompt,
}: Controls) {
  const { art, audio } = bossTuning;
  let randomValues: number[] = [];
  let captureRandom: number | undefined;
  let dealSeed: number | undefined;
  const random = () => randomValues.shift() ?? Math.random();
  const play = (
    scene: Scene,
    vars?: ScriptVars,
    music?: Parameters<typeof playScript>[3],
  ) =>
    playScript(
      app,
      scene,
      { ...scriptVars(getSave()), background: bossArenaArt(), ...vars },
      music,
    );

  const playHunter = (
    scene: Scene,
    music: Parameters<typeof playScript>[3],
    cg?: HunterCg,
    fallback = bossArenaArt(),
  ) => {
    const art = cg ? hunterCgVariants(cg, getSave().gender) : undefined;
    return play(
      scene,
      {
        hunterHuman: true,
        background: art?.landscape ?? fallback,
        ...(art?.landscape && {
          hunterCg: { fallback, portrait: art.portrait },
        }),
      },
      music,
    );
  };

  function restart() {
    const next = restartChenxi(getSave());
    commit(next);
    place();
    placeRival?.(null);
  }

  async function win() {
    if (!getSave().chenxi.boss.captureResolved) {
      await play(bossScene("victory", "victory"), {}, audio.clear);
      await play(
        bossScene("legendary", "appear"),
        {
          background: bossArt(art.legendary),
          illustration: bossArt(art.xishu),
        },
        audio.clear,
      );
      const before = getSave();
      const resolved = resolveLegendary(
        before,
        () => captureRandom ?? random(),
      );
      if (
        before.campaign.legendary !== "captured" &&
        resolved.campaign.legendary === "captured"
      )
        updateCollection([], { captures: 1 });
      commit(resolved);
    }
    const caught = getSave().campaign.legendary === "captured";
    playEffect(caught ? audio.capture : audio.miss);
    await play(
      bossScene(caught ? "capture" : "miss", caught ? "capture" : "miss"),
      {
        background: bossArt(art.legendary),
        illustration: bossArt(art.xishu),
      },
      audio.clear,
    );
    await play(
      bossScene(
        "continuation",
        "continueCommon",
        shadowRevealBranch(getSave()) === "accepted"
          ? "continueAccepted"
          : "continueRefused",
      ),
      {
        background: bossArt(art.continuation),
        shadowTrueName: chenxiMainline.shadowTrueName,
        subtitle: "待續",
      },
      audio.clear,
    );
    const rating = chenxiRating(getSave());
    await showBossRating(app, rating);
    commit(
      grantNgPlusCosmetics(
        withOutcome(recordChenxiRating(getSave(), rating), "cleared"),
        Object.keys(updateCollection([getSave()]).jobs).length,
      ),
    );
    home();
  }

  async function fail() {
    if (getSave().chenxi.result.outcome !== "ordinary") {
      await playHunter(
        bossScene("failure", "failure"),
        audio.fail,
        "chenxi_failure",
        bossArt(art.failure),
      );
      const choice = await prompt("選擇", "", [...ordinaryChoices], "block");
      if (choice === 0) {
        await play(
          bossScene("restart", "restart"),
          { background: bossArt(art.failure) },
          audio.fail,
        );
        restart();
        return;
      }
      const save = getSave();
      const { branches } = scriptVars(save);
      await play(
        bossScene(
          "ordinary",
          "ordinaryCommon",
          branches?.includes("has18th")
            ? "ordinaryGrandpaGone"
            : "ordinaryGrandpa",
          save.spouse || save.partner ? "ordinaryPartner" : "ordinarySingle",
          "ordinaryEnd",
        ),
        { background: bossArt(art.failure), subtitle: "平凡人生" },
        audio.fail,
      );
      commit(withOutcome(getSave(), "ordinary"));
    }
    if ((await showOrdinaryEnding(app)) === 0) home();
    else {
      await play(
        bossScene("restart", "restart"),
        { background: bossArt(art.failure) },
        audio.fail,
      );
      restart();
    }
  }

  async function atTurnStart() {
    const initial = getSave();
    const { boss, result } = initial.chenxi;
    if (boss.phase === "cleared") {
      if (result.outcome === "cleared") home();
      else await win();
      return;
    }
    if (failBossIfExhausted(initial).chenxi.boss.phase === "failed") {
      if (boss.phase !== "failed")
        commit(withBoss(initial, { phase: "failed" }));
      await fail();
      return;
    }
    if (!bossAtTurnStart(initial)) return;
    if (!initial.chenxi.beast) await selectBeast();
    if (!getSave().chenxi.beast) return;
    if (!boss.battle) {
      if (!boss.introSeen) {
        const accepted = shadowRevealBranch(getSave()) === "accepted";
        await playHunter(
          bossScene(
            "intro",
            "introCommon",
            ...(fatherChainComplete(getSave())
              ? (["introChain"] as const)
              : []),
            accepted ? "introAccepted" : "introRefused",
          ),
          "story",
          "boss_entrance",
        );
        await playHunter(
          bossScene("opening", "opening"),
          audio.phase1,
          "boss_entrance",
        );
      } else
        await playHunter(
          bossScene("rematch", "rematch"),
          audio.phase1,
          "boss_entrance",
        );
    }
    const save = boss.battle
      ? getSave()
      : withBoss(getSave(), { attempts: boss.attempts + 1, introSeen: true });
    const battle = new BossBattle(save, random, dealSeed);
    const persist = () => commit(saveBossBattle(getSave(), battle));
    commit(saveBossBattle(save, battle));
    const clearBoss = () => commit(defeatBoss(getSave()));
    if (!battle.outcome)
      await playBossBattle(
        app,
        battle,
        persist,
        () =>
          playHunter(
            bossScene("transform", "transform"),
            audio.phase2,
            "boss_transform",
            bossArt(art.transform),
          ),
        clearBoss,
      );
    else if (battle.outcome === "win") clearBoss();
    if (battle.outcome === "win") {
      await win();
    } else if (battle.outcome === "loss") {
      const before = getSave();
      const defeated = defeatByBoss(before);
      const loss = before.cash - defeated.cash;
      commit(
        loss
          ? (await insureCashEvent(prompt, before, defeated, loss)).save
          : defeated,
      );
      await playHunter(
        getSave().chenxi.boss.attempts >= 2
          ? repeatDefeat()
          : bossScene("defeat", "defeat"),
        audio.fail,
      );
    }
  }

  return {
    atTurnStart,
    debug: {
      state: () => structuredClone(getSave()),
      setRandom: (sequence: number[]) => {
        randomValues = [...sequence];
      },
      setDealSeed: (seed: number) => {
        dealSeed = seed >>> 0;
      },
      skipScript: () =>
        app
          .querySelector<HTMLButtonElement>(
            ".chenxi-script[open] .chenxi-script-skip",
          )
          ?.click(),
    },
    setCaptureRandom: (value: number) => {
      captureRandom = value;
    },
  };
}
