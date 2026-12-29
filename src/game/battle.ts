import { addBattleCards, fillBattleDeck } from "./battle-deck";
import { drawCard, drawMapCard, type CardDraw } from "./card-draw";
import { partyTuning } from "../data/beast-party";
import { getParty, ownedBeasts, withParty } from "./beast-party";
import { shopItems } from "../data/chenxi-economy";
import {
  cityEconomy,
  equippedBeastStats,
  heroGearBonus,
  heroMaxHp,
} from "./chenxi-gear";
import { isBattleItem, type BattleItem } from "./chenxi-items";
import {
  battleCards,
  isBasicAttack,
  isCardId,
  isResonance,
  type CardId,
} from "../data/battle-cards";
import { battleTuning as tuning } from "../data/battle-tuning";
import {
  beastRank,
  beastStats,
  type BeastId,
  type Element,
} from "../data/beasts";
import { jobByName } from "../data/chenxi-jobs";
import { admitHospital, noteLapBattle } from "./career-lap";
import { weaverDamageBonus } from "./job-map-skills";
import { specialHitPower, type EffectKind } from "../data/specials";
import { signboardCardMultiplier } from "./chenxi-signboards";
import { holdsJob } from "./chenxi-perks";
import type { Save } from "./saves";

import {
  bestSelection,
  cardActions,
  hasPlayableCard,
  dealHand,
  evaluateSelection,
  type HandCard,
} from "./battle-hand";
import { applyBeastXp } from "./beast-growth";
export { gainBeastXp, type ActiveBeast } from "./beast-growth";
type Stats = { hp: number; attack: number; defense: number; speed: number };
type Modifier = { kind: EffectKind; amount: number; through: number };
export const shadowTransition = "影的靈獸倒下了！接下來直面影本人！";
export type Enemy = Stats & {
  owner?: Stats & { name: string; level: number };
  name: string;
  level: number;
  species?: BeastId;
  element?: Element;
};
export type BattleAction =
  { kind: "cards"; indices: number[] } | { kind: "item"; id: BattleItem };
export type BattleHealth = { hp: number; enemyHp: number; ownerHp?: number };
export type Outcome = "win" | "loss" | "escape";

const advantage: Record<Exclude<Element, "傳說">, Element> = {
  水: "火",
  火: "木",
  木: "土",
  土: "雷",
  雷: "水",
};

export function intellectBonus(intellect: number) {
  return Math.min(
    tuning.maxIntellectBonus,
    Math.floor(intellect / tuning.intellectStep) * tuning.intellectBonus,
  );
}

export function heroStats(save: Save): Stats {
  const { fitness, intellect } = save.stats;
  const { job, jobLevel } = save.chenxi;
  const { attack, defense } = jobByName(job);
  const baseAttack = Math.round(
    (tuning.baseAttack + attack * jobLevel * tuning.jobAttack) *
      (1 + intellectBonus(intellect)),
  );
  const baseDefense =
    tuning.baseDefense + defense * jobLevel * tuning.jobDefense;
  const weapon = heroGearBonus(save, "weapon");
  const armor = heroGearBonus(save, "armor");
  return {
    hp: heroMaxHp(save),
    attack: Math.round(baseAttack * (1 + weapon)),
    defense: armor ? Math.round(baseDefense * (1 + armor)) : baseDefense,
    speed: tuning.baseSpeed + Math.floor(fitness / tuning.fitnessPerSpeed),
  };
}

export function resonanceMultiplier(
  selectionIds: readonly string[],
  beastElement?: Element,
) {
  if (!beastElement || beastElement === "傳說") return 1;
  let difference = 0;
  for (const id of selectionIds.filter(isResonance)) {
    const { element } = battleCards[id];
    if (element === beastElement) difference++;
    else if (advantage[element] === beastElement) difference--;
  }
  return Math.max(tuning.resonanceFloor, 1 + tuning.resonanceStep * difference);
}

export const resonanceLabel = (factor?: number) =>
  factor === undefined ? "" : `・共鳴 ×${factor}`;

