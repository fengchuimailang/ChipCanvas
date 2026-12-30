import type { ChipDiagram, ChipView } from "@chipcanvas/core";

export const diagram: ChipDiagram = {
  title: "TIMER0 Register Map",
  groups: [
    {
      id: "timer0",
      label: "TIMER0 register file",
      position: { x: 150, y: 60 },
      width: 760,
      height: 380,
      color: "#f4f6f9",
      labelSize: 18,
    },
  ],
  components: [],
  connections: [],
  registers: [
    {
      id: "ctrl",
      label: "CTRL",
      address: "0x4000_0000",
      position: { x: 200, y: 140 },
      width: 660,
      bits: [
        { name: "Reserved", from: 31, to: 8, color: "#f1f5f9" },
        { name: "MODE", from: 7, to: 6, color: "#dbeafe" },
        { name: "PRESCALE", from: 5, to: 2, color: "#dcfce7" },
        { name: "EN", from: 1, to: 1, color: "#fef3c7" },
        { name: "START", from: 0, to: 0, color: "#fee2e2" },
      ],
    },
    {
      id: "status",
      label: "STATUS",
      address: "0x4000_0004",
      position: { x: 200, y: 250 },
      width: 660,
      bits: [
        { name: "Reserved", from: 31, to: 4, color: "#f1f5f9" },
        { name: "BUSY", from: 3, to: 3, color: "#fef3c7" },
        { name: "DONE", from: 2, to: 2, color: "#dcfce7" },
        { name: "ERR", from: 1, to: 1, color: "#fee2e2" },
        { name: "READY", from: 0, to: 0, color: "#dbeafe" },
      ],
    },
    {
      id: "data",
      label: "DATA",
      address: "0x4000_0008",
      position: { x: 200, y: 360 },
      width: 660,
      bits: [{ name: "DATA[31:0]", from: 31, to: 0, color: "#e0e7ff" }],
    },
  ],
};

export const view: ChipView = {
  id: "timer0-register-fields",
  label: "TIMER0 register fields",
  kind: "register-fields",
  placements: {},
};
