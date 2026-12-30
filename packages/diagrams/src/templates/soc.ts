import type { ChipDiagram, ChipView } from "@chipcanvas/core";
export const diagram: ChipDiagram = {
  title: "RV32 SoC",
  components: [
    {
      id: "cpu",
      label: "CPU Core",
      description: "RV32 controller",
      layer: 0,
      position: { x: 80, y: 150 },
      width: 150,
      height: 90,
      color: "#cfe5fd",
      icon: "cpu",
    },
    {
      id: "memory",
      label: "Memory",
      description: "On-chip SRAM",
      layer: 1,
      position: { x: 390, y: 150 },
      width: 150,
      height: 90,
      color: "#cdeae5",
      icon: "sram",
    },
    {
      id: "peripheral",
      label: "Peripheral",
      description: "User logic",
      layer: 2,
      position: { x: 700, y: 150 },
      width: 150,
      height: 90,
      color: "#e3dafa",
      icon: "gpio",
    },
  ],
  connections: [
    {
      id: "cpu-memory",
      source: "cpu",
      target: "memory",
      kind: "data",
      bus: true,
    },
    {
      id: "memory-peripheral",
      source: "memory",
      target: "peripheral",
      kind: "data",
    },
  ],
};

export const view: ChipView = {
  id: "editor-demo",
  kind: "architecture",
  placements: {
    cpu: { x: 80, y: 150 },
    memory: { x: 390, y: 150 },
    peripheral: { x: 700, y: 150 },
  },
};
