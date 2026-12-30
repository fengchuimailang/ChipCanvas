import { createSystolicArray } from "@chipcanvas/core";
export const diagram = createSystolicArray({
  title: "INT8 · Wavefront 03",
  rows: 3,
  columns: 4,
  cycle: 3,
});
export const view = {
  id: "systolic",
  kind: "ai-dataflow",
  placements: {},
} as const;
