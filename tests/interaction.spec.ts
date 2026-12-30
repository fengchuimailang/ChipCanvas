import { test, expect, type Locator } from "@playwright/test";
import { readFile } from "node:fs/promises";

const playground = "http://127.0.0.1:4182";
async function drag(target: Locator, dx = 60, dy = 30) {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const mouse = target.page().mouse;
  await mouse.move(x, y);
  await mouse.down();
  await mouse.move(x + dx, y + dy, { steps: 4 });
  await mouse.up();
}

test.describe("embedded canvases", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(playground + "/tests/");
    await expect(page.locator(".chipcanvas")).toHaveCount(2);
  });

  test("undo applies to the focused canvas only and leaves text editing alone", async ({
    page,
  }) => {
    const a = page.locator('[data-component-id="a"]');
    const first = a.first(),
      second = a.last();
    await drag(first);
    const moved = await first.getAttribute("transform");
    expect(moved).not.toBe("translate(40 40)");
    await drag(second);
    await page.keyboard.press("Control+z");
    await expect(second).toHaveAttribute("transform", "translate(40 40)");
    await expect(first).toHaveAttribute("transform", moved!);
    await page.keyboard.press("Control+Shift+z");
    await expect(second).not.toHaveAttribute("transform", "translate(40 40)");
    const input = page.getByRole("textbox");
    await input.pressSequentially("abc");
    await page.keyboard.press("Control+z");
    await expect(input).toHaveValue("");
    await expect(first).toHaveAttribute("transform", moved!);
    await expect(second).not.toHaveAttribute("transform", "translate(40 40)");
    await first.focus();
    const count = Number(await page.locator("output").textContent());
    await page.keyboard.press("Control+z");
    await expect(first).toHaveAttribute("transform", "translate(40 40)");
    await expect(page.locator("output")).toHaveText(String(count + 1));
    await page.keyboard.press("Control+y");
    await expect(first).toHaveAttribute("transform", moved!);
    await expect(page.locator("output")).toHaveText(String(count + 2));
    await page.getByText("恢复初始布局").first().click();
    await expect(first).toHaveAttribute("transform", "translate(40 40)");
    await expect(page.getByText("撤销").first()).toBeDisabled();
  });

  test("hidden and locked placements survive alignment and undo", async ({
    page,
  }) => {
    const canvas = page.locator(".chipcanvas").first();
    await expect(
      canvas.locator("[data-component-id=hidden],[data-net-id=invisible]"),
    ).toHaveCount(0);
    const fixed = canvas.locator("[data-component-id=fixed]");
    await drag(fixed);
    await expect(fixed).toHaveAttribute("transform", "translate(480 90)");
    await expect(canvas.getByText("撤销")).toBeDisabled();
    const a = canvas.locator("[data-component-id=a]"),
      b = canvas.locator("[data-component-id=b]");
    await a.click();
    await fixed.click({ modifiers: ["Shift"] });
    await expect(canvas.getByText("左对齐")).toBeDisabled();
    await b.press("Shift+Enter");
    await canvas.getByText("左对齐").click();
    await expect(b).toHaveAttribute("transform", "translate(40 160)");
    await expect(fixed).toHaveAttribute("transform", "translate(480 90)");
    await canvas.getByText("左对齐").click();
    await canvas.getByText("撤销").click();
    await expect(b).toHaveAttribute("transform", "translate(240 160)");
    await canvas.locator("svg").click({ position: { x: 15, y: 15 } });
    await expect(canvas.locator("[aria-pressed=true]")).toHaveCount(0);
  });

  test("wheel zoom keeps the cursor fixed and never scrolls the page", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    await page.setViewportSize({ width: 960, height: 520 });
    await page.evaluate(() => window.scrollTo(0, 160));
    const surface = page.locator(".chipcanvas__svg > g").first();
    const localPoint = () =>
      surface.evaluate((g) => {
        const point = new DOMPoint(300, 180).matrixTransform(
          (g as SVGGElement).getScreenCTM()!.inverse(),
        );
        return [point.x, point.y, window.scrollY];
      });
    const before = await localPoint();
    await page.mouse.move(300, 180);
    await page.mouse.wheel(0, -120);
    await expect(surface).toHaveAttribute("transform", /scale\(1\.1\)/);
    const after = await localPoint();
    expect(after[0]).toBeCloseTo(before[0], 3);
    expect(after[1]).toBeCloseTo(before[1], 3);
    expect(after[2]).toEqual(before[2]);
    expect(errors).toEqual([]);
  });

  test("drag updates the connected wire, cancellation restores it", async ({
    page,
  }) => {
    const canvas = page.locator(".chipcanvas").first();
    const a = canvas.locator("[data-component-id=a]");
    const wire = canvas.locator("[data-net-id=wire] path").last();
    const path = (await wire.getAttribute("d"))!;
    await a.hover();
    await page.mouse.down();
    await page.mouse.move(310, 320);
    await expect(wire).not.toHaveAttribute("d", path);
    await a.dispatchEvent("pointercancel", { pointerId: 1 });
    await page.mouse.up();
    await expect(wire).toHaveAttribute("d", path);
    await expect(canvas.getByText("撤销")).toBeDisabled();
  });
});

