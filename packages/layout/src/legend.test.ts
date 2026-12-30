import { expect, test } from "vitest";
import {
  busBranches,
  legendBindings,
  legendItemsFromComponents,
  legendSize,
  portBank,
  traceSignals,
  type ChipDiagram,
  type ChipLegend,
  type ChipView,
} from "@chipcanvas/core";
import { layoutDiagram } from "./index.js";

const diagram: ChipDiagram = {
  title: "Legend",
  components: ["a", "b", "c"].map((id, i) => ({
    id,
    label: id,
    layer: i,
    color: i ? "#abcdef" : "#fff",
  })),
  connections: [],
};
const legend: ChipLegend = {
  id: "domains",
  type: "categorical",
  columns: 2,
  position: { x: 1200, y: 600 },
  items: legendItemsFromComponents(diagram.components),
};

test("legend snapshots group explicit fills and use IDs for subsequent recoloring", () => {
  expect(legend.items.map((i) => i.componentIds)).toEqual([["a"], ["b", "c"]]);
  const recolored = {
    ...legend,
    visible: false,
    items: [legend.items[0], { ...legend.items[1], color: "#223344" }],
  };
  const bindings = legendBindings([recolored]);
  expect(bindings.get("b")?.color).toBe("#223344");
  expect(bindings.get("c")).toBe(bindings.get("b"));
  expect(diagram.components[1].color).toBe("#abcdef");
  expect(legendBindings([{ ...legend, type: "line" }]).size).toBe(0);
});

test("only visible legends affect layout extents and never become components", () => {
  const view: ChipView = {
    id: "a",
    kind: "clock-domain",
    placements: {},
    legends: [legend],
  };
  const size = legendSize(legend);
  const layout = layoutDiagram(diagram, {}, view);
  expect(layout.width).toBe(1200 + size.width + 48);
  expect(layout.height).toBe(600 + size.height + 48);
  expect(Object.keys(layout.positions)).toEqual(["a", "b", "c"]);
  expect(
    layoutDiagram(
      diagram,
      {},
      { ...view, legends: [{ ...legend, visible: false }] },
    ),
  ).toEqual(layoutDiagram(diagram));
  expect(legendSize({ ...legend, columns: 1 }).height).toBeGreaterThan(
    size.height,
  );
});

test("dense port banks and shared bus branches retain direction for signal tracing", () => {
  const { ports, nets } = portBank("a", "bottom", { x: 20, y: 120 }, 18, [
    { id: "rx", label: "RX", direction: "in" },
    { id: "io", label: "IO", direction: "inout" },
  ]);
  expect(ports[1].position).toEqual({ x: 38, y: 120 });
  expect(nets[1].arrow).toBe("both");
  const branches = busBranches(
    "bus",
    { componentId: "a" },
    [{ x: 15, y: 60 }],
    ["b", "c"].map((id, i) => ({
      id,
      target: { componentId: id },
      at: { x: 30 + i * 30, y: 60 },
    })),
  );
  expect(branches[0].busId).toBe(branches[1].busId);
  const trace = traceSignals(
    [...nets, ...branches],
    [{ portId: "io" }],
    "downstream",
  );
  expect([...trace.components]).toEqual(["a", "b", "c"]);
  expect(trace.ports.has("rx")).toBe(false);
  expect(traceSignals(nets, [{ componentId: "a" }], "upstream").ports).toEqual(
    new Set(["rx", "io"]),
  );
});
