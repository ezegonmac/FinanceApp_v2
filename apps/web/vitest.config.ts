import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    include: ["**/*.test.ts"],
    exclude: ["node_modules/**", ".next/**"],
  },
  resolve: {
    alias: [
      // "@/x" must resolve to "<apps/web>/x" (a plain "@/" key drops the separator).
      { find: /^@\//, replacement: path.resolve(__dirname, "./") + "/" },
      { find: "@repo/utils", replacement: path.resolve(__dirname, "../../packages/utils/src/index.ts") },
      { find: "@repo/db", replacement: path.resolve(__dirname, "../../packages/db/src/index.ts") },
    ],
  },
});
