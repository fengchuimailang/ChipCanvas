import { test, expect } from "@playwright/test";

test("create, duplicate, rename and remove local projects without losing the first draft", async ({
  page,
}) => {
  await page.goto("/#/editor");
  const current = page.getByLabel("当前项目");
  const label = page.getByLabel("组件标签");
  await page.locator('[data-component-id="cpu"]').click();
  await label.fill("First draft");
  await page.getByRole("button", { name: /新建项目/ }).click();
  await page.getByLabel("项目名称").fill("New board");
  await page.getByRole("button", { name: "创建项目" }).click();
  await expect(page.locator("[data-component-id]")).toHaveCount(0);
  await page.getByRole("button", { name: "添加组件" }).click();
  await label.fill("Flash");
  await page.getByRole("button", { name: "复制", exact: true }).click();
  await page.getByRole("button", { name: "确定", exact: true }).click();
  await expect(current.locator("option:checked")).toHaveText("New board 副本");
  const block = page.locator('[data-component-id="block-1"]');
  await block.click();
  await expect(label).toHaveValue("Flash");
  await label.fill("Copied");
  await page.getByText("重命名", { exact: true }).click();
  await page.getByLabel("项目名称").fill("New board");
  await page.getByRole("button", { name: "确定" }).click();
  await expect(page.getByRole("alert")).toContainText("已存在");
  await page.getByLabel("项目名称").fill("Revision 2");
  await page.getByRole("button", { name: "确定" }).click();
  await page.reload();
  await expect(current.locator("option:checked")).toHaveText("Revision 2");
  await block.click();
  await expect(label).toHaveValue("Copied");
  await page.getByRole("button", { name: "删除", exact: true }).click();
  await page.getByRole("button", { name: "确认删除" }).click();
  await expect(current.locator("option")).toHaveCount(2);
  await block.click();
  await expect(label).toHaveValue("Flash");
  await current.selectOption({ label: "RV32 SoC" });
  await page.locator('[data-component-id="cpu"]').click();
  await expect(label).toHaveValue("First draft");
});

test("design templates and the mesh variant reopen with editable components", async ({
  page,
}) => {
  await page.goto("/#/editor");
  for (const name of ["RV32 SoC", "时钟树", "NoC 片上网络", "AXI 互连"]) {
    await page.getByRole("button", { name: /新建项目/ }).click();
    await page.getByLabel("项目名称").fill(name + " test");
    await page.getByRole("radio", { name: new RegExp(name) }).check();
    if (name === "NoC 片上网络")
      await page.getByLabel("模板变体").selectOption("noc-mesh");
    await page.getByRole("button", { name: "创建项目" }).click();
    if (name === "NoC 片上网络")
      await expect(page.locator("[data-component-id]")).toHaveCount(12);
    await expect(page.getByText("已打开本地项目")).toBeVisible();
    await expect(page.locator("[data-component-id]").first()).toBeVisible();
    await expect(page.locator(".chipcanvas__title")).toContainText(
      name + " test",
    );
  }
});
