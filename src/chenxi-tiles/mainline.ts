import { showLifeEvent } from "./handlers/event";
import { mapCards } from "../data/map-cards";
import { rollDice } from "../game/board";
import { activateShield } from "../game/map-card-state";
import type { TrapPlay } from "../game/map-card-traps";
import {
  askDefense,
  cardBanner,
  defenseSound,
  insureBattle,
  type BattleSettlement,
} from "./map-card-turn";
import { mintBeast, withParty } from "../game/beast-party";
import type { StillPose } from "../board-view";
import { Battle, settleBattle } from "../game/battle";
import {
  canDuelShadow,
  completeShadowBuyout,
  planShadowCard,
  settleShadowDuel,
  shadowDialogue,
  shadowEnemy,
  shadowTurn,
  withShadow,
} from "../game/chenxi-shadow";
import { shouldInvite } from "../game/chenxi-mainline";
import { chenxiMoney } from "../data/chenxi-story";
import "./mainline.css";
import { chooseBeast, playBattle } from "../battle-view";
import * as script from "../data/chenxi-mainline-script";
import { chenxiMainline } from "../data/chenxi-mainline";
import { chenxiRival } from "../data/chenxi-rival";
import type { Scene } from "../data/chenxi-story-script";
import { scriptVars } from "../game/chenxi-story";
import type { Save } from "../game/saves";
import { playScript } from "./script-player";

type MainlineControls = {
  app: HTMLElement;
  getSave(): Save;
  commit(save: Save): void;
  playTrap(play: TrapPlay, by: "shadow"): Promise<boolean>;
  placeRival?(tile: number | null, pose?: StillPose): void;
  animateRival?(from: number, to: number): Promise<void>;
  rivalDice?(values: number[]): void;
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
  playTrap,
  prompt,
  placeRival,
  animateRival,
  rivalDice,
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
    const minted = mintBeast(getSave(), species, 1);
    commit(withParty(minted.save, [minted.beast]));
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
          personality: chenxiRival.personality,
        },
      },
    });
    placeRival?.(chenxiMainline.shadow.startTile);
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

  async function shadowDuel(duelTurn = getSave().turn) {
    if (!canDuelShadow(getSave(), duelTurn)) return;
    placeRival?.(getSave().chenxi.shadow.tile);
    if (shouldInvite(getSave(), 1)) await invite();
    const dialogue = shadowDialogue(getSave());
    if (dialogue.waver) commit(withShadow(getSave(), { wavered: true }));
    await play(dialogue.open);
    const battle = new Battle(getSave(), shadowEnemy(getSave()));
    const mode = await prompt(
      `影 Lv${battle.enemy.level} 擋住去路`,
      "",
      ["親自戰鬥", "自動戰鬥"],
      "block",
    );
    let clueScenes: Scene[] = [];
    const apply = (result: BattleSettlement) => {
      const duel = settleShadowDuel(
        result.save,
        battle.outcome!,
        result.penalty,
        duelTurn,
      );
      clueScenes = duel.scenes;
      commit(duel.save);
      return { ...result, cash: result.cash + duel.cash };
    };
    await playBattle(app, battle, mode === 1, () => {
      const result = insureBattle(prompt, battle.save, settleBattle(battle));
      return result instanceof Promise ? result.then(apply) : apply(result);
    });
    if (battle.outcome === "win") await play(dialogue.win);
    if (battle.outcome === "loss") await play(dialogue.loss);
    if (clueScenes.length) {
      await play(script.duelClue);
      for (const scene of clueScenes) await play(scene);
    }
    if (battle.outcome === "loss")
      placeRival?.(getSave().chenxi.shadow.tile, "win");
  }

  async function playShadowTurn(dice?: number[]) {
    let baseDice = dice;
    const plan = getSave().chenxi.shadow.skipTurn
      ? null
      : planShadowCard(
          getSave(),
          Math.random,
          () => (baseDice ??= rollDice(2)),
        );
    const notice = app.querySelector("#notice");
    const usedTrap = plan?.kind === "trap" && (await playTrap(plan, "shadow"));
    const trapNotice = usedTrap ? notice?.textContent : "";
    if (plan?.kind === "defense") commit(activateShield(getSave(), "shadow"));
    if (plan && plan.kind !== "trap")
      await cardBanner(app, `影使用了「${mapCards[plan.id].name}」`, plan.id);
    const result = shadowTurn(getSave(), baseDice, Math.random, {
      cardPlay: plan?.kind === "move" ? plan : undefined,
      askBuyout: true,
    });
    if (!result) return false;
    if (result.dice.length) rivalDice?.(result.dice);
    for (let i = 1; i < result.path.length; i++)
      await animateRival?.(result.path[i - 1], result.path[i]);
    commit(result.save);
    placeRival?.(result.save.chenxi.shadow.tile);
    if (notice)
      notice.textContent =
        [trapNotice, result.notice].filter(Boolean).join(" ") ||
        "影走完了這一回合。";
    if (result.rested) {
      await cardBanner(app, result.notice!);
      return true;
    }
    for (const card of result.defenses ?? []) {
      defenseSound(card);
      await cardBanner(app, `影使用了「${mapCards[card].name}」`, card);
    }
    let buyout = result.buyout;
    if (result.pending) {
      const { card, name } = result.pending;
      const use = await askDefense(prompt, card, `影要強制收購${name}。`);
      const completed = completeShadowBuyout(getSave(), result.pending, use);
      commit(completed.save);
      buyout = completed.buyout;
      if (completed.counter) result.counter = completed.counter;
      if (notice && completed.notice)
        notice.textContent += ` ${completed.notice}`;
      if (use) {
        defenseSound(card);
        await cardBanner(
          app,
          `你使用了「${mapCards[card].name}」，擋下了強制收購`,
          card,
        );
      }
    }
    if (result.counter) await prompt("保全反擊", result.counter);
    if (buyout) {
      const { name, price } = buyout;
      await prompt(
        `影強制收購了${name}`,
        `他付給你 ${chenxiMoney(price)}。`,
        undefined,
        "block",
      );
      placeRival?.(result.save.chenxi.shadow.tile, "win");
    }
    if (result.lifeEvent) await showLifeEvent(app, result.lifeEvent, true);
    if (result.duel) await shadowDuel();
    return false;
  }

  return {
    intro,
    activateShadow,
    playAwakening,
    selectBeast,
    invite,
    shadowDuel,
    playShadowTurn,
  };
}
