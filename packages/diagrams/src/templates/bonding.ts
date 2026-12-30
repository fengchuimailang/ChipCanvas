import type { ChipDiagram } from "@chipcanvas/core";
export const diagram: ChipDiagram = {
  title: "Wire bonding · Stacked dies",
  components: [],
  connections: [],
  packageSection: {
    rows: [
      {
        height: 48,
        joint: "bond",
        parts: [{ label: "Memory die", x: 250, width: 220, color: "#ddccfe" }],
      },
      {
        height: 57,
        joint: "bond",
        parts: [{ label: "Controller", x: 158, width: 404, color: "#bfdeff" }],
      },
      {
        height: 62,
        joint: "ball",
        parts: [{ label: "Substrate", x: 0, width: 720, color: "#a7decf" }],
      },
    ],
    wires: [
      { fromRow: 0, fromX: 270, toRow: 2, toX: 39, rise: 115 },
      { fromRow: 0, fromX: 450, toRow: 2, toX: 681, rise: 115 },
      { fromRow: 1, fromX: 182, toRow: 2, toX: 104 },
      { fromRow: 1, fromX: 538, toRow: 2, toX: 616 },
    ],
  },
};
export const view = { id: "bonding", kind: "bonding", placements: {} } as const;
