import { describe, expect, it } from "vitest";
import { partyTuning } from "../src/data/beast-party";
import { districts } from "../src/data/chenxi-board";
import { getParty, ownedBeasts } from "../src/game/beast-party";
import {
  captureGuardian,
  guardianChallengeDue,
  rollGuardian,
} from "../src/game/chenxi-guardians";
import { importSave, SAVE_VERSION } from "../src/game/saves";
import { testBeast, withParty } from "./beast-fixtures";
import { bossFixture } from "./boss-fixtures";

const guardian = { species: "qinglv", level: 3 } as const;

describe("街區守衛靈獸", () => {
  it("以版本 1 讀取舊存檔及其晨曦市起始快照", () => {
    const legacy = JSON.stringify(bossFixture(), (key, value) =>
      key === "clearedGuardians" ? undefined : value,
    );
    const save = importSave(legacy);
    expect(SAVE_VERSION).toBe(1);
    expect(save.chenxi.clearedGuardians).toEqual([]);
    expect(save.chenxiStart?.chenxi.clearedGuardians).toEqual([]);
  });

  it("依街區屬性從兩種一般靈獸等機率抽選", () => {
    const save = bossFixture();
    const expected = [
      ["晨光西町", "木", "qinglv", "dieyin"],
      ["書香街", "土", "zhiyuan", "yuanxin"],
      ["老港埕", "水", "mingzhu", "boleng"],
      ["星光夜市", "火", "shuoxin", "nixin"],
      ["天星商圈", "雷", "shanleng", "qingmang"],
    ];
    const seen = new Set<string>();
    for (const [name, element, first, second] of expected) {
      const district = districts.find((district) => district.name === name)!;
      for (const tile of district.tiles) {
        for (const [random, species] of [
          [0, first],
          [0.499, first],
          [0.5, second],
          [0.999, second],
        ] as const) {
          const result = rollGuardian(save, tile, () => random)!;
          expect(result).toMatchObject({ species, element });
          seen.add(result.species);
        }
      }
    }
    expect(seen).toEqual(new Set(partyTuning.wildSpecies));
    expect(rollGuardian(save, 8)).toBeNull();
  });

  it.each([
    [0, [1, 1, 1, 2, 3]],
    [7, [1, 2, 3, 4, 5]],
    [8, [1, 2, 3, 4, 5]],
    [25, [7, 8, 9, 10, 11]],
    [59, [18, 19, 20, 21, 22]],
    [87, [28, 29, 30, 30, 30]],
    [200, [30, 30, 30, 30, 30]],
  ] as const)("第 %i 回合依野生等級公式限制於 1 至 30", (turn, levels) => {
    const save = { ...bossFixture(), turn };
    expect(
      [0, 0.25, 0.5, 0.75, 0.999].map(
        (value) => rollGuardian(save, 1, () => value)?.level,
      ),
    ).toEqual(levels);
  });

  it("只在覺醒且有靈獸的玩家踩到無主、未清除的街區出現", () => {
    const save = bossFixture();
    expect(guardianChallengeDue(save, 1)).toBe(true);
    expect(guardianChallengeDue(save, 20)).toBe(false);
    save.chenxi.story.awakened = false;
    expect(guardianChallengeDue(save, 1)).toBe(false);
    save.chenxi.story.awakened = true;
    expect(guardianChallengeDue(withParty(save, []), 1)).toBe(false);
    save.chenxi.party = [];
    expect(guardianChallengeDue(save, 1)).toBe(true);
    for (const owner of ["player", "shadow", "rival"]) {
      save.chenxi.districts[1] = { owner, level: 1, invested: 20000 };
      expect(guardianChallengeDue(save, 1)).toBe(false);
    }
    delete save.chenxi.districts[1];
    save.chenxi.clearedGuardians = [1];
    expect(guardianChallengeDue(save, 1)).toBe(false);
    expect(guardianChallengeDue(save, 4)).toBe(true);
  });

  it.each([0, 1, 2, 3, 4, 5])(
    "勝利後成功收服並記錄清除，原隊伍 %i 隻",
    (size) => {
      const save = withParty(
        bossFixture(),
        Array.from({ length: size }, (_, i) =>
          testBeast("shuoxin", 8, 0, `b${i + 1}`),
        ),
      );
      const result = captureGuardian(save, 1, guardian, "win", () => 0.29)!;
      const joins = size > 0 && size < 5;
      expect(result.capture!.destination).toBe(joins ? "party" : "house");
      expect(result.capture!.beast).toMatchObject({ ...guardian, xp: 0 });
      expect(getParty(result.save.chenxi)).toHaveLength(size + Number(joins));
      expect(result.save.chenxi.economy.beastHouse).toEqual(
        joins ? [] : [result.capture!.beast],
      );
      expect(result.save.chenxi.clearedGuardians).toEqual([1]);
      expect(result.save.chenxi.districts[1]).toBeUndefined();
      expect(save.chenxi.clearedGuardians).toEqual([]);
      expect(captureGuardian(result.save, 1, guardian, "win")).toBeNull();
      expect(guardianChallengeDue(result.save, 1)).toBe(false);
    },
  );

  it.each(["loss", "escape", undefined] as const)(
    "敗北、撤退及未挑戰都不改動清除紀錄或靈獸（%s）",
    (outcome) => {
      const save = bossFixture();
      expect(captureGuardian(save, 1, guardian, outcome)).toBeNull();
      expect(save.chenxi.clearedGuardians).toEqual([]);
      expect(ownedBeasts(save)).toHaveLength(1);
      expect(guardianChallengeDue(save, 1)).toBe(true);
    },
  );
});
