import type { Point } from "@chipcanvas/core";
import { useEffect, useState, type PointerEvent } from "react";

type Props = {
  contentId: string;
  svg: SVGSVGElement;
  zoom: number;
  pan: Point;
  center: (point: Point) => void;
};

export function MiniMap({ contentId, svg, zoom, pan, center }: Props) {
  const [area, setArea] = useState({ x: 0, y: 0, width: 900, height: 480 });
  useEffect(() => {
    const content = svg.querySelector<SVGGElement>("[data-scene]")!;
    const observer = new ResizeObserver(update);
    function update() {
      const { x, y, width, height } = content.getBBox();
      setArea({ x: x - 32, y: y - 32, width: width + 64, height: height + 64 });
    }
    update();
    observer.observe(content);
    return () => observer.disconnect();
  }, [svg]);
  const box = svg.viewBox.baseVal;
  function navigate(event: PointerEvent<SVGSVGElement>) {
    const matrix = event.currentTarget.getScreenCTM();
    if (matrix)
      center(
        new DOMPoint(event.clientX, event.clientY).matrixTransform(
          matrix.inverse(),
        ),
      );
  }
  return (
    <svg
      className="chipcanvas__minimap"
      aria-label="小地图导航"
      viewBox={`${area.x} ${area.y} ${area.width} ${area.height}`}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        navigate(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId))
          navigate(event);
      }}
    >
      <use href={`#${contentId}`} pointerEvents="none" />
      <rect
        className="chipcanvas__window"
        x={(box.x - pan.x) / zoom}
        y={(box.y - pan.y) / zoom}
        width={box.width / zoom}
        height={box.height / zoom}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
