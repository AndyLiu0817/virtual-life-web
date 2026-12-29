import {
  battlePause,
  nextBattleSpeed,
  playbackControls,
} from "./battle-playback";
import { openAudioDialog, playEffect, setDialogMusic } from "./audio";
import { actionFrames, type Pose } from "./battle-animation";
import { battleFx, playCenterSpecial, playElementHit } from "./battle-fx";
import { battleSpeed, battleTimerEnabled } from "./battle-settings";
import { bossArt } from "./boss-art";
import {
  hasHunterBodyPose,
  mountHunterBody,
  preloadHunterBody,
} from "./hunter-body-art";
import { battleCards } from "./data/battle-cards";
import { hunter } from "./data/boss-hunter";
import {
  bossCardCopy,
  bossCardRestrictions,
  bossTuning,
} from "./data/boss-tuning";
import { elementColors } from "./data/beasts";
import { cardFace, cardRim } from "./battle-card-face";
import { evaluateSelection } from "./game/battle-hand";
import type { BeastAction, BossBattle } from "./game/boss-battle";
import { bossLines } from "./data/boss-script";
import manifest from "../docs/battle-art/manifest.json";
import "./boss-battle.css";
import "./battle-motion.css";
import "./hunter-body-art.css";

const roundLimit = 36_000;
const skillCharge = 290;
const skillStrike = 270;
const skillRecovery = 90;
const mobile = "(orientation: portrait)";
const defeatHold = 900;

export const bossArenaArt = () =>
  bossArt(
    bossTuning.arena[matchMedia(mobile).matches ? "portrait" : "landscape"],
  );

function image(src: string | undefined, className: string) {
  return src ? `<img class="${className}" src="${src}" alt="">` : "";
}

const restrictionCopy = {
  escape: "魔王戰<wbr>不能逃跑",
  swap: '<span class="hunter-restriction-phrase">目前只有主力 1 隻，</span><wbr>不能換手',
} as const satisfies typeof bossCardRestrictions;

const specialArt = {
  lieleng: bossTuning.art.lieleng,
  zhangmu: bossTuning.art.zhangmu,
  xishu: bossTuning.art.xishu,
} as const;

const beastArtByName = new Map(
  manifest.beasts.map(({ name, file }) => [name, bossArt(file)]),
);

const hunterMotion = (path: string) => (pose: Pose) =>
  bossArt(`${path}_${pose}.webp`);

