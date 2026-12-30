import type { ChipDiagram } from "@chipcanvas/core";
export const diagram: ChipDiagram = {
  title: "RV32 · Instruction pipeline",
  components: [],
  connections: [],
  pipeline: {
    activeCycle: 4,
    rows: [
      { instruction: "LW x1, 0(x2)", cycles: ["IF", "ID", "EX", "MEM", "WB"] },
      {
        instruction: "ADD x3, x1, x4",
        cycles: [null, "IF", "ID", "STALL", "EX", "MEM", "WB"],
      },
      {
        instruction: "BEQ x3, x0, L",
        cycles: [null, null, "IF", "STALL", "ID", "EX", "MEM", "WB"],
      },
      {
        instruction: "SUB x7, x3, x6",
        cycles: [null, null, null, null, "IF", "FLUSH"],
      },
      {
        instruction: "L: OR x5, x0, x1",
        cycles: [
          null,
          null,
          null,
          null,
          null,
          null,
          "IF",
          "ID",
          "EX",
          "MEM",
          "WB",
        ],
      },
    ],
  },
};
export const view = {
  id: "pipeline",
  kind: "pipeline",
  placements: {},
} as const;
