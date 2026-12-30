import { diagramTypes } from "./diagrams.js";
import { spiLimits, nodeShapes, validateMcu } from "./mcu.js";
import { validateDiagram } from "./validation.js";
import { regionWarnings, type ChipProject } from "./project.js";
// Check the file shape before handing it to layout, history or user callbacks.
// Allow extra fields so applications can round-trip their own metadata.
type Check = (value: unknown) => boolean;
const text: Check = (v) => typeof v === "string";
const id: Check = (v) => typeof v === "string" && !!v.trim();
const num: Check = Number.isFinite;
const positive: Check = (v) =>
  typeof v === "number" && Number.isFinite(v) && v > 0;
const flag: Check = (v) => typeof v === "boolean";
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const optional =
  (check: Check): Check =>
  (v) =>
    v === undefined || check(v);
const list =
  (check: Check): Check =>
  (v) =>
    Array.isArray(v) && v.every(check);
const record =
  (check: Check): Check =>
  (v) =>
    object(v) && Object.values(v).every(check);
const shape =
  (fields: Record<string, Check>): Check =>
  (v) =>
    object(v) && Object.entries(fields).every(([k, check]) => check(v[k]));
const point = shape({ x: num, y: num });
const dimensions = { width: positive, height: positive };
const label = optional(text);
const position = optional(point);
const side: Check = (v) =>
  ["left", "right", "top", "bottom"].includes(String(v)) && text(v);
const placement = shape({
  x: num,
  y: num,
  width: optional(positive),
  height: optional(positive),
  visible: optional(flag),
  locked: optional(flag),
});
const oneOf =
  (...values: string[]): Check =>
  (v) =>
    typeof v === "string" && values.includes(v);
const legend = shape({
  id,
  title: label,
  position: point,
  visible: optional(flag),
  columns: optional((v) => positive(v) && Number.isSafeInteger(v)),
  type: oneOf("categorical", "line", "gradient", "symbol"),
  items: list(
    shape({
      label: text,
      color: id,
      componentIds: optional(list(id)),
      line: optional(oneOf("solid", "dashed", "bus", "arrow", "both")),
      symbol: optional(oneOf("dot", "ring", "diamond", "cross")),
    }),
  ),
});
const view = shape({
  wiring: optional(oneOf("architecture", "direct", "block", "circuit")),
  template: optional(id),
  variant: optional(id),
  targetId: optional(id),
  bitsPerRow: optional((v) => v === 8 || v === 16 || v === 32),
  scale: optional(oneOf("compact", "proportional")),
  showKey: optional(flag),
  legends: optional(
    (v) =>
      list(legend)(v) &&
      Array.isArray(v) &&
      new Set(v.map((l) => l.id)).size === v.length,
  ),
  id,
  kind: id,
  placements: record(placement),
  routes: optional(record(list(point))),
  viewport: optional(shape(dimensions)),
});
const natural: Check = (v) => Number.isSafeInteger(v) && Number(v) >= 0;
const count: Check = (v) => natural(v) && positive(v);
const level = oneOf("high", "low", "x", "z", "data");
const component = shape({
  shape: optional(oneOf(...nodeShapes)),
  initial: optional(flag),
  selectPin: optional(id),
  clock: optional(
    shape({
      sourceMHz: optional(positive),
      multiply: positive,
      divide: positive,
    }),
  ),
  domain: optional(shape({ alwaysOn: flag, members: list(id) })),
  irq: optional(shape({ channel: natural, priority: natural, masked: flag })),
  address: optional(
    shape({
      start: (v) =>
        typeof v === "string" &&
        /^(0x[0-9a-f]+|[0-9]+)$/i.test(v) &&
        v.length <= 66,
      stride: Number.isSafeInteger,
      count,
    }),
  ),
  id,
  label: text,
  layer: num,
  position,
  order: optional(num),
  description: label,
  color: label,
  width: optional(positive),
  height: optional(positive),
  icon: optional((v) => text(v) || shape({ path: text })(v)),
  pins: optional(
    list(
      shape({
        name: id,
        side: (v) => v === "left" || v === "right",
        offset: num,
      }),
    ),
  ),
});
const link = {
  id,
  label,
  arrow: optional((v) => flag(v) || v === "both"),
  busId: optional(id),
  bus: optional(flag),
  kind: label,
};
const endpoint = shape({
  componentId: optional(id),
  portId: optional(id),
  symbolId: optional(id),
  side: optional(side),
  pin: optional(id),
});
const address: Check = (v) =>
  typeof v === "string" && /^(0x[\da-f]+|[0-9]+)$/i.test(v) && v.length <= 1026;