export async function playBossBattle(
  app: HTMLElement,
  battle: BossBattle,
  persist: () => void,
  transform: () => Promise<void>,
  clearBoss: () => void,
) {
  preloadHunterBody();
  const dialog = document.createElement("dialog");
  dialog.className = "hunter-battle";
  let speed = battleSpeed();
  dialog.dataset.battleSpeed = String(speed);
  let playback: AbortController | undefined;
  dialog.setAttribute("aria-label", "追獵者魔王戰");
  dialog.addEventListener("cancel", (event) => event.preventDefault());
  app.append(dialog);
  void battleFx.preload();
  const timerEnabled = battleTimerEnabled();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const orientation = matchMedia(mobile);
  const selected = new Set<number>();
  let remaining = roundLimit;
  let start: number | undefined;
  let timeout: number | undefined;
  let suspended = false;
  let impact: "ally" | "opponent" | "both" | undefined;
  let fx: ReturnType<typeof battleFx.begin> | undefined;
  function clearSkillFrames() {
    for (const actor of dialog.querySelectorAll<HTMLElement>(
      ".hunter-combatant",
    )) {
      delete actor.dataset.pose;
      delete actor.dataset.glow;
    }
    for (const frame of dialog.querySelectorAll("[data-skill-frame]"))
      frame.removeAttribute("data-skill-frame");
  }

  function showSkillFrame(actor: HTMLElement, pose: Pose) {
    actor.dataset.pose = pose;
    actor
      .querySelector(`[data-frame="${pose}"]`)
      ?.setAttribute("data-skill-frame", "");
  }

  function clearSkill() {
    fx?.clear();
    fx = undefined;
    clearSkillFrames();
  }

  let shownRound = battle.state.round;

  try {
    await new Promise<void>((resolve, reject) => {
      function pause() {
        if (start !== undefined)
          remaining = Math.max(0, remaining - (performance.now() - start));
        start = undefined;
        window.clearTimeout(timeout);
      }

      function timeLeft() {
        return Math.max(
          0,
          remaining - (start === undefined ? 0 : performance.now() - start),
        );
      }

      function updateTimer() {
        const seconds = Math.ceil(timeLeft() / 1000);
        const timer = dialog.querySelector(".battle-timer");
        if (timer) {
          timer.textContent = String(seconds).padStart(2, "0");
          timer.toggleAttribute("data-urgent", seconds <= 5);
        }
      }

      function syncTimer() {
        pause();
        if (
          !suspended &&
          !document.hidden &&
          !battle.outcome &&
          battle.needsAutomaticCards
        ) {
          queueMicrotask(() => {
            if (!dialog.open || suspended || !battle.needsAutomaticCards)
              return;
            void advance(() => {
              battle.submitCards([]);
              if (battle.state.pending) battle.act("basic");
            });
          });
          return;
        }
        if (
          !timerEnabled ||
          reduced.matches ||
          document.hidden ||
          suspended ||
          battle.outcome
        )
          return;
        start = performance.now();
        const tick = () => {
          updateTimer();
          const left = timeLeft();
          if (!left) {
            pause();
            void advance(() => {
              if (!battle.state.pending) {
                const choice = evaluateSelection(
                  battle.hand,
                  [...selected],
                  bossCardRestrictions,
                );
                battle.submitCards("cards" in choice ? [...selected] : []);
                selected.clear();
              }
              if (battle.state.pending) battle.act("basic");
            });
          } else
            timeout = window.setTimeout(
              tick,
              Math.ceil(left - (Math.ceil(left / 1000) - 1) * 1000),
            );
        };
        tick();
      }

      function render(focus?: string, active = battle.active) {
        clearSkill();
        battle.armCharge();
        const body = active === "body";
        const { cooldown, hp, round, pending } = battle.state;
        const { ally } = battle;
        const enemy = hunter[active];
        const revealed = battle.save.chenxi.weaknesses;
        const selection = evaluateSelection(
          battle.hand,
          [...selected],
          bossCardRestrictions,
        );
        const special = selection.kind === "special";
        const valid = "cards" in selection;
        dialog.dataset.hunterPhase = body ? "2" : "1";
        dialog.dataset.enemy = active;
        dialog.dataset.round = String(round);
        if (impact && (!body || battle.state.transformSeen))
          dialog.dataset.impact = impact;
        else delete dialog.dataset.impact;
        const enemyPortrait = body
          ? '<div class="hunter-body-silhouette" aria-hidden="true"></div>'
          : image(bossArt(specialArt[active]), "hunter-sprite");
        const allyPortrait =
          ally.species === "xishu"
            ? bossArt(specialArt.xishu)
            : beastArtByName.get(ally.name);
        const comments = body ? bossLines.secondLines : bossLines.firstLines;
        const remark =
          round % bossTuning.chatterEvery === 0
            ? comments[(round / bossTuning.chatterEvery - 1) % comments.length]
            : undefined;
        const log = remark
          ? [...battle.log.slice(-3), `${remark.who}：${remark.text}`]
          : battle.log.slice(-4);
        dialog.innerHTML = `
          <header class="hunter-header">
            <div class="hunter-heading"><h2>追獵者</h2><strong>${body ? "第二階段" : "第一階段"}</strong><span>第 ${round} 回合</span></div>
            <div class="hunter-meter hunter-enemy-hp"><progress aria-label="追獵者總血量" value="${battle.enemyHp}" max="${battle.enemyMax.body * 2}"></progress><span>${battle.enemyHp}／${battle.enemyMax.body * 2}</span></div>
            <div class="hunter-weaknesses"><strong>弱點（${revealed}／3）</strong>${bossTuning.weaknesses.map((name, index) => `<span data-revealed="${index < revealed}">${index < revealed ? `<b aria-hidden="true">${bossTuning.weakIcons[index]}</b>${name}` : "？"}</span>`).join("")}</div>
            ${
              battle.shieldActive
                ? `<p class="hunter-objective" data-objective="shield">階段目標・${battle.shieldRoundsLeft} 回合內擊破護盾 ${battle.state.shieldHp}／${battle.state.shieldMax}</p>`
                : battle.state.shieldFailed && !body
                  ? `<p class="hunter-objective" data-objective="shield-fail">護盾未破・敵方攻擊提升</p>`
                  : ""
            }
            ${
              battle.state.charge === "telegraph"
                ? `<p class="hunter-objective" data-objective="charge-telegraph">下回合追獵者將蓄力重擊，請準備封印卡打斷</p>`
                : battle.state.charge === "ready"
                  ? `<p class="hunter-objective" data-objective="charge-ready">蓄力中・本回合打出封印或麻痺可打斷</p>`
                  : ""
            }
          </header>
          <section class="hunter-arena" aria-label="戰鬥擂台">
            ${image(bossArenaArt(), "hunter-arena-art")}
            <div class="hunter-combatant hunter-opponent">
              <strong>${enemy.name}</strong><div class="hunter-pose">${enemyPortrait}${actionFrames(enemy.name, body ? undefined : hunterMotion(bossTuning.art[`${active}Motion`]))}</div>
            </div>
            <div class="hunter-combatant hunter-ally">
              <div class="hunter-pose">${image(allyPortrait, "hunter-sprite")}${actionFrames(ally.name, ally.species === "xishu" ? hunterMotion(bossTuning.art.xishuMotion) : undefined)}</div>
              <strong>${ally.name} Lv${battle.state.beast.level}</strong>
              <div class="hunter-meter"><progress aria-label="主力靈獸血量" value="${hp.ours}" max="${ally.hp}"></progress><span>${hp.ours}／${ally.hp}</span></div>
            </div>
            <ol class="hunter-log" aria-label="戰鬥記錄" aria-live="polite">${log.map((line) => `<li>${line}</li>`).join("")}</ol>
          </section>
          <section class="hunter-controls" aria-label="${pending ? "靈獸行動" : "主角出牌"}">
            <div class="hunter-controls-heading"><strong>${pending ? "靈獸行動" : "主角出牌"}</strong>
              ${timerEnabled ? '<span class="battle-timer" role="timer" aria-label="回合倒數"></span>' : ""}
              <span class="hunter-combination" role="status">${selection.kind === "chain" && !pending ? `靈能連鎖・${selection.element}` : special && !pending ? battle.special.description : selection.kind === "wild-alone" && !pending ? selection.reason : ""}</span>
              ${playbackControls(speed, !!playback)}
            </div>
            ${
              pending
                ? `
              <div class="hunter-actions">
                <button type="button" data-hunter-action="basic">普通技・${ally.basic.name}</button>
                <button type="button" data-hunter-action="skill" ${cooldown ? "disabled" : ""}>屬性技・${ally.skill.name}${cooldown ? "（冷卻中）" : ""}</button>
              </div>`
                : `
              <div class="hunter-hand" aria-label="手牌">${battle.hand
                .map(({ id }, index) => {
                  const card = battleCards[id];
                  const pressed = selected.has(index);
                  const preview = evaluateSelection(
                    battle.hand,
                    [...selected, index],
                    bossCardRestrictions,
                  );
                  const blocked = !pressed && preview.kind === "invalid";
                  const restriction = bossCardRestrictions[id];
                  const hint =
                    restriction ??
                    (blocked
                      ? preview.reason
                      : (bossCardCopy[id] ?? card.description));
                  return `<button class="battle-card-face map-card" data-category="戰鬥" data-grade="${card.grade}" type="button" data-hunter-card="${index}" data-card-id="${id}" data-element="${card.element}" aria-label="${card.name}・${card.element}・${card.grade}" aria-pressed="${pressed}" ${blocked ? 'aria-disabled="true"' : ""} title="${hint}" aria-description="${hint}" style="--card-rim:${cardRim[card.element]}">
                  ${cardFace(id, pressed, id === "escape" || id === "swap" ? `<small class="hunter-restriction">${restrictionCopy[id]}</small>` : undefined)}
                </button>`;
                })
                .join("")}</div>
              <div class="hunter-actions">
                <button type="button" data-hunter-action="play" ${valid ? "" : "disabled"}>${special ? `必殺・${battle.special.name}` : "出牌"}</button>
                <button type="button" data-hunter-action="pass">不出牌</button>
              </div>`
            }
          </section>`;
        for (const img of dialog.querySelectorAll("img"))
          img.onerror = () => img.remove();
        const silhouette = dialog.querySelector(".hunter-body-silhouette");
        if (silhouette) mountHunterBody(silhouette, battle.outcome === "win");
        updateTimer();
        if (focus) dialog.querySelector<HTMLElement>(focus)?.focus();
      }

      async function advance(change: () => void) {
        if (suspended) return;
        pause();
        suspended = true;
        try {
          const active = battle.active;
          const firstAttack = battle.attacks.length;
          const before = battle.enemyHp;
          change();
          const skills = battle.attacks.slice(firstAttack);
          const incoming = skills.some(({ side }) => side === "opponent");
          const outgoing = skills.some(({ side }) => side === "ally");
          impact =
            incoming && outgoing
              ? "both"
              : incoming
                ? "opponent"
                : outgoing
                  ? "ally"
                  : undefined;
          if (shownRound !== battle.state.round) {
            remaining = roundLimit;
            shownRound = battle.state.round;
          }
          persist();
          const focus = battle.state.pending
            ? '[data-hunter-action="basic"]'
            : "[data-hunter-card]";
          const transforming =
            battle.active === "body" && !battle.state.transformSeen;
          if (
            skills.length &&
            !(transforming && reduced.matches) &&
            (!battle.outcome || skills.some((s) => s.element))
          ) {
            impact = undefined;
            const motion = new AbortController();
            playback = motion;
            const wait = (ms: number) => battlePause(ms, speed, motion.signal);
            render(undefined, active);
            dialog.setAttribute("data-playing", "");
            const bar = dialog.querySelector<HTMLProgressElement>(
              ".hunter-enemy-hp progress",
            )!;
            const updateHp = (displayedHp: number) => {
              bar.value = displayedHp;
              bar.nextElementSibling!.textContent = `${displayedHp}／${bar.max}`;
            };
            updateHp(before);
            const log = dialog.querySelector<HTMLElement>(".hunter-log")!;
            log.replaceChildren();
            for (const { side, skill, element, hits } of skills) {
              if (motion.signal.aborted || !dialog.open) break;
              const caster = dialog.querySelector<HTMLElement>(
                `.hunter-${side}`,
              )!;
              const target = dialog.querySelector<HTMLElement>(
                side === "ally" ? ".hunter-opponent" : ".hunter-ally",
              )!;
              const special = skill === battle.special.name;
              if (special) {
                playEffect("turn");
                await playCenterSpecial(
                  dialog.querySelector(".hunter-arena")!,
                  battle,
                  speed,
                  motion.signal,
                );
                if (motion.signal.aborted || !dialog.open) break;
              }
              showSkillFrame(caster, "charge");
              if (element) {
                caster.style.setProperty("--element", elementColors[element]);
                caster.dataset.glow = "";
                log.textContent = skill;
              }
              const effect =
                special || element || skill === "一般攻擊"
                  ? undefined
                  : battleFx.begin({
                      skill,
                      side,
                      caster,
                      target,
                      level: side === "ally" ? battle.state.beast.level : 1,
                    });
              fx = effect;
              if (!special) await wait(skillCharge);
              if (motion.signal.aborted || fx !== effect || !dialog.open) break;
              clearSkillFrames();
              showSkillFrame(caster, "attack");
              showSkillFrame(target, "hit");
              effect?.strike();
              const hitLabel = special
                ? document.createElement("span")
                : undefined;
              if (hitLabel) {
                hitLabel.className = "battle-hit hunter-special-hit";
                target.append(hitLabel);
              }
              for (const hit of hits) {
                if (motion.signal.aborted) break;
                updateHp(hit.enemyHp);
                const text = `−${hit.damage}`;
                if (hitLabel) hitLabel.textContent = text;
                else log.textContent = `${skill} ${text}`;
                const hitFx = element
                  ? playElementHit(target, element)
                  : undefined;
                await wait(skillStrike / hits.length);
                hitFx?.stop();
              }
              hitLabel?.remove();
              log.replaceChildren();
              if (motion.signal.aborted || fx !== effect || !dialog.open) break;
              clearSkillFrames();
              await wait(skillRecovery);
              if (motion.signal.aborted || fx !== effect || !dialog.open) break;
              clearSkill();
            }
            clearSkill();
            playback = undefined;
            dialog.removeAttribute("data-playing");
            if (!dialog.open) return;
          }
          if (battle.outcome) {
            if (battle.outcome === "win") {
              clearBoss();
              if (battle.active === "body" && hasHunterBodyPose("defeat")) {
                impact = undefined;
                render();
                await new Promise<void>((done) =>
                  window.setTimeout(done, defeatHold),
                );
              }
            }
            resolve();
            return;
          }
          if (transforming) {
            render();
            setDialogMusic(dialog, bossTuning.audio.phase2);
            playEffect(bossTuning.audio.transform);
            await transform();
            impact = undefined;
            battle.state.transformSeen = true;
            persist();
          }
          render(focus);
        } catch (error) {
          reject(error);
          return;
        } finally {
          playback = undefined;
          dialog.removeAttribute("data-playing");
          suspended = false;
        }
        syncTimer();
      }

      const events = new AbortController();
      dialog.addEventListener(
        "close",
        () => {
          pause();
          playback?.abort();
          clearSkill();
          events.abort();
          resolve();
        },
        { once: true },
      );
      document.addEventListener("visibilitychange", syncTimer, {
        signal: events.signal,
      });
      reduced.addEventListener("change", syncTimer, { signal: events.signal });
      orientation.addEventListener(
        "change",
        () => (playback ? playback.abort() : render()),
        {
          signal: events.signal,
        },
      );
      dialog.addEventListener("click", (event) => {
        const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
          "button",
        );
        const control = button?.dataset.playback;
        if (playback) {
          if (
            control === "skip" ||
            (!button && (event.target as HTMLElement).closest(".hunter-arena"))
          )
            playback.abort();
          return;
        }
        if (control === "speed" && !suspended) {
          speed = nextBattleSpeed(dialog, speed);
          return;
        }
        if (
          !button ||
          suspended ||
          button.getAttribute("aria-disabled") === "true"
        )
          return;
        const { hunterCard, hunterAction } = button.dataset;
        if (hunterCard !== undefined) {
          const index = Number(hunterCard);
          if (selected.has(index)) selected.delete(index);
          else selected.add(index);
          impact = undefined;
          render(`[data-hunter-card="${index}"]`);
        } else if (hunterAction === "play" || hunterAction === "pass") {
          const indices = hunterAction === "play" ? [...selected] : [];
          void advance(() => {
            battle.submitCards(indices);
            selected.clear();
          });
        } else if (hunterAction)
          void advance(() => {
            battle.act(hunterAction as BeastAction);
          });
      });
      render();
      openAudioDialog(
        dialog,
        "dialog_open",
        battle.active === "body"
          ? bossTuning.audio.phase2
          : bossTuning.audio.phase1,
      );
      if (battle.active === "body" && !battle.state.transformSeen)
        void advance(() => {});
      else syncTimer();
    });
  } finally {
    clearSkill();
    dialog.close();
    dialog.remove();
  }
}
