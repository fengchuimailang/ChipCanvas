import type { PpaModule, PpaVersion } from "./index.js";

export function changePercent(value: number, previous?: number) {
  if (!previous) return undefined;
  const percent = ((value - previous) / previous) * 100;
  return Number.isFinite(percent) ? percent : undefined;
}

export type AreaTile = {
  module: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

/** Split the longest side near half the cumulative area. Output uses percentages. */
export function areaTreemap(run: PpaVersion, aspectRatio = 2): AreaTile[] {
  const sorted = run.modules
    .filter((m) => m.areaMm2 > 0)
    .sort((a, b) => b.areaMm2 - a.areaMm2);
  const tiles: AreaTile[] = [];
  function divide(
    items: PpaModule[],
    x: number,
    y: number,
    width: number,
    height: number,
  ) {
    if (items.length === 1) {
      tiles.push({ module: items[0].module, x, y, width, height });
      return;
    }
    const total = items.reduce((sum, item) => sum + item.areaMm2, 0);
    let sum = items[0].areaMm2;
    let mid = 1;
    while (mid < items.length - 1 && sum + items[mid].areaMm2 / 2 < total / 2) {
      sum += items[mid++].areaMm2;
    }
    const fraction = sum / total;
    if (width * aspectRatio >= height) {
      const split = width * fraction;
      divide(items.slice(0, mid), x, y, split, height);
      divide(items.slice(mid), x + split, y, width - split, height);
    } else {
      const split = height * fraction;
      divide(items.slice(0, mid), x, y, width, split);
      divide(items.slice(mid), x, y + split, width, height - split);
    }
  }
  if (sorted.length) divide(sorted, 0, 0, 100, 100);
  return tiles;
}
