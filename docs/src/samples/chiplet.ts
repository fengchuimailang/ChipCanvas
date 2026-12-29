import { createChiplet } from "@chipcanvas/core";
export const diagram = createChiplet({
  title: "2.5D · Dual compute package",
  interposer: {
    label: "Silicon interposer",
    width: 920,
    height: 332,
    position: { x: 0, y: 80 },
  },
  dies: [
    {
      id: "m0",
      label: "HBM 0",
      icon: "hbm",
      position: { x: 32, y: 80 },
      width: 126,
      height: 200,
      color: "#b7e7da",
    },
    {
      id: "c0",
      label: "Compute 0",
      icon: "chiplet",
      description: "64 cores",
      position: { x: 228, y: 65 },
      width: 178,
      height: 230,
    },
    {
      id: "c1",
      label: "Compute 1",
      icon: "chiplet",
      description: "64 cores",
      position: { x: 514, y: 65 },
      width: 178,
      height: 230,
    },
    {
      id: "m1",
      label: "HBM 1",
      icon: "hbm",
      position: { x: 762, y: 80 },
      width: 126,
      height: 200,
      color: "#b7e7da",
    },
  ],
  links: [
    { id: "west", from: "m0", to: "c0", label: "HBM" },
    { id: "east", from: "c1", to: "m1", label: "HBM" },
    { id: "d2d", from: "c0", to: "c1", label: "UCIe" },
  ],
});
export const view = { id: "chiplet", kind: "chiplet", placements: {} } as const;
