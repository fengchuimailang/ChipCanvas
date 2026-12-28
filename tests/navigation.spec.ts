import { test, expect } from "@playwright/test";

test("fit centers the artwork and MiniMap navigates without editing", async ({
  page,
}) => {
  await page.goto("/#/gallery");
  const svg = page.locator(".chipcanvas__svg");
  const stage = svg.locator(":scope > g");
  await page.getByText("适应画布").click();
  const frame = (await svg.boundingBox())!,
    scene = (await svg.locator("[data-scene]").boundingBox())!;
  expect(
    Math.abs(scene.x + scene.width / 2 - frame.x - frame.width / 2),
  ).toBeLessThan(1);
  expect(
    Math.abs(scene.y + scene.height / 2 - frame.y - frame.height / 2),
  ).toBeLessThan(1);
  expect(scene.width).toBeLessThan(frame.width);
  expect(scene.height).toBeLessThan(frame.height);
  const fit = (await stage.getAttribute("transform"))!;
  await page.getByText("小地图").click();
  const map = page.getByLabel("小地图导航");
  await map.click({ position: { x: 30, y: 40 } });
  await expect(stage).not.toHaveAttribute("transform", fit);
  await expect(page.getByText("撤销")).toBeDisabled();
  await page.getByText("小地图").click();
  await expect(map).toHaveCount(0);
});

test("auto layout is one undoable edit and respects locked positions", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4182/tests/");
  const canvas = page.locator(".chipcanvas").first();
  const a = canvas.locator("[data-component-id=a]");
  await canvas.getByText("自动布局").click();
  await expect(a).toHaveAttribute("transform", "translate(48 48)");
  await expect(canvas.locator("[data-component-id=fixed]")).toHaveAttribute(
    "transform",
    "translate(480 90)",
  );
  await canvas.getByText("撤销").click();
  await expect(a).toHaveAttribute("transform", "translate(40 40)");
  await expect(canvas.getByText("撤销")).toBeDisabled();
});
