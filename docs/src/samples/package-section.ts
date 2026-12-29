import type { ChipDiagram } from "@chipcanvas/core";
export const diagram: ChipDiagram = {
  title: "2.5D · Package cross section",
  components: [],
  connections: [],
  packageSection: {
    rows: [
      {
        height: 84,
        joint: "microbump",
        parts: [
          {
            label: "HBM",
            x: 50,
            width: 144,
            color: "#ade0d3",
            vias: [18, 32, 112, 126],
          },
          { label: "Logic die", x: 226, width: 268, color: "#b5d5ff" },
          {
            label: "HBM",
            x: 526,
            width: 144,
            color: "#ade0d3",
            vias: [18, 32, 112, 126],
          },
        ],
      },
      {
        height: 53,
        joint: "bump",
        parts: [
          {
            label: "Silicon interposer",
            x: 30,
            width: 660,
            color: "#d6deed",
            vias: [36, 64, 118, 202, 458, 542, 596, 624],
          },
        ],
      },
      {
        height: 66,
        joint: "ball",
        parts: [
          { label: "Package substrate", x: 0, width: 720, color: "#b4dfcd" },
        ],
      },
    ],
  },
};
export const view = {
  id: "package-section",
  kind: "package-section",
  placements: {},
} as const;
