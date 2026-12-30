import { expect, test } from "vitest";
import { validateDiagram } from "@chipcanvas/core";
import { netGeometries } from "@chipcanvas/layout";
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

test("mux input offsets follow the driver positions, not JSON key order", () => {
  const { diagram } = importYosys({
    modules: {
      top: {
        ports: {
          a: { direction: "input", bits: [2] },
          b: { direction: "input", bits: [3] },
        },
        cells: {
          mux: {
            type: "$mux",
            connections: { S: [3], B: [2], A: ["0"] },
            port_directions: { A: "input", B: "input", S: "input" },
          },
        },
      },
    },
  });
  const component = diagram.components.find((c) => c.id === "cell:mux")!;
  const inputs = component.pins!.slice().sort((a, b) => a.offset - b.offset);
  expect(inputs.map((p) => p.name)).toEqual(["A", "B", "S"]);
});

test("external inputs spanning a layer turn in the target gap", () => {
  const { view, diagram } = importYosys({
    modules: {
      top: {
        ports: {
          a: { direction: "input", bits: [2] },
          en: { direction: "input", bits: [3] },
        },
        cells: {
          stage: {
            type: "stage",
            connections: { I: [2], O: [4] },
            port_directions: { I: "input", O: "output" },
          },
          mux: {
            type: "$mux",
            connections: { A: ["0"], B: [4], S: [3] },
            port_directions: { A: "input", B: "input", S: "input" },
          },
        },
      },
    },
  });
  const net = diagram.nets!.find((n) => n.target.pin === "S")!;
  expect(view.routes?.[net.id][0].x).toBeGreaterThan(
    view.placements["cell:stage"].x + 150,
  );
  expect(view.routes?.[net.id][0].x).toBeLessThan(
    view.placements["cell:mux"].x,
  );
});
