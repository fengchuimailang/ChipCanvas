import type { ChipDiagram, ChipPort, ChipView } from "@chipcanvas/react";

const ports: ChipPort[] = [
  ...Array.from({ length: 4 }, (_, index) => ({
    id: `pb${index}`,
    label: `PB${index}`,
    side: "left" as const,
    pin: index + 1,
    position: { x: 260, y: 182 + index * 54 },
  })),
  ...Array.from({ length: 4 }, (_, index) => ({
    id: `pc${index}`,
    label: `PC${index}`,
    side: "bottom" as const,
    pin: index + 5,
    position: { x: 290 + index * 60, y: 382 },
  })),
  ...Array.from({ length: 4 }, (_, index) => ({
    id: `pd${index}`,
    label: `PD${index}`,
    side: "right" as const,
    pin: index + 9,
    position: { x: 500, y: 344 - index * 54 },
  })),
  ...Array.from({ length: 4 }, (_, index) => ({
    id: `pe${index}`,
    label: `PE${index}`,
    side: "top" as const,
    pin: index + 13,
    position: { x: 470 - index * 60, y: 142 },
  })),
];

export const diagram: ChipDiagram = {
  title: "16-Pin QFP Pinout",
  groups: [
    {
      id: "body",
      label: "",
      position: { x: 260, y: 142 },
      width: 240,
      height: 240,
      color: "#ffffff",
    },
  ],
  ports,
  components: [],
  connections: [],
};

export const view: ChipView = {
  id: "qfp-16-package",
  label: "16-pin QFP top view",
  kind: "package-2d",
  placements: {},
};