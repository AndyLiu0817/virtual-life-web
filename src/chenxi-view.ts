import { updateCollection } from "./collection-view";
import { showBattleCardBox } from "./battle-card-box";
import { addBattleCards } from "./game/battle-deck";
import {
  investStationBeast,
  stationBeast,
  stationCandidates,
  stationedBeast,
  stationInvestOffer,
  stationToll,
  withDistricts,
} from "./game/chenxi-stations";
import {
  buildSignboard,
  canBuildSignboard,
  persistStationHp,
  signboardOf,
  stationedHp,
} from "./game/chenxi-signboards";
import { signboardCost } from "./data/chenxi-lots";
import { occupyGuardianProperty } from "./game/chenxi-guardians";
import { beastLabel } from "./game/beast-party";
import { majorMatchesJob } from "./game/majors";
import { turnaroundBonus, turnaroundNotice } from "./game/board";
import { cityMinigameIds } from "./data/chenxi-city-minigames";
import { playCityGame } from "./chenxi-tiles/handlers/game";
import { cityChoice } from "./chenxi-tiles/dialog";
import { cityTutorial } from "./data/tutorial";
import {
  bindMapCardTurn,
  askPayment,
  cardBanner,
  defenseSound,
  insureCashEvent,
  insureBattle,
  type BattleSettlement,
} from "./chenxi-tiles/map-card-turn";
import {
  consumeCard,
  setCardStatus,
  thaw,
  type CardSide,
} from "./game/map-card-state";
import { isTrap, type TrapPlay } from "./game/map-card-traps";
import { rivalToll } from "./game/chenxi";
import { jobArt } from "./chenxi-job-art";
import { ensureJobPawnReady } from "./chenxi-idle-preload";
import { holdsJob } from "./game/chenxi-perks";
import { chenxiTurnLimit } from "./game/chenxi-ngplus";
import {
  offerCapture,
  offerGuardianChallenge,
  showGuardianCapture,
} from "./chenxi-tiles/capture-view";
import { isWildCapturable } from "./game/beast-capture";
import {
  getParty,
  mintBeast,
  replaceBeast,
  withParty,
} from "./game/beast-party";
import { bossTuning } from "./data/boss-tuning";
import { bindBoss } from "./chenxi-tiles/boss";
import {
  announceBoss,
  bossAtTurnStart,
  withBoss,
  withOutcome,
} from "./game/boss-flow";
import { bossDefaults } from "./game/boss-schema";
import { showBeastMenu } from "./chenxi-tiles/beast-menu";
import { showBeastGrowth, showPartyGrowth } from "./beast-evolution";
import { levelUpBeast, type BeastLevelUp } from "./game/beast-growth";
import { creditRival, shadowJob, withShadow } from "./game/chenxi-shadow";
import type { StillPose } from "./board-view";
import { bindMainline } from "./chenxi-tiles/mainline";
import { chenxiMainline, createDetourPicker } from "./data/chenxi-mainline";
import {
  needsOpeningBeast,
  shouldAwaken,
  shouldIntroduceShadow,
  shouldInvite,
} from "./game/chenxi-mainline";
import { beastStats, starters, type BeastId } from "./data/beasts";
import { chenxiStation } from "./data/chenxi-economy";
import { showStocks } from "./chenxi-tiles/stock-menu";
import { stocks } from "./data/chenxi-stocks";
import {
  publishStockNews,
  registerStockNews,
  stockOfTile,
  stockRoundEnd,
} from "./game/chenxi-stocks";
import { showShadowDossier } from "./chenxi-tiles/shadow-dossier";
import { chooseMetroDestination } from "./chenxi-tiles/metro-menu";
import { showStockNewsToast } from "./chenxi-tiles/stock-news";
import "./chenxi-tiles/shadow-intel.css";
import { showItems } from "./chenxi-tiles/items-menu";
import { withEconomy } from "./game/chenxi-gear";
import { playBattle, showCardDraw } from "./battle-view";
import { cardIds } from "./data/battle-cards";
import { mapCards } from "./data/map-cards";
import { drawCardTile, drawnCardName, grantCard } from "./game/card-draw";
import {
  mapCardDice,
  mapCardSteps,
  mapCardDestination,
  playMapCard,
  recallMapCard,
  reverseChenxiStep,
} from "./game/chenxi-map-cards";
import { isArmedMapCard, type ArmedMapCard } from "./game/map-card-schema";
import { showMapHand, showStarterMapCards } from "./chenxi-tiles/map-hand";
import { Battle, settleBattle } from "./game/battle";
import {
  captureGuardian,
  captureShadowGuardian,
  shadowGuardian,
  guardianChallengeDue,
  guardianEnemy,
  rollGuardian,
  type GuardianSpec,
} from "./game/chenxi-guardians";
import heroBoy from "./board-art/university/boy-intro.webp";
import heroGirl from "./board-art/university/girl-intro.webp";
import { playEffect } from "./audio";
import {
  chenxiBoard,
  districtAt,
  districtLabel,
  districtTileIds,
} from "./data/chenxi-board";
import { jobByName } from "./data/chenxi-jobs";
import {
  buyOutRival,
  canRollChenxi,
  changeJob,
  chenxiStep,
  districtOwnerName,
  finishChenxiTurn,
  invest,
  metroFare,
  metroRideBlock,
  onRivalPaid,
  paySalary,
  salary,
  promotion,
  propertyCost,
  rideMetro,
  rivalOwner,
  settleRivalToll,
  stationName,
  stubNotice,
} from "./game/chenxi";
import {
  activeDeity,
  deities,
  deityTurnEffect,
  nextDeity,
  stepChoices,
} from "./game/deities";
import { changeText } from "./event-view";
import { showCareers } from "./chenxi-careers";
import { promotionHeading } from "./game/career-lap";
import { canPeekRivalHand, canPreviewNextTile } from "./game/job-map-skills";
import { chenxiTileLabels } from "./data/junior";
import { directions } from "./game/board";
import type { Save } from "./game/saves";
import "./chenxi-view.css";
import { chenxiTileHandlers } from "./chenxi-tiles/registry";
import { spouseSalary } from "./game/chenxi-love";
import { chenxiMoney } from "./data/chenxi-story";
import { progress, progressGap } from "./game/chenxi-progress";
import { evaluateQuests, withQuests } from "./game/chenxi-quests";
import { fatherChainIds } from "./data/chenxi-quests";
import { fatherChainScenes } from "./data/chenxi-quest-script";
import {
  offerQuestsAfterTile,
  playQuestScenes,
  showQuestBoard,
} from "./chenxi-tiles/quest-board";
import { playScript } from "./chenxi-tiles/script-player";
import { scriptVars } from "./game/chenxi-story";

