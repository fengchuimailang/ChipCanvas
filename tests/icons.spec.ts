import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
test("pick an icon, switch theme and restore", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/#/icons");
  const buttons = page.locator(".cc-picker__grid button");
  await expect(buttons).toHaveCount(100);
  await page.getByLabel("图标分类").selectOption("Memory");
  await page.getByLabel("搜索图标").fill("hbm");
  await expect(buttons).toHaveCount(1);
  await buttons.click();
  const single = page.waitForEvent("download");
  await page.getByText("下载单个 SVG").click();
  const file = await single;
  expect(file.suggestedFilename()).toBe("hbm.svg");
  expect(await readFile(await file.path(), "utf8")).toContain(
    'viewBox="0 0 24 24"',
  );
  const cpu = page.locator('[data-component-id="cpu"]');
  await expect(cpu.locator("[data-icon=hbm]")).toBeVisible();
  await page.getByLabel("主题", { exact: true }).selectOption("jade");
  await expect(cpu.locator("rect")).toHaveCSS("fill", "rgb(207, 245, 230)");
  await page.getByLabel("显示模式").selectOption("icon");
  await expect(cpu.locator("text")).toHaveCount(0);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出 SVG" }).click();
  const svg = await readFile(await (await download).path(), "utf8");
  expect(svg).toContain('data-icon="hbm"');
  expect(svg).toContain("fill: rgb(207, 245, 230)");
  expect(svg).toContain("stroke: rgb(18, 56, 49)");
  await page.getByText("恢复外观").click();
  await expect(cpu.locator("[data-icon=cpu]")).toBeVisible();
  expect(errors).toEqual([]);
});
