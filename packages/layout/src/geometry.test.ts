import { describe, expect, it } from "vitest";
import {
  orderGroups,
  validateDiagram,
  type ChipDiagram,
  type ChipView,
  type ChipGroup,
} from "@chipcanvas/core";
import {
  createNetGeometryResolver,
  layoutDiagram,
  netGeometries,
  viewComponents,
} from "./index.js";

const diagram: ChipDiagram = {
  title: "Pins",
  components: [
    {
      id: "a",
      label: "A",
      layer: 0,
      width: 80,
      height: 50,
      pins: [{ name: "OUT", side: "right", offset: 12 }],
    },
    {
      id: "b",
      label: "B",
      layer: 1,
      width: 120,
      height: 60,
      pins: [
        { name: "IN", side: "left", offset: 8 },
        { name: "IO", side: "right", offset: 51 },
      ],
    },
  ],
  connections: [],
  nets: [
    {
      id: "wire",
      source: { componentId: "a", pin: "OUT" },
      target: { componentId: "b", pin: "IN" },
    },
  ],
};
const wire = diagram.nets![0];
const positions = { a: { x: 10, y: 15 }, b: { x: 300, y: 100 } };
const view: ChipView = { id: "v", kind: "architecture", placements: positions };

describe("netGeometries", () => {
  it("keeps named pins on both ends of an orthogonal wire", () => {
    expect(netGeometries(diagram, positions)[0].path).toBe(
      "M 90 27 L 195 27 L 195 108 L 300 108",
    );
  });
  it("uses a right target pin and the view size and route", () => {
    const resized = {
      ...view,
      placements: { ...positions, b: { ...positions.b, width: 140 } },
      routes: { wire: [{ x: 480, y: 151 }] },
    };
    const data = {
      ...diagram,
      nets: [
        {
          ...wire,
          target: { componentId: "b", pin: "IO" },
          route: [{ x: 777, y: 123 }],
        },
      ],
    };
    expect(netGeometries(data, positions, resized)[0].path).toBe(
      "M 90 27 L 480 27 L 480 151 L 440 151",
    );
    expect(viewComponents(data, resized)[1].width).toBe(140);
    expect(layoutDiagram(data, {}, resized).width).toBe(488);
    expect(diagram.components[1].width).toBe(120);
  });
  it("retains the legacy midpoint defaults on components without a pin", () => {
    const data = {
      ...diagram,
      nets: [],
      connections: [{ id: "wire", source: "a", target: "b" }],
    };
    expect(netGeometries(data, positions)[0].path).toBe(
      "M 90 40 L 195 40 L 195 130 L 300 130",
    );
  });
  it("honors pins and the view control point on curves", () => {
    const data = {
      ...diagram,
      nets: [{ ...wire, curve: true, route: [{ x: 1, y: 2 }] }],
    };
    const [geometry] = netGeometries(data, positions, {
      ...view,
      routes: { wire: [{ x: 120, y: 60 }] },
    });
    expect(geometry.path).toBe("M 90 27 Q 120 60 300 108");
    expect(geometry.labelPoint).toEqual({ x: 157.5, y: 63.75 });
  });
  it("omits hidden components and their wires without changing the design", () => {
    const hidden = {
      ...view,
      placements: { ...positions, b: { ...positions.b, visible: false } },
    };
    expect(layoutDiagram(diagram, {}, hidden).positions).toEqual({
      a: positions.a,
    });
    expect(netGeometries(diagram, positions, hidden)).toEqual([]);
    expect(validateDiagram(diagram)).toEqual([]);
  });
  it("keeps symbol and port coordinates when routing to pins", () => {
    const data: ChipDiagram = {
      ...diagram,
      ports: [
        { id: "p", label: "P", side: "left", position: { x: 0, y: 108 } },
      ],
      symbols: [{ id: "s", kind: "terminal", position: { x: 500, y: 151 } }],
      nets: [
        { ...wire, source: { portId: "p" } },
        {
          id: "out",
          source: { componentId: "b", pin: "IO" },
          target: { symbolId: "s" },
        },
      ],
    };
    expect(netGeometries(data, positions).map((g) => g.path)).toEqual([
      "M 0 108 L 150 108 L 300 108",
      "M 420 151 L 460 151 L 500 151",
    ]);
  });
});

