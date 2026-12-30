import { useEffect, useRef, useState, type RefObject } from "react";
import type { Point } from "@chipcanvas/core";
export const initialViewport = { pan: { x: 0, y: 0 }, zoom: 1 };

export function svgPoint(
  svg: SVGSVGElement,
  event: { clientX: number; clientY: number },
): Point {
  const matrix = svg.getScreenCTM();
  if (!matrix) return { x: event.clientX, y: event.clientY };
  return new DOMPoint(event.clientX, event.clientY).matrixTransform(
    matrix.inverse(),
  );
}

export function useViewport(drag: RefObject<unknown>, enabled = true) {
  const svgRef = useRef<SVGSVGElement>(null);

  const [{ zoom, pan }, setViewport] = useState(initialViewport);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !enabled) return;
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
  }, [enabled, drag]);

  return { svgRef, zoom, pan, setViewport };
}
