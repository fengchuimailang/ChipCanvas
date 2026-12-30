import { createNoC } from "@chipcanvas/core";
export const diagram = createNoC({ topology: "mesh", rows: 3, columns: 4 });
export const view = {
  id: "noc-mesh",
  kind: "interconnect",
  placements: {},
} as const;
