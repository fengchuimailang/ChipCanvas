import { expect, test } from "@playwright/test";

test("Studio records a single history entry for each drag and switches surfaces", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4183");
  const cpu = page.locator('[data-component-id="cpu"]');
  const initial = await cpu.getAttribute("transform");
  async function move(distance: number) {
    const box = (await cpu.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + distance, y, { steps: 6 });
    await page.mouse.up();
    return cpu.getAttribute("transform");
  }
  const first = await move(36);
  expect(first).not.toBe(initial);
  const second = await move(48);
  expect(second).not.toBe(first);
  await page.keyboard.press("Control+z");
  await expect(cpu).toHaveAttribute("transform", first!);
  await page.keyboard.press("Control+z");
  await expect(cpu).toHaveAttribute("transform", initial!);
  await page.getByRole("button", { name: "SVD 示例" }).click();
  await expect(
    page.getByRole("group", { name: "Device Memory Map" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 850 });
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
