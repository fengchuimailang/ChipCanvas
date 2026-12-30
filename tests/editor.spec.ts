import {projectFile} from "./project";
import { expect, test } from "@playwright/test";

const playground = "http://127.0.0.1:4182";

test.describe("editor", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(playground);
    await page.getByRole("button", { name: "编辑器" }).click();
    await expect(page.locator(".chipcanvas-editor")).toBeVisible();
  });

  test("is available from the documentation site", async ({ page }) => {
    await page.goto("/#/editor");
    await expect(page.getByRole("heading", { name: "编辑器" })).toBeVisible();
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
    await editor.locator('button[aria-label="连线"]').click();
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
    await expect(editor.locator('button[aria-label="连线"]')).toHaveAttribute(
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

  test("edits, deletes and restores a selected connection", async ({ page }) => {
    await page.goto("/#/editor");
    const editor = page.locator(".chipcanvas-editor");
    await editor.locator('[data-net-id="cpu-memory"]').click({ force: true });
    await expect(editor.getByRole("heading", { name: "连线属性" })).toBeVisible();
    await editor.getByLabel("连线标签").fill("memory bus");
    await expect(editor.getByLabel("连线标签")).toHaveValue("memory bus");
    await editor.getByRole("button", { name: "删除连线" }).click();
    await expect(editor.locator('[data-net-id="cpu-memory"]')).toHaveCount(0);
    await editor.locator(".chipcanvas-editor__toolbar").getByRole("button", { name: "撤销" }).click();
    await expect(editor.locator('[data-net-id="cpu-memory"]')).toHaveCount(1);
    await expect(editor.getByLabel("连线标签")).toHaveValue("memory bus");
    await editor.locator(".chipcanvas-editor__toolbar").getByRole("button", { name: "重做" }).click();
    await expect(editor.locator('[data-net-id="cpu-memory"]')).toHaveCount(0);
  });

  test("saves and restores a local project", async ({ page }) => {
    const editor = page.locator(".chipcanvas-editor");
    await editor.locator('[data-component-id="cpu"]').click();
    await editor.getByLabel("组件标签").fill("Saved Core");
    await editor.getByRole("button", { name: "保存本地" }).click();
    await editor.getByLabel("组件标签").fill("Temporary Core");
    await editor.getByRole("button", { name: "恢复本地" }).click();
    await expect(editor.getByLabel("组件标签")).toHaveValue("Saved Core");
    await expect(editor.locator('.chipcanvas-editor__projectbar [role="status"]')).toContainText(
      "已恢复本地项目",
    );
  });

  test("undoes a diagram edit with the keyboard", async ({ page }) => {
    const editor = page.locator(".chipcanvas-editor");
    await editor.locator('[data-component-id="cpu"]').click();
    const label = editor.getByLabel("组件标签");
    await label.fill("Keyboard Edit");
    await page.keyboard.press("Control+z");
    await expect(label).toHaveValue("PicoRV32");
    await page.keyboard.press("Control+Shift+z");
    await expect(label).toHaveValue("Keyboard Edit");
  });

  test("imports a project file", async ({ page }) => {
    const editor = page.locator(".chipcanvas-editor");
    const imported = {
      diagram: {
        title: "Imported",
        components: [
          { id: "only", label: "Imported Core", layer: 0, position: { x: 100, y: 100 } },
        ],
        connections: [],
      },
      view: { id: "imported", kind: "architecture", placements: { only: { x: 100, y: 100 } } },
    };
    await editor.locator('input[type="file"]').setInputFiles({
      name: "imported.chipcanvas.json",
      mimeType: "application/json",
      buffer: Buffer.from(projectFile(imported)),
    });
    await expect(editor.locator('[data-component-id="only"]')).toHaveCount(1);
    await editor.locator('[data-component-id="only"]').click();
    await expect(editor.getByLabel("组件标签")).toHaveValue("Imported Core");
  });
});
