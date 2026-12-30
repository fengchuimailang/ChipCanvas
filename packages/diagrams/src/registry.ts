import { diagramTypes, type ChipView } from "@chipcanvas/core";
import { memoryMap } from "./memory/memory-map/render.js";
import { registerMap } from "./memory/register-map/render.js";
import { registerFields } from "./memory/register-fields/render.js";

export const diagramRegistry = {
  ...diagramTypes,
  "memory-map": { ...diagramTypes["memory-map"], render: memoryMap },
  "register-map": { ...diagramTypes["register-map"], render: registerMap },
  "register-fields": {
    ...diagramTypes["register-fields"],
    render: registerFields,
  },
};
export function isSheetView(view: ChipView) {
  const def = diagramRegistry[view.kind];
  return (
    !!def &&
    "render" in def &&
    (view.kind !== "register-fields" || !!view.targetId)
  );
}
