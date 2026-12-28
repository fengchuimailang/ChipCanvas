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
type History = { past: Positions[]; future: Positions[] };
const HISTORY_LIMIT = 100;

export function useLayoutHistory(
  initial: Positions,
  notify: (next: Positions) => void,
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
    notify(next);
  }

  function commit(previous: Positions, next = current.current) {
    if (samePositions(previous, next)) return;
    setHistory({
      past: [...history.past, previous].slice(-HISTORY_LIMIT),
      future: [],
    });
    if (next !== current.current) preview(next);
  }

  function undo() {
    const previous = history.past.at(-1);
    if (!previous) return;
    setHistory({
      past: history.past.slice(0, -1),
      future: [current.current, ...history.future],
    });
    preview(previous);
  }

  function redo() {
    const next = history.future[0];
    if (!next) return;
    setHistory({
      past: [...history.past, current.current],
      future: history.future.slice(1),
    });
    preview(next);
  }

  function reset() {
    setHistory({ past: [], future: [] });
    if (!samePositions(current.current, baseline.current))
      preview(baseline.current);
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
