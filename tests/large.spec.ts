import { test, expect } from "@playwright/test";
test("navigate and edit a 1000-block graph with 3000 wires", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4182/tests/?large");
  const svg = page.locator(".chipcanvas__svg");
  await expect(svg.locator("[data-net-id]")).toHaveCount(3000, {
    timeout: 15000,
  });
  await expect(svg.locator("[data-component-id]")).toHaveCount(1000);
  const block = svg.locator("[data-component-id=c0]");
  const path = svg.locator("[data-net-id=wire0] path").last();
  const before = (await path.getAttribute("d"))!;
  const initial = (await block.getAttribute("transform"))!;
  await block.hover();
  const rect = (await block.boundingBox())!;
  await page.mouse.down();
  await page.mouse.move(rect.x + 40, rect.y + 30);
  await page.mouse.up();
  await expect(block).not.toHaveAttribute("transform", initial);
  await expect(path).not.toHaveAttribute("d", before);
  await page.keyboard.press("Control+z");
  await expect(path).toHaveAttribute("d", before);
  await svg.hover();
  await page.mouse.wheel(0, -120);
  await expect(svg.locator(":scope > g")).toHaveAttribute(
    "transform",
    /scale\(1\.1\)/,
  );
});
