import { fillBattleDeck } from "./battle-deck";
import {
  basicAttackIds,
  battleCards,
  isBasicAttack,
  isCardId,
  isResonance,
  type CardId,
} from "../data/battle-cards";
import { specialHitPower } from "../data/specials";
import { battleTuning } from "../data/battle-tuning";
import {
  beastSkillEffectRules,
  skillEffectApplies,
} from "../data/beast-skill-effect-rules";
import { beastRank, isPlayerBeast, type Element } from "../data/beasts";
import { enemyOrder, hunter } from "../data/boss-hunter";
import { bossCardRestrictions, bossTuning } from "../data/boss-tuning";
import { jobByName } from "../data/chenxi-jobs";
import {
  damage,
  heroStats,
  matchup,
  resonanceLabel,
  resonanceMultiplier,
} from "./battle";
import {
  cardActions,
  dealHand,
  evaluateSelection,
  hasPlayableCard,
  type HandCard,
} from "./battle-hand";
import type { BossBattleSnapshot } from "./boss-schema";
import { equippedBeastStats } from "./chenxi-gear";
import { holdsJob } from "./chenxi-perks";
import type { Save } from "./saves";
import { questTuning } from "../data/chenxi-quests";

const { cards, skillEffects } = bossTuning;
export type BeastAction = "basic" | "skill";
export function hashBossSeed(text: string) {
  let seed = 2166136261;
  for (const character of text)
    seed = Math.imul(seed ^ character.codePointAt(0)!, 16777619);
  return seed >>> 0;
}

function stableSaveKey(save: Save) {
  return JSON.stringify(
    save.chenxiStart ?? [save.name, save.birthday, save.gender],
    (_, value: unknown) => {
      if (value && typeof value === "object" && !Array.isArray(value)) {
        const fields = value as Record<string, unknown>;
        return Object.fromEntries(
          Object.keys(fields)
            .filter((key) => key !== "tutorial")
            .sort()
            .map((key) => [key, fields[key]]),
        );
      }
      return value;
    },
  );
}

