import { useState, useRef, useEffect } from "react";
import type { Point } from "@chipcanvas/core";

/** 判断两个坐标表是否包含相同的位置。 */
function samePositions(
  left: Record<string, Point>,
  right: Record<string, Point>,
): boolean {
  const leftIds = Object.keys(left);
  return (
    leftIds.length === Object.keys(right).length &&
    leftIds.every(
      (id) => left[id].x === right[id]?.x && left[id].y === right[id]?.y,
    )
  );
}

type Positions = Record<string, Point>;
type Edit = { before: Positions; after: Positions };
type History = { past: Edit[]; future: Edit[] };
const HISTORY_LIMIT = 100;

export function useLayoutHistory(
  initial: Positions,
  notify: (next: Positions) => void,
  external = false,
) {
  const [positions, setPositions] = useState(initial);
  const [history, setHistory] = useState<History>({ past: [], future: [] });
  const current = useRef(initial);
  const baseline = useRef(initial);
  const lastInput = useRef(initial);

  useEffect(() => {
    const changed = !samePositions(lastInput.current, initial);
    lastInput.current = initial;
    // A controlled host may echo every preview via onViewChange.
    if (!changed || samePositions(current.current, initial)) return;
    baseline.current = initial;
    current.current = initial;
    setPositions(initial);
    setHistory({ past: [], future: [] });
  }, [initial]);

  function preview(next: Positions) {
    current.current = next;
    setPositions(next);
    if (!external) notify(next);
  }

  function commit(previous: Positions, next = current.current) {
    // Layout gestures move existing components. A new component set resets history.
    const changed = Object.keys(next).filter(
      (id) => next[id].x !== previous[id]?.x || next[id].y !== previous[id]?.y,
    );
    if (!changed.length) return;
    if (external) {
      if (next !== current.current) preview(next);
      notify(next);
      return;
    }
    const pick = (source: Positions) =>
      Object.fromEntries(changed.map((id) => [id, source[id]]));
    const edit = { before: pick(previous), after: pick(next) };
    setHistory({
      past: [...history.past, edit].slice(-HISTORY_LIMIT),
      future: [],
    });
    if (next !== current.current) preview(next);
  }

  function undo() {
    const previous = history.past.at(-1);
    if (!previous) return;
    setHistory({
      past: history.past.slice(0, -1),
      future: [previous, ...history.future],
    });
    preview({ ...current.current, ...previous.before });
  }

  function redo() {
    const next = history.future[0];
    if (!next) return;
    setHistory({
      past: [...history.past, next],
      future: history.future.slice(1),
    });
    preview({ ...current.current, ...next.after });
  }

  function reset() {
    setHistory({ past: [], future: [] });
    if (!samePositions(current.current, baseline.current)) {
      preview(baseline.current);
      if (external) notify(baseline.current);
    }
  }

  return {
    positions,
    preview,
    commit,
    undo,
    redo,
    reset,
    canUndo: !!history.past.length,
    canRedo: !!history.future.length,
  };
}
