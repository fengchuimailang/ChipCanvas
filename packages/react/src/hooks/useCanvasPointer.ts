import { useRef, useState, useEffect, type PointerEvent } from "react";
import type { Point } from "@chipcanvas/core";
import type { useLayoutHistory } from "./useLayoutHistory.js";

type Drag = {
  pointerId: number;
  start: Point;
  origin: Point;
} & (
  | { kind: "pan" }
  | { kind: "component"; id: string; before: Record<string, Point> }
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
  clearSelection: () => void,
) {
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
      setViewport(({ zoom, pan }) => {
        const next = Math.min(
          Math.max(zoom, 2.5),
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
    event.stopPropagation();
    if (event.button !== 0 || drag.current || !svgRef.current) return;
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      kind: "component",
      id,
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
      kind: "pan",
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
    if (active.kind === "pan") {
      setViewport({
        zoom,
        pan: { x: active.origin.x + dx, y: active.origin.y + dy },
      });
    } else {
      layout.preview({
        ...active.before,
        [active.id]: {
          x: active.origin.x + dx / zoom,
          y: active.origin.y + dy / zoom,
        },
      });
    }
  }

  function endPointer(event: PointerEvent<SVGSVGElement>) {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    drag.current = null;
    if (active.kind === "component") {
      if (event.type === "pointercancel") layout.preview(active.before);
      else layout.commit(active.before);
    } else if (event.type === "pointercancel") {
      setViewport({ pan: active.origin, zoom });
    } else if (
      event.type === "pointerup" &&
      Math.hypot(pan.x - active.origin.x, pan.y - active.origin.y) < 2
    ) {
      clearSelection();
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
