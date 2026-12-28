import type { ChipDiagram, ChipView } from "@chipcanvas/react";

export const diagram: ChipDiagram = {
  title: "UART Receiver FSM",
  components: [
    {
      id: "idle",
      label: "IDLE",
      layer: 0,
      shape: "state",
      initial: true,
      position: { x: 120, y: 240 },
      width: 130,
      height: 70,
    },
    {
      id: "start",
      label: "START",
      layer: 0,
      shape: "state",
      position: { x: 390, y: 110 },
      width: 130,
      height: 70,
    },
    {
      id: "data",
      label: "DATA",
      layer: 0,
      shape: "state",
      position: { x: 660, y: 240 },
      width: 130,
      height: 70,
    },
    {
      id: "stop",
      label: "STOP",
      layer: 0,
      shape: "state",
      position: { x: 390, y: 390 },
      width: 130,
      height: 70,
    },
  ],
  connections: [],
  nets: [
    {
      id: "idle-start",
      source: { componentId: "idle" },
      target: { componentId: "start" },
      curve: true,
      label: "rx falling",
    },
    {
      id: "start-data",
      source: { componentId: "start" },
      target: { componentId: "data" },
      curve: true,
      label: "half bit ok",
    },
    {
      id: "data-loop",
      source: { componentId: "data" },
      target: { componentId: "data" },
      curve: true,
      label: "bit count < 8",
    },
    {
      id: "data-stop",
      source: { componentId: "data" },
      target: { componentId: "stop" },
      curve: true,
      label: "8 bits",
    },
    {
      id: "stop-idle",
      source: { componentId: "stop" },
      target: { componentId: "idle" },
      curve: true,
      label: "stop ok",
    },
    {
      id: "start-idle",
      source: { componentId: "start" },
      target: { componentId: "idle" },
      curve: true,
      label: "glitch",
    },
  ],
};

export const view: ChipView = {
  id: "uart-rx-fsm",
  label: "UART receiver state machine",
  kind: "fsm",
  placements: {},
};
