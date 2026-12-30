import { describe, expect, test } from "vitest";
import {
  diagramKinds,
  engines,
  createProject,
  parseProject,
  graphPolicy,
  drawingLayers,
} from "@chipcanvas/core";
import {
  createTemplate,
  diagramCatalog,
  examples,
  templateRegistry,
  variantIds,
  templateProject,
} from "./index.js";
import { drawingForView } from "../memory/index.js";

describe("catalog", () => {
  test("every scene belongs to one type, one template and one variant", () => {
    expect(diagramCatalog.map((d) => d.kind)).toEqual(diagramKinds);
    expect(new Set(diagramCatalog.map((d) => d.engine))).toEqual(
      new Set(engines),
    );
    expect(diagramCatalog.every((t) => t.templates.length > 0)).toBe(true);
    const flat = templateRegistry.flatMap((t) => t.variants.map((v) => v.id));
    expect(flat.sort()).toEqual(Object.keys(examples).sort());
  });
  test.each(variantIds)("creates independent editable %s projects", (id) => {
    const a = createTemplate(id);
    const b = createTemplate(a.view.template!, id);
    expect(b).toEqual(a);
    expect(b.diagram.components).not.toBe(a.diagram.components);
    expect(b.view.placements).not.toBe(a.view.placements);
    const p = templateProject(b, id);
    expect(parseProject(JSON.stringify(p)).views[0].variant).toBe(id);
  });
  test("sheet templates render their own views and the register board splits into editable rows", () => {
    for (const id of ["register-fields", "memory-map", "register-map"]) {
      const p = templateProject(createTemplate(id), id);
      expect(p.views.length).toBe(id === "register-fields" ? 3 : 1);
      for (const view of p.views)
        expect(
          drawingForView(p.diagram, view)?.[0].marks.length,
        ).toBeGreaterThan(0);
    }
  });
  test("equivalent block views share routing but keep their intended markers", () => {
    const a = createTemplate("gpio-mux").view,
      b = createTemplate("tms570").view;
    expect(a.kind).toBe(b.kind);
    expect(graphPolicy(a).avoidObstacles).toBe(true);
    expect(graphPolicy(b).avoidObstacles).toBe(true);
    expect(graphPolicy(a).arrows).toBe("signals");
    expect(graphPolicy(b).arrows).toBe("all");
    const migrated = parseProject(
      JSON.stringify(
        createProject(
          { title: "previous", components: [] },
          { ...b, legends: [], kind: "multiplexing" as typeof b.kind },
        ),
      ),
    );
    expect(graphPolicy(migrated.views[0])).toEqual(graphPolicy(a));
  });
  test("invalid combinations fail without falling back to a different scene", () => {
    expect(() => createTemplate("noc", "congestion")).toThrow(/变体/);
    expect(() => createTemplate("heatmap", "thermal", { mode: 1 })).toThrow(
      /SPI/,
    );
    expect(() => createTemplate("unknown")).toThrow(/模板/);
    expect(() =>
      createTemplate("spi", undefined, { bits: 4, data: "10" }),
    ).toThrow(/位宽/);
  });
  test("a custom SPI word determines the cycle count, levels and times", () => {
    const { diagram } = createTemplate("spi", "spi-modes", {
      mode: 3,
      bits: 4,
      period: 0.25,
      data: "A",
      transfer: "write",
    });
    const timing = diagram.timing!;
    expect(timing.signals[1].initial).toBe("high");
    expect(
      timing.signals[2].transitions!.map((t) => t.label).slice(0, 4),
    ).toEqual(["1", "0", "1", "0"]);
    expect(timing.signals[3].transitions).toHaveLength(0);
    expect(timing.markers!.map((m) => m.at)).toEqual([0.5, 0.75, 1, 1.25]);
    expect(timing.duration).toBe(1.75);
    expect(
      drawingLayers({
        ...diagram,
        heatmap: examples.thermal.diagram.heatmap,
      }).map((l) => l.kind),
    ).toEqual(["heatmap", "timing"]);
  });
});
