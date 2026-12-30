import { createAxiFabric } from "@chipcanvas/core";
export const diagram = createAxiFabric({
  initiators: ["CPU", "DMA"],
  targets: [
    { name: "SRAM", base: 0x20000000, size: 0x10000 },
    { name: "MMIO", base: 0x40000000, size: 0x1000 },
  ],
  dataWidth: 128,
});
export const view = {
  id: "axi",
  kind: "interconnect",
  placements: {},
} as const;
