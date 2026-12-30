import { describe, expect, it } from "vitest";
import { type ChipDiagram, type ChipView, type Point } from "@chipcanvas/core";
import { createNetGeometryResolver, netGeometries } from "./index.js";

const diagram: ChipDiagram = {
  title: "Obstacle routing",
  components: ["a", "b", "wall", "other"].map((id) => ({
    id,
    label: id,
    width: 80,
    height: 60,
    layer: 0,
  })),
  connections: [{ id: "ab", source: "a", target: "b", bus: true }],
};
const endpoints = { a: { x: 20, y: 100 }, b: { x: 450, y: 100 } };
const blocked = { ...endpoints, wall: { x: 220, y: 100 } };
const direct = "M 100 130 L 450 130";

function points(path: string) {
  return path
    .split(/[ML] /)
    .slice(1)
    .map((s) => {
      const [x, y] = s.trim().split(" ").map(Number);
      return { x, y };
    });
}

function expectClear(path: string, box: Point, width = 80, height = 60) {
  const line = points(path);
  expect(line.length).toBeGreaterThan(1);
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i];
    expect(a.x === b.x).not.toBe(a.y === b.y);
    expect(
      Math.max(a.x, b.x) <= box.x ||
        Math.min(a.x, b.x) >= box.x + width ||
        Math.max(a.y, b.y) <= box.y ||
        Math.min(a.y, b.y) >= box.y + height,
    ).toBe(true);
  }
}

describe("automatic architecture routes", () => {
  it("reroutes a bus as unrelated obstacles move onto and away from the path", () => {
    const resolve = createNetGeometryResolver(diagram);
    const [before] = resolve(endpoints);
    expect(before.path).toBe(direct);
    const [around] = resolve(blocked);
    expectClear(around.path, blocked.wall);
    expect(around.labelPoint).not.toEqual(before.labelPoint);
    expect(resolve({ ...blocked, other: { x: 600, y: 300 } })[0]).toBe(around);
    const other = { x: 180, y: points(around.path)[2].y - 30 };
    const [moved] = resolve({ ...blocked, other });
    expectClear(moved.path, other);
    expectClear(moved.path, blocked.wall);
    expect(moved).toEqual(netGeometries(diagram, { ...blocked, other })[0]);
    expect(resolve(blocked)[0]).toEqual(around);
    expect(resolve({ ...endpoints, wall: { x: 240, y: 500 } })[0]).toEqual(
      before,
    );
  });

  it("keeps the end segments normal to vertical faces and stays on canvas", () => {
    const positions = {
      a: { x: 0, y: 0 },
      b: { x: 0, y: 420 },
      wall: { x: 0, y: 190 },
    };
    const [wire] = netGeometries(diagram, positions);
    expectClear(wire.path, positions.wall);
    const line = points(wire.path);
    expect(line[0]).toEqual({ x: 40, y: 60 });
    expect(line[1].x).toBe(40);
    expect(line.at(-2)!.x).toBe(40);
    expect(line.at(-1)).toEqual({ x: 40, y: 420 });
    expect(Math.min(...line.map((p) => p.x))).toBeGreaterThanOrEqual(0);
  });

  it("widens the search for a locked wall using the visible placement size", () => {
    const positions = {
      a: { x: 20, y: 230 },
      b: { x: 450, y: 230 },
      wall: { x: 220, y: 50 },
    };
    const view: ChipView = {
      id: "wide",
      kind: "architecture",
      placements: {
        wall: { ...positions.wall, locked: true, height: 500 },
      },
    };
    const [wire] = netGeometries(diagram, positions, view);
    expectClear(wire.path, positions.wall, 80, 500);
    expect(points(wire.path).some((p) => p.y < 50)).toBe(true);
    expect(netGeometries(diagram, positions)[0].path).toBe(
      "M 100 260 L 450 260",
    );
    expect(
      netGeometries(diagram, blocked, {
        ...view,
        placements: { wall: { ...blocked.wall, visible: false } },
      })[0].path,
    ).toBe(direct);
  });

  it("leaves explicit waypoints, curves, and other view kinds alone", () => {
    const net = {
      id: "ab",
      source: { componentId: "a" },
      target: { componentId: "b" },
    };
    const waypoints = [{ x: 245, y: 130 }];
    const view: ChipView = {
      id: "v",
      kind: "architecture",
      placements: {},
      routes: { ab: waypoints },
    };
    const cases: [ChipDiagram, ChipView?][] = [
      [diagram, view],
      [{ ...diagram, nets: [{ ...net, route: waypoints }] }],
      [{ ...diagram, nets: [{ ...net, curve: true }] }],
      [diagram, { id: "rtl", kind: "rtl", placements: {} }],
    ];
    for (const [data, kind] of cases)
      expect(netGeometries(data, blocked, kind)).toEqual(
        netGeometries(data, endpoints, kind),
      );
  });

  it("routes from an external port and adapts to narrow or impossible gaps", () => {
    const data: ChipDiagram = {
      ...diagram,
      ports: [
        { id: "p", label: "P", position: { x: 5, y: 130 }, side: "left" },
      ],
      connections: [{ id: "pb", source: "p", target: "b" }],
    };
    const [port] = netGeometries(data, { b: endpoints.b, wall: blocked.wall });
    expectClear(port.path, blocked.wall);
    expect(points(port.path)[0]).toEqual({ x: 5, y: 130 });
    const wall = { x: 110, y: 100 };
    expectClear(netGeometries(diagram, { ...endpoints, wall })[0].path, wall);
    const [trapped] = netGeometries(diagram, {
      ...endpoints,
      wall: { x: 75, y: 100 },
    });
    expect(trapped.path).toBe(direct);
  });
});
