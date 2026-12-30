import { createNoC } from "@chipcanvas/core";
export const diagram = createNoC({ topology: "ring", count: 4 });
export const view = {
  id: "noc-ring",
  kind: "interconnect",
  placements: {},
} as const;