interface CityControls {
  app: HTMLElement;
  prompt(
    title: string,
    detail?: string,
    choices?: string[],
    cancel?: "block" | "decline",
  ): Promise<number>;
  roll: HTMLButtonElement;
  debug: boolean;
  showStarterCards?: boolean;
  home(): void;
  persist(showNotice?: boolean): void;
  getSave(): Save;
  update(save: Save, refresh?: boolean): void;
  place(): void;
  placeRival?(tile: number | null, pose?: StillPose): void;
  animateRival?(from: number, to: number): Promise<void>;
  rivalDice?(values: number[]): void;
  pulseMapShield?(side: CardSide): void;
  animateStep(from: number, to: number): Promise<void>;
  chooseRoute(steps: number): Promise<void>;
  follow(active: boolean): void;
  lock(active: boolean): void;
  dice(values: number[]): Promise<void>;
}

const money = (n: number) => `${n.toLocaleString("zh-TW")} 元`;
const title = (save: Save) =>
  jobByName(save.chenxi.job).titles[save.chenxi.jobLevel - 1];

export function bindChenxiTurns(
  controls: CityControls,
  rivalPaid = onRivalPaid,
) {
  const { app, prompt, getSave, update, persist, roll } = controls;
  const mapButton = app.querySelector<HTMLButtonElement>("#map-hand")!;
  const armedButton = app.querySelector<HTMLButtonElement>("#map-armed")!;
  const notice = app.querySelector<HTMLElement>("#notice")!;
  function syncMapButtons() {
    const save = getSave();
    const locked = busy || roll.disabled || save.chenxi.mapCards.extraRoll;
    mapButton.disabled =
      locked || save.chenxi.mapCards.frozen || !save.chenxi.mapHand.length;
    armedButton.disabled = locked;
  }
  function setCardState(changes: Partial<Save["chenxi"]["mapCards"]>) {
    const save = getSave();
    update({
      ...save,
      chenxi: {
        ...save.chenxi,
        mapCards: { ...save.chenxi.mapCards, ...changes },
      },
    });
  }
  function openCardBox() {
    if (getSave().chenxi.boss.battle) return;
    void run(() => showBattleCardBox(app, getSave, commit), false, {
      showNotice: false,
    });
  }
  app.querySelector<HTMLButtonElement>("#battle-hand")!.onclick = openCardBox;
  app.querySelector<HTMLButtonElement>("#battle-card-box")!.onclick =
    openCardBox;
  app.querySelector<HTMLButtonElement>("#chenxi-beast")!.onclick = () =>
    void run(() => showBeastMenu(app, getSave, commit), false);
  const questNotices: {
    title: string;
    detail: string;
    clueScenes?: ReturnType<
      typeof evaluateQuests
    >["notices"][number]["clueScenes"];
  }[] = [];
  function commit(save: Save) {
    const evaluated = evaluateQuests(save);
    questNotices.push(...evaluated.notices);
    update(evaluated.save);
    persist(false);
  }
  async function flushQuestNotices() {
    while (questNotices.length) {
      const notice = questNotices.shift()!;
      await prompt(notice.title, notice.detail);
      if (notice.clueScenes?.scenes.length)
        for (const scene of notice.clueScenes.scenes)
          await playScript(app, scene, scriptVars(getSave()));
      if (notice.title === "父親線索・任務鏈完成")
        await playQuestScenes(app, getSave(), [fatherChainScenes.complete]);
    }
  }

  async function explain(flag: keyof typeof cityTutorial) {
    if (getSave().tutorial[flag]) return;
    const { title, detail } = cityTutorial[flag];
    await cityChoice(
      app,
      title,
      detail,
      [{ label: "知道了" }],
      true,
      undefined,
      "chenxi-tutorial",
    );
    const save = getSave();
    commit({ ...save, tutorial: { ...save.tutorial, [flag]: true } });
  }

  const playTrap = bindMapCardTurn(controls);
  const mainline = bindMainline({ ...controls, commit, playTrap });
  const boss = bindBoss({
    ...controls,
    commit,
    selectBeast: mainline.selectBeast,
  });

  app.querySelector<HTMLButtonElement>("#job-tree")!.onclick = () =>
    void showCareers(app, getSave(), "tree");
  app.querySelector<HTMLButtonElement>("#peek-hand")!.onclick = () => {
    const save = getSave();
    if (!canPeekRivalHand(save)) return;
    const names = save.chenxi.shadow.mapHand.map(
      (id) => mapCards[id as keyof typeof mapCards]?.name ?? id,
    );
    void prompt(
      "徵信偵探・對手手牌",
      names.length ? names.join("、") : "影現在沒有地圖卡。",
    );
  };
  app.querySelector<HTMLButtonElement>("#chenxi-items")!.onclick = () =>
    void run(() => showItems(app, getSave, commit), false);
  app.querySelector<HTMLButtonElement>("#chenxi-quests")!.onclick = () =>
    void run(async () => {
      await showQuestBoard(app, getSave, commit, prompt);
      await flushQuestNotices();
    }, false);
  app.querySelector<HTMLButtonElement>("#chenxi-stocks")!.onclick = () =>
    void run(async () => {
      if (getSave().chenxi.story.awakened) await explain("cityStock");
      await showStocks(app, getSave, commit);
    }, false);
  app.querySelector<HTMLButtonElement>("#chenxi-shadow-dossier")!.onclick =
    () => void run(() => showShadowDossier(app, getSave()), false);

  const promptHeading = app.querySelector("#board-prompt")!;
  function promptPortrait() {
    const img = document.createElement("img");
    img.className = "chenxi-job-prompt-portrait";
    img.width = img.height = 256;
    img.alt = "";
    img.decoding = "async";
    promptHeading.before(img);
    return img;
  }

  async function jobNotice(save: Save, heading: string) {
    const img = promptPortrait();
    img.src = jobArt(save.chenxi.job, save.gender, "portrait").url;
    try {
      await prompt(heading);
    } finally {
      img.remove();
    }
  }

  async function work() {
    await explain("cityJob");
    const before = getSave();
    const pay = paySalary(before);
    commit(pay.save);
    const majorBonus = majorMatchesJob(before.major, before.chenxi.job);
    const detail = [
      pay.repaid
        ? `抵債 ${money(pay.repaid)}，入帳 ${money(pay.received)}。`
        : "",
      majorBonus ? "科系加成：績效門檻降低" : "",
    ]
      .filter(Boolean)
      .join("・");
    const choice = await prompt(
      `${title(before)}・薪水 ${money(pay.gross)}`,
      [
        detail,
        "升遷會在經過起點時，依本圈薪水、勝場、街區與現金結算。表現穩定大約回去一次升一級。",
      ]
        .filter(Boolean)
        .join("\n"),
      ["轉職", "繼續工作"],
    );
    if (choice === 0) {
      const job = await showCareers(app, pay.save, "chooseJob");
      if (job) {
        const next = changeJob(getSave(), job);
        const changed = withEconomy(next, next.chenxi.economy);
        await ensureJobPawnReady(changed.chenxi.job, changed.gender);
        commit(changed);
        await jobNotice(changed, `轉職成功・${title(changed)}`);
      }
    }
  }

  async function station(tile: number, required = false) {
    if (getSave().chenxi.boss.battle) return false;
    await explain("cityLot");
    const save = getSave();
    const stationed = stationedBeast(save, tile);
    const candidates = stationCandidates(save, tile);
    const details = stationed
      ? `目前駐守：${beastLabel(save, stationed)} Lv${stationed.level}`
      : "目前沒有駐守靈獸";
    const choice = await cityChoice(
      app,
      `派駐靈獸・${districtLabel(tile)}`,
      details,
      [
        ...candidates.map(({ beast, where }) => ({
          label: `${beastLabel(save, beast)} Lv${beast.level}・${where === "party" ? "隊伍" : "靈獸之家"}`,
        })),
        ...(required ? [] : [{ label: "不換" }]),
      ],
      required,
    );
    if (candidates[choice]) {
      commit(stationBeast(getSave(), tile, candidates[choice].beast.id));
      return true;
    }
    return !!stationedBeast(getSave(), tile);
  }

  async function investStation(tile: number) {
    const offer = stationInvestOffer(getSave(), tile);
    if (!offer) return;
    const { station, levels, cost } = offer;
    if (getSave().cash < cost) {
      await prompt("投資駐守靈獸", `需要 ${money(cost)}，目前現金不足。`);
      return;
    }
    if (
      (await prompt(
        "投資駐守靈獸",
        `${beastLabel(getSave(), station)} Lv${station.level}，投資 ${money(cost)} 可升 ${levels} 級。`,
        ["投資駐守靈獸", "先不投資"],
      )) !== 0
    )
      return;
    const before = station.level;
    commit(investStationBeast(getSave(), tile));
    const after = stationedBeast(getSave(), tile)!;
    await prompt(
      "投資完成",
      `${beastLabel(getSave(), after)} Lv${before} → Lv${after.level}`,
    );
  }

  async function offerSignboard(tile: number) {
    const save = getSave();
    const district = districtAt(tile);
    if (!district) return;
    const existing = signboardOf(save, tile);
    if (existing?.owner === "player") {
      await prompt(
        `${district.name}・招牌店`,
        `招牌店營業中。該區股票分紅提高，駐守靈獸每回合恢復 HP，${district.name}屬性戰鬥卡傷害提升。`,
      );
      return;
    }
    if (!canBuildSignboard(save, tile)) return;
    const cost = signboardCost(district.price);
    if (save.cash < cost) {
      await prompt(
        `${district.name}・招牌店`,
        `集齊本區三塊街區後可花 ${money(cost)} 興建招牌店，目前現金不足。`,
      );
      return;
    }
    if (
      (await prompt(
        `${district.name}・招牌店`,
        `你已擁有${district.name}全部街區。興建招牌店需要 ${money(cost)}。`,
        ["興建招牌店", "先不興建"],
      )) !== 0
    )
      return;
    commit(buildSignboard(getSave(), tile));
    await prompt(`${district.name}・招牌店`, "招牌店開張了。");
  }

  async function property() {
    const tile = getSave().boardTile;
    if (getSave().chenxi.districts[tile]?.owner === "player") {
      await station(tile);
      await investStation(tile);
      await offerSignboard(tile);
    }
    const save = getSave();
    const name = districtLabel(tile);
    const existing = save.chenxi.districts[tile];
    const cost = propertyCost(save, tile);
    if (cost === null) {
      await prompt(name, "這塊街區已蓋到第 3 級。");
      return;
    }
    if (save.cash < cost) {
      await prompt(name, `需要 ${money(cost)}，目前現金不足。`);
      return;
    }
    const action = existing ? "加蓋" : "買下";
    if (
      (await prompt(name, `${action}需要 ${money(cost)}。`, [
        action,
        "放棄",
      ])) !== 0
    )
      return;
    const updated = invest(save, tile);
    commit(updated);
    await prompt(
      `${action}完成・${name}`,
      `第 ${updated.chenxi.districts[tile].level} 級`,
    );
    if (!existing) {
      await station(tile);
      await investStation(tile);
      await offerSignboard(tile);
    }
  }

  async function afterGuardianWin(tile: number) {
    const save = getSave();
    const name = districtLabel(tile);
    const preview = occupyGuardianProperty(save, tile);
    const canOccupy =
      preview !== save && stationCandidates(preview, tile).length > 0;
    const choice = await prompt(
      name,
      canOccupy
        ? "守護靈獸已退開。可以免費佔領並派駐靈獸，或花錢買下這塊街區。"
        : "守護靈獸已退開。目前沒有可派駐的靈獸，只能花錢買下或先離開。",
      [...(canOccupy ? ["免費佔領並派駐靈獸"] : []), "花錢買下", "放棄"],
    );
    const occupyIndex = canOccupy ? 0 : -1;
    const buyIndex = canOccupy ? 1 : 0;
    if (choice === occupyIndex) {
      const before = getSave();
      commit(occupyGuardianProperty(before, tile));
      if (!(await station(tile, true))) commit(before);
      return;
    }
    if (choice === buyIndex) await property();
  }

  async function rivalDistrict(tile: number, owner: string) {
    const name = districtLabel(tile);
    const ownerName = districtOwnerName(owner);
    const before = getSave();
    const bonus = stationToll(before, tile);
    const job = shadowJob(before, owner);
    const charge = rivalToll(before, tile, job);
    const waiver = await askPayment(
      prompt,
      charge.save,
      charge.amount,
      "waiver",
    );
    const insurance = await askPayment(prompt, waiver.save, waiver.amount);
    const payment = settleRivalToll(
      insurance.save,
      tile,
      job,
      insurance.amount,
    );
    if (!payment.amount && payment.save !== before) commit(payment.save);
    if (payment.amount) {
      await prompt(
        `${name}・過路費`,
        `這塊街區是${ownerName}的，過路費 NT$${payment.amount.toLocaleString("zh-TW")}${bonus ? `（含駐守靈獸 ${chenxiMoney(bonus)}）` : ""}。`,
        undefined,
        "block",
      );
      commit(creditRival(payment.save, owner, payment.ownerIncome));
      rivalPaid(owner, payment.ownerIncome);
      playEffect("loss");
      const details = payment.stockSales.map(({ id, shares, proceeds }) => {
        const district = stocks.find((stock) => stock.id === id)!;
        return `現金不足，已先賣出 ${district.name}股票 ${shares} 股（共 ${chenxiMoney(proceeds)}）抵過路費。`;
      });
      if (payment.dividend) {
        const district = stocks.find(({ id }) => id === stockOfTile(tile))!;
        details.push(
          `你是${district.name}的大股東，拿回 10%：${chenxiMoney(payment.dividend)}。`,
        );
      }
      if (payment.soldTiles.length)
        details.push(
          `現金不足，已賣掉 ${payment.soldTiles.length} 塊街區抵過路費。`,
        );
      if (payment.debtAdded)
        details.push(
          `還欠 NT$${payment.debtAdded.toLocaleString("zh-TW")}，之後的薪水會先扣。`,
        );
      if (details.length) await prompt("過路費結算", details.join("\n"));
    }

    const purchase = buyOutRival(getSave(), tile, false);
    if (!purchase) return;
    const price = `NT$${purchase.price.toLocaleString("zh-TW")}`;
    if (
      (await prompt(
        `${name}・強制收購`,
        "",
        [`強制收購 ${price}`, "放棄"],
        "decline",
      )) !== 0
    )
      return;
    const current = getSave();
    if (
      owner === "shadow" &&
      current.chenxi.shadow.mapHand.includes("lawyer") &&
      !buyOutRival(current, tile, true)
    ) {
      commit(consumeCard(current, "shadow", "lawyer"));
      defenseSound("lawyer");
      await cardBanner(app, "影使用了「律師函」，擋下了強制收購", "lawyer");
      return;
    }
    commit(creditRival(purchase.save, owner, purchase.price));
    rivalPaid(owner, purchase.price);
  }

  async function walk(steps: number, reverse = false) {
    let growth: BeastLevelUp[] = [];
    let stationGrowth: BeastLevelUp[] = [];
    let startPromotion: ReturnType<typeof chenxiStep>["promotion"] = null;
    controls.follow(true);
    while (steps > 0) {
      if (!reverse) await controls.chooseRoute(steps);
      const save = getSave();
      const move = reverse
        ? reverseChenxiStep(save, steps)
        : chenxiStep(save, steps);
      steps = move.steps;
      update(move.save);
      if (
        !reverse &&
        (move.reward || move.save.boardTile === chenxiBoard.start)
      )
        persist(false);
      if (move.beastLevelUps.length)
        growth = move.beastLevelUps.map((current) => {
          const previous = growth.find(
            ({ beast }) => beast.id === current.beast.id,
          );
          return previous
            ? {
                ...current,
                fromLevel: previous.fromLevel,
                evolutions: [...previous.evolutions, ...current.evolutions],
              }
            : current;
        });
      if (move.stationLevelUps?.length)
        stationGrowth = move.stationLevelUps.map((current) => {
          const previous = stationGrowth.find(
            ({ beast }) => beast.id === current.beast.id,
          );
          return previous
            ? {
                ...current,
                fromLevel: previous.fromLevel,
                evolutions: [...previous.evolutions, ...current.evolutions],
              }
            : current;
        });
      await controls.animateStep(save.boardTile, move.save.boardTile);
      if (move.card) {
        const name = drawnCardName({ kind: "map", id: move.card });
        startCardNotice = `經過起點・獲得地圖卡${name}`;
        notice.textContent = startCardNotice;
        playEffect("card_draw");
      }
      if (move.reward) await prompt(`領取股利 ${money(move.reward)}`);
      if (move.spouseBonus)
        await prompt(`經過起點・配偶給予四維各 ＋${move.spouseBonus}`);
      if ("promotion" in move && move.promotion)
        startPromotion = move.promotion;
    }
    controls.follow(false);
    await showPartyGrowth(app, getSave(), growth, "start");
    await showPartyGrowth(app, getSave(), stationGrowth, "start");
    if (startPromotion) {
      const { result, save, summary, bonus } = startPromotion;
      const heading = promotionHeading(result, save);
      const detail = [
        summary,
        bonus
          ? `獎金 ${money(bonus.gross)}，入帳 ${money(bonus.received)}。`
          : "",
      ]
        .filter(Boolean)
        .join("\n");
      if (result === "up" || result === "down") await jobNotice(save, heading);
      else await prompt(heading, detail);
    }
  }

  let nextWild: { species: BeastId; level: number } | null = null;
  let captureRolls: number[] = [];

  let nextGuardian: GuardianSpec | null = null;

  async function runBattle(
    battle: Battle,
    settle = () => settleBattle(battle),
  ) {
    const mode = await prompt(
      `${battle.enemy.name} Lv${battle.enemy.level} 擋住去路`,
      "",
      ["親自戰鬥", "自動戰鬥"],
    );
    const apply = (result: BattleSettlement) => {
      if (result.save.chenxi.weaknesses > battle.save.chenxi.weaknesses)
        playEffect(bossTuning.audio.weakness);
      update(result.save, false);
      persist(false);
      return result;
    };
    await playBattle(app, battle, mode === 1, () => {
      const result = insureBattle(prompt, battle.save, settle());
      return result instanceof Promise ? result.then(apply) : apply(result);
    });
  }

  const pickDetour = createDetourPicker(() => Math.random());

  async function normalBattle(save: Save) {
    if (!save.chenxi.beast) {
      await prompt(pickDetour());
      return;
    }
    await explain("cityBattle");
    const wild = nextWild;
    nextWild = null;
    const enemy = wild
      ? { ...beastStats(wild.species, wild.level), ...wild }
      : undefined;
    const battle = new Battle(getSave(), enemy);
    await runBattle(battle);
    const { species, level } = battle.enemy;
    if (
      battle.outcome === "win" &&
      species &&
      (isWildCapturable(species) || (species === "xishu" && !battle.automatic))
    )
      await offerCapture(
        app,
        getSave(),
        species,
        level,
        (captured) => {
          updateCollection([], { captures: 1 });
          commit(captured);
        },
        () => captureRolls.shift() ?? Math.random(),
      );
  }

  async function guardianBattle(save: Save, tile: number) {
    const district = districtAt(tile)!;
    const guardian = nextGuardian
      ? guardianEnemy(nextGuardian)
      : rollGuardian(save, tile)!;
    nextGuardian = null;
    if (
      !(await offerGuardianChallenge(
        app,
        districtLabel(tile),
        district.price,
        guardian,
      ))
    )
      return;

    const ready = save.chenxi.beast
      ? save
      : withParty(save, getParty(save.chenxi));
    const battle = new Battle(ready, guardian);
    let capture: ReturnType<typeof captureGuardian> | undefined;
    await runBattle(battle, () => {
      const result = settleBattle(battle);
      capture = captureGuardian(
        result.save,
        tile,
        guardian,
        battle.outcome,
        () => captureRolls.shift() ?? Math.random(),
      );
      if (capture?.capture) updateCollection([], { captures: 1 });
      return capture ? { ...result, save: capture.save } : result;
    });
    if (capture) {
      if (capture.capture)
        await showGuardianCapture(app, guardian, capture.capture);
      else await prompt("守護靈獸逃走了");
      await afterGuardianWin(tile);
    }
  }

  async function rivalGuardianBattle(save: Save, tile: number) {
    const guardian = shadowGuardian(save, tile);
    if (
      !guardian ||
      !(await offerGuardianChallenge(
        app,
        `${districtLabel(tile)}・影的駐守靈獸`,
        null,
        guardian,
      ))
    )
      return false;
    const battle = new Battle(
      save,
      guardianEnemy(guardian),
      Math.random,
      stationedHp(guardian),
    );
    await runBattle(battle, () => {
      const result = settleBattle(battle);
      const capture = captureShadowGuardian(result.save, tile, battle.outcome);
      if (capture) updateCollection([], { captures: 1 });
      const settled = capture ? capture.save : result.save;
      return {
        ...result,
        save:
          battle.outcome === "win"
            ? settled
            : persistStationHp(settled, tile, battle.health.enemyHp),
      };
    });
    if (battle.outcome !== "win") return false;
    await station(tile);
    return true;
  }

  async function landing(duelTurn = getSave().turn) {
    await mainline.shadowDuel(duelTurn);
    const save = getSave();
    const tile = save.boardTile;
    const kind = chenxiBoard.tiles[tile].kind;
    if (kind === "card") {
      const card = drawCardTile();
      commit(grantCard(save, card));
      await showCardDraw(app, card);
    }
    if (kind === "battle") await normalBattle(save);
    if (kind === "job") await work();
    if (kind === "district") {
      await explain("cityDistrict");
      const current = getSave();
      const owner = current.chenxi.districts[tile]?.owner;
      if (owner && owner !== "player") {
        if (!(await rivalGuardianBattle(current, tile)))
          await rivalDistrict(tile, owner);
      } else if (guardianChallengeDue(current, tile))
        await guardianBattle(current, tile);
      else if (!owner && current.chenxi.clearedGuardians.includes(tile))
        await afterGuardianWin(tile);
      else await property();
    }
    if (kind === "metro") {
      const destination = await chooseMetroDestination(app, getSave());
      if (destination === null) return;
      const current = getSave();
      const blocked = metroRideBlock(current, destination);
      if (blocked) {
        notice.textContent = blocked;
        return;
      }
      update(rideMetro(current, destination));
      controls.place();
      notice.textContent = `已支付捷運車資 ${metroFare.toLocaleString("zh-TW")} 元，抵達${stationName(destination) ?? districtLabel(destination)}。`;
      if (save.chenxi.job !== "空服員") return;
      const steps = await prompt(
        stationName(destination) ?? districtLabel(destination),
        "空服員可以接著走 1～2 格。",
        ["結束本回合", "走 1 格", "走 2 格"],
      );
      if (steps === 0) return;
      await walk(steps);
      await landing(duelTurn);
    }
    const handler = chenxiTileHandlers.get(kind);
    if (handler) {
      if (kind === "game") await explain("cityGame");
      await handler.play({
        app,
        tile,
        getSave,
        update,
        commit(updated) {
          const moved = getSave().boardTile !== updated.boardTile;
          commit(updated);
          if (moved) controls.place();
        },
        prompt,
        lock: controls.lock,
        money,
      });
      if (kind === "event" || kind === "story")
        await offerQuestsAfterTile(app, getSave, commit, prompt);
      await flushQuestNotices();
      return;
    }
    const stub = stubNotice(tile);
    if (stub) await prompt(stub);
    await flushQuestNotices();
  }

  async function checkProgress() {
    const save = getSave();
    const remaining = chenxiTurnLimit(save) - save.turn;
    const conditions = progress(save);
    const announced = announceBoss(save);
    if (announced !== save) {
      commit(announced);
      await prompt("過關條件已達成", "今晚，有人要來了。");
    }
    if (
      (remaining === 10 || remaining === 5) &&
      save.chenxi.boss.phase !== "cleared"
    )
      await prompt(
        `剩下 ${remaining} 回`,
        conditions.map(progressGap).join("、"),
      );
  }

  async function playChenxiOpening() {
    const portrait = document.createElement("img");
    portrait.className = "chenxi-intro-portrait";
    portrait.alt = "";
    portrait.src = getSave().gender === "girl" ? heroGirl : heroBoy;
    app.querySelector("#board-prompt")!.before(portrait);
    try {
      await prompt(
        "大學的日子告一段落，你提著行李走進晨曦市。",
        "這裡比校園熱鬧，也比校園陌生。\n先找到落腳的地方，新的生活就要開始了。",
      );
    } finally {
      portrait.remove();
    }
  }

  async function afterTurn() {
    if (shouldIntroduceShadow(getSave())) await mainline.intro();
    if (shouldAwaken(getSave())) await mainline.playAwakening();
    if (shouldInvite(getSave())) await mainline.invite();
    const shadowRested = await mainline.playShadowTurn();
    const save = getSave();
    const settled = stockRoundEnd(save, Math.random, shadowRested);
    if (settled !== save) commit(settled);
    const registered = registerStockNews(getSave());
    if (registered !== getSave()) commit(registered);
    const news = publishStockNews(getSave());
    if (!news) return;
    commit(news.save);
    showStockNewsToast(news.text, news.before, news.after);
    notice.textContent = `股市快訊：${news.text}`;
  }

  let busy = false;
  let startCardNotice = "";
  async function run(
    work: () => Promise<void>,
    endsTurn = true,
    options: { showNotice?: boolean; preview?: boolean } = {},
  ) {
    if (busy || (endsTurn && !canRollChenxi(getSave()))) return;
    const previousDeity = getSave().deity;
    busy = true;
    startCardNotice = "";
    controls.lock(true);
    syncMapButtons();
    try {
      if (endsTurn && !options.preview) {
        const initial = getSave();
        const paid = turnaroundBonus(initial);
        if (paid !== initial) {
          update(paid);
          await prompt(turnaroundNotice);
        }
      }
      await work();
      if (!endsTurn) await flushQuestNotices();
      const salary = endsTurn ? spouseSalary(getSave()) : 0;
      if (endsTurn) {
        const save = getSave();
        const finished = finishChenxiTurn(save);
        const ticked = evaluateQuests(
          {
            ...finished,
            deity: save.deity === previousDeity ? nextDeity(save) : save.deity,
            turnaroundTurns: Math.max(0, save.turnaroundTurns - 1),
          },
          { deadlines: true },
        );
        questNotices.push(...ticked.notices);
        update(ticked.save);
        playEffect("turn");
      }
      persist(options.showNotice ?? !startCardNotice);
      if (salary) await prompt(`配偶薪水 ＋${chenxiMoney(salary)}`);
      if (endsTurn) {
        if (!options.preview) await afterTurn();
        await flushQuestNotices();
        await checkProgress();
        await boss.atTurnStart();
      }
    } finally {
      busy = false;
      controls.lock(false);
      roll.disabled =
        !canRollChenxi(getSave()) || getSave().chenxi.boss.phase === "cleared";
      syncMapButtons();
      if (!roll.disabled) roll.focus();
    }
  }
  async function applyTurnDeity() {
    const save = getSave();
    if (save.chenxi.mapCards.deityTurn === save.turn) return;
    const effect = deityTurnEffect(save);
    const deity = activeDeity(effect.save);
    if (effect.change && deity) {
      const adjusted = effect.cashLoss
        ? (await insureCashEvent(prompt, save, effect.save, effect.cashLoss))
            .save
        : effect.save;
      update(adjusted);
      setCardState({ deityTurn: save.turn });
      persist(false);
      const change = effect.cashLoss
        ? { ...effect.change, amount: adjusted.cash - save.cash }
        : effect.change;
      await prompt(deities[deity.id].name, changeText(change));
    } else if (deity?.id === "spirit-herder") {
      update(effect.save);
      setCardState({ deityTurn: save.turn });
      persist(false);
      const ups = effect.beastLevelUps ?? [];
      if (ups.some(({ fromLevel, toLevel }) => toLevel > fromLevel))
        await showPartyGrowth(app, getSave(), ups, "battle");
      else await prompt(deities[deity.id].name, deities[deity.id].detail);
    }
  }

  const diceTotal = (values: number[]) => values.reduce((sum, n) => sum + n, 0);

  async function showDice(values: number[]) {
    playEffect("dice_roll");
    await controls.dice(values);
    return diceTotal(values);
  }

  async function rollMovement(id?: ArmedMapCard) {
    const choices = id === "twinroll" ? [] : stepChoices(getSave(), 2);
    if (choices.length) {
      const choice = await prompt(
        "步數童・指定步數",
        "選擇這回合要走幾步。",
        choices.map((value) => `${value} 步`),
        "block",
      );
      return choices[choice];
    }
    const [first, second] = mapCardDice(id);
    let steps = await showDice(first);
    if (second) {
      const other = await showDice(second);
      const choice = await prompt(
        "雙擲",
        "挑其中一次的點數。",
        [
          `第一次：${first.join("＋")}＝${steps} 點`,
          `第二次：${second.join("＋")}＝${other} 點`,
        ],
        "block",
      );
      steps = choice === 0 ? steps : other;
    }
    const save = getSave();
    const turn = save.turn + 1;
    if (
      !second &&
      holdsJob(save, "職業運動員") &&
      turn % 5 === 0 &&
      save.chenxi.lastRerollTurn !== turn &&
      (await prompt("職業運動員・重擲", `已擲出 ${steps} 點。`, [
        "保留",
        "重擲一次",
      ])) === 1
    ) {
      update({ ...save, chenxi: { ...save.chenxi, lastRerollTurn: turn } });
      steps = await showDice(mapCardDice()[0]);
    }
    return steps;
  }

  async function extraMovement() {
    const steps = await showDice(mapCardDice()[0]);
    setCardState({ extraRoll: false });
    await walk(mapCardSteps(getSave(), steps));
    await landing(getSave().turn + 1);
    setCardState({ lost: false });
  }

  roll.onclick = () =>
    void run(async () => {
      const { shadow, mapCards: state } = getSave().chenxi;
      if (shadow.active) controls.placeRival?.(shadow.tile);
      if (getSave().chenxi.hospitalTurns > 0) {
        const save = getSave();
        const left = save.chenxi.hospitalTurns - 1;
        commit({
          ...save,
          chenxi: { ...save.chenxi, hospitalTurns: left },
        });
        await prompt(
          "住院休養・這回合暫停",
          left ? `還要再休養 ${left} 回合。` : "明天就可以出院了。",
        );
        return;
      }
      if (getSave().chenxi.lifeEffects.skipTurn) {
        const save = getSave();
        commit({
          ...save,
          chenxi: {
            ...save.chenxi,
            lifeEffects: { ...save.chenxi.lifeEffects, skipTurn: false },
          },
        });
        await prompt("睡過頭的早晨・這回合暫停");
        return;
      }
      if (state.frozen) {
        update(thaw(getSave(), "player"));
        return;
      }
      if (state.extraRoll) return extraMovement();
      await applyTurnDeity();
      const id = state.armed?.id;
      const steps = await rollMovement(id);
      setCardState({ armed: null });
      if (canPreviewNextTile(getSave())) {
        const next = directions(chenxiBoard, getSave())[0];
        notice.textContent = `預知者・下一格是${chenxiTileLabels[chenxiBoard.tiles[next].kind]}`;
      }
      await walk(mapCardSteps(getSave(), steps, id), id === "backtrack");
      // Persist the pending roll before any landing dialog can commit changes.
      if (id === "extraturn") {
        setCardState({ extraRoll: true });
        persist(false);
      }
      await landing(getSave().turn + 1);
      setCardState({ lost: false });
      if (id === "extraturn") await extraMovement();
    });

  mapButton.onclick = async () => {
    if (busy || mapButton.disabled) return;
    if (!getSave().tutorial.cityMapCard)
      await run(() => explain("cityMapCard"), false, { showNotice: false });
    const play = await showMapHand(app, getSave());
    if (!play) return;
    if (isTrap(play.id)) {
      await run(
        async () => {
          await playTrap(play as TrapPlay, "player");
        },
        false,
        { showNotice: false },
      );
      return;
    }
    const armed = isArmedMapCard(play.id);
    await run(
      async () => {
        await applyTurnDeity();
        const before = getSave();
        const save = playMapCard(before, play);
        if (save === before) return;
        update(save);
        if (play.id === "shield") {
          notice.textContent = "已張開防護罩";
          return;
        }
        const teleport = !armed && play.id !== "fixeddice";
        playEffect(teleport ? "card_teleport" : "card_move");
        if (armed) {
          notice.textContent = `${mapCards[play.id].name}已就位`;
          return;
        }
        notice.textContent = `已使用「${mapCards[play.id].name}」`;
        if (play.id === "fixeddice") {
          await walk(mapCardSteps(save, play.steps));
        } else {
          const tile = mapCardDestination(save, play);
          if (tile === null) return;
          update({
            ...save,
            boardTile: tile,
            previousTile: null,
            nextTile: null,
          });
          controls.place();
        }
        await landing(getSave().turn + 1);
      },
      !armed && play.id !== "shield",
      { showNotice: false },
    );
  };

  armedButton.onclick = () => {
    if (busy || armedButton.disabled) return;
    const save = getSave();
    const id = save.chenxi.mapCards.armed?.id;
    if (!id) return;
    update(recallMapCard(save));
    persist(false);
    syncMapButtons();
    notice.textContent = `已收回「${mapCards[id].name}」`;
  };

  const demoDistrictLevels = {
    1: 1,
    4: 2,
    7: 3,
    11: -1,
    14: -2,
    17: -3,
    19: 2,
    22: -1,
    28: 1,
    31: 3,
    34: -2,
    38: 2,
    41: 1,
    44: -3,
  } as const;

  function debugDistrict(
    tile: number,
    level: Save["chenxi"]["jobLevel"],
    owner: string,
  ) {
    return { owner, level, invested: districtAt(tile)!.price * level };
  }

  const setDebugBeastLevel = (level?: number) =>
    run(
      async () => {
        const save = getSave();
        const beast = save.chenxi.beast;
        if (!beast) {
          await prompt("還沒有靈獸");
          return;
        }
        const growth = level === undefined ? levelUpBeast(beast, 1) : null;
        const updated =
          level === undefined ? growth!.beast : { ...beast, level, xp: 0 };
        const next = replaceBeast(save, updated);
        commit(next);
        if (growth) await showBeastGrowth(app, next, growth, "debug");
      },
      false,
      { showNotice: false },
    );

  if (controls.debug) {
    function ensureDebugLead(save: Save, level = 1) {
      if (save.chenxi.beast) return save;
      const minted = mintBeast(save, starters[0], level);
      return withParty(minted.save, [minted.beast]);
    }
    if (typeof window !== "undefined")
      Object.defineProperty(window, "__chenxiBeasts", {
        configurable: true,
        value: {
          state() {
            const { party, beast, economy, beastSeq } = getSave().chenxi;
            const {
              beastHouse,
              lots,
              gear: { beastEquipped, beastOwned },
            } = economy;
            return structuredClone({
              party,
              beast,
              beastHouse,
              lots,
              beastSeq,
              beastEquipped,
              beastOwned,
            });
          },
          setWild(spec: typeof nextWild) {
            nextWild = spec;
          },
          setGuardian(spec: GuardianSpec | null) {
            nextGuardian = spec;
          },
          setCaptureRandom(values: number[]) {
            captureRolls = [...values];
          },
        },
      });
    const debugMainline = {
      intro: () => run(mainline.intro, false, { showNotice: false }),
      awaken: () =>
        run(
          async () => {
            mainline.activateShadow();
            await mainline.playAwakening();
          },
          false,
          { showNotice: false },
        ),
      shadowTurn: (dice?: number[]) =>
        run(
          async () => {
            await mainline.playShadowTurn(dice);
          },
          false,
          { showNotice: false },
        ),
      meet: () =>
        run(
          async () => {
            mainline.activateShadow();
            const save = ensureDebugLead(getSave());
            const { shadow, story } = save.chenxi;
            commit({
              ...save,
              chenxi: {
                ...save.chenxi,
                story: { ...story, awakened: true },
                shadow: {
                  ...shadow,
                  previousTile: shadow.tile,
                  tile: save.boardTile,
                  lastDuelTurn: null,
                },
              },
            });
            controls.placeRival?.(save.boardTile);
            await mainline.shadowDuel();
          },
          false,
          { showNotice: false },
        ),
      invite: () =>
        run(
          async () => {
            const save = getSave();
            if (save.chenxi.clues < 1)
              commit({ ...save, chenxi: { ...save.chenxi, clues: 1 } });
            await mainline.invite();
          },
          false,
          { showNotice: false },
        ),
    };
    if (typeof window !== "undefined")
      Object.defineProperty(window, "__chenxiMainline", {
        configurable: true,
        value: debugMainline,
      });
    if (typeof window !== "undefined")
      Object.defineProperty(window, "__chenxiBoss", {
        configurable: true,
        value: boss.debug,
      });
    const debugBoss = (work: () => void | Promise<void>) =>
      run(
        async () => {
          await work();
        },
        false,
        { showNotice: false },
      );
    const debugActions: Record<string, () => Promise<void>> = {
      "boss-start": () =>
        debugBoss(async () => {
          const save = getSave();
          commit(
            withBoss(
              {
                ...save,
                chenxi: { ...save.chenxi, conditionsAnnounced: true },
              },
              { ...bossDefaults(), phase: "ready" },
            ),
          );
          await boss.atTurnStart();
        }),
      "boss-ready": () =>
        debugBoss(async () => {
          const save = ensureDebugLead(getSave(), 8);
          const districts = { ...save.chenxi.districts };
          for (const id of districtTileIds.slice(0, 3))
            districts[id] = debugDistrict(id, 1, "player");
          commit({
            ...save,
            chenxi: {
              ...save.chenxi,
              districts,
              clues: 3,
              jobLevel: 2,
              quests: {
                ...save.chenxi.quests,
                completed: save.chenxi.quests.completed.length
                  ? save.chenxi.quests.completed
                  : ["occupy-west"],
              },
            },
            cash: Math.max(save.cash, save.chenxi.shadow.cash + 50000),
          });
          await checkProgress();
          await boss.atTurnStart();
        }),
      "boss-retreat": () =>
        debugBoss(() => {
          const save = getSave();
          commit(
            withBoss(save, {
              ...bossDefaults(),
              phase: "retreated",
              nextTurn: save.turn + 3,
              introSeen: true,
              attempts: 1,
            }),
          );
        }),
      "boss-turn": () => debugBoss(() => commit({ ...getSave(), turn: 59 })),
      "boss-weak0": () =>
        debugBoss(() => {
          const save = getSave();
          commit({ ...save, chenxi: { ...save.chenxi, weaknesses: 0 } });
        }),
      "boss-weak3": () =>
        debugBoss(() => {
          const save = getSave();
          commit({ ...save, chenxi: { ...save.chenxi, weaknesses: 3 } });
        }),
      "boss-capture": () => debugBoss(() => boss.setCaptureRandom(0)),
      "boss-miss": () => debugBoss(() => boss.setCaptureRandom(1)),
      "boss-level": () =>
        debugBoss(() => {
          const save = ensureDebugLead(getSave());
          commit(replaceBeast(save, levelUpBeast(save.chenxi.beast!, 5).beast));
        }),
      "boss-cleared": () =>
        debugBoss(() => {
          commit(
            withOutcome(withBoss(getSave(), { phase: "cleared" }), "cleared"),
          );
          controls.home();
        }),
      "beast-lv9": () => setDebugBeastLevel(9),
      "beast-lv19": () => setDebugBeastLevel(19),
      "beast-plus": () => setDebugBeastLevel(),
      "shadow-intro": debugMainline.intro,
      awaken: debugMainline.awaken,
      "shadow-turn": debugMainline.shadowTurn,
      "shadow-meet": debugMainline.meet,
      "shadow-invite": debugMainline.invite,
      "shadow-waver": () =>
        run(
          async () => {
            const save = getSave();
            commit(
              withShadow(save, {
                wins: 2,
                wavered: false,
                duels: Math.max(1, save.chenxi.shadow.duels),
              }),
            );
          },
          false,
          { showNotice: false },
        ),
      "quest-board": () =>
        debugBoss(async () => {
          await showQuestBoard(app, getSave, commit, prompt);
          await flushQuestNotices();
        }),
      "quest-chain": () =>
        debugBoss(async () => {
          const save = getSave();
          commit(
            withQuests(save, {
              completed: [
                ...new Set([
                  ...save.chenxi.quests.completed,
                  ...fatherChainIds,
                ]),
              ],
              chainComplete: true,
              fatherCharm: true,
              active: save.chenxi.quests.active.filter(
                (quest) => !fatherChainIds.includes(quest.id),
              ),
            }),
          );
          await flushQuestNotices();
        }),
      "shadow-rich": () =>
        run(
          async () => {
            const save = getSave();
            commit(creditRival(save, rivalOwner, chenxiMainline.debugCash));
          },
          false,
          { showNotice: false },
        ),
    };
    for (const button of app.querySelectorAll<HTMLButtonElement>(
      "[data-chenxi-debug]",
    )) {
      const game = cityMinigameIds.find(
        (id) => button.dataset.chenxiDebug === `minigame-${id}`,
      );
      if (game) {
        button.onclick = () =>
          void run(() => playCityGame(game, { app, getSave, commit }), false, {
            showNotice: false,
          });
        continue;
      }
      const action = debugActions[button.dataset.chenxiDebug!];
      if (action) {
        button.onclick = () => void action();
        continue;
      }
      button.onclick = () =>
        void run(
          async () => {
            let save = getSave();
            const kind = button.dataset.chenxiDebug!;
            if (kind === "hand") {
              commit({
                ...save,
                chenxi: {
                  ...save.chenxi,
                  ...addBattleCards(save.chenxi, cardIds),
                },
              });
              return;
            }
            if (kind === "districts") {
              const districts = Object.fromEntries(
                Object.entries(demoDistrictLevels).map(([id, signedLevel]) => [
                  id,
                  debugDistrict(
                    Number(id),
                    Math.abs(signedLevel) as Save["chenxi"]["jobLevel"],
                    signedLevel > 0 ? "player" : rivalOwner,
                  ),
                ]),
              );
              commit(withDistricts(save, districts));
              return;
            }
            if (kind === "rival-lot") {
              const economy = save.chenxi.economy;
              const target =
                districtTileIds.find(
                  (id) => save.chenxi.districts[id]?.owner === rivalOwner,
                ) ?? districtTileIds.find((id) => !save.chenxi.districts[id]);
              if (target === undefined) {
                await prompt("影的駐守靈獸", "目前沒有可供影派駐靈獸的街區。");
                return;
              }
              if (!save.chenxi.districts[target])
                save = withDistricts(save, {
                  ...save.chenxi.districts,
                  [target]: debugDistrict(target, 1, rivalOwner),
                });
              if (!economy.lots[target]) {
                const species = starters.find(
                  (id) => id !== save.chenxi.beast?.species,
                )!;
                const minted = mintBeast(
                  save,
                  species,
                  chenxiStation.debugLevel,
                  chenxiStation.debugXp,
                );
                save = withEconomy(minted.save, {
                  ...economy,
                  lots: {
                    ...economy.lots,
                    [target]: {
                      owner: rivalOwner,
                      ...minted.beast,
                      invested: 0,
                    },
                  },
                });
              }
              commit({
                ...save,
                boardTile: target,
                previousTile: null,
                nextTile: null,
              });
              controls.place();
              await landing();
              return;
            }
            const own = districtTileIds.find(
              (id) => save.chenxi.districts[id]?.owner === "player",
            );
            const open = districtTileIds.find(
              (id) => !save.chenxi.districts[id],
            );
            if (kind === "build" && own === undefined && open !== undefined)
              save = invest(
                { ...save, cash: Math.max(save.cash, 200000) },
                open,
              );
            let rival = districtTileIds.find(
              (id) =>
                save.chenxi.districts[id] &&
                save.chenxi.districts[id].owner !== "player",
            );
            if (kind === "rival" && rival === undefined && open !== undefined) {
              rival = open;
              save = {
                ...save,
                chenxi: {
                  ...save.chenxi,
                  districts: {
                    ...save.chenxi.districts,
                    [rival]: debugDistrict(rival, 2, rivalOwner),
                  },
                },
              };
            }
            const target = {
              rival,
              job: 2,
              buy: open,
              build: own ?? open,
              metro: 9,
              stub: 10,
              battle: 8,
              card: 6,
            }[kind];
            if (target === undefined && !["10", "5", "0"].includes(kind))
              return;
            if (target === undefined) {
              update({
                ...save,
                turn: chenxiTurnLimit(save) - Number(kind) - 1,
              });
              return;
            }
            update({
              ...save,
              boardTile: target,
              previousTile: null,
              nextTile: null,
            });
            controls.place();
            await landing();
          },
          !["hand", "districts", "rival-lot"].includes(
            button.dataset.chenxiDebug!,
          ),
          { preview: true },
        );
    }

    if (typeof window !== "undefined")
      (
        window as unknown as { __chenxiJump?: (tile: number) => Promise<void> }
      ).__chenxiJump = (tile) =>
        run(async () => {
          update({
            ...getSave(),
            boardTile: tile,
            previousTile: null,
            nextTile: null,
          });
          controls.place();
          await landing();
        }, false);
  }
  async function startBoard() {
    if (controls.showStarterCards) {
      await run(
        async () => {
          persist(false);
          await showStarterMapCards(app);
        },
        false,
        { showNotice: false },
      );
    }
    const initial = getSave();
    if (initial.chenxi.mapCards.extraRoll && !initial.chenxi.mapCards.frozen) {
      void run(extraMovement);
    } else if (
      initial.chenxi.boss.phase === "cleared" ||
      !canRollChenxi(initial) ||
      bossAtTurnStart(initial)
    ) {
      void run(async () => {
        if (
          bossAtTurnStart(getSave()) &&
          !getSave().chenxi.boss.battle &&
          shouldInvite(getSave())
        )
          await mainline.invite();
        await boss.atTurnStart();
      }, false);
    } else if (
      !initial.chenxi.introSeen ||
      needsOpeningBeast(initial) ||
      shouldAwaken(initial) ||
      shouldIntroduceShadow(initial)
    ) {
      void run(async () => {
        if (!getSave().chenxi.introSeen) {
          await playChenxiOpening();
          const save = getSave();
          commit({ ...save, chenxi: { ...save.chenxi, introSeen: true } });
        }
        if (shouldIntroduceShadow(getSave())) await mainline.intro();
        if (shouldAwaken(getSave())) await mainline.playAwakening();
        else if (needsOpeningBeast(getSave())) await mainline.selectBeast();
      }, false);
    }
  }

  syncMapButtons();
  void startBoard();
}
