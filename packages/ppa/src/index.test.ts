import { describe, expect, it } from "vitest";
import {
  areaTreemap,
  changePercent,
  createPpaReport,
  importPpaCsv,
  importPpaJson,
  type PpaRow,
} from "./index.js";

const row: PpaRow = {
  design: "RV",
  process: "28 nm",
  pvt: "TT",
  stage: "route",
  workload: "test",
  targetMHz: 1000,
  version: "v9",
  module: "CPU",
  fmaxMHz: 1100,
  dynamicMw: 2,
  leakageMw: 0.25,
  areaMm2: 0.3,
};

describe("PPA reports", () => {
  it("sums disjoint modules, preserving version order and measured Fmax", () => {
    const report = createPpaReport([
      row,
      { ...row, version: "v10", fmaxMHz: 1200 },
      { ...row, module: "DMA" },
    ]);
    expect(report.versions.map((v) => v.version)).toEqual(["v9", "v10"]);
    expect(report.versions[0]).toMatchObject({
      powerMw: 4.5,
      dynamicMw: 4,
      leakageMw: 0.5,
      areaMm2: 0.6,
      fmaxMHz: 1100,
    });
    expect(changePercent(4.5, 5)).toBeCloseTo(-10);
    expect(changePercent(1, 0)).toBeUndefined();
    expect(changePercent(1)).toBeUndefined();
  });
  it("converts units, accepts BOMs and preserves quoted commas", () => {
    const csv =
      '\uFEFFdesign,process,pvt,stage,workload,targetGHz,version,module,fmaxGHz,dynamicUw,leakageUw,areaUm2\r\nRV,28 nm,TT,route,test,1,v9,"CPU,0",1.1,2000,250,300000';
    expect(importPpaCsv(csv)).toEqual(
      importPpaJson(JSON.stringify([{ ...row, module: "CPU,0" }])),
    );
  });
  it.each([
    "process",
    "pvt",
    "stage",
    "workload",
    "targetMHz",
    "design",
  ] as const)("rejects mixed %s", (key) => {
    expect(() =>
      createPpaReport([
        row,
        {
          ...row,
          version: "next",
          [key]: key === "targetMHz" ? 2000 : "other",
        },
      ]),
    ).toThrow(key);
  });
  it("rejects ambiguous totals and invalid inputs", () => {
    expect(() => createPpaReport([row, row])).toThrow("重复");
    expect(() =>
      createPpaReport([row, { ...row, module: "DSP", fmaxMHz: 1101 }]),
    ).toThrow("fmaxMHz");
    expect(() => importPpaCsv("design,design\na,a")).toThrow("表头");
    expect(() => importPpaJson("{}")).toThrow("非空");
    expect(() => importPpaJson("[")).toThrow("JSON");
    expect(() =>
      importPpaJson(JSON.stringify([{ ...row, dynamicUw: 1 }])),
    ).toThrow("单位");
    for (const areaMm2 of [
      -1,
      null,
      undefined,
      "",
      NaN,
      Infinity,
      false,
      "5 mm2",
    ]) {
      expect(() =>
        importPpaJson(JSON.stringify([{ ...row, areaMm2 }])),
      ).toThrow("areaMm2");
    }
  });
  it("lays out proportional, non-overlapping tiles and skips zero areas", () => {
    const [run] = createPpaReport(
      [0, 1, 1, 12, 3, 8, 9].map((areaMm2, i) => ({
        ...row,
        areaMm2,
        module: String(i),
      })),
    ).versions;
    const tiles = areaTreemap(run);
    expect(tiles).toHaveLength(6);
    for (const [i, t] of tiles.entries()) {
      expect((t.width * t.height) / 10000).toBeCloseTo(
        run.modules[Number(t.module)].areaMm2 / run.areaMm2,
      );
      expect(t.x + t.width).toBeLessThanOrEqual(100.000001);
      expect(t.y + t.height).toBeLessThanOrEqual(100.000001);
      for (const u of tiles.slice(i + 1)) {
        expect(
          t.x + t.width <= u.x + 1e-6 ||
            u.x + u.width <= t.x + 1e-6 ||
            t.y + t.height <= u.y + 1e-6 ||
            u.y + u.height <= t.y + 1e-6,
        ).toBe(true);
      }
    }
    expect(
      areaTreemap(createPpaReport([{ ...row, areaMm2: 0 }]).versions[0]),
    ).toEqual([]);
  });
});
