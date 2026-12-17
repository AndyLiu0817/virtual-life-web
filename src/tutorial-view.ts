import { schoolTutorial } from "./data/tutorial";
import "./tutorial-view.css";

export type SchoolHint = keyof typeof schoolTutorial;

export function schoolHints(
  board: HTMLElement,
  acknowledge: (flag: SchoolHint | "skipped") => void,
) {
  let active: SchoolHint | undefined;
  let card: HTMLElement | undefined;
  let observer: ResizeObserver | undefined;
  let described: HTMLElement | undefined;

  function hide() {
    observer?.disconnect();
    observer = undefined;
    described?.removeAttribute("aria-describedby");
    described = undefined;
    card?.remove();
    card = undefined;
    active = undefined;
  }

  function finish(flag: SchoolHint | "skipped") {
    hide();
    acknowledge(flag);
  }

  board.addEventListener("keydown", (event) => {
    if (
      event.key !== "Escape" ||
      event.defaultPrevented ||
      !active ||
      board.querySelector("#hud-menu:not([hidden])")
    )
      return;
    event.preventDefault();
    const previous = active;
    const target = board.querySelector<HTMLElement>(
      previous === "fork" ? ".board-routes button" : "#roll",
    );
    finish(previous);
    target?.focus({ preventScroll: true });
  });

  return {
    hide,
    accept(flag: SchoolHint) {
      if (active === flag) finish(flag);
    },
    show(flag: SchoolHint, anchors: HTMLElement[], focusTarget: HTMLElement) {
      hide();
      active = flag;
      const panel = document.createElement("section");
      card = panel;
      panel.className = "school-tutorial";
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-labelledby", "tutorial-heading");
      panel.setAttribute("aria-describedby", "tutorial-detail");
      panel.innerHTML = `<h2 id="tutorial-heading"></h2><p id="tutorial-detail"></p>
        <div class="school-tutorial-actions">
          <button type="button" class="action">知道了</button>
          <button type="button" class="action school-tutorial-skip">全部跳過</button>
        </div>`;
      const { title, detail } = schoolTutorial[flag];
      panel.querySelector("h2")!.textContent = title;
      panel.querySelector("p")!.textContent = detail;
      const [confirm, skip] = panel.querySelectorAll("button");
      confirm.onclick = () => {
        finish(flag);
        focusTarget.focus({ preventScroll: true });
      };
      skip.onclick = () => {
        finish("skipped");
        focusTarget.focus({ preventScroll: true });
      };
      // Keep fixed positioning outside the transformed board camera.
      board.append(panel);
      described = focusTarget;
      focusTarget.setAttribute("aria-describedby", "tutorial-detail");

      function position() {
        if (!panel.isConnected) {
          hide();
          return;
        }
        const margin = 12;
        const gap = 8;
        const boxes = anchors.map((anchor) => anchor.getBoundingClientRect());
        const left = Math.min(...boxes.map((box) => box.left));
        const right = Math.max(...boxes.map((box) => box.right));
        const top = Math.min(...boxes.map((box) => box.top));
        const bottom = Math.max(...boxes.map((box) => box.bottom));
        const { offsetWidth: width, offsetHeight: height } = panel;
        const x = Math.max(
          margin,
          Math.min((left + right - width) / 2, innerWidth - width - margin),
        );
        const above = top - height - gap;
        const below = bottom + gap;
        const y =
          above >= margin
            ? above
            : below + height <= innerHeight - margin
              ? below
              : Math.max(
                  margin,
                  Math.min(above, innerHeight - height - margin),
                );
        panel.style.left = `${x}px`;
        panel.style.top = `${y}px`;
      }
      observer = new ResizeObserver(position);
      for (const element of [board, panel, ...anchors])
        observer.observe(element);
      position();
    },
  };
}
