import type { Save } from "../game/saves";

export interface ChenxiTileContext {
  app: HTMLElement;
  tile: number;
  getSave(): Save;
  /** 寫入存檔並重畫 HUD；refresh 預設 true。 */
  update(save: Save, refresh?: boolean): void;
  /** 寫入存檔、重畫 HUD、並立刻存檔。 */
  commit(save: Save): void;
  /** 沿用晨曦市的提示窗，回傳按下的選項索引。 */
  prompt(
    title: string,
    detail?: string,
    choices?: string[],
    cancel?: "block" | "decline",
  ): Promise<number>;
  /** 鎖住／解鎖骰子與其他操作。 */
  lock(active: boolean): void;
  /** 金額格式，例如 NT$1,000。 */
  money(amount: number): string;
}

export interface ChenxiTileHandler {
  /** 對應 chenxiBoard.tiles[n].kind。 */
  kind: string;
  play(context: ChenxiTileContext): Promise<void>;
}

const modules = import.meta.glob<{ default: ChenxiTileHandler }>(
  "./handlers/*.ts",
  { eager: true },
);

export const chenxiTileHandlers = new Map<string, ChenxiTileHandler>(
  Object.values(modules).map(({ default: handler }) => [handler.kind, handler]),
);
