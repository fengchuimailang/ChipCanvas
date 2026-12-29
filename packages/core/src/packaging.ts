import type { ChipDiagram, Point, ChipNetEndpoint } from "./model.js";
type Die = {
  id: string;
  label: string;
  position: Point;
  width: number;
  height: number;
  icon?: string;
  description?: string;
  color?: string;
};
type DieLink = {
  id: string;
  from: string;
  to: string;
  label: string;
  route?: Point[];
  sides?: [
    NonNullable<ChipNetEndpoint["side"]>,
    NonNullable<ChipNetEndpoint["side"]>,
  ];
};
export type ChipletOptions = {
  title: string;
  interposer: {
    label: string;
    width: number;
    height: number;
    position?: Point;
  };
  dies: Die[];
  links: DieLink[];
};
function positive(n: number) {
  if (!Number.isFinite(n) || n <= 0)
    throw new RangeError("Expected a positive dimension");
  return n;
}
/** The local origin for dies and route bends is the interposer's upper left corner. */
export function createChiplet({
  title,
  interposer,
  dies,
  links,
}: ChipletOptions): ChipDiagram {
  const { position = { x: 30, y: 65 }, width, height, label } = interposer;
  positive(width);
  positive(height);
  const absolute = (p: Point) => ({ x: p.x + position.x, y: p.y + position.y });
  const ids = new Set<string>();
  const components = dies.map((die, layer) => {
    const { x, y } = die.position;
    if (
      ids.has(die.id) ||
      !Number.isFinite(x + y) ||
      x < 0 ||
      y < 0 ||
      x + positive(die.width) > width ||
      y + positive(die.height) > height
    )
      throw new RangeError("Invalid die " + die.id);
    ids.add(die.id);
    return {
      color: "#d7e8ff",
      ...die,
      position: absolute(die.position),
      layer,
    };
  });
  const nets = links.map(({ id, from, to, sides, label, route }) => {
    if (!ids.has(from) || !ids.has(to))
      throw new RangeError("Unknown die in " + id);
    return {
      id,
      label,
      source: { componentId: from, side: sides?.[0] },
      target: { componentId: to, side: sides?.[1] },
      route: route?.map(absolute),
      arrow: false,
    };
  });
  return {
    title,
    components,
    connections: [],
    nets,
    groups: [
      {
        id: "interposer",
        label,
        position,
        width,
        height,
        labelSize: 17,
        color: "#e5ecf4",
      },
    ],
  };
}

export type PackagePart = {
  label: string;
  x: number;
  width: number;
  color: string;
  vias?: number[];
};
export type PackageRow = {
  height: number;
  parts: PackagePart[];
  joint?: "microbump" | "bump" | "bond" | "ball";
  pitch?: number;
};
export type BondWire = {
  fromRow: number;
  toRow: number;
  fromX: number;
  toX: number;
  rise?: number;
};
export type PackageSection = {
  position?: Point;
  rows: PackageRow[];
  wires?: BondWire[];
};
export const sectionOrigin = { x: 110, y: 86 };
const gaps = { microbump: 12, bump: 22, bond: 4, ball: 34 };
/** Vertical geometry and joint locations only. Dimensions are drawing units. */
export function sectionGeometry(data: PackageSection) {
  const wires = data.wires ?? [];
  let height = 0,
    width = 0;
  const rows = data.rows.map(({ height: h, joint, parts, pitch }, i) => {
    const y = height;
    const gap = joint ? gaps[joint] : 0;
    height += positive(h) + gap;
    let last = 0;
    const contacts: number[] = [];
    const spacing = positive(pitch ?? (gap * 1.8 || 1));
    if (spacing < 1)
      throw new RangeError("Pitch must be at least one drawing unit");
    for (const part of [...parts].sort((a, b) => a.x - b.x)) {
      const right = part.x + positive(part.width);
      if (
        !Number.isFinite(right) ||
        part.x < last ||
        part.vias?.some((x) => !Number.isFinite(x) || x < 0 || x > part.width)
      )
        throw new RangeError("Invalid package part " + part.label);
      last = right;
      width = Math.max(width, right);
      if (!joint || joint === "bond") continue;
      // Only place contacts in the overlap between adjacent pieces.
      const below = data.rows[i + 1]?.parts ?? [part];
      for (const next of below) {
        const start = Math.max(next.x, part.x);
        const end = Math.min(next.x + next.width, right);
        const n = Math.floor((end - start) / spacing);
        if (n > 10000) throw new RangeError("Too many contacts");
        for (let k = 0; k < n; k++)
          contacts.push((start + end) / 2 + (k - (n - 1) / 2) * spacing);
      }
    }
    return { y, height: h, parts, joint, gap, contacts };
  });
  let headroom = 0;
  const paths = wires.map(({ fromRow, toRow, fromX, toX, rise = 65 }) => {
    const a = rows[fromRow],
      b = rows[toRow];
    const touches = (row: typeof a, x: number) =>
      row?.parts.some((part) => x >= part.x && x <= part.x + part.width);
    if (!touches(a, fromX) || !touches(b, toX))
      throw new RangeError("Wire misses a package part");
    const top = Math.min(a.y, b.y) - positive(rise);
    headroom = Math.max(headroom, -top);
    return `M${fromX} ${a.y} C${fromX} ${top} ${toX} ${top} ${toX} ${b.y}`;
  });
  return { rows, paths, width, height: height + headroom, headroom };
}