export function matchup(from?: Element, to?: Element) {
  if (!from || !to || from === "傳說" || to === "傳說") return 1;
  return advantage[from] === to
    ? tuning.advantage
    : advantage[to] === from
      ? tuning.disadvantage
      : 1;
}

export function damage(
  attack: number,
  power: number,
  defense: number,
  random = Math.random,
  element = 1,
  modifier = 1,
) {
  const base = Math.round(
    attack * power * element * modifier - defense / tuning.defenseDivisor,
  );
  return Math.max(
    1,
    Math.round(base * (1 - tuning.variance + random() * tuning.variance * 2)),
  );
}

export const habitats: Record<number, readonly BeastId[]> = {
  8: ["qinglv", "dieyin", "nixin"],
  26: ["mingzhu", "boleng", "yuanxin"],
  43: ["shanleng", "qingmang"],
  49: ["shuoxin", "zhiyuan"],
  54: ["shuoxin", "nixin", "qingmang"],
};
export const wildPool = [...new Set(Object.values(habitats).flat())];
const uncommon = new Set<BeastId>(["dieyin", "qingmang"]);
const thugVariants = [
  { name: "黑幫手下甲", hp: 1, attack: 1.2, defense: 0.8, speed: 0 },
  { name: "黑幫手下乙", hp: 1.1, attack: 0.85, defense: 1.3, speed: 0 },
  { name: "黑幫手下丙", hp: 0.9, attack: 1, defense: 1, speed: 5 },
];

const scaled = ([base, perLevel]: readonly [number, number], level: number) =>
  base + perLevel * level;

const enemyLevel = (turn: number) =>
  1 + Math.floor(turn / tuning.turnsPerEnemyLevel);

function scaleEnemy<T extends Stats>(stats: T, guardian = false): T {
  return {
    ...stats,
    hp: Math.round(
      stats.hp * tuning.enemyHpScale * (guardian ? tuning.guardianHpScale : 1),
    ),
    attack: Math.round(
      stats.attack *
        tuning.enemyAttackScale *
        (guardian ? tuning.guardianAttackScale : 1),
    ),
  };
}

export function wildBeastEnemy(
  species: BeastId,
  level: number,
  guardian = false,
) {
  return scaleEnemy(
    { ...beastStats(species, level), species, level },
    guardian,
  );
}

export function wildBeastLevel(turn: number, random = Math.random) {
  const baseLevel = enemyLevel(turn);
  return Math.min(
    tuning.maxBeastLevel,
    Math.max(
      1,
      baseLevel +
        Math.floor(random() * (2 * tuning.wildLevelSpread + 1)) -
        tuning.wildLevelSpread,
    ),
  );
}

export function encounter(save: Save, random = Math.random): Enemy {
  if (
    !ownedBeasts(save).some(({ beast }) => beast.species === "xishu") &&
    random() < tuning.legendaryChance
  )
    return wildBeastEnemy("xishu", wildBeastLevel(save.turn, random), true);
  const baseLevel = enemyLevel(save.turn);
  if (random() < tuning.thugChance) {
    const form = thugVariants[Math.floor(random() * thugVariants.length)];
    return scaleEnemy({
      level: baseLevel,
      name: form.name,
      hp: Math.round(scaled(tuning.thugHp, baseLevel) * form.hp),
      attack: Math.round(scaled(tuning.thugAttack, baseLevel) * form.attack),
      defense: Math.round(scaled(tuning.thugDefense, baseLevel) * form.defense),
      speed: scaled(tuning.thugSpeed, baseLevel) + form.speed,
    });
  }
  const level = wildBeastLevel(save.turn, random);
  const pool = (habitats[save.boardTile] ?? wildPool).flatMap((id) =>
    uncommon.has(id) ? [id] : [id, id],
  );
  const species = pool[Math.floor(random() * pool.length)];
  return wildBeastEnemy(species, level);
}

const persistentCards = new Set<CardId>([
  "power",
  "berserk",
  "drain",
  "initiative",
  "scan",
  "wall",
  "blaze",
  "tideguard",
  "rockskin",
  "worldtree",
  "earthward",
  "thunderrush",
]);

