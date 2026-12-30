import { expect, it } from "vitest";
import type { ChipDiagram, ChipView } from "@chipcanvas/core";
import { drawingForView, blockScene, isSheetView } from "./index.js";

it("assigns each split field a single handle per real edge", () => {
  const diagram: ChipDiagram = {
    title: "Timer",
    components: [],
    registers: [
      {
        id: "TIMER",
        label: "TIMER",
        position: { x: 0, y: 0 },
        size: 16,
        bits: [
          { name: "Reserved", reserved: true, from: 15, to: 12 },
          { name: "RATE", id: "initial-rate", from: 11, to: 3 },
          { name: "Reserved", reserved: true, from: 2, to: 0 },
        ],
      },
    ],
  };
  const view: ChipView = {
    id: "t",
    kind: "register-fields",
    placements: {},
    bitsPerRow: 8,
  };
  expect(isSheetView(view)).toBe(false);
  const [scene] = drawingForView(diagram, { ...view, targetId: "TIMER" })!;
  expect(scene.objects[0].target).toMatchObject({
    fieldId: "initial-rate",
    msb: true,
    lsb: false,
  });
  expect(scene.objects[1].target).toMatchObject({
    fieldId: "initial-rate",
    msb: false,
    lsb: true,
  });
  expect(scene.objects[0].id).not.toBe(scene.objects[1].id);
  expect(
    scene.objects[0].bounds.width / scene.objects[1].bounds.width,
  ).toBeCloseTo(4 / 5);
});

it("reports selectable block bounds in the projected layout", () => {
  const position = { x: 20, y: 40 };
  const [object] = blockScene(
    [{ id: "c", layer: 0, label: "CPU", width: 80, height: 50 }],
    { c: position },
    { c: { x: 0, y: 0 } },
  );
  expect(object.position).toBe(position);
  expect(object.bounds).toEqual({ x: 20, y: 40, width: 80, height: 50 });
});
