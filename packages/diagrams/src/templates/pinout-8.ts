import type { ChipDiagram, ChipView } from "@chipcanvas/core";

export const diagram: ChipDiagram = {
  title: "8-Pin Package Pinout",
  groups: [
    {
      id: "body",
      label: "",
      position: { x: 270, y: 120 },
      width: 220,
      height: 300,
      color: "#ffffff",
    },
  ],
  ports: [
    {
      id: "vos",
      label: "VOS",
      side: "left",
      pin: 8,
      position: { x: 270, y: 160 },
    },
    {
      id: "sw",
      label: "SW",
      side: "left",
      pin: 7,
      position: { x: 270, y: 220 },
    },
    {
      id: "stop",
      label: "STOP",
      side: "left",
      pin: 6,
      position: { x: 270, y: 280 },
    },
    {
      id: "vset",
      label: "VSET",
      side: "left",
      pin: 5,
      position: { x: 270, y: 340 },
    },
    {
      id: "gnd",
      label: "GND",
      side: "right",
      pin: 1,
      position: { x: 490, y: 160 },
    },
    {
      id: "vin",
      label: "VIN",
      side: "right",
      pin: 2,
      position: { x: 490, y: 220 },
    },
    {
      id: "mode",
      label: "MODE",
      side: "right",
      pin: 3,
      position: { x: 490, y: 280 },
    },
    {
      id: "en",
      label: "EN",
      side: "right",
      pin: 4,
      position: { x: 490, y: 340 },
    },
  ],
  components: [],
  connections: [],
};

export const view: ChipView = {
  id: "pinout-8-package",
  label: "8-pin package top view",
  kind: "package-2d",
  placements: {},
};
