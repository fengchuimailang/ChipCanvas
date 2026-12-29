import { test, expect } from "vitest";
import { importYosys } from "./index.js";
import { validateDiagram } from "@chipcanvas/core";
test("schematic import preserves mixed glyph and black box connectivity", () => {
  const data = {
    modules: {
      top: {
        ports: { A: { direction: "input", bits: [2] } },
        cells: {
          u: {
            type: "$_NOT_",
            connections: { A: [2], Y: [3] },
            port_directions: { A: "input", Y: "output" },
          },
          v: {
            type: "ram",
            connections: { E: [3] },
            port_directions: { E: "input" },
          },
        },
      },
    },
  };
  const { diagram, view } = importYosys(
    JSON.stringify(data),
    undefined,
    "gate-level",
  );
  expect(view.kind).toBe("gate-level");
  expect(diagram.symbols?.[0].kind).toBe("not");
  expect(diagram.components.map((c) => c.id)).toEqual(["cell:v"]);
  expect(validateDiagram(diagram)).toEqual([]);
  expect(diagram.nets?.[1].source).toEqual({ symbolId: "cell:u", pin: "y" });
});
