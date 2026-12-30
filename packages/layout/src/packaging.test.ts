import { test, expect } from "vitest";
import {
  sectionGeometry,
  createChiplet,
  type PackageSection,
} from "@chipcanvas/core";
import { layoutDiagram } from "./index.js";
test("joints respect die gaps and wires extend the bounds", () => {
  const part = { label: "test", color: "blue", x: 0, width: 50 };
  const section: PackageSection = {
    rows: [
      {
        height: 30,
        joint: "microbump",
        pitch: 20,
        parts: [part, { ...part, x: 70 }],
      },
      { height: 45, parts: [{ ...part, width: 120 }] },
    ],
    wires: [{ fromRow: 0, toRow: 1, fromX: 15, toX: 55, rise: 100 }],
  };
  const result = sectionGeometry(section);
  expect(result.rows[0].contacts).toEqual([15, 35, 85, 105]);
  expect(result.height).toBe(187);
  expect(
    layoutDiagram({
      title: "section",
      components: [],
      connections: [],
      packageSection: section,
    }).height,
  ).toBeGreaterThan(result.height);
  expect(() =>
    sectionGeometry({
      ...section,
      wires: [{ fromRow: 0, toRow: 1, fromX: 64, toX: 100 }],
    }),
  ).toThrow(/misses/);
});
test("chiplet positions are interposer-relative, and dies must fit", () => {
  const options = {
    title: "pkg",
    interposer: { label: "I", height: 126, width: 300 },
    dies: [
      {
        id: "h",
        label: "HBM",
        height: 80,
        width: 70,
        position: { x: 50, y: 30 },
      },
    ],
    links: [],
  };
  expect(createChiplet(options).components[0].position).toEqual({
    x: 80,
    y: 95,
  });
  expect(() =>
    createChiplet({
      ...options,
      interposer: { ...options.interposer, width: 100 },
    }),
  ).toThrow(/Invalid die/);
});
