/** Coordinates are in the local SVG user space. Interaction metadata never paints. */
export type Bounds = { x: number; y: number; width: number; height: number };
export type SceneObject<T> = { id: string; bounds: Bounds; target: T };
export type Mark =
  | { kind: "rect"; bounds: Bounds; fill: string; stroke: string }
  | {
      kind: "text";
      x: number;
      y: number;
      value: string;
      size: number;
      bold: boolean;
      fill: string;
      center: boolean;
    };
export type Scene<T> = {
  title: string;
  width: number;
  height: number;
  widthMm: number;
  inset: number;
  marks: Mark[];
  objects: SceneObject<T>[];
};
export const sceneFont = "Arial, Noto Sans SC, sans-serif";
export function bitBounds(
  high: number,
  from: number,
  to: number,
  unit: number,
  y: number,
  height: number,
): Bounds {
  return { x: (high - from) * unit, y, width: (from - to + 1) * unit, height };
}
export { lines } from "./text.js";
