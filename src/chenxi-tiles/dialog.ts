import { openAudioDialog } from "../audio";
import { removeFailedGearIcon } from "./gear-icon";
import "./tiles-a.css";

export const money = (amount: number) => `NT$${amount.toLocaleString("zh-TW")}`;

export function cityDialog(app: HTMLElement, title: string, className = "") {
  const dialog = document.createElement("dialog");
  dialog.className = `chenxi-a-dialog ${className}`.trim();
  dialog.setAttribute("aria-label", title);
  app.append(dialog);
  const closed = new Promise<void>((resolve) => {
    dialog.addEventListener(
      "close",
      () => {
        dialog.remove();
        resolve();
      },
      { once: true },
    );
  });
  return { dialog, closed, open: () => openAudioDialog(dialog) };
}

export type Choice = { label: string; disabled?: boolean; icon?: string };

export async function cityChoice(
  app: HTMLElement,
  title: string,
  detail: string,
  choices: Choice[],
  required = false,
  signal?: AbortSignal,
  className = "",
) {
  const { dialog, closed, open } = cityDialog(
    app,
    title,
    `chenxi-a-choice ${className}`,
  );
  dialog.innerHTML =
    '<form method="dialog"><h2></h2><p></p><div class="chenxi-a-buttons"></div></form>';
  dialog.querySelector("h2")!.textContent = title;
  dialog.querySelector("p")!.textContent = detail;
  const buttons = dialog.querySelector(".chenxi-a-buttons")!;
  buttons.addEventListener("error", removeFailedGearIcon, true);
  if (choices.some(({ icon }) => icon))
    dialog.classList.add("chenxi-a-choice-icons");
  choices.forEach(({ label, disabled, icon }, index) => {
    const button = document.createElement("button");
    button.value = String(index);
    if (icon) {
      button.classList.add("has-icon");
      button.innerHTML = icon;
      const text = document.createElement("span");
      text.className = "chenxi-choice-label";
      text.textContent = label;
      button.append(text);
    } else button.textContent = label;
    button.disabled = !!disabled;
    buttons.append(button);
  });
  if (required)
    dialog.addEventListener("cancel", (event) => event.preventDefault());
  const cancel = () => dialog.close();
  signal?.addEventListener("abort", cancel, { once: true });
  open();
  if (signal?.aborted) cancel();
  await closed;
  signal?.removeEventListener("abort", cancel);
  return dialog.returnValue === "" ? -1 : Number(dialog.returnValue);
}