describe("validateDiagram", () => {
  it.each([
    [{ componentId: "b", pin: "BAD" }, "unknown-pin"],
    [{ componentId: "missing" }, "invalid-endpoint"],
    [{ portId: "missing" }, "invalid-endpoint"],
    [{ symbolId: "missing" }, "invalid-endpoint"],
    [{ componentId: "a", portId: "x" }, "invalid-endpoint"],
    [{}, "invalid-endpoint"],
  ] as const)(
    "rejects %j instead of silently connecting to a midpoint",
    (target, code) => {
      const data = { ...diagram, nets: [{ ...wire, target }] };
      expect(validateDiagram(data)).toMatchObject([
        { path: "nets.wire.target", code },
      ]);
      expect(netGeometries(data, positions)).toEqual([]);
    },
  );
  const group = (id: string, parentId?: string): ChipGroup => ({
    id,
    parentId,
    label: id,
    width: 10,
    height: 10,
    position: positions.a,
  });
  it("orders parents first and terminates on cyclic hierarchies", () => {
    const groups = [
      group("leaf", "parent"),
      group("parent"),
      group("a", "b"),
      group("b", "a"),
      group("lost", "gone"),
    ];
    const ordered = orderGroups(groups).map((g) => g.id);
    expect(ordered.indexOf("parent")).toBeLessThan(ordered.indexOf("leaf"));
    expect(validateDiagram({ ...diagram, groups })).toMatchObject([
      { code: "cycle" },
      { code: "missing-parent", id: "gone" },
    ]);
  });
  it("reports duplicate ids in the same collection", () => {
    expect(validateDiagram({ ...diagram, nets: [wire, wire] })).toEqual([
      { code: "duplicate-id", id: "wire", path: "nets" },
    ]);
  });
});

it("refreshes only affected paths and safely drops and restores missing endpoints", () => {
  const graph = {
    ...diagram,
    nets: [
      wire,
      {
        id: "loop",
        curve: true,
        source: { componentId: "a" },
        target: { componentId: "a" },
      },
    ],
  };
  const resolve = createNetGeometryResolver(graph);
  const initial = resolve(positions);
  const moved = { ...positions, b: { x: 400, y: 200 } };
  const updated = resolve(moved);
  expect(updated[0]).not.toBe(initial[0]);
  expect(updated[1]).toBe(initial[1]);
  expect(updated).toEqual(netGeometries(graph, moved));
  expect(resolve({ a: positions.a })).toEqual([initial[1]]);
  expect(resolve(positions)).toEqual(initial);
});

describe("architecture arrowheads", () => {
  const blocks: ChipDiagram = {
    ...diagram,
    nets: [],
    connections: [
      { id: "link", source: "a", target: "b", bus: true, arrow: true },
    ],
  };
  it("updates the entry face when the target moves behind or below the source", () => {
    const resolve = createNetGeometryResolver(blocks, view);
    const a = { x: 300, y: 200 };
    const [reverse] = resolve({ a, b: { x: 20, y: 195 } });
    expect(reverse.path).toBe("M 300 225 L 140 225");
    expect(reverse.net.arrow).toBe(true);
    expect(resolve({ a, b: { x: 280, y: 400 } })[0].path).toBe(
      "M 340 250 L 340 400",
    );
    expect(resolve({ a, b: { x: 280, y: 50 } })[0].path).toBe(
      "M 340 200 L 340 110",
    );
  });
  it("enters perpendicular to a vertical target even with an offset bend", () => {
    const data = {
      ...blocks,
      connections: [],
      nets: [
        {
          id: "link",
          source: { componentId: "a", side: "bottom" as const },
          target: { componentId: "b", side: "top" as const },
        },
      ],
    };
    expect(netGeometries(data, positions, view)[0].path).toBe(
      "M 50 65 L 50 82.5 L 360 82.5 L 360 100",
    );
    expect(
      netGeometries(data, positions, {
        ...view,
        routes: { link: [{ x: 260, y: 80 }] },
      })[0].path,
    ).toBe("M 50 65 L 50 80 L 260 80 L 360 80 L 360 100");
  });
  it("approaches a fixed left pin from outside after dragging past its driver", () => {
    const resolve = createNetGeometryResolver(diagram, view);
    resolve(positions);
    const moved = resolve({ a: { x: 350, y: 100 }, b: { x: 100, y: 100 } });
    expect(moved[0].path).toBe(
      "M 430 112 L 448 112 L 448 82 L 82 82 L 82 108 L 100 108",
    );
  });
  it("keeps a visible final segment for ports flush with the block", () => {
    const data: ChipDiagram = {
      ...blocks,
      ports: [
        { id: "io", side: "left", label: "IO", position: { x: 10, y: 36 } },
      ],
      connections: [
        { id: "in", source: "io", target: "a" },
        { id: "out", source: "a", target: "io", arrow: false },
      ],
    };
    const [input, output] = netGeometries(data, positions);
    expect(input.path).toBe("M -8 36 L 10 36");
    expect(output.path).toBe("M 10 36 L -8 36");
    expect(output.net.arrow).toBe(false);
  });
});
