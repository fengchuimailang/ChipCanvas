import type { ChipDiagram, ChipView } from "@chipcanvas/react";

export const diagram: ChipDiagram = {
  title: "SPI Mode 0 Read Timing",
  components: [],
  connections: [],
  timing: {
    id: "spi-read",
    duration: 12,
    scale: 60,
    position: { x: 40, y: 60 },
    unit: "tCK",
    signals: [
      {
        id: "cs",
        label: "CS_N",
        initial: "high",
        transitions: [
          { at: 1, to: "low" },
          { at: 11, to: "high" },
        ],
      },
      {
        id: "sclk",
        label: "SCLK",
        initial: "low",
        transitions: [
          { at: 3, to: "high" },
          { at: 4, to: "low" },
          { at: 5, to: "high" },
          { at: 6, to: "low" },
          { at: 7, to: "high" },
          { at: 8, to: "low" },
          { at: 9, to: "high" },
          { at: 10, to: "low" },
        ],
      },
      {
        id: "mosi",
        label: "MOSI",
        initial: "z",
        transitions: [
          { at: 2, to: "data", label: "D7" },
          { at: 4, to: "data", label: "D6" },
          { at: 6, to: "data", label: "D5" },
          { at: 8, to: "data", label: "D4" },
          { at: 10, to: "z" },
        ],
      },
      {
        id: "miso",
        label: "MISO",
        initial: "z",
        transitions: [
          { at: 2, to: "data", label: "Q7" },
          { at: 4, to: "data", label: "Q6" },
          { at: 6, to: "data", label: "Q5" },
          { at: 8, to: "data", label: "Q4" },
          { at: 10, to: "z" },
        ],
      },
    ],
    markers: [{ at: 3, label: "sample edge" }],
  },
};

export const view: ChipView = {
  id: "spi-read-timing",
  label: "SPI mode 0 read timing",
  kind: "timing",
  placements: {},
};
