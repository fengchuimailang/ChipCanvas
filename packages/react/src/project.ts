import {
  validateDiagram,
  type ChipDiagram,
  type ChipView,
} from "@chipcanvas/core";

export type EditorProject = { diagram: ChipDiagram; view?: ChipView };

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
const view = shape({
  id,
  kind: id,
  placements: record(placement),
  routes: optional(record(list(point))),
  viewport: optional(shape(dimensions)),
});
const component = shape({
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
  arrow: optional(flag),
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
const diagram = shape({
  title: text,
  components: list(component),
  connections: list(shape({ ...link, source: id, target: id })),
  nets: optional(
    list(
      shape({
        ...link,
        source: endpoint,
        target: endpoint,
        route: optional(list(point)),
      }),
    ),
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
  ports: optional(list(shape({ id, label: text, position: point, side }))),
  symbols: optional(
    list(shape({ id, kind: id, position: point, label, value: label })),
  ),
  views: optional(list(view)),
  registers: optional(
    list(
      shape({
        id,
        label: text,
        position: point,
        bits: list(shape({ name: text, from: num, to: num })),
      }),
    ),
  ),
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
  timing: optional(
    shape({
      id,
      position,
      duration: positive,
      signals: list(
        shape({
          id,
          label: text,
          initial: text,
          transitions: optional(list(shape({ at: num, to: text, label }))),
        }),
      ),
      markers: optional(list(shape({ at: num, label }))),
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
export function parseEditorProject(source: string): EditorProject {
  const value: unknown = JSON.parse(source.replace(/^\uFEFF/, ""));
  if (!object(value) || !diagram(value.diagram) || !optional(view)(value.view))
    throw new Error("请检查图纸、组件和布局字段");
  const project = value as EditorProject;
  const [issue] = validateDiagram(project.diagram);
  if (issue)
    throw new Error(`请检查 ${issue.path} 中的引用或重复标识 ${issue.id}`);
  return project;
}
