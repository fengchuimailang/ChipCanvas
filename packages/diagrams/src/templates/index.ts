import {
  createProject,
  figureFor,
  diagramTypes,
  diagramKinds,
  type ChipView,
  type ChipDiagram,
  type ChipViewKind,
} from "@chipcanvas/core";
import { examples, type ExampleId } from "./examples.js";
import { spiTiming, type SpiOptions } from "../mcu/timing.js";
export { examples, type ExampleId };

export type Variant = {
  id: ExampleId;
  name: string;
  hint: string;
  tags: string[];
  template: string;
  kind: ChipViewKind;
};
export type DiagramTemplate = {
  id: string;
  name: string;
  kind: ChipViewKind;
  variants: Variant[];
};
const groups = [
  { id: "spi", name: "SPI 时序", items: ["spi-modes", "timing-spi"] },
  { id: "pinout", name: "封装引脚", items: ["pinout-8", "qfp-16"] },
  {
    id: "noc",
    name: "NoC 片上网络",
    items: ["noc-mesh", "noc-ring", "noc-crossbar"],
  },
  {
    id: "heatmap",
    name: "芯片热力图",
    items: ["thermal", "power-density", "congestion"],
  },
] satisfies { id: string; name: string; items: ExampleId[] }[];
const byId = new Map<string, DiagramTemplate>();
const variants = new Map<string, Variant>();
function register(id: string, name: string, items: ExampleId[]) {
  const kind = examples[items[0]].view.kind;
  const entries = items.map((key) => {
    const sample = examples[key];
    if (variants.has(key) || sample.view.kind !== kind)
      throw new Error("Invalid diagram variant " + key);
    const entry = {
      id: key,
      template: id,
      kind,
      name: sample.name,
      hint: sample.hint,
      tags: sample.tags,
    };
    variants.set(key, entry);
    return entry;
  });
  byId.set(id, { id, name, kind, variants: entries });
}
for (const g of groups) register(g.id, g.name, g.items);
for (const key of Object.keys(examples) as ExampleId[]) {
  if (!variants.has(key)) register(key, examples[key].name, [key]);
}

export const templateRegistry = Array.from(byId.values());
export const templateIds = templateRegistry.map((t) => t.id);
export const variantIds = Array.from(variants.keys()) as ExampleId[];
export const diagramCatalog = diagramKinds.map((kind) => ({
  kind,
  ...diagramTypes[kind],
  templates: templateRegistry.filter((t) => t.kind === kind),
}));
export function resolveVariant(template: string, variant?: string): Variant {
  const group = byId.get(template);
  if (!group) {
    const entry = variants.get(template);
    if (entry && !variant) return entry;
    throw new Error("未知图形模板 " + template);
  }
  const entry =
    variant === undefined
      ? group.variants[0]
      : group.variants.find((v) => v.id === variant);
  if (!entry) throw new Error("模板 " + template + " 不包含变体 " + variant);
  return entry;
}
export function createTemplate(
  template: string,
  variant?: string,
  spi?: SpiOptions,
): { diagram: ChipDiagram; view: ChipView } {
  const choice = resolveVariant(template, variant);
  const source = examples[choice.id];
  const diagram: ChipDiagram = structuredClone(source.diagram);
  const view: ChipView = {
    ...structuredClone(source.view),
    template: choice.template,
    variant: choice.id,
  };
  if (spi) {
    if (choice.template !== "spi")
      throw new Error("SPI 参数只适用于 SPI 时钟模式");
    diagram.timing = spiTiming(spi.mode ?? 0, {
      ...(choice.id === "timing-spi" ? { transfer: "read" as const } : {}),
      ...spi,
    });
  }
  return { diagram, view };
}

export function templateProject(
  { diagram, view }: { diagram: ChipDiagram; view: ChipView },
  id: string,
) {
  if (
    view.kind !== "register-fields" ||
    view.targetId ||
    !diagram.registers?.length
  )
    return createProject(diagram, view, id);
  // The free-form TIMER0 board contains three rows. Give each its own editable bit view.
  const registers = diagram.registers!.map((r) => ({
    ...r,
    size: Math.max(...r.bits.map((b) => b.from)) + 1,
    peripheral: "TIMER0",
    address: r.address?.replaceAll("_", ""),
    bits: r.bits.map((b) => ({ ...b, reserved: b.name === "Reserved" })),
  }));
  const views: ChipView[] = registers.map((r) => ({
    id: "fields." + r.id,
    kind: "register-fields",
    template: view.template,
    variant: view.variant,
    targetId: r.id,
    placements: {},
  }));
  const project = createProject({ ...diagram, registers }, views[0], id);
  project.views = views;
  project.document.figures = views.map((view, i) =>
    figureFor(view, {
      en: "TIMER0." + registers[i].label + " Register",
      zh: "TIMER0." + registers[i].label + " 寄存器位域",
    }),
  );
  return project;
}
