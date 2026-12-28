import type { ChipBall, ChipDiagram, ChipView } from "@chipcanvas/react";

const rows = ["A", "B", "C", "D", "E", "F", "G", "H"];
const columns = [1, 2, 3, 4, 5, 6, 7, 8];

const balls: ChipBall[] = [];
let signalIndex = 0;
rows.forEach((row, rowIndex) => {
  columns.forEach((col) => {
    const edge =
      row === "A" || row === "H" || col === 1 || col === 8;
    if (edge) {
      const power = (rowIndex + col) % 2 === 0;
      balls.push({
        row,
        col,
        kind: power ? "power" : "ground",
        label: power ? "VDD" : "VSS",
      });
    } else if ((row === "B" || row === "G") && (col === 2 || col === 7)) {
      balls.push({ row, col, kind: "nc" });
    } else {
      balls.push({
        row,
        col,
        kind: "signal",
        label: `P${String(signalIndex).padStart(2, "0")}`,
      });
      signalIndex += 1;
    }
  });
});

export const diagram: ChipDiagram = {
  title: "64-Ball BGA Ball Map",
  components: [],
  connections: [],
  ballMaps: [
    {
      id: "bga64",
      label: "64-ball BGA · bottom view",
      position: { x: 80, y: 60 },
      rows,
      columns,
      pitch: 46,
      balls,
    },
  ],
};

export const view: ChipView = {
  id: "bga64-ball-map",
  label: "64-ball BGA ball map",
  kind: "ball-map",
  placements: {},
};
