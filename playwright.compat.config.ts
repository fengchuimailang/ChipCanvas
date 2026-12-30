import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// The gallery baselines and font flags in the main suite are Chromium-specific.
export default defineConfig({
  ...base,
  testMatch: /\/(home|projects|legends|recovery|explore|ppa)\.spec\.ts$/,
  use: { ...base.use, launchOptions: {} },
  projects: [
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
});
