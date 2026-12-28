import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  workers: 2,
  use: {
    baseURL: "http://127.0.0.1:4181",
    viewport: { width: 1280, height: 900 },
    // Keep rasterization independent of the runner CPU instruction set.
    launchOptions: {
      args: ["--disable-skia-runtime-opts"],
    },
  },
  expect: { toHaveScreenshot: { maxDiffPixels: 30 } },
  snapshotPathTemplate: "{testDir}/screenshots/{arg}{ext}",
  webServer: [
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
