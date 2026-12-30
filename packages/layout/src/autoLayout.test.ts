import { test, expect } from "vitest";
import { type ChipDiagram } from "@chipcanvas/core";
import { autoLayout } from "./index.js";
const diagram: ChipDiagram = {
  title: "DAG",
  components: ["z", "b", "a", "c"].map((id) => ({
    id,
    label: id,
    layer: 0,
    position: { x: 0, y: 0 },
  })),
  connections: [
    { id: "ab", source: "a", target: "b" },
    { id: "bc", source: "b", target: "c" },
  ],
};
test("automatic layering follows dependencies, also in vertical mode", () => {
  const p = autoLayout(diagram);
  expect(p.b.x).toBeGreaterThan(p.a.x);
  expect(p.c.x).toBeGreaterThan(p.b.x);
  expect(p.z.x).toEqual(p.a.x);
  expect(p.z.y).not.toEqual(p.a.y);
  const q = autoLayout(diagram, { direction: "down" });
  expect(q.c.y).toBeGreaterThan(q.b.y);
  expect(diagram.components[0].position).toEqual({ x: 0, y: 0 });
});
test("automatic layout avoids locks and skips hidden blocks", () => {
  const p = autoLayout(
    diagram,
    {},
    {
      id: "v",
      kind: "architecture",
      placements: {
        z: { x: 48, y: 48, locked: true, height: 200 },
        c: { x: 1, y: 1, visible: false },
      },
    },
  );
  expect(p.z).toEqual({ x: 48, y: 48 });
  expect(p.a.y).toBeGreaterThanOrEqual(248);
  expect(p.c).toBeUndefined();
});
test("feedback, self-loops and parallel edges have a stable layout", () => {
  const cyclic = {
    ...diagram,
    connections: [
      ...diagram.connections!,
      { id: "cb", source: "c", target: "b" },
      { id: "bb", source: "b", target: "b" },
      { id: "bc2", source: "b", target: "c" },
    ],
  };
  const p = autoLayout(cyclic);
  expect(p).toEqual(autoLayout(cyclic));
  expect(Object.keys(p)).toHaveLength(4);
  expect(p.c.x).toBeGreaterThan(p.b.x);
});
