import type { ChipComponent, ChipLegend, ChipLegendItem } from "./model.js";

// Keep measurements deterministic in the editor and in server-rendered SVG.
function textWidth(value: string) {
  let width = 0;
  for (const char of value)
    width += /[^\x00-\xff]/.test(char) ? 14 : /[MW@%]/.test(char) ? 12 : 8;
  return width;
}

export function legendSize(legend: ChipLegend) {
  const gradient = legend.type === "gradient";
  const columns = gradient
    ? Math.max(1, legend.items.length)
    : Math.max(
        1,
        Math.min(legend.items.length, Math.floor(legend.columns || 1)),
      );
  const cellWidths = Array<number>(columns).fill(gradient ? 64 : 48);
  legend.items.forEach(({ label }, i) => {
    const col = i % columns;
    cellWidths[col] = Math.max(
      cellWidths[col],
      textWidth(label) + (gradient ? 16 : 54),
    );
  });
  if (gradient) cellWidths.fill(Math.max(...cellWidths));
  const header = legend.title ? 38 : 12;
  const width = Math.max(
    120,
    textWidth(legend.title ?? "") + 32,
    cellWidths.reduce((a, b) => a + b, 0) + 16,
  );
  const height =
    header +
    (gradient ? 42 : Math.ceil(legend.items.length / columns) * 24) +
    10;
  let x = 14;
  const offsets = cellWidths.map((w) => {
    const start = x;
    x += w;
    return start;
  });
  return { width, height, header, columns, offsets, cellWidths };
}

export function legendBindings(legends: readonly ChipLegend[] = []) {
  const bindings = new Map<string, ChipLegendItem>();
  for (const legend of legends) {
    if (legend.type !== "categorical") continue;
    for (const item of legend.items)
      for (const id of item.componentIds ?? []) bindings.set(id, item);
  }
  return bindings;
}

/** Group explicit fills once. Later edits use stable IDs, not color equality. */
export function legendItemsFromComponents(
  components: readonly ChipComponent[],
) {
  const groups = new Map<string, ChipLegendItem & { componentIds: string[] }>();
  for (const c of components) {
    if (!c.color) continue;
    const color = c.color.toLowerCase();
    const item = groups.get(color) ?? {
      label: c.label.split("\n")[0],
      color,
      componentIds: [] as string[],
    };
    item.componentIds.push(c.id);
    groups.set(color, item);
  }
  return [...groups.values()];
}

/** A component has one categorical fill per view. Omit target to unlink it. */
export function bindLegendItem(
  legends: readonly ChipLegend[],
  componentId: string,
  target?: ChipLegendItem,
): ChipLegend[] {
  return legends.map((legend) => ({
    ...legend,
    items: legend.items.map((item) => {
      const ids = item.componentIds?.filter((id) => id !== componentId) ?? [];
      if (item === target)
        return { ...item, componentIds: [...ids, componentId] };
      if (ids.length !== (item.componentIds?.length ?? 0))
        return { ...item, componentIds: ids };
      return item;
    }),
  }));
}
