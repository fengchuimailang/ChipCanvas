import type { ChipDiagram, ChipView } from "@chipcanvas/core";

export const diagram: ChipDiagram = {
  title: "Atlas32",
  components: [],
  registers: ["CTRL", "STATUS", "DATA"].map((name, i) => ({
    id: "GPIO." + name,
    peripheral: "GPIO",
    label: name,
    position: { x: 0, y: 0 },
    offset: "0x0" + i * 4,
    address: "0x4000000" + i * 4,
    access: "read-write",
    description: [
      "Port control and drive strength",
      "Pending events",
      "Port data",
    ][i],
    resetValue: i ? "0x00000000" : "0x00000011",
    bits: [],
  })),
};
export const view: ChipView = {
  id: "gpio",
  kind: "register-map",
  targetId: "GPIO",
  label: "GPIO Register Map",
  placements: {},
};
