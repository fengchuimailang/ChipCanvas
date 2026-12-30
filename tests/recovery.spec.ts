import {projectFile} from "./project";
import { test, expect } from "@playwright/test";

test("project validation preserves the working document and its undo stack", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#/editor");
  await page.locator('[data-component-id="cpu"]').click();
  const label = page.getByLabel("组件标签");
  await label.fill("Original");
  const base = {
    title: "Invalid",
    components: [{ id: "one", label: "One", layer: 0 }],
    connections: [],
  };
  for (const project of [
    { diagram: { ...base, components: [null] } },
    {
      diagram: {
        ...base,
        components: [...base.components, ...base.components],
      },
    },
    {
      diagram: {
        ...base,
        connections: [{ id: "broken", source: "one", target: "missing" }],
      },
    },
    {
      diagram: base,
      view: {
        id: "v",
        kind: "architecture",
        placements: { one: { x: null, y: 0 } },
      },
    },
  ]) {
    await page
      .locator('.chipcanvas-editor input[type="file"]')
      .setInputFiles({
        name: "invalid.json",
        mimeType: "application/json",
        buffer: Buffer.from(projectFile(project)),
      });
    await expect(page.getByText(/项目文件格式无效/)).toBeVisible();
    await expect(label).toHaveValue("Original");
  }
  await page.evaluate(() =>
    localStorage.setItem(
      "chipcanvas:v2:workspace:demo",
      '{"diagram":{"components":[null],"connections":[]}}',
    ),
  );
  await page.getByText("恢复本地", { exact: true }).click();
  await expect(page.getByText(/本地项目格式无效/)).toBeVisible();
  await expect(label).toHaveValue("Original");
  await page.locator(".chipcanvas-editor__toolbar").getByText("撤销").click();
  await expect(label).toHaveValue("CPU Core");
  expect(errors).toEqual([]);
});

test("autosaved edits survive navigation and reload independently of manual saves", async ({
  page,
}) => {
  await page.goto("/#/editor");
  const cpu = page.locator('[data-component-id="cpu"]');
  const label = page.getByLabel("组件标签");
  await cpu.click();
  await label.fill("Checkpoint");
  await page.getByText("保存本地", { exact: true }).click();
  await label.fill("In progress");
  await expect(page.getByText("草稿已自动保存")).toBeVisible();
  await page.getByRole("link", { name: "PPA 分析", exact: true }).click();
  await page.getByRole("link", { name: "编辑器", exact: true }).click();
  await cpu.click();
  await expect(label).toHaveValue("In progress");
  await page.reload();
  await cpu.click();
  await expect(label).toHaveValue("In progress");
  await page.getByText("恢复本地", { exact: true }).click();
  await expect(label).toHaveValue("Checkpoint");
  await page.reload();
  await cpu.click();
  await expect(label).toHaveValue("Checkpoint");
});

test("unavailable browser storage warns and keeps a session copy", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error("Quota exceeded");
    };
  });
  await page.goto("/#/editor");
  const cpu = page.locator('[data-component-id="cpu"]');
  await cpu.click();
  await page.getByLabel("组件标签").fill("Only in memory");
  await expect(page.getByText(/未保存 · 本地存储不可用/)).toBeVisible();
  await page.getByRole("link", { name: "PPA 分析", exact: true }).click();
  await page.getByRole("link", { name: "编辑器", exact: true }).click();
  await cpu.click();
  await expect(page.getByLabel("组件标签")).toHaveValue("Only in memory");
});

test("module differences are visible in both PPA views", async ({ page }) => {
  await page.goto("/#/ppa");
  const row = {
    design: "SOC",
    process: "28",
    pvt: "TT",
    stage: "route",
    workload: "core",
    targetMHz: 1000,
    version: "A",
    module: "CPU",
    dynamicMw: 8,
    leakageMw: 2,
    areaMm2: 0.1,
    fmaxMHz: 1000,
  };
  await page
    .getByLabel("导入 PPA 数据")
    .setInputFiles({
      name: "mixed.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify([
          row,
          { ...row, module: "RAM" },
          { ...row, version: "B" },
        ]),
      ),
    });
  await expect(page.getByRole("alert")).toContainText("模块统计范围可能不一致");
  await page.getByRole("link", { name: "设计空间" }).click();
  await page.getByText("查看模块差异").click();
  await expect(page.getByRole("alert")).toContainText("缺少 RAM");
  await page.getByText("恢复示例").click();
  await expect(page.getByRole("alert")).toHaveCount(0);
});
