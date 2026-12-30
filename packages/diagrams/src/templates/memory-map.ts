import type { ChipDiagram, ChipView } from "@chipcanvas/core";

export const diagram: ChipDiagram = {
  title: "Atlas32",
  components: [],
  regions: [
    {
      id: "gpio",
      label: "GPIO",
      start: "0x40000000",
      end: "0x400003FF",
      origin: "declared",
      access: "read-write",
    },
    {
      id: "uart",
      label: "UART",
      start: "0x40004000",
      end: "0x400040FF",
      origin: "declared",
      access: "read-write",
    },
    {
      id: "timer",
      label: "TIMER",
      start: "0x40010000",
      end: "0x400101FF",
      origin: "declared",
      access: "read-write",
    },
  ],
};
export const view: ChipView = {
  id: "map",
  kind: "memory-map",
  label: "Device Memory Map",
  placements: {},
};
