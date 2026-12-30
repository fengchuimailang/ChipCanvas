import { describe, expect, it } from "vitest";
import { normalizeNets, type ChipDiagram } from "@chipcanvas/core";
import {
  ballMapSize,
  connectionPath,
  layoutDiagram,
  placementsFromPositions,
  polylinePath,
  registerSize,
  routePoints,
  stackSize,
  timingSize,
} from "./index.js";

describe("layoutDiagram", () => {
  it("places components by declared layer and order", () => {
    const diagram: ChipDiagram = {
      title: "test",
      components: [
        { id: "b", label: "B", layer: 1, order: 1 },
        { id: "a", label: "A", layer: 0 },
      ],
      connections: [],
    };

    const result = layoutDiagram(diagram);

    expect(result.positions.a.x).toBeLessThan(result.positions.b.x);
    expect(result.width).toBeGreaterThan(0);
    expect(result.height).toBeGreaterThan(0);
  });

  it("sizes pin-only package diagrams from group bounds", () => {
    const diagram: ChipDiagram = {
      title: "pinout",
      groups: [
        {
          id: "body",
          label: "",
          position: { x: 270, y: 120 },
          width: 220,
          height: 300,
        },
      ],
      ports: [
        {
          id: "vos",
          label: "VOS",
          side: "left",
          pin: 8,
          position: { x: 270, y: 160 },
        },
      ],
      components: [],
      connections: [],
    };

    const result = layoutDiagram(diagram);

    expect(result.positions).toEqual({});
    expect(result.width).toBe(538);
    expect(result.height).toBe(468);
  });
});

describe("extended diagram elements", () => {
  it("sizes timing-only diagrams from waveform bounds", () => {
    const diagram: ChipDiagram = {
      title: "timing",
      components: [],
      connections: [],
      timing: {
        id: "t",
        duration: 10,
        scale: 60,
        signals: [{ id: "clk", label: "CLK", initial: "low" }],
      },
    };

    const result = layoutDiagram(diagram);

    expect(timingSize(diagram.timing!)).toEqual({ width: 744, height: 120 });
    expect(result.width).toBe(24 + 744 + 48);
    expect(result.height).toBe(24 + 120 + 48);
  });

  it("sizes ball-map, register and stack diagrams", () => {
    const diagram: ChipDiagram = {
      title: "mixed",
      components: [],
      connections: [],
      ballMaps: [
        {
          id: "bga",
          position: { x: 100, y: 100 },
          rows: ["A", "B"],
          columns: [1, 2],
          balls: [],
        },
      ],
      registers: [
        {
          id: "ctrl",
          label: "CTRL",
          position: { x: 50, y: 300 },
          bits: [{ name: "EN", from: 0, to: 0 }],
        },
      ],
      stacks: [
        {
          id: "stack",
          position: { x: 400, y: 40 },
          layers: [{ id: "a", label: "A" }],
        },
      ],
    };

    const result = layoutDiagram(diagram);

    expect(ballMapSize(diagram.ballMaps![0])).toEqual({
      width: 144,
      height: 144,
    });
    expect(registerSize(diagram.registers![0])).toEqual({
      width: 640,
      height: 40,
    });
    expect(stackSize(diagram.stacks![0])).toEqual({ width: 294, height: 88 });
    expect(result.width).toBe(400 + 294 + 48);
    expect(result.height).toBe(300 + 40 + 48);
  });
});

describe("routePoints", () => {
  it("keeps every waypoint including single-point routes", () => {
    expect(
      routePoints({ x: 0, y: 0 }, [{ x: 40, y: 20 }], { x: 80, y: 20 }),
    ).toEqual([
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 20 },
      { x: 80, y: 20 },
    ]);
  });

  it("falls back to a midpoint elbow without a route", () => {
    expect(routePoints({ x: 0, y: 0 }, undefined, { x: 80, y: 40 })).toEqual([
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 40 },
      { x: 80, y: 40 },
    ]);
  });

  it("does not duplicate aligned or repeated points", () => {
    expect(
      routePoints(
        { x: 0, y: 0 },
        [
          { x: 40, y: 0 },
          { x: 40, y: 0 },
        ],
        { x: 40, y: 0 },
      ),
    ).toEqual([
      { x: 0, y: 0 },
      { x: 40, y: 0 },
    ]);
  });
});

describe("connectionPath", () => {
  it("creates an orthogonal path for rightward layouts", () => {
    expect(connectionPath({ x: 10, y: 20 }, 100, { x: 200, y: 60 }, 80)).toBe(
      "M 110 20 H 155 V 60 H 200",
    );
  });
});

describe("view and net model", () => {
  it("normalizes legacy connections into endpoint references", () => {
    const diagram: ChipDiagram = {
      title: "test",
      components: [{ id: "cpu", label: "CPU", layer: 0 }],
      ports: [
        { id: "clk", label: "CLK", side: "left", position: { x: 0, y: 0 } },
      ],
      connections: [
        { id: "clock", source: "clk", target: "cpu", kind: "clock" },
      ],
    };

    expect(normalizeNets(diagram)[0]).toMatchObject({
      source: { portId: "clk" },
      target: { componentId: "cpu" },
    });
  });

  it("references symbol endpoints in legacy connections", () => {
    const diagram: ChipDiagram = {
      title: "test",
      symbols: [{ id: "l", kind: "inductor", position: { x: 0, y: 0 } }],
      components: [{ id: "ic", label: "IC", layer: 0 }],
      connections: [{ id: "sw-l", source: "ic", target: "l" }],
    };

    expect(normalizeNets(diagram)[0]).toMatchObject({
      source: { componentId: "ic" },
      target: { symbolId: "l" },
    });
  });

  it("preserves explicit routes and view placements", () => {
    const route = [
      { x: 0, y: 0 },
      { x: 20, y: 0 },
      { x: 20, y: 40 },
    ];
    expect(polylinePath(route)).toBe("M 0 0 L 20 0 L 20 40");
    const view = {
      id: "architecture",
      kind: "architecture" as const,
      placements: {},
    };
    expect(
      placementsFromPositions({ cpu: { x: 10, y: 20 } }, view).placements.cpu,
    ).toEqual({ x: 10, y: 20 });
  });
});
