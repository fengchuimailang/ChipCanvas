import { parse } from "csv-parse/browser/esm/sync";
import type {
  ChipBall,
  ChipBallKind,
  ChipPort,
  ChipPortKind,
} from "@chipcanvas/core";
import type { ImportResult } from "./index.js";

const sides = ["left", "bottom", "right", "top"] as const;
const kinds: ChipBallKind[] = ["signal", "power", "ground", "nc"];
const portKinds: ChipPortKind[] = ["signal", "power", "ground", "nc"];
const directions = ["in", "out", "inout"] as const;

function positive(text: string, field: string) {
  const n = Number(text);
  if (!Number.isSafeInteger(n) || n < 1)
    throw new Error(`无效的 ${field} 编号：${text}`);
  return n;
}

export function importPinCsv(text: string, title = "Package"): ImportResult {
  const rows: Record<string, string>[] = parse(text, {
    bom: true,
    trim: true,
    skip_empty_lines: true,
    columns: (headers: string[]) => headers.map((s) => s.trim().toLowerCase()),
  });
  if (!rows.length) throw new Error("CSV 缺少数据行");
  const seen = new Set<string>();
  function check(key: string, label: string) {
    if (!label?.trim()) throw new Error(`缺少信号名称：${key}`);
    if (seen.has(key)) throw new Error(`编号重复：${key}`);
    seen.add(key);
  }
  if ("row" in rows[0]) {
    const balls = rows.map((line): ChipBall => {
      const row = line.row.toUpperCase(),
        col = positive(line.col, "col");
      if (!row) throw new Error("BGA 缺少 row");
      const kind = (line.kind?.toLowerCase() || "signal") as ChipBallKind;
      if (!kinds.includes(kind)) throw new Error(`未知焊球类型：${kind}`);
      const label = line.label ?? line.name;
      check(row + ":" + col, label);
      return { row, col, label, kind };
    });
    const columns = [...new Set(balls.map((b) => b.col))].sort((a, b) => a - b);
    const labels = [...new Set(balls.map((b) => b.row))];
    if (labels.length * columns.length > 100000)
      throw new Error("BGA 行列过多，请检查 CSV 格式");
    const pitch = balls.reduce(
      (max, b) => Math.max(max, (b.label?.length ?? 0) * 6 + 8),
      44,
    );
    const map = {
      id: "bga",
      position: { x: 40, y: 60 },
      rows: labels,
      columns,
      balls,
      pitch,
    };
    return {
      diagram: { title, components: [], connections: [], ballMaps: [map] },
      view: { id: "bga", kind: "ball-map", placements: {} },
      warnings: [],
    };
  }
  const pins = rows
    .map((line) => {
      const pin = positive(line.pin, "pin");
      const label = line.label ?? line.name;
      check(String(pin), label);
      const side = line.side?.toLowerCase() as ChipPort["side"];
      if (side && !sides.includes(side))
        throw new Error(`未知引脚方向：${side}`);
      const kind = (line.kind?.toLowerCase() || "signal") as ChipPortKind;
      if (!portKinds.includes(kind)) throw new Error(`未知引脚类型：${kind}`);
      const direction = line.direction?.toLowerCase() as ChipPort["direction"];
      if (direction && !directions.includes(direction))
        throw new Error(`未知引脚电气方向：${direction}`);
      const functions = (line.functions ?? line.function ?? line.alternate ?? "")
        .split(/[;,|]/)
        .map((value) => value.trim())
        .filter(Boolean);
      return {
        pin,
        label,
        side,
        kind,
        direction,
        functions: [...new Set(functions)],
      };
    })
    .sort((a, b) => a.pin - b.pin);
  const edges = { left: 0, right: 0, top: 0, bottom: 0 };
  pins.forEach((p, i) => {
    p.side ||= i < Math.ceil(pins.length / 2) ? "left" : "right";
    edges[p.side]++;
  });
  const margin = pins.reduce(
    (max, p) => Math.max(max, p.label.length * 9 + 30),
    150,
  );
  const width = Math.max(200, (Math.max(edges.top, edges.bottom) + 1) * 60);
  const height = Math.max(140, (Math.max(edges.left, edges.right) + 1) * 40);
  const cursor = { left: 0, right: 0, top: 0, bottom: 0 };
  const ports = pins.map(
    ({ pin, label, side, kind, direction, functions }): ChipPort => {
    const t = ++cursor[side] / (edges[side] + 1);
    const x =
      margin + width * { left: 0, right: 1, top: 1 - t, bottom: t }[side];
    const y = 80 + height * { left: t, right: 1 - t, top: 0, bottom: 1 }[side];
      return {
        id: String(pin),
        label,
        pin,
        side,
        position: { x, y },
        kind,
        direction,
        ...(functions.length ? { functions } : {}),
      };
    },
  );
  const body = {
    id: "package",
    label: "",
    position: { x: margin, y: 80 },
    width,
    height,
    color: "#ffffff",
  };
  return {
    diagram: { title, components: [], connections: [], ports, groups: [body] },
    view: {
      id: "package",
      kind: "package-2d",
      placements: {},
      viewport: { width: width + 2 * margin, height: height + 160 },
    },
    warnings: [],
  };
}
