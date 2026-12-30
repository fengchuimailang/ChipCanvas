import { test, expect } from "@playwright/test";

test("Gallery filters, paginates within results and keeps a separate editable copy", async ({
  page,
}) => {
  await page.goto("/#/gallery");
  const list = page.locator(".gallery__list a");
  await expect(list).toHaveCount(25);
  await expect(
    page.locator(".gallery__thumb .chipcanvas__svg").first(),
  ).toBeVisible();
  await page.getByRole("button", { name: /系统架构/ }).click();
  await page.getByLabel("搜索示例").fill("block diagram");
  await expect(list).toHaveCount(1);
  await expect(list.first()).toContainText("7 个模板");
  await list.first().click();
  await page.getByRole("link", { name: "下一个示例" }).click();
  await expect(page).toHaveURL(/gallery\/tms570$/);
  await page.getByRole("button", { name: "查看源码" }).click();
  await expect(page.locator("pre code")).toContainText("TMS570");
  await page.getByRole("link", { name: "在编辑器中打开" }).click();
  await page.getByRole("button", { name: "添加组件", exact: true }).click();
  await page.getByLabel("组件标签").fill("独立副本");
  await page.reload();
  await expect(
    page.locator("[data-component-id]").filter({ hasText: "独立副本" }),
  ).toHaveCount(1);
  await page.getByRole("link", { name: "返回示例" }).click();
  await expect(page.locator(".gallery--detail")).toBeVisible();
  await expect(page.getByText("独立副本")).toHaveCount(0);
  await page.getByRole("link", { name: "返回 Gallery" }).click();
  await page.getByLabel("搜索示例").fill("TMS570");
  await expect(list).toHaveCount(1);
  await list.first().click();
  await page.goBack();
  await expect(page.getByLabel("搜索示例")).toHaveValue("TMS570");
  await page.getByLabel("搜索示例").fill("no such diagram");
  await page.getByRole("button", { name: "清除筛选" }).click();
  await expect(list).toHaveCount(25);
});

test("Gallery mobile selection opens register editors and restores bit edits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/gallery");
  await page
    .getByRole("combobox", { name: "按图种筛选" })
    .selectOption("寄存器");
  await expect(page.locator(".gallery__list a")).toHaveCount(3);
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.locator("[data-sample-id=register-fields]").click();
  await page.getByRole("link", { name: "在编辑器中打开" }).click();
  await page.locator("[data-field-id=MODE]").click();
  await page.getByLabel("位域名称").fill("OUTPUT");
  await page.getByRole("button", { name: "应用位域" }).click();
  await expect(page.getByText("草稿已保存")).toBeVisible();
  await page.reload();
  await page.locator("[data-field-id=MODE]").click();
  await expect(page.getByLabel("位域名称")).toHaveValue("OUTPUT");
  await page.goto("/#/editor/gallery/register-map");
  await page.getByRole("button", { name: "寄存器 GPIO.CTRL" }).click();
  await expect(page.locator("[data-field-id=MODE]")).toBeVisible();
});

test("one entry per kind shares template and variant navigation and keeps the right draft", async ({
  page,
}) => {
  await page.goto("/#/gallery");
  const cards = page.locator("[data-diagram-kind]");
  await expect(cards).toHaveCount(25);
  expect(
    await cards.evaluateAll(
      (nodes) =>
        new Set(nodes.map((n) => n.getAttribute("data-diagram-kind"))).size,
    ),
  ).toBe(25);
  await page.getByLabel("按应用场景筛选").selectOption("SPI");
  await expect(cards).toHaveCount(2);
  await page.locator("[data-diagram-kind=timing]").click();
  const variant = page.getByLabel("变体", { exact: true });
  await variant.selectOption("timing-spi");
  await expect(page).toHaveURL(/gallery\/timing-spi$/);
  await page.getByLabel("模板", { exact: true }).selectOption("i2c-transfer");
  await expect(page.locator(".chipcanvas__svg")).toContainText("SDA");
  await page.getByRole("link", { name: "返回 Gallery" }).click();
  await expect(page.getByLabel("按应用场景筛选")).toHaveValue("SPI");
  await page.getByLabel("按应用场景筛选").selectOption("");
  await page.locator("[data-diagram-kind=interconnect]").click();
  await variant.selectOption("noc-ring");
  await page.getByRole("link", { name: "在编辑器中打开" }).click();
  await page.locator("[data-component-id]").first().click();
  await page.getByLabel("组件标签").fill("Ring only");
  await page.getByLabel("变体", { exact: true }).selectOption("noc-mesh");
  await expect(page.locator(".chipcanvas__svg")).toBeVisible();
  await expect(page.locator(".chipcanvas__svg")).not.toContainText("Ring only");
  await page.getByLabel("变体", { exact: true }).selectOption("noc-ring");
  await expect(page.locator(".chipcanvas__svg")).toContainText("Ring only");
});

test("Studio selects grouped variants and the project reopens", async ({
  page,
}) => {
  await page.goto("/#/editor");
  await page.getByRole("button", { name: /新建项目/ }).click();
  await page.getByLabel("项目名称").fill("My NoC");
  await page.getByLabel("按图种选择模板").selectOption("interconnect");
  await page.getByLabel("模板变体").selectOption("noc-ring");
  await page.getByRole("button", { name: "创建项目" }).click();
  await expect(page.locator("[data-component-id]")).toHaveCount(4);
  await page.reload();
  await expect(page.locator(".chipcanvas__title")).toContainText("My NoC");
  await expect(page.locator("[data-component-id]")).toHaveCount(4);
});
