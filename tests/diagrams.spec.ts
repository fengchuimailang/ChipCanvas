import { test, expect } from "@playwright/test";
test("pipeline column selection works with a keyboard", async ({ page }) => {
  await page.goto("/#/gallery");
  await page.locator('[data-sample-id="pipeline"]').click();
  const first = page.getByRole("button", { name: "周期 1", exact: true });
  await first.click();
  await expect(first).toHaveAttribute("aria-pressed", "true");
  const cycle = page.getByRole("button", { name: "周期 6", exact: true });
  await cycle.press("Enter");
  await expect(cycle).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: "周期 4", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
});
test("inspect simulated wafer bins and missing heat samples", async ({
  page,
}) => {
  await page.goto("/#/gallery");
  await page.locator('[data-sample-id="wafer"]').click();
  await expect(page.getByText("92.8%")).toBeVisible();
  const probe = page.locator("[data-probe]");
  await page.locator('[data-die="254"]').hover();
  await expect(probe).toContainText("X 0 Y 0");
  await page.getByRole("link", { name: "返回 Gallery" }).click();
  await page.locator('[data-diagram-kind="heatmap"]').click();
  await page.getByLabel("变体", { exact: true }).selectOption("congestion");
  await page.locator('[data-cell="288"]').hover();
  await expect(probe).toContainText("No data");
  // Focusing a large map can scroll another cell under the pointer.
  await page.mouse.move(0, 0);
  await page.locator('[aria-label="Routing usage"]').press("ArrowUp");
  await expect(probe).toContainText("X 0 Y 11");
  await expect(probe).not.toContainText("No data");
});
