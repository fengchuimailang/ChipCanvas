import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// The gallery baselines and font flags in the main suite are Chromium-specific.
export default defineConfig({
  ...base,
  testMatch:
    /\/(gallery-browser|mcu|studio|document|home|projects|legends|recovery|explore|ppa)\.spec\.ts$/,
  grepInvert: /Playground displays a printable/,
  use: { ...base.use, launchOptions: {} },
  projects: [
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
});