export class Battle {
  readonly enemy: Enemy;
  readonly hero;
  readonly special;
  readonly collection: string[];
  private roundHand?: HandCard[];
  readonly items;
  readonly ally;
  readonly log: string[] = [];
  readonly cardElements = new Map<number, Element>();
  readonly healthLog = new Map<number, BattleHealth>();
  readonly modifiers = new Map<string, Modifier>();
  hp;
  enemyHp;
  ownerHp?: number;

  round = 0;
  outcome?: Outcome;
  automatic = false;
  chain?: Element;
  chained = false;
  hurt = false;
  private readonly appliedCards = new Map<CardId, number>();
  private attackFactor = 1;
  private allyFactor?: number;
  private defenseFactor = 1;
  private drainRate = 0;
  private priority = false;
  private critical = false;
  private dodge = false;
  private seal = false;
  private survive = false;
  private survived = false;
  private enemyActions = 0;

  constructor(
    readonly save: Save,
    enemy: Enemy | undefined = undefined,
    private readonly random = Math.random,
    startingEnemyHp?: number,
  ) {
    this.enemy = enemy ?? encounter(save, random);
    this.hero = heroStats(save);
    this.special = jobByName(save.chenxi.job).specials[
      save.chenxi.jobLevel - 1
    ];
    this.collection = fillBattleDeck(save.chenxi.hand);
    const economy = cityEconomy(save);
    this.items = economy && { ...economy.items };
    const beast = save.chenxi.beast;
    this.ally = beast && equippedBeastStats(save, beast);
    this.hp = economy
      ? Math.min(save.chenxi.hp ?? this.hero.hp, this.hero.hp)
      : (save.chenxi.hp ?? this.hero.hp);
    this.enemyHp = Math.min(
      startingEnemyHp ?? this.enemyMaxHp,
      this.enemyMaxHp,
    );
    this.ownerHp = this.ownerMaxHp;
    if (holdsJob(save, "特勤警察"))
      this.heal(this.hero.hp * tuning.policeRecovery);
    if (holdsJob(save, "心理師"))
      this.setModifier("心理師", "weaken", tuning.psychologistWeaken, Infinity);
    if (this.hp === 0) this.outcome = "loss";
  }

  get enemyMaxHp() {
    return this.enemy.hp;
  }

  get ownerMaxHp() {
    return this.enemy.owner?.hp;
  }

  get health(): BattleHealth {
    const health = { hp: this.hp, enemyHp: this.enemyHp };
    return this.ownerHp === undefined
      ? health
      : { ...health, ownerHp: this.ownerHp };
  }

  private get activeEnemy(): Enemy {
    return this.enemyHp ? this.enemy : (this.enemy.owner ?? this.enemy);
  }

  private get targetHp() {
    return this.enemyHp || this.ownerHp || 0;
  }

  private hitEnemy(amount: number, label: string, suffix = "") {
    const dealt = Math.min(this.targetHp, amount);
    const front = this.enemyHp > 0;
    if (front) this.enemyHp -= dealt;
    else if (this.ownerHp) this.ownerHp -= dealt;
    this.log.push(`${label} −${dealt}${suffix}`);
    this.recordHealth();
    if (front && !this.enemyHp && this.ownerHp) {
      this.enemyActions = 0;
      this.log.push(shadowTransition);
      this.recordHealth();
    }
    return dealt;
  }

  canUseItem(id: BattleItem) {
    return (
      isBattleItem(id) &&
      !this.automatic &&
      (this.items?.[id] ?? 0) > 0 &&
      this.hp < this.hero.hp
    );
  }

  get hand(): readonly HandCard[] {
    return (this.roundHand ??= dealHand(
      this.collection,
      this.random,
      undefined,
      !!this.ally,
    ));
  }

  private spendCards(cards: readonly HandCard[]) {
    for (const { id } of cards)
      this.collection.splice(this.collection.indexOf(id), 1);
  }

