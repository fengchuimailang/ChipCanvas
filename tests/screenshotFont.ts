import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const font = readFileSync(
  require.resolve(
    "@fontsource-variable/noto-sans/files/noto-sans-latin-wght-normal.woff2",
  ),
).toString("base64");

// Keep SVG text metrics consistent across developer machines and CI runners.
export async function useScreenshotFont(page: Page) {
  await page.addStyleTag({
    content: `
      @font-face { font-family: TestSans; src: url(data:font/woff2;base64,${font}); font-weight: 100 900 }
      .chipcanvas__svg text, .cc-document__paper svg text { font-family: TestSans !important }
    `,
  });
  await page.evaluate(() => document.fonts.load("12px TestSans"));
}
