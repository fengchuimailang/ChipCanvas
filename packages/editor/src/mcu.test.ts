import { expect, test } from "vitest";
import { createProject } from "@chipcanvas/core";
import { mcuTemplates, type McuTemplateId } from "@chipcanvas/diagrams";
import { editProject } from "./index.js";
import { operations } from "./schema.js";

function sample(id: McuTemplateId) {
  const { diagram, view } = mcuTemplates[id];
  return createProject(structuredClone(diagram), structuredClone(view));
}
test("timing commands validate chronology and interval bounds before replacing a project", () => {
  const p = sample("i2c-transfer"),
    timing = structuredClone(p.diagram.timing!);
  timing.signals[0].transitions![0].at = 2;
  expect(() =>
    editProject(p, operations.parse([{ op: "set_timing", timing }])),
  ).toThrow(/递增/);
  timing.signals[0].transitions![0].at = 0;
  timing.markers![1].end = 15;
  expect(() => editProject(p, [{ op: "set_timing", timing }])).toThrow(/标注/);
  expect(p.diagram.timing!.signals[0].transitions![0].at).toBe(0.65);
});
test("frame field IDs are unique and widths must be positive integers", () => {
  const p = sample("lin-frame"),
    frame = structuredClone(p.diagram.frame!);
  frame.fields[1].id = frame.fields[0].id;
  expect(() => editProject(p, [{ op: "set_frame", frame }])).toThrow(/字段/);
  frame.fields[1].bits = 0.5;
  expect(() => operations.parse([{ op: "set_frame", frame }])).toThrow();
});
test("invalid ports, IRQ channel collisions and negative addresses are rejected", () => {
  expect(() =>
    editProject(sample("gpio-mux"), [
      { op: "update_component", id: "mux", changes: { selectPin: "bad" } },
    ]),
  ).toThrow(/端口/);
  expect(() =>
    editProject(sample("spi-functional"), [
      { op: "update_component", id: "cpu", changes: { pins: [] } },
    ]),
  ).toThrow(/WR/);
  expect(() =>
    editProject(sample("irq-router"), [
      {
        op: "update_component",
        id: "irq0",
        changes: { irq: { priority: 0, channel: 2, masked: true } },
      },
    ]),
  ).toThrow(/通道/);
  expect(() =>
    editProject(sample("dma-transfer"), [
      {
        op: "update_component",
        id: "src",
        changes: { address: { start: "0", stride: -8, count: 2 } },
      },
    ]),
  ).toThrow(/负数/);
});

test("node presets work together in one graph and allocate independent channels", () => {
  const graph = createProject({ title: "Mixed", components: [] });
  const p = editProject(
    graph,
    operations.parse(
      ["mux", "irq", "irq", "domain", "clock", "state", "state"].map(
        (shape, i) => ({
          op: "add_component",
          shape,
          layer: i,
          id: "n" + i,
          label: shape,
        }),
      ),
    ),
  );
  const nodes = p.diagram.components;
  expect(nodes[0].pins).toHaveLength(2);
  expect(nodes[1].irq!.channel).not.toBe(nodes[2].irq!.channel);
  expect(nodes[3].domain?.members).toContain("CPU");
  expect(nodes[4].clock?.divide).toBe(1);
  expect(nodes.filter((n) => n.initial)).toHaveLength(1);
});