  // Store the resolved HP for this log entry. Later effects of the same
  // action (such as drain) update the same snapshot.
  private recordHealth(index = this.log.length - 1) {
    if ((!this.automatic || this.enemy.owner) && index >= 0)
      this.healthLog.set(index, this.health);
  }

  private heal(amount: number) {
    const before = this.hp;
    this.hp = Math.min(this.hero.hp, this.hp + Math.ceil(amount));
    if (this.hp !== before) this.recordHealth();
  }

  private setModifier(
    source: string,
    kind: EffectKind,
    amount: number,
    turns: number,
  ) {
    this.modifiers.set(`${source}:${kind}`, {
      kind,
      amount,
      through: this.round + turns - 1,
    });
  }

  private amounts(kind: EffectKind) {
    return [...this.modifiers.values()]
      .filter((effect) => effect.kind === kind && effect.through >= this.round)
      .map(({ amount }) => amount);
  }

  private sum(kind: EffectKind) {
    return this.amounts(kind).reduce((sum, amount) => sum + amount, 0);
  }

  private get attackMultiplier() {
    return (
      this.attackFactor *
      this.amounts("boost").reduce((total, amount) => total * (1 + amount), 1)
    );
  }

  get currentAttack() {
    return this.hero.attack * this.attackMultiplier * (this.critical ? 1.5 : 1);
  }

  get currentDefense() {
    return this.hero.defense * this.defenseFactor;
  }

  private strike(
    label: string,
    attack: number,
    power: number,
    element?: Element,
    hero = true,
    fixedCritical = false,
    allyFactor = 1,
    boostElement?: Element,
  ) {
    if (!this.targetHp) return 0;
    const relation = matchup(element, this.activeEnemy.element);
    const defense =
      this.activeEnemy.defense *
      (1 - Math.min(tuning.maxBreak, this.sum("break")));
    let factor = allyFactor;
    if (hero) {
      factor = this.attackMultiplier;
      if (this.critical && !fixedCritical) {
        factor *= 1.5;
        this.critical = false;
      }
      factor *= signboardCardMultiplier(this.save, element ?? boostElement);
    }
    const dealt = this.hitEnemy(
      Math.round(
        damage(attack, power, defense, this.random, relation, factor) *
          (1 + weaverDamageBonus(this.save, !!this.enemy.owner)),
      ),
      label,
      this.effectiveness(relation),
    );
    if (hero && this.drainRate) this.heal(dealt * this.drainRate);
    return dealt;
  }

  private effectiveness(relation: number) {
    return relation > 1 ? "・效果絕佳" : relation < 1 ? "・效果不佳" : "";
  }

  private assist() {
    const beast = this.save.chenxi.beast;
    const ally = this.ally;
    if (!beast || !ally) return;
    this.strike(
      `${ally.name}・${ally.skill.name}${resonanceLabel(this.allyFactor)}`,
      ally.attack,
      ally.skill.powers[beastRank(beast.level, beast.species)],
      ally.element,
      false,
      false,
      this.allyFactor,
    );
  }

  private useSpecial() {
    const before = this.hp / this.hero.hp;
    const {
      name,
      description,
      hits = 1,
      fixedCritical,
      effects,
    } = this.special;
    const hitPower = specialHitPower(this.special, before < 0.5);
    this.log.push(`${name}・${description}`);
    let dealt = 0;
    for (let hit = 0; hit < hits && this.targetHp; hit++)
      dealt += this.strike(
        name,
        this.hero.attack,
        hitPower,
        undefined,
        true,
        fixedCritical,
      );
    for (const { kind, amount = 1, turns, below } of effects) {
      if (turns !== undefined) this.setModifier(name, kind, amount, turns);
      else if (kind === "heal")
        this.heal(this.hero.hp * amount * (below && before < below ? 2 : 1));
      else if (kind === "leech") this.heal(dealt * amount);
      else if (kind === "survive") this.survive = !this.survived;
      else if (kind === "dodge") this.dodge = true;
      else if (kind === "assist")
        for (let i = 0; i < amount; i++) this.assist();
    }
  }

