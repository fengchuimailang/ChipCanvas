import type { ChipView, ChipRegister, ChipDiagram } from "@chipcanvas/core";
import {
  lines,
  type Scene,
  type Mark,
  type SceneObject,
} from "@chipcanvas/primitives";
export type Target =
  | { kind: "region"; regionId: string }
  | { kind: "register"; registerId: string }
  | {
      kind: "field";
      registerId: string;
      fieldId: string;
      unit: number;
      msb: boolean;
      lsb: boolean;
    };
export type Drawing = Scene<Target>;
export type DrawingOptions = {
  language: "zh" | "en";
  theme: "color" | "mono";
  widthMm: number;
  name: string;
  caption?: string;
  number?: string;
};
export type Data = {
  diagram: ChipDiagram;
  registers: Map<string, ChipRegister>;
  groups: Map<string, ChipRegister[]>;
};
export type DrawingContext = ReturnType<typeof createLayout>;
export function createLayout(view: ChipView, entry: DrawingOptions) {
  const doc = entry;
  const warnings: string[] = [];
  const width = (doc.widthMm * 72) / 25.4;
  if (!Number.isFinite(width) || width < 200 || width > 1500)
    throw new Error("印刷宽度应为 71–529 mm");
  const narrow = width < 390,
    zh = doc.language === "zh",
    color = doc.theme === "color";
  const ink = color ? "#123651" : "#181818",
    muted = color ? "#35586c" : "#484848";
  const shade = color ? "#daebf6" : "#eaeaea",
    accent = color ? "#007571" : ink;
  const w = width - 16;

  const pages: Drawing[] = [];
  let marks: Mark[] = [],
    objects: SceneObject<Target>[] = [],
    y = 0;
  function hit(
    id: string,
    target: Target,
    x: number,
    y: number,
    width: number,
    height: number,
  ) {
    objects.push({ id, target, bounds: { x, y, width, height } });
  }
  function rect(
    x: number,
    top: number,
    wide: number,
    h: number,
    fill: string,
    stroke = "none",
  ) {
    marks.push({
      kind: "rect",
      bounds: { x, y: top, width: wide, height: h },
      fill,
      stroke,
    });
  }
  function label(
    x: number,
    baseline: number,
    value: string,
    size = 9,
    bold = false,
    fill = ink,
    center = false,
  ) {
    marks.push({
      kind: "text",
      x,
      y: baseline,
      value,
      size,
      bold,
      fill,
      center,
    });
  }
  function paragraph(value: string, size = 9, bold = false, fill = ink) {
    for (const line of lines(value, w, size)) {
      y += size + 3;
      label(0, y, line, size, bold, fill);
    }
  }
  function begin() {
    marks = [];
    objects = [];
    y = 0;
    paragraph(
      (entry.number ? entry.number + "   /   " : "") +
        view.kind.replaceAll("-", " ").toUpperCase() +
        (pages.length ? "    ·    " + (pages.length + 1) : ""),
      7.5,
      true,
      accent,
    );
    paragraph(entry.name, 12, true);
    y += 6;
    rect(0, y, w, 1, ink);
    y += 6;
  }
  function finish() {
    if (entry.caption) {
      y += 5;
      paragraph(entry.caption, 9, false, muted);
    }
    const height = Math.ceil(y + 18);
    if (height > 765)
      warnings.push(view.id + " 第 " + (pages.length + 1) + " 页超出建议页高");
    pages.push({
      title: entry.name,
      width,
      height,
      widthMm: doc.widthMm,
      inset: 8,
      marks,
      objects,
    });
  }
  function space(h: number, head?: () => void) {
    if (y > 60 && y + h > 695) {
      finish();
      begin();
      head?.();
    }
  }
  function table(
    headers: string[],
    fractions: number[],
    rows: string[][],
    targets?: Target[],
  ) {
    const widths = fractions.map((v) => v * w);
    function row(
      cells: string[],
      header = false,
      odd = false,
      target?: Target,
    ) {
      const size = narrow ? 7.5 : 8.5;
      const wrapped = cells.map((c, i) => lines(c, widths[i] - 8, size));
      const h = Math.max(...wrapped.map((col) => col.length)) * (size + 3) + 9;
      if (!header) space(h, () => row(headers, true));
      if (target?.kind === "register")
        hit("register:" + target.registerId, target, 0, y, w, h);
      rect(0, y, w, h, header ? shade : odd ? "#f6f6f6" : "white");
      let x = 0;
      wrapped.forEach((col, i) => {
        col.forEach((s, j) =>
          label(
            x + 4,
            y + size + 4 + j * (size + 3),
            s,
            size,
            header || i === 0,
          ),
        );
        x += widths[i];
      });
      y += h;
      rect(0, y, w, 0.4, muted);
    }
    space(48);
    row(headers, true);
    rows.forEach((r, i) => row(r, false, i % 2 === 1, targets?.[i]));
  }

  begin();
  return {
    view,
    w,
    narrow,
    zh,
    color,
    ink,
    muted,
    shade,
    accent,
    rect,
    label,
    paragraph,
    space,
    table,
    hit,
    get y() {
      return y;
    },
    set y(next: number) {
      y = next;
    },
    complete() {
      if (view.showKey)
        paragraph(
          zh
            ? "R 只读   W 只写   R/W 读写   W1C 写 1 清零   x 未知"
            : "R Read   W Write   R/W Read/write   W1C Write one to clear   x Unknown",
          7.5,
          false,
          muted,
        );
      finish();
      return { pages, warnings };
    },
  };
}