const regions = list(
  shape({
    id,
    label: text,
    start: address,
    end: address,
    access: label,
    origin: oneOf("declared", "inferred", "manual"),
  }),
);
const register = shape({
  id,
  label: text,
  position: point,
  description: label,
  peripheral: label,
  address: label,
  offset: optional(address),
  resetMask: optional(address),
  resetValue: optional(address),
  access: label,
  size: optional(
    (v) => positive(v) && Number.isInteger(v) && Number(v) <= 1024,
  ),
  bits: list(
    shape({
      id: optional(id),
      reserved: optional(flag),
      name: text,
      from: num,
      to: num,
      access: label,
      description: label,
      modifiedWriteValues: label,
      values: optional(
        list(shape({ name: text, value: label, description: label })),
      ),
    }),
  ),
});
const diagram = shape({
  regions: optional(regions),
  title: text,
  components: list(component),
  connections: (v) => v === undefined,
  nets: list(
    shape({
      ...link,
      source: endpoint,
      target: endpoint,
      route: optional(list(point)),
      width: optional(count),
      showWidth: optional(flag),
      curve: optional(flag),
    }),
  ),
  groups: optional(
    list(
      shape({
        id,
        label: text,
        position: point,
        ...dimensions,
        parentId: optional(id),
      }),
    ),
  ),
  modules: optional(list(shape({ id, label: text, parentId: optional(id) }))),
  ports: optional(
    list(
      shape({
        id,
        label: text,
        position: point,
        side,
        compact: optional(flag),
      }),
    ),
  ),
  symbols: optional(
    list(shape({ id, kind: id, position: point, label, value: label })),
  ),

  registers: optional(list(register)),
  ballMaps: optional(
    list(
      shape({
        id,
        label,
        position: point,
        rows: list(text),
        columns: list(num),
        balls: list(shape({ row: text, col: num, label })),
      }),
    ),
  ),
  stacks: optional(
    list(
      shape({
        id,
        label,
        position: point,
        layers: list(shape({ id, label: text })),
        tsvs: optional(list(shape({ x: num, from: id, to: id, label }))),
      }),
    ),
  ),
  pipeline: optional(
    shape({
      position,
      rows: list(
        shape({
          instruction: text,
          cycles: list((v) => v === null || text(v)),
        }),
      ),
    }),
  ),
  frame: optional(
    shape({
      id,
      bitTimeUs: optional(positive),
      fields: list(
        shape({
          id,
          name: id,
          bits: count,
          group: label,
          value: label,
          color: label,
        }),
      ),
    }),
  ),
  timing: optional(
    shape({
      id,
      position,
      spi: optional(
        shape({
          mode: optional((v) => natural(v) && Number(v) <= 3),
          bits: optional((v) => count(v) && Number(v) <= spiLimits.maxBits),
          period: optional(
            (v) =>
              num(v) &&
              Number(v) >= spiLimits.minPeriod &&
              Number(v) <= spiLimits.maxPeriod,
          ),
          transfer: optional(oneOf("read", "write", "duplex")),
          data: optional(
            (v) => typeof v === "string" && /^(0x)?[0-9a-f]{1,16}$/i.test(v),
          ),
        }),
      ),
      duration: positive,
      scale: optional(positive),
      unit: label,
      signals: list(
        shape({
          id,
          label: text,
          initial: level,
          transitions: optional(list(shape({ at: num, to: level, label }))),
        }),
      ),
      markers: optional(list(shape({ at: num, end: optional(num), label }))),
    }),
  ),
  heatmap: optional(
    shape({
      position,
      label: text,
      unit: text,
      values: list(list((v) => v === null || num(v))),
      range: optional(list(num)),
      palette: optional(list(text)),
    }),
  ),
  wafer: optional(
    shape({
      position,
      diameter: positive,
      bins: record(shape({ label: text, color: text, result: id })),
      dies: list(shape({ x: num, y: num, bin: id })),
    }),
  ),
  packageSection: optional(
    shape({
      position,
      rows: list(
        shape({
          height: positive,
          pitch: optional(positive),
          parts: list(
            shape({
              label: text,
              x: num,
              width: positive,
              color: text,
              vias: optional(list(num)),
            }),
          ),
        }),
      ),
      wires: optional(
        list(shape({ fromRow: num, toRow: num, fromX: num, toX: num })),
      ),
    }),
  ),
});

