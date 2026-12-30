import { expect, test } from "vitest";
import { type ChipDiagram } from "@chipcanvas/core";
import { layoutDiagram, projectHierarchy, netGeometries } from "./index.js";

const graph: ChipDiagram = {
  title: "Nested",
  modules: [
    { id: "top", label: "SoC" },
    { id: "child", label: "CPU", parentId: "top" },
  ],
  components: [
    { id: "a", label: "a", layer: 0, moduleId: "child" },
    { id: "b", label: "b", layer: 1, moduleId: "top" },
    { id: "out", label: "IO", layer: 2 },
  ],
  connections: [
    { id: "in", source: "a", target: "b" },
    { id: "cross", source: "b", target: "out" },
  ],
};
test("outermost module owns nested blocks, suppressing internal edges and manual routes", () => {
  const positions = layoutDiagram(graph).positions;
  const p = projectHierarchy(
    graph,
    positions,
    {
      id: "v",
      kind: "architecture",
      placements: {},
      routes: { cross: [{ x: 7, y: 7 }] },
    },
    { modules: new Set(["top", "child"]), groups: new Set() },
  );
  expect(p.diagram.components.map((c) => c.id)).toEqual(["out", "@module/top"]);
  expect(p.view?.routes?.cross).toBeUndefined();
  const nets = netGeometries(p.diagram, p.positions, p.view);
  expect(nets).toHaveLength(1);
  expect(nets[0].net.source).toEqual({ componentId: "@module/top" });
  expect(graph.components).toHaveLength(3);
  expect(positions.a).toBeDefined();
});
test("folded group hides descendants while preserving its own outline", () => {
  const groups = ["root", "middle", "leaf"].map((id, i, ids) => ({
    id,
    label: id,
    parentId: ids[i - 1],
    position: { x: i, y: i },
    width: 20,
    height: 20,
  }));
  const p = projectHierarchy({ ...graph, groups }, {}, undefined, {
    modules: new Set(),
    groups: new Set(["root"]),
  });
  expect(p.diagram.groups).toEqual([groups[0]]);
});
