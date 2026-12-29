import { describe, expect, it } from "vitest";
import {
  compareDesigns,
  compareModuleCoverage,
  createPpaReport,
  filterDesigns,
  importPpaCsv,
  importPpaJson,
  paretoFront,
  type PpaRow,
  type PpaVersion,
} from "./index.js";

const row: PpaRow = {
  design: "RV",
  process: "28nm",
  stage: "route",
  workload: "test",
  pvt: "TT",
  targetMHz: 1200,
  version: "a",
  module: "core",
  areaMm2: 0.1,
  dynamicMw: 20,
  leakageMw: 0,
  fmaxMHz: 1000,
};
const run = createPpaReport([row]).versions[0];
const runs = [
  run,
  { ...run, version: "b", areaMm2: 0.2, fmaxMHz: 1300 },
  { ...run, version: "c", powerMw: 24, fmaxMHz: 1100 },
  { ...run, version: "d", powerMw: 25, fmaxMHz: 1100 },
  { ...run, version: "e", areaMm2: 0.2, fmaxMHz: 1300 },
];
const names = (items: PpaVersion[]) => items.map((v) => v.version);

describe("design space", () => {
  it("distinguishes 2D from 3D dominance, retains ties and input order", () => {
    expect(names(paretoFront(runs))).toEqual(["a", "b", "c", "e"]);
    expect(names(paretoFront(runs, "power-frequency"))).toEqual(["b", "e"]);
    expect(names(paretoFront(runs, "area-power"))).toEqual(["a"]);
    expect(names(paretoFront(runs, "area-frequency"))).toEqual([
      "b",
      "c",
      "d",
      "e",
    ]);
    expect(paretoFront([])).toEqual([]);
  });
  it("matches direct pairwise dominance on a grid with repeated values", () => {
    const grid = Array.from({ length: 300 }, (_, i) => ({
      ...run,
      version: String(i),
      powerMw: i % 17,
      areaMm2: (i * 11) % 19,
      fmaxMHz: ((i * 7) % 23) + 1,
    }));
    for (const mode of [
      "power-frequency",
      "area-frequency",
      "area-power",
      "ppa",
    ] as const) {
      const cost = (r: PpaVersion) => [
        mode === "area-frequency" ? 0 : r.powerMw,
        mode === "power-frequency" ? 0 : r.areaMm2,
        mode === "area-power" ? 0 : -r.fmaxMHz,
      ];
      const expected = grid.filter(
        (r) =>
          !grid.some((s) => {
            const a = cost(s),
              b = cost(r);
            return a.every((v, i) => v <= b[i]) && a.some((v, i) => v < b[i]);
          }),
      );
      expect(paretoFront(grid, mode)).toEqual(expected);
    }
  });
  it("filters before recomputing the frontier and includes exact boundaries", () => {
    const subset = filterDesigns(runs, {
      maxAreaMm2: 0.1,
      minFmaxMHz: 1000,
      maxPowerMw: 24,
    });
    expect(names(paretoFront(subset, "power-frequency"))).toEqual(["a", "c"]);
    expect(filterDesigns(runs, { maxPowerMw: 0 })).toEqual([]);
    expect(() => filterDesigns(runs, { maxPowerMw: NaN })).toThrow();
    const noisy = { ...run, areaMm2: 0.1 + 0.2 };
    expect(filterDesigns([noisy], { maxAreaMm2: 0.3 })).toHaveLength(1);
    expect(paretoFront([noisy, { ...run, areaMm2: 0.3 }])).toHaveLength(2);
  });
  it("reports signed baseline differences including zero denominators", () => {
    const [result] = compareDesigns([{ ...runs[1], leakageMw: 1 }], run);
    expect(result.areaMm2).toMatchObject({ improved: false, percent: 100 });
    expect(result.fmaxMHz).toMatchObject({ improved: true, percent: 30 });
    expect(result.powerMw).toMatchObject({ improved: undefined, percent: 0 });
    expect(result.leakageMw).toMatchObject({
      improved: false,
      percent: undefined,
      delta: 1,
    });
  });
  it("reads per-version design parameters from JSON and CSV", () => {
    const full = { ...row, "param.pipeline": 4, "param.cache": "16 KiB" };
    const csv =
      Object.keys(full).join(",") + "\n" + Object.values(full).join(",");
    const report = importPpaJson(JSON.stringify([full]));
    expect(importPpaCsv(csv)).toEqual(report);
    expect(report.versions[0].parameters).toEqual({
      pipeline: "4",
      cache: "16 KiB",
    });
    expect(
      filterDesigns([...runs, ...report.versions], {
        parameters: { pipeline: "4", cache: "16 KiB" },
      }),
    ).toEqual(report.versions);
    expect(() =>
      createPpaReport([full, { ...full, module: "ram", "param.pipeline": 5 }]),
    ).toThrow("设计参数不一致");
    expect(() => createPpaReport([{ ...full, "param.": 1 }])).toThrow(
      "设计参数无效",
    );
  });
});

it("checks module sets independent of order, including equal-sized substitutions", () => {
  const make = (version: string, ...modules: string[]) => ({
    ...run,
    version,
    modules: modules.map((module) => ({ ...row, module })),
  });
  expect(compareModuleCoverage([])).toEqual([]);
  expect(
    compareModuleCoverage([
      make("A", "CPU", "DSP"),
      make("B", "DSP", "CPU"),
      make("C", "GPU", "CPU"),
      make("D", "CPU"),
    ]),
  ).toEqual([
    { version: "C", reference: "A", missing: ["DSP"], added: ["GPU"] },
    { version: "D", reference: "A", missing: ["DSP"], added: [] },
  ]);
});
