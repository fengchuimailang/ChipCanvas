import type { ChipDiagram } from "@chipcanvas/core";
export const diagram: ChipDiagram = {
  title: "Half adder · Gate level",
  components: [],
  connections: [],
  ports: [
    { id: "a", label: "A", side: "left", position: { x: 190, y: 131 } },
    { id: "b", label: "B", side: "left", position: { x: 190, y: 329 } },
    { id: "sum", label: "SUM", side: "right", position: { x: 680, y: 140 } },
    {
      id: "carry",
      label: "CARRY",
      side: "right",
      position: { x: 680, y: 320 },
    },
  ],
  symbols: [
    { id: "xor", kind: "xor", label: "XOR", position: { x: 490, y: 140 } },
    { id: "and", kind: "and", label: "AND", position: { x: 490, y: 320 } },
    { id: "j1", kind: "junction", position: { x: 300, y: 131 } },
    { id: "j2", kind: "junction", position: { x: 390, y: 329 } },
  ],
  nets: [
    { id: "a", source: { portId: "a" }, target: { symbolId: "j1" } },
    { id: "b", source: { portId: "b" }, target: { symbolId: "j2" } },
    ...["xor", "and"].flatMap((symbolId, i) => [
      {
        id: symbolId + "-a",
        source: { symbolId: "j1" },
        target: { symbolId, pin: "a" },
        route: [{ x: 300, y: i ? 311 : 131 }],
      },
      {
        id: symbolId + "-b",
        source: { symbolId: "j2" },
        target: { symbolId, pin: "b" },
        route: [{ x: 390, y: i ? 329 : 149 }],
      },
      {
        id: symbolId + "-y",
        source: { symbolId, pin: "y" },
        target: { portId: i ? "carry" : "sum" },
      },
    ]),
  ].map((net) => ({ ...net, arrow: false })),
};
export const view = {
  id: "half-adder",
  kind: "gate-level",
  placements: {},
} as const;
