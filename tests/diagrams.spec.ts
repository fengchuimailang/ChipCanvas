import { test, expect } from "@playwright/test";
test("pipeline column selection works with a keyboard", async ({ page }) => {
  await page.goto("/#/gallery");
  await page.locator('[data-sample-id="pipeline"]').click();
  const cycle = page.getByRole("button", { name: "周期 6", exact: true });
  await cycle.press("Enter");
  await expect(cycle).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: "周期 4", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
});
