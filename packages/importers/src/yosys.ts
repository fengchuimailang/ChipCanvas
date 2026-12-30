import { type ChipDiagram, type ChipSymbolKind, type ChipComponentPin, type ChipNet, type ChipNetEndpoint, type ChipPort } from "@chipcanvas/core";
import { autoLayout } from "@chipcanvas/layout";
import type { ImportResult } from "./index.js";

type Direction = "input" | "output" | "inout";
type Bit = number | string;
type Cell = {
  type: string;
  hide_name?: number;
  parameters?: Record<string, number | string>;
  connections: Record<string, Bit[]>;
  port_directions?: Record<string, Direction>;
};
type ModuleData = {
  attributes?: { top?: string | number };
  ports?: Record<string, { bits: Bit[]; direction: Direction }>;
  cells?: Record<string, Cell>;
  netnames?: Record<string, { bits: Bit[]; hide_name?: number }>;
};
type YosysData = { modules: Record<string, ModuleData> };

export function importYosys(
  input: string | YosysData,
  moduleName?: string,
  style: "architecture" | "rtl" | "gate-level" = "architecture",
): ImportResult {
  const data: YosysData = typeof input === "string" ? JSON.parse(input) : input;
  const modules = data?.modules;
  const names = Object.keys(modules ?? {});
  const top =
    moduleName ??
    names.find((name) => Number(modules[name].attributes?.top) === 1) ??
    names[0];
  if (!top || !names.includes(top)) throw new Error("未找到 Yosys 模块");
  const module = modules[top];
  const warnings: string[] = [];
  const ports: ChipPort[] = [],
    nets: ChipNet[] = [];
  const diagram: ChipDiagram = {
    title: top,
    components: [],
    connections: [],
    ports,
    nets,
  };
  const drivers = new Map<Bit, Set<ChipNetEndpoint>>();
  const loads: { target: ChipNetEndpoint; bits: Bit[] }[] = [];
  const labels = new Map<number, string>();
  for (const [name, wire] of Object.entries(module.netnames ?? {})) {
    if (!wire.hide_name)
      for (const bit of wire.bits)
        if (typeof bit === "number") labels.set(bit, name);
  }
  function connect(
    endpoint: ChipNetEndpoint,
    bits: Bit[],
    direction: Direction | undefined,
  ) {
    if (!Array.isArray(bits)) throw new Error("Yosys 端点缺少位编号");
    if (!direction || !["input", "output", "inout"].includes(direction)) {
      warnings.push(
        `跳过方向未知的端点 ${endpoint.componentId ?? endpoint.portId}.${endpoint.pin ?? ""}`,
      );
      return;
    }
    const external = endpoint.portId !== undefined;
    const driver = external ? direction === "input" : direction === "output";
    if (driver || direction === "inout")
      for (const bit of bits) {
        if (typeof bit !== "number") continue;
        const set = drivers.get(bit) ?? new Set<ChipNetEndpoint>();
        set.add(endpoint);
        drivers.set(bit, set);
      }
    if (!driver || direction === "inout")
      loads.push({ target: endpoint, bits });
  }
  const counts = { left: 0, right: 0 };
  let margin = 180;
  for (const [name, port] of Object.entries(module.ports ?? {})) {
    const side = port.direction === "output" ? "right" : "left";
    const id = "port:" + name;
    connect({ portId: id }, port.bits, port.direction);
    const label = port.bits.length > 1 ? `${name} [${port.bits.length}]` : name;
    margin = Math.max(margin, label.length * 9 + 100);
    ports.push({
      id,
      label,
      side,
      position: { x: 0, y: 84 + 68 * counts[side]++ },
      width: port.bits.length,
      direction:
        port.direction === "input"
          ? "in"
          : port.direction === "output"
            ? "out"
            : "inout",
    });
  }
  for (const [name, cell] of Object.entries(module.cells ?? {})) {
    if (!cell.type || !cell.connections)
      throw new Error(`缺少单元类型或连线：${name}`);
    const id = "cell:" + name;
    const pins: ChipComponentPin[] = [];
    const rows = { left: 0, right: 0 };
    for (const [pin, bits] of Object.entries(cell.connections)) {
      const direction =
        cell.port_directions?.[pin] ??
        modules[cell.type]?.ports?.[pin]?.direction;
      const side = direction === "output" ? "right" : "left";
      pins.push({ name: pin, side, offset: 28 + 24 * rows[side]++ });
      connect({ componentId: id, pin }, bits, direction);
    }
    const label = cell.hide_name ? cell.type : name + " · " + cell.type;
    diagram.components.push({
      id,
      label,
      layer: 0,
      labelPlacement: "top",
      pins,
      color: "#e0edff",
      width: Math.max(
        150,
        label.length * 9,
        pins.reduce((w, p) => Math.max(w, p.name.length * 16 + 32), 0),
      ),
      height: Math.max(60, Math.max(rows.left, rows.right) * 24 + 26),
    });
  }
  if (!diagram.components.length && !ports.length)
    throw new Error(`模块 ${top} 没有端口或单元`);
  const constants = new Map<string, ChipNetEndpoint>();
  for (const { target, bits } of loads) {
    // A bus is grouped per pair of endpoints, never across unrelated drivers.
    const sources = new Map<
      ChipNetEndpoint,
      { width: number; names: Set<string> }
    >();
    for (const bit of bits) {
      if (typeof bit === "string") {
        if (!["0", "1", "x", "z"].includes(bit))
          throw new Error(`无效位：${bit}`);
        if (!constants.has(bit)) {
          const id = "const:" + bit;
          const endpoint = { componentId: id };
          constants.set(bit, endpoint);
          drivers.set(bit, new Set([endpoint]));
          diagram.components.push({
            id,
            label: bit,
            layer: 0,
            width: 64,
            height: 40,
            color: "#fef3c7",
          });
        }
      }
      if (!drivers.has(bit)) warnings.push(`位 ${bit} 没有驱动源`);
      for (const source of drivers.get(bit) ?? []) {
        if (source === target) continue;
        const entry = sources.get(source) ?? {
          width: 0,
          names: new Set<string>(),
        };
        entry.width++;
        const name = typeof bit === "number" && labels.get(bit);
        if (name) entry.names.add(name);
        sources.set(source, entry);
      }
    }
    for (const [source, { width, names }] of sources) {
      const label = [...names].join(", ");
      nets.push({
        id: "net:" + nets.length,
        source,
        target,
        width,
        bus: width > 1,
        label: label || undefined,
      });
    }
  }
  const placements = autoLayout(diagram, {
    padding: 60,
    layerGap: 130,
    componentGap: 64,
  });
  let right = margin + 180,
    bottom = 0;
  for (const component of diagram.components) {
    const point = placements[component.id];
    point.x += margin + 40;
    right = Math.max(right, point.x + component.width! + 100);
    bottom = Math.max(bottom, point.y + component.height! + 60);
  }
  for (const port of ports) {
    port.position.x = port.side === "left" ? margin : right;
    bottom = Math.max(bottom, port.position.y + 64);
  }
  // Place input pins in driver order so opposite-going elbows do not
  // share a segment simply because the file lists pins alphabetically.
  const portY = new Map(ports.map((port) => [port.id, port.position.y]));
  const blocks = new Map(diagram.components.map((c) => [c.id, c]));
  const driverY = new Map<string, Map<string, number>>();
  for (const { source, target } of nets) {
    if (!target.componentId || !target.pin) continue;
    const block = source.componentId
      ? blocks.get(source.componentId)
      : undefined;
    const y = block
      ? placements[block.id].y +
        (block.pins?.find((pin) => pin.name === source.pin)?.offset ??
          block.height! / 2)
      : portY.get(source.portId!);
    if (y === undefined) continue;
    const order = driverY.get(target.componentId) ?? new Map<string, number>();
    order.set(target.pin, Math.min(order.get(target.pin) ?? Infinity, y));
    driverY.set(target.componentId, order);
  }
  for (const [id, order] of driverY) {
    const inputs =
      blocks.get(id)?.pins?.filter((pin) => pin.side === "left") ?? [];
    inputs.sort(
      (a, b) =>
        (order.get(a.name) ?? Infinity) - (order.get(b.name) ?? Infinity),
    );
    inputs.forEach((pin, index) => {
      pin.offset = 28 + 24 * index;
    });
  }
  // For inputs spanning several layers, keep the horizontal run at the
  // external port height and turn in the gap just before the target.
  const routes: Record<string, { x: number; y: number }[]> = {};
  for (const { id, source, target } of nets) {
    if (!source.portId || !target.componentId) continue;
    const x = placements[target.componentId].x;
    if (x - margin > 260) {
      const y =
        placements[target.componentId].y +
        blocks
          .get(target.componentId)!
          .pins!.find((pin) => pin.name === target.pin)!.offset;
      routes[id] = [{ x: x - 40, y }];
    }
  }
  if (style !== "architecture") {
    // Keep original cell placements as the bounding boxes for replacement glyphs.
    const converted = new Map<string, Record<string, string>>();
    diagram.symbols = [];
    diagram.components = diagram.components.filter((component) => {
      const cell = module.cells?.[component.id.slice(5)];
      if (!cell || !component.id.startsWith("cell:")) return true;
      const glyph = cellGlyph(cell);
      if (
        !glyph ||
        component.pins?.some((pin) => !Object.hasOwn(glyph.pins, pin.name))
      )
        return true;
      const point = placements[component.id];
      diagram.symbols!.push({
        id: component.id,
        kind: glyph.kind,
        label: component.label,
        position: {
          x: point.x + component.width! / 2,
          y: point.y + component.height! / 2,
        },
      });
      converted.set(component.id, glyph.pins);
      delete placements[component.id];
      return false;
    });
    for (const net of nets) {
      for (const end of [net.source, net.target]) {
        const pins = end.componentId && converted.get(end.componentId);
        if (!pins) continue;
        end.symbolId = end.componentId;
        delete end.componentId;
        end.pin = pins[end.pin!];
        delete routes[net.id];
      }
    }
  }
  return {
    diagram,
    view: {
      id: "yosys:" + top,
      kind: style,
      placements,
      routes,
      viewport: { width: right + margin, height: bottom },
    },
    warnings: [...new Set(warnings)],
  };
}

// Only translate cells whose pin semantics are known. Preserve other cells as blocks.
function cellGlyph({
  type,
  parameters,
}: Cell): { kind: ChipSymbolKind; pins: Record<string, string> } | undefined {
  if (!type.startsWith("$")) return;
  const name = type
    .replace(/^\$_(.+)_$/, "$1")
    .replace(/^\$/, "")
    .toLowerCase();
  const binary = { A: "a", B: "b", Y: "y" };
  switch (name) {
    case "and":
    case "or":
    case "xor":
    case "xnor":
    case "nand":
    case "nor":
    case "add":
      return { kind: name, pins: binary };
    case "mul":
      return { kind: "multiply", pins: binary };
    case "not":
    case "buf":
      return {
        kind: name === "buf" ? "buffer" : "not",
        pins: { A: "a", Y: "y" },
      };
    case "mux":
      return { kind: "mux", pins: { ...binary, S: "s" } };
    case "dff":
      return Number(parameters?.CLK_POLARITY) === 1
        ? { kind: "dff", pins: { D: "d", Q: "q", CLK: "clk" } }
        : undefined;
    case "dff_p":
      return { kind: "dff", pins: { D: "d", Q: "q", C: "clk" } };
  }
}