test("Playground switches diagrams and resets the viewport", async ({
  page,
}) => {
  await page.goto(playground);
  const svg = page.locator(".chipcanvas__svg");
  await expect(svg).toBeVisible();
  await svg.hover();
  await page.mouse.wheel(0, -80);
  await expect(svg.locator(":scope > g")).toHaveAttribute(
    "transform",
    /scale\(1\.1\)/,
  );
  await page.getByText("PicoSoC 示例").click();
  await expect(svg.locator(":scope > g")).toHaveAttribute(
    "transform",
    "translate(0 0) scale(1)",
  );
  await expect(svg.locator("[data-component-id=cpu]")).toBeVisible();
});

test("standalone exports preserve pin geometry and PNG dimensions", async ({
  page,
}) => {
  await page.goto("/#/gallery");
  await page.locator("[data-sample-id=tps62840]").click();
  await expect(page.locator(".gallery--detail")).toBeVisible();
  const [width, height] = await page
    .locator(".chipcanvas__svg")
    .evaluate((svg) => {
      const box = (svg as SVGSVGElement).viewBox.baseVal;
      return [box.width, box.height];
    });
  for (const type of ["SVG", "PNG"]) {
    const downloadPromise = page.waitForEvent("download");
    await page.getByText("导出 " + type).click();
    const file = await downloadPromise;
    const data = await readFile(await file.path());
    if (type === "SVG") {
      const markup = data.toString();
      expect(markup).toContain("L 355 190");
      expect(markup).toContain("L 355 270");
      expect(markup).toContain("font-family:");
    } else {
      expect(data.subarray(1, 4).toString()).toBe("PNG");
      expect(data.readUInt32BE(16)).toBe(width * 2);
      expect(data.readUInt32BE(20)).toBe(height * 2);
    }
  }
});

test("pin search locates a package pin", async ({ page }) => {
  await page.goto("/#/gallery");
  await page.locator("[data-sample-id=pinout-8]").click();
  const search = page.locator(".gallery--detail").getByLabel("查找引脚");
  await search.fill("GND");
  await search.press("Enter");
  await expect(search.locator("xpath=.."), "search result count").toContainText(
    "1/1",
  );
  await expect(page.locator(".chipcanvas__svg > g")).toHaveAttribute(
    "transform",
    /scale\(1\.8\)/,
  );
});

test("Shift marquee selects a set and grid-snapped group movement undoes together", async ({
  page,
}) => {
  await page.goto(playground + "/tests/");
  const canvas = page.locator(".chipcanvas").first();
  await canvas.getByText("网格吸附").click();
  const svg = canvas.locator(".chipcanvas__svg");
  const world = async (x: number, y: number) =>
    svg.evaluate(
      (s, [a, b]) => {
        const p = new DOMPoint(a, b).matrixTransform(
          (s as SVGSVGElement).getScreenCTM()!,
        );
        return [p.x, p.y] as const;
      },
      [x, y],
    );
  await page.keyboard.down("Shift");
  await page.mouse.move(...(await world(15, 15)));
  await page.mouse.down();
  await page.mouse.move(...(await world(360, 235)));
  await page.mouse.up();
  await page.keyboard.up("Shift");
  await expect(
    canvas.locator("[aria-pressed=true][data-component-id]"),
  ).toHaveCount(2);
  const a = canvas.locator("[data-component-id=a]"),
    b = canvas.locator("[data-component-id=b]");
  await page.mouse.move(...(await world(90, 70)));
  await page.mouse.down();
  await page.mouse.move(...(await world(133, 98)));
  await page.mouse.up();
  await expect(a).toHaveAttribute("transform", "translate(80 70)");
  await expect(b).toHaveAttribute("transform", "translate(280 190)");
  await expect(
    canvas.locator("[aria-pressed=true][data-component-id]"),
  ).toHaveCount(2);
  await canvas.getByText("撤销").click();
  await expect(a).toHaveAttribute("transform", "translate(40 40)");
  await expect(b).toHaveAttribute("transform", "translate(240 160)");
});
test("history restores sparse edits and discards redo after branching", async ({
  page,
}) => {
  await page.goto(playground + "/tests/");
  const canvas = page.locator(".chipcanvas").first();
  const a = canvas.locator("[data-component-id=a]"),
    b = canvas.locator("[data-component-id=b]");
  await drag(a);
  const moved = (await a.getAttribute("transform"))!;
  await drag(b);
  await page.keyboard.press("Control+z");
  await expect(a).toHaveAttribute("transform", moved);
  await expect(b).toHaveAttribute("transform", "translate(240 160)");
  await page.keyboard.press("Control+z");
  await expect(a).toHaveAttribute("transform", "translate(40 40)");
  await page.keyboard.press("Control+y");
  await expect(a).toHaveAttribute("transform", moved);
  await drag(a);
  await expect(canvas.getByText("重做")).toBeDisabled();
});
test("an event burst publishes only the last drag position per frame", async ({
  page,
}) => {
  await page.goto(playground + "/tests/");
  const target = page.locator("[data-component-id=a]").first();
  await target.hover();
  await page.mouse.down();
  await target.evaluate((el) => {
    const box = el.getBoundingClientRect();
    for (let i = 1; i <= 30; i++) {
      el.dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          pointerId: 1,
          clientX: box.x + box.width / 2 + i * 2,
          clientY: box.y + box.height / 2,
        }),
      );
    }
  });
  await page.mouse.up();
  await expect(page.locator("output")).toHaveText("1");
  await expect(target).not.toHaveAttribute("transform", "translate(40 40)");
  await page.keyboard.press("Control+z");
  await expect(target).toHaveAttribute("transform", "translate(40 40)");
});
