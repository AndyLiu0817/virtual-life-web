import { expect, test } from "@playwright/test";
import { bossFixture } from "../boss-fixtures";

for (const boss of [false, true])
  for (const speed of [1, 2, 3]) {
    test(`${boss ? "魔王" : "平常"}戰 ${speed}× 同名牌逐張起手與扣血`, async ({
      page,
    }) => {
      await page.goto("/");
      await page.clock.install();
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      await page.evaluate(
        async ({ boss, speed, save }) => {
          localStorage.setItem(
            "virtual-life-web.battle",
            JSON.stringify({ speed, timer: false }),
          );
          const rules = boss
            ? "/src/game/boss-battle.ts"
            : "/src/game/battle.ts";
          const view = boss
            ? "/src/boss-battle-view.ts"
            : "/src/battle-view.ts";
          const { BossBattle, Battle, settleBattle } = await import(rules);
          const { playBossBattle, playBattle } = await import(view);
          const battle = boss
            ? new BossBattle(save, () => 0.5, 42)
            : new Battle(
                save,
                {
                  name: "對手",
                  hp: 500,
                  level: 1,
                  speed: 0,
                  attack: 1,
                  defense: 2,
                },
                () => 0.5,
              );
          battle.collection.splice(
            0,
            Infinity,
            "basic_fire",
            "basic_fire",
            "basic_thunder",
          );
          if (boss)
            void playBossBattle(
              document.body,
              battle,
              () => {},
              async () => {},
              () => {},
            );
          else
            void playBattle(document.body, battle, false, () =>
              settleBattle(battle),
            );
        },
        { boss, speed, save: bossFixture() },
      );
      const actor = page.locator(boss ? ".hunter-ally" : ".battle-hero");
      const hp = page.locator(
        boss ? ".hunter-enemy-hp progress" : ".battle-enemy progress",
      );
      const read = () => hp.evaluate((bar: HTMLProgressElement) => bar.value);
      let before = await read();
      for (let i = 0; i < 3; i++)
        await page
          .locator(
            boss
              ? `[data-hunter-card="${i}"]`
              : `[data-battle-action="card-${i}"]`,
          )
          .click();
      await page
        .locator(
          boss ? '[data-hunter-action="play"]' : '[data-battle-action="play"]',
        )
        .click();
      for (let i = 0; i < 3; i++) {
        await expect(actor).toHaveAttribute("data-pose", "charge");
        await expect(
          page.locator(boss ? ".hunter-log" : ".battle-cue"),
        ).toHaveText("一般攻擊");
        expect(await read()).toBe(before);
        await page.clock.runFor(Math.ceil(310 / speed));
        await expect(actor).toHaveAttribute("data-pose", "attack");
        await expect(
          page.locator(boss ? ".hunter-log" : ".battle-opponent .battle-hit"),
        ).toHaveText(/−\d+/);
        const after = await read();
        expect(after).toBeLessThan(before);
        before = after;
        await page.clock.runFor(Math.ceil(350 / speed));
      }
    });
  }
