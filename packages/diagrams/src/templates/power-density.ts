import type { ChipDiagram } from "@chipcanvas/core";
const values = Array.from({ length: 16 }, (_, y) =>
  Array.from({ length: 24 }, (_, x) => {
    const hot = (a: number, b: number) =>
      Math.exp(-((x - a) ** 2 + (y - b) ** 2) / 12);
    return Number(
      (0.1 + 1.9 * hot(6, 11) + 1.2 * hot(10, 4) + 2.3 * hot(19, 5)).toFixed(2),
    );
  }),
);
export const diagram: ChipDiagram = {
  title: "Die 01 · Power density",
  components: [],
  connections: [],
  heatmap: {
    label: "Power density",
    unit: "W/mm²",
    range: [0, 2.5],
    values,
    palette: [
      "#ece9fc",
      "#d8cefa",
      "#bfadf7",
      "#a482e6",
      "#8e58cf",
      "#733eba",
      "#512990",
      "#391264",
    ],
  },
};
export const view = {
  id: "power-density",
  kind: "heatmap",
  placements: {},
} as const;
