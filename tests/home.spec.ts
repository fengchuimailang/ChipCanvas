import { expect, test } from "@playwright/test";

test("landing page opens each featured visualization and returns to the start guide", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /SRAM/ }).click();
  await expect(page.getByText(/暂存程序运行时的数据/)).toBeVisible();
  await page.getByRole("link", { name: /晶圆分选/ }).click();
  await expect(page.locator(".gallery__header h2")).toContainText("晶圆分选图");
  await page.getByRole("link", { name: "ChipCanvas", exact: true }).click();
  await page.getByRole("link", { name: /SPI 读时序/ }).click();
  await expect(page.locator(".gallery__header h2")).toContainText("SPI Mode 0");
  await page.goBack();
  await page.getByRole("link", { name: /PPA 设计空间/ }).click();
  await expect(page.getByRole("region", { name: "Pareto 前沿" })).toBeVisible();
  await page.getByRole("navigation").first().getByText("快速开始").click();
  await expect(page.getByRole("heading", { name: "快速开始" })).toBeVisible();
});

test("home and editor stay within the phone screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: /SRAM/ })).toBeVisible();
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.getByRole("link", { name: /打开编辑器/ }).click();
  await expect(page.getByLabel("当前项目")).toBeVisible();
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test("copy the agent prompt and configure the same standalone MCP server", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          document.body.dataset.copied = text;
        },
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "复制给 Agent" }).click();
  const prompt = await page.locator("body").getAttribute("data-copied");
  expect(prompt).toContain("chipcanvas_open_editor");
  await page.getByText("接入指南 →").click();
  await expect(
    page.getByRole("heading", { name: "接入 ChipCanvas MCP" }),
  ).toBeVisible();
  await page.locator(".code-block button").click();
  const config = JSON.parse(
    (await page.locator("body").getAttribute("data-copied"))!,
  );
  const { command, args } = config.mcpServers.chipcanvas;
  expect(prompt).toContain([command, ...args].join(" "));
  expect(args[1]).toMatch(
    /releases\/download\/v([\d.]+)\/chipcanvas-mcp-standalone-\1\.tgz$/,
  );
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360);
});
