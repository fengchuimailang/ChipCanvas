import { test, expect } from "vitest";
import { type ChipDiagram, validateDiagram } from "@chipcanvas/core";
import { netGeometries, layoutDiagram } from "./index.js";
test("named pins resolve to the transformed symbol and invalid pins are omitted", () => {
  const diagram: ChipDiagram = {
    title: "pins",
    components: [],
    connections: [],
    symbols: [
      {
        id: "x",
        kind: "and",
        position: { x: 1100, y: 600 },
        rotation: 90,
        mirror: "vertical",
      },
    ],
    nets: ["a", "bad"].map((pin) => ({
      id: pin,
      source: { symbolId: "x" },
      target: { symbolId: "x", pin },
    })),
  };
  expect(validateDiagram(diagram)).toMatchObject([
    { code: "unknown-pin", id: "bad" },
  ]);
  expect(netGeometries(diagram, {}).map((n) => n.path)).toEqual([
    "M 1100 600 L 1095.5 600 L 1095.5 568 L 1091 568",
  ]);
  expect(layoutDiagram(diagram).width).toBeGreaterThan(1132);
});
