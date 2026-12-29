import type { ChipDiagram } from "@chipcanvas/core";
export const diagram: ChipDiagram = {
  title: "RTL · Multiply–accumulate",
  components: [],
  connections: [],
  ports: [
    { id: "a", label: "A[7:0]", side: "left", position: { x: 170, y: 101 } },
    { id: "b", label: "B[7:0]", side: "left", position: { x: 170, y: 155 } },
    { id: "c", label: "C[15:0]", side: "left", position: { x: 170, y: 207 } },
    { id: "d", label: "Bypass", side: "left", position: { x: 170, y: 265 } },
    { id: "s", label: "Select", side: "left", position: { x: 170, y: 315 } },
    { id: "clk", label: "CLK", side: "left", position: { x: 170, y: 365 } },
    { id: "q", label: "Q[15:0]", side: "right", position: { x: 760, y: 119 } },
  ],
  symbols: [
    { id: "mul", kind: "multiply", label: "MUL", position: { x: 275, y: 110 } },
    { id: "add", kind: "add", label: "ADD", position: { x: 405, y: 119 } },
    { id: "mux", kind: "mux", label: "MUX", position: { x: 545, y: 128 } },
    { id: "reg", kind: "register", label: "R0", position: { x: 665, y: 128 } },
  ],
  nets: [
    { id: "a", source: { portId: "a" }, target: { symbolId: "mul", pin: "a" } },
    { id: "b", source: { portId: "b" }, target: { symbolId: "mul", pin: "b" } },
    {
      id: "product",
      source: { symbolId: "mul", pin: "y" },
      target: { symbolId: "add", pin: "a" },
    },
    {
      id: "c",
      source: { portId: "c" },
      target: { symbolId: "add", pin: "b" },
      route: [{ x: 345, y: 128 }],
    },
    {
      id: "sum",
      source: { symbolId: "add", pin: "y" },
      target: { symbolId: "mux", pin: "a" },
    },
    {
      id: "d",
      source: { portId: "d" },
      target: { symbolId: "mux", pin: "b" },
      route: [{ x: 492, y: 137 }],
    },
    {
      id: "sel",
      source: { portId: "s" },
      target: { symbolId: "mux", pin: "s" },
      route: [{ x: 545, y: 315 }],
    },
    {
      id: "data",
      source: { symbolId: "mux", pin: "y" },
      target: { symbolId: "reg", pin: "d" },
    },
    {
      id: "clk",
      source: { portId: "clk" },
      target: { symbolId: "reg", pin: "clk" },
      kind: "clock",
      route: [{ x: 607, y: 137 }],
    },
    { id: "q", source: { symbolId: "reg", pin: "q" }, target: { portId: "q" } },
  ],
};
export const view = { id: "rtl", kind: "rtl", placements: {} } as const;