  private useCard(id: CardId, special = false) {
    const lastPlayed = this.appliedCards.get(id);
    const firstUse = lastPlayed === undefined;
    if (persistentCards.has(id)) {
      if (lastPlayed === this.round && id !== "blaze") return;
      if (
        !firstUse &&
        !["scan", "worldtree", "earthward", "thunderrush", "blaze"].includes(id)
      )
        return;
      this.appliedCards.set(id, this.round);
    }
    const card = battleCards[id];
    if (!this.automatic) this.cardElements.set(this.log.length, card.element);
    this.log.push(card.name);
    if (isBasicAttack(id)) {
      this.strike(card.name, this.hero.attack, tuning.basicPower, card.element);
      return;
    }
    if (isResonance(id)) {
      this.assist();
      return;
    }
    switch (id) {
      case "power":
        this.attackFactor *= 2;
        break;
      case "berserk":
        this.attackFactor *= 1.5;
        this.defenseFactor *= 0.7;
        break;
      case "critical":
        this.critical = true;
        break;
      case "firstaid":
        this.heal(this.hero.hp * 0.5);
        break;
      case "allheal":
        this.heal(this.hero.hp * 0.3);
        break;
      case "drain":
        this.drainRate += (1 + this.drainRate) * 0.3;
        break;
      case "initiative":
        this.priority = true;
        break;
      case "dodge":
        this.dodge = true;
        break;
      case "combo":
        this.strike(
          "連擊",
          this.hero.attack,
          1,
          undefined,
          true,
          false,
          1,
          card.element,
        );
        this.strike(
          "連擊",
          this.hero.attack,
          1,
          undefined,
          true,
          false,
          1,
          card.element,
        );
        break;
      case "seal":
        this.seal = true;
        break;
      case "scan":
        this.setModifier(id, "break", 0.5, 3);
        break;
      case "spark":
        this.strike(
          "星火",
          this.hero.attack,
          1,
          undefined,
          true,
          false,
          1,
          card.element,
        );
        break;
      case "scorch":
        this.setModifier(id, "break", 0.3, 3);
        break;
      case "blaze":
        if (!special)
          this.strike(
            "爆燃",
            this.hero.attack,
            3,
            undefined,
            true,
            false,
            1,
            card.element,
          );
        if (firstUse) this.defenseFactor *= 0.7;
        break;
      case "spring":
        this.heal(this.hero.hp * 0.15);
        break;
      case "tideguard":
        this.defenseFactor *= 1.5;
        break;
      case "fullmoon":
        this.heal(this.hero.hp * 0.6);
        this.dodge = true;
        break;
      case "vines":
        this.setModifier(id, "slow", 0.3, 3);
        break;
      case "galestep":
        this.dodge = true;
        break;
      case "worldtree":
        this.heal(this.hero.hp * 0.25);
        if (firstUse) this.drainRate += (1 + this.drainRate) * 0.3;
        break;
      case "rockskin":
        this.defenseFactor *= 1.3;
        break;
      case "unyield":
        this.survive = !this.survived;
        break;
      case "earthward":
        if (firstUse) this.defenseFactor *= 2.5;
        this.dodge = true;
        break;
      case "paralyze":
        this.seal = true;
        this.setModifier(id, "slow", 0.3, 3);
        break;
      case "thunderrush":
        if (firstUse) this.attackFactor *= 1.3;
        break;
      case "judgment":
        if (!special)
          this.strike(
            "天雷審判",
            this.hero.attack,
            4,
            undefined,
            true,
            false,
            1,
            card.element,
          );
        this.setModifier(id, "break", tuning.maxBreak, 3);
        break;
      case "wall":
        this.defenseFactor *= 2;
        break;
    }
  }

