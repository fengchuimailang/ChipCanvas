import { test, expect } from "vitest";
import { type ChipDiagram } from "@chipcanvas/core";
import { layoutDiagram, pipelineSize, netGeometries } from "./index.js";
test("pipeline bounds include idle slots and the longest row", () => {
  const pipeline = {
    position: { x: 12, y: 34 },
    rows: [
      { instruction: "ADD", cycles: ["IF"] },
      { instruction: "SUB", cycles: [null, "IF", "STALL"] },
    ],
  };
  expect(pipelineSize(pipeline).columns).toBe(3);
  expect(
    layoutDiagram({ title: "CPU", components: [], connections: [], pipeline })
      .width,
  ).toBe(384);
});
test("opposing sides attach vertical links to the nearest edges", () => {
  const diagram: ChipDiagram = {
    title: "grid",
    components: ["x", "y"].map((id) => ({ id, label: id, layer: 0 })),
    connections: [],
    nets: [
      {
        id: "down",
        source: { componentId: "x", side: "bottom" },
        target: { componentId: "y", side: "top" },
      },
    ],
  };
  expect(
    netGeometries(diagram, { x: { x: 0, y: 0 }, y: { x: 0, y: 200 } })[0].path,
  ).toBe("M 95 92 L 95 200");
});
