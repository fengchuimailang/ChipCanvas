import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("architecture arrows meet the block face and follow signal direction", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4182");
  const path = (id: string) =>
    page.locator(`[data-net-id="${id}"] path`).last();
  await expect(path("dma-link")).toHaveAttribute("d", /L 486 170$/);
  await expect(path("can1-rx")).toHaveAttribute("d", "M 955 386 L 920 386");
  await expect(path("can1-tx")).toHaveAttribute("d", "M 920 406 L 955 406");
  await expect(path("bottom-bus")).not.toHaveAttribute("marker-end", /url/);
  await page.getByText("PicoSoC 示例").click();
  await expect(path("clock-core")).toHaveAttribute("d", /L 252 443 L 252 412$/);
  await expect(path("tx")).toHaveAttribute("d", "M 48 227 L 18 227");
  await expect(path("rx")).toHaveAttribute("d", "M 18 254 L 48 254");
  await expect(path("memory-bus")).toHaveAttribute("d", "M 188 349 L 168 349");
  await expect(path("memory-bus")).toHaveAttribute("marker-end", /-data\)$/);
  await page.locator("[data-component-id=cpu]").click();
  await expect(path("memory-bus")).toHaveAttribute("marker-end", /-active\)$/);
  const marker = page.locator('.chipcanvas__svg marker[id$="-active"]');
  await expect(marker).toHaveAttribute("markerUnits", "userSpaceOnUse");
  await expect(marker.locator("path")).toHaveAttribute(
    "fill",
    (await path("memory-bus").getAttribute("stroke")) as string,
  );
  const download = page.waitForEvent("download");
  await page.getByText("导出 SVG").click();
  const exported = await readFile(await (await download).path(), "utf8");
  const id = await marker.getAttribute("id");
  expect(exported).toContain('marker-end="url(#' + id + ')"');
  expect(exported).toContain('id="' + id + '"');
});
