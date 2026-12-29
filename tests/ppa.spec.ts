import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/#/ppa");
});

test("module details link the area and power panels", async ({ page }) => {
  await expect(page.getByRole("link", { name: "PPA 分析" })).toHaveClass(
    "active",
  );
  const tree = page.getByRole("region", { name: "面积树图" });
  const power = page.getByRole("region", { name: "功耗分解" });
  const tile = tree.getByRole("button", { name: /CPU Core/ });
  await expect(tile).toContainText("31.8%");
  await tile.click();
  await expect(power).toContainText("38 mW");
  await expect(power).toContainText("9 mW");
  await expect(tree).toContainText("0.28 mm²");
  await power.getByRole("button", { name: /SRAM/ }).press("Enter");
  await expect(tree.getByRole("button", { name: /SRAM/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await tree.getByText("查看全部").click();
  await expect(power).toContainText("102 mW");
});

test("selecting a point updates totals and deltas for the active revision", async ({
  page,
}) => {
  const trend = page.getByRole("region", { name: "版本趋势" });
  await trend.getByText("最高频率").click();
  await trend.getByRole("button", { name: "v1.3 1130 MHz" }).click();
  await expect(page.getByLabel("设计版本")).toHaveValue("v1.3");
  const metric = page.getByRole("region", { name: "最高频率" });
  await expect(metric).toContainText("1130 MHz");
  await expect(metric).toContainText("↓ 1.7%");
  await trend.getByText("总面积").click();
  await expect(
    trend.getByRole("button", { name: "v1.3 1.02 mm²" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("设计版本").selectOption("v1.0");
  await expect(metric).toContainText("首个版本");
});

for (const type of ["CSV", "JSON"]) {
  test(type + " sample downloads and round-trips locally", async ({ page }) => {
    await page.locator("summary").click();
    const download = page.waitForEvent("download");
    await page.getByText("下载 " + type).click();
    const file = await download;
    await page
      .getByLabel("导入 PPA 数据")
      .setInputFiles({
        name: file.suggestedFilename(),
        mimeType: "application/octet-stream",
        buffer: await readFile(await file.path()),
      });
    await expect(page.getByText(file.suggestedFilename())).toBeVisible();
    await expect(page.getByRole("region", { name: "总功耗" })).toContainText(
      "130 mW",
    );
    await page.getByText("恢复示例").click();
    await expect(page.getByText("演示数据", { exact: true })).toBeVisible();
  });
}

test("zero and one-version data remain usable after a failed import", async ({
  page,
}) => {
  const input = page.getByLabel("导入 PPA 数据");
  const row = {
    design: "Toy Chip",
    process: "28 nm",
    pvt: "TT",
    stage: "route",
    workload: "idle",
    targetMHz: 100,
    version: "a",
    module: "logic",
    fmaxMHz: 101,
    areaMm2: 0,
    dynamicMw: 0,
    leakageMw: 0,
  };
  const upload = (rows: unknown[]) =>
    input.setInputFiles({
      name: "results.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(rows)),
    });
  await upload([row]);
  await expect(page.getByText(/只有一个版本/)).toBeVisible();
  await expect(page.getByText(/总面积为零/)).toBeVisible();
  await upload([row, { ...row, pvt: "FF", version: "b" }]);
  await expect(page.getByRole("alert")).toContainText("pvt");
  await expect(page.getByText("Toy Chip")).toBeVisible();
  await expect(page.locator(".cc-ppa")).not.toContainText(/NaN|Infinity/);
});

test("narrow screens keep the selected revision in view", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.reload();
  const point = page.getByRole("button", { name: "v1.6 130 mW" });
  await page.locator(".cc-ppa__trend").scrollIntoViewIfNeeded();
  await expect(point).toBeInViewport();
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
