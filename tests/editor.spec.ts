import { expect, test } from "@playwright/test";

const playground = "http://127.0.0.1:4182";

test.describe("editor MVP", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(playground);
    await page.getByRole("button", { name: "编辑器 MVP" }).click();
    await expect(page.locator(".chipcanvas-editor")).toBeVisible();
  });

  test("is available from the documentation site", async ({ page }) => {
    await page.goto("/#/editor");
    await expect(page.getByRole("heading", { name: "编辑器 MVP" })).toBeVisible();
    const editor = page.locator(".chipcanvas-editor");
    await editor.locator('[data-component-id="cpu"]').click();
    await editor.getByLabel("组件标签").fill("Control Core");
    await expect(editor.getByLabel("组件标签")).toHaveValue("Control Core");
  });

  test("edits selected component properties", async ({ page }) => {
    const editor = page.locator(".chipcanvas-editor");
    const flash = editor.locator('[data-component-id="flash"]');
    await flash.click();
    await expect(editor.getByLabel("组件标签")).toHaveValue(
      "XIP SPIFlash Controller",
    );
    await editor.getByLabel("组件标签").fill("Boot Flash");
    await expect(flash.locator(".chipcanvas__component-label")).toContainText(
      "Boot Flash",
    );
    await editor.getByLabel("组件描述").fill("启动固件存储");
    await expect(editor.getByLabel("组件描述")).toHaveValue("启动固件存储");
  });

  test("connects two components with the connect tool", async ({ page }) => {
    const editor = page.locator(".chipcanvas-editor");
    await editor.getByRole("button", { name: "连线" }).click();
    await editor.locator('[data-component-id="flash"]').click();
    await expect(editor.getByRole("status")).toContainText("请选择目标组件");
    await editor.locator('[data-component-id="cpu"]').click();
    await expect(editor.locator('[data-net-id="link-flash-cpu"]')).toHaveCount(
      1,
    );
  });

  test("adds and deletes a component", async ({ page }) => {
    const editor = page.locator(".chipcanvas-editor");
    await editor.getByRole("button", { name: "添加组件" }).click();
    const added = editor.locator('[data-component-id^="block-"]');
    await expect(added).toHaveCount(1);
    await expect(editor.getByLabel("组件标签")).toHaveValue("新组件");
    await editor.getByRole("button", { name: "删除组件" }).click();
    await expect(added).toHaveCount(0);
  });

  test("supports toolbar keyboard shortcuts", async ({ page }) => {
    const editor = page.locator(".chipcanvas-editor");
    await page.keyboard.press("l");
    await expect(editor.getByRole("button", { name: "连线" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.keyboard.press("v");
    await expect(editor.getByRole("button", { name: "选择" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.keyboard.press("a");
    await expect(editor.locator('[data-component-id^="block-"]')).toHaveCount(1);
  });
});
