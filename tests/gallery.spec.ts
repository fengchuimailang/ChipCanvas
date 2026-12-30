import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const font = readFileSync(
  require.resolve(
    "@fontsource-variable/noto-sans/files/noto-sans-latin-wght-normal.woff2",
  ),
).toString("base64");
const ids = [
  "spi-functional",
  "spi-modes",
  "i2c-transfer",
  "gpio-mux",
  "clock-path",
  "lin-frame",
  "mcu-power",
  "irq-router",
  "controller-fsm",
  "dma-transfer",
  "memory-test",
  "pinout-8",
  "qfp-16",
  "tps62840",
  "picosoc",
  "soc",
  "tms570",
  "clock-tree",
  "power-tree",
  "memory-map",
  "register-map",
  "register-fields",
  "bga-64",
  "floorplan",
  "timing-spi",
  "fsm-uart",
  "stack-3d",
  "rtl",
  "half-adder",
  "pipeline",
  "noc-mesh",
  "noc-ring",
  "noc-crossbar",
  "axi",
  "systolic",
  "wafer",
  "thermal",
  "power-density",
  "congestion",
  "chiplet",
  "package-section",
  "bonding",
];

for (const id of ids) {
  test("Gallery " + id, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    // Fit the full portrait example below the sticky site header.
    if (id === "tms570")
      await page.setViewportSize({ width: 1280, height: 2100 });
    await page.goto("/#/gallery/" + id);
    await page.mouse.move(0, 0);
    await expect(page).toHaveURL(new RegExp("#/gallery/" + id + "$"));
    const svg = page.locator(".gallery--detail .chipcanvas__svg");
    // Stable SVG text metrics on developer machines and CI runners.
    await page.addStyleTag({
      content: `
    @font-face { font-family: TestSans; src:url(data:font/woff2;base64,${font});font-weight:100 900 }
    .chipcanvas__svg text {font-family:TestSans!important}
  `,
    });
    await page.evaluate(() => document.fonts.ready);
    if (id === "picosoc") {
      const flash = svg.locator("[data-component-id=flash]");
      const group = (await flash.locator(".chipcanvas__group").boundingBox())!;
      const label = (await flash
        .locator(".chipcanvas__component-label")
        .boundingBox())!;
      expect(label.y).toBeGreaterThan(group.y + group.height);
      expect(label.width).toBeLessThan(
        (await flash.locator("rect").boundingBox())!.width,
      );
    }
    if (id === "tps62840") {
      for (const [net, y] of [
        ["a-vin", 190],
        ["b-gnd", 230],
        ["en", 270],
      ]) {
        await expect(
          svg.locator(`[data-net-id="${net}"] path`).last(),
        ).toHaveAttribute("d", new RegExp("L 355 " + y + "$"));
      }
    }
    // Layout changes can leave the pointer over the scrolled canvas.
    await page.mouse.move(0, 0);
    await expect(svg).toHaveScreenshot(id + ".png");
    expect(errors).toEqual([]);
  });
}
