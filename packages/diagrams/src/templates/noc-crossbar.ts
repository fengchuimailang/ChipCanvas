import { createNoC } from "@chipcanvas/core";
export const diagram = createNoC({ topology: "crossbar", count: 3 });
export const view = {
  id: "noc-crossbar",
  kind: "interconnect",
  placements: {},
} as const;
