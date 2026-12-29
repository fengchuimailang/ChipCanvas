import type {
  ChipComponent,
  ChipDiagram,
  ChipNet,
  ChipNetEndpoint,
} from "./model.js";
type Grid = { rows: number; columns: number };
type Fabric = { title?: string } & (
  | ({ topology: "mesh" } & Grid)
  | { topology: "ring" | "crossbar"; count: number }
);
function count(n: number) {
  if (!Number.isSafeInteger(n) || n < 1)
    throw new RangeError("Expected a positive integer dimension");
  return n;
}
function link(a: string, b: string, vertical = false): ChipNet {
  return {
    id: a + "->" + b,
    source: { componentId: a, side: vertical ? "bottom" : "right" },
    target: { componentId: b, side: vertical ? "top" : "left" },
  };
}
function grid({ rows, columns }: Grid, compute: boolean) {
  count(rows);
  count(columns);
  const components: ChipComponent[] = [],
    nets: ChipNet[] = [];
  const prefix = compute ? "PE" : "R";
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      const index = r * columns + c;
      const id = prefix + index;
      components.push({
        id,
        label: id,
        layer: c,
        icon: compute ? "mac" : "router",
        color: compute ? "#ccf2e8" : "#dbeafe",
        position: { x: 86 + c * 192, y: 66 + r * 130 },
        width: 120,
        height: 64,
      });
      if (c > 0) nets.push(link(prefix + (index - 1), id));
      if (r > 0) nets.push(link(prefix + (index - columns), id, true));
    }
  return { components, nets };
}
/** Mesh edges are directed east and south. Ring closes along the lower edge. */
export function createNoC(options: Fabric): ChipDiagram {
  const title = options.title ?? "NoC · " + options.topology;
  if (options.topology === "mesh")
    return { title, ...grid(options, false), connections: [] };
  const n = count(options.count);
  if (options.topology === "ring") {
    if (n < 2) throw new RangeError("A ring needs at least two routers");
    const { components, nets } = grid({ rows: 1, columns: n }, false);
    for (const node of components) node.position!.y = 144;
    nets.push({
      id: "return",
      source: { componentId: "R" + (n - 1), side: "bottom" },
      target: { componentId: "R0", side: "bottom" },
      route: [
        { x: 146 + (n - 1) * 192, y: 304 },
        { x: 146, y: 304 },
      ],
    });
    return { title, components, nets, connections: [] };
  }
  const components: ChipComponent[] = [
    {
      id: "switch",
      label: "Crossbar",
      layer: 1,
      width: 152,
      height: n * 100,
      position: { x: 356, y: 50 },
      color: "#c4e3fc",
      pins: [],
    },
  ];
  const nets: ChipNet[] = [];
  for (let i = 0; i < n; i++)
    for (const input of [true, false]) {
      const id = (input ? "I" : "O") + i;
      const side = input ? "left" : "right";
      components[0].pins!.push({ name: id, side, offset: i * 100 + 50 });
      components.push({
        id,
        label: id,
        layer: input ? 0 : 2,
        position: { x: 76 + (input ? 0 : 576), y: i * 100 + 70 },
        height: 60,
        width: 134,
        color: "#d7ede8",
        icon: "router",
      });
      const port = { componentId: "switch", pin: id },
        node = { componentId: id };
      nets.push({
        id,
        source: input ? node : port,
        target: input ? port : node,
      });
    }
  return { title, components, nets, connections: [] };
}

export function createSystolicArray(
  options: Grid & { title?: string; precision?: string; cycle?: number },
): ChipDiagram {
  const { components, nets } = grid(options, true);
  const { columns, cycle } = options;
  if (cycle !== undefined) count(cycle);
  components.forEach((c, i) => {
    const row = Math.floor(i / columns),
      col = i % columns;
    c.description = options.precision ?? "INT8 MAC";
    if (cycle === row + col + 1) c.color = "#5bdfbc";
  });
  for (const net of nets) net.label = net.source.side === "right" ? "A" : "B";
  return {
    title: options.title ?? "Systolic array",
    components,
    nets,
    connections: [],
  };
}

export type AxiTarget = { name: string; base: number; size: number };
export type AxiOptions = {
  title?: string;
  initiators: string[];
  targets: AxiTarget[];
  dataWidth: number;
};
export function createAxiFabric({
  title,
  initiators,
  targets,
  dataWidth,
}: AxiOptions): ChipDiagram {
  count(initiators.length);
  count(targets.length);
  count(dataWidth);
  const sorted = [...targets].sort((a, b) => a.base - b.base);
  sorted.forEach(({ base, size }, i) => {
    count(size);
    if (
      base < 0 ||
      !Number.isSafeInteger(base) ||
      !Number.isSafeInteger(base + size - 1)
    )
      throw new RangeError("Invalid AXI address range");
    if (i && sorted[i - 1].base + sorted[i - 1].size > base)
      throw new RangeError("Overlapping AXI targets");
  });
  const height = Math.max(initiators.length, targets.length) * 180 - 24;
  const fabric: ChipComponent = {
    id: "axi",
    label: "AXI",
    description: dataWidth + " bit",
    layer: 1,
    position: { x: 375, y: 52 },
    width: 164,
    height,
    pins: [],
    color: "#d4dcff",
  };
  const components = [fabric],
    nets: ChipNet[] = [];
  function attach(
    id: string,
    label: string,
    i: number,
    input: boolean,
    description?: string,
  ) {
    const node: ChipComponent = {
      id,
      label,
      description,
      layer: input ? 0 : 2,
      position: { x: 64 + (input ? 0 : 586), y: 52 + i * 180 },
      height: 156,
      width: 205,
      pins: [],
      color: input ? "#ceecfe" : "#cdefdf",
    };
    components.push(node);
    ["AW", "W", "B", "AR", "R"].forEach((channel, k) => {
      const offset = 26 + 26 * k;
      node.pins!.push({
        name: channel,
        side: input ? "right" : "left",
        offset,
      });
      const connection = id + "." + channel;
      fabric.pins!.push({
        name: connection,
        side: input ? "left" : "right",
        offset: offset + i * 180,
      });
      const a: ChipNetEndpoint = { componentId: id, pin: channel },
        b: ChipNetEndpoint = { componentId: "axi", pin: connection };
      const forward = input === (channel !== "B" && channel !== "R");
      nets.push({
        id: connection,
        source: forward ? a : b,
        target: forward ? b : a,
        width: channel === "R" || channel === "W" ? dataWidth : undefined,
      });
    });
  }
  initiators.forEach((name, i) => attach("M" + i, name, i, true));
  const hex = (n: number) =>
    "0x" + n.toString(16).toUpperCase().padStart(8, "0");
  targets.forEach(({ name, base, size }, i) =>
    attach("S" + i, name, i, false, hex(base) + "\n" + hex(base + size - 1)),
  );
  return {
    title: title ?? "AXI · Address decode",
    components,
    nets,
    connections: [],
  };
}
