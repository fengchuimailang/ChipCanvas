import type { Point } from "./model.js";
export type WaferBin = {
  label: string;
  color: string;
  result: "pass" | "fail" | "untested";
};
export type WaferDie = { x: number; y: number; bin: string };
export type ChipWafer = {
  position?: Point;
  /** Number of die pitches across the diameter. Coordinates are centered on the wafer. */
  diameter: number;
  bins: Record<string, WaferBin>;
  dies: WaferDie[];
};
export type ChipHeatmap = {
  position?: Point;
  label: string;
  unit: string;
  values: (number | null)[][];
  range?: [number, number];
  palette?: string[];
};
export const mapOrigin = { x: 116, y: 92 };
export function mapSize(data: ChipWafer | ChipHeatmap) {
  const wafer = "dies" in data;
  return {
    width: wafer ? 644 : 758,
    height: wafer
      ? Math.max(360, 226 + Object.keys(data.bins).length * 29)
      : 360,
  };
}
function validDiameter(d: number) {
  if (!Number.isInteger(d) || d < 2)
    throw new RangeError(
      "Wafer diameter must be an integer of at least two pitches",
    );
}
function fits(x: number, y: number, d: number) {
  return (Math.abs(x) + 0.5) ** 2 + (Math.abs(y) + 0.5) ** 2 <= (d / 2) ** 2;
}
/** Only include complete dies. An even diameter places the center between dies. */
export function waferDies(
  diameter: number,
  binAt: (x: number, y: number) => string,
): WaferDie[] {
  validDiameter(diameter);
  const dies: WaferDie[] = [];
  const start = (1 - diameter) / 2;
  for (let y = start; y <= -start; y++)
    for (let x = start; x <= -start; x++) {
      if (fits(x, y, diameter)) dies.push({ x, y, bin: binAt(x, y) });
    }
  return dies;
}

export function waferStats(data: ChipWafer) {
  validDiameter(data.diameter);
  const seen = new Set<string>();
  const counts = new Map(Object.keys(data.bins).map((k) => [k, 0]));
  let passed = 0,
    tested = 0;
  for (const { x, y, bin } of data.dies) {
    const key = x + "," + y;
    const shift = (data.diameter - 1) / 2;
    if (
      !Number.isInteger(x + shift) ||
      !Number.isInteger(y + shift) ||
      !fits(x, y, data.diameter) ||
      seen.has(key)
    )
      throw new RangeError("Invalid or duplicate die " + key);
    if (!counts.has(bin)) throw new RangeError("Unknown bin " + bin);
    seen.add(key);
    counts.set(bin, counts.get(bin)! + 1);
    const { result } = data.bins[bin];
    if (result !== "untested") tested++;
    if (result === "pass") passed++;
  }
  return { counts, passed, tested, yield: tested ? passed / tested : null };
}
const thermal = [
  "#243778",
  "#2956ab",
  "#327ec6",
  "#43acc4",
  "#80d7c4",
  "#cdedbb",
  "#fef3a7",
  "#fdd07c",
  "#f99859",
  "#e35442",
  "#ad243b",
];
export function heatScale({ values, range, palette = thermal }: ChipHeatmap) {
  const columns = values[0]?.length;
  if (!columns || values.some((row) => row.length !== columns))
    throw new RangeError("Expected a nonempty rectangular matrix");
  let min = Infinity,
    max = -Infinity;
  let peak: Point | undefined;
  for (const [y, row] of values.entries())
    for (const [x, value] of row.entries()) {
      if (value === null) continue;
      if (!Number.isFinite(value))
        throw new RangeError("Expected a finite reading or null");
      if (value > max) {
        max = value;
        peak = { x, y };
      }
      min = Math.min(min, value);
    }
  const [low, high] = range ?? (peak ? [min, max] : [0, 1]);
  if (
    !palette.length ||
    !Number.isFinite(low) ||
    !Number.isFinite(high) ||
    low > high
  )
    throw new RangeError("Invalid heat scale");
  function color(value: number | null) {
    if (value === null) return "#e2e8f0";
    const t =
      high === low
        ? 0.5
        : Math.max(0, Math.min(1, (value - low) / (high - low)));
    return palette[Math.round(t * (palette.length - 1))];
  }
  return { columns, rows: values.length, palette, low, high, peak, color };
}
