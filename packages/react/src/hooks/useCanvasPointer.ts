import { useRef, useState, useEffect, type PointerEvent } from "react";
import type { useSelection } from "./useSelection.js";
import type { ChipComponent, Point } from "@chipcanvas/core";
import type { useLayoutHistory } from "./useLayoutHistory.js";

type Drag = {
  pointerId: number;
  start: Point;
  origin: Point;
} & (
  | { kind: "pan" }
  | { kind: "box" }
  | { kind: "component"; ids: string[]; before: Record<string, Point> }
);

const initialViewport = { pan: { x: 0, y: 0 }, zoom: 1 };

function svgPoint(
  svg: SVGSVGElement,
  event: { clientX: number; clientY: number },
): Point {
  const matrix = svg.getScreenCTM();
  if (!matrix) return { x: event.clientX, y: event.clientY };
  return new DOMPoint(event.clientX, event.clientY).matrixTransform(
    matrix.inverse(),
  );
}

export function useCanvasPointer(
  layout: ReturnType<typeof useLayoutHistory>,
  selection: ReturnType<typeof useSelection>,
  components: ChipComponent[],
) {
  const [box, setBox] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  }>();
  const [snap, setSnap] = useState(false);
  const moved = useRef(false);
  const pending = useRef<(() => void) | null>(null);
  const frame = useRef<number | undefined>(undefined);
  function flush() {
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = undefined;
    pending.current?.();
    pending.current = null;
  }
  useEffect(
    () => () => {
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    },
    [],
  );
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const [{ zoom, pan }, setViewport] = useState(initialViewport);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    // React's passive wheel handler cannot stop the page from scrolling.
    function wheel(event: WheelEvent) {
      if (!event.deltaY || !svg) return;
      event.preventDefault();
      if (drag.current) return;
      const cursor = svgPoint(svg, event);
      const maximum = Math.max(2.5, 2.5 / (svg.getScreenCTM()?.a || 1));
      setViewport(({ zoom, pan }) => {
        const next = Math.min(
          Math.max(zoom, maximum),
          Math.max(
            Math.min(0.02, zoom),
            zoom * (event.deltaY < 0 ? 1.1 : 1 / 1.1),
          ),
        );
        const ratio = next / zoom;
        return {
          zoom: next,
          pan: {
            x: cursor.x - (cursor.x - pan.x) * ratio,
            y: cursor.y - (cursor.y - pan.y) * ratio,
          },
        };
      });
    }
    svg.addEventListener("wheel", wheel, { passive: false });
    return () => svg.removeEventListener("wheel", wheel);
  }, []);

  function beginComponentDrag(event: PointerEvent<SVGGElement>, id: string) {
    moved.current = false;
    event.stopPropagation();
    if (event.button !== 0 || drag.current || !svgRef.current) return;
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      kind: "component",
      ids: selection.ids.has(id) ? selection.movable : [id],
      pointerId: event.pointerId,
      start: svgPoint(svgRef.current, event),
      origin: layout.positions[id],
      before: layout.positions,
    };
  }

  function beginPan(event: PointerEvent<SVGSVGElement>) {
    if (
      event.button !== 0 ||
      drag.current ||
      (event.target instanceof Element &&
        event.target.closest(".chipcanvas__interactive"))
    )
      return;
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      kind: event.shiftKey ? "box" : "pan",
      pointerId: event.pointerId,
      start: svgPoint(event.currentTarget, event),
      origin: pan,
    };
  }

  function movePointer(event: PointerEvent<SVGSVGElement>) {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const point = svgPoint(event.currentTarget, event);
    const dx = point.x - active.start.x;
    const dy = point.y - active.start.y;
    if (active.kind === "box") {
      setBox({
        x: Math.min(active.start.x, point.x),
        y: Math.min(active.start.y, point.y),
        width: Math.abs(dx),
        height: Math.abs(dy),
      });
    } else if (active.kind === "pan") {
      setViewport({
        zoom,
        pan: { x: active.origin.x + dx, y: active.origin.y + dy },
      });
    } else {
      if (!moved.current && Math.hypot(dx, dy) < 1) return;
      moved.current = true;
      const grid = (n: number) =>
        snap && !event.altKey ? Math.round(n / 10) * 10 : n;
      const x = grid(active.origin.x + dx / zoom) - active.origin.x;
      const y = grid(active.origin.y + dy / zoom) - active.origin.y;
      pending.current = () => {
        const next = { ...active.before };
        for (const id of active.ids) {
          const p = active.before[id];
          if (p) next[id] = { x: p.x + x, y: p.y + y };
        }
        layout.preview(next);
      };
      frame.current ??= requestAnimationFrame(flush);
    }
  }

  function endPointer(event: PointerEvent<SVGSVGElement>) {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    drag.current = null;
    if (active.kind === "box") {
      setBox(undefined);
      if (event.type !== "pointerup") return;
      const end = svgPoint(event.currentTarget, event);
      const left = (Math.min(active.start.x, end.x) - pan.x) / zoom;
      const top = (Math.min(active.start.y, end.y) - pan.y) / zoom;
      const right = (Math.max(active.start.x, end.x) - pan.x) / zoom;
      const bottom = (Math.max(active.start.y, end.y) - pan.y) / zoom;
      selection.selectBox(
        components
          .filter((c) => {
            const p = layout.positions[c.id];
            return (
              p &&
              p.x <= right &&
              p.y <= bottom &&
              p.x + (c.width ?? 190) >= left &&
              p.y + (c.height ?? 92) >= top
            );
          })
          .map((c) => c.id),
      );
    } else if (active.kind === "component") {
      if (event.type === "pointercancel") {
        pending.current = null;
        flush();
        layout.preview(active.before);
      } else {
        flush();
        layout.commit(active.before);
        if (moved.current && !selection.ids.has(active.ids[0]))
          selection.selectBox(active.ids);
      }
    } else if (event.type === "pointercancel") {
      setViewport({ pan: active.origin, zoom });
    } else if (
      event.type === "pointerup" &&
      Math.hypot(pan.x - active.origin.x, pan.y - active.origin.y) < 2
    ) {
      selection.selectNet();
    }
  }

  function center(point: Point, scale = zoom) {
    const box = svgRef.current!.viewBox.baseVal;
    setViewport({
      zoom: scale,
      pan: {
        x: box.x + box.width / 2 - point.x * scale,
        y: box.y + box.height / 2 - point.y * scale,
      },
    });
  }

  function fit() {
    const svg = svgRef.current;
    const bounds = svg?.querySelector<SVGGElement>("[data-scene]")?.getBBox();
    if (!bounds || !svg) return;
    const box = svg.viewBox.baseVal;
    const scale = Math.min(
      2.5,
      box.width / (bounds.width + 64),
      box.height / (bounds.height + 64),
    );
    center(
      { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 },
      scale,
    );
  }

  return {
    box,
    snap,
    setSnap,
    didDrag: () => moved.current,
    center,
    fit,
    svgRef,
    zoom,
    pan,
    beginComponentDrag,
    beginPan,
    movePointer,
    endPointer,
    isDragging: () => drag.current !== null,
    resetViewport: () => setViewport(initialViewport),
  };
}
