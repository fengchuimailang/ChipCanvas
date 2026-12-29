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
test("search centers a block at a readable scale and cycles matches", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4182/tests/?large");
  const search = page.getByLabel("查找组件");
  await search.fill("Unit 99");
  await search.press("Enter");
  const block = page.locator("[data-component-id=c99]");
  await expect(block).toHaveAttribute("aria-pressed", "true");
  const box = (await block.boundingBox())!;
  expect(box.width).toBeGreaterThan(150);
  await search.press("Enter");
  await expect(page.locator("[data-component-id=c990]")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByText("撤销")).toBeDisabled();
});

test("records a large-canvas frame baseline", async ({ page }, testInfo) => {
  await page.goto("http://127.0.0.1:4182/tests/?large");
  await expect(page.locator("[data-component-id]")).toHaveCount(1000, {
    timeout: 15000,
  });
  const baseline = await page.evaluate(async () => {
    const svg = document.querySelector(".chipcanvas__svg");
    if (!svg) throw new Error("large canvas did not mount");
    const samples: number[] = [];
    for (let i = 0; i < 12; i++) {
      const start = performance.now();
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );
      samples.push(performance.now() - start);
    }
    return {
      maxFrameMs: Math.max(...samples),
      medianFrameMs: samples.sort((a, b) => a - b)[Math.floor(samples.length / 2)],
      nodes: svg.querySelectorAll("[data-component-id], [data-net-id]").length,
    };
  });
  const block = page.locator("[data-component-id=c0]");
  const rect = (await block.boundingBox())!;
  await page.evaluate(() => performance.mark("chipcanvas-drag-start"));
  await page.mouse.move(rect.x + 20, rect.y + 20);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++)
    await page.mouse.move(rect.x + 20 + i * 2, rect.y + 20 + i * 2);
  await page.mouse.up();
  const interactionMs = await page.evaluate(() => {
    performance.mark("chipcanvas-drag-end");
    return performance.measure(
      "chipcanvas-drag",
      "chipcanvas-drag-start",
      "chipcanvas-drag-end",
    ).duration;
  });
  const report = { ...baseline, interactionMs };
  await testInfo.attach("large-canvas-performance.json", {
    body: JSON.stringify(report, null, 2),
    contentType: "application/json",
  });
  expect(report.nodes).toBe(4000);
  expect(report.maxFrameMs).toBeLessThan(1000);
  expect(report.interactionMs).toBeLessThan(5000);
});
