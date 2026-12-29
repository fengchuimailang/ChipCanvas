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
  const cpu = page.locator('[data-component-id="cpu"]');
  await expect(cpu.locator("[data-icon=hbm]")).toBeVisible();
  await page.getByLabel("主题", { exact: true }).selectOption("jade");
  await expect(cpu.locator("rect")).toHaveCSS("fill", "rgb(207, 245, 230)");
  await page.getByLabel("显示模式").selectOption("icon");
  await expect(cpu.locator("text")).toHaveCount(0);
  await page.getByText("恢复外观").click();
  await expect(cpu.locator("[data-icon=cpu]")).toBeVisible();
  expect(errors).toEqual([]);
});