  private opponent() {
    this.enemyActions++;
    const sealed = this.seal;
    this.seal = false;
    if (this.dodge) {
      this.dodge = false;
      this.log.push("閃避成功");
      return;
    }
    const enemy = this.activeEnemy;
    let power = 1;
    let label = "普通攻擊";
    if (enemy.species) {
      const beast = beastStats(enemy.species, enemy.level);
      const move =
        !sealed && this.enemyActions % 2 === 0 ? beast.skill : beast.basic;
      power = move.powers[beastRank(enemy.level, enemy.species)];
      label = enemy.owner ? `${move.name}・${beast.name}` : move.name;
    } else if (!sealed && this.enemyActions % tuning.thugHeavyEvery === 0) {
      power = tuning.thugHeavyPower;
      label = "狠招";
    }
    const amount = damage(
      enemy.attack,
      power,
      this.currentDefense,
      this.random,
      1,
      1 - Math.min(tuning.maxWeaken, this.sum("weaken")),
    );
    const received = Math.min(
      this.hp,
      Math.max(
        1,
        Math.round(amount * (1 - Math.min(tuning.maxGuard, this.sum("guard")))),
      ),
    );
    this.hurt = true;
    this.hp -= received;
    this.log.push(`${enemy.name}・${label} −${received}`);
    const impactIndex = this.log.length - 1;
    if (!this.hp && this.survive) {
      this.hp = 1;
      this.survive = false;
      this.survived = true;
      this.log.push("保命・留下 1 HP");
    }
    this.recordHealth(impactIndex);
    const reflected = Math.round(received * this.sum("reflect"));
    if (reflected) this.hitEnemy(reflected, "反彈");
  }

  play(action: BattleAction, autoSelect = false) {
    if (this.outcome || (action.kind !== "cards" && action.kind !== "item"))
      return false;
    if (action.kind === "item" && !this.canUseItem(action.id)) return false;
    const selection =
      action.kind === "cards"
        ? evaluateSelection(this.hand, action.indices)
        : undefined;
    const fallback =
      selection?.kind === "empty" &&
      (!hasPlayableCard(this.hand) ||
        (autoSelect && bestSelection(this.hand).length === 0));
    if (selection && !("cards" in selection) && !fallback) return false;
    const cards = selection && "cards" in selection ? selection.cards : [];
    const ids = cards.map(({ id }) => id);
    this.allyFactor = ids.some(isResonance)
      ? resonanceMultiplier(ids, this.ally?.element)
      : undefined;
    const special = selection?.kind === "special";
    this.chain = undefined;
    this.round++;
    if (ids.includes("escape")) {
      this.spendCards(cards);
      this.outcome = "escape";
      return true;
    }
    const prioritySpecial =
      special && this.special.effects.some(({ kind }) => kind === "priority");
    const enemySpeed =
      this.activeEnemy.speed * (1 - Math.min(1, this.sum("slow")));
    const first =
      action.kind === "item" ||
      this.priority ||
      ids.includes("initiative") ||
      ids.includes("thunderrush") ||
      ids.includes("galestep") ||
      prioritySpecial ||
      this.sum("priority") > 0 ||
      this.hero.speed >= enemySpeed;
    if (!first) this.opponent();
    if (this.hp && this.targetHp) {
      if (fallback) {
        this.strike("一般攻擊", this.hero.attack, tuning.basicPower);
      } else if (selection && "cards" in selection) {
        this.spendCards(cards);
        const { effects, attacks, chainStrike } = cardActions(ids, special);
        for (const id of effects) this.useCard(id, special);
        for (const id of attacks) {
          if (!this.targetHp) break;
          this.useCard(id);
        }
        if (special && this.targetHp) this.useSpecial();
        const { element } = selection;
        if (selection.kind === "chain" && element && this.targetHp) {
          this.chain = element;
          this.chained = true;
          if (chainStrike) {
            this.log.push(`靈能連鎖・${element}`);
            this.strike(
              `靈能連鎖・${element}`,
              this.hero.attack,
              tuning.chainPower,
              element,
            );
          }
        }
      } else if (action.kind === "item") {
        this.items![action.id]--;
        this.log.push(`使用${shopItems[action.id].name}`);
        this.heal(this.hero.hp * shopItems[action.id].heal);
      }
      if (this.round === 1 && action.kind !== "item") this.assist();
    }
    if (first && this.hp && this.targetHp) this.opponent();
    if (!this.hp) this.outcome = "loss";
    else if (!this.targetHp) this.outcome = "win";
    else this.roundHand = undefined;
    return true;
  }

