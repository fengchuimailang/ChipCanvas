import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/#/ppa/explore");
  await expect(
    page.getByRole("region", { name: "设计空间探索" }),
  ).toBeVisible();
});

test("switches projections and distinguishes 2D from three-objective efficiency", async ({
  page,
}) => {
  const chart = page.getByRole("group", { name: "Pareto 散点图" });
  const line = chart.locator("polyline");
  await expect(chart.locator("[data-front=true]")).toHaveCount(5);
  await expect(line).toHaveCount(1);
  await chart.getByRole("button", { name: /^v1.1，/ }).click();
  await expect(page.getByLabel("查看方案")).toHaveValue("v1.1");
  await page.getByLabel("三指标联合判定").check();
  await expect(chart.locator("[data-front=true]")).toHaveCount(6);
  await expect(line).toHaveCount(0);
  await page.getByRole("button", { name: "面积 / 功耗" }).click();
  await expect(chart.locator("[data-front=true]")).toHaveCount(6);
  await page.getByLabel("三指标联合判定").uncheck();
  await expect(chart.locator("[data-front=true]")).toHaveCount(1);
  await page.getByLabel("只看前沿").check();
  await expect(chart.getByRole("button")).toHaveCount(1);
  await expect(page.getByLabel("查看方案")).toHaveValue("v1.0");
});

test("explores constraints, parameters and empty results without losing pinned runs", async ({
  page,
}) => {
  const results = page.getByRole("table", { name: "候选方案列表" });
  await page.getByRole("button", { name: /采用目标频率/ }).click();
  await expect(page.getByLabel("频率下限")).toHaveValue("1200");
  await expect(results.locator("tbody tr")).toHaveCount(3);
  await page.getByLabel("方案排序").selectOption("fmaxMHz");
  await expect(results.locator("tbody tr").first()).toContainText("v1.4");
  await page.getByLabel("面积上限").fill("0.88");
  await expect(results.locator("tbody tr")).toHaveCount(1);
  await expect(page.getByLabel("查看方案")).toHaveValue("v1.6");
  await page.getByLabel("功耗上限").fill("0");
  await expect(page.getByText("没有符合条件的方案")).toBeVisible();
  await expect(page.getByText("筛选外")).toHaveCount(3);
  await page.getByText("清除约束").click();
  await page.getByLabel("Pipeline").selectOption("4");
  await page.getByLabel("Cache").selectOption("16 KiB");
  await expect(results.locator("tbody tr")).toHaveCount(1);
  await expect(page.getByLabel("查看方案")).toHaveValue("v1.1");
  await expect(page.locator("[data-front=true]")).toHaveCount(1);
  await page.getByText("重置筛选").click();
  await expect(results.locator("tbody tr")).toHaveCount(7);
});

test("pins up to four options and recomputes against a chosen baseline", async ({
  page,
}) => {
  const table = page.getByRole("table", { name: "指标差异" });
  await page.getByRole("button", { name: /加入对比/ }).click();
  await expect(page.getByLabel("对比 v1.1")).toBeDisabled();
  await page.getByLabel("基准方案").selectOption("v1.6");
  const row = table.getByRole("row").filter({ hasText: "总功耗" });
  await expect(row).toContainText("+22.3%");
  await page.getByRole("button", { name: "差值" }).click();
  await expect(row).toContainText("+29");
  await page.getByRole("button", { name: "移除 v1.6" }).click();
  await expect(page.getByLabel("基准方案")).toHaveValue("v1.4");
  await page.getByLabel("对比 v1.1").check();
  await expect(table).toContainText("v1.1");
  await expect(table).toContainText("16 KiB");
});

test("imports custom parameters and supports legacy data without parameters", async ({
  page,
}) => {
  const upload = (csv: string) =>
    page
      .getByLabel("导入 PPA 数据")
      .setInputFiles({
        name: "custom.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(csv),
      });
  const header =
    "design,process,pvt,stage,workload,targetMHz,version,fmaxMHz,module,dynamicMw,leakageMw,areaMm2";
  const first = "Core,28,TT,test,ALU,100,A,100,CPU,0,0,0";
  const second = "Core,28,TT,test,ALU,100,B,130,CPU,1,2,0.5";
  await upload(
    [header + ",param.Unroll", first + ",1", second + ",2"].join("\n"),
  );
  await page.getByLabel("Unroll").selectOption("2");
  await expect(page.getByLabel("查看方案")).toHaveValue("B");
  await expect(page.getByRole("table", { name: "指标差异" })).toContainText(
    "—",
  );
  await page.getByRole("link", { name: "版本总览" }).click();
  await expect(page.getByRole("region", { name: "总功耗" })).toContainText(
    "3 mW",
  );
  await page.getByRole("link", { name: "设计空间" }).click();
  await upload([header, first].join("\n"));
  await expect(page.getByLabel("Unroll")).toHaveCount(0);
  await expect(page.getByLabel("查看方案")).toHaveValue("A");
  await expect(page.locator(".cc-dse")).not.toContainText(/NaN|Infinity/);
});

test("mobile tables scroll locally", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: "面积 / 频率" }).click();
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test("opens the selected revision in the dashboard and preserves the exploration", async ({
  page,
}) => {
  await page.getByLabel("功耗上限").fill("120");
  await page.getByLabel("查看方案").selectOption("v1.2");
  await page.getByRole("button", { name: /加入对比/ }).click();
  await page.getByRole("button", { name: "查看明细" }).click();
  await expect(page.getByLabel("设计版本")).toHaveValue("v1.2");
  await page.getByRole("link", { name: "设计空间" }).click();
  await expect(page.getByLabel("功耗上限")).toHaveValue("120");
  await expect(page.getByLabel("对比 v1.2")).toBeChecked();
});
