import { normalizeNets } from "@chipcanvas/core";
import type {
  ChipDiagram,
  ChipView,
  LayoutOptions,
  Point,
} from "@chipcanvas/core";

export type DesignFormat =
  | "chipcanvas-json"
  | "pin-csv"
  | "svd"
  | "yosys-json"
  | "verilog"
  | "spice";

export type SourceInput = {
  path?: string;
  content?: string;
  filename?: string;
};

export type DesignSession = {
  id: string;
  revision: number;
  format: DesignFormat;
  diagram: ChipDiagram;
  view?: ChipView;
  warnings: string[];
  sourceName?: string;
  lastUsed: number;
};

export type ImportOptions = {
  sources: SourceInput[];
  format: DesignFormat | "auto";
  topModule?: string;
  peripheralName?: string;
  yosysStyle?: "architecture" | "rtl" | "gate-level";
  spiceValidate?: boolean;
};

export type LayoutPreview = {
  positions: Record<string, Point>;
  options: LayoutOptions;
};

export function summaryOf(session: DesignSession) {
  const { diagram, view } = session;
  return {
    designId: session.id,
    revision: session.revision,
    format: session.format,
    title: diagram.title,
    viewKind: view?.kind,
    components: diagram.components.length,
    nets: normalizeNets(diagram).length,
    ports: diagram.ports?.length ?? 0,
    symbols: diagram.symbols?.length ?? 0,
    registers: diagram.registers?.length ?? 0,
    ballMaps: diagram.ballMaps?.length ?? 0,
    modules: diagram.modules?.length ?? 0,
    groups: diagram.groups?.length ?? 0,
    warnings: session.warnings,
  };
}
