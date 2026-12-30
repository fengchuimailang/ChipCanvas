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
  await page.getByRole("link", { name: /接入指南/ }).click();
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

test("mobile navigation exposes every route and closes with Escape", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "展开导航" });
  await expect(page.getByRole("navigation")).toBeHidden();
  await toggle.click();
  await expect(page.getByRole("navigation").getByRole("link")).toHaveCount(7);
  const mcp = page
    .getByRole("navigation")
    .getByRole("link", { name: "MCP", exact: true });
  await expect(mcp).toBeVisible();
  for (const link of await page
    .getByRole("navigation")
    .getByRole("link")
    .all()) {
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await expect(page.getByRole("navigation")).toBeHidden();
  await toggle.click();
  await mcp.click();
  await expect(
    page.getByRole("heading", { name: "接入 ChipCanvas MCP" }),
  ).toBeVisible();
  await expect(page.getByRole("navigation")).toBeHidden();
  await toggle.click();
  await expect(mcp).toHaveAttribute("aria-current", "page");
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360);
});

test("clipboard denial leaves both prompts and configuration accessible", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw new Error("Permission denied");
        },
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "复制给 Agent" }).click();
  await expect(page.getByLabel("请手动复制完整指令")).toHaveValue(
    /chipcanvas_open_editor/,
  );
  await page.getByRole("link", { name: /接入指南/ }).click();
  await page.locator(".code-block button").click();
  await expect(page.getByRole("status")).toContainText("手动复制");
  await expect(page.locator(".code-block pre")).toContainText("mcpServers");
  expect(errors).toEqual([]);
});

test("keyboard users can skip the navigation", async ({ page }) => {
  await page.goto("/#/mcp");
  await expect(page.getByRole("link", { name: "跳到主要内容" })).toBeAttached();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "跳到主要内容" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await expect(
    page.getByRole("heading", { name: "接入 ChipCanvas MCP" }),
  ).toBeVisible();
});

for (const width of [360, 768, 1024]) {
  test(`API tables stay within the page at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/#/api");
    await expect(page.getByRole("heading", { name: "API 参考" })).toBeVisible();
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await expect(page.locator(".doc__table-scroll")).toHaveCount(5);
    if (width === 360) {
      const frame = page.locator(".doc__table-scroll").first();
      expect(
        await frame.evaluate((el) => el.scrollWidth > el.clientWidth),
      ).toBe(true);
      await frame.focus();
      await expect(frame).toBeFocused();
    }
  });
}
