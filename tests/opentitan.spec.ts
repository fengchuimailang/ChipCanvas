import {projectFile} from "./project";
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import type { ChipComponent, Point } from "../packages/core/src/model";

// Freeze placements and pin offsets from the original Earl Grey measurement.
// Reusing the SVG avoids both a network dependency and a second copy of the data.
const baseline = readFileSync(
  new URL("../docs/validation/earlgrey-layout.svg", import.meta.url),
  "utf8",
);

function vertices(path: string): Point[] {
  return path
    .split(/[ML] /)
    .slice(1)
    .map((pair) => {
      const [x, y] = pair.trim().split(" ").map(Number);
      return { x, y };
    });
}

test("OpenTitan inter-module wires avoid blocks without moving any pins", async ({
  page,
}, info) => {
  await page.goto("/#/editor");
  const { blocks, paths } = await page.evaluate((source) => {
    const svg = new DOMParser().parseFromString(source, "image/svg+xml");
    return {
      blocks: Array.from(svg.querySelectorAll("g rect"), (rect) => ({
        id: rect.parentNode!.querySelector("text")!.textContent!,
        x: Number(rect.getAttribute("x")),
        y: Number(rect.getAttribute("y")),
        width: Number(rect.getAttribute("width")),
        height: Number(rect.getAttribute("height")),
      })),
      paths: Array.from(svg.querySelectorAll("path"), (path) =>
        path.getAttribute("d")!,
      ),
    };
  }, baseline);
  expect(blocks).toHaveLength(48);
  expect(paths).toHaveLength(169);

  const components: ChipComponent[] = blocks.map(({ id, width, height }) => ({
    id,
    label: id,
    width,
    height,
    layer: 0,
    pins: [],
  }));
  function endpoint({ x, y }: Point, side: "left" | "right") {
    const i = blocks.findIndex(
      (block) =>
        x === block.x + (side === "right" ? block.width : 0) &&
        y > block.y &&
        y < block.y + block.height,
    );
    const offset = y - blocks[i].y;
    const pin = side[0] + offset;
    const pins = components[i].pins!;
    if (!pins.some((p) => p.name === pin))
      pins.push({ name: pin, side, offset });
    return { componentId: blocks[i].id, pin };
  }
  const original = paths.map(vertices);
  const nets = original.map((points, i) => ({
    id: "n" + i,
    source: endpoint(points[0], "right"),
    target: endpoint(points.at(-1)!, "left"),
    arrow: false,
  }));
  const project = {
    diagram: {
      title: "OpenTitan Earl Grey",
      components,
      connections: [],
      nets,
    },
    view: {
      id: "earlgrey",
      kind: "architecture",
      placements: Object.fromEntries(
        blocks.map(({ id, x, y }) => [id, { x, y }]),
      ),
    },
  };
  const file = {
    name: "earlgrey.chipcanvas.json",
    mimeType: "application/json",
    buffer: Buffer.from(projectFile(project)),
  };
  await page.getByLabel("导入项目文件").setInputFiles(file);
  const wires = page.locator("[data-net-id] path:last-child");
  await expect(wires).toHaveCount(paths.length);
  const rendered = await page
    .locator("[data-component-id] > rect")
    .evaluateAll((nodes: SVGRectElement[]) =>
      nodes.map((rect) => {
        const group = rect.parentNode as SVGGElement;
        const { e, f } = group.transform.baseVal.getItem(0).matrix;
        return {
          id: group.dataset.componentId,
          x: e + rect.x.baseVal.value,
          y: f + rect.y.baseVal.value,
          width: rect.width.baseVal.value,
          height: rect.height.baseVal.value,
        };
      }),
    );
  expect(rendered).toEqual(blocks);
  const routed = await wires.evaluateAll((nodes) =>
    nodes.map((n) => n.getAttribute("d")!),
  );

  function measure(lines: Point[][]) {
    let length = 0,
      bends = 0,
      hits = 0;
    const pairs = new Set<string>(),
      blocked = new Set<number>();
    lines.forEach((points, i) => {
      for (let j = 1; j < points.length; j++) {
        const a = points[j - 1],
          b = points[j];
        const vertical = a.x === b.x;
        if (vertical === (a.y === b.y)) throw Error(`Invalid segment on n${i}`);
        if (j > 1 && vertical !== (points[j - 2].x === a.x)) bends++;
        length += Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
        for (const { id, x, y, width, height } of blocks) {
          if (
            Math.min(a.x, b.x) >= x + width ||
            Math.max(a.x, b.x) <= x ||
            Math.min(a.y, b.y) >= y + height ||
            Math.max(a.y, b.y) <= y
          )
            continue;
          hits++;
          pairs.add(i + ":" + id);
          blocked.add(i);
        }
      }
    });
    return { length, bends, hits, pairs: pairs.size, affected: blocked.size };
  }
  const before = measure(original),
    after = measure(routed.map(vertices));
  const changed = routed.filter((path, i) => path !== paths[i]).length;
  console.log({ before, after, changed });
  expect(before).toMatchObject({ affected: 79, pairs: 184, hits: 215 });
  expect(after.hits).toBe(0);
  expect(changed).toBe(before.affected);
  expect(new Set(routed).size).toBe(paths.length);
  expect(after.length).toBeLessThan(before.length * 1.05);
  expect(after.bends).toBeLessThan(before.bends + 3 * changed);
  for (const [i, path] of routed.entries()) {
    const points = vertices(path);
    expect(points[1].x).toBeGreaterThan(points[0].x);
    expect(points.at(-2)!.x).toBeLessThan(points.at(-1)!.x);
    expect([points[0], points.at(-1)]).toEqual([
      original[i][0],
      original[i].at(-1),
    ]);
  }
  await info.attach(file.name, {
    body: file.buffer,
    contentType: file.mimeType,
  });
});
