import { test, expect } from "vitest";
import {
  createNoC,
  createSystolicArray,
  createAxiFabric,
  validateDiagram,
} from "./index.js";
test("mesh adjacency, ring closure and switch endpoints", () => {
  expect(
    createNoC({ topology: "mesh", rows: 3, columns: 4 }).nets,
  ).toHaveLength(17);
  expect(
    createNoC({ topology: "ring", count: 4 }).nets?.at(-1)?.target.componentId,
  ).toBe("R0");
  const crossbar = createNoC({ topology: "crossbar", count: 3 });
  expect(crossbar.nets).toHaveLength(6);
  expect(validateDiagram(crossbar)).toEqual([]);
  expect(() => createNoC({ topology: "ring", count: 1 })).toThrow();
});
test("systolic wavefront advances one diagonal per cycle", () => {
  const array = createSystolicArray({ rows: 3, columns: 4, cycle: 3 });
  expect(
    array.components.filter((c) => c.color === "#5bdfbc").map((c) => c.id),
  ).toEqual(["PE2", "PE5", "PE8"]);
  expect(array.nets?.filter((n) => n.label === "B")).toHaveLength(8);
});
test("AXI maps disjoint ranges and reverses response channels", () => {
  const target = { name: "ram", base: 0, size: 4096 };
  const options = { initiators: ["core"], targets: [target], dataWidth: 64 };
  const bus = createAxiFabric(options);
  expect(validateDiagram(bus)).toEqual([]);
  expect(bus.nets).toHaveLength(10);
  expect(bus.nets?.find((n) => n.id === "S0.R")?.source.componentId).toBe("S0");
  expect(() =>
    createAxiFabric({ ...options, targets: [target, target] }),
  ).toThrow(/Overlapping/);
});