export function seededBossRandom(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function bondBonus(save: Save) {
  const details = [
    ...Object.values(save.chenxi.districts),
    ...Object.values(save.chenxi.economy.lots),
  ];
  return Math.min(
    bossTuning.maxBond,
    details.filter(({ owner }) => owner === "player").length *
      bossTuning.bondPerProperty,
  );
}

export const bossDamageBonus = (save: Save) =>
  holdsJob(save, "鎮罪使") ? bossTuning.jobDamage : 0;

type BossAttack = {
  side: "ally" | "opponent";
  skill: string;
  element?: Element;
  hits: { damage: number; enemyHp: number }[];
};

export class BossBattle {
  readonly state: BossBattleSnapshot;
  readonly collection: string[];
  readonly ally;
  readonly hero;
  readonly special;
  readonly enemyMax: BossBattleSnapshot["hp"]["enemy"];
  readonly log: string[] = [];
  readonly attacks: BossAttack[] = [];
  private cardMove?: BossAttack;
  private dealt?: HandCard[];
  private readonly seedKey: string;

  constructor(
    readonly save: Save,
    private readonly random = Math.random,
    private readonly dealSeed?: number,
  ) {
    const snapshot = save.chenxi.boss.battle;
    const beast = snapshot?.beast ?? save.chenxi.beast;
    if (!beast || !isPlayerBeast(beast.species))
      throw new Error("需要主力靈獸才能挑戰追獵者");
    const { species, level } = beast;
    const base = equippedBeastStats(save, {
      id: save.chenxi.beast?.id ?? "",
      species,
      level,
    });
    const bond = 1 + bondBonus(save);
    const charm = save.chenxi.quests?.fatherCharm
      ? questTuning.fatherCharmHp
      : 0;
    this.ally = {
      ...base,
      species,
      rank: beastRank(level, species),
      hp: Math.round(base.hp * bond * (1 + charm)),
      attack: base.attack * bond,
      defense: base.defense * bond,
      speed: base.speed * bond,
    };
    const { job, jobLevel, boss } = save.chenxi;
    this.special = jobByName(job).specials[jobLevel - 1];
    this.hero = heroStats(save);
    this.collection = snapshot?.fillerCounts
      ? [
          ...save.chenxi.hand.filter(isCardId),
          ...basicAttackIds.flatMap((id, i) =>
            Array<string>(snapshot.fillerCounts![i]).fill(id),
          ),
        ]
      : fillBattleDeck(save.chenxi.hand);
    this.enemyMax = {
      lieleng: Math.max(1, Math.round(hunter.lieleng.hp * bossTuning.hpScale)),
      zhangmu: Math.max(1, Math.round(hunter.zhangmu.hp * bossTuning.hpScale)),
      body: 0,
    };
    this.enemyMax.body = this.enemyMax.lieleng + this.enemyMax.zhangmu;
    this.seedKey = `${hashBossSeed(stableSaveKey(save))}:${boss.attempts}`;
    this.state = snapshot
      ? (() => {
          const cloned = structuredClone(snapshot);
          return {
            ...cloned,
            shieldHp: cloned.shieldHp ?? 0,
            shieldMax: cloned.shieldMax ?? 0,
            shieldRound: cloned.shieldRound ?? 0,
            shieldFailed: cloned.shieldFailed ?? false,
            charge: cloned.charge ?? "none",
            bodyRounds: cloned.bodyRounds ?? 0,
            interruptReady: cloned.interruptReady ?? false,
          };
        })()
      : {
          beast: { species, level },
          enemyOrder: [...enemyOrder],
          hp: { ours: this.ally.hp, enemy: { ...this.enemyMax } },
          cooldown: 0,
          sealedActions: 0,
          round: 1,
          enemyActions: 0,
          dealSeed: this.seedFor(1),
          effects: {},
          pending: null,
          transformSeen: false,
          shieldHp: bossTuning.phaseShield.hp,
          shieldMax: bossTuning.phaseShield.hp,
          shieldRound: 1,
          shieldFailed: false,
          charge: "none",
          bodyRounds: 0,
          interruptReady: false,
        };
  }

  get shieldActive() {
    return this.active !== "body" && this.state.shieldHp > 0;
  }

  get shieldRoundsLeft() {
    if (!this.shieldActive) return 0;
    return Math.max(
      0,
      bossTuning.phaseShield.rounds -
        (this.state.round - this.state.shieldRound),
    );
  }

  get fillerCounts(): NonNullable<BossBattleSnapshot["fillerCounts"]> {
    const count = (id: string) =>
      this.collection.filter((card) => card === id).length;
    const [fire, water, wood, earth, thunder] = basicAttackIds;
    return [
      count(fire),
      count(water),
      count(wood),
      count(earth),
      count(thunder),
    ];
  }

  get needsAutomaticCards() {
    return (
      !this.state.pending && !hasPlayableCard(this.hand, bossCardRestrictions)
    );
  }

  private seedFor(round: number) {
    return this.dealSeed === undefined
      ? hashBossSeed(`${this.seedKey}:${round}`)
      : (this.dealSeed + round - 1) >>> 0;
  }

  get active() {
    return enemyOrder.find((id) => this.state.hp.enemy[id] > 0) ?? "body";
  }

  get enemyHp() {
    return Object.values(this.state.hp.enemy).reduce((sum, hp) => sum + hp, 0);
  }

  get outcome() {
    if (!this.state.hp.ours) return "loss";
    if (!this.enemyHp) return "win";
  }

  get hand() {
    if (this.dealt) return this.dealt;
    const counts = this.fillerCounts;
    const ordered = [
      ...this.collection.filter(isCardId),
      ...basicAttackIds.flatMap((id, i) => Array<string>(counts[i]).fill(id)),
    ];
    return (this.dealt = dealHand(
      ordered,
      seededBossRandom(this.state.dealSeed),
      bossCardRestrictions,
    ));
  }

  private set(source: string, kind: string, amount: number, turns = 1) {
    this.state.effects[`${source}:${kind}`] = {
      amount,
      through: this.state.round + turns - 1,
    };
  }

  private effects(kind: string) {
    return Object.entries(this.state.effects)
      .filter(
        ([key, value]) =>
          key.endsWith(`:${kind}`) && value.through >= this.state.round,
      )
      .map(([, value]) => value.amount);
  }

  private sum(kind: string) {
    return this.effects(kind).reduce((sum, amount) => sum + amount, 0);
  }

  private factor(kind: string) {
    return this.effects(kind).reduce(
      (value, amount) => value * (1 + amount),
      1,
    );
  }

  private heal(fraction: number) {
    if (this.state.hp.ours > 0)
      this.state.hp.ours = Math.min(
        this.ally.hp,
        this.state.hp.ours + Math.ceil(this.ally.hp * fraction),
      );
  }

  private beginCardMove(skill: string, element: Element) {
    this.cardMove = { side: "ally", skill, element, hits: [] };
    this.attacks.push(this.cardMove);
  }

  private strike(
    target: typeof this.active,
    label: string,
    power: number,
    element?: Element,
    factor = 1,
    attack = this.ally.attack,
    boosted = true,
  ) {
    const hp = this.state.hp.enemy[target];
    if (!hp) return 0;
    const breakFactor = 1 - Math.min(battleTuning.maxBreak, this.sum("break"));
    const defense =
      hunter[target].defense *
      breakFactor *
      (target === "body" && this.save.chenxi.weaknesses >= 3
        ? bossTuning.bodyDefense
        : 1);
    const modifier =
      factor *
      (boosted ? this.factor("boost") * (1 + bossDamageBonus(this.save)) : 1);
    const raw = damage(
      attack,
      power,
      defense,
      this.random,
      matchup(element, hunter[target].element),
      modifier,
    );
    const dealt = Math.min(
      hp,
      Math.max(1, Math.round(raw * (1 - this.sum("enemyGuard")))),
    );
    this.state.hp.enemy[target] -= dealt;
    if (this.shieldActive) {
      this.state.shieldHp = Math.max(0, this.state.shieldHp - dealt);
      if (!this.state.shieldHp) this.log.push("護盾擊破");
    }
    this.log.push(`${label} −${dealt}`);
    const hit = { damage: dealt, enemyHp: this.enemyHp };
    if (this.cardMove) this.cardMove.hits.push(hit);
    else
      this.attacks.push({
        side: "ally",
        skill: label.replace(/・共鳴 ×[\d.]+$/, ""),
        hits: [hit],
      });
    const drain = this.sum("drain");
    const worldtree = this.sum("worldtreeDrain");
    this.heal((dealt * (drain + (1 + drain) * worldtree)) / this.ally.hp);
    return dealt;
  }

  private rules() {
    const { species, rank } = this.ally;
    return (beastSkillEffectRules[species] ?? []).slice(
      0,
      species === "xishu" ? 1 : rank,
    );
  }

  private ourSpeed() {
    return this.ally.speed * this.factor("speed");
  }

  private enemySpeed(target: typeof this.active) {
    return hunter[target].speed * (1 - Math.min(1, this.sum("slow")));
  }

  private skill(
    target: typeof this.active,
    first: boolean,
    factor?: number,
    boosted = true,
  ) {
    if (!this.state.hp.enemy[target]) return;
    const { skill, rank, element } = this.ally;
    let power = skill.powers[rank];
    for (const [kind, amount, condition, duration] of this.rules()) {
      if (
        !skillEffectApplies(condition, hunter[target].element, {
          first,
          faster: this.ourSpeed() > this.enemySpeed(target),
          low: this.state.hp.ours < this.ally.hp * skillEffects.lowHp,
        })
      )
        continue;
      if (kind === "power") power *= 1 + amount;
      else if (kind === "heal") this.heal(amount);
      else
        this.set(
          `skill-${kind}`,
          kind,
          amount,
          duration === "battle"
            ? Number.MAX_SAFE_INTEGER - this.state.round
            : 1,
        );
    }
    this.strike(
      target,
      skill.name + resonanceLabel(factor),
      power,
      element,
      factor,
      this.ally.attack,
      boosted,
    );
  }

  private basic(target: typeof this.active, factor?: number) {
    const { basic, rank } = this.ally;
    this.strike(
      target,
      basic.name + resonanceLabel(factor),
      basic.powers[rank],
      undefined,
      factor,
    );
  }

  private enemyUsesSkill(target: typeof this.active) {
    return (
      !this.state.sealedActions &&
      (this.state.enemyActions + 1) % hunter[target].skillEvery === 0
    );
  }

  private useCard(
    id: CardId,
    target: typeof this.active,
    factor?: number,
    special = false,
  ) {
    const remainingBattle = Number.MAX_SAFE_INTEGER - this.state.round;
    const card = battleCards[id];
    this.log.push(card.name);
    if (isBasicAttack(id)) {
      this.strike(
        target,
        card.name,
        battleTuning.basicPower,
        card.element,
        1,
        this.hero.attack,
      );
      return;
    }
    if (isResonance(id)) {
      this.skill(target, true, factor, false);
      return;
    }
    switch (id) {
      case "power":
        this.set(id, "boost", cards.power - 1);
        break;
      case "berserk":
        this.set(id, "boost", cards.berserkAttack - 1);
        this.set(id, "taken", cards.berserkTaken - 1);
        break;
      case "critical":
        this.set(id, "boost", cards.critical - 1);
        break;
      case "firstaid":
        this.heal(cards.firstaid);
        break;
      case "allheal":
        this.heal(cards.allheal);
        break;
      case "drain":
        this.set(id, "drain", cards.drain);
        break;
      case "initiative":
        this.set(id, "priority", 1);
        break;
      case "dodge":
        this.set(id, "dodge", 1);
        break;
      case "combo":
        this.basic(target, factor);
        this.basic(target, factor);
        break;
      case "seal":
        this.state.sealedActions =
          this.save.chenxi.weaknesses >= 2 ? bossTuning.sealActions : 1;
        this.interruptCharge();
        break;
      case "scan":
        this.set(id, "break", cards.scan, cards.scanTurns);
        break;
      case "spark":
        this.strike(target, "星火", 1);
        break;
      case "scorch":
        this.set(id, "break", 0.3, 3);
        break;
      case "blaze":
        if (!special) this.strike(target, "爆燃", 3);
        this.set(id, "defense", -0.3, remainingBattle);
        break;
      case "spring":
        this.heal(0.15);
        break;
      case "tideguard":
        this.set(id, "defense", 0.5, remainingBattle);
        break;
      case "fullmoon":
        this.heal(0.6);
        this.set(id, "dodge", 1);
        break;
      case "vines":
        this.set(id, "slow", 0.3, 3);
        break;
      case "galestep":
        this.set(id, "priority", 1);
        this.set(id, "dodge", 1);
        break;
      case "worldtree":
        this.heal(0.25);
        this.set(id, "worldtreeDrain", 0.3, remainingBattle);
        break;
      case "rockskin":
        this.set(id, "defense", 0.3, remainingBattle);
        break;
      case "unyield":
        if (!this.sum("survived"))
          this.set("special", "survive", 1, remainingBattle);
        break;
      case "earthward":
        this.set(id, "defense", 1.5, remainingBattle);
        this.set(id, "dodge", 1);
        break;
      case "paralyze":
        this.state.sealedActions = Math.max(1, this.state.sealedActions);
        this.set(id, "slow", 0.3, 3);
        this.interruptCharge();
        break;
      case "thunderrush":
        this.set(id, "boost", 0.3, remainingBattle);
        this.set(id, "priority", 1);
        break;
      case "judgment":
        if (!special) this.strike(target, "天雷審判", 4);
        this.set(id, "break", battleTuning.maxBreak, 3);
        break;
      case "wall":
        this.set(id, "defense", cards.wall - 1);
        break;
    }
  }

  private useSpecial(
    target: typeof this.active,
    element: Element,
    factor?: number,
  ) {
    const { name, hits = 1, effects } = this.special;
    const health = this.state.hp.ours / this.ally.hp;
    const hitPower = specialHitPower(this.special, health < skillEffects.lowHp);
    this.beginCardMove(name, element);
    let dealt = 0;
    for (let hit = 0; hit < hits && this.state.hp.enemy[target]; hit++)
      dealt += this.strike(target, name, hitPower);
    this.cardMove = undefined;
    for (const { kind, amount = 1, turns, below } of effects) {
      if (turns !== undefined) this.set(name, kind, amount, turns);
      else if (kind === "heal")
        this.heal(amount * (below && health < below ? 2 : 1));
      else if (kind === "leech") this.heal((dealt * amount) / this.ally.hp);
      else if (kind === "dodge") this.set(name, kind, 1);
      else if (kind === "survive" && !this.sum("survived"))
        this.set(
          "special",
          kind,
          1,
          Number.MAX_SAFE_INTEGER - this.state.round,
        );
      else if (kind === "assist")
        for (let hit = 0; hit < amount; hit++)
          this.skill(target, true, factor, false);
    }
  }

  submitCards(indices: readonly number[]) {
    if (this.state.pending || this.outcome) return false;
    const selection = evaluateSelection(
      this.hand,
      indices,
      bossCardRestrictions,
    );
    if (!("cards" in selection) && selection.kind !== "empty") return false;
    this.armCharge();
    const target = this.active;
    const ids = "cards" in selection ? selection.cards.map(({ id }) => id) : [];
    const factor = ids.some(isResonance)
      ? resonanceMultiplier(ids, this.ally.element)
      : undefined;
    if ("cards" in selection) {
      for (const id of ids)
        this.collection.splice(this.collection.indexOf(id), 1);
      const special = selection.kind === "special";
      const { effects, attacks, chainStrike } = cardActions(ids, special);
      for (const id of effects) this.useCard(id, target, factor, special);
      if (target === "zhangmu" && this.enemyUsesSkill(target))
        this.set(target, "enemyGuard", bossTuning.zhangmuGuard);
      for (const id of attacks) {
        if (!this.state.hp.enemy[target]) break;
        if (!isResonance(id)) {
          const { name, element } = battleCards[id];
          this.beginCardMove(name, element);
        }
        this.useCard(id, target, factor);
        this.cardMove = undefined;
      }
      if (special && selection.element && this.state.hp.enemy[target])
        this.useSpecial(target, selection.element, factor);
      if (
        selection.kind === "chain" &&
        selection.element &&
        this.state.hp.enemy[target] &&
        chainStrike
      ) {
        const bonus =
          selection.element === "木" && this.save.chenxi.weaknesses >= 1
            ? bossTuning.woodChain
            : 1;
        const name = `靈能連鎖・${selection.element}`;
        this.beginCardMove(name, selection.element);
        this.strike(
          target,
          name,
          battleTuning.chainPower,
          selection.element,
          bonus,
        );
        this.cardMove = undefined;
      }
    } else if (this.needsAutomaticCards) {
      this.strike(
        target,
        "一般攻擊",
        battleTuning.basicPower,
        undefined,
        1,
        this.hero.attack,
      );
    }
    this.state.pending = {
      cardsPlayed: indices.length,
      ...(factor === undefined ? {} : { resonanceFactor: factor }),
    };
    if (!this.state.hp.enemy[target]) this.finishRound(target, false);
    return true;
  }

  private opponent(target: typeof this.active, useSkill: boolean) {
    const enemy = hunter[target];
    this.state.enemyActions++;
    this.state.sealedActions = Math.max(0, this.state.sealedActions - 1);
    if (this.sum("dodge")) {
      this.log.push("閃避");
      return;
    }
    const move = useSkill ? enemy.skill : enemy.basic;
    const defense = this.ally.defense * this.factor("defense");
    const power = 1 - Math.min(battleTuning.maxWeaken, this.sum("weaken"));
    const element = useSkill ? matchup(enemy.element, this.ally.element) : 1;
    const raw = damage(
      enemy.attack * bossTuning.attackScale,
      move.powers[0],
      defense,
      this.random,
      element,
      power,
    );
    const guard = Math.min(
      battleTuning.maxGuard,
      this.sum("guard") + (useSkill ? this.sum("elementGuard") : 0),
    );
    const charged =
      this.state.charge === "ready" && !this.state.interruptReady
        ? bossTuning.phaseCharge.power
        : 1;
    const failedShield = this.state.shieldFailed
      ? 1 + bossTuning.phaseShield.failAttack
      : 1;
    const dealt = Math.min(
      this.state.hp.ours,
      Math.max(
        1,
        Math.round(
          raw * this.factor("taken") * (1 - guard) * charged * failedShield,
        ),
      ),
    );
    if (charged > 1) this.log.push("蓄力重擊");
    const protectedHp = dealt === this.state.hp.ours && this.sum("survive") > 0;
    this.state.hp.ours -= protectedHp ? dealt - 1 : dealt;
    this.log.push(
      `${enemy.name}・${move.name} −${protectedHp ? dealt - 1 : dealt}`,
    );
    this.attacks.push({
      side: "opponent",
      skill: move.name,
      hits: [
        { damage: protectedHp ? dealt - 1 : dealt, enemyHp: this.enemyHp },
      ],
    });
    if (protectedHp) {
      delete this.state.effects["special:survive"];
      this.set(
        "special",
        "survived",
        1,
        Number.MAX_SAFE_INTEGER - this.state.round,
      );
      this.log.push("保命・留下 1 HP");
    }
    if (useSkill && target === "lieleng")
      this.set(
        target,
        "defense",
        -bossTuning.lielengBreak,
        // 稜裂在本回合命中後才降防，接下來兩回合都要生效。
        bossTuning.lielengBreakTurns + 1,
      );
    const reflected = Math.round(dealt * this.sum("reflect"));
    this.state.hp.enemy[target] = Math.max(
      0,
      this.state.hp.enemy[target] - reflected,
    );
  }

  act(action: BeastAction) {
    if (
      !this.state.pending ||
      this.outcome ||
      (action === "skill" && this.state.cooldown)
    )
      return false;
    this.armCharge();
    const target = this.active;
    const useSkill = this.enemyUsesSkill(target);
    if (useSkill && target === "zhangmu")
      this.set(target, "enemyGuard", bossTuning.zhangmuGuard);
    let speed = this.ourSpeed();
    if (action === "skill") {
      for (const [kind, amount, condition] of this.rules())
        if (kind === "speed" && condition === hunter[target].element)
          speed *= 1 + amount;
    }
    const first = !!this.sum("priority") || speed >= this.enemySpeed(target);
    if (!first && action === "skill") {
      for (const [kind, amount, condition] of this.rules()) {
        if (
          (kind === "guard" ||
            kind === "elementGuard" ||
            (kind === "defense" && amount > 0)) &&
          skillEffectApplies(condition, hunter[target].element, {
            first,
            faster: this.ourSpeed() > this.enemySpeed(target),
            low: this.state.hp.ours < this.ally.hp * skillEffects.lowHp,
          })
        )
          this.set(`skill-${kind}`, kind, amount);
      }
    }
    if (!first) this.opponent(target, useSkill);
    if (this.state.hp.ours && this.state.hp.enemy[target]) {
      const factor = this.state.pending.resonanceFactor;
      if (action === "skill") this.skill(target, first, factor);
      else this.basic(target, factor);
    }
    if (first && this.state.hp.ours && this.state.hp.enemy[target])
      this.opponent(target, useSkill);
    this.finishRound(target, action === "skill");
    return true;
  }

  private interruptCharge() {
    if (this.state.charge !== "ready" && this.state.charge !== "telegraph")
      return;
    if (this.state.charge === "telegraph") return;
    this.state.interruptReady = true;
    this.log.push("蓄力被打斷");
  }

  private startShield() {
    this.state.shieldHp = bossTuning.phaseShield.hp;
    this.state.shieldMax = bossTuning.phaseShield.hp;
    this.state.shieldRound = this.state.round;
    this.state.shieldFailed = false;
    this.log.push(`護盾升起・${bossTuning.phaseShield.rounds} 回合內擊破`);
  }

  private advancePhaseObjective() {
    this.state.charge = "none";
    this.state.interruptReady = false;
    if (this.active === "body") {
      this.state.shieldHp = 0;
      this.state.bodyRounds = 0;
      this.log.push("第二階段・留意蓄力回合");
      return;
    }
    this.startShield();
  }

  private resolvePhaseObjective() {
    if (this.shieldActive) {
      const elapsed = this.state.round - this.state.shieldRound;
      if (elapsed >= bossTuning.phaseShield.rounds) {
        this.state.shieldFailed = true;
        this.state.shieldHp = 0;
        const heal = Math.ceil(
          this.state.hp.enemy[this.active] * bossTuning.phaseShield.failHeal,
        );
        this.state.hp.enemy[this.active] = Math.min(
          this.enemyMax[this.active],
          this.state.hp.enemy[this.active] + heal,
        );
        this.log.push(`護盾未破・回復 ${heal} 並強化攻擊`);
      }
    }
    if (this.active !== "body") return;
    this.state.bodyRounds++;
    if (this.state.bodyRounds % bossTuning.phaseCharge.every === 0)
      this.state.charge = "none";
    else if ((this.state.bodyRounds + 1) % bossTuning.phaseCharge.every === 0) {
      this.state.charge = "telegraph";
      this.log.push("下回合追獵者將蓄力重擊，請用封印卡打斷");
    } else this.state.charge = "none";
  }

  armCharge() {
    if (this.state.charge === "telegraph") this.state.charge = "ready";
  }

  private finishRound(target: typeof this.active, usedSkill: boolean) {
    this.heal(this.sum("endHeal"));
    this.state.cooldown = usedSkill
      ? bossTuning.skillCooldown
      : Math.max(0, this.state.cooldown - 1);
    this.state.round++;
    this.state.pending = null;
    this.state.dealSeed = this.seedFor(this.state.round);
    this.dealt = undefined;
    if (!this.state.hp.enemy[target]) {
      this.state.enemyActions = 0;
      this.state.sealedActions = 0;
      if (this.enemyHp) this.advancePhaseObjective();
    } else this.resolvePhaseObjective();
    this.state.interruptReady = false;
    if (this.state.charge === "ready") this.state.charge = "none";
    for (const [key, effect] of Object.entries(this.state.effects))
      if (
        effect.through < this.state.round ||
        (!this.state.hp.enemy[target] && /:(slow|break|weaken)$/.test(key))
      )
        delete this.state.effects[key];
  }
}
