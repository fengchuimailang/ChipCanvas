import type {
  ChipDiagram,
  ChipMemoryRegion,
  ChipRegister,
  ChipView,
} from "./model.js";
import { normalizeNets } from "./nets.js";

export type Localized = { en: string; zh: string };
export type ChipFigure = {
  id: string;
  viewId: string;
  chapter: number;
  title: Localized;
  caption: Localized;
};
export type ChipDocument = {
  language: keyof Localized;
  theme: "mono" | "color";
  widthMm: number;
  figures: ChipFigure[];
};
export type ChipSource = {
  kind: "svd";
  device: string;
  peripheralName?: string;
  xml: string;
  warnings: string[];
  baseline: { registers: ChipRegister[]; regions: ChipMemoryRegion[] };
};
export type ChipProject = {
  schemaVersion: 2;
  id: string;
  title: string;
  diagram: ChipDiagram;
  views: ChipView[];
  document: ChipDocument;
  sources: ChipSource[];
};

export function figureFor(
  view: ChipView,
  title: Localized,
  chapter = 1,
): ChipFigure {
  return {
    id: view.id,
    viewId: view.id,
    title,
    chapter,
    caption: { en: "", zh: "" },
  };
}

export function createProject(
  diagram: ChipDiagram,
  view: ChipView = {
    id: "main",
    kind: "architecture",
    placements: {},
  },
  id = diagram.title || "project",
): ChipProject {
  const title = view.label ?? diagram.title;
  const { connections, ...design } = diagram;
  return {
    schemaVersion: 2,
    id,
    title: diagram.title,
    diagram: { ...design, nets: normalizeNets(diagram) },
    views: [view],
    sources: [],
    document: {
      language: "en",
      theme: "mono",
      widthMm: 170,
      figures: [figureFor(view, { en: title, zh: title })],
    },
  };
}

export function hex(value: bigint, digits = 1) {
  return "0x" + value.toString(16).toUpperCase().padStart(digits, "0");
}

export function accessLabel(value?: string) {
  switch (value) {
    case "read-only":
      return "R";
    case "write-only":
      return "W";
    case "read-write":
      return "R/W";
    case "read-writeOnce":
      return "R/W1";
    case "writeOnce":
      return "W1";
    default:
      return value || "—";
  }
}

export function regionWarnings(regions: ChipMemoryRegion[]) {
  const warnings: string[] = [];
  let last: ChipMemoryRegion | undefined;
  for (const region of [...regions].sort((a, b) =>
    BigInt(a.start) < BigInt(b.start) ? -1 : 1,
  )) {
    if (BigInt(region.end) < BigInt(region.start))
      throw new Error(region.label + " 地址范围无效");
    if (last && BigInt(region.start) <= BigInt(last.end))
      warnings.push(`${last.label} 与 ${region.label} 地址重叠`);
    if (!last || BigInt(region.end) > BigInt(last.end)) last = region;
  }
  return warnings;
}

export type FigureUpdate = {
  title?: Partial<Localized>;
  caption?: Partial<Localized>;
  chapter?: number;
  index?: number;
  view?: Pick<ChipView, "showKey" | "bitsPerRow" | "scale">;
};

export function updateFigure(
  project: ChipProject,
  id: string,
  changes: FigureUpdate,
): ChipProject {
  const figures = [...project.document.figures];
  const at = figures.findIndex((f) => f.id === id);
  if (at < 0) throw new Error("未知插图 " + id);
  const [f] = figures.splice(at, 1);
  const index = changes.index ?? at;
  if (!Number.isInteger(index) || index < 0 || index > figures.length)
    throw new Error("插图序号越界");
  figures.splice(index, 0, {
    ...f,
    chapter: changes.chapter ?? f.chapter,
    title: { ...f.title, ...changes.title },
    caption: { ...f.caption, ...changes.caption },
  });
  return {
    ...project,
    document: { ...project.document, figures },
    views: changes.view
      ? project.views.map((v) =>
          v.id === f.viewId ? { ...v, ...changes.view } : v,
        )
      : project.views,
  };
}
