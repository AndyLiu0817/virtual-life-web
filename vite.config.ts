import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    rollupOptions: {
      output: {
        assetFileNames({ originalFileNames }) {
          const job = originalFileNames
            .map((name) => /^art\/jobs\/([^/]+)\//.exec(name))
            .find(Boolean);
          return job
            ? `art/jobs/${job[1]}/[name]-[hash][extname]`
            : "assets/[name]-[hash][extname]";
        },
      },
    },
  },
  plugins: [
    {
      name: "chenxi-tile-urls",
      apply: "build",
      enforce: "pre",
      async load(id) {
        if (!/\/src\/board-art\/chenxi\/[^/]+-clay\.webp\?url$/.test(id))
          return;
        // A distinct output path keeps the byte-identical city and school tiles separate.
        const path = id.slice(0, -"?url".length);
        this.addWatchFile(path);
        const source = await readFile(path);
        const hash = createHash("sha256")
          .update(source)
          .digest("hex")
          .slice(0, 12);
        const reference = this.emitFile({
          type: "asset",
          fileName: `assets/chenxi/${basename(path, ".webp")}-${hash}.webp`,
          source,
        });
        return `export default import.meta.ROLLUP_FILE_URL_${reference};`;
      },
    },
  ],
});
