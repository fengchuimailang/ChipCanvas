import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
const node = (p: Page, id: string) =>
  p.locator('[data-component-id="' + id + '"]');
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const open = (p: Page, id: string) => p.goto("/#/editor/gallery/" + id);
test("MCU scenario filters grouped diagrams and finds I²C", async ({
  page,
}) => {
  await page.goto("/#/gallery");
  await page.getByLabel("按应用场景筛选").selectOption("MCU");
  const list = page.locator(".gallery__list a");
  await expect(list).toHaveCount(10);
  await expect(page.locator("[data-diagram-kind=architecture]")).toHaveCount(1);
  await page.getByLabel("搜索示例").fill("I2C");
  await expect(list).toHaveCount(1);
  await list.first().click();
  await page.getByRole("link", { name: "在编辑器中打开" }).click();
  await button(page, "时间标注 ACK").click();
  await page.getByLabel("标注文字").fill("ACK bit");
  await button(page, "应用标注").click();
  await expect(page.locator(".chipcanvas__timing")).toContainText("ACK bit");
});
test("SPI preset, drag edge, undo and edit clock", async ({ page }) => {
  await open(page, "spi-modes");
  await page.getByLabel("载入 SPI 预设").selectOption("3");
  await expect(button(page, "时间标注 Sample")).toHaveAttribute("x", "291");
  const edge = button(page, "SCLK 边沿 1.5");
  const box = await edge.boundingBox();
  const x = box!.x + box!.width / 2,
    y = box!.y + box!.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + box!.width * 1.4, y, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByLabel("边沿时间")).toHaveValue("1.7");
  await button(page, "撤销").click();
  await expect(page.getByLabel("边沿时间")).toHaveValue("1.5");
  await page.getByText("生成时钟波形").click();
  await page.getByLabel("占空比 (%)").fill("30");
  await button(page, "替换当前波形").click();
  await expect(button(page, "SCLK 边沿 0.7")).toHaveCount(1);
});
test("LIN edit width, reorder and restore draft", async ({ page }) => {
  await open(page, "lin-frame");
  await button(page, "调整位宽 Sync").press("ArrowRight");
  const svg = page.locator(".chipcanvas__svg");
  await expect(svg).toContainText("65 bits");
  await expect(svg).toContainText("3250 µs");
  const downloading = page.waitForEvent("download");
  await button(page, "导出 SVG").click();
  const markup = await readFile(await (await downloading).path(), "utf8");
  expect(markup).toContain("3250 µs");
  expect(markup).not.toContain("data-editor-only");
  expect(markup).not.toContain("调整位宽");
  await button(page, "左移").click();
  await expect(svg.locator("[data-frame-field]").nth(1)).toContainText("Sync");
  await page.getByLabel("字段名").fill("Sync word");
  await button(page, "应用帧设置").click();
  await expect(svg).toContainText("Sync word");
  await page.reload();
  await expect(svg).toContainText("Sync word");
});
test("clock selection and PLL changes flow downstream", async ({ page }) => {
  await open(page, "clock-path");
  await node(page, "pll").click();
  await page.getByLabel("倍频").fill("5");
  await button(page, "应用时钟").click();
  await expect(node(page, "cpu")).toContainText("40 MHz");
  await node(page, "mux").click();
  await page.getByLabel("有效输入").selectOption("1");
  await expect(node(page, "per")).toContainText("1 MHz");
  await button(page, "撤销").click();
  await expect(node(page, "per")).toContainText("10 MHz");
});
test("IRQ masking and DMA strides change visible results", async ({ page }) => {
  await open(page, "irq-router");
  await node(page, "irq2").click();
  await page.getByLabel("屏蔽中断").uncheck();
  await button(page, "应用中断").click();
  await expect(node(page, "irq2")).toContainText("ACTIVE");
  await expect(node(page, "irq1")).not.toContainText("ACTIVE");
  await open(page, "dma-transfer");
  await node(page, "src").click();
  await page.getByLabel("步长（B）").fill("8");
  await button(page, "应用地址").click();
  await expect(node(page, "src")).toContainText("0x20000038");
});
test("domain, flowchart and FSM inspectors update the graph", async ({
  page,
}) => {
  await open(page, "mcu-power");
  await node(page, "CORE").click();
  await page.getByLabel("域内模块（每行一个）").fill("DSP\nBus");
  await page.getByLabel("常开域").check();
  await button(page, "应用电源域").click();
  await expect(node(page, "CORE")).toContainText("ALWAYS ON");
  await expect(node(page, "CORE")).toContainText("DSP");
  await open(page, "memory-test");
  await node(page, "init").click();
  await page.getByLabel("流程节点").selectOption("decision");
  await expect(
    node(page, "init").locator("[data-node-shape=decision]"),
  ).toHaveCount(1);
  await open(page, "controller-fsm");
  await node(page, "sync").click();
  await page.getByLabel("初始状态").check();
  await expect(node(page, "sync").locator("ellipse")).toHaveCount(2);
  await expect(node(page, "idle").locator("ellipse")).toHaveCount(1);
});
test("bus width, MUX and custom shapes", async ({ page }) => {
  await open(page, "spi-functional");
  await button(page, "连线 cpu-tx").press("Enter");
  await page.getByLabel("总线位宽（bit）").fill("32");
  await expect(page.locator(".chipcanvas__svg")).toContainText("32b");
  await page.getByLabel("标注位宽").uncheck();
  await expect(page.locator(".chipcanvas__svg")).not.toContainText("32b");
  await expect(page.getByLabel("总线位宽（bit）")).toHaveValue("32");
  await open(page, "gpio-mux");
  await node(page, "mux").click();
  await page.getByLabel("有效输入").selectOption("2");
  await expect(node(page, "mux")).toContainText("SEL 2");
  await page.getByLabel("添加专业图元").selectOption("clock");
  await expect(page.getByLabel("倍频")).toBeVisible();
});

