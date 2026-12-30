import type { ChipView, ChipDiagram } from "./model.js";

export const engines = [
  "graph",
  "waveform",
  "bitfield",
  "memory",
  "package",
  "physical",
  "matrix",
  "pipeline",
] as const;
export type DiagramEngine = (typeof engines)[number];
export type Wiring = "direct" | "architecture" | "block" | "circuit";
function defineDiagram(
  engine: DiagramEngine,
  category: string,
  name: string,
  label: string,
  wiring: Wiring = "direct",
  options: { transitions?: boolean; clock?: boolean } = {},
) {
  return { engine, category, name, label, wiring, ...options };
}
const system = "系统架构",
  logic = "时序与逻辑",
  pack = "引脚与封装",
  memory = "寄存器",
  flow = "互连与数据流",
  analysis = "晶圆与热图";
export const diagramTypes = {
  architecture: defineDiagram(
    "graph",
    system,
    "框图",
    "Block Diagram",
    "architecture",
  ),
  timing: defineDiagram("waveform", logic, "时序图", "Timing Diagram"),
  "clock-domain": defineDiagram(
    "graph",
    system,
    "时钟图",
    "Clock Diagram",
    "direct",
    { clock: true },
  ),
  "power-domain": defineDiagram("graph", system, "电源图", "Power Diagram"),
  "protocol-frame": defineDiagram(
    "bitfield",
    logic,
    "协议帧",
    "Protocol Frame Diagram",
  ),
  fsm: defineDiagram("graph", logic, "状态图", "State Diagram", "direct", {
    transitions: true,
  }),
  flowchart: defineDiagram("graph", logic, "流程图", "Flow Diagram", "block"),
  interconnect: defineDiagram("graph", flow, "互连图", "Interconnect"),
  heatmap: defineDiagram("matrix", analysis, "热力图", "Heatmap"),
  "package-2d": defineDiagram("package", pack, "引脚图", "Pin Configuration"),
  "ball-map": defineDiagram("package", pack, "球栅图", "Ball Map"),
  application: defineDiagram(
    "graph",
    logic,
    "应用电路",
    "Application Circuit",
    "circuit",
  ),
  "memory-map": defineDiagram("memory", memory, "地址映射", "Memory Map"),
  "register-map": defineDiagram("memory", memory, "寄存器总表", "Register Map"),
  "register-fields": defineDiagram(
    "bitfield",
    memory,
    "寄存器位域",
    "Register Fields",
  ),
  rtl: defineDiagram("graph", logic, "RTL 数据通路", "RTL Diagram"),
  "gate-level": defineDiagram("graph", logic, "门级逻辑图", "Logic Diagram"),
  pipeline: defineDiagram("pipeline", flow, "流水线", "Pipeline Diagram"),
  "ai-dataflow": defineDiagram("graph", flow, "计算阵列", "AI Dataflow"),
  wafer: defineDiagram("matrix", analysis, "晶圆图", "Wafer Map"),
  floorplan: defineDiagram("physical", system, "芯片布局", "Floorplan"),
  chiplet: defineDiagram("physical", pack, "芯粒布局", "Chiplet Layout"),
  "stack-3d": defineDiagram("physical", pack, "三维堆叠", "Stack Diagram"),
  "package-section": defineDiagram(
    "physical",
    pack,
    "封装剖面",
    "Package Cross Section",
  ),
  bonding: defineDiagram("physical", pack, "引线键合", "Wire Bonding"),
};
export type DiagramKind = keyof typeof diagramTypes;
export const diagramKinds = Object.keys(diagramTypes) as DiagramKind[];

/** Cross-package policy for wiring, arrow markers, layout and connection tools. */
export function graphPolicy(view?: ChipView) {
  const definition = diagramTypes[view?.kind ?? "architecture"];
  const wiring = view?.wiring ?? definition?.wiring ?? "direct";
  return {
    avoidObstacles: wiring === "architecture" || wiring === "block",
    externalPorts: wiring === "architecture",
    arrows:
      wiring === "architecture"
        ? ("all" as const)
        : wiring === "circuit"
          ? ("none" as const)
          : ("signals" as const),
    transitions: !!definition?.transitions,
    clock: !!definition?.clock,
    bottomPadding: wiring === "circuit" ? 48 : 96,
  };
}

// A single canvas may combine several layers. Layout and rendering must traverse
// exactly the same layers, even when the view's main engine is different.
type LayerBuilder = (diagram: ChipDiagram, layers: DrawingLayer[]) => void;
// Graph nodes, ports and interconnects are placed in the foreground. The
// memory engine lays out paginated sheets, including targeted bitfields.
const canvasEngines = {
  bitfield(diagram, layers) {
    for (const item of diagram.registers ?? [])
      layers.push({ kind: "register-fields", data: item });
    if (diagram.frame)
      layers.push({ kind: "protocol-frame", data: diagram.frame });
  },
  package(diagram, layers) {
    for (const item of diagram.ballMaps ?? [])
      layers.push({ kind: "ball-map", data: item });
  },
  physical(diagram, layers) {
    for (const item of diagram.stacks ?? [])
      layers.push({ kind: "stack-3d", data: item });
    if (diagram.packageSection)
      layers.push({ kind: "package-section", data: diagram.packageSection });
  },
  matrix(diagram, layers) {
    if (diagram.wafer) layers.push({ kind: "wafer", data: diagram.wafer });
    if (diagram.heatmap)
      layers.push({ kind: "heatmap", data: diagram.heatmap });
  },
  pipeline(diagram, layers) {
    if (diagram.pipeline)
      layers.push({ kind: "pipeline", data: diagram.pipeline });
  },
  waveform(diagram, layers) {
    if (diagram.timing) layers.push({ kind: "timing", data: diagram.timing });
  },
} satisfies Record<Exclude<DiagramEngine, "graph" | "memory">, LayerBuilder>;

const buildLayers = Object.values(canvasEngines);
export function drawingLayers(diagram: ChipDiagram) {
  const layers: DrawingLayer[] = [];
  for (const build of buildLayers) build(diagram, layers);
  return layers;
}
type LayerData = {
  "register-fields": NonNullable<ChipDiagram["registers"]>[number];
  "ball-map": NonNullable<ChipDiagram["ballMaps"]>[number];
  "package-section": NonNullable<ChipDiagram["packageSection"]>;
  wafer: NonNullable<ChipDiagram["wafer"]>;
  heatmap: NonNullable<ChipDiagram["heatmap"]>;
  pipeline: NonNullable<ChipDiagram["pipeline"]>;
  "protocol-frame": NonNullable<ChipDiagram["frame"]>;
  timing: NonNullable<ChipDiagram["timing"]>;
  "stack-3d": NonNullable<ChipDiagram["stacks"]>[number];
};
export type DrawingLayer = {
  [K in keyof LayerData]: { kind: K; data: LayerData[K] };
}[keyof LayerData];
