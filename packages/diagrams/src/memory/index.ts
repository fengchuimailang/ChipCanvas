import type { ChipDiagram, ChipRegister, ChipView } from "@chipcanvas/core";
import { createLayout, type DrawingOptions } from "./layout.js";
import { diagramRegistry, isSheetView } from "../registry.js";
export type { Drawing, DrawingOptions, Target } from "./layout.js";

export function createDiagramRenderer(diagram: ChipDiagram) {
  const registers = new Map((diagram.registers ?? []).map((r) => [r.id, r]));
  const groups = new Map<string, ChipRegister[]>();
  for (const r of registers.values())
    if (r.peripheral) {
      if (!groups.has(r.peripheral)) groups.set(r.peripheral, []);
      groups.get(r.peripheral)!.push(r);
    }

  return (view: ChipView, options: DrawingOptions) => {
    const definition = diagramRegistry[view.kind];
    if (!definition || !("render" in definition))
      throw new Error("无效的寄存器视图 " + view.kind);
    const ctx = createLayout(view, options);
    definition.render(ctx, {
      diagram,
      registers,
      groups,
    });
    return ctx.complete();
  };
}

export function drawingForView(diagram: ChipDiagram, view?: ChipView) {
  if (!view || !isSheetView(view)) return;
  return createDiagramRenderer(diagram)(view, {
    name: view.label ?? diagram.title,
    theme: "mono",
    language: "en",
    widthMm: 170,
  }).pages;
}