test("Studio creates MCU projects with independent editable data", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4183");
  for (const name of ["LIN 协议帧", "SPI 四种时钟模式", "PLL 时钟路径"]) {
    await page.getByRole("button", { name: /新建项目/ }).click();
    await page.getByLabel("项目名称").fill(name + " test");
    await page.getByRole("radio", { name: new RegExp(name) }).check();
    await button(page, "创建项目").click();
    await expect(page.locator(".chipcanvas__title")).toContainText(
      name + " test",
    );
    if (name.includes("LIN")) {
      await button(page, "插入字段").click();
      await expect(page.locator("[data-frame-field]")).toHaveCount(8);
    } else if (name.includes("SPI")) {
      await page.getByLabel("载入 SPI 预设").selectOption("2");
      await expect(
        page.getByLabel("载入 SPI 预设").locator("option:checked"),
      ).toContainText("模式 2");
    } else {
      await node(page, "mux").click();
      await page.getByLabel("有效输入").selectOption("1");
      await expect(node(page, "cpu")).toContainText("4 MHz");
    }
  }
  await page.getByLabel("当前项目").selectOption({ label: "LIN 协议帧 test" });
  await expect(page.locator("[data-frame-field]")).toHaveCount(8);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("SPI settings generate a custom transaction in one undoable edit", async ({
  page,
}) => {
  await open(page, "spi-modes");
  await page.getByText("SPI 传输参数").click();
  await page.getByLabel("传输位宽").fill("16");
  await page.getByLabel("周期 (µs)").fill("0.25");
  await page.getByLabel("数据（十六进制）").fill("0xABCD");
  await page.getByLabel("传输方向").selectOption("read");
  await button(page, "生成 SPI 波形").click();
  const edges = page.locator('[aria-label^="SCLK 边沿"]');
  await expect(edges).toHaveCount(32);
  await expect(page.locator('[aria-label^="MOSI 边沿"]')).toHaveCount(0);
  await expect(page.getByLabel("总时长")).toHaveValue("4.75");
  await button(page, "撤销").click();
  await expect(edges).toHaveCount(16);
  await button(page, "重做").click();
  await page.reload();
  await expect(edges).toHaveCount(32);
});
