import { storyLanding } from "../../game/chenxi-story";
import type { ChenxiTileHandler } from "../registry";
import { playScript } from "../script-player";

export default {
  kind: "story",
  async play({ app, getSave, commit, prompt }) {
    const outcome = storyLanding(getSave());
    if (outcome.notice) {
      await prompt(outcome.notice);
      return;
    }
    for (const scene of outcome.scenes)
      await playScript(app, scene, outcome.vars);
    commit(outcome.save);
  },
} satisfies ChenxiTileHandler;
