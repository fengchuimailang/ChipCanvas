import type { ChipDiagram, ChipView } from "@chipcanvas/core";

export type ImportResult = {
  diagram: ChipDiagram;
  view: ChipView;
  warnings: string[];
};
export { importPinCsv } from "./csv.js";
export { importSvd } from "./svd.js";
export { importYosys } from "./yosys.js";
