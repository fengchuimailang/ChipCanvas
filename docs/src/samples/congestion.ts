import type { ChipDiagram } from "@chipcanvas/core";
const values = Array.from({ length: 16 }, (_, y) =>
  Array.from({ length: 24 }, (_, x) => {
    if (x < 5 && y > 11) return null;
    return Number(
      (
        18 +
        65 * Math.exp(-((x - 14) ** 2) / 8) +
        34 * Math.exp(-((y - 7) ** 2) / 4)
      ).toFixed(1),
    );
  }),
);
export const diagram: ChipDiagram = {
  title: "Die 01 · Routing usage",
  components: [],
  connections: [],
  heatmap: {
    label: "Routing usage",
    unit: "%",
    range: [0, 120],
    values,
    palette: [
      "#d9f2ee",
      "#a6e3cf",
      "#63c2a2",
      "#40ab8c",
      "#f4d46b",
      "#f4a657",
      "#ea694e",
      "#b32a48",
    ],
  },
};
export const view = {
  id: "congestion",
  kind: "heatmap",
  placements: {},
} as const;