/** Parse a project and reject broken references before replacing the current document. */
export function parseProject(source: string): ChipProject {
  const value: unknown = JSON.parse(source.replace(/^\uFEFF/, ""));
  if (!object(value) || value.schemaVersion !== 2)
    throw new Error("不支持此项目版本，请使用 ChipCanvas 2 项目");
  const localized = shape({ en: text, zh: text });
  const valid = shape({
    title: text,
    id,
    diagram,
    views: list(view),
    document: shape({
      language: oneOf("zh", "en"),
      theme: oneOf("mono", "color"),
      widthMm: (v) => num(v) && Number(v) >= 71 && Number(v) <= 529,
      figures: list(
        shape({
          id,
          viewId: id,
          title: localized,
          caption: localized,
          chapter: (v) => positive(v) && Number.isSafeInteger(v),
        }),
      ),
    }),
    sources: list(
      shape({
        kind: oneOf("svd"),
        device: id,
        xml: text,
        peripheralName: label,
        warnings: list(text),
        baseline: shape({ registers: list(register), regions }),
      }),
    ),
  });
  if (!valid(value) || "view" in value || "views" in (value.diagram as object))
    throw new Error("请检查图纸、组件和布局字段");
  const project = value as ChipProject;
  const { views, document, sources } = project;
  for (const view of views) {
    const kind: string = view.kind;
    if (
      [
        "functional-block",
        "multiplexing",
        "interrupt",
        "data-transfer",
        "clock-path",
      ].includes(kind)
    ) {
      view.kind = kind === "clock-path" ? "clock-domain" : "architecture";
      view.wiring = "block";
    } else if (kind === "noc" || kind === "axi") view.kind = "interconnect";
    if (!Object.hasOwn(diagramTypes, view.kind))
      throw new Error("未知图种 " + view.kind);
  }
  const viewIds = new Set(views.map((v) => v.id));
  if (
    !views.length ||
    viewIds.size !== views.length ||
    !document.figures.length ||
    document.figures.some((f) => !viewIds.has(f.viewId)) ||
    new Set(document.figures.map((f) => f.id)).size !== document.figures.length
  )
    throw new Error("视图或插图标识重复、缺失");
  if (sources.length > 1) throw new Error("仅支持单个 SVD 来源");
  regionWarnings(project.diagram.regions ?? []);
  if (sources.length) {
    const registers = project.diagram.registers ?? [];
    const regIds = new Set(registers.map((r) => r.id));
    const peripherals = new Set(registers.map((r) => r.peripheral));
    for (const r of registers) {
      const fieldIds = new Set<string>();
      if (!r.size || !r.peripheral || !address(r.address) || !address(r.offset))
        throw new Error("寄存器属性无效 " + r.id);
      let high = r.size - 1;
      for (const bit of r.bits) {
        if (!bit.reserved) {
          const fieldId = bit.id ?? bit.name;
          if (!fieldId.trim() || fieldIds.has(fieldId))
            throw new Error("重复或空位域标识 " + r.id);
          fieldIds.add(fieldId);
        }
        if (
          bit.from !== high ||
          bit.to < 0 ||
          !Number.isInteger(bit.to) ||
          bit.to > high
        )
          throw new Error("位域范围无效 " + r.id);
        high = bit.to - 1;
      }
      if (high !== -1) throw new Error("位域缺失 " + r.id);
    }
    for (const v of views) {
      if (
        v.kind === "memory-map" ||
        (v.kind === "register-fields" && regIds.has(v.targetId!)) ||
        (v.kind === "register-map" && peripherals.has(v.targetId))
      )
        continue;
      throw new Error("无效的寄存器视图 " + v.id);
    }
  }
  const ids = new Set(project.diagram.components.map((c) => c.id));
  for (const v of views) {
    const bound = new Set<string>();
    for (const legend of v?.legends ?? []) {
      if (!legend.items.length) throw new Error("图例至少需要一项");
      for (const item of legend.items)
        for (const id of item.componentIds ?? []) {
          if (!ids.has(id)) throw new Error("图例关联的组件不存在 " + id);
          if (legend.type !== "categorical") continue;
          if (bound.has(id)) throw new Error("组件重复关联色块 " + id);
          bound.add(id);
        }
    }
  }
  validateMcu(project.diagram);
  const [issue] = validateDiagram(project.diagram);
  if (issue)
    throw new Error(`请检查 ${issue.path} 中的引用或重复标识 ${issue.id}`);
  return project;
}
