import { useState, useMemo } from "react";
import type {
  ChipComponent,
  ChipView,
  Point,
  TraceDirection,
} from "@chipcanvas/core";

export function useSelection(view?: ChipView) {
  const [direction, setDirection] = useState<TraceDirection>();
  const [ids, setIds] = useState<string[]>([]);
  const [netId, setNetId] = useState<string>();
  function select(component: ChipComponent, additive: boolean) {
    setDirection(undefined);
    setNetId(undefined);
    const id = component.id;
    setIds((current) =>
      !additive
        ? [id]
        : current.includes(id)
          ? current.filter((item) => item !== id)
          : [...current, id],
    );
  }
  function selectNet(id?: string) {
    setIds([]);
    setDirection(undefined);
    setNetId(id);
  }
  const movable = ids.filter(
    (id) =>
      !view?.placements[id]?.locked && view?.placements[id]?.visible !== false,
  );

  function align(
    mode: "left" | "top" | "distribute",
    positions: Record<string, Point>,
  ) {
    const next = { ...positions };
    const selected = movable
      .map((id) => ({ id, point: positions[id] }))
      .filter((item) => item.point);
    if (selected.length < 2) return next;
    if (mode === "distribute") {
      selected.sort((a, b) => a.point.x - b.point.x);
      const start = selected[0].point.x;
      const step = (selected.at(-1)!.point.x - start) / (selected.length - 1);
      selected.forEach(({ id, point }, i) => {
        next[id] = { ...point, x: start + i * step };
      });
    } else {
      const axis = mode === "left" ? "x" : "y";
      const value = Math.min(...selected.map((item) => item.point[axis]));
      for (const { id, point } of selected)
        next[id] = { ...point, [axis]: value };
    }
    return next;
  }
  return {
    ids: useMemo(() => new Set(ids), [ids]),
    direction,
    setDirection,
    netId,
    select,
    selectNet,
    movable,
    selectBox: (next: string[]) => {
      setDirection(undefined);
      setNetId(undefined);
      setIds(next);
    },
    movableCount: movable.length,
    align,
  };
}
