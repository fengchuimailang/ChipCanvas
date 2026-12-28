import { expect, test } from "vitest";
import { validateDiagram, netGeometries } from "@chipcanvas/core";
import { importYosys } from "./index";
const data = {
  modules: {
    sub: {
      ports: {
        I: { direction: "input", bits: [3, 4] },
        O: { direction: "output", bits: [5, 6] },
      },
    },
    top: {
      attributes: { top: "0001" },
      ports: {
        input: { direction: "input", bits: [2, 3] },
        out: { direction: "output", bits: [5, 6] },
        fanout: { direction: "output", bits: [2] },
      },
      cells: {
        u0: { type: "sub", connections: { I: [2, 3], O: [5, 6] } },
        u1: {
          type: "$not",
          port_directions: { A: "input" },
          connections: { A: ["0"] },
        },
      },
      netnames: { bus: { bits: [2, 3] } },
    },
  },
};
test("Yosys finds top, preserves fan-out, pin names and constants", () => {
  const { diagram, view, warnings } = importYosys(JSON.stringify(data));
  expect(diagram.title).toBe("top");
  expect(warnings).toEqual([]);
  expect(validateDiagram(diagram)).toEqual([]);
  expect(diagram.nets).toContainEqual(
    expect.objectContaining({
      source: { portId: "port:input" },
      target: { componentId: "cell:u0", pin: "I" },
      width: 2,
      bus: true,
      label: "bus",
    }),
  );
  expect(diagram.components.map((c) => c.id)).toContain("const:0");
  expect(netGeometries(diagram, view.placements, view)).toHaveLength(4);
});
test("Yosys module choice and diagnostics", () => {
  expect(importYosys(JSON.stringify(data), "sub").warnings).toHaveLength(2);
  expect(() => importYosys("{}")).toThrow();
  expect(() => importYosys(JSON.stringify(data), "unknown")).toThrow();
});
