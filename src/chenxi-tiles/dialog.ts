import { openAudioDialog } from "../audio";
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

export type Choice = { label: string; disabled?: boolean };

export async function cityChoice(
  app: HTMLElement,
  title: string,
  detail: string,
  choices: Choice[],
  required = false,
  signal?: AbortSignal,
) {
  const { dialog, closed, open } = cityDialog(app, title, "chenxi-a-choice");
  dialog.innerHTML =
    '<form method="dialog"><h2></h2><p></p><div class="chenxi-a-buttons"></div></form>';
  dialog.querySelector("h2")!.textContent = title;
  dialog.querySelector("p")!.textContent = detail;
  const buttons = dialog.querySelector(".chenxi-a-buttons")!;
  choices.forEach(({ label, disabled }, index) => {
    const button = document.createElement("button");
    button.value = String(index);
    button.textContent = label;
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