  auto() {
    this.automatic = true;
    while (!this.outcome) {
      const indices = bestSelection(this.hand);
      if (!this.play({ kind: "cards", indices }, true)) {
        this.automatic = false;
        return;
      }
    }
  }
}

function admitHospitalIfLost(save: Save, outcome: Outcome) {
  return outcome === "loss" ? admitHospital(save) : save;
}

export function settleBattle(battle: Battle, random = Math.random) {
  const { save, enemy, outcome, automatic } = battle;
  if (!outcome) throw new Error("戰鬥尚未結束");
  const chenxi = {
    ...save.chenxi,
    hp: battle.hp,
    hand: battle.collection.filter(isCardId),
    mapHand: [...save.chenxi.mapHand],
    battles: { ...save.chenxi.battles },
  };
  if (battle.items)
    chenxi.economy = { ...chenxi.economy, items: { ...battle.items } };
  let cash = 0;
  let xp = 0;
  let party = getParty(chenxi);
  let companionXp = 0;
  const levelUps: ReturnType<typeof applyBeastXp>[] = [];

  const drops: CardDraw[] = [];
  let penalty = 0;
  const bonus =
    outcome !== "escape" && holdsJob(save, "業務")
      ? tuning.salesBonus * chenxi.jobLevel
      : 0;
  if (outcome === "win") {
    const thug = !enemy.species;
    const rate = automatic ? tuning.autoReward : 1;
    cash = Math.round(
      (tuning.baseCash + tuning.cashPerTurn * save.turn) *
        (thug ? 1 : tuning.wildCash) *
        rate,
    );
    xp = Math.round(
      scaled(thug ? tuning.thugXp : tuning.wildXp, enemy.level) *
        rate *
        (holdsJob(save, "攝影師") ? tuning.photoXp : 1),
    );
    companionXp =
      party.length > 1 && xp > 0
        ? Math.max(1, Math.floor(xp * partyTuning.companionXpRatio))
        : 0;
    party = party.map((member, index) => {
      const growth = applyBeastXp(member, index === 0 ? xp : companionXp);
      if (growth.toLevel > growth.fromLevel) {
        levelUps.push(growth);
      }
      return growth.beast;
    });
    chenxi.battles.wins++;
    if (thug) {
      chenxi.battles.thugWins++;
      chenxi.weaknesses = Math.min(3, chenxi.weaknesses + 1);
    }
    if (!automatic && (battle.chained || !battle.hurt))
      chenxi.battles.styleWins++;
    if (!automatic) {
      const battleDrop = random() < tuning.cardDrop;
      const mapDrop = random() < tuning.mapCardDrop;
      if (battleDrop) {
        const card = drawCard(random, true);
        drops.push(card);
        Object.assign(chenxi, addBattleCards(chenxi, [card.id]));
      }
      if (mapDrop) {
        const id = drawMapCard(random);
        drops.push({ kind: "map", id });
        chenxi.mapHand.push(id);
      }
    }
  } else if (outcome === "loss") {
    chenxi.battles.losses++;
    chenxi.hp = Math.ceil(battle.hero.hp * tuning.defeatHp);
    if (!holdsJob(save, "社工"))
      penalty = Math.floor(save.cash * tuning.defeatCash);
  }
  const beastLevelUp =
    levelUps.find((growth) => growth.beast.id === party[0]?.id) ?? null;
  const settled = withParty(
    {
      ...save,
      cash: Math.max(0, save.cash + cash + bonus - penalty),
      chenxi,
    },
    party,
  );
  const tracked =
    outcome === "escape"
      ? settled
      : admitHospitalIfLost(noteLapBattle(settled, outcome === "win"), outcome);
  return {
    save: tracked,
    cash,
    xp,
    drops,
    penalty,
    bonus,
    upgraded: beastLevelUp?.beast ?? null,
    beastLevelUp,
    companionXp,
    levelUps,
  };
}
