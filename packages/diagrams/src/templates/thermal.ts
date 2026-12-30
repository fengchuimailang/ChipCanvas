import type { ChipDiagram } from "@chipcanvas/core";
const values = Array.from({ length: 16 }, (_, y) =>
  Array.from({ length: 24 }, (_, x) => {
    const hot = (a: number, b: number) =>
      Math.exp(-((x - a) ** 2 + (y - b) ** 2) / 12);
    return Number((33 + 58 * hot(7, 6) + 45 * hot(18, 10)).toFixed(1));
  }),
);
export const diagram: ChipDiagram = {
  title: "Die 01 · Temperature",
  components: [],
  connections: [],
  heatmap: { label: "Temperature", unit: "°C", range: [30, 96], values },
};
export const view = { id: "thermal", kind: "heatmap", placements: {} } as const;
