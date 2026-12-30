import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { useScreenshotFont } from "./screenshotFont";

test("SVD workspace edits, merges, undoes and publishes a bilingual register handbook", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#/editor");
  await page.getByRole("button", { name: "SVD 示例" }).click();
  const work = page.getByLabel("寄存器插图工作区");
  const img = work.locator(".cc-document__paper svg");
  await expect(img).toHaveAttribute("aria-label", "Device Memory Map");
  await work.getByLabel("图注语言").selectOption("zh");
  await work.getByRole("button", { name: /GPIO 寄存器总表/ }).click();
  await work.getByLabel("跳转到位域图").selectOption({ label: "GPIO.CTRL" });
  await expect(img).toHaveAttribute("aria-label", "GPIO.CTRL 寄存器位域");
  await work
    .getByRole("textbox", { name: "图注", exact: true })
    .fill("输出配置");
  await work.getByLabel("寄存器说明").fill("保留本地字段");
  await work
    .getByLabel("选择新版 SVD")
    .setInputFiles("examples/svd/atlas-b.svd");
  await expect(work.getByText("应用更新")).toBeDisabled();
  await work.getByLabel(/确认重命名/).check();
  await work.getByRole("button", { name: "保留本地" }).first().click();
  await work.getByRole("button", { name: "删除并移除引用" }).click();
  await work.getByRole("button", { name: "应用更新" }).click();
  await expect(work.getByLabel("寄存器说明")).toHaveValue("保留本地字段");
  await expect(work.getByRole("button", { name: /UART.TX/ })).toHaveCount(0);
  await expect(work.getByRole("button", { name: /GPIO.OUTPUT/ })).toHaveCount(
    1,
  );
  await work.getByRole("button", { name: "撤销" }).click();
  await expect(work.getByRole("button", { name: /UART.TX/ })).toHaveCount(1);
  await work.getByRole("button", { name: "重做" }).click();
  await expect(work.getByText("草稿已保存")).toBeVisible();
  const download = page.waitForEvent("download");
  await work.getByLabel("含 PNG").check();
  await work.getByText("导出整套 ZIP").click();
  const file = readFileSync(await (await download).path());
  expect(file.subarray(0, 2).toString()).toBe("PK");
  expect(file.includes(Buffer.from("fig-register-fields.GPIO.CTRL.png"))).toBe(
    true,
  );
  expect(file.includes(Buffer.from("figures.md"))).toBe(true);
  await page.reload();
  await page.getByText("恢复插图草稿").click();
  await work.getByRole("button", { name: /GPIO.CTRL/ }).click();
  await expect(
    work.getByRole("textbox", { name: "图注", exact: true }),
  ).toHaveValue("输出配置");
  await expect(work.getByRole("button", { name: /GPIO.OUTPUT/ })).toHaveCount(
    1,
  );
  expect(errors).toEqual([]);
});

test("Playground displays a printable memory map, table and bit fields", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4182");
  await page.getByText("SVD 示例").click();
  const doc = page.getByLabel("寄存器插图工作区");
  await expect(doc.locator(".cc-document__paper svg")).toBeVisible();
  await useScreenshotFont(page);
  await expect(doc.locator(".cc-document__paper svg")).toHaveScreenshot(
    "atlas-memory.png",
  );
  for (const [i, name] of [
    "GPIO Register Map",
    "GPIO.CTRL Register",
  ].entries()) {
    await doc.getByRole("button", { name: new RegExp(name) }).click();
    await expect(doc.locator(".cc-document__paper svg")).toHaveAttribute(
      "aria-label",
      name,
    );
    await expect(doc.locator(".cc-document__paper svg")).toHaveScreenshot(
      i === 0 ? "atlas-registers.png" : "atlas-fields.png",
    );
  }
});

test("editable SVG selects map regions, follows rows and resizes fields atomically", async ({
  page,
}) => {
  await page.goto("/#/editor");
  await page.getByRole("button", { name: "SVD 示例" }).click();
  const work = page.getByLabel("寄存器插图工作区");
  const svg = work.locator(".cc-document__paper svg");
  await svg
    .getByRole("button", { name: /地址区间/ })
    .first()
    .click();
  await work.getByLabel("区间名称").fill("SRAM renamed");
  await work.getByText("应用名称").click();
  await expect(svg.getByText("SRAM renamed", { exact: false })).toBeVisible();
  await work.getByRole("button", { name: /GPIO Register Map/ }).click();
  await svg.getByRole("button", { name: "寄存器 GPIO.CTRL" }).click();
  const mode = svg.locator("[data-field-id=MODE]");
  await mode.click();
  const bit = (await mode.boundingBox())!.width;
  const handle = (await svg.locator("[data-edge=lsb]").boundingBox())!;
  const x = handle.x + handle.width / 2,
    y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 2 * bit, y, { steps: 6 });
  await page.mouse.up();
  await expect(work.getByLabel("LSB")).toHaveValue("2");
  await page.keyboard.press("Control+z");
  await expect(work.getByLabel("LSB")).toHaveValue("4");
  await work.getByText("重做").click();
  await expect(work.getByLabel("LSB")).toHaveValue("2");
  await work.getByLabel("MSB").fill("5");
  await work.getByText("应用位域").click();
  await expect(work.getByRole("alert")).toContainText("重叠");
  await work.getByLabel("MSB").fill("4");
  await work.getByLabel("位域名称").fill("CHANNEL");
  await work.getByText("应用位域").click();
  await expect(mode).toHaveAttribute("aria-pressed", "true");
  await expect(svg.getByText("CHANNEL").first()).toBeVisible();
  const download = page.waitForEvent("download");
  await work.getByText("本页 SVG").click();
  const xml = readFileSync(await (await download).path(), "utf8");
  expect(xml).toContain("CHANNEL");
  expect(xml).not.toContain("data-edge");
});
