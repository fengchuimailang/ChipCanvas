import { expect, test } from "vitest";
import { addressAt, createProject, parseProject } from "@chipcanvas/core";
import { mcuTemplateIds, mcuTemplates } from "./templates.js";
import { analyzeMcu, frameLayout } from "./derive.js";
import { clockEdges, spiTiming } from "./timing.js";

test.each(mcuTemplateIds)("%s round trips as an editable project", (id) => {
  const { diagram, view } = mcuTemplates[id];
  const json = JSON.stringify(createProject(diagram, view));
  expect(parseProject(json)).toEqual(JSON.parse(json));
});
test("clock path ignores disabled inputs, handles cycles and missing drivers", () => {
  const d = structuredClone(mcuTemplates["clock-path"].diagram);
  expect(analyzeMcu(d).rates.get("per")).toBe(20);
  d.components.find((c) => c.id === "mux")!.selectPin = "1";
  const chosen = analyzeMcu(d);
  expect(chosen.selected.has("rc-mux")).toBe(true);
  expect(chosen.inactive.has("pll-mux")).toBe(true);
  expect(chosen.rates.get("per")).toBe(1);
  const source = d.nets!.find((n) => n.id === "rc-mux")!;
  source.source.componentId = "per";
  expect(analyzeMcu(d).rates.get("per")).toBeNull();
  d.nets = d.nets!.filter((n) => n !== source);
  expect(analyzeMcu(d).rates.get("cpu")).toBeNull();
});
test("IRQ priority excludes masked channels and breaks ties by channel number", () => {
  const d = structuredClone(mcuTemplates["irq-router"].diagram);
  expect(analyzeMcu(d).winner).toBe("irq1");
  d.components[0].irq!.priority = 1;
  expect(analyzeMcu(d).winner).toBe("irq0");
  for (const c of d.components) if (c.irq) c.irq.masked = true;
  expect(analyzeMcu(d).winner).toBeUndefined();
});
test("DMA supports fixed, decrementing and wide addresses", () => {
  const { components } = mcuTemplates["dma-transfer"].diagram;
  expect(addressAt(components[2].address!, 7)).toBe(0x40001000n);
  expect(
    addressAt({ start: "0x10000000000000001", stride: -4, count: 8 }, 7),
  ).toBe(0xffffffffffffffe5n);
});
test.each([0, 1, 2, 3])(
  "SPI mode %i uses matching idle level and sampling edge",
  (mode) => {
    const timing = spiTiming(mode),
      clk = timing.signals[1];
    expect(clk.initial).toBe(mode >= 2 ? "high" : "low");
    expect(clk.transitions).toHaveLength(16);
    expect(timing.markers?.map((m) => m.at)).toEqual(
      clk.transitions?.filter((_, i) => i % 2 === mode % 2).map((e) => e.at),
    );
    expect(timing.signals[2].transitions![0].at).toBe(
      timing.markers![0].at - 0.5,
    );
  },
);
test("clock generator validates duty cycle and spacing", () => {
  expect(clockEdges(0, 4, 2, 0.25, true).map((e) => e.at)).toEqual([
    0, 3, 4, 7,
  ]);
  expect(() => clockEdges(0, 1, 2, 1, false)).toThrow();
  expect(() => spiTiming(4)).toThrow();
});
test("frame scales widths, keeps one-bit fields legible and preserves offsets", () => {
  const f = frameLayout(mcuTemplates["lin-frame"].diagram.frame!);
  expect(f.total).toBe(64);
  expect(f.fields.map((c) => c.start)).toEqual([0, 13, 14, 24, 34, 44, 54]);
  expect(f.fields[1].width).toBeGreaterThanOrEqual(76);
  expect(f.fields.reduce((sum, c) => sum + c.width, 0)).toBeCloseTo(f.width);
});
