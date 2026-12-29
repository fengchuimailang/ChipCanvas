import { waferDies, type ChipDiagram } from "@chipcanvas/core";
export const diagram: ChipDiagram = {
  title: "WAFER 07 · Final sort",
  components: [],
  connections: [],
  wafer: {
    diameter: 27,
    bins: {
      pass: { label: "Pass", color: "#199b85", result: "pass" },
      speed: { label: "Timing fail", color: "#e9a23b", result: "fail" },
      open: { label: "Open", color: "#cd4967", result: "fail" },
      skip: { label: "Untested", color: "#c6d2e0", result: "untested" },
    },
    dies: waferDies(27, (x, y) => {
      if ((x - 6) ** 2 + (y + 5) ** 2 < 7) return "open";
      if (x * x + y * y > 139 && x < 0) return "skip";
      if ((x * 13 + y * 7) % 31 === 0) return "speed";
      return "pass";
    }),
  },
};
export const view = { id: "wafer", kind: "wafer", placements: {} } as const;
