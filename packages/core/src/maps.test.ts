import {
  waferDies,
  waferStats,
  heatScale,
  type ChipHeatmap,
  type ChipWafer,
} from "./maps.js";
import { test, expect } from "vitest";
test("only full dies count, yield excludes untested bins", () => {
  const wafer: ChipWafer = {
    diameter: 5,
    bins: {
      a: { result: "pass", color: "teal", label: "Good" },
      b: { result: "untested", color: "gray", label: "Skipped" },
      c: { result: "fail", color: "red", label: "Bad" },
    },
    dies: waferDies(5, (x) => (x === 0 ? "b" : x < 0 ? "a" : "c")),
  };
  expect(waferStats(wafer)).toMatchObject({ passed: 3, tested: 6, yield: 0.5 });
  expect(waferStats({ ...wafer, dies: [] }).yield).toBeNull();
  expect(() =>
    waferStats({ ...wafer, dies: [...wafer.dies, wafer.dies[0]] }),
  ).toThrow();
  expect(() =>
    waferStats({ ...wafer, dies: [{ x: 0, y: 0, bin: "z" }] }),
  ).toThrow();
  expect(waferDies(4, () => "a")).toHaveLength(4);
});
test("heat scale handles missing cells, uniform values, and fixed ranges", () => {
  const data: ChipHeatmap = {
    label: "Power",
    unit: "W",
    values: [
      [null, 0],
      [9, 1],
    ],
    range: [1, 8],
    palette: ["blue", "red"],
  };
  const scale = heatScale(data);
  expect(scale.peak).toEqual({ x: 0, y: 1 });
  expect(scale.color(9)).toBe("red");
  expect(scale.color(0)).toBe("blue");
  expect(scale.color(null)).not.toBe("blue");
  expect(
    heatScale({ ...data, values: [[2, 2]], range: undefined }).color(2),
  ).toBeDefined();
  expect(() => heatScale({ ...data, values: [[1], [2, 3]] })).toThrow();
  expect(() => heatScale({ ...data, values: [[NaN]] })).toThrow();
});
