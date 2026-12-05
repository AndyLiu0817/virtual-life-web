import { chenxiMoney } from "../../data/chenxi-story";
import { playLoveTile } from "../../love-view";
import type { ChenxiTileHandler } from "../registry";

export default {
  kind: "love",
  async play({ app, getSave, commit, prompt }) {
    const dialog = app.querySelector<HTMLDialogElement>(".love-dialog")!;
    const save = await playLoveTile(dialog, getSave(), {
      app,
      commit,
      prompt,
      money: chenxiMoney,
    });
    if (save !== getSave()) commit(save);
  },
} satisfies ChenxiTileHandler;
