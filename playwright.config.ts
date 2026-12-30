import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  workers: 2,
  use: {
    baseURL: "http://127.0.0.1:4181",
    viewport: { width: 1280, height: 900 },
    // Avoid platform-specific font hinting in SVG screenshot comparisons.
    launchOptions: {
      args: ["--font-render-hinting=none", "--disable-lcd-text"],
    },
  },
  expect: { toHaveScreenshot: { maxDiffPixels: 30 } },
  snapshotPathTemplate: "{testDir}/screenshots/{arg}{ext}",
  webServer: [
    {
      command:
        "pnpm --filter @chipcanvas/studio dev --host 127.0.0.1 --port 4183 --strictPort",
      url: "http://127.0.0.1:4183",
    },
    {
      command:
        "pnpm --filter @chipcanvas/docs dev --host 127.0.0.1 --port 4181 --strictPort",
      url: "http://127.0.0.1:4181",
    },
    {
      command:
        "pnpm --filter @chipcanvas/playground dev --host 127.0.0.1 --port 4182 --strictPort",
      url: "http://127.0.0.1:4182",
    },
  ],
});
