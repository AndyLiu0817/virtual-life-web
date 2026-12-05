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
  drawBattleCard,
  isCardId,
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
import type { EffectKind } from "../data/specials";
import type { Save } from "./saves";

export type ActiveBeast = NonNullable<Save["chenxi"]["beast"]>;
type Stats = { hp: number; attack: number; defense: number; speed: number };
type Modifier = { kind: EffectKind; amount: number; through: number };
export type Enemy = Stats & {
  name: string;
  level: number;
  species?: BeastId;
  element?: Element;
};
export type BattleAction =
  | { kind: "attack" | "special" }
  | { kind: "cards"; indices: number[] }
  | { kind: "item"; id: BattleItem };
export type BattleHealth = { hp: number; enemyHp: number };
export type Outcome = "win" | "loss" | "escape";

const advantage: Record<Element, Element> = {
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

export function matchup(from?: Element, to?: Element) {
  if (!from || !to) return 1;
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

const habitats: Record<number, readonly BeastId[]> = {
  8: ["nixin"],
  16: ["qinglv", "dieyin", "zhiyuan"],
  26: ["mingzhu", "boleng", "yuanxin"],
  33: ["shuoxin", "nixin"],
  43: ["shanleng", "qingmang"],
  47: ["shanleng", "qingmang"],
};
const wildPool = [...new Set(Object.values(habitats).flat())];
const uncommon = new Set<BeastId>(["dieyin", "qingmang"]);
const thugVariants = [
  { name: "黑幫手下甲", hp: 1, attack: 1.2, defense: 0.8, speed: 0 },
  { name: "黑幫手下乙", hp: 1.1, attack: 0.85, defense: 1.3, speed: 0 },
  { name: "黑幫手下丙", hp: 0.9, attack: 1, defense: 1, speed: 5 },
];

const scaled = ([base, perLevel]: readonly [number, number], level: number) =>
  base + perLevel * level;

export function encounter(save: Save, random = Math.random): Enemy {
  const baseLevel = 1 + Math.floor(save.turn / tuning.turnsPerEnemyLevel);
  if (random() < tuning.thugChance) {
    const form = thugVariants[Math.floor(random() * thugVariants.length)];
    return {
      level: baseLevel,
      name: form.name,
      hp: Math.round(scaled(tuning.thugHp, baseLevel) * form.hp),
      attack: Math.round(scaled(tuning.thugAttack, baseLevel) * form.attack),
      defense: Math.round(scaled(tuning.thugDefense, baseLevel) * form.defense),
      speed: scaled(tuning.thugSpeed, baseLevel) + form.speed,
    };
  }
  const level = Math.min(
    tuning.maxBeastLevel,
    Math.max(
      1,
      baseLevel +
        Math.floor(random() * (2 * tuning.wildLevelSpread + 1)) -
        tuning.wildLevelSpread,
    ),
  );
  const keep = (id: BeastId) => id !== save.chenxi.beast?.species;
  const local = (habitats[save.boardTile] ?? wildPool).filter(keep);
  const pool = (local.length ? local : wildPool.filter(keep)).flatMap((id) =>
    uncommon.has(id) ? [id] : [id, id],
  );
  const species = pool[Math.floor(random() * pool.length)];
  return { ...beastStats(species, level), species, level };
}

const damagingCards = new Set<CardId>(["combo", "resonance", "charge"]);

export class Battle {
  readonly enemy: Enemy;
  readonly hero;
  readonly special;
  readonly hand;
  readonly items;
  readonly ally;
  readonly log: string[] = [];
  readonly healthLog = new Map<number, BattleHealth>();
  readonly modifiers = new Map<string, Modifier>();
  hp;
  enemyHp;
  round = 0;
  outcome?: Outcome;
  automatic = false;
  chain?: Element;
  chained = false;
  hurt = false;
  uses = 0;
  private attackFactor = 1;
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
  ) {
    this.enemy = enemy ?? encounter(save, random);
    this.hero = heroStats(save);
    this.special = jobByName(save.chenxi.job).specials[
      save.chenxi.jobLevel - 1
    ];
    this.hand = [...save.chenxi.hand];
    const economy = cityEconomy(save);
    this.items = economy && { ...economy.items };
    const beast = save.chenxi.beast;
    this.ally = beast && equippedBeastStats(save, beast.species, beast.level);
    this.hp = economy
      ? Math.min(save.chenxi.hp ?? this.hero.hp, this.hero.hp)
      : (save.chenxi.hp ?? this.hero.hp);
    this.enemyHp = this.enemy.hp;
    if (save.chenxi.job === "特勤警察")
      this.heal(this.hero.hp * tuning.policeRecovery);
    if (save.chenxi.job === "心理師")
      this.setModifier("心理師", "weaken", tuning.psychologistWeaken, Infinity);
    if (this.hp === 0) this.outcome = "loss";
  }

  canUseItem(id: BattleItem) {
    return (
      isBattleItem(id) &&
      !this.automatic &&
      (this.items?.[id] ?? 0) > 0 &&
      this.hp < this.hero.hp
    );
  }

  get canSpecial() {
    return this.uses < tuning.specialUses;
  }

  // Store the resolved HP for this log entry. Later effects of the same
  // action (such as drain) update the same snapshot.
  private recordHealth(index = this.log.length - 1) {
    if (!this.automatic && index >= 0)
      this.healthLog.set(index, { hp: this.hp, enemyHp: this.enemyHp });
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
  ) {
    if (!this.enemyHp) return 0;
    const relation = matchup(element, this.enemy.element);
    const defense =
      this.enemy.defense * (1 - Math.min(tuning.maxBreak, this.sum("break")));
    let factor = 1;
    if (hero) {
      factor = this.attackMultiplier;
      if (this.critical && !fixedCritical) {
        factor *= 1.5;
        this.critical = false;
      }
    }
    const dealt = Math.min(
      this.enemyHp,
      damage(attack, power, defense, this.random, relation, factor),
    );
    this.enemyHp -= dealt;
    this.log.push(`${label} −${dealt}${this.effectiveness(relation)}`);
    this.recordHealth();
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
      `${ally.name}・${ally.skill.name}`,
      ally.attack,
      ally.skill.powers[beastRank(beast.level)],
      ally.element,
      false,
    );
  }

  private useSpecial(charged: boolean) {
    const before = this.hp / this.hero.hp;
    const {
      name,
      description,
      power,
      lowHpPower,
      hits = 1,
      fixedCritical,
      effects,
    } = this.special;
    if (!charged) {
      this.uses++;
      this.hp = Math.max(
        1,
        this.hp - Math.ceil(this.hero.hp * tuning.specialCost),
      );
      this.hurt = true;
    }
    const strength = lowHpPower && before < 0.5 ? lowHpPower : power;
    this.log.push(`${name}・${description}`);
    let dealt = 0;
    for (let hit = 0; hit < hits && this.enemyHp; hit++)
      dealt += this.strike(
        name,
        this.hero.attack,
        strength / hits,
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

  private useCard(id: CardId) {
    this.log.push(battleCards[id].name);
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
        this.strike("連擊", this.hero.attack, 1);
        this.strike("連擊", this.hero.attack, 1);
        break;
      case "resonance":
        this.assist();
        break;
      case "seal":
        this.seal = true;
        break;
      case "charge":
        this.useSpecial(true);
        break;
      case "scan":
        this.setModifier(id, "break", 0.5, 3);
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
    const { enemy } = this;
    let power = 1;
    let label = "普通攻擊";
    if (enemy.species) {
      const beast = beastStats(enemy.species, enemy.level);
      const move =
        !sealed && this.enemyActions % 2 === 0 ? beast.skill : beast.basic;
      power = move.powers[beastRank(enemy.level)];
      label = move.name;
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
    const reflected = Math.min(
      this.enemyHp,
      Math.round(received * this.sum("reflect")),
    );
    if (reflected) {
      this.enemyHp -= reflected;
      this.log.push(`反彈 −${reflected}`);
      this.recordHealth();
    }
  }

  play(action: BattleAction) {
    if (this.outcome || (action.kind === "special" && !this.canSpecial))
      return false;
    if (action.kind === "item" && !this.canUseItem(action.id)) return false;
    const indices = action.kind === "cards" ? action.indices : [];
    const cards = indices.map((index) => this.hand[index]).filter(isCardId);
    if (
      action.kind === "cards" &&
      (!cards.length ||
        cards.length > 2 ||
        cards.length !== indices.length ||
        new Set(indices).size !== indices.length ||
        cards.includes("swap") ||
        (cards.includes("escape") && cards.length > 1))
    )
      return false;
    this.chain = undefined;
    this.round++;
    if (cards.includes("escape")) {
      this.hand.splice(indices[0], 1);
      this.outcome = "escape";
      return true;
    }
    const prioritySpecial =
      (action.kind === "special" || cards.includes("charge")) &&
      this.special.effects.some(({ kind }) => kind === "priority");
    const enemySpeed = this.enemy.speed * (1 - Math.min(1, this.sum("slow")));
    const first =
      action.kind === "item" ||
      this.priority ||
      cards.includes("initiative") ||
      prioritySpecial ||
      this.sum("priority") > 0 ||
      this.hero.speed >= enemySpeed;
    if (!first) this.opponent();
    if (this.hp && this.enemyHp) {
      if (action.kind === "cards") {
        [...indices]
          .sort((a, b) => b - a)
          .forEach((index) => this.hand.splice(index, 1));
        for (const id of cards.filter((id) => !damagingCards.has(id)))
          this.useCard(id);
        for (const id of cards.filter((id) => damagingCards.has(id)))
          this.useCard(id);
        const element = battleCards[cards[0]].element;
        if (cards.length === 2 && element === battleCards[cards[1]].element) {
          this.chain = element;
          this.chained = true;
          this.log.push(`靈能連鎖・${element}`);
          this.strike(
            `靈能連鎖・${element}`,
            this.hero.attack,
            tuning.chainPower,
            element,
          );
        }
      } else if (action.kind === "item") {
        this.items![action.id]--;
        this.log.push(`使用${shopItems[action.id].name}`);
        this.heal(this.hero.hp * shopItems[action.id].heal);
      } else if (action.kind === "special") this.useSpecial(false);
      else this.strike("普通攻擊", this.hero.attack, 1);
      if (this.round === 1 && action.kind !== "item") this.assist();
    }
    if (first && this.hp && this.enemyHp) this.opponent();
    if (!this.hp) this.outcome = "loss";
    else if (!this.enemyHp) this.outcome = "win";
    return true;
  }

  auto() {
    this.automatic = true;
    while (!this.outcome) this.play({ kind: "attack" });
  }
}

export function gainBeastXp(beast: ActiveBeast, amount: number): ActiveBeast {
  let { level, xp } = beast;
  xp += amount;
  while (level < tuning.maxBeastLevel && xp >= tuning.xpPerLevel * level) {
    xp -= tuning.xpPerLevel * level;
    level++;
  }
  return { ...beast, level, xp: level === tuning.maxBeastLevel ? 0 : xp };
}

export function settleBattle(battle: Battle, random = Math.random) {
  const { save, enemy, outcome, automatic } = battle;
  if (!outcome) throw new Error("戰鬥尚未結束");
  const chenxi = {
    ...save.chenxi,
    hp: battle.hp,
    hand: [...battle.hand],
    battles: { ...save.chenxi.battles },
  };
  if (battle.items)
    chenxi.economy = { ...chenxi.economy, items: { ...battle.items } };
  let cash = 0;
  let xp = 0;
  let drop: CardId | undefined;
  let penalty = 0;
  const bonus =
    outcome !== "escape" && chenxi.job === "業務"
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
        (chenxi.job === "攝影師" ? tuning.photoXp : 1),
    );
    if (chenxi.beast) chenxi.beast = gainBeastXp(chenxi.beast, xp);
    chenxi.battles.wins++;
    if (thug) {
      chenxi.battles.thugWins++;
      chenxi.weaknesses = Math.min(3, chenxi.weaknesses + 1);
    }
    if (!automatic && (battle.chained || !battle.hurt))
      chenxi.battles.styleWins++;
    if (!automatic && random() < tuning.cardDrop) {
      drop = drawBattleCard(random);
      chenxi.hand.push(drop);
    }
  } else if (outcome === "loss") {
    chenxi.battles.losses++;
    chenxi.hp = Math.ceil(battle.hero.hp * tuning.defeatHp);
    if (chenxi.job !== "社工")
      penalty = Math.floor(save.cash * tuning.defeatCash);
  }
  return {
    save: {
      ...save,
      cash: Math.max(0, save.cash + cash + bonus - penalty),
      chenxi,
    },
    cash,
    xp,
    drop,
    penalty,
    bonus,
    upgraded:
      chenxi.beast && chenxi.beast.level !== save.chenxi.beast?.level
        ? chenxi.beast
        : null,
  };
}
