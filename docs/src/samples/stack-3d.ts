import type { ChipDiagram, ChipView } from "@chipcanvas/react";

export const diagram: ChipDiagram = {
  title: "3D-IC Stack Side View",
  components: [],
  connections: [],
  stacks: [
    {
      id: "stack",
      label: "3D-IC side view",
      position: { x: 80, y: 80 },
      depth: 30,
      layerGap: 44,
      layers: [
        {
          id: "substrate",
          label: "Package substrate",
          description: "FCBGA",
          width: 560,
          height: 34,
          color: "#d9c8a9",
        },
        {
          id: "interposer",
          label: "Si interposer",
          description: "65 nm",
          width: 480,
          height: 26,
          color: "#c9d4e0",
        },
        {
          id: "logic",
          label: "Logic die",
          description: "7 nm",
          width: 340,
          height: 34,
          color: "#dce8f8",
        },
        {
          id: "sram",
          label: "SRAM die",
          description: "3D cache",
          width: 240,
          height: 30,
          color: "#e2efdd",
        },
      ],
      tsvs: [
        { x: 150, from: "interposer", to: "logic", label: "TSV" },
        { x: 330, from: "logic", to: "sram", label: "TSV" },
      ],
    },
  ],
};

export const view: ChipView = {
  id: "3dic-stack",
  label: "3D-IC stack side view",
  kind: "stack-3d",
  placements: {},
};
